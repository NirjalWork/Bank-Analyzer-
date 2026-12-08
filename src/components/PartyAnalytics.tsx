/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { Search, ArrowUpDown, ChevronRight, User, TrendingUp, TrendingDown, RefreshCw } from 'lucide-react';
import { PartySummary } from '../types';
import { formatCurrency } from '../utils/analytics';

interface PartyAnalyticsProps {
  partySummaries: PartySummary[];
  onSelectParty: (partyName: string) => void;
}

type PartySortField = 'partyName' | 'transactionCount' | 'totalReceived' | 'totalPaid' | 'netFlow';
type SortOrder = 'asc' | 'desc';

export default function PartyAnalytics({ partySummaries, onSelectParty }: PartyAnalyticsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<PartySortField>('transactionCount');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');

  // Filtering counterparties by search
  const filteredParties = useMemo(() => {
    return partySummaries.filter(p => 
      p.partyName.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [partySummaries, searchQuery]);

  // Sorting counterparties
  const sortedParties = useMemo(() => {
    const sorted = [...filteredParties];
    sorted.sort((a, b) => {
      let aVal: any = a[sortField];
      let bVal: any = b[sortField];

      if (sortField === 'partyName') {
        aVal = String(aVal).toLowerCase();
        bVal = String(bVal).toLowerCase();
      } else {
        aVal = Number(aVal || 0);
        bVal = Number(bVal || 0);
      }

      if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    return sorted;
  }, [filteredParties, sortField, sortOrder]);

  const handleSort = (field: PartySortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  // Find most active counterparties summary
  const totalVolumeInward = partySummaries.reduce((sum, p) => sum + p.totalReceived, 0);
  const totalVolumeOutward = partySummaries.reduce((sum, p) => sum + p.totalPaid, 0);

  return (
    <div id="party_analytics_container" className="space-y-6">
      
      {/* Small statistics banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <div className="bg-[#111] border border-[#262626] p-4 rounded-xl flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider mb-1">Total Unique Counterparties</p>
            <p className="text-xl font-bold font-mono text-white">{partySummaries.length}</p>
          </div>
          <div className="p-2 bg-blue-500/10 text-blue-400 rounded-lg">
            <User className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#111] border border-[#262626] p-4 rounded-xl flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider mb-1">Aggregate Credits Volume</p>
            <p className="text-xl font-bold font-mono text-emerald-400">{formatCurrency(totalVolumeInward)}</p>
          </div>
          <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#111] border border-[#262626] p-4 rounded-xl flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase text-[#666] font-bold tracking-wider mb-1">Aggregate Debits Volume</p>
            <p className="text-xl font-bold font-mono text-rose-400">{formatCurrency(totalVolumeOutward)}</p>
          </div>
          <div className="p-2 bg-rose-500/10 text-rose-400 rounded-lg">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>

      </div>

      {/* Main Searchable counterparty table */}
      <div className="bg-[#111] border border-[#262626] rounded-xl flex flex-col overflow-hidden">
        
        <div className="px-6 py-4 border-b border-[#262626] flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0d0d0d]">
          <div>
            <h3 className="text-sm font-bold text-white uppercase tracking-tight">Counterparty Profiles</h3>
            <p className="text-xs text-[#555]">Click a counterparty to open their full ledger statement timeline.</p>
          </div>

          <div className="relative w-full sm:w-64">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-[#555]">
              <Search className="w-3.5 h-3.5" />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search counterparties..."
              className="w-full pl-9 p-2 bg-[#161616] border border-[#262626] rounded-lg text-xs placeholder-[#444] text-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Counterparty Grid */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#0c0c0c] text-[10px] uppercase text-[#555] font-bold tracking-wider border-b border-[#262626] select-none sticky top-0 z-10">
                <th className="px-6 py-3 cursor-pointer hover:text-white" onClick={() => handleSort('partyName')}>
                  <div className="flex items-center gap-1">
                    Party Name {sortField === 'partyName' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-4 py-3 text-center cursor-pointer hover:text-white" onClick={() => handleSort('transactionCount')}>
                  <div className="flex items-center justify-center gap-1">
                    Transactions Count {sortField === 'transactionCount' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => handleSort('totalReceived')}>
                  <div className="flex items-center justify-end gap-1">
                    Total Received (+) {sortField === 'totalReceived' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => handleSort('totalPaid')}>
                  <div className="flex items-center justify-end gap-1">
                    Total Paid (-) {sortField === 'totalPaid' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-4 py-3 text-right cursor-pointer hover:text-white" onClick={() => handleSort('netFlow')}>
                  <div className="flex items-center justify-end gap-1">
                    Net Cash Flow {sortField === 'netFlow' && <ArrowUpDown className="w-3 h-3 text-blue-400" />}
                  </div>
                </th>
                <th className="px-6 py-3 text-center w-24">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181818] font-mono">
              {sortedParties.map((party) => (
                <tr 
                  key={party.partyName}
                  className="hover:bg-[#151515] group transition-colors cursor-pointer"
                  onClick={() => onSelectParty(party.partyName)}
                >
                  <td className="px-6 py-4 font-sans font-medium text-white group-hover:text-blue-400 transition-colors">
                    {party.partyName}
                  </td>
                  <td className="px-4 py-4 text-center font-semibold text-[#888]">
                    {party.transactionCount}
                  </td>
                  <td className="px-4 py-4 text-right text-emerald-400 font-bold">
                    {party.totalReceived > 0 ? formatCurrency(party.totalReceived, '') : '—'}
                  </td>
                  <td className="px-4 py-4 text-right text-rose-400 font-bold">
                    {party.totalPaid > 0 ? formatCurrency(party.totalPaid, '') : '—'}
                  </td>
                  <td className={`px-4 py-4 text-right font-bold ${party.netFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {party.netFlow >= 0 ? '+' : ''}{formatCurrency(party.netFlow, '')}
                  </td>
                  <td className="px-6 py-4 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onSelectParty(party.partyName)}
                      className="px-2.5 py-1.5 bg-[#161616] border border-[#262626] group-hover:border-blue-500/50 group-hover:bg-blue-600 group-hover:text-white transition-all rounded text-[10px] font-bold text-[#888] uppercase flex items-center justify-center gap-1 w-full"
                    >
                      <span>Profile</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  </td>
                </tr>
              ))}

              {sortedParties.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center py-16 text-[#555] font-sans">
                    <div className="max-w-xs mx-auto space-y-2">
                      <User className="w-10 h-10 mx-auto text-[#262626]" />
                      <p className="text-sm font-semibold text-white">No counterparties found</p>
                      <p className="text-xs text-[#555]">Try adjusting your search criteria.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

      </div>

    </div>
  );
}
