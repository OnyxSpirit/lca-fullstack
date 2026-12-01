const assert = require('node:assert/strict');
const {createServer} = require('node:http');
const {spawn} = require('node:child_process');
const {once} = require('node:events');
const {createRequire} = require('node:module');
const {pathToFileURL} = require('node:url');
const {writeFile} = require('node:fs/promises');
const {join} = require('node:path');
const backend = createRequire(process.cwd() + '/package.json');
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const validationsOnly = process.argv.includes('--validations');
const retryAfterFailure = process.argv.includes('--retry-after-failure');

async function main() {
  assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT, '127.0.0.1:33403');
  const proof = process.env.LCA_GLOBAL04_PROOF;
  const dist = process.env.LCA_QUALIFICATION_DIST;
  const web = backend('express')();
  web.use('/assets', backend('express').static(join(dist, 'assets')));
  web.get(/^(?!\/(api|uploads|socket\.io)(\/|$))/, (_request, response) => response.sendFile(join(dist, 'index.html')));
  const server = createServer(web);
  server.listen(Number(process.env.LCA_BACKEND_PORT || 0), '127.0.0.1');
  await once(server, 'listening');
  const origin = process.env.LCA_HTTPS_ORIGIN || 'http://127.0.0.1:' + server.address().port;
  process.env.FRONTEND_URL = origin;
  const {createApp} = await load('src/app.ts');
  const {query,pool} = await load('src/config/database.ts');
  const {generate} = await import(pathToFileURL(backend.resolve('otplib')).href);
  if (retryAfterFailure) {
    let failNextSubmission = true;
    web.post('/api/proformas', (_request, response, next) => {
      if (!failNextSubmission) return next();
      failNextSubmission = false;
      response.status(503).json({message:'Indisponibilité temporaire de recette'});
    });
  }
  web.use(createApp());
  let browser, ws;
  try {
    const [scope] = validationsOnly
      ? await query("SELECT a.id agency_id FROM agencies a JOIN concessions c ON a.concession_id=c.id WHERE c.name LIKE 'Recette Contrats %' ORDER BY a.id DESC LIMIT 1")
      : await query("SELECT id vehicle_id, agency_id, version_id FROM vehicles WHERE agency_id=8 AND archived_at IS NULL AND is_commercial_stock=TRUE AND status='available' ORDER BY id LIMIT 1");
    assert.ok(scope);
    if (!validationsOnly) console.log(JSON.stringify({vehicleId:String(scope.vehicle_id),agencyId:String(scope.agency_id),versionId:scope.version_id}));
    const email = 'recette-global04-' + Date.now().toString(36) + '@test.invalid';
    const password = process.env.ADMIN_PASSWORD;
    const passwordHash = await backend('argon2').hash(password);
    const [{insertId:user}] = await pool.execute("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active) VALUES(?,'Recette','Global04',?,?,TRUE)",[scope.agency_id,email,passwordHash]);
    await pool.execute("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='SUPER_ADMIN' AND is_system=TRUE",[user]);
    await pool.execute("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,TRUE,'ACTIVE')",[user,scope.agency_id]);
    await pool.execute("INSERT INTO user_agency_roles(user_agency_id,role_id) SELECT ua.id,r.id FROM user_agencies ua CROSS JOIN roles r WHERE ua.user_id=? AND ua.agency_id=? AND r.code='SUPER_ADMIN' AND r.is_system=TRUE",[user,scope.agency_id]);
    const [{insertId:role}] = await pool.execute("INSERT INTO roles(name,code,is_system,is_active) VALUES(?, ?, FALSE, TRUE)", ['Recette Global04 '+user,'RECETTE_GLOBAL04_'+user]);
    await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code IN ('settings.general.view','hr.contract.type.manage','vehicles.assignments.view','vehicles.assignments.manage','crm.prospect.view','crm.prospect.create','customers.view','proformas.view','proformas.create','proformas.export','vehicles.view','vehicles.status.update')",[role]);
    await pool.execute("INSERT INTO user_agency_roles(user_agency_id,role_id) SELECT id,? FROM user_agencies WHERE user_id=? AND agency_id=?",[role,user,scope.agency_id]);
    const [existingCustomer] = await query('SELECT id FROM customers WHERE agency_id=? ORDER BY id LIMIT 1',[scope.agency_id]);
    const customerId = (!validationsOnly && existingCustomer?.id) || (await pool.execute("INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,'Client','Pro forma',?)",['RPF'+user,scope.agency_id,user]))[0].insertId;
    if (validationsOnly) {
      const {randomUUID} = require('node:crypto');
      const {issueMysqlAccessToken} = await load('test/helpers/mysql-auth-session-fixture.ts');
      const {accessToken} = await issueMysqlAccessToken({userId:String(user),email,agencyId:String(scope.agency_id),twoFactorVerified:true});
      const headers = {'content-type':'application/json',authorization:'Bearer '+accessToken};
      const [{insertId:vehicle}] = await pool.execute("INSERT INTO vehicles(agency_id,identity_brand,identity_model,vin,status,is_commercial_stock,sale_price) VALUES(?,'Recette','Pro forma',?,'available',TRUE,12500000)",[scope.agency_id,'PROFORMA'+user]);
      const [foreignAgency] = await query('SELECT id FROM agencies WHERE id<>? ORDER BY id LIMIT 1',[scope.agency_id]);
      const [{insertId:foreignVehicle}] = await pool.execute("INSERT INTO vehicles(agency_id,identity_brand,identity_model,vin,status,is_commercial_stock) VALUES(?,'Recette','Autre agence',?,'available',TRUE)",[foreignAgency.id,'PROFORMAEXT'+user]);
      const item = {vehicleId:String(vehicle),quantity:1,unitPrice:12500000};
      const [{insertId:workshopVehicle}] = await pool.execute("INSERT INTO vehicles(agency_id,identity_brand,identity_model,vin,status,is_commercial_stock) VALUES(?,'Recette','Atelier',?,'received',FALSE)",[scope.agency_id,'PROFORMAATELIER'+user]);
      const impossibleId = '999999999';
      const invalidCases = [
        [{customerId:null},400,/client.*prospect.*devis/i],
        [{items:[]},400,/entre 1 et 20 lignes/i],
        [{items:Array.from({length:21},()=>item)},400,/entre 1 et 20 lignes/i],
        [{items:[{quantity:1,unitPrice:10000}]},400,/véhicule ou un modèle/i],
        [{items:[{...item,commercialModelId:'1'}]},400,/véhicule ou un modèle/i],
        [{customerId:impossibleId},404,/client introuvable/i],
        [{items:[{...item,vehicleId:impossibleId}]},404,/véhicule introuvable/i],
        [{items:[{...item,vehicleId:String(foreignVehicle)}]},403,/hors périmètre/i],
        [{items:[{...item,vehicleId:String(workshopVehicle)}]},409,/véhicule atelier/i],
        [{items:[{...item,quantity:0}]},400,/quantité/i],
        [{items:[{...item,unitPrice:-1}]},400,/prix unitaire/i],
        [{items:[{...item,discount:item.unitPrice+1}]},400,/remise dépasse/i],
        [{items:[item,{...item,quantity:0}]},400,/quantité/i],
      ];
      for (const [index,[changes,status,message]] of invalidCases.entries()) {
        const clientRequestId = randomUUID();
        const response = await fetch(origin+'/api/proformas',{method:'POST',headers,body:JSON.stringify({customerId:String(customerId),items:[item],...changes,clientRequestId})});
        const body = await response.json();
        assert.equal(response.status,status,JSON.stringify(body));
        assert.match(body.message,message);
        const [saved] = await query('SELECT COUNT(*) total FROM proformas WHERE client_request_id=?',[clientRequestId]);
        assert.equal(Number(saved.total),0);
        console.log(JSON.stringify({case:'G04-'+(123+index),status,message:body.message,persisted:Number(saved.total)}));
      }
      const successCases = [
        {items:[{vehicleId:String(vehicle)}],subtotal:12500000,discount:0,lineCount:1},
        {items:[{...item,discount:250000}],subtotal:12500000,discount:250000,lineCount:1},
        {items:Array.from({length:20},()=>item),subtotal:250000000,discount:0,lineCount:20},
        {items:[{...item,discount:item.unitPrice}],subtotal:item.unitPrice,discount:item.unitPrice,lineCount:1},
      ];
      for (const [index,{items,subtotal,discount,lineCount}] of successCases.entries()) {
        const response = await fetch(origin+'/api/proformas',{method:'POST',headers,body:JSON.stringify({customerId:String(customerId),items,clientRequestId:randomUUID()})});
        const body = await response.json();
        assert.equal(response.status,201,JSON.stringify(body));
        const [saved] = await query('SELECT status,subtotal,discount_total,tax_total,total,tax_rate_snapshot FROM proformas WHERE id=?',[body.id]);
        const [lines] = await query('SELECT COUNT(*) total FROM proforma_items WHERE proforma_id=? AND vehicle_id=?',[body.id,vehicle]);
        const tax = Math.round((subtotal-discount)*Number(saved.tax_rate_snapshot))/100;
        assert.deepEqual([saved.status,Number(saved.subtotal),Number(saved.discount_total),Number(saved.tax_total),Number(saved.total),Number(lines.total)],['draft',subtotal,discount,tax,subtotal-discount+tax,lineCount]);
        console.log(JSON.stringify({case:'G04-'+(136+index),status:response.status,id:String(body.id),subtotal,discount,tax,total:Number(saved.total),lines:lineCount}));
      }
      return;
    }
    const certificatePin = process.env.LCA_TLS_PIN;
    if (origin.startsWith('https:')) assert.ok(certificatePin, 'Empreinte TLS de recette requise');
    browser = spawn(process.env.LCA_CHROMIUM, [
      '--headless', '--no-sandbox', '--disable-dev-shm-usage', '--remote-debugging-port=0',
      '--user-data-dir='+join(proof,'profil-chromium-'+user),
      ...(certificatePin ? ['--ignore-certificate-errors-spki-list='+certificatePin] : []),
      'about:blank',
    ]);
    const browserUrl = await new Promise((resolve,reject) => {
      let output = '';
      const timer = setTimeout(() => reject(Error('Démarrage Chromium expiré')),10000);
      browser.stderr.on('data',chunk => {
        output += chunk;
        const found = output.match(/DevTools listening on ws:\/\/(127\.0\.0\.1:\d+)/);
        if(found){clearTimeout(timer);resolve('http://' + found[1]);}
      });
      browser.once('error',reject);
    });
    const targets = await (await fetch(browserUrl+'/json/list')).json();
    ws = new WebSocket(targets.find(target => target.type==='page').webSocketDebuggerUrl);
    await once(ws,'open');
    let id = 0;
    const pending = new Map();
    ws.addEventListener('message', event => {
      const result = JSON.parse(event.data);
      const request = pending.get(result.id);
      if (!request) return;
      pending.delete(result.id);
      result.error ? request.reject(result.error) : request.resolve(result.result);
    });
    const command = (method,params={}) => new Promise((resolve,reject)=>{
      pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
    });
    const evaluate = async expression => {
      const result = await command('Runtime.evaluate',{expression,returnByValue:true});
      if(result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || 'Erreur interface');
      return result.result.value;
    };
    const waitFor = async (expression,label) => {
      const deadline = Date.now()+16000;
      while(Date.now()<deadline){
        try { if(await evaluate(expression)) return; } catch {}
        await sleep(150);
      }
      throw Error('Élément attendu introuvable — ' + label);
    };
    const fill = (selector,value) => evaluate(`(()=>{const node=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node),'value').set.call(node,${JSON.stringify(value)});node.dispatchEvent(new Event('input',{bubbles:true}));node.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    const button = text => `[...document.querySelectorAll('button')].find(node=>node.textContent.trim()===${JSON.stringify(text)})`;
    const click = async text => { await waitFor(`Boolean(${button(text)})`,text);await evaluate(`${button(text)}.click()`);};
    const goto = path => command('Page.navigate',{url:origin+path});
    const proofImage = async name => {
      const capture = await command('Page.captureScreenshot',{format:'png'});
      await writeFile(join(proof,name+'.png'),Buffer.from(capture.data,'base64'));
    };
    await command('Page.enable');
    await command('Network.enable');
    await command('Network.setBypassServiceWorker',{bypass:true});
    ws.addEventListener('message', event => { const message=JSON.parse(event.data); const response=message.method==='Network.responseReceived'&&message.params.response; if(response&&/^\/api\/(auth|hr|settings|concessions)/.test(new URL(response.url).pathname))console.log(JSON.stringify({authPath:new URL(response.url).pathname,status:response.status})); });
    await command('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    await goto('/login');
    await waitFor("Boolean(document.querySelector('input[type=email]'))",'Connexion');
    const typeText = async (selector,text) => { await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`); await command('Input.insertText',{text}); };
    await typeText('input[type=email]',email);
    await typeText('input[type=password]',password);
    await click('Se connecter');
    try{await waitFor("Boolean(document.querySelector('code')?.textContent)",'Secret temporaire TOTP');}catch(error){console.log(await evaluate("[...document.querySelectorAll('.border-red-200')].map(el=>el.textContent)"));throw error;}
    const secret = await evaluate("document.querySelector('code').textContent.trim()");
    await typeText('input[inputmode=numeric]',await generate({secret,algorithm:'sha1',digits:6,period:30}));
    await evaluate("document.querySelector('input[inputmode=numeric]').form.requestSubmit()");
    await waitFor(`Boolean(${button('Accéder à l’ERP')})`,'Confirmation TOTP');
    await evaluate("document.querySelector('input[type=checkbox]').click()");
    await click('Accéder à l’ERP');
    await waitFor("location.pathname==='/dashboard'",'Tableau de bord');
    await goto('/proformas');
    try{await click('Nouvelle pro forma');}catch(error){console.log(await evaluate("[location.pathname,document.body.innerText.slice(-500)]"));throw error;}
    await waitFor(`Boolean(document.querySelector('select option[value="vehicle:${scope.vehicle_id}"]'))`,'Véhicule préexistant sélectionnable');
    await waitFor(`Boolean(document.querySelector('[role=dialog] select option[value="${customerId}"]'))`,'Client sélectionnable');
    await fill('[role=dialog] select',String(customerId));
    await fill('[role=dialog] select:has(optgroup)',`vehicle:${scope.vehicle_id}`);
    await fill('[role=dialog] label:has(input[type=number]) input:not([disabled])[min="0"]','12500000');
    await waitFor(`Boolean(${button('Enregistrer le brouillon')})&&!${button('Enregistrer le brouillon')}.disabled`,'Brouillon valide');
    if (retryAfterFailure) {
      const attempts = [];
      const statuses = [];
      const submissionIds = new Set();
      const submissionPath = '/api/proformas';
      ws.addEventListener('message', event => {
        const {method,params} = JSON.parse(event.data);
        if (method === 'Network.requestWillBeSent' && params.request.method === 'POST'
          && new URL(params.request.url).pathname === submissionPath) {
          attempts.push(JSON.parse(params.request.postData));
          submissionIds.add(params.requestId);
        }
        if (method === 'Network.responseReceived' && submissionIds.has(params.requestId)) {
          statuses.push(params.response.status);
        }
      });
      const observations = 'Reprise du brouillon après indisponibilité temporaire';
      await fill('[role=dialog] textarea', observations);
      await click('Enregistrer le brouillon');
      await waitFor("document.body.innerText.includes('Enregistrement impossible')",'Erreur visible');
      assert.equal(statuses.at(-1),503);
      assert.equal(attempts.length,1);
      const [rejected] = await query('SELECT COUNT(*) total FROM proformas WHERE client_request_id=?',[attempts[0].clientRequestId]);
      assert.equal(Number(rejected.total),0);
      await waitFor(`Boolean(${button('Enregistrer le brouillon')})&&!${button('Enregistrer le brouillon')}.disabled`,'Nouvelle tentative possible');
      assert.deepEqual(await evaluate(`Array.from(document.querySelectorAll('[role=dialog] select')).slice(0,2).map(node=>node.value)`),[String(customerId),`vehicle:${scope.vehicle_id}`]);
      assert.equal(await evaluate("document.querySelector('[role=dialog] textarea').value"),observations);
      await proofImage('proforma-erreur-formulaire-conserve');
      await click('Enregistrer le brouillon');
      await waitFor("!document.querySelector('[role=dialog] textarea')",'Brouillon enregistré');
      assert.equal(statuses.at(-1),201);
      assert.equal(attempts.length,2);
      assert.deepEqual(attempts[0],attempts[1]);
      const saved = await query('SELECT p.id,p.status,p.notes,pi.vehicle_id FROM proformas p JOIN proforma_items pi ON pi.proforma_id=p.id WHERE p.client_request_id=?',[attempts[0].clientRequestId]);
      assert.equal(saved.length,1);
      assert.deepEqual([saved[0].status,saved[0].notes,String(saved[0].vehicle_id)],['draft',observations,String(scope.vehicle_id)]);
      await goto('/proformas');
      await waitFor(`document.body.innerText.includes('Brouillon #${saved[0].id}')`,'Brouillon retrouvé après rechargement');
      console.log(JSON.stringify({firstStatus:503,firstPersisted:0,formPreserved:true,retryStatus:201,samePayload:true,persisted:1,reopened:true}));
      return;
    }
    let postCount=0;
    const submission = new Promise(resolve => {
      ws.addEventListener('message', async event => {
        const response=JSON.parse(event.data);
        if(response.method==='Network.requestWillBeSent'&&response.params.request.method==='POST'&&new URL(response.params.request.url).pathname==='/api/proformas')postCount++;
        if(response.method!=='Network.responseReceived'||new URL(response.params.response.url).pathname!=='/api/proformas')return;
        if(!response.params.response.url.endsWith('/api/proformas'))return;
        const status=response.params.response.status;
        try{
          await sleep(300);
          const body=await command('Network.getResponseBody',{requestId:response.params.requestId});
          resolve({status,body:JSON.parse(body.body)});
        }catch{resolve({status});}
      });
    });
    await evaluate(`(()=>{const submit=${button('Enregistrer le brouillon')};submit.click();submit.click()})()`);
    const result = await Promise.race([submission,sleep(8000).then(()=>null)]);
    assert.ok(result,'Réponse de création attendue');
    await proofImage('cor14-proforma');
    console.log(JSON.stringify({status:result.status,message:result.body?.message,id:result.body?.id}));
    assert.equal(result.status,Number(process.env.LCA_EXPECT_STATUS));
    if(result.status===201)assert.equal(postCount,1);
    if(result.status===201){
      const [state]=await query('SELECT p.id,p.source_quotation_id,pi.vehicle_id FROM proformas p JOIN proforma_items pi ON pi.proforma_id=p.id WHERE p.id=?',[result.body.id]);
      assert.deepEqual([state.source_quotation_id,String(state.vehicle_id)],[null,String(scope.vehicle_id)]);
      await goto('/proformas');
      await waitFor(`document.body.innerText.includes('Brouillon #${state.id}')`,'Brouillon retrouvé après rechargement');
      const rowExpression=`[...document.querySelectorAll('tr')].find(row=>row.textContent.includes('Brouillon #${state.id}'))`;
      const pdfRequest=new Promise(resolve=>ws.addEventListener('message',event=>{
        const message=JSON.parse(event.data),response=message.method==='Network.responseReceived'&&message.params.response;
        if(response&&new URL(response.url).pathname.endsWith('/proformas/'+state.id+'/pdf'))resolve(response);
      }));
      await evaluate(`[...${rowExpression}.querySelectorAll('button')].find(button=>button.textContent.trim()==='PDF').click()`);
      const pdf=await Promise.race([pdfRequest,sleep(7000).then(()=>null)]);
      assert.equal(pdf?.status,200);
      assert.equal(pdf.mimeType,'application/pdf');
      console.log(JSON.stringify({reopened:true,pdfHttp:pdf.status,pdfType:pdf.mimeType,vehicleId:String(state.vehicle_id),quotationId:state.source_quotation_id,postRequestsOnDoubleClick:postCount}));
      const {randomUUID}=require('node:crypto');
      const {issueMysqlAccessToken}=await load('test/helpers/mysql-auth-session-fixture.ts');
      const session=await issueMysqlAccessToken({userId:String(user),email,agencyId:String(scope.agency_id),twoFactorVerified:true});
      const payload={customerId:String(customerId),items:[{vehicleId:String(scope.vehicle_id),quantity:1,unitPrice:12500000}],clientRequestId:randomUUID()};
      const submitHttp=()=>fetch(origin+'/api/proformas',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+session.accessToken},body:JSON.stringify(payload)});
      const pair=await Promise.all([submitHttp(),submitHttp()]);
      assert.deepEqual(pair.map(response=>response.status),[201,201]);
      const replies=await Promise.all(pair.map(response=>response.json()));
      assert.equal(String(replies[0].id),String(replies[1].id));
      console.log(JSON.stringify({concurrency:pair.map(response=>response.status),sameProforma:true}));

    }
  } finally {
    ws?.close();browser?.kill();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
}
main().then(()=>{
  if (validationsOnly) process.exit(0);
}).catch(error => {console.error(error);process.exitCode=1;});
