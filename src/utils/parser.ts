/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from 'xlsx';
import { Transaction, BankStatementInfo, ParsedStatement } from '../types';

export interface IBankParser {
  name: string;
  id: string;
  detect(rows: any[][]): boolean;
  parse(rows: any[][]): ParsedStatement;
}

// Helper to generate unique IDs for transactions
const generateId = () => Math.random().toString(36).substring(2, 11);

// Helper to normalize header text for flexible matching
const normalizeHeader = (text: any): string => {
  if (text === null || text === undefined) return '';
  return String(text).toLowerCase().replace(/[^a-z0-9]/g, '');
};

// Standardize any bank statement date string to YYYY-MM-DD
export const standardizeDate = (
  dateVal: any, 
  formatHint?: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY/MM/DD'
): string => {
  if (!dateVal) return 'Unknown Date';
  
  const valStr = String(dateVal).trim();
  if (!valStr || valStr.toLowerCase() === 'date' || valStr.toLowerCase() === 'unknown date') {
    return 'Unknown Date';
  }

  // 1. Check if it's already YYYY-MM-DD (e.g. 2082-01-31)
  if (/^\d{4}-\d{2}-\d{2}$/.test(valStr)) {
    return valStr;
  }

  const pad = (s: string) => s.padStart(2, '0');

  // 2. Check for DD/MM/YYYY or MM/DD/YYYY or DD-MM-YYYY or DD.MM.YYYY or DD MM YYYY
  const dmYMatch = valStr.match(/^(\d{1,2})[\/\.\-\s](\d{1,2})[\/\.\-\s](\d{4})$/);
  if (dmYMatch) {
    const part1 = parseInt(dmYMatch[1], 10);
    const part2 = parseInt(dmYMatch[2], 10);
    const year = dmYMatch[3];
    
    let month = part2;
    let day = part1;
    
    if (formatHint === 'MM/DD/YYYY') {
      month = part1;
      day = part2;
    } else if (formatHint === 'DD/MM/YYYY') {
      month = part2;
      day = part1;
    } else {
      // Auto-detect based on out-of-range months
      if (part1 > 12 && part2 <= 12) {
        day = part1;
        month = part2;
      } else if (part2 > 12 && part1 <= 12) {
        month = part1;
        day = part2;
      }
    }
    return `${year}-${pad(String(month))}-${pad(String(day))}`;
  }

  // 3. Check for DD/MM/YY or DD-MM-YY or DD.MM.YY or DD MM YY (2-digit year)
  const dmY2Match = valStr.match(/^(\d{1,2})[\/\.\-\s](\d{1,2})[\/\.\-\s](\d{2})$/);
  if (dmY2Match) {
    const part1 = parseInt(dmY2Match[1], 10);
    const part2 = parseInt(dmY2Match[2], 10);
    let year = dmY2Match[3];
    // if year > 50 assume 19xx, else 20xx
    year = (parseInt(year, 10) > 50 ? '19' : '20') + year;

    let month = part2;
    let day = part1;

    if (formatHint === 'MM/DD/YYYY') {
      month = part1;
      day = part2;
    } else if (formatHint === 'DD/MM/YYYY') {
      month = part2;
      day = part1;
    } else {
      if (part1 > 12 && part2 <= 12) {
        day = part1;
        month = part2;
      } else if (part2 > 12 && part1 <= 12) {
        month = part1;
        day = part2;
      }
    }
    return `${year}-${pad(String(month))}-${pad(String(day))}`;
  }

  // 4. Check for YYYY/MM/DD or YYYY-MM-DD HH:MM:SS
  const YmdMatch = valStr.match(/^(\d{4})[\/\.\-\s](\d{1,2})[\/\.\-\s](\d{1,2})/);
  if (YmdMatch) {
    const year = YmdMatch[1];
    const month = pad(YmdMatch[2]);
    const day = pad(YmdMatch[3]);
    return `${year}-${month}-${day}`;
  }

  // 5. Check for DD-MMM-YYYY or DD MMM YYYY or DD-MMM-YY (e.g., 25-Jul-2023 or 25 Jul 2023 or 25-Jul-23)
  const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const textMonthMatch = valStr.match(/^(\d{1,2})[\/\.\-\s]+([a-zA-Z]{3,10})[\/\.\-\s]+(\d{2,4})/);
  if (textMonthMatch) {
    const day = pad(textMonthMatch[1]);
    const monthName = textMonthMatch[2].toLowerCase();
    let monthIdx = monthNames.indexOf(monthName.substring(0, 3));
    if (monthIdx === -1) {
      monthIdx = monthNames.findIndex(m => monthName.startsWith(m));
    }
    const month = monthIdx !== -1 ? String(monthIdx + 1).padStart(2, '0') : '01';
    let year = textMonthMatch[3];
    if (year.length === 2) {
      year = (parseInt(year, 10) > 50 ? '19' : '20') + year;
    }
    return `${year}-${month}-${day}`;
  }

  // 6. Check for MMM-DD-YYYY or MMM DD YYYY or MMM-DD-YY (e.g., Jul-25-2023 or Jul 25 2023)
  const textMonthFirstMatch = valStr.match(/^([a-zA-Z]{3,10})[\/\.\-\s,]+(\d{1,2})[\/\.\-\s,]+(\d{2,4})/);
  if (textMonthFirstMatch) {
    const monthName = textMonthFirstMatch[1].toLowerCase();
    const day = pad(textMonthFirstMatch[2]);
    let monthIdx = monthNames.indexOf(monthName.substring(0, 3));
    if (monthIdx === -1) {
      monthIdx = monthNames.findIndex(m => monthName.startsWith(m));
    }
    const month = monthIdx !== -1 ? String(monthIdx + 1).padStart(2, '0') : '01';
    let year = textMonthFirstMatch[3];
    if (year.length === 2) {
      year = (parseInt(year, 10) > 50 ? '19' : '20') + year;
    }
    return `${year}-${month}-${day}`;
  }

  return valStr;
};

// Common parser implementation that can handle most variations dynamically
export class BaseBankParser implements IBankParser {
  public name: string;
  public id: string;
  private identifierKeywords: string[];

  constructor(id: string, name: string, identifierKeywords: string[]) {
    this.id = id;
    this.name = name;
    this.identifierKeywords = identifierKeywords;
  }

  // Detects if this parser is suitable based on bank name keyword in metadata or raw rows
  public detect(rows: any[][]): boolean {
    for (const row of rows) {
      for (const cell of row) {
        if (cell) {
          const cellStr = String(cell).toLowerCase();
          if (this.identifierKeywords.some(kw => cellStr.includes(kw.toLowerCase()))) {
            return true;
          }
        }
      }
    }
    return false;
  }

  public parse(rows: any[][]): ParsedStatement {
    let accountName = 'Unknown Account Holder';
    let accountNo = 'Unknown Account Number';
    let bankName = this.name;
    let dateFrom = '';
    let dateTo = '';
    let detectedDateFormat: 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY/MM/DD' | undefined = undefined;
    const extraMetadata: Record<string, string> = {};

    let headerRowIndex = -1;
    let snCol = -1;
    let dateCol = -1;
    let chequeCol = -1;
    let partyCol = -1;
    let drCol = -1;
    let crCol = -1;
    let amtCol = -1;
    let typeCol = -1;
    let balanceCol = -1;
    let descCols: number[] = [];

    // --- PHASE 1: TOP OF FILE ANALYSIS (TITLE & METADATA DETECTION) ---
    // Scan the first 25 rows for titles, bank names, customer details, dates, and formats
    for (let r = 0; r < Math.min(rows.length, 25); r++) {
      const row = rows[r];
      if (!row) continue;

      for (let c = 0; c < row.length; c++) {
        const val = row[c];
        if (val === null || val === undefined || val === '') continue;
        const valStr = String(val).trim();
        const valLower = valStr.toLowerCase();

        // A. Dynamic Bank Name Detection from Title text
        const matchedBank = [
          { keyword: 'prime', name: 'Prime Commercial Bank' },
          { keyword: 'nic asia', name: 'NIC Asia Bank' },
          { keyword: 'nicasia', name: 'NIC Asia Bank' },
          { keyword: 'global ime', name: 'Global IME Bank' },
          { keyword: 'everest', name: 'Everest Bank' },
          { keyword: 'nabil', name: 'Nabil Bank' },
          { keyword: 'siddhartha', name: 'Siddhartha Bank' },
          { keyword: 'banijya', name: 'Rastriya Banijya Bank' },
          { keyword: 'rastriya banijya', name: 'Rastriya Banijya Bank' },
          { keyword: 'standard chartered', name: 'Standard Chartered Bank Nepal' },
          { keyword: 'sanima', name: 'Sanima Bank' },
          { keyword: 'nmb', name: 'NMB Bank' },
          { keyword: 'krishi', name: 'Krishi Bikash Bank' },
          { keyword: 'bikash', name: 'Krishi Bikash Bank' },
          { keyword: 'agricultural', name: 'Krishi Bikash Bank' },
          { keyword: 'adbl', name: 'Krishi Bikash Bank' },
        ].find(kb => valLower.includes(kb.keyword));
        if (matchedBank) {
          bankName = matchedBank.name;
        }

        // Helper to extract value after key (either in same cell after colon/equals, or in next cells)
        const extractMetadataValue = (keyRegex: RegExp, currentCellVal: string, currentRow: any[], cellIdx: number): string | null => {
          if (keyRegex.test(currentCellVal)) {
            // Check if there is a colon/equals separator in the same cell
            const splitMatch = currentCellVal.match(/[:=]\s*(.+)$/);
            if (splitMatch && splitMatch[1].trim()) {
              return splitMatch[1].trim();
            }
            // Otherwise, look at next cells in the same row
            for (let nextC = cellIdx + 1; nextC < Math.min(currentRow.length, cellIdx + 4); nextC++) {
              const nextVal = currentRow[nextC];
              if (nextVal !== null && nextVal !== undefined && String(nextVal).trim() !== '') {
                const nextValStr = String(nextVal).trim();
                if (/^[:\-\s]+$/.test(nextValStr)) continue; // skip punctuation-only cells
                return nextValStr.replace(/^[:\-\s]+/, '').trim();
              }
            }
          }
          return null;
        };

        // B. Extract Account Name
        const nameVal = extractMetadataValue(/name\s*of\s*account|account\s*name|holder\s*name|customer\s*name|client\s*name|name\s*:/i, valStr, row, c);
        if (nameVal && nameVal.length > 2 && !/date|number|acc/i.test(nameVal)) {
          accountName = nameVal;
        }

        // C. Extract Account Number
        const acNoVal = extractMetadataValue(/a\/c\s*no|account\s*no|account\s*number|a\/c\s*number|acc\s*no|acc\s*number/i, valStr, row, c);
        if (acNoVal && acNoVal.length > 3) {
          accountNo = acNoVal;
        }

        // D. Extract Statement Period Dates from a single cell (e.g. "From 01/01/2023 to 31/12/2023")
        if (/period|statement\s*period|duration|date\s*range/i.test(valLower)) {
          const datesInCell = valStr.match(/(\d{1,2}[\/\.\-\s][a-zA-Z0-9]{2,10}[\/\.\-\s]\d{2,4})/g);
          if (datesInCell && datesInCell.length >= 2) {
            dateFrom = datesInCell[0].trim();
            dateTo = datesInCell[1].trim();
          }
        }

        // E. Individual From/To Dates
        const fromDateVal = extractMetadataValue(/from\s*date|statement\s*from|from\s*:/i, valStr, row, c);
        if (fromDateVal && fromDateVal.length > 5) {
          dateFrom = fromDateVal;
        }
        const toDateVal = extractMetadataValue(/to\s*date|statement\s*to|to\s*:/i, valStr, row, c);
        if (toDateVal && toDateVal.length > 5) {
          dateTo = toDateVal;
        }

        // F. Extract Date Format specification (e.g. "Date Format: MM/DD/YYYY")
        const dfVal = extractMetadataValue(/date\s*format|dateformat|format\s*of\s*date/i, valStr, row, c);
        if (dfVal) {
          const cleanDf = dfVal.toUpperCase();
          if (cleanDf.includes('DD/MM') || cleanDf.includes('DD-MM') || cleanDf.includes('DD.MM')) {
            detectedDateFormat = 'DD/MM/YYYY';
          } else if (cleanDf.includes('MM/DD') || cleanDf.includes('MM-DD') || cleanDf.includes('MM.DD')) {
            detectedDateFormat = 'MM/DD/YYYY';
          } else if (cleanDf.includes('YYYY/MM') || cleanDf.includes('YYYY-MM') || cleanDf.includes('YYYY.MM')) {
            detectedDateFormat = 'YYYY/MM/DD';
          }
        }

        // G. Extra general metadata extraction
        if (valStr.includes(':')) {
          const parts = valStr.split(':');
          const key = parts[0].trim();
          const value = parts.slice(1).join(':').trim();
          if (key && value && key.length > 2 && key.length < 40 && value.length < 150 && !/http|www|file/i.test(key)) {
            extraMetadata[key] = value;
          }
        } else {
          const valLower = valStr.toLowerCase();
          const isCommonKey = /branch|code|main|account|type|customer|cif|address|pan|vat|phone|email|currency|balance/i.test(valLower);
          if (isCommonKey && valStr.length > 2 && valStr.length < 40) {
            for (let nextC = c + 1; nextC < Math.min(row.length, c + 3); nextC++) {
              const nextVal = row[nextC];
              if (nextVal !== null && nextVal !== undefined && String(nextVal).trim() !== '') {
                const nextStr = String(nextVal).trim();
                if (!/:/.test(nextStr) && nextStr.length < 150) {
                  extraMetadata[valStr] = nextStr;
                  break;
                }
              }
            }
          }
        }
      }
    }

    // --- PHASE 2: DETECT TABLE HEADERS ---
    let bestHeaderRowIndex = -1;
    let maxHeaderScore = -1;

    let bestSn = -1;
    let bestDate = -1;
    let bestCheque = -1;
    let bestParty = -1;
    let bestDr = -1;
    let bestCr = -1;
    let bestAmt = -1;
    let bestType = -1;
    let bestBal = -1;
    let bestDescCols: number[] = [];

    for (let r = 0; r < Math.min(rows.length, 50); r++) {
      const row = rows[r];
      if (!row) continue;

      let score = 0;
      let tempSn = -1;
      let tempDate = -1;
      let tempCheque = -1;
      let tempParty = -1;
      let tempDr = -1;
      let tempCr = -1;
      let tempAmt = -1;
      let tempType = -1;
      let tempBal = -1;
      let tempDescCols: number[] = [];

      // For individual column matching confidence
      let snScore = -1;
      let dateScore = -1;
      let chequeScore = -1;
      let partyScore = -1;
      let drScore = -1;
      let crScore = -1;
      let amtScore = -1;
      let typeScore = -1;
      let balScore = -1;

      for (let c = 0; c < row.length; c++) {
        const cellNorm = normalizeHeader(row[c]);
        if (!cellNorm) continue;

        // Sn Column
        if (['sn', 'sno', 'snol', 'serial', 'serialno', 'serialnumber'].includes(cellNorm) || cellNorm === 'sno') {
          if (10 > snScore) { snScore = 10; tempSn = c; }
        }

        // Date Column
        let currentDateScore = -1;
        if (['date', 'txndate', 'trandate', 'txdate', 'transactiondate'].includes(cellNorm)) {
          currentDateScore = 10;
        } else if (['valuedate', 'valuedt', 'txndt'].includes(cellNorm)) {
          currentDateScore = 8;
        } else if ((cellNorm.includes('date') && !cellNorm.includes('update')) || cellNorm === 'dt' || cellNorm === 'txn') {
          currentDateScore = 5;
        }
        if (currentDateScore > dateScore) {
          dateScore = currentDateScore;
          tempDate = c;
        }

        // Cheque Column
        let currentChequeScore = -1;
        if (['chequeno', 'chequenumber', 'cheque', 'chqno', 'chq'].includes(cellNorm)) {
          currentChequeScore = 10;
        } else if (['refno', 'reference', 'referenceid', 'instrumentno', 'instno'].includes(cellNorm)) {
          currentChequeScore = 8;
        } else if (cellNorm.includes('cheque') || cellNorm.includes('chq') || cellNorm.includes('refno') || cellNorm.includes('instrument')) {
          currentChequeScore = 5;
        }
        if (currentChequeScore > chequeScore) {
          chequeScore = currentChequeScore;
          tempCheque = c;
        }

        // Party Column
        let currentPartyScore = -1;
        if (['partyname', 'particulars', 'particular', 'narration', 'description', 'desc1'].includes(cellNorm)) {
          currentPartyScore = 10;
        } else if (['payee', 'beneficiary', 'recipient', 'sender', 'remarks', 'desc2', 'desc3'].includes(cellNorm)) {
          currentPartyScore = 8;
        } else if (cellNorm.includes('particular') || cellNorm.includes('description') || cellNorm.includes('narration') || cellNorm.includes('remark') || cellNorm.includes('party') || cellNorm.includes('payee') || cellNorm.includes('details') || cellNorm.startsWith('desc')) {
          currentPartyScore = 5;
        }
        if (currentPartyScore > partyScore) {
          partyScore = currentPartyScore;
          tempParty = c;
        }

        // Keep track of all description columns for concatenation
        if (
          cellNorm.startsWith('desc') || 
          ['particulars', 'particular', 'narration', 'remarks'].includes(cellNorm)
        ) {
          if (!tempDescCols.includes(c)) {
            tempDescCols.push(c);
          }
        }

        // Debit Column
        let currentDrScore = -1;
        if (['debit', 'debitamount', 'withdrawals', 'withdrawal', 'amountdr', 'dramount'].includes(cellNorm)) {
          currentDrScore = 10;
        } else if (['dr', 'debitamt', 'dramt', 'out', 'payout', 'payment'].includes(cellNorm)) {
          currentDrScore = 8;
        } else if (cellNorm.includes('fcy') || cellNorm.includes('foreign')) {
          currentDrScore = 4;
        } else if (cellNorm.includes('debit') || cellNorm.includes('withdraw')) {
          currentDrScore = 5;
        }
        if (currentDrScore > drScore) {
          drScore = currentDrScore;
          tempDr = c;
        }

        // Credit Column
        let currentCrScore = -1;
        if (['credit', 'creditamount', 'deposits', 'deposit', 'amountcr', 'cramount'].includes(cellNorm)) {
          currentCrScore = 10;
        } else if (['cr', 'creditamt', 'cramt', 'in', 'payin', 'received', 'receipt'].includes(cellNorm)) {
          currentCrScore = 8;
        } else if (cellNorm.includes('fcy') || cellNorm.includes('foreign')) {
          currentCrScore = 4;
        } else if (cellNorm.includes('credit') || cellNorm.includes('deposit')) {
          currentCrScore = 5;
        }
        if (currentCrScore > crScore) {
          crScore = currentCrScore;
          tempCr = c;
        }

        // Unified Amount Column
        let currentAmtScore = -1;
        if (['amount', 'txnamount', 'transactionamount', 'volume'].includes(cellNorm)) {
          currentAmtScore = 10;
        } else if (['amt', 'value'].includes(cellNorm)) {
          currentAmtScore = 8;
        } else if (cellNorm.includes('amount') || cellNorm === 'amt' || cellNorm === 'value') {
          currentAmtScore = 5;
        }
        if (currentAmtScore > amtScore) {
          amtScore = currentAmtScore;
          tempAmt = c;
        }

        // Type Column
        let currentTypeScore = -1;
        if (['type', 'transactiontype', 'txntype'].includes(cellNorm)) {
          currentTypeScore = 10;
        } else if (['drcr', 'crdr', 'dc', 'cd'].includes(cellNorm)) {
          currentTypeScore = 8;
        } else if (cellNorm.includes('type')) {
          currentTypeScore = 5;
        }
        if (currentTypeScore > typeScore) {
          typeScore = currentTypeScore;
          tempType = c;
        }

        // Balance Column
        let currentBalScore = -1;
        if (['balance', 'runningbalance'].includes(cellNorm)) {
          currentBalScore = 10;
        } else if (['bal'].includes(cellNorm)) {
          currentBalScore = 8;
        } else if (cellNorm.includes('balance') || cellNorm === 'bal') {
          currentBalScore = 5;
        }
        if (currentBalScore > balScore) {
          balScore = currentBalScore;
          tempBal = c;
        }
      }

      // Sum up row-wide score. We add weight to critical columns like Date, Party, and Debit/Credit.
      let rowScore = 0;
      if (dateScore !== -1) rowScore += dateScore;
      if (partyScore !== -1) rowScore += partyScore;
      if (drScore !== -1) rowScore += drScore;
      if (crScore !== -1) rowScore += crScore;
      if (amtScore !== -1) rowScore += amtScore;
      if (balScore !== -1) rowScore += balScore;
      if (snScore !== -1) rowScore += 1;
      if (chequeScore !== -1) rowScore += 1;
      if (typeScore !== -1) rowScore += 1;

      // We prefer rows that have both Date and Particulars/Party detected, plus some cash column
      const hasKeyColumns = dateScore !== -1 && partyScore !== -1 && (drScore !== -1 || crScore !== -1 || amtScore !== -1);
      if (hasKeyColumns && rowScore > maxHeaderScore) {
        maxHeaderScore = rowScore;
        bestHeaderRowIndex = r;
        bestSn = tempSn;
        bestDate = tempDate;
        bestCheque = tempCheque;
        bestParty = tempParty;
        bestDr = tempDr;
        bestCr = tempCr;
        bestAmt = tempAmt;
        bestType = tempType;
        bestBal = tempBal;
        bestDescCols = tempDescCols;
      }
    }

    if (bestHeaderRowIndex !== -1 && maxHeaderScore >= 4) {
      headerRowIndex = bestHeaderRowIndex;
      snCol = bestSn;
      dateCol = bestDate;
      chequeCol = bestCheque;
      partyCol = bestParty;
      drCol = bestDr;
      crCol = bestCr;
      amtCol = bestAmt;
      typeCol = bestType;
      balanceCol = bestBal;
      descCols = bestDescCols;
    } else {
      // --- HEURISTIC FALLBACK (IF NO HEADERS DETECTED) ---
      let guessedDateCol = -1;
      let guessedPartyCol = -1;
      let guessedDrCol = -1;
      let guessedCrCol = -1;
      let guessedBalCol = -1;
      let guessedHeaderRow = -1;

      const colStats: Array<{
        dateCount: number;
        numCount: number;
        textCount: number;
        emptyCount: number;
      }> = [];

      const startAnalysisRow = 0;
      const endAnalysisRow = Math.min(rows.length, 50);
      let maxCols = 0;
      for (let r = startAnalysisRow; r < endAnalysisRow; r++) {
        if (rows[r] && rows[r].length > maxCols) {
          maxCols = rows[r].length;
        }
      }

      for (let c = 0; c < maxCols; c++) {
        colStats.push({ dateCount: 0, numCount: 0, textCount: 0, emptyCount: 0 });
      }

      for (let r = startAnalysisRow; r < endAnalysisRow; r++) {
        const row = rows[r];
        if (!row) continue;
        for (let c = 0; c < row.length; c++) {
          const val = row[c];
          if (val === null || val === undefined || String(val).trim() === '') {
            if (colStats[c]) colStats[c].emptyCount++;
            continue;
          }
          const valStr = String(val).trim();
          const valNumClean = Number(valStr.replace(/[^0-9.-]/g, ''));
          const valNumRaw = Number(valStr);

          // Is it a date pattern?
          const isDatePattern = /^\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,4}$/.test(valStr) || 
                               /^\d{1,2}[\/\-\.\s]+[a-zA-Z]{3,9}[\/\-\.\s]+\d{2,4}$/.test(valStr) ||
                               /^[a-zA-Z]{3,9}[\/\-\.\s]+\d{1,2}[\/\-\.\s]+\d{2,4}$/.test(valStr) ||
                               /^\d{1,2}\s+[a-zA-Z]{3,9}\s+\d{2,4}$/.test(valStr) ||
                               (!isNaN(valNumRaw) && valNumRaw > 30000 && valNumRaw < 60000);

          if (colStats[c]) {
            if (isDatePattern) {
              colStats[c].dateCount++;
            } else if (!isNaN(valNumClean) && valStr.match(/[0-9]/)) {
              colStats[c].numCount++;
            } else if (valStr.length > 3) {
              colStats[c].textCount++;
            }
          }
        }
      }

      // Guess Date Column (Highest date frequency >= 2)
      let maxDateFreq = 0;
      for (let c = 0; c < maxCols; c++) {
        if (colStats[c] && colStats[c].dateCount > maxDateFreq && colStats[c].dateCount >= 2) {
          maxDateFreq = colStats[c].dateCount;
          guessedDateCol = c;
        }
      }

      // Guess Party Column (Highest text frequency, excluding date column)
      let maxTextFreq = 0;
      for (let c = 0; c < maxCols; c++) {
        if (c === guessedDateCol) continue;
        if (colStats[c] && colStats[c].textCount > maxTextFreq && colStats[c].textCount >= 2) {
          maxTextFreq = colStats[c].textCount;
          guessedPartyCol = c;
        }
      }

      // Guess Numeric Columns (e.g., Debit, Credit, Balance)
      const numericCols: number[] = [];
      for (let c = 0; c < maxCols; c++) {
        if (c === guessedDateCol || c === guessedPartyCol) continue;
        if (colStats[c] && colStats[c].numCount >= 2) {
          numericCols.push(c);
        }
      }

      numericCols.sort((a, b) => a - b);
      if (numericCols.length >= 3) {
        guessedDrCol = numericCols[0];
        guessedCrCol = numericCols[1];
        guessedBalCol = numericCols[2];
      } else if (numericCols.length === 2) {
        guessedDrCol = numericCols[0];
        guessedCrCol = numericCols[1];
      } else if (numericCols.length === 1) {
        guessedDrCol = numericCols[0];
      }

      // Guess header row by locating the first row where a date appears
      if (guessedDateCol !== -1) {
        for (let r = 0; r < endAnalysisRow; r++) {
          const row = rows[r];
          if (!row) continue;
          const val = row[guessedDateCol];
          if (val) {
            const valStr = String(val).trim();
            const valNumRaw = Number(valStr);
            const isDatePattern = /^\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,4}$/.test(valStr) || 
                                 /^\d{1,2}[\/\-\.\s]+[a-zA-Z]{3,9}[\/\-\.\s]+\d{2,4}$/.test(valStr) ||
                                 /^[a-zA-Z]{3,9}[\/\-\.\s]+\d{1,2}[\/\-\.\s]+\d{2,4}$/.test(valStr) ||
                                 /^\d{1,2}\s+[a-zA-Z]{3,9}\s+\d{2,4}$/.test(valStr) ||
                                 (!isNaN(valNumRaw) && valNumRaw > 30000 && valNumRaw < 60000);
            if (isDatePattern) {
              guessedHeaderRow = Math.max(0, r - 1);
              break;
            }
          }
        }
      }

      // If we got both date, party, and at least one numeric, save it!
      if (guessedDateCol !== -1 && guessedPartyCol !== -1 && guessedDrCol !== -1) {
        headerRowIndex = guessedHeaderRow !== -1 ? guessedHeaderRow : 0;
        dateCol = guessedDateCol;
        partyCol = guessedPartyCol;
        drCol = guessedDrCol;
        crCol = guessedCrCol;
        balanceCol = guessedBalCol;
        if (guessedCrCol === -1) {
          amtCol = guessedDrCol;
          drCol = -1;
        }
      }
    }

    if (headerRowIndex === -1) {
      throw new Error(`Could not find transaction table headers. Please make sure the statement contains a table with headers like "Date", "Party Name" / "Particulars", "Debit" and "Credit".`);
    }

    // --- PHASE 3: AUTOMATIC DATE FORMAT DETECTION PRE-PASS ---
    // If the file metadata didn't specify a format, we analyze the actual rows of the transaction column
    if (headerRowIndex !== -1 && dateCol !== -1 && !detectedDateFormat) {
      let ddMmScore = 0;
      let mmDdScore = 0;

      for (let r = headerRowIndex + 1; r < Math.min(rows.length, headerRowIndex + 101); r++) {
        const row = rows[r];
        if (!row) continue;
        const rawDate = row[dateCol];
        if (rawDate === null || rawDate === undefined || rawDate === '') continue;

        // Skip Excel serial date numbers (> 30000)
        if (typeof rawDate === 'number' && rawDate > 30000) continue;
        const rawDateNum = Number(rawDate);
        if (!isNaN(rawDateNum) && rawDateNum > 30000 && rawDateNum < 60000) continue;

        const valStr = String(rawDate).trim();
        const dmYMatch = valStr.match(/^(\d{1,2})[\/\.\-\s](\d{1,2})[\/\.\-\s](\d{2,4})$/);
        if (dmYMatch) {
          const part1 = parseInt(dmYMatch[1], 10);
          const part2 = parseInt(dmYMatch[2], 10);

          if (!isNaN(part1) && !isNaN(part2)) {
            if (part1 > 12 && part2 <= 12) {
              ddMmScore++; // first part > 12 means Day/Month/Year
            } else if (part2 > 12 && part1 <= 12) {
              mmDdScore++; // second part > 12 means Month/Day/Year
            }
          }
        }
      }

      if (ddMmScore > 0 && ddMmScore >= mmDdScore) {
        detectedDateFormat = 'DD/MM/YYYY';
      } else if (mmDdScore > 0 && mmDdScore > ddMmScore) {
        detectedDateFormat = 'MM/DD/YYYY';
      }
    }

    const transactions: Transaction[] = [];
    let snCounter = 1;
    let explicitOpeningBalance: number | undefined = undefined;

    const rawHeaders = headerRowIndex !== -1 
      ? rows[headerRowIndex].map((h, idx) => String(h || '').trim() || `Column ${idx + 1}`) 
      : [];

    // Helper to parse amount with robust negative parentheses detection
    const parseAmount = (val: any): number => {
      if (val === null || val === undefined || val === '') return 0;
      if (typeof val === 'number') return val;
      const str = String(val).trim();
      if (!str) return 0;
      
      const hasParentheses = /^\(.*\)$/.test(str);
      const hasTrailingMinus = /-$/.test(str);
      const isNegative = str.startsWith('-') || hasParentheses || hasTrailingMinus;
      
      const cleaned = str.replace(/[^0-9.]/g, '');
      let num = parseFloat(cleaned);
      if (isNaN(num)) return 0;
      if (isNegative) {
        num = -Math.abs(num);
      }
      return num;
    };

    // 2. Parse transactions starting from row after header
    for (let r = headerRowIndex + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row) continue;

      let partyName = '';
      if (descCols && descCols.length > 0) {
        // Concatenate description/particulars/desc1/desc2/desc3 columns in order
        partyName = descCols
          .map(colIdx => String(row[colIdx] || '').trim())
          .filter(Boolean)
          .join(' - ');
      }
      if (!partyName && partyCol !== -1) {
        partyName = String(row[partyCol] || '').trim();
      }
      if (!partyName) {
        partyName = 'Unknown Party';
      }
      const partyLower = partyName.toLowerCase();

      // Check if it's an opening balance row
      const isOpeningKeyword = partyLower.includes('opening') || partyLower.includes('brought forward') || partyLower.includes('b/f') || partyLower.includes('bf') || partyLower.includes('starting balance');

      let drAmount = 0;
      let crAmount = 0;
      let amount = 0;
      let type: 'debit' | 'credit' = 'debit';

      if (drCol !== -1 || crCol !== -1) {
        drAmount = drCol !== -1 ? parseAmount(row[drCol]) : 0;
        crAmount = crCol !== -1 ? parseAmount(row[crCol]) : 0;
        amount = drAmount > 0 ? drAmount : crAmount;
        type = drAmount > 0 ? 'debit' : 'credit';
      } else if (amtCol !== -1) {
        const amtStrVal = String(row[amtCol] || '').toLowerCase().trim();
        const rawAmt = parseAmount(row[amtCol]);
        if (typeCol !== -1) {
          const typeVal = String(row[typeCol] || '').toLowerCase().trim();
          if (typeVal.includes('dr') || typeVal.includes('debit') || typeVal.includes('withdraw') || typeVal === 'w' || typeVal === 'd') {
            type = 'debit';
            drAmount = Math.abs(rawAmt);
            amount = drAmount;
          } else if (typeVal.includes('cr') || typeVal.includes('credit') || typeVal.includes('deposit') || typeVal === 'c' || typeVal === 'r') {
            type = 'credit';
            crAmount = Math.abs(rawAmt);
            amount = crAmount;
          } else {
            if (rawAmt < 0) {
              type = 'debit';
              drAmount = Math.abs(rawAmt);
              amount = drAmount;
            } else {
              type = 'credit';
              crAmount = rawAmt;
              amount = crAmount;
            }
          }
        } else {
          if (amtStrVal.includes('dr') || amtStrVal.endsWith('dr') || amtStrVal.includes('debit')) {
            type = 'debit';
            drAmount = Math.abs(rawAmt);
            amount = drAmount;
          } else if (amtStrVal.includes('cr') || amtStrVal.endsWith('cr') || amtStrVal.includes('credit')) {
            type = 'credit';
            crAmount = Math.abs(rawAmt);
            amount = crAmount;
          } else if (rawAmt < 0) {
            type = 'debit';
            drAmount = Math.abs(rawAmt);
            amount = drAmount;
          } else {
            type = 'credit';
            crAmount = rawAmt;
            amount = crAmount;
          }
        }
      }

      // Handle explicit opening balance record before skipping
      if (drAmount === 0 && crAmount === 0) {
        if (isOpeningKeyword && balanceCol !== -1 && explicitOpeningBalance === undefined) {
          explicitOpeningBalance = parseAmount(row[balanceCol]);
        }
        continue;
      }

      // Stop if row is empty or looks like footer totals
      const rowText = row.map(c => String(c || '').trim()).join('');
      if (!rowText || /total|grand\s*total/i.test(partyName)) {
        continue;
      }

      const rawDate = row[dateCol];

      // If date and party name are empty, it's not a valid transaction row
      const partyVal = partyCol !== -1 ? row[partyCol] : undefined;
      const hasAnyDescription = (descCols && descCols.length > 0) 
        ? descCols.some(colIdx => row[colIdx] !== null && row[colIdx] !== undefined && String(row[colIdx]).trim() !== '')
        : (partyVal !== null && partyVal !== undefined && String(partyVal).trim() !== '');

      if (!rawDate && !hasAnyDescription) {
        continue;
      }

      // Standardize date using the robust parser
      let dateStr = 'Unknown Date';
      if (rawDate) {
        const rawDateNum = Number(rawDate);
        if (typeof rawDate === 'number' && rawDate > 30000) {
          // Excel serial date number
          try {
            const dateObj = XLSX.SSF.parse_date_code(rawDate);
            const mStr = String(dateObj.m).padStart(2, '0');
            const dStr = String(dateObj.d).padStart(2, '0');
            dateStr = `${dateObj.y}-${mStr}-${dStr}`;
          } catch (e) {
            dateStr = String(rawDate);
          }
        } else if (!isNaN(rawDateNum) && rawDateNum > 30000 && rawDateNum < 60000) {
          // Serial number represented as string
          try {
            const dateObj = XLSX.SSF.parse_date_code(rawDateNum);
            const mStr = String(dateObj.m).padStart(2, '0');
            const dStr = String(dateObj.d).padStart(2, '0');
            dateStr = `${dateObj.y}-${mStr}-${dStr}`;
          } catch (e) {
            dateStr = String(rawDate);
          }
        } else {
          // Normal date text with standardizer
          dateStr = standardizeDate(rawDate, detectedDateFormat);
        }
      }

      let chequeNo = chequeCol !== -1 ? String(row[chequeCol] || '').trim() : '';
      if (!chequeNo && partyName) {
        // Attempt to extract Cheque or Ref number from narration
        const chqMatch = partyName.match(/(?:chq|cheque|ref|reference)(?:\s*(?:no|number)?[.:\s-]*|\s+)([a-zA-Z0-9]{4,20})/i);
        if (chqMatch && chqMatch[1]) {
          chequeNo = chqMatch[1].trim();
        }
      }
      const balance = balanceCol !== -1 ? parseAmount(row[balanceCol]) : undefined;

      const snVal = snCol !== -1 ? parseInt(String(row[snCol] || '')) : snCounter;
      const sn = isNaN(snVal) ? snCounter : snVal;
      snCounter++;

      const chqLower = chequeNo.toLowerCase();
      const isCash = chqLower.includes('cash') || partyName.toLowerCase().includes('cash');
      const isCheque = chequeNo !== '' && !isCash && !/ebank|transfer|eft|online|upi|imps|rtgs|neft/i.test(chqLower);

      const rawRow: Record<string, any> = {};
      const maxColsCount = Math.max(rawHeaders.length, row.length);
      for (let idx = 0; idx < maxColsCount; idx++) {
        const h = rawHeaders[idx] || `Column ${idx + 1}`;
        rawRow[h] = row[idx] !== undefined && row[idx] !== null ? row[idx] : '';
      }

      transactions.push({
        id: generateId(),
        sn,
        date: dateStr,
        chequeNo,
        partyName,
        drAmount,
        crAmount,
        amount,
        type,
        balance,
        isCash,
        isCheque,
        isBookmarked: false,
        notes: '',
        tags: [],
        rawRow,
      });
    }

    // Sort transactions by serial number
    const sortedTx = transactions.sort((a, b) => a.sn - b.sn);

    // Try to find chronological bounds if dateFrom/To were not extracted in metadata
    if (sortedTx.length > 0) {
      const dates = sortedTx.map(t => t.date).filter(d => d !== 'Unknown Date');
      if (dates.length > 0) {
        dates.sort();
        if (!dateFrom) dateFrom = dates[0];
        if (!dateTo) dateTo = dates[dates.length - 1];
      }
    }

    // Robust balance calculation
    let openingBalance = explicitOpeningBalance;
    let closingBalance: number | undefined = undefined;

    if (sortedTx.length > 0) {
      const firstTx = sortedTx[0];
      const lastTx = sortedTx[sortedTx.length - 1];

      if (lastTx.balance !== undefined) {
        closingBalance = lastTx.balance;
      }

      if (openingBalance === undefined && firstTx.balance !== undefined) {
        // Back-calculate the starting balance
        if (firstTx.type === 'credit') {
          openingBalance = firstTx.balance - firstTx.amount;
        } else {
          openingBalance = firstTx.balance + firstTx.amount;
        }
      }
    }

    // Determine statement reconciliation integrity
    let isReconciled = false;
    if (openingBalance !== undefined && closingBalance !== undefined) {
      const totalCredit = sortedTx.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
      const totalDebit = sortedTx.filter(t => t.type === 'debit').reduce((s, t) => s + t.amount, 0);
      isReconciled = Math.abs((openingBalance + totalCredit - totalDebit) - closingBalance) < 0.1;
    }

    return {
      info: {
        accountName,
        accountNo,
        bankName,
        dateFrom: dateFrom ? standardizeDate(dateFrom, detectedDateFormat) : 'N/A',
        dateTo: dateTo ? standardizeDate(dateTo, detectedDateFormat) : 'N/A',
        parsedBy: this.name,
        openingBalance,
        closingBalance,
        isReconciled,
        allHeaders: rawHeaders,
        metadata: extraMetadata,
      },
      transactions: sortedTx,
    };
  }
}

// 1. Prime Bank Parser
export class PrimeBankParser extends BaseBankParser {
  constructor() {
    super('prime_bank', 'Prime Bank', ['Prime Bank', 'PrimeBank']);
  }
}

// 2. NIC Asia Bank Parser
export class NICAsiaParser extends BaseBankParser {
  constructor() {
    super('nic_asia', 'NIC Asia Bank', ['NIC Asia', 'NICAsia']);
  }
}

// 3. Global IME Bank Parser
export class GlobalIMEParser extends BaseBankParser {
  constructor() {
    super('global_ime', 'Global IME Bank', ['Global IME', 'GlobalIME']);
  }
}

// 4. Everest Bank Parser
export class EverestBankParser extends BaseBankParser {
  constructor() {
    super('everest_bank', 'Everest Bank', ['Everest Bank', 'EverestBank']);
  }
}

// 5. Nabil Bank Parser
export class NabilBankParser extends BaseBankParser {
  constructor() {
    super('nabil_bank', 'Nabil Bank', ['Nabil Bank', 'NabilBank']);
  }
}

// 6. Siddhartha Bank Parser
export class SiddharthaBankParser extends BaseBankParser {
  constructor() {
    super('siddhartha_bank', 'Siddhartha Bank', ['Siddhartha Bank', 'SiddharthaBank']);
  }
}

// 7. Rastriya Banijya Bank Parser
export class RastriyaBanijyaParser extends BaseBankParser {
  constructor() {
    super('rbb', 'Rastriya Banijya Bank', ['Rastriya Banijya', 'Banijya Bank', 'RBB']);
  }
}

// 8. Standard Chartered Nepal Parser
export class StandardCharteredNepalParser extends BaseBankParser {
  constructor() {
    super('scb_nepal', 'Standard Chartered Bank Nepal', ['Standard Chartered', 'SCB Nepal', 'SCB']);
  }
}

// 9. Sanima Bank Parser
export class SanimaBankParser extends BaseBankParser {
  constructor() {
    super('sanima_bank', 'Sanima Bank', ['Sanima Bank', 'SanimaBank']);
  }
}

// 10. NMB Bank Parser
export class NMBBankParser extends BaseBankParser {
  constructor() {
    super('nmb_bank', 'NMB Bank', ['NMB Bank', 'NMBBank']);
  }
}

// 10.5. Agricultural Development Bank (Krishi Bikash Bank) Parser
export class AgriculturalDevelopmentBankParser extends BaseBankParser {
  constructor() {
    super('adbl', 'Krishi Bikash Bank', ['Krishi', 'Bikash', 'ADBL', 'Agricultural Development']);
  }
}

// 10.8. Specialized Branch-Main Code Bank Statement Parser
export class BranchMainCodeParser extends BaseBankParser {
  constructor() {
    super('branch_main_code', 'Standard Branch-Main Code Statement', []);
  }

  public override detect(rows: any[][]): boolean {
    let hasBranchCode = false;
    let hasMainCode = false;
    let hasTranDate = false;
    for (const row of rows) {
      if (!row) continue;
      for (const cell of row) {
        if (cell !== null && cell !== undefined) {
          const cellNorm = String(cell).toLowerCase().replace(/[^a-z0-9]/g, '');
          if (cellNorm === 'branchcode') hasBranchCode = true;
          if (cellNorm === 'maincode') hasMainCode = true;
          if (cellNorm === 'trandate') hasTranDate = true;
        }
      }
    }
    return hasBranchCode && hasMainCode && hasTranDate;
  }
}

// 11. Generic/Fallback Parser
export class GenericParser extends BaseBankParser {
  constructor() {
    super('generic', 'Generic Bank Statement', []);
  }
  public override detect(): boolean {
    return true; // Catch-all fallback
  }
}

// Parser Router
export class BankStatementParserRouter {
  private parsers: IBankParser[] = [
    new PrimeBankParser(),
    new NICAsiaParser(),
    new GlobalIMEParser(),
    new EverestBankParser(),
    new NabilBankParser(),
    new SiddharthaBankParser(),
    new RastriyaBanijyaParser(),
    new StandardCharteredNepalParser(),
    new SanimaBankParser(),
    new NMBBankParser(),
    new AgriculturalDevelopmentBankParser(),
    new GenericParser(), // Fallback must be last
  ];

  public parseFile(arrayBuffer: ArrayBuffer): ParsedStatement {
    // 1. Read workbook
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    
    // 2. Convert sheet to raw grid format (array of arrays)
    const rawRows = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1 });

    if (!rawRows || rawRows.length === 0) {
      throw new Error('The uploaded file is empty or could not be read.');
    }

    // 3. Auto-detect suitable parser
    const activeParser = this.parsers.find(p => p.detect(rawRows));
    
    if (!activeParser) {
      throw new Error('No compatible bank statement parser could be found for this file.');
    }

    // 4. Parse the rows using the detected parser
    return activeParser.parse(rawRows);
  }
}

export const parserRouter = new BankStatementParserRouter();
