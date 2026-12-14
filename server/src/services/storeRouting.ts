import {z} from 'zod';
import {storeRouteSchema,type StorePoint} from '@saucelab/shared';
import {HttpError} from '../middleware/errors.js';
// Operator-configured OSRM-compatible service only. No unlicensed public demo default.
const config=z.object({STORE_DRIVING_ROUTE_URL:z.union([z.literal(''),z.url().refine(s=>/^https?:$/.test(new URL(s).protocol)&&!new URL(s).username&&!new URL(s).password)]).default(''),STORE_WALKING_ROUTE_URL:z.union([z.literal(''),z.url().refine(s=>/^https?:$/.test(new URL(s).protocol)&&!new URL(s).username&&!new URL(s).password)]).default('')}).safeParse(process.env);
if(!config.success)throw Error(`Invalid environment variables: ${config.error.issues.map(issue=>issue.path.join('.')).join(', ')}`);
export const storeRoutingConfig=config.data;
export async function routeToStore(origin:StorePoint,destination:StorePoint,mode:'driving'|'walking'){
 const base=mode==='driving'?storeRoutingConfig.STORE_DRIVING_ROUTE_URL:storeRoutingConfig.STORE_WALKING_ROUTE_URL;
 if(!base)throw new HttpError(503,'STORE_ROUTE_UNAVAILABLE','In-page routing is not configured');
 const url=new URL(base.replace(/\/$/,'')+`/${origin.lng},${origin.lat};${destination.lng},${destination.lat}`);url.searchParams.set('overview','simplified');url.searchParams.set('geometries','geojson');url.searchParams.set('steps','false');
 try{const response=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});if(!response.ok)throw Error('provider');
 const text=await response.text();if(text.length>2_000_000)throw Error('response');
 const parsed=z.object({code:z.literal('Ok'),routes:z.array(z.object({distance:z.number().nonnegative(),duration:z.number().nonnegative(),geometry:z.object({type:z.literal('LineString'),coordinates:z.array(z.tuple([z.number(),z.number()])).min(2).max(20000)})})).min(1)}).parse(JSON.parse(text));
 const route=parsed.routes[0]!;return storeRouteSchema.parse({points:route.geometry.coordinates.map(([lng,lat])=>[lat,lng]),distanceKm:route.distance/1000,durationMin:route.duration/60});
 }catch{throw new HttpError(503,'STORE_ROUTE_UNAVAILABLE','Route provider unavailable');}
}
