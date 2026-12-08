/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, MessageSquare, Bot, User, HelpCircle } from 'lucide-react';
import { Transaction, PartySummary, SmartAnalytics } from '../types';
import { formatCurrency } from '../utils/analytics';

interface ChatViewProps {
  transactions: Transaction[];
  partySummaries: PartySummary[];
  smart: SmartAnalytics;
  onSelectParty: (name: string) => void;
}

interface Message {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  suggestions?: string[];
}

export default function ChatView({
  transactions,
  partySummaries,
  smart,
  onSelectParty,
}: ChatViewProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'msg_welcome',
      sender: 'bot',
      text: "Hello! I am your local AI Financial Assistant. I can answer questions, perform calculations, and find transaction cycles in your bank statement. Ask me anything, or try some suggestions below:",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      suggestions: [
        "What is my Net Cash Flow?",
        "Who is my largest vendor?",
        "What was my largest deposit?",
        "Are there any duplicate transactions?",
        "Show repeated subscription payments"
      ]
    }
  ]);
  const [inputVal, setInputVal] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // Auto scroll to bottom
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // NLP Heuristic Question processing
  const processQuery = (query: string): string => {
    const q = query.toLowerCase();

    // 1. Net Cash Flow
    if (q.includes('net flow') || q.includes('cash flow') || q.includes('balance') || q.includes('net cash')) {
      const credits = transactions.filter(t => t.type === 'credit').reduce((s, t) => s + t.amount, 0);
      const debits = transactions.filter(t => t.type === 'debit').reduce((s, t) => s + t.amount, 0);
      const flow = credits - debits;
      return `Based on your bank statement:\n\n• **Total Credits (Inflow):** ${formatCurrency(credits)}\n• **Total Debits (Outflow):** ${formatCurrency(debits)}\n\nYour **Net Cash Flow** is **${flow >= 0 ? '+' : ''}${formatCurrency(flow)}**.\n\nThis means you retained **${credits > 0 ? ((flow / credits) * 100).toFixed(1) : '0'}%** of all incoming funds.`;
    }

    // 2. Largest Deposit / Credit
    if (q.includes('largest deposit') || q.includes('highest deposit') || q.includes('largest credit') || q.includes('maximum deposit') || q.includes('highest credit')) {
      const deposits = [...transactions].filter(t => t.type === 'credit').sort((a, b) => b.amount - a.amount);
      if (deposits.length === 0) return "No deposits (credits) were recorded in this statement.";
      const top = deposits[0];
      return `Your largest incoming deposit was **${formatCurrency(top.amount)}** received on **${top.date}** from **${top.partyName}** (S.N. #${top.sn}, Ref: ${top.chequeNo || 'None'}).`;
    }

    // 3. Largest Expense / Debit / Payment / Vendor
    if (q.includes('largest debit') || q.includes('highest debit') || q.includes('largest expense') || q.includes('maximum debit') || q.includes('largest payment') || q.includes('largest vendor') || q.includes('highest expense')) {
      const withdrawals = [...transactions].filter(t => t.type === 'debit').sort((a, b) => b.amount - a.amount);
      if (withdrawals.length === 0) return "No debits (withdrawals) were recorded in this statement.";
      const top = withdrawals[0];
      return `Your largest outgoing transaction was **${formatCurrency(top.amount)}** paid on **${top.date}** to **${top.partyName}** (S.N. #${top.sn}, Ref: ${top.chequeNo || 'None'}).`;
    }

    // 4. Counterparty search
    for (const p of partySummaries) {
      if (q.includes(p.partyName.toLowerCase())) {
        return `Here is a summary of transactions involving **${p.partyName}**:\n\n• **Total Transactions:** ${p.transactionCount}\n• **Total Received:** ${formatCurrency(p.totalReceived)}\n• **Total Paid:** ${formatCurrency(p.totalPaid)}\n• **Net Balance Flow:** ${p.netFlow >= 0 ? '+' : ''}${formatCurrency(p.netFlow)}\n• **Average Transaction Size:** ${formatCurrency(p.averageTransaction)}\n• **Latest Activity:** ${p.latestTransaction?.date || 'N/A'}`;
      }
    }

    // 5. Duplicates detector
    if (q.includes('duplicate') || q.includes('double billing') || q.includes('replicat')) {
      if (smart.duplicates.length === 0) {
        return "Splendid! I have run an audit scan and detected **zero duplicate entries** with identical dates, parties, and amounts in this statement.";
      }
      const totalDupes = smart.duplicates.reduce((sum, g) => sum + g.length - 1, 0);
      const list = smart.duplicates.map(g => `• **${g[0].partyName}** on **${g[0].date}** for **${formatCurrency(g[0].amount)}** (${g.length} matches)`).join('\n');
      return `I found **${totalDupes} potential duplicate postings** that might indicate double billing:\n\n${list}\n\nYou should crosscheck these S.N. indices in your ledger file!`;
    }

    // 6. Subscriptions / Repeated loops
    if (q.includes('recurring') || q.includes('repeated') || q.includes('subscription') || q.includes('cycle')) {
      const highFreq = smart.repeatedPayments.filter(rp => rp.count >= 2);
      if (highFreq.length === 0) {
        return "I could not detect any recurrent payment cycles of identical amounts in this statement.";
      }
      const list = highFreq.slice(0, 5).map(rp => `• **${rp.partyName}**: ${rp.count} payments of **${formatCurrency(rp.amount)}**`).join('\n');
      return `Here are the top recurring payment cycles identified in your statement:\n\n${list}\n\nThese look like lease agreements, telecom bills, or payroll operations!`;
    }

    // 7. Outliers
    if (q.includes('outlier') || q.includes('abnormal') || q.includes('deviat')) {
      if (smart.outliers.length === 0) {
        return "No high-variance statistical outlier transactions were detected. Your payment sizes are relatively consistent.";
      }
      const list = smart.outliers.slice(0, 5).map(o => `• **${o.partyName}**: **${formatCurrency(o.amount)}** on **${o.date}**`).join('\n');
      return `I detected **${smart.outliers.length} transaction outliers** that are exceptionally higher than your median size of ${formatCurrency(smart.medianTransaction)}:\n\n${list}\n\nReview these to ensure no unauthorized capital transfers occurred.`;
    }

    // 8. General fallbacks
    return "I couldn't match a precise formula for that query. You can ask me about:\n\n• **'What is my net cash flow?'**\n• **'What was my largest deposit?'**\n• **'Are there any duplicates?'**\n• **'What is my largest expense?'**\n• **'Show repeated payments'**";
  };

  const handleSend = (text: string) => {
    if (!text.trim()) return;

    const userMsg: Message = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputVal('');

    // Generate response
    setTimeout(() => {
      const botReply = processQuery(text);
      const botMsg: Message = {
        id: `bot_${Date.now()}`,
        sender: 'bot',
        text: botReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, botMsg]);
    }, 600);
  };

  return (
    <div id="ai_chat_view_container" className="flex flex-col h-[520px] bg-[#111] border border-[#262626] rounded-xl overflow-hidden">
      
      {/* Chat header */}
      <div className="px-5 py-4 border-b border-[#262626] bg-[#0d0d0d] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">AI Financial Analyst</h3>
            <p className="text-[10px] text-[#555]">Offline privacy-safe natural language audit engine</p>
          </div>
        </div>
        <span className="text-[10px] text-emerald-500 font-bold px-2 py-0.5 bg-emerald-500/10 rounded font-mono">● Active</span>
      </div>

      {/* Messages list */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((m) => (
          <div key={m.id} className={`flex gap-3 max-w-[85%] ${m.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
            
            {/* Avatar icon */}
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 border ${
              m.sender === 'user' ? 'bg-[#1a1a1a] border-[#333] text-[#aaa]' : 'bg-purple-950/20 border-purple-500/20 text-purple-400'
            }`}>
              {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>

            {/* Bubble */}
            <div className="space-y-2">
              <div className={`p-3 rounded-xl text-xs leading-relaxed ${
                m.sender === 'user' 
                  ? 'bg-blue-600 text-white rounded-tr-none' 
                  : 'bg-[#161616] border border-[#262626] text-[#ccc] rounded-tl-none whitespace-pre-wrap'
              }`}>
                {m.text}
              </div>

              {/* Timestamp */}
              <p className={`text-[9px] text-[#555] font-mono ${m.sender === 'user' ? 'text-right' : ''}`}>
                {m.timestamp}
              </p>

              {/* Suggestions chips */}
              {m.suggestions && m.suggestions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.suggestions.map((sug, sIdx) => (
                    <button
                      key={sIdx}
                      onClick={() => handleSend(sug)}
                      className="px-2.5 py-1.5 bg-[#1a1a1a] border border-[#262626] hover:border-purple-500/40 hover:text-purple-400 rounded-full text-[10px] text-[#888] font-medium transition-all"
                    >
                      {sug}
                    </button>
                  ))}
                </div>
              )}
            </div>

          </div>
        ))}
        <div ref={chatBottomRef} />
      </div>

      {/* Input Form footer */}
      <form 
        onSubmit={(e) => {
          e.preventDefault();
          handleSend(inputVal);
        }}
        className="px-4 py-3 border-t border-[#262626] bg-[#0d0d0d] flex gap-2"
      >
        <input
          type="text"
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          placeholder="Ask AI Analyst, e.g., 'What is my largest debit?'..."
          className="flex-1 bg-[#161616] border border-[#262626] rounded-lg p-2 text-xs placeholder-[#444] text-white focus:outline-none focus:border-purple-500 font-sans"
        />
        <button
          type="submit"
          disabled={!inputVal.trim()}
          className="p-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 rounded-lg text-white transition-all flex items-center justify-center"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
}
