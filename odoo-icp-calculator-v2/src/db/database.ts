import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const isWritable = (dir: string, file: string) => {
  const filePath = path.resolve(dir, file);
  try {
    if (fs.existsSync(filePath)) {
      fs.accessSync(filePath, fs.constants.W_OK);
    } else {
      fs.accessSync(dir, fs.constants.W_OK);
    }
    return true;
  } catch (e) {
    return false;
  }
};

const dbDir = isWritable(process.cwd(), 'icp_calculator.db') ? process.cwd() : '/tmp';
const dbPath = path.resolve(dbDir, 'icp_calculator.db');

let db: Database.Database;

function createDbConnection(): Database.Database {
  const connection = new Database(dbPath);
  connection.pragma('journal_mode = WAL');
  return connection;
}

try {
  db = createDbConnection();
  // Quick test query to verify integrity of the sqlite db
  db.prepare('PRAGMA integrity_check').get();
} catch (e: any) {
  console.error('[Database Init] SQLite Database is corrupted or failed to initialize, rebuilding:', e);
  
  try {
    const filesToDelete = [
      dbPath,
      `${dbPath}-wal`,
      `${dbPath}-shm`,
      `${dbPath}-journal`
    ];
    for (const f of filesToDelete) {
      if (fs.existsSync(f)) {
        fs.unlinkSync(f);
        console.log(`[Database Init] Deleted corrupted file: ${f}`);
      }
    }
  } catch (deleteError) {
    console.error('[Database Init] Failed to delete corrupted database files:', deleteError);
  }

  // Recreate the database
  db = createDbConnection();
}

export function initDb() {
  // Check if account_move needs to be recreated due to schema change
  try {
    const tableInfo = db.prepare("PRAGMA table_info(account_move)").all() as any[];
    if (tableInfo.length > 0) {
      const hasNewColumn = tableInfo.some(col => col.name === 'invoice_partner_display_name');
      const isCustomerInvoicedReal = tableInfo.some(col => col.name === 'x_studio_customer_invoiced' && col.type === 'REAL');
      if (!hasNewColumn || !isCustomerInvoicedReal) {
        db.exec('DROP TABLE IF EXISTS account_move;');
      }
    }
    
    // Check if hr_expense needs to be recreated
    const expTableInfo = db.prepare("PRAGMA table_info(hr_expense)").all() as any[];
    if (expTableInfo.length > 0) {
      const hasNewExpColumn = expTableInfo.some(col => col.name === 'x_studio_paid_date');
      if (!hasNewExpColumn) {
        db.exec('DROP TABLE IF EXISTS hr_expense;');
      }
    }

    // Clean up removed table
    db.exec('DROP TABLE IF EXISTS purchase_order_line;');
  } catch (e) {
    console.error("Error checking schema:", e);
  }

  try {
    const crmLeadInfo = db.prepare("PRAGMA table_info(crm_lead)").all() as any[];
    if (crmLeadInfo.length > 0 && !crmLeadInfo.some(col => col.name === 'x_studio_lead_number')) {
      db.exec('DROP TABLE crm_lead');
    }
  } catch (e) {}

  try {
    const usersInfo = db.prepare("PRAGMA table_info(users)").all() as any[];
    if (usersInfo.length > 0 && !usersInfo.some(col => col.name === 'commission_roles')) {
      db.exec("ALTER TABLE users ADD COLUMN commission_roles TEXT DEFAULT '[]'");
    }
  } catch (e) {
    console.error("Error checking users schema:", e);
  }

  // Create tables for caching Odoo data and storing local settings
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE,
      name TEXT,
      role TEXT,
      commission_roles TEXT DEFAULT '[]'
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS icp_status (
      analytic_account_id TEXT PRIMARY KEY,
      is_disbursed INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS expenses_manual (
      analytic_account_id TEXT PRIMARY KEY,
      expenses_2 REAL DEFAULT 0
    );

    -- Seed default user if empty
    INSERT OR IGNORE INTO users (email, name, role, commission_roles) VALUES ('administration', 'Administrator', 'Administrator', '[]');
    INSERT OR IGNORE INTO users (email, name, role, commission_roles) VALUES ('felina.evangelica@visiniaga.com', 'Felina Evangelica', 'Administrator', '[]');

    -- Update existing if they were seeded differently
    UPDATE users SET role = 'Administrator' WHERE email = 'felina.evangelica@visiniaga.com';
    UPDATE users SET role = 'Administrator', name = 'Administrator' WHERE email = 'administration';

    -- Odoo Raw Data Tables
    CREATE TABLE IF NOT EXISTS sale_order (
      id INTEGER PRIMARY KEY,
      name TEXT,
      create_date TEXT,
      date_order TEXT,
      analytic_account_id TEXT,
      x_studio_lead_ticket_number TEXT,
      x_studio_crm_stage TEXT,
      x_studio_crm_lead_type TEXT,
      opportunity_id TEXT,
      client_order_ref TEXT,
      x_studio_project_name TEXT,
      commitment_date TEXT,
      expected_date TEXT,
      partner_id TEXT,
      x_studio_sales_lead TEXT,
      x_studio_crm_ext_sales_lead TEXT,
      x_studio_crm_sales_support TEXT,
      user_id TEXT,
      team_id TEXT,
      payment_term_id TEXT,
      create_uid TEXT,
      x_studio_administration TEXT,
      x_studio_assigned_tim_solusi TEXT,
      x_studio_assigned_pm TEXT,
      x_studio_assigned_it_spv TEXT,
      x_studio_assigned_it_engineer TEXT,
      x_studio_assigned_procurement TEXT,
      x_studio_duration REAL,
      x_studio_duration_minutes REAL,
      write_date TEXT,
      activity_date_deadline TEXT,
      warehouse_id TEXT,
      x_studio_total_cost REAL,
      x_studio_total_cost_before_tax REAL,
      margin REAL,
      margin_percent REAL,
      x_studio_gross_profit REAL,
      x_studio_gross_profit_percentage REAL,
      x_studio_gross_profit_total REAL,
      x_studio_gross_profit_total_1 REAL,
      x_studio_gross_profit_filter REAL,
      x_studio_gross_profit_percentage_filter REAL,
      x_studio_gross_profit_total_calculated_filter REAL,
      amount_untaxed REAL,
      amount_tax REAL,
      amount_total REAL,
      state TEXT,
      invoice_status TEXT,
      x_studio_payment_method TEXT,
      x_studio_invoice_status TEXT,
      x_studio_crm_boq_checked_by TEXT,
      x_studio_crm_internal_lead TEXT,
      x_studio_crm_lead TEXT
    );

    CREATE TABLE IF NOT EXISTS purchase_order (
      id INTEGER PRIMARY KEY,
      name TEXT,
      date_order TEXT,
      state TEXT,
      partner_id TEXT,
      create_date TEXT,
      date_approve TEXT,
      x_studio_analytic TEXT,
      date_planned TEXT,
      user_id TEXT,
      activity_ids TEXT,
      amount_untaxed REAL,
      amount_total REAL,
      invoice_status TEXT,
      order_line TEXT
    );

    CREATE TABLE IF NOT EXISTS hr_expense (
      id INTEGER PRIMARY KEY,
      create_date TEXT,
      date TEXT,
      x_studio_paid_date TEXT,
      accounting_date TEXT,
      analytic_account_id TEXT,
      name TEXT,
      employee_id TEXT,
      x_studio_expense_user TEXT,
      x_studio_paid_date_by TEXT,
      tax_ids TEXT,
      untaxed_amount REAL,
      total_amount REAL,
      state TEXT,
      x_studio_expense_code_approval TEXT
    );

    CREATE TABLE IF NOT EXISTS crm_lead (
      id INTEGER PRIMARY KEY,
      create_date TEXT,
      name TEXT,
      x_studio_lead_number TEXT,
      x_studio_date_of_won TEXT,
      expected_revenue REAL,
      x_studio_expected_margin REAL,
      sale_amount_total REAL,
      user_id TEXT,
      partner_id TEXT,
      x_studio_lead_type TEXT,
      x_studio_previous_stage TEXT,
      stage_id TEXT,
      x_studio_project_select_status TEXT,
      contact_name TEXT,
      company_id TEXT,
      x_studio_sales_lead TEXT,
      x_studio_external_lead TEXT,
      x_studio_sales_support TEXT,
      team_id TEXT,
      x_studio_assign_tim_solusi TEXT,
      x_studio_assign_procurement TEXT,
      x_studio_assigned_pm TEXT,
      x_studio_assigned_it_spv TEXT,
      x_studio_assigned_team_engineer TEXT,
      x_studio_need TEXT,
      quotation_count INTEGER,
      won_status TEXT,
      x_studio_sales_payment_terms TEXT,
      x_studio_industry TEXT,
      x_studio_project_installation TEXT,
      x_studio_presales TEXT,
      x_studio_crm_internal_lead TEXT,
      x_studio_crm_lead TEXT,
      x_studio_ec_external REAL,
      x_studio_ec_internal REAL,
      x_studio_ec_crm REAL
    );

    CREATE TABLE IF NOT EXISTS account_move (
      id INTEGER PRIMARY KEY,
      create_date TEXT,
      date TEXT,
      invoice_partner_display_name TEXT,
      name TEXT,
      x_studio_so_date TEXT,
      x_studio_invoice_first_date TEXT,
      x_studio_related_crm_type TEXT,
      x_studio_analytic_account TEXT,
      x_studio_related_sales_order TEXT,
      x_studio_sales_lead TEXT,
      x_studio_crm_ext_sales_lead TEXT,
      x_studio_crm_administration TEXT,
      x_studio_crm_tim_solusi TEXT,
      x_studio_crm_project_mgmt TEXT,
      x_studio_crm_it_spv_pm TEXT,
      x_studio_crm_it_estimator TEXT,
      x_studio_crm_procurement TEXT,
      x_studio_so_gross_profit REAL,
      x_studio_total_untaxed_amount_so REAL,
      x_studio_so_total_amount REAL,
      x_studio_balance_so_total REAL,
      x_studio_so_to_inv_ages_days INTEGER,
      x_studio_so_to_inv_ages_days_filter TEXT,
      x_studio_total_invoice_percentage REAL,
      x_studio_total_invoice_percentage_filter REAL,
      x_studio_payment_date TEXT,
      x_studio_payment_date_1 TEXT,
      x_studio_payment_status TEXT,
      x_studio_payment_due_days INTEGER,
      x_x_studio_related_invoice__account_payment_count INTEGER,
      partner_id TEXT,
      invoice_date TEXT,
      invoice_date_due TEXT,
      x_studio_due_date TEXT,
      x_studio_duration_overdue_days INTEGER,
      invoice_payment_term_id TEXT,
      amount_untaxed_signed REAL,
      amount_tax_signed REAL,
      x_studio_tax_pph_invoice REAL,
      x_studio_tax_pph_amount REAL,
      amount_total_signed REAL,
      amount_residual_signed REAL,
      amount_total REAL,
      amount_residual REAL,
      state TEXT,
      x_studio_customer_invoiced REAL,
      x_studio_customer_overdue REAL,
      user_id TEXT,
      x_studio_so_payment_method TEXT,
      x_studio_payment_term_days INTEGER,
      payment_state TEXT
    );

    -- Cache table for the processed ICP Dashboard data
    CREATE TABLE IF NOT EXISTS icp_cache (
      analytic_account_id TEXT PRIMARY KEY,
      so_date TEXT,
      so_number TEXT,
      so_total_untaxed REAL,
      so_gross_profit REAL,
      so_gross_profit_percent REAL,
      po_date TEXT,
      invoice_date TEXT,
      v_code TEXT,
      invoice_number TEXT,
      customer_name TEXT,
      revenue REAL,
      cogs REAL,
      expenses REAL,
      kickback REAL,
      pph_2_percent REAL,
      gp_inv REAL,
      gp_inv_percent REAL,
      crm_ec_external TEXT,
      crm_ec_internal TEXT,
      crm_ec_crm_lead TEXT,
      top_days TEXT,
      due_date TEXT,
      payment_status TEXT,
      lead_type TEXT,
      installation TEXT,
      presales TEXT,
      crm_internal_lead TEXT,
      crm_external_lead TEXT,
      crm_lead TEXT,
      s_support_name TEXT,
      solusi_name TEXT,
      pm_name TEXT,
      it_mngr_name TEXT,
      it_spv_name TEXT,
      it_name TEXT,
      over_due_days INTEGER,
      com_percent REAL,
      month_so INTEGER,
      year_so INTEGER,
      payment_percent REAL,
      invoice_status TEXT,
      po_status TEXT,
      month_pay INTEGER,
      year_pay INTEGER,
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Seed initial users based on prompt
  const seedUsers = [
    { email: 'administration', name: 'Administrator', role: 'Administrator' },
    { email: 'ana.bela@visiniaga.com', name: 'Ana Bela', role: 'Finance' },
    { email: 'olivia.charlina@visiniaga.com', name: 'Olivia Charlina', role: 'Finance' },
    { email: 'jimmy.sundoro@visiniaga.com', name: 'Jimmy Sundoro', role: 'Sales' },
    { email: 'leon.rumambi@visiniaga.com', name: 'Leonid Julivan Rumambi', role: 'Sales' },
    { email: 'lewi@visiniaga.com', name: 'Lewi Supranata Kristianto', role: 'Administrator' },
    { email: 'fery.febriyan@visiniaga.com', name: 'Fery Febriyan Syah', role: 'Sales' },
    { email: 'christopher.soetanto@visiniaga.com', name: 'Christopher Rahadi Soetanto', role: 'Sales' },
    { email: 'septika.whermawan@visiniaga.com', name: 'Septika Wulandari Hermawan', role: 'Sales' },
    { email: 'dewi.tri@visiniaga.com', name: 'Dewi Tri Wibawati', role: 'Sales' },
    { email: 'angelique.rumambi@visiniaga.com', name: 'Angelique Natalia Rumambi', role: 'Sales' },
    { email: 'yves.santos@visiniaga.com', name: 'Yves Arcadi Cana Santos', role: 'Solusi' },
    { email: 'radika.alhakim@visiniaga.com', name: 'Radika Al Hakim', role: 'Solusi' },
    { email: 'ulfa.khairunnisa@visiniaga.com', name: 'Ulfa Khairunnisa', role: 'Solusi' },
    { email: 'abudzar.alghifari@visiniaga.com', name: 'Abudzar Alghifari', role: 'IT' },
    { email: 'afandi.ahmad@visiniaga.com', name: 'Afandi Ahmad', role: 'IT' },
    { email: 'felina.evangelica@visiniaga.com', name: 'Felina Evangelica Setiawan', role: 'Administrator' },
    { email: 'alfian.nurulhuda@visiniaga.com', name: 'Muhammad Alfian Nurul Huda', role: 'IT' },
    { email: 'novan.irawan@visiniaga.com', name: 'Novan Ardi Irawan', role: 'IT' },
    { email: 'ari.kartini@visiniaga.com', name: 'Ari Kartini', role: 'PMO' },
    { email: 'diana.safira@visiniaga.com', name: 'Diana Safira', role: 'PMO' },
    { email: 'rizki.prabowo@visiniaga.com', name: 'Rizki Romadona Prabowo', role: 'IT' },
  ];

  const insertUser = db.prepare('INSERT OR IGNORE INTO users (email, name, role) VALUES (@email, @name, @role)');
  const insertMany = db.transaction((users) => {
    for (const user of users) insertUser.run(user);
  });
  insertMany(seedUsers);

  // Default Odoo Settings
  const insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (@key, @value)');
  insertSetting.run({ key: 'odoo_url', value: 'https://odoo1uob.visiniaga.com/' });
  insertSetting.run({ key: 'odoo_db', value: 'Final6' });
  insertSetting.run({ key: 'odoo_username', value: 'odoo@visiniaga.com' });
  insertSetting.run({ key: 'odoo_password', value: 'QctPH!9tl@waqCYHJbLTO$jYs' });
  insertSetting.run({ key: 'sync_start_date', value: '2023-12-31 23:59:59' });
  insertSetting.run({ key: 'sync_end_date', value: '2030-12-31 23:59:59' });

  // Migration: If the user has the old 2021 dates, update them to the new 2023 default
  db.prepare(`
    UPDATE settings 
    SET value = '2023-12-31 23:59:59' 
    WHERE key = 'sync_start_date' AND (value = '2021-12-31 23:59:59' OR value = '2021-01-01 00:00:00')
  `).run();

  // Migration: Add new columns to purchase_order
  const columnsToAdd = [
    'create_date TEXT',
    'date_approve TEXT',
    'x_studio_analytic TEXT',
    'date_planned TEXT',
    'user_id TEXT',
    'activity_ids TEXT',
    'amount_untaxed REAL',
    'amount_total REAL',
    'invoice_status TEXT',
    'order_line TEXT'
  ];

  for (const colDef of columnsToAdd) {
    try {
      db.exec(`ALTER TABLE purchase_order ADD COLUMN ${colDef};`);
    } catch (e) {
      // Column might already exist, ignore error
    }
  }

  // Migration: Add new columns to account_move
  const amColumns = [
    'amount_total REAL',
    'amount_residual REAL'
  ];
  for (const col of amColumns) {
    try {
      db.exec(`ALTER TABLE account_move ADD COLUMN ${col};`);
    } catch (e) {}
  }

  // Migration: Re-sequence users table IDs if there are gaps (e.g., from failed inserts)
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  const maxUserId = db.prepare('SELECT MAX(id) as maxId FROM users').get() as { maxId: number | null };
  
  if (maxUserId.maxId && maxUserId.maxId > userCount.count) {
    db.transaction(() => {
      db.exec(`
        CREATE TABLE users_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          email TEXT UNIQUE,
          name TEXT,
          role TEXT
        );
        INSERT INTO users_new (email, name, role) SELECT email, name, role FROM users ORDER BY id;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
      `);
    })();
  }
}

export default db;
