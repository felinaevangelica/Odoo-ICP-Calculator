import Database from 'better-sqlite3';
import { ICPEngine } from './src/services/icpEngine.js';

const db = new Database('icp_calculator.db');

const saleOrders = db.prepare(`
      SELECT 
        analytic_account_id,
        MAX(opportunity_id) as opportunity_id,
        GROUP_CONCAT(date_order, ', ') as so_date,
        GROUP_CONCAT(name, ', ') as so_number,
        SUM(amount_untaxed) as so_total_untaxed,
        SUM(x_studio_gross_profit) as so_gross_profit,
        MAX(x_studio_gross_profit_percentage) as so_gross_profit_percent,
        MAX(partner_id) as customer_name,
        SUM(amount_untaxed) as revenue,
        SUM(x_studio_total_cost) as cogs,
        MAX(x_studio_crm_lead_type) as lead_type,
        MAX(x_studio_crm_sales_support) as s_support_name,
        MAX(x_studio_assigned_tim_solusi) as solusi_name,
        MAX(x_studio_assigned_pm) as pm_name,
        MAX(x_studio_assigned_it_spv) as it_mngr_name,
        MAX(x_studio_assigned_it_spv) as it_spv_name,
        MAX(x_studio_assigned_it_engineer) as it_name,
        MAX(invoice_status) as invoice_status,
        MAX(x_studio_crm_internal_lead) as crm_internal_lead,
        MAX(x_studio_crm_lead) as crm_lead,
        MAX(user_id) as salesperson
      FROM sale_order
      WHERE analytic_account_id LIKE '%V25020100%'
      GROUP BY analytic_account_id
    `).all();

const hrExpenses = db.prepare(`
      SELECT analytic_account_id, SUM(total_amount) as total_expenses
      FROM hr_expense
      WHERE analytic_account_id LIKE '%V25020100%' 
        AND (x_studio_expense_code_approval IS NULL OR x_studio_expense_code_approval = 'Undefined' OR x_studio_expense_code_approval = '')
      GROUP BY analytic_account_id
    `).all();
const hrExpMap = new Map(hrExpenses.map(e => [e.analytic_account_id, e.total_expenses]));

const kickbackExpenses = db.prepare(`
      SELECT analytic_account_id, SUM(total_amount) as total_kickback
      FROM hr_expense
      WHERE analytic_account_id LIKE '%V25020100%' 
        AND x_studio_expense_code_approval IS NOT NULL 
        AND x_studio_expense_code_approval != 'Undefined' 
        AND x_studio_expense_code_approval != ''
      GROUP BY analytic_account_id
    `).all();
const kickbackMap = new Map(kickbackExpenses.map(e => [e.analytic_account_id, e.total_kickback]));

const invData = db.prepare(`
      SELECT 
        x_studio_analytic_account as analytic_account_id, 
        GROUP_CONCAT(invoice_date, ', ') as invoice_date, 
        GROUP_CONCAT(name, ', ') as invoice_number,
        SUM(x_studio_tax_pph_invoice) as pph_amount,
        MAX(x_studio_payment_term_days) as top_days,
        MAX(payment_state) as payment_status,
        MAX(invoice_date_due) as due_date,
        MAX(x_studio_duration_overdue_days) as over_due_days,
        SUM(amount_total) as total_invoice_amount
      FROM account_move
      WHERE x_studio_analytic_account LIKE '%V25020100%' AND state = 'posted'
      GROUP BY x_studio_analytic_account
    `).all();
const invMap = new Map(invData.map(i => [i.analytic_account_id, i]));

const manualExpenses = db.prepare("SELECT * FROM expenses_manual WHERE analytic_account_id LIKE '%V25020100%'").all();
const expMap = new Map(manualExpenses.map(e => [e.analytic_account_id, e.expenses_2]));

const row = saleOrders[0];
const inv = invMap.get(row.analytic_account_id) || {};

const combinedRow = {
  ...row,
  expenses: hrExpMap.get(row.analytic_account_id) || 0,
  kickback: kickbackMap.get(row.analytic_account_id) || 0,
  expenses_2: expMap.get(row.analytic_account_id) || 0,
  pph_2_percent: inv.pph_amount || 0,
  invoice_date: inv.invoice_date || '-',
  invoice_number: inv.invoice_number || '-',
  top_days: inv.top_days !== undefined ? String(inv.top_days) : '-',
  due_date: inv.due_date || '-',
  payment_status: inv.payment_status || '-',
  over_due_days: inv.over_due_days || 0,
};

const calculated = ICPEngine.calculateRow(combinedRow, 0, 0); // Assuming YTD is 0 for simplicity, or maybe it's not 0?

console.log(JSON.stringify(calculated, null, 2));
