import {readFile} from 'node:fs/promises';
import {storeInputSchema,stableId} from '@saucelab/shared';
import {env} from '../config/env.js';
import {connectDatabase,disconnectDatabase} from '../config/database.js';
import {StoreModel} from '../models/Store.js';
if(!env.MONGODB_URI)throw Error('MONGODB_URI is required');
const input=JSON.parse(await readFile(new URL('../data/progress-stores.json',import.meta.url),'utf8')) as unknown[];
const rows=input.map(value=>{if(!value||typeof value!=='object'||!('id'in value))throw Error('Invalid store source');const {id,...data}=value;return {id:stableId.parse(id),...storeInputSchema.parse(data),version:1};});
try{if(!await connectDatabase())throw Error('Database unavailable');const existing=await StoreModel.find({id:{$in:rows.map(r=>r.id)}}).select('id').lean();const known=new Set(existing.map(r=>r.id)),missing=rows.filter(r=>!known.has(r.id));console.log({mode:process.argv.includes('--apply')?'insert-only':'dry-run',supplied:rows.length,existing:known.size,wouldInsert:missing.length});if(process.argv.includes('--apply')){await StoreModel.createIndexes();for(const row of missing)await StoreModel.create(row);console.log({inserted:missing.length,preservedExisting:known.size});}}finally{await disconnectDatabase();}
