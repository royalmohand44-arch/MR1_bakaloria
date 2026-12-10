import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";
import { STATUS_LABELS, PAYMENT_STATUS_LABELS, type PaymentStatus, type ProjectStatus } from "@shared/types";

export function Logo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const s = size === "lg" ? "h-12 w-12 text-lg" : size === "sm" ? "h-8 w-8 text-sm" : "h-10 w-10 text-base";
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`grid ${s} place-items-center rounded-xl bg-brand-700 font-display font-extrabold text-gold-300 shadow-sm`}>
        MR1
      </span>
      <span className="leading-tight">
        <span className="block font-display text-base font-extrabold text-ink">MR1 Research Studio</span>
        <span className="block text-[11px] font-bold text-muted">منصة أبحاث تانية بكالوريا</span>
      </span>
    </span>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-muted">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
      {label && <span className="text-sm font-bold">{label}</span>}
    </div>
  );
}

export function Alert({ kind = "info", children }: { kind?: "info" | "success" | "error" | "warn"; children: ReactNode }) {
  const styles: Record<string, string> = {
    info: "border-brand-200 bg-brand-50 text-brand-900 dark:bg-brand-900/40 dark:text-brand-100 dark:border-brand-800",
    success: "border-green-200 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-100",
    error: "border-red-200 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-100",
    warn: "border-gold-300 bg-gold-50 text-gold-600 dark:bg-gold-600/20 dark:text-gold-300",
  };
  return <div className={`rounded-xl border px-4 py-3 text-sm font-bold leading-relaxed ${styles[kind]}`}>{children}</div>;
}

export function Card({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <div id={id} className={`card ${className}`}>{children}</div>;
}

export function Button({
  variant = "primary",
  loading,
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "gold" | "ghost" | "danger"; loading?: boolean }) {
  const cls =
    variant === "gold" ? "btn-gold" : variant === "ghost" ? "btn-ghost" : variant === "danger" ? "btn-danger" : "btn-primary";
  return (
    <button className={`${cls} ${className}`} disabled={loading || rest.disabled} {...rest}>
      {loading && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/60 border-t-transparent" />}
      {children}
    </button>
  );
}

export function Input({ label, hint, error, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string }) {
  return (
    <div>
      {label && <label className="label">{label}</label>}
      <input className={`input ${error ? "border-red-400" : ""}`} {...rest} />
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1 text-xs font-bold text-red-600">{error}</p>}
    </div>
  );
}

export function Textarea({ label, hint, error, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string; error?: string }) {
  return (
    <div>
      {label && <label className="label">{label}</label>}
      <textarea className={`input min-h-[110px] leading-relaxed ${error ? "border-red-400" : ""}`} {...rest} />
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && <p className="mt-1 text-xs font-bold text-red-600">{error}</p>}
    </div>
  );
}

export function Select({ label, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <div>
      {label && <label className="label">{label}</label>}
      <select className="input" {...rest}>
        {children}
      </select>
    </div>
  );
}

export function Progress({ value, total }: { value: number; total: number }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs font-bold text-muted">
        <span>نسبة اكتمال الاستبيان</span>
        <span>{pct}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function EmptyState({ title, desc, action }: { title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line py-12 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-2xl dark:bg-brand-900/40">📭</div>
      <h3 className="font-display text-lg font-extrabold">{title}</h3>
      {desc && <p className="max-w-md text-sm text-muted">{desc}</p>}
      {action}
    </div>
  );
}

export function StatusBadge({ status, kind = "project" }: { status: string; kind?: "project" | "payment" }) {
  const styles: Record<string, string> = {
    draft: "bg-line text-muted",
    awaiting_payment: "bg-gold-300/40 text-gold-600",
    paid: "bg-brand-100 text-brand-800 dark:bg-brand-900/60 dark:text-brand-200",
    generating: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
    generated: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-200",
    failed: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200",
    pending: "bg-gold-300/40 text-gold-600",
    refunded: "bg-line text-muted",
  };
  const label =
    kind === "payment"
      ? PAYMENT_STATUS_LABELS[status as PaymentStatus] ?? status
      : STATUS_LABELS[status as ProjectStatus] ?? status;
  return <span className={`chip ${styles[status] ?? "bg-line text-muted"}`}>{label}</span>;
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="card w-full max-w-lg animate-fadeUp" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold">{title}</h3>
          <button className="rounded-lg px-2 text-muted hover:bg-line" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
