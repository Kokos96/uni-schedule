import { useEffect, useId, useRef, useState } from 'react';

import { useSeasonalTheme } from '../../hooks/useSeasonalTheme';

const room = new URL('./assets/cozy-room.webp', import.meta.url).href;
const santa = new URL('./assets/cozy-santa.webp', import.meta.url).href;

const bulbs = [[636,85], [662,71], [621,121], [644,139], [671,149], [589,198], [613,211], [645,200], [673,188], [589,239], [611,255], [638,270], [669,274]];

export function CozyWinterScene() {
  const id = useId().replace(/:/g, '');
  const { animationsEnabled } = useSeasonalTheme();
  const sceneRef = useRef<SVGSVGElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = sceneRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.08), { threshold: 0.08 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Keep the application's foreground snowfall outside the illustrated room.
  useEffect(() => {
    const node = sceneRef.current;
    if (!visible || !node) return;
    const root = document.documentElement;
    const update = () => {
      const { left, right, top, bottom } = node.getBoundingClientRect();
      root.style.setProperty('--cozy-snow-mask',
        `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${left}px ${bottom}px, ${right}px ${bottom}px, ${right}px ${top}px, ${left}px ${top}px)`);
    };
    let frame = 0;
    const queueUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => { frame = 0; update(); });
    };
    update();
    const observer = new ResizeObserver(queueUpdate);
    observer.observe(node);
    window.addEventListener('scroll', queueUpdate, { capture: true, passive: true });
    window.addEventListener('resize', queueUpdate);
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queueUpdate, true);
      window.removeEventListener('resize', queueUpdate);
      root.style.removeProperty('--cozy-snow-mask');
    };
  }, [visible]);

  return <svg style={{ filter: 'saturate(.62) brightness(.92)', transform: 'translateZ(0)' }} ref={sceneRef} data-scene-visible={visible} data-scene-motion={animationsEnabled ? "animated" : "static"} viewBox="0 0 680 453" role="img"
    aria-label="Санта гойдається біля каміна з горнятком у руках. За вікном падає сніг, а на ялинці сяють вогники."
    className="cozy-winter-scene mx-auto my-3 w-full max-w-[280px] rounded-2xl border border-amber/20">
    <defs>
      <clipPath id={id + '-glass'}>
        <path d="M30 111Q36 39 105 23Q127 18 143 19V111Z M157 20Q222 30 250 111H157Z M27 123H143V209H25Z M157 124H254V207H157Z"/>
      </clipPath>
      <radialGradient id={id + '-light'}><stop stopColor="#ffdb80" stopOpacity=".75"/><stop offset=".48" stopColor="#ffb639" stopOpacity=".25"/><stop offset="1" stopColor="#ff9b35" stopOpacity="0"/></radialGradient>
    </defs>
    <image href={room} width="680" height="453" preserveAspectRatio="none"/>
    <g clipPath={'url(#' + id + '-glass)'}>
      {[0,1,2].map(layer => <g key={layer} className="cozy-window-snow" style={{ animationDelay: -layer * 1.6 + 's' }} fill="#f2f8ff">
        {Array.from({length: 16}, (_, i) => <ellipse key={i} cx={27 + ((i * 49 + layer * 23) % 228)} cy={14 + ((i * 73 + layer * 41) % 191)} rx={1.3 + i % 3 * .42} ry={1.6 + i % 3 * .45}/>)}
      </g>)}
    </g>
    {/* The painted log rims remain in front of the animated flame. */}
    <path d="M378 277Q384 225 414 214Q454 191 492 233L501 291Q485 298 476 287Q466 275 451 281L429 288Q409 279 394 278Z" fill="#4c3033"/>
    <g className="cozy-flame">
      <path d="M396 279C387 267 405 250 403 244C415 249 409 259 414 261C410 238 431 239 430 219C446 229 438 243 448 247C449 232 460 226 457 215C478 235 462 248 475 257C481 249 485 245 483 239C501 261 486 278 474 286L440 286Q411 276 396 279Z" fill="#cc8551"/>
      <path d="M404 277C398 264 414 259 413 247Q417 260 422 262C424 245 441 245 444 233C452 246 443 253 451 260Q466 252 467 239C482 264 468 277 460 281L437 286Z" fill="#e5b66e"/>
      <path className="cozy-flame-heart" d="M420 282Q413 272 423 259Q423 267 430 268Q436 263 442 250C453 261 440 271 455 265Q465 260 465 257Q472 274 452 282L439 286Z" fill="#f5dfaa"/>
    </g>
    <g className="cozy-reflection" fill="#ffcd66"><path d="M394 284l10 1-5 2-6-1z M450 282l10-1-5 3z"/><circle cx="486" cy="290" r="1.5"/></g>
    <ellipse className="cozy-reflection" cx="429" cy="343" rx="147" ry="62" fill={'url(#' + id + '-light)'}/>
    {bulbs.map(([x,y], i) => <g key={x + '-' + y} className="cozy-tree-lights" style={{animationDelay: (i % 5) * -.8 + 's'}}>
      <circle cx={x} cy={y} r="14" fill={'url(#' + id + '-light)'}/><circle cx={x} cy={y} r="3" fill="#fff6b0"/>
    </g>)}
    <ellipse cx="147" cy="409" rx="115" ry="12" fill="#57241c" opacity=".38"/>
    <g className="cozy-rocker">
      <image href={santa} x="16" y="144" width="280" height="269"/>
      <g fill="none" stroke="#fff0cf" strokeWidth="2.6" strokeLinecap="round">
        <path className="cozy-steam" d="M230 209q-8-7 0-14t-1-12"/>
        <path className="cozy-steam" style={{animationDelay: '-1.6s'}} d="M237 208q5-6-1-12t2-12"/>
      </g>
    </g>
    <g opacity=".38"><ellipse className="cozy-reflection" cx="287" cy="348" rx="132" ry="39" fill={'url(#' + id + '-light)'}/></g>
  </svg>;
}
