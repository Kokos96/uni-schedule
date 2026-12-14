import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {handleGetAcademicCalendar as get} from '../../../../workers/api/src/routes/academic.ts'
import {computeAcademicSessionSummary as summary,getAcademicEventsForDate as day,getKyivIsoDate} from '../../../../src/utils/academicCalendar.ts'
import {LNU_ACADEMIC_CATALOG as programs} from '../../../../src/data/lnuAcademicCatalog.ts'
import {parseLnuScheduleHtml} from '../../../../src/integrations/universities/lnu/lnuParser.ts'
const tmp=process.env.U59, raw=JSON.parse(fs.readFileSync(tmp+'/public.json'))
const db=new DatabaseSync(':memory:')
const migrations='workers/api/migrations/'
const insert=(table,obj)=>db.prepare('INSERT INTO '+table+' ('+Object.keys(obj).join(',')+') VALUES ('+Object.keys(obj).map(()=>'?').join(',')+')').run(...Object.values(obj))
for(const f of fs.readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
 db.exec(fs.readFileSync(migrations+f,'utf8'))
 if(f.startsWith('0011')){
 db.exec("INSERT OR IGNORE INTO universities VALUES ('lnu','LNU','LNU','Lviv','live',NULL)")
 for(const g of raw.groups)insert('university_groups',{...g,university_id:'lnu',group_code:g.group_name,created_at:'2026-11-29'})
 for(const e of raw.events)insert('academic_events',e)
 for(const s of raw.sources)insert('academic_sources',s)
 }
}
let calls,rows,fail
const plans={}
const DB={prepare(sql){return {bind(...args){
 function run(){
 if(fail&&sql.includes('FROM academic_events'))throw Error(fail)
 const result=db.prepare(sql).all(...args)
 calls++;rows+=result.length
 const table=sql.match(/FROM (\w+)/)?.[1]
 if(!plans[table])plans[table]=db.prepare('EXPLAIN QUERY PLAN '+sql).all(...args).map(x=>x.detail)
 return result}
 return {first:()=>run()[0]??null,all:()=>({results:run()})}
}}}}
async function probe(facultyId,group){
 calls=rows=0
 const u=new URL('https://local.invalid/api/academic/calendar')
 u.search=new URLSearchParams({universityId:'lnu',facultyId,group})
 const r=await get(u,{DB},{})
 const data=await r.json(),all=data.events??[],list=all.filter(e=>['exam','credit'].includes(e.eventType))
 const sum=summary(all,'2026-12-01')
 for(const e of list)assert(day(all,e.date).some(x=>x.id===e.id))
 return {data,info:{group,facultyId,status:r.status,groupId:data.groupId,calls,rows,source:data.facultySource?.coverageStatus,personal:list.length,owners:[...new Set(list.map(e=>e.facultyId))],exams:list.filter(e=>e.eventType==='exam').length,credits:list.filter(e=>e.eventType==='credit').length,upcoming:sum.upcomingExamsCount+sum.upcomingCreditsCount}}
}
const groups=[],fixtures={},extra=[],html={}
for(const g of raw.groups){
 const catalog=g.faculty_id, owner=raw.events.find(e=>e.group_id===g.id)?.faculty_id
 const faculty=catalog||owner||''
 const {data,info}=await probe(faculty,g.group_name)
 assert.equal(info.status,200);assert.equal(info.groupId,g.id)
 assert.deepEqual(data.events.filter(e=>e.scopeType==='group').map(e=>e.id).sort(),raw.events.filter(e=>e.group_id===g.id).map(e=>e.id).sort())
 groups.push({...info,catalog,owner,course:g.course})
 if(['МВП-33с','ІНА-35с','ІНА-31с','ІНАМ-21с','ФЕП-33с'].includes(g.group_name))fixtures[g.group_name]=data
}
for(const [f,g] of [['1007','Іна-35'],['1007',' ІНА-35с '],['1007','IHA-35c'],['1007','ІНА–35с'],['1007','ІНАМ-21с'],['1007','IHAМ-21c'],['1007','ІНАМ 21с'],['1007','ІНАМ’21с'],['1007','ІНАМ-21з'],['1007','ФЕП-33с'],['1005','ІНАМ-21с'],['1010','МВП-33с'],['1021','МВП-33с']])extra.push((await probe(f,g)).info)
for(const [key,groupName,facultyId] of [['ina35s-2026-11-26','ІНА-35с','1007'],['fep33s-2026-11-23','ФЕП-33с','1005']]){
 const parsed=parseLnuScheduleHtml(fs.readFileSync('tests/fixtures/lnu-'+key+'-live.html','utf8'),{groupName,groupId:groupName,facultyId})
 html[key]={count:parsed.lessons.length,types:[...new Set(parsed.lessons.map(x=>x.lessonType))]}
}
for(fail of ['no such table: academic_events','isolated database outage'])extra.push({fail,...(await probe('1007','ІНАМ-21с')).info})
fs.writeFileSync(tmp+'/fixtures.json',JSON.stringify(fixtures))
const out={plans,extra,html,kyiv:getKyivIsoDate(new Date('2026-12-31T22:15Z')),matched:groups.length,conflicts:groups.filter(g=>g.catalog&&g.owner&&g.owner!==g.catalog),decemberProbes:groups.filter(g=>['ІНА-31с','ІНА-35с','ФЕП-33с','ІНАМ-21с'].includes(g.group))}
fs.writeFileSync('docs/v5/benchmarks/u59/probes.json',JSON.stringify(out,null,2)+'\n')
fs.writeFileSync(tmp+'/api.json',JSON.stringify({groups,programs}))
console.log(out.matched,out.conflicts,out.html,extra.map(x=>[x.group,x.personal,x.status]))

