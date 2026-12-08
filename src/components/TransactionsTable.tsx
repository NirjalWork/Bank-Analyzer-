/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { 
  Search, ArrowUpDown, Bookmark, BookmarkCheck, FileSpreadsheet, Download, 
  X, Filter, Calendar, Tag, ChevronLeft, ChevronRight, Edit3, Trash2, Check,
  Layers
} from 'lucide-react';
import { Transaction } from '../types';
import { formatCurrency, getTransactionCategory, TRANSACTION_CATEGORIES } from '../utils/analytics';
import FilterSidebar from './FilterSidebar';

interface TransactionsTableProps {
  transactions: Transaction[];
  onToggleBookmark: (id: string) => void;
  onSaveNotes: (id: string, notes: string) => void;
  onAddTag: (id: string, tag: string) => void;
  onRemoveTag: (id: string, tag: string) => void;
  showToast?: (msg: string, type?: 'success'|'info'|'error') => void;
}

type SortField = 'date' | 'partyName' | 'chequeNo' | 'amount' | 'type';
type SortOrder = 'asc' | 'desc';

export default function TransactionsTable({
  transactions,
  onToggleBookmark,
  onSaveNotes,
  onAddTag,
  onRemoveTag,
  showToast,
}: TransactionsTableProps) {
  // Sorting State
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Selected Transaction for Details Drawer
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [notesEditValue, setNotesEditValue] = useState('');
  const [newTagInput, setNewTagInput] = useState('');

  // Extract all unique tags currently present
  const allTags = useMemo(() => {
    const tags = new Set<string>();
    transactions.forEach(t => t.tags.forEach(tag => tags.add(tag)));
    return Array.from(tags).sort();
  }, [transactions]);

  // Active filtered transactions populated dynamically by the new FilterSidebar
  const [filteredTransactions, setFilteredTransactions] = useState<Transaction[]>(transactions);

  // Sync state if full transactions prop changes or is loaded
  React.useEffect(() => {
    setFilteredTransactions(transactions);
  }, [transactions]);

  // Handle column sorting toggle
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
    setCurrentPage(1);
  };

  // 2. Sorting Logic
  const sortedTransactions = useMemo(() => {
    const sorted = [...filteredTransactions];
    sorted.sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];

      // Standardize values for sorting
      if (sortField === 'amount') {
        aVal = a.amount;
        bVal = b.amount;
      } else if (sortField === 'date') {
        aVal = a.date;
        bVal = b.date;
      } else {
        aVal = String(aVal || '').toLowerCase();
        bVal = String(bVal || '').toLowerCase();
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [filteredTransactions, sortField, sortOrder]);

  // 3. Pagination calculation
  const totalPages = Math.ceil(sortedTransactions.length / pageSize) || 1;
  const paginatedTransactions = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return sortedTransactions.slice(startIndex, startIndex + pageSize);
  }, [sortedTransactions, currentPage, pageSize]);

  // Reset pagination on filter change
  React.useEffect(() => {
    setCurrentPage(1);
  }, [filteredTransactions]);

  // CSV Exporter
  const exportCSV = () => {
    const headers = ['S.N.', 'Date', 'Cheque No', 'Party Name', 'Debit (Dr)', 'Credit (Cr)', 'Notes', 'Tags'];
    const rows = filteredTransactions.map(t => [
      t.sn,
      t.date,
      t.chequeNo,
      t.partyName,
      t.drAmount || '',
      t.crAmount || '',
      t.notes.replace(/"/g, '""'),
      t.tags.join(', ')
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${val}"`).join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "bank_statement_transactions.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    if (showToast) {
      showToast('Ledger successfully exported to CSV', 'success');
    }
  };

  // Open Drawer Setup
  const openDrawer = (tx: Transaction) => {
    setSelectedTx(tx);
    setNotesEditValue(tx.notes);
    setNewTagInput('');
  };

  const handleSaveNotes = () => {
    if (selectedTx) {
      onSaveNotes(selectedTx.id, notesEditValue);
      // Update local reference in drawer
      setSelectedTx({ ...selectedTx, notes: notesEditValue });
    }
  };

  const handleAddTag = (e: React.FormEvent) => {
    e.preventDefault();
    const tag = newTagInput.trim();
    if (selectedTx && tag && !selectedTx.tags.includes(tag)) {
      onAddTag(selectedTx.id, tag);
      // Update local reference in drawer
      const updatedTags = [...selectedTx.tags, tag];
      setSelectedTx({ ...selectedTx, tags: updatedTags });
      setNewTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    if (selectedTx) {
      onRemoveTag(selectedTx.id, tag);
      const updatedTags = selectedTx.tags.filter(t => t !== tag);
      setSelectedTx({ ...selectedTx, tags: updatedTags });
    }
  };

  return (
    <div id="transactions_table_container" className="flex flex-col lg:flex-row gap-6">
      
      {/* Filters Sidebar */}
      <FilterSidebar
        transactions={transactions}
        allTags={allTags}
        onFilterChange={setFilteredTransactions}
      />

      {/* Main Transactions List Table Area */}
      <div className="flex-1 bg-[#111] border border-[#262626] rounded-xl flex flex-col overflow-hidden min-h-[500px]">
        
        {/* Table Header Action Bar */}
        <div className="px-6 py-4 border-b border-[#262626] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0d0d0d]">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-tight">Statement Ledger</h3>
            <p className="text-xs text-[#555] font-mono mt-0.5">Found {filteredTransactions.length} of {transactions.length} records</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              id="export_csv_btn"
              onClick={exportCSV}
              className="px-3 py-2 bg-[#161616] border border-[#262626] hover:border-blue-500/30 hover:text-white rounded-lg text-xs font-semibold text-[#888] flex items-center gap-1.5 transition-all"
            >
              <Download className="w-3.5 h-3.5 text-[#666]" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Ledger Grid */}
        <div className="flex-1 overflow-x-auto min-h-[300px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0c0c0c] text-[10px] uppercase text-[#555] font-bold tracking-wider border-b border-[#262626] select-none sticky top-0 z-10">
                <th className="px-4 py-3 w-10 text-center">S.N.</th>
                <th className="px-4 py-3 cursor-pointer hover:text-white" onClick={() => handleSort('date')}>
                  <div className="flex items-center gap-1">
                    Date {sortField === 'date' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-6 py-3 cursor-pointer hover:text-white" onClick={() => handleSort('partyName')}>
                  <div className="flex items-center gap-1">
                    Party Name {sortField === 'partyName' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-4 py-3 cursor-pointer hover:text-white" onClick={() => handleSort('chequeNo')}>
                  <div className="flex items-center gap-1">
                    Chq/Ref No {sortField === 'chequeNo' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => handleSort('amount')}>
                  <div className="flex items-center justify-end gap-1">
                    Amount (Rs.) {sortField === 'amount' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-4 py-3 text-center w-16">Dr/Cr</th>
                <th className="px-4 py-3 text-center w-12">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181818] font-mono">
              {paginatedTransactions.map((t) => {
                const category = getTransactionCategory(t);
                return (
                  <tr 
                    key={t.id}
                    className={`hover:bg-[#151515] group transition-colors cursor-pointer ${t.isBookmarked ? 'bg-yellow-500/5' : ''}`}
                    onClick={() => openDrawer(t)}
                  >
                    <td className="px-4 py-3.5 text-center text-[#555] font-semibold">{t.sn}</td>
                    <td className="px-4 py-3.5 text-[#888] font-semibold">{t.date}</td>
                    <td className="px-6 py-3.5 font-sans truncate max-w-xs">
                      <div className="font-medium text-white group-hover:text-blue-400 transition-colors">{t.partyName}</div>
                      <div className="mt-1 flex flex-wrap gap-1 items-center">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold border ${category.color}`}>
                          {category.name}
                        </span>
                        {t.tags.slice(0, 2).map(tag => (
                          <span key={tag} className="px-1.5 py-0.5 rounded text-[9px] font-medium bg-blue-500/5 text-blue-400 border border-blue-500/10">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[#666] font-mono truncate max-w-[120px]">{t.chequeNo || '—'}</td>
                    <td className={`px-4 py-3.5 text-right font-bold ${t.type === 'credit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {formatCurrency(t.amount, '')}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                        t.type === 'credit' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                      }`}>
                        {t.type === 'credit' ? 'CR' : 'DR'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => onToggleBookmark(t.id)}
                        className={`p-1 rounded hover:bg-[#222] ${t.isBookmarked ? 'text-yellow-400' : 'text-[#444] hover:text-[#888]'}`}
                      >
                        <Bookmark className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {paginatedTransactions.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center py-16 text-[#555] font-sans">
                    <div className="max-w-xs mx-auto space-y-2">
                      <FileSpreadsheet className="w-10 h-10 mx-auto text-[#262626]" />
                      <p className="text-sm font-semibold text-white">No transactions found</p>
                      <p className="text-xs text-[#555]">Try relaxing your filtering parameters or clearing the search query.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Toolbar Footer */}
        <div className="px-6 py-4 border-t border-[#262626] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0d0d0d] text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#555]">Rows per page:</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="bg-[#161616] border border-[#262626] rounded px-2 py-1 text-white focus:outline-none"
            >
              {[10, 25, 50, 100].map(size => (
                <option key={size} value={size}>{size}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-4 text-[#888]">
            <span className="font-mono">
              Page <strong className="text-white">{currentPage}</strong> of <strong className="text-white">{totalPages}</strong>
            </span>
            <div className="flex gap-1">
              <button
                id="prev_page_btn"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                className="p-1.5 bg-[#161616] border border-[#262626] rounded hover:border-[#444] disabled:opacity-30 disabled:pointer-events-none text-white"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                id="next_page_btn"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                className="p-1.5 bg-[#161616] border border-[#262626] rounded hover:border-[#444] disabled:opacity-30 disabled:pointer-events-none text-white"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Slide-out Transaction Details Drawer Panel */}
      {selectedTx && (
        <div className="fixed inset-0 bg-black/60 z-50 flex justify-end animate-fade-in">
          <div 
            onClick={() => setSelectedTx(null)}
            className="absolute inset-0"
          />
          <div className="w-full max-w-md bg-[#0d0d0d] border-l border-[#262626] h-full p-6 relative flex flex-col justify-between shadow-2xl z-10">
            <div>
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-[#262626]">
                <div>
                  <span className="text-[10px] uppercase text-[#666] font-mono font-bold">Transaction Ledger Details</span>
                  <h4 className="text-sm font-bold text-white mt-1">S.N. #{selectedTx.sn}</h4>
                </div>
                <button 
                  onClick={() => setSelectedTx(null)}
                  className="p-1.5 rounded-full hover:bg-[#1a1a1a] text-[#555] hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Core Information Cards */}
              <div className="space-y-5">
                
                <div>
                  <span className="text-[9px] uppercase text-[#555] font-bold block mb-1">Party Name / Counterparty</span>
                  <p className="text-sm font-bold text-white font-sans">{selectedTx.partyName}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-[9px] uppercase text-[#555] font-bold block mb-1">Transaction Date</span>
                    <p className="text-xs font-mono font-bold text-[#aaa]">{selectedTx.date}</p>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase text-[#555] font-bold block mb-1">Chq / Reference No</span>
                    <p className="text-xs font-mono font-bold text-[#aaa]">{selectedTx.chequeNo || 'None'}</p>
                  </div>
                </div>

                <div className="p-4 bg-[#141414] border border-[#222] rounded-xl text-center">
                  <span className="text-[9px] uppercase text-[#555] font-bold block mb-1">Active Amount</span>
                  <p className={`text-xl font-bold font-mono ${selectedTx.type === 'credit' ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {selectedTx.type === 'credit' ? '+' : '-'}{formatCurrency(selectedTx.amount)}
                  </p>
                  <div className="flex justify-center gap-1.5 mt-2 flex-wrap">
                    <span className={`inline-block px-2 py-0.5 rounded text-[9px] uppercase font-bold font-sans ${
                      selectedTx.type === 'credit' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                    }`}>
                      {selectedTx.type === 'credit' ? 'Inward Deposit (Credit)' : 'Outward Withdrawal (Debit)'}
                    </span>
                    <span className={`inline-block px-2 py-0.5 rounded text-[9px] uppercase font-bold font-sans border ${getTransactionCategory(selectedTx).color}`}>
                      {getTransactionCategory(selectedTx).name}
                    </span>
                  </div>
                </div>

                {/* Raw Columns from Excel */}
                {selectedTx.rawRow && Object.keys(selectedTx.rawRow).length > 0 && (
                  <div>
                    <span className="text-[9px] uppercase text-[#555] font-bold block mb-1.5">Original Spreadsheet Columns</span>
                    <div className="bg-[#141414] border border-[#222] rounded-xl p-3 font-mono text-[10px] max-h-52 overflow-y-auto space-y-1.5">
                      {Object.entries(selectedTx.rawRow).map(([key, value]) => {
                        if (value === null || value === undefined || value === '') return null;
                        return (
                          <div key={key} className="flex justify-between gap-4 border-b border-[#1f1f1f] pb-1 last:border-0 last:pb-0">
                            <span className="text-[#666] truncate pr-2 font-semibold" title={key}>{key}</span>
                            <span className="text-[#bbb] text-right break-all">{String(value)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Tags Management */}
                <div>
                  <span className="text-[9px] uppercase text-[#555] font-bold block mb-1.5">Assigned Tags</span>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {selectedTx.tags.map(tag => (
                      <span 
                        key={tag} 
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded-full text-[10px] text-blue-400 font-semibold"
                      >
                        {tag}
                        <button onClick={() => handleRemoveTag(tag)} className="hover:text-white">
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                    {selectedTx.tags.length === 0 && (
                      <span className="text-[11px] text-[#444] italic">No tags associated with this record.</span>
                    )}
                  </div>
                  <form onSubmit={handleAddTag} className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add tag (e.g., Salary, Vendor)"
                      value={newTagInput}
                      onChange={(e) => setNewTagInput(e.target.value)}
                      className="flex-1 bg-[#161616] border border-[#262626] rounded p-1.5 text-xs text-white focus:outline-none"
                    />
                    <button 
                      type="submit" 
                      className="px-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-semibold"
                    >
                      Add
                    </button>
                  </form>
                </div>

                {/* Notes Management */}
                <div>
                  <span className="text-[9px] uppercase text-[#555] font-bold block mb-1.5">Internal Audit Notes</span>
                  <textarea
                    rows={3}
                    placeholder="Add descriptive notes or reference tags for reconciliation, e.g., 'Invoice #402 paid on delivery'"
                    value={notesEditValue}
                    onChange={(e) => setNotesEditValue(e.target.value)}
                    className="w-full bg-[#161616] border border-[#262626] rounded p-2 text-xs font-sans text-[#ccc] focus:outline-none focus:border-blue-500"
                  />
                  <button
                    onClick={handleSaveNotes}
                    className="mt-1.5 px-3 py-1.5 bg-[#222] hover:bg-blue-600 border border-[#333] hover:border-transparent text-white rounded text-[11px] font-semibold transition-all flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" />
                    Save Audit Note
                  </button>
                </div>

              </div>
            </div>

            <div className="pt-4 border-t border-[#262626] flex items-center justify-between text-xs text-[#555]">
              <span>Audit ID: {selectedTx.id}</span>
              <button
                onClick={() => {
                  onToggleBookmark(selectedTx.id);
                  setSelectedTx({ ...selectedTx, isBookmarked: !selectedTx.isBookmarked });
                }}
                className={`flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#262626] font-semibold transition-all ${
                  selectedTx.isBookmarked 
                    ? 'bg-yellow-500/15 border-yellow-500/30 text-yellow-400' 
                    : 'bg-[#161616] text-[#888] hover:text-white'
                }`}
              >
                <Bookmark className="w-3 h-3 fill-current" />
                <span>{selectedTx.isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
