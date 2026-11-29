import React, { useState } from 'react';
import { X, Info } from 'lucide-react';
import { useBackCloseOverlay } from '../utils/backNavigation';

export type ButtonVariant = 'primary' | 'gold' | 'secondary' | 'text';

interface UIButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  fullWidth?: boolean;
}

export const UIButton: React.FC<UIButtonProps> = ({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled,
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-[10px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2 select-none';
  const sizeClass = size === 'lg' ? 'min-h-[48px] px-5 py-3 text-base' : 'min-h-[44px] px-4 py-2.5 text-sm';
  const widthClass = fullWidth ? 'w-full' : '';

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-primary text-primary-foreground hover:bg-primary-hover active:brightness-95 disabled:bg-surface-subtle disabled:text-text-muted disabled:border disabled:border-border disabled:cursor-not-allowed cursor-pointer',
    gold:
      'bg-action text-action-fg hover:bg-action-hover active:brightness-95 disabled:bg-surface-subtle disabled:text-text-muted disabled:border disabled:border-border disabled:cursor-not-allowed cursor-pointer',
    secondary:
      'bg-surface-elevated text-text border border-border hover:bg-surface-subtle hover:border-border-strong active:bg-background disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
    text:
      'bg-transparent text-primary-text hover:bg-primary-soft active:bg-surface-elevated disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer'
  };

  return (
    <button
      disabled={disabled}
      className={`${base} ${sizeClass} ${widthClass} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

interface UIInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const UIInput: React.FC<UIInputProps> = ({
  label,
  error,
  hint,
  id,
  className = '',
  ...props
}) => {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-text">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border bg-surface text-text placeholder:text-placeholder text-sm transition-colors focus:outline-hidden focus:ring-2 disabled:opacity-55 disabled:bg-surface-subtle disabled:cursor-not-allowed ${
          error
            ? 'border-danger-border focus:ring-danger-solid'
            : 'border-border hover:border-border-strong focus:border-primary focus:ring-focus-ring'
        } ${className}`}
        {...props}
      />
      {error && (
        <p className="text-xs font-semibold text-danger-text">{error}</p>
      )}
      {!error && hint && <p className="text-xs text-text-muted">{hint}</p>}
    </div>
  );
};

interface UISelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const UISelect: React.FC<UISelectProps> = ({
  label,
  error,
  id,
  className = '',
  children,
  ...props
}) => {
  const selectId = id || (label ? `select-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : undefined);
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={selectId} className="block text-sm font-semibold text-text">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border bg-surface text-text text-sm font-medium transition-colors focus:outline-hidden focus:ring-2 disabled:opacity-55 disabled:bg-surface-subtle disabled:cursor-not-allowed ${
          error
            ? 'border-danger-border focus:ring-danger-solid'
            : 'border-border hover:border-border-strong focus:border-primary focus:ring-focus-ring'
        } ${className}`}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs font-semibold text-danger-text">{error}</p>}
    </div>
  );
};

export const UIToggle: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}> = ({ checked, onChange, label, description, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => !disabled && onChange(!checked)}
    className={`w-full min-h-[44px] flex items-center justify-between gap-4 p-3 rounded-[10px] border border-border bg-surface-elevated text-left transition-colors ${
      disabled ? 'opacity-50 cursor-not-allowed' : 'hover:border-border-strong cursor-pointer'
    }`}
  >
    <div className="min-w-0">
      <div className="text-sm font-semibold text-text">{label}</div>
      {description && <div className="text-xs text-text-muted mt-0.5">{description}</div>}
    </div>
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
        checked ? 'bg-primary border-primary' : 'bg-background border-border-strong'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
          checked ? 'translate-x-6 bg-primary-foreground' : 'translate-x-1 bg-text-muted'
        }`}
      />
    </span>
  </button>
);

export const UIProgressBar: React.FC<{
  value: number;
  label?: string;
  showPercent?: boolean;
}> = ({ value, label, showPercent = true }) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="space-y-1.5">
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-xs font-semibold">
          {label && <span className="text-text-muted">{label}</span>}
          {showPercent && <span className="text-primary-text tabular-nums">{clamped}%</span>}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="w-full h-2.5 rounded-full bg-surface-elevated border border-border overflow-hidden"
      >
        <div
          className="h-full bg-primary rounded-full transition-all duration-300"
          style={{ width: `${Math.max(4, clamped)}%` }}
        />
      </div>
    </div>
  );
};

export const UITooltip: React.FC<{
  text: string;
  children?: React.ReactNode;
}> = ({ text, children }) => {
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        onBlur={() => setOpen(false)}
        aria-label={text}
        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1.5 px-2.5 rounded-[10px] text-xs font-semibold text-primary-text hover:bg-primary-soft transition-colors cursor-pointer"
      >
        {children || <Info className="w-4 h-4" aria-hidden="true" />}
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2.5 rounded-[10px] bg-surface-elevated border border-border-strong text-xs text-text z-40 leading-relaxed"
        >
          {text}
        </span>
      )}
    </span>
  );
};

export const UIModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  useBackCloseOverlay(open, onClose, 'ui-modal');
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-overlay"
    >
      <div className="w-full max-w-md rounded-2xl bg-surface-elevated border border-border p-6 space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-border">
          <h3 className="text-lg font-bold text-text">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-[10px] text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
};

export const UISkeletonCard: React.FC = () => (
  <div
    aria-hidden="true"
    className="rounded-2xl bg-surface border border-border p-5 space-y-4 animate-pulse"
  >
    <div className="flex items-center justify-between gap-2">
      <div className="h-6 w-24 rounded-full bg-surface-elevated" />
      <div className="h-6 w-20 rounded-full bg-surface-elevated" />
    </div>
    <div className="space-y-2">
      <div className="h-5 w-4/5 rounded bg-surface-elevated" />
      <div className="h-4 w-full rounded bg-surface-elevated" />
    </div>
    <div className="grid grid-cols-2 gap-2">
      <div className="h-14 rounded-[10px] bg-surface-elevated" />
      <div className="h-14 rounded-[10px] bg-surface-elevated" />
    </div>
    <div className="h-11 w-full rounded-[10px] bg-surface-elevated" />
  </div>
);
