/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  FileSpreadsheet, Sparkles, SlidersHorizontal, Check, 
  HelpCircle, AlertCircle, Info, ArrowUpRight, ArrowDownLeft, 
  Landmark, Database, RefreshCw, FileText, Globe, Search, ArrowRight, CheckCircle2,
  Upload, ChevronRight, Settings2, BarChart3, AlertTriangle, Layers, Calendar, Plus
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ParsedStatement, Transaction } from '../types';

interface BankStatementExplorerProps {
  activeStatement: ParsedStatement | null;
  onUploadRedirect: () => void;
}

interface HeaderMapping {
  branchCode: string;
  mainCode: string;
  tranDate: string;
  valueDate: string;
  desc1: string;
  desc2: string;
  desc3: string;
  tranCode: string;
  debitFcy: string;
  creditFcy: string;
  debit: string;
  credit: string;
  balance: string;
}

export default function BankStatementExplorer({ 
  activeStatement, 
  onUploadRedirect 
}: BankStatementExplorerProps) {
  
  // Sheet-level state for direct uploads
  const [excelFile, setExcelFile] = useState<{ name: string; rawRows: any[][] } | null>(null);
  const [sheetsList, setSheetsList] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [currentWorkbook, setCurrentWorkbook] = useState<XLSX.WorkBook | null>(null);
  
  const [headerRowIdx, setHeaderRowIdx] = useState<number>(0);
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [customHeadersInput, setCustomHeadersInput] = useState('');
  
  // UI Steps: 'upload' | 'mapping' | 'explore'
  const [step, setStep] = useState<'upload' | 'mapping' | 'explore'>('upload');
  
  // Search and display settings
  const [searchTerm, setSearchTerm] = useState('');
  const [cleanDescriptions, setCleanDescriptions] = useState(true);
  const [hideBranchCodes, setHideBranchCodes] = useState(true);
  const [showFcyOnly, setShowFcyOnly] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [selectedMainCode, setSelectedMainCode] = useState<string>('all');
  
  // Column Mappings state
  const [mappings, setMappings] = useState<HeaderMapping>({
    branchCode: '',
    mainCode: '',
    tranDate: '',
    valueDate: '',
    desc1: '',
    desc2: '',
    desc3: '',
    tranCode: '',
    debitFcy: '',
    creditFcy: '',
    debit: '',
    credit: '',
    balance: ''
  });

  const [dragActive, setDragActive] = useState(false);
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize or pull current active statement from App.tsx if available
  useEffect(() => {
    if (activeStatement && step === 'upload') {
      // If we already have a loaded statement, let's load it as raw if we can
      const info = activeStatement.info;
      const headers = info.allHeaders || [];
      if (headers.length > 0) {
        // Reconstruct from parsed data or allow pulling it
        setDetectedHeaders(headers);
        
        // Setup initial mappings based on parsed statement headers
        const initialMap: HeaderMapping = {
          branchCode: headers.find(h => /branch/i.test(h)) || '',
          mainCode: headers.find(h => /main/i.test(h)) || '',
          tranDate: headers.find(h => /trandate|date/i.test(h)) || headers[0] || '',
          valueDate: headers.find(h => /valuedate/i.test(h)) || '',
          desc1: headers.find(h => /desc1|particulars|narration|details/i.test(h)) || '',
          desc2: headers.find(h => /desc2/i.test(h)) || '',
          desc3: headers.find(h => /desc3/i.test(h)) || '',
          tranCode: headers.find(h => /trancode/i.test(h)) || '',
          debitFcy: headers.find(h => /debitfcy|drfcy/i.test(h)) || '',
          creditFcy: headers.find(h => /creditfcy|crfcy/i.test(h)) || '',
          debit: headers.find(h => /^(debit|dr|withdraw|dr\s*amount|debit\s*amount)$/i.test(h) && !/fcy/i.test(h)) || headers.find(h => /debit|dr|withdraw/i.test(h) && !/fcy/i.test(h)) || '',
          credit: headers.find(h => /^(credit|cr|deposit|cr\s*amount|credit\s*amount)$/i.test(h) && !/fcy/i.test(h)) || headers.find(h => /credit|cr|deposit/i.test(h) && !/fcy/i.test(h)) || '',
          balance: headers.find(h => /balance|bal/i.test(h)) || ''
        };
        setMappings(initialMap);
      }
    }
  }, [activeStatement]);

  // Scoring function to find standard header row
  const scoreHeaderRow = (rows: any[][]): number => {
    let bestRowIdx = 0;
    let maxScore = -1;
    const keywords = [
      'date', 'debit', 'credit', 'desc', 'balance', 'particulars', 'narration', 
      'branch', 'code', 'tran', 'value', 'fcy', 'amount', 'cheque', 'sn'
    ];
    
    const limit = Math.min(rows.length, 30);
    for (let i = 0; i < limit; i++) {
      const row = rows[i];
      if (!row || row.length < 3) continue;
      
      let score = 0;
      row.forEach(cell => {
        if (cell !== null && cell !== undefined) {
          const val = String(cell).toLowerCase();
          keywords.forEach(kw => {
            if (val.includes(kw)) score += 5;
          });
          if (String(cell).trim().length > 1) score += 1;
        }
      });
      
      if (score > maxScore) {
        maxScore = score;
        bestRowIdx = i;
      }
    }
    return bestRowIdx;
  };

  // Process Excel binary ArrayBuffer
  const loadExcelBuffer = (buffer: ArrayBuffer, fileName: string) => {
    try {
      setIsReadingFile(true);
      setErrorMsg(null);
      
      const workbook = XLSX.read(buffer, { type: 'array' });
      setCurrentWorkbook(workbook);
      setSheetsList(workbook.SheetNames);
      
      // Load first sheet by default
      const firstSheetName = workbook.SheetNames[0];
      setSelectedSheet(firstSheetName);
      
      const sheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });
      
      if (!rawRows || rawRows.length === 0) {
        throw new Error("No data rows found in this sheet.");
      }
      
      // Auto score header row
      const headerIdx = scoreHeaderRow(rawRows);
      setHeaderRowIdx(headerIdx);
      
      const headers = rawRows[headerIdx].map((h, idx) => String(h || '').trim() || `Column ${idx + 1}`);
      setDetectedHeaders(headers);
      
      setExcelFile({
        name: fileName,
        rawRows: rawRows
      });

      // Smart Mapping Heuristics
      const mapped: HeaderMapping = {
        branchCode: headers.find(h => /branch/i.test(h)) || '',
        mainCode: headers.find(h => /main/i.test(h)) || '',
        tranDate: headers.find(h => /trandate|date/i.test(h)) || '',
        valueDate: headers.find(h => /valuedate/i.test(h)) || '',
        desc1: headers.find(h => /desc1|particulars|narration|description|details|party/i.test(h)) || '',
        desc2: headers.find(h => /desc2/i.test(h)) || '',
        desc3: headers.find(h => /desc3/i.test(h)) || '',
        tranCode: headers.find(h => /trancode|txcode/i.test(h)) || '',
        debitFcy: headers.find(h => /debitfcy|drfcy|fcy_debit/i.test(h)) || '',
        creditFcy: headers.find(h => /creditfcy|crfcy|fcy_credit/i.test(h)) || '',
        debit: headers.find(h => /^(debit|dr|withdraw|dr\s*amount|debit\s*amount)$/i.test(h) && !/fcy/i.test(h)) || headers.find(h => /debit|dr/i.test(h) && !/fcy/i.test(h)) || '',
        credit: headers.find(h => /^(credit|cr|deposit|cr\s*amount|credit\s*amount)$/i.test(h) && !/fcy/i.test(h)) || headers.find(h => /credit|cr/i.test(h) && !/fcy/i.test(h)) || '',
        balance: headers.find(h => /balance|bal/i.test(h)) || ''
      };
      setMappings(mapped);
      setStep('mapping');
      setIsReadingFile(false);
    } catch (e: any) {
      setErrorMsg(e.message || 'Failed to read spreadsheet file.');
      setIsReadingFile(false);
    }
  };

  // Sheet change trigger
  const handleSheetChange = (sheetName: string) => {
    if (!currentWorkbook) return;
    setSelectedSheet(sheetName);
    const sheet = currentWorkbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });
    
    if (rawRows && rawRows.length > 0) {
      const headerIdx = scoreHeaderRow(rawRows);
      setHeaderRowIdx(headerIdx);
      const headers = rawRows[headerIdx].map((h, idx) => String(h || '').trim() || `Column ${idx + 1}`);
      setDetectedHeaders(headers);
      
      setExcelFile(prev => prev ? { ...prev, rawRows: rawRows } : null);
      
      // Update mappings
      const mapped: HeaderMapping = {
        branchCode: headers.find(h => /branch/i.test(h)) || '',
        mainCode: headers.find(h => /main/i.test(h)) || '',
        tranDate: headers.find(h => /trandate|date/i.test(h)) || '',
        valueDate: headers.find(h => /valuedate/i.test(h)) || '',
        desc1: headers.find(h => /desc1|particulars|narration|description|details|party/i.test(h)) || '',
        desc2: headers.find(h => /desc2/i.test(h)) || '',
        desc3: headers.find(h => /desc3/i.test(h)) || '',
        tranCode: headers.find(h => /trancode|txcode/i.test(h)) || '',
        debitFcy: headers.find(h => /debitfcy|drfcy|fcy_debit/i.test(h)) || '',
        creditFcy: headers.find(h => /creditfcy|crfcy|fcy_credit/i.test(h)) || '',
        debit: headers.find(h => /^(debit|dr|withdraw|dr\s*amount|debit\s*amount)$/i.test(h) && !/fcy/i.test(h)) || headers.find(h => /debit|dr/i.test(h) && !/fcy/i.test(h)) || '',
        credit: headers.find(h => /^(credit|cr|deposit|cr\s*amount|credit\s*amount)$/i.test(h) && !/fcy/i.test(h)) || headers.find(h => /credit|cr/i.test(h) && !/fcy/i.test(h)) || '',
        balance: headers.find(h => /balance|bal/i.test(h)) || ''
      };
      setMappings(mapped);
    }
  };

  // File loading and drag events
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        const reader = new FileReader();
        reader.onload = (evt) => {
          if (evt.target?.result) {
            loadExcelBuffer(evt.target.result as ArrayBuffer, file.name);
          }
        };
        reader.readAsArrayBuffer(file);
      } else {
        setErrorMsg('Unsupported file format. Please upload an Excel (.xlsx or .xls) file.');
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (evt) => {
        if (evt.target?.result) {
          loadExcelBuffer(evt.target.result as ArrayBuffer, file.name);
        }
      };
      reader.readAsArrayBuffer(file);
    }
  };

  // Quick Preset Handlers
  const applyPresetMapping = (type: 'branch-main' | 'standard') => {
    if (type === 'branch-main') {
      const mapped: HeaderMapping = {
        branchCode: detectedHeaders.find(h => /branchcode|branch\s*code/i.test(h)) || '',
        mainCode: detectedHeaders.find(h => /maincode|main\s*code/i.test(h)) || '',
        tranDate: detectedHeaders.find(h => /trandate|tran\s*date/i.test(h)) || '',
        valueDate: detectedHeaders.find(h => /valuedate|value\s*date/i.test(h)) || '',
        desc1: detectedHeaders.find(h => /desc1/i.test(h)) || '',
        desc2: detectedHeaders.find(h => /desc2/i.test(h)) || '',
        desc3: detectedHeaders.find(h => /desc3/i.test(h)) || '',
        tranCode: detectedHeaders.find(h => /trancode|tran\s*code/i.test(h)) || '',
        debitFcy: detectedHeaders.find(h => /debitfcy|debit\s*fcy/i.test(h)) || '',
        creditFcy: detectedHeaders.find(h => /creditfcy|credit\s*fcy/i.test(h)) || '',
        debit: detectedHeaders.find(h => /^debit$/i.test(h)) || detectedHeaders.find(h => /debit/i.test(h) && !/fcy/i.test(h)) || '',
        credit: detectedHeaders.find(h => /^credit$/i.test(h)) || detectedHeaders.find(h => /credit/i.test(h) && !/fcy/i.test(h)) || '',
        balance: detectedHeaders.find(h => /^balance$/i.test(h)) || detectedHeaders.find(h => /balance/i.test(h)) || ''
      };
      setMappings(mapped);
    } else {
      const mapped: HeaderMapping = {
        branchCode: '',
        mainCode: '',
        tranDate: detectedHeaders.find(h => /^date$/i.test(h)) || detectedHeaders.find(h => /date/i.test(h)) || '',
        valueDate: '',
        desc1: detectedHeaders.find(h => /party|payee|narration|particulars|desc/i.test(h)) || '',
        desc2: '',
        desc3: '',
        tranCode: '',
        debitFcy: '',
        creditFcy: '',
        debit: detectedHeaders.find(h => /dr|withdraw|debit/i.test(h) && !/fcy/i.test(h)) || '',
        credit: detectedHeaders.find(h => /cr|deposit|credit/i.test(h) && !/fcy/i.test(h)) || '',
        balance: detectedHeaders.find(h => /balance/i.test(h)) || ''
      };
      setMappings(mapped);
    }
  };

  const handleApplyCustomHeaders = () => {
    if (!customHeadersInput.trim()) return;
    const newHeaders = customHeadersInput
      .split(',')
      .map(h => h.trim())
      .filter(h => h.length > 0);
    
    if (newHeaders.length > 0) {
      // Merge with unique existing headers
      const merged = Array.from(new Set([...detectedHeaders, ...newHeaders]));
      setDetectedHeaders(merged);
      setCustomHeadersInput('');
    }
  };

  // Convert raw rows using current mapping into standard ParsedStatement structure!
  const parsedStatementResult = useMemo<ParsedStatement | null>(() => {
    if (!excelFile || step === 'upload') return null;

    const rows = excelFile.rawRows;
    const headerRow = rows[headerRowIdx] || [];
    
    // Find index in headers for each mapped key
    const getColIndex = (mappedHeaderName: string): number => {
      if (!mappedHeaderName) return -1;
      return headerRow.findIndex(h => String(h || '').trim() === mappedHeaderName);
    };

    const idxBranch = getColIndex(mappings.branchCode);
    const idxMain = getColIndex(mappings.mainCode);
    const idxTranDate = getColIndex(mappings.tranDate);
    const idxValueDate = getColIndex(mappings.valueDate);
    const idxDesc1 = getColIndex(mappings.desc1);
    const idxDesc2 = getColIndex(mappings.desc2);
    const idxDesc3 = getColIndex(mappings.desc3);
    const idxTranCode = getColIndex(mappings.tranCode);
    const idxDebitFcy = getColIndex(mappings.debitFcy);
    const idxCreditFcy = getColIndex(mappings.creditFcy);
    const idxDebit = getColIndex(mappings.debit);
    const idxCredit = getColIndex(mappings.credit);
    const idxBalance = getColIndex(mappings.balance);

    // Validate minimum required
    if (idxTranDate === -1 || (idxDebit === -1 && idxCredit === -1)) {
      return null; // Cannot parse without at least date and credit/debit amount mapping
    }

    const transactions: Transaction[] = [];
    let openingBalance = 0;
    let closingBalance = 0;
    
    // Process all rows after the header index
    for (let i = headerRowIdx + 1; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;

      // Extract transaction date
      let dateVal = row[idxTranDate];
      if (dateVal === null || dateVal === undefined || String(dateVal).trim() === '') continue;
      
      // Standardize date representation
      let dateStr = String(dateVal).trim();
      if (typeof dateVal === 'number' && dateVal > 40000) {
        // Excel Serial Date Number
        const dateObj = XLSX.SSF.parse_date_code(dateVal);
        dateStr = `${dateObj.y}-${String(dateObj.m).padStart(2, '0')}-${String(dateObj.d).padStart(2, '0')}`;
      }

      // Concat Descriptions
      const descParts: string[] = [];
      if (idxDesc1 !== -1 && row[idxDesc1]) descParts.push(String(row[idxDesc1]).trim());
      if (idxDesc2 !== -1 && row[idxDesc2]) descParts.push(String(row[idxDesc2]).trim());
      if (idxDesc3 !== -1 && row[idxDesc3]) descParts.push(String(row[idxDesc3]).trim());
      
      const narration = descParts.join(' ').trim() || 'N/A';

      // Parse Debit / Credit Amounts
      const parseVal = (v: any): number => {
        if (v === null || v === undefined || v === '') return 0;
        if (typeof v === 'number') return v;
        const clean = String(v).replace(/[^0-9.\-]/g, '');
        const parsed = parseFloat(clean);
        return isNaN(parsed) ? 0 : parsed;
      };

      const debit = idxDebit !== -1 ? parseVal(row[idxDebit]) : 0;
      const credit = idxCredit !== -1 ? parseVal(row[idxCredit]) : 0;
      const balance = idxBalance !== -1 ? parseVal(row[idxBalance]) : 0;

      // Map raw columns explicitly
      const rawRowMap: Record<string, any> = {};
      headerRow.forEach((h, colIdx) => {
        const keyName = String(h || '').trim() || `Column ${colIdx + 1}`;
        rawRowMap[keyName] = row[colIdx] !== undefined && row[colIdx] !== null ? row[colIdx] : '';
      });

      // Cheque No or Tran Code
      let chequeNo = '';
      if (idxTranCode !== -1 && row[idxTranCode]) {
        chequeNo = String(row[idxTranCode]).trim();
      }

      const activeAmount = debit > 0 ? debit : credit;
      const txType = debit > 0 ? 'debit' : 'credit';
      const isCash = chequeNo.toLowerCase().includes('cash') || narration.toLowerCase().includes('cash');
      const isCheque = chequeNo !== '' && !isCash;

      transactions.push({
        id: `tx_${excelFile.name}_${i}`,
        sn: i - headerRowIdx,
        date: dateStr,
        partyName: narration,
        chequeNo,
        drAmount: debit,
        crAmount: credit,
        amount: activeAmount,
        type: txType as 'debit' | 'credit',
        balance,
        isCash,
        isCheque,
        isBookmarked: false,
        notes: '',
        tags: [] as string[],
        rawRow: rawRowMap
      });
    }

    // Sort transactions by date or keep spreadsheet order
    // Ensure we capture start and end balances
    if (transactions.length > 0) {
      const firstBal = transactions[0].balance;
      const lastBal = transactions[transactions.length - 1].balance;
      
      openingBalance = firstBal;
      closingBalance = lastBal;
    }

    return {
      info: {
        accountName: 'Custom Export Explorer',
        accountNo: 'Mapped Spreadsheet Account',
        bankName: excelFile.name,
        dateFrom: transactions[0]?.date || 'N/A',
        dateTo: transactions[transactions.length - 1]?.date || 'N/A',
        openingBalance,
        closingBalance,
        isReconciled: true,
        allHeaders: headerRow.map(h => String(h || '').trim()),
        parsedBy: 'User Dynamic Header Mapping Engine',
        metadata: {
          'Sheet Name': selectedSheet,
          'Total Data Rows': String(transactions.length),
          'Mapping Mode': 'On-the-fly Dynamic Alignment'
        }
      },
      transactions
    };
  }, [excelFile, mappings, headerRowIdx, selectedSheet]);

  // Use parsedStatementResult if we have uploaded a local file, otherwise fall back to App.tsx's activeStatement
  const activeData = useMemo<ParsedStatement | null>(() => {
    if (step === 'explore' && parsedStatementResult) {
      return parsedStatementResult;
    }
    return activeStatement;
  }, [step, parsedStatementResult, activeStatement]);

  // Analyze metadata to identify "The Header and The Topic" for the active statement
  const topicAnalysis = useMemo(() => {
    if (!activeData) return null;
    const transactions = activeData.transactions;
    const info = activeData.info;

    // Determine the primary business activity / topic of the spreadsheet
    let outwardRemittances = 0;
    let inwardRemittances = 0;
    let internalTransfers = 0;
    let fcyTransactions = 0;
    let totalRows = transactions.length;

    transactions.forEach(tx => {
      const partyLower = (tx.partyName || '').toLowerCase();
      const rawRow = tx.rawRow || {};
      
      // Check for foreign currency transactions
      const debitFcy = parseFloat(String(rawRow['DEBITFCY'] || rawRow['DebitFCY'] || rawRow['debitfcy'] || 0));
      const creditFcy = parseFloat(String(rawRow['CREDITFCY'] || rawRow['CreditFCY'] || rawRow['creditfcy'] || 0));
      if (debitFcy > 0 || creditFcy > 0) {
        fcyTransactions++;
      }

      // Categorize
      if (partyLower.includes('remit') || partyLower.includes('inward') || partyLower.includes('outward')) {
        if (tx.crAmount > 0) inwardRemittances++;
        else outwardRemittances++;
      } else if (partyLower.includes('transfer') || partyLower.includes('self') || partyLower.includes('own account')) {
        internalTransfers++;
      }
    });

    let primaryTopic = 'General Operating Account';
    let topicDescription = 'Standard operational bank statement recording standard ledger movements and payments.';
    
    if (fcyTransactions > totalRows * 0.15) {
      primaryTopic = 'Foreign Currency & Trade Portfolio';
      topicDescription = 'A high proportion of transactions are executed in foreign currencies (FCY), indicative of international trade, exporter receipts, or cross-border settlements.';
    } else if ((inwardRemittances + outwardRemittances) > totalRows * 0.2) {
      primaryTopic = 'Remittance & Dispatch Channel';
      topicDescription = 'Concentrated in international/domestic remittance channels, receiving digital wire transfers and clearing vendor disbursements.';
    } else if (internalTransfers > totalRows * 0.3) {
      primaryTopic = 'Treasury & Liquidity Transfers';
      topicDescription = 'Predominantly consists of internal accounts pooling, cash sweeps, and self-reconciliation matching.';
    }

    // Branch Codes Distribution
    const branchCounts: Record<string, number> = {};
    const mainCodeCounts: Record<string, number> = {};
    
    transactions.forEach(tx => {
      const rawRow = tx.rawRow || {};
      const bCode = String(rawRow['BranchCode'] || rawRow['Branch Code'] || rawRow['branchcode'] || '').trim();
      const mCode = String(rawRow['MainCode'] || rawRow['Main Code'] || rawRow['maincode'] || '').trim();
      
      if (bCode && bCode !== '') branchCounts[bCode] = (branchCounts[bCode] || 0) + 1;
      if (mCode && mCode !== '') mainCodeCounts[mCode] = (mainCodeCounts[mCode] || 0) + 1;
    });

    const uniqueBranches = Object.keys(branchCounts).sort();
    const uniqueMainCodes = Object.keys(mainCodeCounts).sort();

    return {
      primaryTopic,
      topicDescription,
      fcyTransactions,
      uniqueBranches,
      uniqueMainCodes,
      branchCounts,
      mainCodeCounts,
      totalRows
    };
  }, [activeData]);

  // Clean description helper
  const cleanDescriptionText = (rawStr: string) => {
    if (!rawStr) return 'N/A';
    let clean = rawStr;

    if (cleanDescriptions) {
      // 1. Strip raw reference codes / transaction IDs (e.g. UPI/312015501828/, EFT-8812, etc.)
      clean = clean.replace(/\b[A-Z0-9]{8,24}\b/g, '');
      clean = clean.replace(/\b(UPI|EFT|NEFT|IMPS|RTGS|MB|FT|TRF|CHQ|M-BANKING|ONLINE|CASH)\b[:\-/\s]*/gi, '');
      
      // 2. Remove trailing codes or punctuation leftovers
      clean = clean.replace(/[\/\-_:]{2,}/g, ' ');
      clean = clean.replace(/^[ \/\-_:]+/, '');
      clean = clean.replace(/[ \/\-_:]+$/, '');

      // 3. Clean redundant duplicate words
      const words = clean.split(/\s+/);
      const uniqueWords: string[] = [];
      words.forEach(w => {
        if (w && !uniqueWords.includes(w.toUpperCase()) && !/dr|cr|amount|txn|date/i.test(w)) {
          uniqueWords.push(w);
        }
      });
      clean = uniqueWords.join(' ');

      if (!clean.trim()) {
        clean = rawStr.split(' - ')[0]; // Take first part
      }
    }

    if (hideBranchCodes) {
      clean = clean.replace(/\b\d{4,6}\b/g, '');
    }

    return clean.trim() || rawStr;
  };

  // Filtered transactions for viewing
  const filteredTransactions = useMemo(() => {
    if (!activeData) return [];
    return activeData.transactions.filter(tx => {
      const rawRow = tx.rawRow || {};
      
      const party = (tx.partyName || '').toLowerCase();
      const code = (tx.chequeNo || '').toLowerCase();
      const note = (tx.notes || '').toLowerCase();
      const rawJoined = Object.values(rawRow).map(v => String(v).toLowerCase()).join(' ');
      
      const matchesSearch = 
        party.includes(searchTerm.toLowerCase()) || 
        code.includes(searchTerm.toLowerCase()) || 
        note.includes(searchTerm.toLowerCase()) ||
        rawJoined.includes(searchTerm.toLowerCase());

      if (!matchesSearch) return false;

      // Branch filter
      if (selectedBranch !== 'all') {
        const bCode = String(rawRow['BranchCode'] || rawRow['Branch Code'] || rawRow['branchcode'] || '').trim();
        if (bCode !== selectedBranch) return false;
      }

      // MainCode filter
      if (selectedMainCode !== 'all') {
        const mCode = String(rawRow['MainCode'] || rawRow['Main Code'] || rawRow['maincode'] || '').trim();
        if (mCode !== selectedMainCode) return false;
      }

      // FCY filter
      if (showFcyOnly) {
        const debitFcy = parseFloat(String(rawRow['DEBITFCY'] || rawRow['DebitFCY'] || rawRow['debitfcy'] || 0));
        const creditFcy = parseFloat(String(rawRow['CREDITFCY'] || rawRow['CreditFCY'] || rawRow['creditfcy'] || 0));
        if (debitFcy === 0 && creditFcy === 0) return false;
      }

      return true;
    });
  }, [activeData, searchTerm, selectedBranch, selectedMainCode, showFcyOnly]);

  // Aggregate sums
  const aggregates = useMemo(() => {
    let debitLocalSum = 0;
    let creditLocalSum = 0;
    let debitFcySum = 0;
    let creditFcySum = 0;

    filteredTransactions.forEach(tx => {
      debitLocalSum += tx.drAmount;
      creditLocalSum += tx.crAmount;

      const rawRow = tx.rawRow || {};
      const df = parseFloat(String(rawRow['DEBITFCY'] || rawRow['DebitFCY'] || rawRow['debitfcy'] || 0));
      const cf = parseFloat(String(rawRow['CREDITFCY'] || rawRow['CreditFCY'] || rawRow['creditfcy'] || 0));
      debitFcySum += isNaN(df) ? 0 : df;
      creditFcySum += isNaN(cf) ? 0 : cf;
    });

    return {
      debitLocalSum,
      creditLocalSum,
      debitFcySum,
      creditFcySum
    };
  }, [filteredTransactions]);

  const hasMissingRequiredMappings = !mappings.tranDate || (!mappings.debit && !mappings.credit);

  return (
    <div id="bank_explorer_full_screen" className="flex-1 flex flex-col bg-[#0a0a0a] overflow-y-auto p-6 space-y-6">
      
      {/* Step Banner Navigation */}
      <div className="flex items-center gap-2 text-xs font-mono border-b border-[#1f1f1f] pb-3 mb-2">
        <button 
          onClick={() => { setStep('upload'); }}
          className={`px-3 py-1 rounded transition-all ${step === 'upload' ? 'bg-blue-600 text-white font-bold' : 'text-[#666] hover:text-[#999]'}`}
        >
          1. Upload Statement
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-[#333]" />
        
        <button 
          disabled={!excelFile}
          onClick={() => { if (excelFile) setStep('mapping'); }}
          className={`px-3 py-1 rounded transition-all ${
            step === 'mapping' 
              ? 'bg-blue-600 text-white font-bold' 
              : excelFile 
                ? 'text-[#aaa] hover:text-white' 
                : 'text-[#333] cursor-not-allowed'
          }`}
        >
          2. Align Header Schema
        </button>
        <ChevronRight className="w-3.5 h-3.5 text-[#333]" />

        <button 
          disabled={!activeData && !parsedStatementResult}
          onClick={() => { if (parsedStatementResult || activeData) setStep('explore'); }}
          className={`px-3 py-1 rounded transition-all ${
            step === 'explore' 
              ? 'bg-blue-600 text-white font-bold' 
              : (parsedStatementResult || activeData) 
                ? 'text-[#aaa] hover:text-white' 
                : 'text-[#333] cursor-not-allowed'
          }`}
        >
          3. Explore Clean Ledger
        </button>
      </div>

      {/* STEP 1: UPLOAD ZONE AND FILE SELECTION */}
      {step === 'upload' && (
        <div id="explorer_step_1_upload" className="max-w-3xl mx-auto w-full space-y-6">
          <div className="bg-[#0d0d0d] border border-[#1f1f1f] rounded-2xl p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
            
            <div className="text-center mb-8">
              <div className="inline-flex p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 mb-4 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
                <FileSpreadsheet className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-white mb-2 font-mono">
                Corporate Excel Header Mapper & Analyzer
              </h2>
              <p className="text-sm text-[#888] max-w-lg mx-auto leading-relaxed">
                Need to parse an unknown or custom bank statement format? Upload it below, manually map the columns, and let the system filter out the necessary data.
              </p>
            </div>

            {/* Drag & Drop */}
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-blue-500 bg-blue-500/5'
                  : 'border-[#262626] bg-[#111] hover:border-[#444] hover:bg-[#141414]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls"
                onChange={handleFileChange}
                className="hidden"
              />

              {isReadingFile ? (
                <div className="flex flex-col items-center justify-center space-y-3">
                  <div className="w-10 h-10 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                  <p className="text-sm text-white font-mono">Scanning columns structure...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="inline-flex p-2.5 rounded-full bg-[#1c1c1c] text-[#888]">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">Upload Statement Spreadsheet</p>
                    <p className="text-xs text-[#555] mt-1">Supports multi-column worksheets, transaction ledgers and custom corporate statements</p>
                  </div>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="mt-4 p-4 bg-rose-950/20 border border-rose-900/40 rounded-xl flex items-start gap-3 text-rose-300">
                <AlertCircle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold">Error reading workbook</p>
                  <p className="text-rose-400/80 leading-relaxed mt-0.5">{errorMsg}</p>
                </div>
              </div>
            )}

            {/* Pull App-Level statement button if exists */}
            {activeStatement && (
              <div className="mt-6 pt-6 border-t border-[#1f1f1f] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-start gap-2.5">
                  <Landmark className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-semibold text-white font-mono">Use Current Active Statement</h4>
                    <p className="text-[11px] text-[#555] mt-0.5">We already have "{activeStatement.info.bankName}" loaded in the workspace.</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setStep('explore');
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg font-mono text-[11px] uppercase tracking-wider transition-all"
                >
                  Explore Current Statement
                </button>
              </div>
            )}

          </div>

          {/* Educational Guidelines Card */}
          <div className="bg-[#090909] border border-[#181818] rounded-xl p-5 space-y-3 font-mono text-[11px] text-[#777]">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-4 h-4 text-blue-400" />
              Dynamic Header Alignment Concept
            </h4>
            <p className="leading-relaxed">
              In financial bookkeeping, different banks output columns using distinct nomenclature (e.g., <code>ValueDate</code> vs <code>TranDate</code>, or <code>DEBIT</code> vs <code>Debit Amount</code>). 
              Our Dynamic Alignment Engine scans the file and lets you map any custom header directly to standard operational metrics. This is especially useful for files matching the:
            </p>
            <div className="bg-[#0e0e0e] border border-[#1c1c1c] p-3 rounded-lg text-[10px] text-blue-300 leading-normal space-y-1">
              <strong>Expected custom headers:</strong>
              <div><code>BranchCode | MainCode | TranDate | ValueDate | Desc1 | Desc2 | Desc3 | TranCode | DEBITFCY | CREDITFCY | DEBIT | CREDIT | Balance</code></div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: SCHEMA ALIGNMENT MAPPER */}
      {step === 'mapping' && excelFile && (
        <div id="explorer_step_2_mapping" className="space-y-6">
          <div className="bg-[#0d0d0d] border border-[#1f1f1f] rounded-xl p-5">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#1c1c1c] pb-4 mb-5">
              <div>
                <span className="text-[9px] uppercase font-bold text-blue-400 font-mono tracking-wider">Step 2 of 3</span>
                <h2 className="text-base font-bold text-white font-mono mt-0.5">Align Sheet Columns to Financial Metrics</h2>
                <p className="text-xs text-[#888] mt-1">Select the spreadsheet column that matches each required financial field. Unmapped fields will be skipped or aggregated.</p>
              </div>

              {/* Sheet selector */}
              {sheetsList.length > 1 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#666] font-mono">Active Sheet:</span>
                  <select 
                    value={selectedSheet} 
                    onChange={(e) => handleSheetChange(e.target.value)}
                    className="bg-[#151515] border border-[#222] text-white text-xs font-mono rounded px-2 py-1 outline-none"
                  >
                    {sheetsList.map(name => <option key={name} value={name}>{name}</option>)}
                  </select>
                </div>
              )}
            </div>

            {/* Bento Actions Area: Column Presets & Manual Header Insertion */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
              
              {/* Left: Quick Template Presets */}
              <div className="bg-[#0f0f0f] border border-[#1a1a1a] p-4 rounded-xl">
                <span className="text-[9px] uppercase font-bold text-[#666] block font-mono mb-2">Apply Column presets</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  
                  <button
                    onClick={() => applyPresetMapping('branch-main')}
                    className="bg-[#141414] border border-[#262626] hover:border-blue-500/30 p-3 rounded-lg text-left transition-all flex items-start gap-3 group"
                  >
                    <div className="p-1.5 bg-blue-500/10 text-blue-400 rounded-lg group-hover:bg-blue-600/20">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block font-mono">Branch & MainCode Format</span>
                      <span className="text-[10px] text-[#555] block mt-0.5">Preset for BranchCode, MainCode, ValueDate, Desc1-3, Debit, Credit, Balance.</span>
                    </div>
                  </button>

                  <button
                    onClick={() => applyPresetMapping('standard')}
                    className="bg-[#141414] border border-[#262626] hover:border-blue-500/30 p-3 rounded-lg text-left transition-all flex items-start gap-3 group"
                  >
                    <div className="p-1.5 bg-amber-500/10 text-amber-400 rounded-lg group-hover:bg-amber-600/20">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-white block font-mono">Standard Ledger Format</span>
                      <span className="text-[10px] text-[#555] block mt-0.5">Preset for standard sheets matching S.N., Date, Description, Dr/Cr Amount, Balance.</span>
                    </div>
                  </button>

                </div>
              </div>

              {/* Right: Manual Custom Header Insertion */}
              <div className="bg-[#0f0f0f] border border-[#1a1a1a] p-4 rounded-xl flex flex-col justify-between">
                <div>
                  <span className="text-[9px] uppercase font-bold text-blue-400 block font-mono mb-1 flex items-center gap-1">
                    <Plus className="w-3 h-3 text-blue-400" /> Insert Custom Headers Manually
                  </span>
                  <p className="text-[10px] text-[#666] mb-3 leading-relaxed">
                    If your Excel sheet lacks headers or headers were not parsed correctly, enter custom comma-separated header names to register them in the dropdowns.
                  </p>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. BranchCode, MainCode, TranDate, DEBIT, CREDIT, Balance"
                    value={customHeadersInput}
                    onChange={(e) => setCustomHeadersInput(e.target.value)}
                    className="flex-1 bg-[#141414] border border-[#262626] text-white px-3 py-2 rounded-lg text-xs outline-none focus:border-blue-500/40 font-mono placeholder-[#444]"
                  />
                  <button
                    onClick={handleApplyCustomHeaders}
                    className="px-3 py-2 bg-blue-600/20 hover:bg-blue-600 border border-blue-500/30 hover:border-blue-500 text-blue-400 hover:text-white rounded-lg text-xs font-semibold transition-all font-mono"
                  >
                    Add
                  </button>
                </div>
              </div>

            </div>

            {/* Mapper Grid Form */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              
              {/* Category: Timestamps */}
              <div className="bg-[#121212]/50 border border-[#1a1a1a] rounded-xl p-4 space-y-4">
                <h3 className="text-[10px] uppercase font-bold text-blue-400 font-mono tracking-wider pb-2 border-b border-[#1c1c1c] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Transaction Dates
                </h3>
                
                <div className="space-y-3.5 text-xs font-mono">
                  <div>
                    <label className="text-[#666] font-bold block mb-1">Transaction Date (Required) *</label>
                    <select
                      value={mappings.tranDate}
                      onChange={(e) => setMappings({ ...mappings, tranDate: e.target.value })}
                      className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none focus:border-blue-500 text-xs"
                    >
                      <option value="">-- Choose Column --</option>
                      {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                  
                  <div>
                    <label className="text-[#666] font-bold block mb-1">Value Date (Optional)</label>
                    <select
                      value={mappings.valueDate}
                      onChange={(e) => setMappings({ ...mappings, valueDate: e.target.value })}
                      className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none text-xs"
                    >
                      <option value="">-- Choose Column --</option>
                      {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Category: Narration / Payee */}
              <div className="bg-[#121212]/50 border border-[#1a1a1a] rounded-xl p-4 space-y-4">
                <h3 className="text-[10px] uppercase font-bold text-amber-400 font-mono tracking-wider pb-2 border-b border-[#1c1c1c] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Narration & Descriptions
                </h3>
                
                <div className="space-y-3.5 text-xs font-mono">
                  <div>
                    <label className="text-[#666] font-bold block mb-1">Primary Description (Desc1) *</label>
                    <select
                      value={mappings.desc1}
                      onChange={(e) => setMappings({ ...mappings, desc1: e.target.value })}
                      className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none focus:border-blue-500 text-xs"
                    >
                      <option value="">-- Choose Column --</option>
                      {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[#555] font-bold block mb-1 text-[10px]">Desc2 (Optional)</label>
                      <select
                        value={mappings.desc2}
                        onChange={(e) => setMappings({ ...mappings, desc2: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none text-xs"
                      >
                        <option value="">-- None --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#555] font-bold block mb-1 text-[10px]">Desc3 (Optional)</label>
                      <select
                        value={mappings.desc3}
                        onChange={(e) => setMappings({ ...mappings, desc3: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none text-xs"
                      >
                        <option value="">-- None --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Category: Currency Flow */}
              <div className="bg-[#121212]/50 border border-[#1a1a1a] rounded-xl p-4 space-y-4">
                <h3 className="text-[10px] uppercase font-bold text-emerald-400 font-mono tracking-wider pb-2 border-b border-[#1c1c1c] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  Financial Transactions
                </h3>
                
                <div className="space-y-3 text-xs font-mono">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[#666] font-bold block mb-1 text-[10px]">Debit (Local)</label>
                      <select
                        value={mappings.debit}
                        onChange={(e) => setMappings({ ...mappings, debit: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-1.5 rounded-lg outline-none focus:border-blue-500 text-xs"
                      >
                        <option value="">-- Choose --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#666] font-bold block mb-1 text-[10px]">Credit (Local)</label>
                      <select
                        value={mappings.credit}
                        onChange={(e) => setMappings({ ...mappings, credit: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-1.5 rounded-lg outline-none focus:border-blue-500 text-xs"
                      >
                        <option value="">-- Choose --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[#555] font-bold block mb-1 text-[10px]">Debit (FCY)</label>
                      <select
                        value={mappings.debitFcy}
                        onChange={(e) => setMappings({ ...mappings, debitFcy: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-1.5 rounded-lg outline-none text-xs"
                      >
                        <option value="">-- None --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#555] font-bold block mb-1 text-[10px]">Credit (FCY)</label>
                      <select
                        value={mappings.creditFcy}
                        onChange={(e) => setMappings({ ...mappings, creditFcy: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-1.5 rounded-lg outline-none text-xs"
                      >
                        <option value="">-- None --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[#666] font-bold block mb-1">Balance Column</label>
                    <select
                      value={mappings.balance}
                      onChange={(e) => setMappings({ ...mappings, balance: e.target.value })}
                      className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none text-xs"
                    >
                      <option value="">-- Choose Column --</option>
                      {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Category: Identifiers */}
              <div className="bg-[#121212]/50 border border-[#1a1a1a] rounded-xl p-4 space-y-4">
                <h3 className="text-[10px] uppercase font-bold text-indigo-400 font-mono tracking-wider pb-2 border-b border-[#1c1c1c] flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5" />
                  Cost Centers & Identifiers
                </h3>
                
                <div className="space-y-3.5 text-xs font-mono">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[#555] font-bold block mb-1 text-[10px]">Branch Code</label>
                      <select
                        value={mappings.branchCode}
                        onChange={(e) => setMappings({ ...mappings, branchCode: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none text-xs"
                      >
                        <option value="">-- None --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="text-[#555] font-bold block mb-1 text-[10px]">Main Code (GL)</label>
                      <select
                        value={mappings.mainCode}
                        onChange={(e) => setMappings({ ...mappings, mainCode: e.target.value })}
                        className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none text-xs"
                      >
                        <option value="">-- None --</option>
                        {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[#555] font-bold block mb-1">Tran/Value Code (e.g. OPN, EFT)</label>
                    <select
                      value={mappings.tranCode}
                      onChange={(e) => setMappings({ ...mappings, tranCode: e.target.value })}
                      className="w-full bg-[#181818] border border-[#262626] text-white p-2 rounded-lg outline-none text-xs"
                    >
                      <option value="">-- None --</option>
                      {detectedHeaders.map(h => <option key={h} value={h}>{h}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              {/* Live Preview Card */}
              <div className="bg-[#121212]/50 border border-[#1a1a1a] rounded-xl p-4 lg:col-span-2 flex flex-col justify-between">
                <div>
                  <h3 className="text-[10px] uppercase font-bold text-gray-400 font-mono tracking-wider pb-2 border-b border-[#1c1c1c] flex items-center gap-1.5">
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    Live Record Preview
                  </h3>
                  
                  {parsedStatementResult && parsedStatementResult.transactions.length > 0 ? (
                    <div className="mt-3 bg-[#0d0d0d] border border-[#222] rounded-lg p-3 space-y-2.5 font-mono text-[10px]">
                      <div className="flex justify-between border-b border-[#181818] pb-1.5">
                        <span className="text-[#555]">Date Found</span>
                        <span className="text-emerald-400 font-bold">{parsedStatementResult.transactions[0].date}</span>
                      </div>
                      <div className="flex justify-between border-b border-[#181818] pb-1.5">
                        <span className="text-[#555]">Narration Concat</span>
                        <span className="text-[#ccc] truncate max-w-sm font-semibold">{parsedStatementResult.transactions[0].partyName}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 border-b border-[#181818] pb-1.5">
                        <div>
                          <span className="text-[#555] block">Debit (Local)</span>
                          <span className="text-rose-400 font-semibold">{parsedStatementResult.transactions[0].drAmount || '-'}</span>
                        </div>
                        <div>
                          <span className="text-[#555] block">Credit (Local)</span>
                          <span className="text-emerald-400 font-semibold">{parsedStatementResult.transactions[0].crAmount || '-'}</span>
                        </div>
                        <div>
                          <span className="text-[#555] block">Balance</span>
                          <span className="text-white font-bold">{parsedStatementResult.transactions[0].balance || '0.00'}</span>
                        </div>
                      </div>
                      <div className="flex justify-between text-[9px] text-[#555]">
                        <span>Parsed Row Count: {parsedStatementResult.transactions.length} items</span>
                        <span>First Item Balance: ${parsedStatementResult.transactions[0].balance}</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-8 text-center text-[#555] py-6 font-mono text-xs flex flex-col items-center justify-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-[#333]" />
                      <span>Please map Date and Debit/Credit columns to see preview.</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#1a1a1a] flex items-center justify-between">
                  <span className="text-[10px] text-[#555] font-mono">Mapping Status: {hasMissingRequiredMappings ? 'Incomplete' : 'Ready'}</span>
                  <button
                    disabled={hasMissingRequiredMappings}
                    onClick={() => {
                      setStep('explore');
                    }}
                    className={`px-5 py-2 rounded-lg font-semibold text-xs font-mono uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                      hasMissingRequiredMappings 
                        ? 'bg-gray-800 text-gray-500 cursor-not-allowed' 
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/20'
                    }`}
                  >
                    <span>Confirm & Explore</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* STEP 3: HIGH-FIDELITY EXPLORER VIEW */}
      {step === 'explore' && activeData && topicAnalysis && (
        <div id="explorer_step_3_view" className="space-y-6">
          
          {/* Header Dashboard Summary */}
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#212121] pb-5">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 text-blue-400 font-mono text-[9px] uppercase font-extrabold rounded">
                  Dynamic Ledger Engine
                </span>
                <span className="px-2 py-0.5 bg-[#171717] border border-[#262626] text-white font-mono text-[9px] uppercase font-extrabold rounded">
                  {activeData.info.parsedBy || 'Custom Schema'}
                </span>
              </div>
              <h1 className="text-xl font-bold tracking-tight text-white font-mono flex items-center gap-2">
                <Landmark className="w-5 h-5 text-blue-400" />
                {activeData.info.bankName}
              </h1>
              <p className="text-xs text-[#888] mt-1 max-w-2xl leading-relaxed font-mono">
                Running in dynamic alignment mode. Original headers mapped: 
                <span className="text-[#bbb] ml-1">{Object.entries(mappings).filter(([k, v]) => v !== '').map(([k, v]) => `${k}➔${v}`).join(', ')}</span>
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => { setStep('mapping'); }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] border border-[#222] hover:border-[#444] rounded-lg text-xs font-mono text-[#aaa] hover:text-white transition-all"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Adjust Mappings</span>
              </button>
              
              <button
                onClick={() => { setStep('upload'); }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#141414] border border-[#222] hover:border-[#444] rounded-lg text-xs font-mono text-[#aaa] hover:text-white transition-all"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Upload Different Sheet</span>
              </button>
            </div>
          </div>

          {/* Grid Cards: Header Metadata, Topic, Branches */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Topic & Metadata Analysis */}
            <div id="explorer_topic_card" className="lg:col-span-2 bg-[#0d0d0d] border border-[#1f1f1f] rounded-xl p-5 relative overflow-hidden flex flex-col justify-between">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
              
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/15 rounded-lg">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-white font-mono">
                    Topic & Core Header Analytics
                  </h2>
                </div>

                <div className="space-y-4">
                  <div>
                    <span className="text-[10px] text-[#555] uppercase font-bold block font-mono">Identified Operating Profile</span>
                    <span className="text-base font-bold text-white block mt-0.5 font-mono text-blue-400">{topicAnalysis.primaryTopic}</span>
                    <p className="text-xs text-[#888] mt-1 leading-relaxed">
                      {topicAnalysis.topicDescription}
                    </p>
                  </div>

                  {/* Metadata fields */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
                    <div className="bg-[#141414] border border-[#212121] p-2.5 rounded-lg">
                      <span className="text-[9px] uppercase font-bold text-[#555] block font-mono">Account Name</span>
                      <span className="text-white font-semibold text-xs mt-1 block truncate" title={activeData.info.accountName}>
                        {activeData.info.accountName || 'Custom'}
                      </span>
                    </div>
                    <div className="bg-[#141414] border border-[#212121] p-2.5 rounded-lg">
                      <span className="text-[9px] uppercase font-bold text-[#555] block font-mono">Account No.</span>
                      <span className="text-white font-semibold text-xs mt-1 block truncate" title={activeData.info.accountNo}>
                        {activeData.info.accountNo || 'Sheet Ledger'}
                      </span>
                    </div>
                    <div className="bg-[#141414] border border-[#212121] p-2.5 rounded-lg">
                      <span className="text-[9px] uppercase font-bold text-[#555] block font-mono">Transaction Range</span>
                      <span className="text-white font-semibold text-[10px] mt-1 block truncate">
                        {activeData.info.dateFrom} to {activeData.info.dateTo}
                      </span>
                    </div>
                    <div className="bg-[#141414] border border-[#212121] p-2.5 rounded-lg">
                      <span className="text-[9px] uppercase font-bold text-[#555] block font-mono">Data Rows</span>
                      <span className="text-blue-400 font-semibold text-xs mt-1 block truncate">
                        {topicAnalysis.totalRows} items
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#1a1a1a] flex items-center justify-between text-[11px] text-[#555] font-mono">
                <span>Mapped Columns: {Object.values(mappings).filter(Boolean).length} fields</span>
                <span>Active Sheet: {selectedSheet || 'Default'}</span>
              </div>
            </div>

            {/* Cost Centers & Branch distributions */}
            <div id="explorer_cost_centers_card" className="bg-[#0d0d0d] border border-[#1f1f1f] rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-1.5 bg-amber-500/10 text-amber-400 border border-amber-500/15 rounded-lg">
                    <Database className="w-4 h-4" />
                  </div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-white font-mono">
                    Cost Center Distributions
                  </h2>
                </div>

                <p className="text-[11px] text-[#777] mb-4 leading-relaxed">
                  Filtered and categorized branches and main code segments dynamically parsed from original sheet.
                </p>

                <div className="space-y-3.5">
                  {/* Branch filter */}
                  <div>
                    <span className="text-[9px] uppercase font-bold text-[#555] block mb-1.5 font-mono">Active Branches ({topicAnalysis.uniqueBranches.length})</span>
                    <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                      {topicAnalysis.uniqueBranches.map(br => (
                        <span 
                          key={br} 
                          onClick={() => setSelectedBranch(selectedBranch === br ? 'all' : br)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border cursor-pointer transition-all ${
                            selectedBranch === br 
                              ? 'bg-blue-600/20 border-blue-500 text-white' 
                              : 'bg-[#151515] border-[#222] text-[#888] hover:border-[#333] hover:text-[#ccc]'
                          }`}
                        >
                          Br {br} ({topicAnalysis.branchCounts[br]})
                        </span>
                      ))}
                      {topicAnalysis.uniqueBranches.length === 0 && (
                        <span className="text-[#555] text-[10px] font-mono">No BranchCode column mapped.</span>
                      )}
                    </div>
                  </div>

                  {/* Main code filter */}
                  <div>
                    <span className="text-[9px] uppercase font-bold text-[#555] block mb-1.5 font-mono">GL Main Codes ({topicAnalysis.uniqueMainCodes.length})</span>
                    <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                      {topicAnalysis.uniqueMainCodes.map(mc => (
                        <span 
                          key={mc} 
                          onClick={() => setSelectedMainCode(selectedMainCode === mc ? 'all' : mc)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-medium border cursor-pointer transition-all ${
                            selectedMainCode === mc 
                              ? 'bg-amber-600/20 border-amber-500 text-white' 
                              : 'bg-[#151515] border-[#222] text-[#888] hover:border-[#333] hover:text-[#ccc]'
                          }`}
                        >
                          GL {mc} ({topicAnalysis.mainCodeCounts[mc]})
                        </span>
                      ))}
                      {topicAnalysis.uniqueMainCodes.length === 0 && (
                        <span className="text-[#555] text-[10px] font-mono">No MainCode column mapped.</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[10px] text-[#555] font-mono mt-4 pt-3 border-t border-[#1a1a1a] flex justify-between">
                <span>Filter Active: {(selectedBranch !== 'all' || selectedMainCode !== 'all') ? 'Yes' : 'No'}</span>
                {(selectedBranch !== 'all' || selectedMainCode !== 'all') && (
                  <button 
                    onClick={() => { setSelectedBranch('all'); setSelectedMainCode('all'); }} 
                    className="text-blue-400 hover:underline"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            </div>

          </div>

          {/* Table Ledger Board with necessary columns only */}
          <div id="explorer_ledger_board" className="bg-[#0d0d0d] border border-[#1f1f1f] rounded-xl overflow-hidden flex flex-col">
            
            {/* Controls Bar */}
            <div className="p-4 border-b border-[#1f1f1f] bg-[#0e0e0e] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-[#555] absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search payee or value..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-[#151515] border border-[#262626] focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 rounded-lg pl-9 pr-4 py-2 text-xs font-mono text-[#eee] outline-none transition-all placeholder:text-[#444]"
                />
              </div>

              {/* Aesthetic Filter Switches */}
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                <div className="flex items-center gap-1.5 mr-2">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#555]" />
                  <span className="text-[#666] font-bold text-[10px] uppercase">Clean Ledger Filters:</span>
                </div>

                <button
                  onClick={() => setCleanDescriptions(!cleanDescriptions)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all ${
                    cleanDescriptions 
                      ? 'bg-blue-600/10 border-blue-500/30 text-blue-400' 
                      : 'bg-[#151515] border-[#222] text-[#666]'
                  }`}
                  title="Purges reference codes, transaction IDs and UPI trails"
                >
                  <CheckCircle2 className={`w-3.5 h-3.5 ${cleanDescriptions ? 'text-blue-400' : 'text-[#444]'}`} />
                  <span>Clean Descriptions</span>
                </button>

                <button
                  onClick={() => setHideBranchCodes(!hideBranchCodes)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all ${
                    hideBranchCodes 
                      ? 'bg-amber-600/10 border-amber-500/30 text-amber-400' 
                      : 'bg-[#151515] border-[#222] text-[#666]'
                  }`}
                  title="Splices away branch prefix codes and numeric identifiers"
                >
                  <CheckCircle2 className={`w-3.5 h-3.5 ${hideBranchCodes ? 'text-amber-400' : 'text-[#444]'}`} />
                  <span>Purge Branch Codes</span>
                </button>

                {mappings.debitFcy && mappings.creditFcy && (
                  <button
                    onClick={() => setShowFcyOnly(!showFcyOnly)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all ${
                      showFcyOnly 
                        ? 'bg-indigo-600/10 border-indigo-500/30 text-indigo-400' 
                        : 'bg-[#151515] border-[#222] text-[#666]'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Foreign Currency Only</span>
                  </button>
                )}
              </div>

            </div>

            {/* Structured Minimal Ledger Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse font-mono text-[11px]">
                <thead>
                  <tr className="bg-[#111] border-b border-[#1f1f1f] text-[#555] font-extrabold text-[10px] uppercase tracking-wider select-none">
                    <th className="py-3.5 px-4 w-12 text-center">S.N.</th>
                    <th className="py-3.5 px-4 w-28">Date</th>
                    {mappings.tranCode && <th className="py-3.5 px-4 w-24">Tran Code</th>}
                    <th className="py-3.5 px-4 min-w-[200px]">Clean Necessary Description</th>
                    
                    {/* FCY Columns */}
                    {mappings.debitFcy && <th className="py-3.5 px-4 text-right w-32 bg-[#131313]/30">Debit (FCY)</th>}
                    {mappings.creditFcy && <th className="py-3.5 px-4 text-right w-32 bg-[#131313]/30">Credit (FCY)</th>}
                    
                    <th className="py-3.5 px-4 text-right w-32 text-rose-400/90">Debit (Outflow)</th>
                    <th className="py-3.5 px-4 text-right w-32 text-emerald-400/90">Credit (Inflow)</th>
                    {mappings.balance && <th className="py-3.5 px-4 text-right w-36">Balance</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#181818]">
                  {filteredTransactions.map((tx, idx) => {
                    const rawRow = tx.rawRow || {};
                    
                    // Read custom FCY if mapped
                    let df = 0;
                    let cf = 0;
                    if (mappings.debitFcy) df = parseFloat(String(rawRow[mappings.debitFcy] || 0));
                    if (mappings.creditFcy) cf = parseFloat(String(rawRow[mappings.creditFcy] || 0));
                    
                    const formattedDebitFcy = isNaN(df) || df === 0 ? '' : df.toLocaleString('en-US', { minimumFractionDigits: 2 });
                    const formattedCreditFcy = isNaN(cf) || cf === 0 ? '' : cf.toLocaleString('en-US', { minimumFractionDigits: 2 });

                    const originalNarration = tx.partyName;
                    const cleanedNarration = cleanDescriptionText(originalNarration);

                    return (
                      <tr 
                        key={tx.id} 
                        className="hover:bg-[#121212] transition-colors group"
                      >
                        {/* Serial */}
                        <td className="py-3 px-4 text-[#444] text-center font-bold">
                          {tx.sn || (idx + 1)}
                        </td>

                        {/* Date */}
                        <td className="py-3 px-4 text-white font-medium">
                          {tx.date}
                        </td>

                        {/* Tran Code */}
                        {mappings.tranCode && (
                          <td className="py-3 px-4">
                            {rawRow[mappings.tranCode] ? (
                              <span className="px-1.5 py-0.5 bg-[#171717] border border-[#222] rounded text-[#888] font-semibold text-[9px]">
                                {String(rawRow[mappings.tranCode])}
                              </span>
                            ) : (
                              <span className="text-[#333]">-</span>
                            )}
                          </td>
                        )}

                        {/* Clean necessary narration */}
                        <td className="py-3 px-4 max-w-[320px] truncate">
                          <div className="flex flex-col">
                            <span className="text-[#ccc] font-semibold text-[11.5px] truncate" title={cleanedNarration}>
                              {cleanedNarration}
                            </span>
                            {(cleanDescriptions || hideBranchCodes) && cleanedNarration !== originalNarration && (
                              <span className="text-[9px] text-[#444] truncate mt-0.5 font-normal block" title={originalNarration}>
                                Raw: {originalNarration}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* FCY Outflow */}
                        {mappings.debitFcy && (
                          <td className="py-3 px-4 text-right bg-[#131313]/20 font-bold text-rose-500/60 font-mono">
                            {formattedDebitFcy ? `$${formattedDebitFcy}` : '-'}
                          </td>
                        )}

                        {/* FCY Inflow */}
                        {mappings.creditFcy && (
                          <td className="py-3 px-4 text-right bg-[#131313]/20 font-bold text-emerald-500/60 font-mono">
                            {formattedCreditFcy ? `$${formattedCreditFcy}` : '-'}
                          </td>
                        )}

                        {/* Local Outflow */}
                        <td className="py-3 px-4 text-right text-rose-400 font-semibold font-mono">
                          {tx.drAmount > 0 ? tx.drAmount.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}
                        </td>

                        {/* Local Inflow */}
                        <td className="py-3 px-4 text-right text-emerald-400 font-semibold font-mono">
                          {tx.crAmount > 0 ? tx.crAmount.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '-'}
                        </td>

                        {/* Running Balance */}
                        {mappings.balance && (
                          <td className="py-3 px-4 text-right text-white font-bold font-mono">
                            {tx.balance ? tx.balance.toLocaleString('en-US', { minimumFractionDigits: 2 }) : '0.00'}
                          </td>
                        )}

                      </tr>
                    );
                  })}

                  {/* Aggregates Summary Row */}
                  <tr className="bg-[#111]/80 font-bold border-t border-[#262626] text-white">
                    <td colSpan={mappings.tranCode ? 4 : 3} className="py-4 px-4 text-right uppercase text-[10px] tracking-wider text-[#777]">
                      Aggregated Balance Sums:
                    </td>
                    
                    {/* FCY Aggregates */}
                    {mappings.debitFcy && (
                      <td className="py-4 px-4 text-right bg-[#131313]/40 text-rose-500/60 font-mono">
                        {aggregates.debitFcySum > 0 ? `$${aggregates.debitFcySum.toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                    )}
                    {mappings.creditFcy && (
                      <td className="py-4 px-4 text-right bg-[#131313]/40 text-emerald-500/60 font-mono">
                        {aggregates.creditFcySum > 0 ? `$${aggregates.creditFcySum.toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                    )}

                    {/* Local Aggregates */}
                    <td className="py-4 px-4 text-right text-rose-400 font-mono">
                      {aggregates.debitLocalSum.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-4 px-4 text-right text-emerald-400 font-mono">
                      {aggregates.creditLocalSum.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    
                    {mappings.balance && (
                      <td className="py-4 px-4 text-right text-blue-400 font-mono">
                        {(aggregates.creditLocalSum - aggregates.debitLocalSum).toLocaleString('en-US', { minimumFractionDigits: 2 })} Net
                      </td>
                    )}
                  </tr>
                </tbody>
              </table>

              {filteredTransactions.length === 0 && (
                <div className="text-center py-10 text-[#555] flex flex-col items-center justify-center space-y-2">
                  <AlertCircle className="w-6 h-6 text-[#333]" />
                  <span>No transactions match the current search filters.</span>
                </div>
              )}
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
