import 'dotenv/config';
import { getEnvConfig } from '../server/config.ts';
import { getDb } from '../server/db.ts';

async function main() {
  const { databaseUrl } = getEnvConfig();
  if (!databaseUrl) {
    console.error('DATABASE_URL is not set. Provide it in the environment or AI Studio Secrets.');
    process.exit(1);
  }

  const db = getDb();
  await db.init();
  const counts = await db.getSummaryCounts();

  console.log('NeonDB schema and seed sync complete:');
  console.log(JSON.stringify(counts, null, 2));
}

main().catch((err) => {
  console.error('Database seed failed:', err instanceof Error ? err.message : 'Unknown error');
  process.exit(1);
});
