import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  message?: string;
}

interface ToastContextValue {
  showToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const contextValue = useMemo(() => ({ showToast, dismissToast }), [showToast, dismissToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="fixed yogya-toast-stack right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
      >
        {toasts.map((toast) => (
          <ToastBanner key={toast.id} toast={toast} onDismiss={() => dismissToast(toast.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const ToastBanner = React.memo(function ToastBanner({
  toast,
  onDismiss
}: {
  toast: ToastItem;
  onDismiss?: () => void;
}) {
  const styles: Record<ToastVariant, { container: string; icon: React.ReactNode }> = {
    success: {
      container: 'bg-success-soft border-success-border text-success-text',
      icon: <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
    },
    error: {
      container: 'bg-danger-soft border-danger-border text-danger-text',
      icon: <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
    },
    warning: {
      container: 'bg-warning-soft border-warning-border text-warning-text',
      icon: <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
    },
    info: {
      container: 'bg-info-soft border-info-border text-info-text',
      icon: <Info className="w-5 h-5 shrink-0" aria-hidden="true" />
    }
  };

  const { container, icon } = styles[toast.variant];

  return (
    <div
      role="status"
      className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-2xl border ${container}`}
    >
      <div className="mt-0.5">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold leading-snug">{toast.title}</p>
        {toast.message && (
          <p className="text-xs opacity-90 mt-0.5 leading-relaxed">{toast.message}</p>
        )}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss alert"
          className="min-w-[32px] min-h-[32px] -mr-1 -mt-1 flex items-center justify-center rounded-[10px] hover:bg-surface/30 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
});

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
