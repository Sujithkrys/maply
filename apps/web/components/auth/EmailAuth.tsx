"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { useApp } from "@/lib/store";
import { useT } from "@/lib/i18n";
import { auth } from "@/lib/i18n/dict/auth";
import { backend } from "@/lib/i18n/dict/backend";
import { supa } from "@/lib/supabase/client";
import { Logo } from "@/components/Logo";
import { AlreadySignedIn } from "./AlreadySignedIn";
import { Field, describedBy } from "./Field";
import { ArrowRight, Check, Info, Spinner } from "./icons";
import { isEmail, safeNext } from "./validate";
import { useCaptcha } from "./Captcha";
import { isPhoneLogin } from "@/lib/supabase/env";
import { startPhoneLogin } from "@/lib/backend/phone";
import s from "./auth.module.css";

/**
 * Backend-mode auth (Supabase email + password). The phone-OTP flows in SignInFlow/SignUpFlow
 * stay for mock mode; app/signin + app/signup pick one with isBackend().
 * After a successful sign-in, BackendSync loads the account; AppShell waits for it.
 */

const MIN_PW = 8;
const WELCOME = "/app?welcome=1";
const origin = () => window.location.origin;
/**
 * Where a sign-up confirmation link lands (PKCE fallback when the email templates still use
 * {{ .ConfirmationURL }}): sign in, then the dashboard's welcome banner. With the token_hash
 * templates (README) the link goes through /auth/confirm instead and works on any device.
 */
const confirmRedirect = () => `${origin()}/signin?confirmed=1&next=${encodeURIComponent(WELCOME)}`;

/** Supabase auth error -> backend dict key (never show raw server text). */
function errKey(e: AuthError | Error | null | undefined): string {
  if (!e) return "err.generic";
  const code = "code" in e ? (e as AuthError).code : undefined;
  const status = "status" in e ? (e as AuthError).status : undefined;
  if (e.name === "AuthRetryableFetchError" || /fetch|network/i.test(e.message)) return "err.network";
  if (code === "invalid_credentials") return "err.invalid";
  if (code === "email_not_confirmed") return "err.unconfirmed";
  if (code === "user_already_exists" || code === "email_exists") return "err.exists";
  if (code === "weak_password") return "err.weak";
  if (code === "captcha_failed" || /captcha/i.test(e.message)) return "err.captcha";
  if (code === "email_address_invalid") return "err.emailInvalid";
  if (status === 429 || code === "over_request_rate_limit" || code === "over_email_send_rate_limit") return "err.rate";
  return "err.generic";
}

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.5" />
      {off && <path d="M4 20L20 4" />}
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 4.6v4.2M8 11.2v.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function PasswordField({ id, label, value, onChange, error, autoComplete, inputRef, onBlur, placeholder }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string;
  autoComplete: "current-password" | "new-password"; inputRef?: React.Ref<HTMLInputElement>; onBlur?: () => void; placeholder?: string;
}) {
  const tb = useT(backend);
  const [show, setShow] = useState(false);
  return (
    <Field id={id} label={label} error={error}>
      <div className={s.pwWrap}>
        <input
          ref={inputRef}
          id={id}
          className={`input ${s.input}`}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, { error })}
          dir="ltr"
        />
        <button type="button" className={s.pwToggle} onClick={() => setShow((v) => !v)} aria-label={tb(show ? "password.hide" : "password.show")} aria-pressed={show}>
          <EyeIcon off={show} />
        </button>
      </div>
    </Field>
  );
}

function FormError({ k, children }: { k: string | null; children?: React.ReactNode }) {
  const tb = useT(backend);
  if (!k) return null;
  return (
    <div className={s.formError} role="alert">
      <span><AlertIcon /><span>{tb(k)}</span></span>
      {children}
    </div>
  );
}

/** "Resend confirmation email" with a short cooldown (the free plan sends only a few emails per hour). */
function ResendConfirm({ email }: { email: string }) {
  const tb = useT(backend);
  const captcha = useCaptcha(useApp((st) => st.locale));
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [err, setErr] = useState<string | null>(null);
  const resend = async () => {
    if (captcha.missing) { setErr("err.captcha"); setState("error"); return; }
    setState("busy");
    const { error } = await supa().auth.resend({ type: "signup", email, options: { emailRedirectTo: confirmRedirect(), captchaToken: captcha.token ?? undefined } });
    captcha.reset();
    if (error) { setErr(errKey(error)); setState("error"); return; }
    setState("sent");
  };
  if (state === "sent") return <p className={s.resent} role="status">{tb("resent")}</p>;
  return (
    <>
      <button type="button" className={s.linkBtn} onClick={resend} disabled={state === "busy" || !isEmail(email)} style={{ alignSelf: "flex-start" }}>
        {state === "busy" ? <><Spinner /> {tb("resend")}</> : tb("resend")}
      </button>
      {captcha.slot}
      {state === "error" && err && <span className={s.help} role="alert">{tb(err)}</span>}
    </>
  );
}

function PhoneIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M10.5 18.5h3" />
    </svg>
  );
}

/**
 * "Continue with phone" (phone.email SMS OTP), shown first when NEXT_PUBLIC_PHONE_EMAIL_CLIENT_ID
 * is set. Leaves for phone.email's page; /auth/phone finishes the sign-in. The email form below
 * stays as the fallback.
 */
function PhoneEntry({ next, name, agency, from }: { next: string; name?: string; agency?: string; from: "signin" | "signup" }) {
  const tb = useT(backend);
  const locale = useApp((st) => st.locale);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  // Back from phone.email can restore this page from the back/forward cache with busy=true
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) setBusy(false); };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  if (!isPhoneLogin()) return null;
  return (
    <div className={s.formTop} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <button
        type="button"
        className="btn btn-primary btn-lg btn-block"
        disabled={busy}
        aria-busy={busy}
        onClick={() => {
          setBlocked(false);
          setBusy(true);
          const opened = startPhoneLogin({ next, name, agency, locale, from }, () => setBusy(false));
          if (!opened) { setBusy(false); setBlocked(true); }
        }}
      >
        {busy ? <Spinner /> : <PhoneIcon />} {tb("phone.cta")}
      </button>
      {blocked && <p className={s.formError} role="alert"><span>{tb("phone.popup")}</span></p>}
      {from === "signin" && <p className={s.help} style={{ margin: 0, textAlign: "center" }}>{tb("phone.emailNote")}</p>}
      <div className={s.divider} style={{ margin: "12px 0 0" }}>{tb("phone.or")}</div>
    </div>
  );
}

/* ======================================================================================== */
/* /signin                                                                                  */
/* ======================================================================================== */

type SignInMode = "signin" | "forgot" | "forgotSent" | "newPassword";

export function EmailSignInFlow() {
  const t = useT(auth);
  const tb = useT(backend);
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const user = useApp((st) => st.user);
  const authPhase = useApp((st) => st.auth);
  const recovery = params.get("reset") === "1";
  const confirmed = params.get("confirmed") === "1";
  // an email link that did not produce a session: PKCE ?code= opened on another device or
  // browser, an expired/used link (?error_description=), or /auth/confirm refusing it
  const linkParam = params.has("code") || params.has("error") || params.has("error_description") || params.get("link") === "invalid";

  const [mode, setMode] = useState<SignInMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showErr, setShowErr] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [done, setDone] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);
  const captcha = useCaptcha(useApp((st) => st.locale));

  // arriving from the password-reset email: the recovery session is already active
  useEffect(() => { if (recovery && user) setMode("newPassword"); }, [recovery, user]);
  const linkFailed = linkParam && !user && authPhase === "out";
  // with phone sign-in first, don't pop the keyboard for the email fallback
  useEffect(() => { if (!leaving && (mode === "forgot" || (mode === "signin" && !isPhoneLogin()))) emailRef.current?.focus(); }, [mode, leaving]);

  const emailErr = isEmail(email) ? undefined : t("err.email");
  const pwErr = mode === "newPassword" ? (password.length >= MIN_PW ? undefined : tb("err.password")) : (password ? undefined : tb("err.password"));

  if (authPhase === "loading" && !leaving) {
    return <div className={s.skel} aria-hidden="true"><div className="skeleton" style={{ width: 96, height: 22 }} /></div>;
  }

  if (user && !leaving && mode !== "newPassword") {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <AlreadySignedIn user={user} onContinue={() => router.replace(next)} />
      </>
    );
  }

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErr(true);
    setFormErr(null);
    if (emailErr) { emailRef.current?.focus(); return; }
    if (!password) { pwRef.current?.focus(); return; }
    if (captcha.missing) { setFormErr("err.captcha"); return; }
    setBusy(true);
    const { error } = await supa().auth.signInWithPassword({ email: email.trim().toLowerCase(), password, options: { captchaToken: captcha.token ?? undefined } });
    captcha.reset();
    if (error) { setBusy(false); setFormErr(errKey(error)); return; }
    setLeaving(true);
    // BackendSync loads the account; AppShell shows its skeleton until auth is "in"
    if (useApp.getState().auth !== "in") useApp.setState({ auth: "loading" });
    router.replace(next);
  };

  const sendReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErr(true);
    setFormErr(null);
    if (emailErr) { emailRef.current?.focus(); return; }
    if (captcha.missing) { setFormErr("err.captcha"); return; }
    setBusy(true);
    const { error } = await supa().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${origin()}/signin?reset=1`, captchaToken: captcha.token ?? undefined });
    captcha.reset();
    setBusy(false);
    if (error && errKey(error) !== "err.generic") { setFormErr(errKey(error)); return; }
    setMode("forgotSent"); // same answer whether or not the account exists
  };

  const saveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setShowErr(true);
    setFormErr(null);
    if (pwErr) { pwRef.current?.focus(); return; }
    setBusy(true);
    const { error } = await supa().auth.updateUser({ password });
    setBusy(false);
    if (error) { setFormErr(errKey(error)); return; }
    setDone(true);
    setTimeout(() => { setLeaving(true); router.replace("/app"); }, 900);
  };

  const emailField = (
    <Field id="signin-email" label={t("email")} error={showErr ? emailErr : undefined}>
      <input
        ref={emailRef}
        id="signin-email"
        className={`input ${s.input}`}
        type="email"
        inputMode="email"
        autoComplete="email"
        placeholder={t("email.ph")}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        onBlur={() => email && setShowErr(true)}
        aria-invalid={showErr && emailErr ? true : undefined}
        aria-describedby={describedBy("signin-email", { error: showErr ? emailErr : undefined })}
        dir="ltr"
      />
    </Field>
  );

  if (mode === "newPassword") {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <h1 className={s.heading}>{tb("reset.new.title")}</h1>
        <p className={s.sub}>{tb("reset.new.sub")}</p>
        <form className={`${s.form} ${s.formTop}`} onSubmit={saveNewPassword} noValidate>
          <PasswordField id="reset-password" label={tb("password.new")} value={password} onChange={setPassword} error={showErr ? pwErr : undefined} autoComplete="new-password" inputRef={pwRef} placeholder={tb("password.ph")} />
          <FormError k={formErr} />
          {done && <p className={s.notice} role="status"><Check size={14} /><span>{tb("reset.done")}</span></p>}
          <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy || done} aria-busy={busy}>
            {busy ? <><Spinner /> {tb("reset.save")}</> : <>{tb("reset.save")} <ArrowRight /></>}
          </button>
        </form>
      </>
    );
  }

  if (mode === "forgot" || mode === "forgotSent") {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <h1 className={s.heading}>{tb("reset.title")}</h1>
        <p className={s.sub}>{tb("reset.sub")}</p>
        {mode === "forgotSent" ? (
          <div className={`${s.form} ${s.formTop}`}>
            <p className={s.notice} role="status"><Check size={14} /><span>{tb("reset.sent", { email: email.trim() })}</span></p>
            <button type="button" className="btn btn-outline btn-lg btn-block" onClick={() => { setMode("signin"); setShowErr(false); }}>{tb("confirm.back")}</button>
          </div>
        ) : (
          <form className={`${s.form} ${s.formTop}`} onSubmit={sendReset} noValidate>
            {emailField}
            {captcha.slot}
            <FormError k={formErr} />
            <button type="submit" className={`btn btn-primary btn-lg btn-block ${s.submit}`} disabled={busy} aria-busy={busy}>
              {busy ? <><Spinner /> {tb("reset.sending")}</> : <>{tb("reset.send")} <ArrowRight /></>}
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={() => { setMode("signin"); setShowErr(false); setFormErr(null); }}>{tb("confirm.back")}</button>
          </form>
        )}
      </>
    );
  }

  return (
    <>
      <div className={s.brandRow}><Logo /></div>
      <h1 className={s.heading}>{t("signin.title")}</h1>
      <p className={s.sub}>{isPhoneLogin() ? tb("phone.hint") : tb("signin.sub")}</p>

      <PhoneEntry next={next} from="signin" />
      <form className={`${s.form} ${s.formTop}`} onSubmit={signIn} noValidate>
        {linkFailed && !formErr && <p className={s.formError} role="alert"><span><AlertIcon /><span>{tb("err.link")}</span></span></p>}
        {confirmed && !linkFailed && !formErr && <p className={s.notice} role="status"><Check size={14} /><span>{tb("confirmed")}</span></p>}
        {emailField}
        <PasswordField id="signin-password" label={tb("password")} value={password} onChange={setPassword} error={showErr ? pwErr : undefined} autoComplete="current-password" inputRef={pwRef} />
        <div className={s.forgotRow}>
          <button type="button" className={s.linkBtn} onClick={() => { setMode("forgot"); setShowErr(false); setFormErr(null); }}>{tb("forgot")}</button>
        </div>
        {captcha.slot}
        <FormError k={formErr}>{formErr === "err.unconfirmed" && <ResendConfirm email={email.trim().toLowerCase()} />}</FormError>
        <button type="submit" className={`btn ${isPhoneLogin() ? "btn-outline" : "btn-primary"} btn-lg btn-block ${s.submit}`} disabled={busy || leaving} aria-busy={busy}>
          {busy || leaving ? <><Spinner /> {tb("signin.busy")}</> : <>{tb("signin.submit")} <ArrowRight /></>}
        </button>
      </form>

      <p className={s.legal}>{t("legal")}</p>
      <p className={s.switch}>
        {t("signin.new")}
        <Link href="/signup">{t("signin.create")}</Link>
      </p>
    </>
  );
}

/* ======================================================================================== */
/* /signup                                                                                  */
/* ======================================================================================== */

export function EmailSignUpFlow() {
  const t = useT(auth);
  const tb = useT(backend);
  const router = useRouter();
  const user = useApp((st) => st.user);
  const authPhase = useApp((st) => st.auth);
  const onboarded = useApp((st) => st.onboarded);
  const locale = useApp((st) => st.locale);

  const [name, setName] = useState("");
  const [agency, setAgency] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [formErr, setFormErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);
  const captcha = useCaptcha(locale);

  const needsOnboarding = authPhase !== "loading" && !onboarded && !user;
  useEffect(() => { if (needsOnboarding) router.replace("/onboarding?next=/signup"); }, [needsOnboarding, router]);
  useEffect(() => { if (!needsOnboarding && authPhase === "out" && !sentTo) nameRef.current?.focus(); }, [needsOnboarding, authPhase, sentTo]);

  const errors = {
    name: name.trim().length >= 2 ? undefined : t("err.name"),
    email: isEmail(email) ? undefined : t("err.email"),
    password: password.length >= MIN_PW ? undefined : tb("err.password"),
  };
  const err = (k: keyof typeof errors) => (submitted || touched[k] ? errors[k] : undefined);
  const touch = (k: string) => () => setTouched((x) => ({ ...x, [k]: true }));

  if (authPhase === "loading" || needsOnboarding) return <div className={s.skel} aria-hidden="true"><div className="skeleton" style={{ width: 96, height: 22 }} /></div>;

  if (user && !leaving) {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <AlreadySignedIn user={user} onContinue={() => router.replace("/app")} />
      </>
    );
  }

  if (sentTo) {
    return (
      <>
        <div className={s.brandRow}><Logo /></div>
        <span className={s.mail} aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 7l8.5 6 8.5-6" /></svg>
        </span>
        <h1 className={s.heading}>{tb("confirm.title")}</h1>
        <p className={s.sub}>{tb("confirm.body", { email: sentTo })}</p>
        <div className={`${s.form} ${s.formTop}`}>
          <p className={s.hint}><Info /><span><ResendConfirm email={sentTo} /></span></p>
          <Link href="/signin" className="btn btn-primary btn-lg btn-block">{tb("confirm.back")} <ArrowRight /></Link>
        </div>
      </>
    );
  }

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setFormErr(null);
    if (errors.name) { nameRef.current?.focus(); return; }
    if (errors.email) { emailRef.current?.focus(); return; }
    if (errors.password) { pwRef.current?.focus(); return; }
    if (captcha.missing) { setFormErr("err.captcha"); return; }
    setBusy(true);
    const mail = email.trim().toLowerCase();
    const { data, error } = await supa().auth.signUp({
      email: mail,
      password,
      // read by the handle_new_user trigger (profile + default branding); keep it minimal (DPDP)
      options: { data: { name: name.trim(), agency: agency.trim(), locale }, emailRedirectTo: confirmRedirect(), captchaToken: captcha.token ?? undefined },
    });
    captcha.reset();
    if (error) { setBusy(false); setFormErr(errKey(error)); return; }
    if (!data.session) { setBusy(false); setSentTo(mail); return; } // email confirmation is on
    setLeaving(true);
    if (useApp.getState().auth !== "in") useApp.setState({ auth: "loading" });
    router.replace(WELCOME);
  };

  return (
    <>
      <div className={s.brandRow}><Logo /></div>
      <h1 className={s.heading}>{t("signup.title")}</h1>
      <p className={s.sub}>{isPhoneLogin() ? tb("phone.hint") : tb("signup.sub")}</p>
      <span className={s.bonus}>{t("bonus")}</span>

      <PhoneEntry next={WELCOME} from="signup" name={name.trim().length >= 2 ? name.trim() : undefined} agency={agency.trim() || undefined} />
      <form className={`${s.form} ${s.formTop}`} onSubmit={create} noValidate>
        <Field id="signup-name" label={t("name")} error={err("name")}>
          <input ref={nameRef} id="signup-name" className={`input ${s.input}`} type="text" autoComplete="name" placeholder={t("name.ph")} value={name} maxLength={120}
            onChange={(e) => setName(e.target.value)} onBlur={touch("name")} aria-invalid={err("name") ? true : undefined} aria-describedby={describedBy("signup-name", { error: err("name") })} />
        </Field>
        <Field id="signup-agency" label={t("agency")} optional={t("optional")}>
          <input id="signup-agency" className={`input ${s.input}`} type="text" autoComplete="organization" placeholder={t("agency.ph")} value={agency} maxLength={120} onChange={(e) => setAgency(e.target.value)} />
        </Field>
        <Field id="signup-email" label={t("email")} error={err("email")}>
          <input ref={emailRef} id="signup-email" className={`input ${s.input}`} type="email" inputMode="email" autoComplete="email" placeholder={t("email.ph")} value={email}
            onChange={(e) => setEmail(e.target.value)} onBlur={touch("email")} dir="ltr" aria-invalid={err("email") ? true : undefined} aria-describedby={describedBy("signup-email", { error: err("email") })} />
        </Field>
        <PasswordField id="signup-password" label={tb("password")} value={password} onChange={setPassword} error={err("password")} autoComplete="new-password" inputRef={pwRef} onBlur={touch("password")} placeholder={tb("password.ph")} />
        {captcha.slot}
        <FormError k={formErr}>{formErr === "err.exists" && <Link href="/signin" className={s.linkBtn} style={{ alignSelf: "flex-start" }}>{t("signup.signin")}</Link>}</FormError>
        <button type="submit" className={`btn ${isPhoneLogin() ? "btn-outline" : "btn-primary"} btn-lg btn-block ${s.submit}`} disabled={busy || leaving} aria-busy={busy}>
          {busy || leaving ? <><Spinner /> {tb("signup.busy")}</> : <>{tb("signup.submit")} <ArrowRight /></>}
        </button>
        <p className={s.legal} style={{ marginTop: 0 }}>{t("legal")}</p>
      </form>

      <p className={s.switch}>
        {t("signup.have")}
        <Link href="/signin">{t("signup.signin")}</Link>
      </p>
    </>
  );
}
