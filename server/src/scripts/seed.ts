import { env } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { seedApprovedProducts } from '../services/seedProducts.js';

if (!env.MONGODB_URI) {
  console.error('MONGODB_URI is not configured. Set it privately in server/.env, then run npm run db:seed.');
  process.exitCode = 1;
} else {
  try {
    if (!await connectDatabase()) throw new Error('Database unavailable');
    const result = await seedApprovedProducts();
    console.info(`Product seed complete: ${result.inserted} inserted, ${result.existing} preserved, ${result.approvedCount} approved IDs present.`);
  } catch {
    console.error('Product seeding failed. Check database availability, permissions, and unique IDs. Sensitive details withheld; no deletion was performed.');
    process.exitCode = 1;
  } finally { await disconnectDatabase(); }
}
