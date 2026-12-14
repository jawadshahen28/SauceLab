import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { analyzeMixture, analysisResponseSchema, type MixtureEntry } from '@saucelab/shared';

// No live configuration, database or email provider is available to this suite.
process.env.NODE_ENV='test';process.env.MONGODB_URI='';process.env.JWT_SECRET='';process.env.EMAIL_VERIFICATION_SECRET='';
process.env.EMAIL_PROVIDER='';process.env.BREVO_API_KEY='';process.env.BREVO_SENDER_EMAIL='';process.env.GEMINI_API_KEY='';
const { app } = await import('../src/app.js');
let server:Server,base:string;
before(async()=>{server=createServer(app);await new Promise<void>((done)=>server.listen(0,'127.0.0.1',done));const address=server.address();if(!address||typeof address==='string')throw new Error('Missing port');base=`http://127.0.0.1:${address.port}`;});
after(async()=>{await new Promise<void>((done)=>server.close(()=>done()));});
const entry=(ingredientId:string,grams=50):MixtureEntry=>({ingredientId,sourceType:'progress-product',grams});
const post=(body:unknown)=>fetch(`${base}/api/analysis/mixture`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});

test('guest analysis works with no cookie, JWT, database or provider and exactly matches shared engine',async()=>{
  const input={entries:[entry('mayonnaise'),entry('hot-chili',30),entry('mustard',20)]};const response=await post(input);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(response.headers.get('set-cookie'),null);const result=analysisResponseSchema.parse(await response.json());assert.deepEqual(result.data,analyzeMixture(input));
});
test('empty mixture is supported; empty/malformed request is rejected',async()=>{const response=await post({entries:[]});assert.equal(response.status,200);assert.equal(analysisResponseSchema.parse(await response.json()).data.status,'empty');for(const body of [{},null,[],{entries:'invalid'}])assert.equal((await post(body)).status,400);});
test('valid 0.29 g decimal mixture returns exact complete coverage',async()=>{const response=await post({entries:[entry('mayonnaise',.29)]});assert.equal(response.status,200);const result=analysisResponseSchema.parse(await response.json());assert.equal(result.data.totalGrams,.29);assert.equal(result.data.sensory.creaminess.coverage.known,1);assert.equal(result.data.sensory.creaminess.score,9);assert.equal(result.data.heat.limited,false);});
test('invalid quantities and operator-like IDs are rejected',async()=>{for(const grams of [0,-1,.001,5000.01,'50',null])assert.equal((await post({entries:[{...entry('mayonnaise'),grams}]})).status,400);assert.equal((await post({entries:[entry('$where')]})).status,400);});
test('unknown IDs, wrong source types and duplicate identities are rejected',async()=>{
  for(const entries of [[entry('unknown')],[{...entry('mayonnaise'),sourceType:'supporting-ingredient'}],[entry('mayonnaise'),entry('mayonnaise')]]){const response=await post({entries});assert.equal(response.status,400);}
});
test('maximum total is accepted exactly; excessive mass and entry count fail',async()=>{
  const response=await post({entries:[entry('mayonnaise',5000),entry('mustard',5000)]});assert.equal(response.status,200);assert.equal(analysisResponseSchema.parse(await response.json()).data.totalGrams,10000);
  assert.equal((await post({entries:[entry('mayonnaise',5000),entry('mustard',5000),entry('ketchup',.01)]})).status,400);
  assert.equal((await post({entries:Array.from({length:41},(_,i)=>entry(`test-${i}`,1))})).status,400);
});
test('client cannot supply trusted profiles, evidence or provenance',async()=>{
  for(const extra of [{profiles:[]},{evidence:[]},{modelVersion:'fake'}])assert.equal((await post({entries:[entry('mayonnaise')],...extra})).status,400);
  const response=await post({entries:[entry('mayonnaise')],prices:[{...entry('mayonnaise'),grams:undefined,packagePrice:'3.80',packageGrams:380,currency:'USD',provenance:{sourceType:'verified-label'}}]});assert.equal(response.status,400);
});
test('optional decimal price inputs give exact synthetic cost; mixed currencies stay separate',async()=>{
  const entries=[entry('mayonnaise')],prices=[{ingredientId:'mayonnaise',sourceType:'progress-product',packagePrice:'3.80',packageGrams:380,currency:'USD'}];const response=await post({entries,prices});assert.equal(response.status,200);assert.deepEqual(analysisResponseSchema.parse(await response.json()).data.cost.total,{currency:'USD',amount:'0.50'});
  assert.equal((await post({entries,prices:[{...prices[0],currency:'ZZZ'}]})).status,400);assert.equal((await post({entries,prices:[{...prices[0],ingredientId:'mustard'}]})).status,400);
  const mixed=await post({entries:[...entries,entry('mustard')],prices:[...prices,{...prices[0],ingredientId:'mustard',currency:'TRY'}]});assert.equal(mixed.status,200);const result=analysisResponseSchema.parse(await mixed.json());assert.equal(result.data.cost.status,'mixed-currencies');assert.equal(result.data.cost.total,null);assert.equal(result.data.cost.subtotals.length,2);
});
test('JSON requirement, existing liveness contract and safe errors remain',async()=>{assert.equal((await fetch(`${base}/api/analysis/mixture`,{method:'POST',body:'text'})).status,415);assert.deepEqual(await(await fetch(`${base}/api/health`)).json(),{status:'ok',service:'SauceLab API'});const response=await post({entries:[entry('unknown')]});assert.deepEqual(await response.json(),{error:{code:'UNKNOWN_INGREDIENT',message:'Unknown analysis ingredient'}});});
