import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { seedProducts, productSchema, productListResponseSchema } from '@saucelab/shared';

// This suite NEVER uses server/.env credentials. Only this generated local process
// receives test writes. Synthetic fixtures are not product/experiment seed data.
process.env.NODE_ENV = 'test';
process.env.MONGODB_URI = '';
process.env.EMAIL_PROVIDER = ''; process.env.BREVO_API_KEY = ''; process.env.BREVO_SENDER_EMAIL = '';
const cacheRoot = resolve(fileURLToPath(new URL('../../.cache/', import.meta.url)));
await mkdir(cacheRoot, { recursive: true });
const testPath = await mkdtemp(resolve(cacheRoot, 'database-test-'));
if (!resolve(testPath).startsWith(cacheRoot + sep)) throw new Error('Unsafe test directory');
const mongo = await MongoMemoryServer.create({ binary: { downloadDir: resolve(cacheRoot, 'mongodb-binaries') }, instance: { dbName: 'saucelab_test', dbPath: testPath, ip: '127.0.0.1' } });
const { env } = await import('../src/config/env.js');
const { connectDatabase, disconnectDatabase, databaseStatus } = await import('../src/config/database.js');
const { ProductModel } = await import('../src/models/Product.js');
const { IngredientModel } = await import('../src/models/Ingredient.js');
const { UserModel } = await import('../src/models/User.js');
const { RecipeModel } = await import('../src/models/Recipe.js');
const { ExperimentModel } = await import('../src/models/Experiment.js');
const { seedApprovedProducts } = await import('../src/services/seedProducts.js');
const { migrateProductData } = await import('../src/services/migrateProductData.js');
const { app } = await import('../src/app.js');
let server: Server;
let base: string;
const timestamp = '2026-12-07T10:00:00.000Z';

before(async () => {
  env.MONGODB_URI = 'mongodb://127.0.0.1:1/saucelab_isolated_failure';
  assert.equal(await connectDatabase(), false);
  assert.equal(databaseStatus(), 'disconnected');
  env.MONGODB_URI = mongo.getUri('saucelab_test');
  assert.match(env.MONGODB_URI, /^mongodb:\/\/127\.0\.0\.1:/);
  assert.equal(await connectDatabase(), true);
  assert.equal(mongoose.connections.filter((connection) => connection.readyState === 1).length, 1);
  server = createServer(app);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Missing test port');
  base = `http://127.0.0.1:${address.port}`;
});
after(async () => {
  if (server) await new Promise<void>((done) => server.close(() => done()));
  await disconnectDatabase();
  await mongo.stop();
  // Both absolute paths were checked above; only this suite's fresh directory is removed.
  if (resolve(testPath).startsWith(cacheRoot + sep)) await rm(testPath, { recursive: true, force: true });
});

test('approved product contracts and schema validation', async () => {
  assert.deepEqual(seedProducts.map((item) => item.id), ['mexicano', 'barbecue', 'hot-chili', 'hot-ketchup', 'ketchup', 'amba', 'mustard', 'thousand-island', 'sweet-chili', 'mayonnaise']);
  for (const product of seedProducts) {
    const { id, ...data } = product;
    await new ProductModel({ ...data, productId: id }).validate();
    assert.equal(product.netWeightGrams, 380);
    assert.equal(product.measuredPh, null);
  }
  const first = seedProducts[0]!;
  assert.equal(productSchema.safeParse({ ...first, netWeightGrams: -1 }).success, false);
  assert.equal(productSchema.safeParse({ ...first, category: 'creamy' }).success, false);
  assert.equal(productSchema.safeParse({ ...first, measuredPh: { value: 15, unit: 'pH', method: 'test-only', measuredAt: timestamp, source: 'synthetic-fixture' } }).success, false);
  assert.equal(productSchema.safeParse({ ...first, sensoryProfile: { kind: 'estimate', scale: '0-10', sweetness: 11, saltiness: null, sourness: null, spiciness: null, creaminess: null, source: 'synthetic-fixture', recordedAt: timestamp } }).success, false);
});

test('idempotent seed inserts only ten products and preserves existing information/records', async () => {
  assert.deepEqual(await seedApprovedProducts(), { inserted: 10, existing: 0, approvedCount: 10 });
  assert.equal(await ProductModel.countDocuments(), 10);
  assert.equal(await IngredientModel.countDocuments(), 0);
  assert.equal(await UserModel.countDocuments(), 0);
  assert.equal(await RecipeModel.countDocuments(), 0);
  assert.equal(await ExperimentModel.countDocuments(), 0);
  const product = await ProductModel.findOne({ productId: 'hot-ketchup' }).orFail();
  product.price = { amount: 1.23, currency: 'USD', basis: 'per-package', source: 'synthetic-test-only', verifiedAt: timestamp };
  await product.save();
  const { id: _id, ...fields } = seedProducts[0]!;
  assert.equal(_id, 'mexicano');
  await new ProductModel({ ...fields, productId: 'manual-fixture', slug: 'manual-fixture', isActive: false }).save();
  assert.deepEqual(await seedApprovedProducts(), { inserted: 0, existing: 10, approvedCount: 10 });
  assert.equal(await ProductModel.countDocuments(), 11);
  assert.equal((await ProductModel.findOne({ productId: 'hot-ketchup' }).orFail()).price?.amount, 1.23);
  await assert.rejects(new ProductModel({ ...fields, productId: 'manual-fixture', slug: 'different-fixture' }).save());
});

test('product-data migration previews safely, applies only approved fields, and is idempotent', async () => {
  const approvedIds = seedProducts.map((product) => product.id);
  await ProductModel.collection.updateMany(
    { productId: { $in: approvedIds } },
    { $set: { ingredients: null }, $unset: { ingredientLabels: '', nutritionData: '' } }
  );
  const preview = await migrateProductData();
  assert.deepEqual(preview.counts, { approved: 10, wouldUpdate: 10, updated: 0, unchanged: 0 });
  assert.equal(preview.mode, 'dry-run');
  assert.ok(preview.products.every((product) => product.status === 'would-update'));
  const barbecuePreview = preview.products.find((product) => product.id === 'barbecue')!.proposed!;
  assert.equal(barbecuePreview.nutritionData?.original?.basisGrams, 35);
  assert.equal(barbecuePreview.nutritionData?.values.energyKcal, 45 * 100 / 35);
  assert.equal(preview.products.find((product) => product.id === 'hot-chili')!.proposed!.ingredients, null);
  assert.equal((await ProductModel.findOne({ productId: 'mayonnaise' }).lean())!.nutritionData, undefined);
  assert.equal(await ProductModel.countDocuments(), 11);

  const applied = await migrateProductData(true);
  assert.deepEqual(applied.counts, { approved: 10, wouldUpdate: 10, updated: 10, unchanged: 0 });
  assert.equal(applied.mode, 'applied');
  assert.equal((await ProductModel.findOne({ productId: 'mayonnaise' }).lean())!.nutritionData?.values.energyKcal, 608.8);
  assert.equal((await ProductModel.findOne({ productId: 'amba' }).lean())!.ingredientLabels?.status, 'conflicting_label');
  assert.equal((await ProductModel.findOne({ productId: 'hot-chili' }).lean())!.ingredientLabels?.status, 'unknown');
  assert.equal((await ProductModel.findOne({ productId: 'hot-ketchup' }).lean())!.nutritionData?.fieldSources.energyKcal.statuses[0], 'illustrative_estimate');
  assert.equal((await ProductModel.findOne({ productId: 'hot-ketchup' }).lean())!.price?.amount, 1.23);
  const manualFixture = (await ProductModel.findOne({ productId: 'manual-fixture' }).lean())!;
  assert.equal(manualFixture.slug, 'manual-fixture');
  assert.equal(manualFixture.nutritionData?.values.energyKcal, 110);
  assert.equal(await ProductModel.countDocuments(), 11);

  const rerun = await migrateProductData();
  assert.deepEqual(rerun.counts, { approved: 10, wouldUpdate: 0, updated: 0, unchanged: 10 });
  assert.ok(rerun.products.every((product) => product.status === 'unchanged' && product.proposed === null));
});

test('live Product API retrieves database data, filters languages and does not expose internals', async () => {
  const ready = await fetch(base + '/api/ready');
  assert.equal(ready.status, 200);
  assert.equal((await ready.json()).database.status, 'connected');
  const response = await fetch(base + '/api/products');
  assert.equal(response.status, 200);
  const body = productListResponseSchema.parse(await response.json());
  assert.equal(body.meta.source, 'mongodb');
  assert.equal(body.meta.total, 10);
  assert.equal(body.data.length, 10);
  assert.equal('_id' in body.data[0]!, false);
  for (const q of ['hot ketchup', 'Acı Ketçap', 'كَاتشب حار']) {
    const filtered = await fetch(base + '/api/products?' + new URLSearchParams({ q, category: 'spicy' }));
    assert.deepEqual((await filtered.json()).data.map((item: { id: string }) => item.id), ['hot-ketchup']);
  }
  const empty = await fetch(base + '/api/products?q=ketchup&category=creamy');
  assert.equal((await empty.json()).meta.count, 0);
  const single = await fetch(base + '/api/products/hot-ketchup');
  assert.equal((await single.json()).data.price.amount, 1.23);
  const mayonnaise = await fetch(base + '/api/products/mayonnaise');
  const mayonnaiseData = (await mayonnaise.json()).data;
  assert.equal(mayonnaiseData.nutritionData.values.proteinG, null);
  assert.equal(mayonnaiseData.ingredientLabels.status, 'label_transcribed');
  assert.equal((await fetch(base + '/api/products/unknown-product')).status, 404);
  for (const path of ['/api/products?q[$ne]=x', '/api/products?q=a&q=b', '/api/products?category=unknown', '/api/products/$bad', '/api/products?q=' + 'a'.repeat(201)]) assert.equal((await fetch(base + path)).status, 400);
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal((await fetch(base + '/api/products', { method })).status, 404);
});

test('users hide hashes, normalize emails and exclude guest account records', async () => {
  const user = await new UserModel({ name: 'Synthetic fixture', email: ' TEST-ONLY@example.invalid ', passwordHash: 'synthetic-not-a-real-password-hash', accountType: 'personal' }).save();
  assert.equal(user.email, 'test-only@example.invalid');
  assert.equal('passwordHash' in user.toJSON(), false);
  assert.equal('passwordHash' in user.toObject(), false);
  assert.equal((await UserModel.findOne({ userId: user.userId }).orFail()).passwordHash, undefined);
  const selected = await UserModel.findOne({ userId: user.userId }).orFail();
  selected.preferredLanguage = 'tr';
  await selected.save();
  assert.equal((await UserModel.findOne({ userId: user.userId }).select('+passwordHash').orFail()).passwordHash, 'synthetic-not-a-real-password-hash');
  assert.equal('passwordHash' in (await UserModel.findOne({ userId: user.userId }).select('+passwordHash').orFail()).toJSON(), false);
  await assert.rejects(new UserModel({ name: 'Fixture', email: 'guest@example.invalid', accountType: 'guest', passwordHash: 'synthetic-not-a-real-password-hash' }).validate());
  await assert.rejects(new UserModel({ name: 'Fixture', email: 'missing@example.invalid', accountType: 'personal' }).validate());
});

test('ingredient activation and recipe testing status require real references/evidence', async () => {
  const ingredient = new IngredientModel({ ingredientId: 'test-only-spice', names: { en: 'Synthetic fixture', ar: 'اختبار فقط', tr: 'Yalnızca test' }, category: 'spice', availabilityStatus: 'active' });
  await assert.rejects(ingredient.validate());
  ingredient.availabilityStatus = 'proposed';
  await ingredient.save();
  const recipe = new RecipeModel({ name: 'Synthetic test-only recipe', origin: 'ai-generated', components: [{ kind: 'product', id: 'ketchup', grams: 20 }] });
  await recipe.save();
  assert.equal(recipe.testingStatus, 'untested');
  assert.equal(recipe.totalWeightGrams, 20);
  recipe.testingStatus = 'lab-tested';
  await assert.rejects(recipe.validate());
  await assert.rejects(new RecipeModel({ name: 'Invalid fixture', origin: 'user-created', components: [{ kind: 'ingredient', id: 'test-only-spice', grams: 1 }] }).validate());
  await assert.rejects(new RecipeModel({ name: 'Invalid fixture', origin: 'user-created', components: [{ kind: 'product', id: 'unknown', grams: 2 }] }).validate());
  await assert.rejects(new RecipeModel({ name: 'Invalid fixture', origin: 'user-created', components: [{ kind: 'product', id: 'ketchup', grams: -2 }] }).validate());
  const experiment = new ExperimentModel({ name: 'SYNTHETIC TEST FIXTURE — not an actual experiment', performedAt: timestamp, components: [{ kind: 'product', id: 'ketchup', grams: 20 }], procedure: ['Synthetic fixture procedure'], actualResults: { colorObservation: 'Synthetic fixture observation', textureObservation: null, measuredPh: null, colorMeasurement: null, physicalMeasurements: [], notes: null }, verificationStatus: 'verified', dataSources: [{ type: 'experiment', reference: 'SYNTHETIC TEST FIXTURE ONLY', verifiedAt: timestamp }] });
  await experiment.save();
  recipe.experimentIds = [experiment.experimentId];
  await recipe.save();
  assert.equal(recipe.testingStatus, 'lab-tested');
  experiment.notes = 'Synthetic correction';
  await assert.rejects(experiment.save(), /immutable/);
  recipe.components[0]!.grams = 21;
  await assert.rejects(recipe.validate());
  await assert.rejects(RecipeModel.updateOne({ recipeId: recipe.recipeId }, { testingStatus: 'lab-tested' }));
  experiment.participantCount = 3;
  await assert.rejects(experiment.validate());
});

test('database disconnected/not-configured readiness is separate from liveness', async () => {
  await mongoose.disconnect();
  assert.equal((await fetch(base + '/api/ready')).status, 503);
  assert.equal((await (await fetch(base + '/api/ready')).json()).database.status, 'disconnected');
  assert.equal((await fetch(base + '/api/products')).status, 503);
  env.MONGODB_URI = '';
  const readiness = await fetch(base + '/api/ready');
  assert.equal((await readiness.json()).database.status, 'not_configured');
  const response = await fetch(base + '/api/products');
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error.code, 'DATABASE_UNAVAILABLE');
  assert.deepEqual(await (await fetch(base + '/api/health')).json(), { status: 'ok', service: 'SauceLab API' });
});
