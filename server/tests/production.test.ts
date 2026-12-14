import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {setTimeout} from 'node:timers/promises';
import {resolve} from 'node:path';

test('compiled single-origin production serves SPA/assets, exact health and safe API/missing-file boundaries',async()=>{
 const reservation=createServer();await new Promise<void>(r=>reservation.listen(0,'127.0.0.1',r));const a=reservation.address();if(!a||typeof a==='string')throw Error('No port');const port=a.port;await new Promise<void>(r=>reservation.close(()=>r()));
 const child=spawn(process.execPath,['dist/index.js'],{cwd:resolve('.'),env:{...process.env,NODE_ENV:'production',PORT:String(port),CLIENT_URL:`http://127.0.0.1:${port}`,MONGODB_URI:'',JWT_SECRET:'',EMAIL_PROVIDER:'',BREVO_API_KEY:'',BREVO_SENDER_EMAIL:'',EMAIL_VERIFICATION_SECRET:'',GEMINI_API_KEY:'',STORE_DRIVING_ROUTE_URL:'',STORE_WALKING_ROUTE_URL:'',VITE_STORE_TILE_URL:'',EXPERIMENT_MEDIA_DIR:resolve('../.cache/release/isolated-production-media')},stdio:'ignore',windowsHide:true});
 const base=`http://127.0.0.1:${port}`;
 try{let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(base+'/api/health');if(r.ok){ready=true;break;}}catch{/* Wait for this isolated child to bind its port. */}await setTimeout(100);}assert.ok(ready,'Production server started');
  const health=await fetch(base+'/api/health');assert.deepEqual(await health.json(),{status:'ok',service:'SauceLab API'});
  for(const route of ['/','/lab','/products/hot-chili','/where-to-buy','/admin/stores']){const r=await fetch(base+route);assert.equal(r.status,200);assert.match(r.headers.get('content-type')??'',/text\/html/);assert.match(await r.text(),/id="root"/);assert.match(r.headers.get('content-security-policy')??'',/https:\/\/tile\.openstreetmap\.org/);assert.match(r.headers.get('content-security-policy')??'',/frame-src https:\/\/www\.youtube-nocookie\.com/);}
  const bottle=await fetch(base+'/assets/products-redesign/bottles/hot-chili.webp');assert.equal(bottle.status,200);assert.match(bottle.headers.get('content-type')??'',/image\/webp/);assert.ok((await bottle.arrayBuffer()).byteLength>1000);
  for(const route of ['/api/does-not-exist','/assets/missing.png','/.env','/.git/config'])assert.equal((await fetch(base+route)).status,404);
  assert.equal((await fetch(base+'/api/ready')).status,503);assert.equal((await fetch(base+'/api/auth/me')).status,503);
 }finally{child.kill();await new Promise<void>(r=>{if(child.exitCode!==null)r();else child.once('exit',()=>r());});}
});
