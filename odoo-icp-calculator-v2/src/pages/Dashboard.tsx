import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';
import * as Tooltip from '@radix-ui/react-tooltip';
import { Info, Search, ArrowUp, ArrowDown, ArrowUpDown, Type, X, Download, ChevronLeft, ChevronRight, RefreshCcw } from 'lucide-react';
import * as XLSX from 'xlsx';
import { io } from 'socket.io-client';
import { db } from '../lib/firebase';
import { doc, setDoc, getDocs, collection } from 'firebase/firestore';

interface Expenses2CellProps {
  analytic_account_id: string;
  initialValue: number;
  onSave: (id: string, val: string) => Promise<void>;
}

function Expenses2Cell({ analytic_account_id, initialValue, onSave }: Expenses2CellProps) {
  const formatValue = (v: string | number) => {
    if (v === null || v === undefined || v === '') return '';
    const clean = String(v).replace(/[^0-9]/g, '');
    if (!clean) return '';
    return new Intl.NumberFormat('id-ID').format(parseInt(clean, 10));
  };

  const [val, setVal] = useState<string>(formatValue(initialValue));
  const [isSaving, setIsSaving] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused && !isSaving) {
      setVal(formatValue(initialValue));
    }
  }, [initialValue, isFocused, isSaving]);

  const rawNumericValue = parseFloat(val.replace(/\./g, '')) || 0;
  const hasChanges = rawNumericValue !== (initialValue || 0);

  const handleSave = async (targetValue: string) => {
    const cleaned = targetValue.replace(/\./g, '');
    const parsedTarget = parseFloat(cleaned) || 0;
    const parsedInitial = initialValue || 0;
    
    if (parsedTarget === parsedInitial) {
      return; 
    }

    setIsSaving(true);
    setShowSaved(false);
    try {
      await onSave(analytic_account_id, String(parsedTarget));
      setShowSaved(true);
      setTimeout(() => {
        setShowSaved(false);
      }, 3000);
    } catch (err) {
      console.error('Failed to save expenses_2:', err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
    handleSave(val);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatValue(e.target.value);
    setVal(formatted);
  };

  return (
    <div className="relative flex items-center gap-2 group w-fit">
      <div className="relative">
        <input 
          type="text" 
          value={val}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          disabled={isSaving}
          className={`w-28 px-2 py-1 pr-6 text-sm border rounded focus:outline-none focus:ring-1 bg-white transition-all duration-200
            ${isSaving ? 'border-amber-300 bg-amber-50/20 text-amber-800' : ''}
            ${showSaved ? 'border-emerald-500 bg-emerald-50/20 focus:ring-emerald-500 text-emerald-800' : ''}
            ${hasChanges && !isSaving && !showSaved ? 'border-sky-400 bg-sky-50/10 focus:ring-sky-500 text-sky-800' : ''}
            ${!isSaving && !showSaved && !hasChanges ? 'border-slate-300 focus:ring-emerald-500 focus:border-emerald-500' : ''}
          `}
          title={hasChanges ? "Has unsaved changes. Press Enter or blur to save." : "Click to edit"}
        />
        
        {/* Status icon inside input (right-aligned) */}
        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
          {isSaving ? (
            <div className="w-3.5 h-3.5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          ) : showSaved ? (
            <svg className="w-4 h-4 text-emerald-600 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          ) : hasChanges ? (
            <div className="w-2.5 h-2.5 rounded-full bg-sky-500 animate-pulse" title="Edited (Unsaved)" />
          ) : (
            <svg className="w-3.5 h-3.5 text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          )}
        </div>
      </div>

      {/* Tiny status indicator / save button next to the input */}
      <div className="flex items-center min-w-[52px] text-[10px] font-semibold h-6">
        {isSaving && (
          <span className="text-amber-600 animate-pulse bg-amber-50 px-1 py-0.5 rounded border border-amber-100">Saving...</span>
        )}
        {showSaved && (
          <span className="text-emerald-600 bg-emerald-50 px-1 py-0.5 rounded border border-emerald-100 animate-fade-in">Saved!</span>
        )}
        {hasChanges && !isSaving && !showSaved && (
          <button 
            onMouseDown={(e) => {
              // Prevent input blur before click can fire
              e.preventDefault();
            }}
            onClick={() => handleSave(val)}
            className="px-1.5 py-0.5 bg-sky-500 hover:bg-sky-600 active:bg-sky-700 text-white rounded shadow-sm hover:shadow text-[9px] transition-all cursor-pointer font-bold uppercase tracking-wider"
          >
            Save
          </button>
        )}
      </div>
    </div>
  );
}

export function Dashboard() {
  const { user, users } = useAuth();
  const { lastSyncTime, isSyncing } = useSync();
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(80);
  const [selectedUserEmail, setSelectedUserEmail] = useState('');
  const [textMode, setTextMode] = useState<'clip' | 'wrap'>('clip');
  const [sortConfig, setSortConfig] = useState<{key: string, direction: 'asc' | 'desc' | null}>({ key: '', direction: null });
  const [icpFilter, setIcpFilter] = useState<'All' | 'Current' | 'Previous'>('All');
  const [disbursedFilter, setDisbursedFilter] = useState<'All' | 'Sudah Cair' | 'Belum'>('All');
  const [selectedMonthPay, setSelectedMonthPay] = useState<string>('All');
  const [selectedYearPay, setSelectedYearPay] = useState<string>('All');

  useEffect(() => {
    if (user) {
      setSelectedUserEmail(user.email);
    }
  }, [user]);


  const fetchData = (silent = false) => {
    if (selectedUserEmail) {
      if (!silent) setLoading(true);
      fetch(`/api/dashboard?email=${selectedUserEmail}&_t=${Date.now()}`)
        .then(res => res.json())
        .then(d => {
          setData(d);
          if (!silent) setLoading(false);
        })
        .catch(err => {
          console.error(err);
          if (!silent) setLoading(false);
        });
    }
  };

  useEffect(() => {
    if (!isSyncing) {
      fetchData();
    }
  }, [selectedUserEmail, isSyncing]);

  useEffect(() => {
    if (lastSyncTime && !isSyncing) {
      fetchData(true);
    }
  }, [lastSyncTime]);

  useEffect(() => {
    const socket = io();

    socket.on('disburse:updated', (payload) => {
      setData(prevData => prevData.map(row => 
        row.analytic_account_id === payload.analytic_account_id 
          ? { ...row, is_disbursed: payload.is_disbursed }
          : row
      ));
    });

    socket.on('expenses2:updated', () => {
      // Expenses affect ICP calculations, so we need to refetch
      if (selectedUserEmail) {
        fetch(`/api/dashboard?email=${selectedUserEmail}&_t=${Date.now()}`)
          .then(res => res.json())
          .then(d => setData(d))
          .catch(err => console.error(err));
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [selectedUserEmail]);


  
  
  const handleExpenses2Change = async (analytic_account_id: string, value: string) => {
    const numValue = parseFloat(value.replace(/[^0-9.-]+/g, '')) || 0;
    
    // Optimistic update
    setData(prev => prev.map(row => 
      row.analytic_account_id === analytic_account_id 
        ? { ...row, expenses_2: numValue } 
        : row
    ));

    try {
      // Write to Firebase (Non-blocking try-catch)
      if (db) {
        try {
          const safeId = encodeURIComponent(analytic_account_id);
          await setDoc(doc(db, 'expenses_manual', safeId), { expenses_2: numValue });
        } catch (fbError) {
          console.warn('Firebase update skipped or failed, using SQLite backend:', fbError);
        }
      }
      
      const response = await fetch('/api/expenses2', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ analytic_account_id, expenses_2: numValue }),
      });
      if (response.ok) {
        fetchData(); // Refresh to get recalculated values
      } else {
        console.error('Failed to update expenses_2 in SQLite backend');
        fetchData(); // Revert on failure
      }
    } catch (error) {
      console.error('Error updating expenses_2:', error);
      fetchData(); // Revert on failure
    }
  };

  const handleDisburseChange = async (analytic_account_id: string, is_disbursed: boolean) => {
    try {
      // Write to Firebase (Non-blocking try-catch)
      if (db) {
        try {
          const safeId = encodeURIComponent(analytic_account_id);
          await setDoc(doc(db, 'icp_status', safeId), { is_disbursed });
        } catch (fbError) {
          console.warn('Firebase status update skipped or failed, using SQLite backend:', fbError);
        }
      }

      const response = await fetch('/api/disburse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ analytic_account_id, is_disbursed }),
      });
      if (response.ok) {
        fetchData(); // Refresh data
      } else {
        console.error('Failed to update disbursement status in SQLite backend');
      }
    } catch (error) {
      console.error('Error updating disbursement status:', error);
    }
  };

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' | null = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    } else if (sortConfig.key === key && sortConfig.direction === 'desc') {
      direction = null;
      key = '';
    }
    setSortConfig({ key, direction });
  };

  const uniqueMonths = useMemo(() => {
    const months = new Set<string>(data.map(item => String(item.month_pay)));
    return (Array.from(months) as string[]).sort((a, b) => {
      const numA = parseInt(a);
      const numB = parseInt(b);
      if (!isNaN(numA) && !isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
  }, [data]);

  const uniqueYears = useMemo(() => {
    const years = new Set<string>(data.map(item => String(item.year_pay)));
    return (Array.from(years) as string[]).sort((a, b) => {
      const numA = parseInt(a);
      const numB = parseInt(b);
      if (!isNaN(numA) && !isNaN(numB)) return numB - numA; // Descending for years
      return a.localeCompare(b);
    });
  }, [data]);

  const sortedData = useMemo(() => {
    let items = [...data];

    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = prevDate.getMonth() + 1;
    const prevYear = prevDate.getFullYear();

    if (icpFilter !== 'All') {
      if (icpFilter === 'Current') {
        items = items.filter(row => Number(row.month_pay) === currentMonth && Number(row.year_pay) === currentYear);
      } else if (icpFilter === 'Previous') {
        items = items.filter(row => Number(row.month_pay) === prevMonth && Number(row.year_pay) === prevYear);
      }
    }

    if (disbursedFilter !== 'All') {
      if (disbursedFilter === 'Sudah Cair') {
        items = items.filter(row => row.is_disbursed === true);
      } else if (disbursedFilter === 'Belum') {
        items = items.filter(row => !row.is_disbursed);
      }
    }

    if (selectedMonthPay !== 'All') {
      items = items.filter(row => String(row.month_pay) === selectedMonthPay);
    }

    if (selectedYearPay !== 'All') {
      items = items.filter(row => String(row.year_pay) === selectedYearPay);
    }

    if (search) {
      const lowerSearch = search.toLowerCase();
      items = items.filter(row => 
        Object.values(row).some(val => 
          String(val).toLowerCase().includes(lowerSearch)
        )
      );
    }
    if (sortConfig.key && sortConfig.direction) {
      items.sort((a, b) => {
        let aVal = a[sortConfig.key];
        let bVal = b[sortConfig.key];
        
        if (typeof aVal === 'boolean') aVal = aVal ? 1 : 0;
        if (typeof bVal === 'boolean') bVal = bVal ? 1 : 0;

        if (aVal === null || aVal === undefined) return 1;
        if (bVal === null || bVal === undefined) return -1;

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
  }, [data, search, sortConfig, icpFilter, disbursedFilter, selectedMonthPay, selectedYearPay]);

  const displayData = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return sortedData.slice(start, start + itemsPerPage);
  }, [sortedData, currentPage, itemsPerPage]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, sortConfig, icpFilter, disbursedFilter, itemsPerPage, selectedMonthPay, selectedYearPay]);

  const totalPages = Math.ceil(sortedData.length / itemsPerPage);

  const exportToXLSX = () => {
    if (sortedData.length === 0) return;
    
    // Create a new workbook
    const wb = XLSX.utils.book_new();
    
    // Convert sortedData to a worksheet
    const ws = XLSX.utils.json_to_sheet(sortedData);
    
    // Add the worksheet to the workbook
    XLSX.utils.book_append_sheet(wb, ws, "ICP Data");
    
    // Generate buffer and download
    XLSX.writeFile(wb, `icp_export_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const formatCurrency = (val: any) => {
    if (val === null || val === undefined || val === '' || val === '-') return '-';
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num)) return '-';
    return 'Rp. ' + new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(num);
  };

  const formatPercent = (val: any) => {
    if (val === null || val === undefined || val === '' || val === '-') return '-';
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num)) return '-';
    return new Intl.NumberFormat('id-ID', { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(num);
  };

  const renderVal = (val: any) => {
    if (val === null || val === undefined || val === '' || val === '-') return '-';
    return val;
  };

  const renderSortableHeader = (label: string, field: string, className: string = "px-6 py-4 align-top", tooltip?: string) => (
    <th 
      className={`${className} cursor-pointer hover:bg-slate-100 transition-colors group`}
      onClick={() => handleSort(field)}
      title={tooltip}
    >
      <div className="flex flex-col space-y-1">
        <div className="flex items-center space-x-1">
          <span className="font-bold">{label}</span>
          {tooltip && <Info size={12} className="text-slate-400" />}
          <span className="text-slate-400">
            {sortConfig.key === field ? (
              sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
            ) : (
              <ArrowUpDown size={14} className="opacity-0 group-hover:opacity-100" />
            )}
          </span>
        </div>
      </div>
    </th>
  );

  const getCellClass = (additionalClass: string = "") => {
    return `px-6 py-4 ${additionalClass} ${
      textMode === 'clip' 
        ? 'max-w-[200px] truncate' 
        : 'min-w-[200px] whitespace-normal break-words'
    }`;
  };

  if (loading || isSyncing) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4">
        <RefreshCcw className="animate-spin text-emerald-600" size={32} />
        <p className="text-slate-600 font-medium">
          {isSyncing ? 'Syncing latest data...' : 'Loading data...'}
        </p>
      </div>
    );
  }

  const isAdminOrFinance = user?.role === 'Administrator' || user?.role === 'Finance';
  
  const hasRole = (roleName: string) => {
    if (isAdminOrFinance) return true;
    if (user?.role === roleName) return true;
    
    let commissionRoles: string[] = [];
    try {
      const parsed = JSON.parse(user?.commission_roles || '[]');
      if (Array.isArray(parsed)) {
        commissionRoles = parsed;
      } else if (typeof parsed === 'string') {
        commissionRoles = [parsed];
      }
    } catch (e) {}

    if (user?.role === 'IT' && ['IT Manager', 'IT SPV', 'IT Engineer'].includes(roleName)) {
      const hasAnyITRole = commissionRoles.some(r => ['IT Manager', 'IT SPV', 'IT Engineer'].includes(r));
      if (hasAnyITRole) {
        return commissionRoles.includes(roleName);
      }
      return true;
    }
    
    return commissionRoles.includes(roleName);
  };

  const showComSales = hasRole('Sales');
  const showComSalesSupport = hasRole('Sales Support');
  const showComSolusi = hasRole('Solusi');
  const showComPMO = hasRole('PMO');
  const showComITManager = hasRole('IT Manager');
  const showComITSPV = hasRole('IT SPV');
  const showComITEngineer = hasRole('IT Engineer');
  
  const renderRow = (row: any, i: number) => {
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear();
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = prevDate.getMonth() + 1;
    const prevYear = prevDate.getFullYear();
    
    const isCurrentMonth = Number(row.month_pay) === currentMonth && Number(row.year_pay) === currentYear;
    const isPrevMonth = Number(row.month_pay) === prevMonth && Number(row.year_pay) === prevYear;
    
    let rowClass = 'hover:bg-slate-50';
    let firstCellClass = 'font-medium text-slate-900 bg-white sticky left-0 z-10 border-r border-slate-200 group-hover:bg-slate-50';
    
    if (isCurrentMonth) {
      rowClass = 'bg-emerald-100 font-bold text-emerald-900';
      firstCellClass = 'font-bold text-emerald-900 bg-emerald-100 sticky left-0 z-10 border-r border-emerald-200';
    } else if (isPrevMonth) {
      rowClass = 'bg-yellow-100 font-bold text-yellow-900';
      firstCellClass = 'font-bold text-yellow-900 bg-yellow-100 sticky left-0 z-10 border-r border-yellow-200';
    }

    return (
      <tr key={i} className={`transition-colors group ${rowClass}`}>
        <td className={getCellClass(firstCellClass)} title={textMode === 'clip' ? String(renderVal(row.analytic_account_id)) : undefined}>{renderVal(row.analytic_account_id)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.so_date)) : undefined}>{renderVal(row.so_date)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.so_number)) : undefined}>{renderVal(row.so_number)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.so_total_untaxed)) : undefined}>{formatCurrency(row.so_total_untaxed)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.so_gross_profit)) : undefined}>{formatCurrency(row.so_gross_profit)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatPercent(row.so_gross_profit_percent)) : undefined}>{formatPercent(row.so_gross_profit_percent)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.po_date)) : undefined}>{renderVal(row.po_date)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.invoice_date)) : undefined}>{renderVal(row.invoice_date)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.v_code)) : undefined}>{renderVal(row.v_code)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.invoice_number)) : undefined}>{renderVal(row.invoice_number)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.customer_name)) : undefined}>{renderVal(row.customer_name)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.revenue)) : undefined}>{formatCurrency(row.revenue)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.cogs)) : undefined}>{formatCurrency(row.cogs)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.expenses)) : undefined}>{formatCurrency(row.expenses)}</td>
      
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.expenses_2)) : undefined}>
        {isAdminOrFinance ? (
          <Expenses2Cell 
            analytic_account_id={row.analytic_account_id}
            initialValue={row.expenses_2 || 0}
            onSave={handleExpenses2Change}
          />
        ) : (
          formatCurrency(row.expenses_2)
        )}
      </td>

      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.kickback)) : undefined}>{formatCurrency(row.kickback)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.pph_2_percent)) : undefined}>{formatCurrency(row.pph_2_percent)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatCurrency(row.gp_inv)) : undefined}>{formatCurrency(row.gp_inv)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatPercent(row.gp_inv_percent)) : undefined}>{formatPercent(row.gp_inv_percent)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.top_days)) : undefined}>{renderVal(row.top_days)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.due_date)) : undefined}>{renderVal(row.due_date)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.payment_status)) : undefined}>{renderVal(row.payment_status)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.lead_type)) : undefined}>{renderVal(row.lead_type)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.installation)) : undefined}>{renderVal(row.installation)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.presales)) : undefined}>{renderVal(row.presales)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.crm_internal_lead)) : undefined}>{renderVal(row.crm_internal_lead)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.crm_external_lead)) : undefined}>{renderVal(row.crm_external_lead)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.crm_lead)) : undefined}>{renderVal(row.crm_lead)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.salesperson)) : undefined}>{renderVal(row.salesperson)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.s_support_name)) : undefined}>{renderVal(row.s_support_name)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.solusi_name)) : undefined}>{renderVal(row.solusi_name)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.pm_name)) : undefined}>{renderVal(row.pm_name)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.it_mngr_name)) : undefined}>{renderVal(row.it_mngr_name)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.it_spv_name)) : undefined}>{renderVal(row.it_spv_name)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.it_name)) : undefined}>{renderVal(row.it_name)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.over_due_days)) : undefined}>{renderVal(row.over_due_days)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatPercent(row.com_percent)) : undefined}>{formatPercent(row.com_percent)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatPercent(row.lead_type_percent)) : undefined}>{formatPercent(row.lead_type_percent)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(row.cek_gp_inv_12 ? 'Yes' : 'No') : undefined}>{row.cek_gp_inv_12 ? 'Yes' : 'No'}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(row.so_untx_50jt ? 'Yes' : 'No') : undefined}>{row.so_untx_50jt ? 'Yes' : 'No'}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(row.so_untx_1m ? 'Yes' : 'No') : undefined}>{row.so_untx_1m ? 'Yes' : 'No'}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.levelling_sales)) : undefined}>{renderVal(row.levelling_sales)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.levelling_solusi)) : undefined}>{renderVal(row.levelling_solusi)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.month_so)) : undefined}>{renderVal(row.month_so)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.year_so)) : undefined}>{renderVal(row.year_so)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(formatPercent(row.payment_percent)) : undefined}>{formatPercent(row.payment_percent)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.invoice_status)) : undefined}>{renderVal(row.invoice_status)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.po_status)) : undefined}>{renderVal(row.po_status)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.month_pay)) : undefined}>{renderVal(row.month_pay)}</td>
      <td className={getCellClass()} title={textMode === 'clip' ? String(renderVal(row.year_pay)) : undefined}>{renderVal(row.year_pay)}</td>
      <td className={getCellClass()} title={row.ec_crm_external_tooltip || (textMode === 'clip' ? String(row.ec_crm_external === '-' ? '-' : formatCurrency(row.ec_crm_external as number)) : undefined)}>
        <div className="flex items-center space-x-1">
          <span>{row.ec_crm_external === '-' ? '-' : formatCurrency(row.ec_crm_external as number)}</span>
          {row.ec_crm_external_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
        </div>
      </td>
      <td className={getCellClass()} title={row.ec_crm_internal_tooltip || (textMode === 'clip' ? String(row.ec_crm_internal === '-' ? '-' : formatCurrency(row.ec_crm_internal as number)) : undefined)}>
        <div className="flex items-center space-x-1">
          <span>{row.ec_crm_internal === '-' ? '-' : formatCurrency(row.ec_crm_internal as number)}</span>
          {row.ec_crm_internal_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
        </div>
      </td>
      <td className={getCellClass()} title={row.ec_crm_lead_tooltip || (textMode === 'clip' ? String(row.ec_crm_lead === '-' ? '-' : formatCurrency(row.ec_crm_lead as number)) : undefined)}>
        <div className="flex items-center space-x-1">
          <span>{row.ec_crm_lead === '-' ? '-' : formatCurrency(row.ec_crm_lead as number)}</span>
          {row.ec_crm_lead_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
        </div>
      </td>
      {showComSales && (
        <td className={getCellClass()} title={row.sc_sales_tooltip || (textMode === 'clip' ? String(formatCurrency(row.sc_sales)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{formatCurrency(row.sc_sales)}</span>
            {row.sc_sales_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComSalesSupport && (
        <td className={getCellClass()} title={row.sc_ss_tooltip || (textMode === 'clip' ? String(formatCurrency(row.sc_ss)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{formatCurrency(row.sc_ss)}</span>
            {row.sc_ss_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComSolusi && (
        <td className={getCellClass()} title={row.sc_solusi_tooltip || (textMode === 'clip' ? String(formatCurrency(row.sc_solusi)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{formatCurrency(row.sc_solusi)}</span>
            {row.sc_solusi_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComSales && (
        <td className={getCellClass()} title={row.sc_sales_1m_tooltip || (textMode === 'clip' ? String(row.sc_sales_1m === '-' ? '-' : formatCurrency(row.sc_sales_1m as number)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{row.sc_sales_1m === '-' ? '-' : formatCurrency(row.sc_sales_1m as number)}</span>
            {row.sc_sales_1m_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComSolusi && (
        <td className={getCellClass()} title={row.sc_solusi_1m_tooltip || (textMode === 'clip' ? String(row.sc_solusi_1m === '-' ? '-' : formatCurrency(row.sc_solusi_1m as number)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{row.sc_solusi_1m === '-' ? '-' : formatCurrency(row.sc_solusi_1m as number)}</span>
            {row.sc_solusi_1m_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComPMO && (
        <td className={getCellClass()} title={row.sc_pmo_tooltip || (textMode === 'clip' ? String(formatCurrency(row.sc_pmo)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{formatCurrency(row.sc_pmo)}</span>
            {row.sc_pmo_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComITManager && (
        <td className={getCellClass()} title={row.sc_it_mngr_tooltip || (textMode === 'clip' ? String(formatCurrency(row.sc_it_mngr)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{formatCurrency(row.sc_it_mngr)}</span>
            {row.sc_it_mngr_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComITSPV && (
        <td className={getCellClass()} title={row.sc_it_spv_tooltip || (textMode === 'clip' ? String(formatCurrency(row.sc_it_spv)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{formatCurrency(row.sc_it_spv)}</span>
            {row.sc_it_spv_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      {showComITEngineer && (
        <td className={getCellClass()} title={row.sc_it_tooltip || (textMode === 'clip' ? String(formatCurrency(row.sc_it)) : undefined)}>
          <div className="flex items-center space-x-1">
            <span>{formatCurrency(row.sc_it)}</span>
            {row.sc_it_tooltip && <Info size={10} className="text-slate-300 shrink-0" />}
          </div>
        </td>
      )}
      <td className={getCellClass()} title={textMode === 'clip' ? String(row.is_disbursed ? 'Sudah Cair' : 'Belum') : undefined}>
        {(user?.role === 'Administrator' || user?.role === 'Finance') ? (
          <div className="flex items-center justify-center">
            <input 
              type="checkbox" 
              checked={row.is_disbursed} 
              onChange={(e) => handleDisburseChange(row.analytic_account_id, e.target.checked)}
              className="w-4 h-4 text-emerald-600 bg-gray-100 border-gray-300 rounded focus:ring-emerald-500"
            />
          </div>
        ) : (
          <span className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${row.is_disbursed ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-800'}`}>
            {row.is_disbursed ? 'Sudah Cair' : 'Belum'}
          </span>
        )}
      </td>

      </tr>
    );
  };

  const groupedUsers = users.reduce((acc, u) => {
    const roleKey = u.email === 'lewi@visiniaga.com' ? 'Sales' : u.role;
    if (!acc[roleKey]) acc[roleKey] = [];
    acc[roleKey].push(u);
    return acc;
  }, {} as Record<string, any[]>);

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div className="flex flex-wrap items-center gap-3">
          {isAdminOrFinance && (
            <select
              value={selectedUserEmail}
              onChange={e => setSelectedUserEmail(e.target.value)}
              className="border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-slate-50 font-medium"
            >
              <option value={user.email}>My Data ({user.name})</option>
              {Object.entries(groupedUsers).map(([role, roleUsers]) => (
                <optgroup key={role} label={`${role} Team`}>
                  {(roleUsers as any[]).map(u => (
                    <option key={u.id} value={u.email}>{u.name}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          )}
          
          <select
            value={icpFilter}
            onChange={e => setIcpFilter(e.target.value as any)}
            className="border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="All">All ICP</option>
            <option value="Current">ICP Bulan Ini</option>
            <option value="Previous">ICP Bulan Kemarin</option>
          </select>

          <select
            value={disbursedFilter}
            onChange={e => setDisbursedFilter(e.target.value as any)}
            className="border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="All">Semua Status Pencairan</option>
            <option value="Sudah Cair">Sudah Cair</option>
            <option value="Belum">Belum Cair</option>
          </select>

          <select
            value={selectedMonthPay}
            onChange={e => setSelectedMonthPay(e.target.value)}
            className="border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="All">Semua Bulan Payment</option>
            {uniqueMonths.map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={selectedYearPay}
            onChange={e => setSelectedYearPay(e.target.value)}
            className="border border-slate-300 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
          >
            <option value="All">Semua Tahun Payment</option>
            {uniqueYears.map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
          <div className="flex items-center space-x-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 shrink-0">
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
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="Search in table..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-10 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-shadow"
            />
            {search && (
              <button 
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label="Clear search"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <button
            onClick={exportToXLSX}
            className="flex items-center space-x-2 px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Download size={16} />
            <span>Export</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col min-h-[500px]">
        <div className="overflow-auto flex-1">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200 sticky top-0 z-30 whitespace-nowrap">
                            <tr>
                {renderSortableHeader('Analytic Account', 'analytic_account_id', 'px-6 py-4 align-top sticky left-0 z-40 bg-slate-50 border-r border-slate-200')}
                {renderSortableHeader('SO Date', 'so_date')}
                {renderSortableHeader('SO Number', 'so_number')}
                {renderSortableHeader('SO Total Untaxed', 'so_total_untaxed')}
                {renderSortableHeader('SO Gross Profit', 'so_gross_profit')}
                {renderSortableHeader('SO Gross Profit %', 'so_gross_profit_percent')}
                {renderSortableHeader('PO_Date', 'po_date')}
                {renderSortableHeader('Invoice_Date', 'invoice_date')}
                {renderSortableHeader('V Code', 'v_code')}
                {renderSortableHeader('Invoice #', 'invoice_number')}
                {renderSortableHeader('Customer Name', 'customer_name')}
                {renderSortableHeader('Revenue', 'revenue')}
                {renderSortableHeader('COGS', 'cogs')}
                {renderSortableHeader('Expenses', 'expenses')}
                {renderSortableHeader('Expenses_2', 'expenses_2')}
                {renderSortableHeader('Kickback', 'kickback')}
                {renderSortableHeader('PPH 2%', 'pph_2_percent')}
                {renderSortableHeader('GP_INV', 'gp_inv', undefined, "Gross Profit Invoice (Revenue - COGS - Expenses - Kickback - PPH 2%)")}
                {renderSortableHeader('GP_INV (%)', 'gp_inv_percent')}
                {renderSortableHeader('TOP*', 'top_days')}
                {renderSortableHeader('Due Date', 'due_date')}
                {renderSortableHeader('Payment', 'payment_status')}
                {renderSortableHeader('Lead_Type', 'lead_type')}
                {renderSortableHeader('Installation', 'installation')}
                {renderSortableHeader('Presales', 'presales')}
                {renderSortableHeader('CRM Internal Lead', 'crm_internal_lead')}
                {renderSortableHeader('CRM External Lead', 'crm_external_lead')}
                {renderSortableHeader('CRM Lead', 'crm_lead')}
                {renderSortableHeader('Salesperson', 'salesperson')}
                {renderSortableHeader('S_Support_Name', 's_support_name')}
                {renderSortableHeader('Solusi_Name', 'solusi_name')}
                {renderSortableHeader('PM_Name', 'pm_name')}
                {renderSortableHeader('IT_MNGR_Name', 'it_mngr_name')}
                {renderSortableHeader('IT_SPV_Name', 'it_spv_name')}
                {renderSortableHeader('IT_Name', 'it_name')}
                {renderSortableHeader('Over Due', 'over_due_days')}
                {renderSortableHeader('%COM', 'com_percent', undefined, "Overdue Multiplier (Retail: 0d=120%, 1-30d=100%, 31-45d=75%, 46-60d=50%, 61-75d=25%, >=76d=0% | Project: 0d=120%, 1-30d=100%, 31-75d=75%, 76-90d=50%, 91-105d=25%, >=106d=0%)")}
                {renderSortableHeader('% Lead Type', 'lead_type_percent', undefined, "All Project: 100% | Retail/All Petra/Project Corporate: 50%")}
                {renderSortableHeader('Cek_GP_INV_12%', 'cek_gp_inv_12')}
                {renderSortableHeader('SO_UNTX>50JT', 'so_untx_50jt')}
                {renderSortableHeader('SO_UNTX_>1M', 'so_untx_1m')}
                {renderSortableHeader('Levelling Sales', 'levelling_sales')}
                {renderSortableHeader('Levelling Solusi', 'levelling_solusi')}
                {renderSortableHeader('Month_SO', 'month_so')}
                {renderSortableHeader('Year_SO', 'year_so')}
                {renderSortableHeader('% Payment', 'payment_percent', undefined, "Payment Percentage (Paid Untaxed / SO Total Untaxed)")}
                {renderSortableHeader('Invoice Status', 'invoice_status')}
                {renderSortableHeader('PO Status', 'po_status')}
                {renderSortableHeader('Month_Pay', 'month_pay', undefined, "Status: Belum Fully Invoiced / Belum Fully Billed / Belum Keduanya. Jika sudah keduanya, muncul Bulan Pembayaran Terakhir.")}
                {renderSortableHeader('Year_Pay', 'year_pay', undefined, "Status: Belum Fully Invoiced / Belum Fully Billed / Belum Keduanya. Jika sudah keduanya, muncul Tahun Pembayaran Terakhir.")}
                {renderSortableHeader('EC CRM External', 'ec_crm_external')}
                {renderSortableHeader('EC CRM Internal', 'ec_crm_internal')}
                {renderSortableHeader('EC CRM Lead', 'ec_crm_lead')}
                {showComSales && renderSortableHeader('Com Sales', 'sc_sales', undefined, "Sales Commission (GP_INV * %COM * %LeadType * LevellingSales)")}
                {showComSalesSupport && renderSortableHeader('Com Sales Support', 'sc_ss', undefined, "Sales Support Commission (0.5% or Retail Logic)")}
                {showComSolusi && renderSortableHeader('Com Solusi', 'sc_solusi', undefined, "Solusi Commission (GP_INV * %COM * %LeadType * LevellingSolusi)")}
                {showComSales && renderSortableHeader('Com Sales > 1M', 'sc_sales_1m', undefined, "Sales Commission > 1M (2/3 * 1% * Omset * %LeadType * %Overdue)")}
                {showComSolusi && renderSortableHeader('Com Solusi > 1M', 'sc_solusi_1m', undefined, "Solusi Commission > 1M (1/3 * 1% * Omset * %LeadType * %Overdue)")}
                {showComPMO && renderSortableHeader('Com PMO', 'sc_pmo', undefined, "PMO Commission (GP_INV * %COM * %LeadType * 0.01)")}
                {showComITManager && renderSortableHeader('Com IT Manager', 'sc_it_mngr', undefined, "IT Manager Commission (GP_INV * %COM * %LeadType * 0.02)")}
                {showComITSPV && renderSortableHeader('Com IT SPV', 'sc_it_spv', undefined, "IT Supervisor Commission (GP_INV * %COM * %LeadType * 0.02)")}
                {showComITEngineer && renderSortableHeader('Com IT Engineer', 'sc_it', undefined, "IT Engineer Commission (GP_INV * %COM * %LeadType * 0.01)")}
                {renderSortableHeader('Status Pencairan', 'is_disbursed')}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {displayData.map((row, i) => renderRow(row, i))}
              {displayData.length === 0 && (
                <tr>
                  <td colSpan={60} className="px-6 py-8 text-center text-slate-500">No data found matching your search.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="bg-white px-4 py-3 border-t border-slate-200 text-sm text-slate-600 flex justify-between items-center">
          <span className="italic text-xs text-slate-400">Click column headers to sort</span>
          <div className="flex items-center space-x-4">
            <button onClick={() => fetchData()} className="text-slate-500 hover:text-slate-700 transition-colors" title="Refresh">
              <RefreshCcw size={16} />
            </button>
            <span className="font-medium">
              {sortedData.length === 0 ? 0 : ((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, sortedData.length)} / {sortedData.length}
            </span>
            <div className="flex items-center space-x-1">
              <button
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1 text-slate-500 hover:text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages || totalPages === 0}
                className="p-1 text-slate-500 hover:text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
