import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { migrateProductData } from '../services/migrateProductData.js';

const args = process.argv.slice(2);
const validArgs = args.length === 0 || args.length === 1 && (args[0] === '--dry-run' || args[0] === '--apply');
if (!validArgs) {
  console.error('Use --dry-run (default) or --apply.');
  process.exitCode = 1;
} else if (!env.MONGODB_URI) {
  console.error('MONGODB_URI is not configured. No records were changed.');
  process.exitCode = 1;
} else {
  try {
    if (!await connectDatabase()) throw new Error('Database unavailable');
    const apply = args[0] === '--apply';
    const report = await migrateProductData(apply);
    console.info(`${apply ? 'Product data migration result' : 'Product data migration preview (dry-run; no records changed)'}:\n${JSON.stringify(report, null, 2)}`);
  } catch {
    console.error('Product data migration failed. Verify the isolated test and database readiness; no records outside the ten approved product data fields are targeted.');
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
}
