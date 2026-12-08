/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo } from 'react';
import { 
  ChevronLeft, Calendar, ArrowUpRight, ArrowDownRight, TrendingUp, 
  TrendingDown, Layers, FileSpreadsheet, Bookmark, FileDown 
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer 
} from 'recharts';
import { PartySummary, Transaction } from '../types';
import { formatCurrency } from '../utils/analytics';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

interface PartyDetailPageProps {
  partySummary: PartySummary;
  onBack: () => void;
  onToggleBookmark: (id: string) => void;
}

export default function PartyDetailPage({
  partySummary,
  onBack,
  onToggleBookmark,
}: PartyDetailPageProps) {
  
  // Sort transactions chronologically for charts & stats
  const sortedTx = useMemo(() => {
    return [...partySummary.transactions].sort((a, b) => a.date.localeCompare(b.date));
  }, [partySummary.transactions]);

  const handleExportPDF = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const reportDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    // Header band with brand color
    doc.setFillColor(15, 23, 42); // Navy/Slate-900 `#0f172a`
    doc.rect(14, 12, 182, 6, 'F');

    // Document Title
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text('FINANCIAL STATEMENT AUDIT REPORT', 14, 28);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(100, 116, 139);
    doc.text('Comprehensive counterparty ledger and transaction timeline dossier', 14, 34);

    // Divider line
    doc.setDrawColor(226, 232, 240); // `#e2e8f0`
    doc.setLineWidth(0.4);
    doc.line(14, 38, 196, 38);

    // Left block - Counterparty Details
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('AUDIT TARGET / COUNTERPARTY:', 14, 46);

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    // Handle multi-line name if it is exceptionally long
    const partyNameLines = doc.splitTextToSize(partySummary.partyName, 90);
    doc.text(partyNameLines, 14, 52);
    
    // Calculate vertical offset depending on name lines
    const nameHeight = partyNameLines.length * 5;
    const profileY = 52 + nameHeight;

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Profile: ${partySummary.totalReceived >= partySummary.totalPaid ? 'Creditor / Inflow Source' : 'Debitor / Expenditure Recipient'}`, 14, profileY);

    // Right block - Parameters
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('REPORT GENERATION PARAMETERS:', 115, 46);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`Report Date: ${reportDate}`, 115, 52);
    doc.text(`Statement Period: ${partySummary.firstTransaction?.date || 'N/A'} to ${partySummary.latestTransaction?.date || 'N/A'}`, 115, 57);
    doc.text(`Scope: All Associated Statement Uploads`, 115, 62);
    doc.text(`Classification: Client Confidential`, 115, 67);

    // Dynamic start for KPI box based on left title height
    const kpiY = Math.max(profileY + 8, 74);

    // KPI Summary block background
    doc.setFillColor(248, 250, 252); // `#f8fafc`
    doc.rect(14, kpiY, 182, 28, 'F');
    doc.setDrawColor(226, 232, 240); // `#e2e8f0`
    doc.setLineWidth(0.3);
    doc.rect(14, kpiY, 182, 28, 'S');

    // KPI 1: Net flow
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('NET STATEMENT FLOW', 19, kpiY + 7);
    doc.setFontSize(12);
    const isPositive = partySummary.netFlow >= 0;
    doc.setTextColor(isPositive ? 5 : 225, isPositive ? 150 : 29, isPositive ? 105 : 72); // emerald-600 or rose-600
    doc.text(`${isPositive ? '+' : ''}${formatCurrency(partySummary.netFlow)}`, 19, kpiY + 14);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Consolidated position', 19, kpiY + 20);

    // KPI 2: Credits
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL CREDITS (CR)', 78, kpiY + 7);
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(formatCurrency(partySummary.totalReceived), 78, kpiY + 14);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Inward deposits', 78, kpiY + 20);

    // KPI 3: Debits
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('TOTAL DEBITS (DR)', 137, kpiY + 7);
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(formatCurrency(partySummary.totalPaid), 137, kpiY + 14);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text('Outward expenditure', 137, kpiY + 20);

    // Divider lines in KPI box
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(71, kpiY + 4, 71, kpiY + 24);
    doc.line(130, kpiY + 4, 130, kpiY + 24);

    // Stats line below KPI
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Total transactions count: ${partySummary.transactionCount} records   |   Average transaction size: ${formatCurrency(partySummary.averageTransaction)}   |   Largest recorded transaction: ${formatCurrency(partySummary.largestTransaction?.amount || 0)}`, 14, kpiY + 35);

    // Section title for timeline
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text('HISTORICAL ACCOUNT STATEMENT TIMELINE', 14, kpiY + 44);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('Chronological chronological ledger log compiled from all active statements.', 14, 48 + kpiY);

    // Table rows
    const tableRows = sortedTx.map((t, index) => [
      t.sn || index + 1,
      t.date || 'Unknown Date',
      t.chequeNo || '—',
      t.sourceBank || 'Main Portfolio',
      t.type === 'debit' ? formatCurrency(t.amount, '') : '—',
      t.type === 'credit' ? formatCurrency(t.amount, '') : '—',
    ]);

    autoTable(doc, {
      startY: kpiY + 51,
      head: [['S.N.', 'Date', 'Cheque/Ref', 'Bank Account', 'Debit Amount (-)', 'Credit Amount (+)']],
      body: tableRows,
      theme: 'striped',
      styles: {
        font: 'Helvetica',
        fontSize: 7.5,
        cellPadding: 2,
        textColor: [51, 65, 85], // slate-700
      },
      headStyles: {
        fillColor: [15, 23, 42], // slate-900
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'left',
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 22 },
        2: { cellWidth: 30 },
        3: { cellWidth: 44 },
        4: { cellWidth: 38, halign: 'right', textColor: [190, 24, 74] }, // Debit (Rose-700)
        5: { cellWidth: 38, halign: 'right', textColor: [4, 120, 87] }, // Credit (Emerald-700)
      },
      didDrawPage: (data) => {
        const pageCount = doc.getNumberOfPages();
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        
        // Footer message
        const footerStr = `Page ${data.pageNumber} of ${pageCount}`;
        doc.text(footerStr, 196 - doc.getTextWidth(footerStr), 287);
        doc.text('Nepal Bank Statement Analytics Engine • Strictly Private & Confidential', 14, 287);
      },
    });

    const safePartyName = partySummary.partyName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
    doc.save(`ledger_statement_${safePartyName}.pdf`);
  };

  // Aggregate monthly activity for this specific party
  const monthlyData = useMemo(() => {
    const monthlyMap: { [month: string]: { month: string; credit: number; debit: number } } = {};
    for (const t of sortedTx) {
      if (t.date && t.date !== 'Unknown Date') {
        const month = t.date.substring(0, 7);
        if (!monthlyMap[month]) {
          monthlyMap[month] = { month, credit: 0, debit: 0 };
        }
        if (t.type === 'credit') {
          monthlyMap[month].credit += t.amount;
        } else {
          monthlyMap[month].debit += t.amount;
        }
      }
    }
    return Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month));
  }, [sortedTx]);

  // Custom tooltips
  const CustomBarTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#141414] border border-[#262626] p-3 rounded-lg shadow-xl text-xs font-mono text-[#ededed]">
          <p className="font-semibold text-white mb-2">{payload[0].payload.month}</p>
          {payload[0] && <p className="text-emerald-400">Received: {formatCurrency(payload[0].value)}</p>}
          {payload[1] && <p className="text-rose-400">Paid: {formatCurrency(payload[1].value)}</p>}
        </div>
      );
    }
    return null;
  };

  return (
    <div id="party_detail_page_container" className="space-y-6">
      
      {/* Detail Header Action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            id="back_to_parties_btn"
            onClick={onBack}
            className="px-3.5 py-2 bg-[#111] border border-[#262626] hover:border-[#444] hover:bg-[#181818] rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 self-start transition-all cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 text-[#888]" />
            <span>Back to Counterparty Registry</span>
          </button>
          
          <button
            id="export_party_ledger_pdf_btn"
            onClick={handleExportPDF}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 transition-all shadow-md shadow-blue-500/10 cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-blue-200" />
            <span>Export Ledger as PDF</span>
          </button>
        </div>
        <span className="text-xs text-[#555] font-mono">Counterparty Profile ID: {encodeURIComponent(partySummary.partyName)}</span>
      </div>

      {/* Main Party Title and Info Row */}
      <div className="bg-[#111] border border-[#262626] rounded-xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <span className="px-2.5 py-0.5 bg-blue-500/15 border border-blue-500/25 rounded text-[10px] uppercase font-bold text-blue-400">
          Counterparty Audit File
        </span>
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight mt-1.5">{partySummary.partyName}</h2>
        
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 text-xs text-[#888] font-mono">
          <div>
            <span className="text-[9px] uppercase text-[#555] font-bold block mb-0.5">Transactions count</span>
            <span className="text-white font-bold text-sm">{partySummary.transactionCount} records</span>
          </div>
          <div>
            <span className="text-[9px] uppercase text-[#555] font-bold block mb-0.5">Primary Relationship</span>
            <span className="text-white font-bold text-sm">
              {partySummary.totalReceived >= partySummary.totalPaid ? 'Creditor / Inward Source' : 'Debitor / Expenditure Recipient'}
            </span>
          </div>
          <div>
            <span className="text-[9px] uppercase text-[#555] font-bold block mb-0.5">First Recorded Date</span>
            <span className="text-white font-bold text-sm">{partySummary.firstTransaction?.date || 'N/A'}</span>
          </div>
          <div>
            <span className="text-[9px] uppercase text-[#555] font-bold block mb-0.5">Latest Recorded Date</span>
            <span className="text-white font-bold text-sm">{partySummary.latestTransaction?.date || 'N/A'}</span>
          </div>
        </div>
      </div>

      {/* Profile KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Net Flow position */}
        <div className="bg-[#111] border border-[#262626] p-5 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider">Net Statement Flow</p>
            <div className={`p-1.5 rounded-lg ${partySummary.netFlow >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
              {partySummary.netFlow >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            </div>
          </div>
          <p className={`text-xl font-bold font-mono tracking-tight ${partySummary.netFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {partySummary.netFlow >= 0 ? '+' : ''}{formatCurrency(partySummary.netFlow)}
          </p>
          <span className="text-[10px] text-[#555] block mt-1.5">Consolidated ledger position</span>
        </div>

        {/* Total Inflow (Credits) */}
        <div className="bg-[#111] border border-[#262626] p-5 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider">Total Received (Credits)</p>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tracking-tight text-white">
            {formatCurrency(partySummary.totalReceived)}
          </p>
          <span className="text-[10px] text-[#555] block mt-1.5">Aggregate incoming deposits</span>
        </div>

        {/* Total Outflow (Debits) */}
        <div className="bg-[#111] border border-[#262626] p-5 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider">Total Paid (Debits)</p>
            <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400">
              <ArrowDownRight className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tracking-tight text-white">
            {formatCurrency(partySummary.totalPaid)}
          </p>
          <span className="text-[10px] text-[#555] block mt-1.5">Aggregate outgoing payments</span>
        </div>

        {/* Average transaction size */}
        <div className="bg-[#111] border border-[#262626] p-5 rounded-xl">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider">Average Single Tx Size</p>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="text-xl font-bold font-mono tracking-tight text-white">
            {formatCurrency(partySummary.averageTransaction)}
          </p>
          <span className="text-[10px] text-[#555] block mt-1.5">Largest: {formatCurrency(partySummary.largestTransaction?.amount || 0)}</span>
        </div>

      </div>

      {/* Secondary Aggregation Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Active Trading Days</p>
          <p className="text-sm font-semibold font-mono text-white">{new Set(sortedTx.map(t => t.date)).size} days</p>
        </div>
        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Largest Deposit</p>
          <p className="text-sm font-semibold font-mono text-emerald-400">{formatCurrency(Math.max(...sortedTx.filter(t => t.type === 'credit').map(t => t.amount), 0))}</p>
        </div>
        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Largest Withdrawal</p>
          <p className="text-sm font-semibold font-mono text-rose-400">{formatCurrency(Math.max(...sortedTx.filter(t => t.type === 'debit').map(t => t.amount), 0))}</p>
        </div>
        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Cheque Transactions</p>
          <p className="text-sm font-semibold font-mono text-white">{sortedTx.filter(t => t.isCheque).length} records</p>
        </div>
      </div>

      {/* Graphics Visualizer Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Monthly Bar distribution chart */}
        <div className="lg:col-span-2 bg-[#111] border border-[#262626] rounded-xl p-5 flex flex-col min-h-[300px] min-w-0">
          <div>
            <h3 className="text-xs font-bold text-white tracking-wider uppercase mb-1">Monthly Ledger Volume Analysis</h3>
            <p className="text-xs text-[#555] mb-5">History of monthly funds exchanges with this counterparty</p>
          </div>

          <div className="flex-1 w-full min-w-0 min-h-[220px] h-[220px] relative">
            {monthlyData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
                  <XAxis dataKey="month" stroke="#555" fontSize={10} fontStyle="mono" tickLine={false} />
                  <YAxis stroke="#555" fontSize={10} fontStyle="mono" tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.02)' }} />
                  <Bar dataKey="credit" name="Inflows" fill="#10b981" radius={[3, 3, 0, 0]} />
                  <Bar dataKey="debit" name="Outflows" fill="#ef4444" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#555]">
                No structured monthly data available.
              </div>
            )}
          </div>
        </div>

        {/* Audit summary card */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-white tracking-wider uppercase mb-3">Counterparty Audit Summary</h3>
            <div className="space-y-4 text-xs font-sans">
              <div className="p-3 bg-[#151515] border-l border-[#333] rounded">
                <span className="text-[9px] uppercase text-[#555] font-mono font-bold block mb-1">Largest Transaction</span>
                <p className="text-xs font-semibold text-white truncate">{partySummary.largestTransaction?.partyName || 'N/A'}</p>
                <p className={`font-mono font-bold text-xs mt-1 ${partySummary.largestTransaction?.type === 'credit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {partySummary.largestTransaction?.type === 'credit' ? '+' : '-'}{formatCurrency(partySummary.largestTransaction?.amount || 0)}
                </p>
                <p className="text-[10px] text-[#555] font-mono mt-0.5">Date: {partySummary.largestTransaction?.date || 'N/A'}</p>
              </div>

              <div className="p-3 bg-[#151515] border-l border-[#333] rounded">
                <span className="text-[9px] uppercase text-[#555] font-mono font-bold block mb-1">Latest Transaction</span>
                <p className="text-xs font-semibold text-white truncate">{partySummary.latestTransaction?.partyName || 'N/A'}</p>
                <p className={`font-mono font-bold text-xs mt-1 ${partySummary.latestTransaction?.type === 'credit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {partySummary.latestTransaction?.type === 'credit' ? '+' : '-'}{formatCurrency(partySummary.latestTransaction?.amount || 0)}
                </p>
                <p className="text-[10px] text-[#555] font-mono mt-0.5">Date: {partySummary.latestTransaction?.date || 'N/A'}</p>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* Complete Historical transaction list */}
      <div className="bg-[#111] border border-[#262626] rounded-xl flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#262626] bg-[#0d0d0d]">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">Historical Account Statement Timeline</h3>
          <p className="text-xs text-[#555]">Historical record of all deposits and withdrawals for this account.</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0c0c0c] text-[10px] uppercase text-[#555] font-bold tracking-wider border-b border-[#262626] select-none">
                <th className="px-6 py-3 w-10 text-center">S.N.</th>
                <th className="px-6 py-3">Date</th>
                <th className="px-6 py-3">Cheque No</th>
                <th className="px-6 py-3 text-right">Debit Amount (-)</th>
                <th className="px-6 py-3 text-right">Credit Amount (+)</th>
                <th className="px-6 py-3 text-center w-12">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181818] font-mono">
              {sortedTx.map((t) => (
                <tr 
                  key={t.id}
                  className="hover:bg-[#151515] transition-colors"
                >
                  <td className="px-6 py-3.5 text-center text-[#555] font-semibold">{t.sn}</td>
                  <td className="px-6 py-3.5 text-[#888] font-semibold">{t.date}</td>
                  <td className="px-6 py-3.5 text-[#666] font-mono truncate max-w-[120px]">{t.chequeNo || '—'}</td>
                  <td className="px-6 py-3.5 text-right text-rose-400 font-bold">
                    {t.type === 'debit' ? formatCurrency(t.amount, '') : '—'}
                  </td>
                  <td className="px-6 py-3.5 text-right text-emerald-400 font-bold">
                    {t.type === 'credit' ? formatCurrency(t.amount, '') : '—'}
                  </td>
                  <td className="px-6 py-3.5 text-center">
                    <button
                      onClick={() => onToggleBookmark(t.id)}
                      className={`p-1 rounded hover:bg-[#222] ${t.isBookmarked ? 'text-yellow-400' : 'text-[#444] hover:text-[#888]'}`}
                    >
                      <Bookmark className="w-3.5 h-3.5 fill-current" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
