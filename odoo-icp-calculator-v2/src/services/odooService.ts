import db from '../db/database';

export class OdooService {
  private getSettings() {
    const settings = db.prepare('SELECT key, value FROM settings').all() as {key: string, value: string}[];
    const config: Record<string, string> = {};
    settings.forEach(s => config[s.key] = s.value);
    return config;
  }

  private getBaseUrl(config: any) {
    let urlString = process.env.ODOO_URL || config.odoo_url || 'https://136-16-219-35-visiniagausercontent.visiniaga.com';
    if (!urlString.startsWith('http://') && !urlString.startsWith('https://')) {
      urlString = 'https://' + urlString;
    }
    return urlString.replace(/\/$/, '');
  }

  private log(message: string, ...args: any[]) {
    console.log(`[${new Date().toISOString()}] [OdooService] ${message}`, ...args);
  }

  private error(message: string, ...args: any[]) {
    console.error(`[${new Date().toISOString()}] [OdooService] ERROR: ${message}`, ...args);
  }

  private getHeaders(config: any, cookie?: string) {
    const baseUrl = this.getBaseUrl(config);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Origin': baseUrl,
      'Referer': `${baseUrl}/web`,
    };

    const cfClientId = process.env.CF_CLIENT_ID || config.cf_client_id;
    const cfClientSecret = process.env.CF_CLIENT_SECRET || config.cf_client_secret;

    if (cfClientId && cfClientSecret) {
      // Cloudflare Access Service Token headers
      headers['CF-Access-Client-Id'] = cfClientId;
      headers['CF-Access-Client-Secret'] = cfClientSecret;
    }

    if (cookie) {
      headers['Cookie'] = cookie;
    }

    return headers;
  }

  async authenticate(): Promise<{ uid: number, cookie: string } | null> {
    const config = this.getSettings();
    const baseUrl = this.getBaseUrl(config);
    const dbName = process.env.ODOO_DB || config.odoo_db;
    const username = process.env.ODOO_USERNAME || config.odoo_username;
    const password = process.env.ODOO_PASSWORD || config.odoo_password;

    const payload = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        db: dbName,
        login: username,
        password: password
      },
      id: Math.floor(Math.random() * 1000000)
    };

    const headers = this.getHeaders(config);
    this.log(`Authenticating to ${baseUrl}/web/session/authenticate`);
    this.log(`Headers sent:`, Object.keys(headers));
    if (headers['CF-Access-Client-Id']) {
      this.log(`CF-Access-Client-Id is present (starts with: ${headers['CF-Access-Client-Id'].substring(0, 5)}...)`);
    } else {
      this.log(`WARNING: CF-Access-Client-Id is MISSING!`);
    }

    const response = await fetch(`${baseUrl}/web/session/authenticate`, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();
    let data;
    
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      this.error('Failed to parse JSON. Raw response:', responseText.substring(0, 500) + '...');
      this.error(`Response Headers:`, Object.fromEntries(response.headers.entries()));
      throw new Error(`Server returned HTML instead of JSON (Status ${response.status}). This usually means Cloudflare blocked the request or Odoo redirected to a login page. Response snippet: ${responseText.substring(0, 100)}`);
    }

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status} ${response.statusText} - ${JSON.stringify(data)}`);
    }

    if (data.error) {
      throw new Error(data.error.data?.message || data.error.message || 'Authentication failed');
    }

    const uid = data.result?.uid;
    if (!uid) {
      return null;
    }

    // Extract session_id cookie for subsequent requests
    const setCookieHeader = response.headers.get('set-cookie');
    let cookie = '';
    if (setCookieHeader) {
      const match = setCookieHeader.match(/session_id=([^;]+)/);
      if (match) {
        cookie = `session_id=${match[1]}`;
      }
    }

    return { uid, cookie };
  }

  async searchRead(model: string, domain: any[], fields: string[], limit: number = 0): Promise<any[]> {
    const auth = await this.authenticate();
    if (!auth || !auth.uid) throw new Error('Authentication failed');

    const config = this.getSettings();
    const baseUrl = this.getBaseUrl(config);

    const payload: any = {
      jsonrpc: "2.0",
      method: "call",
      params: {
        model: model,
        domain: domain,
        fields: fields,
        limit: limit === 0 ? false : limit // false or 0 in Odoo means no limit
      },
      id: Math.floor(Math.random() * 1000000)
    };

    const response = await fetch(`${baseUrl}/web/dataset/search_read`, {
      method: 'POST',
      headers: this.getHeaders(config, auth.cookie),
      body: JSON.stringify(payload)
    });

    const responseText = await response.text();
    let data;
    
    try {
      data = JSON.parse(responseText);
    } catch (e) {
      this.error('Failed to parse JSON. Raw response:', responseText.substring(0, 500) + '...');
      throw new Error(`Server returned HTML instead of JSON (Status ${response.status}). Response snippet: ${responseText.substring(0, 100)}`);
    }

    if (!response.ok) {
      throw new Error(`HTTP Error: ${response.status} ${response.statusText} - ${JSON.stringify(data)}`);
    }

    if (data.error) {
      throw new Error(data.error.data?.message || data.error.message || 'Search/Read failed');
    }

    return data.result?.records || [];
  }

  // This method will be used by the background sync job
  async syncData() {
    try {
      this.log('Starting Odoo Sync (JSON-RPC)...');
      let connected = false;
      
      try {
        const auth = await this.authenticate();
        this.log('Authenticated with UID:', auth?.uid);
        if (auth && auth.uid) {
          connected = true;
          
          // Get date filters from settings
          const startDate = (db.prepare('SELECT value FROM settings WHERE key = ?').get('sync_start_date') as any)?.value || '2023-12-31 23:59:59';
          const endDate = (db.prepare('SELECT value FROM settings WHERE key = ?').get('sync_end_date') as any)?.value || '2030-12-31 23:59:59';
          
          // 1. Sync Sale Orders
          try {
            this.log('Syncing sale.order...');
            
            this.log(`Syncing SO with state='done' from ${startDate} to ${endDate}`);

            // DEBUG: Print all available states in this date range to help diagnose missing data
            try {
              const debugFilter = [
                '&', 
                ['date_order', '>=', startDate], 
                ['date_order', '<=', endDate]
              ];
              const debugData = await this.searchRead('sale.order', debugFilter, ['state']);
              const stateCounts = debugData.reduce((acc: any, curr: any) => {
                acc[curr.state] = (acc[curr.state] || 0) + 1;
                return acc;
              }, {});
              this.log(`DEBUG - Total SOs in range: ${debugData.length}. States breakdown: ${JSON.stringify(stateCounts)}`);
            } catch (e: any) {
              this.log(`DEBUG - Failed to fetch state counts: ${e.message}`);
            }

            const soFields = [
              'create_date', 'date_order', 'name', 'analytic_account_id', 'x_studio_lead_ticket_number', 
              'x_studio_crm_stage', 'x_studio_crm_lead_type', 'opportunity_id', 'client_order_ref', 
              'x_studio_project_name', 'commitment_date', 'expected_date', 'partner_id', 
              'x_studio_sales_lead', 'x_studio_crm_ext_sales_lead', 'x_studio_crm_sales_support', 
              'user_id', 'team_id', 'payment_term_id', 'create_uid', 'x_studio_administration', 
              'x_studio_assigned_tim_solusi', 'x_studio_assigned_pm', 'x_studio_assigned_it_spv', 
              'x_studio_assigned_it_engineer', 'x_studio_assigned_procurement', 'x_studio_duration', 
              'x_studio_duration_minutes', 'write_date', 'activity_date_deadline', 'warehouse_id', 
              'x_studio_total_cost', 'x_studio_total_cost_before_tax', 'margin', 'margin_percent', 
              'x_studio_gross_profit', 'x_studio_gross_profit_percentage', 'x_studio_gross_profit_total', 
              'x_studio_gross_profit_total_1', 'x_studio_gross_profit_filter', 
              'x_studio_gross_profit_percentage_filter', 'x_studio_gross_profit_total_calculated_filter', 
              'amount_untaxed', 'amount_tax', 'amount_total', 'state', 'invoice_status', 
              'x_studio_payment_method', 'x_studio_invoice_status', 'x_studio_crm_boq_checked_by', 
              'x_studio_crm_internal_lead', 'x_studio_crm_lead'
            ];

            const soFilter = [
              '&', 
              ['state', 'in', ['sale', 'done']], 
              '&', 
              ['date_order', '>=', startDate], 
              ['date_order', '<=', endDate]
            ];

            const soData = await this.searchRead('sale.order', soFilter, soFields);
            this.log(`Found ${soData.length} sale orders in Odoo matching criteria`);

            if (soData.length === 0) {
              this.log('No data found in Odoo. Please check if there are SOs with state="sale" or "done" in the selected date range.');
            }

            const insertSO = db.prepare(`
              INSERT OR REPLACE INTO sale_order (
                id, name, create_date, date_order, analytic_account_id, x_studio_lead_ticket_number, 
                x_studio_crm_stage, x_studio_crm_lead_type, opportunity_id, client_order_ref, 
                x_studio_project_name, commitment_date, expected_date, partner_id, 
                x_studio_sales_lead, x_studio_crm_ext_sales_lead, x_studio_crm_sales_support, 
                user_id, team_id, payment_term_id, create_uid, x_studio_administration, 
                x_studio_assigned_tim_solusi, x_studio_assigned_pm, x_studio_assigned_it_spv, 
                x_studio_assigned_it_engineer, x_studio_assigned_procurement, x_studio_duration, 
                x_studio_duration_minutes, write_date, activity_date_deadline, warehouse_id, 
                x_studio_total_cost, x_studio_total_cost_before_tax, margin, margin_percent, 
                x_studio_gross_profit, x_studio_gross_profit_percentage, x_studio_gross_profit_total, 
                x_studio_gross_profit_total_1, x_studio_gross_profit_filter, 
                x_studio_gross_profit_percentage_filter, x_studio_gross_profit_total_calculated_filter, 
                amount_untaxed, amount_tax, amount_total, state, invoice_status, 
                x_studio_payment_method, x_studio_invoice_status, x_studio_crm_boq_checked_by, 
                x_studio_crm_internal_lead, x_studio_crm_lead
              )
              VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 
                ?, ?, ?
              )
            `);

            db.transaction(() => {
              const localIds = db.prepare('SELECT id FROM sale_order WHERE date_order >= ? AND date_order <= ?').all(startDate, endDate) as {id: number}[];
              const fetchedIds = new Set(soData.map((so: any) => so.id));
              const idsToDelete = localIds.filter(row => !fetchedIds.has(row.id)).map(row => row.id);
              
              if (idsToDelete.length > 0) {
                const deleteStmt = db.prepare('DELETE FROM sale_order WHERE id = ?');
                for (const id of idsToDelete) {
                  deleteStmt.run(id);
                }
                this.log(`Deleted ${idsToDelete.length} sale_order records that were removed from Odoo.`);
              }

              for (const so of soData) {
                // Helper to handle Many2one fields (returns [id, name] or false)
                const m2o = (val: any) => (Array.isArray(val) ? val[0] : (val || null));
                const m2oText = (val: any) => (Array.isArray(val) ? val[1] : (val || null));
                
                // Helper to safely stringify any complex objects/arrays to prevent SQLite binding errors
                const safeBind = (val: any) => {
                  if (val === null || val === undefined || val === false) return null;
                  if (typeof val === 'object') return JSON.stringify(val);
                  return val;
                };

                insertSO.run(
                  so.id, 
                  safeBind(so.name), 
                  safeBind(so.create_date), 
                  safeBind(so.date_order), 
                  m2oText(so.analytic_account_id),
                  safeBind(so.x_studio_lead_ticket_number),
                  m2oText(so.x_studio_crm_stage),
                  safeBind(so.x_studio_crm_lead_type),
                  m2oText(so.opportunity_id),
                  safeBind(so.client_order_ref),
                  safeBind(so.x_studio_project_name),
                  safeBind(so.commitment_date),
                  safeBind(so.expected_date),
                  m2oText(so.partner_id),
                  m2oText(so.x_studio_sales_lead),
                  m2oText(so.x_studio_crm_ext_sales_lead),
                  m2oText(so.x_studio_crm_sales_support),
                  m2oText(so.user_id),
                  m2oText(so.team_id),
                  m2oText(so.payment_term_id),
                  m2oText(so.create_uid),
                  m2oText(so.x_studio_administration),
                  m2oText(so.x_studio_assigned_tim_solusi),
                  m2oText(so.x_studio_assigned_pm),
                  m2oText(so.x_studio_assigned_it_spv),
                  m2oText(so.x_studio_assigned_it_engineer),
                  m2oText(so.x_studio_assigned_procurement),
                  safeBind(so.x_studio_duration),
                  safeBind(so.x_studio_duration_minutes),
                  safeBind(so.write_date),
                  safeBind(so.activity_date_deadline),
                  m2oText(so.warehouse_id),
                  safeBind(so.x_studio_total_cost),
                  safeBind(so.x_studio_total_cost_before_tax),
                  safeBind(so.margin),
                  safeBind(so.margin_percent),
                  safeBind(so.x_studio_gross_profit),
                  safeBind(so.x_studio_gross_profit_percentage),
                  safeBind(so.x_studio_gross_profit_total),
                  safeBind(so.x_studio_gross_profit_total_1),
                  safeBind(so.x_studio_gross_profit_filter),
                  safeBind(so.x_studio_gross_profit_percentage_filter),
                  safeBind(so.x_studio_gross_profit_total_calculated_filter),
                  safeBind(so.amount_untaxed),
                  safeBind(so.amount_tax),
                  safeBind(so.amount_total),
                  safeBind(so.state),
                  safeBind(so.invoice_status),
                  safeBind(so.x_studio_payment_method),
                  safeBind(so.x_studio_invoice_status),
                  m2oText(so.x_studio_crm_boq_checked_by),
                  safeBind(so.x_studio_crm_internal_lead),
                  safeBind(so.x_studio_crm_lead)
                );
              }
            })();
            this.log(`Successfully inserted ${soData.length} records into local database`);
          } catch (err: any) {
            this.error('Failed to sync sale.order:', err.message);
          }

          // 2. Sync Purchase Orders
          try {
            this.log('Syncing purchase.order...');
            const poFilter = [
              '&',
              ['state', 'in', ['purchase', 'done']],
              '&',
              ['create_date', '>=', startDate],
              ['create_date', '<=', endDate]
            ];
            const poFields = [
              'name', 'date_order', 'state', 'partner_id',
              'create_date', 'date_approve', 'x_studio_analytic',
              'date_planned', 'user_id', 'activity_ids',
              'amount_untaxed', 'amount_total', 'invoice_status', 'order_line'
            ];
            const poData = await this.searchRead('purchase.order', poFilter, poFields);
            this.log(`Fetched ${poData.length} purchase orders`);

            const insertPO = db.prepare(`
              INSERT OR REPLACE INTO purchase_order (
                id, name, date_order, state, partner_id,
                create_date, date_approve, x_studio_analytic,
                date_planned, user_id, activity_ids,
                amount_untaxed, amount_total, invoice_status, order_line
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            db.transaction(() => {
              const localIds = db.prepare('SELECT id FROM purchase_order WHERE create_date >= ? AND create_date <= ?').all(startDate, endDate) as {id: number}[];
              const fetchedIds = new Set(poData.map((po: any) => po.id));
              const idsToDelete = localIds.filter(row => !fetchedIds.has(row.id)).map(row => row.id);
              
              if (idsToDelete.length > 0) {
                const deleteStmt = db.prepare('DELETE FROM purchase_order WHERE id = ?');
                for (const id of idsToDelete) {
                  deleteStmt.run(id);
                }
                this.log(`Deleted ${idsToDelete.length} purchase_order records that were removed from Odoo.`);
              }

              for (const po of poData) {
                const safeBind = (val: any) => {
                  if (val === null || val === undefined || val === false) return null;
                  if (typeof val === 'object') return JSON.stringify(val);
                  return val;
                };
                const m2oText = (val: any) => (Array.isArray(val) ? val[1] : (val || null));
                insertPO.run(
                  po.id, 
                  safeBind(po.name), 
                  safeBind(po.date_order), 
                  safeBind(po.state), 
                  m2oText(po.partner_id),
                  safeBind(po.create_date),
                  safeBind(po.date_approve),
                  m2oText(po.x_studio_analytic),
                  safeBind(po.date_planned),
                  m2oText(po.user_id),
                  safeBind(po.activity_ids),
                  safeBind(po.amount_untaxed),
                  safeBind(po.amount_total),
                  safeBind(po.invoice_status),
                  safeBind(po.order_line)
                );
              }
            })();
          } catch (err: any) {
            this.error('Failed to sync purchase.order:', err.message);
          }

          // 4. Sync Expenses
          try {
            this.log('Syncing hr.expense...');
            const expFilter = [
              '&',
              ['date', '>=', startDate],
              ['date', '<=', endDate]
            ];
            const expFields = [
              'create_date', 'date', 'x_studio_paid_date', 'accounting_date',
              'analytic_account_id', 'name', 'employee_id', 'x_studio_expense_user',
              'x_studio_paid_date_by', 'tax_ids', 'untaxed_amount', 'total_amount',
              'state', 'x_studio_expense_code_approval'
            ];
            const expData = await this.searchRead('hr.expense', expFilter, expFields);
            this.log(`Fetched ${expData.length} expenses`);

            // Fetch tax names
            const allTaxIds = new Set<number>();
            for (const exp of expData) {
              if (Array.isArray(exp.tax_ids)) {
                for (const id of exp.tax_ids) allTaxIds.add(id);
              }
            }
            const taxMap = new Map<number, string>();
            if (allTaxIds.size > 0) {
              const taxData = await this.searchRead('account.tax', [['id', 'in', Array.from(allTaxIds)]], ['name']);
              for (const tax of taxData) {
                taxMap.set(tax.id, tax.name);
              }
            }

            const insertExp = db.prepare(`
              INSERT OR REPLACE INTO hr_expense (
                id, create_date, date, x_studio_paid_date, accounting_date,
                analytic_account_id, name, employee_id, x_studio_expense_user,
                x_studio_paid_date_by, tax_ids, untaxed_amount, total_amount,
                state, x_studio_expense_code_approval
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            db.transaction(() => {
              const localIds = db.prepare('SELECT id FROM hr_expense WHERE date >= ? AND date <= ?').all(startDate, endDate) as {id: number}[];
              const fetchedIds = new Set(expData.map((exp: any) => exp.id));
              const idsToDelete = localIds.filter(row => !fetchedIds.has(row.id)).map(row => row.id);
              
              if (idsToDelete.length > 0) {
                const deleteStmt = db.prepare('DELETE FROM hr_expense WHERE id = ?');
                for (const id of idsToDelete) {
                  deleteStmt.run(id);
                }
                this.log(`Deleted ${idsToDelete.length} hr_expense records that were removed from Odoo.`);
              }

              for (const exp of expData) {
                const safeVal = (val: any) => {
                  if (val === false) return null;
                  if (val === true) return 1;
                  if (Array.isArray(val)) return JSON.stringify(val);
                  return val;
                };
                const m2oText = (val: any) => (Array.isArray(val) ? val[1] : (val === false ? null : (val || null)));
                
                let taxNames = null;
                if (Array.isArray(exp.tax_ids) && exp.tax_ids.length > 0) {
                  taxNames = exp.tax_ids.map((id: number) => taxMap.get(id) || String(id)).join(', ');
                }

                insertExp.run(
                  exp.id, 
                  safeVal(exp.create_date),
                  safeVal(exp.date),
                  safeVal(exp.x_studio_paid_date),
                  safeVal(exp.accounting_date),
                  m2oText(exp.analytic_account_id),
                  safeVal(exp.name),
                  m2oText(exp.employee_id),
                  m2oText(exp.x_studio_expense_user),
                  m2oText(exp.x_studio_paid_date_by),
                  taxNames,
                  safeVal(exp.untaxed_amount),
                  safeVal(exp.total_amount),
                  safeVal(exp.state),
                  m2oText(exp.x_studio_expense_code_approval)
                );
              }
            })();
          } catch (err: any) {
            this.error('Failed to sync hr.expense:', err.message);
          }

          // 5. Sync CRM Leads
          try {
            this.log('Syncing crm.lead...');
            const leadFilter = [
              '&',
              ['create_date', '>=', startDate],
              ['create_date', '<=', endDate]
            ];
            const leadFields = [
              'create_date', 'name', 'x_studio_lead_number', 'x_studio_date_of_won',
              'expected_revenue', 'x_studio_expected_margin', 'sale_amount_total',
              'user_id', 'partner_id', 'x_studio_lead_type', 'x_studio_previous_stage',
              'stage_id', 'x_studio_project_select_status', 'contact_name', 'company_id',
              'x_studio_sales_lead', 'x_studio_external_lead', 'x_studio_sales_support',
              'team_id', 'x_studio_assign_tim_solusi', 'x_studio_assign_procurement',
              'x_studio_assigned_pm', 'x_studio_assigned_it_spv', 'x_studio_assigned_team_engineer',
              'x_studio_need', 'quotation_count', 'won_status', 'x_studio_sales_payment_terms',
              'x_studio_industry', 'x_studio_project_installation', 'x_studio_presales',
              'x_studio_crm_internal_lead', 'x_studio_crm_lead',
              'x_studio_ec_external', 'x_studio_ec_internal', 'x_studio_ec_crm'
            ];
            const leadData = await this.searchRead('crm.lead', leadFilter, leadFields);
            this.log(`Fetched ${leadData.length} CRM leads`);
            const insertLead = db.prepare(`
              INSERT OR REPLACE INTO crm_lead (
                id, create_date, name, x_studio_lead_number, x_studio_date_of_won,
                expected_revenue, x_studio_expected_margin, sale_amount_total,
                user_id, partner_id, x_studio_lead_type, x_studio_previous_stage,
                stage_id, x_studio_project_select_status, contact_name, company_id,
                x_studio_sales_lead, x_studio_external_lead, x_studio_sales_support,
                team_id, x_studio_assign_tim_solusi, x_studio_assign_procurement,
                x_studio_assigned_pm, x_studio_assigned_it_spv, x_studio_assigned_team_engineer,
                x_studio_need, quotation_count, won_status, x_studio_sales_payment_terms,
                x_studio_industry, x_studio_project_installation, x_studio_presales,
                x_studio_crm_internal_lead, x_studio_crm_lead,
                x_studio_ec_external, x_studio_ec_internal, x_studio_ec_crm
              )
              VALUES (
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
              )
            `);
            db.transaction(() => {
              const localIds = db.prepare('SELECT id FROM crm_lead WHERE create_date >= ? AND create_date <= ?').all(startDate, endDate) as {id: number}[];
              const fetchedIds = new Set(leadData.map((lead: any) => lead.id));
              const idsToDelete = localIds.filter(row => !fetchedIds.has(row.id)).map(row => row.id);
              
              if (idsToDelete.length > 0) {
                const deleteStmt = db.prepare('DELETE FROM crm_lead WHERE id = ?');
                for (const id of idsToDelete) {
                  deleteStmt.run(id);
                }
                this.log(`Deleted ${idsToDelete.length} crm_lead records that were removed from Odoo.`);
              }

              for (const lead of leadData) {
                const safeVal = (val: any) => {
                  if (val === false) return null;
                  if (val === true) return 1;
                  if (Array.isArray(val)) return JSON.stringify(val);
                  return val;
                };
                const m2oText = (val: any) => (Array.isArray(val) ? val[1] : (val === false ? null : (val || null)));
                insertLead.run(
                  lead.id, 
                  safeVal(lead.create_date),
                  safeVal(lead.name),
                  safeVal(lead.x_studio_lead_number),
                  safeVal(lead.x_studio_date_of_won),
                  safeVal(lead.expected_revenue),
                  safeVal(lead.x_studio_expected_margin),
                  safeVal(lead.sale_amount_total),
                  m2oText(lead.user_id),
                  m2oText(lead.partner_id),
                  safeVal(lead.x_studio_lead_type),
                  m2oText(lead.x_studio_previous_stage),
                  m2oText(lead.stage_id),
                  safeVal(lead.x_studio_project_select_status),
                  safeVal(lead.contact_name),
                  m2oText(lead.company_id),
                  m2oText(lead.x_studio_sales_lead),
                  m2oText(lead.x_studio_external_lead),
                  m2oText(lead.x_studio_sales_support),
                  m2oText(lead.team_id),
                  m2oText(lead.x_studio_assign_tim_solusi),
                  m2oText(lead.x_studio_assign_procurement),
                  m2oText(lead.x_studio_assigned_pm),
                  m2oText(lead.x_studio_assigned_it_spv),
                  m2oText(lead.x_studio_assigned_team_engineer),
                  safeVal(lead.x_studio_need),
                  safeVal(lead.quotation_count),
                  safeVal(lead.won_status),
                  m2oText(lead.x_studio_sales_payment_terms),
                  m2oText(lead.x_studio_industry),
                  safeVal(lead.x_studio_project_installation),
                  m2oText(lead.x_studio_presales),
                  m2oText(lead.x_studio_crm_internal_lead),
                  m2oText(lead.x_studio_crm_lead),
                  safeVal(lead.x_studio_ec_external),
                  safeVal(lead.x_studio_ec_internal),
                  safeVal(lead.x_studio_ec_crm)
                );
              }
            })();
          } catch (err: any) {
            this.error('Failed to sync crm.lead:', err.message);
          }

          // 6. Sync Invoices (account.move)
          try {
            this.log('Syncing account.move...');
            const moveFilter = [
              '&',
              ['move_type', 'in', ['out_invoice', 'out_refund']],
              '&',
              ['create_date', '>=', startDate],
              ['create_date', '<=', endDate]
            ];
            const moveFields = [
              'create_date', 'date', 'invoice_partner_display_name', 'name', 'x_studio_so_date', 'x_studio_invoice_first_date', 
              'x_studio_related_crm_type', 'x_studio_analytic_account', 'x_studio_related_sales_order', 'x_studio_sales_lead', 
              'x_studio_crm_ext_sales_lead', 'x_studio_crm_administration', 'x_studio_crm_tim_solusi', 'x_studio_crm_project_mgmt', 
              'x_studio_crm_it_spv_pm', 'x_studio_crm_it_estimator', 'x_studio_crm_procurement', 'x_studio_so_gross_profit', 
              'x_studio_total_untaxed_amount_so', 'x_studio_so_total_amount', 'x_studio_balance_so_total', 'x_studio_so_to_inv_ages_days', 
              'x_studio_so_to_inv_ages_days_filter', 'x_studio_total_invoice_percentage', 'x_studio_total_invoice_percentage_filter', 
              'x_studio_payment_date', 'x_studio_payment_date_1', 'x_studio_payment_status', 'x_studio_payment_due_days', 
              'x_x_studio_related_invoice__account_payment_count', 'partner_id', 'invoice_date', 'invoice_date_due', 'x_studio_due_date', 
              'x_studio_duration_overdue_days', 'invoice_payment_term_id', 'amount_untaxed_signed', 'amount_tax_signed', 
              'x_studio_tax_pph_invoice', 'x_studio_tax_pph_amount', 'amount_total_signed', 'amount_residual_signed', 'state', 
              'x_studio_customer_invoiced', 'x_studio_customer_overdue', 'user_id', 'x_studio_so_payment_method', 
              'x_studio_payment_term_days', 'payment_state', 'amount_total', 'amount_residual'
            ];
            const moveData = await this.searchRead('account.move', moveFilter, moveFields);
            this.log(`Fetched ${moveData.length} invoices`);
            const insertMove = db.prepare(`
              INSERT OR REPLACE INTO account_move (
                id, create_date, date, invoice_partner_display_name, name, x_studio_so_date, x_studio_invoice_first_date, 
                x_studio_related_crm_type, x_studio_analytic_account, x_studio_related_sales_order, x_studio_sales_lead, 
                x_studio_crm_ext_sales_lead, x_studio_crm_administration, x_studio_crm_tim_solusi, x_studio_crm_project_mgmt, 
                x_studio_crm_it_spv_pm, x_studio_crm_it_estimator, x_studio_crm_procurement, x_studio_so_gross_profit, 
                x_studio_total_untaxed_amount_so, x_studio_so_total_amount, x_studio_balance_so_total, x_studio_so_to_inv_ages_days, 
                x_studio_so_to_inv_ages_days_filter, x_studio_total_invoice_percentage, x_studio_total_invoice_percentage_filter, 
                x_studio_payment_date, x_studio_payment_date_1, x_studio_payment_status, x_studio_payment_due_days, 
                x_x_studio_related_invoice__account_payment_count, partner_id, invoice_date, invoice_date_due, x_studio_due_date, 
                x_studio_duration_overdue_days, invoice_payment_term_id, amount_untaxed_signed, amount_tax_signed, 
                x_studio_tax_pph_invoice, x_studio_tax_pph_amount, amount_total_signed, amount_residual_signed, state, 
                x_studio_customer_invoiced, x_studio_customer_overdue, user_id, x_studio_so_payment_method, 
                x_studio_payment_term_days, payment_state, amount_total, amount_residual
              )
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `);
            db.transaction(() => {
              const localIds = db.prepare('SELECT id FROM account_move WHERE create_date >= ? AND create_date <= ?').all(startDate, endDate) as {id: number}[];
              const fetchedIds = new Set(moveData.map((move: any) => move.id));
              const idsToDelete = localIds.filter(row => !fetchedIds.has(row.id)).map(row => row.id);
              
              if (idsToDelete.length > 0) {
                const deleteStmt = db.prepare('DELETE FROM account_move WHERE id = ?');
                for (const id of idsToDelete) {
                  deleteStmt.run(id);
                }
                this.log(`Deleted ${idsToDelete.length} account_move records that were removed from Odoo.`);
              }

              for (const move of moveData) {
                const m2oText = (val: any) => (Array.isArray(val) ? val[1] : (val === false ? null : (val || null)));
                const safeVal = (val: any) => {
                  if (val === false) return null;
                  if (val === true) return 1;
                  if (Array.isArray(val)) return JSON.stringify(val);
                  return val;
                };
                insertMove.run(
                  move.id, 
                  safeVal(move.create_date),
                  safeVal(move.date),
                  safeVal(move.invoice_partner_display_name),
                  safeVal(move.name),
                  safeVal(move.x_studio_so_date),
                  safeVal(move.x_studio_invoice_first_date),
                  m2oText(move.x_studio_related_crm_type),
                  m2oText(move.x_studio_analytic_account),
                  m2oText(move.x_studio_related_sales_order),
                  m2oText(move.x_studio_sales_lead),
                  m2oText(move.x_studio_crm_ext_sales_lead),
                  m2oText(move.x_studio_crm_administration),
                  m2oText(move.x_studio_crm_tim_solusi),
                  m2oText(move.x_studio_crm_project_mgmt),
                  m2oText(move.x_studio_crm_it_spv_pm),
                  m2oText(move.x_studio_crm_it_estimator),
                  m2oText(move.x_studio_crm_procurement),
                  safeVal(move.x_studio_so_gross_profit),
                  safeVal(move.x_studio_total_untaxed_amount_so),
                  safeVal(move.x_studio_so_total_amount),
                  safeVal(move.x_studio_balance_so_total),
                  safeVal(move.x_studio_so_to_inv_ages_days),
                  safeVal(move.x_studio_so_to_inv_ages_days_filter),
                  safeVal(move.x_studio_total_invoice_percentage),
                  safeVal(move.x_studio_total_invoice_percentage_filter),
                  safeVal(move.x_studio_payment_date),
                  safeVal(move.x_studio_payment_date_1),
                  safeVal(move.x_studio_payment_status),
                  safeVal(move.x_studio_payment_due_days),
                  safeVal(move.x_x_studio_related_invoice__account_payment_count),
                  m2oText(move.partner_id),
                  safeVal(move.invoice_date),
                  safeVal(move.invoice_date_due),
                  safeVal(move.x_studio_due_date),
                  safeVal(move.x_studio_duration_overdue_days),
                  m2oText(move.invoice_payment_term_id),
                  safeVal(move.amount_untaxed_signed),
                  safeVal(move.amount_tax_signed),
                  safeVal(move.x_studio_tax_pph_invoice),
                  safeVal(move.x_studio_tax_pph_amount),
                  safeVal(move.amount_total_signed),
                  safeVal(move.amount_residual_signed),
                  safeVal(move.state),
                  safeVal(move.x_studio_customer_invoiced),
                  safeVal(move.x_studio_customer_overdue),
                  m2oText(move.user_id),
                  m2oText(move.x_studio_so_payment_method),
                  safeVal(move.x_studio_payment_term_days),
                  safeVal(move.payment_state),
                  safeVal(move.amount_total),
                  safeVal(move.amount_residual)
                );
              }
            })();
          } catch (err: any) {
            this.error('Failed to sync account.move:', err.message);
          }

        } else {
          return { success: false, connected: false, message: 'Authentication failed: Invalid credentials or database name.' };
        }
      } catch (authError: any) {
        this.error('Odoo Sync Process Failed:', authError);
        return { success: false, connected: false, message: `Sync failed: ${authError.message}` };
      }
      
      // For this prototype, we will rely on the seeded CSV data / mock data
      // Simulate processing delay
      await new Promise(resolve => setTimeout(resolve, 1500));
      
      // Update last sync time
      const now = new Date().toISOString();
      db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('last_sync_time', now);
      
      console.log('Odoo Sync Completed.');
      return { 
        success: true, 
        connected,
        timestamp: now,
        message: 'Successfully connected to Odoo and synced data.'
      };
    } catch (error: any) {
      console.error('Odoo Sync Failed:', error);
      return { success: false, connected: false, message: `Sync failed: ${error.message}` };
    }
  }
}

export const odooService = new OdooService();
