import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { UserModel } from '../models/User.js';
import { ExperimentAdminModel } from '../models/ExperimentAdmin.js';
export async function setExperimentAdmin(userId: string, grant: boolean) { z.uuid().parse(userId); const user = await UserModel.findOne({ userId, emailVerified: true }).maxTimeMS(3000); if (!user)
    throw Error('Existing verified account required'); if (grant) {
    await ExperimentAdminModel.createIndexes();
    if (!await ExperimentAdminModel.exists({ userId }))
        await ExperimentAdminModel.create({ userId, grantedAt: new Date() });
}
else
    await ExperimentAdminModel.deleteOne({ userId }); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    try {
        const [action, id, ...rest] = process.argv.slice(2);
        if (!['--grant', '--revoke'].includes(action ?? '') || !id || rest.length)
            throw Error('Use --grant or --revoke followed by an existing account UUID');
        if (!await connectDatabase())
            throw Error('Database unavailable');
        await setExperimentAdmin(id, action === '--grant');
        console.info(action === '--grant' ? 'Experiment administrator granted' : 'Experiment administrator revoked');
    }
    catch {
        console.error('Administrator command failed. Check action, account UUID, verified account and database configuration.');
        process.exitCode = 1;
    }
    finally {
        await disconnectDatabase();
    }
}
