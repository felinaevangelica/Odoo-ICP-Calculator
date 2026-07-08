import { odooService } from './src/services/odooService.js';
import db, { initDb } from './src/db/database.js';

async function run() {
  initDb();
  await odooService.syncData();
  const row = db.prepare(`SELECT * FROM icp_cache WHERE analytic_account_id LIKE '%V25020100%'`).get();
  console.log(JSON.stringify(row, null, 2));
}

run();
