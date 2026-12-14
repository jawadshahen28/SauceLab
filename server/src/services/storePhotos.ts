import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {HttpError} from '../middleware/errors.js';
const require=createRequire(import.meta.url),ffmpeg=require('ffmpeg-static') as string;
const run=promisify(execFile);
export async function normalizeStorePhoto(bytes:Buffer){
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),webp=bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
 if(!jpeg&&!png&&!webp)throw new HttpError(400,'STORE_PHOTO_INVALID','Use a JPEG, PNG or WebP photo');
 const dir=await mkdtemp(join(tmpdir(),'saucelab-store-'));try{
  await writeFile(join(dir,'input'),bytes);
  await run(ffmpeg,['-nostdin','-hide_banner','-loglevel','error','-protocol_whitelist','file,pipe','-max_alloc','67108864','-i',join(dir,'input'),'-frames:v','1','-vf',"scale=800:600:force_original_aspect_ratio=decrease",'-map_metadata','-1','-c:v','libwebp','-quality','82',join(dir,'photo.webp')],{timeout:10000,maxBuffer:8192,windowsHide:true});
  const result=await readFile(join(dir,'photo.webp'));if(result.length>2*1024*1024)throw Error('too large');return result;
 }catch{throw new HttpError(400,'STORE_PHOTO_INVALID','Photo could not be decoded');}finally{await rm(dir,{recursive:true,force:true});}
}
