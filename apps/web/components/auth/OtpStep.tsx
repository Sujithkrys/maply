"use client";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { FieldError } from "./Field";
import { ArrowRight, Info, Spinner } from "./icons";
import { MOCK_DELAY } from "./validate";
import s from "./auth.module.css";

const LEN = 6;
const RESEND_S = 30;

/**
 * Step 2 of both flows: 6 one-digit boxes with auto-advance, backspace-to-previous,
 * arrow keys, paste / SMS autofill of the whole code, and a 30 s resend timer.
 * Mock: any 6 digits are accepted.
 */
export function OtpStep({
  dest, submitLabel, onBack, onVerified,
}: {
  dest: string;
  submitLabel: string;
  onBack: () => void;
  onVerified: (code: string) => void;
}) {
  const t = useT(auth);
  const [digits, setDigits] = useState<string[]>(() => Array(LEN).fill(""));
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(RESEND_S);
  const [resent, setResent] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => { refs.current[0]?.focus(); }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);

  const focus = (i: number) => {
    const el = refs.current[Math.max(0, Math.min(LEN - 1, i))];
    el?.focus();
    el?.select();
  };

  const submit = (d: string[] = digits) => {
    if (busy) return;
    const firstEmpty = d.findIndex((x) => !x);
    if (firstEmpty !== -1) { setError(true); focus(firstEmpty); return; }
    setError(false);
    setBusy(true);
    timer.current = window.setTimeout(() => onVerified(d.join("")), MOCK_DELAY.verify);
  };

  /** write `chars` starting at box `start`; auto-submit when the last box gets filled */
  const fill = (start: number, chars: string) => {
    const next = [...digits];
    let i = start;
    for (const c of chars) { if (i >= LEN) break; next[i++] = c; }
    setDigits(next);
    setError(false);
    setResent(false);
    if (i >= LEN && next.every(Boolean)) { refs.current[LEN - 1]?.blur(); submit(next); }
    else focus(i);
  };

  const onChange = (i: number, raw: string) => {
    const v = raw.replace(/\D/g, "");
    if (!v) { const next = [...digits]; next[i] = ""; setDigits(next); return; }
    // typing over an existing digit without selection gives two chars: keep the new one
    const chars = v.length === 2 && digits[i] ? (v[0] === digits[i] ? v[1] : v[0]) : v;
    fill(v.length >= LEN ? 0 : i, chars.slice(0, LEN));
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits]; next[i - 1] = ""; setDigits(next); focus(i - 1);
    } else if (e.key === "ArrowLeft") { e.preventDefault(); focus(i - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); focus(i + 1); }
    else if (e.key === "Enter") { e.preventDefault(); submit(); }
  };

  const onPaste = (i: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const p = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!p) return;
    e.preventDefault();
    fill(p.length >= LEN ? 0 : i, p.slice(0, LEN));
  };

  const resend = () => {
    setLeft(RESEND_S);
    setResent(true);
    setError(false);
    setDigits(Array(LEN).fill(""));
    focus(0);
  };

  return (
    <div className={s.form}>
      <div>
        <h1 className={s.heading}>{t("otp.title")}</h1>
        <p className={s.sub}>
          {t("otp.sent.before")} <b dir="ltr">{dest}</b>{t("otp.sent.after")}{" "}
          <button type="button" className={s.linkBtn} onClick={onBack} disabled={busy}>{t("otp.change")}</button>
        </p>
      </div>

      <form
        className={s.form}
        onSubmit={(e) => { e.preventDefault(); submit(); }}
        noValidate
      >
        <fieldset style={{ border: 0, padding: 0, minWidth: 0 }}>
          <legend className="label">{t("otp.label")}</legend>
          <div className={s.otp} dir="ltr">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => { refs.current[i] = el; }}
                className={`${s.otpBox} ${d ? s.filled : ""}`}
                value={d}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete={i === 0 ? "one-time-code" : "off"}
                aria-label={t("otp.digit", { n: i + 1 })}
                aria-invalid={error && !d ? true : undefined}
                aria-describedby={error ? "otp-err" : undefined}
                disabled={busy}
                onFocus={(e) => e.target.select()}
                onChange={(e) => onChange(i, e.target.value)}
                onKeyDown={(e) => onKeyDown(i, e)}
                onPaste={(e) => onPaste(i, e)}
              />
            ))}
          </div>
          <FieldError id="otp-err">{error ? t("err.otp") : undefined}</FieldError>
        </fieldset>

        <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy} aria-busy={busy}>
          {busy ? <><Spinner /> {t("otp.verifying")}</> : <>{submitLabel} <ArrowRight /></>}
        </button>

        <div className={s.otpMeta} aria-live="polite">
          {left > 0
            ? <span className={s.timer}>{t("otp.resendIn", { s: left })}</span>
            : <button type="button" className={s.linkBtn} onClick={resend} disabled={busy}>{t("otp.resend")}</button>}
          {resent && <span className={s.resent}>{t("otp.resent")}</span>}
        </div>

        <p className={s.hint}><Info /> <span>{t("otp.hint")}</span></p>
      </form>
    </div>
  );
}
