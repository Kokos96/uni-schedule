import React, {useLayoutEffect} from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {useReleaseCommunication} from '../../src/hooks/useReleaseCommunication';
declare global { interface Window {manualRelease?:()=>void; releasePublishedCalls?:number; unmountCheckDone?:boolean;} }
function Fixture(){const r=useReleaseCommunication({launchPhase:'done',isUnconfigured:true,notesDrawerOpen:false,closeNotesDrawer:()=>{}});useLayoutEffect(()=>{window.manualRelease=r.handleOpenWhatsNewManual;},[r.handleOpenWhatsNewManual]);return null;}
const root=createRoot(document.getElementById('root')!);flushSync(()=>root.render(<Fixture/>));window.manualRelease!();root.unmount();setTimeout(()=>{window.unmountCheckDone=true;},50);
