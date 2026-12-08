/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, AlertCircle, HelpCircle, CheckCircle, RefreshCw } from 'lucide-react';
import * as XLSX from 'xlsx';

interface UploadPageProps {
  onDataParsed: (parsedData: any) => void;
  isLoading: boolean;
  setIsLoading: (val: boolean) => void;
}

export default function UploadPage({ onDataParsed, isLoading, setIsLoading }: UploadPageProps) {
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parse Excel file helper
  const handleFileProcess = async (file: File) => {
    setIsLoading(true);
    setError(null);

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const data = e.target?.result as ArrayBuffer;
          // Import parser dynamically to avoid any resolution race condition
          const { parserRouter } = await import('../utils/parser');
          const parsed = parserRouter.parseFile(data);

          if (parsed.transactions.length === 0) {
            throw new Error("No transactions could be parsed. Check that the file matches the expected format.");
          }

          // Trigger success
          setTimeout(() => {
            onDataParsed(parsed);
            setIsLoading(false);
          }, 1200); // Small delay for nice loading animation feel
        } catch (err: any) {
          setError(err.message || 'Failed to parse Excel file.');
          setIsLoading(false);
        }
      };
      reader.onerror = () => {
        setError('Error reading file.');
        setIsLoading(false);
      };
      reader.readAsArrayBuffer(file);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred during upload.');
      setIsLoading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
        handleFileProcess(file);
      } else {
        setError('Unsupported file format. Please upload an Excel (.xlsx or .xls) file.');
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileProcess(e.target.files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  // BONUS: Generate and automatically parse a realistic Sample Statement
  const generateSampleStatement = () => {
    setIsLoading(true);
    setError(null);

    try {
      // 1. Prepare sample grid matching the requested BranchCode-MainCode format exactly
      const sampleRows = [
        ['Enterprise Statement of Account'],
        ['Account Holder :', 'Nirjal Work Pvt. Ltd.'],
        ['A/C No :', '1005-99881155'],
        ['Bank Name :', 'Standard Chartered Bank'],
        ['Statement Period :', 'From 2082-01-01 to 2082-01-31'],
        [], // Empty separator
        ['BranchCode', 'MainCode', 'TranDate', 'ValueDate', 'Desc1', 'Desc2', 'Desc3', 'TranCode', 'DEBITFCY', 'CREDITFCY', 'DEBIT', 'CREDIT', 'Balance'],
        ['001', 'GL-101', '2082-01-01', '2082-01-01', 'OPN/Opening Balance', 'SELF', '', 'OPN', '', '', '', '', 2500000],
        ['001', 'GL-101', '2082-01-02', '2082-01-02', 'EFT-724128/USA EXPORT', 'ALIBABA CLOUD', 'HANGZHOU CO', 'FT', '', 5000, '', 650000, 3150000],
        ['002', 'GL-102', '2082-01-03', '2082-01-03', 'UPI-992185/OFFICE RENT', 'KATHMANDU COMPLEX LLC', 'MAIN STREET', 'TRF', '', '', 120000, '', 3030000],
        ['001', 'GL-101', '2082-01-04', '2082-01-04', 'WIRE-88912/SOFTWARE FEE', 'MICROSOFT CO', 'REDMOND WA', 'NEFT', 1200, '', 156000, '', 2874000],
        ['003', 'GL-101', '2082-01-05', '2082-01-05', 'CHQ-55210/RAW MATERIAL', 'SUNDAR STEEL CO', 'INDUSTRIAL AREA', 'CHQ', '', '', 450000, '', 2424000],
        ['002', 'GL-102', '2082-01-08', '2082-01-08', 'NFT-112049/REMITTANCE IN', 'NUR-EL CORPORATION', 'LONDON UK', 'RTGS', '', 12000, '', 1560000, 3984000],
        ['001', 'GL-101', '2082-01-10', '2082-01-10', 'CASH DEPOSIT', 'SELF', '', 'CSH', '', '', '', 80000, 4064000],
        ['001', 'GL-101', '2082-01-12', '2082-01-12', 'CASH WITHDRAWAL', 'SELF', '', 'CSH', '', '', 25000, '', 4039000],
        ['003', 'GL-102', '2082-01-15', '2082-01-15', 'M-BANKING-99122/SUPPLIES', 'RETAIL MART', 'KATHMANDU', 'TRF', '', '', 15000, '', 4024000],
        ['002', 'GL-101', '2082-01-20', '2082-01-20', 'ONLINE-8812/CONSULTANCY', 'Purna Prasad Chaulagain', '', 'FT', '', '', '', 300000, 4324000],
        ['001', 'GL-101', '2082-01-25', '2082-01-25', 'WIRE-1142/CLOUD INVOICE', 'AMAZON WEB SERVICES', 'SEATTLE WA', 'NEFT', 1500, '', 195000, '', 4129000]
      ];

      // Create Worksheet and Workbook
      const ws = XLSX.utils.aoa_to_sheet(sampleRows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Statement');

      // Generate binary buffer
      const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

      setTimeout(async () => {
        const { parserRouter } = await import('../utils/parser');
        const parsed = parserRouter.parseFile(wbout);
        onDataParsed(parsed);
        setIsLoading(false);
      }, 1200);

    } catch (err: any) {
      setError('Failed to generate sample statement: ' + err.message);
      setIsLoading(false);
    }
  };

  return (
    <div id="upload_page_container" className="flex-1 flex flex-col items-center justify-center p-6 bg-[#0a0a0a] text-[#ededed]">
      <div className="w-full max-w-2xl bg-[#0d0d0d] border border-[#262626] rounded-2xl p-8 shadow-2xl relative overflow-hidden">
        
        {/* Glow Effects */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

        {/* Heading */}
        <div className="text-center mb-8 relative z-10">
          <div className="inline-flex p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400 mb-4 shadow-[0_0_15px_rgba(59,130,246,0.15)]">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-white mb-2">
            Enterprise Statement Analytics
          </h2>
          <p className="text-sm text-[#888] max-w-md mx-auto">
            Securely import your financial statements for AI-driven portfolio reconciliation, forensic audit, and cash-flow insights. Processed securely within your local workspace.
          </p>
        </div>

        {/* Drag & Drop Zone */}
        <div
          id="drop_zone"
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={triggerFileInput}
          className={`relative border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all ${
            dragActive
              ? 'border-blue-500 bg-blue-500/5 shadow-lg shadow-blue-500/5'
              : 'border-[#262626] bg-[#111] hover:border-[#444] hover:bg-[#141414]'
          } ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx, .xls"
            onChange={handleFileChange}
            className="hidden"
          />

          {isLoading ? (
            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="relative">
                <div className="w-12 h-12 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5 text-blue-400 animate-pulse" />
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-white animate-pulse">Scanning bank structure...</p>
                <p className="text-xs text-[#666]">Aligning transaction columns and parsing metadata</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="inline-flex p-3 rounded-full bg-[#1a1a1a] border border-[#262626] text-[#666]">
                <Upload className="w-6 h-6 text-[#888]" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">
                  Drag and drop your spreadsheet here
                </p>
                <p className="text-xs text-[#666] mt-1">
                  or click to browse from your device
                </p>
              </div>
              <div className="inline-block px-3 py-1 bg-[#1a1a1a] border border-[#262626] text-[10px] uppercase font-bold text-[#888] tracking-wider rounded-md">
                Supports .XLSX & .XLS
              </div>
            </div>
          )}
        </div>

        {/* Error Messaging */}
        {error && (
          <div className="mt-4 p-4 bg-rose-950/20 border border-rose-900/40 rounded-xl flex items-start gap-3 text-rose-300">
            <AlertCircle className="w-5 h-5 text-rose-500 flex-shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-semibold">Parsing Failed</p>
              <p className="text-rose-400/80 leading-relaxed">{error}</p>
            </div>
          </div>
        )}

        {/* Footer Guidance */}
        <div className="mt-8 pt-6 border-t border-[#1f1f1f] flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-1.5 text-[#666]">
            <HelpCircle className="w-4 h-4" />
            <span>Need a formatted file to test?</span>
          </div>
          <button
            id="demo_button"
            onClick={generateSampleStatement}
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2 bg-[#1a1a1a] border border-[#262626] hover:border-blue-500/50 hover:bg-[#222] hover:text-blue-400 rounded-lg text-white font-medium transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Generate Demo Statement</span>
          </button>
        </div>

        {/* Column Detection Requirements Box */}
        <div className="mt-6 bg-[#0f0f0f] border border-[#1f1f1f] rounded-xl p-4">
          <h4 className="text-xs font-semibold text-[#888] mb-2 flex items-center gap-1.5 uppercase tracking-wider">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> Auto-Detection Engine Requirements
          </h4>
          <p className="text-[11px] text-[#555] leading-relaxed">
            Our multi-profile parser automatically skips introductory headers and detects rows containing labels like:
          </p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 text-[10px] font-mono text-[#666]">
            <div>• <strong className="text-[#888]">Date:</strong> txndate, valuedate, date</div>
            <div>• <strong className="text-[#888]">Particulars:</strong> narration, party name, details</div>
            <div>• <strong className="text-[#888]">Debit:</strong> dramount, withdraw, dr, debit</div>
            <div>• <strong className="text-[#888]">Credit:</strong> cramount, deposit, cr, credit</div>
          </div>
        </div>

      </div>
    </div>
  );
}
