import { useMemo, useState } from 'react';
import { BadgeCheck, BrainCircuit, CalendarDays, ChefHat, FlaskConical, Layers3, Play, Search, Target, Users, Video } from 'lucide-react';
import { useCatalog } from '../products/catalogContext';
import { CanonicalProductImage } from '../products/CanonicalProductImage';
import type { Experiment } from './ExperimentsVisual';
import { DemoPreview } from './DemoPreview';
import './experiments-v2.css';

type Props = { status: 'loading' | 'ready' | 'error'; experiments: Experiment[]; t: (key: string) => string; onLoad: (id: string) => void; onManage?: () => void; locale: string };
const fallback = '/assets/experiments/video-fallback.svg';
const poster = (e: Experiment) => e.poster || (e.youtubeId ? `https://i.ytimg.com/vi/${e.youtubeId}/hqdefault.jpg` : fallback);
const playable = (e: Experiment) => Boolean((e.videoUrl && /^\/api\/experiment-media\/[a-f0-9-]{36}\/video$/.test(e.videoUrl)) || (e.youtubeId && /^[\w-]{11}$/.test(e.youtubeId)));

export function ExperimentsV2Visual({ status, experiments, t, onLoad, onManage, locale }: Props) {
  const { products } = useCatalog();
  const [query, setQuery] = useState(''), [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(''), [playing, setPlaying] = useState('');
  const heroProducts = ['hot-chili', 'thousand-island', 'sweet-chili'].flatMap(id => products.filter(p => p.id === id));
  const rows = useMemo(() => experiments.filter(e => (filter === 'all' || (filter === 'featured' && e.featured) || filter === e.evidence) && [e.title, e.description, ...e.ingredients.map(i => i.name)].join(' ').toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale))), [experiments, filter, query, locale]);
  const current = rows.find(e => e.id === selected) || rows[0];
  const measured = current?.metrics.filter(m => m.actual !== null) ?? [];
  const comparable = current?.metrics.filter(m => m.actual !== null && m.predicted !== null) ?? [];
  const num = (n: number | null | undefined) => n == null ? '—' : new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
  const total = current?.ingredients.reduce((sum, item) => sum + Math.round(item.grams * 100), 0) ?? 0;
  function choose(e: Experiment, play = false) {
    setSelected(e.id); setPlaying(play && playable(e) ? e.id : '');
    if (window.matchMedia('(max-width: 900px)').matches) requestAnimationFrame(() => document.querySelector('.sx-detail')?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' }));
  }
  const image = (e: Experiment) => <img src={poster(e)} alt="" onError={event => { if (!event.currentTarget.src.endsWith('/video-fallback.svg')) event.currentTarget.src = fallback; }} />;
  return <section className="sx-exp exv2" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <header className="exv2-hero"><div className="exv2-hero-content">
      <div className="exv2-hero-bottles" aria-hidden="true">{heroProducts.map(product => <CanonicalProductImage key={product.id} product={product} decorative loading="eager" />)}</div>
      <div className="exv2-hero-copy"><h1>{t('heroStart')} {t('heroAccent')} <Play aria-hidden="true" /></h1><p>{t('v2Intro')}</p><div className="exv2-benefits" aria-label={t('v2Benefits')}><span><Play aria-hidden="true" />{t('v2Videos')}</span><span><Layers3 aria-hidden="true" />{t('v2Ingredients')}</span><span><BadgeCheck aria-hidden="true" />{t('v2Evidence')}</span></div></div>
    </div></header>
    <div className="exv2-inner"><p className="exv2-media-notice">{t('externalMedia')}</p><div className="sx-workspace exv2-workspace">
      <aside className="sx-panel sx-library exv2-panel" aria-label={t('library')}>
        <label className="exv2-search"><Search aria-hidden="true"/><input type="text" inputMode="search" enterKeyHint="search" aria-label={t('search')} placeholder={t('search')} value={query} onChange={e => setQuery(e.target.value)} /></label>
        <select className="sr-only" aria-label={t('filter')} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">{t('all')}</option><option value="featured">{t('featured')}</option><option value="real">{t('real')}</option><option value="illustrative">{t('illustrative')}</option></select>
        <div className="exv2-filters">{(['all','featured','real','illustrative'] as const).map(item => <button type="button" key={item} aria-pressed={filter === item} onClick={() => setFilter(item)}>{t(item === 'featured' ? item : `v2Filter.${item}`)}</button>)}</div>
        <div className="exv2-library-heading"><h2>{t('library')}</h2><span aria-live="polite">{num(rows.length)}</span></div>
        {onManage && <button type="button" className="exv2-manage" onClick={onManage}>{t('manage')}</button>}
        <div className="sx-grid exv2-list">{rows.map(e => <article className={`sx-card exv2-card${current?.id === e.id ? ' is-selected' : ''}`} key={e.id}><button type="button" className="sx-thumb exv2-pick" aria-pressed={current?.id === e.id} aria-label={`${t('watch')} ${e.title}`} onClick={() => choose(e, true)}><span className="exv2-card-art">{image(e)}<Play aria-hidden="true"/></span><span className="exv2-card-copy"><h3>{e.title}</h3><small>{e.description || (e.ingredients.length ? e.ingredients.map(i => i.name).join(', ') : t('upload.videoOnly'))}</small><em>{e.evidence === 'real' ? t('real') : t('illustrative')}</em></span></button>{e.loadable && e.evidence === 'real' && <button className="exv2-card-load" type="button" onClick={() => onLoad(e.id)}><FlaskConical size={14} aria-hidden="true"/>{t('load')}</button>}</article>)}
          {status === 'ready' && !rows.length && <p className="sx-empty" role="status">{t(query || filter !== 'all' ? 'noMatches' : 'empty')}</p>}</div>
      </aside>
      <section className="sx-panel sx-detail exv2-panel" aria-label={t('details')}>{current ? <>
        <div className="exv2-feature"><div className="exv2-feature-copy"><span className="exv2-badge"><FlaskConical aria-hidden="true"/>{current.evidence === 'real' ? t('real') : t('illustrative')}</span><h2>{current.title}</h2>{current.description && <p>{current.description}</p>}{!current.ingredients.length && <p className="exv2-unknown">{t('upload.noRecipe')}</p>}
          <div className="exv2-facts">{current.duration && <span><Video aria-hidden="true"/>{current.duration}</span>}{current.date && <span><CalendarDays aria-hidden="true"/>{current.date}</span>}{current.publishedDate && <span><CalendarDays aria-hidden="true"/>{t('upload.publicationDate')} {current.publishedDate}</span>}{current.team && <span><Users aria-hidden="true"/>{current.team}</span>}</div>
          {current.loadable && current.evidence === 'real' && <button type="button" className="exv2-primary" onClick={() => onLoad(current.id)}><FlaskConical aria-hidden="true"/>{t('load')}</button>}{!current.loadable && current.ingredients.length > 0 && <small className="exv2-load-reason">{current.loadReason}</small>}
        </div><div className="exv2-player-wrap"><div className="sx-video exv2-player">{playing === current.id && playable(current) ? current.videoUrl ? <video src={current.videoUrl} poster={poster(current)} controls autoPlay playsInline preload="metadata" aria-label={current.title}/> : <iframe title={current.title} src={`https://www.youtube-nocookie.com/embed/${current.youtubeId}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" sandbox="allow-scripts allow-same-origin allow-presentation" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/> : <button type="button" className="sx-thumb exv2-video-button" aria-label={`${t('watch')} ${current.title}`} disabled={!playable(current)} onClick={() => setPlaying(current.id)}>{image(current)}<span><Play fill="currentColor" aria-hidden="true"/>{!playable(current) && t('noVideo')}</span></button>}</div>{current.youtubeId && <a className="sx-video-fallback exv2-youtube" href={`https://www.youtube.com/watch?v=${current.youtubeId}`} target="_blank" rel="noopener noreferrer">{t('youtubeFallback')}</a>}</div></div>
        <div className="exv2-info"><section className="sx-sub"><h3><Layers3 aria-hidden="true"/>{t('ingredients')}</h3>{current.ingredients.length ? <table><tbody>{current.ingredients.map(i => <tr key={i.id}><td>{i.name}</td><td>{num(i.grams)} g</td></tr>)}</tbody><tfoot><tr><th>{t('total')}</th><th>{num(total / 100)} g</th></tr></tfoot></table> : <p>{t('upload.noRecipe')}</p>}</section>
          <section className="sx-sub"><h3><ChefHat aria-hidden="true"/>{t('preparation')}</h3>{current.preparation?.length ? <ol>{current.preparation.map((step,index) => <li key={index}>{step}</li>)}</ol> : <p>{t('v2UnknownPreparation')}</p>}</section>
          <section className="sx-sub"><h3><FlaskConical aria-hidden="true"/>{t('v2Record')}</h3><p>{current.evidence === 'real' ? t('real') : t('illustrative')}</p>{current.evidenceNotes && <p>{current.evidenceNotes}</p>}{current.predictionInfo && <small>{current.predictionInfo}</small>}</section></div>
        {(measured.length > 0 || comparable.length > 0) && <div className="exv2-results">{measured.length > 0 && <section className="sx-sub"><h3><Users aria-hidden="true"/>{t('tasting')}</h3><small>{t('tastingScale')}</small>{current.tasters.length ? <div className="exv2-table-scroll"><table><thead><tr><th>{t('taster')}</th>{measured.map(m => <th key={m.key}>{m.label}</th>)}</tr></thead><tbody>{current.tasters.map(row => <tr key={row.id}><td>{row.name}</td>{measured.map(m => <td key={m.key}>{num(row.scores[m.key])}</td>)}</tr>)}</tbody><tfoot><tr><th>{t('average')}</th>{measured.map(m => <th key={m.key}>{num(m.actual)}</th>)}</tr></tfoot></table></div> : <p>{t('noTasting')}</p>}</section>}{comparable.length > 0 && <section className="sx-sub"><h3><Target aria-hidden="true"/>{t('comparison')}</h3>{comparable.map(m => <div className="exv2-metric" key={m.key}><span>{m.label}</span><div><i style={{ width: `${Math.max(0,Math.min(10,m.predicted ?? 0))*10}%` }}/><i style={{ width: `${Math.max(0,Math.min(10,m.actual ?? 0))*10}%` }}/></div><b>{num(m.predicted)} / {num(m.actual)}</b></div>)}<small>{t('predicted')} / {t('actual')}</small></section>}</div>}
        <footer className="exv2-footer"><BrainCircuit aria-hidden="true"/><div><strong>{t('help')}</strong><p>{t('helpDesc')}</p></div></footer>
      </> : <div className="sx-empty"><FlaskConical aria-hidden="true"/><h2>{t(status === 'ready' ? (query || filter !== 'all' ? 'noMatches' : 'empty') : status)}</h2>{status === 'ready' && <p>{t('emptyDesc')}</p>}</div>}</section>
    </div>{import.meta.env.DEV && <DemoPreview locale={locale}/>}</div>
  </section>;
}
