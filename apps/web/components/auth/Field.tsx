"use client";
import s from "./auth.module.css";

function AlertIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 4.6v4.2M8 11.2v.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function FieldError({ id, children }: { id: string; children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className={s.error} role="alert">
      <AlertIcon />
      <span>{children}</span>
    </p>
  );
}

/** Label + control + optional help + inline error. The control must use `${id}` and aria-describedby from `describedBy(id, ...)`. */
export function Field({
  id, label, optional, help, error, children,
}: {
  id: string;
  label: string;
  optional?: string;
  help?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={s.field}>
      <div className={s.labelRow}>
        <label className="label" htmlFor={id}>{label}</label>
        {optional && <span className={s.optional}>{optional}</span>}
      </div>
      {children}
      {help && !error && <p id={`${id}-help`} className={s.help}>{help}</p>}
      <FieldError id={`${id}-err`}>{error}</FieldError>
    </div>
  );
}

/** aria-describedby value for a Field's control */
export function describedBy(id: string, opts: { help?: boolean; error?: string }) {
  if (opts.error) return `${id}-err`;
  if (opts.help) return `${id}-help`;
  return undefined;
}

export function Checkbox({
  id, checked, onChange, invalid, describedById, children,
}: {
  id: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  invalid?: boolean;
  describedById?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={s.check} htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-invalid={invalid || undefined} aria-describedby={describedById} />
      <span className={s.box} aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span>{children}</span>
    </label>
  );
}
