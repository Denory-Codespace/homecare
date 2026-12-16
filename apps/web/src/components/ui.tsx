import React from 'react';
import { clsx } from 'clsx';
import { AlertTriangle, CheckCircle2, Info, Loader2 } from 'lucide-react';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'white';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}) {
  const variants = {
    primary: 'bg-[#246BCE] text-white hover:bg-[#123B65] focus:ring-[#246BCE]',
    secondary: 'bg-[#19A7A0] text-white hover:bg-[#13857f] focus:ring-[#19A7A0]',
    outline: 'border border-[#E2E8F0] bg-white text-[#172B4D] hover:bg-[#F5F8FC] focus:ring-[#246BCE]',
    white: 'bg-white text-[#123B65] hover:bg-slate-100 focus:ring-white shadow-sm',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-600',
    ghost: 'text-[#172B4D] hover:bg-slate-100 focus:ring-[#246BCE]',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2.5 text-sm font-medium',
    lg: 'px-6 py-3 text-base font-semibold',
  };
  return (
    <button
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg transition-all active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm', className)}>
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'blue' | 'teal' | 'amber' | 'red' | 'green';
}) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-700 border-slate-200',
    blue: 'bg-blue-50 text-[#246BCE] border-blue-200',
    teal: 'bg-teal-50 text-[#13857f] border-teal-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    red: 'bg-red-50 text-red-700 border-red-200',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
  return (
    <span className={clsx('inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium', tones[tone])}>
      {children}
    </span>
  );
}

export function AlertBanner({
  tone = 'info',
  title,
  children,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  children: React.ReactNode;
}) {
  const styles = {
    info: 'border-blue-200 bg-blue-50 text-[#123B65]',
    warning: 'border-amber-300 bg-amber-50 text-amber-900',
    danger: 'border-red-300 bg-red-50 text-red-900',
    success: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  };
  const Icon = tone === 'danger' || tone === 'warning' ? AlertTriangle : tone === 'success' ? CheckCircle2 : Info;

  return (
    <div role="alert" className={clsx('flex gap-3 rounded-xl border p-4 text-sm', styles[tone])}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function Input({
  label,
  error,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }) {
  return (
    <label className="block space-y-1.5 text-sm">
      {label && <span className="font-medium text-[#172B4D]">{label}</span>}
      <input
        className={clsx(
          'w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[#172B4D] placeholder-slate-400 focus:border-[#246BCE] focus:outline-none focus:ring-2 focus:ring-[#246BCE]/20',
          error && 'border-red-500',
          className,
        )}
        {...props}
      />
      {error && <span className="block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export function Select({
  label,
  children,
  className,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <label className="block space-y-1.5 text-sm">
      {label && <span className="font-medium text-[#172B4D]">{label}</span>}
      <select
        className={clsx(
          'w-full rounded-lg border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-[#172B4D] focus:border-[#246BCE] focus:outline-none focus:ring-2 focus:ring-[#246BCE]/20',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold text-[#123B65]">{value}</p>
          {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
        </div>
        {icon && <div className="rounded-lg bg-[#F5F8FC] p-2.5 text-[#246BCE]">{icon}</div>}
      </div>
    </Card>
  );
}

export function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-600">
      <Loader2 className="h-5 w-5 animate-spin text-[#246BCE]" />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#E2E8F0] bg-[#F5F8FC] p-8 text-center">
      <p className="font-semibold text-[#123B65]">{title}</p>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
    </div>
  );
}
