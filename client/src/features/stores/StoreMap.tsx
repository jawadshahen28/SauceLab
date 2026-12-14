import {useEffect,useRef,useState} from 'react';
import {MapContainer,TileLayer,Marker,Popup,Polyline,useMap} from 'react-leaflet';
import L from 'leaflet';
import {useTranslation} from 'react-i18next';
import {storeDirectionsUrl,type Store,type StoreRoute,type StorePoint,type TravelMode} from '@saucelab/shared';
import 'leaflet/dist/leaflet.css';
import {storeMapProvider} from './mapProvider';
const icon=L.icon({iconUrl:'/assets/stores/pin.svg',iconSize:[32,42],iconAnchor:[16,42],popupAnchor:[0,-38]});
function Fit({stores,selected,route,city}:{stores:Store[];selected:Store|undefined;route:StoreRoute|undefined;city:string}){
 const map=useMap();
 const pointKey=JSON.stringify(stores.flatMap(s=>s.coordinates?[[s.coordinates.lat,s.coordinates.lng]]:[]));
 useEffect(()=>{if(route){map.fitBounds(route.points,{padding:[35,35]});}else if(selected?.coordinates){map.setView([selected.coordinates.lat,selected.coordinates.lng],15);}else{const points=JSON.parse(pointKey) as [number,number][];if(points.length)map.fitBounds(points,{padding:[45,45],maxZoom:12});else map.setView(city==='Istanbul'?[41.02,28.98]:city==='Adana'?[37,35.32]:[39,34],city==='all'?6:11);}},[map,pointKey,selected,route,city]);
 useEffect(()=>{const observer=new ResizeObserver(()=>map.invalidateSize());observer.observe(map.getContainer());return()=>observer.disconnect();},[map]);return null;
}
export function StoreMap({stores,selected,select,route,city,origin,mode}:{stores:Store[];selected:Store|undefined;select:(id:string)=>void;route:StoreRoute|undefined;city:string;origin:StorePoint|undefined;mode:TravelMode}){
 const {t}=useTranslation(),map=useRef<L.Map>(null),[tileError,setTileError]=useState(false),tr=(key:string)=>t(`stores.${key}` as 'stores.title');
 return <div className="sl-map-wrap"><div className="sl-zoom"><button aria-label={tr('zoomIn')} onClick={()=>map.current?.zoomIn()}>+</button><button aria-label={tr('zoomOut')} onClick={()=>map.current?.zoomOut()}>−</button></div><MapContainer ref={map} center={[39,34]} zoom={6} zoomControl={false} scrollWheelZoom className={`sl-map${storeMapProvider.nativeDark?' sl-native-dark':''}`} aria-label={tr('map')}>
  <TileLayer url={storeMapProvider.url} referrerPolicy="strict-origin-when-cross-origin" attribution={storeMapProvider.attribution} eventHandlers={{tileerror:()=>setTileError(true),tileload:()=>setTileError(false)}}/>
  <Fit stores={stores} selected={selected} route={route} city={city}/>
  {stores.flatMap(s=>s.coordinates&&s.coordinateSource?<Marker key={s.id} position={[s.coordinates.lat,s.coordinates.lng]} icon={icon} title={s.name} alt={s.name} eventHandlers={{click:()=>select(s.id)}}><Popup><strong>{s.name}</strong><p>{s.address}</p><a href={storeDirectionsUrl(s,mode,origin)} target="_blank" rel="noopener noreferrer">{tr('directions')}</a></Popup></Marker>:[])}
  {route&&<Polyline positions={route.points} pathOptions={{color:'#f4bc45',weight:5}}/>}
 </MapContainer>{tileError&&<p className="sl-tile-error" role="status">{tr('tileError')}</p>}</div>;
}
