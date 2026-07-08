import React from 'react';
import { BookOpen } from 'lucide-react';

export function RangkumanICP() {
  return (
    <div className="max-w-4xl mx-auto bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
      <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center space-x-3">
        <BookOpen className="text-emerald-600" size={24} />
        <div>
          <h2 className="text-xl font-semibold text-slate-800">Rangkuman ICP</h2>
          <p className="text-sm text-slate-500 mt-1">Rangkuman hitungan "Komisi 2026", all project maupun retail</p>
        </div>
      </div>

      <div className="p-6 space-y-8 text-slate-700 text-sm leading-relaxed">
        {/* Level 0% */}
        <section>
          <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">Level 0%</h3>
          <ul className="list-disc pl-5 space-y-1">
            <li>Jika omset dibawah 50jt dan margin dibawah 5% =&gt; <span className="font-semibold text-rose-600">all tidak mendapatkan icp</span></li>
          </ul>
        </section>

        {/* SALES */}
        <section>
          <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">SALES</h3>
          <ol className="list-decimal pl-5 space-y-3">
            <li>
              <span className="font-semibold">Level 1%</span> (Syarat omset diatas 50jt atau margin &gt; 5% atau profit 5jt)
              <ul className="list-disc pl-5 mt-1 text-slate-600">
                <li>(GPin% / 12%) x 1% x profit x %lead_type x %overdue</li>
              </ul>
            </li>
            <li>
              <span className="font-semibold">Level 3.5%</span> (Syarat margin minim di 8%)
              <ul className="list-disc pl-5 mt-1 text-slate-600">
                <li>Jika akumulasi total GP 500jt : (GPin% / 12%) x 3.5% x profit x %lead_type x %overdue</li>
              </ul>
            </li>
            <li>
              <span className="font-semibold">Level 7%</span> (Syarat margin minim di 10%)
              <ul className="list-disc pl-5 mt-1 text-slate-600">
                <li>Jika akumulasi total GP 1M : (GPin% / 12%) x 7% x profit x %lead_type x %overdue</li>
              </ul>
            </li>
          </ol>
        </section>

        {/* SOLUSI */}
        <section>
          <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">SOLUSI</h3>
          <ol className="list-decimal pl-5 space-y-3">
            <li>
              <span className="font-semibold">Level 1%</span> (Syarat omset diatas 50jt atau margin &gt; 5% atau profit 5jt)
              <ul className="list-disc pl-5 mt-1 text-slate-600">
                <li>(GPin% / 12%) x 1% x profit x %lead_type</li>
              </ul>
            </li>
            <li>
              <span className="font-semibold">Level 1.5%</span>
              <ul className="list-disc pl-5 mt-1 text-slate-600">
                <li>Jika akumulasi total GP 1M : (GPin% / 12%) x 1.5% x profit x %lead_type</li>
              </ul>
            </li>
            <li>
              <span className="font-semibold">Level 2%</span>
              <ul className="list-disc pl-5 mt-1 text-slate-600">
                <li>Jika akumulasi total GP 2M : (GPin% / 12%) x 2% x profit x %lead_type</li>
              </ul>
            </li>
          </ol>
        </section>

        {/* TEAM SELAIN SALES N SOLUSI */}
        <section>
          <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">TEAM SELAIN SALES N SOLUSI</h3>
          <p className="mb-2 font-medium">(Syarat omset diatas 50jt atau margin &gt; 5% atau profit 5jt)</p>
          <ol className="list-decimal pl-5 space-y-1 mb-3">
            <li>Jika margin &lt; 12% : GPin%/12% x tarif x profit x %lead_type</li>
            <li>Jika margin &gt;= 12% : tarif x profit x %lead_type</li>
          </ol>
          <ul className="list-disc pl-5 space-y-1 text-slate-600">
            <li>IT Manager mendapatkan tarif 2%</li>
            <li>IT SPV mendapatkan tarif 2%</li>
            <li>IT Engineer mendapatkan tarif 1%</li>
            <li>PMO mendapatkan tarif 1%</li>
            <li>Sales Support mendapatkan tarif 0.5%</li>
          </ul>
        </section>

        {/* SALES N SOLUSI 1M */}
        <section>
          <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">SALES N SOLUSI 1M</h3>
          <p className="mb-2 font-medium">(Syarat omset diatas 1M dan 12%)</p>
          <ol className="list-decimal pl-5 space-y-1">
            <li>Sales : 2/3 * 1% x omset x %lead_type x %overdue</li>
            <li>Solusi : 1/3 * 1% x omset x %lead_type x %overdue</li>
          </ol>
        </section>

        {/* RETAIL SALES & SALES SUPPORT */}
        <section>
          <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">RETAIL SALES & SALES SUPPORT</h3>
          <ol className="list-decimal pl-5 space-y-1">
            <li>
              <span className="font-semibold">Level 1%</span>
              <ul className="list-disc pl-5 mt-1 text-slate-600">
                <li>50% * (GPin% / 12%) x profit x %lead_type x %overdue</li>
              </ul>
            </li>
          </ol>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Lead Type */}
          <section>
            <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">Lead Type</h3>
            <ol className="list-decimal pl-5 space-y-1">
              <li>All Project = 100%</li>
              <li>All Petra = 50%</li>
              <li>Project Corporate = 50%</li>
              <li>Retail = 50%</li>
            </ol>
          </section>

          {/* NOTES */}
          <section>
            <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">NOTES</h3>
            <ul className="list-disc pl-5 space-y-1">
              <li>Yg terkena overdue hanya sales</li>
              <li>Jika terdapat Project Jasa yang dikerjakan sendiri/untung 100% maka sales GPin% nya akan diganti menjadi 50%</li>
            </ul>
          </section>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* TOP Retail */}
          <section>
            <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">TOP Retail</h3>
            <div className="space-y-6 mt-4">
              <div>
                <table className="min-w-full text-sm mt-3 border-collapse">
                  <thead>
                    <tr className="border-b-2 border-t-2 border-slate-700">
                      <th className="text-left py-1.5 font-semibold text-slate-700 w-1/2">Days</th>
                      <th className="text-left py-1.5 font-semibold text-slate-700 w-1/2">Payable Commission</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td className="py-2.5 border-b border-slate-100">0</td><td className="text-left py-2.5 border-b border-slate-100">120%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">1-30</td><td className="text-left py-2.5 border-b border-slate-100">100%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">31-45</td><td className="text-left py-2.5 border-b border-slate-100">75%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">46-60</td><td className="text-left py-2.5 border-b border-slate-100">50%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">61-75</td><td className="text-left py-2.5 border-b border-slate-100">25%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">&gt;=76</td><td className="text-left py-2.5 border-b border-slate-100">0%</td></tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* TOP Project */}
          <section>
            <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">TOP Project</h3>
            <div className="space-y-6 mt-4">
              <div>
                <span className="font-semibold text-slate-700 bg-slate-100/80 px-2 py-1 rounded text-sm mb-2 inline-block">Project Umum</span>
                <table className="min-w-full text-sm mt-1 border-collapse">
                  <thead>
                    <tr className="border-b-2 border-t-2 border-slate-700">
                      <th className="text-left py-1.5 font-semibold text-slate-700 w-1/2">Days</th>
                      <th className="text-left py-1.5 font-semibold text-slate-700 w-1/2">Payable Commission</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td className="py-2.5 border-b border-slate-100">0 (CBD)</td><td className="text-left py-2.5 border-b border-slate-100">120%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">1-30</td><td className="text-left py-2.5 border-b border-slate-100">100%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">31-75</td><td className="text-left py-2.5 border-b border-slate-100">75%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">76-90</td><td className="text-left py-2.5 border-b border-slate-100">50%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">91-105</td><td className="text-left py-2.5 border-b border-slate-100">25%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">&gt;=106</td><td className="text-left py-2.5 border-b border-slate-100">0%</td></tr>
                  </tbody>
                </table>
              </div>
              
              <div className="mt-8">
                <span className="font-semibold text-slate-700 bg-slate-100/80 px-2 py-1 rounded text-sm mb-2 inline-block">Project Besar</span>
                <div className="text-xs text-slate-600 mt-1 mb-3 bg-white p-2.5 rounded border border-slate-200 shadow-sm leading-relaxed">
                  (Syarat: SO Untaxed &gt; 1M dan Gross Profit &gt; 15% dan Profit &ge; 200jt. Berlaku untuk seluruh divisi: Sales, IT, PMO, Solusi, Sales Support)
                </div>
                <table className="min-w-full text-sm mt-1 border-collapse">
                  <thead>
                    <tr className="border-b-2 border-t-2 border-slate-700">
                      <th className="text-left py-1.5 font-semibold text-slate-700 w-1/2">Days</th>
                      <th className="text-left py-1.5 font-semibold text-slate-700 w-1/2">Payable Commission</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td className="py-2.5 border-b border-slate-100">0 hari (CBD)</td><td className="text-left py-2.5 border-b border-slate-100 font-medium">110% / 100%*</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">1-30 hari</td><td className="text-left py-2.5 border-b border-slate-100">100%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">31-60 hari</td><td className="text-left py-2.5 border-b border-slate-100">100%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">61-90 hari</td><td className="text-left py-2.5 border-b border-slate-100">75%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">91-120 hari</td><td className="text-left py-2.5 border-b border-slate-100">50%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">121-151 hari</td><td className="text-left py-2.5 border-b border-slate-100">25%</td></tr>
                    <tr><td className="py-2.5 border-b border-slate-100">&gt;151 hari</td><td className="text-left py-2.5 border-b border-slate-100">25%</td></tr>
                  </tbody>
                </table>
                <p className="text-xs text-slate-500 mt-3 italic">*Catatan 0 Hari CBD pada Project Besar: Mendapat 110% HANYA JIKA terpenuhi minimal DP 50% (dilihat dari untaxed invoice pertama terbayarkan &ge; 50% dari total untaxed SO). Jika tidak mencapai minimal 50% DP, maka 0 Hari CBD mendapat 100%.</p>
              </div>
            </div>
          </section>
        </div>

        {/* KOMISI SALES DENGAN CRM/INTERNAL/EXTERNAL LEAD */}
        <section>
          <h3 className="text-lg font-bold text-slate-800 mb-2 border-b pb-1">KOMISI SALES DENGAN CRM/INTERNAL/EXTERNAL LEAD</h3>
          <ol className="list-decimal pl-5 space-y-4">
            <li>
              <span className="font-semibold">Jika tidak ada EC :</span>
              <ul className="list-disc pl-5 mt-2 space-y-2 text-slate-600">
                <li>
                  <span className="font-medium text-slate-700">Jika ada Internal/CRM, maka</span>
                  <ul className="list-[circle] pl-5 mt-1">
                    <li>Sales 1/2 ICP</li>
                    <li>Internal/CRM 1/2 ICP</li>
                  </ul>
                </li>
                <li>
                  <span className="font-medium text-slate-700">Jika ada Internal & CRM, maka</span>
                  <ul className="list-[circle] pl-5 mt-1">
                    <li>Sales 1/3 ICP</li>
                    <li>Internal 1/3 ICP</li>
                    <li>External 1/3 ICP</li>
                  </ul>
                </li>
              </ul>
            </li>
            <li>
              <span className="font-semibold">Jika ada EC (selalu ada External) :</span>
              <ul className="list-disc pl-5 mt-2 space-y-2 text-slate-600">
                <li>
                  <span className="font-medium text-slate-700">Jika hanya External, maka</span>
                  <ul className="list-[circle] pl-5 mt-1">
                    <li>Sales sesuai standar ICP</li>
                    <li>External sejumlah EC</li>
                  </ul>
                </li>
                <li>
                  <span className="font-medium text-slate-700">Jika External dengan Internal/CRM, maka</span>
                  <ul className="list-[circle] pl-5 mt-1">
                    <li>Sales sesuai standar ICP</li>
                    <li>External 2/3 EC</li>
                    <li>Internal/CRM 1/3 EC</li>
                  </ul>
                </li>
                <li>
                  <span className="font-medium text-slate-700">Jika External dengan Internal dan CRM, maka</span>
                  <ul className="list-[circle] pl-5 mt-1">
                    <li>Sales sesuai standar ICP</li>
                    <li>External 2/3 EC</li>
                    <li>Internal (1/3 EC / 2)</li>
                    <li>CRM (1/3 EC / 2)</li>
                  </ul>
                </li>
              </ul>
            </li>
          </ol>
        </section>

      </div>
    </div>
  );
}
