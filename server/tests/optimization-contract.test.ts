import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assistantRequestSchema, buildAssistantContext, seedProducts, evaluateCandidate, type AssistantRequest } from '@saucelab/shared';
process.env.NODE_ENV='test';process.env.GEMINI_API_KEY='';process.env.MONGODB_URI='';process.env.JWT_SECRET='';process.env.EMAIL_VERIFICATION_SECRET='';process.env.EMAIL_PROVIDER='';process.env.BREVO_API_KEY='';process.env.BREVO_SENDER_EMAIL='';
const {createGeminiProvider,geminiRequestBody}=await import('../src/ai/providers/gemini.js');
const {createAssistantService}=await import('../src/ai/engine/assistant.js');
const {AIServiceError}=await import('../src/ai/providers/unconfigured.js');
const base=[{ingredientId:'mayonnaise',sourceType:'progress-product' as const,grams:36},{ingredientId:'hot-chili',sourceType:'progress-product' as const,grams:24},{ingredientId:'ketchup',sourceType:'progress-product' as const,grams:12}];
function request(goal='creamier',operation='new-batch'){
 return assistantRequestSchema.parse({version:1,message:'Improve the current sauce.',history:[],entries:base,prices:goal==='reduceCost'?base.map((e,i)=>({ingredientId:e.ingredientId,sourceType:e.sourceType,packagePrice:['10','5','2'][i],packageGrams:380,currency:'USD'})):[],language:'en',accountMode:'guest',externalProcessingConsent:true,sharePurchaseData:goal==='reduceCost',mixtureState:'unmixed',nutrition:{mode:'label-only',servingGrams:30,batchGrams:1000},restaurant:{budget:null,servingGrams:null,targetBatchGrams:null,servings:null},development:{operation,goal,targetGrams:operation==='additive'?102:72,servingGrams:30,maxCost:null,maxServingCost:null,currency:'USD',preserve:[],exclude:[],maxDeviation:null,food:'',preferences:''}});
}
function proposal(entries=base,operation='new-batch') {return {message:'Isolated recipe fixture.',proposals:[{id:'fixture',name:'Fixture',description:'Untested fixture.',entries,totalGrams:entries.reduce((s,e)=>s+e.grams,0),steps:['Weigh and combine.'],operation}]};}
for(const goal of ['balance','reduceCost','reduceHeat','creamier'])test(`72 g ${goal} uses an operation-bound provider schema and unchanged engine validation`,async()=>{
 const input=request(goal),context=buildAssistantContext(input,seedProducts,'guest');let calls=0;
 const grams=goal==='balance'?[36,18,18]:goal==='reduceCost'?[6,6,60]:[60,6,6];
 const provider=createGeminiProvider({apiKey:'isolated-fixture',fetch:async(_url,init)=>{calls++;const body=JSON.parse(String(init?.body));const schema=body.generationConfig.responseJsonSchema.properties.proposals.items;assert.deepEqual(schema.properties.operation.enum,['new-batch']);assert.ok(schema.required.includes('operation'));assert.match(body.systemInstruction.parts[0].text,/take priority/);return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(proposal(base.map((e,i)=>({...e,grams:grams[i]!}))))}]}}]});}});
 const service=createAssistantService(provider,async()=>context),reply=await service.chat(input,AbortSignal.timeout(5000));assert.equal(calls,1);assert.equal(reply.proposals[0]!.totalGrams,72);assert.deepEqual(evaluateCandidate(base,reply.proposals[0]!.entries,input.prices,seedProducts,input.development).issues,[]);
});
test('additive schema remains additive; normal chat keeps its existing flexible schema',()=>{
 const input=request('creamier','additive'),context=buildAssistantContext(input,seedProducts,'guest');assert.deepEqual(geminiRequestBody(input,context).generationConfig.responseJsonSchema.properties.proposals.items.properties!.operation,{type:'string',enum:['additive']});
 const normal={...input} as AssistantRequest;delete normal.development;
 const schema=geminiRequestBody(normal,buildAssistantContext(normal,seedProducts,'guest')).generationConfig.responseJsonSchema.properties.proposals.items;
 assert.ok(!schema.required?.includes('operation'));
});
test('operation mismatch is still rejected rather than relabelled or applied',async()=>{
 const input=request(),context=buildAssistantContext(input,seedProducts,'guest');
 const service=createAssistantService({id:'isolated',configured:true,respond:async()=>proposal([{...base[0]!,grams:30}],'additive')},async()=>context);
 await assert.rejects(service.chat(input,AbortSignal.timeout(1000)),(error:unknown)=>error instanceof AIServiceError&&error.code==='AI_INVALID_RESPONSE');
});
