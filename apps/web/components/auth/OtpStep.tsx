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

/** WebOTP (Chrome on Android): reads an origin-bound SMS ending in "@maply.app #123456". */
interface OtpCredentialLike { code?: string }
type OtpRequest = CredentialRequestOptions & { otp: { transport: string[] } };

/**
 * Step 2 of both flows. ONE numeric input (Chrome advises against six separate boxes because
 * they break `autocomplete="one-time-code"`), drawn as six boxes behind a transparent field.
 * Supports paste, SMS autofill, and a WebOTP attempt where the browser has it.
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
  const [code, setCode] = useState("");
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(RESEND_S);
  const [resent, setResent] = useState(false);
  const [auto, setAuto] = useState(false);
  const [round, setRound] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const busyRef = useRef(false);

  const submit = (c: string = code) => {
    if (busyRef.current) return;
    if (c.length < LEN) { setError(true); inputRef.current?.focus(); return; }
    setError(false);
    setBusy(true);
    busyRef.current = true;
    inputRef.current?.blur();
    timer.current = window.setTimeout(() => onVerified(c), MOCK_DELAY.verify);
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => window.clearTimeout(id);
  }, [left]);

  // WebOTP attempt: silently ignored where unsupported or when the user types first.
  useEffect(() => {
    if (typeof window === "undefined" || !("OTPCredential" in window) || !navigator.credentials) return;
    const ac = new AbortController();
    const req: OtpRequest = { otp: { transport: ["sms"] }, signal: ac.signal };
    navigator.credentials.get(req)
      .then((cred) => {
        const c = ((cred as OtpCredentialLike | null)?.code ?? "").replace(/\D/g, "").slice(0, LEN);
        if (c.length === LEN) { setCode(c); setAuto(true); submitRef.current(c); }
      })
      .catch(() => { /* aborted, timed out or not allowed */ });
    return () => ac.abort();
  }, [round]); // re-arm after a resend

  const onChange = (raw: string) => {
    const v = raw.replace(/\D/g, "").slice(0, LEN);
    setCode(v);
    setError(false);
    setResent(false);
    setAuto(false);
    if (v.length === LEN) submit(v);
  };

  const resend = () => {
    setLeft(RESEND_S);
    setRound((r) => r + 1);
    setResent(true);
    setError(false);
    setCode("");
    inputRef.current?.focus();
  };

  const active = Math.min(code.length, LEN - 1);

  return (
    <div className={s.form}>
      <div>
        <h1 className={s.heading}>{t("otp.title")}</h1>
        <p className={s.sub}>
          {t("otp.sent.before")} <b dir="ltr">{dest}</b>{t("otp.sent.after")}{" "}
          <button type="button" className={s.linkBtn} onClick={onBack} disabled={busy}>{t("otp.change")}</button>
        </p>
      </div>

      <form className={s.form} onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
        <div>
          <label className="label" htmlFor="otp-code">{t("otp.label")}</label>
          <div className={s.otpWrap} dir="ltr">
            <div className={s.otp} aria-hidden="true">
              {Array.from({ length: LEN }, (_, i) => (
                <span
                  key={i}
                  className={`${s.otpBox} ${code[i] ? s.filled : ""} ${focused && i === active && !busy ? s.otpActive : ""} ${error && !code[i] ? s.otpErr : ""}`}
                >
                  {code[i] ?? ""}
                  {focused && i === active && !code[i] && !busy && <i className={s.caret} />}
                </span>
              ))}
            </div>
            <input
              ref={inputRef}
              id="otp-code"
              name="otp"
              className={s.otpInput}
              value={code}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={LEN}
              enterKeyHint="done"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "otp-err" : "otp-help"}
              disabled={busy}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(e) => onChange(e.target.value)}
              onPaste={(e) => {
                const p = e.clipboardData.getData("text").replace(/\D/g, "");
                if (!p) return;
                e.preventDefault();
                onChange(p);
              }}
            />
          </div>
          <p id="otp-help" className="sr-only">{t("otp.digits")}</p>
          <FieldError id="otp-err">{error ? t("err.otp") : undefined}</FieldError>
          {auto && <p className={s.resent} style={{ marginTop: 8 }}>{t("otp.auto")}</p>}
        </div>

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
