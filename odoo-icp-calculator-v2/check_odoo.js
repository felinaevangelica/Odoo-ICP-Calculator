import { OdooService } from './src/services/odooService.js';
import Database from 'better-sqlite3';

async function check() {
  const odoo = new OdooService();
  const sos = ['VMK-SO-2603-00160', 'VMK-SO-2603-00146', 'VMK-SO-2603-00140'];
  const data = await odoo.searchRead('sale.order', [['name', 'in', sos]], ['name', 'state', 'date_order', 'x_studio_assigned_tim_solusi']);
  console.log(JSON.stringify(data, null, 2));
}

check().catch(console.error);
