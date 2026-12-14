import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addIngredient, commitMixture, compositionFingerprint, createDraft, ingredientKey, ingredientPercentages, LAB_LIMITS, mixMixture, mixingStatus, reconcileMixture, redoMixture, removeIngredient, resetMixture, restoreMixture, seedProducts, serializeMixture, totalWeight, undoMixture, updateIngredient, validateDraft, type MixtureDraft, type MixtureHistory } from '@saucelab/shared';
import { blendTexture, estimateVisualColor, ManualStirrer, MixingController, mixFrame, separateDeposits, spoonPose, TAU } from '../../client/src/features/lab/mixing.js';
import { labIngredients } from '../../client/src/features/lab/ingredients.js';
import { BOWL_STIR_AREA } from '../../client/src/features/lab/bowlGeometry.js';
const ingredients = labIngredients(seedProducts);
const colors = new Map(ingredients.map((item) => [item.key, item.illustrativeColor]));
function recipe() { return addIngredient(addIngredient(createDraft(), { ingredientId: 'barbecue', sourceType: 'progress-product', grams: 25 }), { ingredientId: 'mayonnaise', sourceType: 'progress-product', grams: 50 }); }
const mixed = (draft: MixtureDraft) => mixMixture(draft, compositionFingerprint(draft.entries));

test('linear-light visual color is deterministic, order independent and proportion based', () => {
  const entries = recipe().entries, expected = estimateVisualColor(entries, colors);
  assert.deepEqual(estimateVisualColor([...entries].reverse(), colors), expected);
  assert.deepEqual(estimateVisualColor(entries.map((entry) => ({ ...entry, grams: entry.grams * 10 })), colors), expected);
  const blackWhite = new Map([[ingredientKey(entries[0]!), '#000000'], [ingredientKey(entries[1]!), '#ffffff']]);
  assert.equal(estimateVisualColor(entries.map((entry) => ({ ...entry, grams: 1 })), blackWhite).color, '#bcbcbc');
  assert.equal(expected.coverage, 1); assert.deepEqual(expected.unknown, []);
});
test('color estimation explicitly handles empty, missing, invalid swatches, tiny, decimal and large amounts', () => {
  assert.deepEqual(estimateVisualColor([], colors), { color: null, unknown: [], coverage: 0 });
  const entries = recipe().entries;
  assert.equal(estimateVisualColor(entries, new Map()).color, null);
  const partial = estimateVisualColor(entries, new Map([[ingredientKey(entries[0]!), '#713b26'], [ingredientKey(entries[1]!), 'not a color']]));
  assert.equal(partial.color, '#713b26'); assert.equal(partial.coverage, 1 / 3); assert.equal(partial.unknown.length, 1);
  for (const grams of [.01, .1, .3, 5000]) assert.match(estimateVisualColor(entries.map((entry) => ({ ...entry, grams })), colors).color!, /^#[a-f0-9]{6}$/);
  assert.deepEqual(estimateVisualColor([{ ...entries[0]!, grams: .1 }, { ...entries[0]!, grams: .2 }, entries[1]!], colors), estimateVisualColor([{ ...entries[0]!, grams: .3 }, entries[1]!], colors));
});
test('mixing transitions preserve precise entries, total and percentages; same mix is a no-op', () => {
  assert.equal(mixingStatus(createDraft()), 'empty');
  const draft = recipe(), result = mixed(draft);
  assert.equal(mixingStatus(draft), 'unmixed'); assert.equal(mixingStatus(result), 'mixed');
  assert.deepEqual(result.entries, draft.entries); assert.equal(totalWeight(result.entries), 75);
  assert.deepEqual(ingredientPercentages(result.entries), ingredientPercentages(draft.entries));
  assert.equal(mixed(result), result); assert.equal(mixMixture(draft, 'stale'), draft);
  assert.equal(mixed(addIngredient(createDraft(), draft.entries[0]!)).blend, undefined);
});
test('add after mix preserves only the real base, merges repeated IDs and supports remixing', () => {
  const base = mixed(recipe()), next = addIngredient(base, { ...base.entries[0]!, grams: .25 });
  assert.equal(mixingStatus(next), 'needs-remixing'); assert.deepEqual(next.blend, base.blend);
  assert.deepEqual(separateDeposits(next.entries, next.blend!.entries), [{ ...base.entries[0]!, grams: .25 }]);
  const result = mixed(next); assert.equal(mixingStatus(result), 'mixed'); assert.equal(totalWeight(result.entries), 75.25); assert.equal(result.entries.length, 2);
});
test('edits, removal, catalog pruning and reset invalidate stale blends without inventing history', () => {
  const draft = mixed(recipe()), key = ingredientKey(draft.entries[0]!);
  assert.equal(updateIngredient(draft, key, 10).blend, undefined);
  assert.equal(updateIngredient(draft, key, 25), draft);
  assert.equal(removeIngredient(draft, key).blend, undefined);
  assert.equal(resetMixture(draft).blend, undefined);
  const reconciled = reconcileMixture({ past: [draft], present: draft, future: [draft] }, new Set([key]));
  for (const snapshot of [...reconciled.history.past, reconciled.history.present, ...reconciled.history.future]) { assert.equal(snapshot.blend, undefined); assert.equal(snapshot.entries.length, 1); }
});
test('completed mixing is one history step; undo/redo and subsequent add undo restore appearance and grams', () => {
  const draft = recipe(); let history: MixtureHistory = { past: [], present: draft, future: [] };
  history = commitMixture(history, mixed(history.present)); assert.equal(history.past.length, 1);
  history = undoMixture(history); assert.equal(mixingStatus(history.present), 'unmixed'); assert.equal(totalWeight(history.present.entries), 75);
  history = redoMixture(history); assert.equal(mixingStatus(history.present), 'mixed');
  history = commitMixture(history, addIngredient(history.present, { ...draft.entries[0]!, grams: 5 }));
  assert.equal(mixingStatus(history.present), 'needs-remixing');
  history = undoMixture(history); assert.equal(mixingStatus(history.present), 'mixed'); assert.equal(totalWeight(history.present.entries), 75);
  assert.equal(mixingStatus(redoMixture(history).present), 'needs-remixing');
});
test('versioned metadata restores with history; old drafts remain compatible and unmixed', () => {
  const draft = recipe(), history = { past: [draft], present: mixed(draft), future: [] };
  const restored = restoreMixture(serializeMixture(history)); assert.equal(restored.status, 'restored');
  if (restored.status === 'restored') assert.deepEqual(restored.history, history);
  const old = restoreMixture(JSON.stringify({ past: [], present: draft, future: [] }));
  assert.equal(old.status, 'restored'); if (old.status === 'restored') assert.equal(mixingStatus(old.history.present), 'unmixed');
});
test('malformed, future, duplicate or impossible blend metadata is rejected and safely recoverable', () => {
  const draft = recipe();
  for (const blend of [{ version: 2, entries: draft.entries }, { version: 1, entries: [draft.entries[0], draft.entries[0]] }, { version: 1, entries: draft.entries.map((entry) => ({ ...entry, grams: 200 })) }, { version: 1, entries: [{ ...draft.entries[0], grams: -1 }] }]) {
    assert.equal(validateDraft({ ...draft, blend }).success, false);
    const restored = restoreMixture(JSON.stringify({ past: [], present: { ...draft, blend }, future: [] }));
    assert.equal(restored.status, 'restored'); if (restored.status === 'restored') { assert.equal(restored.mixingReset, true); assert.equal(restored.history.present.blend, undefined); assert.deepEqual(restored.history.present.entries, draft.entries); }
  }
  assert.equal(restoreMixture(JSON.stringify({ past: [{ ...draft, schemaVersion: 2 }], present: draft, future: [] })).status, 'futureVersion');
});
test('controller gates duplicates, cancels interruption and commits completion once with stale-ID protection', () => {
  const controller = new MixingController(), draft = recipe(); let commits = 0;
  const first = controller.accept(draft, 'automatic')!; assert.equal(controller.accept(draft, 'manual'), null);
  controller.cancel(first.id); assert.equal(commits, 0);
  const second = controller.accept(draft, 'manual')!; assert.notEqual(second.id, first.id);
  assert.equal(controller.finish(first.id, () => commits++), false); assert.equal(controller.operation?.id, second.id);
  assert.equal(controller.finish(second.id, () => commits++), true); assert.equal(controller.finish(second.id, () => commits++), false);
  assert.equal(commits, 1); assert.equal(controller.operation, null);
});
test('manual stirring requires real circular movement, handles either direction, jitter, release and teleports', () => {
  const { centerX, centerY, radiusX, radiusY } = BOWL_STIR_AREA;
  for (const direction of [-1, 1]) {
    const manual = new ManualStirrer(); manual.move(centerX + radiusX, centerY);
    for (let index = 0; index < 200; index++) manual.move(centerX + radiusX + Math.sin(index) * .2, centerY + Math.cos(index) * .2);
    assert.equal(manual.progress, 0);
    for (let index = 0; index <= 150; index++) { const angle = direction * index / 50 * TAU; manual.move(centerX + Math.cos(angle) * radiusX, centerY + Math.sin(angle) * radiusY); }
    assert.equal(manual.progress, 1); const before = manual.distance; manual.release(); manual.move(centerX - radiusX, centerY); assert.equal(manual.distance, before);
  }
  const teleport = new ManualStirrer(); teleport.move(centerX + radiusX, centerY); teleport.move(centerX - radiusX, centerY); assert.equal(teleport.progress, 0);
});
test('spoon remains in the well during stirring and follows bounded entry/exit phases', () => {
  assert.equal(mixFrame(0).phase, 'entering'); assert.equal(mixFrame(.5).phase, 'stirring'); assert.equal(mixFrame(.85).phase, 'settling'); assert.equal(mixFrame(.95).phase, 'exiting'); assert.equal(mixFrame(1).phase, 'completed');
  assert.equal(mixFrame(0).blend, 0); assert.equal(mixFrame(1).blend, 1);
  // Registered logical well bounds, before the photo renderer's coordinate transform.
  for (const grams of [.02, 25, 95, 10000]) for (let index = 0; index < 64; index++) { const pose = spoonPose(grams, .5, index / 64 * TAU); assert.ok(pose.x > 144 && pose.x < 496); assert.ok(pose.y > 87 && pose.y < 185); }
});
test('dry-only and liquid texture presets stay artistic and do not fabricate liquid gloss for spices', () => {
  const dry = ingredients.filter((item) => item.category === 'spice').slice(0, 2).map((item) => ({ ingredientId: item.id, sourceType: item.sourceType, grams: .25 }));
  assert.equal(blendTexture(dry, ingredients).dryOnly, true); assert.equal(blendTexture(dry, ingredients).dryFraction, 1);
  assert.ok(blendTexture(dry, ingredients).gloss < blendTexture(recipe().entries, ingredients).gloss);
  assert.equal(blendTexture([...dry, recipe().entries[1]!], ingredients).dryOnly, false);
});
test('large mixed histories serialize within their restore bound without trimming in-memory history', () => {
  let draft=createDraft();
  for(let index=0;index<40;index++)draft=addIngredient(draft,{ingredientId:`ingredient-${index}-${'x'.repeat(45)}`,sourceType:'supporting-ingredient',grams:1});
  draft=mixed(draft);const history={past:Array.from({length:30},()=>draft),present:draft,future:Array.from({length:30},()=>draft)};
  const value=serializeMixture(history);assert.ok(value.length<=LAB_LIMITS.storageCharacters);assert.equal(restoreMixture(value).status,'restored');assert.equal(history.past.length,30);assert.equal(history.future.length,30);
});
