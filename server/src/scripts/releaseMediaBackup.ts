// Read-only local release backup; never publish this script's output.
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {connectDatabase,disconnectDatabase} from '../config/database.js';
import {ExperimentMediaModel} from '../models/ExperimentMedia.js';
import {ExperimentModel} from '../models/Experiment.js';
const destination=resolve('../.cache/release/private-media-backup');
try{if(!await connectDatabase())throw Error('Database unavailable');const media=await ExperimentMediaModel.find().lean().maxTimeMS(5000);const records=await ExperimentModel.find({$or:[{'web.input.videoMediaId':{$ne:null}},{'web.input.thumbnailMediaId':{$ne:null}}]}).select('experimentId web').lean().maxTimeMS(5000);await mkdir(destination,{recursive:true});await writeFile(resolve(destination,'private-media-records.json'),JSON.stringify({media,experiments:records},null,2));console.log({mediaMetadataRecords:media.length,experimentReferences:records.length,readOnly:true});}finally{await disconnectDatabase();}
