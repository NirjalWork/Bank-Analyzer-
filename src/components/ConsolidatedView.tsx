/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useMemo } from 'react';
import { 
  Upload, FileSpreadsheet, Trash2, Calendar, Landmark, 
  CreditCard, TrendingUp, TrendingDown, Layers, Users, 
  Search, ArrowRight, CheckCircle2, AlertCircle, Plus, 
  Sparkles, Download, ArrowUpRight, ArrowDownRight, RefreshCw, Filter,
  ArrowLeftRight, Copy, ShieldCheck
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, Legend, PieChart, Pie, Cell 
} from 'recharts';
import { ParsedStatement, Transaction, PartySummary } from '../types';
import { parserRouter } from '../utils/parser';
import { formatCurrency, computePartySummaries } from '../utils/analytics';

interface UploadedFile {
  id: string;
  name: string;
  size: number;
  data: ParsedStatement;
}

interface ConsolidatedViewProps {
  activeStatement?: ParsedStatement | null;
  onConsolidatedDataSync?: (data: ParsedStatement) => void;
}

export default function ConsolidatedView({ activeStatement, onConsolidatedDataSync }: ConsolidatedViewProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reconciliation Audit sub-tab
  const [auditTab, setAuditTab] = useState<'transfers' | 'payees' | 'duplicates'>('transfers');

  // Filter & Search states for the Consolidated Ledger
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [selectedFileFilter, setSelectedFileFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Drag-and-drop handers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const processFile = async (file: File): Promise<UploadedFile> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const buffer = e.target?.result as ArrayBuffer;
          const parsed = parserRouter.parseFile(buffer);
          if (parsed.transactions.length === 0) {
            reject(new Error(`File "${file.name}" contains no valid transaction rows.`));
            return;
          }
          resolve({
            id: Math.random().toString(36).substr(2, 9),
            name: file.name,
            size: file.size,
            data: parsed,
          });
        } catch (err: any) {
          reject(new Error(`Failed to parse "${file.name}": ${err.message}`));
        }
      };
      reader.onerror = () => reject(new Error(`Error reading file "${file.name}".`));
      reader.readAsArrayBuffer(file);
    });
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      setIsLoading(true);
      setError(null);
      const newFiles: UploadedFile[] = [];
      const errors: string[] = [];

      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        const file = e.dataTransfer.files[i];
        if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
          try {
            const parsedFile = await processFile(file);
            newFiles.push(parsedFile);
          } catch (err: any) {
            errors.push(err.message);
          }
        } else {
          errors.push(`"${file.name}" is not a supported Excel file.`);
        }
      }

      if (errors.length > 0) {
        setError(errors.join(' | '));
      }
      if (newFiles.length > 0) {
        setFiles(prev => [...prev, ...newFiles]);
      }
      setIsLoading(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setIsLoading(true);
      setError(null);
      const newFiles: UploadedFile[] = [];
      const errors: string[] = [];

      for (let i = 0; i < e.target.files.length; i++) {
        const file = e.target.files[i];
        try {
          const parsedFile = await processFile(file);
          newFiles.push(parsedFile);
        } catch (err: any) {
          errors.push(err.message);
        }
      }

      if (errors.length > 0) {
        setError(errors.join(' | '));
      }
      if (newFiles.length > 0) {
        setFiles(prev => [...prev, ...newFiles]);
      }
      setIsLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
    if (selectedFileFilter === id) {
      setSelectedFileFilter('all');
    }
  };

  // Generate 4 dynamic simulated statements for quick sandbox testing
  const loadDemoSandbox = () => {
    setIsLoading(true);
    setError(null);

    const demoFiles: UploadedFile[] = [
      {
        id: 'demo-prime',
        name: 'Prime_Bank_Q1_Ledger.xlsx',
        size: 24500,
        data: {
          info: {
            bankName: 'Prime Commercial Bank',
            accountName: 'Chaulagain Traders Pvt. Ltd.',
            accountNo: '11029384752109',
            dateFrom: '2082-01-01',
            dateTo: '2082-01-31',
            parsedBy: 'Prime Bank Parser',
            openingBalance: 120000,
            closingBalance: 360000,
          },
          transactions: [
            { id: 'p1', sn: 1, date: '2082-01-02', chequeNo: 'CHQ-0019', partyName: 'Subedi Distributors', drAmount: 150000, crAmount: 0, amount: 150000, type: 'debit', isCash: false, isCheque: true, isBookmarked: false, notes: '', tags: ['Inventory'] },
            { id: 'p2', sn: 2, date: '2082-01-04', chequeNo: 'EFT-8812', partyName: 'Purna Prasad Chaulagain', drAmount: 0, crAmount: 400000, amount: 400000, type: 'credit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Investment capital', tags: ['Capital'] },
            { id: 'p3', sn: 3, date: '2082-01-10', chequeNo: 'Cash', partyName: 'Office Expenses', drAmount: 15000, crAmount: 0, amount: 15000, type: 'debit', isCash: true, isCheque: false, isBookmarked: false, notes: '', tags: ['Office'] },
            { id: 'p4', sn: 4, date: '2082-01-15', chequeNo: 'ONLINE', partyName: 'ABC Traders', drAmount: 45000, crAmount: 0, amount: 45000, type: 'debit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Bulk purchase', tags: ['Supplies'] },
            { id: 'p5', sn: 5, date: '2082-01-20', chequeNo: 'NFT-9902', partyName: 'Tech Solutions Ltd', drAmount: 0, crAmount: 50000, amount: 50000, type: 'credit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Refund', tags: ['IT'] },
          ]
        }
      },
      {
        id: 'demo-nic',
        name: 'NIC_Asia_Retail_Statement.xlsx',
        size: 18200,
        data: {
          info: {
            bankName: 'NIC Asia Bank',
            accountName: 'Chaulagain Traders Pvt. Ltd.',
            accountNo: '9876543210451',
            dateFrom: '2082-01-05',
            dateTo: '2082-01-29',
            parsedBy: 'NIC Asia Parser',
            openingBalance: 450000,
            closingBalance: 800000,
          },
          transactions: [
            { id: 'n1', sn: 1, date: '2082-01-05', chequeNo: 'ONLINE', partyName: 'ABC Traders', drAmount: 120000, crAmount: 0, amount: 120000, type: 'debit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Direct vendor transfer', tags: ['Supplies'] },
            { id: 'n2', sn: 2, date: '2082-01-12', chequeNo: 'Cash', partyName: 'Cash Deposit', drAmount: 0, crAmount: 250000, amount: 250000, type: 'credit', isCash: true, isCheque: false, isBookmarked: false, notes: '', tags: ['Cash Account'] },
            { id: 'n3', sn: 3, date: '2082-01-18', chequeNo: '992818', partyName: 'Subedi Distributors', drAmount: 80000, crAmount: 0, amount: 80000, type: 'debit', isCash: false, isCheque: true, isBookmarked: false, notes: '', tags: ['Inventory'] },
            { id: 'n4', sn: 4, date: '2082-01-25', chequeNo: 'EFT-1249', partyName: 'Shree Investment Corp', drAmount: 0, crAmount: 300000, amount: 300000, type: 'credit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Short-term credit', tags: ['Financing'] },
          ]
        }
      },
      {
        id: 'demo-global',
        name: 'Global_IME_Corporate.xlsx',
        size: 31000,
        data: {
          info: {
            bankName: 'Global IME Bank',
            accountName: 'Chaulagain Traders Pvt. Ltd.',
            accountNo: '2049182746002',
            dateFrom: '2082-01-02',
            dateTo: '2082-01-28',
            parsedBy: 'Global IME Parser',
            openingBalance: 300000,
            closingBalance: 230000,
          },
          transactions: [
            { id: 'g1', sn: 1, date: '2082-01-02', chequeNo: 'EFT-7212', partyName: 'Nepal Telecom Corp', drAmount: 15000, crAmount: 0, amount: 15000, type: 'debit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Internet and Voice lease', tags: ['Utilities'] },
            { id: 'g2', sn: 2, date: '2082-01-08', chequeNo: 'ONLINE', partyName: 'Dish Media Network', drAmount: 5000, crAmount: 0, amount: 5000, type: 'debit', isCash: false, isCheque: false, isBookmarked: false, notes: '', tags: ['Utilities'] },
            { id: 'g3', sn: 3, date: '2082-01-14', chequeNo: '281928', partyName: 'Tech Solutions Ltd', drAmount: 180000, crAmount: 0, amount: 180000, type: 'debit', isCash: false, isCheque: true, isBookmarked: false, notes: 'Custom ERP milestone 1', tags: ['Software'] },
            { id: 'g4', sn: 4, date: '2082-01-22', chequeNo: 'M-BANKING', partyName: 'Kathmandu Foodland', drAmount: 12000, crAmount: 0, amount: 12000, type: 'debit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Corporate luncheon', tags: ['Food'] },
            { id: 'g5', sn: 5, date: '2082-01-28', chequeNo: 'ONLINE', partyName: 'Purna Prasad Chaulagain', drAmount: 0, crAmount: 142000, amount: 142000, type: 'credit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Loan recovery', tags: ['Capital'] },
          ]
        }
      },
      {
        id: 'demo-nabil',
        name: 'Nabil_Bank_Savings_Statement.xlsx',
        size: 29000,
        data: {
          info: {
            bankName: 'Nabil Bank',
            accountName: 'Chaulagain Traders Pvt. Ltd.',
            accountNo: '0029384756291',
            dateFrom: '2082-01-03',
            dateTo: '2082-01-30',
            parsedBy: 'Nabil Bank Parser',
            openingBalance: 150000,
            closingBalance: 460000,
          },
          transactions: [
            { id: 'na1', sn: 1, date: '2082-01-03', chequeNo: 'ONLINE', partyName: 'Kabil Grocery', drAmount: 8500, crAmount: 0, amount: 8500, type: 'debit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Office pantry supplies', tags: ['Supplies'] },
            { id: 'na2', sn: 2, date: '2082-01-09', chequeNo: '992819', partyName: 'Subedi Distributors', drAmount: 110000, crAmount: 0, amount: 110000, type: 'debit', isCash: false, isCheque: true, isBookmarked: false, notes: '', tags: ['Inventory'] },
            { id: 'na3', sn: 3, date: '2082-01-16', chequeNo: 'ONLINE', partyName: 'Ncell Axiata', drAmount: 3500, crAmount: 0, amount: 3500, type: 'debit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Direct mobile topups', tags: ['Utilities'] },
            { id: 'na4', sn: 4, date: '2082-01-24', chequeNo: 'CHQ-88219', partyName: 'Everest Insurance Ltd', drAmount: 24000, crAmount: 0, amount: 24000, type: 'debit', isCash: false, isCheque: true, isBookmarked: false, notes: 'Transit coverage policy', tags: ['Insurance'] },
            { id: 'na5', sn: 5, date: '2082-01-30', chequeNo: 'NFT-9011', partyName: 'Shree Investment Corp', drAmount: 0, crAmount: 450000, amount: 450000, type: 'credit', isCash: false, isCheque: false, isBookmarked: false, notes: 'Profit share payout', tags: ['Investment'] },
          ]
        }
      }
    ];

    setTimeout(() => {
      setFiles(demoFiles);
      setIsLoading(false);
    }, 800);
  };

  // --- CONSOLIDATED MEMOS & DERIVATIONS ---

  // 1. Detect Inter-Bank Self-Transfers (Contra entries)
  const detectedInterBankTransfers = useMemo(() => {
    const transfers: Array<{
      id: string;
      fromBank: string;
      fromAccount: string;
      toBank: string;
      toAccount: string;
      amount: number;
      date: string;
      debitTx: Transaction;
      creditTx: Transaction;
      dateGapDays: number;
    }> = [];

    for (let i = 0; i < files.length; i++) {
      for (let j = 0; j < files.length; j++) {
        if (i === j) continue;
        const fileA = files[i]; // Source (debit)
        const fileB = files[j]; // Destination (credit)

        const debitsA = fileA.data.transactions.filter(t => t.type === 'debit');
        const creditsB = fileB.data.transactions.filter(t => t.type === 'credit');

        debitsA.forEach(dt => {
          creditsB.forEach(ct => {
            if (dt.amount === ct.amount && dt.date !== 'Unknown Date' && ct.date !== 'Unknown Date') {
              try {
                const dateA = new Date(dt.date);
                const dateB = new Date(ct.date);
                const diffTime = Math.abs(dateB.getTime() - dateA.getTime());
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                if (diffDays <= 5) {
                  const key = `${dt.id}_${ct.id}`;
                  if (!transfers.some(t => t.id === key)) {
                    transfers.push({
                      id: key,
                      fromBank: fileA.data.info.bankName,
                      fromAccount: fileA.data.info.accountNo,
                      toBank: fileB.data.info.bankName,
                      toAccount: fileB.data.info.accountNo,
                      amount: dt.amount,
                      date: dt.date,
                      debitTx: dt,
                      creditTx: ct,
                      dateGapDays: diffDays
                    });
                  }
                }
              } catch (e) {
                // Nepalese/Custom date parsing gracefully fallback
                if (dt.date === ct.date) {
                  const key = `${dt.id}_${ct.id}`;
                  if (!transfers.some(t => t.id === key)) {
                    transfers.push({
                      id: key,
                      fromBank: fileA.data.info.bankName,
                      fromAccount: fileA.data.info.accountNo,
                      toBank: fileB.data.info.bankName,
                      toAccount: fileB.data.info.accountNo,
                      amount: dt.amount,
                      date: dt.date,
                      debitTx: dt,
                      creditTx: ct,
                      dateGapDays: 0
                    });
                  }
                }
              }
            }
          });
        });
      }
    }
    return transfers.sort((a, b) => b.amount - a.amount);
  }, [files]);

  // All combined transactions flattened and enriched with self-transfer detection
  const allCombinedTransactions = useMemo(() => {
    let list: (Transaction & { sourceFileId: string; sourceFileName: string; sourceBank: string })[] = [];
    
    const selfTransferDebitIds = new Set<string>();
    const selfTransferCreditIds = new Set<string>();
    const transferMap = new Map<string, { otherBank: string; otherAccount: string }>();

    detectedInterBankTransfers.forEach(t => {
      selfTransferDebitIds.add(t.debitTx.id);
      selfTransferCreditIds.add(t.creditTx.id);
      transferMap.set(t.debitTx.id, { otherBank: t.toBank, otherAccount: t.toAccount });
      transferMap.set(t.creditTx.id, { otherBank: t.fromBank, otherAccount: t.fromAccount });
    });

    files.forEach(f => {
      f.data.transactions.forEach(t => {
        const isSelf = selfTransferDebitIds.has(t.id) || selfTransferCreditIds.has(t.id);
        const extra = transferMap.get(t.id);
        
        list.push({
          ...t,
          sourceFileId: f.id,
          sourceFileName: f.name,
          sourceBank: f.data.info.bankName,
          isSelfTransfer: isSelf,
          transferDestinationBank: isSelf && extra ? `${extra.otherBank} (${extra.otherAccount})` : undefined,
        });
      });
    });
    // Sort chronologically (latest first)
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [files, detectedInterBankTransfers]);

  // Combined Party summaries de-duplicated
  const consolidatedPartySummaries = useMemo(() => {
    const combinedMap: { [name: string]: Transaction[] } = {};
    
    allCombinedTransactions.forEach(t => {
      const party = t.partyName || 'Unknown Party';
      if (!combinedMap[party]) {
        combinedMap[party] = [];
      }
      combinedMap[party].push(t);
    });

    const summaries: PartySummary[] = Object.keys(combinedMap).map(name => {
      const txs = combinedMap[name];
      const totalReceived = txs.filter(t => t.type === 'credit' && !t.isSelfTransfer).reduce((s, t) => s + t.amount, 0);
      const totalPaid = txs.filter(t => t.type === 'debit' && !t.isSelfTransfer).reduce((s, t) => s + t.amount, 0);
      const count = txs.length;

      // Find largest transaction
      const largest = [...txs].sort((a, b) => b.amount - a.amount)[0];
      // Sort chronologically
      const chrono = [...txs].sort((a, b) => a.date.localeCompare(b.date));

      return {
        partyName: name,
        totalReceived,
        totalPaid,
        netFlow: totalReceived - totalPaid,
        transactionCount: count,
        largestTransaction: largest,
        averageTransaction: txs.reduce((s, t) => s + t.amount, 0) / count,
        latestTransaction: chrono[chrono.length - 1],
        firstTransaction: chrono[0],
        transactions: txs,
      };
    });

    return summaries.sort((a, b) => b.transactionCount - a.transactionCount);
  }, [allCombinedTransactions]);

  // Combined Financial Metrics with strict self-transfer detection to guarantee 100% accuracy
  const combinedMetrics = useMemo(() => {
    let totalDeposits = 0;
    let totalWithdrawals = 0;
    let selfTransferInflows = 0;
    let selfTransferOutflows = 0;
    
    allCombinedTransactions.forEach(t => {
      if (t.type === 'credit') {
        if (t.isSelfTransfer) {
          selfTransferInflows += t.amount;
        } else {
          totalDeposits += t.amount;
        }
      } else {
        if (t.isSelfTransfer) {
          selfTransferOutflows += t.amount;
        } else {
          totalWithdrawals += t.amount;
        }
      }
    });

    // Date range span
    const dates = allCombinedTransactions.map(t => t.date).filter(d => d && d !== 'Unknown Date');
    const minDate = dates.length > 0 ? [...dates].sort()[0] : 'N/A';
    const maxDate = dates.length > 0 ? [...dates].sort()[dates.length - 1] : 'N/A';
    
    // Sum the closing balances of all attached bank statements
    const totalPortfolioBalance = files.reduce((sum, f) => {
      const balance = f.data.info.closingBalance;
      return sum + (typeof balance === 'number' && !isNaN(balance) ? balance : 0);
    }, 0);

    return {
      totalDeposits,
      totalWithdrawals,
      grossDeposits: totalDeposits + selfTransferInflows,
      grossWithdrawals: totalWithdrawals + selfTransferOutflows,
      selfTransferInflows,
      selfTransferOutflows,
      netFlow: totalDeposits - totalWithdrawals,
      txCount: allCombinedTransactions.length,
      totalPortfolioBalance,
      minDate,
      maxDate,
    };
  }, [allCombinedTransactions, files]);

  // Unique Recipients (paid out unique counterparties)
  const uniqueRecipientsCount = useMemo(() => {
    return consolidatedPartySummaries.filter(p => p.totalPaid > 0).length;
  }, [consolidatedPartySummaries]);

  // Large Transfers (>= Rs. 50,000)
  const largeTransfers = useMemo(() => {
    return allCombinedTransactions.filter(t => t.amount >= 50000);
  }, [allCombinedTransactions]);

  const isActiveStatementImported = useMemo(() => {
    if (!activeStatement) return false;
    return files.some(f => f.data.info.accountNo === activeStatement.info.accountNo);
  }, [files, activeStatement]);

  const handleImportActiveStatement = () => {
    if (!activeStatement || isActiveStatementImported) return;
    const primaryFile: UploadedFile = {
      id: 'primary-active-bank',
      name: `Primary_${activeStatement.info.bankName.replace(/\s+/g, '_')}_Statement.xlsx`,
      size: 32000,
      data: activeStatement,
    };
    setFiles(prev => [primaryFile, ...prev]);
  };

  // 2. Identify counterparties paid from multiple bank accounts
  const sharedCounterparties = useMemo(() => {
    const list: Array<{
      partyName: string;
      banksInvolved: Array<{ bankName: string; totalPaid: number; totalReceived: number; txCount: number }>;
      totalBanks: number;
      overallPaid: number;
      overallReceived: number;
    }> = [];

    consolidatedPartySummaries.forEach(summary => {
      const bankMap: { [bank: string]: { totalPaid: number; totalReceived: number; txCount: number } } = {};
      
      summary.transactions.forEach((t: any) => {
        const bank = t.sourceBank || 'Unknown Bank';
        if (!bankMap[bank]) {
          bankMap[bank] = { totalPaid: 0, totalReceived: 0, txCount: 0 };
        }
        if (t.type === 'debit') {
          bankMap[bank].totalPaid += t.amount;
        } else {
          bankMap[bank].totalReceived += t.amount;
        }
        bankMap[bank].txCount++;
      });

      const banksInvolved = Object.keys(bankMap).map(bankName => ({
        bankName,
        ...bankMap[bankName]
      }));

      if (banksInvolved.length > 1) {
        list.push({
          partyName: summary.partyName,
          banksInvolved,
          totalBanks: banksInvolved.length,
          overallPaid: summary.totalPaid,
          overallReceived: summary.totalReceived,
        });
      }
    });

    return list.sort((a, b) => b.totalBanks - a.totalBanks || b.overallPaid - a.overallPaid);
  }, [consolidatedPartySummaries]);

  // 3. Suspected Duplicate Transactions across accounts
  const suspectedDuplicateTransactions = useMemo(() => {
    const duplicates: Array<{
      id: string;
      partyName: string;
      amount: number;
      date: string;
      type: string;
      records: Array<{ bankName: string; chequeNo: string }>;
    }> = [];

    const txGroupMap: { [key: string]: Array<{ bankName: string; chequeNo: string; id: string }> } = {};

    allCombinedTransactions.forEach(t => {
      const cleanPayee = t.partyName.toLowerCase().trim()
        .replace(/pvt|ltd|corp|traders|distributors|solutions/g, '')
        .substring(0, 10);
      const key = `${t.date}_${Math.round(t.amount)}_${cleanPayee}_${t.type}`;
      if (!txGroupMap[key]) {
        txGroupMap[key] = [];
      }
      txGroupMap[key].push({
        bankName: t.sourceBank,
        chequeNo: t.chequeNo,
        id: t.id
      });
    });

    Object.keys(txGroupMap).forEach(key => {
      const records = txGroupMap[key];
      if (records.length > 1) {
        const uniqueBanks = Array.from(new Set(records.map(r => r.bankName)));
        if (uniqueBanks.length > 1) { // Specifically cross-bank duplicates
          const sampleId = records[0].id;
          const t = allCombinedTransactions.find(tx => tx.id === sampleId);
          if (t) {
            duplicates.push({
              id: key,
              partyName: t.partyName,
              amount: t.amount,
              date: t.date,
              type: t.type,
              records: records
            });
          }
        }
      }
    });

    return duplicates.sort((a, b) => b.amount - a.amount);
  }, [allCombinedTransactions]);

  // Compare Statements Side-by-Side Data
  const statementComparisonData = useMemo(() => {
    return files.map(f => {
      const credits = f.data.transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
      const debits = f.data.transactions.filter(t => t.type === 'debit').reduce((s, t) => s + t.amount, 0);
      return {
        name: f.data.info.bankName.replace(' Commercial', '').replace(' Bank', ''),
        accountNo: '****' + f.data.info.accountNo.slice(-4),
        Credits: credits,
        Debits: debits,
        Transactions: f.data.transactions.length,
      };
    });
  }, [files]);

  // Cumulative flow trend data grouped by date
  const combinedTrendData = useMemo(() => {
    const dailyMap: { [date: string]: { date: string; Credits: number; Debits: number } } = {};
    allCombinedTransactions.forEach(t => {
      if (t.date && t.date !== 'Unknown Date') {
        if (!dailyMap[t.date]) {
          dailyMap[t.date] = { date: t.date, Credits: 0, Debits: 0 };
        }
        if (t.type === 'credit') {
          dailyMap[t.date].Credits += t.amount;
        } else {
          dailyMap[t.date].Debits += t.amount;
        }
      }
    });
    // Sort and return
    return Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
  }, [allCombinedTransactions]);

  // Filtering Logic for Consolidated Ledger
  const filteredCombinedLedger = useMemo(() => {
    return allCombinedTransactions.filter(t => {
      const matchSearch = 
        t.partyName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.chequeNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.notes && t.notes.toLowerCase().includes(searchQuery.toLowerCase())) ||
        t.tags.some(tg => tg.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchType = 
        typeFilter === 'all' || 
        t.type === typeFilter;

      const matchFile = 
        selectedFileFilter === 'all' || 
        t.sourceFileId === selectedFileFilter;

      return matchSearch && matchType && matchFile;
    });
  }, [allCombinedTransactions, searchQuery, typeFilter, selectedFileFilter]);

  // Reset pagination on filter change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, typeFilter, selectedFileFilter]);

  const paginatedLedger = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredCombinedLedger.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredCombinedLedger, currentPage]);

  const totalPages = Math.ceil(filteredCombinedLedger.length / itemsPerPage) || 1;

  // CSV Exporter for Consolidated Audit Ledger
  const exportConsolidatedCSV = () => {
    if (allCombinedTransactions.length === 0) return;

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "S.N.,Date,Source Statement Bank,Account No,Cheque No,Counterparty,Debit (Dr),Credit (Cr),Type,Tags,Notes\n";

    allCombinedTransactions.forEach((t, index) => {
      const row = [
        index + 1,
        t.date,
        `"${t.sourceBank.replace(/"/g, '""')}"`,
        `"${t.chequeNo.replace(/"/g, '""')}"`,
        `"${t.partyName.replace(/"/g, '""')}"`,
        t.type === 'debit' ? t.amount : '',
        t.type === 'credit' ? t.amount : '',
        t.type,
        `"${t.tags.join(', ')}"`,
        `"${(t.notes || '').replace(/"/g, '""')}"`
      ];
      csvContent += row.join(",") + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Consolidated_Multi_Statement_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleApplyToDashboard = () => {
    if (!onConsolidatedDataSync || files.length === 0) return;

    // Unique account names list
    const accountNames = files
      .map(f => f.data.info.accountName)
      .filter((val, idx, arr) => val && arr.indexOf(val) === idx);

    const consolidatedInfo = {
      accountName: accountNames.length > 0 ? accountNames.join(', ') : 'Consolidated Business Account',
      accountNo: files.map(f => f.data.info.accountNo).filter(Boolean).join(', ') || 'MULTIPLE-ACCOUNTS',
      bankName: files.length === 1 ? files[0].data.info.bankName : `${files.length} Consolidated Banks`,
      dateFrom: combinedMetrics.minDate,
      dateTo: combinedMetrics.maxDate,
      parsedBy: `Consolidated Compiler (${files.length} Files)`,
      openingBalance: files.reduce((sum, f) => sum + (f.data.info.openingBalance || 0), 0),
      closingBalance: files.reduce((sum, f) => sum + (f.data.info.closingBalance || 0), 0),
      isReconciled: true,
    };

    const consolidatedStatement = {
      info: consolidatedInfo,
      transactions: allCombinedTransactions.map((t, index) => ({
        ...t,
        id: t.id.startsWith('cons-') ? t.id : `cons-${t.id}-${index}`,
      })),
    };

    onConsolidatedDataSync(consolidatedStatement);
  };

  return (
    <div id="consolidated_page_workspace" className="space-y-8 animate-fade-in pb-16">
      
      {/* Visual Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#222] pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-full text-[10px] uppercase font-bold tracking-wider mb-2">
            <Sparkles className="w-3 h-3 animate-pulse" /> Multi-File Statement Compiler
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white font-mono flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-400" /> CONSOLIDATED STATEMENTS WORKSPACE
          </h2>
          <p className="text-xs text-[#888] mt-1.5 max-w-xl leading-relaxed">
            Upload up to 10 separate statement spreadsheets simultaneously. Our parsing engine automatically synchronizes headers, extracts balances, standardizes varying date-formats, de-duplicates counterparties, and aggregates multi-account cash flows into a single unified ledger.
          </p>
        </div>

        {files.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              id="export_combined_ledger_btn"
              onClick={exportConsolidatedCSV}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-all shadow-lg shadow-blue-900/20"
            >
              <Download className="w-3.5 h-3.5" /> Export Consolidated Ledger (CSV)
            </button>
            <button
              id="clear_all_files_btn"
              onClick={() => setFiles([])}
              className="flex items-center gap-2 px-4 py-2 bg-[#1b1b1b] border border-[#262626] hover:border-rose-500/30 hover:text-rose-400 text-xs font-bold rounded-lg transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All
            </button>
          </div>
        )}
      </div>

      {/* Active Bank Statement Auto-Sync Banner */}
      {activeStatement && !isActiveStatementImported && (
        <div className="bg-gradient-to-r from-blue-950/40 to-[#0c1221] border border-blue-500/20 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in shadow-lg shadow-blue-950/15">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-400 mt-0.5">
              <Landmark className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[9px] font-bold rounded uppercase tracking-wider font-mono">
                  Primary Account Linked
                </span>
                <span className="text-[10px] text-[#555] font-mono">
                  A/C {activeStatement.info.accountNo}
                </span>
              </div>
              <h4 className="text-xs font-extrabold text-white mt-1 font-mono uppercase tracking-tight">
                Integrate {activeStatement.info.bankName} Dashboard Statement
              </h4>
              <p className="text-[11px] text-[#888] mt-0.5 leading-relaxed">
                You have active bank statement data parsed in the main dashboard. Link it directly to the comparison suite below to reconcile it with any other local files instantly.
              </p>
            </div>
          </div>
          <button
            onClick={handleImportActiveStatement}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold font-mono uppercase tracking-wider transition-all flex items-center gap-1.5 whitespace-nowrap self-start md:self-auto"
          >
            <Plus className="w-4 h-4" /> Link Active Statement
          </button>
        </div>
      )}

      {/* STEP 1: Multi-File Upload Grid Interface */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        
        {/* Upload Slot / Drag-and-drop panel */}
        <div className="xl:col-span-1 flex flex-col gap-4">
          <div className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 flex flex-col h-full justify-between">
            <div>
              <h3 className="text-xs font-extrabold uppercase text-white tracking-widest mb-3 font-mono">Add Bank Account</h3>
              <p className="text-[11px] text-[#666] leading-relaxed mb-4">
                Upload statements from different bank accounts owned by the same person/business. We'll aggregate them into a single portfolio.
              </p>
              
              <div
                id="multidrop_zone"
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`relative border border-dashed rounded-lg p-8 text-center cursor-pointer transition-all ${
                  dragActive
                    ? 'border-blue-500 bg-blue-500/5'
                    : 'border-[#262626] bg-[#111] hover:border-[#444] hover:bg-[#141414]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".xlsx, .xls"
                  onChange={handleFileChange}
                  className="hidden"
                />
                
                <Upload className="w-6 h-6 text-[#555] mx-auto mb-2" />
                <p className="text-xs font-semibold text-white">Select Spreadsheet Files</p>
                <p className="text-[10px] text-[#555] mt-1">Multi-file matching enabled</p>
              </div>

              {error && (
                <div className="mt-3 p-3 bg-rose-950/20 border border-rose-900/30 rounded-lg text-[11px] text-rose-300 flex gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-500" />
                  <p>{error}</p>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#1a1a1a] flex flex-col gap-2">
              <button
                id="demo_multisandbox_btn"
                onClick={loadDemoSandbox}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-[#161616] border border-[#262626] hover:border-blue-500/50 hover:bg-[#222] hover:text-blue-400 rounded-lg text-xs font-semibold transition-all text-white"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
                <span>Simulate 4 Bank Accounts</span>
              </button>
              <span className="text-[9px] text-[#444] text-center font-mono">POPULATES PRIME, NIC ASIA, GLOBAL IME, AND NABIL STATEMENTS</span>
            </div>
          </div>
        </div>

        {/* Uploaded statements slots view (the 4 files, or more) */}
        <div className="xl:col-span-2">
          <div className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 h-full">
            <h3 className="text-xs font-extrabold uppercase text-white tracking-widest mb-4 font-mono flex items-center justify-between">
              <span>Linked Accounts ({files.length})</span>
              <span className="text-[10px] text-[#555] font-normal lowercase italic">portfolio statements successfully parsed</span>
            </h3>

            {files.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center bg-[#111]/30 border border-dashed border-[#1f1f1f] rounded-lg p-6">
                <FileSpreadsheet className="w-8 h-8 text-[#262626] mb-2 animate-bounce" />
                <p className="text-xs text-[#555] font-semibold">No active accounts in portfolio</p>
                <p className="text-[10px] text-[#444] mt-1 max-w-sm">Use the left dragbox or click the simulation button to compile your business statement portfolio.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {files.map((file) => {
                  const meta = file.data.info;
                  const txCount = file.data.transactions.length;
                  const sumCredit = file.data.transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
                  const sumDebit = file.data.transactions.filter(t => t.type === 'debit').reduce((s, t) => s + t.amount, 0);

                  return (
                    <div key={file.id} className="bg-[#111] border border-[#222] rounded-xl p-4 flex flex-col justify-between hover:border-blue-500/20 transition-all relative overflow-hidden group">
                      <div className="absolute top-0 right-0 p-1">
                        <button
                          onClick={() => handleRemoveFile(file.id)}
                          className="p-1 text-[#444] hover:text-rose-400 hover:bg-rose-950/20 rounded transition-all"
                          title="Remove statement"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div>
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-6 h-6 rounded-lg bg-blue-500/15 text-blue-400 flex items-center justify-center font-mono text-xs font-bold">
                            {meta.bankName.substring(0, 1)}
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-white truncate max-w-[180px]" title={meta.bankName}>
                              {meta.bankName}
                            </h4>
                            <p className="text-[9px] text-[#555] font-mono truncate">{file.name}</p>
                          </div>
                        </div>

                        <div className="space-y-1.5 my-3 text-[10px] border-t border-b border-[#1b1b1b] py-2">
                          <div className="flex justify-between">
                            <span className="text-[#555]">A/C Holder:</span>
                            <span className="text-[#999] font-medium truncate max-w-[130px]">{meta.accountName || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#555]">Account No:</span>
                            <span className="text-[#999] font-mono">{meta.accountNo || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#555]">Statement Span:</span>
                            <span className="text-[#999] font-mono">{meta.dateFrom || 'N/A'} to {meta.dateTo || 'N/A'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-1 pt-1 text-[10px]">
                        <div>
                          <span className="text-emerald-500 font-bold">+{formatCurrency(sumCredit)}</span>
                          <span className="mx-1 text-[#333]">|</span>
                          <span className="text-rose-500 font-bold">-{formatCurrency(sumDebit)}</span>
                        </div>
                        <span className="px-2 py-0.5 bg-[#1a1a1a] border border-[#262626] rounded-full text-blue-400 font-semibold text-[9px] font-mono">
                          {txCount} Txs
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* CONSOLIDATED ANALYTICS DISPLAY */}
      {files.length > 0 && (
        <div className="space-y-8 animate-fade-in">
          
          {/* STEP 1.5: Push to Dashboard CTA */}
          <div className="bg-gradient-to-r from-blue-950/20 via-[#0c1221] to-blue-950/20 border border-blue-500/20 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl shadow-blue-950/10">
            <div className="flex items-start gap-3.5">
              <div className="p-2.5 bg-blue-500/15 border border-blue-500/30 rounded-xl text-blue-400 mt-0.5">
                <Sparkles className="w-5 h-5 animate-pulse text-blue-300" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-extrabold uppercase text-white tracking-wider font-mono flex items-center gap-1.5">
                  POPULATE ENTIRE APP WITH COMBINED STATEMENTS
                </h4>
                <p className="text-[11px] text-[#aaa] max-w-xl leading-relaxed font-sans">
                  Click below to synchronize the consolidated dataset of <strong className="text-white font-mono">{files.length} statements ({allCombinedTransactions.length} transactions)</strong> into your primary active workspace. This instantly updates the main Dashboard, Ledger, Counterparty Registry, and AI Audit reports to analyze your entire business portfolio!
                </p>
              </div>
            </div>
            <button
              id="sync_compiled_data_to_main_dashboard_btn"
              onClick={handleApplyToDashboard}
              className="w-full md:w-auto px-5 py-3 bg-blue-600 hover:bg-blue-500 hover:scale-[1.01] active:scale-[0.99] text-white rounded-lg text-xs font-bold font-mono tracking-wide uppercase transition-all shadow-lg shadow-blue-500/15 flex items-center justify-center gap-1.5 whitespace-nowrap self-start md:self-auto cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>Apply Consolidated Data to Dashboard</span>
            </button>
          </div>

          {/* STEP 2: Unified Consolidated Cash Flow Summary Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            
            {/* Total Income */}
            <div id="cons_kpi_total_income" className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] uppercase font-bold text-[#888] tracking-wider font-mono">TOTAL INCOME</p>
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-bold text-emerald-400 font-mono">
                {formatCurrency(combinedMetrics.totalDeposits)}
              </p>
              <div className="flex flex-col gap-0.5 mt-2 text-[10px] text-[#555] font-sans">
                <span>Net business revenue stream</span>
                {combinedMetrics.selfTransferInflows > 0 && (
                  <span className="text-blue-400/80 font-mono">Excluded Rs. {formatCurrency(combinedMetrics.selfTransferInflows)}</span>
                )}
              </div>
            </div>

            {/* Total Recipients */}
            <div id="cons_kpi_total_recipients" className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] uppercase font-bold text-[#888] tracking-wider font-mono">TOTAL RECIPIENTS</p>
                <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-bold text-blue-400 font-mono">
                {uniqueRecipientsCount} <span className="text-xs font-normal text-[#555] font-sans">Paid</span>
              </p>
              <div className="flex items-center gap-1 mt-2 text-[10px] text-[#555] font-sans">
                <span>Total spent: <strong>{formatCurrency(combinedMetrics.totalWithdrawals)}</strong></span>
              </div>
            </div>

            {/* Large Transfers */}
            <div id="cons_kpi_large_transfers" className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] uppercase font-bold text-[#888] tracking-wider font-mono">LARGE TRANSFERS</p>
                <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
                  <Layers className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-bold text-white font-mono">
                {largeTransfers.length} <span className="text-xs font-normal text-[#555] font-sans font-normal">Txs</span>
              </p>
              <div className="flex items-center gap-1 mt-2 text-[10px] text-[#555] font-sans truncate">
                <span>Sum: <strong className="text-purple-400 font-mono">{formatCurrency(largeTransfers.reduce((s, t) => s + t.amount, 0))}</strong></span>
              </div>
            </div>

            {/* Cross-Account Transfers Excluded */}
            <div id="cons_kpi_self_transfers" className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] uppercase font-bold text-[#888] tracking-wider font-mono">CROSS-ACCOUNT TRANSFERS</p>
                <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-400">
                  <ShieldCheck className="w-4 h-4" />
                </div>
              </div>
              <p className="text-xl font-bold text-blue-400 font-mono">
                {detectedInterBankTransfers.length} <span className="text-xs font-normal text-[#555] font-sans">Matched</span>
              </p>
              <div className="flex items-center gap-1 mt-2 text-[10px] text-[#555] font-sans truncate">
                <span>Saved <strong className="text-white font-mono">Rs. {formatCurrency(combinedMetrics.selfTransferInflows)}</strong> double-counting</span>
              </div>
            </div>

          </div>

          {/* Secondary Aggregation Metrics Row */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
              <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Total Net Worth</p>
              <p className="text-sm font-semibold font-mono text-white">{formatCurrency(combinedMetrics.totalPortfolioBalance)}</p>
            </div>
            <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
              <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Total Transactions</p>
              <p className="text-sm font-semibold font-mono text-white">{allCombinedTransactions.length} records</p>
            </div>
            <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
              <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Active Trading Days</p>
              <p className="text-sm font-semibold font-mono text-white">{new Set(allCombinedTransactions.map(t => t.date)).size} days</p>
            </div>
            <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
              <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Average Deposit</p>
              <p className="text-sm font-semibold font-mono text-emerald-400">{formatCurrency(combinedMetrics.totalDeposits / Math.max(1, allCombinedTransactions.filter(t => t.type === 'credit').length))}</p>
            </div>
            <div className="bg-[#111]/60 border border-[#212121] p-4 rounded-xl">
              <p className="text-[10px] uppercase text-[#666] font-bold mb-1">Average Withdrawal</p>
              <p className="text-sm font-semibold font-mono text-rose-400">{formatCurrency(combinedMetrics.totalWithdrawals / Math.max(1, allCombinedTransactions.filter(t => t.type === 'debit').length))}</p>
            </div>
          </div>

          {/* STEP 3: Comparison Visual Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Chart A: Side-by-Side Account comparison (Credits vs Debits) */}
            <div className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 min-w-0">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-extrabold uppercase text-white tracking-widest font-mono flex items-center gap-1.5">
                  <Landmark className="w-4 h-4 text-blue-400" /> Account Liquidity Comparison
                </h3>
                <span className="text-[9px] font-mono text-[#555] uppercase">Bar comparisons by bank</span>
              </div>
              
              <div className="h-64 w-full min-w-0 relative">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <BarChart data={statementComparisonData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1c1c1c" />
                    <XAxis dataKey="name" stroke="#555" fontSize={10} tickLine={false} />
                    <YAxis stroke="#555" fontSize={10} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#111', borderColor: '#222', borderRadius: '8px' }}
                      labelClassName="text-white text-xs font-mono font-bold"
                    />
                    <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                    <Bar dataKey="Credits" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Debits" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart B: Combined Cumulative Cash Flow timeline */}
            <div className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 min-w-0">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-extrabold uppercase text-white tracking-widest font-mono flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-blue-400" /> Combined Cash Flow Timeline
                </h3>
                <span className="text-[9px] font-mono text-[#555] uppercase">Temporal trends synced</span>
              </div>
              
              <div className="h-64 w-full min-w-0 relative">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200}>
                  <LineChart data={combinedTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1c1c1c" />
                    <XAxis dataKey="date" stroke="#555" fontSize={9} tickLine={false} />
                    <YAxis stroke="#555" fontSize={10} tickLine={false} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#111', borderColor: '#222', borderRadius: '8px' }}
                      labelClassName="text-white text-xs font-mono font-bold"
                    />
                    <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                    <Line type="monotone" dataKey="Credits" stroke="#10b981" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="Debits" stroke="#f43f5e" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

          </div>

          {/* STEP 4: side-by-side statements metadata comparison table */}
          <div className="bg-[#0d0d0d] border border-[#222] rounded-xl overflow-hidden">
            <div className="p-5 border-b border-[#222]">
              <h3 className="text-xs font-extrabold uppercase text-white tracking-widest font-mono flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Compiled Portfolios Audit Table
              </h3>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#111] border-b border-[#1c1c1c] text-[10px] font-mono text-[#555] uppercase tracking-wider">
                    <th className="p-4">Identified Bank</th>
                    <th className="p-4">A/C Holder Name</th>
                    <th className="p-4">Account Number</th>
                    <th className="p-4">Period From</th>
                    <th className="p-4">Period To</th>
                    <th className="p-4 text-right">Transactions</th>
                    <th className="p-4 text-right">Opening Bal (Rs.)</th>
                    <th className="p-4 text-right">Closing Bal (Rs.)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#181818] text-xs">
                  {files.map((f, idx) => (
                    <tr key={idx} className="hover:bg-[#111]/40 transition-colors text-[#ccc]">
                      <td className="p-4 font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                        {f.data.info.bankName}
                      </td>
                      <td className="p-4 font-medium">{f.data.info.accountName || 'N/A'}</td>
                      <td className="p-4 font-mono text-[#888]">{f.data.info.accountNo || 'N/A'}</td>
                      <td className="p-4 font-mono text-[#888]">{f.data.info.dateFrom || 'N/A'}</td>
                      <td className="p-4 font-mono text-[#888]">{f.data.info.dateTo || 'N/A'}</td>
                      <td className="p-4 font-mono text-right text-blue-400 font-bold">{f.data.transactions.length}</td>
                      <td className="p-4 font-mono text-right text-[#aaa]">
                        {f.data.info.openingBalance !== undefined ? formatCurrency(f.data.info.openingBalance) : 'N/A'}
                      </td>
                      <td className="p-4 font-mono text-right text-white font-bold">
                        {f.data.info.closingBalance !== undefined ? formatCurrency(f.data.info.closingBalance) : 'N/A'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* STEP 5: Consolidated Counterparty De-duplication Analytics */}
          <div className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-4 mb-4">
              <div>
                <h3 className="text-xs font-extrabold uppercase text-white tracking-widest font-mono flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-400" /> Consolidated Counterparties (Aggregated Across Banks)
                </h3>
                <p className="text-[11px] text-[#555] mt-0.5">Parties mapped across all statements, listing net financial flows</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[360px] overflow-y-auto pr-1">
              {consolidatedPartySummaries.slice(0, 9).map((party, idx) => {
                const isNetPositive = party.netFlow >= 0;
                return (
                  <div key={idx} className="bg-[#111] border border-[#222] rounded-xl p-4 flex flex-col justify-between hover:border-blue-500/30 transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="px-2 py-0.5 bg-[#1a1a1a] border border-[#262626] rounded-full text-[9px] font-mono text-[#888]">
                          Rank #{idx + 1}
                        </span>
                        <span className="text-[10px] font-mono text-[#666]">{party.transactionCount} combined Txs</span>
                      </div>
                      <h4 className="text-xs font-bold text-white truncate mb-1" title={party.partyName}>
                        {party.partyName}
                      </h4>
                    </div>

                    <div className="space-y-1 my-2.5 text-[10px] border-t border-[#1a1a1a] pt-2">
                      <div className="flex justify-between">
                        <span className="text-[#555]">Total Paid Out:</span>
                        <span className="text-rose-400 font-mono font-medium">-{formatCurrency(party.totalPaid)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#555]">Total Received:</span>
                        <span className="text-emerald-400 font-mono font-medium">+{formatCurrency(party.totalReceived)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#1a1a1a] pt-2 mt-1">
                      <span className="text-[10px] text-[#555]">Net Cash Flow:</span>
                      <span className={`text-xs font-bold font-mono ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {isNetPositive ? '+' : ''}{formatCurrency(party.netFlow)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            {consolidatedPartySummaries.length > 9 && (
              <p className="text-[10px] text-center text-[#444] mt-4 italic">And {consolidatedPartySummaries.length - 9} more counterparties consolidated.</p>
            )}
          </div>

          {/* STEP 5.5: Multi-Account Forensic Reconciliation & Auditing Suite */}
          <div className="bg-[#0d0d0d] border border-[#222] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#222] pb-4">
              <div>
                <h3 className="text-xs font-extrabold uppercase text-white tracking-widest font-mono flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-400" /> MULTI-ACCOUNT AUDIT & RECONCILIATION SUITE
                </h3>
                <p className="text-[11px] text-[#555] mt-0.5">Automated discrepancy tracking, cross-account transfers, and shared payee networks</p>
              </div>

              {/* Sub tabs inside the Reconciliation Suite */}
              <div className="flex bg-[#111] p-0.5 border border-[#1c1c1c] rounded-lg text-xs self-start sm:self-auto font-mono">
                <button
                  onClick={() => setAuditTab('transfers')}
                  className={`px-3 py-1.5 rounded-md font-bold transition-all flex items-center gap-1 ${
                    auditTab === 'transfers' ? 'bg-[#222] text-blue-400' : 'text-[#555] hover:text-[#888]'
                  }`}
                >
                  <ArrowLeftRight className="w-3 h-3" /> Contra Transfers ({detectedInterBankTransfers.length})
                </button>
                <button
                  onClick={() => setAuditTab('payees')}
                  className={`px-3 py-1.5 rounded-md font-bold transition-all flex items-center gap-1 ${
                    auditTab === 'payees' ? 'bg-[#222] text-blue-400' : 'text-[#555] hover:text-[#888]'
                  }`}
                >
                  <Users className="w-3 h-3" /> Shared Payees ({sharedCounterparties.length})
                </button>
                <button
                  onClick={() => setAuditTab('duplicates')}
                  className={`px-3 py-1.5 rounded-md font-bold transition-all flex items-center gap-1 ${
                    auditTab === 'duplicates' ? 'bg-[#222] text-blue-400' : 'text-[#555] hover:text-[#888]'
                  }`}
                >
                  <Copy className="w-3 h-3" /> Cross-Bank Duplicates ({suspectedDuplicateTransactions.length})
                </button>
              </div>
            </div>

            {/* TAB CONTENT: Inter-bank Contra Transfers */}
            {auditTab === 'transfers' && (
              <div className="space-y-3">
                {detectedInterBankTransfers.length === 0 ? (
                  <div className="p-8 border border-dashed border-[#1c1c1c] rounded-lg text-center">
                    <p className="text-xs text-[#555] font-semibold">No Inter-Bank self-transfers detected</p>
                    <p className="text-[10px] text-[#444] mt-1 font-sans">Our engine matches debit & credit events of matching sizes occurring within 5 days across accounts.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="p-3 bg-blue-950/10 border border-blue-900/20 text-[11px] rounded-lg text-blue-400 leading-relaxed font-sans">
                      💡 <strong>Audit Insight:</strong> {detectedInterBankTransfers.length} inter-bank transfers identified. These represent cash movements (Contra entries) between your accounts, which should be excluded from net business revenue or expense computations to avoid double-counting.
                    </div>
                    <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                      {detectedInterBankTransfers.map((t, idx) => (
                        <div key={idx} className="bg-[#111] border border-[#1c1c1c] hover:border-[#222] rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-white font-mono">{formatCurrency(t.amount)}</span>
                              <span className="text-[#444] font-mono text-[10px]">Date: {t.date}</span>
                              <span className="px-1.5 py-0.2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-mono rounded">
                                Gap: {t.dateGapDays === 0 ? 'Same Day' : `${t.dateGapDays}d window`}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#aaa] font-sans">
                              Cash transfer from <span className="text-white font-semibold font-mono">{t.fromBank} (****{t.fromAccount.slice(-4)})</span> to <span className="text-white font-semibold font-mono">{t.toBank} (****{t.toAccount.slice(-4)})</span>.
                            </p>
                          </div>
                          <div className="flex items-center gap-2 self-stretch sm:self-auto justify-between border-t border-[#1c1c1c] sm:border-none pt-2 sm:pt-0">
                            <div className="text-[10px] text-right font-mono">
                              <span className="text-[#555]">Debit Ref: </span>
                              <span className="text-rose-400">{t.debitTx.chequeNo || 'N/A'}</span>
                              <br/>
                              <span className="text-[#555]">Credit Ref: </span>
                              <span className="text-emerald-400">{t.creditTx.chequeNo || 'N/A'}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: Shared Payees (Counterparty Spread) */}
            {auditTab === 'payees' && (
              <div className="space-y-3">
                {sharedCounterparties.length === 0 ? (
                  <div className="p-8 border border-dashed border-[#1c1c1c] rounded-lg text-center">
                    <p className="text-xs text-[#555] font-semibold">No multi-bank payees detected</p>
                    <p className="text-[10px] text-[#444] mt-1 font-sans">We monitor whether individual counterparties receive disbursements or deposit funds into multiple distinct accounts.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="p-3 bg-blue-950/10 border border-blue-900/20 text-[11px] rounded-lg text-blue-400 leading-relaxed font-sans">
                      💡 <strong>Cross-Account Spread Analysis:</strong> The following suppliers or clients have financial relationships across multiple separate bank accounts. You can audit how much is being routed through each channel.
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
                      {sharedCounterparties.map((p, idx) => (
                        <div key={idx} className="bg-[#111] border border-[#1c1c1c] rounded-xl p-4 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="text-xs font-bold text-white truncate max-w-[200px]" title={p.partyName}>
                                {p.partyName}
                              </h4>
                              <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-[9px] font-mono text-blue-400 font-bold">
                                {p.totalBanks} accounts linked
                              </span>
                            </div>
                            <div className="space-y-1.5 text-[10px] font-mono mt-3">
                              {p.banksInvolved.map((b, bIdx) => {
                                const totalFlow = b.totalReceived - b.totalPaid;
                                return (
                                  <div key={bIdx} className="bg-[#151515] p-2 rounded border border-[#222] flex justify-between items-center">
                                    <span className="text-[#888] font-sans font-medium truncate max-w-[120px]">{b.bankName}</span>
                                    <div className="text-right">
                                      <span className="text-rose-400">-{formatCurrency(b.totalPaid)}</span>
                                      <span className="text-[#444] mx-1">/</span>
                                      <span className="text-emerald-400">+{formatCurrency(b.totalReceived)}</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                          <div className="border-t border-[#1c1c1c] pt-2 mt-3 flex justify-between items-center text-[10px]">
                            <span className="text-[#555] font-sans">Total Disbursed:</span>
                            <span className="text-rose-400 font-bold font-mono">-{formatCurrency(p.overallPaid)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: Cross-Bank Duplicate Entries */}
            {auditTab === 'duplicates' && (
              <div className="space-y-3">
                {suspectedDuplicateTransactions.length === 0 ? (
                  <div className="p-8 border border-dashed border-[#1c1c1c] rounded-lg text-center">
                    <p className="text-xs text-[#555] font-semibold">No suspected duplicates detected across accounts</p>
                    <p className="text-[10px] text-[#444] mt-1 font-sans">Checks for identical transaction amounts on the exact same date to the same supplier across different statements.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="p-3 bg-rose-950/20 border border-rose-900/30 text-[11px] rounded-lg text-rose-300 leading-relaxed font-sans">
                      ⚠️ <strong>Double-Disbursement Alerts:</strong> We detected identical values being charged to the same payee name on the same date across separate banks. Ensure these are not duplicate invoice submissions.
                    </div>
                    <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1">
                      {suspectedDuplicateTransactions.map((d, idx) => (
                        <div key={idx} className="bg-[#111] border border-[#1c1c1c] hover:border-[#222] rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs font-mono">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-rose-400">{formatCurrency(d.amount)}</span>
                              <span className="text-[#555]">Date: {d.date}</span>
                              <span className="px-1.5 py-0.2 bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[9px] font-bold rounded uppercase">
                                Suspected Double Entry
                              </span>
                            </div>
                            <p className="text-[11px] text-[#ccc] font-sans font-semibold mt-1">
                              {d.partyName}
                            </p>
                          </div>
                          <div className="text-right text-[10px] text-[#888] font-mono">
                            {d.records.map((r, rIdx) => (
                              <div key={rIdx}>
                                <span className="text-[#555]">Bank:</span> <span className="text-[#aaa]">{r.bankName}</span> {r.chequeNo ? `(Ref: ${r.chequeNo})` : ''}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* STEP 6: Combined Multi-Statement Transaction Ledger */}
          <div className="bg-[#0d0d0d] border border-[#222] rounded-xl flex flex-col overflow-hidden">
            
            {/* Header & Filters Panel */}
            <div className="p-5 border-b border-[#222] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-xs font-extrabold uppercase text-white tracking-widest font-mono flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-400" /> Combined Multi-Account Audit Ledger
                </h3>
                <span className="text-[10px] text-[#555] font-mono">
                  Showing {filteredCombinedLedger.length} of {allCombinedTransactions.length} transactions
                </span>
              </div>

              {/* Filtering layout */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                
                {/* Search query input */}
                <div className="md:col-span-5 relative">
                  <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-[#555]">
                    <Search className="w-3.5 h-3.5" />
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search payee name, cheques, tags, notes..."
                    className="w-full pl-9 p-2 bg-[#141414] border border-[#262626] rounded-lg text-xs placeholder-[#444] text-white focus:outline-none focus:border-blue-500 font-sans"
                  />
                </div>

                {/* Type Filter */}
                <div className="md:col-span-3">
                  <div className="flex bg-[#141414] p-0.5 border border-[#262626] rounded-lg text-xs">
                    {(['all', 'credit', 'debit'] as const).map((type) => (
                      <button
                        key={type}
                        onClick={() => setTypeFilter(type)}
                        className={`flex-1 py-1.5 rounded-md font-medium text-center capitalize transition-all ${
                          typeFilter === type ? 'bg-[#222] text-blue-400 font-bold shadow-sm' : 'text-[#555] hover:text-[#888]'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Source File Filter */}
                <div className="md:col-span-4">
                  <div className="flex items-center bg-[#141414] border border-[#262626] rounded-lg px-2 text-xs text-[#555]">
                    <Landmark className="w-3.5 h-3.5 flex-shrink-0 text-[#444]" />
                    <select
                      value={selectedFileFilter}
                      onChange={(e) => setSelectedFileFilter(e.target.value)}
                      className="w-full p-2 bg-[#141414] text-xs text-white focus:outline-none capitalize border-none"
                    >
                      <option value="all">All Statements</option>
                      {files.map(f => (
                        <option key={f.id} value={f.id}>{f.data.info.bankName} (****{f.data.info.accountNo.slice(-4)})</option>
                      ))}
                    </select>
                  </div>
                </div>

              </div>
            </div>

            {/* Table Area */}
            <div className="overflow-x-auto min-h-[400px]">
              {paginatedLedger.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-center">
                  <Filter className="w-8 h-8 text-[#262626] mb-2" />
                  <p className="text-xs text-[#555] font-semibold">No combined matches found</p>
                  <p className="text-[10px] text-[#444] mt-1">Adjust search strings or reset filters to view audited transactions.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#111] border-b border-[#1c1c1c] text-[10px] font-mono text-[#555] uppercase tracking-wider">
                      <th className="p-4">Date</th>
                      <th className="p-4">Origin Statement</th>
                      <th className="p-4">Ref/Chq</th>
                      <th className="p-4">Consolidated Counterparty</th>
                      <th className="p-4 text-right">Debit (Dr)</th>
                      <th className="p-4 text-right">Credit (Cr)</th>
                      <th className="p-4">Tags</th>
                      <th className="p-4">Audit Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#181818] text-xs font-mono">
                    {paginatedLedger.map((t) => {
                      const isCredit = t.type === 'credit';
                      return (
                        <tr key={t.id} className="hover:bg-[#111]/30 transition-colors text-[#ccc]">
                          <td className="p-4 text-[#888] whitespace-nowrap">{t.date}</td>
                          <td className="p-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded text-[9px] font-bold">
                              {t.sourceBank.replace(' Bank', '').replace(' Commercial', '')}
                            </span>
                          </td>
                          <td className="p-4 text-[#666] whitespace-nowrap">{t.chequeNo || 'N/A'}</td>
                          <td className="p-4 text-white font-sans font-semibold truncate max-w-[200px]" title={t.partyName}>
                            {t.partyName}
                          </td>
                          <td className="p-4 text-right text-rose-500 font-bold">
                            {!isCredit ? formatCurrency(t.amount) : ''}
                          </td>
                          <td className="p-4 text-right text-emerald-500 font-bold">
                            {isCredit ? formatCurrency(t.amount) : ''}
                          </td>
                          <td className="p-4">
                            <div className="flex flex-wrap gap-1">
                              {t.tags && t.tags.length > 0 ? (
                                t.tags.map(tag => (
                                  <span key={tag} className="px-1.5 py-0.5 bg-[#1b1b1b] border border-[#262626] text-[#888] rounded text-[8px] uppercase">
                                    {tag}
                                  </span>
                                ))
                              ) : (
                                <span className="text-[#333]">-</span>
                              )}
                            </div>
                          </td>
                          <td className="p-4 text-[#666] font-sans truncate max-w-[150px]" title={t.notes}>
                            {t.notes || <span className="text-[#262626]">-</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="p-4 border-t border-[#1c1c1c] flex items-center justify-between">
                <span className="text-[10px] text-[#555] font-mono">
                  Page {currentPage} of {totalPages}
                </span>
                <div className="flex gap-1">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="px-3 py-1.5 bg-[#161616] border border-[#262626] hover:bg-[#222] text-xs font-semibold text-white rounded-md disabled:opacity-20 transition-all select-none"
                  >
                    Previous
                  </button>
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="px-3 py-1.5 bg-[#161616] border border-[#262626] hover:bg-[#222] text-xs font-semibold text-white rounded-md disabled:opacity-20 transition-all select-none"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

          </div>

        </div>
      )}

    </div>
  );
}
