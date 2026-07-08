import React, { useState, useMemo } from 'react';
import { ICPEngine } from '../services/icpEngine';
import { useAuth } from '../context/AuthContext';

export function Simulation() {
  const { user } = useAuth();
  const [untaxed, setUntaxed] = useState<number>(0);
  const [gp, setGp] = useState<number>(0);
  const [leadType, setLeadType] = useState<string>('All Project');
  const [topDays, setTopDays] = useState<string>('30');
  const [overdue, setOverdue] = useState<number>(15);
  const [has50PercentDP, setHas50PercentDP] = useState<boolean>(false);
  const [isInstalasi, setIsInstalasi] = useState<boolean>(true);
  const [levellingSales, setLevellingSales] = useState<string>('1%');
  const [levellingSolusi, setLevellingSolusi] = useState<string>('1%');
  
  const [hasCrmExternal, setHasCrmExternal] = useState<boolean>(false);
  const [hasEc, setHasEc] = useState<boolean>(false);
  const [nominalEc, setNominalEc] = useState<number>(0);
  const [hasCrmInternal, setHasCrmInternal] = useState<boolean>(false);
  const [hasCrmLead, setHasCrmLead] = useState<boolean>(false);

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

  const gpPercent = untaxed > 0 ? gp / untaxed : 0;
  const isRetail = leadType.toLowerCase().includes('retail');
  const isProjectBesar = untaxed >= 1000000000 && gp >= 200000000 && gpPercent > 0.15 && !isRetail;

  const result = useMemo(() => {
    // Create a mock row for ICPEngine
    const mockRow = {
      revenue: untaxed,
      cogs: untaxed - gp, // gp = revenue - cogs (assuming no expenses for simulation)
      expenses: 0,
      expenses_2: 0,
      kickback: 0,
      pph_2_percent: 0,
      dp_percentage: has50PercentDP ? 0.5 : 0,
      lead_type: leadType,
      over_due_days: overdue,
      top_days: topDays,
      levelling_sales: levellingSales,
      levelling_solusi: levellingSolusi,
      has_ec: hasEc,
      ec_nominal: hasEc ? nominalEc : 0,
      crm_internal_lead: hasCrmInternal ? 'Yes' : '-',
      crm_lead: hasCrmLead ? 'Yes' : '-',
      // Mock names to ensure calculation runs
      salesperson: 'Mock Sales',
      solusi_name: !isRetail ? 'Mock Solusi' : '-',
      s_support_name: 'Mock SS',
      pm_name: (!isRetail && isInstalasi) ? 'Mock PM' : '-',
      it_mngr_name: (!isRetail && isInstalasi) ? 'Mock IT Mngr' : '-',
      it_spv_name: (!isRetail && isInstalasi) ? 'Mock IT SPV' : '-',
      it_name: (!isRetail && isInstalasi) ? 'Mock IT' : '-',
    };

    // We pass 0 for YTD since we are using explicit levelling inputs
    return ICPEngine.calculateRow(mockRow, 0, 0);
  }, [untaxed, gp, leadType, overdue, topDays, isInstalasi, levellingSales, levellingSolusi, hasEc, nominalEc, hasCrmInternal, hasCrmLead, isRetail, has50PercentDP]);

  const formatCurrency = (val: any) => {
    if (typeof val === 'number') {
      return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(val);
    }
    return val;
  };

  return (
    <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="p-6 border-b border-slate-200 bg-slate-50">
        <h2 className="text-xl font-semibold text-slate-800">Simulasi Perhitungan ICP</h2>
        <p className="text-sm text-slate-500 mt-1">Masukkan nilai untuk mensimulasikan hasil komisi ICP.</p>
      </div>

      <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Inputs */}
        <div className="space-y-6">
          <h3 className="text-lg font-medium text-slate-800 border-b pb-2">Input Data</h3>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Untaxed (Revenue)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-slate-500 sm:text-sm">Rp</span>
                </div>
                <input 
                  type="text" 
                  value={untaxed === 0 ? '' : untaxed.toLocaleString('id-ID')} 
                  onChange={e => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    setUntaxed(val ? parseInt(val, 10) : 0);
                  }}
                  className="w-full pl-10 border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                  placeholder="0"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Gross Profit (GP)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <span className="text-slate-500 sm:text-sm">Rp</span>
                </div>
                <input 
                  type="text" 
                  value={gp === 0 ? '' : gp.toLocaleString('id-ID')} 
                  onChange={e => {
                    const val = e.target.value.replace(/[^0-9]/g, '');
                    setGp(val ? parseInt(val, 10) : 0);
                  }}
                  className="w-full pl-10 border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                  placeholder="0"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">GP Percent</label>
              <div className="w-full bg-slate-100 border border-slate-200 rounded-md px-3 py-2 text-sm text-slate-600 font-medium">
                {(gpPercent * 100).toFixed(2)}%
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lead Type</label>
              <select 
                value={leadType} 
                onChange={e => {
                  const newLeadType = e.target.value;
                  setLeadType(newLeadType);
                  if (newLeadType.includes('Retail')) {
                    setTopDays('0');
                    setOverdue(0);
                  } else {
                    setTopDays('30');
                    setOverdue(15);
                  }
                }}
                className="w-full border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
              >
                <option value="All Project">All Project (100%)</option>
                <option value="Project Petra">Project Petra (50%)</option>
                <option value="Project Corporate">Project Corporate (50%)</option>
                <option value="Retail">Retail (50%)</option>
                <option value="Retail Petra">Retail Petra (50%)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Term of Payment (TOP)</label>
              <select 
                value={topDays} 
                onChange={e => setTopDays(e.target.value)}
                className="w-full border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
              >
                <option value="0">0 Days / CBD</option>
                <option value="7">7 Days</option>
                <option value="14">14 Days</option>
                <option value="30">30 Days</option>
                <option value="45">45 Days</option>
                <option value="60">60 Days</option>
                <option value="90">90 Days</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Overdue Range (Days)</label>
              <select 
                value={overdue} 
                onChange={e => setOverdue(Number(e.target.value))}
                className="w-full border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
              >
                {isRetail ? (
                  <>
                    <option value="0">0 Days (120%)</option>
                    <option value="15">1-30 Days (100%)</option>
                    <option value="38">31-45 Days (75%)</option>
                    <option value="53">46-60 Days (50%)</option>
                    <option value="68">61-75 Days (25%)</option>
                    <option value="76">&ge; 76 Days (0%)</option>
                  </>
                ) : isProjectBesar ? (
                  <>
                    <option value="0">0 Days (CBD: {topDays === '0' ? (has50PercentDP ? '110%' : '100%') : '100%'})</option>
                    <option value="15">1-30 Days (100%)</option>
                    <option value="45">31-60 Days (100%)</option>
                    <option value="75">61-90 Days (75%)</option>
                    <option value="105">91-120 Days (50%)</option>
                    <option value="135">121-151 Days (25%)</option>
                    <option value="152">&gt; 151 Days (25%)</option>
                  </>
                ) : (
                  <>
                    <option value="0">0 Days (CBD: 120%)</option>
                    <option value="15">1-30 Days (100%)</option>
                    <option value="53">31-75 Days (75%)</option>
                    <option value="83">76-90 Days (50%)</option>
                    <option value="98">91-105 Days (25%)</option>
                    <option value="106">&ge; 106 Days (0%)</option>
                  </>
                )}
              </select>
            </div>
          </div>
          
          {topDays === '0' && !isRetail && (
            <label className="flex items-start space-x-3 p-3 bg-white border border-slate-200 rounded-md cursor-pointer hover:bg-slate-50 transition-colors">
              <div className="flex items-center h-5">
                <input
                  id="dp-50"
                  type="checkbox"
                  checked={has50PercentDP}
                  onChange={(e) => setHas50PercentDP(e.target.checked)}
                  className="focus:ring-emerald-500 h-4 w-4 text-emerald-600 border-slate-300 rounded"
                />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium text-slate-700">DP &ge; 50% (Untuk CBD / 0 Hari)</span>
                <span className="text-xs text-slate-500 mt-1">Dicontang jika total invoice pertama terbayarkan &ge; 50% SO Untaxed. Berlaku untuk simulasi Project Besar.</span>
              </div>
            </label>
          )}

          <div className="grid grid-cols-2 gap-4">
            {showComSales && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Levelling Sales</label>
                <select 
                  value={levellingSales} 
                  onChange={e => setLevellingSales(e.target.value)}
                  className="w-full border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                >
                  <option value="1%">1%</option>
                  <option value="3.5%">3.5%</option>
                  <option value="7%">7%</option>
                </select>
              </div>
            )}
            {showComSolusi && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Levelling Solusi</label>
                <select 
                  value={levellingSolusi} 
                  onChange={e => setLevellingSolusi(e.target.value)}
                  className="w-full border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                >
                  <option value="1%">1%</option>
                  <option value="1.5%">1.5%</option>
                  <option value="2%">2%</option>
                </select>
              </div>
            )}
          </div>

          <div className="space-y-3 pt-2">
            
            <label className="flex items-center space-x-2">
              <input 
                type="checkbox" 
                checked={isInstalasi} 
                onChange={e => setIsInstalasi(e.target.checked)}
                disabled={isRetail}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className={`text-sm font-medium ${isRetail ? 'text-slate-400' : 'text-slate-700'}`}>Project Instalasi</span>
            </label>
            
            <div className="pt-2 border-t border-slate-100">
              <p className="text-sm font-medium text-slate-700 mb-2">CRM / External (Optional)</p>
              <div className="space-y-2">
                <div className="flex flex-col space-y-2">
                  <label className="flex items-center space-x-2">
                    <input 
                      type="checkbox" 
                      checked={hasEc} 
                      onChange={e => setHasEc(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-sm text-slate-600">Ada EC</span>
                  </label>
                  {hasEc && (
                    <div className="pl-6">
                      <label className="block text-xs font-medium text-slate-500 mb-1">Total Nominal EC</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <span className="text-slate-500 sm:text-sm">Rp</span>
                        </div>
                        <input 
                          type="text" 
                          value={nominalEc === 0 ? '' : nominalEc.toLocaleString('id-ID')} 
                          onChange={e => {
                            const val = e.target.value.replace(/[^0-9]/g, '');
                            setNominalEc(val ? parseInt(val, 10) : 0);
                          }}
                          className="w-full pl-10 border-slate-300 rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 sm:text-sm"
                          placeholder="0"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <label className="flex items-center space-x-2">
                  <input 
                    type="checkbox" 
                    checked={hasCrmInternal} 
                    onChange={e => setHasCrmInternal(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-sm text-slate-600">Ada Internal Lead</span>
                </label>
                <label className="flex items-center space-x-2">
                  <input 
                    type="checkbox" 
                    checked={hasCrmLead} 
                    onChange={e => setHasCrmLead(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="text-sm text-slate-600">Ada CRM Lead</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Outputs */}
        <div className="space-y-6 bg-slate-50 p-6 rounded-lg border border-slate-200">
          <h3 className="text-lg font-medium text-slate-800 border-b border-slate-200 pb-2">Hasil Perhitungan</h3>
          
          <div className="space-y-4">
            {showComSales && (
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-600">Com Sales</span>
                <span className="text-base font-bold text-emerald-600">{formatCurrency(result.sc_sales)}</span>
              </div>
            )}
            
            {showComSalesSupport && (
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-600">Com Sales Support</span>
                <span className="text-base font-bold text-emerald-600">{formatCurrency(result.sc_ss)}</span>
              </div>
            )}

            {!isRetail && showComSolusi && (
              <div className="flex justify-between items-center py-2 border-b border-slate-100">
                <span className="text-sm font-medium text-slate-600">Com Solusi</span>
                <span className="text-base font-bold text-emerald-600">{formatCurrency(result.sc_solusi)}</span>
              </div>
            )}

            {!isRetail && isInstalasi && (
              <>
                {showComPMO && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-sm font-medium text-slate-600">Com PMO</span>
                    <span className="text-base font-bold text-emerald-600">{formatCurrency(result.sc_pmo)}</span>
                  </div>
                )}
                {showComITManager && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-sm font-medium text-slate-600">Com IT Manager</span>
                    <span className="text-base font-bold text-emerald-600">{formatCurrency(result.sc_it_mngr)}</span>
                  </div>
                )}
                {showComITSPV && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-sm font-medium text-slate-600">Com IT SPV</span>
                    <span className="text-base font-bold text-emerald-600">{formatCurrency(result.sc_it_spv)}</span>
                  </div>
                )}
                {showComITEngineer && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-sm font-medium text-slate-600">Com IT Engineer</span>
                    <span className="text-base font-bold text-emerald-600">{formatCurrency(result.sc_it)}</span>
                  </div>
                )}
              </>
            )}

            {(hasEc || hasCrmInternal || hasCrmLead) && (
              <div className="pt-4 mt-4 border-t-2 border-slate-200">
                <h4 className="text-sm font-semibold text-slate-700 mb-3">Split EC / CRM</h4>
                {(hasEc || (hasCrmInternal && hasCrmLead && !hasEc)) && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-sm text-slate-500">EC External</span>
                    <span className="text-sm font-medium text-slate-800">{formatCurrency(result.ec_crm_external)}</span>
                  </div>
                )}
                {hasCrmInternal && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-sm text-slate-500">EC Internal</span>
                    <span className="text-sm font-medium text-slate-800">{formatCurrency(result.ec_crm_internal)}</span>
                  </div>
                )}
                {hasCrmLead && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-sm text-slate-500">EC CRM Lead</span>
                    <span className="text-sm font-medium text-slate-800">{formatCurrency(result.ec_crm_lead)}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
