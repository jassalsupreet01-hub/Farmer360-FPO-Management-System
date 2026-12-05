import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { ToastMessage } from '../../types/crm';

/* -------------------------------------------------------------------------- */
/*  Semantic Status Text (Zero-Pill Discipline, Non-Color-Only Accessible)    */
/* -------------------------------------------------------------------------- */

type SemanticTone = 'positive' | 'warning' | 'danger' | 'neutral' | 'info';

const TONE_MAP: Record<string, SemanticTone> = {
  Active: 'positive',
  Healthy: 'positive',
  Harvested: 'positive',
  Delivered: 'positive',
  Paid: 'positive',
  Resolved: 'positive',
  Closed: 'neutral',

  'Pending KYC': 'warning',
  'Needs Attention': 'warning',
  Requested: 'warning',
  Ordered: 'info',
  Confirmed: 'info',
  Dispatched: 'info',
  Partial: 'warning',
  'In Progress': 'info',
  Open: 'warning',
  Medium: 'warning',
  High: 'danger',
  Urgent: 'danger',
  Low: 'neutral',

  Sowing: 'info',
  Vegetative: 'info',
  Flowering: 'info',
  Maturity: 'warning',

  'Pest Alert': 'danger',
  Unpaid: 'danger',
  Cancelled: 'danger',
  Inactive: 'neutral',
  'On Hold': 'danger',
  Draft: 'neutral',
};

const TONE_CLASSES: Record<SemanticTone, string> = {
  positive: 'text-[#146C43]',
  warning: 'text-[#B45309]',
  danger: 'text-[#B91C1C]',
  info: 'text-[#0F5132]',
  neutral: 'text-[#5B6E65]',
};

export function StatusText({ value }: { value: string }) {
  const tone: SemanticTone = TONE_MAP[value] || 'neutral';
  const Icon =
    tone === 'positive'
      ? CheckCircle2
      : tone === 'danger'
        ? value === 'Cancelled' || value === 'Inactive'
          ? XCircle
          : AlertTriangle
        : tone === 'warning'
          ? Clock
          : Info;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{value}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/*  KPI Stat Card (Single Elevation, Clean Hairline, Tabular Numerals)        */
/* -------------------------------------------------------------------------- */

interface KpiCardProps {
  label: string;
  value: string;
  detail: string;
  secondaryDetail?: string;
}

export function KpiCard({ label, value, detail, secondaryDetail }: KpiCardProps) {
  return (
    <div className="bg-white border border-[#E2E8E5] rounded-lg p-5 flex flex-col justify-between gap-3">
      <p className="text-xs font-medium text-[#5B6E65] tracking-tight">{label}</p>
      <p className="text-2xl sm:text-[26px] font-bold text-[#111C17] tracking-tight font-mono tabular-nums leading-none">
        {value}
      </p>
      <div className="flex items-center gap-2 text-xs text-[#5B6E65] truncate">
        <span className="truncate">{detail}</span>
        {secondaryDetail && (
          <>
            <span aria-hidden="true">·</span>
            <span className="shrink-0 font-medium text-[#114734] tabular-nums">{secondaryDetail}</span>
          </>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Accessible Modal Dialog                                                   */
/* -------------------------------------------------------------------------- */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = 'max-w-2xl',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#072219]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${maxWidthClass} bg-white border border-[#E2E8E5] rounded-xl shadow-xl flex flex-col max-h-[90vh] overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-[#E2E8E5]">
          <div className="min-w-0">
            <h2 id="modal-title" className="text-base font-bold text-[#111C17] truncate">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#5B6E65] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#5B6E65] hover:text-[#111C17] hover:bg-[#F1F5F3] transition-colors shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Confirm Delete Dialog (No window.confirm)                                 */
/* -------------------------------------------------------------------------- */

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Delete Record',
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidthClass="max-w-md">
      <p className="text-sm text-[#33453D] leading-relaxed">{message}</p>
      <div className="mt-6 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-[#33453D] bg-white border border-[#D4DDD8] rounded-lg hover:bg-[#F6F8F7] transition-colors whitespace-nowrap shrink-0"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] rounded-lg hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0"
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/*  Form Field Wrapper                                                        */
/* -------------------------------------------------------------------------- */

interface FieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export function Field({ label, required, error, hint, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold text-[#33453D]">
        {label}
        {required && <span className="text-[#B91C1C] ml-0.5">*</span>}
      </label>
      {children}
      {error ? (
        <p className="text-xs text-[#B91C1C]" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[#7B8E85]">{hint}</p>
      ) : null}
    </div>
  );
}

export const INPUT_CLASS =
  'w-full px-3 py-2 text-sm text-[#111C17] bg-white border border-[#D4DDD8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#114734]/20 focus:border-[#114734] transition-colors placeholder:text-[#8A9D94]';

/* -------------------------------------------------------------------------- */
/*  Empty State                                                               */
/* -------------------------------------------------------------------------- */

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="py-12 px-6 text-center">
      <h3 className="text-sm font-semibold text-[#111C17]">{title}</h3>
      <p className="text-xs text-[#5B6E65] mt-1 max-w-sm mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#0B3224] rounded-lg hover:bg-[#114734] transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Toast Notification Stack                                                  */
/* -------------------------------------------------------------------------- */

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-[#0B3224] text-white shadow-lg border border-[#175E45]"
        >
          <span className="text-xs font-medium leading-snug">{toast.message}</span>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="text-white/70 hover:text-white p-0.5 shrink-0"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
