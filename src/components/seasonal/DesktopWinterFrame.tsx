import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import './desktopWinterFrame.css';
const query = '(min-width:700px) and (min-aspect-ratio:3/4)';

const snapshot = () => matchMedia(query).matches;
const subscribe = (notify: () => void) => {const m=matchMedia(query);m.addEventListener('change',notify);return()=>m.removeEventListener('change',notify)};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
type P={x:number,y:number};
const C=(a:P,b:P,c:P,d:P,t:number):P=>{const u=1-t;return{x:u*u*u*a.x+3*u*u*t*b.x+3*u*t*t*c.x+t*t*t*d.x,y:u*u*u*a.y+3*u*u*t*b.y+3*u*t*t*c.y+t*t*t*d.y}};
const f=(n:number)=>Number(n.toFixed(2));
function segments(w:number,h:number,b:boolean,lower=false):P[][]{
 const s=clamp(Math.min(w/1366,h/768),.78,1.3);
 if(lower){const th=clamp(h*(b?.19:.15),62,b?205:165),edge=h-th*.72-16*s,mid=h-(b?77:63)*s,control=(8*mid-2*edge+6*s)/6;
  return [[{x:w*.047,y:edge},{x:w*.30,y:control},{x:w*.70,y:control},{x:w*.953,y:edge-6*s}]];}
 const y=16*s,sag=clamp(h*.12,38,96)*s;
 if(!b)return [[{x:8,y:y},{x:w*.28,y:sag*1.12},{x:w*.72,y:sag*.98},{x:w-8,y:y+6*s}]];
 return [[{x:8,y:y+3*s},{x:w*.16,y:sag*1.4},{x:w*.33,y:sag*1.35},{x:w*.472,y:25*s}], [{x:w*.472,y:25*s},{x:w*.64,y:sag*1.31},{x:w*.85,y:sag*1.10},{x:w-8,y:18*s}]];
}
function curvePath(sets:P[][]){return sets.map((a,i)=>(i?'':'M'+f(a[0].x)+','+f(a[0].y))+'C'+a.slice(1).map(p=>f(p.x)+','+f(p.y)).join(' ')).join('')}
function points(sets:P[][],count:number){const a:{p:P,l:number}[]=[];let length=0,last=sets[0][0];
 sets.forEach(s=>{for(let i=0;i<=160;i++){const p=C(s[0],s[1],s[2],s[3],i/160);length+=Math.hypot(p.x-last.x,p.y-last.y);a.push({p,l:length});last=p}});
 return Array.from({length:count},(_,i)=>{const d=length*(i+.7)/(count+.4);let n=a.findIndex(p=>p.l>=d);n=Math.max(1,n);const lo=a[n-1],hi=a[n],t=(d-lo.l)/Math.max(.0001,hi.l-lo.l);return{x:lo.p.x+(hi.p.x-lo.p.x)*t,y:lo.p.y+(hi.p.y-lo.p.y)*t}});
}
function pine(w:number,h:number,right:boolean,b:boolean){const scale=clamp(Math.min(w/1366,h/768),.78,1.3);const len=(b?(right?275:244):(right?216:182))*scale;const root=right?w+8:-8,sign=right?-1:1;
 const stem=[{x:root,y:-4},{x:root+sign*len*.3,y:8*scale},{x:root+sign*len*.67,y:37*scale},{x:root+sign*len,y:57*scale}];let paths=['','','',''];
 const pos=(x:number,y:number,angle:number,p:P)=>({x:x+Math.cos(angle)*p.x-Math.sin(angle)*p.y,y:y+Math.sin(angle)*p.x+Math.cos(angle)*p.y});
 const cmd=(a:P,c:P,z:P)=>'M'+f(a.x)+','+f(a.y)+'Q'+f(c.x)+','+f(c.y)+' '+f(z.x)+','+f(z.y);
 for(let i=0;i<11;i++){const t=.08+i*.083,at=C(...stem as [P,P,P,P],t),ang=(right?Math.PI-.24:.24)+(i%2?1:-1)*(1.04+.10*Math.sin(i*1.9+(right?1:0)));const l=(24+(i*7%14))*scale;
  paths[0]+=cmd(at,pos(at.x,at.y,ang,{x:l*.5,y:-1*scale}),pos(at.x,at.y,ang,{x:l,y:0}));
  for(let n=0;n<9;n++){const x=2*scale+n*(l-3*scale)/9,needle=(8.4-n*.43+(i%3)*.65)*scale;const a=pos(at.x,at.y,ang,{x,y:0});
   const c1=pos(at.x,at.y,ang,{x:x-3.1*scale,y:-needle*.55}),e1=pos(at.x,at.y,ang,{x:x-4.9*scale,y:-needle});const c2=pos(at.x,at.y,ang,{x:x-3.3*scale,y:needle*.3}),e2=pos(at.x,at.y,ang,{x:x-4.4*scale,y:needle*.86});paths[n%3]+=cmd(a,c1,e1)+cmd(a,c2,e2);
   if(n%3===0){const z=pos(at.x,at.y,ang,{x:x-3.2*scale,y:-needle+2.8*scale});paths[3]+='M'+f(e1.x)+','+f(e1.y)+'L'+f(z.x)+','+f(z.y);}
  }
 }
 return <g data-detail={right?'right-single-bough':'left-single-bough'}><path d={curvePath([stem])} stroke="#7c6b4a" strokeWidth={2*scale} fill="none"/>{paths.map((d,i)=><path key={i} d={d} fill="none" stroke={['#426E58','#6B9772','#93AE82','#edf5ef'][i]} strokeWidth={(i===3?1.15:.8)*scale} strokeLinecap="round" opacity={i===3?.86:.95}/>)}</g>;
}
function Tree({v}:{v:number}){
 let d='',light='',snow='';
 const tiers=[{y:18,w:10,h:16},{y:31,w:16,h:18},{y:46,w:23,h:21},{y:63,w:29,h:23}];
 for(let i=0;i<tiers.length;i++){
  const {y,w,h}=tiers[i],left=w*(1+((i+v)%3-1)*.045),right=w*(1+((i*2+v)%3-1)*.055),bottom=y+h;
  d+=`M32 ${y-12} C${f(32-left*.22)} ${y-1} ${f(32-left*.76)} ${y+5} ${f(32-left)} ${bottom} L${f(32-left*.68)} ${bottom-3} ${f(32-left*.79)} ${bottom+1} ${f(32-left*.34)} ${bottom-2} ${f(32-left*.43)} ${bottom+2} 32 ${bottom} ${f(32+right*.38)} ${bottom+2} ${f(32+right*.30)} ${bottom-2} ${f(32+right*.76)} ${bottom+1} ${f(32+right*.67)} ${bottom-3} ${f(32+right)} ${bottom} C${f(32+right*.76)} ${y+5} ${f(32+right*.22)} ${y-1} 32 ${y-12} Z `;
  light+=`M32 ${y-9} Q${f(32-left*.42)} ${y+7} ${f(32-left+5)} ${bottom-3} Q${f(32-left*.48)} ${bottom-9} 32 ${bottom-3} Z `;
  const l=32-left+1,r=32+right-1,span=(r-l)/6;
  snow+=`M${f(l)} ${bottom-1} Q${f(l+span*.5)} ${bottom-6} ${f(l+span)} ${bottom-3} Q${f(l+span*1.6)} ${bottom-7} ${f(l+span*2.2)} ${bottom-3} Q${f(l+span*2.7)} ${bottom-6} ${f(l+span*3.3)} ${bottom-3} Q${f(l+span*4)} ${bottom-7} ${f(l+span*4.5)} ${bottom-3} Q${f(l+span*5.2)} ${bottom-6} ${f(r)} ${bottom-1} Q${f(l+span*5)} ${bottom-3} ${f(l+span*4.3)} ${bottom+1} Q${f(l+span*3.5)} ${bottom-2} ${f(l+span*3)} ${bottom+1} Q${f(l+span*2.3)} ${bottom-2} ${f(l+span*1.5)} ${bottom+1} Q${f(l+span*.8)} ${bottom-1} ${f(l)} ${bottom+1} Z `;
 }
 return <g id={'fir'+v}><rect x="29" y="78" width="6" height="15" rx="1.2" fill="#70513a"/><path d={d} fill={['#315b44','#2d513f','#3a624b'][v]}/><path d={light} fill="#78a47d" opacity=".36"/><path d={snow} fill="#e9f3ed"/><path d="M32 0l2 6 6 .2-4.8 3.6 1.8 6-5-3.8-5 3.8 1.8-6L24 6.2l6-.2Z" fill="#edce82"/><path d="M32 3v8m-3.2-4h6.4" stroke="#fff2c0" strokeWidth=".8"/><path d="M27 26h.1M39 40h.1M21 57h.1M44 73h.1M30 78h.1" stroke="#edc677" strokeWidth="3" strokeLinecap="round"/><path d="M38 28h.1M28 47h.1M39 63h.1" stroke="#bd7d8c" strokeWidth="2.6" strokeLinecap="round"/></g>;
}

const colors=[['#E5A22E','#FFE28A','#FFCA52'],['#D9487A','#FF98BE','#FF6B9D'],['#2FA4DC','#9AE8FF','#66D6FF'],['#22B57B','#93FFD0','#5CF0AD'],['#8C5CE0','#D4B5FF','#B88CFF'],['#D8B772','#FFF7D6','#FFE8A3']];
function PaletteDefs(){return <defs>{colors.map((c,i)=><React.Fragment key={i}><radialGradient id={'halo'+i}><stop stopColor={c[2]} stopOpacity=".35"/><stop offset=".42" stopColor={c[2]} stopOpacity=".12"/><stop offset="1" stopColor={c[2]} stopOpacity="0"/></radialGradient><g id={'bulb'+i}><circle cy="8" r="14" fill={'url(#halo'+i+')'}/><path d="M0 0v3" stroke="#bca66c" strokeWidth=".75"/><path d="M-1.7 3h3.4v2h-3.4z" fill="#d5b272"/><path d="M-1.6 5Q0 4.3 1.6 5L3.2 7l-.2 3.1Q1.8 12.8 0 14Q-1.8 12.8-3 10.1L-3.2 7Z" fill={c[0]} stroke={c[1]} strokeWidth=".65"/><path d="M0 5.6l1.8 1.8-.2 2.9L0 12.6l-1.6-2.3-.2-2.9Z" fill={c[1]}/><path d="M-.9 6.6l-.5 2.2M.4 8.2v2" stroke="#fffcea" strokeWidth=".85" strokeLinecap="round"/></g></React.Fragment>)}<linearGradient id="bauble" x2=".8" y2="1"><stop stopColor="#ac80d1"/><stop offset=".5" stopColor="#725391"/><stop offset="1" stopColor="#3e315a"/></linearGradient><g id="star"><path d="M0-6l1.3 4.7L6 0 1.3 1.3 0 6-1.3 1.3-6 0-1.3-1.3Z" fill="#edce85"/></g>{[0,1,2].map(v=><Tree key={v} v={v}/>)}</defs>}
function NewFrame({seasonLabel,kind}:{seasonLabel:string,kind:string}){
 const [size,setSize]=useState(()=>({w:innerWidth,h:innerHeight}));useEffect(()=>{const f=()=>setSize({w:innerWidth,h:innerHeight});addEventListener('resize',f,{passive:true});return()=>removeEventListener('resize',f)},[]);
 const {w,h}=size,b=kind==='B',s=clamp(Math.min(w/1366,h/768),.78,1.3);const geometry=useMemo(()=>{const upper=segments(w,h,b),lower=segments(w,h,b,true);return{upper,lower,top:points(upper,Math.round(clamp(w/(b?54:76),12,b?76:54))),bottom:points(lower,Math.round(clamp(w/(b?59:86),10,b?68:48))) }},[w,h,b]);
 const treeH=clamp(h*(b?.19:.15),62,b?205:165);const trees=b?[{x:.035,k:.64,v:2},{x:.072,k:1.0,v:0},{x:.129,k:.79,v:1},{x:.18,k:.43,v:2},{x:.81,k:.44,v:0},{x:.869,k:.75,v:2},{x:.931,k:1.10,v:1}]:[{x:.052,k:.76,v:2},{x:.099,k:1,v:0},{x:.141,k:.48,v:1},{x:.89,k:.62,v:0},{x:.952,k:.94,v:2}];
 const snowY=h-(b?23:15)*s;const snow=`M-2 ${h-21*s}C${w*.09} ${h-32*s} ${w*.21} ${h-17*s} ${w*.34} ${h-17*s}S${w*.56} ${h-4*s} ${w*.70} ${h-14*s}S${w*.9} ${h-30*s} ${w+2} ${h-20*s}L${w+2} ${h+2}H-2Z`;
 const baubles=points(geometry.upper,b?9:5).filter((_,i)=>b?[0,2,5,8].includes(i):[0,4].includes(i));
 return <svg className="recovery-winter-frame" data-testid="recovery-winter-frame" data-option={kind} viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true"><PaletteDefs/>
  <path d={curvePath(geometry.upper)} stroke="#93a1bc" strokeWidth={1.05*s} opacity=".72" fill="none"/>
  {b&&<path d={`M${w*.472} 0V${25*s}`} stroke="#c3b486" strokeWidth={.7*s} opacity=".6"/>}
  {geometry.top.map((p,i)=><use key={'u'+i} href={'#bulb'+((i+(b?0:3))%6)} transform={`translate(${f(p.x)} ${f(p.y)}) scale(${s})`} className={'recovery-bulb pulse'+i%4} style={{animationDelay:(i%7)*-.47+'s'}} data-bulb-size={s}/>)}
  {baubles.map((p,i)=><g key={'o'+i} transform={`translate(${f(p.x)} ${f(p.y)})`}><path d={`M0 0V${(b?18+i%2*7:15)*s}`} stroke="#d4bb7e" strokeWidth={.65*s}/><circle cy={(b?26+i%2*7:22)*s} r={(b?7:6)*s} fill="url(#bauble)" stroke="#dfc488" strokeWidth={.75*s}/><path d={`M${-4.7*s} ${(b?26+i%2*7:22)*s}q${4.7*s} ${3*s} ${9.4*s} 0`} stroke="#ebd28c" strokeWidth={.55*s} fill="none"/><ellipse cx={-2*s} cy={(b?23+i%2*7:19)*s} rx={2*s} ry={1*s} fill="#fff7e2" opacity=".6"/></g>)}
  {points(geometry.upper,b?7:5).filter((_,i)=>b?[1,4].includes(i):i===2).map((p,i)=><g key={'p'+i} transform={`translate(${f(p.x)} ${f(p.y)})`}><path d={`M0 0V${28*s}`} stroke="#e3ca89" strokeWidth={.55*s}/><use href="#star" transform={`translate(0 ${32*s}) scale(${s*.65})`}/></g>)}
  {pine(w,h,false,b)}{pine(w,h,true,b)}
  {b&&<path d={`M0 ${h-27*s}C${w*.19} ${h-52*s} ${w*.3} ${h-25*s} ${w*.41} ${h-20*s}S${w*.76} ${h-38*s} ${w} ${h-28*s}L${w} ${h}H0Z`} fill="#728c91" opacity=".14"/>}
  {trees.map((t,i)=>{const height=treeH*t.k,scale=height/96;return <use key={'t'+i} href={'#fir'+t.v} transform={`translate(${f(w*t.x-32*scale)} ${f(snowY-height+4*s)}) scale(${scale})`} data-tree={i}/>})}
  <path d={curvePath(geometry.lower)} stroke="#91a0ba" strokeWidth={.95*s} opacity=".6" fill="none"/>
  {geometry.bottom.map((p,i)=><use key={'l'+i} href={'#bulb'+((i+4)%6)} transform={`translate(${f(p.x)} ${f(p.y)}) scale(${s*.92})`} className={'recovery-bulb pulse'+((i+2)%4)} style={{animationDelay:(i%6)*-.61+'s',opacity:b?.95:.78}}/>)}
  <path d={snow} fill={b?'#edf4f9':'#e6eff6'} stroke="#b7cce0" strokeWidth=".9" data-detail="single-continuous-snowline"/>
  <path d={`M0 ${h-12*s}Q${w*.16} ${h-22*s} ${w*.34} ${h-11*s}M${w*.72} ${h-9*s}Q${w*.89} ${h-22*s} ${w} ${h-12*s}`} fill="none" stroke="#c7dbe6" strokeWidth={3*s} opacity=".58" strokeLinecap="round"/>
  <text x={w/2} y={h-30*s} textAnchor="middle" className="recovery-footer">{seasonLabel}</text>
 </svg>;
}
export function DesktopWinterFrame(props:{seasonLabel:string}){const wide=useSyncExternalStore(subscribe,snapshot,()=>false);return wide?<NewFrame {...props} kind='B'/>:null}
