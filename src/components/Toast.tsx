import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-20 right-4 z-[100] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:bottom-5">
      {toasts.map((t) => {
        const styles =
          t.type === 'success'
            ? 'bg-[#08241d]/95 border-emerald-400/50 text-emerald-100'
            : t.type === 'error'
            ? 'bg-[#2a0f18]/95 border-rose-400/50 text-rose-100'
            : 'bg-[#0a2236]/95 border-cyan-400/50 text-cyan-100';
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error'
            ? AlertCircle
            : Info;
        const iconColor =
          t.type === 'success'
            ? 'text-emerald-400'
            : t.type === 'error'
            ? 'text-rose-400'
            : 'text-cyan-400';

        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 p-3.5 rounded-xl border backdrop-blur-xl shadow-2xl text-sm transition-all ${styles}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconColor}`} />
            <p className="flex-1 leading-snug font-medium">{t.message}</p>
            <button
              onClick={() => onDismiss(t.id)}
              className="opacity-70 hover:opacity-100 transition-opacity p-0.5"
              aria-label="Tutup notifikasi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
