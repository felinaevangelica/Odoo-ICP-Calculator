import React, { useState, useEffect } from 'react';
import { RefreshCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSync } from '../context/SyncContext';

export function Target({ type }: { type: 'sales' | 'solusi' }) {
  const { user, users } = useAuth();
  const { lastSyncTime, isSyncing } = useSync();
  const [year, setYear] = useState(new Date().getFullYear());
  const [selectedUserEmail, setSelectedUserEmail] = useState(type === 'sales' ? 'all_sales' : 'all_solusi');
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalData, setModalData] = useState<{ isOpen: boolean; title: string; details: any[]; field: string }>({
    isOpen: false,
    title: '',
    details: [],
    field: ''
  });

  useEffect(() => {
    if (user) {
      const isAdmin = user.role === 'Administrator' || user.role === 'Finance';
      if (isAdmin) {
        setSelectedUserEmail(type === 'sales' ? 'all_sales' : 'all_solusi');
      } else {
        setSelectedUserEmail(user.email);
      }
    }
  }, [user, type]);

  const fetchData = async (silent = false) => {
    if (!selectedUserEmail) return;
    if (!silent) setLoading(true);
    try {
      const response = await fetch(`/api/dashboard?email=${encodeURIComponent(selectedUserEmail)}`);
      const result = await response.json();
      setData(result);
    } catch (error) {
      console.error('Error fetching target data:', error);
    } finally {
      if (!silent) setLoading(false);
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

  const isAdminOrFinance = user?.role === 'Administrator' || user?.role === 'Finance';
  const targetUsers = users.filter(u => u.role.toLowerCase() === type || (type === 'sales' && u.email === 'lewi@visiniaga.com'));
  const selectedUser = users.find(u => u.email === selectedUserEmail);

  const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  
  // Group data by month for the selected year
  const monthlyData = months.map((m, i) => {
    const monthNum = i + 1;
    const monthRows = data.filter(r => r.year_so === year && r.month_so === monthNum);
    
    const so_gp = monthRows.reduce((sum, r) => sum + (r.so_gross_profit || 0), 0);
    const so_untx = monthRows.reduce((sum, r) => sum + (r.so_total_untaxed || 0), 0);
    const gp_inv = monthRows.reduce((sum, r) => sum + (r.gp_inv || 0), 0);
    
    return {
      month: m,
      so_gp,
      so_untx,
      gp_inv,
      details: monthRows
    };
  });

  let akm_so_gp = 0;
  let akm_so_untx = 0;
  let akm_gp_inv = 0;

  const formatCurrency = (val: number) => {
    return 'Rp. ' + new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(val);
  };

  const generateTooltip = (details: any[], field: string) => {
    if (!details || details.length === 0) return 'Tidak ada data';
    return details
      .filter(d => d[field])
      .map(d => `${d.so_number || 'No SO'} (${d.analytic_account_id || 'No Analytic'}): ${formatCurrency(d[field])}`)
      .join('\n');
  };

  const openModal = (details: any[], title: string, field: string) => {
    setModalData({ isOpen: true, title, details, field });
  };

  const closeModal = () => {
    setModalData({ ...modalData, isOpen: false });
  };

  const isAllTeam = selectedUserEmail === 'all_sales' || selectedUserEmail === 'all_solusi';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div className="flex items-center space-x-4">
          <h3 className="text-lg font-semibold text-slate-800">
            Target {type === 'sales' ? 'Sales' : 'Solusi'} - {isAllTeam ? `All ${type === 'sales' ? 'Sales' : 'Solusi'} Team` : selectedUser?.name}
          </h3>
          {isAdminOrFinance && (
            <select
              value={selectedUserEmail}
              onChange={e => setSelectedUserEmail(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value={type === 'sales' ? 'all_sales' : 'all_solusi'}>All {type === 'sales' ? 'Sales' : 'Solusi'} Team</option>
              <optgroup label={`${type === 'sales' ? 'Sales' : 'Solusi'} Team`}>
                {targetUsers.map(u => (
                  <option key={u.id} value={u.email}>{u.name} ({u.email === 'lewi@visiniaga.com' ? 'Sales' : u.role})</option>
                ))}
              </optgroup>
            </select>
          )}
        </div>
        <div className="flex items-center space-x-3">
          <label className="text-sm font-medium text-slate-600">Tahun:</label>
          <select 
            value={year}
            onChange={e => setYear(Number(e.target.value))}
            className="border border-slate-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
          >
            {[2023, 2024, 2025, 2026].map(y => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        {loading || isSyncing ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-4">
            <RefreshCcw className="animate-spin text-emerald-600" size={32} />
            <p className="text-slate-600 font-medium">
              {isSyncing ? 'Syncing latest data...' : 'Loading data...'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-xs text-slate-700 uppercase bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 font-semibold">Bulan</th>
                  <th className="px-6 py-4 font-semibold text-right">SO GP</th>
                  <th className="px-6 py-4 font-semibold text-right">Akm SO GP</th>
                  <th className="px-6 py-4 font-semibold text-right">SO UNTX</th>
                  <th className="px-6 py-4 font-semibold text-right">Akm SO UNTX</th>
                  <th className="px-6 py-4 font-semibold text-right">GP INV</th>
                  <th className="px-6 py-4 font-semibold text-right">Akm GP INV</th>
                  {!isAllTeam && (
                    <th className="px-6 py-4 font-semibold text-center">Leveling ICP</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {monthlyData.map((row, i) => {
                  akm_so_gp += row.so_gp;
                  akm_so_untx += row.so_untx;
                  akm_gp_inv += row.gp_inv;
                  
                  let leveling = '0%';
                  if (type === 'sales') {
                    if (akm_so_gp >= 1000000000) {
                      leveling = '7%';
                    } else if (akm_so_gp >= 500000000) {
                      leveling = '3.5%';
                    } else {
                      leveling = '1%';
                    }
                  } else {
                    if (akm_gp_inv >= 2000000000) leveling = '2%';
                    else if (akm_gp_inv >= 1000000000) leveling = '1.5%';
                    else leveling = '1%';
                  }

                  return (
                    <tr key={i} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-slate-900">{row.month}</td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => openModal(row.details, `Detail SO GP - ${row.month} ${year} (${row.details.length} SO)`, 'so_gross_profit')}
                          className="cursor-pointer border-b border-dashed border-slate-400 hover:text-emerald-600 transition-colors text-right w-full"
                        >
                          {formatCurrency(row.so_gp)}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-slate-700">{formatCurrency(akm_so_gp)}</td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => openModal(row.details, `Detail SO UNTX - ${row.month} ${year} (${row.details.length} SO)`, 'so_total_untaxed')}
                          className="cursor-pointer border-b border-dashed border-slate-400 hover:text-emerald-600 transition-colors text-right w-full"
                        >
                          {formatCurrency(row.so_untx)}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-slate-700">{formatCurrency(akm_so_untx)}</td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => openModal(row.details, `Detail GP INV - ${row.month} ${year} (${row.details.length} SO)`, 'gp_inv')}
                          className="cursor-pointer border-b border-dashed border-slate-400 hover:text-emerald-600 transition-colors text-right w-full"
                        >
                          {formatCurrency(row.gp_inv)}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right font-medium text-emerald-600">{formatCurrency(akm_gp_inv)}</td>
                      {!isAllTeam && (
                        <td className="px-6 py-4 text-center">
                          <span className={`inline-flex items-center justify-center px-3 py-1 rounded-full font-bold text-xs ${leveling === '0%' ? 'bg-slate-100 text-slate-500' : 'bg-indigo-100 text-indigo-700'}`}>
                            {leveling}
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {type === 'sales' && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 text-sm text-blue-800 space-y-3">
          <h4 className="font-bold text-blue-900 flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            Keterangan Leveling ICP Sales
          </h4>
          <div className="space-y-4">
            <div>
              <p className="font-semibold text-blue-900">Level 1%</p>
              <p className="text-blue-700 mb-1">Syarat Project: Omset &gt; 50jt <strong>ATAU</strong> GPin &gt; 5% <strong>ATAU</strong> Profit &gt; 5jt</p>
              <code className="block bg-blue-100/50 px-3 py-2 rounded text-xs font-mono text-blue-800">
                Rumus: (GPin% / 12%) × 1% × Profit × %Lead_Type × %Overdue
              </code>
            </div>
            
            <div>
              <p className="font-semibold text-blue-900">Level 3.5%</p>
              <p className="text-blue-700 mb-1">Syarat: Akumulasi Total GP &ge; 500 Juta. <span className="italic">(Jika GPin project &lt; 8%, maka project tersebut turun ke Level 1%)</span></p>
              <code className="block bg-blue-100/50 px-3 py-2 rounded text-xs font-mono text-blue-800">
                Rumus: (GPin% / 12%) × 3.5% × Profit × %Lead_Type × %Overdue
              </code>
            </div>

            <div>
              <p className="font-semibold text-blue-900">Level 7%</p>
              <p className="text-blue-700 mb-1">Syarat: Akumulasi Total GP &ge; 1 Miliar. <span className="italic">(Jika GPin project &lt; 10%, maka project tersebut turun ke Level 1%)</span></p>
              <code className="block bg-blue-100/50 px-3 py-2 rounded text-xs font-mono text-blue-800">
                Rumus: (GPin% / 12%) × 7% × Profit × %Lead_Type × %Overdue
              </code>
            </div>
          </div>
          <p className="mt-4 text-xs italic text-blue-600 border-t border-blue-200 pt-3">
            * Leveling pada tabel di atas menunjukkan <strong>Tier Maksimal</strong> yang dicapai berdasarkan Akumulasi GP pada bulan tersebut. Perhitungan aktual ICP dilakukan per project (analytic) berdasarkan GPin masing-masing project.
          </p>
        </div>
      )}

      {type === 'solusi' && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 text-sm text-indigo-800 space-y-3">
          <h4 className="font-bold text-indigo-900 flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            Keterangan Leveling ICP Solusi
          </h4>
          <div className="space-y-4">
            <div>
              <p className="font-semibold text-indigo-900">Level 1%</p>
              <p className="text-indigo-700 mb-1">Syarat Project: Omset &gt; 50jt <strong>ATAU</strong> GPin &gt; 5% <strong>ATAU</strong> Profit &gt; 5jt</p>
              <code className="block bg-indigo-100/50 px-3 py-2 rounded text-xs font-mono text-indigo-800">
                Rumus: (GPin% / 12%) × 1% × Profit × %Lead_Type
              </code>
            </div>
            
            <div>
              <p className="font-semibold text-indigo-900">Level 1.5%</p>
              <p className="text-indigo-700 mb-1">Syarat: Akumulasi Total GP &ge; 1 Miliar.</p>
              <code className="block bg-indigo-100/50 px-3 py-2 rounded text-xs font-mono text-indigo-800">
                Rumus: (GPin% / 12%) × 1.5% × Profit × %Lead_Type
              </code>
            </div>

            <div>
              <p className="font-semibold text-indigo-900">Level 2%</p>
              <p className="text-indigo-700 mb-1">Syarat: Akumulasi Total GP &ge; 2 Miliar.</p>
              <code className="block bg-indigo-100/50 px-3 py-2 rounded text-xs font-mono text-indigo-800">
                Rumus: (GPin% / 12%) × 2% × Profit × %Lead_Type
              </code>
            </div>
          </div>
          <p className="mt-4 text-xs italic text-indigo-600 border-t border-indigo-200 pt-3">
            * Leveling pada tabel di atas menunjukkan <strong>Tier Maksimal</strong> yang dicapai berdasarkan Akumulasi GP pada bulan tersebut. Perhitungan aktual ICP dilakukan per project (analytic) berdasarkan GPin masing-masing project.
          </p>
        </div>
      )}

      {modalData.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={closeModal}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center p-4 border-b border-slate-200">
              <h3 className="text-lg font-semibold text-slate-800">{modalData.title}</h3>
              <button onClick={closeModal} className="text-slate-500 hover:text-slate-700">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase bg-slate-50">
                  <tr>
                    <th className="px-4 py-2">SO Number</th>
                    <th className="px-4 py-2">Analytic Account</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {modalData.details.filter(d => d[modalData.field]).length > 0 ? (
                    modalData.details.filter(d => d[modalData.field]).map((d, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-medium text-slate-800">{d.so_number || '-'}</td>
                        <td className="px-4 py-2 text-slate-600">{d.analytic_account_id || '-'}</td>
                        <td className="px-4 py-2 text-right font-medium text-slate-700">{formatCurrency(d[modalData.field])}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-slate-500">Tidak ada data</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
