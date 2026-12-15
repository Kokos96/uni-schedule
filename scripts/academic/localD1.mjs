// Isolated local D1 only. Run from repo root via tsx after plan.py.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {getPlatformProxy}=createRequire(new URL('../../workers/api/package.json', import.meta.url))('wrangler')
import {handleGetAcademicCalendar as calendar} from '../../workers/api/src/routes/academic.ts'
import {normalizeGroupHomoglyphs as norm} from '../../src/integrations/universities/lnu/lnuParser.ts'
import {computeAcademicSessionSummary as summary,getAcademicEventsForDate as day} from '../../src/utils/academicCalendar.ts'

const tmp=process.env.U59
const read=name=>JSON.parse(fs.readFileSync(tmp+'/'+name+'.json'))
const save=(name,value)=>fs.writeFileSync(tmp+'/'+name+'.json',JSON.stringify(value,null,2)+'\n')
const before=(await import(tmp+'/baseline/workers/api/src/routes/academic.ts')).handleGetAcademicCalendar
const baseline=read('public'), plan=read('dry'), prior=read('api')
const configPath=tmp+'/isolated-wrangler.json'
fs.writeFileSync(configPath,JSON.stringify({name:'u59-local',compatibility_date:'2025-05-01',d1_databases:[{binding:'DB',database_name:'local',database_id:'local'}]}))
const mf=await getPlatformProxy({configPath,envFiles:[],persist:false,remoteBindings:false})
const report={sha:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),metrics:[],plans:{},import:[],migrations:[]}
const stats=()=>({queries:0,read:0,written:0})
function count(out,r){
  out.queries++
  out.read+=r.meta.rows_read
  out.written+=r.meta.rows_written
}
try {
 const db=mf.env.DB
 async function batch(statements){
   const result=stats()
   for(let i=0;i<statements.length;i+=50){
     for(const r of await db.batch(statements.slice(i,i+50)))count(result,r)
   }
   return result
 }
 function insert(table,obj){
   const keys=Object.keys(obj)
   return db.prepare('INSERT INTO '+table+' ('+keys.join(',')+') VALUES ('+keys.map(()=>'?').join(',')+')').bind(...Object.values(obj))
 }
 const path='workers/api/migrations/'
 for(const file of fs.readdirSync(path).filter(f=>f.endsWith('.sql')).sort()){
   const sql=fs.readFileSync(path+file,'utf8').replace(/--.*$/gm,'')
   await batch(sql.split(';').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s)))
   report.migrations.push(file)
   if(file.startsWith('0011')){
     await db.prepare("INSERT OR IGNORE INTO universities VALUES ('lnu','LNU','LNU','Lviv','live',NULL)").run()
     await batch(baseline.groups.map(g=>insert('university_groups',{...g,university_id:'lnu',group_code:g.group_name,created_at:'2026-11-29'})))
     await batch(baseline.sources.map(s=>insert('academic_sources',s)))
     report.seed=await batch(baseline.events.map(e=>insert('academic_events',e)))
   }
 }
 async function probe(faculty,group,stage,measure=false){
   const url=new URL('https://local.invalid/api/academic/calendar')
   if(faculty)url.searchParams.set('facultyId',faculty)
   if(group)url.searchParams.set('group',group)
   const metrics=stats()
   const DB={prepare(sql){return {bind(...args){
     const run=async()=>{
       if(measure && !report.plans[stage+sql]){
         report.plans[stage+sql]=(await db.prepare('EXPLAIN QUERY PLAN '+sql).bind(...args).all()).results.map(r=>r.detail)
       }
       const r=await db.prepare(sql).bind(...args).all()
       count(metrics,r)
       return r
     }
     return {first:async()=>(await run()).results[0]??null,all:run}
   }}}}
   const response=await (stage==='before'?before:calendar)(url,{DB},{})
   const text=await response.text()
   assert.equal(response.status,200,text.slice(0,140))
   const data=JSON.parse(text)
   if(measure)report.metrics.push({stage,group,faculty,...metrics,bytes:Buffer.byteLength(text),events:data.events.length,status:data.scopeStatus})
   return data
 }
 const samples=[['1005','ФЕП-33с'],['1007','ІНА-35с'],['1007','ІНАМ-21с'],['1021','МВП-33с'],['1007','ФЕП-33с']]
 for(const pair of samples)await probe(...pair,'before',true)
 const size=async()=>({events:(await db.prepare('SELECT COUNT(*) n FROM academic_events').first()).n,bytes:(await db.prepare('SELECT 1').all()).meta.size_after})
 report.before=await size()
 const dirty=new Set(plan.delta.map(e=>e.faculty_id))
 async function apply(){
   const start=performance.now()
   const existing=await db.prepare('SELECT id,source_hash FROM academic_events').all()
   const seen=new Map(existing.results.map(r=>[r.id,r.source_hash]))
   const pending=plan.delta.filter(e=>{
     assert.equal(plan.provenance[e.id][3],e.source_hash)
     if(seen.has(e.id))assert.equal(seen.get(e.id),e.source_hash)
     return !seen.has(e.id)
   })
   const statements=pending.map(e=>insert('academic_events',e))
   if(pending.length)for(const f of dirty){
     statements.push(db.prepare(`UPDATE academic_sources SET coverage_status='PARTIAL',
       events_count=(SELECT COUNT(*) FROM academic_events WHERE university_id='lnu' AND faculty_id=?),
       covered_groups_count=(SELECT COUNT(DISTINCT group_id) FROM academic_events WHERE university_id='lnu' AND faculty_id=?),
       note='Часткове покриття. Окремі записи потребують перевірки.'
       WHERE university_id='lnu' AND faculty_id=?`).bind(f,f,f))
   }
   const result=await batch(statements)
   count(result,existing)
   report.import.push({...result,added:pending.length,ms:performance.now()-start})
 }
 await apply()
 report.after=await size()
 await apply()
 assert.equal(report.import[1].written,0)
 assert.equal(report.after.events,report.before.events+plan.delta.length)
 // Isolated failed atomic batch. A duplicate constraint must roll back the first insert.
 await assert.rejects(db.batch([insert('academic_events',{...plan.delta[0],id:'partial-probe'}),insert('academic_events',plan.delta[0])]))
 assert.equal((await size()).events,report.after.events)
 report.partialRollback=true
 for(const pair of samples)await probe(...pair,'after',true)
 const result={events:(await db.prepare('SELECT * FROM academic_events ORDER BY id').all()).results,
  sources:(await db.prepare('SELECT * FROM academic_sources ORDER BY faculty_id').all()).results,groups:baseline.groups}
 const groups=[],fixtures={}
 for(const prev of prior.groups){
   const expected=result.events.filter(e=>e.group_id===prev.groupId)
   const f=prev.catalog||expected[0]?.faculty_id||''
   const data=await probe(f,prev.group,'after')
   const scoped=data.events.filter(e=>e.scopeType==='group')
   const conflict=expected.some(e=>e.faculty_id!==f)
   if(conflict){
     assert.equal(data.scopeStatus,'invalid_scope')
     assert.equal(data.events.length,0)
   }else if(!f){
     assert.equal(data.scopeStatus,'university_only')
     assert.equal(data.events.length,5)
     assert(data.events.every(e=>e.scopeType==='university'))
   }else{
     assert.equal(data.scopeStatus,'ok',prev.group)
     assert.equal(norm(data.groupId),norm(prev.groupId))
     assert.deepEqual(scoped.map(e=>e.id).sort(),expected.map(e=>e.id).sort())
     assert(scoped.every(e=>e.facultyId===f && day(scoped,e.date).some(x=>x.id===e.id)))
   }
   const sum=summary(scoped,'2026-12-01')
   groups.push({group:prev.group,catalog:prev.catalog,course:prev.course,facultyId:f,owner:expected[0]?.faculty_id,
    exams:scoped.filter(e=>e.eventType==='exam').length,credits:scoped.filter(e=>e.eventType==='credit').length,
    upcoming:sum.upcomingExamsCount+sum.upcomingCreditsCount,personal:scoped.length,scope:data.scopeStatus})
   if(['ІНА-35с','МВП-33с','ІНАМ-21с','ФЕП-33с'].includes(prev.group))fixtures[prev.group]=data
 }
 assert.equal(groups.length,1752)
 report.keys=groups.length
 report.ok=groups.filter(g=>g.scope==='ok').length
 report.general=groups.filter(g=>g.scope==='university_only').length
 report.quarantined=groups.length-report.ok-report.general
 assert.equal(groups.find(g=>g.group==='ІНА-35с').upcoming,5)
 assert.equal(groups.find(g=>g.group==='ФЕП-33с').upcoming,9)
 save('afterFixtures',fixtures)
 save('afterApi',{groups,programs:prior.programs})
 save('afterSnapshot',result)
 save('localD1',report)
 console.log(report.metrics,report.import,report.ok)
} finally {await mf.dispose()}
