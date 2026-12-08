/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  Filter, Search, Calendar, Tag, Layers, Bookmark, Check, X, SlidersHorizontal 
} from 'lucide-react';
import { Transaction } from '../types';
import { getTransactionCategory, TRANSACTION_CATEGORIES, formatCurrency } from '../utils/analytics';

interface FilterSidebarProps {
  transactions: Transaction[];
  allTags: string[];
  onFilterChange: (filtered: Transaction[]) => void;
}

export default function FilterSidebar({
  transactions,
  allTags,
  onFilterChange,
}: FilterSidebarProps) {
  // --- Local Filtering States ---
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [methodFilter, setMethodFilter] = useState<'all' | 'cash' | 'cheque' | 'digital'>('all');
  
  // Date range states
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  
  // Amount states
  const [minAmount, setMinAmount] = useState<number | ''>('');
  const [maxAmount, setMaxAmount] = useState<number | ''>('');
  
  // Multi-select lists (arrays of selected IDs/names)
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  
  const [bookmarkOnly, setBookmarkOnly] = useState(false);

  // Determine actual min and max transaction amounts for slider range calibration
  const { absoluteMin, absoluteMax } = useMemo(() => {
    if (transactions.length === 0) {
      return { absoluteMin: 0, absoluteMax: 100000 };
    }
    const amounts = transactions.map(t => t.amount);
    return {
      absoluteMin: Math.min(...amounts),
      absoluteMax: Math.max(...amounts),
    };
  }, [transactions]);

  // Set default max amount based on statement absolute max when transactions change
  useEffect(() => {
    if (absoluteMax > 0 && maxAmount === '') {
      // We don't force set it so user can type freely, but we use absoluteMax as slider fallback
    }
  }, [absoluteMax]);

  // Handle category checkbox toggles
  const handleToggleCategory = (catId: string) => {
    setSelectedCategories(prev => {
      if (prev.includes(catId)) {
        return prev.filter(id => id !== catId);
      } else {
        return [...prev, catId];
      }
    });
  };

  // Handle tag checkbox toggles
  const handleToggleTag = (tag: string) => {
    setSelectedTags(prev => {
      if (prev.includes(tag)) {
        return prev.filter(t => t !== tag);
      } else {
        return [...prev, tag];
      }
    });
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setMethodFilter('all');
    setStartDate('');
    setEndDate('');
    setMinAmount('');
    setMaxAmount('');
    setSelectedCategories([]);
    setSelectedTags([]);
    setBookmarkOnly(false);
  };

  // Compute category transaction counts dynamically for helper stats
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    TRANSACTION_CATEGORIES.forEach(cat => {
      counts[cat.id] = 0;
    });
    transactions.forEach(t => {
      const cat = getTransactionCategory(t);
      counts[cat.id] = (counts[cat.id] || 0) + 1;
    });
    return counts;
  }, [transactions]);

  // Compute tag counts dynamically for helper stats
  const tagCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    transactions.forEach(t => {
      t.tags.forEach(tag => {
        counts[tag] = (counts[tag] || 0) + 1;
      });
    });
    return counts;
  }, [transactions]);

  // --- REACTIVE FILTER CALCULATION ENGINE ---
  const filteredList = useMemo(() => {
    return transactions.filter(t => {
      // 1. Search Box matching Party, Cheque, Amount, Date, Notes
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const amtStr = String(t.amount);
        const matchesQuery = 
          t.partyName.toLowerCase().includes(query) ||
          t.chequeNo.toLowerCase().includes(query) ||
          t.date.toLowerCase().includes(query) ||
          t.notes.toLowerCase().includes(query) ||
          amtStr.includes(query);

        if (!matchesQuery) return false;
      }

      // 2. Credit/Debit Filter
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;

      // 3. Payment Method Filter
      if (methodFilter === 'cash' && !t.isCash) return false;
      if (methodFilter === 'cheque' && !t.isCheque) return false;
      if (methodFilter === 'digital' && (t.isCash || t.isCheque)) return false;

      // 4. Amount Range Filter
      if (minAmount !== '' && t.amount < minAmount) return false;
      if (maxAmount !== '' && t.amount > maxAmount) return false;

      // 5. Date Range Filter
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;

      // 6. Bookmarked Only
      if (bookmarkOnly && !t.isBookmarked) return false;

      // 7. Multi-select Categories Filter
      if (selectedCategories.length > 0) {
        const category = getTransactionCategory(t);
        if (!selectedCategories.includes(category.id)) return false;
      }

      // 8. Multi-select Tags Filter
      if (selectedTags.length > 0) {
        const hasMatchingTag = t.tags.some(tag => selectedTags.includes(tag));
        if (!hasMatchingTag) return false;
      }

      return true;
    });
  }, [
    transactions,
    searchQuery,
    typeFilter,
    methodFilter,
    minAmount,
    maxAmount,
    startDate,
    endDate,
    bookmarkOnly,
    selectedCategories,
    selectedTags
  ]);

  // Pass filtered transactions up dynamically whenever the filtered list changes
  useEffect(() => {
    onFilterChange(filteredList);
  }, [filteredList, onFilterChange]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchQuery) count++;
    if (typeFilter !== 'all') count++;
    if (methodFilter !== 'all') count++;
    if (startDate || endDate) count++;
    if (minAmount !== '' || maxAmount !== '') count++;
    if (selectedCategories.length > 0) count++;
    if (selectedTags.length > 0) count++;
    if (bookmarkOnly) count++;
    return count;
  }, [
    searchQuery,
    typeFilter,
    methodFilter,
    startDate,
    endDate,
    minAmount,
    maxAmount,
    selectedCategories,
    selectedTags,
    bookmarkOnly
  ]);

  return (
    <div 
      id="filters_sidebar_panel" 
      className="w-full lg:w-72 bg-[#111] border border-[#262626] rounded-xl p-5 flex flex-col gap-5 self-start overflow-y-auto max-h-[85vh] scrollbar-thin"
    >
      <div className="flex items-center justify-between border-b border-[#1f1f1f] pb-3">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-blue-400" />
          <h4 className="text-xs font-bold text-white tracking-wider uppercase font-sans">
            Ledger Filters
          </h4>
          {activeFiltersCount > 0 && (
            <span className="bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {activeFiltersCount}
            </span>
          )}
        </div>
        {activeFiltersCount > 0 && (
          <button 
            id="reset_filters_sidebar_btn"
            onClick={handleResetFilters}
            className="text-[10px] uppercase font-bold text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1"
          >
            <X className="w-3 h-3" />
            Reset All
          </button>
        )}
      </div>

      {/* 1. Global Search Box */}
      <div className="space-y-1.5">
        <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider flex items-center gap-1">
          <Search className="w-3 h-3" /> Quick Search
        </p>
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[#555]">
            <Search className="w-3.5 h-3.5" />
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search details..."
            className="w-full pl-9 p-2.5 bg-[#161616] border border-[#262626] rounded-lg text-xs font-mono placeholder-[#444] text-white focus:outline-none focus:border-blue-500/50"
          />
        </div>
      </div>

      {/* 2. Bookmark Switch */}
      <div className="flex items-center justify-between p-2.5 bg-[#161616] border border-[#262626] rounded-lg">
        <label className="text-xs text-[#aaa] font-medium cursor-pointer flex items-center gap-1.5" htmlFor="sidebar_bookmark_only">
          <Bookmark className="w-3.5 h-3.5 text-yellow-500/80 fill-yellow-500/20" /> Bookmarks Only
        </label>
        <input
          id="sidebar_bookmark_only"
          type="checkbox"
          checked={bookmarkOnly}
          onChange={(e) => setBookmarkOnly(e.target.checked)}
          className="w-4 h-4 rounded bg-[#111] border-[#262626] text-blue-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
        />
      </div>

      {/* 3. Transaction Credit/Debit Type Filter */}
      <div className="space-y-2">
        <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider">Transaction Type</p>
        <div className="grid grid-cols-3 gap-1 bg-[#161616] p-1 border border-[#262626] rounded-lg text-xs">
          {(['all', 'credit', 'debit'] as const).map((type) => (
            <button
              key={type}
              onClick={() => setTypeFilter(type)}
              className={`py-1 rounded font-medium capitalize transition-all ${
                typeFilter === type ? 'bg-[#222] text-blue-400 font-bold border border-[#333]' : 'text-[#666] hover:text-[#aaa]'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Payment Method Filter */}
      <div className="space-y-2">
        <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider">Payment Method</p>
        <div className="grid grid-cols-2 gap-1 bg-[#161616] p-1 border border-[#262626] rounded-lg text-xs text-center">
          {(['all', 'cash', 'cheque', 'digital'] as const).map((method) => (
            <button
              key={method}
              onClick={() => setMethodFilter(method)}
              className={`py-1.5 rounded font-medium capitalize transition-all text-[11px] ${
                methodFilter === method ? 'bg-[#222] text-blue-400 font-bold border border-[#333]' : 'text-[#666] hover:text-[#aaa]'
              }`}
            >
              {method}
            </button>
          ))}
        </div>
      </div>

      {/* 5. Range-based Date Pickers */}
      <div className="space-y-2">
        <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider flex items-center gap-1">
          <Calendar className="w-3 h-3 text-[#555]" /> Date Range
        </p>
        <div className="space-y-1.5">
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-[#555] text-[10px] font-mono">FROM</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full pl-12 p-2 bg-[#161616] border border-[#262626] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-blue-500/50"
            />
          </div>
          <div className="relative">
            <span className="absolute inset-y-0 left-0 flex items-center pl-2.5 pointer-events-none text-[#555] text-[10px] font-mono">TO</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full pl-12 p-2 bg-[#161616] border border-[#262626] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-blue-500/50"
            />
          </div>
        </div>
      </div>

      {/* 6. Amount Range Numeric Inputs & Sliders */}
      <div className="space-y-3">
        <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider flex items-center gap-1">
          <SlidersHorizontal className="w-3 h-3 text-[#555]" /> Amount Limits (Rs.)
        </p>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <span className="text-[9px] text-[#444] font-mono block">MIN AMOUNT</span>
            <input
              type="number"
              placeholder="0"
              value={minAmount}
              onChange={(e) => setMinAmount(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full p-2 bg-[#161616] border border-[#262626] rounded-lg text-xs font-mono placeholder-[#333] text-white focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <span className="text-[9px] text-[#444] font-mono block">MAX AMOUNT</span>
            <input
              type="number"
              placeholder={Math.ceil(absoluteMax).toString()}
              value={maxAmount}
              onChange={(e) => setMaxAmount(e.target.value === '' ? '' : Number(e.target.value))}
              className="w-full p-2 bg-[#161616] border border-[#262626] rounded-lg text-xs font-mono placeholder-[#333] text-white focus:outline-none"
            />
          </div>
        </div>

        {/* Max Amount Slider */}
        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between items-center text-[10px] font-mono text-[#555]">
            <span>SLIDE TO FILTER MAX</span>
            <span className="text-[#888] font-semibold">
              {maxAmount !== '' ? formatCurrency(Number(maxAmount)) : 'No limit'}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.ceil(absoluteMax)}
            step={Math.ceil(absoluteMax / 100) || 100}
            value={maxAmount !== '' ? Number(maxAmount) : Math.ceil(absoluteMax)}
            onChange={(e) => setMaxAmount(Number(e.target.value))}
            className="w-full h-1 bg-[#1a1a1a] rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          <div className="flex justify-between text-[8px] font-mono text-[#444]">
            <span>Rs. 0</span>
            <span>{formatCurrency(Math.ceil(absoluteMax))}</span>
          </div>
        </div>
      </div>

      {/* 7. Multi-select Categories Grid with Checkboxes */}
      <div className="space-y-2 border-t border-[#1a1a1a] pt-3">
        <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider flex items-center gap-1">
          <Layers className="w-3 h-3 text-[#555]" /> Categories Filter
        </p>
        <div className="space-y-1.5 max-h-48 overflow-y-auto scrollbar-thin pr-1">
          {TRANSACTION_CATEGORIES.map(cat => {
            const isChecked = selectedCategories.includes(cat.id);
            const count = categoryCounts[cat.id] || 0;
            return (
              <div 
                key={cat.id} 
                onClick={() => handleToggleCategory(cat.id)}
                className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer select-none transition-all ${
                  isChecked 
                    ? 'bg-blue-500/5 border-blue-500/20 text-white' 
                    : 'bg-[#141414] border-[#222] text-[#888] hover:bg-[#161616] hover:text-[#bbb]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                    isChecked ? 'border-blue-500 bg-blue-500 text-white' : 'border-[#444] bg-[#111]'
                  }`}>
                    {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </div>
                  <span className="font-sans text-[11px] font-medium leading-none">{cat.name}</span>
                </div>
                {count > 0 && (
                  <span className="text-[10px] font-semibold font-mono text-[#555] bg-[#1a1a1a] px-1.5 py-0.5 rounded">
                    {count}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 8. Multi-select Tags Grid with Checkboxes */}
      <div className="space-y-2 border-t border-[#1a1a1a] pt-3">
        <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider flex items-center gap-1">
          <Tag className="w-3 h-3 text-[#555]" /> Tags Filter
        </p>
        {allTags.length === 0 ? (
          <p className="text-[10px] text-[#444] italic font-sans pl-1">No tags have been assigned yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto scrollbar-thin pr-1">
            {allTags.map(tag => {
              const isChecked = selectedTags.includes(tag);
              const count = tagCounts[tag] || 0;
              return (
                <div 
                  key={tag} 
                  onClick={() => handleToggleTag(tag)}
                  className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer select-none transition-all ${
                    isChecked 
                      ? 'bg-blue-500/5 border-blue-500/20 text-white' 
                      : 'bg-[#141414] border-[#222] text-[#888] hover:bg-[#161616] hover:text-[#bbb]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-all ${
                      isChecked ? 'border-blue-500 bg-blue-500 text-white' : 'border-[#444] bg-[#111]'
                    }`}>
                      {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                    <span className="font-mono text-[11px] leading-none">{tag}</span>
                  </div>
                  {count > 0 && (
                    <span className="text-[10px] font-semibold font-mono text-[#555] bg-[#1a1a1a] px-1.5 py-0.5 rounded">
                      {count}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
