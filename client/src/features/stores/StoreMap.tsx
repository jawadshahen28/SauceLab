import {useEffect,useRef,useState} from 'react';
import {MapContainer,TileLayer,Marker,Popup,Polyline,useMap} from 'react-leaflet';
import L from 'leaflet';
import {useTranslation} from 'react-i18next';
import {storeDirectionsUrl,type Store,type StoreRoute,type StorePoint,type TravelMode} from '@saucelab/shared';
import 'leaflet/dist/leaflet.css';
import {storeMapProvider} from './mapProvider';
import pinUrl from './v2/assets/shop-pin.svg';
import truckPinUrl from './v2/assets/truck-pin.svg';
import {ShopPopup} from './v2/code/LocatorV2';
const icon=L.icon({iconUrl:pinUrl,iconSize:[44,54],iconAnchor:[22,52],popupAnchor:[0,-48]});
const selectedIcon=L.icon({iconUrl:pinUrl,iconSize:[44,54],iconAnchor:[22,52],popupAnchor:[0,-48],className:'lv-selected-pin'});
const truckIcon=L.icon({iconUrl:truckPinUrl,iconSize:[54,66],iconAnchor:[27,64],popupAnchor:[0,-55],className:'lv-truck-pin'});
const truckPoint:[number,number]=[41.0369,28.9850];
function StoreMarker({store,active,select,mode,origin}:{store:Store;active:boolean;select:(id:string)=>void;mode:TravelMode;origin:StorePoint|undefined}){
 const marker=useRef<L.Marker>(null),{t}=useTranslation();
 useEffect(()=>{if(active)marker.current?.openPopup();else marker.current?.closePopup();},[active]);
 if(!store.coordinates||!store.coordinateSource)return null;
 return <Marker ref={marker} position={[store.coordinates.lat,store.coordinates.lng]} icon={active?selectedIcon:icon} title={store.name} alt={store.name} eventHandlers={{click:()=>select(store.id)}}><Popup><ShopPopup shop={{id:store.id,name:store.name,city:store.city,district:store.district,address:store.address}} href={storeDirectionsUrl(store,mode,origin)} label={t('stores.directions')}/></Popup></Marker>;
}
function Fit({stores,selected,route,city,truckVisible,truckSelected}:{stores:Store[];selected:Store|undefined;route:StoreRoute|undefined;city:string;truckVisible:boolean;truckSelected:boolean}){
 const map=useMap();
 const pointKey=JSON.stringify(stores.flatMap(s=>s.coordinates&&s.coordinateSource?[[s.coordinates.lat,s.coordinates.lng]]:[]));
 useEffect(()=>{
  function fit(){
   map.invalidateSize();
   if(truckSelected){map.setView(truckPoint,15,{animate:false});if(map.getSize().y<470)map.panBy([0,-120],{animate:false});}
   else if(route)map.fitBounds(route.points,{padding:[35,35],animate:false});
   else if(selected?.coordinates&&selected.coordinateSource)map.setView([selected.coordinates.lat,selected.coordinates.lng],15,{animate:false});
   else{
    const points=JSON.parse(pointKey) as [number,number][];
    if(truckVisible)points.push(truckPoint);
    if(points.length)map.fitBounds(points,{padding:[55,65],maxZoom:points.length===1?13:12,animate:false});
    else map.setView(city==='Istanbul'?[41.02,28.98]:city==='Adana'?[37,35.32]:[39,34],city==='all'?6:11,{animate:false});
   }
  }
  fit();
  const observer=new ResizeObserver(fit);observer.observe(map.getContainer());return()=>observer.disconnect();
 },[map,pointKey,selected,route,city,truckVisible,truckSelected]);return null;
}
export function StoreMap({stores,selected,select,route,city,origin,mode,truckVisible,truckSelected}:{stores:Store[];selected:Store|undefined;select:(id:string)=>void;route:StoreRoute|undefined;city:string;origin:StorePoint|undefined;mode:TravelMode;truckVisible:boolean;truckSelected:boolean}){
 const {t}=useTranslation(),map=useRef<L.Map>(null),[tileError,setTileError]=useState(false),tr=(key:string)=>t(`stores.${key}` as 'stores.title');
 const truckMarker=useRef<L.Marker>(null);
 useEffect(()=>{if(truckSelected)truckMarker.current?.openPopup();else truckMarker.current?.closePopup();},[truckSelected]);
 return <div className="lv-map-wrap"><div className="lv-zoom"><button aria-label={tr('zoomIn')} onClick={()=>map.current?.zoomIn()}>+</button><button aria-label={tr('zoomOut')} onClick={()=>map.current?.zoomOut()}>−</button></div><MapContainer ref={map} center={[39,34]} zoom={6} zoomControl={false} fadeAnimation={false} scrollWheelZoom className="lv-leaflet" aria-label={tr('map')}>
  <TileLayer url={storeMapProvider.url} referrerPolicy="strict-origin-when-cross-origin" attribution={storeMapProvider.attribution} eventHandlers={{tileerror:()=>setTileError(true),tileload:()=>setTileError(false)}}/>
  <Fit stores={stores} selected={selected} route={route} city={city} truckVisible={truckVisible} truckSelected={truckSelected}/>
  {stores.map(s=><StoreMarker key={s.id} store={s} active={selected?.id===s.id} select={select} mode={mode} origin={origin}/>)}
  {truckVisible&&<Marker ref={truckMarker} position={truckPoint} icon={truckIcon} zIndexOffset={1000} title={tr('mobileTruck')} alt={tr('mobileTruck')} eventHandlers={{click:()=>select('mobile-truck')}}><Popup><div className="lv-truck-popup"><img src="/assets/stores/mobile-truck.webp" alt=""/><strong>{tr('mobileTruck')}</strong><span>{tr('taksim')}</span><b>{tr('comingSoon')}</b><small>{tr('proposedLaunch')}</small><small>{tr('liveGpsComingSoon')}</small></div></Popup></Marker>}
  {route&&<Polyline positions={route.points} pathOptions={{color:'#f4bc45',weight:5}}/>}
 </MapContainer>{tileError&&<p className="lv-tile-error" role="status">{tr('tileError')}</p>}</div>;
}
