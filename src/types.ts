/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Transaction {
  id: string;
  sn: number;
  date: string;
  chequeNo: string;
  partyName: string;
  drAmount: number; // money sent (Debit)
  crAmount: number; // money received (Credit)
  amount: number;   // absolute active amount
  type: 'debit' | 'credit';
  balance?: number; // running balance if parsed
  isCash: boolean;
  isCheque: boolean;
  isBookmarked: boolean;
  notes: string;
  tags: string[];
  isSelfTransfer?: boolean;
  transferDestinationBank?: string;
  sourceBank?: string;
  rawRow?: Record<string, any>;
}

export interface BankStatementInfo {
  accountName: string;
  accountNo: string;
  bankName: string;
  dateFrom: string;
  dateTo: string;
  parsedBy: string;
  openingBalance?: number;
  closingBalance?: number;
  isReconciled?: boolean;
  allHeaders?: string[];
  metadata?: Record<string, string>;
}

export interface ParsedStatement {
  info: BankStatementInfo;
  transactions: Transaction[];
}

export interface PartySummary {
  partyName: string;
  totalReceived: number;
  totalPaid: number;
  netFlow: number;
  transactionCount: number;
  largestTransaction: Transaction;
  averageTransaction: number;
  latestTransaction: Transaction;
  firstTransaction: Transaction;
  transactions: Transaction[];
}

export interface SmartAnalytics {
  duplicates: Transaction[][];
  repeatedPayments: { partyName: string; amount: number; count: number; type: 'debit' | 'credit' }[];
  outliers: Transaction[];
  frequentParties: { partyName: string; count: number; totalAmount: number; type: 'debit' | 'credit' }[];
  inactiveMonths: string[];
  averageDailyCount: number;
  averageMonthlyVolume: number;
  averageCredit: number;
  averageDebit: number;
  medianTransaction: number;
  mostCommonAmount: { amount: number; count: number }[];
}

export interface DashboardSettings {
  defaultTab: string;
  enableAnimations: boolean;
  compactMode: boolean;
  saveHistory: boolean;
  privacyMode: boolean;
}

export interface AIInsight {
  id: string;
  category: 'credit' | 'debit' | 'warning' | 'stats' | 'general';
  title: string;
  description: string;
  impact?: 'positive' | 'neutral' | 'negative' | 'attention';
}

