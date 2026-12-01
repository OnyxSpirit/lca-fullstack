const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { pathToFileURL } = require('node:url');
const load = path => import(pathToFileURL(process.cwd() + '/' + path).href);
const supertest = createRequire(process.cwd() + '/package.json')('supertest');

async function main() {
  assert.match(process.env.DB_NAME, /^lca_sav_magasin_03_test_reprise_[0-9]+$/);
  assert.equal(process.env.DB_HOST + ':' + process.env.DB_PORT, '127.0.0.1:33403');
  const { createApp } = await load('src/app.ts');
  const { query, pool } = await load('src/config/database.ts');
  const { createMysqlActor } = await load('test/helpers/mysql-auth-session-fixture.ts');
  try {
    const [concession] = await query('SELECT id FROM concessions ORDER BY id LIMIT 1');
    const suffix = Date.now().toString(36);
    const insert = async (sql, values) => String((await pool.execute(sql, values))[0].insertId);
    const agencyId = await insert('INSERT INTO agencies(concession_id, name, code) VALUES(?, ?, ?)', [concession.id, 'Recette Showroom ' + suffix, 'RS' + suffix]);
    const actor = await createMysqlActor({ label: 'Retour ' + suffix, agencyId, twoFactorVerified: true, permissions: ['crm.prospect.view', 'showroom.view', 'showroom.visitor.update', 'showroom.status.update', 'crm.prospect.update'].map(code => ({ code, scope: 'AGENCY' })) });
    const vehicleId = await insert("INSERT INTO vehicles(agency_id,identity_brand,identity_model,vin,status,mileage) VALUES(?,'Recette','Showroom',?,'available',100)", [agencyId, 'RS' + suffix]);
    const visitId = await insert("INSERT INTO showroom_visits(origin,visitor_name,vehicle_id,agency_id,assigned_user_id,status) VALUES('showroom','Visiteur recette',?,?,?,'in_progress')", [vehicleId, agencyId, actor.userId]);
    const customerId = await insert("INSERT INTO customers(customer_code,agency_id,first_name,last_name) VALUES(?,?,'Client','Essai')",['CL'+suffix,agencyId]);
    const leadId = await insert("INSERT INTO leads(agency_id,customer_id,assigned_user_id,created_by,lead_type,status,priority,first_name,last_name) VALUES(?,?,?,?,'individual','new','medium','Client','Essai')",[agencyId,customerId,actor.userId,actor.userId]);
    await insert("INSERT INTO opportunities(lead_id,customer_id,assigned_user_id,title,stage) VALUES(?,?,?,'Essai du client','new')",[leadId,customerId,actor.userId]);
    await pool.execute('UPDATE showroom_visits SET customer_id=? WHERE id=?',[customerId,visitId]);
    const otherVisitId = await insert("INSERT INTO showroom_visits(origin,visitor_name,customer_id,agency_id,assigned_user_id,status) VALUES('showroom','Autre visite',?,?,?,'in_progress')",[customerId,agencyId,actor.userId]);
    const api = supertest(createApp());
    const http = (verb, path) => api[verb]('/api/showroom' + path).set('Authorization', 'Bearer ' + actor.accessToken);
    const report = (caseNumber, result) => console.log(JSON.stringify({case:'G04-'+caseNumber,...result}));
    const createDrive = changes => http('post','/'+visitId+'/test-drives').send({vehicleId,mileageOut:100,licenseNumber:'Permis fictif',durationMinutes:30,...changes});
    const invalidInputs = [
      [{scheduledAt:'date-invalide'},/date et heure/i],
      [{scheduledAt:new Date(Date.now()-3600000).toISOString()},/dans le passé/i],
      [{durationMinutes:0},/durée/i],
      [{durationMinutes:1441},/durée/i],
      [{mileageOut:-1},/kilométrage de départ/i],
    ];
    for (const [index,[changes,message]] of invalidInputs.entries()) {
      const rejected = await createDrive(changes);
      assert.equal(rejected.status,400,rejected.text);
      assert.match(rejected.body.message,message);
      const [count] = await query('SELECT COUNT(*) total FROM showroom_test_drives WHERE visit_id=?',[visitId]);
      assert.equal(Number(count.total),0);
      report(159+index,{status:400,message:rejected.body.message,rows:0});
    }
    const started = await http('post', '/' + visitId + '/test-drives').send({ vehicleId, mileageOut: 100, licenseNumber: 'Permis fictif', durationMinutes: 30 });
    assert.equal(started.status, 201, started.text);
    assert.equal(started.body.status, 'in_progress');
    const readProspect=()=>api.get('/api/leads/'+leadId).set('Authorization','Bearer '+actor.accessToken);
    const crmBefore=await readProspect();
    assert.equal(crmBefore.status,200,crmBefore.text);
    assert.equal(crmBefore.body.hasActiveTestDrive,true);
    const otherVisit=await http('get','/'+otherVisitId);
    assert.equal(otherVisit.status,200,otherVisit.text);
    assert.equal(otherVisit.body.visit.partyHasActiveTestDrive,true);
    const sameVehicle=await http('post','/'+otherVisitId+'/test-drives').send({vehicleId,mileageOut:100,licenseNumber:'Permis fictif',durationMinutes:30});
    assert.equal(sameVehicle.status,409,sameVehicle.text);
    assert.equal(sameVehicle.body.details?.code,'TEST_DRIVE_VEHICLE_CONFLICT');
    const details=await http('get','/'+visitId);
    assert.equal(details.status,200,details.text);
    assert.equal(String(details.body.testDrives[0].id),String(started.body.id));
    report(164,{status:details.status,driveId:String(started.body.id),versionlessVehicle:true});
    const route = '/test-drives/' + started.body.id + '/complete';
    const invalid = await http('patch', route).send({ mileageIn: 99 });
    assert.equal(invalid.status, 400, invalid.text);
    const [afterInvalid] = await query('SELECT status,returned_at FROM showroom_test_drives WHERE id=?',[started.body.id]);
    assert.deepEqual([afterInvalid.status,afterInvalid.returned_at],['in_progress',null]);
    report(165,{status:invalid.status,mileageOut:100,attemptedMileageIn:99,driveStatus:afterInvalid.status});
    const returned = await http('patch', route).send({ mileageIn: 102, customerFeedback: 'Retour fictif', internalNotes: 'Observation de recette' });
    assert.equal(returned.status, 200, returned.text);
    const [state] = await query('SELECT td.status,td.duration_minutes,TIMESTAMPDIFF(SECOND,td.started_at,td.returned_at) elapsed_seconds,td.customer_feedback,td.internal_notes,v.status vehicle_status,v.mileage,td.advisor_id FROM showroom_test_drives td JOIN vehicles v ON v.id=td.vehicle_id WHERE td.id=?', [started.body.id]);
    assert.ok(Number(state.elapsed_seconds) >= 0 && Number(state.elapsed_seconds) < 60);
    assert.deepEqual([state.status, state.vehicle_status, Number(state.mileage), String(state.advisor_id), state.customer_feedback, state.internal_notes], ['completed', 'available', 102, actor.userId, 'Retour fictif', 'Observation de recette']);
    const crmAfter=await readProspect();
    assert.equal(crmAfter.status,200,crmAfter.text);
    assert.equal(crmAfter.body.hasActiveTestDrive,false);
    const otherAfter=await http('get','/'+otherVisitId);
    assert.equal(otherAfter.body.visit.partyHasActiveTestDrive,false);
    console.log(JSON.stringify({case:'COR-17',crm:[true,false],showroom:[true,false],duplicate:sameVehicle.status,versionlessDetail:details.status}));
    const repeated = await http('patch', route).send({ mileageIn: 102 });
    assert.equal(repeated.status, 409, repeated.text);
    const [afterReplay] = await query('SELECT v.mileage FROM showroom_test_drives td JOIN vehicles v ON v.id=td.vehicle_id WHERE td.id=?',[started.body.id]);
    assert.equal(Number(afterReplay.mileage),102);
    report(166,{status:repeated.status,mileage:Number(afterReplay.mileage)});
    console.log(JSON.stringify({case:'COR-18', start:started.status, invalidMileage:invalid.status, close:returned.status, replay:repeated.status, ...state}));
    const plannedAt = new Date(Date.now()+86400000);
    plannedAt.setMilliseconds(0);
    const planned = await createDrive({scheduledAt:plannedAt.toISOString(),mileageOut:102});
    assert.equal(planned.status,201,planned.text);
    const drive = '/test-drives/'+planned.body.id;
    const readState = async () => (await query('SELECT status,UNIX_TIMESTAMP(scheduled_at) scheduled_epoch,duration_minutes,started_at,internal_notes FROM showroom_test_drives WHERE id=?',[planned.body.id]))[0];
    const initial = await readState();
    assert.deepEqual([initial.status,new Date(Number(initial.scheduled_epoch)*1000).toISOString(),Number(initial.duration_minutes),initial.started_at],['planned',plannedAt.toISOString(),30,null]);
    report(167,{status:planned.status,state:initial.status,duration:30});
    const revisedAt = new Date(plannedAt.getTime()+3600000).toISOString();
    const scheduled = await http('patch',drive+'/schedule').send({scheduledAt:revisedAt,durationMinutes:45});
    assert.equal(scheduled.status,200,scheduled.text);
    const revised = await readState();
    assert.deepEqual([revised.status,new Date(Number(revised.scheduled_epoch)*1000).toISOString(),Number(revised.duration_minutes)],['planned',revisedAt,45]);
    report(168,{status:scheduled.status,state:revised.status,scheduledAt:revisedAt,duration:45});
    const cancelled = await http('patch',drive+'/cancel').send({reason:'Indisponibilité du client fictif'});
    assert.equal(cancelled.status,200,cancelled.text);
    const final = await readState();
    assert.deepEqual([final.status,final.started_at,final.internal_notes],['cancelled',null,'Indisponibilité du client fictif']);
    report(169,{status:cancelled.status,state:final.status,reason:final.internal_notes});
    const startCancelled = await http('patch',drive+'/start').send({});
    assert.equal(startCancelled.status,409,startCancelled.text);
    assert.equal((await readState()).status,'cancelled');
    report(170,{status:startCancelled.status,state:'cancelled'});
  } finally {
    await pool.end();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
