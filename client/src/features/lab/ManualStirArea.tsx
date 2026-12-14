import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { totalWeight } from '@saucelab/shared';
import { spoonPose, type MixingPresentation } from './mixing';
import { clientToScene, type visualFill } from './photoBowlGeometry';
import { BOWL_STIR_AREA } from './bowlGeometry';

export interface StirPointerControls { pointer: (x: number, y: number, beginning?: boolean) => void; release: () => void }
export function ManualStirArea({ controls, frame, surface }: { controls: StirPointerControls; frame: MixingPresentation; surface?: ReturnType<typeof visualFill> }) {
  const captured = useRef<number | null>(null);
  const pose=spoonPose(totalWeight(frame.operation.entries),frame.progress,frame.angle);
  function point(event: ReactPointerEvent<SVGGElement>, beginning = false, clientX = event.clientX, clientY = event.clientY) {
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    const position = clientToScene(svg, clientX, clientY);
    if (!position) return;
    // Adapt the photo ellipse to the unchanged controller's normalized stirring area.
    controls.pointer(surface ? BOWL_STIR_AREA.centerX + (position.x - surface.cx) / Math.max(1, surface.rx) * BOWL_STIR_AREA.radiusX : position.x,
      surface ? BOWL_STIR_AREA.centerY + (position.y - surface.cy) / Math.max(1, surface.ry) * BOWL_STIR_AREA.radiusY : position.y, beginning);
  }
  function release(event: ReactPointerEvent<SVGGElement>) {
    if (captured.current !== event.pointerId) return;
    captured.current = null; controls.release();
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  return <g aria-hidden="true" className="manual-stir-area"
    onPointerDown={(event) => { if (captured.current !== null || !event.isPrimary || event.button !== 0) return; event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); captured.current = event.pointerId; point(event, true); }}
    onPointerMove={(event) => { if (captured.current === event.pointerId) {
      event.preventDefault();
      const samples=event.nativeEvent.getCoalescedEvents?.()??[];
      if(samples.length)for(const sample of samples.slice(-64))point(event,false,sample.clientX,sample.clientY);
      else point(event);
    } }}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={(event) => { if (event.target===event.currentTarget&&captured.current === event.pointerId) { captured.current = null; controls.release(); } }}>
    <ellipse data-stage="manual-stir-area" cx={surface?.cx ?? 340} cy={surface?.cy ?? 265} rx={surface?.rx ?? 205} ry={surface?.ry ?? 67} fill="transparent" stroke="#e5c47e" strokeWidth="1" strokeOpacity=".24" strokeDasharray="5 9"/>
    {!surface && <path d="M0 0 L65 -180" transform={`translate(${pose.x} ${pose.y}) rotate(${pose.rotation})`} fill="none" stroke="transparent" strokeWidth="28"/>}
  </g>;
}
