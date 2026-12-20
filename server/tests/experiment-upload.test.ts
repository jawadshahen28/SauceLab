import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createServer,request as httpRequest,type Server} from 'node:http';
import {mkdtemp,mkdir,readFile,readdir,rm} from 'node:fs/promises';
import {resolve,sep} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {MongoMemoryServer} from 'mongodb-memory-server-core';
import {experimentInputSchema,publicExperimentSchema,type ExperimentInput,type AdminExperiment} from '@saucelab/shared';
import ffmpegStatic from 'ffmpeg-static';
process.env.MONGODB_URI='';process.env.NODE_ENV='test';process.env.JWT_SECRET=randomBytes(48).toString('base64url');process.env.CLIENT_URL='http://localhost:5173';process.env.EMAIL_PROVIDER='';process.env.BREVO_API_KEY='';process.env.BREVO_SENDER_EMAIL='';process.env.EMAIL_VERIFICATION_SECRET='';process.env.GEMINI_API_KEY='';
const cache=resolve('../.cache');await mkdir(cache,{recursive:true});
const directory=await mkdtemp(resolve(cache,'experiment-upload-isolated-'));process.env.EXPERIMENT_MEDIA_DIR=resolve(directory,'media');
const mongo=await MongoMemoryServer.create({binary:{downloadDir:resolve(cache,'mongodb-binaries')},instance:{ip:'127.0.0.1',dbName:'saucelab_upload_isolated'}});
const {env}=await import('../src/config/env.js');const {connectDatabase,disconnectDatabase}=await import('../src/config/database.js');const {app}=await import('../src/app.js');
const {UserModel}=await import('../src/models/User.js');const {ExperimentMediaModel}=await import('../src/models/ExperimentMedia.js');const {ExperimentModel}=await import('../src/models/Experiment.js');
const {prepareSession,csrfToken}=await import('../src/services/sessions.js');const {setExperimentAdmin}=await import('../src/scripts/experimentAdmin.js');const {experimentWriteLimiter}=await import('../src/routes/experiments.js');const {mediaUploadLimiter}=await import('../src/routes/experimentMedia.js');const {createExperimentTranslator}=await import('../src/ai/providers/experimentTranslation.js');
const {seedApprovedProducts}=await import('../src/services/seedProducts.js');
type Account={id:string;cookie:string;csrf:string};let admin:Account,user:Account,server:Server,proxy:Server,base:string,site:string,delayUpload=false;
const fixtures:Record<string,Buffer>={};
const browserReads=new Map<string,{status:number;body:string}>();
async function account(){const id=randomUUID(),session=await prepareSession(id);await UserModel.create({userId:id,name:'Isolated video tester',email:id+'@example.invalid',passwordHash:'isolated-placeholder-not-for-login',accountType:'personal',preferredLanguage:'en',restaurant:null,emailVerified:true,emailVerifiedAt:new Date(),sessions:[session.record]});return {id,cookie:'saucelab_session='+session.token,csrf:csrfToken(session.id)};}
async function call(path:string,method='GET',body?:unknown,who:Account|null=admin,extra:Record<string,string>={}){return fetch(base+'/api'+path,{method,headers:{Origin:'http://localhost:5173',...(body instanceof Uint8Array?{'Content-Type':'application/octet-stream'}:{'Content-Type':'application/json'}),...(who?{Cookie:who.cookie,'X-CSRF-Token':who.csrf}:{}),...extra},...(body===undefined?{}:{body:body instanceof Uint8Array?new Uint8Array(body):JSON.stringify(body)})});}
const input=(videoMediaId?:string):ExperimentInput=>experimentInputSchema.parse({sourceLanguage:'ar',title:{en:'',ar:'فيديو اختبار معزول',tr:''},description:{en:'',ar:'',tr:''},performedAt:null,team:null,evidence:'illustrative',evidenceNotes:'',youtubeUrl:'',poster:null,durationSeconds:null,entries:[],preparation:[],tasters:[],tasterConsent:false,...(videoMediaId?{videoMediaId}:{})});
async function uploaded(format='mp4'){const response=await call('/admin/experiment-media','POST',fixtures[format]);assert.equal(response.status,201,await response.clone().text());return (await response.json()).data as {id:string;url:string;thumbnail:string;durationSeconds:number;bytes:number;format:string};}
async function create(videoId:string,publish=true){const response=await call('/admin/experiments','POST',{input:input(videoId),publish});assert.equal(response.status,201,await response.clone().text());return (await response.json()).data as AdminExperiment;}
before(async()=>{
 env.MONGODB_URI=mongo.getUri();assert.ok(env.MONGODB_URI.startsWith('mongodb://127.0.0.1:'));await connectDatabase();await seedApprovedProducts();admin=await account();user=await account();await setExperimentAdmin(admin.id,true);
 const executable=typeof ffmpegStatic==='string'?ffmpegStatic:null;assert.ok(executable);for(const format of ['mp4','webm','mov','live.webm']){const file=resolve(directory,'fixture.'+format);await promisify(execFile)(executable,['-nostdin','-loglevel','error','-f','lavfi','-i','testsrc2=duration=4:size=320x180:rate=24','-an','-c:v',format.endsWith('webm')?'libvpx-vp9':'libx264','-pix_fmt','yuv420p',...(format==='mp4'?['-movflags','+faststart']:[]),...(format==='live.webm'?['-live','1']:[]),'-y',file],{windowsHide:true,timeout:60000});fixtures[format]=await readFile(file);}
 server=createServer(app);await new Promise<void>(done=>server.listen(0,'127.0.0.1',done));const address=server.address();assert.ok(address&&typeof address!=='string');base='http://127.0.0.1:'+address.port;
 proxy=createServer((req,res)=>{const cached=req.method==='GET'?browserReads.get(req.url??''):undefined;if(cached){res.writeHead(cached.status,{'Content-Type':'application/json'});res.end(cached.body);return;}const api=req.url?.startsWith('/api/'),target=new URL(req.url??'/',api?base:'http://localhost:5173');const headers={...req.headers,host:target.host,...(api?{origin:'http://localhost:5173'}:{})};const upstream=httpRequest(target,{method:req.method,headers},response=>{res.writeHead(response.statusCode??502,response.headers);response.pipe(res);});upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});res.on('close',()=>{if(!res.writableEnded)upstream.destroy();});if(delayUpload&&req.method==='POST'&&req.url==='/api/admin/experiment-media'){setTimeout(()=>{if(!req.destroyed)req.pipe(upstream);else upstream.destroy();},2000);}else req.pipe(upstream);});
 await new Promise<void>(done=>proxy.listen(0,'127.0.0.1',done));const p=proxy.address();assert.ok(p&&typeof p!=='string');site='http://127.0.0.1:'+p.port;
});
beforeEach(()=>{experimentWriteLimiter.resetKey('127.0.0.1');mediaUploadLimiter.resetKey('127.0.0.1');});
after(async()=>{if(proxy)await new Promise<void>(done=>proxy.close(()=>done()));if(server)await new Promise<void>(done=>server.close(()=>done()));await disconnectDatabase();await mongo.stop();if(!resolve(directory).startsWith(resolve(cache)+sep))throw new Error('Unsafe cleanup path');await rm(directory,{recursive:true,force:true});});

test('real streamed uploads inspect MP4/WebM/MOV, convert MOV, extract duration and actual JPEG frames',async()=>{
 for(const format of ['mp4','webm','mov','live.webm']){const video=await uploaded(format);assert.equal(video.format,format==='webm'?'webm':'mp4');assert.ok(Math.abs(video.durationSeconds-4)<.2);assert.ok(video.bytes>0);assert.ok(video.url.startsWith('/api/experiment-media/'));const thumb=await call(video.thumbnail.slice(4));assert.equal(thumb.status,200);assert.equal(Buffer.from(await thumb.arrayBuffer()).subarray(0,3).toString('hex'),'ffd8ff');assert.equal((await call(video.url.slice(4),'GET',undefined,null)).status,401);assert.equal((await call('/admin/experiment-media/'+video.id,'DELETE',{})).status,200);}
});
test('published live media has a build-bundled Range fallback when local upload storage is absent',async()=>{
 const published=[
  {mediaId:'0a5ba30e-4deb-4a79-9ec9-6e396cb06240',bytes:12293762,durationSeconds:15.062},
  {mediaId:'d2a03b65-733d-4d6c-a9ac-7412cc3fd78d',bytes:44859014,durationSeconds:24.067},
  {mediaId:'6bc66fa9-fb71-46a1-bdf7-c8322e3f62c3',bytes:45514217,durationSeconds:24.267},
  {mediaId:'99998642-891e-42c3-ae29-5df7001693aa',bytes:26705229,durationSeconds:15.017}
 ];
 for(const {mediaId,bytes,durationSeconds} of published){
  await ExperimentMediaModel.create({mediaId,kind:'video',format:'mp4',bytes,durationSeconds,uploadedAt:'2026-12-20T08:40:00.000Z',ownerId:admin.id,references:[],state:'ready'});
  const row=await create(mediaId,true);
  const video=await call('/experiment-media/'+mediaId+'/video','GET',undefined,null,{Range:'bytes=0-31'});
  assert.equal(video.status,206);assert.equal(video.headers.get('content-range'),`bytes 0-31/${bytes}`);assert.equal((await video.arrayBuffer()).byteLength,32);
  const thumbnail=await call('/experiment-media/'+mediaId+'/thumbnail','GET',undefined,null);
  assert.equal(thumbnail.status,200);assert.equal(Buffer.from(await thumbnail.arrayBuffer()).subarray(0,3).toString('hex'),'ffd8ff');
  await call('/admin/experiments/'+row.id,'DELETE',{version:row.web!.version});
  await ExperimentMediaModel.deleteOne({mediaId});
 }
});
test('guests, non-admins, bad origins, bad CSRF, fake file types and oversized uploads are rejected',async()=>{
 assert.equal((await call('/admin/experiment-media','POST',fixtures.mp4,null)).status,401);assert.equal((await call('/admin/experiment-media','POST',fixtures.mp4,user)).status,403);
 assert.equal((await call('/admin/experiment-media','POST',fixtures.mp4,admin,{Origin:'https://untrusted.invalid'})).status,403);assert.equal((await call('/admin/experiment-media','POST',fixtures.mp4,admin,{'X-CSRF-Token':''})).status,403);
 assert.equal((await call('/admin/experiment-media','POST',Buffer.from('<svg>fake</svg>'))).status,400);
 const status=await new Promise<number>((done,reject)=>{const req=httpRequest(base+'/api/admin/experiment-media',{method:'POST',headers:{Origin:'http://localhost:5173',Cookie:admin.cookie,'X-CSRF-Token':admin.csrf,'Content-Type':'application/octet-stream','Content-Length':String(201*1024*1024)}},res=>{res.resume();done(res.statusCode??0);});req.on('error',reject);req.end();});assert.equal(status,413);
 assert.equal((await call('/experiment-media/not-a-path/video','GET',undefined,null)).status,404);
});
test('minimal one-language draft/publish, public Range seeking, editing, featuring and deletion work',async()=>{
 const video=await uploaded();let row=await create(video.id,false);assert.equal(row.web.input.team,'SauceLab Team');assert.equal(row.web.input.performedAt,null);assert.equal(row.web.prediction,null);assert.equal((await call('/experiments/'+row.id,'GET',undefined,null)).status,404);
 let response=await call('/admin/experiments/'+row.id+'/publish','POST',{version:row.web.version});assert.equal(response.status,200);row=(await response.json()).data;assert.ok(row.web.publishedAt);
 const dto=publicExperimentSchema.parse((await(await call('/experiments/'+row.id,'GET',undefined,null)).json()).data);assert.equal(dto.title.en,'فيديو اختبار معزول');assert.equal(dto.entries.length,0);assert.equal(dto.loadability,'noRecipe');assert.equal(dto.tasters.length,0);assert.ok(dto.metrics.every(m=>m.actual===null&&m.predicted===null));assert.ok(dto.localVideo?.thumbnail);
 response=await call(video.url.slice(4),'GET',undefined,null,{Range:'bytes=0-31'});assert.equal(response.status,206);assert.equal(response.headers.get('content-range'),`bytes 0-31/${video.bytes}`);assert.equal((await response.arrayBuffer()).byteLength,32);
 response=await call(video.url.slice(4),'GET',undefined,null,{Range:'bytes=-8'});assert.equal(response.status,206);assert.equal((await response.arrayBuffer()).byteLength,8);assert.equal((await call(video.url.slice(4),'GET',undefined,null,{Range:'bytes=999999999-'})).status,416);
 response=await call('/admin/experiments/'+row.id+'/featured','POST',{version:row.web.version,featured:true});assert.equal(response.status,200);row=(await response.json()).data;
 response=await call('/admin/experiments/'+row.id,'PATCH',{version:row.web.version,input:{...row.web.input,title:{en:'Edited isolated video',ar:'',tr:''},sourceLanguage:'en'},publish:true});assert.equal(response.status,200);row=(await response.json()).data;assert.equal(row.web.input.title.ar,'Edited isolated video');
 response=await call('/admin/experiments/'+row.id+'/unpublish','POST',{version:row.web.version});assert.equal(response.status,200);row=(await response.json()).data;
 assert.equal((await call('/admin/experiments/'+row.id,'DELETE',{version:row.web.version})).status,200);assert.equal(await ExperimentMediaModel.exists({mediaId:video.id}),null);
});
test('aborting an actual partial upload removes its staging file without saving media',async()=>{
 const count=await ExperimentMediaModel.countDocuments();
 let responseStatus=0;const req=httpRequest(base+'/api/admin/experiment-media',{method:'POST',agent:false,headers:{Origin:'http://localhost:5173',Cookie:admin.cookie,'X-CSRF-Token':admin.csrf,'Content-Type':'application/octet-stream','Content-Length':String(1024*1024)}},response=>{responseStatus=response.statusCode??0;response.resume();});req.on('error',()=>undefined);req.flushHeaders();req.write(fixtures.mp4!.subarray(0,1024));
 let staged=false;for(let i=0;i<40;i++){staged=(await readdir(resolve(directory,'media'))).some(name=>name.endsWith('.upload'));if(staged)break;await new Promise(done=>setTimeout(done,50));}req.destroy();assert.ok(staged,'Partial upload never began; HTTP '+responseStatus);
 let clean=false;for(let i=0;i<40;i++){clean=!(await readdir(resolve(directory,'media'))).some(name=>name.endsWith('.upload'));if(clean)break;await new Promise(done=>setTimeout(done,50));}assert.ok(clean);assert.equal(await ExperimentMediaModel.countDocuments(),count);
});
test('shared media survives deletion of one reference, then replacement/deletion cleans unused files',async()=>{
 const video=await uploaded();let a=await create(video.id);const b=await create(video.id);assert.equal((await call('/admin/experiment-media/'+video.id,'DELETE',{})).status,409);
 const frame=Buffer.from(await(await call(video.thumbnail.slice(4))).arrayBuffer());const thumbnailResponse=await call('/admin/experiment-media/thumbnail','POST',frame);assert.equal(thumbnailResponse.status,201);const thumbnail=(await thumbnailResponse.json()).data;
 const updated=await call('/admin/experiments/'+a.id,'PATCH',{version:a.web.version,input:{...a.web.input,thumbnailMediaId:thumbnail.id},publish:true});assert.equal(updated.status,200);a=(await updated.json()).data;const publicRow=(await(await call('/experiments/'+a.id,'GET',undefined,null)).json()).data;assert.equal(publicRow.localVideo.thumbnail,thumbnail.url);
 assert.equal((await call('/admin/experiments/'+a.id,'DELETE',{version:a.web.version})).status,200);assert.equal(await ExperimentMediaModel.exists({mediaId:thumbnail.id}),null);assert.equal((await call(video.url.slice(4),'GET',undefined,null)).status,200);
 const replacement=await uploaded('mov');const changed=await call('/admin/experiments/'+b.id,'PATCH',{version:b.web.version,input:{...b.web.input,videoMediaId:replacement.id},publish:true});assert.equal(changed.status,200);const next=(await changed.json()).data as AdminExperiment;
 assert.equal(await ExperimentMediaModel.exists({mediaId:video.id}),null);assert.equal((await call('/admin/experiments/'+next.id,'DELETE',{version:next.web.version})).status,200);assert.equal(await ExperimentMediaModel.exists({mediaId:replacement.id}),null);
});
test('translation uses only text, has one attempt, preserves original and failure does not block publication',async()=>{
 let calls=0;const translate=createExperimentTranslator({apiKey:'isolated-fixture',model:'gemini-3.5-flash-lite',fetch:async(_url,options)=>{calls++;const body=JSON.parse(String(options?.body));assert.ok(!JSON.stringify(body).includes('videoMediaId'));return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({title:{en:'Title',ar:'عنوان',tr:'Başlık'},description:{en:'',ar:'',tr:''}})}]}}]});}});
 const result=await translate({language:'ar',title:'الأصل',description:'',externalProcessingConsent:true});assert.equal(result.title.ar,'الأصل');assert.equal(calls,1);
 let failedCalls=0;const unavailable=createExperimentTranslator({apiKey:'isolated-fixture',model:'gemini-3.5-flash-lite',fetch:async()=>{failedCalls++;return Response.json({error:{status:'UNAVAILABLE'}},{status:503});}});await assert.rejects(unavailable({language:'en',title:'Fixture',description:'',externalProcessingConsent:true}));assert.equal(failedCalls,1);
 assert.equal((await call('/admin/experiment-media/translate','POST',{language:'en',title:'Fixture',description:'',externalProcessingConsent:true})).status,503);
 assert.equal((await call('/admin/experiment-media/translate','POST',{language:'en',title:'Fixture',description:'',externalProcessingConsent:false})).status,400);
 const video=await uploaded();const row=await create(video.id);assert.equal(row.web.publication,'published');await call('/admin/experiments/'+row.id,'DELETE',{version:row.web.version});
});

test('actual upload dashboard, progress/cancel, preview, minimal publication and native playback in EN/AR/TR mobile',async()=>{
 const {chromium}=await import('playwright');const browser=await chromium.launch();const evidence=resolve('../docs/screenshots/experiment-upload');await mkdir(evidence,{recursive:true});
 // Reuse real isolated read DTOs, avoiding a burst against the unchanged global
 // API budget. Uploads, mutations, library reads and media Range traffic stay real.
 for(const path of ['/auth/me','/products','/experiments/access','/admin/experiment-media/settings']){const response=await call(path);browserReads.set('/api'+path,{status:response.status,body:await response.text()});}
 try{for(const language of ['en','ar','tr']){
  const copy=JSON.parse(await readFile(resolve('../client/src/locales/'+language+'/translation.json'),'utf8')).experiments;
  const context=await browser.newContext({viewport:{width:language==='en'?1440:390,height:language==='en'?1000:844},reducedMotion:'reduce'});await context.addCookies([{name:'saucelab_session',value:admin.cookie.split('=')[1]!,domain:'127.0.0.1',path:'/',httpOnly:true,sameSite:'Lax'}]);
  const page=await context.newPage();await page.addInitScript(lang=>localStorage.setItem('saucelab.language',lang),language);const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(site+'/admin/experiments');await page.locator('.sx-publisher').waitFor();assert.equal(await page.locator('html').getAttribute('dir'),language==='ar'?'rtl':'ltr');await page.evaluate(async()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();window.scrollTo(0,0);await document.fonts.ready;await new Promise<void>(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())));});await page.screenshot({path:resolve(evidence,'admin-'+language+'.png'),fullPage:true});
  if(language==='en'){delayUpload=true;await page.getByLabel(copy.upload.choose,{exact:true}).setInputFiles({name:'isolated.mp4',mimeType:'video/mp4',buffer:fixtures.mp4!});await page.locator('.sx-upload-progress').waitFor();await page.waitForFunction(()=>{const p=document.querySelector('.sx-upload-progress progress') as HTMLProgressElement;return p&&p.value>0;});await page.screenshot({path:resolve(evidence,'upload-progress.png'),fullPage:true});await page.getByRole('button',{name:copy.upload.cancel,exact:true}).click();await page.getByRole('status').filter({hasText:copy.upload.cancelled}).waitFor();delayUpload=false;}
  await page.getByLabel(copy.upload.choose,{exact:true}).setInputFiles({name:'isolated.mp4',mimeType:'video/mp4',buffer:fixtures.mp4!});await page.getByRole('status').filter({hasText:copy.upload.ready}).waitFor({timeout:30000});await page.locator('.sx-upload-preview').evaluate(async e=>{const video=e as HTMLVideoElement;if(video.readyState===0)await new Promise<void>(resolve=>video.addEventListener('loadedmetadata',()=>resolve(),{once:true}));});
  assert.ok(await page.locator('.sx-upload-preview').evaluate(e=>(e as HTMLVideoElement).duration>3));await page.getByLabel(copy.upload.title,{exact:true}).fill('Isolated UI video '+language);await page.screenshot({path:resolve(evidence,'preview-'+language+'.png'),fullPage:true});
  await page.getByRole('button',{name:copy.saveDraft,exact:true}).click();await page.getByRole('status').filter({hasText:copy.draftSaved}).waitFor();await page.getByRole('button',{name:copy.publish,exact:true}).click();await page.getByRole('status').filter({hasText:copy.upload.published}).waitFor();
  const row=await ExperimentModel.findOne({name:'Isolated UI video '+language}).orFail();await page.goto(site+'/experiments');await page.getByRole('heading',{name:'Isolated UI video '+language,exact:true}).first().waitFor();await page.screenshot({path:resolve(evidence,'library-'+language+'.png'),fullPage:true});
  const card=page.locator('.sx-card').filter({hasText:'Isolated UI video '+language});assert.equal(await card.getByRole('button',{name:copy.load,exact:true}).count(),0);await card.locator('.sx-thumb').click();const video=page.locator('.sx-video video');await video.waitFor();await video.evaluate(async e=>{const v=e as HTMLVideoElement;await v.play();v.pause();v.currentTime=1.5;v.volume=.4;});await page.waitForFunction(()=>{const v=document.querySelector('.sx-video video') as HTMLVideoElement;return v&&!v.seeking&&v.currentTime>=1.4;});assert.equal(await video.evaluate(e=>(e as HTMLVideoElement).controls),true);assert.equal(await page.locator('.sx-detail-bottom').count(),0);assert.equal(await page.locator('.sx-video-fallback').count(),0);await page.screenshot({path:resolve(evidence,'player-'+language+'.png'),fullPage:true});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await call('/admin/experiments/'+row.experimentId,'DELETE',{version:row.web!.version});assert.deepEqual(errors,[]);await context.close();
 }}finally{await browser.close();}
 const files=await readdir(resolve(directory,'media'));assert.ok(files.every(name=>!name.endsWith('.upload')));
});
