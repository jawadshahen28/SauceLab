import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {createServer,type Server} from 'node:http';
import {resolve} from 'node:path';
import {MongoMemoryServer} from 'mongodb-memory-server-core';
import {storeInputSchema,storeDirectionsUrl,storeProductIds,type Store,type StoreInput} from '@saucelab/shared';
process.env.MONGODB_URI='';process.env.NODE_ENV='test';process.env.JWT_SECRET=randomBytes(48).toString('base64url');process.env.CLIENT_URL='http://localhost:5173';process.env.EMAIL_PROVIDER='';process.env.GEMINI_API_KEY='';process.env.STORE_DRIVING_ROUTE_URL='';process.env.STORE_WALKING_ROUTE_URL='';
const mongo=await MongoMemoryServer.create({binary:{downloadDir:resolve('../.cache/mongodb-binaries')},instance:{ip:'127.0.0.1',dbName:'saucelab_stores_isolated'}});
const {env}=await import('../src/config/env.js'),{connectDatabase,disconnectDatabase}=await import('../src/config/database.js'),{app}=await import('../src/app.js'),{UserModel}=await import('../src/models/User.js'),{StoreModel}=await import('../src/models/Store.js'),{prepareSession,csrfToken}=await import('../src/services/sessions.js'),{setExperimentAdmin}=await import('../src/scripts/experimentAdmin.js'),{storeRoutingConfig}=await import('../src/services/storeRouting.js');
type Account={id:string;cookie:string;csrf:string};let admin:Account,user:Account,server:Server,base:string,row:Store;
const input:StoreInput={name:'Isolated store fixture',city:'Istanbul',district:'Fixture district',address:'Fixture address 1, Istanbul',phone:null,sourceUrl:'https://example.invalid/store',coordinates:null,coordinateSource:null,availableProducts:[...storeProductIds],active:true};
async function account(){const id=randomUUID(),session=await prepareSession(id);await UserModel.create({userId:id,name:'Isolated Tester',email:id+'@example.invalid',passwordHash:'isolated-not-for-login',accountType:'personal',preferredLanguage:'en',restaurant:null,emailVerified:true,emailVerifiedAt:new Date(),sessions:[session.record]});return{id,cookie:'saucelab_session='+session.token,csrf:csrfToken(session.id)};}
async function call(path:string,method='GET',body?:unknown,who:Account|null=admin,extra:Record<string,string>={}){return fetch(base+'/api'+path,{method,headers:{Origin:'http://localhost:5173','Content-Type':'application/json',...(who?{Cookie:who.cookie,'X-CSRF-Token':who.csrf}:{}),...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});}
before(async()=>{env.MONGODB_URI=mongo.getUri();assert.ok(env.MONGODB_URI.startsWith('mongodb://127.0.0.1:'));await connectDatabase();await StoreModel.createCollection();await StoreModel.createIndexes();admin=await account();user=await account();server=createServer(app);await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const a=server.address();if(!a||typeof a==='string')throw Error('No port');base='http://127.0.0.1:'+a.port;});
after(async()=>{if(server)await new Promise<void>(r=>server.close(()=>r()));await disconnectDatabase();await mongo.stop();});
test('existing administrator grant, guest/user denial, strict input, CSRF and origins',async()=>{
 assert.equal((await call('/admin/stores','GET',undefined,null)).status,401);assert.equal((await call('/admin/stores','GET',undefined,user)).status,403);await setExperimentAdmin(admin.id,true);assert.equal((await call('/admin/stores')).status,200);
 for(const bad of [{...input,coordinates:{lat:41,lng:29}},{...input,coordinates:{lat:999,lng:29},coordinateSource:'https://example.invalid'},{...input,availableProducts:['not-a-product']},{...input,availableProducts:['ketchup','ketchup']},{...input,admin:true},{...input,sourceUrl:'javascript:alert(1)'}])assert.equal((await call('/admin/stores','POST',{input:bad})).status,400);
 assert.equal((await call('/admin/stores','POST',{input},admin,{'X-CSRF-Token':''})).status,403);assert.equal((await call('/admin/stores','POST',{input},admin,{Origin:'https://evil.invalid'})).status,403);
 const created=await call('/admin/stores','POST',{input});assert.equal(created.status,201,await created.clone().text());row=(await created.json()).data;
 assert.equal((await UserModel.findOne({userId:admin.id}).orFail()).accountType,'personal');
});
test('public DTOs, address-only directions, versioned edits and hidden records',async()=>{
 const list=(await(await call('/stores','GET',undefined,null)).json()).data;assert.equal(list.length,1);assert.equal(list[0].availabilitySource,'owner-reported');assert.equal(list[0].coordinates,null);assert.equal(list[0]._id,undefined);assert.equal(list[0].photo,undefined);
 for(const mode of ['driving','walking','transit']as const){const url=new URL(storeDirectionsUrl(row,mode));assert.equal(url.searchParams.get('destination'),row.name+', '+row.address);assert.equal(url.searchParams.get('travelmode'),mode);assert.equal(url.searchParams.has('origin'),false);}
 assert.equal((await call('/stores?city[$ne]=x','GET',undefined,null)).status,400);
 const update=await call('/admin/stores/'+row.id,'PATCH',{input:{...input,active:false},version:row.version});assert.equal(update.status,200);const hidden=(await update.json()).data;assert.equal((await(await call('/stores','GET',undefined,null)).json()).data.length,0);assert.equal((await call('/admin/stores/'+row.id,'PATCH',{input,version:row.version})).status,409);
 assert.equal((await(await call('/STORES','GET',undefined,null)).json()).data.length,0);
 row=(await(await call('/admin/stores/'+row.id,'PATCH',{input,version:hidden.version})).json()).data;
});
test('authentic-photo authorization, decoding, bounded upload, public image and atomic removal',async()=>{
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=','base64');
 async function upload(data:Buffer,extra:Record<string,string>={}){return fetch(base+'/api/admin/stores/'+row.id+'/photo',{method:'PUT',headers:{Origin:'http://localhost:5173',Cookie:admin.cookie,'X-CSRF-Token':admin.csrf,'X-Store-Version':String(row.version),'X-Photo-Authorized':'true','Content-Type':'image/png',...extra},body:new Uint8Array(data)});}
 assert.equal((await upload(png,{'X-Photo-Authorized':'false'})).status,400);assert.equal((await upload(png,{Origin:'https://evil.invalid'})).status,403);assert.equal((await upload(Buffer.from('<svg/>'))).status,400);
 const ok=await upload(png);assert.equal(ok.status,200,await ok.clone().text());row=(await ok.json()).data;assert.ok(row.photoUrl);const image=await fetch(base+row.photoUrl);assert.equal(image.status,200);assert.equal(image.headers.get('Content-Type'),'image/webp');assert.ok((await image.arrayBuffer()).byteLength>10);
 assert.equal((await upload(png,{'X-Store-Version':'1'})).status,409);
 row=(await(await call('/admin/stores/'+row.id+'/photo','DELETE',{version:row.version})).json()).data;assert.equal(row.photoUrl,null);assert.equal((await fetch(base+'/api/stores/'+row.id+'/photo')).status,404);
});
test('explicit route consent, verified destinations, real-provider contract and honest unavailability',async()=>{
 const origin={lat:41,lng:29};assert.equal((await call('/stores/route','POST',{origin,storeId:row.id,mode:'driving',consent:true},null)).status,409);
 const pinned={...input,coordinates:{lat:41.01,lng:29.01},coordinateSource:'https://example.invalid/verified-map'};
 row=(await(await call('/admin/stores/'+row.id,'PATCH',{input:pinned,version:row.version})).json()).data;
 assert.equal((await call('/stores/route','POST',{origin,storeId:row.id,mode:'driving'},null)).status,400);
 const unavailable=await call('/stores/route','POST',{origin,storeId:row.id,mode:'driving',consent:true},null);assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).error.code,'STORE_ROUTE_UNAVAILABLE');
 let upstreamCalls=0;const upstream=createServer((_req,res)=>{upstreamCalls++;res.setHeader('Content-Type','application/json');res.end(JSON.stringify({code:'Ok',routes:[{distance:1234,duration:321,geometry:{type:'LineString',coordinates:[[29,41],[29.005,41.006],[29.01,41.01]]}}]}));});await new Promise<void>(r=>upstream.listen(0,'127.0.0.1',r));const a=upstream.address();if(!a||typeof a==='string')throw Error('No port');
 try{storeRoutingConfig.STORE_DRIVING_ROUTE_URL=`http://127.0.0.1:${a.port}/route/v1/driving`;const response=await call('/stores/route','POST',{origin,storeId:row.id,mode:'driving',consent:true},null);assert.equal(response.status,200);const route=(await response.json()).data;assert.equal(route.points.length,3);assert.equal(route.distanceKm,1.234);assert.equal(route.durationMin,5.35);assert.equal(upstreamCalls,1);assert.equal((await call('/stores/route','POST',{origin,storeId:row.id,mode:'walking',consent:true},null)).status,503);}finally{storeRoutingConfig.STORE_DRIVING_ROUTE_URL='';await new Promise<void>(r=>upstream.close(()=>r()));}
});
test('delete requires current version and administrator revocation remains enforced',async()=>{assert.equal((await call('/admin/stores/'+row.id,'DELETE',{version:1})).status,409);assert.equal((await call('/admin/stores/'+row.id,'DELETE',{version:row.version})).status,200);assert.equal(await StoreModel.countDocuments(),0);await setExperimentAdmin(admin.id,false);assert.equal((await call('/admin/stores')).status,403);assert.equal(storeInputSchema.safeParse({...input,coordinates:null,coordinateSource:'https://example.invalid'}).success,false);});
