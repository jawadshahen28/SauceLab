import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { AnalysisResult } from '@saucelab/shared';
import { INTERIOR } from '../lab/photoBowlGeometry';
import './dynamic-recipe-thumbnail.css';

/** Presentation of the engine's artistic color estimate, never photographic evidence. */
export function DynamicRecipeThumbnail({ appearance, name }: { appearance: AnalysisResult['color']; name: string }) {
  const id = useId().replace(/:/g, '');
  const { t } = useTranslation();
  const color = appearance.coverage === 1 && /^#[0-9a-f]{6}$/i.test(appearance.color ?? '') ? appearance.color : null;
  const label = t(color ? 'myLab.estimatedAppearance' : 'myLab.appearanceUnavailable');
  return <figure className="ml-recipe-photo ml-dynamic-thumbnail" role="img" aria-label={`${name}: ${label}`} data-estimated-color={color ?? 'unknown'}>
    <svg viewBox="100 55 568 330" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <clipPath id={`${id}-interior`}><path d={INTERIOR} /></clipPath>
        <radialGradient id={`${id}-light`} cx=".32" cy=".19" r=".85"><stop stopColor="#fff8e0" stopOpacity=".34" /><stop offset=".42" stopColor="#fff" stopOpacity=".035" /><stop offset="1" stopColor="#28150c" stopOpacity=".4" /></radialGradient>
      </defs>
      <image href="/assets/lab-final/bowl-base.webp" x="0" y="0" width="768" height="512" />
      {color && <g clipPath={`url(#${id}-interior)`} data-thumbnail-layer="sauce">
        <ellipse cx="384" cy="190" rx="197" ry="54" fill={color} />
        <ellipse cx="384" cy="190" rx="197" ry="54" fill={`url(#${id}-light)`} />
        <ellipse cx="384" cy="190" rx="195" ry="52" fill="none" stroke="#392116" strokeOpacity=".18" strokeWidth="2" />
        <path d="M245 179 C278 140 434 139 492 168 C539 192 475 218 387 211 C300 205 290 172 369 164 C405 161 451 169 456 180" fill="none" stroke="#fff7df" strokeOpacity=".2" strokeWidth="3" strokeLinecap="round" />
        <path d="M272 204 C319 225 451 227 501 201" fill="none" stroke="#462d20" strokeOpacity=".13" strokeWidth="2" />
      </g>}
      <image href="/assets/lab-final/bowl-foreground.png" x="0" y="0" width="768" height="512" />
    </svg>
    <figcaption>{label}</figcaption>
  </figure>;
}
