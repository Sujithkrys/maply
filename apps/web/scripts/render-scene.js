/**
 * Render a studio scene to PNG straight from the WebGL canvas (avoids headless compositor artifacts).
 * Requires the shared dev server on http://localhost:3300 (do NOT start another one).
 * Usage: node scripts/render-scene.js <unitSlug> "<template name as shown in the panel or ''>" "<camera: Iso|Top|Front|Walk|''>" <out.png> [waitMs] [extraClicks JSON array of button names]
 * Example: node scripts/render-scene.js sunrise-meadows~42 "Duplex with sloped roof" Iso /tmp/x.png 6000
 */
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [slug, template, cam, out, waitMs = '6000', extra = '[]'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const c = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await c.addInitScript(() => {
    localStorage.setItem('maply.studio.lite', '0');
    if (localStorage.getItem('maply-mock-v1')) return;
    localStorage.setItem('maply-mock-v1', JSON.stringify({ state: { user: { name: 'Ravi Kumar', email: 'ravi@ravirealty.in', phone: '+91 98480 12345', agency: 'Ravi Realty', reraAgentNo: 'A02400004567' }, theme: 'light', locale: 'en', onboarded: true, credits: 5000 }, version: 2 }));
  });
  const p = await c.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(`http://localhost:3300/app/studio/${slug}`, { waitUntil: 'load', timeout: 180000 });
  await p.waitForTimeout(3000);
  const create = p.getByRole('button', { name: /Create 3D|Build|Open/i }).first();
  if (await create.isVisible().catch(() => false)) {
    await create.click(); await p.waitForTimeout(800);
    const confirm = p.getByRole('button', { name: /Confirm|Continue|Spend/i }).first();
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await p.waitForTimeout(7000);
  }
  if (template) { await p.getByText(template, { exact: false }).first().click().catch(e => errs.push('template click: ' + e.message.slice(0, 80))); await p.waitForTimeout(1500); }
  if (cam) { await p.getByRole('button', { name: cam, exact: true }).first().click().catch(e => errs.push('cam click: ' + e.message.slice(0, 80))); }
  for (const name of JSON.parse(extra)) { await p.getByRole('button', { name, exact: false }).first().click().catch(e => errs.push('extra click ' + name)); await p.waitForTimeout(800); }
  await p.waitForTimeout(Number(waitMs));
  const url = await p.evaluate(() => document.querySelector('canvas[data-engine]')?.toDataURL('image/png'));
  if (url) fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log(JSON.stringify({ out: url ? out : null, errors: errs }));
  await b.close();
})();
