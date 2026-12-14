import React from 'react';
import { AlertTriangle, CheckCircle2, FileSpreadsheet, X } from 'lucide-react';

export interface SheetConfirmConfig {
  title: string;
  description: string;
  details?: string[];
  confirmLabel?: string;
  variant?: 'primary' | 'amber' | 'danger';
  onConfirm: () => Promise<void> | void;
}

interface SheetConfirmModalProps {
  config: SheetConfirmConfig | null;
  isProcessing?: boolean;
  onCancel: () => void;
}

export const SheetConfirmModal: React.FC<SheetConfirmModalProps> = ({
  config,
  isProcessing = false,
  onCancel,
}) => {
  if (!config) return null;

  const variant = config.variant || 'primary';
  const headerStyles =
    variant === 'danger'
      ? 'bg-rose-50 border-rose-200 text-rose-800'
      : variant === 'amber'
        ? 'bg-amber-50 border-amber-200 text-amber-800'
        : 'bg-emerald-50 border-emerald-200 text-emerald-800';

  const iconBgStyles =
    variant === 'danger'
      ? 'bg-rose-100 text-rose-600'
      : variant === 'amber'
        ? 'bg-amber-100 text-amber-600'
        : 'bg-emerald-100 text-emerald-600';

  const btnStyles =
    variant === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700'
      : variant === 'amber'
        ? 'bg-amber-600 hover:bg-amber-700'
        : 'bg-emerald-600 hover:bg-emerald-700';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className={`flex items-center justify-between px-5 py-4 border-b ${headerStyles}`}>
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${iconBgStyles}`}>
              {variant === 'danger' || variant === 'amber' ? (
                <AlertTriangle className="w-5 h-5" />
              ) : (
                <FileSpreadsheet className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">{config.title}</h3>
              <p className="text-[11px] font-semibold opacity-80">
                ยืนยันการอัปเดตข้อมูลใน Google Sheets
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className="text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-white/60 transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed">
            {config.description}
          </p>

          {config.details && config.details.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 space-y-1">
              {config.details.map((line, idx) => (
                <div key={idx} className="break-words">
                  • {line}
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onCancel}
              disabled={isProcessing}
              className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              onClick={config.onConfirm}
              disabled={isProcessing}
              className={`px-5 py-2 text-xs font-bold text-white rounded-xl transition-colors shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${btnStyles}`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isProcessing ? 'กำลังบันทึก...' : config.confirmLabel || 'ยืนยันอัปเดต'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
