import { useId, useMemo } from 'react';
import { ingredientKey, totalWeight, type MixtureEntry } from '@saucelab/shared';
import type { LabIngredient } from './ingredients';
import { blendTexture, estimateVisualColor, TAU } from './mixing';
import { depositScale, stableSeed } from './pouring';

export function BlendSurface({ entries, ingredients, opacity = 1, progress = 1, angle = 0, base = false, surface }: {
  entries: readonly MixtureEntry[]; ingredients: readonly LabIngredient[]; opacity?: number; progress?: number; angle?: number; base?: boolean;
  surface?: { cx: number; cy: number; rx: number; ry: number };
}) {
  const id = useId().replace(/:/g, '');
  const data = useMemo(() => {
    const color = estimateVisualColor(entries, new Map(ingredients.map((item) => [item.key, item.illustrativeColor])));
    const texture = blendTexture(entries, ingredients), scale = depositScale(totalWeight(entries));
    const bands = [...entries].sort((a, b) => b.grams - a.grams || ingredientKey(a).localeCompare(ingredientKey(b))).slice(0, 10).map((entry) => ({
      key: ingredientKey(entry), color: ingredients.find((item) => item.key === ingredientKey(entry))?.illustrativeColor ?? '#9a9279',
    }));
    return { ...color, ...texture, rx: 3 + scale * (texture.dryOnly ? 126 : 205), ry: 2 + scale * (texture.dryOnly ? 31 : 46), bands };
  }, [entries, ingredients]);
  if (!entries.length) return null;
  // Same sqrt(grams/1700) artistic scale as unmixed deposits. Never a volume estimate.
  const path = 'M-1 0 C-1 -.55 -.52 -1 .02 -.92 C.57 -1.04 1 -.51 .98 .05 C1 .57 .51 .98 -.04 .94 C-.61 1 -1 .51 -1 0Z';
  const marbling = Math.sin(Math.PI * progress) * .85;
  const specks = Math.min(24, Math.ceil(data.dryFraction * 80));
  return <g data-layer={base ? 'blended-base' : 'blended-surface'} data-blend-progress={progress.toFixed(3)} data-estimated-color={data.color ?? 'unknown'} data-texture={data.dryOnly ? 'dry' : 'sauce'} opacity={opacity} transform={`translate(${surface?.cx ?? 340} ${surface?.cy ?? 287}) scale(${surface?.rx ?? data.rx} ${surface?.ry ?? data.ry})`}>
    <defs>
      <clipPath id={`${id}-shape`}><path d={path}/></clipPath>
      <radialGradient id={`${id}-surface`} cx=".35" cy=".25"><stop stopColor="#fff7d3" stopOpacity={data.gloss}/><stop offset=".5" stopColor="#fff" stopOpacity=".025"/><stop offset="1" stopColor="#211609" stopOpacity=".38"/></radialGradient>
    </defs>
    <path d={path} fill="#000" opacity=".35" transform="translate(0 .15)"/>
    <path d={path} fill={data.color ?? '#9a9279'}/>
    <g clipPath={`url(#${id}-shape)`}>
      <g data-layer="blend-marbles" opacity={marbling}>
        {data.bands.map((band, index) => <path key={band.key} data-swirl={band.key}
          d={`M-1.3 ${-.65 + index * .17} C-.3 ${-1 + index * .2} .9 ${.8 - index * .14} .3 .05 S-.7 .5 1.25 ${.55 - index * .12}`}
          fill="none" stroke={band.color} strokeWidth={.12 + (index % 3) * .045} strokeLinecap="round" transform={`rotate(${angle / TAU * 170 + index * 27})`}/>) }
      </g>
      {Array.from({ length: specks }, (_, index) => { const seed = stableSeed(`spice-${index}`), phase = seed / 4294967295 * TAU + angle * .08 * (1 - progress); const r = .2 + (seed % 71) / 100; return <ellipse key={index} cx={Math.cos(phase) * r} cy={Math.sin(phase) * r} rx=".014" ry=".034" fill={index % 3 ? '#403323' : '#e3ce9f'} opacity=".55"/>; })}
      <path d={path} fill={`url(#${id}-surface)`}/>
      {!data.dryOnly && <><path d="M-.62 -.32 Q-.12 -.84 .5 -.4" fill="none" stroke="#fff2d0" strokeWidth=".032" opacity={data.gloss}/><path d="M-.7 .22 Q-.25 .63 .34 .34" fill="none" stroke="#382510" strokeWidth=".018" opacity=".18"/></>}
    </g>
  </g>;
}
