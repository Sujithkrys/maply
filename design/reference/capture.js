// Usage: node okara-teardown.js [url] [outdir]
// Re-run once okara.ai is allowed in the session network settings.
const { chromium } = require('playwright');
const fs = require('fs');
const url = process.argv[2] || 'https://okara.ai/';
const out = process.argv[3]; const prefix = process.argv[4] || 'site';
fs.mkdirSync(out, { recursive: true });

async function run(name, viewport, isMobile) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport, isMobile, deviceScaleFactor: isMobile ? 2 : 1 });
  const page = await ctx.newPage();
  const requests = [];
  page.on('request', r => requests.push({ url: r.url(), type: r.resourceType() })); const failed = []; page.on('requestfailed', r => failed.push(r.url().slice(0,120)));
  await page.goto(url, { waitUntil: 'load', timeout: 60000 }); await page.waitForTimeout(4000);
  // scroll to trigger lazy/scroll animations
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } window.scrollTo(0, 0); });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${prefix}-${name}.png`, fullPage: true });
  const vh = viewport.height; const total = await page.evaluate(() => document.body.scrollHeight);
  for (let i = 0, y = 0; y < total && i < 6; i++, y += vh) { await page.evaluate(v => window.scrollTo(0, v), y); await page.waitForTimeout(500); await page.screenshot({ path: `${out}/${prefix}-${name}-vp${i}.png` }); }
  const data = await page.evaluate(() => {
    const pick = (el) => { const s = getComputedStyle(el); return { tag: el.tagName.toLowerCase(), text: (el.innerText || '').trim().slice(0, 60), fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, lineHeight: s.lineHeight, letterSpacing: s.letterSpacing, color: s.color, bg: s.backgroundColor, bgImage: s.backgroundImage.slice(0, 200), radius: s.borderRadius, border: s.border, shadow: s.boxShadow, padding: s.padding, transition: s.transition, backdrop: s.backdropFilter }; };
    const sel = (q, n = 6) => [...document.querySelectorAll(q)].filter(e => e.offsetParent !== null || e.tagName === 'BODY').slice(0, n).map(pick);
    const colors = {}, radii = {}, shadows = {}, fonts = {}, sizes = {}, transitions = {}, maxW = {};
    for (const el of document.querySelectorAll('*')) { const s = getComputedStyle(el);
      [s.color, s.backgroundColor, s.borderTopColor].forEach(c => { if (c && c !== 'rgba(0, 0, 0, 0)') colors[c] = (colors[c] || 0) + 1; });
      radii[s.borderRadius] = (radii[s.borderRadius] || 0) + 1; if (s.boxShadow !== 'none') shadows[s.boxShadow] = (shadows[s.boxShadow] || 0) + 1;
      fonts[s.fontFamily] = (fonts[s.fontFamily] || 0) + 1; sizes[`${s.fontSize}/${s.lineHeight}/${s.fontWeight}/${s.letterSpacing}`] = (sizes[`${s.fontSize}/${s.lineHeight}/${s.fontWeight}/${s.letterSpacing}`] || 0) + 1;
      if (s.transitionDuration !== '0s') transitions[`${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}`] = (transitions[`${s.transitionProperty} ${s.transitionDuration} ${s.transitionTimingFunction}`] || 0) + 1;
      if (s.maxWidth !== 'none') maxW[s.maxWidth] = (maxW[s.maxWidth] || 0) + 1; }
    const top = (o, n = 25) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
    const rootVars = {}; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) { if (r.selectorText && /^(:root|html|\.dark|\[data-theme)/.test(r.selectorText)) for (const p of r.style) if (p.startsWith('--')) rootVars[`${r.selectorText} ${p}`] = r.style.getPropertyValue(p).trim(); } } catch (e) {} }
    const keyframes = []; for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) if (r.type === 7) keyframes.push(r.name); } catch (e) {} }
    return {
      title: document.title, html: { class: document.documentElement.className, dataTheme: document.documentElement.dataset.theme, colorScheme: getComputedStyle(document.documentElement).colorScheme },
      stack: { nextData: !!document.getElementById('__NEXT_DATA__'), nextApp: !!document.querySelector('script[src*="/_next/"]'), tailwindHints: [...document.querySelectorAll('[class]')].slice(0, 400).some(e => /\b(px-|py-|text-(xs|sm|lg)|rounded-|flex|gap-)/.test(e.className)), framer: !!document.querySelector('[style*="transform"][data-projection-id], [data-framer-name]'), lenis: document.documentElement.classList.contains('lenis'), gsap: typeof window.gsap !== 'undefined', generator: document.querySelector('meta[name=generator]')?.content },
      fontFaces: [...document.fonts].map(f => `${f.family} ${f.weight} ${f.style} ${f.status}`),
      elements: { body: sel('body', 1), h1: sel('h1'), h2: sel('h2'), h3: sel('h3'), p: sel('p', 8), a_nav: sel('header a, nav a', 10), buttons: sel('button, a[class*="button"], a[class*="btn"]', 12), inputs: sel('input, textarea', 6), header: sel('header, nav', 2), sections: sel('section', 12) },
      top: { colors: top(colors, 40), radii: top(radii), shadows: top(shadows, 12), fonts: top(fonts, 10), typeScale: top(sizes, 30), transitions: top(transitions, 15), maxWidths: top(maxW, 12) },
      rootVars, keyframes: [...new Set(keyframes)], images: [...document.images].slice(0, 30).map(i => i.currentSrc), svgs: document.querySelectorAll('svg').length, videos: [...document.querySelectorAll('video source, video')].map(v => v.src || v.currentSrc), canvas: document.querySelectorAll('canvas').length,
    };
  });
  data.failed = [...new Set(failed.map(u=>new URL(u).host))]; data.requests = requests.filter(r => ['font', 'script', 'stylesheet'].includes(r.type)).map(r => `${r.type} ${r.url}`);
  fs.writeFileSync(`${out}/${prefix}-${name}.json`, JSON.stringify(data, null, 2));
  // hover state of first primary button
  try { const b = page.locator('button, a[class*="button"]').first(); await page.evaluate(() => window.scrollTo(0, 0)); const before = await b.evaluate(e => { const s = getComputedStyle(e); return [s.backgroundColor, s.color, s.transform, s.boxShadow]; }); await b.hover(); await page.waitForTimeout(400); const after = await b.evaluate(e => { const s = getComputedStyle(e); return [s.backgroundColor, s.color, s.transform, s.boxShadow]; }); fs.writeFileSync(`${out}/${prefix}-${name}-hover.json`, JSON.stringify({ before, after }, null, 2)); } catch (e) {}
  await browser.close();
}
(async () => { await run('desktop', { width: 1440, height: 900 }, false); await run('mobile', { width: 390, height: 844 }, true); console.log('done'); })().catch(e => { console.error(e); process.exit(1); });
