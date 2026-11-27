const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch(); const out = {};
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const st = el => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { text: (el.innerText||el.value||el.placeholder||'').trim().slice(0,40), w: Math.round(r.width), h: Math.round(r.height), ff: s.fontFamily.split(',')[0], fs: s.fontSize, fw: s.fontWeight, lh: s.lineHeight, ls: s.letterSpacing, tt: s.textTransform, c: s.color, bg: s.backgroundColor, bgi: s.backgroundImage.slice(0,120), br: s.borderRadius, bd: s.border, bs: s.boxShadow, pad: s.padding }; };
  // login
  await p.goto('https://okara.ai/login', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  out.login = await p.evaluate(`(${(() => { const st = ST; return [...document.querySelectorAll('h1,h2,h3,p,button,input,label,span,a')].filter(e => e.offsetParent && (e.innerText||e.placeholder||'').trim()).slice(0, 40).map(st); }).toString().replace('ST', st.toString())})()`);
  // home app mock + components
  await p.goto('https://okara.ai/', { waitUntil: 'load' }); await p.waitForTimeout(3000);
  out.home = await p.evaluate(`(${(() => { const st = ST;
    const find = t => [...document.querySelectorAll('*')].filter(e => e.children.length < 4 && (e.innerText||e.placeholder||'').trim().startsWith(t) && e.offsetParent);
    const pick = (t, n=2) => find(t).slice(-n).map(st);
    const anc = (t, up) => { const e = find(t).pop(); if (!e) return null; let a = e; const chain = []; for (let i=0;i<up && a;i++){ chain.push(st(a)); a = a.parentElement; } return chain; };
    const ph = sel => [...document.querySelectorAll(sel)].map(st);
    return {
      appTitle: pick('Acme', 3), sidebarItem: pick('Product Information', 2), sidebarSection: pick('SOCIAL', 3), chip: pick('shopify.com', 1), addChip: pick('Add competitor', 1),
      composer: anc('Ask me anything', 6), suggestion: pick('Plan next 30 days', 1), sectionLabel: pick('General instructions', 1), textarea: pick('Write like a founder', 1),
      topbarStat: pick('Visitors', 2), eyebrow: pick('STEP 1', 2), badgeNew: pick('NEW', 2), channelChip: pick('LinkedIn', 3), primaryBtn: pick('Start free', 2), heroBtn: pick('Start Free', 2),
      outlineBtn: pick('Browse the Launch Library', 1), darkBtn: pick('Get your launch seen', 1), faqQ: pick('How long until I see results', 1), statNum: pick('385K', 1), quote: pick('“It is more efficient', 1),
      darkSection: anc('Connect your stack', 5), mcpCard: anc('Okara connected', 5), footerHead: pick('TOOLS', 1), footerLink: pick('AI Humanizer', 1), themeToggle: pick('Light', 2), inputs: ph('input'), dots: anc('Docquity', 4)
    }; }).toString().replace('ST', st.toString())})()`);
  fs.writeFileSync('okara/data/components.json', JSON.stringify(out, null, 1)); await b.close(); console.log('ok');
})();
