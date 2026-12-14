import { useId, type ReactNode } from 'react';
import { STAGE, INTERIOR } from './photoBowlGeometry';

/** Registered photo layers always share one transform. The bottle stays above the rim. */
export function PhotoBowlStage({ label, fillScale, manual, liquid, stream, spoon, bottle, interaction }: {
  label: string; fillScale: string; manual: boolean; liquid: ReactNode; stream: ReactNode;
  spoon: ReactNode; bottle: ReactNode; interaction: ReactNode;
}) {
  const clip = useId().replace(/:/g, '');
  return <svg className={`mixing-bowl sl-final-stage${manual ? ' is-manual' : ''}`} viewBox={`${STAGE.x} ${STAGE.y} ${STAGE.width} ${STAGE.height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={label} data-stage="mixing-vessel" data-fill-scale={fillScale}>
    <defs><clipPath id={clip} clipPathUnits="userSpaceOnUse"><path d={INTERIOR} /></clipPath></defs>
    <image data-layer="photo-bowl-base" href="/assets/lab-final/bowl-base.webp" x="0" y="0" width="768" height="512" pointerEvents="none" />
    <g clipPath={`url(#${clip})`} pointerEvents="none">{liquid}</g>
    {stream}{spoon}
    <image data-layer="photo-bowl-foreground" href="/assets/lab-final/bowl-foreground.png" x="0" y="0" width="768" height="512" pointerEvents="none" />
    {bottle}{interaction}
  </svg>;
}
