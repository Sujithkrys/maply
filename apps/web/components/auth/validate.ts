/** Mock-auth validation helpers (client only, no network). */

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());

/** Normalise an Indian mobile number to its 10 digits, or null if invalid. Accepts "+91", "91" and "0" prefixes. */
export function normalizeMobile(v: string): string | null {
  let d = v.replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export const formatMobile = (ten: string) => `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;

/** RERA agent registration numbers vary by state (e.g. A02400004567, AG/KA/RERA/1251/...); keep the check permissive. */
export const isReraAgent = (v: string) => /^[A-Za-z0-9/\-]{6,30}$/.test(v.trim());

/** Only allow same-origin relative redirects. */
export function safeNext(next: string | null, fallback = "/app") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

export const MOCK_DELAY = { send: 700, verify: 900, google: 650 } as const;
