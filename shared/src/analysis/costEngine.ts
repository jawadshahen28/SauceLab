import { ingredientKey, gramsToUnits, totalWeightUnits, type MixtureEntry } from '../mixture.js';
import { priceRecordSchema, type PriceRecord, type AnalysisResult, type PriceInput } from './types.js';
import { MODEL_VERSION } from './types.js';

type Rational = { n: bigint; d: bigint };
const gcd = (a: bigint,b: bigint): bigint => b ? gcd(b,a%b) : a;
const simplify = ({n,d}: Rational): Rational => { const divisor = gcd(n,d); return {n:n/divisor,d:d/divisor}; };
const plus = (a: Rational,b: Rational) => simplify({n:a.n*b.d+b.n*a.d,d:a.d*b.d});
function decimal(value: string): Rational { const [whole,part=''] = value.split('.'); return simplify({n:BigInt(whole!+part),d:10n**BigInt(part.length)}); }
export function currencyDigits(currency: string) {
  if (['BIF','CLP','DJF','GNF','ISK','JPY','KMF','KRW','PYG','RWF','UGX','VND','VUV','XAF','XOF','XPF'].includes(currency)) return 0;
  return ['BHD','IQD','JOD','KWD','LYD','OMR','TND'].includes(currency) ? 3 : 2;
}
function money(value: Rational,currency: string) {
  const digits=currencyDigits(currency), factor=10n**BigInt(digits);
  const minor=(value.n*factor*2n+value.d)/(2n*value.d), whole=minor/factor;
  return digits ? `${whole}.${(minor%factor).toString().padStart(digits,'0')}` : whole.toString();
}
export const userPriceRecord = (price: PriceInput): PriceRecord => ({ ...price, provenance: { sourceType:'user-entered', reference:'local-manual-input', verification:'unverified', profileVersion:MODEL_VERSION, updatedAt:null, notes:'User-entered purchase price, not a verified manufacturer or market price.' } });
/** Exact decimal rational arithmetic; round the final currency subtotal once, half up. */
export function analyzeCost(entries: readonly MixtureEntry[], records: readonly PriceRecord[]): AnalysisResult['cost'] {
  const prices=new Map<string,PriceRecord>();
  for (const record of records) { const price=priceRecordSchema.parse(record),key=ingredientKey(price); if(prices.has(key))throw new Error('Duplicate price identity'); prices.set(key,price); }
  const groups=new Map<PriceRecord['currency'],Rational>(); const missing:string[]=[];const items:AnalysisResult['cost']['items']=[];let known=0;
  for(const entry of [...entries].sort((a,b)=>ingredientKey(a)<ingredientKey(b)?-1:ingredientKey(a)>ingredientKey(b)?1:0)) {
    const key=ingredientKey(entry),price=prices.get(key);if(!price){missing.push(key);continue;}
    const purchase=decimal(price.packagePrice),weight=BigInt(Math.round(price.packageGrams*100));
    const perGram=simplify({n:purchase.n*100n,d:purchase.d*weight});
    const cost=simplify({n:purchase.n*BigInt(gramsToUnits(entry.grams)),d:purchase.d*weight});
    groups.set(price.currency,plus(groups.get(price.currency)??{n:0n,d:1n},cost));known+=gramsToUnits(entry.grams);
    items.push({key,grams:entry.grams,packageGrams:price.packageGrams,packagePrice:price.packagePrice,currency:price.currency,costPerGram:{numerator:perGram.n.toString(),denominator:perGram.d.toString()},amount:money(cost,price.currency),provenance:price.provenance});
  }
  const subtotals=[...groups].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([currency,value])=>({currency,amount:money(value,currency)}));
  const status=!items.length?'unavailable':groups.size>1?'mixed-currencies':missing.length?'partial':'complete';
  const total=totalWeightUnits(entries);
  return {status,coverage:total?known/total:0,total:status==='complete'?subtotals[0]!:null,subtotals,missing,items};
}
