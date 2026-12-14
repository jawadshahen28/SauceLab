import { useMemo, useState, type ReactNode } from 'react';
import { Bookmark, Layers, FlaskConical, Coins, Store, MapPin, Users, Star, Search, LayoutGrid, List, Play, Copy, Scale, Activity, ChefHat, Maximize2, Boxes, FileText, ArrowRight, Sparkles } from 'lucide-react';
import './my-lab.css';
import type { AnalysisResult } from '@saucelab/shared';
import { DynamicRecipeThumbnail } from './DynamicRecipeThumbnail';
import { formatFlavorScore } from './formatFlavorScore';
export type Recipe = {
    id: string;
    name: string;
    appearance: AnalysisResult['color'];
    scope: 'personal' | 'restaurant';
    ai?: boolean;
    tested?: boolean;
    favorite: boolean;
    updatedAt: string;
    flavors: {
        key: string;
        value: number | null;
    }[];
};
export type LabActivity = {
    id: string;
    title: string;
    detail: string;
    time: string;
};
export type MyLabProps = {
    title: ReactNode;
    locale?: string;
    name: string;
    restaurant: boolean;
    avatar?: string;
    location?: string;
    teamCount?: number;
    recipes: Recipe[];
    experiments: number | null;
    savings: number | null;
    activities: LabActivity[];
    t: (key: string) => string;
    onEdit: (id: string) => void;
    onDelete: (id: string) => void;
    busy: boolean;
    onOpen: (id: string) => void;
    onFavorite: (id: string) => void;
    onDuplicate: (id: string) => void;
    onCompare: (id: string) => void;
    onManage: () => void;
    onScale: (kg: number | null) => void;
    onBatch: () => void;
    onActivity: () => void;
    assetRoot?: string;
};
const colors: Record<string, string> = { sweetness: '#ef5686', sourness: '#f1d44b', saltiness: '#65c8e9', creaminess: '#b979e4', heat: '#ff7045', smokiness: '#b59a76' };
function ProductCluster({ placement }: { placement: 'header' | 'restaurant' }) {
    return <div className={`ml-product-cluster ml-product-cluster--${placement}`} aria-hidden="true">
        {['hot-chili', 'thousand-island', 'sweet-chili'].map(id => <img key={id} src={`/assets/products-redesign/bottles/${id}.webp`} alt="" />)}
    </div>;
}

export function MyLabVisual(p: MyLabProps) {
    const { t } = p;
    const a = p.assetRoot ?? '/assets/my-lab';
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [sort, setSort] = useState('latest');
    const [list, setList] = useState(false);
    const recipes = useMemo(() => p.recipes.filter(r => (filter === 'all' || filter === r.scope || (filter === 'ai' && r.ai) || (filter === 'tested' && r.tested) || (filter === 'favorite' && r.favorite)) && r.name.toLocaleLowerCase().includes(search.toLocaleLowerCase())).sort((x, y) => sort === 'name' ? x.name.localeCompare(y.name) : y.updatedAt.localeCompare(x.updatedAt)), [p.recipes, filter, search, sort]);
    const stats = [{ Icon: Bookmark, label: 'savedRecipes', value: p.recipes.length }, { Icon: Layers, label: 'favoriteMixes', value: p.recipes.filter(r => r.favorite).length }, { Icon: FlaskConical, label: 'recentExperiments', value: p.experiments ?? '—' }, { Icon: Coins, label: 'estimatedCostSavings', value: p.savings === null ? '—' : `${p.savings}%` }];
    return <section className="ml-page" style={{ backgroundImage: `linear-gradient(180deg,rgba(13,12,8,.22),rgba(17,15,10,.75) 42%,#12120e),url(${a}/kitchen.webp)` }}>
 <header className="ml-hero"><div className="ml-intro"><h1><span>{p.title}</span><Sparkles /></h1><p>{t('subtitle')}</p></div><div className="ml-profile">{p.avatar ? <img src={p.avatar} alt=""/> : <div className="ml-avatar"><Store /></div>}<div><h2><Store size={20}/>{p.name}</h2><span className="ml-tag gold">{t(p.restaurant ? 'restaurantAccount' : 'personalAccount')}</span><div className="ml-meta">{p.location && <span><MapPin size={13}/>{p.location}</span>}{p.teamCount !== undefined && <span><Users size={13}/>{p.teamCount} {t('teamMembers')}</span>}</div></div></div><div className="ml-hero-products"><ProductCluster placement="header" /></div></header>
 <section className="ml-stats" aria-label={t('statistics')}>{stats.map(({ Icon, label, value }, i) => <article key={label} title={i > 1 ? t('unavailableNote') : undefined} className={`ml-stat ${i % 2 ? 'gold' : 'green'}`}><Icon size={34}/><div><small>{t(label)}</small><strong>{value}</strong></div></article>)}</section>
 <div className="ml-middle"><section className="ml-panel ml-library"><header className="ml-library-head"><h2><Bookmark />{t('savedRecipes')} ({p.recipes.length})</h2><div className="ml-filters">{['all', 'restaurant', 'personal', 'ai', 'tested', 'favorite'].map(f => <button key={f} aria-pressed={filter === f} className={filter === f ? 'selected' : ''} onClick={() => setFilter(f)}>{t(f)}</button>)}</div><div className="ml-tools"><label className="ml-search"><Search size={15}/><input aria-label={t('search')} placeholder={t('search')} value={search} onChange={e => setSearch(e.target.value)}/></label><select aria-label={t('sort')} value={sort} onChange={e => setSort(e.target.value)}><option value="latest">{t('latest')}</option><option value="name">{t('name')}</option></select><button aria-label={t('grid')} aria-pressed={!list} onClick={() => setList(false)}><LayoutGrid size={17}/></button><button aria-label={t('list')} aria-pressed={list} onClick={() => setList(true)}><List size={17}/></button></div></header>
 <div className={`ml-recipes ${list ? 'list' : ''}`}>{recipes.map(r => <article className="ml-recipe" key={r.id}><div className="ml-recipe-body"><DynamicRecipeThumbnail appearance={r.appearance} name={r.name}/><div className="ml-recipe-info"><div className="ml-recipe-title"><h3>{r.name}</h3><button aria-label={t('favorite')} aria-pressed={r.favorite} disabled={p.busy} onClick={() => p.onFavorite(r.id)}><Star size={17} fill={r.favorite ? '#ffd36b' : 'none'}/></button></div><div className="ml-tags"><span className="ml-tag">{t(r.scope)}</span>{r.ai && <span className="ml-tag">{t('ai')}</span>}{r.tested && <span className="ml-tag purple">{t('tested')}</span>}</div><div className="ml-flavors" title={t('estimates')}>{r.flavors.slice(0, 6).map(f => <div key={f.key}><span>{t(f.key)}</span><i><b style={{ width: `${f.value === null ? 0 : Math.max(0, Math.min(10, f.value)) * 10}%`, background: colors[f.key] || '#e8b65e' }}/></i><small>{f.value === null ? '—' : `${formatFlavorScore(f.value, p.locale)}/10`}</small></div>)}</div></div></div><div className="ml-card-actions"><button className="ml-green" onClick={() => p.onOpen(r.id)}><Play size={14}/>{t('open')}</button><button onClick={() => p.onCompare(r.id)}><Scale size={14}/>{t('compare')}</button><button disabled={p.busy} onClick={() => p.onDuplicate(r.id)}><Copy size={14}/>{t('duplicate')}</button></div><details className="ml-overflow"><summary>{t('more')}</summary><button disabled={p.busy} onClick={() => p.onEdit(r.id)}>{t('edit')}</button><button disabled={p.busy} onClick={() => p.onDelete(r.id)}>{t('delete')}</button></details></article>)}{!recipes.length && <p className="ml-empty">{t('empty')}</p>}</div></section>
 <aside className="ml-panel ml-activity"><header><h2><Activity />{t('recentActivity')}</h2><button onClick={p.onActivity}>{t('viewAll')} <ArrowRight size={13}/></button></header>{p.activities.length ? p.activities.slice(0, 5).map(x => <div className="ml-event" key={x.id}><span className="ml-dot"/><Bookmark size={18}/><div><strong>{x.title}</strong><small>{x.detail}</small></div><time>{x.time}</time></div>) : <p className="ml-empty">{t('noActivity')}</p>}</aside></div>
 {p.restaurant && <section className="ml-panel ml-restaurant"><div className="ml-display"><ProductCluster placement="restaurant" /></div><div className="ml-restaurant-block"><h2><ChefHat />{t('restaurantLab')}</h2><p>{t('restaurantSubtitle')}</p><button className="ml-green" onClick={p.onManage}>{t('manageRestaurant')}<ArrowRight size={17}/></button></div><div className="ml-restaurant-block"><h2><Maximize2 />{t('scaleRecipe')}</h2><p>{t('scaleSubtitle')}</p><div className="ml-scale">{[1, 5, 10].map(n => <button key={n} onClick={() => p.onScale(n)}>{n} kg</button>)}<button onClick={() => p.onScale(null)}>{t('custom')}</button></div></div><div className="ml-restaurant-block"><h2><Boxes />{t('batchProduction')}</h2><p>{t('batchSubtitle')}</p><button className="ml-orange" onClick={p.onBatch}><FileText size={18}/>{t('createBatch')}<ArrowRight size={17}/></button></div></section>}
 </section>;
}
