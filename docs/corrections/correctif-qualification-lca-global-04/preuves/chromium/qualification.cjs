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
const prospectsOnly = process.argv.includes('--prospects');
const focusedRun = prospectsOnly || process.argv.includes('--emplacements');

async function main() {
  assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT, '127.0.0.1:33403');
  const proof = process.env.LCA_GLOBAL04_PROOF;
  const dist = process.env.LCA_QUALIFICATION_DIST || join(proof, 'frontend-chromium2-dist');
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
  web.use(createApp());
  let browser, ws;
  try {
    const [scope] = await query("SELECT a.id agency_id FROM agencies a JOIN concessions c ON a.concession_id=c.id WHERE c.name LIKE 'Recette Contrats %' ORDER BY a.id DESC LIMIT 1");
    assert.ok(scope);
    const email = 'recette-global04-' + Date.now().toString(36) + '@test.invalid';
    const password = process.env.ADMIN_PASSWORD;
    const passwordHash = await backend('argon2').hash(password);
    const [{insertId:user}] = await pool.execute("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active) VALUES(?,'Recette','Global04',?,?,TRUE)",[scope.agency_id,email,passwordHash]);
    await pool.execute("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='SUPER_ADMIN' AND is_system=TRUE",[user]);
    await pool.execute("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,TRUE,'ACTIVE')",[user,scope.agency_id]);
    await pool.execute("INSERT INTO user_agency_roles(user_agency_id,role_id) SELECT ua.id,r.id FROM user_agencies ua CROSS JOIN roles r WHERE ua.user_id=? AND ua.agency_id=? AND r.code='SUPER_ADMIN' AND r.is_system=TRUE",[user,scope.agency_id]);
    const [{insertId:role}] = await pool.execute("INSERT INTO roles(name,code,is_system,is_active) VALUES(?, ?, FALSE, TRUE)", ['Recette Global04 '+user,'RECETTE_GLOBAL04_'+user]);
    await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code IN ('settings.general.view','hr.contract.type.manage','vehicles.assignments.view','vehicles.assignments.manage','crm.prospect.view','crm.prospect.create','crm.prospect.update','proformas.view','proformas.create','vehicles.view','vehicles.status.update')",[role]);
    await pool.execute("INSERT INTO user_agency_roles(user_agency_id,role_id) SELECT id,? FROM user_agencies WHERE user_id=? AND agency_id=?",[role,user,scope.agency_id]);
    const [{insertId:stockId}] = await pool.execute("INSERT INTO vehicles(agency_id,identity_brand,identity_model,vin,status) VALUES(?,'Recette','Dialogue Motif',?,'received')", [scope.agency_id,'DIALOGUE'+user]);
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
    if (prospectsOnly) await command('Network.setBypassServiceWorker',{bypass:true});
    if (prospectsOnly) {
      await command('Runtime.enable');
      ws.addEventListener('message',event=>{
        const message=JSON.parse(event.data);
        if(message.method==='Runtime.exceptionThrown') console.log(JSON.stringify({browserError:message.params.exceptionDetails.exception?.description}));
      });
    }
    ws.addEventListener('message', event => { const message=JSON.parse(event.data); const response=message.method==='Network.responseReceived'&&message.params.response; if(response&&/^\/api\/(auth|hr|settings|concessions|leads|crm)/.test(new URL(response.url).pathname))console.log(JSON.stringify({authPath:new URL(response.url).pathname,status:response.status})); });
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
    if (prospectsOnly) {
      await goto('/crm');
      try {
        await click('Nouveau Prospect');
      } catch (error) {
        console.log(await evaluate("({url:location.pathname,body:document.body.innerText.slice(0,1200)})"));
        throw error;
      }
      const submit = button('Enregistrer le prospect');
      const firstName = 'input[placeholder="Prénom"]';
      const lastName = 'input[placeholder="Nom"]';
      const emailField = 'input[inputmode=email]';
      const address = 'prospect-recette-'+user+'@test.invalid';
      const surname = 'Recette G04 '+user;
      const disabled = () => evaluate(`Boolean(${submit}?.disabled)`);
      const leadRows = () => query('SELECT first_name,last_name,email,agency_id FROM leads WHERE email=?',[address]);
      let prospectRequests = 0;
      let interruptedRequest;
      await command('Fetch.enable',{patterns:[{urlPattern:origin+'/api/leads',requestStage:'Request'}]});
      ws.addEventListener('message',event=>{
        const message = JSON.parse(event.data);
        if (message.method !== 'Fetch.requestPaused') return;
        const {request,requestId} = message.params;
        if (request.method === 'POST' && ++prospectRequests === 1) {
          interruptedRequest = requestId;
          return;
        }
        void command('Fetch.continueRequest',{requestId});
      });
      await typeText(firstName,'Alice');
      await typeText(emailField,address);
      assert.equal(await disabled(),true);
      console.log(JSON.stringify({case:'G04-118',missing:'nom',disabled:true}));
      await typeText(lastName,surname);
      await waitFor(`Boolean(${submit})&&!${submit}.disabled`,'Prospect valide');
      await fill(emailField,'adresse-invalide');
      assert.equal(await disabled(),true);
      console.log(JSON.stringify({case:'G04-119',invalid:'e-mail',disabled:true}));
      await fill(emailField,address);
      await waitFor(`Boolean(${submit})&&!${submit}.disabled`,'Adresse corrigée');
      await evaluate(`(()=>{const save=${submit};save.click();save.click();})()`);
      await waitFor(`[...document.querySelectorAll('button')].some(button=>button.textContent.trim()==='Enregistrement…'&&button.disabled)`,'Enregistrement désactivé');
      assert.ok(interruptedRequest);
      assert.equal(prospectRequests,1);
      assert.equal((await leadRows()).length,0);
      console.log(JSON.stringify({case:'G04-120',doubleClick:true,pendingDisabled:true,requests:prospectRequests,rows:0}));
      await command('Fetch.failRequest',{requestId:interruptedRequest,errorReason:'InternetDisconnected'});
      await waitFor("document.body.innerText.includes('Création impossible')",'Erreur réseau affichée');
      await waitFor(`Boolean(${submit})&&!${submit}.disabled`,'Enregistrement réactivé');
      for (const [selector,value] of [[firstName,'Alice'],[lastName,surname],[emailField,address]]) {
        assert.equal(await evaluate(`document.querySelector(${JSON.stringify(selector)}).value`),value);
      }
      assert.equal((await leadRows()).length,0);
      await proofImage('prospect-erreur-reseau-saisie-conservee');
      console.log(JSON.stringify({case:'G04-121',networkFailure:true,recovered:true,preservedFields:3,rows:0}));
      await click('Enregistrer le prospect');
      await waitFor("document.body.innerText.includes('Prospect créé avec succès')",'Création après réessai');
      assert.equal(prospectRequests,2);
      const rows = await leadRows();
      assert.equal(rows.length,1);
      assert.deepEqual([rows[0].first_name,rows[0].last_name,rows[0].email,String(rows[0].agency_id)],['Alice',surname,address,String(scope.agency_id)]);
      await goto('/crm');
      await waitFor(`document.body.innerText.includes(${JSON.stringify('Alice '+surname)})`,'Prospect retrouvé après rechargement');
      console.log(JSON.stringify({case:'G04-122',requests:prospectRequests,rows:rows.length,reloaded:true}));
      return;
    }
    if (process.argv.includes('--emplacements')) {
      await goto('/settings?tab=vehicle-locations');
      const formType = 'form label:nth-of-type(2) select';
      const filterType = 'select:not(form select):has(option[value=SHOWROOM])';
      const fixtures = [
        {type:'PARC', placeholder:'Ex. : Parc principal'},
        {type:'SHOWROOM', placeholder:'Ex. : Showroom principal'},
        {type:'GARAGE', placeholder:'Ex. : Garage mécanique'},
      ].map((fixture,index)=>({...fixture,index,name:'Recette emplacement '+user+' '+fixture.type}));
      await waitFor(`Boolean(document.querySelector('${formType}'))`,'Formulaire emplacement');
      await fill('form label:first-of-type select',String(scope.agency_id));
      await fill(formType,'GARAGE');
      for (const {type,placeholder,name,index} of fixtures) {
        await fill(formType,type);
        await waitFor(`document.querySelector('form input').placeholder===${JSON.stringify(placeholder)}`,placeholder);
        console.log(JSON.stringify({case:'G04-'+(105+index),type,placeholder}));
        await typeText('form input',name);
        await evaluate("document.querySelector('form input').form.requestSubmit()");
        await waitFor("document.querySelector('form input').value===''",'Confirmation de création');
        const [created] = await query('SELECT type,agency_id FROM vehicle_locations WHERE name=?',[name]);
        assert.deepEqual([created.type,String(created.agency_id)],[type,String(scope.agency_id)]);
        console.log(JSON.stringify({case:'G04-'+(108+index),type,name,agencyId:String(created.agency_id)}));
      }
      for (const {type,name,index} of fixtures) {
        const otherNames = fixtures.filter(fixture=>fixture.type!==type).map(fixture=>fixture.name);
        await fill(filterType,type);
        await waitFor(`document.body.innerText.includes(${JSON.stringify(name)}) && ${JSON.stringify(otherNames)}.every(name=>!document.body.innerText.includes(name))`,'Résultats filtrés '+type);
        assert.equal(await evaluate(`document.querySelector('${formType}').value`),'GARAGE');
        await proofImage('emplacements-filtre-'+type.toLowerCase());
        console.log(JSON.stringify({case:'G04-'+(111+index),filter:type,visible:name,excluded:otherNames,creationType:'GARAGE'}));
      }
      const statusSelect = 'select:has(option[value=PREPARATION])';
      const reasonField = '[role=dialog] input[data-autofocus]';
      const vehicleState = async () => {
        const [state] = await query('SELECT status, (SELECT COUNT(*) FROM vehicle_status_history WHERE vehicle_id=vehicles.id) history_count FROM vehicles WHERE id=?',[stockId]);
        return [state.status,Number(state.history_count)];
      };
      await goto('/vehicles/'+stockId);
      await waitFor(`Boolean(document.querySelector('${statusSelect}'))`,'Sélecteur de statut véhicule');
      await fill(statusSelect,'PREPARATION');
      await waitFor(`Boolean(document.querySelector('${reasonField}'))`,'Motif du statut');
      await click('Confirmer');
      assert.equal(await evaluate(`document.querySelector('${reasonField}').validity.valueMissing`),true);
      assert.deepEqual(await vehicleState(),['received',0]);
      console.log(JSON.stringify({case:'G04-114',required:true,status:'received',history:0}));
      await typeText(reasonField,'Motif abandonné');
      await click('Annuler');
      await waitFor(`!document.querySelector('${reasonField}')`,'Fermeture après annulation');
      assert.deepEqual(await vehicleState(),['received',0]);
      console.log(JSON.stringify({case:'G04-115',cancelled:true,status:'received',history:0}));
      await fill(statusSelect,'PREPARATION');
      await waitFor(`Boolean(document.querySelector('${reasonField}'))`,'Saisie du motif à confirmer');
      const reason = 'Préparation de recette G04 '+user;
      await typeText(reasonField,reason);
      await click('Confirmer');
      await waitFor("document.body.innerText.includes('Statut du véhicule modifié')",'Confirmation du statut');
      assert.deepEqual(await vehicleState(),['preparation',1]);
      console.log(JSON.stringify({case:'G04-116',status:'preparation',history:1}));
      await click('Cycle de Vie & Traçabilité');
      await waitFor(`document.body.innerText.includes(${JSON.stringify(reason)})`,'Historique du motif');
      const [event] = await query('SELECT old_status,new_status,reason,changed_by FROM vehicle_status_history WHERE vehicle_id=?',[stockId]);
      assert.deepEqual([event.old_status,event.new_status,event.reason,String(event.changed_by)],['received','preparation',reason,String(user)]);
      await proofImage('vehicule-statut-et-motif');
      console.log(JSON.stringify({case:'G04-117',...event}));
      return;
    }
    await goto('/settings?tab=contracts');
    try{await waitFor("Boolean(document.querySelector('table tbody tr th'))",'Tableau des contrats');}catch(error){console.log(await evaluate("[location.pathname, location.search, document.body.innerText.slice(-650)]"));throw error;}
    await fill('input[aria-label="Rechercher un type de contrat"]','Paginer');
    await fill('select[aria-label="Filtrer par statut"]','true');
    await waitFor("document.querySelector('nav[aria-label]') && document.body.innerText.includes('sur 12 types de contrats')",'Total filtré');
    assert.equal(await evaluate("document.querySelectorAll('table tbody th').length"),10);
    await proofImage('contrats-page-1');
    await click('Suivant');
    await waitFor("document.querySelectorAll('table tbody th').length===2",'Deuxième page');
    assert.equal(await evaluate("[...document.querySelectorAll('input[required]')].some(node=>node.maxLength===50)"),false);
    await proofImage('contrats-page-2');
    const viewports=[];
    for(const width of [1024,390]){
      await command('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
      await sleep(150);
      const viewport=await evaluate("({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('main *')].filter(node=>node.getBoundingClientRect().right>innerWidth).slice(0,8).map(node=>({tag:node.tagName,className:node.getAttribute('class')}))})");
      await proofImage('contrats-' + width);
      console.log(JSON.stringify({case:'COR-10 responsive',...viewport}));
      viewports.push(viewport);
    }
    await command('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
    console.log(JSON.stringify({case:'COR-09/COR-10',browser:'Chromium',pages:[10,2],filteredTotal:12}));
    if(process.env.LCA_GLOBAL04_FULL_FORMS==='1'){
      const contractName='Contrat de recette G04 '+user;
      await typeText('form input[required]',contractName);
      await click('Enregistrer');
      await fill('input[aria-label="Rechercher un type de contrat"]',contractName);
      await waitFor(`document.body.innerText.includes(${JSON.stringify(contractName)})`,'Type de contrat créé');
      const [contract]=await query('SELECT code FROM employee_contract_types WHERE name=?',[contractName]);
      assert.equal(contract?.code,'CONTRAT_DE_RECETTE_G04_'+user);
      await proofImage('contrat-cree-code');
      console.log(JSON.stringify({case:'G04-CHR-10',created:true,code:contract.code,pages:[10,2]}));
    }
    await goto('/settings?tab=vehicle-locations');
    await waitFor("Boolean(document.querySelector('input[placeholder=\"Ex. : Parc principal\"]'))",'Parc par défaut');
    const formType = "form label:nth-of-type(2) select";
    await typeText("form input", 'Nom conservé');
    await fill(formType,'SHOWROOM');
    await waitFor("Boolean(document.querySelector('input[placeholder=\"Ex. : Showroom principal\"]'))",'Placeholder Showroom');
    await fill(formType,'GARAGE');
    await waitFor("Boolean(document.querySelector('input[placeholder=\"Ex. : Garage mécanique\"]'))",'Placeholder Garage');
    assert.equal(await evaluate("document.querySelector('form input').value"),'Nom conservé');
    const filterType = "select:not(form select):has(option[value=SHOWROOM])";
    await fill(filterType,'PARC');
    assert.equal(await evaluate("document.querySelector('form label:nth-of-type(2) select').value"),'GARAGE');
    await proofImage('emplacements-types-independants');
    console.log(JSON.stringify({case:'COR-07/COR-08',browser:'Chromium',preservedName:true,independentTypes:true}));
    await goto('/vehicles/' + stockId);
    const statusSelect = "select:has(option[value=PREPARATION])";
    await waitFor(`Boolean(document.querySelector(${JSON.stringify(statusSelect)}))`,'Sélecteur de statut véhicule');
    await fill(statusSelect,'PREPARATION');
    await waitFor("document.body.innerText.includes('Motif obligatoire du changement de statut')",'Dialogue de changement de statut');
    const labels = await evaluate("[...document.querySelectorAll('label')].map(label=>label.textContent.trim())");
    assert.ok(labels.includes('Motif'));
    assert.ok(!labels.includes('Valeur'));
    await proofImage('vehicule-dialogue-motif');
    const fullForms=process.env.LCA_GLOBAL04_FULL_FORMS==='1';
    if(fullForms){
      const reason='Préparation de recette G04';
      await typeText('[role=dialog] input[data-autofocus]',reason);
      await click('Confirmer');
      await waitFor("document.body.innerText.includes('Statut du véhicule modifié')",'Confirmation du statut');
      await click('Cycle de Vie & Traçabilité');
      await waitFor(`document.body.innerText.includes(${JSON.stringify(reason)})`,'Historique du motif');
      const [status]=await query('SELECT new_status,reason FROM vehicle_status_history WHERE vehicle_id=? ORDER BY id DESC LIMIT 1',[stockId]);
      assert.deepEqual([status.new_status,status.reason],['preparation',reason]);
      await proofImage('vehicule-motif-enregistre');
    }else await click('Annuler');
    console.log(JSON.stringify({case:'COR-11',browser:'Chromium',label:'Motif',statusMutation:fullForms}));
    await goto('/crm');
    await click('Nouveau Prospect');
    const submit = button('Enregistrer le prospect');
    await waitFor(`Boolean(${submit}?.disabled)`,'Prospect vide');
    await typeText('input[placeholder="Prénom"]','Alice');
    await typeText('input[placeholder="Nom"]','Recette');
    const leadEmail='alice-recette-'+user+'@test.invalid';
    await typeText('input[inputmode=email]',leadEmail);
    await waitFor(`Boolean(${submit})&&!${submit}.disabled`,'Prospect valide');
    await proofImage('prospect-bouton-actif');
    console.log(JSON.stringify({case:'COR-12',browser:'Chromium',emptyDisabled:true,validEnabled:true}));
    if(fullForms){
      await click('Enregistrer le prospect');
      try{
        await waitFor("![...document.querySelectorAll('[role=dialog]')].some(dialog=>dialog.innerText.includes('Nouveau Prospect'))",'Prospect enregistré');
      }catch(error){
        console.log(await evaluate("document.body.innerText.slice(-1400)"));
        throw error;
      }
      await goto('/crm');
      await waitFor("document.body.innerText.includes('Alice Recette')",'Prospect visible après rechargement');
      await proofImage('prospect-enregistre');
      console.log(JSON.stringify({case:'G04-CHR-12',created:true,reloaded:true}));
    }
    await goto('/proformas');
    await click('Nouvelle pro forma');
    const save = button('Enregistrer le brouillon');
    await waitFor(`Boolean(${save}?.disabled)`,'Pro forma vide');
    await proofImage('proforma-vide');
    console.log(JSON.stringify({case:'COR-13',browser:'Chromium',initialDisabled:true}));
    for(const viewport of viewports)assert.ok(viewport.scrollWidth<=viewport.width,`Débordement à ${viewport.width} px`);
  } finally {
    ws?.close();
    browser?.kill();
    browser?.stdin?.destroy();
    browser?.stdout?.destroy();
    browser?.stderr?.destroy();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await pool.end();
    if (focusedRun) console.log('Ressources du rejeu fermées');
  }
}
main().then(() => {
  if (focusedRun) process.exit(0);
}).catch(error => {
  console.error(error);
  if (focusedRun) process.exit(1);
  process.exitCode=1;
});
