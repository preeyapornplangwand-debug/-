import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        let bg = 'bg-[#1A1A1A] text-white border-[#1A1A1A]';
        let Icon = Info;
        let iconColor = 'text-white/70';

        if (toast.type === 'success') {
          bg = 'bg-[#1A1A1A] text-white border-green-700';
          Icon = CheckCircle2;
          iconColor = 'text-green-400';
        } else if (toast.type === 'error' || toast.type === 'warning') {
          bg = 'bg-[#1A1A1A] text-white border-red-700';
          Icon = AlertCircle;
          iconColor = 'text-red-400';
        }

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto p-4 shadow-2xl border flex items-start gap-3 transition-all ${bg}`}
          >
            <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
            <div className="flex-1 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-wider">{toast.title}</div>
              {toast.message && <div className="mt-1 text-xs text-white/80 font-normal">{toast.message}</div>}
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="text-white/50 hover:text-white p-1 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
