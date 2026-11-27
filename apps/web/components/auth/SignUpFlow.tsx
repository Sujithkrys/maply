"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { LOCALES, useT, type Locale } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { MOCK_BROKER } from "@/lib/mock";
import { Logo } from "@/components/Logo";
import { AlreadySignedIn } from "./AlreadySignedIn";
import { Checkbox, Field, FieldError, describedBy } from "./Field";
import { OtpStep } from "./OtpStep";
import { ArrowRight, Chevron, GoogleIcon, Spinner } from "./icons";
import { MOCK_DELAY, formatMobile, isEmail, isReraAgent, normalizeMobile } from "./validate";
import s from "./auth.module.css";

type Key = "name" | "agency" | "phone" | "email" | "rera" | "agree";
const ORDER: Key[] = ["name", "agency", "phone", "email", "rera", "agree"];
const WELCOME = "/app?welcome=1";

/** /signup: details -> OTP to mobile -> signUp() (grants 30 free credits) -> /app?welcome=1 */
export function SignUpFlow() {
  const t = useT(auth);
  const router = useRouter();
  const user = useApp((st) => st.user);
  const signUp = useApp((st) => st.signUp);
  const locale = useApp((st) => st.locale);
  const setLocale = useApp((st) => st.setLocale);

  const [step, setStep] = useState<"form" | "otp">("form");
  const [name, setName] = useState("");
  const [agency, setAgency] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [rera, setRera] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreeRera, setAgreeRera] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState<null | "send" | "google">(null);
  const [leaving, setLeaving] = useState(false);
  const refs = useRef<Partial<Record<Exclude<Key, "agree">, HTMLInputElement | null>>>({});
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { if (step === "form" && !leaving) refs.current.name?.focus(); }, [step, leaving]);

  const errors: Partial<Record<Key, string>> = {
    name: name.trim().length >= 2 ? undefined : t("err.name"),
    agency: agency.trim().length >= 2 ? undefined : t("err.agency"),
    phone: normalizeMobile(phone) ? undefined : t("err.phone"),
    email: isEmail(email) ? undefined : t("err.email"),
    rera: !rera.trim() || isReraAgent(rera) ? undefined : t("err.rera"),
    agree: agreeTerms && agreeRera ? undefined : t("err.agree"),
  };
  const err = (k: Key) => (submitted || touched[k] ? errors[k] : undefined);
  const touch = (k: Key) => () => setTouched((x) => ({ ...x, [k]: true }));

  const finish = (u: Parameters<typeof signUp>[0]) => {
    setLeaving(true);
    signUp(u);
    router.replace(WELCOME);
  };

  if (user && !leaving) {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <AlreadySignedIn user={user} onContinue={() => router.replace("/app")} />
      </>
    );
  }

  const google = () => {
    setBusy("google");
    timer.current = window.setTimeout(() => finish({ ...MOCK_BROKER }), MOCK_DELAY.google);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    const first = ORDER.find((k) => errors[k]);
    if (first === "agree") { document.getElementById(agreeTerms ? "signup-rera-ack" : "signup-terms")?.focus(); return; }
    if (first) { refs.current[first]?.focus(); return; }
    setBusy("send");
    timer.current = window.setTimeout(() => { setBusy(null); setStep("otp"); }, MOCK_DELAY.send);
  };

  const mobile = normalizeMobile(phone) ?? "";

  const input = (k: Exclude<Key, "agree">, props: React.InputHTMLAttributes<HTMLInputElement>, opts: { help?: boolean } = {}) => {
    const id = `signup-${k}`;
    const e = err(k);
    return (
      <input
        ref={(el) => { refs.current[k] = el; }}
        id={id}
        className={`input ${s.input}`}
        aria-invalid={e ? true : undefined}
        aria-describedby={describedBy(id, { error: e, help: opts.help })}
        onBlur={touch(k)}
        {...props}
      />
    );
  };

  return (
    <>
      <div className={s.brandRow}>
        <Logo />
        <span className={s.step}>{t("step", { n: step === "form" ? 1 : 2 })}</span>
      </div>

      {step === "otp" ? (
        <OtpStep
          dest={formatMobile(mobile)}
          submitLabel={t("otp.verifyCreate")}
          onBack={() => setStep("form")}
          onVerified={() => finish({
            name: name.trim(),
            agency: agency.trim(),
            email: email.trim().toLowerCase(),
            phone: formatMobile(mobile),
            reraAgentNo: rera.trim() ? rera.trim().toUpperCase() : undefined,
          })}
        />
      ) : (
        <>
          <h1 className={s.heading}>{t("signup.title")}</h1>
          <p className={s.sub}>{t("signup.sub")}</p>
          <span className={s.bonus}>◆ {t("bonus")}</span>

          <button type="button" className={`btn btn-outline btn-lg btn-block ${s.google}`} onClick={google} disabled={busy !== null} aria-busy={busy === "google"}>
            {busy === "google" ? <><Spinner /> {t("google.busy")}</> : <><GoogleIcon /> {t("google")}</>}
          </button>

          <div className={s.divider}>{t("or")}</div>

          <form className={s.form} onSubmit={submit} noValidate>
            <div className={s.row2}>
              <Field id="signup-name" label={t("name")} error={err("name")}>
                {input("name", { type: "text", autoComplete: "name", placeholder: t("name.ph"), value: name, onChange: (e) => setName(e.target.value) })}
              </Field>
              <Field id="signup-agency" label={t("agency")} error={err("agency")}>
                {input("agency", { type: "text", autoComplete: "organization", placeholder: t("agency.ph"), value: agency, onChange: (e) => setAgency(e.target.value) })}
              </Field>
            </div>

            <div className={s.row2}>
              <Field id="signup-phone" label={t("phone")} error={err("phone")}>
                <div className={s.prefixWrap} dir="ltr">
                  <span className={s.prefix}>+91</span>
                  {input("phone", { type: "tel", inputMode: "tel", autoComplete: "tel-national", placeholder: t("phone.ph"), value: phone, onChange: (e) => setPhone(e.target.value) })}
                </div>
              </Field>
              <Field id="signup-email" label={t("email")} error={err("email")}>
                {input("email", { type: "email", inputMode: "email", autoComplete: "email", placeholder: t("email.ph"), value: email, onChange: (e) => setEmail(e.target.value), dir: "ltr" })}
              </Field>
            </div>

            <Field id="signup-rera" label={t("rera")} optional={t("optional")} help={t("rera.help")} error={err("rera")}>
              {input("rera", { type: "text", autoComplete: "off", spellCheck: false, placeholder: t("rera.ph"), value: rera, onChange: (e) => setRera(e.target.value), dir: "ltr", style: { fontFamily: "var(--font-mono)", textTransform: "uppercase" } }, { help: true })}
            </Field>

            <Field id="signup-lang" label={t("lang")} help={t("lang.help")}>
              <div className={s.selectWrap}>
                <select
                  id="signup-lang"
                  className={`input ${s.input}`}
                  value={locale}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                  aria-describedby="signup-lang-help"
                >
                  {LOCALES.map((l) => (
                    <option key={l.code} value={l.code}>{l.native === l.name ? l.native : `${l.native} · ${l.name}`}</option>
                  ))}
                </select>
                <Chevron />
              </div>
            </Field>

            <div>
              <div className={s.checks}>
                <Checkbox id="signup-terms" checked={agreeTerms} onChange={setAgreeTerms} invalid={submitted && !agreeTerms} describedById={submitted && errors.agree ? "signup-agree-err" : undefined}>
                  {t("agree.terms")}
                </Checkbox>
                <Checkbox id="signup-rera-ack" checked={agreeRera} onChange={setAgreeRera} invalid={submitted && !agreeRera} describedById={submitted && errors.agree ? "signup-agree-err" : undefined}>
                  {t("agree.rera")}
                </Checkbox>
              </div>
              <FieldError id="signup-agree-err">{submitted ? errors.agree : undefined}</FieldError>
            </div>

            <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy !== null} aria-busy={busy === "send"}>
              {busy === "send" ? <><Spinner /> {t("sending")}</> : <>{t("signup.submit")} <ArrowRight /></>}
            </button>
          </form>

          <p className={s.switch}>
            {t("signup.have")}
            <Link href="/signin">{t("signup.signin")}</Link>
          </p>
        </>
      )}
    </>
  );
}
