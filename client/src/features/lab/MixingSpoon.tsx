import { useId } from 'react';
import { totalWeight } from '@saucelab/shared';
import { spoonPose, type MixingPresentation } from './mixing';

export function MixingSpoon({ frame, position }: { frame: MixingPresentation; position?: { x: number; y: number } }) {
  const prefix = useId().replace(/:/g, '');
  const pose = { ...spoonPose(totalWeight(frame.operation.entries), frame.progress, frame.angle), ...position };
  return <g data-layer="stirring-utensil" data-mix-operation={frame.operation.id} aria-hidden="true" opacity={pose.opacity}>
    <defs>
      <linearGradient id={`${prefix}-handle`} x1="0" y1="0" x2="1" y2=".25"><stop stopColor="#263b40"/><stop offset=".24" stopColor="#8fa1a2"/><stop offset=".46" stopColor="#f2f1df"/><stop offset=".62" stopColor="#859899"/><stop offset=".88" stopColor="#344c53"/><stop offset="1" stopColor="#b6c6c1"/></linearGradient>
      <radialGradient id={`${prefix}-head`} cx=".4" cy=".3"><stop stopColor="#294048"/><stop offset=".45" stopColor="#889c9f"/><stop offset=".75" stopColor="#d4dfda"/><stop offset="1" stopColor="#3d5961"/></radialGradient>
    </defs>
    <ellipse cx={pose.x + 4} cy={pose.y + 5} rx="17" ry="6" fill="#091416" opacity=".35"/>
    <g data-stage="mixing-spoon" transform={`translate(${pose.x} ${pose.y}) rotate(${pose.rotation})`}>
      <path d="M-3 -8 L54 -169 Q59 -184 66 -180 Q71 -178 67 -166 L8 -3Z" fill={`url(#${prefix}-handle)`} stroke="#c9d8d2" strokeWidth=".7"/>
      <path d="M4 -16 L60 -170" fill="none" stroke="#f7f5dd" strokeWidth="1.8" opacity=".7" strokeLinecap="round"/>
      <path d="M-10 -9 C-24 -4 -17 13 -4 15 C11 18 23 5 11 -6 Q1 -13 -10 -9Z" fill={`url(#${prefix}-handle)`} stroke="#dae0d4" strokeWidth=".8"/>
      <ellipse cx="-1" cy="2" rx="13" ry="7" transform="rotate(-14)" fill={`url(#${prefix}-head)`}/>
      <path d="M-12 4 Q-2 13 10 5" fill="none" stroke="#f5eed3" strokeWidth="1" opacity=".7"/>
      <path d="M-13 7 Q0 18 12 6" fill="none" stroke="#8c7748" strokeWidth="1.7" opacity=".35"/>
    </g>
  </g>;
}
