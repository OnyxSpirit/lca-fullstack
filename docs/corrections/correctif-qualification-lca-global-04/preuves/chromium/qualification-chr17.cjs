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
 const scenario=process.env.LCA_CHR05==='1'?'G04-CHR-05':process.env.LCA_CHR04==='1'?'G04-CHR-04':'CHR-17';
 assert.ok(process.env.LCA_HTTPS_ORIGIN && process.env.LCA_TLS_PIN);
 const paid=scenario!=='CHR-01';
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
  const operational=process.env.LCA_TEST_DRIVE==='1'||(process.env.LCA_DIRECT_SALE==='1'&&process.env.LCA_DIRECT_ASSIGN!=='1');
  if(operational){
   const commercialRole=await add('INSERT INTO roles(name,code,is_system,is_active) VALUES(?,?,FALSE,TRUE)',['Commercial de recette '+suffix,'RECETTE_SALES_'+suffix]);
   const membership=await add("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,TRUE,'ACTIVE')",[user,admin.agency_id]);
   await pool.execute('INSERT INTO user_agency_roles(user_agency_id,role_id) VALUES(?,?)',[membership,commercialRole]);
   await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code IN ('dashboard.view','crm.prospect.view','customers.view','vehicles.view','sales.view','showroom.view','showroom.visitor.update','showroom.status.update','showroom.assign','crm.prospect.update','crm.test_drive.create')",[commercialRole]);
   await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'OWN' FROM permissions WHERE code='sales.create'",[commercialRole]);
  }else{
  await pool.execute("INSERT INTO user_roles(user_id,role_id) SELECT ?,id FROM roles WHERE code='SUPER_ADMIN' AND is_system=TRUE",[user]);
  await pool.execute("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,TRUE,'ACTIVE')",[user,admin.agency_id]);
  await pool.execute("INSERT INTO user_agency_roles(user_agency_id,role_id) SELECT ua.id,r.id FROM user_agencies ua CROSS JOIN roles r WHERE ua.user_id=? AND ua.agency_id=? AND r.code='SUPER_ADMIN' AND r.is_system=TRUE",[user,admin.agency_id]);
  }
  const customer=await add("INSERT INTO customers(customer_code,agency_id,first_name,last_name,created_by) VALUES(?,?,'Client','Chromium',?)",['CHR'+suffix,admin.agency_id,admin.id]);
  const stock=scenario==='G04-CHR-05'?4:0;
  const ref='CHR-PR-'+suffix;
  const part=await add("INSERT INTO parts(reference,name,sale_price,is_active) VALUES(?, 'Pièce de recette', 25000, TRUE)",[ref]);
  const supplier=await add('INSERT INTO suppliers(name,code) VALUES(?,?)',['Fournisseur '+ref,'FS'+suffix]);
  const destination=await add("INSERT INTO locations(agency_id,name,type,is_active) VALUES(?,?,'warehouse',TRUE)",[admin.agency_id,ref]);
  const stockId=stock?await add('INSERT INTO part_stocks(part_id,agency_id,location_id,current_stock) VALUES(?,?,?,?)',[part,admin.agency_id,destination,stock]):null;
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
  if(operational)await page.waitForURL('**/dashboard');
  else{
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
  }
   const collect=async (pattern,button,file)=>{
    await page.evaluate(()=>{
     window.recettePdf=undefined;
     const create=URL.createObjectURL.bind(URL);
     URL.createObjectURL=blob=>{
      if(blob.type==='application/pdf')void blob.arrayBuffer().then(buffer=>{window.recettePdf=Array.from(new Uint8Array(buffer));});
      return create(blob);
     };
    });
    const arrived=page.waitForResponse(response=>pattern.test(new URL(response.url()).pathname));
    await page.getByRole('button',{name:button,exact:true}).click();
    const response=await arrived;
    assert.equal(response.status(),200);
    assert.match(response.headers()['content-type']??'',/^application\/pdf/);
    await page.waitForFunction(()=>window.recettePdf?.length>5);
    const pdf=Buffer.from(await page.evaluate(()=>window.recettePdf));
    assert.equal(pdf.subarray(0,5).toString(),'%PDF-');
    await writeFile(join(proof,file),pdf);
    const popups=page.context().pages().filter(open=>open!==page);
    await Promise.all(popups.map(open=>open.close()));
    return new URL(response.url());
   };
  if(process.env.LCA_TEST_DRIVE==='1'){
   const lastName='Essai '+suffix;
   const advisor=user;
   const visitName='Visite '+suffix;
   const vehicleId=await add("INSERT INTO vehicles(agency_id,identity_brand,identity_model,stock_number,status,mileage,is_commercial_stock) VALUES(?,'Recette','Essai',?,'available',100,TRUE)",[admin.agency_id,'ESSAI'+suffix]);
   const lead=await add("INSERT INTO leads(agency_id,customer_id,assigned_user_id,created_by,lead_type,status,priority,first_name,last_name) VALUES(?,?,?,?,'individual','new','medium','Client',?)",[admin.agency_id,customer,advisor,user,lastName]);
   await add("INSERT INTO opportunities(lead_id,customer_id,assigned_user_id,title,stage) VALUES(?,?,?,'Essai de recette','new')",[lead,customer,advisor]);
   const visitId=await add("INSERT INTO showroom_visits(origin,visitor_name,customer_id,vehicle_id,agency_id,assigned_user_id,status) VALUES('showroom',?,?,?,?,?,'in_progress')",[visitName,customer,vehicleId,admin.agency_id,advisor]);
   const otherName='Autre '+visitName;
   await add("INSERT INTO showroom_visits(origin,visitor_name,customer_id,agency_id,assigned_user_id,status) VALUES('showroom',?,?,?,?,'in_progress')",[otherName,customer,admin.agency_id,advisor]);
   const crm=await browser.newPage({viewport:{width:1440,height:1000}});
   const frames=[];
   crm.on('websocket',socket=>{
    assert.equal(new URL(socket.url()).protocol,'wss:');
    socket.on('framereceived',frame=>frames.push(String(frame.payload)));
   });
   await crm.goto(origin+'/login');
   await crm.locator('input[type=email]').fill(email);
   await crm.locator('input[type=password]').fill(process.env.ADMIN_PASSWORD);
   await crm.getByRole('button',{name:'Se connecter',exact:true}).click();
   await crm.waitForURL('**/dashboard');
   await crm.goto(origin+'/crm');
   await crm.getByPlaceholder('Rechercher par nom, téléphone, modèle...').fill(lastName);
   await crm.getByRole('link',{name:'Ouvrir le prospect Client '+lastName,exact:true}).click();
   await crm.getByRole('button',{name:'Créer un essai',exact:true}).click();
   const crmModal=crm.getByRole('dialog',{name:'Planifier un essai routier'});
   await crmModal.waitFor();
   const warning=crmModal.getByText(/Un essai routier est déjà en cours/);
   assert.equal(await warning.count(),0);

   const respond=(url,method)=>page.waitForResponse(response=>new URL(response.url()).pathname.endsWith(url)&&response.request().method()===method);
   await page.goto(origin+'/showroom');
   await page.getByRole('button',{name:'Tous',exact:true}).click();
   await page.getByPlaceholder('Nom ou téléphone').fill(suffix);
   const card=(name)=>page.getByText(new RegExp('· '+name+'$')).locator('xpath=../../..');
   const target=card(visitName);
   await target.getByRole('button',{name:'Planifier essai',exact:true}).click().catch(async error=>{
    log('File Showroom avant planification',{text:(await page.locator('main').innerText()).slice(-1700)});
    throw error;
   });
   const plan=page.getByRole('dialog',{name:'Planifier un essai routier'});
   await plan.getByLabel(/^Véhicule/).selectOption(vehicleId);
   await plan.getByLabel(/Numéro du permis/).fill('Permis fictif');
   const vehiclePlan=respond('/showroom/'+visitId+'/test-drives','POST');
   await plan.getByRole('button',{name:'Réserver l’essai',exact:true}).click();
   const booked=await vehiclePlan;
   assert.equal(booked.status(),201,await booked.text());
   const drive=await booked.json();
   if(drive.status==='planned'){
    await target.locator('summary[aria-label="Actions secondaires"]').click();
    await target.getByRole('button',{name:'Voir le détail',exact:true}).click();
    const detail=page.getByRole('dialog',{name:'Détail de la visite'});
    const startButton=detail.getByRole('button',{name:'Démarrer l’essai',exact:true});
    await startButton.waitFor();
    const started=respond('/test-drives/'+drive.id+'/start','PATCH');
    await startButton.click();
    const startResponse=await started;
    assert.ok(startResponse.ok(),await startResponse.text());
    await detail.getByRole('button',{name:'Fermer',exact:true}).click();
   }else assert.equal(drive.status,'in_progress');
   await warning.waitFor();
   await card(otherName).getByText('Autre essai routier en cours pour ce prospect ou client',{exact:true}).waitFor();
   assert.equal(await crmModal.locator('option[value="'+vehicleId+'"]:not([disabled])').count(),0);
   log('Essai actif détecté dans le CRM et sur une autre visite Showroom',{driveId:drive.id,vehicleId});
   await target.getByRole('button',{name:'Retour d’essai',exact:true}).click();
   const returned=page.getByRole('dialog',{name:'Retour d’essai routier'});
   await returned.getByLabel(/Kilométrage de retour/).fill('102');
   await returned.getByLabel('Avis du client').fill('Retour fictif');
   const ended=respond('/test-drives/'+drive.id+'/complete','PATCH');
   await returned.getByRole('button',{name:'Terminer l’essai',exact:true}).click();
   const completeResponse=await ended;
   assert.ok(completeResponse.ok(),await completeResponse.text());
   await warning.waitFor({state:'hidden'});
   await target.getByRole('button',{name:'Retour d’essai',exact:true}).waitFor({state:'hidden'});
   assert.ok(frames.some(frame=>frame.startsWith('40/realtime,')));
   const [result]=await query('SELECT td.status,v.status vehicle_status,v.mileage,TIMESTAMPDIFF(SECOND,td.started_at,td.returned_at) elapsed FROM showroom_test_drives td JOIN vehicles v ON v.id=td.vehicle_id WHERE td.id=?',[drive.id]);
   assert.deepEqual([result.status,result.vehicle_status,Number(result.mileage)],['completed','available',102]);
   assert.ok(Number(result.elapsed)<1800);
   log('Retour anticipé visible dans les deux sessions sans rechargement',{driveId:drive.id,...result});
   await writeFile(join(proof,'ESSAI.json'),JSON.stringify(steps,null,2)+'\n');
   return;
  }
  if(process.env.LCA_DIRECT_SALE==='1'){
   const lastName='Vente directe '+suffix;
   let assignee=user;
   if(process.env.LCA_DIRECT_ASSIGN==='1'){
    const code='CHRSALE_'+suffix;
    assignee=await add("INSERT INTO users(agency_id,first_name,last_name,email,password_hash,is_active) VALUES(?,'Commercial',?,?,?,TRUE)",[admin.agency_id,lastName,code+'@test.invalid',hash]);
    const role=await add('INSERT INTO roles(name,code,is_system,is_active) VALUES(?,?,FALSE,TRUE)',['Commercial '+suffix,code]);
    const assignment=await add("INSERT INTO user_agencies(user_id,agency_id,is_primary,status) VALUES(?,?,TRUE,'ACTIVE')",[assignee,admin.agency_id]);
    await pool.execute('INSERT INTO user_agency_roles(user_agency_id,role_id) VALUES(?,?)',[assignment,role]);
    await pool.execute("INSERT INTO role_permissions(role_id,permission_id,scope) SELECT ?,id,'AGENCY' FROM permissions WHERE code='sales.create'",[role]);
   }
   await pool.execute('UPDATE customers SET last_name=? WHERE id=?',[lastName,customer]);
   const lead=await add("INSERT INTO leads(agency_id,customer_id,assigned_user_id,created_by,status,priority,lead_type,first_name,last_name) VALUES(?,?,?,?,'new','medium','individual','Client',?)",[admin.agency_id,customer,assignee,user,lastName]);
   const opportunity=await add("INSERT INTO opportunities(lead_id,customer_id,assigned_user_id,title,stage) VALUES(?,?,?,'Recette vente directe','new')",[lead,customer,assignee]);
   const stockCode='VDR'+suffix;
   const vehicleId=await add("INSERT INTO vehicles(agency_id,identity_brand,identity_model,stock_number,status,sale_price,purchase_price,is_commercial_stock) VALUES(?,'Recette','Vente directe',?,'available',10000000,5000000,TRUE)",[admin.agency_id,stockCode]);
   await page.goto(origin+'/crm');
   await page.getByPlaceholder('Rechercher par nom, téléphone, modèle...').fill(lastName);
   await page.getByRole('link',{name:'Ouvrir le prospect Client '+lastName,exact:true}).click();
   await page.getByRole('button',{name:'Créer une vente directe',exact:true}).click();
   const sales=page.getByRole('dialog',{name:'Créer une vente automobile'});
   await sales.getByRole('button',{name:'Suivant',exact:true}).click();
   await sales.getByRole('button',{name:new RegExp(stockCode)}).click();
   await sales.getByRole('button',{name:'Suivant',exact:true}).click();
   if(process.env.LCA_DIRECT_ASSIGN==='1')await sales.getByLabel(/^Commercial actif et autorisé/).selectOption(assignee);
   await sales.locator('select:has(option[value="NOT_APPLICABLE"])').selectOption('NOT_APPLICABLE');
   await sales.getByRole('button',{name:'Suivant',exact:true}).click();
   const submitted=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/sales')&&response.request().method()==='POST');
   await sales.getByRole('button',{name:'Enregistrer la vente',exact:true}).click();
   const response=await submitted;
   assert.ok(response.ok(),await response.text());
   const [record]=await query('SELECT s.sale_number,s.quotation_id,s.status,o.stage,v.status vehicle_status FROM sales s JOIN opportunities o ON o.id=s.opportunity_id JOIN sale_items i ON i.sale_id=s.id JOIN vehicles v ON v.id=i.vehicle_id WHERE o.id=? AND v.id=?',[opportunity,vehicleId]);
   assert.deepEqual([record.quotation_id,record.status,record.stage,record.vehicle_status],[null,'reserved','won','reserved']);
   await page.goto(origin+'/sales');
   await page.getByText(record.sale_number,{exact:true}).first().waitFor();
   await page.screenshot({path:join(proof,'G04-CHR-18-vente.png')});
   log('Vente directe créée dans le CRM et retrouvée dans Ventes',{opportunity,vehicleId,...record});
   await writeFile(join(proof,'VENTE-DIRECTE.json'),JSON.stringify(steps,null,2)+'\n');
   return;
  }
  if(process.env.LCA_PROSPECT_PDF==='1'){
   const lastName='Chromium '+suffix;
   const lead=await add("INSERT INTO leads(agency_id,assigned_user_id,created_by,lead_type,status,priority,first_name,last_name,email,phone,notes) VALUES(?,?,?,'individual','new','medium','Prospect',?,?,?,?)",[admin.agency_id,user,user,lastName,'prospect-'+suffix+'@test.invalid','060000008','Souhaite un véhicule électrique et une reprise.']);
   await add("INSERT INTO opportunities(lead_id,assigned_user_id,title,stage,expected_value,probability,notes) VALUES(?,?,?,'new',25000000,75,?)",[lead,user,'Véhicule électrique de recette','Note commerciale de recette']);
   await page.goto(origin+'/crm');
   await page.getByPlaceholder('Rechercher par nom, téléphone, modèle...').fill(lastName);
   await page.getByRole('link',{name:'Ouvrir le prospect Prospect '+lastName,exact:true}).click();
   await collect(new RegExp('/leads/'+lead+'/official-pdf$'),'Imprimer la fiche','G04-CHR-17-prospect.pdf');
   log('Fiche prospect imprimée depuis Chromium',{lead,lastName,budget:25000000,probability:75});
   await writeFile(join(proof,'PROSPECT-PDF.json'),JSON.stringify(steps,null,2)+'\n');
   return;
  }
  if(process.env.LCA_VEHICLE_PDF==='1'){
   const sharp=fromBackend('sharp');
   const brand='Documents Chromium '+suffix;
   const ids=[];
   for(const [index,status] of ['available','received'].entries()){
    const stockNumber='PV'+suffix+index;
    const vehicleId=await add('INSERT INTO vehicles(agency_id,identity_brand,identity_model,stock_number,status,year,is_commercial_stock) VALUES(?,?,?,?,?,2024,TRUE)',[admin.agency_id,brand,'Modèle '+index,stockNumber,status]);
    ids.push(vehicleId);
    const relative='vehicles/'+stockNumber+'.webp';
    await mkdir(join(process.env.UPLOAD_DIR,'vehicles'),{recursive:true});
    const picture=await sharp({create:{width:450,height:310,channels:3,background:index?'#3a8b55':'#304b88'}}).webp().toBuffer();
    await writeFile(join(process.env.UPLOAD_DIR,relative),picture);
    await add('INSERT INTO vehicle_images(vehicle_id,file_path,mime_type,file_size,sort_order,is_primary) VALUES(?,?,?,?,0,TRUE)',[vehicleId,'/uploads/'+relative,'image/webp',picture.length]);
   }
   await page.goto(origin+'/vehicles/'+ids[0]);
   await collect(new RegExp('/documents/business/vehicle/'+ids[0]+'/pdf$'),'Fiche A4','G04-CHR-14-fiche.pdf');
   log('Fiche A4 photographiée ouverte depuis Chromium',{vehicleId:ids[0]});
   await page.goto(origin+'/vehicles');
   const search=page.getByPlaceholder('Rechercher par marque, modèle, VIN, immatriculation...');
   await search.fill(brand);
   await page.getByText(brand,{exact:false}).first().waitFor();
   const url=await collect(/\/vehicles\/inventory\/pdf$/,'Inventaire PDF','G04-CHR-15-inventaire.pdf');
   assert.equal(url.searchParams.get('search'),brand);
   log('Inventaire photographié ouvert depuis Chromium',{brand,ids});
   await writeFile(join(proof,'VEHICULES-PDF.json'),JSON.stringify(steps,null,2)+'\n');
   return;
  }
  if(process.env.LCA_REFERENCES==='1'){
   await page.goto(origin+'/settings?tab=documents');
   await page.getByRole('textbox',{name:'Rechercher une catégorie documentaire'}).fill('CLIENTS_IDENTITE');
   await page.getByText('CLIENTS_IDENTITE',{exact:true}).first().waitFor();
   await page.getByRole('textbox',{name:'Rechercher un type de document'}).fill('PIECE_D_IDENTITE');
   await page.getByText(/^PIECE_D_IDENTITE · /).first().waitFor();
   await page.screenshot({path:join(proof,'G04-CHR-06-GED.png')});
   log('Codes français de la catégorie et du type GED affichés',{category:'CLIENTS_IDENTITE',type:'PIECE_D_IDENTITE'});

   await page.goto(origin+'/settings?tab=delivery-checklist');
   await page.getByRole('textbox',{name:'Rechercher une catégorie de checklist'}).fill('PREPARATION_DU_VEHICULE');
   await page.getByText('PREPARATION_DU_VEHICULE',{exact:true}).first().waitFor();
   await page.getByRole('textbox',{name:'Rechercher un type de checklist'}).fill('NETTOYAGE_INTERIEUR');
   await page.getByText('NETTOYAGE_INTERIEUR',{exact:true}).first().waitFor();
   await page.screenshot({path:join(proof,'G04-CHR-07-checklist.png')});
   log('Codes français de la catégorie et du type Checklist affichés',{category:'PREPARATION_DU_VEHICULE',type:'NETTOYAGE_INTERIEUR'});

   await page.goto(origin+'/settings?tab=suppliers');
   const name='Fournisseur Chromium '+suffix;
   await page.getByPlaceholder('Nom',{exact:true}).fill(name);
   await page.getByPlaceholder('Téléphone',{exact:true}).fill('060000001');
   await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
   await page.getByText('Fournisseur créé',{exact:true}).waitFor();
   const search=page.getByPlaceholder('Rechercher nom, code, contact, téléphone…');
   await search.fill(name);
   await page.getByText(name,{exact:true}).locator('xpath=../../..').getByRole('button',{name:'Modifier',exact:true}).click();
   await page.getByPlaceholder('Téléphone',{exact:true}).fill('060000002');
   await page.getByRole('button',{name:'Enregistrer',exact:true}).click();
   await page.getByText('Fournisseur modifié',{exact:true}).waitFor();
   const [record]=await query('SELECT id,code,phone FROM suppliers WHERE name=?',[name]);
   assert.equal(record.phone,'060000002');
   assert.ok(record.code);
   await page.screenshot({path:join(proof,'G04-CHR-08-fournisseur.png')});
   log('Fournisseur créé puis modifié depuis Chromium',{supplierId:record.id,code:record.code,phone:record.phone});
   await writeFile(join(proof,'REFERENTIELS.json'),JSON.stringify(steps,null,2)+'\n');
   return;
  }
  await page.getByRole('link',{name:/Pièces de Rechange/}).click();
  if(scenario==='G04-CHR-05'){
   await page.getByRole('button',{name:'Ventes directes',exact:true}).click();
   await page.getByRole('button',{name:'Nouvelle vente',exact:true}).click();
   const saleForm=page.getByRole('dialog',{name:'Nouvelle vente directe'});
   await saleForm.getByLabel(/^Client/).selectOption(customer);
   await saleForm.getByLabel(/^Pièce/).selectOption(part);
   await saleForm.getByLabel(/^Emplacement/).selectOption(stockId);
   await saleForm.getByLabel('Quantité',{exact:true}).fill('2');
   await saleForm.getByRole('group',{name:'Remise de la ligne'}).getByRole('spinbutton').fill('2000');
   await saleForm.getByRole('button',{name:'Ajouter la pièce',exact:true}).click();
   const rebate=saleForm.getByRole('group',{name:'Remise globale après les remises de ligne'});
   await rebate.getByRole('combobox').selectOption('percent');
   await rebate.getByRole('spinbutton').fill('5');
   const savedSale=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/part-sales')&&response.request().method()==='POST');
   await saleForm.getByRole('button',{name:'Réserver et facturer',exact:true}).click();
   const saleResponse=await savedSale;
   assert.equal(saleResponse.status(),201,await saleResponse.text());
   const sale=await saleResponse.json();
   const [record]=await query('SELECT i.subtotal,i.discount_total,i.tax_total,i.total,i.status,s.current_stock,s.reserved_stock FROM part_sales p JOIN invoices i ON i.id=p.invoice_id JOIN part_stocks s ON s.id=? WHERE p.id=?',[stockId,sale.id]);
   assert.equal(Number(record.subtotal),50000);
   assert.equal(Number(record.discount_total),4400);
   assert.equal(Number(record.total),45600+Number(record.tax_total));
   assert.deepEqual([record.status,Number(record.current_stock),Number(record.reserved_stock)],['issued',4,2]);
   log('Vente directe remisée et facture émises depuis Chromium',{saleId:sale.id,...record});
   await page.screenshot({path:join(proof,scenario+'-facture.png')});
   await writeFile(join(proof,scenario+'.json'),JSON.stringify(steps,null,2)+'\n');
   return;
  }
  await page.getByRole('button',{name:'Devis Magasin',exact:true}).click();
  await page.getByRole('button',{name:'Nouveau devis',exact:true}).click();
  await page.getByRole('dialog',{name:'Nouveau devis Magasin'}).locator('select').nth(0).selectOption(customer);
  await page.getByPlaceholder('Référence ou désignation').fill(ref);
  await page.getByRole('dialog',{name:'Nouveau devis Magasin'}).locator('select').nth(1).selectOption(part);
  await page.getByLabel('Quantité demandée').fill('4');
  const discounted=scenario==='G04-CHR-04';
  if(discounted){
   const line=page.getByRole('group',{name:'Remise de la ligne'});
   await line.getByRole('combobox').selectOption('percent');
   await line.getByRole('spinbutton',{name:'Pourcentage (%)'}).fill('101');
   await page.getByRole('button',{name:'Ajouter sans réserver'}).click();
   await page.getByText('La remise est hors des limites de la ligne.',{exact:true}).waitFor();
   assert.equal(await page.getByRole('button',{name:'Retirer',exact:true}).count(),0);
   log('Une remise de 101 % est refusée avant l’ajout de la ligne');
   await line.getByRole('spinbutton',{name:'Pourcentage (%)'}).fill('10');
  }
  await page.getByRole('button',{name:'Ajouter sans réserver'}).click();
  if(discounted){
   const global=page.getByRole('group',{name:'Remise globale après les remises de ligne'});
   await global.getByRole('spinbutton',{name:'Montant HT (FCFA)'}).fill('5000');
   await page.screenshot({path:join(proof,'G04-CHR-04-remises.png')});
  }
  const draft=page.waitForResponse(response=>response.url().endsWith('/part-quotations')&&response.request().method()==='POST');
  await page.getByRole('button',{name:'Créer le brouillon'}).click();
  const created=await draft;
  assert.equal(created.status(),201);
  const {id,number}=await created.json();
  const detail=page.getByRole('dialog',{name:number});
  const row=detail.getByRole('row').filter({hasText:ref});
  await row.waitFor();
  assert.deepEqual((await row.getByRole('cell').allTextContents()).slice(1,4).map(Number),[4,stock,Math.max(4-stock,0)]);
  const issued=page.waitForResponse(response=>new URL(response.url()).pathname.endsWith('/part-quotations/'+id+'/issue')&&response.request().method()==='POST');
  await detail.getByRole('button',{name:'Émettre le devis'}).click();
  const issueResponse=await issued;
  assert.ok(issueResponse.ok(),await issueResponse.text());
  const pdf=page.waitForResponse(response=>response.url().endsWith('/part-quotations/'+id+'/document'));
  await detail.getByRole('button',{name:'Consulter le PDF'}).click();
  const document=await pdf;
  assert.equal(document.status(),200);
  assert.match(document.headers()['content-type']??'',/^application\/pdf/);
  const accessToken=await page.evaluate(()=>localStorage.getItem('lca-access-token'));
  assert.ok(accessToken);
  const buffer=Buffer.from(await page.evaluate(async({id,accessToken})=>{
    const response=await fetch('/api/part-quotations/'+id+'/document',{headers:{Authorization:'Bearer '+accessToken}});
    if(!response.ok)throw Error('Lecture PDF: '+response.status);
    return Array.from(new Uint8Array(await response.arrayBuffer()));
  },{id,accessToken}));
  assert.equal(buffer.subarray(0,4).toString(),'%PDF');
  await writeFile(join(proof,scenario+'-devis.pdf'),buffer);
  await page.screenshot({path:join(proof,scenario+'-emis.png')});
  const [saved]=await query("SELECT q.status,i.quantity,i.unit_price,(SELECT COUNT(*) FROM part_movements WHERE part_id=i.part_id) movements,(SELECT COALESCE(SUM(reserved_stock),0) FROM part_stocks WHERE part_id=i.part_id) reserved FROM part_quotations q JOIN part_quotation_items i ON i.quotation_id=q.id WHERE q.id=?",[id]);
  assert.deepEqual([saved.status,Number(saved.quantity),Number(saved.unit_price),Number(saved.movements),Number(saved.reserved)],['ISSUED',4,25000,0,0]);
  log('Émission et postconditions SQL',{id,number,stock,missing:Math.max(4-stock,0),...saved});
  if(discounted){
   const [amounts]=await query('SELECT q.subtotal,q.discount_total,i.discount,i.line_total FROM part_quotations q JOIN part_quotation_items i ON i.quotation_id=q.id WHERE q.id=?',[id]);
   assert.deepEqual(Object.values(amounts).map(Number),[85000,15000,15000,85000]);
   log('Remise de ligne de 10 % et remise globale de 5 000 FCFA vérifiées',{id,...amounts});
   await writeFile(join(proof,scenario+'.json'),JSON.stringify(steps,null,2)+'\n');
   return;
  }
  const respond=(path,method)=>page.waitForResponse(response=>new URL(response.url()).pathname.endsWith(path)&&response.request().method()===method);
  const accepted=respond('/part-quotations/'+id+'/accept','POST');
  await detail.getByRole('button',{name:'Enregistrer l’acceptation',exact:true}).click();
  const acceptResponse=await accepted;
  assert.equal(acceptResponse.status(),201);
  const customerOrder=await acceptResponse.json();
  await detail.getByRole('button',{name:'Commander pour ce besoin',exact:true}).click();
  const purchaseForm=page.getByRole('dialog',{name:'Créer une commande fournisseur'});
  await purchaseForm.getByLabel('Fournisseur').selectOption(supplier);
  await purchaseForm.getByLabel('Prix achat unitaire').fill('10000');
  const createdPurchase=respond('/purchase-orders','POST');
  await purchaseForm.getByRole('button',{name:'Créer le brouillon'}).click();
  const purchaseResponse=await createdPurchase;
  assert.equal(purchaseResponse.status(),201);
  const purchase=await purchaseResponse.json();
  const [linked]=await query('SELECT link.quantity_committed FROM part_customer_order_supply_links link JOIN purchase_order_items item ON item.id=link.purchase_order_item_id JOIN part_customer_order_items need ON need.id=link.customer_order_item_id WHERE item.purchase_order_id=? AND need.customer_order_id=?',[purchase.id,customerOrder.id]);
  assert.equal(Number(linked.quantity_committed),4);
  log('Achat lié à la commande client',{purchaseId:purchase.id,customerOrderId:customerOrder.id,quantity:4});
  const purchaseRow=page.getByRole('row').filter({hasText:purchase.orderNumber});
  const sent=respond('/purchase-orders/'+purchase.id+'/status','PATCH');
  await purchaseRow.getByRole('button',{name:'Envoyer',exact:true}).click();
  assert.equal((await sent).status(),200);
  await purchaseRow.getByRole('button',{name:'Réceptionner',exact:true}).click();
  const receiveForm=page.getByRole('dialog',{name:'Réception fournisseur'});
  await receiveForm.getByLabel('Emplacement').selectOption(destination);
  const [purchaseItem]=await query('SELECT id FROM purchase_order_items WHERE purchase_order_id=?',[purchase.id]);
  await receiveForm.getByLabel(/Ligne/).selectOption(String(purchaseItem.id));
  await receiveForm.getByLabel('Quantité reçue').fill('4');
  const received=respond('/purchase-orders/'+purchase.id+'/receipts','POST');
  await receiveForm.getByRole('button',{name:'Valider la réception'}).click();
  assert.equal((await received).status(),201);
  await page.getByRole('button',{name:'Devis Magasin',exact:true}).click();
  await page.getByRole('row').filter({hasText:number}).getByRole('button',{name:'Ouvrir',exact:true}).click();
  await detail.getByRole('row').filter({hasText:ref}).getByRole('button',{name:/^Réserver/}).click().catch(async error=>{
   log('État du devis avant réservation',{text:await detail.innerText()});
   throw error;
  });
  await page.getByLabel('Valeur',{exact:true}).fill('4');
  const reserved=respond('/part-customer-orders/'+customerOrder.id+'/reservations','POST');
  await page.getByRole('button',{name:'Confirmer',exact:true}).click();
  assert.equal((await reserved).status(),201);
  for(const [quantity,status] of [[1,'PARTIALLY_DELIVERED'],[3,'DELIVERED']]){
   await detail.getByRole('button',{name:'Livrer le reliquat',exact:true}).click();
   await page.getByLabel('Valeur',{exact:true}).fill(String(quantity));
   const delivered=respond('/part-customer-orders/'+customerOrder.id+'/deliveries','POST');
   await page.getByRole('button',{name:'Confirmer',exact:true}).click();
   const response=await delivered;
   assert.equal(response.status(),201);
   const delivery=await response.json();
   assert.equal(delivery.status,status);
   log('Livraison depuis Chromium',{quantity,status,id:delivery.id});
  }
  const [final]=await query('SELECT quantity_received,quantity_delivered FROM part_customer_order_items WHERE customer_order_id=?',[customerOrder.id]);
  assert.deepEqual(Object.values(final).map(Number),[4,4]);
  await page.screenshot({path:join(proof,scenario+'-livre.png')});
  await writeFile(join(proof,scenario+'.json'),JSON.stringify(steps,null,2)+'\n');
 }finally{
  await browser?.close();
  realtime.io.close();
  await new Promise(resolve=>server.close(resolve));
  await pool.end();
 }
};
main().catch(error=>{console.error(error);process.exitCode=1;});
