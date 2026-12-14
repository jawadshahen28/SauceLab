import {z} from 'zod';
import {experimentMediaResponseSchema,experimentThumbnailResponseSchema,experimentTranslationsSchema,type experimentTranslationInputSchema} from '@saucelab/shared';
import {apiRequest,ApiError} from './api';
import {restoreSession} from './auth';
export const mediaSettings=()=>apiRequest('/admin/experiment-media/settings',v=>z.object({data:z.object({maxVideoBytes:z.number().positive(),maxThumbnailBytes:z.number().positive()})}).parse(v).data);
export const getVideo=(id:string)=>apiRequest(`/admin/experiment-media/${id}`,v=>experimentMediaResponseSchema.parse(v).data);
async function session(){const value=await restoreSession();if(!('user'in value))throw new ApiError('HTTP_ERROR',401,'UNAUTHENTICATED');return value;}
export async function uploadMedia(file:File,kind:'video'|'thumbnail',signal:AbortSignal,progress:(percentage:number)=>void){
 const auth=await session();signal.throwIfAborted();
 return new Promise<unknown>((resolve,reject)=>{
  const xhr=new XMLHttpRequest(),abort=()=>xhr.abort();signal.addEventListener('abort',abort,{once:true});
  const done=()=>signal.removeEventListener('abort',abort);
  xhr.open('POST','/api/admin/experiment-media'+(kind==='thumbnail'?'/thumbnail':''));xhr.withCredentials=true;xhr.setRequestHeader('Content-Type','application/octet-stream');xhr.setRequestHeader('X-CSRF-Token',auth.csrfToken);
  xhr.upload.onprogress=event=>{if(event.lengthComputable)progress(Math.min(100,Math.round(event.loaded/event.total*100)));};
  xhr.onload=()=>{done();let value:unknown;try{value=JSON.parse(xhr.responseText);}catch{reject(new ApiError('INVALID_RESPONSE'));return;}
   if(xhr.status>=200&&xhr.status<300)resolve(value);else{const detail=z.object({error:z.object({code:z.string()})}).safeParse(value);reject(new ApiError('HTTP_ERROR',xhr.status,detail.success?detail.data.error.code:undefined));}};
  xhr.onerror=()=>{done();reject(new ApiError('NETWORK_ERROR'));};xhr.onabort=()=>{done();reject(new DOMException('Upload cancelled','AbortError'));};xhr.send(file);
 });
}
export const uploadVideo=async(file:File,signal:AbortSignal,progress:(n:number)=>void)=>experimentMediaResponseSchema.parse(await uploadMedia(file,'video',signal,progress)).data;
export const uploadThumbnail=async(file:File,signal:AbortSignal,progress:(n:number)=>void)=>experimentThumbnailResponseSchema.parse(await uploadMedia(file,'thumbnail',signal,progress)).data;
export async function removeUnusedMedia(id:string){const auth=await session();return apiRequest(`/admin/experiment-media/${id}`,v=>v,{method:'DELETE',headers:{'X-CSRF-Token':auth.csrfToken},body:'{}'});}
export async function translateVideo(input:z.infer<typeof experimentTranslationInputSchema>){const auth=await session();return apiRequest('/admin/experiment-media/translate',v=>z.object({data:experimentTranslationsSchema}).parse(v).data,{method:'POST',headers:{'X-CSRF-Token':auth.csrfToken},body:JSON.stringify(input)},25000);}
