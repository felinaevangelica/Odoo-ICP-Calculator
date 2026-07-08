export interface ICPDataRow {
  analytic_account_id: string;
  opportunity_id?: string;
  so_date: string;
  so_number: string;
  so_total_untaxed: number;
  so_gross_profit: number;
  so_gross_profit_percent: number;
  po_date: string;
  invoice_date: string;
  v_code: string;
  invoice_number: string;
  customer_name: string;
  revenue: number;
  cogs: number;
  expenses: number;
  expenses_2: number;
  kickback: number;
  pph_2_percent: number;
  gp_inv: number;
  gp_inv_percent: number;
  crm_ec_external: string;
  crm_ec_internal: string;
  crm_ec_crm_lead: string;
  top_days: string;
  due_date: string;
  payment_status: string;
  lead_type: string;
  installation: string;
  presales: string;
  crm_internal_lead: string;
  crm_external_lead: string;
  crm_lead: string;
  s_support_name: string;
  solusi_name: string;
  pm_name: string;
  it_mngr_name: string;
  it_spv_name: string;
  it_name: string;
  over_due_days: number | string;
  com_percent: number;
  month_so: number;
  year_so: number;
  payment_percent: number;
  invoice_status: string;
  po_status: string;
  month_pay: number;
  year_pay: number;
  is_disbursed: boolean;
  
  // New fields
  cek_gp_inv_12: boolean;
  so_untx_50jt: boolean;
  so_untx_1m: boolean;
  levelling_sales: string;
  levelling_solusi: string;
  
  // Calculated fields
  sc_sales: number | string;
  sc_sales_tooltip: string;
  sc_solusi: number | string;
  sc_solusi_tooltip: string;
  sc_ss: number | string;
  sc_ss_tooltip: string;
  sc_pmo: number | string;
  sc_pmo_tooltip: string;
  sc_it_mngr: number | string;
  sc_it_mngr_tooltip: string;
  sc_it_spv: number | string;
  sc_it_spv_tooltip: string;
  sc_it: number | string;
  sc_it_tooltip: string;
  sc_sales_1m: number | string;
  sc_sales_1m_tooltip: string;
  sc_solusi_1m: number | string;
  sc_solusi_1m_tooltip: string;
  ec_crm_external_tooltip?: string;
  ec_crm_internal_tooltip?: string;
  ec_crm_lead_tooltip?: string;
}

export class ICPEngine {
  static getLeadTypeMultiplier(leadType: string): number {
    const type = (leadType || '').toLowerCase();
    if (type.includes('petra')) return 0.5;
    if (type.includes('project corporate')) return 0.5;
    if (type.includes('project')) return 1.0;
    if (type.includes('retail')) return 0.5;
    return 1.0;
  }

  static getOverdueMultiplier(isRetail: boolean, overdueDays: number, topDays: string, isProjectBesar: boolean = false, has50PercentDP: boolean = false): number {
    const isCBD = topDays.toLowerCase().includes('cbd') || topDays.toLowerCase().includes('cod') || topDays === '0';
    
    let multiplier = 0;
    const od = overdueDays;

    if (isRetail) {
      if (od <= 30) multiplier = 1.0;
      else if (od >= 31 && od <= 45) multiplier = 0.75;
      else if (od >= 46 && od <= 60) multiplier = 0.50;
      else if (od >= 61 && od <= 75) multiplier = 0.25;
      else multiplier = 0.0;
      
      if (isCBD && od === 0) return 1.2;
    } else if (isProjectBesar) {
      if (od === 0 && isCBD && has50PercentDP) return 1.10;
      else if (od === 0 && isCBD) return 1.0;
      else if (od <= 60) multiplier = 1.0;
      else if (od >= 61 && od <= 90) multiplier = 0.75;
      else if (od >= 91 && od <= 120) multiplier = 0.50;
      else multiplier = 0.25; 
    } else {
      // Project
      if (od <= 30) multiplier = 1.0;
      else if (od >= 31 && od <= 75) multiplier = 0.75;
      else if (od >= 76 && od <= 90) multiplier = 0.50;
      else if (od >= 91 && od <= 105) multiplier = 0.25;
      else multiplier = 0.0;
      
      if (isCBD && od === 0) return 1.2;
    }
    
    // Apply TOP condition modifiers from the old formula if needed, though they seem obsolete, let's keep them for safety on normal projects
    if (!isCBD && topDays.endsWith('25%')) {
      multiplier *= 1.05;
    } else if (!isCBD && topDays.endsWith('50%')) {
      multiplier *= 1.10;
    }
    
    return multiplier;
  }

  static calculateRow(row: any, ytdSalesGP: number, ytdSolusiGP: number): ICPDataRow {
    const revenue = row.revenue || 0;
    const cogs = row.cogs || 0;
    const expenses = row.expenses || 0;
    const expenses_2 = row.expenses_2 || 0;
    const kickback = row.kickback || 0;
    const pph = row.pph_2_percent || 0;
    
    // gp_inv uses so_total_untaxed as instructed: "hanya perhitungan margin nya yang ambil dari so total untaxed. GP_INV -> ini yg diubah"
    const so_untaxed = 'so_total_untaxed' in row && row.so_total_untaxed ? row.so_total_untaxed : revenue;
    
    const gp_inv = so_untaxed - cogs - expenses - expenses_2 - kickback - Math.abs(pph);
    let gp_inv_percent = so_untaxed > 0 ? gp_inv / so_untaxed : 0;
    
    const isRetail = (row.lead_type || '').toLowerCase().includes('retail');

    // Jika terdapat Project Jasa yang dikerjakan sendiri/untung 100% (atau hampir 100% karena COGS = 0) maka sales GPin% nya akan diganti menjadi 50%
    if (gp_inv_percent >= 1.0 || (!isRetail && cogs === 0 && gp_inv_percent > 0.5)) {
      gp_inv_percent = 0.5;
    }
    
    const leadTypeMult = this.getLeadTypeMultiplier(row.lead_type);
    const isProjectBesar = row.revenue >= 1000000000 && gp_inv >= 200000000 && gp_inv_percent > 0.15;
    const has50PercentDP = row.dp_percentage ? row.dp_percentage >= 0.5 : false;
    const overdueMult = this.getOverdueMultiplier(isRetail, row.over_due_days || 0, row.top_days || '', isProjectBesar, has50PercentDP);

    let sc_sales = 0, sc_solusi = 0, sc_ss = 0, sc_pmo = 0, sc_it_mngr = 0, sc_it_spv = 0, sc_it = 0;
    let tt_sales = '', tt_solusi = '', tt_ss = '', tt_pmo = '', tt_it_mngr = '', tt_it_spv = '', tt_it = '';
    
    let sc_sales_1m: number | string = '-';
    let sc_solusi_1m: number | string = '-';
    let tt_sales_1m = '';
    let tt_solusi_1m = '';
    
    let ec_crm_external: number | string = '-';
    let ec_crm_internal: number | string = '-';
    let ec_crm_lead: number | string = '-';
    let tt_ec_external = '';
    let tt_ec_internal = '';
    let tt_ec_lead = '';

    // Threshold Check
    if (revenue < 50000000 && gp_inv_percent < 0.05 && gp_inv < 5000000) {
      tt_sales = tt_solusi = tt_ss = tt_pmo = tt_it_mngr = tt_it_spv = tt_it = '[Threshold Not Met] Revenue < 50m AND Margin < 5% AND Profit < 5m';
      tt_ec_external = tt_ec_internal = tt_ec_lead = '[Threshold Not Met] Revenue < 50m AND Margin < 5% AND Profit < 5m';
    } else {
      const gpPctStr = `${(gp_inv_percent * 100).toFixed(2)}%`;
      const revStr = `Rp ${Math.round(revenue).toLocaleString('id-ID')}`;
      const profStr = `Rp ${Math.round(gp_inv).toLocaleString('id-ID')}`;
      const leadStr = `${(leadTypeMult * 100).toFixed(0)}%`;
      const odStr = `${(overdueMult * 100).toFixed(0)}%`;

      // --- BASE SALES LOGIC ---
      let salesLevel = 0.01;
      let salesLevelStr = '1%';
      if (ytdSalesGP >= 1000000000 && gp_inv_percent >= 0.10) {
        salesLevel = 0.07;
        salesLevelStr = '7%';
      } else if (ytdSalesGP >= 500000000 && gp_inv_percent >= 0.08) {
        salesLevel = 0.035;
        salesLevelStr = '3.5%';
      }

      if (row.levelling_sales && row.levelling_sales !== '-') {
        const parsed = parseFloat(row.levelling_sales.replace('%', '').trim());
        if (!isNaN(parsed)) {
          salesLevel = parsed / 100;
          salesLevelStr = `${parsed}%`;
        }
      }

      let base_sc_sales = 0;
      if (isRetail) {
        base_sc_sales = 0.01 * (gp_inv_percent / 0.12) * gp_inv * leadTypeMult * overdueMult;
        tt_sales = `[Retail] ((GP% / 12%) * 1% * Profit * LeadType * Overdue) = (${gpPctStr} / 12%) * 1% * ${profStr} * ${leadStr} * ${odStr}`;
      } else {
        base_sc_sales = (gp_inv_percent / 0.12) * salesLevel * gp_inv * leadTypeMult * overdueMult;
        tt_sales = `[Project] ((GP% / 12%) * Level * Profit * LeadType * Overdue) = (${gpPctStr} / 12%) * ${salesLevelStr} * ${profStr} * ${leadStr} * ${odStr}`;
      }
      
      // --- CRM LEAD LOGIC ---
      const hasInternal = row.crm_internal_lead && row.crm_internal_lead !== '-';
      
      // Check if nominal EC is provided (from simulation or future Odoo field)
      const hasNominalEc = row.ec_nominal !== undefined && row.ec_nominal > 0;
      const hasExternal = hasNominalEc || (row.crm_external_lead && row.crm_external_lead !== '-');
      const hasCrmLead = row.crm_lead && row.crm_lead !== '-';
      
      const hasInternalOrCrm = hasInternal || hasCrmLead;
      
      // Calculate EC Base (External Commission Base)
      let ec_base = 0;
      let tt_ec_base = '';
      
      if (hasNominalEc) {
        ec_base = row.ec_nominal;
        tt_ec_base = `[Nominal Input] Rp ${ec_base.toLocaleString('id-ID')}`;
      } else {
        if (isRetail) {
          ec_base = 0.01 * (gp_inv_percent / 0.12) * gp_inv * leadTypeMult;
          tt_ec_base = `[Retail] ((GP% / 12%) * 1% * Profit * LeadType) = (${gpPctStr} / 12%) * 1% * ${profStr} * ${leadStr}`;
        } else {
          ec_base = (gp_inv_percent / 0.12) * salesLevel * gp_inv * leadTypeMult;
          tt_ec_base = `[Project] ((GP% / 12%) * Level * Profit * LeadType) = (${gpPctStr} / 12%) * ${salesLevelStr} * ${profStr} * ${leadStr}`;
        }
      }

      if (!hasExternal) {
        if (hasInternal && hasCrmLead) {
          sc_sales = base_sc_sales * (1/3);
          ec_crm_internal = base_sc_sales * (1/3);
          ec_crm_lead = base_sc_sales * (1/3);
          tt_sales += ` | [Split 1/3] Sales, Internal, CRM`;
          tt_ec_internal = `${tt_sales} | [Split 1/3] Internal`;
          tt_ec_lead = `${tt_sales} | [Split 1/3] CRM Lead`;
        } else if (hasInternalOrCrm) {
          sc_sales = base_sc_sales * 0.5;
          if (hasInternal) {
            ec_crm_internal = base_sc_sales * 0.5;
            tt_ec_internal = `${tt_sales} | [Split 1/2] Internal`;
          }
          if (hasCrmLead) {
            ec_crm_lead = base_sc_sales * 0.5;
            tt_ec_lead = `${tt_sales} | [Split 1/2] CRM Lead`;
          }
          tt_sales += ` | [Split 1/2] Sales, Internal/CRM`;
        } else {
          sc_sales = base_sc_sales;
        }
      } else {
        // Has External
        sc_sales = base_sc_sales; // Sales sesuai standar ICP
        
        if (hasInternal && hasCrmLead) {
          ec_crm_external = ec_base * (2/3);
          ec_crm_internal = (ec_base * (1/3)) / 2;
          ec_crm_lead = (ec_base * (1/3)) / 2;
          tt_ec_external = `${tt_ec_base} | [Split 2/3] External`;
          tt_ec_internal = `${tt_ec_base} | [Split 1/6] Internal`;
          tt_ec_lead = `${tt_ec_base} | [Split 1/6] CRM Lead`;
        } else if (hasInternalOrCrm) {
          ec_crm_external = ec_base * (2/3);
          tt_ec_external = `${tt_ec_base} | [Split 2/3] External`;
          if (hasInternal) {
            ec_crm_internal = ec_base * (1/3);
            tt_ec_internal = `${tt_ec_base} | [Split 1/3] Internal`;
          }
          if (hasCrmLead) {
            ec_crm_lead = ec_base * (1/3);
            tt_ec_lead = `${tt_ec_base} | [Split 1/3] CRM Lead`;
          }
        } else {
          ec_crm_external = ec_base;
          tt_ec_external = `${tt_ec_base} | [Full] External`;
        }
      }

      // --- SOLUSI LOGIC ---
      let solusiLevel = 0.01;
      let solusiLevelStr = '1%';
      if (ytdSolusiGP >= 2000000000) {
        solusiLevel = 0.02;
        solusiLevelStr = '2%';
      } else if (ytdSolusiGP >= 1000000000) {
        solusiLevel = 0.015;
        solusiLevelStr = '1.5%';
      }

      if (row.levelling_solusi && row.levelling_solusi !== '-') {
        const parsed = parseFloat(row.levelling_solusi.replace('%', '').trim());
        if (!isNaN(parsed)) {
          solusiLevel = parsed / 100;
          solusiLevelStr = `${parsed}%`;
        }
      }

      sc_solusi = (gp_inv_percent / 0.12) * solusiLevel * gp_inv * leadTypeMult;
      tt_solusi = `[Project] ((GP% / 12%) * Level * Profit * LeadType) = (${gpPctStr} / 12%) * ${solusiLevelStr} * ${profStr} * ${leadStr}`;

        if (isProjectBesar) {
          sc_solusi *= overdueMult;
          tt_solusi += ` * ${odStr} (Project Besar Overdue Penalty)`;
        }

      // --- SALES N SOLUSI 1M LOGIC ---
      if (revenue >= 1000000000 && gp_inv_percent >= 0.12) {
        sc_sales_1m = (2/3) * 0.01 * revenue * leadTypeMult * overdueMult;
        tt_sales_1m = `[Exception >1B] (2/3 * 1% * Revenue * LeadType * Overdue) = 2/3 * 1% * ${revStr} * ${leadStr} * ${odStr}`;
        
        sc_solusi_1m = (1/3) * 0.01 * revenue * leadTypeMult * overdueMult;
        tt_solusi_1m = `[Exception >1B] (1/3 * 1% * Revenue * LeadType * Overdue) = 1/3 * 1% * ${revStr} * ${leadStr} * ${odStr}`;
      }

      // --- OTHER TEAMS LOGIC ---
      const calcTeam = (tarif: number, tarifStr: string) => {
        let val = 0;
        let tt = '';
        if (gp_inv_percent < 0.12) {
          val = (gp_inv_percent / 0.12) * tarif * gp_inv * leadTypeMult;
          tt = `[Margin < 12%] ((GP% / 12%) * Tarif * Profit * LeadType) = (${gpPctStr} / 12%) * ${tarifStr} * ${profStr} * ${leadStr}`;
        } else {
          val = tarif * gp_inv * leadTypeMult;
          tt = `[Margin >= 12%] (Tarif * Profit * LeadType) = ${tarifStr} * ${profStr} * ${leadStr}`;
        }
        
        if (isProjectBesar) {
          val *= overdueMult;
          tt += ` * ${odStr} (Project Besar Overdue Penalty)`;
        }
        
        return { val, tt };
      };

      // Sales Support (0.5%)
      if (isRetail) {
        sc_ss = 0.01 * (gp_inv_percent / 0.12) * gp_inv * leadTypeMult * overdueMult;
        tt_ss = `[Retail] ((GP% / 12%) * 1% * Profit * LeadType * Overdue) = (${gpPctStr} / 12%) * 1% * ${profStr} * ${leadStr} * ${odStr}`;
      } else {
        const ss = calcTeam(0.005, '0.5%');
        sc_ss = ss.val; tt_ss = ss.tt;
      }

      // PMO (1%)
      const pmo = calcTeam(0.01, '1%');
      sc_pmo = pmo.val; tt_pmo = pmo.tt;

      // IT Manager (2%)
      const itm = calcTeam(0.02, '2%');
      sc_it_mngr = itm.val; tt_it_mngr = itm.tt;

      // IT SPV (2%)
      const itspv = calcTeam(0.02, '2%');
      sc_it_spv = itspv.val; tt_it_spv = itspv.tt;

      // IT Engineer (1%)
      const it = calcTeam(0.01, '1%');
      sc_it = it.val; tt_it = it.tt;
    }

    const hasName = (name: string | undefined | null) => name && name.trim() !== '' && name !== '-';

    return {
      ...row,
      gp_inv,
      gp_inv_percent,
      sc_sales: hasName(row.salesperson) ? sc_sales : '-', 
      sc_sales_tooltip: tt_sales,
      sc_solusi: hasName(row.solusi_name) ? sc_solusi : '-', 
      sc_solusi_tooltip: tt_solusi,
      sc_ss: hasName(row.s_support_name) ? sc_ss : '-', 
      sc_ss_tooltip: tt_ss,
      sc_pmo: hasName(row.pm_name) ? sc_pmo : '-', 
      sc_pmo_tooltip: tt_pmo,
      sc_it_mngr: hasName(row.it_mngr_name) ? sc_it_mngr : '-', 
      sc_it_mngr_tooltip: tt_it_mngr,
      sc_it_spv: hasName(row.it_spv_name) ? sc_it_spv : '-', 
      sc_it_spv_tooltip: tt_it_spv,
      sc_it: hasName(row.it_name) ? sc_it : '-', 
      sc_it_tooltip: tt_it,
      sc_sales_1m: hasName(row.salesperson) ? sc_sales_1m : '-', 
      sc_sales_1m_tooltip: tt_sales_1m,
      sc_solusi_1m: hasName(row.solusi_name) ? sc_solusi_1m : '-', 
      sc_solusi_1m_tooltip: tt_solusi_1m,
      ec_crm_external,
      ec_crm_internal,
      ec_crm_lead,
      ec_crm_external_tooltip: tt_ec_external,
      ec_crm_internal_tooltip: tt_ec_internal,
      ec_crm_lead_tooltip: tt_ec_lead
    };
  }
}
