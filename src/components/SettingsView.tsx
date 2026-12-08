/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  Settings, Save, Eye, Command, Zap, Layers, RefreshCw, 
  BookOpen, Keyboard, ShieldCheck 
} from 'lucide-react';
import { DashboardSettings } from '../types';

interface SettingsViewProps {
  settings: DashboardSettings;
  onUpdateSettings: (s: DashboardSettings) => void;
  onClearCache: () => void;
}

export default function SettingsView({
  settings,
  onUpdateSettings,
  onClearCache,
}: SettingsViewProps) {

  const toggleAnimations = () => {
    onUpdateSettings({ ...settings, enableAnimations: !settings.enableAnimations });
  };

  const toggleCompact = () => {
    onUpdateSettings({ ...settings, compactMode: !settings.compactMode });
  };

  const toggleHistory = () => {
    onUpdateSettings({ ...settings, saveHistory: !settings.saveHistory });
  };

  const togglePrivacyMode = () => {
    onUpdateSettings({ ...settings, privacyMode: !settings.privacyMode });
  };

  return (
    <div id="settings_view_container" className="space-y-6 max-w-3xl">
      
      {/* Settings Card */}
      <div className="bg-[#111] border border-[#262626] rounded-xl p-6">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
          <Settings className="w-4 h-4 text-blue-400" /> UI Configurations
        </h3>

        <div className="space-y-4 text-xs">
          
          {/* Privacy mode toggle */}
          <div className="flex items-center justify-between p-3.5 bg-[#161616] border border-[#262626] rounded-xl">
            <div>
              <p className="font-bold text-white">Privacy Mode</p>
              <p className="text-[10px] text-[#555] mt-0.5">Hide and obscure financial amounts from view.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.privacyMode}
              onChange={togglePrivacyMode}
              className="w-4 h-4 rounded bg-[#111] border-[#262626] text-blue-500 cursor-pointer"
            />
          </div>

          {/* Compact mode toggle */}
          <div className="flex items-center justify-between p-3.5 bg-[#161616] border border-[#262626] rounded-xl">
            <div>
              <p className="font-bold text-white">Dense Compact Layout</p>
              <p className="text-[10px] text-[#555] mt-0.5">Reduce padding grids to maximize viewable ledger lines simultaneously.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.compactMode}
              onChange={toggleCompact}
              className="w-4 h-4 rounded bg-[#111] border-[#262626] text-blue-500 cursor-pointer"
            />
          </div>

          {/* Smooth animation toggle */}
          <div className="flex items-center justify-between p-3.5 bg-[#161616] border border-[#262626] rounded-xl">
            <div>
              <p className="font-bold text-white">Smooth Transitions & Motion Effects</p>
              <p className="text-[10px] text-[#555] mt-0.5">Toggle transitions and micro-animations to improve low-spec CPU rendering speeds.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.enableAnimations}
              onChange={toggleAnimations}
              className="w-4 h-4 rounded bg-[#111] border-[#262626] text-blue-500 cursor-pointer"
            />
          </div>

          {/* Remember history toggle */}
          <div className="flex items-center justify-between p-3.5 bg-[#161616] border border-[#262626] rounded-xl">
            <div>
              <p className="font-bold text-white">Cache and Remember Uploaded Statement</p>
              <p className="text-[10px] text-[#555] mt-0.5">Persist parsed bank records securely across browser refreshes.</p>
            </div>
            <input
              type="checkbox"
              checked={settings.saveHistory}
              onChange={toggleHistory}
              className="w-4 h-4 rounded bg-[#111] border-[#262626] text-blue-500 cursor-pointer"
            />
          </div>

        </div>
      </div>

      {/* Shortcuts Manual */}
      <div className="bg-[#111] border border-[#262626] rounded-xl p-6">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
          <Keyboard className="w-4 h-4 text-purple-400" /> Auditor Keyboard Shortcuts
        </h3>

        <div className="grid grid-cols-2 gap-4 text-xs font-mono text-[#888]">
          <div className="flex justify-between items-center p-2.5 bg-[#161616] border border-[#222] rounded-lg">
            <span className="font-sans text-[#ccc]">Focus Ledger Search</span>
            <kbd className="px-1.5 py-0.5 bg-[#222] border border-[#333] text-white rounded text-[10px]">Ctrl + F</kbd>
          </div>
          <div className="flex justify-between items-center p-2.5 bg-[#161616] border border-[#222] rounded-lg">
            <span className="font-sans text-[#ccc]">Trigger Print View</span>
            <kbd className="px-1.5 py-0.5 bg-[#222] border border-[#333] text-white rounded text-[10px]">Ctrl + P</kbd>
          </div>
          <div className="flex justify-between items-center p-2.5 bg-[#161616] border border-[#222] rounded-lg">
            <span className="font-sans text-[#ccc]">Go to Dashboard</span>
            <kbd className="px-1.5 py-0.5 bg-[#222] border border-[#333] text-white rounded text-[10px]">Alt + D</kbd>
          </div>
          <div className="flex justify-between items-center p-2.5 bg-[#161616] border border-[#222] rounded-lg">
            <span className="font-sans text-[#ccc]">Go to Ledger Ledger</span>
            <kbd className="px-1.5 py-0.5 bg-[#222] border border-[#333] text-white rounded text-[10px]">Alt + T</kbd>
          </div>
        </div>
      </div>

      {/* Diagnostics and Cache wipe */}
      <div className="bg-rose-950/5 border border-rose-900/25 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-1 flex items-center gap-1.5">
            Wipe Locally Persisted Statements Cache
          </h4>
          <p className="text-[11px] text-[#555] leading-relaxed">Wipes out any cached parsed statement matrices from your local browser cache to preserve absolute data confidentiality.</p>
        </div>
        <button
          id="wipe_cache_btn"
          onClick={onClearCache}
          className="px-3.5 py-2 bg-rose-500 hover:bg-rose-600 border border-transparent text-white rounded-lg text-xs font-bold transition-all self-start"
        >
          Wipe Cache Data
        </button>
      </div>

    </div>
  );
}
