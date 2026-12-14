import { useId, useLayoutEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ingredientKey, totalWeight, type MixtureEntry, type BlendMetadata } from '@saucelab/shared';
import { IngredientVisual } from './IngredientVisual';
import type { LabIngredient } from './ingredients';
import { bottlePose, depositScale, pourFrame, stableSeed, visualProfile, type PourOperation } from './pouring';
import { BlendSurface } from './BlendSurface';
import { MixingSpoon } from './MixingSpoon';
import { ManualStirArea, type StirPointerControls } from './ManualStirArea';
import { mixFrame, separateDeposits, spoonPose, type MixingPresentation } from './mixing';
import { BOWL_SURFACE, bowlFloorY, bowlSurfaceRadii } from './bowlGeometry';
import { clientToScene, FLOOR, PHOTO_OUTLETS, streamPath, visualFill } from './photoBowlGeometry';
import { PhotoBowlStage } from './PhotoBowlStage';

export interface BowlProps { entries: readonly MixtureEntry[]; ingredients: readonly LabIngredient[]; selected?: LabIngredient; operation?: PourOperation; progress?: number; reduced?: boolean; blend?: BlendMetadata; mixing?: MixingPresentation; manual?: StirPointerControls }
function depositPath(seed: number, rx: number, ry: number) {
  const points = Array.from({ length: 12 }, (_, index) => { const angle = index / 12 * Math.PI * 2; const noise = .91 + ((seed >>> (index % 8 * 3)) & 7) / 70; return { x: Math.cos(angle) * rx * noise, y: Math.sin(angle) * ry * noise }; });
  return points.map((point, index) => { const next = points[(index + 1) % points.length]!; const middle = { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 }; return `${index ? 'Q' : 'M'}${index ? `${point.x} ${point.y} ` : ''}${middle.x} ${middle.y}`; }).join(' ') + 'Z';
}

/** Legacy name retained for existing imports; only the supplied photographic bowl is rendered. */
export function SteelBowl({ entries, ingredients, selected, operation, progress = 1, reduced = false, blend, mixing, manual }: BowlProps) {
  const { t } = useTranslation(); const prefix = useId().replace(/:/g, '');
  const bottleRef = useRef<SVGGElement>(null), streamRef = useRef<SVGGElement>(null);
  // Pour frames deliberately contain fractional display weights between committed hundredths.
  const total = entries.reduce((sum, entry) => sum + entry.grams, 0), fill = visualFill(total);
  const originalProfile = selected ? visualProfile(selected) : null;
  const profile = originalProfile && selected ? { ...originalProfile, nozzle: selected.product ? PHOTO_OUTLETS[selected.id] ?? originalProfile.nozzle : originalProfile.nozzle } : null;
  const legacyPose = profile ? bottlePose(profile, reduced ? 1 : operation ? progress : 0) : null;
  // Keep the unchanged controller's timing/tilt, and reserve the photo's upper movement zone.
  const tilt = operation && !reduced ? pourFrame(progress).tilt : 0;
  const photoY = profile ? profile.rest.y - 90 + (136 - (profile.rest.y - 90)) * tilt : 0;
  const pose = legacyPose ? { ...legacyPose, x: legacyPose.x + 98, y: photoY } : null;
  const origin = legacyPose ? { x: legacyPose.nozzle.x + 98, y: legacyPose.nozzle.y + photoY - legacyPose.y } : FLOOR;
  const stream = operation && !reduced ? pourFrame(progress).stream : 0;
  const target = { x: fill.cx, y: total ? fill.cy : FLOOR.y };
  const width = profile?.flow === 'thick' ? 14 : profile?.flow === 'light' ? 5 : 9;
  const base = mixing?.operation.base ?? blend?.entries ?? [];
  const blendProgress = mixing ? reduced ? 1 : mixFrame(mixing.progress).blend : 0;
  const separate = separateDeposits(entries, base);
  const oldSpoon = mixing ? spoonPose(total, mixing.progress, mixing.angle) : null;
  const legacySurfaceY = bowlFloorY(BOWL_SURFACE.centerX) - bowlSurfaceRadii(depositScale(total)).ry - 5;
  const spoon = oldSpoon ? { x: fill.cx + (oldSpoon.x - BOWL_SURFACE.centerX) / 108 * fill.rx * .75, y: fill.cy + (oldSpoon.y - legacySurfaceY) / 20 * fill.ry * .75 } : null;
  // Read the actual transformed outlet through screen CTM, then back into the photo SVG.
  // This also respects responsive SVG letterboxing without consulting shelf coordinates.
  useLayoutEffect(() => {
    const bottle = bottleRef.current, svg = bottle?.ownerSVGElement, group = streamRef.current;
    const matrix = bottle?.getScreenCTM();
    if (!svg || !matrix || !profile || !group) return;
    const screen = new DOMPoint(profile.nozzle.x, profile.nozzle.y).matrixTransform(matrix);
    const actual = clientToScene(svg, screen.x, screen.y);
    if (!actual) return;
    for (const path of group.querySelectorAll('path')) path.setAttribute('d', streamPath(actual, target));
    group.dataset.nozzleX = actual.x.toFixed(2); group.dataset.nozzleY = actual.y.toFixed(2);
  });

  return <PhotoBowlStage label={t(blend || mixing ? 'lab.mix.bowl' : entries.length ? 'lab.bowlFilled' : 'lab.bowlEmpty')} fillScale={depositScale(total).toFixed(4)} manual={Boolean(manual)}
    liquid={<g data-layer="ingredient-deposits">
      <defs><radialGradient id={`${prefix}-gloss`} cx=".35" cy=".24"><stop stopColor="#fff9df" stopOpacity=".42" /><stop offset=".45" stopColor="#fff" stopOpacity=".1" /><stop offset="1" stopColor="#110700" stopOpacity=".3" /></radialGradient>
        <clipPath id={`${prefix}-fill`}><ellipse cx={fill.cx} cy={fill.cy} rx={fill.rx} ry={fill.ry} /></clipPath>
      </defs>
      <g clipPath={`url(#${prefix}-fill)`}>
        <BlendSurface entries={base} ingredients={ingredients} opacity={1 - blendProgress} base surface={visualFill(totalWeight(base))} />
        {separate.map((entry) => {
          const key = ingredientKey(entry), ingredient = ingredients.find((item) => item.key === key);
          if (!ingredient) return null;
          const seed = stableSeed(key), dry = visualProfile(ingredient).flow === 'dry';
          const fraction = Math.sqrt(entry.grams / Math.max(.01, total));
          const rx = fill.rx * Math.min(1, fraction * 1.05) * (dry ? .68 : 1), ry = fill.ry * Math.min(1, fraction * 1.05) * (dry ? .7 : 1);
          const offset = ((seed % 137) - 68) / 68;
          const wobble = mixing ? Math.sin(mixing.angle + seed) * blendProgress * (1 - blendProgress) : 0;
          const x = fill.cx + offset * fill.rx * .65 * (1 - fraction * .65) * (1 - blendProgress) + wobble * fill.rx * .1;
          const y = fill.cy + Math.sin(seed) * fill.ry * .4 * (1 - fraction * .65) * (1 - blendProgress);
          const path = depositPath(seed, rx, ry);
          return <g key={key} data-deposit={key} data-grams={entry.grams.toFixed(2)} opacity={1 - blendProgress} transform={`translate(${x} ${y})`}>
            <path d={path} fill="#000" opacity=".3" transform="translate(0 1)" /><path d={path} fill={ingredient.illustrativeColor} /><path d={path} fill={`url(#${prefix}-gloss)`} opacity={dry ? .15 : .9} />
            {!dry && <path d={`M${-rx * .53} ${-ry * .37} Q${-rx * .05} ${-ry * .88} ${rx * .47} ${-ry * .37}`} fill="none" stroke="#fff0cf" strokeWidth="1" strokeOpacity=".32" strokeLinecap="round" />}
            {dry && Array.from({ length: 15 }, (_, index) => <circle key={index} cx={Math.sin(seed + index * 4.3) * rx * .75} cy={Math.cos(seed + index * 3.1) * ry * .65} r={.45 + index % 3 * .25} fill={index % 3 ? '#302719' : '#ebd3a2'} opacity=".55" />)}
          </g>;
        })}
        {mixing && <BlendSurface entries={mixing.operation.entries} ingredients={ingredients} opacity={blendProgress} progress={blendProgress} angle={reduced ? 0 : mixing.angle} surface={fill} />}
      </g>
    </g>}
    stream={stream > 0 && profile && <g ref={streamRef} data-layer="pouring-stream" data-flow={profile.flow} data-nozzle-x={origin.x.toFixed(2)} data-nozzle-y={origin.y.toFixed(2)} data-landing-x={target.x} data-landing-y={target.y} aria-hidden="true" pointerEvents="none">
      {profile.flow === 'dry' ? Array.from({ length: 18 }, (_, index) => { const fraction = (progress * 4 + index / 18) % 1; return <ellipse key={index} cx={origin.x + (target.x - origin.x) * fraction + Math.sin(index * 4.1) * 6 * fraction} cy={origin.y + (target.y - origin.y) * fraction} rx={1.2 + index % 2} ry={1.7 + index % 2} fill={selected?.illustrativeColor} opacity={stream * .85} />; }) : <>
        <path d={streamPath(origin, target)} fill="none" stroke={selected?.illustrativeColor} strokeWidth={width * stream} strokeLinecap="round" />
        <path d={streamPath(origin, target)} fill="none" stroke="#fff3d0" strokeWidth={width * .18 * stream} strokeOpacity=".4" strokeLinecap="round" />
      </>}
    </g>}
    spoon={mixing && !reduced && spoon && <MixingSpoon frame={mixing} position={spoon} />}
    bottle={selected && profile && pose && <g ref={bottleRef} data-stage="animated-bottle" data-nozzle-x={origin.x.toFixed(2)} data-nozzle-y={origin.y.toFixed(2)} transform={`translate(${pose.x} ${pose.y}) rotate(${pose.angle})`}>
      <foreignObject x={-profile.width / 2} y="0" width={profile.width} height={profile.height}><div className="pour-bottle-asset"><IngredientVisual ingredient={selected} large /></div></foreignObject>
      {stream > 0 && selected.product && <g data-layer="nozzle-treatment"><ellipse cx={profile.nozzle.x} cy={profile.nozzle.y} rx="8" ry="3" fill="#201c15" /><ellipse cx={profile.nozzle.x} cy={profile.nozzle.y} rx="5" ry="1.7" fill={selected.illustrativeColor} /></g>}
    </g>}
    interaction={mixing && manual && !reduced && <ManualStirArea controls={manual} frame={mixing} surface={fill} />}
  />;
}
