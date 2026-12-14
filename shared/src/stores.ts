import { z } from 'zod';
import { stableId } from './contracts.js';

export const storeProductIds = ['mexicano','barbecue','hot-chili','hot-ketchup','ketchup','amba','mustard','thousand-island','sweet-chili','mayonnaise'] as const;
export const storePointSchema = z.object({lat:z.number().finite().min(-90).max(90),lng:z.number().finite().min(-180).max(180)}).strict();
const sourceUrl = z.url().max(1500).refine(s=>{const url=new URL(s);return url.protocol==='https:'&&!url.username&&!url.password;});
export const storeInputSchema = z.object({
 name:z.string().trim().min(1).max(150),city:z.enum(['Istanbul','Adana']),district:z.string().trim().min(1).max(150),address:z.string().trim().min(5).max(600),
 phone:z.string().trim().regex(/^[+\d ()-]{5,40}$/).nullable(),sourceUrl,
 coordinates:storePointSchema.nullable(),coordinateSource:sourceUrl.nullable(),
 availableProducts:z.array(z.enum(storeProductIds)).max(10).refine(a=>new Set(a).size===a.length),active:z.boolean(),
}).strict().refine(s=>s.coordinates===null?s.coordinateSource===null:s.coordinateSource!==null,{message:'Coordinates require a verification source'});
export type StoreInput=z.infer<typeof storeInputSchema>;
export const storeSchema=storeInputSchema.safeExtend({id:stableId,version:z.number().int().min(1),photoUrl:z.string().regex(/^\/api\/stores\/[a-z0-9-]+\/photo\?v=\d+$/).nullable(),availabilitySource:z.literal('owner-reported')});
export type Store=z.infer<typeof storeSchema>;
export const storeListSchema=z.object({data:z.array(storeSchema).max(500)}).strict();
export const storeResponseSchema=z.object({data:storeSchema}).strict();
export const storeWriteSchema=z.object({input:storeInputSchema,version:z.number().int().positive().optional()}).strict();
export type StorePoint=z.infer<typeof storePointSchema>;
export type TravelMode='driving'|'walking'|'transit';
export function storeDirectionsUrl(store:Pick<Store,'name'|'address'|'coordinates'>,mode:TravelMode,origin?:StorePoint){
 const q=new URLSearchParams({api:'1',destination:store.coordinates?`${store.coordinates.lat},${store.coordinates.lng}`:`${store.name}, ${store.address}`,travelmode:mode});
 if(origin){storePointSchema.parse(origin);q.set('origin',`${origin.lat},${origin.lng}`);}
 return 'https://www.google.com/maps/dir/?'+q;
}
export const storeRouteSchema=z.object({points:z.array(z.tuple([z.number().min(-90).max(90),z.number().min(-180).max(180)])).min(2).max(20000),distanceKm:z.number().finite().nonnegative(),durationMin:z.number().finite().nonnegative()}).strict();
export type StoreRoute=z.infer<typeof storeRouteSchema>;
export const storeRouteInputSchema=z.object({origin:storePointSchema,storeId:stableId,mode:z.enum(['driving','walking']),consent:z.literal(true)}).strict();
