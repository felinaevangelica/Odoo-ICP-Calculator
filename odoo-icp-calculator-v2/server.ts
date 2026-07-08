import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import db, { initDb } from './src/db/database';
import { odooService } from './src/services/odooService';
import { ICPEngine } from './src/services/icpEngine';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import path from 'path';
import fs from 'fs';
import admin from 'firebase-admin';

import { getFirestore } from 'firebase-admin/firestore';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

function handleServerFirestoreError(error: any, operationType: OperationType, path: string | null): never {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errorMessage,
    operationType,
    path,
    authInfo: {
      userId: 'server-admin',
      email: 'felina.evangelica@visiniaga.com',
      emailVerified: true,
      isAnonymous: false,
      tenantId: null,
      providerInfo: []
    }
  };
  const jsonErrorString = JSON.stringify(errInfo);
  console.error('[Firebase Admin] Handled Firestore Error:', jsonErrorString);
  throw new Error(jsonErrorString);
}

// Initialize Firebase Admin for persistent remote backup across container recycles
let adminDb: admin.firestore.Firestore | null = null;
let isFirestoreAvailable = true;

try {
  const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(firebaseConfigPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8'));
    const app = admin.initializeApp({
      projectId: firebaseConfig.projectId,
    });
    // Multi-database support - we pass the specific database ID if configured
    adminDb = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
    console.log('[Firebase Admin] Initialized successfully with database:', firebaseConfig.firestoreDatabaseId || '(default)');
  } else {
    console.warn('[Firebase Admin] firebase-applet-config.json not found. Firestore sync will be bypassed.');
    isFirestoreAvailable = false;
  }
} catch (err) {
  console.warn('[Firebase Admin] Failed to initialize (using SQLite-only fallback):', err);
  isFirestoreAvailable = false;
}

// Helper to pull Firestore back-up to our local fast SQLite cache
async function syncFirestoreToSQLite() {
  if (!adminDb || !isFirestoreAvailable) return;
  console.log('[Firebase Admin] Synchronizing Firestore remote backup to local SQLite...');
  
  // 1. Sync expenses_manual
  let expSnap;
  try {
    expSnap = await adminDb.collection('expenses_manual').get();
  } catch (err: any) {
    if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
      isFirestoreAvailable = false;
      console.info('[Firebase Admin] Optional Firestore sync is unauthorized (permission denied). Operating in local SQLite-only mode.');
      return;
    }
    console.error('[Firebase Admin] Failed to fetch expenses_manual:', err);
    return;
  }
  
  let expCount = 0;
  const stmtExp = db.prepare('INSERT OR REPLACE INTO expenses_manual (analytic_account_id, expenses_2) VALUES (?, ?)');
  db.transaction(() => {
    expSnap.forEach(doc => {
      const data = doc.data();
      if (data && doc.id) {
        const originalId = decodeURIComponent(doc.id);
        stmtExp.run(originalId, typeof data.expenses_2 === 'number' ? data.expenses_2 : parseFloat(String(data.expenses_2 || 0)));
        expCount++;
      }
    });
  })();
  console.log(`[Firebase Admin] Synced ${expCount} manual expenses from Firestore to SQLite`);

  // 2. Sync icp_status
  let statusSnap;
  try {
    statusSnap = await adminDb.collection('icp_status').get();
  } catch (err: any) {
    if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
      isFirestoreAvailable = false;
      console.info('[Firebase Admin] Optional Firestore sync is unauthorized (permission denied). Operating in local SQLite-only mode.');
      return;
    }
    console.error('[Firebase Admin] Failed to fetch icp_status:', err);
    return;
  }
  
  let statusCount = 0;
  const stmtStatus = db.prepare('INSERT OR REPLACE INTO icp_status (analytic_account_id, is_disbursed) VALUES (?, ?)');
  db.transaction(() => {
    statusSnap.forEach(doc => {
      const data = doc.data();
      if (data && doc.id) {
        const originalId = decodeURIComponent(doc.id);
        stmtStatus.run(originalId, data.is_disbursed ? 1 : 0);
        statusCount++;
      }
    });
  })();
  console.log(`[Firebase Admin] Synced ${statusCount} icp statuses from Firestore to SQLite`);

  // 3. Sync users
  let usersSnap;
  try {
    usersSnap = await adminDb.collection('users').get();
  } catch (err: any) {
    if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
      isFirestoreAvailable = false;
      console.info('[Firebase Admin] Optional Firestore sync is unauthorized (permission denied). Operating in local SQLite-only mode.');
      return;
    }
    console.error('[Firebase Admin] Failed to fetch users:', err);
    return;
  }
  
  let usersCount = 0;
  const stmtUsers = db.prepare('INSERT OR REPLACE INTO users (id, email, name, role, commission_roles) VALUES (?, ?, ?, ?, ?)');
  db.transaction(() => {
    usersSnap.forEach(doc => {
      const data = doc.data();
      if (data && data.email) {
        stmtUsers.run(doc.id, data.email, data.name || '', data.role || 'Sales', data.commission_roles || '[]');
        usersCount++;
      }
    });
  })();
  db.prepare("UPDATE users SET role = 'Administrator' WHERE email = 'felina.evangelica@visiniaga.com'").run();
  console.log(`[Firebase Admin] Synced ${usersCount} users from Firestore to SQLite`);

  // 4. Sync settings
  let settingsSnap;
  try {
    settingsSnap = await adminDb.collection('app_settings').get();
  } catch (err: any) {
    if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
      isFirestoreAvailable = false;
      console.info('[Firebase Admin] Optional Firestore sync is unauthorized (permission denied). Operating in local SQLite-only mode.');
      return;
    }
    console.error('[Firebase Admin] Failed to fetch app_settings:', err);
    return;
  }
  
  let settingsCount = 0;
  const stmtSettings = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  db.transaction(() => {
    settingsSnap.forEach(doc => {
      const data = doc.data();
      if (data && doc.id && data.value !== undefined) {
        stmtSettings.run(doc.id, data.value);
        settingsCount++;
      }
    });
  })();
  console.log(`[Firebase Admin] Synced ${settingsCount} settings from Firestore to SQLite`);
}


async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: '*' }
  });

  app.use(cors());
  app.use(express.json());

  // Initialize Database
  initDb();

  // Async pull from Firestore to local SQLite
  syncFirestoreToSQLite().catch(err => {
    console.error('[Firebase Admin] Post-boot sync failed:', err);
  });

  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });

  // --- Background Sync ---
  let isSyncing = false;
  let lastSyncTime = Date.now();
  let syncStatus = 'healthy'; // 'healthy' or 'failing'

  // Initial sync if empty
  setTimeout(async () => {
    const count = db.prepare('SELECT COUNT(*) as count FROM sale_order').get() as { count: number };
    if (count.count === 0) {
      console.log('[Auto Sync] Database empty, triggering initial sync...');
      isSyncing = true;
      try {
        await odooService.syncData();
        syncStatus = 'healthy';
      } catch (e) {
        console.error('[Auto Sync] Initial sync failed:', e);
        syncStatus = 'failing';
      } finally {
        isSyncing = false;
        lastSyncTime = Date.now();
      }
    }
  }, 2000);

  setInterval(async () => {
    if (isSyncing) return;
    try {
      const intervalSetting = db.prepare('SELECT value FROM settings WHERE key = ?').get('auto_sync_interval') as any;
      const intervalHours = parseFloat(intervalSetting?.value || '1');
      
      if (intervalHours > 0) {
        const now = Date.now();
        if (now - lastSyncTime >= intervalHours * 3600 * 1000) {
          isSyncing = true;
          console.log(`[Auto Sync] Starting scheduled sync (Interval: ${intervalHours}h)`);
          await odooService.syncData();
          lastSyncTime = Date.now();
          syncStatus = 'healthy';
          isSyncing = false;
        }
      }
    } catch (e) {
      isSyncing = false;
      syncStatus = 'failing';
      console.error("[Auto Sync] Error:", e);
    }
  }, 1000); // Check every second

  // --- API Endpoints ---

  // 1. Get Users for Dropdown
  app.get('/api/users', (req, res) => {
    const users = db.prepare('SELECT * FROM users').all();
    res.json(users);
  });

  // 1b. Add User
  app.post('/api/users', async (req, res) => {
    const { email, name, role, commission_roles } = req.body;
    try {
      const commRolesStr = JSON.stringify(commission_roles || []);
      const info = db.prepare('INSERT INTO users (email, name, role, commission_roles) VALUES (?, ?, ?, ?)').run(email, name, role, commRolesStr);
      
      if (adminDb && isFirestoreAvailable && info.lastInsertRowid) {
        try {
          await adminDb.collection('users').doc(info.lastInsertRowid.toString()).set({
            email,
            name,
            role,
            commission_roles: commRolesStr
          });
        } catch (err: any) {
          if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
            isFirestoreAvailable = false;
            console.info('[Firebase Admin] Firestore write unauthorized (permission denied). Disabled remote backup.');
          } else {
            console.error('[Firebase Admin] Error writing user to Firestore:', err);
          }
        }
      }
      
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ success: false, error: e.message });
    }
  });

  // 1c. Update User
  app.put('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    const { email, name, role, commission_roles } = req.body;
    try {
      const commRolesStr = JSON.stringify(commission_roles || []);
      db.prepare('UPDATE users SET email = ?, name = ?, role = ?, commission_roles = ? WHERE id = ?').run(email, name, role, commRolesStr, id);
      
      if (adminDb && isFirestoreAvailable) {
        try {
          await adminDb.collection('users').doc(id.toString()).set({
            email,
            name,
            role,
            commission_roles: commRolesStr
          }, { merge: true });
        } catch (err: any) {
          if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
            isFirestoreAvailable = false;
            console.info('[Firebase Admin] Firestore write unauthorized (permission denied). Disabled remote backup.');
          } else {
            console.error('[Firebase Admin] Error updating user in Firestore:', err);
          }
        }
      }
      
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ success: false, error: e.message });
    }
  });

  // 1d. Delete User
  app.delete('/api/users/:id', async (req, res) => {
    const { id } = req.params;
    try {
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
      
      if (adminDb && isFirestoreAvailable) {
        try {
          await adminDb.collection('users').doc(id.toString()).delete();
        } catch (err: any) {
          if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
            isFirestoreAvailable = false;
            console.info('[Firebase Admin] Firestore delete unauthorized (permission denied). Disabled remote backup.');
          } else {
            console.error('[Firebase Admin] Error deleting user in Firestore:', err);
          }
        }
      }
      
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ success: false, error: e.message });
    }
  });

  // 2. Get Settings
  app.get('/api/settings', (req, res) => {
    const settings = db.prepare('SELECT * FROM settings').all();
    res.json(settings);
  });

  // 2b. Get Last Sync Time
  app.get('/api/last-sync', (req, res) => {
    try {
      const setting = db.prepare('SELECT value FROM settings WHERE key = ?').get('last_sync_time') as any;
      const intervalSetting = db.prepare('SELECT value FROM settings WHERE key = ?').get('auto_sync_interval') as any;
      const intervalHours = parseFloat(intervalSetting?.value || '1');
      
      res.json({ 
        last_sync_time: setting?.value || null,
        status: syncStatus,
        is_auto_sync_enabled: intervalHours > 0
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 3. Update Settings
  app.post('/api/settings', async (req, res) => {
    const { settings } = req.body;
    const stmt = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (@key, @value)');
    const updateMany = db.transaction((settingsArray) => {
      for (const s of settingsArray) stmt.run(s);
    });
    updateMany(settings);
    
    // Save to Firestore for cross-session/reboot persistence
    if (adminDb && isFirestoreAvailable && settings && settings.length > 0) {
      try {
        const batch = adminDb.batch();
        for (const s of settings) {
          if (s.key && s.value) {
            const docRef = adminDb.collection('app_settings').doc(s.key);
            batch.set(docRef, { value: s.value }, { merge: true });
          }
        }
        await batch.commit();
      } catch (err: any) {
        if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
          isFirestoreAvailable = false;
          console.info('[Firebase Admin] Firestore write unauthorized (permission denied). Disabled remote backup.');
        } else {
          console.error('[Firebase Admin] Error writing settings to Firestore:', err);
        }
      }
    }
    
    res.json({ success: true });
  });

  // 4. Sync Odoo Data
  app.post('/api/sync', async (req, res) => {
    const result = await odooService.syncData();
    res.json(result);
  });

  // 5. Update Expenses_2
  app.post('/api/expenses2', async (req, res) => {
    const { analytic_account_id, expenses_2 } = req.body;
    const numValue = typeof expenses_2 === 'number' ? expenses_2 : parseFloat(String(expenses_2 || 0));
    
    // Save to local SQLite
    db.prepare('INSERT OR REPLACE INTO expenses_manual (analytic_account_id, expenses_2) VALUES (?, ?)').run(analytic_account_id, numValue);
    
    // Save to Firestore for cross-session/reboot persistence
    if (adminDb && isFirestoreAvailable) {
      const safeId = encodeURIComponent(analytic_account_id);
      try {
        await adminDb.collection('expenses_manual').doc(safeId).set({ expenses_2: numValue });
      } catch (err: any) {
        if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
          isFirestoreAvailable = false;
          console.info('[Firebase Admin] Firestore write unauthorized (permission denied). Disabled remote backup.');
        } else {
          console.error('[Firebase Admin] Error writing expenses_2 to Firestore:', err);
        }
      }
    }
    
    io.emit('expenses2:updated', { analytic_account_id, expenses_2: numValue });
    res.json({ success: true });
  });

  
  // 5b. Update Disbursement Status
  app.post('/api/disburse', async (req, res) => {
    const { analytic_account_id, is_disbursed } = req.body;
    const isDisbursedBool = !!is_disbursed;
    
    // Save to local SQLite
    db.prepare('INSERT OR REPLACE INTO icp_status (analytic_account_id, is_disbursed) VALUES (?, ?)').run(analytic_account_id, isDisbursedBool ? 1 : 0);
    
    // Save to Firestore for cross-session/reboot persistence
    if (adminDb && isFirestoreAvailable) {
      const safeId = encodeURIComponent(analytic_account_id);
      try {
        await adminDb.collection('icp_status').doc(safeId).set({ is_disbursed: isDisbursedBool });
      } catch (err: any) {
        if (err.message?.includes('permission') || err.message?.includes('denied') || String(err).includes('7')) {
          isFirestoreAvailable = false;
          console.info('[Firebase Admin] Firestore write unauthorized (permission denied). Disabled remote backup.');
        } else {
          console.error('[Firebase Admin] Error writing icp_status to Firestore:', err);
        }
      }
    }
    
    io.emit('disburse:updated', { analytic_account_id, is_disbursed: isDisbursedBool });
    res.json({ success: true });
  });

  // 6. Get Dashboard Data (ICP)
  app.get('/api/dashboard', async (req, res) => {
    const { email } = req.query;
    
    let user = null;
    if (email !== 'all_sales' && email !== 'all_solusi') {
      user = db.prepare('SELECT * FROM users WHERE email = ?').get(email as string) as any;
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (user.email === 'lewi@visiniaga.com') {
        user.role = 'Sales';
      }
    }

    // Apply manual expenses
    const manualExpenses = db.prepare('SELECT * FROM expenses_manual').all() as any[];
    const expMap = new Map(manualExpenses.map(e => [e.analytic_account_id, e.expenses_2]));
    const icpStatus = db.prepare('SELECT * FROM icp_status').all() as any[];
    const statusMap = new Map(icpStatus.map(s => [s.analytic_account_id, s.is_disbursed === 1]));


    const saleOrders = db.prepare(`
      SELECT 
        analytic_account_id,
        user_id as salesperson,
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
        MAX(x_studio_crm_lead) as crm_lead
      FROM sale_order
      WHERE analytic_account_id IS NOT NULL
      GROUP BY analytic_account_id, user_id
    `).all() as any[];

    const hrExpenses = db.prepare(`
      SELECT analytic_account_id, SUM(total_amount) as total_expenses
      FROM hr_expense
      WHERE analytic_account_id IS NOT NULL 
        AND (x_studio_expense_code_approval IS NULL OR x_studio_expense_code_approval = 'Undefined' OR x_studio_expense_code_approval = '')
      GROUP BY analytic_account_id
    `).all() as any[];
    const hrExpMap = new Map(hrExpenses.map(e => [e.analytic_account_id, e.total_expenses]));

    const kickbackExpenses = db.prepare(`
      SELECT analytic_account_id, SUM(total_amount) as total_kickback
      FROM hr_expense
      WHERE analytic_account_id IS NOT NULL 
        AND x_studio_expense_code_approval IS NOT NULL 
        AND x_studio_expense_code_approval != 'Undefined' 
        AND x_studio_expense_code_approval != ''
      GROUP BY analytic_account_id
    `).all() as any[];
    const kickbackMap = new Map(kickbackExpenses.map(e => [e.analytic_account_id, e.total_kickback]));

    const poData = db.prepare(`
      SELECT 
        x_studio_analytic as analytic_account_id, 
        GROUP_CONCAT(date_order, ', ') as po_date,
        GROUP_CONCAT(invoice_status, ', ') as po_invoice_statuses,
        SUM(amount_untaxed) as cogs
      FROM purchase_order
      WHERE x_studio_analytic IS NOT NULL AND state = 'done'
      GROUP BY x_studio_analytic
    `).all() as any[];
    const poMap = new Map(poData.map(p => [p.analytic_account_id, {
      date: p.po_date,
      statuses: p.po_invoice_statuses ? p.po_invoice_statuses.split(',').map((s: string) => s.trim()) : [],
      cogs: p.cogs || 0
    }]));

    const invData = db.prepare(`
      SELECT 
        x_studio_analytic_account as analytic_account_id, 
        GROUP_CONCAT(
          CASE 
            WHEN x_studio_invoice_first_date IS NOT NULL AND x_studio_invoice_first_date != '' AND x_studio_invoice_first_date != 'false'
            THEN SUBSTR(x_studio_invoice_first_date, 1, 10)
            ELSE invoice_date 
          END, ', '
        ) as invoice_date, 
        GROUP_CONCAT(name, ', ') as invoice_number,
        SUM(x_studio_tax_pph_invoice) as pph_amount,
        MAX(x_studio_payment_term_days) as top_days,
        MAX(payment_state) as payment_status,
        MAX(invoice_date_due) as due_date,
        GROUP_CONCAT(x_studio_payment_date, ', ') as payment_date,
        SUM(amount_total) as total_amount,
        SUM(amount_residual) as residual_amount,
        SUM(amount_untaxed_signed) as untaxed_amount
      FROM account_move
      WHERE x_studio_analytic_account IS NOT NULL
      GROUP BY x_studio_analytic_account
    `).all() as any[];

    // Fetch account moves ordered by date to find the first invoice's untaxed amount
    const allMoves = db.prepare(`
      SELECT 
        x_studio_analytic_account as analytic_account_id,
        amount_untaxed_signed,
        date
      FROM account_move
      WHERE x_studio_analytic_account IS NOT NULL
      ORDER BY date ASC
    `).all() as any[];
    
    const firstInvoiceMap = new Map();
    for (const move of allMoves) {
      if (!firstInvoiceMap.has(move.analytic_account_id)) {
        firstInvoiceMap.set(move.analytic_account_id, move.amount_untaxed_signed || 0);
      }
    }

    const invMap = new Map(invData.map(i => [i.analytic_account_id, { 
      date: i.invoice_date, 
      number: i.invoice_number,
      pph: i.pph_amount || 0,
      top: i.top_days !== null ? String(i.top_days) : '0',
      payment_status: i.payment_status || '-',
      due_date: i.due_date || '-',
      payment_date: i.payment_date || '-',
      total_amount: i.total_amount || 0,
      residual_amount: i.residual_amount || 0,
      untaxed_amount: i.untaxed_amount || 0,
      first_invoice_untaxed: firstInvoiceMap.get(i.analytic_account_id) || 0
    }]));

    const crmLeads = db.prepare(`SELECT * FROM crm_lead`).all() as any[];
    const crmMap = new Map(crmLeads.map(l => [l.name, l]));

    const getM2OName = (val: any) => {
      if (!val) return '-';
      if (val === 'false' || val === false) return '-';
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? (parsed[1] || '-') : (val || '-');
      } catch (e) {
        return val || '-';
      }
    };

    // Calculate total SO amount per analytic account for proportional distribution of costs
    const totalSoUntaxedMap = new Map<string, number>();
    for (const so of saleOrders) {
      const currentTotal = totalSoUntaxedMap.get(so.analytic_account_id) || 0;
      totalSoUntaxedMap.set(so.analytic_account_id, currentTotal + (so.so_total_untaxed || 0));
    }

    let mappedRows = saleOrders.map(so => {
      const invInfo = invMap.get(so.analytic_account_id) || { 
        date: '', 
        number: '', 
        pph: 0, 
        top: '0', 
        payment_status: '-', 
        due_date: '-', 
        payment_date: '-',
        total_amount: 0,
        residual_amount: 0,
        untaxed_amount: 0,
        first_invoice_untaxed: 0
      };
      const crmInfo = crmMap.get(getM2OName(so.opportunity_id)) || null;
      
      const vCodeMatch = so.analytic_account_id ? so.analytic_account_id.match(/([A-Z]\d{6,8})/) : null;
      const vCode = vCodeMatch ? vCodeMatch[1] : '';

      // Calculate overdue days based on ICP logic from Excel
      let overDueDays: any = "";
      const isAnyBlank = !so.analytic_account_id || !invInfo.date || !so.customer_name || !so.revenue || !invInfo.payment_status;
      
      if (isAnyBlank) {
        overDueDays = "";
      } else {
        try {
          const paymentDates = (invInfo.payment_date || "").split(',').map(d => d.trim()).filter(d => d && d !== 'false');
          const firstPayment = paymentDates[0];
          const secondPayment = paymentDates[1];
          const dueDate = invInfo.due_date;

          if (firstPayment === '0' || firstPayment === 'undefined' || !firstPayment || firstPayment === '-') {
            if (!secondPayment || secondPayment === 'undefined' || secondPayment === '-') {
              overDueDays = "Not Paid";
            } else {
              const d2 = new Date(secondPayment);
              const dd = new Date(dueDate);
              if (!isNaN(d2.getTime()) && !isNaN(dd.getTime())) {
                const diff = Math.ceil((d2.getTime() - dd.getTime()) / (1000 * 60 * 60 * 24));
                overDueDays = diff <= 0 ? 0 : diff;
              } else {
                overDueDays = "Cek Lagi";
              }
            }
          } else {
            const d1 = new Date(firstPayment);
            const dd = new Date(dueDate);
            if (!isNaN(d1.getTime()) && !isNaN(dd.getTime())) {
              const diff = Math.ceil((d1.getTime() - dd.getTime()) / (1000 * 60 * 60 * 24));
              overDueDays = diff <= 0 ? 0 : diff;
            } else {
              overDueDays = "Cek Lagi";
            }
          }
        } catch (e) {
          overDueDays = "Cek Lagi";
        }
      }

      // Calculate proportional share for this salesperson on this project
      const totalAnalyticSoUntaxed = totalSoUntaxedMap.get(so.analytic_account_id) || 0;
      const ratio = totalAnalyticSoUntaxed > 0 ? (so.so_total_untaxed || 0) / totalAnalyticSoUntaxed : 1;

      const poInfo = poMap.get(so.analytic_account_id) || { date: '', statuses: [], cogs: 0 };
      const proportionalCogs = (poInfo.cogs || 0) * ratio;
      const proportionalHrExpenses = (hrExpMap.get(so.analytic_account_id) || 0) * ratio;
      const proportionalExpenses2 = (expMap.get(so.analytic_account_id) || 0) * ratio;
      const proportionalKickback = (kickbackMap.get(so.analytic_account_id) || 0) * ratio;
      const proportionalPph = (invInfo.pph || 0) * ratio;

      const paymentRatio = invInfo.total_amount > 0 ? (invInfo.total_amount - invInfo.residual_amount) / invInfo.total_amount : 0;
      const paidUntaxed = invInfo.untaxed_amount * paymentRatio;
      const proportionalPaidUntaxed = paidUntaxed * ratio;

      const so_untaxed = so.so_total_untaxed || 0;
      const paymentPercent = so_untaxed > 0 ? proportionalPaidUntaxed / so_untaxed : 0;

      const gp_inv = so_untaxed - proportionalCogs - proportionalHrExpenses - proportionalExpenses2 - proportionalKickback - Math.abs(proportionalPph);
      const gp_inv_percent = so_untaxed > 0 ? gp_inv / so_untaxed : 0;

      const com_percent = 0;

      const installationVal = crmInfo ? crmInfo.x_studio_project_installation : null;
      let installationText = '-';
      if (crmInfo) {
        const val = parseFloat(String(installationVal || 0));
        installationText = val === 1.0 ? 'Instalasi' : 'Bukan Instalasi';
      }

      const mapInvoiceStatus = (status: string) => {
        switch (status) {
          case 'upselling': return 'Upselling Opportunity';
          case 'invoiced': return 'Fully Invoiced';
          case 'to invoice': return 'To Invoice';
          case 'no': return 'Nothing to Invoice';
          default: return status || '-';
        }
      };

      const getLeadTypePercent = (leadType: string) => {
        const type = (leadType || '').toLowerCase();
        if (type.includes('petra')) return 0.5;
        if (type.includes('project corporate')) return 0.5;
        if (type.includes('project')) return 1.0;
        if (type.includes('retail')) return 1.0;
        return 1.0;
      };

      let poStatus = '-';
      if (poInfo.date) {
        const allInvoiced = poInfo.statuses.length > 0 && poInfo.statuses.every((s: string) => s === 'invoiced');
        poStatus = allInvoiced ? 'Fully Billed' : 'Checked Again';
      }

      const paymentDatesRaw = (invInfo.payment_date || "").split(',').map(d => d.trim());
      let lastValidDate: Date | null = null;
      for (let i = paymentDatesRaw.length - 1; i >= 0; i--) {
        const dStr = paymentDatesRaw[i];
        if (dStr && dStr !== 'false' && dStr !== 'undefined' && dStr !== '-' && dStr !== '') {
          const d = new Date(dStr.replace(' ', 'T'));
          if (!isNaN(d.getTime())) {
            lastValidDate = d;
            break;
          }
        }
      }

      const isFullyInvoiced = mapInvoiceStatus(so.invoice_status) === 'Fully Invoiced';
      const isFullyBilled = poStatus === 'Fully Billed';
      
      let monthPay: any = '-';
      let yearPay: any = '-';

      if (!isFullyInvoiced && !isFullyBilled) {
        monthPay = 'Belum Keduanya';
        yearPay = 'Belum Keduanya';
      } else if (!isFullyInvoiced) {
        monthPay = 'Belum Fully Invoiced';
        yearPay = 'Belum Fully Invoiced';
      } else if (!isFullyBilled) {
        monthPay = 'Belum Fully Billed';
        yearPay = 'Belum Fully Billed';
      } else {
        if (lastValidDate) {
          monthPay = lastValidDate.getMonth() + 1;
          yearPay = lastValidDate.getFullYear();
        }
      }

      const salespersonName = getM2OName(so.salesperson);
      const solusiName = getM2OName(so.solusi_name);
      const soDateStr = so.so_date ? so.so_date.split(',')[0].trim() : '';
      const soDate = soDateStr ? new Date(soDateStr.replace(' ', 'T')) : new Date(0);

      const dp_percentage = so_untaxed > 0 ? ((invInfo.first_invoice_untaxed || 0) * ratio) / so_untaxed : 0;

      return {
        ...so,
        so_untaxed: so_untaxed,
        cogs: proportionalCogs,
        revenue: proportionalPaidUntaxed,
        so_gross_profit: so.so_gross_profit,
        so_gross_profit_percent: so.so_gross_profit_percent,
        expenses: proportionalHrExpenses,
        expenses_2: proportionalExpenses2,
        kickback: proportionalKickback,
        pph_2_percent: proportionalPph,
        gp_inv: gp_inv,
        gp_inv_percent: gp_inv_percent,
        dp_percentage: dp_percentage,
        over_due_days: overDueDays,
        top_days: invInfo.top,
        po_date: poInfo.date || '',
        invoice_date: invInfo.date || '-',
        v_code: vCode || '-',
        invoice_number: invInfo.number || '-',
        crm_ec_external: crmInfo ? getM2OName(crmInfo.x_studio_ec_external) : '-',
        crm_ec_internal: crmInfo ? getM2OName(crmInfo.x_studio_ec_internal) : '-',
        crm_ec_crm_lead: crmInfo ? getM2OName(crmInfo.x_studio_ec_crm) : '-',
        due_date: invInfo.due_date,
        payment_status: invInfo.payment_date, // Use payment date as requested
        installation: installationText,
        presales: crmInfo ? getM2OName(crmInfo.x_studio_presales) : '-',
        salesperson: salespersonName,
        crm_internal_lead: crmInfo ? getM2OName(crmInfo.x_studio_crm_internal_lead) : '-',
        crm_external_lead: crmInfo ? getM2OName(crmInfo.x_studio_external_lead) : '-',
        crm_lead: crmInfo ? getM2OName(crmInfo.x_studio_crm_lead) : '-',
        it_mngr_name: (crmInfo && (crmInfo.x_studio_project_installation === '1.0' || crmInfo.x_studio_project_installation === 'true' || crmInfo.x_studio_project_installation === true || crmInfo.x_studio_project_installation === 'Instalasi' || crmInfo.x_studio_project_installation === 1)) ? 'Abudzar Alghifari' : '-',
        it_spv_name: installationText === 'Instalasi' ? getM2OName(so.it_spv_name) : '-',
        it_name: installationText === 'Instalasi' ? getM2OName(so.it_name) : '-',
        com_percent: typeof com_percent === 'number' ? com_percent : 0,
        month_so: soDate.getMonth() + 1,
        year_so: soDate.getFullYear(),
        payment_percent: paymentPercent,
        po_status: poStatus,
        month_pay: monthPay,
        year_pay: yearPay,
        invoice_status: mapInvoiceStatus(so.invoice_status),
        lead_type_percent: getLeadTypePercent(so.lead_type),
        is_disbursed: statusMap.get(so.analytic_account_id) || false,
        
        // ICP Logic Checks
        cek_gp_inv_12: gp_inv_percent >= 0.12,
        so_untx_50jt: so.so_total_untaxed >= 50000000,
        so_untx_1m: so.so_total_untaxed >= 1000000000,
        
        // For YTD calculation
        _soDateObj: soDate,
        _salespersonName: salespersonName,
        _solusiName: solusiName
      };
    });

    // Calculate Levelling Sales and Solusi based on YTD GP
    mappedRows = mappedRows.map((row, index, self) => {
      const year = row.year_so;
      const salesperson = row._salespersonName;
      const solusi = row._solusiName;
      const currentDate = row._soDateObj;

      // YTD Sales GP
      const ytdSalesGP = self
        .filter(r => r._salespersonName === salesperson && r.year_so === year && r._soDateObj <= currentDate)
        .reduce((sum, r) => sum + r.gp_inv, 0);

      // YTD Solusi GP
      const ytdSolusiGP = self
        .filter(r => r._solusiName === solusi && r.year_so === year && r._soDateObj <= currentDate)
        .reduce((sum, r) => sum + r.gp_inv, 0);

      let levelling_sales = '1%';
      if (ytdSalesGP >= 1000000000) levelling_sales = '7%';
      else if (ytdSalesGP >= 500000000) levelling_sales = '3.5%';

      let levelling_solusi = '1%';
      if (ytdSolusiGP >= 2000000000) levelling_solusi = '2%';
      else if (ytdSolusiGP >= 1000000000) levelling_solusi = '1.5%';

      // Calculate %COM based on Overdue Multiplier only as requested
      const isRetail = (row.lead_type || '').toLowerCase().includes('retail');
      const isProjectBesar = (row.so_untaxed || row.revenue) >= 1000000000 && row.gp_inv >= 200000000 && row.gp_inv_percent > 0.15;
      const has50PercentDP = row.dp_percentage >= 0.5;
      const overdueMult = ICPEngine.getOverdueMultiplier(isRetail, typeof row.over_due_days === 'number' ? row.over_due_days : 999, row.top_days || '', isProjectBesar, has50PercentDP);
      
      const com_percent = overdueMult;

      return {
        ...row,
        levelling_sales,
        levelling_solusi,
        com_percent
      };
    });

    // Filter based on role
    let filteredRows = mappedRows;
    if (email === 'all_sales') {
      filteredRows = mappedRows.filter(r => r.salesperson);
    } else if (email === 'all_solusi') {
      filteredRows = mappedRows.filter(r => r.solusi_name);
    } else if (user) {
      if (user.role === 'Administrator' || user.role === 'Finance') {
        // Admins and Finance see everything
      } else {
        let commissionRoles: string[] = [];
        try {
          const parsed = JSON.parse(user.commission_roles || '[]');
          if (Array.isArray(parsed)) {
            commissionRoles = parsed;
          } else if (typeof parsed === 'string') {
            commissionRoles = [parsed];
          }
        } catch (e) {}

        filteredRows = mappedRows.filter(r => {
          let isMatch = false;
          const localName = user.name.toLowerCase().trim();
          const localFirstName = localName.split(' ')[0];

          const checkGenericMatch = (dbName: string) => {
            if (!dbName) return false;
            const odooName = dbName.toLowerCase().trim();
            if (odooName === localName) return true;
            if (localName.includes('felina') && odooName.includes('felina')) return true;
            if (localName.includes('ulfa') && odooName.includes('ulfa')) return true;
            if (localName.includes('radika') && odooName.includes('radika')) return true;
            
            const odooFirstName = odooName.split(' ')[0];
            return localFirstName === odooFirstName;
          };
          
          const checkSolusiMatch = checkGenericMatch; // Solusi can use the same generic matching

          if (user.role === 'Sales' && (r.salesperson === user.name || checkGenericMatch(r.salesperson))) isMatch = true;
          if (user.role === 'Solusi' && checkSolusiMatch(r.solusi_name)) isMatch = true;
          if ((user.role === 'IT' || user.role === 'PMO') && (
            r.it_mngr_name === user.name || checkGenericMatch(r.it_mngr_name) ||
            r.it_spv_name === user.name || checkGenericMatch(r.it_spv_name) ||
            r.it_name === user.name || checkGenericMatch(r.it_name) ||
            r.pm_name === user.name || checkGenericMatch(r.pm_name) ||
            r.s_support_name === user.name || checkGenericMatch(r.s_support_name)
          )) isMatch = true;

          // Check Commission Roles
          if (commissionRoles.includes('Sales') && (r.salesperson === user.name || checkGenericMatch(r.salesperson))) isMatch = true;
          if (commissionRoles.includes('Sales Support') && (r.s_support_name === user.name || checkGenericMatch(r.s_support_name))) isMatch = true;
          if (commissionRoles.includes('Solusi') && checkSolusiMatch(r.solusi_name)) isMatch = true;
          if (commissionRoles.includes('PMO') && (r.pm_name === user.name || checkGenericMatch(r.pm_name))) isMatch = true;
          if (commissionRoles.includes('IT Manager') && (r.it_mngr_name === user.name || checkGenericMatch(r.it_mngr_name))) isMatch = true;
          if (commissionRoles.includes('IT SPV') && (r.it_spv_name === user.name || checkGenericMatch(r.it_spv_name))) isMatch = true;
          if (commissionRoles.includes('IT Engineer') && (r.it_name === user.name || checkGenericMatch(r.it_name))) isMatch = true;

          return isMatch;
        });
      }
    }

    // Calculate ICP
    const ytdSalesGP = filteredRows.reduce((sum, r) => sum + (r.so_gross_profit || 0), 0);
    const ytdSolusiGP = filteredRows.reduce((sum, r) => sum + (r.gp_inv || 0), 0);

    const processedRows = filteredRows.map(row => {
      return ICPEngine.calculateRow(row, ytdSalesGP, ytdSolusiGP);
    });

    res.json(processedRows);
  });

  // 7. Database Viewer Endpoints
  app.get('/api/db/tables', (req, res) => {
    try {
      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
      res.json({ success: true, tables: tables.map((t: any) => t.name) });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  app.get('/api/db/data', (req, res) => {
    const { table } = req.query;
    if (!table || typeof table !== 'string') {
      return res.status(400).json({ success: false, error: 'Table name is required' });
    }
    
    try {
      // Validate table name to prevent SQL injection
      const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
      const validTables = tables.map((t: any) => t.name);
      
      if (!validTables.includes(table)) {
        return res.status(400).json({ success: false, error: 'Invalid table name' });
      }

      const data = db.prepare(`SELECT * FROM "${table}"`).all();
      res.json({ success: true, data });
    } catch (error: any) {
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
