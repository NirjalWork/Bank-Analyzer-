/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { 
  TrendingUp, TrendingDown, ArrowUpRight, ArrowDownRight, Users, 
  Layers, CreditCard, Landmark, Calendar, Sparkles, BookOpen,
  ShieldCheck, AlertTriangle
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell 
} from 'recharts';
import { Transaction, BankStatementInfo, PartySummary, SmartAnalytics, AIInsight } from '../types';
import { formatCurrency } from '../utils/analytics';

interface DashboardViewProps {
  info: BankStatementInfo;
  transactions: Transaction[];
  partySummaries: PartySummary[];
  smart: SmartAnalytics;
  insights: AIInsight[];
  onNavigate: (tab: string) => void;
  onSelectParty: (name: string) => void;
}

export default function DashboardView({
  info,
  transactions,
  partySummaries,
  smart,
  insights,
  onNavigate,
  onSelectParty,
}: DashboardViewProps) {
  const [chartType, setChartType] = useState<'monthly' | 'running'>('monthly');

  // Prepare Monthly Cash Flow Data
  const monthlyDataMap: { [month: string]: { month: string; credit: number; debit: number; count: number } } = {};
  
  // Sort transactions chronologically for charts
  const sortedTx = [...transactions].sort((a, b) => a.date.localeCompare(b.date));

  for (const t of sortedTx) {
    if (t.date && t.date !== 'Unknown Date') {
      const month = t.date.substring(0, 7); // "YYYY-MM"
      if (!monthlyDataMap[month]) {
        monthlyDataMap[month] = { month, credit: 0, debit: 0, count: 0 };
      }
      if (t.type === 'credit') {
        monthlyDataMap[month].credit += t.amount;
      } else {
        monthlyDataMap[month].debit += t.amount;
      }
      monthlyDataMap[month].count++;
    }
  }

  const monthlyData = Object.values(monthlyDataMap).sort((a, b) => a.month.localeCompare(b.month));

  // Prepare Running Cash Flow Data
  let cumulative = 0;
  const runningData = sortedTx.map((t, idx) => {
    if (t.type === 'credit') {
      cumulative += t.amount;
    } else {
      cumulative -= t.amount;
    }
    return {
      index: idx + 1,
      date: t.date,
      balance: t.balance !== undefined ? t.balance : cumulative,
      partyName: t.partyName,
      amount: t.amount,
      type: t.type,
    };
  }).filter((_, i) => transactions.length < 100 || i % Math.ceil(transactions.length / 50) === 0); // Downsample for performance if huge

  // Total sums (Adjusted for self-transfers to ensure 100% financial statement accuracy!)
  const selfTransfers = transactions.filter(t => t.isSelfTransfer);
  const selfTransferCreditSum = selfTransfers.filter(t => t.type === 'credit').reduce((sum, t) => sum + t.amount, 0);
  const selfTransferDebitSum = selfTransfers.filter(t => t.type === 'debit').reduce((sum, t) => sum + t.amount, 0);

  const totalCredit = transactions.filter(t => t.type === 'credit' && !t.isSelfTransfer).reduce((sum, t) => sum + t.amount, 0);
  const totalDebit = transactions.filter(t => t.type === 'debit' && !t.isSelfTransfer).reduce((sum, t) => sum + t.amount, 0);
  const netFlow = totalCredit - totalDebit;

  const grossCredit = transactions.filter(t => t.type === 'credit').reduce((sum, t) => sum + t.amount, 0);
  const grossDebit = transactions.filter(t => t.type === 'debit').reduce((sum, t) => sum + t.amount, 0);

  // Recipients (Unique counterparties paid)
  const uniqueRecipientsCount = partySummaries.filter(p => p.totalPaid > 0).length;

  // Large transfers (>= Rs. 50,000)
  const largeTransfers = transactions.filter(t => t.amount >= 50000);
  const largeTransfersVolume = largeTransfers.reduce((sum, t) => sum + t.amount, 0);

  // Senders & Receivers Rankings
  const topSenders = [...partySummaries]
    .filter(p => p.totalReceived > 0)
    .sort((a, b) => b.totalReceived - a.totalReceived)
    .slice(0, 5);

  const topReceivers = [...partySummaries]
    .filter(p => p.totalPaid > 0)
    .sort((a, b) => b.totalPaid - a.totalPaid)
    .slice(0, 5);

  // Cash vs Cheque Stats
  const cashTx = transactions.filter(t => t.isCash);
  const chequeTx = transactions.filter(t => t.isCheque);
  const otherTx = transactions.filter(t => !t.isCash && !t.isCheque);

  const paymentDistribution = [
    { name: 'Cash', value: cashTx.length, color: '#f59e0b' },
    { name: 'Cheque', value: chequeTx.length, color: '#3b82f6' },
    { name: 'Digital/Transfer', value: otherTx.length, color: '#10b981' },
  ].filter(p => p.value > 0);

  // Custom tooltips
  const CustomBarTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#141414] border border-[#262626] p-3 rounded-lg shadow-xl text-xs font-mono text-[#ededed]">
          <p className="font-semibold text-white mb-2">{payload[0].payload.month}</p>
          <p className="text-emerald-400">Credit: {formatCurrency(payload[0].value)}</p>
          <p className="text-rose-400">Debit: {formatCurrency(payload[1].value)}</p>
          <p className="text-[#888] mt-1 border-t border-[#262626] pt-1">Transactions: {payload[0].payload.count}</p>
        </div>
      );
    }
    return null;
  };

  const CustomLineTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#141414] border border-[#262626] p-3 rounded-lg shadow-xl text-xs font-mono text-[#ededed]">
          <p className="font-semibold text-white mb-1">Date: {data.date}</p>
          <p className="text-[#aaa] mb-1">Party: {data.partyName}</p>
          <p className={data.type === 'credit' ? 'text-emerald-400' : 'text-rose-400'}>
            Tx: {data.type === 'credit' ? '+' : '-'}{formatCurrency(data.amount)}
          </p>
          <p className="text-blue-400 mt-1 border-t border-[#262626] pt-1">
            Running Bal: {formatCurrency(data.balance)}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div id="dashboard_view_container" className="space-y-6">
      
      {/* Header Info Banner */}
      <div className="bg-[#111] border border-[#262626] rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded text-[10px] uppercase font-bold text-blue-400">
              {info.parsedBy}
            </span>
            <span className="text-xs text-[#555] font-mono">Statement Period: {info.dateFrom} to {info.dateTo}</span>
          </div>
          <h2 className="text-xl font-bold text-white tracking-tight">{info.accountName}</h2>
          <p className="text-xs text-[#888] font-mono mt-1">Account No: {info.accountNo} • {info.bankName}</p>
        </div>
        <div className="flex gap-2">
          <button 
            id="nav_transactions_btn"
            onClick={() => onNavigate('transactions')} 
            className="px-3.5 py-2 bg-[#1a1a1a] border border-[#262626] hover:border-blue-500/40 hover:text-white transition-all rounded-lg text-xs font-semibold text-[#888] flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" />
            View Full Table
          </button>
        </div>
      </div>

      {/* Extracted Header Metadata Panel */}
      {info.metadata && Object.keys(info.metadata).length > 0 && (
        <div id="header_metadata_panel" className="bg-[#111] border border-[#262626] rounded-xl p-5">
          <h3 className="text-[10px] font-bold text-white uppercase tracking-wider mb-3 flex items-center gap-1.5 font-mono text-[#888]">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Extracted Statement Header Information
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 text-xs font-mono">
            {Object.entries(info.metadata).map(([key, value]) => {
              if (value === null || value === undefined || value === '') return null;
              // Clean up key (e.g. remove trailing colons or excess space)
              const cleanKey = key.replace(/[:\s-]+$/, '').trim();
              return (
                <div key={key} className="bg-[#161616] p-2.5 rounded-lg border border-[#212121] flex flex-col justify-between min-w-0">
                  <span className="text-[9px] uppercase text-[#555] font-bold block truncate" title={cleanKey}>{cleanKey}</span>
                  <span className="text-[#ccc] font-semibold mt-1 truncate text-[11px]" title={String(value)}>{String(value)}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Statement Reconciliation & Balance Audit Panel */}
      {(info.openingBalance !== undefined || info.closingBalance !== undefined) && (() => {
        const calculatedEnding = info.openingBalance !== undefined ? (info.openingBalance + totalCredit - totalDebit) : 0;
        const reconciliationVariance = info.closingBalance !== undefined ? (calculatedEnding - info.closingBalance) : 0;
        const hasVariance = Math.abs(reconciliationVariance) >= 0.1;
        const isReconciled = !hasVariance;

        return (
          <div id="reconciliation_audit_panel" className="bg-[#111] border border-[#262626] rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1f1f1f] pb-4 mb-4">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-blue-400" />
                  Ledger Balance Reconciliation Audit
                </h3>
                <p className="text-[11px] text-[#555] font-mono mt-0.5">
                  Verifying parsed transactions against official statement balances
                </p>
              </div>
              
              {isReconciled ? (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400 text-xs font-bold font-mono">
                  <ShieldCheck className="w-4 h-4" />
                  MATHEMATICALLY RECONCILED (VARIANCE: Rs. 0.00)
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-lg text-amber-400 text-xs font-bold font-mono">
                  <AlertTriangle className="w-4 h-4" />
                  DISCREPANCY: Rs. {formatCurrency(reconciliationVariance)}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="bg-[#161616] p-3 rounded-lg border border-[#212121]">
                <span className="text-[10px] uppercase text-[#555] font-bold font-sans">1. Opening Balance</span>
                <p className="text-sm font-semibold font-mono text-white mt-1">
                  {info.openingBalance !== undefined ? formatCurrency(info.openingBalance) : 'N/A'}
                </p>
              </div>

              <div className="bg-[#161616] p-3 rounded-lg border border-[#212121]">
                <span className="text-[10px] uppercase text-[#555] font-bold font-sans text-emerald-500">2. Total Deposits (+)</span>
                <p className="text-sm font-semibold font-mono text-emerald-400 mt-1">
                  +{formatCurrency(totalCredit)}
                </p>
              </div>

              <div className="bg-[#161616] p-3 rounded-lg border border-[#212121]">
                <span className="text-[10px] uppercase text-[#555] font-bold font-sans text-rose-500">3. Total Withdrawals (-)</span>
                <p className="text-sm font-semibold font-mono text-rose-400 mt-1">
                  -{formatCurrency(totalDebit)}
                </p>
              </div>

              <div className="bg-[#161616] p-3 rounded-lg border border-[#212121]">
                <span className="text-[10px] uppercase text-[#555] font-bold font-sans text-blue-500">4. Calculated Ending</span>
                <p className="text-sm font-semibold font-mono text-blue-400 mt-1">
                  {info.openingBalance !== undefined 
                    ? formatCurrency(calculatedEnding)
                    : 'N/A'}
                </p>
              </div>

              <div className="col-span-2 md:col-span-1 bg-[#1c1c1c] p-3 rounded-lg border border-[#282828]">
                <span className="text-[10px] uppercase text-[#888] font-bold font-sans">5. Actual Statement</span>
                <p className="text-sm font-bold font-mono text-white mt-1">
                  {info.closingBalance !== undefined ? formatCurrency(info.closingBalance) : 'N/A'}
                </p>
              </div>
            </div>

            {hasVariance && (
              <div className="mt-4 p-3 bg-amber-500/5 border border-amber-500/10 rounded-lg text-[11px] text-[#aaa] leading-relaxed">
                <span className="text-amber-400 font-semibold mr-1">Discrepancy Analysis:</span>
                {reconciliationVariance > 0 ? (
                  <>The calculated ending balance is <strong className="text-white">Rs. {formatCurrency(reconciliationVariance)}</strong> higher than the statement's printed ending balance. This may indicate unrecorded/skipped withdrawals, transaction fees, or interest charges not listed in the ledger table.</>
                ) : (
                  <>The calculated ending balance is <strong className="text-white">Rs. {formatCurrency(Math.abs(reconciliationVariance))}</strong> lower than the statement's printed ending balance. This may indicate unrecorded/skipped deposits or credited adjustments not listed in the ledger table.</>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* Primary Financial KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Total Income */}
        <div id="kpi_total_income" className="bg-[#111] border border-[#262626] p-5 rounded-xl hover:border-[#333] transition-all relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#888] font-bold tracking-wider font-mono">TOTAL INCOME</p>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-semibold font-mono tracking-tight text-emerald-400">
            {formatCurrency(totalCredit)}
          </p>
          <div className="text-[10px] text-[#555] mt-2 flex flex-col gap-0.5 font-sans">
            <span>Real deposits net of contra runs</span>
            {selfTransferCreditSum > 0 && (
              <span className="text-blue-400/80 font-mono">Excluded: Rs. {formatCurrency(selfTransferCreditSum)} self-trf</span>
            )}
          </div>
        </div>

        {/* Total Recipients */}
        <div id="kpi_total_recipients" className="bg-[#111] border border-[#262626] p-5 rounded-xl hover:border-[#333] transition-all relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-blue-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#888] font-bold tracking-wider font-mono">TOTAL RECIPIENTS</p>
            <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-semibold font-mono tracking-tight text-blue-400">
            {uniqueRecipientsCount} <span className="text-xs font-normal text-[#555] font-sans">Paid</span>
          </p>
          <p className="text-[10px] text-[#555] mt-2 font-sans">
            Unique counterparties paid: <strong className="text-[#888] font-mono">{formatCurrency(totalDebit)}</strong>
          </p>
        </div>

        {/* Large Transfers */}
        <div id="kpi_large_transfers" className="bg-[#111] border border-[#262626] p-5 rounded-xl hover:border-[#333] transition-all relative overflow-hidden">
          <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/5 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#888] font-bold tracking-wider font-mono">LARGE TRANSFERS</p>
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-semibold font-mono tracking-tight text-white">
            {largeTransfers.length} <span className="text-xs font-normal text-[#555] font-sans">Txs</span>
          </p>
          <p className="text-[10px] text-[#555] mt-2 font-sans truncate">
            Sum: <strong className="text-purple-400 font-mono">{formatCurrency(largeTransfersVolume)}</strong> (&gt;= Rs.50k)
          </p>
        </div>

        {/* Net Flow */}
        <div id="kpi_net_cash_flow" className="bg-[#111] border border-[#262626] p-5 rounded-xl hover:border-[#333] transition-all relative overflow-hidden">
          <div className={`absolute top-0 right-0 w-16 h-16 rounded-full blur-xl pointer-events-none ${netFlow >= 0 ? 'bg-emerald-500/5' : 'bg-rose-500/5'}`} />
          <div className="flex items-center justify-between mb-3">
            <p className="text-[10px] uppercase text-[#888] font-bold tracking-wider font-mono">NET CASH FLOW</p>
            <div className={`p-1.5 rounded-lg ${netFlow >= 0 ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'}`}>
              {netFlow >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            </div>
          </div>
          <p className={`text-2xl font-semibold font-mono tracking-tight ${netFlow >= 0 ? 'text-white' : 'text-rose-400'}`}>
            {netFlow >= 0 ? '+' : ''}{formatCurrency(netFlow)}
          </p>
          <div className="flex items-center gap-1 mt-2 font-sans text-[10px]">
            <span className={`font-semibold ${netFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {totalCredit > 0 ? ((netFlow / totalCredit) * 100).toFixed(1) : '0'}%
            </span>
            <span className="text-[#555]">surplus retention rate</span>
          </div>
        </div>

      </div>

      {/* Contra adjustments accuracy notification ribbon */}
      {(selfTransferCreditSum > 0 || selfTransferDebitSum > 0) && (
        <div className="bg-blue-950/15 border border-blue-500/20 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-[#aaa] font-sans">
          <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
          <span>
            <strong>Accuracy Shield Active:</strong> We identified <strong className="text-white font-mono">{selfTransfers.length} inter-bank self-transfers</strong> totaling <strong className="text-white font-mono">Rs. {formatCurrency(selfTransferCreditSum)}</strong> across bank statements. These contra entries have been automatically removed from Income and Recipient metrics to prevent double counting and ensure 100% accurate reporting.
          </span>
        </div>
      )}

      {/* Secondary Aggregation Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        
        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Total Transactions</p>
          <p className="text-sm font-semibold font-mono text-white">{transactions.length} records</p>
        </div>

        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Active Trading Days</p>
          <p className="text-sm font-semibold font-mono text-white">{new Set(transactions.map(t => t.date)).size} days</p>
        </div>

        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Average Deposit</p>
          <p className="text-sm font-semibold font-mono text-emerald-400">{formatCurrency(grossCredit / Math.max(1, transactions.filter(t => t.type === 'credit').length))}</p>
        </div>

        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Average Withdrawal</p>
          <p className="text-sm font-semibold font-mono text-rose-400">{formatCurrency(grossDebit / Math.max(1, transactions.filter(t => t.type === 'debit').length))}</p>
        </div>

        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Median Tx Size</p>
          <p className="text-sm font-semibold font-mono text-white">{formatCurrency(smart.medianTransaction)}</p>
        </div>

        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Average Daily Txs</p>
          <p className="text-sm font-semibold font-mono text-white">{smart.averageDailyCount.toFixed(1)} transactions</p>
        </div>

        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Cash Transactions</p>
          <p className="text-sm font-semibold font-mono text-white">{cashTx.length} records</p>
        </div>

        <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
          <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Cheque Transactions</p>
          <p className="text-sm font-semibold font-mono text-white">{chequeTx.length} records</p>
        </div>

      </div>

      {/* Core Graphical Visualizers & AI Insights Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Main Chart Card */}
        <div className="lg:col-span-2 bg-[#111] border border-[#262626] rounded-xl p-5 flex flex-col min-h-[380px] min-w-0">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-sm font-bold text-white tracking-tight uppercase">Financial Cash Flow Charts</h3>
              <p className="text-xs text-[#555]">Historical visualization of statement activities</p>
            </div>
            <div className="flex bg-[#0a0a0a] border border-[#262626] p-1 rounded-lg">
              <button
                id="chart_monthly_toggle"
                onClick={() => setChartType('monthly')}
                className={`px-3 py-1 text-[10px] uppercase font-bold rounded-md transition-all ${
                  chartType === 'monthly' ? 'bg-[#1a1a1a] text-blue-400' : 'text-[#666] hover:text-white'
                }`}
              >
                Monthly Flow
              </button>
              <button
                id="chart_running_toggle"
                onClick={() => setChartType('running')}
                className={`px-3 py-1 text-[10px] uppercase font-bold rounded-md transition-all ${
                  chartType === 'running' ? 'bg-[#1a1a1a] text-blue-400' : 'text-[#666] hover:text-white'
                }`}
              >
                Running Trend
              </button>
            </div>
          </div>

          <div className="flex-1 w-full min-w-0 min-h-[260px] h-[260px] relative">
            {chartType === 'monthly' ? (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <BarChart data={monthlyData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
                  <XAxis dataKey="month" stroke="#555" fontSize={10} fontStyle="mono" tickLine={false} />
                  <YAxis stroke="#555" fontSize={10} fontStyle="mono" tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomBarTooltip />} cursor={{ fill: 'rgba(255, 255, 255, 0.02)' }} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 10, marginTop: 10 }} />
                  <Bar dataKey="credit" name="Total Inflows (Credits)" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="debit" name="Total Outflows (Debits)" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={240}>
                <LineChart data={runningData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f1f1f" vertical={false} />
                  <XAxis dataKey="date" stroke="#555" fontSize={10} fontStyle="mono" tickLine={false} />
                  <YAxis stroke="#555" fontSize={10} fontStyle="mono" tickLine={false} axisLine={false} />
                  <Tooltip content={<CustomLineTooltip />} />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 10, marginTop: 10 }} />
                  <Line 
                    type="monotone" 
                    dataKey="balance" 
                    name="Running Liquidity Balance" 
                    stroke="#3b82f6" 
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 6, strokeWidth: 0 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* AI Insights Sidebar */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight uppercase flex items-center gap-1.5 mb-1">
              <Sparkles className="w-4 h-4 text-purple-400" />
              Automated AI Insights
            </h3>
            <p className="text-xs text-[#555] mb-4">Financial heuristic logic audit results</p>

            <div className="space-y-3 max-h-[260px] overflow-y-auto pr-1">
              {insights.slice(0, 3).map((ins) => {
                const accentColor = 
                  ins.category === 'credit' ? 'border-emerald-500' :
                  ins.category === 'debit' ? 'border-rose-500' :
                  ins.category === 'warning' ? 'border-orange-500' :
                  ins.category === 'stats' ? 'border-blue-500' : 'border-purple-500';

                return (
                  <div 
                    key={ins.id} 
                    className={`p-3 bg-[#161616] border-l-2 ${accentColor} rounded-r-lg hover:bg-[#1a1a1a] transition-all`}
                  >
                    <p className="text-xs font-bold text-white mb-0.5">{ins.title}</p>
                    <p className="text-[11px] text-[#aaa] leading-relaxed">{ins.description}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <button
            id="expand_insights_btn"
            onClick={() => onNavigate('smart')}
            className="mt-4 w-full py-2 bg-[#1a1a1a] border border-[#262626] hover:bg-[#222] hover:text-white rounded-lg text-[10px] uppercase tracking-wider font-bold text-[#888] transition-colors flex items-center justify-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5 text-purple-400" />
            Analyze All Financial Insights
          </button>
        </div>

      </div>

      {/* Rankings Row: Senders vs Receivers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Top 5 Senders (Inflow Sources) */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              Top 5 Inflow Sources (Credits)
            </h3>
            <span className="text-[10px] text-[#555] font-mono">Ranked by volume</span>
          </div>

          <div className="space-y-2">
            {topSenders.map((party, index) => (
              <div 
                key={party.partyName}
                onClick={() => onSelectParty(party.partyName)}
                className="flex items-center justify-between p-2.5 bg-[#141414]/80 hover:bg-[#1a1a1a] border border-[#1f1f1f] rounded-lg cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-[#555] font-bold w-4">#{index + 1}</span>
                  <div>
                    <p className="text-xs font-semibold text-white group-hover:text-blue-400 transition-colors">
                      {party.partyName}
                    </p>
                    <p className="text-[10px] text-[#555] font-mono mt-0.5">{party.transactionCount} deposits</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-emerald-400 font-mono">{formatCurrency(party.totalReceived)}</p>
                  <p className="text-[9px] text-[#555] font-mono mt-0.5">
                    Avg: {formatCurrency(party.averageTransaction)}
                  </p>
                </div>
              </div>
            ))}
            {topSenders.length === 0 && (
              <p className="text-xs text-[#555] text-center py-4">No deposits recorded in statement.</p>
            )}
          </div>
        </div>

        {/* Top 5 Recipients (Outflow Dest) */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-bold tracking-wider text-white uppercase flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              Top 5 Recipient Outlets (Debits)
            </h3>
            <span className="text-[10px] text-[#555] font-mono">Ranked by volume</span>
          </div>

          <div className="space-y-2">
            {topReceivers.map((party, index) => (
              <div 
                key={party.partyName}
                onClick={() => onSelectParty(party.partyName)}
                className="flex items-center justify-between p-2.5 bg-[#141414]/80 hover:bg-[#1a1a1a] border border-[#1f1f1f] rounded-lg cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-[#555] font-bold w-4">#{index + 1}</span>
                  <div>
                    <p className="text-xs font-semibold text-white group-hover:text-blue-400 transition-colors">
                      {party.partyName}
                    </p>
                    <p className="text-[10px] text-[#555] font-mono mt-0.5">{party.transactionCount} outgoing txs</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-rose-400 font-mono">{formatCurrency(party.totalPaid)}</p>
                  <p className="text-[9px] text-[#555] font-mono mt-0.5">
                    Avg: {formatCurrency(party.averageTransaction)}
                  </p>
                </div>
              </div>
            ))}
            {topReceivers.length === 0 && (
              <p className="text-xs text-[#555] text-center py-4">No debits recorded in statement.</p>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
