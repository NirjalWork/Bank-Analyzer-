/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  Sparkles, ShieldAlert, Zap, Layers, AlertTriangle, HelpCircle, 
  CheckCircle, ArrowUpRight, ArrowDownRight, Printer 
} from 'lucide-react';
import { Transaction, SmartAnalytics, AIInsight, PartySummary } from '../types';
import { formatCurrency } from '../utils/analytics';

interface SmartAnalyticsViewProps {
  smart: SmartAnalytics;
  insights: AIInsight[];
  transactions: Transaction[];
  partySummaries: PartySummary[];
}

export default function SmartAnalyticsView({
  smart,
  insights,
  transactions,
  partySummaries,
}: SmartAnalyticsViewProps) {

  // Busiest day analysis
  const dayCounts: { [date: string]: { count: number; volume: number } } = {};
  for (const t of transactions) {
    if (t.date && t.date !== 'Unknown Date') {
      if (!dayCounts[t.date]) dayCounts[t.date] = { count: 0, volume: 0 };
      dayCounts[t.date].count++;
      dayCounts[t.date].volume += t.amount;
    }
  }
  const busiestDays = Object.entries(dayCounts).sort((a, b) => b[1].count - a[1].count);
  const busiestDay = busiestDays[0] || ['N/A', { count: 0, volume: 0 }];

  // Busiest month analysis
  const monthCounts: { [month: string]: { count: number; volume: number } } = {};
  for (const t of transactions) {
    if (t.date && t.date !== 'Unknown Date') {
      const m = t.date.substring(0, 7);
      if (!monthCounts[m]) monthCounts[m] = { count: 0, volume: 0 };
      monthCounts[m].count++;
      monthCounts[m].volume += t.amount;
    }
  }
  const busiestMonths = Object.entries(monthCounts).sort((a, b) => b[1].count - a[1].count);
  const busiestMonth = busiestMonths[0] || ['N/A', { count: 0, volume: 0 }];

  // Largest cash transaction
  const largestCash = [...transactions]
    .filter(t => t.isCash)
    .sort((a, b) => b.amount - a.amount)[0];

  // Largest cheque transaction
  const largestCheque = [...transactions]
    .filter(t => t.isCheque)
    .sort((a, b) => b.amount - a.amount)[0];

  // Trigger print dialog
  const printDashboard = () => {
    window.print();
  };

  return (
    <div id="smart_analytics_view_container" className="space-y-6">
      
      {/* Title bar with Print/Export */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white uppercase tracking-tight flex items-center gap-1.5">
            <Sparkles className="w-5 h-5 text-purple-400" /> Smart Ledger Audit Report
          </h2>
          <p className="text-xs text-[#555]">Automated anomalies scan, outlier warnings, and plain-English financial audits.</p>
        </div>
        <button
          id="print_audit_report"
          onClick={printDashboard}
          className="px-3 py-2 bg-[#111] border border-[#262626] hover:border-[#444] rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 transition-all"
        >
          <Printer className="w-4 h-4 text-[#888]" />
          Print Audit Report
        </button>
      </div>

      {/* AI Insights Full Roster */}
      <div className="bg-[#111] border border-[#262626] rounded-xl p-6">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" /> Complete AI Audit Insights
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {insights.map((ins) => {
            const isWarning = ins.category === 'warning';
            const isCredit = ins.category === 'credit';
            const isDebit = ins.category === 'debit';
            const isStats = ins.category === 'stats';

            const borderColor = 
              isCredit ? 'border-emerald-500/40 bg-emerald-950/5 text-emerald-300' :
              isDebit ? 'border-rose-500/40 bg-rose-950/5 text-rose-300' :
              isWarning ? 'border-orange-500/40 bg-orange-950/5 text-orange-300' :
              isStats ? 'border-blue-500/40 bg-blue-950/5 text-blue-300' : 'border-purple-500/40 bg-purple-950/5 text-purple-300';

            return (
              <div 
                key={ins.id} 
                className={`p-4 border rounded-xl flex items-start gap-3.5 transition-all hover:bg-neutral-900/30 ${borderColor}`}
              >
                <div className="p-1.5 rounded-lg bg-[#0a0a0a] border border-[#222]">
                  {isCredit && <ArrowUpRight className="w-4 h-4 text-emerald-400" />}
                  {isDebit && <ArrowDownRight className="w-4 h-4 text-rose-400" />}
                  {isWarning && <ShieldAlert className="w-4 h-4 text-orange-400" />}
                  {isStats && <Layers className="w-4 h-4 text-blue-400" />}
                  {ins.category === 'general' && <Zap className="w-4 h-4 text-purple-400" />}
                </div>
                <div className="text-xs">
                  <p className="font-bold text-white mb-1">{ins.title}</p>
                  <p className="text-[#aaa] leading-relaxed">{ins.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bookkeeping Anomalies row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Double-billings/Duplicates detector */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-orange-400" /> Possible Duplicate Postings
          </h3>
          <p className="text-xs text-[#555] mb-4">Transactions on the exact same date, with matching counterparty, amount, and ledger type.</p>

          <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
            {smart.duplicates.map((group, groupIdx) => (
              <div key={groupIdx} className="p-3 bg-[#151515] border border-orange-500/10 rounded-lg">
                <div className="flex items-center justify-between text-[11px] text-white font-bold mb-1.5">
                  <span className="text-orange-400">{group[0].partyName}</span>
                  <span className="font-mono text-emerald-400">Rs. {group[0].amount.toLocaleString('en-IN')}</span>
                </div>
                <div className="space-y-1 text-[10px] font-mono text-[#666]">
                  {group.map((t, idx) => (
                    <div key={t.id} className="flex justify-between border-t border-[#222]/40 pt-1">
                      <span>Ref/Cheque No: {t.chequeNo || '—'}</span>
                      <span>S.N. #{t.sn} • Date: {t.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {smart.duplicates.length === 0 && (
              <div className="py-12 text-center text-xs text-[#444] font-sans">
                <CheckCircle className="w-8 h-8 text-emerald-500/40 mx-auto mb-2" />
                <p className="font-semibold text-[#888]">No duplicate postings found</p>
                <p className="text-[10px]">Your statement entries look clear of exact replicates.</p>
              </div>
            )}
          </div>
        </div>

        {/* Subscription/Recurring Payments scanner */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-purple-400" /> Subscription / Recurrent Payments
          </h3>
          <p className="text-xs text-[#555] mb-4">Counterparties with repeated transaction events of matching active amount and type.</p>

          <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1">
            {smart.repeatedPayments.slice(0, 10).map((rp, index) => (
              <div 
                key={index} 
                className="p-2.5 bg-[#151515] hover:bg-[#1a1a1a] border border-[#1f1f1f] rounded-lg flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-white truncate max-w-xs">{rp.partyName}</p>
                  <p className="text-[9px] uppercase tracking-wider text-[#666] font-mono font-bold mt-0.5">
                    Repeated {rp.count} times • {rp.type === 'credit' ? 'Inflows' : 'Outflows'}
                  </p>
                </div>
                <p className="text-xs font-bold font-mono text-purple-400">
                  {formatCurrency(rp.amount)}
                </p>
              </div>
            ))}

            {smart.repeatedPayments.length === 0 && (
              <div className="py-12 text-center text-xs text-[#444] font-sans">
                <HelpCircle className="w-8 h-8 text-neutral-500 mx-auto mb-2" />
                <p className="font-semibold text-[#888]">No recurrent payment loops found</p>
                <p className="text-[10px]">No highly structured cycle clusters detected.</p>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Advanced rankings and statistics summaries */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Outliers Detector & Large Txs */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-2.5">
            Statistical Outliers (Abnormally Large)
          </h3>
          <p className="text-xs text-[#555] mb-4">Transactions sitting outside the standard statistical variance threshold (Mean + 2 StdDev).</p>

          <div className="space-y-2.5 max-h-[250px] overflow-y-auto pr-1 font-mono">
            {smart.outliers.map((t) => (
              <div 
                key={t.id} 
                className="p-2.5 bg-[#151515] border-l-2 border-rose-500 rounded flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-sans font-semibold text-white truncate max-w-[180px]">{t.partyName}</p>
                  <p className="text-[10px] text-[#555] mt-0.5">S.N. #{t.sn} • Date: {t.date}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-rose-400">-{formatCurrency(t.amount, '')}</p>
                  <p className="text-[8px] text-[#444] mt-0.5">Deviation Outlier</p>
                </div>
              </div>
            ))}

            {smart.outliers.length === 0 && (
              <p className="text-xs text-[#555] text-center py-8 font-sans">No significant deviation outliers scanned.</p>
            )}
          </div>
        </div>

        {/* Temporal Busiest peaks card */}
        <div className="bg-[#111] border border-[#262626] rounded-xl p-5">
          <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4">
            Busiest Activity Peaks
          </h3>

          <div className="space-y-3.5 text-xs">
            
            <div className="flex items-center justify-between pb-3 border-b border-[#222]">
              <div>
                <p className="font-semibold text-white">Peak Transaction Date</p>
                <p className="text-[10px] text-[#555] mt-0.5">Day with the highest transactions count</p>
              </div>
              <div className="text-right font-mono">
                <p className="text-white font-bold">{busiestDay[0]}</p>
                <p className="text-[10px] text-blue-400">{(busiestDay[1] as any).count} transactions</p>
              </div>
            </div>

            <div className="flex items-center justify-between pb-3 border-b border-[#222]">
              <div>
                <p className="font-semibold text-white">Peak Transaction Month</p>
                <p className="text-[10px] text-[#555] mt-0.5">Month with highest total transactions</p>
              </div>
              <div className="text-right font-mono">
                <p className="text-white font-bold">{busiestMonth[0]}</p>
                <p className="text-[10px] text-blue-400">{(busiestMonth[1] as any).count} transactions</p>
              </div>
            </div>

            <div className="flex items-center justify-between pb-3 border-b border-[#222]">
              <div>
                <p className="font-semibold text-white">Largest Cash Transaction</p>
                <p className="text-[10px] text-[#555] mt-0.5">Highest volume recorded via cash</p>
              </div>
              <div className="text-right font-mono">
                <p className="text-white font-bold truncate max-w-[120px] font-sans">{largestCash ? largestCash.partyName : 'N/A'}</p>
                <p className="text-[10px] text-amber-500">{largestCash ? formatCurrency(largestCash.amount) : 'N/A'}</p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-white">Largest Cheque Transaction</p>
                <p className="text-[10px] text-[#555] mt-0.5">Highest volume recorded via cheque book</p>
              </div>
              <div className="text-right font-mono">
                <p className="text-white font-bold truncate max-w-[120px] font-sans">{largestCheque ? largestCheque.partyName : 'N/A'}</p>
                <p className="text-[10px] text-blue-400">{largestCheque ? formatCurrency(largestCheque.amount) : 'N/A'}</p>
              </div>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
}
