import {randomUUID} from 'node:crypto';
import {createReadStream,createWriteStream} from 'node:fs';
import {mkdir,open,rename,rm,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {Transform} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import type {Request,Response} from 'express';
import {z} from 'zod';
import ffmpegStatic from 'ffmpeg-static';
import {env} from '../config/env.js';
import {HttpError} from '../middleware/errors.js';
import {ExperimentMediaModel,type ExperimentMediaRecord} from '../models/ExperimentMedia.js';
import {ExperimentModel} from '../models/Experiment.js';

const run=promisify(execFile);
const staticProbe:unknown=createRequire(import.meta.url)('ffprobe-static');
const ffprobePath=z.object({path:z.string().min(1)}).parse(staticProbe).path;
export const mediaDirectory=()=>resolve(env.EXPERIMENT_MEDIA_DIR||fileURLToPath(new URL('../../../var/experiment-media',import.meta.url)));
export const maxVideoBytes=()=>env.EXPERIMENT_MAX_VIDEO_MB*1024*1024;
const fail=(code='INVALID_VIDEO',status=400)=>new HttpError(status,code,'Media operation could not be completed');
function safeId(id:string){if(!z.uuid().safeParse(id).success)throw fail('MEDIA_NOT_FOUND',404);return id;}
function path(id:string,extension:string){if(!['mp4','webm','jpg','upload'].includes(extension))throw fail('MEDIA_NOT_FOUND',404);return resolve(mediaDirectory(),safeId(id)+'.'+extension);}
const probeSchema=z.object({format:z.object({duration:z.string().optional(),format_name:z.string()}),streams:z.array(z.object({codec_type:z.string(),codec_name:z.string().optional(),width:z.number().optional(),height:z.number().optional(),pix_fmt:z.string().optional(),duration:z.string().optional()}))});
async function probe(file:string,signal:AbortSignal){
 try{const {stdout}=await run(env.EXPERIMENT_FFPROBE_PATH||ffprobePath,['-v','error','-protocol_whitelist','file,pipe','-show_entries','format=duration,format_name:stream=codec_type,codec_name,width,height,pix_fmt,duration','-of','json',file],{signal,timeout:30000,maxBuffer:256000,windowsHide:true});return probeSchema.parse(JSON.parse(stdout));}
 catch(error){if(error&&typeof error==='object'&&'code'in error&&error.code==='ENOENT')throw fail('MEDIA_TOOLS_UNAVAILABLE',503);throw fail();}
}
async function convert(args:string[],signal:AbortSignal){const executable=env.EXPERIMENT_FFMPEG_PATH||(typeof ffmpegStatic==='string'?ffmpegStatic:null);if(!executable)throw fail('MEDIA_TOOLS_UNAVAILABLE',503);try{await run(executable,['-nostdin','-hide_banner','-loglevel','error','-protocol_whitelist','file,pipe',...args],{signal,timeout:600000,maxBuffer:256000,windowsHide:true});}catch(error){if(error&&typeof error==='object'&&'code'in error&&error.code==='ENOENT')throw fail('MEDIA_TOOLS_UNAVAILABLE',503);throw fail('MEDIA_PROCESSING_FAILED');}}
async function signature(file:string){const handle=await open(file,'r');try{const bytes=Buffer.alloc(32);await handle.read(bytes,0,32,0);return bytes;}finally{await handle.close();}}
export async function receiveExperimentMedia(req:Request,res:Response,kind:'video'|'thumbnail'){
 const maximum=kind==='video'?maxVideoBytes():8*1024*1024;
 const length=Number(req.get('content-length'));if(Number.isFinite(length)&&length>maximum){res.set('Connection','close');throw fail('MEDIA_TOO_LARGE',413);}
 if(!req.is('application/octet-stream')){res.set('Connection','close');throw fail('MEDIA_CONTENT_TYPE',415);}
 const mediaId=randomUUID(),temporary=path(mediaId,'upload'),controller=new AbortController();
 const disconnected=()=>{if(!res.writableEnded)controller.abort();};res.once('close',disconnected);
 await mkdir(mediaDirectory(),{recursive:true});
 try{
  let size=0;const bounded=new Transform({transform(chunk:Buffer,_encoding,done){size+=chunk.length;done(size>maximum?fail('MEDIA_TOO_LARGE',413):null,chunk);}});
  await pipeline(req,bounded,createWriteStream(temporary,{flags:'wx'}),{signal:controller.signal});if(!size)throw fail();
  const magic=await signature(temporary);
  const mp4=magic.subarray(4,8).toString()==='ftyp',webm=magic.subarray(0,4).toString('hex')==='1a45dfa3';
  const image=magic.subarray(0,3).toString('hex')==='ffd8ff'||magic.subarray(0,8).toString('hex')==='89504e470d0a1a0a';
  if(kind==='video'?!mp4&&!webm:!image)throw fail();
  const info=await probe(temporary,controller.signal),video=info.streams.find(s=>s.codec_type==='video');
  if(!video?.width||!video.height||video.width*video.height>3840*2160*2)throw fail();
  let format:'mp4'|'webm'|'jpg'='jpg',durationSeconds:number|null=null;
  if(kind==='video'){
   if(!(mp4?info.format.format_name.includes('mov'):info.format.format_name.includes('webm')||info.format.format_name.includes('matroska')))throw fail();
   durationSeconds=Number(info.format.duration??video.duration);
   let normalized=false;
   // Browser-recorded WebM commonly omits its duration header. Decode the finite
   // uploaded file into a seekable MP4 before measuring it instead of rejecting
   // an otherwise valid recording or trusting client-provided metadata.
   if(webm&&(!Number.isFinite(durationSeconds)||durationSeconds<=0)){
    await convert(['-i',temporary,'-map','0:v:0','-map','0:a:0?','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','-y',path(mediaId,'mp4')],controller.signal);
    const measured=await probe(path(mediaId,'mp4'),controller.signal);durationSeconds=Number(measured.format.duration);normalized=true;
   }
   if(!Number.isFinite(durationSeconds)||durationSeconds<=0||durationSeconds>86400)throw fail('INVALID_VIDEO_DURATION');
   const audio=info.streams.find(s=>s.codec_type==='audio');
   const browserMp4=mp4&&magic.subarray(8,12).toString()!=='qt  '&&video.codec_name==='h264'&&video.pix_fmt==='yuv420p'&&(!audio||audio.codec_name==='aac');
   const browserWebm=webm&&['vp8','vp9','av1'].includes(video.codec_name??'')&&(!audio||['opus','vorbis'].includes(audio.codec_name??''));
   format=browserWebm&&!normalized?'webm':'mp4';
   if(normalized){/* The compatible MP4 was produced while measuring duration. */}
   else if(browserMp4||browserWebm)await rename(temporary,path(mediaId,format));
   else await convert(['-i',temporary,'-map','0:v:0','-map','0:a:0?','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart','-y',path(mediaId,'mp4')],controller.signal);
   await convert(['-ss',String(Math.min(1,durationSeconds/3)),'-i',path(mediaId,format),'-frames:v','1','-vf','scale=640:-2:force_original_aspect_ratio=decrease','-q:v','3','-y',path(mediaId,'jpg')],controller.signal);
  }else{
   if(!['mjpeg','png'].includes(video.codec_name??''))throw fail();
   await convert(['-i',temporary,'-frames:v','1','-vf','scale=640:-2:force_original_aspect_ratio=decrease','-q:v','3','-y',path(mediaId,'jpg')],controller.signal);
  }
  if(controller.signal.aborted)throw fail('MEDIA_CANCELLED');
  const bytes=(await stat(path(mediaId,format))).size;
  const record=await ExperimentMediaModel.create({mediaId,kind,format,bytes,durationSeconds,uploadedAt:new Date().toISOString(),ownerId:res.locals.auth.user.userId,references:[],state:'ready'});
  if(controller.signal.aborted){await ExperimentMediaModel.deleteOne({mediaId,references:{$size:0}});throw fail('MEDIA_CANCELLED');}
  return record;
 }catch(error){await Promise.all(['upload','jpg','mp4','webm'].map(ext=>rm(path(mediaId,ext),{force:true})));if(controller.signal.aborted)throw fail('MEDIA_CANCELLED',499);throw error;}
 finally{await rm(temporary,{force:true});res.removeListener('close',disconnected);}
}
export function mediaInfo(record:ExperimentMediaRecord,thumbnailId?:string|null){return {id:record.mediaId,url:`/api/experiment-media/${record.mediaId}/video`,thumbnail:`/api/experiment-media/${thumbnailId||record.mediaId}/thumbnail`,durationSeconds:record.durationSeconds,bytes:record.bytes,format:record.format,uploadedAt:record.uploadedAt};}
export async function findVideo(id:string){const row=await ExperimentMediaModel.findOne({mediaId:safeId(id),kind:'video',state:'ready'}).maxTimeMS(3000);if(!row)throw fail('MEDIA_NOT_FOUND',404);return row;}
export async function attachMedia(ids:string[],experimentId:string){
 const attached:string[]=[];
 try{for(const id of [...new Set(ids)]){const row=await ExperimentMediaModel.findOneAndUpdate({mediaId:safeId(id),state:'ready'},{$addToSet:{references:experimentId}},{returnDocument:'after'});if(!row)throw fail('MEDIA_NOT_FOUND',404);attached.push(id);}}
 catch(error){await ExperimentMediaModel.updateMany({mediaId:{$in:attached}},{$pull:{references:experimentId}});throw error;}
}
export async function releaseMedia(ids:string[],experimentId:string){for(const id of new Set(ids)){await ExperimentMediaModel.updateOne({mediaId:id},{$pull:{references:experimentId}});await deleteUnusedMedia(id);}}
export async function deleteUnusedMedia(id:string){
 const row=await ExperimentMediaModel.findOneAndUpdate({mediaId:safeId(id),state:'ready',references:{$size:0}},{$set:{state:'deleting'}},{returnDocument:'after'});if(!row)return false;
 if(await ExperimentModel.exists({$or:[{'web.input.videoMediaId':id},{'web.input.thumbnailMediaId':id}]})){await ExperimentMediaModel.updateOne({mediaId:id},{$set:{state:'ready'}});return false;}
 try{await Promise.all([...new Set([row.format,'jpg'])].map(ext=>rm(path(id,ext),{force:true})));await ExperimentMediaModel.deleteOne({mediaId:id,state:'deleting'});return true;}
 catch{await ExperimentMediaModel.updateOne({mediaId:id},{$set:{state:'ready'}});return false;}
}
export async function cleanupUnusedMedia(olderThan:Date){const rows=await ExperimentMediaModel.find({state:'ready',references:{$size:0},uploadedAt:{$lt:olderThan.toISOString()}}).limit(50).select('mediaId').maxTimeMS(3000);let removed=0;for(const row of rows)if(await deleteUnusedMedia(row.mediaId))removed++;return removed;}
export async function streamMedia(req:Request,res:Response){
 const id=safeId(String(req.params.id)),kind=String(req.params.kind);if(!['video','thumbnail'].includes(kind))throw fail('MEDIA_NOT_FOUND',404);
 const row=await ExperimentMediaModel.findOne({mediaId:id,state:'ready'}).maxTimeMS(3000);if(row&&kind==='video'&&row.kind!=='video')throw fail('MEDIA_NOT_FOUND',404);
 const extension=kind==='thumbnail'?'jpg':row?.format==='webm'?'webm':'mp4';
 let file=path(id,extension);
 let size=0;
 try{size=(await stat(file)).size;}
 catch{
  const bundledCandidates=[
   resolve(fileURLToPath(new URL('../../../client/public/assets/experiment-media',import.meta.url)),`${id}.${extension}`),
   resolve(fileURLToPath(new URL('../../../client/dist/assets/experiment-media',import.meta.url)),`${id}.${extension}`)
  ];
  let bundled:typeof file|null=null;
  for(const candidate of bundledCandidates){try{size=(await stat(candidate)).size;bundled=candidate;break;}catch{continue;}}
  if(!bundled)throw fail('MEDIA_NOT_FOUND',404);
  file=bundled;
 }
 res.set({'Content-Type':extension==='jpg'?'image/jpeg':extension==='webm'?'video/webm':'video/mp4','Accept-Ranges':'bytes','Cache-Control':'private, max-age=0','X-Content-Type-Options':'nosniff'});
 let start=0,end=size-1;
 if(req.headers.range){const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);if(!match||!match[1]&&!match[2]){res.status(416).set('Content-Range',`bytes */${size}`).end();return;}
  if(!match[1])start=Math.max(0,size-Number(match[2]));else{start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size){res.status(416).set('Content-Range',`bytes */${size}`).end();return;}
  res.status(206).set('Content-Range',`bytes ${start}-${end}/${size}`);
 }
 res.set('Content-Length',String(end-start+1));if(req.method==='HEAD'){res.end();return;}
 const stream=createReadStream(file,{start,end});res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());stream.pipe(res);
}
