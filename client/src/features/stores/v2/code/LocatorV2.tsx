import type {ReactNode} from 'react'
import {useTranslation} from 'react-i18next'
import {ArrowLeft,ArrowRight,Bus,Car,Crosshair,Footprints,MapPin,Search,Store,Truck} from 'lucide-react'
import type {Shop,City,Mode} from './locator'
import {hasPoint} from './locator'
import './locator-v2.css'

type Props={
 locale:'en'|'ar'|'tr'
 visible:readonly Shop[]
 selectedId:string|undefined
 ready:boolean
 query:string
 city:City|'all'
 mobileOnly:boolean
 truckVisible:boolean
 mode:Mode
 onSearch:(q:string)=>void
 onCity:(city:City|'all')=>void
 onMobileOnly:()=>void
 onMode:(mode:Mode)=>void
 onSelect:(id:string)=>void
 onLocate:()=>void
 locating?:boolean
 href:(id:string,mode:Mode)=>string
 map:ReactNode
 notices?:ReactNode
 footer?:ReactNode
}
export function LocatorV2(p:Props){
 const {t:translate}=useTranslation()
 const keys=['v2Title','v2Subtitle','search','v2All','Istanbul','Adana',p.locating?'locating':'locate','v2Stores','directions','driving','walking','transit','empty','v2ShowAll','v2TravelMode','v2AddressDirections']
 const t=keys.map(key=>translate(('stores.'+key) as 'stores.title')),rtl=p.locale==='ar',Arrow=rtl?ArrowRight:ArrowLeft
 const brand=<bdi lang="en" className="lv-brand">Progress</bdi>
 return <section className="lv2" dir={rtl?'rtl':'ltr'}>
  <header className="lv-hero"><div>
   <h1>{p.locale==='tr'?<>{brand} {t[0]}</>:<>{t[0]} {brand}</>}</h1>
   <p>{t[1]}</p>
  </div></header>
  <div className="lv-inner">
   <div className="lv-tools">
    <label className="lv-search"><Search aria-hidden="true"/><input type="search" aria-label={t[2]} placeholder={t[2]} value={p.query} onChange={e=>p.onSearch(e.currentTarget.value)}/></label>
    {(['all','Istanbul','Adana'] as const).map((c,i)=><button type="button" key={c} aria-pressed={p.city===c} onClick={()=>p.onCity(c)}>{i?<MapPin/>:<Store/>}{t[3+i]}</button>)}
    <button type="button" className="lv-truck-filter" aria-pressed={p.mobileOnly} onClick={p.onMobileOnly}><Truck aria-hidden="true"/>{translate('stores.mobileTruck')}</button>
    <button className="lv-red" type="button" disabled={p.locating} aria-busy={p.locating} onClick={p.onLocate}><Crosshair/>{t[6]}</button>
   </div>
   {p.notices}
   <div className="lv-grid">
    <aside className="lv-list"><h2>{p.mobileOnly?translate('stores.mobileTruck'):t[7]} <span aria-live="polite">{new Intl.NumberFormat(p.locale).format(p.mobileOnly&&p.truckVisible?1:p.visible.length)}</span></h2>
     <div className="lv-scroll" tabIndex={0} aria-label={t[7]}>
     {p.visible.map(s=><article id={`sl-${s.id}`} className="lv-card" data-store-id={s.id} key={s.id} data-active={p.selectedId===s.id}>
      <button type="button" className="lv-pick" onClick={()=>p.onSelect(s.id)} aria-pressed={p.selectedId===s.id}>
       <Store aria-hidden="true"/><span><strong dir="auto">{s.name}</strong>
       <span className="lv-place"><MapPin aria-hidden="true"/><bdi>{s.district}, {s.city==='Istanbul'?'İstanbul':'Adana'}</bdi></span></span>
      </button>
      <a className="lv-directions" href={p.href(s.id,p.mode)} target="_blank" rel="noopener noreferrer" aria-label={t[8]+' — '+s.name}><Arrow/>{t[8]}</a>
      <address dir="ltr">{s.address}</address>
      {(s.distanceLabel||!hasPoint(s))&&<small className={!hasPoint(s)?'sr-only':undefined}>{!hasPoint(s)?t[15]:s.distanceLabel}</small>}
     </article>)}
     {p.truckVisible&&<article className="lv-truck-card" data-active={p.selectedId==='mobile-truck'} id="sl-mobile-truck">
      <button type="button" className="lv-truck-pick" onClick={()=>p.onSelect('mobile-truck')} aria-pressed={p.selectedId==='mobile-truck'}>
       <img src="/assets/stores/mobile-truck.webp" alt=""/><span className="lv-truck-copy"><small>{translate('stores.proposedLaunch')}</small><strong>{translate('stores.mobileTruck')}</strong><span><MapPin size={16} aria-hidden="true"/>{translate('stores.taksim')}</span><b>{translate('stores.comingSoon')}</b><em>{translate('stores.liveGpsComingSoon')}</em></span>
      </button>
     </article>}
     {p.ready&&!p.visible.length&&!p.truckVisible&&<div className="lv-empty" role="status">{t[12]} <button type="button" onClick={()=>{p.onSearch('');p.onCity('all')}}>{t[13]}</button></div>}
     </div>
    </aside>
    <div className="lv-map" dir="ltr">{p.map}</div>
   </div>
   <div className="lv-modes" role="group" aria-label={t[14]}>
    {(['driving','walking','transit'] as const).map((m,i)=>{
     const Icon=[Car,Footprints,Bus][i]!
     return <button type="button" key={m} onClick={()=>p.onMode(m)} aria-pressed={m===p.mode}><Icon/>{t[i+9]}</button>
    })}
   </div>
   {p.footer}
  </div>
 </section>
}
export function ShopPopup({shop,href,label}:{shop:Shop,href:string,label:string}){
 return <div className="lv-popup"><strong dir="auto">{shop.name}</strong><span><MapPin size={15}/>{shop.district}, {shop.city==='Istanbul'?'İstanbul':'Adana'}</span><a href={href} rel="noopener noreferrer" target="_blank">{label}</a></div>
}
