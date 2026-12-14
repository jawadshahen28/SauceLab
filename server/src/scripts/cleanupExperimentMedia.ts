import {pathToFileURL} from 'node:url';
import {connectDatabase,disconnectDatabase} from '../config/database.js';
import {cleanupUnusedMedia} from '../services/experimentMedia.js';
export async function cleanup(){if(!await connectDatabase())throw new Error('Database unavailable');try{const removed=await cleanupUnusedMedia(new Date(Date.now()-24*60*60*1000));console.log(JSON.stringify({removed,retentionHours:24}));}finally{await disconnectDatabase();}}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)void cleanup().catch(()=>{console.error('Media cleanup failed; details withheld');process.exitCode=1;});
