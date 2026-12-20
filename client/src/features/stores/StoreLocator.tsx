import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router';
import {useTranslation} from 'react-i18next';
import {Navigation,Maximize,Minimize,Phone,RotateCcw} from 'lucide-react';
import {storeDirectionsUrl,type Store,type StorePoint,type StoreRoute,type TravelMode} from '@saucelab/shared';
import {useCatalog} from '../products/catalogContext';
import {localized} from '../products/catalog';
import {useAuth} from '../auth/authContext';
import {experimentAccess} from '../../services/experiments';
import {getStores,getStoreRoute,getStoreRouting,getSuppliedStoreDirectory} from '../../services/stores';
import {StoreMap} from './StoreMap';
import {LocatorV2} from './v2/code/LocatorV2';
import {matches,type Shop,type City} from './v2/code/locator';

export function StoreLocator(){
 const {t,i18n}=useTranslation(),tr=(key:string,options?:Record<string,unknown>)=>t(`stores.${key}` as 'stores.title',options??{}),{products}=useCatalog(),{user}=useAuth();
 const [stores,setStores]=useState<Store[]>([]),[status,setStatus]=useState('loading'),[attempt,retry]=useState(0),[admin,setAdmin]=useState(false);
 const [city,setCity]=useState<City|'all'>('all'),[search,setSearch]=useState(''),[selectedId,select]=useState(''),[mobileOnly,setMobileOnly]=useState(false),[mode,setMode]=useState<TravelMode>('driving');
 const [origin,setOrigin]=useState<StorePoint>(),[routeState,setRoute]=useState<{key:string;route:StoreRoute}|undefined>(),[message,setMessage]=useState(''),[locating,setLocating]=useState(false),[routingKey,setRouting]=useState(''),[routeSettings,setRouteSettings]=useState({driving:false,walking:false});
 const [full,setFull]=useState(false),panel=useRef<HTMLDivElement>(null),routeController=useRef<AbortController|undefined>(undefined),locationGeneration=useRef(0);
 useEffect(()=>{const c=new AbortController();getStores(c.signal).then(rows=>{setStores(rows);setStatus('ready');}).catch(error=>{if(c.signal.aborted)return;if(error?.serverCode==='DATABASE_UNAVAILABLE'){setStores(getSuppliedStoreDirectory());setStatus('directory');}else setStatus('error');});return()=>c.abort();},[attempt]);
 useEffect(()=>{let live=true;getStoreRouting().then(s=>{if(live)setRouteSettings(s);}).catch(()=>{});return()=>{live=false;};},[]);
 useEffect(()=>{let live=true;if(user)experimentAccess().then(s=>{if(live)setAdmin(s.admin);}).catch(()=>{});return()=>{live=false;};},[user]);
 const locale=i18n.resolvedLanguage==='ar'?'ar':i18n.resolvedLanguage==='tr'?'tr':'en';
 const shops:Shop[]=stores.map(s=>({id:s.id,name:s.name,city:s.city,district:s.district,address:s.address,...(s.coordinates&&s.coordinateSource?{point:[s.coordinates.lat,s.coordinates.lng] as const}:{})}));
 const visible=mobileOnly?[]:stores.filter(s=>matches(shops.find(shop=>shop.id===s.id)!,city,search));
 const truckVisible=(mobileOnly||city!=='Adana')&&(!search||'progress mobile saucelab taksim istanbul türkiye mobile truck'.includes(search.normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'')));
 const truckSelected=selectedId==='mobile-truck';
 const selected=visible.find(s=>s.id===selectedId),routeKey=JSON.stringify([selected?.id,city,search,mode,origin]),route=routeState?.key===routeKey?routeState.route:undefined,routing=routingKey===routeKey;
 useEffect(()=>()=>{routeController.current?.abort();},[routeKey]);
 useEffect(()=>()=>{locationGeneration.current++;routeController.current?.abort();},[]);
 useEffect(()=>{const onChange=()=>setFull(Boolean(document.fullscreenElement));document.addEventListener('fullscreenchange',onChange);return()=>document.removeEventListener('fullscreenchange',onChange);},[]);
 useEffect(()=>{if(!full)return;const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')setFull(false);};document.addEventListener('keydown',escape);return()=>document.removeEventListener('keydown',escape);},[full]);
 useEffect(()=>{const item=document.getElementById(`sl-${selectedId}`),list=item?.parentElement;if(item&&list&&list.scrollHeight>list.clientHeight){const itemBox=item.getBoundingClientRect(),listBox=list.getBoundingClientRect();if(itemBox.top<listBox.top)list.scrollTop-=listBox.top-itemBox.top;else if(itemBox.bottom>listBox.bottom)list.scrollTop+=itemBox.bottom-listBox.bottom;}},[selectedId]);
 function locate(){setMessage('');if(!navigator.geolocation){setMessage('locationError');return;}const generation=++locationGeneration.current;setLocating(true);navigator.geolocation.getCurrentPosition(p=>{if(generation!==locationGeneration.current)return;setOrigin({lat:p.coords.latitude,lng:p.coords.longitude});setLocating(false);},()=>{if(generation!==locationGeneration.current)return;setMessage('locationError');setLocating(false);},{timeout:10000,maximumAge:60000,enableHighAccuracy:false});}
 async function showRoute(){if(!selected?.coordinates||!origin||mode==='transit'||routing)return;routeController.current?.abort();const c=new AbortController();routeController.current=c;setRouting(routeKey);setMessage('');try{const result=await getStoreRoute(origin,selected.id,mode,c.signal);if(!c.signal.aborted)setRoute({key:routeKey,route:result});}catch{if(!c.signal.aborted)setMessage('routeError');}finally{if(!c.signal.aborted)setRouting('');}}
 async function fullscreen(){if(full){if(document.fullscreenElement)await document.exitFullscreen();else setFull(false);}else{try{if(panel.current?.requestFullscreen)await panel.current.requestFullscreen();else setFull(true);}catch{setFull(true);}}}
 const count=new Intl.NumberFormat(i18n.resolvedLanguage),pins=stores.filter(s=>s.coordinates&&s.coordinateSource).length;
 return <LocatorV2 locale={locale} ready={status==='ready'||status==='directory'} visible={shops.filter(s=>visible.some(row=>row.id===s.id))} selectedId={selectedId} query={search} city={city} mobileOnly={mobileOnly} truckVisible={truckVisible} mode={mode}
  onSearch={q=>{setSearch(q);select('');setMessage('');}} onCity={c=>{setCity(c);setMobileOnly(false);select('');setMessage('');}} onMobileOnly={()=>{setMobileOnly(v=>!v);setCity('all');setSearch('');select('');}} onMode={setMode} onSelect={select} onLocate={locate} locating={locating}
  href={(id,m)=>storeDirectionsUrl(stores.find(s=>s.id===id)!,m,origin)}
  notices={<div className="lv-notices">{admin&&user&&<Link to="/admin/stores">{tr('manage')}</Link>}{status==='loading'&&<p role="status">{tr('loading')}</p>}{status==='directory'&&<p role="status">{tr('directoryPreview')} <button onClick={()=>{setStatus('loading');retry(n=>n+1);}}>{tr('retry')}</button></p>}{status==='error'&&<p role="alert">{tr('error')} <button onClick={()=>{setStatus('loading');retry(n=>n+1);}}>{tr('retry')}</button></p>}</div>}
  map={<div ref={panel} className={"lv-map-surface"+(full?" lv-fullscreen":"")}>
   <div className="lv-map-controls"><button onClick={()=>void fullscreen()} aria-label={tr(full?'exitFullscreen':'fullscreen')}>{full?<Minimize size={18}/>:<Maximize size={18}/>}</button><button onClick={()=>{setCity('all');setMobileOnly(false);setSearch('');select('');setRoute(undefined);}} aria-label={tr('reset')}><RotateCcw size={18}/></button></div>
   <StoreMap stores={visible} selected={selected} select={select} route={route} city={city} origin={origin} mode={mode} truckVisible={truckVisible} truckSelected={truckSelected}/>
  </div>}
  footer={<div className="lv-footer">
   <p className="lv-disclosure">{tr('verifiedPins',{amount:count.format(pins)})} · {tr('pinNotice')} {tr('truckPinNotice')} {tr('reported')}</p>
   <div className="lv-details"><small>{tr('locationNotice')}</small>{origin&&<button onClick={()=>{locationGeneration.current++;setOrigin(undefined);setMessage('');}}>{tr('clearLocation')}</button>}
    {selected?<section className="sl-selected" aria-label={tr('storeInfo')}><div><h3><bdi>{selected.name}</bdi></h3><p><bdi>{selected.address}</bdi></p>{selected.phone&&<a href={`tel:${selected.phone.replace(/[^+\d]/g,'')}`}><Phone size={14}/><bdi>{selected.phone}</bdi></a>}</div><a className="sl-navigate" href={storeDirectionsUrl(selected,mode,origin)} target="_blank" rel="noopener noreferrer"><Navigation size={15}/>{tr('googleDirections')}</a><p className="sl-pin-state">{tr(selected.coordinates?'pinVerified':'pinPending')}</p><details><summary>{tr('availability')} ({count.format(selected.availableProducts.length)})</summary><ul>{selected.availableProducts.map(id=>{const p=products.find(p=>p.id===id);return <li key={id}>{p?localized(p.names,i18n.resolvedLanguage):id}</li>;})}</ul><small>{tr('reported')}</small></details><div className="lv-sources"><a href={selected.sourceUrl} target="_blank" rel="noopener noreferrer">{tr('v2Source')}</a>{selected.coordinateSource&&<a href={selected.coordinateSource} target="_blank" rel="noopener noreferrer">{tr('v2CoordinateSource')}</a>}</div>{mode==='transit'?<p>{tr('transitExternal')}</p>:routeSettings[mode]&&selected.coordinates?<button disabled={!origin||routing} onClick={()=>void showRoute()}>{tr(routing?'routing':'route')}</button>:<small>{tr('routeError')}</small>}{route&&<p className="sl-route-result">{tr('routeResult',{distance:count.format(Math.round(route.distanceKm*10)/10),minutes:count.format(Math.round(route.durationMin))})}</p>}</section>:truckSelected?<section className="lv-truck-details" aria-label={tr('mobileTruck')}><strong>{tr('mobileTruck')}</strong><span>{tr('proposedLaunch')} · {tr('taksim')}</span><b>{tr('comingSoon')}</b><small>{tr('liveGpsComingSoon')}</small></section>:<p className="sl-prompt">{tr('selectStore')}</p>}
    {message&&<p role="status">{tr(message)}</p>}{origin&&<p role="status">{tr('locationReady')}</p>}
   </div>
  </div>}/ >;
}
