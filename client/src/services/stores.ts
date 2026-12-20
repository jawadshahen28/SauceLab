import {z} from 'zod';
import {storeInputSchema,storeListSchema,storeResponseSchema,storeRouteSchema,type Store,type StoreInput,type StorePoint} from '@saucelab/shared';
import suppliedStores from '../../../server/src/data/progress-stores.json';
import {apiRequest} from './api';
import {restoreSession} from './auth';
export const getStores=(signal?:AbortSignal)=>apiRequest('/stores',v=>storeListSchema.parse(v).data,{cache:'no-store',...(signal?{signal}:{})});
// The already supplied directory is a clearly labelled preview when Atlas cannot be reached.
// It is never written to MongoDB or represented as a live database response.
export function getSuppliedStoreDirectory():Store[] {
 return storeListSchema.parse({data:suppliedStores.map(({id,...input})=>({
  ...storeInputSchema.parse(input),id,version:1,photoUrl:null,availabilitySource:'owner-reported'
 }))}).data;
}
export const getAdminStores=()=>apiRequest('/admin/stores',v=>storeListSchema.parse(v).data,{cache:'no-store'});
export const getStoreRouting=()=>apiRequest('/stores/routing',v=>z.object({data:z.object({driving:z.boolean(),walking:z.boolean()})}).parse(v).data);
export const getStoreRoute=(origin:StorePoint,storeId:string,mode:'driving'|'walking',signal:AbortSignal)=>apiRequest('/stores/route',v=>storeRouteSchema.parse(z.object({data:z.unknown()}).parse(v).data),{method:'POST',body:JSON.stringify({origin,storeId,mode,consent:true}),signal},10000);
async function write(path:`/${string}`,method:string,body:unknown){const session=await restoreSession();if(!('user'in session))throw Error('Unauthenticated');return apiRequest(path,v=>method==='DELETE'?z.object({data:z.object({success:z.literal(true)})}).parse(v):storeResponseSchema.parse(v),{method,headers:{'X-CSRF-Token':session.csrfToken},body:JSON.stringify(body)});}
export const saveStore=(input:StoreInput,id?:string,version?:number)=>write(id?`/admin/stores/${id}`:'/admin/stores',id?'PATCH':'POST',{input,...(version?{version}:{})});
export const removeStore=(id:string,version:number)=>write(`/admin/stores/${id}`,'DELETE',{version});
export async function uploadStorePhoto(id:string,version:number,file:File){const session=await restoreSession();if(!('user'in session))throw Error('Unauthenticated');return apiRequest(`/admin/stores/${id}/photo`,v=>storeResponseSchema.parse(v).data,{method:'PUT',headers:{'X-CSRF-Token':session.csrfToken,'X-Store-Version':String(version),'X-Photo-Authorized':'true','Content-Type':file.type},body:file},20000);}
export const removeStorePhoto=async(id:string,version:number)=>{const session=await restoreSession();if(!('user'in session))throw Error('Unauthenticated');return apiRequest(`/admin/stores/${id}/photo`,v=>storeResponseSchema.parse(v).data,{method:'DELETE',headers:{'X-CSRF-Token':session.csrfToken},body:JSON.stringify({version})});};
