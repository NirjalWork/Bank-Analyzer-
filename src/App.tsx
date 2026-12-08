/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart3, Layers, Users, Sparkles, MessageSquare, 
  Settings, LogOut, FileSpreadsheet, Check, HelpCircle, 
  Menu, X, Landmark, AlertCircle, Bookmark, RefreshCw, Sparkle, TrendingDown
} from 'lucide-react';
import { ParsedStatement, DashboardSettings, Transaction } from './types';
import { computePartySummaries, computeSmartAnalytics, generateAIInsights, setGlobalPrivacyMode } from './utils/analytics';

// Subcomponents imports
import UploadPage from './components/UploadPage';
import DashboardView from './components/DashboardView';
import TransactionsTable from './components/TransactionsTable';
import PartyAnalytics from './components/PartyAnalytics';
import PartyDetailPage from './components/PartyDetailPage';
import SmartAnalyticsView from './components/SmartAnalyticsView';
import ChatView from './components/ChatView';
import SettingsView from './components/SettingsView';
import ConsolidatedView from './components/ConsolidatedView';
import TopDrainersView from './components/TopDrainersView';
import BankStatementExplorer from './components/BankStatementExplorer';

const DEFAULT_SETTINGS: DashboardSettings = {
  defaultTab: 'dashboard',
  enableAnimations: true,
  compactMode: false,
  saveHistory: true,
  privacyMode: false,
};

export default function App() {
  // Navigation & UI state
  const [parsedData, setParsedData] = useState<ParsedStatement | null>(null);
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [selectedPartyName, setSelectedPartyName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  // Custom Toast notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Load Settings from Local Storage
  const [settings, setSettings] = useState<DashboardSettings>(() => {
    try {
      const stored = localStorage.getItem('bank_analytics_settings');
      return stored ? JSON.parse(stored) : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  // Load Statement Data from Local Storage (if enabled)
  useEffect(() => {
    if (settings.saveHistory) {
      try {
        const stored = localStorage.getItem('bank_analytics_cached_statement');
        if (stored) {
          const parsed = JSON.parse(stored);
          setParsedData(parsed);
          showToast('Loaded previously audited statement from browser cache', 'success');
        }
      } catch {
        // Safe skip
      }
    }
  }, [settings.saveHistory]);

  // Save Settings helper
  const handleUpdateSettings = (newSettings: DashboardSettings) => {
    setSettings(newSettings);
    localStorage.setItem('bank_analytics_settings', JSON.stringify(newSettings));
    showToast('UI Configurations saved successfully', 'success');
  };

  // Save parsed data to cache
  const handleDataParsed = (data: ParsedStatement) => {
    setParsedData(data);
    setCurrentTab('dashboard');
    setSelectedPartyName(null);
    if (settings.saveHistory) {
      localStorage.setItem('bank_analytics_cached_statement', JSON.stringify(data));
    }
    showToast(`Parsed ${data.transactions.length} statement transactions successfully!`, 'success');
  };

  const handleConsolidatedDataSync = (data: ParsedStatement) => {
    setParsedData(data);
    setCurrentTab('dashboard');
    setSelectedPartyName(null);
    if (settings.saveHistory) {
      localStorage.setItem('bank_analytics_cached_statement', JSON.stringify(data));
    }
    showToast(`Consolidated statement with ${data.transactions.length} total transactions compiled and loaded into your dashboard!`, 'success');
  };

  // Toast trigger helper
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'info') => {
    setToast({ message, type });
  };

  // Clear Toast after 4s
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 4000);
      return () => clearTimeout(t);
    }
  }, [toast]);

  // Clear locally cached statement
  const handleClearCache = () => {
    localStorage.removeItem('bank_analytics_cached_statement');
    setParsedData(null);
    setSelectedPartyName(null);
    showToast('Browser local statements cache wiped successfully', 'info');
  };

  // Sync Privacy Mode globally
  useEffect(() => {
    setGlobalPrivacyMode(settings.privacyMode);
  }, [settings.privacyMode]);

  // Keyboard shortcuts event listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ALT + D -> Dashboard
      if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (parsedData) {
          setCurrentTab('dashboard');
          setSelectedPartyName(null);
        }
      }
      // ALT + T -> Transactions Ledger
      if (e.altKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        if (parsedData) {
          setCurrentTab('transactions');
          setSelectedPartyName(null);
        }
      }
      // ALT + P -> Counterparty Registry
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        if (parsedData) {
          setCurrentTab('parties');
          setSelectedPartyName(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [parsedData]);

  // ----------------- MUTATION WORKFLOWS -----------------
  
  // 1. Toggle Bookmark
  const handleToggleBookmark = (id: string) => {
    if (!parsedData) return;
    const updatedTransactions = parsedData.transactions.map(t => {
      if (t.id === id) {
        const nextState = !t.isBookmarked;
        showToast(nextState ? 'Transaction bookmarked' : 'Bookmark removed', 'info');
        return { ...t, isBookmarked: nextState };
      }
      return t;
    });

    const nextData = { ...parsedData, transactions: updatedTransactions };
    setParsedData(nextData);
    if (settings.saveHistory) {
      localStorage.setItem('bank_analytics_cached_statement', JSON.stringify(nextData));
    }
  };

  // 2. Save Notes
  const handleSaveNotes = (id: string, notes: string) => {
    if (!parsedData) return;
    const updatedTransactions = parsedData.transactions.map(t => {
      if (t.id === id) {
        return { ...t, notes };
      }
      return t;
    });

    const nextData = { ...parsedData, transactions: updatedTransactions };
    setParsedData(nextData);
    if (settings.saveHistory) {
      localStorage.setItem('bank_analytics_cached_statement', JSON.stringify(nextData));
    }
    showToast('Audit notes saved', 'success');
  };

  // 3. Add Tag
  const handleAddTag = (id: string, tag: string) => {
    if (!parsedData) return;
    const updatedTransactions = parsedData.transactions.map(t => {
      if (t.id === id) {
        if (!t.tags.includes(tag)) {
          return { ...t, tags: [...t.tags, tag] };
        }
      }
      return t;
    });

    const nextData = { ...parsedData, transactions: updatedTransactions };
    setParsedData(nextData);
    if (settings.saveHistory) {
      localStorage.setItem('bank_analytics_cached_statement', JSON.stringify(nextData));
    }
    showToast(`Assigned tag: ${tag}`, 'success');
  };

  // 4. Remove Tag
  const handleRemoveTag = (id: string, tag: string) => {
    if (!parsedData) return;
    const updatedTransactions = parsedData.transactions.map(t => {
      if (t.id === id) {
        return { ...t, tags: t.tags.filter(tg => tg !== tag) };
      }
      return t;
    });

    const nextData = { ...parsedData, transactions: updatedTransactions };
    setParsedData(nextData);
    if (settings.saveHistory) {
      localStorage.setItem('bank_analytics_cached_statement', JSON.stringify(nextData));
    }
    showToast(`Removed tag: ${tag}`, 'info');
  };

  // ----------------- DERIVED DATA MEMOS -----------------

  // Grouped unique counterparties summary
  const partySummaries = useMemo(() => {
    if (!parsedData) return [];
    return computePartySummaries(parsedData.transactions);
  }, [parsedData]);

  // Statistical & Anomaly Memos
  const smartAnalytics = useMemo(() => {
    if (!parsedData) return null;
    return computeSmartAnalytics(parsedData.transactions, partySummaries);
  }, [parsedData, partySummaries]);

  // Auto Heuristics AI Insights list
  const insights = useMemo(() => {
    if (!parsedData || !smartAnalytics) return [];
    return generateAIInsights(parsedData.info, parsedData.transactions, partySummaries, smartAnalytics);
  }, [parsedData, partySummaries, smartAnalytics]);

  // Retrieve selected counterparty profile for Detail View
  const selectedPartyDetail = useMemo(() => {
    if (!selectedPartyName) return null;
    return partySummaries.find(p => p.partyName === selectedPartyName) || null;
  }, [selectedPartyName, partySummaries]);

  // Reset file/sign-out handler
  const handleCloseFile = () => {
    setParsedData(null);
    setSelectedPartyName(null);
    showToast('Statement session closed', 'info');
  };

  // Dynamic tab router rendering
  const renderTabContent = () => {
    if (currentTab === 'consolidated') {
      return (
        <ConsolidatedView 
          activeStatement={parsedData} 
          onConsolidatedDataSync={handleConsolidatedDataSync} 
        />
      );
    }

    if (currentTab === 'bank-explorer') {
      return (
        <BankStatementExplorer 
          activeStatement={parsedData} 
          onUploadRedirect={() => {
            setCurrentTab('dashboard');
            setSelectedPartyName(null);
          }}
        />
      );
    }

    if (!parsedData) {
      return (
        <UploadPage 
          onDataParsed={handleDataParsed} 
          isLoading={isLoading} 
          setIsLoading={setIsLoading} 
        />
      );
    }

    if (selectedPartyName && selectedPartyDetail) {
      return (
        <PartyDetailPage 
          partySummary={selectedPartyDetail} 
          onBack={() => setSelectedPartyName(null)} 
          onToggleBookmark={handleToggleBookmark}
        />
      );
    }

    switch (currentTab) {
      case 'dashboard':
        return (
          <DashboardView 
            info={parsedData.info}
            transactions={parsedData.transactions}
            partySummaries={partySummaries}
            smart={smartAnalytics!}
            insights={insights}
            onNavigate={(tab) => {
              setCurrentTab(tab);
              setSelectedPartyName(null);
            }}
            onSelectParty={(name) => setSelectedPartyName(name)}
          />
        );
      case 'transactions':
        return (
          <TransactionsTable 
            transactions={parsedData.transactions}
            onToggleBookmark={handleToggleBookmark}
            onSaveNotes={handleSaveNotes}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
            showToast={showToast}
          />
        );
      case 'parties':
        return (
          <PartyAnalytics 
            partySummaries={partySummaries}
            onSelectParty={(name) => setSelectedPartyName(name)}
          />
        );
      case 'drainers':
        return (
          <TopDrainersView 
            partySummaries={partySummaries}
            onSelectParty={(name) => setSelectedPartyName(name)}
          />
        );
      case 'smart':
        return (
          <SmartAnalyticsView 
            smart={smartAnalytics!}
            insights={insights}
            transactions={parsedData.transactions}
            partySummaries={partySummaries}
          />
        );
      case 'chat':
        return (
          <ChatView 
            transactions={parsedData.transactions}
            partySummaries={partySummaries}
            smart={smartAnalytics!}
            onSelectParty={(name) => setSelectedPartyName(name)}
          />
        );
      case 'settings':
        return (
          <SettingsView 
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onClearCache={handleClearCache}
          />
        );
      default:
        return null;
    }
  };

  // Nav Links setup
  const navLinks = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'bank-explorer', label: 'Bank Statement Explorer', icon: Landmark },
    { id: 'consolidated', label: 'Multi-Account Portfolio', icon: FileSpreadsheet },
    { id: 'transactions', label: 'Ledger Ledger', icon: Layers },
    { id: 'parties', label: 'Counterparty Registry', icon: Users },
    { id: 'drainers', label: 'Top Net Receivers', icon: TrendingDown },
    { id: 'smart', label: 'Smart Audit Reports', icon: Sparkles },
    { id: 'chat', label: 'AI Statement Chat', icon: MessageSquare },
    { id: 'settings', label: 'Configurations', icon: Settings },
  ];

  return (
    <div id="main_viewport_container" className="flex h-screen w-full bg-[#0a0a0a] text-[#ededed] font-sans overflow-hidden">
      
      {/* Toast Notification Pop-up Banner */}
      {toast && (
        <div id="floating_toast" className="fixed bottom-5 right-5 z-50 animate-fade-in">
          <div className="flex items-center gap-2.5 px-4 py-3 bg-[#111] border border-blue-500/20 text-[#ccc] rounded-xl shadow-2xl">
            <div className="p-1 rounded-full bg-blue-500/15 text-blue-400">
              <Check className="w-4 h-4" />
            </div>
            <span className="text-xs font-semibold">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Responsive Hamburger Toggle Mobile Header */}
      <header className="md:hidden h-14 w-full bg-[#0d0d0d] border-b border-[#262626] flex items-center justify-between px-4 fixed top-0 left-0 z-40">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 bg-blue-600 rounded-lg flex items-center justify-center font-extrabold text-xs text-white">
            B
          </div>
          <span className="text-xs uppercase font-extrabold text-white tracking-widest font-mono">Vault Ledger</span>
        </div>
        <button 
          id="mobile_hamburger_toggle"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-1.5 rounded-lg border border-[#262626] text-[#888] hover:text-white"
        >
          {isSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Sidebar Navigation */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-60 bg-[#0d0d0d] border-r border-[#262626] flex flex-col justify-between transition-all duration-300 transform
        md:relative md:translate-x-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div>
          {/* Brand Area */}
          <div className="p-6 flex items-center justify-between border-b border-[#181818]">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-extrabold text-white shadow-lg shadow-blue-900/30">
                B
              </div>
              <div>
                <h1 className="text-xs font-bold tracking-wider uppercase text-white font-mono">Vault Ledger</h1>
                <p className="text-[9px] text-[#444] font-mono mt-0.5">FINTECH DASHBOARD</p>
              </div>
            </div>
            <button 
              id="close_sidebar_btn"
              onClick={() => setIsSidebarOpen(false)}
              className="md:hidden text-[#444] hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          
          {/* Navigation Links */}
          <nav className="p-4 space-y-1.5">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = (parsedData || link.id === 'consolidated' || link.id === 'settings' || link.id === 'bank-explorer') && currentTab === link.id && !selectedPartyName;

              return (
                <button
                  key={link.id}
                  id={`nav_link_${link.id}`}
                  disabled={!parsedData && link.id !== 'settings' && link.id !== 'consolidated' && link.id !== 'bank-explorer'}
                  onClick={() => {
                    setCurrentTab(link.id);
                    setSelectedPartyName(null);
                    setIsSidebarOpen(false); // close mobile sidebar
                  }}
                  className={`
                    w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all select-none
                    ${isActive 
                      ? 'bg-blue-600/10 border border-blue-500/20 text-blue-400' 
                      : 'text-[#888] hover:bg-[#151515] hover:text-white border border-transparent'
                    }
                    disabled:opacity-25 disabled:pointer-events-none
                  `}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-400 animate-pulse' : 'text-[#666]'}`} />
                  <span>{link.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Lower Statement Info/Profile panel */}
        <div className="p-4 border-t border-[#181818]">
          {parsedData ? (
            <div className="bg-[#141414] border border-[#222] rounded-xl p-3.5 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 rounded-full blur-2xl pointer-events-none" />
              <p className="text-[9px] uppercase text-[#555] font-extrabold tracking-widest mb-1.5 font-mono">ACTIVE FILE</p>
              <p className="text-xs text-white font-bold truncate">{parsedData.info.accountName}</p>
              <p className="text-[10px] text-[#666] font-mono mt-0.5 truncate">A/C: ****{parsedData.info.accountNo.slice(-4)}</p>
              
              <button
                id="sign_out_btn"
                onClick={handleCloseFile}
                className="mt-3.5 w-full py-1.5 bg-[#1b1b1b] border border-[#262626] hover:border-rose-500/30 hover:text-rose-400 text-[10px] uppercase font-extrabold text-[#777] rounded-lg transition-all flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3 h-3 text-[#555]" />
                Close Statement
              </button>
            </div>
          ) : (
            <div className="bg-[#141414]/40 border border-[#1a1a1a] rounded-xl p-3 text-center">
              <FileSpreadsheet className="w-5 h-5 text-[#333] mx-auto mb-1 animate-pulse" />
              <p className="text-[10px] text-[#555]">No Statement audited. Upload a spreadsheet to trigger analysis.</p>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area Container */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto mt-14 md:mt-0 relative">
        {/* Top App Header */}
        <div className="sticky top-0 z-30 bg-[#0a0a0a]/80 backdrop-blur-md border-b border-[#262626] px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-widest text-[#666] font-mono hidden sm:block">
              {parsedData ? `Workspace: ${parsedData.info.bankName}` : 'Portfolio Workspace'}
            </span>
          </div>
          <div className="flex items-center gap-4">
            {parsedData && (
              <button 
                onClick={() => window.print()}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#161616] border border-[#262626] hover:bg-[#222] hover:text-white rounded-lg text-xs font-semibold text-[#888] transition-colors"
              >
                <RefreshCw className="w-3 h-3" />
                Export PDF
              </button>
            )}
            <div className="h-6 w-[1px] bg-[#262626] hidden sm:block"></div>
            <div className="flex items-center gap-2 cursor-pointer group">
              <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-blue-600 to-purple-600 flex items-center justify-center text-white text-xs font-bold border-2 border-[#111] group-hover:border-blue-500 transition-colors">
                N
              </div>
              <div className="hidden sm:block">
                <p className="text-[10px] font-bold text-white leading-none">Nirjal</p>
                <p className="text-[9px] text-[#666] mt-0.5 leading-none">Pro Plan</p>
              </div>
            </div>
          </div>
        </div>

        {/* Subtle page backdrop glow decoration */}
        <div className="absolute top-0 right-1/4 w-[400px] h-[400px] bg-blue-500/5 rounded-full blur-3xl pointer-events-none z-0" />
        <div className="absolute bottom-1/4 left-1/4 w-[400px] h-[400px] bg-purple-500/5 rounded-full blur-3xl pointer-events-none z-0" />

        {/* Content Wrapper */}
        <div className="p-4 sm:p-6 lg:p-8 relative z-10 flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentTab + (selectedPartyName || '')}
              initial={settings.enableAnimations ? { opacity: 0, y: 10 } : false}
              animate={settings.enableAnimations ? { opacity: 1, y: 0 } : false}
              exit={settings.enableAnimations ? { opacity: 0, y: -10 } : false}
              transition={{ duration: 0.2 }}
              className="h-full flex flex-col"
            >
              {renderTabContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

    </div>
  );
}
