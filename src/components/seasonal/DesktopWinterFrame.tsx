import React, { useSyncExternalStore } from 'react';
import { ChristmasGarland } from './ChristmasGarland';
import { ChristmasPineBranch, ChristmasTreeAccent, GoldenRadialStarburst } from './ChristmasOrnaments';
import './desktopWinterFrame.css';

const WIDE_FRAME_QUERY = '(min-width:700px) and (min-aspect-ratio:3/4)';
const wideFrameSnapshot = () => typeof window !== 'undefined' && window.matchMedia(WIDE_FRAME_QUERY).matches;
const subscribeWideFrame = (notify: () => void) => {
  const media = window.matchMedia(WIDE_FRAME_QUERY);
  media.addEventListener('change', notify);
  return () => media.removeEventListener('change', notify);
};

/** Proportional peripheral groups; the approved mobile frame remains a separate composition. */
export function DesktopWinterFrame({ seasonLabel }: { seasonLabel: string }) {
  const wideFrame = useSyncExternalStore(subscribeWideFrame, wideFrameSnapshot, () => false);
  // Do not allocate thousands of hidden SVG nodes on phones; subscription lives only with splash.
  if (!wideFrame) return null;
  return <div className="desktop-winter-frame" aria-hidden="true" data-testid="desktop-winter-frame">
    <div className="desktop-winter-top-wire" />
    <ChristmasGarland variant="startup-top" forceShow className="desktop-winter-crown" />
    {(['left', 'right'] as const).map(side => <React.Fragment key={side}>
      <div className={`desktop-winter-boughs desktop-winter-${side}`}>
        <ChristmasPineBranch side={side} className="desktop-winter-primary-pine" />
        <ChristmasPineBranch side={side} className="desktop-winter-secondary-pine" />
      </div>
      <ChristmasGarland variant="header" forceShow className={`desktop-winter-side-lights desktop-winter-${side}`} />
      <div className={`desktop-winter-forest desktop-winter-${side}`}>
        <ChristmasTreeAccent size={126} className="desktop-winter-tree-back" />
        <ChristmasTreeAccent size={182} className="desktop-winter-tree-main" />
        <ChristmasTreeAccent size={96} className="desktop-winter-tree-front" />
        <ChristmasTreeAccent size={62} className="desktop-winter-tree-distant" />
      </div>
      <ChristmasGarland variant="startup-bottom" forceShow className={`desktop-winter-bottom-lights desktop-winter-${side}`} />
      <svg viewBox="0 0 620 92" className={`desktop-winter-bank desktop-winter-${side}`}>
        <path d="M-8 92V39Q25 31 58 36Q88 19 119 26Q154 8 185 22L216 18Q249 28 280 25Q318 16 354 35L391 31Q430 40 466 47L511 54Q560 74 629 83V92Z" fill="#EFF5FC" stroke="#B4CBE6" strokeWidth="1.2" />
        <path d="M18 55l89-17-26 16 99-7 43-15-16 18 81-5 51 12-106-4-88 13-71-4Z M376 54l67 6 48 15-89-8-58-1Z" fill="#cadcea" />
      </svg>
      <GoldenRadialStarburst size={72} className={`desktop-winter-side-star desktop-winter-${side}`} />
    </React.Fragment>)}
    <div className="desktop-winter-ground" />
    <ChristmasGarland variant="startup-bottom" forceShow className="desktop-winter-bottom-center" />
    <div className="desktop-winter-footer">{seasonLabel}</div>
  </div>;
}
