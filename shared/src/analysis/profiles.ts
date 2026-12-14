import { productSwatches, proposedSupportingIngredients, illustrativeFlow } from '../labVisuals.js';
import { ingredientKey } from '../mixture.js';
import { unknownSource, type Provenance } from './provenance.js';
import { ingredientProfileSchema, PROFILE_VERSION, sensoryDimensions, type IngredientProfile, type SensoryDimension } from './types.js';

const heuristic: Provenance = { sourceType: 'heuristic', reference: 'docs/FLAVOR_ENGINE.md#provisional-profiles', verification: 'uncalibrated', profileVersion: PROFILE_VERSION, updatedAt: '2026-12-08T00:00:00.000Z', notes: 'Uncalibrated category-level culinary assumptions, not observations of these specific products. Integer scores and ±2 model intervals are provisional, not statistical.' };
const visual: Provenance = { ...heuristic, reference: 'docs/MIXING_SIMULATION.md', notes: 'Existing editorial color/flow presets from Prompt 006–008. Artistic only, not measured.' };
const unknown = unknownSource(PROFILE_VERSION);
const field = (value: number | null) => ({ value, provenance: value === null ? unknown : heuristic, uncertainty: value === null ? null : [Math.max(0, value - 2), Math.min(10, value + 2)] as [number, number] });
type Scores = [number|null,number|null,number|null,number|null,number|null,number|null];
function profile(id: string, sourceType: IngredientProfile['sourceType'], kind: IngredientProfile['kind'], scores: Scores, chili: number|null, character: IngredientProfile['pungencyCharacter']['value'], factors: Partial<Record<SensoryDimension,number>> = {}): IngredientProfile {
  const color = sourceType === 'progress-product' ? productSwatches[id] : proposedSupportingIngredients.find((item) => item.id === id)?.illustrativeColor;
  const flow = illustrativeFlow(id, sourceType);
  return ingredientProfileSchema.parse({ ingredientId: id, sourceType, version: PROFILE_VERSION, kind,
    sensory: Object.fromEntries(sensoryDimensions.map((dimension,index) => [dimension,field(scores[index]!)])),
    chiliHeat: field(chili), pungencyCharacter: { value: character, provenance: character === null ? unknown : heuristic },
    concentration: { factors: Object.fromEntries(sensoryDimensions.map((dimension) => [dimension,factors[dimension] ?? 1])), provenance: { ...heuristic, notes: 'Effective-weight factors, bounded 1–4. Default 1; dry pepper/chili heat 3, dry garlic heat 2. Heuristic, not validated potency or chemistry.' } },
    visualColor: { value: color ?? null, provenance: color ? visual : unknown }, visualFlow: { value: flow, provenance: flow ? visual : unknown },
    allergens: { value: null, provenance: unknown }
  });
}
// Order: sweetness, heat/pungency, sourness, saltiness, smokiness, creaminess.
// All numeric values (including zero) are explicit uncalibrated assumptions.
// Null means insufficient category-level evidence. No product label data is inferred.
const sauce = (id: string, scores: Scores, chili: number|null, character: IngredientProfile['pungencyCharacter']['value']) => profile(id,'progress-product','sauce',scores,chili,character);
const supporting = (id: string, kind: IngredientProfile['kind'], scores: Scores, chili: number|null, character: IngredientProfile['pungencyCharacter']['value'], factors?: Partial<Record<SensoryDimension,number>>) => profile(`proposed-${id}`,'supporting-ingredient',kind,scores,chili,character,factors);
export const defaultProfiles: readonly IngredientProfile[] = [
  sauce('mexicano',[null,5,null,null,null,null],null,'mixed'),
  sauce('barbecue',[7,1,4,4,7,1],1,'chili'),
  sauce('hot-chili',[3,8,5,4,0,0],8,'chili'),
  sauce('hot-ketchup',[7,5,6,4,0,1],5,'chili'),
  sauce('ketchup',[7,0,6,4,0,1],0,'none'),
  sauce('amba',[2,4,8,null,null,1],null,'mixed'),
  sauce('mustard',[1,6,7,4,0,2],0,'mustard'),
  sauce('thousand-island',[5,1,4,4,0,7],0,'mixed'),
  sauce('sweet-chili',[8,4,4,3,0,1],4,'chili'),
  sauce('mayonnaise',[1,0,3,3,0,9],0,'none'),
  supporting('paprika','dry-spice',[2,2,null,0,null,0],2,'chili'),
  supporting('black-pepper','dry-spice',[0,8,null,0,0,0],0,'pepper',{heat:3}),
  supporting('garlic-powder','dry-spice',[2,5,null,0,0,0],0,'garlic',{heat:2}),
  supporting('chili-flakes','dry-spice',[1,9,null,0,0,0],9,'chili',{heat:3}),
  supporting('onion-powder','dry-spice',[4,1,null,0,0,0],0,'mixed'),
  supporting('oregano','dry-spice',[null,0,null,0,null,0],0,'none'),
  supporting('honey','sweetener',[10,0,1,0,0,1],0,'none'),
  supporting('lemon-juice','acidic-liquid',[1,0,10,0,0,0],0,'none'),
  supporting('vinegar','acidic-liquid',[0,1,10,0,0,0],0,'mixed'),
  supporting('olive-oil','liquid-extra',[0,0,0,0,0,2],0,'none'),
  supporting('fresh-garlic','other',[1,7,null,0,0,0],0,'garlic'),
  supporting('water','neutral-diluent',[0,0,0,0,0,0],0,'none')
];
export const defaultProfileMap: ReadonlyMap<string,IngredientProfile> = new Map(defaultProfiles.map((profile) => [ingredientKey(profile), profile]));
