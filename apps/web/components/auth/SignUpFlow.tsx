"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { MOCK_BROKER } from "@/lib/mock";
import { Logo } from "@/components/Logo";
import { AlreadySignedIn } from "./AlreadySignedIn";
import { Field, describedBy } from "./Field";
import { OtpStep } from "./OtpStep";
import { ArrowRight, Check, Chevron, GoogleIcon, Spinner } from "./icons";
import { MOCK_DELAY, formatMobile, isEmail, isReraAgent, normalizeMobile } from "./validate";
import s from "./auth.module.css";

type Step = "phone" | "otp" | "name";
const WELCOME = "/app?welcome=1";
const STEP_N: Record<Step, number> = { phone: 1, otp: 2, name: 3 };

/**
 * /signup, phone-first (docs/research/business/05-ux-research.md §4 #1):
 * mobile -> OTP -> name -> signUp() (30 free credits) -> /app?welcome=1.
 * Agency, RERA number and email are optional here and can be added later in Settings.
 * First visit with `onboarded === false` goes through /onboarding (language first) once.
 */
export function SignUpFlow() {
  const t = useT(auth);
  const router = useRouter();
  const user = useApp((st) => st.user);
  const onboarded = useApp((st) => st.onboarded);
  const signUp = useApp((st) => st.signUp);

  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [agency, setAgency] = useState("");
  const [email, setEmail] = useState("");
  const [rera, setRera] = useState("");
  const [showPhoneErr, setShowPhoneErr] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<null | "send" | "google" | "create">(null);
  const [leaving, setLeaving] = useState(false);
  const phoneRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const laterRef = useRef<HTMLDetailsElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const reraRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const needsOnboarding = !onboarded && !user;

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { if (needsOnboarding) router.replace("/onboarding?next=/signup"); }, [needsOnboarding, router]);
  useEffect(() => {
    if (leaving) return;
    if (step === "phone") phoneRef.current?.focus();
    if (step === "name") nameRef.current?.focus();
  }, [step, leaving]);

  const mobile = normalizeMobile(phone);
  const phoneErr = mobile ? undefined : t("err.phone");
  const errors = {
    name: name.trim().length >= 2 ? undefined : t("err.name"),
    email: !email.trim() || isEmail(email) ? undefined : t("err.email"),
    rera: !rera.trim() || isReraAgent(rera) ? undefined : t("err.rera"),
  };
  const err = (k: keyof typeof errors) => (submitted || touched[k] ? errors[k] : undefined);
  const touch = (k: string) => () => setTouched((x) => ({ ...x, [k]: true }));

  const finish = (u: Parameters<typeof signUp>[0]) => {
    setLeaving(true);
    signUp(u);
    router.replace(WELCOME);
  };

  if (needsOnboarding) return <div className={s.skel} aria-hidden="true"><div className="skeleton" style={{ width: 96, height: 22 }} /></div>;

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

  const sendCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneErr) { setShowPhoneErr(true); phoneRef.current?.focus(); return; }
    setBusy("send");
    timer.current = window.setTimeout(() => { setBusy(null); setStep("otp"); }, MOCK_DELAY.send);
  };

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (errors.name) { nameRef.current?.focus(); return; }
    if (errors.email || errors.rera) {
      if (laterRef.current) laterRef.current.open = true;
      (errors.email ? emailRef : reraRef).current?.focus();
      return;
    }
    setBusy("create");
    finish({
      name: name.trim(),
      agency: agency.trim(),
      email: email.trim().toLowerCase(),
      phone: formatMobile(mobile ?? ""),
      reraAgentNo: rera.trim() ? rera.trim().toUpperCase() : undefined,
    });
  };

  const shownPhoneErr = showPhoneErr ? phoneErr : undefined;

  return (
    <>
      <div className={s.brandRow}>
        <Logo />
        <span className={s.step}>{t("step3", { n: STEP_N[step] })}</span>
      </div>

      {step === "otp" && (
        <OtpStep
          dest={formatMobile(mobile ?? "")}
          submitLabel={t("otp.verifyNext")}
          onBack={() => setStep("phone")}
          onVerified={() => setStep("name")}
        />
      )}

      {step === "phone" && (
        <>
          <h1 className={s.heading}>{t("signup.title")}</h1>
          <p className={s.sub}>{t("signup.sub2")}</p>
          <span className={s.bonus}>◆ {t("bonus")}</span>

          <form className={`${s.form} ${s.formTop}`} onSubmit={sendCode} noValidate>
            <Field id="signup-phone" label={t("phone")} error={shownPhoneErr}>
              <div className={s.prefixWrap} dir="ltr">
                <span className={s.prefix}>+91</span>
                <input
                  ref={phoneRef}
                  id="signup-phone"
                  className={`input ${s.input}`}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder={t("phone.ph")}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onBlur={() => phone && setShowPhoneErr(true)}
                  aria-invalid={shownPhoneErr ? true : undefined}
                  aria-describedby={describedBy("signup-phone", { error: shownPhoneErr })}
                />
              </div>
            </Field>
            <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy !== null} aria-busy={busy === "send"}>
              {busy === "send" ? <><Spinner /> {t("sending")}</> : <>{t("sendCode")} <ArrowRight /></>}
            </button>
          </form>

          <div className={s.divider}>{t("or")}</div>
          <button type="button" className={`btn btn-outline btn-lg btn-block ${s.googleAlt}`} onClick={google} disabled={busy !== null} aria-busy={busy === "google"}>
            {busy === "google" ? <><Spinner /> {t("google.busy")}</> : <><GoogleIcon /> {t("google")}</>}
          </button>

          <p className={s.legal}>{t("legal")}</p>
          <p className={s.switch}>
            {t("signup.have")}
            <Link href="/signin">{t("signup.signin")}</Link>
          </p>
        </>
      )}

      {step === "name" && (
        <>
          <h1 className={s.heading}>{t("name.title")}</h1>
          <p className={s.sub}>{t("name.sub")}</p>
          <p className={s.hello}><Check size={14} /> <span>{t("verified", { phone: formatMobile(mobile ?? "") })}</span></p>

          <form className={`${s.form} ${s.formTop}`} onSubmit={create} noValidate>
            <Field id="signup-name" label={t("name")} error={err("name")}>
              <input
                ref={nameRef}
                id="signup-name"
                className={`input ${s.input}`}
                type="text"
                autoComplete="name"
                placeholder={t("name.ph")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onBlur={touch("name")}
                aria-invalid={err("name") ? true : undefined}
                aria-describedby={describedBy("signup-name", { error: err("name") })}
              />
            </Field>

            <details className={s.later} ref={laterRef}>
              <summary>
                <span>{t("later.title")}<small>{t("later.sub")}</small></span>
                <Chevron />
              </summary>
              <div className={s.laterBody}>
                <Field id="signup-agency" label={t("agency")} optional={t("optional")}>
                  <input id="signup-agency" className={`input ${s.input}`} type="text" autoComplete="organization" placeholder={t("agency.ph")} value={agency} onChange={(e) => setAgency(e.target.value)} />
                </Field>
                <Field id="signup-rera" label={t("rera")} optional={t("optional")} help={t("rera.help")} error={err("rera")}>
                  <input
                    ref={reraRef}
                    id="signup-rera"
                    className={`input ${s.input}`}
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder={t("rera.ph")}
                    value={rera}
                    onChange={(e) => setRera(e.target.value)}
                    onBlur={touch("rera")}
                    dir="ltr"
                    style={{ fontFamily: "var(--font-mono)", textTransform: "uppercase" }}
                    aria-invalid={err("rera") ? true : undefined}
                    aria-describedby={describedBy("signup-rera", { error: err("rera"), help: true })}
                  />
                </Field>
                <Field id="signup-email" label={t("email")} optional={t("optional")} error={err("email")}>
                  <input
                    ref={emailRef}
                    id="signup-email"
                    className={`input ${s.input}`}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder={t("email.ph")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={touch("email")}
                    dir="ltr"
                    aria-invalid={err("email") ? true : undefined}
                    aria-describedby={describedBy("signup-email", { error: err("email") })}
                  />
                </Field>
              </div>
            </details>

            <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy !== null} aria-busy={busy === "create"}>
              {busy === "create" ? <><Spinner /> {t("creating")}</> : <>{t("signup.submit")} <ArrowRight /></>}
            </button>
            <p className={s.legal} style={{ marginTop: 0 }}>{t("later.settings")}</p>
          </form>
        </>
      )}
    </>
  );
}
