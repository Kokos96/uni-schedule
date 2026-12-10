import React,{StrictMode,useLayoutEffect,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {useAttendance} from '../../src/hooks/useAttendance';
import {useSettings} from '../../src/hooks/useSettings';
import {useAcademicCalendar} from '../../src/hooks/useAcademicCalendar';
declare global {interface Window {domainHookSnapshot?:{tick:number;attendanceStable:boolean;settingsStable:boolean;completions:ReturnType<typeof useAcademicCalendar>['completions']};}}
function Fixture(){const[tick,setTick]=useState(0);const attendance=useAttendance();const settings=useSettings();const calendar=useAcademicCalendar({todayIso:'2026-12-10',enabled:false});const prev=useRef({attendance,settings});useLayoutEffect(()=>{window.domainHookSnapshot={tick,attendanceStable:prev.current.attendance===attendance,settingsStable:prev.current.settings===settings,completions:calendar.completions};prev.current={attendance,settings};});return <><button onClick={()=>setTick(v=>v+1)}>Unrelated</button><button onClick={()=>{calendar.toggleEventCompleted('target');calendar.toggleEventCompleted('target');}}>Two toggles</button><button onClick={()=>calendar.replaceCompletions({replacement:{eventId:'replacement',completed:true,updatedAt:'2026-12-10T12:00:00Z'}})}>Replace</button><button onClick={()=>calendar.mergeCompletions({replacement:{eventId:'replacement',completed:false,updatedAt:'2099-01-01T00:00:00Z'}})}>Merge</button></>;}
createRoot(document.getElementById('root')!).render(<StrictMode><Fixture/></StrictMode>);
