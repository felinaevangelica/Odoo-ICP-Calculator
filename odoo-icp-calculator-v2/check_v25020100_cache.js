import Database from 'better-sqlite3';

const db = new Database('icp_calculator.db');
const row = db.prepare(`SELECT * FROM icp_cache WHERE analytic_account_id LIKE '%V25020100%'`).get();
console.log(JSON.stringify(row, null, 2));
