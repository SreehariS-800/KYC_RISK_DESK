// Small shared building blocks: buttons, form fields, the status stamp, panels.

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import type { CaseStatus, ItemStatus, RiskBand } from '../types.ts';
import { CASE_STATUS_LABEL, ITEM_STATUS_LABEL } from '../logic/items.ts';

// ---------- Formatting ----------

export function formatDate(iso: string | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
export function formatDateTime(iso: string | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export function formatRupees(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

// ---------- Buttons ----------

type Variant = 'primary' | 'plain' | 'ok' | 'danger' | 'quiet';
const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'bg-stamp text-white hover:bg-[#4a2170] border-stamp',
  plain: 'bg-sheet text-ink hover:bg-paper border-line',
  ok: 'bg-sheet text-ok hover:bg-ok-soft border-ok',
  danger: 'bg-sheet text-no hover:bg-no-soft border-no',
  quiet: 'bg-transparent text-stamp hover:bg-stamp-soft border-transparent',
};

export function Button({
  variant = 'plain',
  size = 'md',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass = size === 'sm' ? 'px-2.5 py-1 text-[13px]' : size === 'lg' ? 'px-6 py-3 text-base' : 'px-3.5 py-1.5 text-sm';
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-1.5 rounded-md border font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${sizeClass} ${VARIANT_CLASS[variant]} ${className}`}
    />
  );
}

// ---------- Form fields ----------

const INPUT_CLASS =
  'w-full rounded-md border border-line bg-sheet px-3 py-2 text-[15px] text-ink placeholder:text-ink-soft/60 focus:border-stamp focus:outline-none focus:ring-2 focus:ring-stamp/20';

export function Field({
  label,
  hint,
  error,
  warning,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  warning?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-ink">{label}</span>
      {children}
      {hint && !error && !warning && <span className="mt-1 block text-[13px] text-ink-soft">{hint}</span>}
      {warning && !error && <span className="mt-1 block text-[13px] font-medium text-wait">{warning}</span>}
      {error && <span className="mt-1 block text-[13px] font-medium text-no">{error}</span>}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="text" {...props} className={`${INPUT_CLASS} ${props.className ?? ''}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${INPUT_CLASS} ${props.className ?? ''}`} />;
}
export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={`${INPUT_CLASS} ${props.className ?? ''}`} />;
}

// ---------- Stamps ----------

const ITEM_TONE: Record<ItemStatus, string> = {
  not_provided: 'text-ink-soft/70',
  submitted: 'text-stamp',
  approved: 'text-ok',
  not_required: 'text-ink-soft',
  rejected: 'text-no',
};
const CASE_TONE: Record<CaseStatus, string> = {
  draft: 'text-ink-soft/70',
  submitted: 'text-stamp',
  action_required: 'text-wait',
  resubmitted: 'text-stamp',
  activated: 'text-ok',
  rejected: 'text-no',
};
const BAND_TONE: Record<RiskBand, string> = { low: 'text-ok', medium: 'text-wait', high: 'text-no' };

export function Stamp({ tone, children, large, land }: { tone: string; children: ReactNode; large?: boolean; land?: boolean }) {
  return <span className={`stamp ${large ? 'stamp-lg' : ''} ${land ? 'stamp-land' : ''} ${tone}`}>{children}</span>;
}
export function ItemStamp({ status }: { status: ItemStatus }) {
  // key makes the stamp "land" again whenever the status changes
  return (
    <Stamp key={status} tone={ITEM_TONE[status]} land={status !== 'not_provided' && status !== 'submitted'}>
      {ITEM_STATUS_LABEL[status]}
    </Stamp>
  );
}
export function CaseStamp({ status, large }: { status: CaseStatus; large?: boolean }) {
  return (
    <Stamp tone={CASE_TONE[status]} large={large}>
      {CASE_STATUS_LABEL[status]}
    </Stamp>
  );
}
export function BandStamp({ band }: { band: RiskBand }) {
  return <Stamp tone={BAND_TONE[band]}>{band} risk</Stamp>;
}

// ---------- Layout ----------

export function Panel({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border border-line bg-sheet ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          {title && <h2 className="text-[15px] font-bold">{title}</h2>}
          {action}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

// A two-column list of facts: label on the left, value on the right.
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(110px,auto)_1fr] gap-x-4 gap-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-ink-soft">{label}</dt>
          <dd className="min-w-0 break-words font-medium">{value === '' || value === undefined || value === null ? <span className="font-normal text-ink-soft/70">None</span> : value}</dd>
        </div>
      ))}
    </dl>
  );
}

// A green tick or red cross line, used for check results.
export function CheckLine({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <p className={`flex items-start gap-1.5 text-sm ${ok ? 'text-ok' : 'text-no'}`}>
      <span aria-hidden className="font-bold">{ok ? '✓' : '✕'}</span>
      <span className="text-ink">{children}</span>
    </p>
  );
}

export function PageTitle({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {sub && <p className="mt-1 text-ink-soft">{sub}</p>}
      </div>
      {right}
    </div>
  );
}
