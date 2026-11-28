# Okara design system, as measured (reference for maply)

**Captured** 27 Nov 2026 from okara.ai: 28 page templates at desktop (1440) and mobile (iPhone 13) sizes, plus video of the home, pricing, agents, UTM tool, docs and login pages. Computed styles were read in the browser. Capture scripts are in [`reference/`](reference/), and compressed captures in [`reference/okara/`](reference/okara/). These are internal reference only: don't publish them.

**Not captured:** the logged-in app (it needs an account) and images served from `cdn.sanity.io` (blocked in the capture environment, so customer logos and blog images show as broken). The best view of the app is the **product mock on the homepage, which is real HTML** (`pages/desktop-home.jpg`, first screen). The docs site is Mintlify and has its own look, so don't treat it as the brand.

## 1. Foundations

**Stack:** Next.js (App Router), Tailwind, shadcn-style HSL CSS variables, CSS keyframe animations. No Framer Motion, GSAP or Lenis was detected.

### Typography
| Role | Font | Size / line-height | Weight | Tracking | Where |
|---|---|---|---|---|---|
| Hero h1 | Sora | 60 / 63 | 600 | −2.4px (−0.04em) | "Meet Okara, the AI CMO." |
| Section h2 | Sora | 40 / 46 | 500 | −1.2px | "Okara researches and prepares…" |
| Pull quote | Sora | 34 / 44 | 400 | −0.85px | testimonial |
| Stat | Sora | 36 / 36 | 500 | −1.44px | "385K+" |
| Doc / card title | Sora | 26 / 39 | 600 | −0.78px | "Product Information" |
| Agent / list title | Sora | 17 / 25.5 | 500 | −0.34px | "Reddit Agent" (inactive items are #9A9EA6) |
| Lead | DM Sans | 19 / 29.5 | 400 | −0.15px | colour #6B7079 |
| Body | DM Sans | 16 / 24 | 400 | 0 | |
| UI | DM Sans | 14 / 21 | 400–500 | 0 | nav, chips, buttons |
| FAQ question | DM Sans | 17 / 25.5 | 500 | −0.25px | padding 22px 0 |
| Caption | DM Sans | 12–13 / 1.5 | 400 | 0 | "Free to start · No credit card required" |
| Eyebrow | JetBrains Mono | 12 / 18 | 400 | +0.24px | UPPERCASE. Okara precedes it with a 6px black square; maply drops it (house rule: no dot before any label) |
| Mono label | JetBrains Mono | 11 / 16.5 | 500 | +0.66px | UPPERCASE: "SOCIAL", "TOOLS" |
| Badge | JetBrains Mono | 10.5 | 400 | +0.63px | UPPERCASE white on #16171A pill |
| Login flourish | ui-serif | 26 | 700 | −0.65px | "AI CMO" with an italic "for growth" (Okara only; maply does NOT use serif or italic type, founder decision 28 Nov 2026: Sora for display) |

### Colour
| Token | Value | Use |
|---|---|---|
| background (oatmeal-50) | #FAFAF9 | page |
| card | #FFFFFF | frame and cards |
| ink | #16171A | text, primary button |
| ink-2 | #3B3E44 | nav, links |
| ink-3 | #6B7079 | lead, eyebrows |
| ink-4 | #9A9EA6 | placeholders, inactive |
| line | #E8E8EA | UI borders |
| oatmeal-400 | #E4DDCD | page-frame hairlines, login borders |
| oatmeal-600 | #726A5A | muted text on sand (login) |
| dark section | #110F0E, text #F3F0EC | "Connect your stack" band, login side panel (#121212) |
| chat-mock dark | #212121, radius 18 | MCP card |
| accent red | hsl(0 100% 70%) | charts, focus ring on sidebar |
| aqua green | hsl(171 100% 35%) | charts |
| status green | #34BC48, #16A34A | up-arrows, "connected", checkmarks |
| sale red | #DC2626 | "$13,000+" |

The full oatmeal ramp is in `tokens.css`, converted from Okara's HSL variables.

### Shape, depth, motion
- **Radius:** 8px base (`--radius: .5rem`). Buttons 9–10px, input group 12px, dark cards 18px, chips 99px.
- **Shadows:**
  - primary button: `inset 0 1px 0 rgba(255,255,255,.12), 0 1px 2px rgba(0,0,0,.18)`
  - hero input: `0 1px 2px rgba(0,0,0,.04), 0 4px 14px -6px rgba(0,0,0,.08)`
  - floating art: `0 24px 60px -24px rgba(22,23,26,.22)`
  - dark card: `0 30px 60px -30px rgba(0,0,0,.45)`
- **Motion:**
  - hover: 0.2s ease (colour, border, background)
  - reveal: opacity + transform, 0.8s `cubic-bezier(.2,.7,.2,1)`
  - accordion: `grid-template-rows` 0.45s
  - marquee and ticker keyframes; "stair-rise" and "shimmer" for loading states

## 2. Layout signatures (what makes it feel premium)
1. **Ruled page frame.** Content sits in a ~1344px column with 1px oatmeal side rules. Horizontal rules end in small "+" crosshairs at the frame edges.
2. **Hairline grids.** Logo wall, stats and tool cards share borders like a spreadsheet, with no gaps and no shadows.
3. **Mono eyebrows** ("■ STEP 1 — RESEARCH") above every section title.
4. **Product as hero.** The first screen after the hero is a large, real-HTML app mock. Feature sections pair copy with an app card floating on an illustration.
5. **Engraved illustrations.** Blue linocut on paper texture (jellyfish, waves) plus a vertical ruler of tick marks. This is Okara's own art. **maply must not reuse it.** The style guide uses a cadastral survey-line motif instead.
6. **Input-as-CTA.** The hero action is a URL field with an embedded dark "Start Free →" button, and a caption below.
7. **Numbered list + detail panel.** Agents are listed 01–09; the active one shows a description and link, and the rest are greyed out.
8. **Dark band** once per page, carrying an integration flow diagram (inputs → logo hub → outputs).
9. **Comparison and pricing tables:** checkmarks in green rings, mono column headers, a sticky plan header.
10. **Footer:** mono column headings, 14px links, and a Light/Dark segmented toggle.

## 3. App UI (from the homepage mock and login)
- **Top bar:** dark (#16171A) with live KPI ticker items ("142 active now", "Visitors 24.6K ↑18.4%") and a 7d/30d segmented control.
- **Left sidebar:** about 200px on the oatmeal-100 surface. Grouped by mono labels (SOCIAL / ORGANIC / CAMPAIGNS), 13px items with brand-colour icons, and the user card at the bottom ("john.doe · Pro plan").
- **Centre:** document-style workspace with sections (Competitors, Files, General instructions) built from chip tiles (domain plus favicon, 8px radius) and dashed "+ Add" tiles.
- **Right:** a chat panel with an empty state (pixel logo, "Hi, I'm your AI CMO…"), suggestion chips, and a composer ("Ask me anything… Type @ to add an agent") with attach, @ and tool icons and a round send button.
- **Login:** a split card (white form plus dark marketing panel), a Google button on an oatmeal-50 fill with an oatmeal border, and a black full-width "Continue with email →".

## 4. What maply takes, and what it changes
**Takes:** fonts (OFL), oatmeal neutrals, ink primary, radii, shadows, mono eyebrows and labels, ruled frame, hairline grids, input-as-CTA, product-as-hero, dark band, numbered list + detail panel, segmented controls, split login, light/dark modes.

**Changes:**
- **Own accent** (survey teal #0F766E) and real-estate status colours.
- **Own illustration motif** (survey and cadastral linework, layout sheets).
- **Own logo and copy.**
- **Indic font fallbacks** (Noto Sans Telugu/Devanagari).
- **Denser app chrome** for maps and 3D: 13–14px UI, 32–36px controls, an edge-to-edge canvas.
- **No marketing popups:** no countdown banners or sales-chat toasts. These are the main complaints about Okara.

**Why the changes matter:** identical fonts, palette and layout signatures plus Okara's illustrations would read as a clone. With our own accent, art and copy, the same language reads as premium and original.

See the live result: [`styleguide.html`](styleguide.html), using tokens from [`tokens.css`](tokens.css).
