# Build round 2: improvements from the business research

Read `docs/research/business/00-synthesis-and-plan.md` §3 first, then the report sections referenced in your task (04 services benchmark, 05 UX, 02 buyer journey, 03 developers/CP, 06 gaps).

## Rules for every builder
- App: `/home/user/maply/apps/web` (Next.js 16.4 App Router, React 19.3, TS strict, three 0.187, R3F 9.8, drei 10.7, maplibre 6.18, zustand 5). **No new npm dependencies.** Check `node_modules/next/dist/docs/` if unsure about a Next API (client pages: `useParams()`).
- Design language: `design/okara-reference.md`, `app/globals.css` primitives, tokens only (dark mode must work), mobile-first at 390 px with no horizontal scroll, premium and calm. Inline SVG icons, no emoji.
- i18n: every string goes through `useT()` with your namespace dict (`lib/i18n/dict/*.ts`). **en, hi and te must be complete.** Other locales fall back to English.
- Store (`lib/store.ts`) already has: `branding` (color, logoText, whatsapp, reraExpiry, outputLocale, showDeveloperName), `links: ShareLink[]` (token, unitIds, clientName, clientLocale, createdAt, views[{ts,seconds,sections}]), `createLink`, `recordView`, `deleteLink`, `setBranding`, `onboarded`, `setOnboarded`, plus credits/outputs/scenes/user/locale/theme. **Only the core agent may edit `lib/store.ts`.** Everyone else reads it.
- Shared mock data `lib/mock.ts`: read-only for all. If you need derived data (drive times, infrastructure, rate tables, approval parsing), create it in your own `lib/` module.
- **Compliance on every client-facing output:** project RERA number and Authority website, agent RERA number (`user.reraAgentNo`), approval line shown as "declared by developer", facing definition where facing appears, `label.ai` on 3D/AI visuals, `label.indicative` on plot boundaries. If a project has no RERA number, show a red "RERA registration not stated" banner and block client exports.
- Verify only with `npx tsc --noEmit --incremental false` (zero errors). **Do not run next dev or next build** (other agents share the folder). No git.
- Final message: files created/changed, what's done, anything unfinished.

## Agent A: core (owns `lib/store.ts`, `components/app/**`, `app/app/page.tsx`, `app/app/projects/**`, `app/app/units/page.tsx`, `app/app/units/[unit]/page.tsx`, `app/app/outputs/**`, `app/app/credits/**`, new `app/app/compare/**`, new `app/app/links/**`, new `app/app/settings/**`, new `app/s/**`, new `components/share/**`, new `components/compliance/**`, new `lib/cost.ts`, `lib/i18n/dict/app.ts`, new `lib/i18n/dict/share.ts`)
1. **`components/compliance/ComplianceStrip.tsx`** (shared, exported for other agents to import later). Inputs: project, unit, user, compact?. Renders the compliance block above. Also export `useCompliance(project)` → `{ ok, issues[] }`. Add mock projects' approval parsing (authority + number) in `lib/compliance.ts`.
2. **Confirm-before-spend sheet** (`components/app/ConfirmSpend.tsx`): bottom sheet showing service name, "◆50 ≈ ₹50", balance before and after, Confirm/Cancel. Use it in ServiceRunner and anywhere credits are spent in your area. Show ₹ next to credit amounts.
3. **Unit Room: client link page `/s/[token]`** (public, no AppShell, no login).
   - Mobile-first, under 100 KB of our JS beyond the framework where possible, in the link's `clientLocale` (render with that locale **without** changing the broker's app locale).
   - Content: broker header (photo initials, name, agency, agent RERA number), each unit as a card (layout presentation SVG or floor plan, key facts with a facing definition, Vastu headline, top distances, price "indicative", status), the compliance strip, big sticky **Call** and **WhatsApp the broker** buttons, a DPDP notice line ("The broker can see that this page was opened").
   - Track a view on load and on unload: seconds plus the sections scrolled into view (IntersectionObserver), via `recordView`.
4. **Links manager `/app/links`** plus a "Share with client" flow from the unit page and the units list. Pick units (1–4), client name and client language, create the link, then: copy, WhatsApp (wa.me with link and text in the client language), and a preview button. The list shows views ("Viewed 2× · last 26 Nov 18:02 · 3m 32s · looked at: layout, 3D, cost"), a **Claude-style follow-up draft** (mock template in the client's language based on the sections viewed) with a "Send on WhatsApp" button, and delete. Add "Links" to the AppShell nav (you may edit `components/AppShell.tsx` for that one change).
5. **Deal sheet `/app/compare`.**
   - Choose 2–4 units from the shortlist. Side-by-side facts plus an **all-in cost** table built from `lib/cost.ts`: base price, PLC, floor rise (flats), club/corpus (flats), GST (5% under-construction flats, 0 for plots and ready flats), stamp duty, transfer duty and registration (Telangana table, `effectiveFrom` date and source note, editable %), total, and EMI (rate, tenure, down payment sliders).
   - Label everything "indicative, confirm with your CA/bank". Plus Share (a link with those units) and Download PNG.
6. **Branding kit `/app/settings`:** initials/logo text, brand colour (6 presets), photo initials, WhatsApp number, agent RERA number and expiry (warning if within 60 days), default output language, "show developer name" toggle, with a live preview of a one-pager header. Use it in outputs you own (unit page header, Unit Room).
7. **Batch actions** in `/app/units`: multi-select, then "Share N units" (creates one link) and "Compare".
8. **Honest dashboard:** replace mock KPI "client link opens" with real numbers from `links`. Add a "Client activity" card (latest views) and a "Links" quick action.
9. Units list and project page: show a small "Approval / RERA" chip per project, and the red banner when RERA is missing (add none-missing projects? leave the mock data as is; just support the state).

## Agent B: sheets (owns `components/map/**`, `components/onepager/**`, `app/app/units/[unit]/map/**`, `app/app/units/[unit]/onepager/**`, `lib/vastu.ts`, new `lib/drive.ts`, new `lib/infra.ts`, `lib/i18n/dict/sheets.ts`)
1. **Vastu rewrite** (`lib/vastu.ts`): no penalising scores.
   - **8-way facing** from geometry plus the project's `layout.northDeg` (and flats' facing).
   - **8–10 deterministic checks** for plots, each favourable, neutral or attention, with a one-line remedy:
     - road side(s)
     - corner / T-junction proxy
     - shape regularity (rect = ok)
     - NE open space feasible (setback)
     - SW heavier
     - entrance pada suggestion from the 32-pada strip on the road side
     - kitchen SE / master SW feasibility for templates
     - slope "not known, ask"
   - Flats: main-door direction, balcony direction, kitchen zone, master bed zone, pooja zone (from `FLOORPLANS`), toilet-in-NE flag.
   - A **positive headline per facing** (e.g. "South-facing: plan the entrance in the auspicious padas S3–S4"). Present as cultural guidance.
2. **16-zone overlay** drawn on the plot rectangle (zoomed layout) and on the floor plan, plus the **32-pada entrance strip** on road sides with the suggested padas highlighted. The facing definition is printed: "Facing = side of the plot that touches the road" / for flats "= direction you face when stepping out of the main door" (state which convention).
3. **One-pager in 3 formats** from one template:
   - WhatsApp card 1080×1350 PNG (the default, ≤400 KB target)
   - story 1080×1920 PNG
   - A4 print/PDF

   Render to canvas from SVG/DOM; use a well-structured SVG composition so it rasterises cleanly. The **output language is chosen per output** (picker on the sheet) and **must not change the app locale** (use `translate(ns, locale, key)` directly). Default = `branding.outputLocale`.
4. **Sections for family:** "For parents" (Vastu headline + facing + location in their language), "For finance" (price, indicative all-in cost note, approvals for loan), "For legal check" (approval line, RERA number, documents to ask for; no legal opinion).
5. **WhatsApp file share:** the primary green button uses `navigator.share({ files: [png], text })` when `navigator.canShare` allows it, else downloads and opens wa.me with text. Apply it to the one-pager and the map.
6. **Map:**
   - `lib/drive.ts` estimates road km = straight-line × factor (1.3 urban / 1.4 peri-urban) and off-peak/peak minutes from a speed table. Label it "estimated drive time"; straight-line goes in small print.
   - `lib/infra.ts`: mock upcoming-infrastructure items near the 4 projects (e.g. "Regional Ring Road (RRR), proposed", "Metro Phase 2 Airport line, under construction", "Hardware Park, operational"). Each has kind, status (operational / under construction / proposed), source label and as-of date, drawn as a toggleable layer (lines/points) with status chips in the panel.
   - Add "Add client's place" (type a name; pick on map by tap) → distance and drive estimate.
7. Use `ComplianceStrip` from `components/compliance/` if it exists when you finish (Agent A is creating it); otherwise keep your existing footer, but make sure it includes everything listed in the compliance rule. Block exports when RERA is missing.

## Agent C: studio (owns `components/studio/**`, `app/app/studio/**`, `lib/scene/**`, `lib/i18n/dict/studio.ts`)
1. **Sun and time-of-day:** slider (6:00–19:00) plus presets (7 am / noon / 5 pm / dusk) and a month picker. Compute the sun direction from the project's lat/lng and date (simple solar position formula) and the scene's north. Drive the directional light, sky tint and shadows from it.
2. **Setback envelope** for plots: `lib/scene/bylaws.ts` holds a small versioned table for Telangana (HMDA/DTCP) by plot area and road width (front/rear/side setbacks, max height/floors, FAR), marked "indicative, verify with the sanctioned rules (GO Ms 168, amended)", with an as-of date. Draw the buildable envelope as a translucent volume and the setback lines on the ground. Show "Fits: G+1 3BHK ✓" chips for templates, and warn if a template exceeds the envelope.
3. **Camera-path video export:** 12–15 s orbit or fly-in recorded from the canvas with `MediaRecorder` (WebM; 9:16 and 1:1 choices), with an end card (broker name, phone, project RERA number, AI label). Show progress and download. Keep PNG export too.
4. **Lite mode:** auto-detect a low-end device (`deviceMemory` ≤ 4 or hardwareConcurrency ≤ 4, or the user toggles it) → dpr ≤ 1.25, shadows off, `frameloop="demand"`. Add a toggle in the toolbar.
5. **AI box:** a mic button using the Web Speech API (`te-IN` / `hi-IN` / `en-IN` per locale; hide it if unsupported), plus 4–6 tappable suggestion chips per unit kind. Keep 1 credit per command, with confirmation the first time only.
6. **Flats: eye-level walk-through**, a "Walk" camera preset at 1.6 m height that moves room to room via tappable hotspots on room centres, plus a furniture-fit warning when objects overlap walls (simple bounding check).
7. Keep everything working at 390 px. Respect the existing autosave/undo.

## Agent D: shell (owns `app/page.tsx`, `components/landing/**`, `app/signin/**`, `app/signup/**`, `components/auth/**`, `app/globals.css`, `app/tokens.css`, `components/Controls*`, `components/Providers.tsx`, new `app/onboarding/**`, new `components/onboarding/**`, `public/manifest.webmanifest` and icons, `app/layout.tsx`, `lib/i18n/dict/landing.ts`, `lib/i18n/dict/auth.ts`, new `components/HelpButton.tsx`)
1. **Phone-first auth:**
   - Sign-up: mobile → OTP → name. Everything else (agency, RERA, email) is optional and can be done later in Settings.
   - Sign-in defaults to +91 mobile, with an email tab.
   - **Single OTP input** with `autocomplete="one-time-code"`, `inputmode="numeric"`, paste support, and a WebOTP API attempt where available.
2. **Language-first screen** `/onboarding` (shown once on first visit to `/signup` or `/app` when `onboarded` is false):
   - Large native-script tiles for the 12 locales, pre-selected from `navigator.language`. Sets the locale and `setOnboarded(true)`.
   - Then a 3-card "how maply works" carousel and "Try the free sample project" (link to `/app/units/sunrise-meadows~42`).
3. **Accessibility and Indic typography:**
   - Tap targets ≥ 44 px on touch devices (media `(pointer: coarse)`).
   - Under `:lang(te)`, `:lang(hi)` and other Indic locales: body ≥ 16 px, no uppercase/letter-spacing on `.mono-label`/`.eyebrow`, line-height 1.6.
   - AA contrast for muted text.
   - Implement it all in `globals.css`/`tokens.css` without breaking the desktop look.
4. **Help button** (`components/HelpButton.tsx`): a floating button bottom-right (above the mobile tab bar) that opens a sheet with "WhatsApp support" (wa.me with the context of the current page pre-filled), "Request a call back", and 3 short "how to" items. Mount it in the root layout for `/app/*` and `/s/*`? **No: only `/app/*`.** Mount it via `components/Providers.tsx` by checking the pathname.
5. **PWA:** `public/manifest.webmanifest` (name, short_name, theme colours, icons 192/512 generated as simple SVG→PNG, or use SVG icons) linked in `app/layout.tsx` metadata. No service worker yet.
6. **Landing updates:** add sections for **Unit Room (client link with view tracking)**, the **Deal sheet** (compare and all-in cost), and **"Made for WhatsApp"** (card 1080×1350 / story / A4). Update the FAQ (privacy of view tracking; RERA compliance strip; Vastu as guidance). Add a ₹49 "Try" pack to pricing (`lib/services.ts` CREDIT_PACKS: you may add `{ id: "try", priceInr: 49, credits: 50 }`; the core agent will use it).
