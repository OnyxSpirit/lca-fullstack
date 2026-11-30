const assert=require('node:assert/strict');
const {createServer}=require('node:http');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {once}=require('node:events');
const {join}=require('node:path');
const {mkdir,writeFile}=require('node:fs/promises');
const fromBackend=createRequire(process.cwd()+'/package.json');
const express=fromBackend('express');
const {chromium}=require(process.env.LCA_PLAYWRIGHT);
const load=(path)=>import(pathToFileURL(process.cwd()+'/'+path).href);
const main=async()=>{
 assert.match(process.env.DB_NAME,/^lca_sav_magasin_03_test_reprise_[0-9]+$/);
 const proof=process.env.LCA_BROWSER_PROOF;
 const scenario=process.env.LCA_CHR_CASE??'CHR-01';
 assert.ok(['CHR-06','CHR-08'].includes(scenario));
 const paid=true;
 const qualifyRealtime=process.env.LCA_REALTIME==='1';
 await mkdir(proof,{recursive:true});
 const web=express();
 web.use('/assets',express.static(join(process.env.LCA_FRONTEND_DIST,'assets')));
 web.get(/^(?!\/(api|uploads|socket\.io)(\/|$))/,(_req,res)=>res.sendFile(join(process.env.LCA_FRONTEND_DIST,'index.html')));
 const server=createServer(web);
 server.listen(Number(process.env.LCA_BACKEND_PORT||0),'127.0.0.1');await once(server,'listening');
 const origin=process.env.LCA_HTTPS_ORIGIN||'http://127.0.0.1:'+server.address().port;
 process.env.FRONTEND_URL=origin;
 const {createApp}=await load('src/app.ts');
 const {createRealtimeServer}=await load('src/realtime/socket.ts');
 const {pool,query}=await load('src/config/database.ts');
 const {generate}=await import(pathToFileURL(fromBackend.resolve('otplib')).href);
 web.use(createApp());
 const realtime=createRealtimeServer(server);
 let browser;
 const steps=[];
 const log=(step,details={})=>{steps.push({step,...details});console.log(JSON.stringify(steps.at(-1)));};
 try{
  const [admin]=await query('SELECT u.id,u.agency_id,a.concession_id FROM users u JOIN agencies a ON a.id=u.agency_id WHERE u.email=?',[process.env.ADMIN_EMAIL]);assert.ok(admin);
  const suffix=String(Date.now()).slice(-8);
  const add=async(sql,params)=>String((await pool.execute(sql,params))[0].insertId);
  const email='chromium-'+suffix+'@test.invalid';
  const hash=await fromBackend('argon2').hash(process.env.ADMIN_PASSWORD);
  const user=await add("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active) VALUES(?,'Recette','Chromium',?,?,TRUE)",[admin.agency_id,email,hash]);
  await pool.execute("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='SUPER_ADMIN' AND is_system=TRUE",[user]);
  await pool.execute("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,TRUE,'ACTIVE')",[user,admin.agency_id]);
  await pool.execute("INSERT INTO user_agency_roles(user_agency_id,role_id) SELECT ua.id,r.id FROM user_agencies ua CROSS JOIN roles r WHERE ua.user_id=? AND ua.agency_id=? AND r.code='SUPER_ADMIN' AND r.is_system=TRUE",[user,admin.agency_id]);
  const customer=await add("INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,'Client','Chromium',?)",['CHR'+suffix,admin.agency_id,admin.id]);
  const vehicle=await add("INSERT INTO vehicles(agency_id,vin,registration_number,commercial_origin,status,identity_brand,identity_model) VALUES(?,?,?,'EXTERNAL','sold','Marque fictive','Chromium')",[admin.agency_id,'VF1CHRSAV'+suffix,'CHR-'+suffix]);
  await add("INSERT INTO employee_profiles(concession_id,agency_id,first_name,last_name,employee_number,position_title,hire_date,employment_status,is_workshop_technician,created_by) VALUES(?,?,'Agent',?,?,'Technicien Atelier',CURDATE(),'active',TRUE,?)",[admin.concession_id,admin.agency_id,'Chromium '+suffix,'TECH'+suffix,admin.id]);
  const num=scenario+'-'+suffix;
  const diagnostic=await add("INSERT INTO service_diagnostics(diagnostic_number,customer_id,vehicle_id,agency_id,advisor_id,vehicle_commercial_origin,mileage_in,complaint,vat_rate_snapshot,created_by,status,active_step) VALUES(?,?,?,?,?,'EXTERNAL',1000,'Qualification gratuite',18,?,'RECEIVED','D02')",[num,customer,vehicle,admin.agency_id,admin.id,admin.id]);
  const stock=0;
  const ref='CHR-SAV-PR-'+suffix;
  const part=await add("INSERT INTO parts(reference,name,sale_price,is_active) VALUES(?, 'Pièce de recette SAV', 25000, TRUE)",[ref]);
  if(stock){
   const location=await add("INSERT INTO locations(agency_id,name,type,is_active) VALUES(?,?,'warehouse',TRUE)",[admin.agency_id,ref]);
   await add('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock) VALUES(?,?,?,?)',[part,admin.agency_id,location,stock]);
  }
  browser=await chromium.launch({executablePath:process.env.LCA_CHROMIUM,headless:true,args:['--no-sandbox','--disable-dev-shm-usage',...(process.env.LCA_TLS_PIN?['--ignore-certificate-errors-spki-list='+process.env.LCA_TLS_PIN]:[])]});
  const page=await browser.newPage({viewport:{width:1440,height:1000}});
  page.setDefaultTimeout(12000);
  page.on('response',response=>{const u=new URL(response.url());if(u.pathname.startsWith('/api/auth/')||(response.request().method()!=='GET'&&u.pathname.includes('/service-diagnostics/')))log('Réponse authentification',{path:u.pathname,status:response.status()});});
  page.on('requestfailed',request=>{const u=new URL(request.url());if(u.pathname.startsWith('/api/'))log('Échec réseau',{path:u.pathname,error:request.failure()?.errorText});});
  await page.goto(origin+'/login');
  if(process.env.LCA_HTTPS_ORIGIN)assert.equal(await page.evaluate(()=>window.isSecureContext),true);
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(process.env.ADMIN_PASSWORD);
  await page.getByRole('button',{name:'Se connecter',exact:true}).click();
  const manualSecret=page.locator('code');
  try{await manualSecret.waitFor();}catch(error){log('État visible de la connexion',{path:new URL(page.url()).pathname,error:await page.locator('div.border-red-200').allTextContents()});throw error;}
  const secret=(await manualSecret.textContent()).trim();
  await page.locator('input[inputmode=numeric]').fill(await generate({secret,algorithm:'sha1',digits:6,period:30}));
  await page.locator('input[inputmode=numeric]').press('Enter');
  await page.getByRole('button',{name:'Accéder à l’ERP'}).waitFor();
  await page.locator('input[type=checkbox]').check();
  await page.getByRole('button',{name:'Accéder à l’ERP'}).click();
  await page.waitForURL('**/dashboard');
  log('Connexion officielle et enrôlement TOTP validés');
  await page.getByRole('link',{name:/SAV & Ordres de Rép/}).click();
  await page.getByRole('button',{name:'Diagnostics SAV',exact:true}).click();
  await page.getByRole('row').filter({hasText:num}).getByRole('button',{name:'Ouvrir',exact:true}).click();
  await page.getByText('D02 — Ouverture du diagnostic',{exact:true}).waitFor();
  let a2,b1;
  if(qualifyRealtime){
   assert.equal(scenario,'CHR-01');
   const [otherAgency]=await query('SELECT id FROM agencies WHERE id<>? AND is_active=TRUE ORDER BY id LIMIT 1',[admin.agency_id]);
   assert.ok(otherAgency);
   const role=await add("INSERT INTO roles(name,code,is_system,is_active) VALUES(?,?,FALSE,TRUE)",['Recette temps réel '+suffix,'CHR_RT_'+suffix]);
   await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code IN ('dashboard.view','service.order.view','service.diagnostic.view')",[role]);
   const observer=async(label,agency)=>{
    const email=label.toLowerCase()+'-'+suffix+'@test.invalid';
    const id=await add("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active) VALUES(?,'Recette',?,?,?,TRUE)",[agency,label,email,hash]);
    const membership=await add("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,TRUE,'ACTIVE')",[id,agency]);
    await pool.execute('INSERT INTO user_agency_roles(user_agency_id,role_id) VALUES(?,?)',[membership,role]);
    const observerPage=await browser.newPage({viewport:{width:1440,height:900}});
    const frames=[];
    observerPage.on('websocket',socket=>socket.on('framereceived',frame=>frames.push(String(frame.payload))));
    await observerPage.goto(origin+'/login');
    await observerPage.locator('input[type=email]').fill(email);
    await observerPage.locator('input[type=password]').fill(process.env.ADMIN_PASSWORD);
    await observerPage.getByRole('button',{name:'Se connecter',exact:true}).click();
    await observerPage.waitForURL('**/dashboard');
    await observerPage.getByRole('link',{name:/SAV & Ordres de Rép/}).click();
    await observerPage.getByRole('button',{name:'Diagnostics SAV',exact:true}).click();
    await observerPage.getByText(/diagnostic\(s\)|Aucun diagnostic/).first().waitFor();
    const until=Date.now()+4000;
    while(!frames.some(frame=>frame.startsWith('40/realtime,'))&&Date.now()<until)await new Promise(resolve=>setTimeout(resolve,80));
    assert.ok(frames.some(frame=>frame.startsWith('40/realtime,')),label+' ne reçoit pas la confirmation Socket.IO');
    return {viewer:observerPage,frames};
   };
   a2=await observer('A2',admin.agency_id);
   b1=await observer('B1',otherAgency.id);
   await a2.viewer.getByRole('row').filter({hasText:num}).getByRole('button',{name:'Ouvrir',exact:true}).click();
   await a2.viewer.getByText('D02 — Ouverture du diagnostic',{exact:true}).waitFor();
   assert.equal(await a2.viewer.getByText('Diagnostic gratuit',{exact:true}).count(),0);
   assert.equal(await b1.viewer.getByRole('row').filter({hasText:num}).count(),0);
  }
  await page.getByRole('checkbox',{name:'Agent Chromium '+suffix,exact:true}).check();
  await page.getByRole('button',{name:'Enregistrer l’équipe'}).click();
  await page.getByRole('radio',{name:paid?'Payant':'Gratuit',exact:true}).check();
  if(paid)await page.getByLabel('Tarif diagnostic HT').fill('25000');
  if(scenario==='CHR-08')await page.getByRole('checkbox',{name:/Déduire les frais/}).check();
  if(!paid)assert.equal(await page.getByLabel('Tarif diagnostic HT').count(),0);
  await page.getByRole('button',{name:'Enregistrer l’acceptation tarifaire'}).click();
  await page.getByText(paid?'Diagnostic payant':'Diagnostic gratuit',{exact:true}).waitFor();
  if(a2&&b1){
   await a2.viewer.getByText('Diagnostic gratuit',{exact:true}).waitFor();
   const matching=frame=>frame.includes('"workshop:diagnostic-updated"')&&frame.includes('"id":"'+diagnostic+'"')&&frame.includes('"section":"pricing"');
   assert.ok(a2.frames.some(matching));
   assert.equal(b1.frames.filter(matching).length,0);
   assert.equal(await b1.viewer.getByRole('row').filter({hasText:num}).count(),0);
   await a2.viewer.screenshot({path:join(proof,'A2-tarif-apres-evenement.png')});
   await b1.viewer.screenshot({path:join(proof,'B1-sans-diagnostic-A.png')});
   log('Temps réel WS, tarification visible A2 sans rechargement et aucune fuite B1',{diagnostic,transport:'ws'});
  }
  for(const width of [1440,1024,390]){
   await page.setViewportSize({width,height:900});
   await page.screenshot({path:join(proof,scenario+'-tarification-'+width+'.png')});
   log('Affichage D02',await page.evaluate(()=>({width:innerWidth,documentWidth:document.documentElement.scrollWidth})));
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button',{name:'Ouvrir le diagnostic',exact:true}).click();
  if(a2&&b1){
   const observer=a2.viewer.getByRole('dialog',{name:num});
   await observer.getByText('IN_PROGRESS',{exact:true}).waitFor();
   const opened=frame=>frame.includes('"workshop:diagnostic-updated"')&&frame.includes('"id":"'+diagnostic+'"')&&frame.includes('"activeStep":"D03"');
   assert.ok(a2.frames.some(opened));assert.equal(b1.frames.filter(opened).length,0);
   log('Ouverture visible A2 sans rechargement, événement absent pour B1');
  }
  await page.getByRole('button',{name:'Finaliser le diagnostic',exact:true}).click();
  const summary=paid?'Contrôle payant terminé':'Contrôle gratuit terminé';
  await page.getByLabel('Valeur',{exact:true}).fill(summary);
  await page.getByRole('button',{name:'Confirmer',exact:true}).click();
  await page.getByRole('button',{name:'Clôturer sans réparation',exact:true}).waitFor();
  if(a2&&b1){
   await a2.viewer.getByRole('dialog',{name:num}).getByText(summary,{exact:true}).waitFor();
   const completed=frame=>frame.includes('"workshop:diagnostic-updated"')&&frame.includes('"id":"'+diagnostic+'"')&&frame.includes('"activeStep":"D04"');
   assert.ok(a2.frames.some(completed));assert.equal(b1.frames.filter(completed).length,0);
   await a2.viewer.screenshot({path:join(proof,'A2-conclusion-apres-evenement.png')});
   log('Conclusion visible A2 sans rechargement, événement absent pour B1');
  }
  await page.getByRole('button',{name:'Ajouter une pièce',exact:true}).click();
  const picker=page.getByRole('dialog',{name:'Ajouter une pièce du catalogue'});
  await picker.getByPlaceholder('Filtrer le catalogue').fill(ref);
  await picker.locator('select').selectOption(part);
  const selected=await picker.locator('select option:checked').textContent();
  assert.ok(selected.includes('disponible : '+stock));
  assert.equal(await picker.getByLabel('Prix unitaire HT').inputValue(),'25000');
  await picker.getByLabel('Quantité',{exact:true}).fill('4');
  await page.screenshot({path:join(proof,scenario+'-prix-catalogue.png')});
  await picker.getByRole('button',{name:'Ajouter au chiffrage'}).click();
  await picker.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Valider le chiffrage'}).click();
  await page.getByRole('button',{name:'Émettre avec TVA'}).click();
  await page.getByText('Devis émis',{exact:true}).waitFor();
  await page.screenshot({path:join(proof,scenario+'-emis.png')});
  const [saved]=await query("SELECT d.status,d.quotation_number,i.quantity,i.unit_price,(SELECT COUNT(*) FROM part_movements WHERE part_id=i.part_id) movements,(SELECT COALESCE(SUM(reserved_stock),0) FROM part_stocks WHERE part_id=i.part_id) reserved FROM service_diagnostics d JOIN service_diagnostic_items i ON i.diagnostic_id=d.id WHERE d.id=?",[diagnostic]);
  assert.deepEqual([saved.status,Number(saved.quantity),Number(saved.unit_price),Number(saved.movements),Number(saved.reserved)],['QUOTED',4,25000,0,0]);
  assert.ok(saved.quotation_number);
  const invoiceResult=page.waitForResponse(response=>response.url().endsWith('/service-diagnostics/'+diagnostic+'/invoice')&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Facturer le diagnostic',exact:true}).click();
  assert.equal((await invoiceResult).status(),201);
  await page.getByText('Facture de diagnostic émise',{exact:true}).waitFor();
  await page.getByRole('dialog',{name:num}).getByRole('button',{name:'Fermer'}).click();
  await page.getByRole('button',{name:'Devis SAV',exact:true}).click();
  await page.getByRole('row').filter({hasText:num}).getByRole('button',{name:'Ouvrir',exact:true}).click();
  await page.getByRole('button',{name:'Enregistrer l’acceptation du devis',exact:true}).click();
  await page.waitForURL('**/service/repair-orders/*');
  await page.getByText(/Préparation/).first().waitFor();
  await page.screenshot({path:join(proof,scenario+'-or01.png')});
  const [result]=await query(`SELECT d.status,d.quotation_number,i.total,i.balance_due,i.repair_order_id,
   ro.workflow_step,ro.diagnostic_deduction_ht,ro.diagnostic_deduction_source_id,ro.estimated_total
   FROM invoices i JOIN service_diagnostics d ON d.id=i.service_diagnostic_id JOIN repair_orders ro ON ro.id=d.repair_order_id WHERE d.id=?`,[diagnostic]);
  const deduct=scenario==='CHR-08';
  assert.deepEqual([result.status,result.total,result.balance_due,result.repair_order_id,result.workflow_step,result.diagnostic_deduction_ht,result.estimated_total],['ACCEPTED','29500.00','29500.00',null,'OR01',deduct?'25000.00':'0.00',deduct?'88500.00':'118000.00']);
  assert.equal(result.diagnostic_deduction_source_id&&String(result.diagnostic_deduction_source_id),deduct?diagnostic:null);
  log('Facture autonome et OR après acceptation',{diagnostic,...result});
  await writeFile(join(proof,scenario+'.json'),JSON.stringify(steps,null,2)+'\n');
 }finally{
  await browser?.close();
  realtime.io.close();
  await new Promise(resolve=>server.close(resolve));
  await pool.end();
 }
};
main().catch(error=>{console.error(error);process.exitCode=1;});
