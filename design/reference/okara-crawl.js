const { chromium, devices } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
const PAGES = ['', 'pricing', 'agency', 'customers', 'about', 'agent', 'agent/seo', 'mcp', 'marketing-automation/real-estate',
  'tools/utm-builder', 'tools/meta-tag-checker', 'skills', 'skills/seo', 'prompts', 'ai-image-generator', 'launch-library', 'creators', 'affiliates',
  'blog', 'blog/marketing-ai-agents-handbook', 'docs/introduction', 'docs/dashboard/overview', 'docs/dashboard/terminal',
  'docs/dashboard/agents-feed', 'docs/credits', 'docs/plans', 'login', 'refund-policy'];
const VIDEO = new Set(['', 'pricing', 'agent', 'tools/utm-builder', 'docs/dashboard/overview', 'login']);
const slug = p => p ? p.replace(/\//g, '__') : 'home';
async function clean(page) {
  for (const t of ['Reject', 'Continue']) { try { const b = page.getByRole('button', { name: t, exact: true }); if (await b.count()) { await b.first().click({ timeout: 1500 }); break; } } catch {} }
  await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) { const s = getComputedStyle(el); if (s.position === 'fixed') { const r = el.getBoundingClientRect(); if (r.top > innerHeight * 0.5 && r.height < innerHeight * 0.6) el.style.setProperty('display', 'none', 'important'); } } });
}
async function scrollThrough(page, slow) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += slow ? 300 : 700) { await page.evaluate(v => window.scrollTo({ top: v, behavior: 'instant' }), y); await page.waitForTimeout(slow ? 350 : 120); }
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(600);
}
(async () => {
  const browser = await chromium.launch();
  const log = [];
  for (const [kind, ctxOpts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['mobile', { ...devices['iPhone 13'] }]]) {
    for (const p of PAGES) {
      const vid = VIDEO.has(p);
      const ctx = await browser.newContext({ ...ctxOpts, ...(vid ? { recordVideo: { dir: `${OUT}/video/tmp`, size: kind === 'desktop' ? { width: 1440, height: 900 } : { width: 390, height: 844 } } } : {}) });
      const page = await ctx.newPage();
      const failed = new Set(); page.on('requestfailed', r => { try { failed.add(new URL(r.url()).host) } catch {} });
      try {
        const resp = await page.goto(`https://okara.ai/${p}`, { waitUntil: 'load', timeout: 45000 });
        await page.waitForTimeout(2500); await clean(page);
        await scrollThrough(page, vid); await clean(page);
        await page.screenshot({ path: `${OUT}/shots/${kind}-${slug(p)}.png`, fullPage: true });
        if (kind === 'desktop' && p === '') {
          for (const m of ['Agents', 'Integrations', 'Use Cases', 'Resources']) { try { await page.getByRole('button', { name: m }).first().hover(); await page.waitForTimeout(700); await page.screenshot({ path: `${OUT}/shots/desktop-home-menu-${m.replace(' ', '')}.png` }); } catch (e) {} }
          await page.mouse.move(5, 5);
          try { const inp = page.locator('input').first(); await inp.scrollIntoViewIfNeeded(); await inp.click(); await inp.type('acme-realty.in', { delay: 60 }); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/shots/desktop-home-input-focus.png` }); } catch (e) {}
        }
        if (kind === 'mobile' && p === '') { try { const btn = page.locator('header button').last(); await btn.click(); await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/shots/mobile-home-menu-open.png` }); } catch (e) {} }
        log.push({ kind, p, status: resp && resp.status(), title: await page.title(), failed: [...failed] });
      } catch (e) { log.push({ kind, p, error: String(e).slice(0, 200) }); }
      const v = page.video(); await ctx.close();
      if (v) { try { fs.renameSync(await v.path(), `${OUT}/video/${kind}-${slug(p)}.webm`); } catch (e) {} }
    }
  }
  fs.writeFileSync(`${OUT}/data/crawl-log.json`, JSON.stringify(log, null, 1));
  await browser.close(); console.log('done', log.length);
})();
