import { useEffect } from 'react';

const STYLES = {
  error: 'border-red-700 bg-red-50 text-red-900 dark:bg-red-950 dark:text-red-100',
  success:
    'border-emerald-700 bg-emerald-50 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-100',
  warning: 'border-amber-700 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100',
  info: 'border-slate-500 bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100',
};

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), toast.type === 'error' ? 8000 : 4500);
    return () => clearTimeout(timer);
  }, [toast.id, toast.type, onDismiss]);

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg border-l-4 p-3 shadow-lg ${STYLES[toast.type] ?? STYLES.info}`}
    >
      <p className="flex-1 text-sm">{toast.message}</p>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
        className="rounded px-1 text-lg leading-none hover:bg-black/10"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

/**
 * @param {{ toasts: Array<{id: string, message: string, type: string}>, onDismiss: (id: string) => void }} props
 */
export default function Toast({ toasts, onDismiss }) {
  return (
    <div
      role="region"
      aria-label="Notifications"
      className="fixed right-4 bottom-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
