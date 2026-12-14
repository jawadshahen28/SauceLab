import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { testInbox } from './emailFixture.js';

process.env.NODE_ENV = 'test'; process.env.MONGODB_URI = ''; process.env.JWT_SECRET = randomBytes(48).toString('base64url'); process.env.EMAIL_VERIFICATION_SECRET = randomBytes(48).toString('base64url'); process.env.CLIENT_URL = 'http://localhost:5173';
process.env.EMAIL_PROVIDER = ''; process.env.BREVO_API_KEY = ''; process.env.BREVO_SENDER_EMAIL = ''; process.env.EMAIL_DAILY_LIMIT = '50'; process.env.EMAIL_ACCOUNT_DAILY_LIMIT = '5';
const root = resolve(fileURLToPath(new URL('../../.cache/', import.meta.url))); await mkdir(root, { recursive: true }); const path = await mkdtemp(resolve(root,'verification-test-')); if (!path.startsWith(root + sep)) throw new Error('Unsafe test path');
const mongo = await MongoMemoryServer.create({ binary: { downloadDir: resolve(root,'mongodb-binaries') }, instance: { dbName: 'saucelab_verification_test', dbPath: path, ip: '127.0.0.1' } });
const { env } = await import('../src/config/env.js'); const database = await import('../src/config/database.js'); const { UserModel } = await import('../src/models/User.js'); const { EmailSendBudgetModel } = await import('../src/models/EmailSendBudget.js'); const { app } = await import('../src/app.js');
const { setEmailProviderForTests, EmailDeliveryError, BrevoProvider } = await import('../src/services/email/EmailService.js'); const { generateVerificationCode, codeDigest } = await import('../src/services/verification.js'); const { prepareSession } = await import('../src/services/sessions.js'); const { credentialLimiter, registerLimiter, verificationLimiter, resendLimiter } = await import('../src/routes/auth.js');
const inbox = testInbox(); let server: Server; let base: string; let sequence = 0; const password = 'Verification-fixture-Password42!';
async function call(path: string, body?: unknown, cookie = '', csrf = '', method = body === undefined ? 'GET' : 'POST', extra: Record<string,string> = {}) { return fetch(base+path, { method, headers: { Origin: 'http://localhost:5173', 'Content-Type': 'application/json', ...(cookie ? {Cookie:cookie}:{}), ...(csrf ? {'X-CSRF-Token':csrf}:{}), ...extra }, ...(body === undefined ? {} : {body:JSON.stringify(body)}) }); }
async function register(extra: Record<string,unknown> = {}) { const data = { name: 'TEST ONLY Verification', email: `verification-${++sequence}@example.invalid`, password, confirmPassword:password, accountType:'personal', preferredLanguage:'en', restaurant:null, ...extra }; const response = await call('/api/auth/register',data); assert.equal(response.status,202); const json = await response.json(); const cookie = response.headers.getSetCookie().find((item) => item.startsWith('saucelab_pending='))!.split(';')[0]!; const user = await UserModel.findOne({email:data.email}).orFail(); return { data, response, pending:json.data, cookie, user, code:() => inbox.code(data.email) }; }
async function verify(account: Awaited<ReturnType<typeof register>>, code = account.code()) { return call('/api/auth/verify-email',{code},account.cookie,account.pending.csrfToken); }
async function cooldown(account: Awaited<ReturnType<typeof register>>) { await UserModel.collection.updateOne({userId:account.user.userId},{$set:{'verificationChallenge.resendAt':new Date(0)}}); }
before(async () => { env.MONGODB_URI = mongo.getUri('saucelab_verification_test'); assert.match(env.MONGODB_URI,/^mongodb:\/\/127\.0\.0\.1:/); await database.connectDatabase(); server = createServer(app); await new Promise<void>((done) => server.listen(0,'127.0.0.1',done)); const address = server.address(); if (!address || typeof address === 'string') throw new Error('Missing test address'); base=`http://127.0.0.1:${address.port}`; });
beforeEach(async () => { setEmailProviderForTests(inbox.provider); env.EMAIL_DAILY_LIMIT=50; env.EMAIL_ACCOUNT_DAILY_LIMIT=5; for (const limiter of [credentialLimiter,registerLimiter,verificationLimiter,resendLimiter]) limiter.resetKey('127.0.0.1'); await EmailSendBudgetModel.collection.deleteMany({}); });
after(async () => { if(server) await new Promise<void>((done) => server.close(()=>done())); await database.disconnectDatabase(); await mongo.stop(); if(path.startsWith(root+sep)) await rm(path,{recursive:true,force:true}); });

test('registration is pending only, hashes OTP, masks destination, excludes challenge data and establishes no normal privileges', async () => {
 const account=await register(); assert.equal(account.user.emailVerified,false); assert.equal(account.user.sessions.length,0); assert.equal(account.pending.kind,'verification_required'); assert.equal(account.pending.maskedEmail.includes(account.data.email),false); assert.equal('code' in account.pending,false); assert.equal('user' in account.pending,false);
 assert.equal(account.user.verificationChallenge!.digest===account.code(),false); assert.equal(account.user.verificationChallenge!.digest.length,64); assert.equal('verificationChallenge' in account.user.toJSON(),false);
 const cookie=account.response.headers.getSetCookie().find((item)=>item.startsWith('saucelab_pending='))!; assert.match(cookie,/HttpOnly/); assert.match(cookie,/SameSite=Lax/); assert.match(cookie,/Max-Age=1800/);
 const status=await call('/api/auth/me',undefined,account.cookie); assert.equal(status.status,200); assert.equal((await status.json()).data.kind,'verification_required');
 assert.equal((await call('/api/users/me',{},account.cookie,account.pending.csrfToken,'PATCH')).status,401);
 const leaked=await prepareSession(account.user.userId); await UserModel.collection.updateOne({userId:account.user.userId},{$set:{sessions:[leaked.record]}});
 assert.equal((await call('/api/auth/me',undefined,`saucelab_session=${leaked.token}`)).status,401);
});
test('secure generation preserves leading zeros and HMAC is bound to secret, account and challenge', () => {
 const code=generateVerificationCode(()=>7); assert.equal(code.length,6); assert.equal(code.startsWith('0'),true); assert.equal(/^\d{6}$/.test(generateVerificationCode()),true);
 const digest=codeDigest('one','challenge',code); assert.equal(digest===codeDigest('two','challenge',code),false); assert.equal(digest===codeDigest('one','other',code),false);
 const secret=env.EMAIL_VERIFICATION_SECRET; env.EMAIL_VERIFICATION_SECRET=randomBytes(48).toString('base64url'); assert.equal(digest===codeDigest('one','challenge',code),false); env.EMAIL_VERIFICATION_SECRET=secret;
});
test('correct OTP atomically verifies once, emits a normal session and supports verified login', async () => {
 const account=await register(); const response=await verify(account); assert.equal(response.status,200); const json=await response.json(); assert.equal(json.data.user.emailVerified,true); assert.equal(typeof json.data.user.emailVerifiedAt,'string'); assert.equal('verificationChallenge' in json.data.user,false);
 const cookie=response.headers.getSetCookie().find((item)=>item.startsWith('saucelab_session='))!.split(';')[0]!; assert.equal((await call('/api/auth/me',undefined,cookie)).status,200);
 assert.equal((await verify(account)).status,409); const stored=await UserModel.findOne({userId:account.user.userId}).orFail(); assert.equal(stored.pendingVerification,null); assert.equal(stored.verificationChallenge!.consumedAt instanceof Date,true); assert.equal(stored.sessions.length,1);
 assert.equal((await call('/api/auth/login',{email:account.data.email,password})).status,200);
});
test('leading-zero numeric codes remain strings and verify through the real endpoint', async () => {
 const account=await register(); const leading=generateVerificationCode(()=>7);
 await UserModel.collection.updateOne({userId:account.user.userId},{$set:{'verificationChallenge.digest':codeDigest(account.user.userId,account.user.verificationChallenge!.id,leading)}});
 assert.equal((await verify(account,leading)).status,200);
});
test('concurrent correct requests have exactly one success and one active session', async () => {
 const account=await register(); const responses=await Promise.all([verify(account),verify(account)]); assert.equal(responses.filter((r)=>r.status===200).length,1); assert.equal(responses.filter((r)=>r.status===409).length,1); assert.equal((await UserModel.findOne({userId:account.user.userId}).orFail()).sessions.length,1);
});
test('invalid and expired codes are rejected; fifth failure locks the challenge', async () => {
 const account=await register(); const wrong=account.code()==='999999'?'888888':'999999';
 for(let i=0;i<5;i++) assert.equal((await verify(account,wrong)).status,400);
 assert.equal((await verify(account)).status,429); assert.equal((await UserModel.findOne({userId:account.user.userId}).orFail()).verificationChallenge!.attempts,5);
 const expired=await register(); await UserModel.collection.updateOne({userId:expired.user.userId},{$set:{'verificationChallenge.expiresAt':new Date(0)}}); const result=await verify(expired); assert.equal(result.status,400); assert.equal((await result.json()).error.code,'OTP_EXPIRED');
});
test('resend respects cooldown, invalidates prior code and permits only one concurrent send', async () => {
 const account=await register(); const old=account.code(); const before=inbox.messages.length; assert.equal((await call('/api/auth/resend-verification',{},account.cookie,account.pending.csrfToken)).status,429); assert.equal(inbox.messages.length,before);
 await cooldown(account); const responses=await Promise.all([call('/api/auth/resend-verification',{},account.cookie,account.pending.csrfToken),call('/api/auth/resend-verification',{},account.cookie,account.pending.csrfToken)]); assert.equal(responses.filter((r)=>r.status===200).length,1); assert.equal(inbox.messages.length,before+1);
 assert.equal((await verify(account,old)).status,400); assert.equal((await verify(account)).status,200);
});
test('attempt limits persist across regenerated challenges and account/email daily sends are bounded', async () => {
 const account=await register();
 for(let round=0;round<2;round++) { const wrong=account.code()==='999999'?'888888':'999999'; for(let i=0;i<5;i++) assert.equal((await verify(account,wrong)).status,400); if(round===0) {await cooldown(account); assert.equal((await call('/api/auth/resend-verification',{},account.cookie,account.pending.csrfToken)).status,200);} }
 await cooldown(account); assert.equal((await call('/api/auth/resend-verification',{},account.cookie,account.pending.csrfToken)).status,429);
 env.EMAIL_ACCOUNT_DAILY_LIMIT=1; const limited=await register(); await cooldown(limited); assert.equal((await call('/api/auth/resend-verification',{},limited.cookie,limited.pending.csrfToken)).status,429);
});
test('pending context, CSRF, origin, expiration and arbitrary IDs cannot bypass verification', async () => {
 const account=await register(); assert.equal((await call('/api/auth/verify-email',{code:account.code()})).status,401); assert.equal((await call('/api/auth/verify-email',{code:account.code()},account.cookie)).status,403);
 assert.equal((await call('/api/auth/verify-email',{code:account.code()},account.cookie,account.pending.csrfToken,'POST',{Origin:'https://untrusted.example'})).status,403);
 assert.equal((await call('/api/auth/verify-email',{code:account.code(),userId:account.user.userId},account.cookie,account.pending.csrfToken)).status,400);
 assert.equal((await call('/api/auth/pending-verification',undefined,account.cookie+'tampered')).status,401);
 await UserModel.collection.updateOne({userId:account.user.userId},{$set:{'pendingVerification.expiresAt':new Date(0)}}); assert.equal((await verify(account)).status,401);
});
test('unverified login safely resumes without sending; generic bad credentials and duplicates do not replace data', async () => {
 const account=await register(); const count=inbox.messages.length;
 const login=await call('/api/auth/login',{email:account.data.email,password}); assert.equal(login.status,202); assert.equal((await login.json()).data.kind,'verification_required'); assert.equal(inbox.messages.length,count);
 for(const email of [account.data.email,'unknown@example.invalid']) {const r=await call('/api/auth/login',{email,password:'wrong-password-42!'}); assert.equal(r.status,401); assert.equal((await r.json()).error.code,'INVALID_CREDENTIALS');}
 const duplicate=await call('/api/auth/register',{...account.data,name:'Replacement',password:'Different-password-42!',confirmPassword:'Different-password-42!'}); assert.equal(duplicate.status,409); assert.equal((await UserModel.findOne({userId:account.user.userId}).orFail()).name,account.data.name); assert.equal(inbox.messages.length,count);
});
test('rejected or uncertain email delivery preserves recoverable unverified accounts without activation', async () => {
 for(const reason of ['SENDER_REJECTED','DELIVERY_UNCERTAIN'] as const) {
  setEmailProviderForTests({async send(){throw new EmailDeliveryError(reason,reason==='SENDER_REJECTED'?403:null);}});
  const account=await register(); assert.equal(account.pending.delivery,reason==='DELIVERY_UNCERTAIN'?'uncertain':'failed'); assert.equal(account.pending.deliveryError,reason==='DELIVERY_UNCERTAIN'?'EMAIL_DELIVERY_UNCERTAIN':'EMAIL_UNAVAILABLE'); assert.equal(account.user.emailVerified,false); assert.equal(account.user.sessions.length,0);
  setEmailProviderForTests(inbox.provider); await cooldown(account); assert.equal((await call('/api/auth/resend-verification',{},account.cookie,account.pending.csrfToken)).status,200); assert.equal((await verify(account)).status,200);
 }
});
test('global durable daily budget is atomic and does not assume the full provider quota', async () => {
 env.EMAIL_DAILY_LIMIT=1; const first=await register(); assert.equal(first.pending.delivery,'sent'); const before=inbox.messages.length;
 const second=await register(); assert.equal(second.pending.deliveryError,'EMAIL_DAILY_LIMIT'); assert.equal(second.pending.delivery,'failed'); assert.equal(inbox.messages.length,before); assert.equal(second.user.emailVerified,false);
});
test('Brevo abstraction sends HTML and text once, classifies failures safely, and supports Arabic/Turkish email content', async () => {
 const {verificationEmail}=await import('../src/services/email/templates.js'); const code=generateVerificationCode();
 for(const language of ['en','ar','tr'] as const) {const template=verificationEmail(code,language); assert.equal(template.text.includes(code),true); assert.equal(template.html.includes('localhost'),false); assert.equal(template.html.includes('file:'),false); assert.equal(template.subject.length>5,true); if(language==='ar')assert.equal(template.html.includes('dir="rtl"'),true);}
 env.EMAIL_PROVIDER='brevo'; env.BREVO_API_KEY='isolated-fake-key'; env.BREVO_SENDER_EMAIL='sender@example.invalid'; let requests=0;
 try {
  const provider=new BrevoProvider(async (_url,options)=>{requests++; const data=JSON.parse(options!.body as string); assert.equal(typeof data.htmlContent,'string'); assert.equal(typeof data.textContent,'string'); return new Response(JSON.stringify({messageId:'isolated-message-id'}),{status:201});});
  const receipt=await provider.send({to:'recipient@example.invalid',...verificationEmail(code,'en')}); assert.equal(receipt.accepted,true); assert.equal(requests,1);
  const denied=new BrevoProvider(async()=>new Response(JSON.stringify({message:'Unrecognised IP address; authorize your IP'}),{status:401})); await assert.rejects(denied.send({to:'recipient@example.invalid',...verificationEmail(code,'en')}),(error:unknown)=>error instanceof EmailDeliveryError && error.reason==='IP_NOT_AUTHORIZED');
  const uncertain=new BrevoProvider(async()=>{throw new Error('private transport detail');}); await assert.rejects(uncertain.send({to:'recipient@example.invalid',...verificationEmail(code,'en')}),(error:unknown)=>error instanceof EmailDeliveryError && error.reason==='DELIVERY_UNCERTAIN');
 } finally {env.EMAIL_PROVIDER='';env.BREVO_API_KEY='';env.BREVO_SENDER_EMAIL='';}
});
