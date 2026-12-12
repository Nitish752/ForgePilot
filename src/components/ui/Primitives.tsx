import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import type { RiskLevel, TaskStatus } from '../../../shared/types/domain.ts';
import { TASK_STATUS_LABELS } from '../../../shared/constants/navigation.ts';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonProps) {
  const sizeClass =
    size === 'sm' ? 'px-3 py-1.5 text-xs min-h-[34px]' : 'px-4 py-2 text-sm min-h-[40px]';

  const variantClass = {
    primary:
      'bg-sky-600 text-white hover:bg-sky-500 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 font-medium',
    secondary:
      'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 dark:hover:bg-slate-800 font-medium',
    ghost:
      'text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-800/70 font-medium',
    danger:
      'bg-red-600 text-white hover:bg-red-500 dark:bg-red-500/90 dark:text-white dark:hover:bg-red-500 font-medium',
  }[variant];

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500 disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Surface({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-6 border-b border-slate-200 dark:border-slate-800">
      <div className="space-y-1.5 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          {description}
        </p>
      </div>
      {actions ? (
        <div className="flex items-center gap-3 shrink-0">{actions}</div>
      ) : null}
    </div>
  );
}

/**
 * Clean unboxed semantic text indicator (adheres to zero-pill metadata discipline:
 * color is always paired with an explicit text label, never a rounded capsule).
 */
export function RiskText({ level }: { level: RiskLevel }) {
  const styles: Record<RiskLevel, string> = {
    LOW: 'text-emerald-700 dark:text-emerald-400',
    MEDIUM: 'text-sky-700 dark:text-sky-400',
    HIGH: 'text-amber-700 dark:text-amber-400',
    CRITICAL: 'text-red-700 dark:text-red-400',
  };
  const labels: Record<RiskLevel, string> = {
    LOW: 'Low risk',
    MEDIUM: 'Medium risk',
    HIGH: 'High risk',
    CRITICAL: 'Critical risk',
  };
  return <span className={`font-medium ${styles[level]}`}>{labels[level]}</span>;
}

export function StatusText({ status }: { status: TaskStatus }) {
  const styles: Partial<Record<TaskStatus, string>> = {
    COMPLETED: 'text-emerald-700 dark:text-emerald-400',
    WAITING_FOR_APPROVAL: 'text-amber-700 dark:text-amber-400',
    WAITING_FOR_FINAL_APPROVAL: 'text-amber-700 dark:text-amber-400',
    FAILED: 'text-red-700 dark:text-red-400',
    BLOCKED: 'text-red-700 dark:text-red-400',
    VERIFICATION_FAILED: 'text-red-700 dark:text-red-400',
    CANCELLED: 'text-slate-500 dark:text-slate-500',
  };
  return (
    <span
      className={`font-medium ${styles[status] ?? 'text-slate-800 dark:text-slate-200'}`}
    >
      {TASK_STATUS_LABELS[status] ?? status}
    </span>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-200 dark:divide-slate-800" aria-busy="true">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className="h-[48px] px-4 flex items-center justify-between gap-4 animate-pulse"
        >
          <div className="h-3.5 w-2/5 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-1/5 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3.5 w-20 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="py-12 px-6 text-center max-w-md mx-auto space-y-3">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h3>
      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
        {description}
      </p>
      {action ? <div className="pt-2 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function ErrorBanner({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Surface className="p-4 border-red-300 dark:border-red-900/70 bg-red-50/60 dark:bg-red-950/20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle
            className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0"
            aria-hidden="true"
          />
          <div className="text-sm text-red-900 dark:text-red-200">{message}</div>
        </div>
        {onRetry ? (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            Retry
          </Button>
        ) : null}
      </div>
    </Surface>
  );
}

export function Modal({
  open,
  title,
  description,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="forgepilot-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="forgepilot-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-50"
            >
              {title}
            </h2>
            {description ? (
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {description}
              </p>
            ) : null}
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            Close
          </Button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
