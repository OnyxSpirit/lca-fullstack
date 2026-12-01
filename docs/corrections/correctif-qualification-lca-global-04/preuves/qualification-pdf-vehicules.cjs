const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const { join } = require('node:path');
const { mkdir, writeFile } = require('node:fs/promises');
const load = file => import(pathToFileURL(process.cwd() + '/' + file).href);
const backend = createRequire(process.cwd() + '/package.json');
const supertest = backend('supertest');
const sharp = backend('sharp');

async function main() {
  assert.match(process.env.DB_NAME, /^lca_sav_magasin_03_test_reprise_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT, '127.0.0.1:33403');
  const proof = process.env.LCA_GLOBAL04_PROOF;
  const { createApp } = await load('src/app.ts');
  const { pool, query } = await load('src/config/database.ts');
  const { createMysqlActor } = await load('test/helpers/mysql-auth-session-fixture.ts');
  const insert = async (sql, args) => (await pool.execute(sql, args))[0].insertId;
  try {
    const suffix = Date.now().toString(36);
    const [concession] = await query('SELECT id FROM concessions ORDER BY id LIMIT 1');
    const agencyId = String(await insert('INSERT INTO agencies(concession_id,name,code) VALUES(?,?,?)',[concession.id,'PDF véhicules de recette','PV'+suffix]));
    const actor = await createMysqlActor({ label: 'PDF véhicules ' + suffix, agencyId, twoFactorVerified: true, permissions: [{ code: 'vehicles.view', scope: 'AGENCY' }] });
    const own = await createMysqlActor({ label: 'PDF véhicules OWN ' + suffix, agencyId, twoFactorVerified: true, permissions: [{ code: 'vehicles.view', scope: 'OWN' }] });
    const api = supertest(createApp());
    const fixture = `VPH-${suffix}`;
    const brand=await insert('INSERT INTO brands(name,code) VALUES(?,?)',['Marque illustration '+suffix,'B'+suffix]);
    const model=await insert('INSERT INTO models(brand_id,name) VALUES(?,?)',[brand,'Illustration contrôlée']);
    const version=await insert('INSERT INTO versions(model_id,name) VALUES(?,?)',[model,'Version distincte']);
    const illustration=await sharp({create:{width:470,height:260,channels:3,background:'#6f4ba9'}}).webp().toBuffer();
    const root = join(process.env.UPLOAD_DIR,'vehicles');
    await mkdir(root,{recursive:true});
    const illustrationName=fixture+'-catalogue.webp';
    await writeFile(join(root,illustrationName),illustration);
    const order=await insert('INSERT INTO vehicle_orders(order_number,brand_id,model_id,version_id,agency_id,quantity_ordered,client_request_id,created_by,illustration_path) VALUES(?,?,?,?,?,1,?,?,?)',
        [fixture+'-COMMANDE',brand,model,version,agencyId,randomUUID(),actor.userId,'/uploads/vehicles/'+illustrationName]);
    const vehicleId = await insert("INSERT INTO vehicles(agency_id,identity_brand,identity_model,vin,stock_number,status,year,engine) VALUES(?,'Marque de recette','Modèle photographié',?,?,'available',2024,'Électrique')",[agencyId,fixture,fixture]);
    const illustrationId = await insert("INSERT INTO vehicles(agency_id,version_id,vehicle_order_id,stock_number,status) VALUES(?,?,?,?,'ordered')",[agencyId,version,order,fixture+'-CAT']);
    const withoutPhotoId = await insert("INSERT INTO vehicles(agency_id,identity_brand,identity_model,stock_number,status) VALUES(?,'Marque de recette','Sans photo',?,'received')",[agencyId,fixture+'-SANS']);
    const showroom = await insert("INSERT INTO vehicle_locations(agency_id,name,type) VALUES(?,'Showroom de recette','SHOWROOM')",[agencyId]);
    await pool.execute('UPDATE vehicles SET vehicle_location_id=?,entry_date=CURDATE() WHERE id=?',[showroom,vehicleId]);
    for(let index=0;index<9;index++){
      await insert("INSERT INTO vehicles(agency_id,identity_brand,identity_model,stock_number,status) VALUES(?,'Marque de recette','Pagination',?,'received')",[agencyId,fixture+'-PAGE-'+index]);
    }
    for(const [index, format] of ['webp','jpeg','png'].entries()){
      const name = `${fixture}-${index}.${format}`;
      const color = ['#944241','#3a8b55','#304b88'][index];
      const file = await sharp({create:{width:index===1?320:520,height:index===1?500:320,channels:3,background:color}}).toFormat(format).toBuffer();
      await writeFile(join(root,name),file);
      await insert('INSERT INTO vehicle_images(vehicle_id,file_path,mime_type,file_size,sort_order,is_primary) VALUES(?,?,?,?,?,?)',[vehicleId,'/uploads/vehicles/'+name,'image/'+format,file.length,index,index===0]);
    }
    const fetchPdf = async (path, file) => {
      const response = await api.get(path).set('Authorization','Bearer '+actor.accessToken).buffer(true).parse((res,done)=>{const chunks=[];res.on('data',buffer=>chunks.push(buffer));res.on('end',()=>done(null,Buffer.concat(chunks)));});
      assert.equal(response.status,200,JSON.stringify(response.body));
      assert.equal(response.headers['content-type'],'application/pdf');
      await writeFile(join(proof,file),response.body);
    };
    await fetchPdf('/api/documents/business/vehicle/'+vehicleId+'/pdf','fiche-vehicule-formats-reels.pdf');
    await fetchPdf('/api/documents/business/vehicle/'+illustrationId+'/pdf','fiche-vehicule-illustration.pdf');
    await fetchPdf('/api/documents/business/vehicle/'+withoutPhotoId+'/pdf','fiche-vehicule-sans-photo.pdf');
    await fetchPdf('/api/vehicles/inventory/pdf?search='+fixture,'inventaire-vehicules-restructure.pdf');
    await fetchPdf('/api/vehicles/inventory/pdf?search=absent-'+fixture,'inventaire-vehicules-vide.pdf');
    await fetchPdf('/api/vehicles/inventory/pdf?presence=physical&search='+fixture,'inventaire-presence-physique.pdf');
    await fetchPdf('/api/vehicles/inventory/pdf?presence=ordered&vehicleOrderId='+order+'&search='+fixture,'inventaire-commande.pdf');
    await fetchPdf('/api/vehicles/inventory/pdf?locationType=SHOWROOM&assignment='+showroom+'&status=available&search='+fixture,'inventaire-showroom.pdf');
    const outside=await api.get('/api/vehicles/inventory/pdf?agencyId=1').set('Authorization','Bearer '+actor.accessToken);
    assert.equal(outside.status,403,outside.text);
    const forbidden=await api.get('/api/vehicles/inventory/pdf').set('Authorization','Bearer '+own.accessToken);
    assert.equal(forbidden.status,403,forbidden.text);
    console.log(JSON.stringify({cases:['COR-15','COR-16'],vehicleId,agencyId,formats:['WebP','JPEG','PNG'],foreignAgency:outside.status,ownInventory:forbidden.status}));
  } finally {
    await pool.end();
  }
}

main().catch(error => {console.error(error);process.exitCode=1;});
