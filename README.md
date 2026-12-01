# maply (pilot name)

Real-estate presentation studio for brokers: plot layouts, facing and Vastu sheets, location maps, live 3D plots and flats, and a shareable client link. Accounts, credits, scenes and client links are stored in Supabase; projects and units are still mock data.

## Run it on your computer

You need **Node.js 20.9 or newer** (22 recommended, from https://nodejs.org) and git.

```bash
git clone -b claude/peaceful-edison-7gygz7 https://github.com/Sujithkrys/maply.git
cd maply
npm install
npm run dev
```

Then open **http://localhost:3000** in your browser. Keep the terminal window open while you use the site; closing it stops the site.

Good pages to start with:
- http://localhost:3000 (landing page)
- http://localhost:3000/signup (create an account with email and password, gets 30 free credits)
- http://localhost:3000/s/k7p2m9 (what a client sees when a broker shares a plot)
- http://localhost:3000/s/q4w8z1 (client link for two flats)

## Backend (Supabase)

`apps/web/.env` is committed and points the app at the maply Supabase project (region Mumbai). Both
values in it are public by design: the publishable key only allows what Row Level Security allows
(schema and policies in `supabase/migrations`). Never put a secret key in `.env`; machine-specific
overrides go in `apps/web/.env.local` (gitignored). See `apps/web/.env.example`.

- **Mock mode:** leave `NEXT_PUBLIC_SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` empty
  (for example in `.env.local`) and the app runs exactly like the offline pilot, with phone-OTP mock
  sign-in and everything stored in your browser. The switch is `isBackend()` in `apps/web/lib/supabase/env.ts`.
- **Demo client links:** `/s/k7p2m9` and `/s/q4w8z1` are static demo pages in both modes (no database
  rows, no demo account, views not recorded). Real links have 12-character tokens made by the database.
- **First sign-in on a browser used for the offline pilot:** the app offers a one-time import of that
  browser's scenes, client links and branding (once per browser, listing the client names first).
- **Limits per account** (database triggers, error 54000): 300 3D scenes, 200 new client links a day
  and 2000 in total, 5000 outputs, 500 private files of up to 10 MB, 10 logos of up to 1 MB, and
  3000 recorded client views a day across all links.
- **Logos** live in the public `brand` bucket under random names (no account id, no listing); every
  other upload is in the private `uploads` bucket, readable only by its owner.

### Auth dashboard settings (not in SQL; set them in the Supabase dashboard)

Real brokers cannot sign up until the first two are done: confirmation emails come from the
built-in mailer, which only reaches team addresses and sends a few emails an hour.

1. **Auth > SMTP Settings:** add a custom SMTP sender (Resend, Amazon SES or Postmark), then raise
   **Auth > Rate Limits > emails per hour**.
2. **Auth > URL Configuration:** Site URL = the production origin. Redirect URLs: only paths on that
   origin, `<origin>/signin**` and `<origin>/auth/confirm**` (the app sends `/signin?confirmed=1&next=…`
   and `/signin?reset=1`), plus `http://localhost:3000/**` while developing. No wildcard hosts.
3. **Auth > Email Templates:** link to `/auth/confirm` with a token hash, so links work on any
   device (the default PKCE `?code=` links only work in the browser that asked for them):
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup&next=/app?welcome=1`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`
   - Change email: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change`
4. **Auth > Providers > Email:** minimum password length 8 or more, with lowercase, uppercase and
   digits required. (Leaked-password protection needs the Pro plan.)
5. **Captcha before credits pay for real AI work:** Auth > Bot and Abuse Protection > Cloudflare
   Turnstile (free), with the secret key entered there; then set the public site key in
   `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (`apps/web/.env`) and redeploy. Sign-up, sign-in, password
   reset and resend then send a captcha token. The 30 welcome credits are already granted only once
   per mailbox (Gmail dots and `+tags` count as the same inbox).

Until 1 and 2 are done, onboard pilot brokers by hand, or turn email confirmation off together with
captcha.

### Phone sign-in (phone.email, free SMS OTP)

- `NEXT_PUBLIC_PHONE_EMAIL_CLIENT_ID` (public, in `apps/web/.env`) turns on "Continue with phone" on
  /signin and /signup. Email + password stays as the fallback.
- Flow: the browser goes to `www.phone.email/auth/log-in?client_id=…&redirect_url=<origin>/auth/phone`;
  phone.email sends the SMS and redirects back with `?access_token=`. `/auth/phone` posts it to the
  Edge Function `supabase/functions/phone-login` (deployed with verify_jwt off; it does its own
  checks), which asks phone.email's `getuser` API who verified (bound to our client id), accepts
  each token once (`public.phone_login_nonces`), finds or creates the account
  `<digits>@phone.maply.invalid` (reserved TLD, never mailed) and returns a one-time token hash the
  browser trades for a session with `verifyOtp`.
- First phone sign-in: profile phone and branding WhatsApp are set to the verified number, the
  broker is asked for a name, and gets the 30 welcome credits once per number.
- phone.email dashboard: set **Domain URL** to the production origin (e.g. the Vercel domain) so
  the redirect back to `/auth/phone` is accepted. The phone.email API key is not used anywhere.
- `phone-login-selftest` is a retired test function that always answers 410; delete it in the
  Supabase dashboard (Edge Functions) when convenient.

## Layout
- `apps/web`: the Next.js website (landing, sign in, broker app, client link, 3D studio)
- `design`: design tokens and style guide (Okara-inspired)
- `docs`: research, product specs, 3D art direction
