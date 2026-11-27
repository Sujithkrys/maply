# 05 · UX research: designing maply for Indian brokers

Track: UX for the end user. Date: 2026-11-27. Method: about 21 web searches plus a code read of `apps/web` (app/, components/, lib/). Figures come from the search results cited inline. **UNVERIFIED** marks vendor claims, secondary blogs, or figures I could not confirm against a primary source.

---

## 1. Who we are designing for

**Primary persona: "Ravi", independent plot/flat broker, Hyderabad outskirts (Kokapet, Shadnagar, Tukkuguda).** He works 20-30 live units from 3-8 developer projects, often as a channel partner. He spends most of the day in the field: site visits, a car or two-wheeler, client calls.

| Dimension | What we know | Evidence |
|---|---|---|
| Market size | About 1.06 lakh RERA-registered agents in 2025 (+19% YoY). Estimates of all brokers run from 5-9 lakh up to about 20 lakh, so most are unregistered. | [eXp Realty India via Realty Today](https://therealtytoday.com/news/trending/indias-rera-registered-real-estate-agents-grow-19-in-2025-cross-100000-mark-exp-realty-india-report/); [Housing.com](https://housing.com/news/will-rera-impact-real-estate-agents/); [Square Yards (Economic Survey: 95,987)](https://squareyards.com/blog/about-13-8-lakh-projects-registered-under-rera-across-india) |
| Device | Android on a ₹10-20k phone. The entry tier (<₹15k) is under price pressure from memory costs, so budget phones will not get much faster soon. Mass-budget ($100-200) share fell from 45% to 40%. | [Counterpoint via FoneArena](https://www.fonearena.com/blog/474743/india-smartphone-market-2025-counterpoint.html); [IDC via GSMArena](https://www.gsmarena.com/indian_smartphone_market_remains_flat_in_2025_signals_structural_changes-news-71575.php) |
| Data | Average use is about 25.5 GB a month (TRAI, March 2026), at about ₹8 per GB. Data is cheap, but site coverage is patchy (layouts on the city edge). | [TRAI via Times of Oman](https://timesofoman.com/article/177687-wireless-data-use-jumps-25-in-fy26-data-revenue-falls-11-per-gb-trai); [Nokia MBiT: 31 GB](https://www.deccanherald.com/technology/indias-average-monthly-mobile-data-usage-per-user-hits-31gb-in-2025-nokia-3950714) |
| Language | 98% of internet users (870 M) used Indic languages in 2024. 57% of urban users prefer vernacular content. There are 958 M active users in 2025, and 548 M of them are rural. | [Business Standard (IAMAI-Kantar 2024)](https://business-standard.com/india-news/india-s-internet-users-to-exceed-900-mn-in-2025-driven-by-indic-languages-125011600835_1.html); [YourStory (2025 report)](https://yourstory.com/2026/01/indias-internet-user-base-crosses-950-million-2025-iamai-report) |
| Voice | Indians use voice queries about twice as often as the global average. Google reported Hindi voice queries growing 270-400% YoY (older data, UNVERIFIED for 2026). | [Business Today](https://www.businesstoday.in/technology/story/india-is-using-voice-queries-nearly-two-times-more-than-rest-of-the-world-says-google-312645-2021-11-18); [MMA/Google deck](https://www.mmaglobal.com/files/webinars/voice_insights_from_google_build_for_voice.pdf) |
| Workflow | WhatsApp is the CRM. Leads arrive as WhatsApp numbers, and channel partners juggle dozens of projects on personal phones without a CRM (vendor sources, UNVERIFIED). | [Chakra HQ](https://chakrahq.com/article/whatsapp-for-real-estate-brokers); [CampaignHQ](https://blog.campaignhq.co/real-estate-channel-partner-automation-india-whatsapp-email-2026/) |
| Literacy | Brokers range from fluent English speakers with a degree to semi-literate readers who are confident in their mother tongue. OkCredit found that "most of their users are semi-literate" and added nine languages. No broker-specific education survey exists. | [YourStory/OkCredit](https://yourstory.com/smbstory/free-business-accounting-app-india-okcredit-msme) |
| Payments | UPI is the default way to pay. The average UPI ticket is about ₹1,200-1,300 (derived from NPCI totals). A 0.4% merchant fee on UPI payments above ₹2,000 was reported in Sept 2026 (UNVERIFIED, check before pricing). | [Al Jazeera](https://www.aljazeera.com/features/2026/9/17/india-to-impose-controversial-fee-for-upi-instant-payments-who-benefits) |

**Secondary persona: "Lakshmi", the client.** She never logs in. She meets maply only through what Ravi forwards: a WhatsApp image, a PDF or a link, often on an older phone and often read by an elderly decision-maker in Telugu or Hindi. **Her experience is the product's real output.**

**Usage contexts that shape the design:**

- One-handed use while standing on a site, in bright sunlight.
- 5-minute gaps between visits.
- Showing the phone screen to a client across a table.
- Late-evening batches of "send 10 plots to 3 clients" from home Wi-Fi.

---

## 2. Design principles (12)

1. **WhatsApp is the destination, so design backwards from the forwarded message.** Every output must arrive in a chat as a self-explanatory, branded image or PDF with a caption, not as a bare link. *Evidence:* Meesho built its reseller loop on one-tap catalogue sharing to WhatsApp groups and optimised image download time so that sharing is fast ([YourStory](https://yourstory.com/2021/03/product-roadmap-meesho-fashion-social-ecommerce-startupe-ntrepreneurs), [WhatsApp case](https://business.whatsapp.com/resources/success-stories/meesho?lang=en_US)). Dukaan's whole onboarding ends on "share your link on WhatsApp" ([Dukaan help](https://dukaan.help.center/article/5056-how-do-i-start-a-store-on-dukaan)). The Web Share API Level 2 can hand real files (PNG, PDF) to the Android share sheet ([web.dev](https://web.dev/articles/web-share)).

2. **Use the phone number as the identity: OTP only, no email, no password.** *Evidence:* Dukaan's onboarding is phone number, auto-filled OTP, done ([Dukaan help](https://dukaan.help.center/article/5056-how-do-i-start-a-store-on-dukaan)). Chrome's WebOTP API auto-reads origin-bound SMS on Android, and Chrome explicitly advises **against six separate OTP boxes** because they break `autocomplete="one-time-code"` in many browsers ([Chrome docs](https://developer.chrome.com/docs/identity/web-apis/web-otp)).

3. **Deliver value before sign-up, and make the first output free.** *Evidence:* Dukaan claims a store in 30 seconds ([YourStory](https://yourstory.com/2021/01/bengaluru-saas-startup-dukaan-smbs-mobile-first-ecommerce-site/amp)). Vyapar claims setup in under 60 seconds and 4 steps, with a 7-day full trial and a free-forever tier ([Vyapar](https://vyaparapp.in/)). Meesho found about 8% of first-time users left after seeing only the home page, and fixed it with guided catalogue entry points ([Meesho blog](https://www.meesho.io/blog/how-we-reduced-drop-off-on-our-homepage-and-helped-first-time-users-explore-the-app-better)).

4. **Go vernacular-first, not translation-later.** Show the language choice first, in native script, and use plain everyday words ("Plot 42 ki photo banao"), not localized jargon. *Evidence:* Khatabook's 13-language, "speak their language" approach is credited with its mass adoption ([Ameya/Substack](https://ameya.substack.com/p/how-khatabook-became-the-premier), UNVERIFIED secondary source). OkCredit added nine languages for semi-literate users ([YourStory](https://yourstory.com/smbstory/free-business-accounting-app-india-okcredit-msme)). Meesho added 8 vernacular languages in 2022 ([Meesho](https://meesho.io/blog/meesho-adds-8-new-vernacular-languages-to-its-platform)).

5. **Let voice replace typing wherever free text exists.** *Evidence:* IndiaMART argues that Bharat-first design must be "voice and vernacular-inclined" because of typing proficiency and a preference for spoken communication ([IndiaMART](https://corporate.indiamart.com/2025/09/02/talking-tech-how-voice-and-vernacular-are-powering-indias-next-digital-wave/)). OkCredit shipped voice notes for transactions ([YourStory](https://yourstory.com/smbstory/free-business-accounting-app-india-okcredit-msme)). Telugu and Hindi ASR is available from Bhashini (WebSocket ASR), Sarvam and IIT-M ([Bhashini docs](https://dibd-bhashini.gitbook.io/bhashini-apis/websocket-asr-api), [Sarvam](https://www.sarvam.ai/speech-to-text)).

6. **Pair voice and sound with confirmation.** Tell the user, in their language, that an action succeeded. *Evidence:* PhonePe SmartSpeakers announce payments in Telugu, Tamil, Kannada and Malayalam and run in 19,000 pin codes. Merchants value not having to "look at the customer's phone" ([The News Minute](https://www.thenewsminute.com/news/phonepe-smartspeakers-offers-voice-payment-notifications-tamil-malayalam-telugu-kannada-1)). For maply, the equivalent is a big, unmistakable "Sent / Ready" state and an optional spoken confirmation.

7. **Use sachet pricing, a visible price in rupees, and no surprise spend.** *Evidence:* Lightspeed notes that "much of the economy is sachet-based pricing or prepay" ([LSVP](https://lsvp.com/stories/7-ways-to-succeed-with-1-rupee/)). A one-time ₹499 feels easier than ₹99 a month ([Razorpay Rize](https://rizevault.razorpay.com/p/the-psychology-of-subscriptions-in), UNVERIFIED opinion). Indian SMB willingness to pay is 60-70% below Western levels ([Upgrowth](https://upgrowth.in/saas-pricing-packaging-strategy-india-gtm/), UNVERIFIED). Credits are abstract, so **always show ₹ next to ◆**.

8. **Build trust through verifiable facts, not polish.** Show RERA numbers with a "verify" link, the broker's own face, name and number on every output, labels such as "indicative / not to scale", and refund-on-failure. *Evidence:* 99acres puts "verified listings" and "get verified, increase trust" at the centre of its pitch ([App Store](https://apps.apple.com/app/id781765588)). Local-language experiences increase buying confidence ([Think with Google](https://thinkwithgoogle.com/intl/en-apac/consumer-insights/consumer-trends/trending-visual-stories/story/indic-language-localized-marketing-strategy)).

9. **Tolerate being offline: cache, queue and retry.** *Evidence:* Khatabook allows offline entry with automatic sync ([Miracuves](https://miracuves.com/blog/what-is-khatabook-and-how-does-it-work/), UNVERIFIED). Flipkart Lite let users browse offline, used 3x less data than its native app, and saw 63% of users arrive on 2G at the time ([web.dev](https://web.dev/case-studies/flipkart)).

10. **Set a performance budget for the ₹12k phone.** Use about 170 KB of compressed critical-path JS and INP under 200 ms, and treat 3D as progressive enhancement. *Evidence:* the 130-170 KB budget comes from a roughly $200 Android on a slow link ([Infrequently Noted](https://infrequently.org/2017/10/can-you-afford-it-real-world-web-performance-budgets)). JS costs at least 3x more per byte than other resources on low-end hardware, and single-core speed determines responsiveness ([Infrequently 2024](https://www.infrequently.org/page/2/)). On mobile three.js, the advice is low-res textures, merged geometry, cheaper materials (Lambert over Phong), and pausing the render loop when off-screen ([web.dev Hobbit](https://web.dev/case-studies/hobbit), [three.js forum](https://discourse.threejs.org/t/why-android-device-is-not-good-for-webgl/20878)).

11. **Make the app installable and come back via the home screen.** *Evidence:* Flipkart's Add-to-Home-Screen users converted 70% better and re-engagement rose 40% ([web.dev](https://web.dev/case-studies/flipkart)).

12. **Offer help as a human on WhatsApp plus short videos in Telugu and Hindi.** *Evidence:* Vyapar gives free demos and support "in the language a user speaks" across 9+ languages ([Vyapar](https://vyaparapp.in/)). Meesho uses vernacular video and step-by-step hand-holding for new users ([Meesho tech/Medium](https://medium.com/meesho-tech/videos-and-social-commerce-a709d5f4856)). Square Connect (Square Yards' realtor app) offers support by email and voice ([App Store](https://apps.apple.com/ae/app/square-connect/id1054362899)). Meta launched Business AI on WhatsApp for Indian SMBs in May 2026 ([Meta](https://about.fb.com/news/2026/05/introducing-business-ai-on-whatsapp-for-small-businesses-in-india/)).

---

## 3. Patterns to adopt (with examples)

Patterns that also appear as fixes in section 4 (confirm-before-spend, Lite 3D, offline outbox, WhatsApp help, progressive profile) are not repeated here.

| Pattern | What it looks like in maply | Precedent |
|---|---|---|
| **Language-first splash** | 6 large native-script tiles (తెలుగు, हिन्दी, English, தமிழ், ಕನ್ನಡ, मराठी), pre-selected from `navigator.language`. | Khatabook, OkCredit, Meesho |
| **Single OTP field + WebOTP** | One `inputmode=numeric autocomplete=one-time-code` field. The SMS ends with `@maply.app #123456`, so Chrome fills it and the form submits automatically. | Chrome WebOTP; Dukaan |
| **Sample project sandbox** | The first session opens on "Try with Sunrise Meadows". Every service there costs ◆0 and outputs are watermarked "SAMPLE". | Meesho guided home; Vyapar demo |
| **File share sheet** | Big green "Send on WhatsApp". `navigator.canShare({files})` sends the PNG/PDF with a caption; otherwise falls back to `wa.me` text + link. | Meesho catalogue share; Web Share L2 |
| **Batch send** | Tick 5 plots → "Make sheets for all (5 × ◆10)" → one share with several images. | Meesho multi-product share |
| **Client-language output** | "Client reads: Telugu" is set per output, separately from the broker's UI language. | None found (a gap in the market) |
| **Mic on every text field** | Hold to speak Telugu or Hindi, then edit the transcript. Web Speech API first; Bhashini/Sarvam as fallback. | OkCredit voice notes |
| **Rupee-first credits** | Show "◆20 (₹20)". ₹49-99 entry pack. UPI app buttons first. Warn about low balance *before* the job starts. | Sachet pricing; UPI norms |
| **Trust strip on outputs** | Broker photo and name, tappable phone, agent RERA no., project RERA no. with a "verify on rera.telangana.gov.in" link, "indicative" label. | 99acres verification |

---

## 4. Heuristic review of the current app

**Already good:** 12-locale i18n with English fallback and Noto Telugu/Devanagari fonts; credit price on every service button; refund copy and a low-balance "top up" link; `wa.me` caption with unit, facts, price and RERA; RERA strip plus "indicative" and "AI" labels; `formatINR` (L/Cr); mobile tab bar and card-style units table under 900 px; OTP resend timer and paste; landing 3D is SVG (`IsoScene`), and the studio canvas is lazy-loaded with `ssr:false`.

**Changes.** Priority: P0 = before pilot, P1 = during pilot, P2 = later. Effort: S ≤ 1 day, M 2-5 days, L > 1 week.

| # | Screen / component | Problem | Change | P | E |
|---|---|---|---|---|---|
| 1 | Sign-up (`components/auth/SignUpFlow.tsx`) | 6 required inputs (name, agency, phone, **email**, RERA) plus 2 checkboxes before any value. | Ask phone → OTP → name only. Make email optional; ask agency/RERA/logo later in context. One "By continuing you agree" line. | P0 | M |
| 2 | OTP (`components/auth/OtpStep.tsx`) | Six separate boxes, which Chrome says break `one-time-code` autofill. No WebOTP. | One numeric field styled as boxes, `navigator.credentials.get({otp})`, origin-bound SMS (`@maply.app #123456`). | P0 | S |
| 3 | Sign-in (`components/auth/SignInFlow.tsx`) | Default method is email (`useState<Method>("email")`). | Default to +91 mobile; email becomes a secondary link. | P0 | S |
| 4 | Language (`lib/store.ts` default `"en"`, `Controls.tsx`) | English default; language is a small top-bar `<select>`. | Language-first screen with large native-script tiles, pre-selected from `navigator.language`. Top-bar globe opens the same tiles. | P0 | S |
| 5 | Translations (`dict/app.ts`, `dict/studio.ts`) | Only en/hi/te inside the app, so ta/kn/ml/mr/bn/gu users fall back to English after a localized sign-up. es/fr/ar are not relevant. | Finish the 6 Indian languages or show only fully covered ones. Drop es/fr/ar from the pilot. | P1 | M |
| 6 | Welcome credits (`auth.bonus`, `lib/services.ts`) | 30 free credits = one layout (20) + one one-pager (10). The flagship 3D scene (50) cannot be tried. | Free sample project where every service costs ◆0 and outputs carry a "SAMPLE" watermark, plus about 100 starter credits or a free first 3D scene. | P0 | M |
| 7 | `components/app/ServiceRunner.tsx` | One tap spends credits instantly, with no confirm and no ₹. Accidental ₹50 taps are easy on the move. | Bottom-sheet confirm: "Uses ◆50 ≈ ₹50 · balance after ◆362". Option to skip under ◆10. Show ₹ in the pill. | P0 | S |
| 8 | Share (`app/app/units/[unit]/page.tsx`, `OnePagerView.tsx`) | `wa.me` sends text + link only. The PNG/PDF must be downloaded and attached by hand. WhatsApp is an outline button equal to Copy. | Primary green full-width "Send on WhatsApp" using `navigator.share({files, text})`, with `wa.me` fallback and the caption in the client's language. | P0 | M |
| 9 | Shared link `maply.app/s/…` (not built) | Lakshmi's (client) view is undefined. | Static client page under 100 KB in the chosen language: image, facts, map snapshot, big Call/WhatsApp-broker buttons. No login. 3D only on tap. | P0 | M |
| 10 | `components/studio/SceneCanvas.tsx` | `shadows`, `antialias`, always-on `preserveDrawingBuffer`, DPR up to 1.75 and a continuous loop. Heavy for budget Mali/Adreno GPUs. | If `deviceMemory` ≤ 4 or cores ≤ 4: `frameloop="demand"`, DPR [1, 1.25], no shadows, set `preserveDrawingBuffer` only at capture. "Lite" toggle and static fallback on context loss. | P0 | M |
| 11 | Help (all `/app` routes) | No help, support or tutorial entry anywhere (grep). | Floating Help button → WhatsApp support with a pre-filled context message, a "Call me back" option, and 60-second Telugu/Hindi clips on each screen. | P0 | S |
| 12 | Touch and type (`tokens.css`, `globals.css`) | `--control-h` 36 px, `.btn-sm` 30, chips 32, inputs 40, mono uppercase labels 11 px, grey small text. Hard to use one-handed in sunlight. | Use 44-48 px targets on touch (the `--control-h-touch` token already exists), ≥ 16 px for Indic scripts, no uppercase/mono styling for Indic text, AA contrast. | P0 | S |
| 13 | Units list (`app/app/units/page.tsx`, `UnitsTable.tsx`) | Outputs are made one unit at a time, but brokers show 20-30 units. | Multi-select → "One-pagers for 6 (◆60)" → one batch share, or a single "client shortlist" link. | P1 | M |
| 14 | Output language (`OnePagerView.tsx`) | The sheet's language select calls the global `setLocale`, flipping the whole app UI. | Separate `outputLocale` per output or client, remembered, shown as chips (తె / हि / EN). | P1 | S |
| 15 | Studio AI command (`StudioEditor.tsx`, `#ai-cmd`) | Typed English prompts are the hardest task for this user. | Mic with Telugu/Hindi ASR (Web Speech, then Bhashini/Sarvam) and tappable suggestion chips ("Add car", "2nd floor"). | P1 | M |
| 16 | Credits (`app/app/credits/page.tsx`, `CREDIT_PACKS`) | Smallest pack ₹199. "₹0.99/credit" is abstract. | Add a ₹49-99 sachet; describe packs as outcomes ("≈ 10 layouts or 4 3D scenes"); show prices GST-inclusive. | P1 | S |
| 17 | Checkout modal (credits page) | Centered modal, generic UPI/Card radios, no app logos or QR. | Bottom sheet with UPI intent buttons (PhonePe/GPay/Paytm/BHIM), QR on desktop, and after success a "continue your job" deep link. | P1 | S |
| 18 | Tab bar (`AppShell.tsx`, `.module.css`) | 10.5 px grey labels; tool names ("Studio", "Outputs"); no create action. | 4 tabs (Home · Units · Sent · Me), central "+ Create" button, 12-13 px labels, short Indic labels. | P1 | S |
| 19 | Dashboard (`app/app/page.tsx`) | Desktop-style KPI grid with mock data ("143 opens"), unit `<select>`, and "Buy credits" as the primary CTA. | Lead with "Continue: Plot 42 → Send"; recent units as cards with one Send button; "◆412 · ₹412"; no fabricated metrics. | P1 | M |
| 20 | Projects (`app/app/projects/page.tsx`) | Pre-loaded developer projects only. No in-app "add my layout", although the landing page promises one. | "Add project": photo of a brochure, or a PDF shared from WhatsApp (Share Target API) → AI extracts the plots. | P1 | L |
| 21 | PWA (`app/layout.tsx`, `public/`) | No manifest, icons or service worker. | Manifest with Indic short names and a maskable icon; service worker caching the shell and outputs; install prompt after the first successful share. | P1 | M |
| 22 | Offline (global) | No offline indicator or queue. | Banner "No network · saved, will send when online", an outbox, and cached past outputs. | P1 | M |
| 23 | Map (`components/map/LocationMapView.tsx`) | Live `tile.openstreetmap.org` tiles break OSM's usage policy in production and are not cached. | Use a tile provider or self-hosted PMTiles. Embed a static PNG map snapshot in shared outputs. | P1 | M |
| 24 | Branding (`exportPng.ts`, one-pager) | The broker is shown as a letter avatar, with the phone as plain text. | Photo or logo upload during progressive onboarding; a QR on each sheet that opens `wa.me/91…` with the broker. | P1 | S |
| 25 | Mock copy (`up.shareNote`, `label.mock`, `co.mock`) | "Simulated / Mock" text weakens trust. | Show it only behind a `PILOT_DEMO` flag; replace with refund and RERA-verify copy. | P2 | S |
| 26 | Top bar (`Controls.tsx`) | The theme toggle takes prime space. | Move it to Me/Settings; put Help there instead. | P2 | S |
| 27 | Status colours (`statusStyle`, `LayoutSvg`) | Availability is shown by colour only, which fails under glare, colour-blindness and greyscale prints. | Letter codes (A/H/B/S) in each plot plus a printed legend. | P2 | S |

### Suggested performance budget (pilot)

| Metric | Budget |
|---|---|
| Speed on a ₹12k Android over throttled 4G | Moto G-class device, LCP ≤ 2.5 s |
| Core path JS (auth, dashboard, units, unit page, share) | ≤ 170 KB compressed |
| Studio route | Lazy-loaded and allowed to be heavy (three.js plus drei ≈ 250-400 KB gz, estimate), but only on demand and never on the share path |
| Responsiveness | INP ≤ 200 ms |
| Shared client page | ≤ 100 KB total, works on 3G |
| Fonts | Subset Noto Telugu and Devanagari to the weights actually used. Today three Indic weights each plus Sora, DM Sans and JetBrains Mono are loaded. |

---

## 5. Open questions to validate in pilot interviews

- Share format: do brokers prefer sending a **single collage image** or **a link**? The hypothesis is an image, because clients do not tap unknown links.
- Voice: is it a must-have for Telugu brokers, or only for the AI studio commands?
- Pack size: what is the acceptable first purchase? The hypothesis is ₹99 by UPI.
- Output language: is it usually the client's language, or English with a Telugu summary?
- Usage pattern: how often are outputs made on site with poor network, versus at home in the evening?

## Sources (consolidated)

- Counterpoint / IDC 2025 smartphone data: https://www.fonearena.com/blog/474743/india-smartphone-market-2025-counterpoint.html · https://www.gsmarena.com/indian_smartphone_market_remains_flat_in_2025_signals_structural_changes-news-71575.php
- TRAI data usage FY26: https://timesofoman.com/article/177687-wireless-data-use-jumps-25-in-fy26-data-revenue-falls-11-per-gb-trai · Nokia MBiT: https://www.deccanherald.com/technology/indias-average-monthly-mobile-data-usage-per-user-hits-31gb-in-2025-nokia-3950714
- IAMAI-Kantar: https://business-standard.com/india-news/india-s-internet-users-to-exceed-900-mn-in-2025-driven-by-indic-languages-125011600835_1.html · https://yourstory.com/2026/01/indias-internet-user-base-crosses-950-million-2025-iamai-report
- RERA agents: https://therealtytoday.com/news/trending/indias-rera-registered-real-estate-agents-grow-19-in-2025-cross-100000-mark-exp-realty-india-report/ · https://housing.com/news/will-rera-impact-real-estate-agents/
- WhatsApp & brokers (vendor): https://chakrahq.com/article/whatsapp-for-real-estate-brokers · https://blog.campaignhq.co/real-estate-channel-partner-automation-india-whatsapp-email-2026/ · NoBroker/Gupshup: https://gupshup.io/resources/?p=18804
- Khatabook: https://ameya.substack.com/p/how-khatabook-became-the-premier · https://miracuves.com/blog/what-is-khatabook-and-how-does-it-work/
- OkCredit: https://yourstory.com/smbstory/free-business-accounting-app-india-okcredit-msme · IndiaMART voice: https://corporate.indiamart.com/2025/09/02/talking-tech-how-voice-and-vernacular-are-powering-indias-next-digital-wave/
- Meesho: https://yourstory.com/2021/03/product-roadmap-meesho-fashion-social-ecommerce-startupe-ntrepreneurs · https://www.meesho.io/blog/how-we-reduced-drop-off-on-our-homepage-and-helped-first-time-users-explore-the-app-better · https://medium.com/meesho-tech/videos-and-social-commerce-a709d5f4856 · https://meesho.io/blog/meesho-adds-8-new-vernacular-languages-to-its-platform
- Dukaan: https://dukaan.help.center/article/5056-how-do-i-start-a-store-on-dukaan · https://yourstory.com/2021/01/bengaluru-saas-startup-dukaan-smbs-mobile-first-ecommerce-site/amp
- Vyapar: https://vyaparapp.in/ · PhonePe SmartSpeaker: https://www.thenewsminute.com/news/phonepe-smartspeakers-offers-voice-payment-notifications-tamil-malayalam-telugu-kannada-1
- 99acres: https://apps.apple.com/app/id781765588 · Square Connect: https://apps.apple.com/ae/app/square-connect/id1054362899 · Housing broker tools: https://housing.com/news/brokers-go-digital-apps
- Voice search: https://www.businesstoday.in/technology/story/india-is-using-voice-queries-nearly-two-times-more-than-rest-of-the-world-says-google-312645-2021-11-18 · Bhashini ASR: https://dibd-bhashini.gitbook.io/bhashini-apis/websocket-asr-api · Sarvam: https://www.sarvam.ai/speech-to-text
- Web platform: WebOTP https://developer.chrome.com/docs/identity/web-apis/web-otp · Web Share https://web.dev/articles/web-share · Flipkart PWA https://web.dev/case-studies/flipkart · Budgets https://infrequently.org/2017/10/can-you-afford-it-real-world-web-performance-budgets · three.js mobile https://web.dev/case-studies/hobbit
- Pricing: https://lsvp.com/stories/7-ways-to-succeed-with-1-rupee/ · https://rizevault.razorpay.com/p/the-psychology-of-subscriptions-in · https://upgrowth.in/saas-pricing-packaging-strategy-india-gtm/ · UPI fee (UNVERIFIED): https://www.aljazeera.com/features/2026/9/17/india-to-impose-controversial-fee-for-upi-instant-payments-who-benefits
- Support: https://about.fb.com/news/2026/05/introducing-business-ai-on-whatsapp-for-small-businesses-in-india/ · https://thinkwithgoogle.com/intl/en-apac/consumer-insights/consumer-trends/trending-visual-stories/story/indic-language-localized-marketing-strategy
