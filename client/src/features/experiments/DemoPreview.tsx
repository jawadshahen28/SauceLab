import { useState } from 'react';
import { Play, FlaskConical } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useCatalog } from '../products/catalogContext';
import { localized } from '../products/catalog';

const demos = [
  { id: 'burger', ingredients: [{ id: 'mayonnaise', grams: 60 }, { id: 'ketchup', grams: 40 }] },
  { id: 'chili', ingredients: [{ id: 'mayonnaise', grams: 75 }, { id: 'sweet-chili', grams: 25 }] }
] as const;
const media = '/__dev/experiments-v2';

export function DemoPreview({ locale }: { locale: string }) {
  const { t } = useTranslation();
  const { products } = useCatalog();
  const local = import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(window.location.hostname);
  const [enabled, setEnabled] = useState(() => local && new URLSearchParams(window.location.search).get('demo') === '1');
  const [selected, setSelected] = useState<(typeof demos)[number]['id']>('burger');
  if (!local) return null;
  const tr = (key: string) => t(`experiments.demo.${key}` as 'experiments.library');
  const current = demos.find(d => d.id === selected)!;
  return <section className="exv2-demo" aria-labelledby="exv2-demo-title">
    <div className="exv2-demo-heading"><div><span>{tr('eyebrow')}</span><h2 id="exv2-demo-title">{tr('title')}</h2><p>{tr('disclaimer')}</p></div><button type="button" onClick={() => setEnabled(value => !value)} aria-expanded={enabled}>{tr(enabled ? 'hide' : 'show')}</button></div>
    {enabled && <div className="exv2-demo-content"><div className="exv2-demo-list">{demos.map(d => <button type="button" key={d.id} aria-pressed={selected === d.id} onClick={() => setSelected(d.id)}><img src={`${media}/${d.id}.webp`} alt=""/><span><strong>{tr(`${d.id}.title`)}</strong><small>{tr('untested')}</small></span><Play aria-hidden="true"/></button>)}</div>
      <div className="exv2-demo-detail"><video key={current.id} src={`${media}/${current.id}.mp4`} poster={`${media}/${current.id}.webp`} controls playsInline preload="metadata" aria-label={tr(`${current.id}.title`)}/><div><span className="exv2-demo-label"><FlaskConical aria-hidden="true"/>{tr('untested')}</span><h3>{tr(`${current.id}.title`)}</h3><p>{tr(`${current.id}.description`)}</p><h4>{t('experiments.ingredients')}</h4><ul>{current.ingredients.map(item => <li key={item.id}><span>{products.find(p => p.id === item.id) ? localized(products.find(p => p.id === item.id)!.names, locale) : item.id}</span><b>{new Intl.NumberFormat(locale).format(item.grams)} g</b></li>)}</ul><h4>{t('experiments.preparation')}</h4><p>{tr('step')}</p><h4>{tr('usesTitle')}</h4><p>{tr(`${current.id}.uses`)}</p></div></div>
    </div>}
  </section>;
}
