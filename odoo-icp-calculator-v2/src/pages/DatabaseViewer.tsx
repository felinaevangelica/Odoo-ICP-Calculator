import React, { useState, useEffect, useMemo } from 'react';
import { useSync } from '../context/SyncContext';
import { Database, Search, AlertCircle, ArrowUp, ArrowDown, ArrowUpDown, Type } from 'lucide-react';

const TABLE_NAMES: Record<string, string> = {
  settings: 'Settings',
  users: 'Users',
  hr_expense: 'Expense',
  crm_lead: 'CRM',
  sale_order: 'Sales',
  purchase_order: 'Purchase',
  expenses_manual: 'Expenses Manual',
  account_move: 'Invoice',
  icp_cache: 'ICP Cache',
  icp_status: 'ICP Status'
};

const COLUMN_NAMES: Record<string, string> = {
  create_date: 'Created On',
  date: 'Date',
  invoice_partner_display_name: 'Customer',
  name: 'Number / References',
  x_studio_paid_date: 'Paid Date',
  accounting_date: 'Accouting Date',
  analytic_account_id: 'Analytic Account',
  employee_id: 'Employee',
  x_studio_expense_user: 'Expense User',
  x_studio_paid_date_by: 'Paid Date By',
  tax_ids: 'Taxes',
  untaxed_amount: 'Subtotal',
  total_amount: 'Total',
  x_studio_expense_code_approval: 'Kickback',
  x_studio_so_date: 'SO Date',
  x_studio_invoice_first_date: 'Invoice First Date',
  x_studio_related_crm_type: 'Related CRM Type',
  x_studio_analytic_account: 'Analytic Account',
  x_studio_related_sales_order: 'SO Number',
  x_studio_sales_lead: 'Sales Internal Lead',
  x_studio_crm_ext_sales_lead: 'CRM Ext. Sales Lead',
  x_studio_crm_administration: 'CRM Admin',
  x_studio_crm_tim_solusi: 'CRM Tim Solusi',
  x_studio_crm_project_mgmt: 'CRM Project Mngmnt',
  x_studio_crm_it_spv_pm: 'CRM IT SPV/PM',
  x_studio_crm_it_estimator: 'CRM IT/Estimator',
  x_studio_crm_procurement: 'CRM Procurement',
  x_studio_so_gross_profit: 'SO Gross Profit',
  x_studio_total_untaxed_amount_so: 'SO Total Untaxed Amount',
  x_studio_so_total_amount: 'SO Total Amount',
  x_studio_balance_so_total: 'Balance SO Total',
  x_studio_so_to_inv_ages_days: 'SO to Inv Ages',
  x_studio_so_to_inv_ages_days_filter: 'SO to Inv Ages Days Filter',
  x_studio_total_invoice_percentage: 'Total Invoice Percentage',
  x_studio_total_invoice_percentage_filter: 'Total Invoice Persentage Filter',
  x_studio_payment_date: 'Payment Date',
  x_studio_payment_date_1: 'Register Payment Date',
  x_studio_payment_status: 'Payment Status Due',
  x_studio_payment_due_days: 'Payment Overdue Days',
  x_x_studio_related_invoice__account_payment_count: 'Related Payment Inv',
  partner_id: 'Partner',
  invoice_date: 'Invoice Date',
  invoice_date_due: 'Due Date',
  x_studio_due_date: 'Due Date 2',
  x_studio_duration_overdue_days: 'Duration Overdue Days',
  invoice_payment_term_id: 'Payment Terms',
  amount_untaxed_signed: 'Tax Excluded',
  amount_tax_signed: 'Tax',
  x_studio_tax_pph_invoice: 'Tax PPH Invoice',
  x_studio_tax_pph_amount: 'Tax PPH Order Amount',
  amount_total_signed: 'Total',
  amount_residual_signed: 'Amount Due',
  state: 'Status',
  x_studio_customer_invoiced: 'Customer Invoiced',
  x_studio_customer_overdue: 'Customer Overdue',
  user_id: 'Salesperson',
  x_studio_so_payment_method: 'Payment Method',
  x_studio_payment_term_days: 'Payment Term Days',
  payment_state: 'Payment Status',
  date_order: 'Order Date',
  x_studio_analytic: 'Analytic Account',
  x_studio_lead_ticket_number: 'CRM Lead Number',
  x_studio_crm_stage: 'CRM Current Stage',
  x_studio_crm_lead_type: 'CRM Lead Type',
  opportunity_id: 'CRM Opportunity',
  client_order_ref: 'Customer Reference',
  x_studio_project_name: 'Project/Order Name',
  commitment_date: 'Commitment Date',
  expected_date: 'Expected Date',
  date_approve: 'Confirmation Date',
  date_planned: 'Receipt Date',
  x_studio_crm_sales_support: 'CRM Sales Support',
  team_id: 'Sales Team',
  payment_term_id: 'Payment Terms',
  create_uid: 'Created By',
  x_studio_assigned_tim_solusi: 'CRM Tim Solusi',
  x_studio_assigned_pm: 'CRM PM',
  x_studio_assigned_it_spv: 'CRM IT SPV',
  x_studio_assigned_it_engineer: 'CRM IT',
  x_studio_assigned_procurement: 'CRM Procurement',
  x_studio_duration: 'Duration',
  x_studio_duration_minutes: 'Minutes',
  write_date: 'Last Updated On',
  activity_ids: 'Next Activity',
  activity_date_deadline: 'Next Activity Deadline',
  warehouse_id: 'Warehouse',
  x_studio_total_cost: 'Cost Untaxed',
  x_studio_total_cost_before_tax: 'Total All Cost Excluded',
  margin: 'Margin',
  margin_percent: 'Margin (%)',
  x_studio_gross_profit: 'Gross Profit',
  x_studio_gross_profit_percentage: 'Gross Profit (%)',
  x_studio_gross_profit_total: 'Gross Profit Total',
  x_studio_gross_profit_total_1: 'Gross Profit (%) Total',
  x_studio_gross_profit_filter: 'Gross Profit SO',
  x_studio_gross_profit_percentage_filter: 'Gross Profit SO (%)',
  x_studio_gross_profit_total_calculated_filter: 'Gross Profit SO (Total Calculated Filter)',
  amount_untaxed: 'Untaxed Amount',
  amount_tax: 'Taxes',
  amount_total: 'Total',
  invoice_status: 'Billing Status / Invoice',
  x_studio_payment_method: 'Payment Method',
  x_studio_invoice_status: 'Invoice Status',
  x_studio_crm_boq_checked_by: 'Boq Checked By',
  x_studio_crm_internal_lead: 'CRM Internal Lead',
  x_studio_crm_lead: 'CRM Lead',
  order_line: 'Order Line',
  x_studio_lead_number: 'CRM Lead Number',
  x_studio_date_of_won: 'Date of Won',
  expected_revenue: 'Expected Revenue',
  x_studio_expected_margin: 'Expected Margin',
  sale_amount_total: 'Sum of Orders',
  x_studio_lead_type: 'Lead Type',
  x_studio_previous_stage: 'Previous Stage',
  stage_id: 'Stage',
  x_studio_project_select_status: 'Project Select Status',
  contact_name: 'Contact Name',
  company_id: 'Company',
  x_studio_external_lead: 'CRM External Lead',
  x_studio_sales_support: 'Sales Support',
  x_studio_assign_tim_solusi: 'Assign Tim Solusi',
  x_studio_assign_procurement: 'Assign Procurement',
  x_studio_assigned_team_engineer: 'Assign IT',
  x_studio_need: 'BANT Need',
  quotation_count: 'Quotatin Count',
  won_status: 'Is Won',
  x_studio_sales_payment_terms: 'Sales Payment Terms',
  x_studio_industry: 'Industry',
  x_studio_project_installation: 'Project Installation',
  x_studio_presales: 'Presales',
  x_studio_ec_external: 'EC External',
  x_studio_ec_internal: 'EC Internal',
  x_studio_ec_crm: 'EC CRM'
};

const getDisplayName = (table: string, col: string) => {
  if (table === 'purchase_order') {
    if (col === 'partner_id') return 'Vendor';
    if (col === 'user_id') return 'Purchase Representative';
  }
  if (table === 'sale_order') {
    if (col === 'partner_id') return 'Customer';
    if (col === 'user_id') return 'Salesperson';
  }
  if (table === 'hr_expense') {
    if (col === 'date') return 'Expense Date';
    if (col === 'name') return 'Description';
  }
  if (table === 'crm_lead') {
    if (col === 'name') return 'Name';
    if (col === 'user_id') return 'Salesperson';
    if (col === 'partner_id') return 'Customer';
    if (col === 'x_studio_sales_lead') return 'Contact Sales Internal Lead';
    if (col === 'team_id') return 'Sales Team Retail';
    if (col === 'x_studio_assigned_pm') return 'Assign Administration';
  }
  if (table === 'users') {
    if (col === 'name') return 'Name';
  }
  return COLUMN_NAMES[col] || col;
};

export function DatabaseViewer() {
  const { lastSyncTime, isSyncing } = useSync();
  const [tables, setTables] = useState<string[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' | null }>({ key: '', direction: null });
  const [displayLimit, setDisplayLimit] = useState<number | string>(50);
  const [textMode, setTextMode] = useState<'clip' | 'wrap'>('clip');

  useEffect(() => {
    fetch('/api/db/tables')
      .then(res => res.json())
      .then(res => {
        if (res.success) {
          const sortedTables = res.tables.sort((a: string, b: string) => {
            const nameA = TABLE_NAMES[a] || a;
            const nameB = TABLE_NAMES[b] || b;
            return nameA.localeCompare(nameB);
          });
          setTables(sortedTables);
          if (sortedTables.length > 0) {
            setSelectedTable(sortedTables[0]);
          }
        } else {
          setError(res.error || 'Failed to load tables');
        }
      })
      .catch(err => setError('Network error loading tables'));
  }, []);

  const fetchData = (silent = false) => {
    if (selectedTable && !isSyncing) {
      if (!silent) setLoading(true);
      setError('');
      if (!silent) setSortConfig({ key: '', direction: null });
      fetch(`/api/db/data?table=${selectedTable}&_t=${Date.now()}`)
        .then(res => res.json())
        .then(res => {
          if (res.success) {
            setData(res.data);
          } else {
            setError(res.error || 'Failed to load data');
          }
          if (!silent) setLoading(false);
        })
        .catch(err => {
          setError('Network error loading data');
          if (!silent) setLoading(false);
        });
    }
  };

  useEffect(() => {
    fetchData();
  }, [selectedTable, isSyncing]);

  useEffect(() => {
    if (lastSyncTime) {
      fetchData(true);
    }
  }, [lastSyncTime]);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedData = useMemo(() => {
    let items = [...data];
    if (search) {
      items = items.filter(row => 
        Object.values(row).some(val => 
          String(val).toLowerCase().includes(search.toLowerCase())
        )
      );
    }
    if (sortConfig.key && sortConfig.direction) {
      items.sort((a, b) => {
        const aVal = a[sortConfig.key];
        const bVal = b[sortConfig.key];
        
        if (aVal === null) return 1;
        if (bVal === null) return -1;

        if (aVal < bVal) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aVal > bVal) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return items;
  }, [data, search, sortConfig]);

  const displayedData = useMemo(() => {
    const limit = Number(displayLimit);
    if (isNaN(limit) || limit <= 0) return sortedData;
    return sortedData.slice(0, limit);
  }, [sortedData, displayLimit]);

  const columns = data.length > 0 ? Object.keys(data[0]) : [];

  const formatValue = (col: string, val: any) => {
    if (val === null) return <span className="text-slate-400 italic">null</span>;
    
    const colLower = col.toLowerCase();
    const displayNameLower = getDisplayName(selectedTable, col).toLowerCase();
    
    if (colLower === 'x_studio_project_installation') {
      const numVal = Number(val);
      if (numVal === 1) return 'TRUE';
      if (numVal === 0) return 'FALSE';
      if (String(val).toLowerCase() === 'true') return 'TRUE';
      if (String(val).toLowerCase() === 'false') return 'FALSE';
      return String(val);
    }

    let numVal = val;
    if (typeof val === 'string' && !isNaN(Number(val)) && val.trim() !== '') {
      if (
        colLower.includes('percent') || colLower.includes('rate') || displayNameLower.includes('%') || displayNameLower.includes('percent') || displayNameLower.includes('persentage') ||
        colLower.includes('amount') || colLower.includes('total') || colLower.includes('price') || colLower.includes('revenue') || colLower.includes('gp') || colLower.includes('untx') || colLower.includes('sc_') || colLower.includes('cost') || colLower.includes('margin') || colLower.includes('profit') || colLower.includes('invoiced') || colLower.includes('tax_pph') || colLower.includes('ec_')
      ) {
        numVal = Number(val);
      }
    }

    if (typeof numVal === 'number') {
      if (colLower.includes('percent') || colLower.includes('rate') || displayNameLower.includes('%') || displayNameLower.includes('percent') || displayNameLower.includes('persentage')) {
        return new Intl.NumberFormat('id-ID', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(numVal);
      }
      if (colLower.includes('amount') || colLower.includes('total') || colLower.includes('price') || colLower.includes('revenue') || colLower.includes('gp') || colLower.includes('untx') || colLower.includes('sc_') || colLower.includes('cost') || colLower.includes('margin') || colLower.includes('profit') || colLower.includes('invoiced') || colLower.includes('tax_pph') || colLower.includes('ec_')) {
        return 'Rp. ' + new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(numVal);
      }
      return new Intl.NumberFormat('id-ID').format(numVal);
    }
    return String(val);
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-slate-800">
            <Database size={20} className="text-emerald-600" />
            <h3 className="text-lg font-semibold">Database Viewer</h3>
          </div>
          <select
            value={selectedTable}
            onChange={e => setSelectedTable(e.target.value)}
            className="border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50 font-medium"
          >
            {tables.map(t => (
              <option key={t} value={t}>{TABLE_NAMES[t] || t}</option>
            ))}
          </select>
        </div>
        
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5">
            <Type size={16} className="text-slate-500" />
            <select 
              value={textMode}
              onChange={e => setTextMode(e.target.value as 'clip' | 'wrap')}
              className="bg-transparent text-sm focus:outline-none text-slate-700 font-medium"
            >
              <option value="clip">Clip Text</option>
              <option value="wrap">Wrap Text</option>
            </select>
          </div>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Search in table..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 text-red-700 p-4 rounded-xl flex items-center space-x-2 border border-red-200">
          <AlertCircle size={20} />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col min-h-[500px]">
        {loading || isSyncing ? (
          <div className="flex-1 flex items-center justify-center text-slate-500">
            <div className="flex flex-col items-center space-y-2">
              <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <span>{isSyncing ? 'Syncing latest data...' : 'Loading data...'}</span>
            </div>
          </div>
        ) : data.length === 0 ? (
          <div className="flex-1 flex items-center justify-center text-slate-500">
            No data found in table "{selectedTable}"
          </div>
        ) : (
          <div className="overflow-auto flex-1">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200 sticky top-0 z-10 whitespace-nowrap">
                <tr>
                  {columns.map(col => (
                    <th 
                      key={col} 
                      className="px-6 py-4 cursor-pointer hover:bg-slate-100 transition-colors group align-top"
                      onClick={() => handleSort(col)}
                    >
                      <div className="flex flex-col space-y-1">
                        <div className="flex items-center space-x-1">
                          <span className="font-bold">{getDisplayName(selectedTable, col)}</span>
                          <span className="text-slate-400">
                            {sortConfig.key === col ? (
                              sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                            ) : (
                              <ArrowUpDown size={14} className="opacity-0 group-hover:opacity-100" />
                            )}
                          </span>
                        </div>
                        <span className="italic text-slate-500 font-normal normal-case">({col})</span>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {displayedData.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50 transition-colors">
                    {columns.map(col => (
                      <td 
                        key={col} 
                        className={`px-6 py-3 text-slate-700 ${
                          textMode === 'clip' 
                            ? 'max-w-[200px] truncate' 
                            : 'min-w-[200px] whitespace-normal break-words'
                        }`}
                        title={textMode === 'clip' && row[col] !== null ? String(row[col]) : undefined}
                      >
                        {formatValue(col, row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="bg-slate-50 px-6 py-3 border-t border-slate-200 text-sm text-slate-600 flex justify-between items-center">
          <div className="flex items-center space-x-3">
            <span>Showing</span>
            <input 
              type="number" 
              value={displayLimit === '' ? '' : Math.min(Number(displayLimit), sortedData.length)}
              onChange={e => setDisplayLimit(e.target.value)}
              className="w-20 px-2 py-1 border border-slate-300 rounded-md text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
              min="1"
            />
            <span>/ <strong>{sortedData.length}</strong> records</span>
          </div>
          <span className="italic text-xs text-slate-400">Click column headers to sort</span>
        </div>
      </div>
    </div>
  );
}
