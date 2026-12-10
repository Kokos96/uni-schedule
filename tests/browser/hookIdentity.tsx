import React, {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useScheduleSource} from '../../src/hooks/useScheduleSource';
import {useAcademicCalendar} from '../../src/hooks/useAcademicCalendar';
import {DEFAULT_SETTINGS} from '../../src/hooks/useSettings';
import {parseIsoDate} from '../../src/utils/date';
import type {ResolvedUserSettings} from '../../src/types';

interface Observation { tick:number; subgroup:number; renders:number; scheduleStable:boolean; calendarStable:boolean; derived:number; lessons:number; lessonIds:string[] }
declare global { interface Window { __hookIdentity?:Observation; } }
function Harness() {
  const [tick,setTick]=useState(0);
  const [alternate,setAlternate]=useState(false);
  const mode=new URLSearchParams(location.search).get('mode')==='builtin'?'builtin':'unconfigured';
  const settings=useMemo<ResolvedUserSettings>(()=>({...DEFAULT_SETTINGS,subgroup:alternate?2:1,scheduleSourceMode:mode}),[alternate,mode]);
  const schedule=useScheduleSource(settings);
  const calendar=useAcademicCalendar({todayIso:'2026-12-10',enabled:false});
  const previous=useRef({schedule,calendar});
  const renders=useRef(0);renders.current++;
  const derived=useRef(0);
  const lessons=useMemo(()=>{derived.current++;const day=parseIsoDate('2026-12-10');if(!day)throw new Error('Invalid fixture date');return schedule.getLessonsForDate(day,'numerator');},[schedule]);
  useLayoutEffect(()=>{
    window.__hookIdentity={tick,subgroup:settings.subgroup,renders:renders.current,scheduleStable:previous.current.schedule===schedule,calendarStable:previous.current.calendar===calendar,derived:derived.current,lessons:lessons.length,lessonIds:lessons.map(l=>l.id)};
    previous.current={schedule,calendar};
  });
  return <><button onClick={()=>setTick(t=>t+1)}>Unrelated render {tick}</button><button onClick={()=>setAlternate(a=>!a)}>Change subgroup</button></>;
}
createRoot(document.getElementById('root')!).render(<Harness/>);
