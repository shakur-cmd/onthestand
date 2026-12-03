// The menu sits at the top on desktops and at the bottom on phones, the footer credits CodeMyVibe, and the send lock
// counts down how many more words of your own it needs.
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0;
const check = (ok, name) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name); };
const errors = [];
const T = { timeout: 8000 };

async function context({ loc = null, width = 390 } = {}) {
  const c = await browser.newContext({ viewport: { width, height: width > 900 ? 800 : 844 } });
  await c.route('https://cdn.jsdelivr.net/**', (r) => r.abort('aborted'));
  if (loc) await c.addInitScript((l) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify(l)); sessionStorage.setItem('seeded', '1'); } } catch { /* about:blank */ } }, loc);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  return { c, p };
}
const run = async (name, fn) => { try { await fn(); } catch (e) { check(false, name + ': ' + String(e).split('\n')[0]); } };
const box = (p, s) => p.locator(s).evaluate((e) => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; });
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;

for (const width of [1100, 1280, 1600]) {
  await run('desktop menu at the top ' + width, async () => {
    // TX-12 gives the widest header: the place chip sits beside the share and theme buttons.
    const { c, p } = await context({ loc: { s: 'TX', d: 12 }, width });
    await p.goto(BASE + '#p=members');
    await p.waitForSelector('#tabbar .tab', T);
    await p.waitForTimeout(500);
    const [bar, mark, btns, top] = await Promise.all(['#tabbar', '.mark', '.topbtns', '.top'].map((s) => box(p, s)));
    check(bar.top >= 0 && bar.bottom <= top.bottom, `${width}px: the menu sits in the header band (${Math.round(bar.top)}-${Math.round(bar.bottom)} of ${Math.round(top.bottom)})`);
    check(apart(bar, mark) && apart(bar, btns), `${width}px: the menu clears the site name and the header buttons`);
    if (width === 1280) {
      // A long issue page, so the scroll does not reach the end, where the menu comes back on its own.
      await p.goto(BASE + '#s=TX&d=12&i=Health');
      await p.waitForSelector('article.bill', T);
      await p.waitForTimeout(500);
      await p.mouse.move(640, 400);
      await p.mouse.wheel(0, 900); await p.waitForTimeout(600);
      check((await box(p, '#tabbar')).bottom <= 0, 'scrolling down slides the menu up out of view');
      await p.mouse.wheel(0, -200); await p.waitForTimeout(600);
      const back = await box(p, '#tabbar');
      check(back.top >= 0 && back.top < 40, 'scrolling up brings it back at the top');
      check(await p.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom) < 20), 'no empty band left at the bottom for a menu that is not there');
    }
    if (width === 1280) {
      // Scrolling back up must not bring the menu down over the button you are on.
      await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
      const b = p.locator('.vote-row .take [data-tone="agree"]').nth(2);
      await b.focus();
      await p.evaluate(() => { const e = document.activeElement; scrollTo(0, scrollY + e.getBoundingClientRect().top - 20); });
      await p.waitForTimeout(400);
      await p.mouse.wheel(0, -30); await p.waitForTimeout(600);
      const [f, m] = await Promise.all([b.evaluate((e) => { const r = e.getBoundingClientRect(); return [r.top, r.bottom]; }), box(p, '#tabbar')]);
      check(f[1] <= m.top || f[0] >= m.bottom, `the menu stays away rather than cover the focused button (${f.map(Math.round)} vs ${Math.round(m.top)}-${Math.round(m.bottom)})`);
    }
    await c.close();
  });
}

for (const width of [390, 1024]) {
  await run('menu at the bottom ' + width, async () => {
    const { c, p } = await context({ loc: { s: 'TX', d: 12 }, width });
    await p.goto(BASE + '#p=members');
    await p.waitForSelector('#tabbar .tab', T);
    await p.waitForTimeout(400);
    const bar = await box(p, '#tabbar');
    const h = await p.evaluate(() => innerHeight);
    check(bar.bottom <= h && h - bar.bottom <= 40, `${width}px: the menu stays at the bottom (${Math.round(h - bar.bottom)}px up)`);
    await c.close();
  });
}

await run('powered by CodeMyVibe', async () => {
  const { c, p } = await context();
  await p.goto(BASE);
  const a = p.locator('footer a', { hasText: 'CodeMyVibe' });
  check((await a.count()) === 1 && /Powered by CodeMyVibe/.test(await p.locator('footer').innerText()) && (await a.getAttribute('href')) === 'https://codemyvibe.com', 'the footer says Powered by CodeMyVibe, linked');
  await c.close();
});

await run('word countdown', async () => {
  const { c, p } = await context({ loc: { s: 'GA', d: 5, zip: '30303' } });
  await p.goto(BASE + '#s=GA&d=5&i=Immigration');
  await p.waitForSelector('article.bill', T);
  await p.locator('.vote.head .vote-row[data-m="O000174"] .take [data-tone="disagree"]').first().click();
  await p.waitForSelector('#askpanel #own', T);
  const note = () => p.locator('#ask-note').innerText();
  const send = p.locator('#askpanel [data-act="send"]');
  check(/^8 more different words/.test(await note()), 'empty: 8 more words to go: ' + await note());
  await p.fill('#own', 'My family');
  check(/^6 more different words/.test(await note()), 'two words in: 6 to go: ' + await note());
  await p.fill('#own', 'My family family family');
  check(/^6 more different words/.test(await note()), 'a repeated word does not count again');
  await p.fill('#own', 'My family runs small farm near Macon');
  check(/^1 more different word of/.test(await note()), 'one to go, singular: ' + await note());
  // Eight different words, but most of them already in the opener: it asks for new ones.
  const opener = (await p.locator('#askpanel .opener').innerText()).toLowerCase().match(/\p{L}{2,}/gu);
  const reused = [...new Set(opener)].slice(0, 6).join(' ') + ' farm town';
  await p.fill('#own', reused);
  check(/^2 more words of your own to unlock\. Words from our ready-made lines/.test(await note()) && await send.isDisabled(), 'eight words mostly from the opener: 2 new ones to go: ' + await note());
  // A starter's words are ours, so tapping one and adding four words still leaves four to go.
  await p.fill('#own', '');
  await p.locator('#askpanel .starter').first().click();
  await p.locator('#own').press('End');
  await p.keyboard.type(' my cousin lost work');
  check(/^4 more different words/.test(await note()) && await send.isDisabled(), 'starter plus four words: 4 to go: ' + await note());
  await p.fill('#own', 'My family runs a small farm near Macon and depends on it.');
  check(!(await send.isDisabled()) && !/more/.test(await note()), 'unlocked, and the countdown is gone');
  await c.close();
});

check(errors.length === 0, 'no page errors: ' + JSON.stringify(errors.slice(0, 3)));
await browser.close();
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exitCode = fails ? 1 : 0;
