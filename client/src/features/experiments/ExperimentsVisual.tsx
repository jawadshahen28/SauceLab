import { useMemo, useState } from 'react';
import { FlaskConical, ChefHat, ChartNoAxesColumnIncreasing, BrainCircuit, Search, Play, CalendarDays, Users, Target, ArrowRight, Filter } from 'lucide-react';
import './experiments.css';
export type Metric = {
    key: string;
    label: string;
    predicted: number | null;
    actual: number | null;
};
export type Experiment = {
    id: string;
    title: string;
    description: string;
    poster?: string;
    youtubeId?: string;
    videoUrl?: string;
    publishedDate?: string;
    duration?: string;
    featured?: boolean;
    date?: string;
    predictionInfo?:string; evidenceNotes?: string;
    preparation?: string[];
    loadReason?: string;
    team?: string;
    ingredients: {
        id: string;
        name: string;
        grams: number;
    }[];
    tasters: {
        id: string;
        name: string;
        scores: Record<string, number | null>;
    }[];
    metrics: Metric[];
    loadable: boolean;
    evidence: 'real' | 'illustrative';
};
type Props = {
    status?: 'loading' | 'ready' | 'error';
    readOnly?: boolean;
    experiments: Experiment[];
    t: (key: string) => string;
    onLoad: (id: string) => void;
    onManage?: () => void;
    assetBase?: string;
    locale?: string;
};
export default function ExperimentsVisual({ experiments, t, onLoad, onManage, assetBase = '/assets/experiments', locale = 'en', readOnly = false, status = 'ready' }: Props) {
    const [query, setQuery] = useState(''), [filter, setFilter] = useState('all'), [selected, setSelected] = useState(''), [playing, setPlaying] = useState('');
    const rows = useMemo(() => experiments.filter(e => (filter === 'all' || (filter === 'featured' && e.featured) || filter === e.evidence) && [e.title, e.description, ...e.ingredients.map(i => i.name)].join(' ').toLocaleLowerCase(locale).includes(query.toLocaleLowerCase(locale))), [experiments, query, filter, locale]);
    const current = rows.find(e => e.id === selected) || rows[0];
    const total = (current?.ingredients.reduce((s, i) => s + Math.round(i.grams * 100), 0) || 0) / 100;
    const num = (n: number | null | undefined) => n == null ? '—' : new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n);
    const poster = (e: Experiment) => e.poster || (e.youtubeId ? `https://i.ytimg.com/vi/${e.youtubeId}/hqdefault.jpg` : `${assetBase}/video-fallback.svg`);
    const videoOk = (e: Experiment) => Boolean(e.videoUrl&&/^\/api\/experiment-media\/[a-f0-9-]{36}\/video$/.test(e.videoUrl)||e.youtubeId&&/^[\w-]{11}$/.test(e.youtubeId));
    function choose(e: Experiment, play = false) { setSelected(e.id); setPlaying(play && videoOk(e) ? e.id : ''); if (window.matchMedia('(max-width:1100px)').matches)
        requestAnimationFrame(() => document.querySelector('.sx-detail')?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' })); }
    const mean = (key: string) => current?.metrics.find(m => m.key === key)?.actual ?? null;
    const measured = current?.metrics.filter(m => m.actual !== null) || [];
    const comparable = current?.metrics.filter(m => m.actual !== null && m.predicted !== null) || [];
    return <section className="sx-exp" style={{ backgroundImage: `linear-gradient(180deg,rgba(15,13,9,.22),#11130ff2 92%),url('${assetBase}/kitchen.webp')` }}>
  <header className="sx-hero"><h1>{t('heroStart')} <em>{t('heroAccent')}</em></h1><p>{t('intro')}</p><div className="sx-benefits">{[[ChefHat, 'kitchen', 'kitchenDesc'], [ChartNoAxesColumnIncreasing, 'measured', 'measuredDesc'], [BrainCircuit, 'learning', 'learningDesc']].map(([Icon, title, desc]) => { const I = Icon as typeof ChefHat; return <div key={String(title)}><I /><span><strong>{t(String(title))}</strong><small>{t(String(desc))}</small></span></div>; })}</div></header>
  <p className="sx-media-notice">{t('externalMedia')}</p><div className="sx-workspace"><section className="sx-panel sx-library"><header className="sx-library-head"><div className="sx-heading"><FlaskConical /><div><h2>{t('library')}</h2><small>{t('libraryDesc')}</small></div></div><div className="sx-tools"><label><Search size={15}/><input aria-label={t('search')} placeholder={t('search')} value={query} onChange={e => setQuery(e.target.value)}/></label><label><Filter size={14}/><select aria-label={t('filter')} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">{t('all')}</option><option value="featured">{t('featured')}</option><option value="real">{t('real')}</option><option value="illustrative">{t('illustrative')}</option></select></label></div></header>{onManage && <button className="sx-btn" onClick={onManage}>{t('manage')}</button>}
  <div className="sx-grid">{rows.map(e => <article key={e.id} className={`sx-card ${current?.id === e.id ? 'is-selected' : ''}`}><button className="sx-thumb" onClick={() => choose(e, true)} aria-label={`${t('watch')} ${e.title}`}><img src={poster(e)} alt="" onError={event => { if (!event.currentTarget.src.endsWith('/video-fallback.svg'))
        event.currentTarget.src = assetBase + '/video-fallback.svg'; }}/><span className="sx-play"><Play fill="currentColor" size={17}/></span>{e.featured && <span className="sx-feature">★ {t('featured')}</span>}{e.duration && <span className="sx-duration">{e.duration}</span>}</button><div className="sx-card-body"><small className="sx-gold">{e.id.slice(0, 8)}</small><h3>{e.title}</h3><p>{e.ingredients.map(i => i.name).join(', ') || e.description}</p>{e.evidence === 'illustrative' && <small>{t('illustrative')}</small>}{e.metrics.some(m=>m.actual!==null)&&<div className="sx-minimetrics">{e.metrics.filter(m => m.actual !== null).slice(0, 2).map(m => <span key={m.key}>{m.label} <b>{num(m.actual)}</b></span>)}</div>}<div className="sx-actions">{e.loadable&&e.evidence==='real'&&<button className="sx-btn green" disabled={readOnly || !e.loadable || e.evidence !== 'real'} title={readOnly ? t('previewOnly') : e.loadReason} onClick={() => onLoad(e.id)}><FlaskConical size={14}/>{t('load')}</button>}<button className="sx-btn" onClick={() => choose(e)}>{t('details')}<ArrowRight size={13}/></button></div>{!e.loadable && <small title={e.loadReason}>{t('notLoadable')}</small>}</div></article>)}</div>{!rows.length && <div className="sx-empty">{t(status === 'ready' ? (query ? 'noMatches' : 'empty') : status)}</div>}</section>
  <section className="sx-panel sx-detail">{current ? <><header className="sx-detail-head"><div><small className="sx-id">{current.id.slice(0, 8)}</small>{current.featured && <small className="sx-inline-feature">★ {t('featured')}</small>}<h2>{current.title}</h2>{current.description&&<p>{current.description}</p>}{!measured.length&&<small>{t('upload.videoOnly')}</small>}{!current.loadable && <p>{current.loadReason}</p>}{current.evidence === 'illustrative' && <small>{t('illustrative')}</small>}</div><div className="sx-meta">{current.date&&<span title={t('dateUtc')}><CalendarDays size={15}/>{current.date}</span>}{current.publishedDate&&<span><CalendarDays size={15}/>{t('upload.publicationDate')} {current.publishedDate}</span>}<span><Users size={15}/>{current.team || t('notAvailable')}</span></div></header><div className={`sx-detail-top ${current.ingredients.length?'':'is-video-only'}`}><div className="sx-video-wrap"><div className="sx-video">{playing === current.id && videoOk(current) ? current.videoUrl ? <video src={current.videoUrl} poster={poster(current)} controls autoPlay playsInline preload="metadata" aria-label={current.title}/> : <iframe title={current.title} src={`https://www.youtube-nocookie.com/embed/${current.youtubeId}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" sandbox="allow-scripts allow-same-origin allow-presentation" allowFullScreen referrerPolicy="strict-origin-when-cross-origin"/> : <button className="sx-thumb" aria-label={t('watch') + ' ' + current.title} onClick={() => setPlaying(current.id)} disabled={!videoOk(current)}><img src={poster(current)} alt="" onError={event => { if (!event.currentTarget.src.endsWith('/video-fallback.svg'))
            event.currentTarget.src = assetBase + '/video-fallback.svg'; }}/><span className="sx-play"><Play fill="currentColor"/></span>{!videoOk(current) && <span className="sx-duration">{t('noVideo')}</span>}</button>}</div>{current.youtubeId && <a className="sx-video-fallback" href={`https://www.youtube.com/watch?v=${current.youtubeId}`} target="_blank" rel="noopener noreferrer">{t('youtubeFallback')}</a>}</div>{Boolean(current.ingredients.length)&&<section className="sx-sub"><h3><FlaskConical />{t('ingredients')}</h3><table><tbody>{current.ingredients.map(i => <tr key={i.id}><td>{i.name}</td><td>{num(i.grams)} g</td><td>{total ? num(i.grams / total * 100) : '—'}%</td></tr>)}</tbody><tfoot><tr><th>{t('total')}</th><th>{num(total)} g</th><th>{total ? '100%' : '—'}</th></tr></tfoot></table></section>}</div>
  {Boolean(measured.length||comparable.length)&&<div className="sx-detail-bottom">{Boolean(measured.length)&&<section className="sx-sub"><h3 title={t('metricDefinition')}><Users />{t('tasting')}</h3><small>{t('tastingScale')}</small>{current.tasters.length ? <div className="sx-table-scroll"><table><thead><tr><th>{t('taster')}</th>{measured.map(m => <th key={m.key}>{m.label}</th>)}</tr></thead><tbody>{current.tasters.map(r => <tr key={r.id}><td>{r.name}</td>{measured.map(m => <td key={m.key}>{num(r.scores[m.key])}</td>)}</tr>)}</tbody><tfoot><tr><th>{t('average')}</th>{measured.map(m => <th key={m.key}>{num(mean(m.key))}</th>)}</tr></tfoot></table></div> : <p>{t('noTasting')}</p>}</section>}{Boolean(comparable.length)&&<section className="sx-sub"><h3><Target />{t('comparison')}</h3>{current.predictionInfo&&<small>{current.predictionInfo}</small>}<small className="sx-legend">● {t('predicted')} <span>● {t('actual')}</span></small>{comparable.map(m => <div className="sx-metric" key={m.key}><span>{m.label}</span><div>{[m.predicted, m.actual].map((v, i) => <div className="sx-track" key={i}>{v !== null && <i style={{ width: `${Math.max(0, Math.min(10, v)) * 10}%`, background: i ? '#ffad32' : '#51ec9c' }}/>}</div>)}</div><b>{num(m.predicted)} / {num(m.actual)}</b></div>)}{!comparable.length && <p>{t('noComparison')}</p>}</section>}</div>}{current.evidenceNotes && <p className="sx-evidence-note">{current.evidenceNotes}</p>}{Boolean(current.preparation?.length) && <details className="sx-preparation"><summary>{t('preparation')}</summary><ol>{current.preparation?.map((step, i) => <li key={i}>{step}</li>)}</ol></details>}<footer className="sx-learning"><BrainCircuit /><div><h3>{t('help')}</h3><small>{t('helpDesc')}</small></div></footer></> : <div className="sx-empty"><FlaskConical size={42}/><h2>{t(status === 'ready' ? 'empty' : status)}</h2>{status === 'ready' && <p>{t('emptyDesc')}</p>}</div>}</section></div></section>;
}
