import Database from 'better-sqlite3';

const db = new Database('icp_calculator.db');
const sos = ['VMK-SO-2603-00160', 'VMK-SO-2603-00146', 'VMK-SO-2603-00140'];
const placeholders = sos.map(() => '?').join(',');
const rows = db.prepare(`SELECT name, date_order, x_studio_assigned_tim_solusi, state FROM sale_order WHERE name IN (${placeholders})`).all(...sos);
console.log(JSON.stringify(rows, null, 2));
