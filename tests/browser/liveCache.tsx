import React,{useLayoutEffect,useMemo,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useScheduleSource} from '../../src/hooks/useScheduleSource';
import {writeCachedSchedule} from '../../src/hooks/scheduleCache';
import {DEFAULT_SETTINGS} from '../../src/hooks/useSettings';
import type {ResolvedUserSettings} from '../../src/types';
import type {NormalizedSchedule} from '../../src/integrations/universities/types';
import {parseIsoDate} from '../../src/utils/date';
interface LiveObservation {group:string;subgroup:number;date:string;ids:string[]}
declare global {interface Window {__liveState?:LiveObservation;__liveHistory?:LiveObservation[]}}
for(const group of ['A','B']) {
  const lessons:NormalizedSchedule['lessons']=[];
  for(const day of [10,11])for(const subgroup of [1,2] as const)lessons.push({id:`${group}-d${day}-s${subgroup}`,universityId:'lnu',date:`2026-12-${day}`,dayOfWeek:day===10?4:5,number:1,startTime:'10:10',endTime:'11:30',subject:`Subject ${group} ${day} ${subgroup}`,lessonType:'Лекція',subgroup});
  const cache:NormalizedSchedule={universityId:'lnu',universityName:'Fixture',facultyId:'1005',groupId:group,groupName:group,fetchedAt:'2026-12-10T12:00:00Z',sourceType:'dated',coveredFrom:'2026-12-10',coveredTo:'2026-12-11',lessons,warnings:[]};
  if(!writeCachedSchedule(cache))throw new Error('Fixture cache rejected');
}
function Harness(){
 const [group,setGroup]=useState('A');const [subgroup,setSubgroup]=useState<1|2>(1);const [day,setDay]=useState(10);
 const settings=useMemo<ResolvedUserSettings>(()=>({...DEFAULT_SETTINGS,scheduleSourceMode:'live',subgroup,universityProfile:{universityId:'lnu',facultyId:'1005',groupId:group,groupName:group}}),[group,subgroup]);
 const source=useScheduleSource(settings);const iso=`2026-12-${day}`;const date=parseIsoDate(iso);if(!date)throw new Error('Invalid fixture date');const ids=source.getLessonsForDate(date,'numerator').map(l=>l.id);
 useLayoutEffect(()=>{const value={group,subgroup,date:iso,ids};window.__liveState=value;(window.__liveHistory??=[]).push(value);});
 return <><button onClick={()=>setSubgroup(2)}>Subgroup 2</button><button onClick={()=>setDay(11)}>Next date</button><button onClick={()=>setGroup('B')}>Profile B</button></>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
