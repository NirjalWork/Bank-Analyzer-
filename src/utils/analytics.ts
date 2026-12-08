/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Transaction, BankStatementInfo, PartySummary, SmartAnalytics, AIInsight } from '../types';

export interface TransactionCategory {
  id: string;
  name: string;
  color: string;
  keywords: string[];
  types?: ('debit' | 'credit')[];
}

export const TRANSACTION_CATEGORIES: TransactionCategory[] = [
  {
    id: 'income',
    name: 'Salary & Income',
    color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    keywords: ['salary', 'remittance', 'dividend', 'interest credit', 'bonus', 'payroll', 'allowance', 'inward', 'deposit', 'credit interest', 'int.coll', 'subvention'],
    types: ['credit']
  },
  {
    id: 'vendors',
    name: 'Vendors & Suppliers',
    color: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    keywords: ['vendor', 'supplier', 'pvt', 'ltd', 'corp', 'distributor', 'wholesaler', 'enterprise', 'traders', 'solutions', 'technologies', 'services', 'co.', 'private limited', 'limited'],
    types: ['debit']
  },
  {
    id: 'utilities',
    name: 'Utilities & Bills',
    color: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    keywords: ['electricity', 'water', 'internet', 'nea', 'telecom', 'phone', 'recharge', 'sub', 'tv', 'insurance', 'dishhome', 'khanepani', 'wlink', 'vianet', 'subisu', 'ntc', 'ncell', 'life insurance'],
  },
  {
    id: 'rent',
    name: 'Rent & Lease',
    color: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    keywords: ['rent', 'lease', 'room', 'house', 'flat', 'landlord', 'rental', 'housing'],
  },
  {
    id: 'taxes',
    name: 'Taxes & Gov',
    color: 'bg-red-500/10 text-red-400 border-red-500/20',
    keywords: ['tax', 'vat', 'ird', 'custom', 'revenue', 'excise', 'fine', 'penalty', 'government', 'drtc', 'inland revenue', 'internal revenue'],
  },
  {
    id: 'charges',
    name: 'Bank Fees & Charges',
    color: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    keywords: ['charge', 'fee', 'interest debit', 'commission', 'annual fee', 'card fee', 'sms fee', 'vat on charge', 'service charge', 'issuance', 'reversal fee', 'debit interest', 'int.deb'],
    types: ['debit']
  },
  {
    id: 'transfers',
    name: 'Transfers & Wallets',
    color: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    keywords: ['transfer', 'self', 'own account', 'wallet', 'esewa', 'khalti', 'ips', 'fonepay transfer', 'connectips', 'nchl', 'imps', 'rtgs', 'neft', 'ebank', 'online transaction', 'uft'],
  },
  {
    id: 'cash',
    name: 'Cash Transactions',
    color: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
    keywords: ['cash deposit', 'cash withdrawal', 'atm', 'counter cash', 'cash dep', 'cash wdl', 'withdrawal atm', 'fastpath cash'],
  },
  {
    id: 'other',
    name: 'Other Payments',
    color: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
    keywords: [],
  }
];

export const getTransactionCategory = (t: Transaction): TransactionCategory => {
  const partyLower = (t.partyName || '').toLowerCase();
  const notesLower = (t.notes || '').toLowerCase();
  const chqLower = (t.chequeNo || '').toLowerCase();
  const textToSearch = `${partyLower} ${notesLower} ${chqLower}`;

  // Check tags first
  if (t.tags && t.tags.length > 0) {
    for (const tag of t.tags) {
      const cleanedTag = tag.toLowerCase().trim();
      const matched = TRANSACTION_CATEGORIES.find(
        cat => cat.id === cleanedTag || cat.name.toLowerCase() === cleanedTag || cat.name.toLowerCase().includes(cleanedTag)
      );
      if (matched) return matched;
    }
  }

  // Then do rule-based keyword match
  for (const cat of TRANSACTION_CATEGORIES) {
    if (cat.id === 'other') continue;
    
    // Check type constraint if specified
    if (cat.types && !cat.types.includes(t.type)) {
      continue;
    }

    // Check keyword matching
    const hasKeyword = cat.keywords.some(kw => textToSearch.includes(kw));
    if (hasKeyword) {
      return cat;
    }
  }

  // Fallback based on cash/cheque flags
  if (t.isCash) {
    return TRANSACTION_CATEGORIES.find(c => c.id === 'cash')!;
  }

  return TRANSACTION_CATEGORIES.find(c => c.id === 'other')!;
};

let _privacyMode = false;
export const setGlobalPrivacyMode = (mode: boolean) => {
  _privacyMode = mode;
};

// Format currency in standard Nepalese/Indian or general format
export const formatCurrency = (amount: number, currency: string = 'Rs.'): string => {
  if (_privacyMode) return `${currency} ***`;
  return `${currency} ${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

// Compute median helper
const getMedian = (values: number[]): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  if (sorted.length % 2 !== 0) {
    return sorted[half];
  }
  return (sorted[half - 1] + sorted[half]) / 2.0;
};

// Compute Party Summaries
export const computePartySummaries = (transactions: Transaction[]): PartySummary[] => {
  const groups: { [name: string]: Transaction[] } = {};
  
  for (const t of transactions) {
    const key = t.partyName || 'Unknown Party';
    if (!groups[key]) groups[key] = [];
    groups[key].push(t);
  }

  return Object.entries(groups).map(([partyName, list]) => {
    const sortedList = [...list].sort((a, b) => {
      // Sort by date or serial number
      if (a.date !== b.date) {
        return a.date.localeCompare(b.date);
      }
      return a.sn - b.sn;
    });

    let totalReceived = 0;
    let totalPaid = 0;
    let maxAmt = 0;
    let largestTransaction = sortedList[0];

    for (const t of list) {
      if (t.type === 'credit') {
        totalReceived += t.amount;
      } else {
        totalPaid += t.amount;
      }
      if (t.amount > maxAmt) {
        maxAmt = t.amount;
        largestTransaction = t;
      }
    }

    const netFlow = totalReceived - totalPaid;
    const transactionCount = list.length;
    const averageTransaction = list.reduce((sum, t) => sum + t.amount, 0) / transactionCount;
    
    const firstTransaction = sortedList[0];
    const latestTransaction = sortedList[sortedList.length - 1];

    return {
      partyName,
      totalReceived,
      totalPaid,
      netFlow,
      transactionCount,
      largestTransaction,
      averageTransaction,
      latestTransaction,
      firstTransaction,
      transactions: list,
    };
  }).sort((a, b) => b.transactionCount - a.transactionCount);
};

// Compute Smart Analytics
export const computeSmartAnalytics = (
  transactions: Transaction[],
  partySummaries: PartySummary[]
): SmartAnalytics => {
  if (transactions.length === 0) {
    return {
      duplicates: [],
      repeatedPayments: [],
      outliers: [],
      frequentParties: [],
      inactiveMonths: [],
      averageDailyCount: 0,
      averageMonthlyVolume: 0,
      averageCredit: 0,
      averageDebit: 0,
      medianTransaction: 0,
      mostCommonAmount: [],
    };
  }

  // 1. Detect duplicates: same date, same amount, same type, same party
  const dupGroups: { [key: string]: Transaction[] } = {};
  for (const t of transactions) {
    const key = `${t.date}_${t.partyName}_${t.amount}_${t.type}`;
    if (!dupGroups[key]) dupGroups[key] = [];
    dupGroups[key].push(t);
  }
  const duplicates = Object.values(dupGroups).filter(group => group.length > 1);

  // 2. Repeated payments: party + amount + type with count > 1
  const repeatMap: { [key: string]: { partyName: string; amount: number; count: number; type: 'debit' | 'credit' } } = {};
  for (const t of transactions) {
    const key = `${t.partyName}_${t.amount}_${t.type}`;
    if (!repeatMap[key]) {
      repeatMap[key] = { partyName: t.partyName, amount: t.amount, count: 0, type: t.type };
    }
    repeatMap[key].count++;
  }
  const repeatedPayments = Object.values(repeatMap)
    .filter(item => item.count > 1)
    .sort((a, b) => b.count - a.count);

  // 3. Outliers: Box plot or Mean + 2 * StdDev
  const amounts = transactions.map(t => t.amount);
  const mean = amounts.reduce((s, a) => s + a, 0) / amounts.length;
  const variance = amounts.reduce((s, a) => s + Math.pow(a - mean, 2), 0) / amounts.length;
  const stdDev = Math.sqrt(variance);
  const outlierThreshold = mean + 2 * stdDev;
  const outliers = transactions
    .filter(t => t.amount > outlierThreshold)
    .sort((a, b) => b.amount - a.amount);

  // 4. Frequent parties
  const frequentParties = partySummaries
    .map(p => {
      const creditTx = p.transactions.filter(t => t.type === 'credit');
      const debitTx = p.transactions.filter(t => t.type === 'debit');
      const isCreditor = creditTx.length >= debitTx.length;
      return {
        partyName: p.partyName,
        count: p.transactionCount,
        totalAmount: isCreditor ? p.totalReceived : p.totalPaid,
        type: (isCreditor ? 'credit' : 'debit') as 'debit' | 'credit',
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  // 5. Inactive Months
  const monthlyVolumes: { [month: string]: number } = {};
  for (const t of transactions) {
    if (t.date && t.date !== 'Unknown Date') {
      const month = t.date.substring(0, 7); // e.g., "2082-01"
      monthlyVolumes[month] = (monthlyVolumes[month] || 0) + t.amount;
    }
  }
  // Let's find any months with zero activity within the timeline range
  const monthsInvolved = Object.keys(monthlyVolumes).sort();
  const inactiveMonths: string[] = [];
  if (monthsInvolved.length > 1) {
    const startStr = monthsInvolved[0];
    const endStr = monthsInvolved[monthsInvolved.length - 1];
    let [startY, startM] = startStr.split('-').map(Number);
    const [endY, endM] = endStr.split('-').map(Number);

    while (startY < endY || (startY === endY && startM <= endM)) {
      const monthKey = `${startY}-${String(startM).padStart(2, '0')}`;
      if (!monthlyVolumes[monthKey]) {
        inactiveMonths.push(monthKey);
      }
      startM++;
      if (startM > 12) {
        startM = 1;
        startY++;
      }
    }
  }

  // 6. Basic aggregations
  const uniqueDates = new Set(transactions.map(t => t.date).filter(d => d !== 'Unknown Date'));
  const daysCount = uniqueDates.size || 1;
  const averageDailyCount = transactions.length / daysCount;

  const monthsCount = Object.keys(monthlyVolumes).length || 1;
  const totalVolume = transactions.reduce((sum, t) => sum + t.amount, 0);
  const averageMonthlyVolume = totalVolume / monthsCount;

  const credits = transactions.filter(t => t.type === 'credit').map(t => t.amount);
  const debits = transactions.filter(t => t.type === 'debit').map(t => t.amount);

  const averageCredit = credits.length > 0 ? credits.reduce((s, a) => s + a, 0) / credits.length : 0;
  const averageDebit = debits.length > 0 ? debits.reduce((s, a) => s + a, 0) / debits.length : 0;
  const medianTransaction = getMedian(amounts);

  // 7. Most common amount (mode)
  const amtFreq: { [amt: number]: number } = {};
  for (const t of transactions) {
    const rounded = Math.round(t.amount);
    amtFreq[rounded] = (amtFreq[rounded] || 0) + 1;
  }
  const mostCommonAmount = Object.entries(amtFreq)
    .map(([amt, count]) => ({ amount: Number(amt), count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    duplicates,
    repeatedPayments,
    outliers,
    frequentParties,
    inactiveMonths,
    averageDailyCount,
    averageMonthlyVolume,
    averageCredit,
    averageDebit,
    medianTransaction,
    mostCommonAmount,
  };
};

// Generate Plain-English Insights

export const generateAIInsights = (
  info: BankStatementInfo,
  transactions: Transaction[],
  partySummaries: PartySummary[],
  smart: SmartAnalytics
): AIInsight[] => {
  const insights: AIInsight[] = [];
  let idCounter = 1;
  const nextId = () => `insight_${idCounter++}`;

  if (transactions.length === 0) return [];

  const totalCredits = transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
  const totalDebits = transactions.filter(t => t.type === 'debit').reduce((s, t) => s + t.amount, 0);
  const netFlow = totalCredits - totalDebits;

  // Insight 1: Net Cash Flow Overview
  const flowPercentage = totalCredits > 0 ? (totalDebits / totalCredits) * 100 : 0;
  if (netFlow > 0) {
    insights.push({
      id: nextId(),
      category: 'stats',
      title: 'Positive Cash Accumulation',
      description: `Your account registered a healthy positive net flow of ${formatCurrency(netFlow)}. You retained ${((netFlow / totalCredits) * 100).toFixed(1)}% of your incoming credits.`,
      impact: 'positive',
    });
  } else if (netFlow < 0) {
    insights.push({
      id: nextId(),
      category: 'warning',
      title: 'Net Outflow Recorded',
      description: `Your account registered a net cash outflow of ${formatCurrency(Math.abs(netFlow))}. Outgoing payments exceeded incoming deposits by ${Math.abs(flowPercentage - 100).toFixed(1)}%.`,
      impact: 'negative',
    });
  }

  // Insight 2: Top Senders
  const senders = [...partySummaries].filter(p => p.totalReceived > 0).sort((a, b) => b.totalReceived - a.totalReceived);
  if (senders.length > 0) {
    const topSender = senders[0];
    const percentage = totalCredits > 0 ? (topSender.totalReceived / totalCredits) * 100 : 0;
    insights.push({
      id: nextId(),
      category: 'credit',
      title: 'Concentration of Incoming Funds',
      description: `The highest volume of incoming money came from "${topSender.partyName}", contributing ${formatCurrency(topSender.totalReceived)} (${percentage.toFixed(1)}% of total credit inflows).`,
      impact: 'positive',
    });
  }

  // Insight 3: Top Receivers
  const receivers = [...partySummaries].filter(p => p.totalPaid > 0).sort((a, b) => b.totalPaid - a.totalPaid);
  if (receivers.length > 0) {
    const topReceiver = receivers[0];
    const percentage = totalDebits > 0 ? (topReceiver.totalPaid / totalDebits) * 100 : 0;
    insights.push({
      id: nextId(),
      category: 'debit',
      title: 'Primary Expenditure Outlet',
      description: `The single largest recipient of funds was "${topReceiver.partyName}" with payments totaling ${formatCurrency(topReceiver.totalPaid)} (${percentage.toFixed(1)}% of total debit outflows).`,
      impact: 'neutral',
    });
  }

  // Insight 4: Anomalies & Duplicates
  if (smart.duplicates.length > 0) {
    const duplicateCount = smart.duplicates.reduce((sum, g) => sum + g.length - 1, 0);
    insights.push({
      id: nextId(),
      category: 'warning',
      title: 'Potential Double Billings/Duplicates',
      description: `We detected ${duplicateCount} transaction pair(s) with identical dates, parties, and amounts. Check if any are erroneous duplicate records or double payments.`,
      impact: 'attention',
    });
  }

  // Insight 5: Outstanding Outliers
  if (smart.outliers.length > 0) {
    const topOutlier = smart.outliers[0];
    insights.push({
      id: nextId(),
      category: 'warning',
      title: 'Abnormally Large Transaction',
      description: `An outlier transaction of ${formatCurrency(topOutlier.amount)} occurred on ${topOutlier.date} for "${topOutlier.partyName}". This is significantly higher than your average transaction size of ${formatCurrency(smart.medianTransaction)}.`,
      impact: 'attention',
    });
  }

  // Insight 6: Recurrence Cycles
  const highFrequencyPayments = smart.repeatedPayments.filter(rp => rp.count >= 3 && rp.type === 'debit');
  if (highFrequencyPayments.length > 0) {
    const cycle = highFrequencyPayments[0];
    insights.push({
      id: nextId(),
      category: 'general',
      title: 'Recurring Payment Cycle Detected',
      description: `You have a recurring payment pattern of ${formatCurrency(cycle.amount)} to "${cycle.partyName}" (repeated ${cycle.count} times). This behaves like a subscription, rent, or commercial contract.`,
      impact: 'neutral',
    });
  }

  // Insight 7: Most Active Months
  const monthlyCounts: { [month: string]: number } = {};
  for (const t of transactions) {
    if (t.date && t.date !== 'Unknown Date') {
      const month = t.date.substring(0, 7);
      monthlyCounts[month] = (monthlyCounts[month] || 0) + 1;
    }
  }
  const sortedMonths = Object.entries(monthlyCounts).sort((a, b) => b[1] - a[1]);
  if (sortedMonths.length > 0) {
    const busiestMonth = sortedMonths[0][0];
    const busiestCount = sortedMonths[0][1];
    insights.push({
      id: nextId(),
      category: 'stats',
      title: 'Peak Activity Period',
      description: `Your busiest month was "${busiestMonth}" with ${busiestCount} transactions. Ensure higher administrative and liquidity reviews are scheduled around this period.`,
      impact: 'neutral',
    });
  }

  // Fallback if very few data points
  if (insights.length < 3) {
    insights.push({
      id: nextId(),
      category: 'general',
      title: 'Stable Financial Run',
      description: `Analysis completed successfully across ${transactions.length} transactions. Your average single transaction amount sits at ${formatCurrency(transactions.reduce((s, t) => s + t.amount, 0) / transactions.length)}.`,
      impact: 'neutral',
    });
  }

  return insights;
};
