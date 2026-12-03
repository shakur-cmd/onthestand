// The QA pass fixes: focus never hides under the floating menu, a shared ask keeps its issue, the source credit link,
// the home page for states with no senator in the story, the desktop toast, shared-ask wording, the How page,
// senators already on the record, focus after closing a message, tab order, and 44px standalone links.
import { chromium } from 'playwright';
import { stubNewsletter } from './stub-newsletter.mjs';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0;
const check = (ok, name) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name); };
const errors = [];
const T = { timeout: 8000 };
const LEADER = 'x%3Asenate-democratic-leader-election-secret-ballot';

async function context({ loc = null, width = 390 } = {}) {
  const c = await browser.newContext({ viewport: { width, height: width > 900 ? 800 : 844 } });
  await stubNewsletter(c);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.addInitScript(() => { try { Object.defineProperty(navigator, 'share', { value: undefined }); window.open = () => null; } catch { /* fine */ } });
  // The public count is not under test here.
  await c.route('https://cdn.jsdelivr.net/**', (r) => r.abort('aborted'));
  if (loc) await c.addInitScript((l) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify(l)); sessionStorage.setItem('seeded', '1'); } } catch { /* about:blank */ } }, loc);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  return { c, p };
}
const run = async (name, fn) => { try { await fn(); } catch (e) { check(false, name + ': ' + String(e).split('\n')[0]); } };

// Tab through a page and record any focused control the floating menu covers.
async function coveredByMenu(p, tabs) {
  const hidden = [];
  for (let i = 0; i < tabs; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(60);
    const r = await p.evaluate(() => {
      const a = document.activeElement;
      const bar = document.querySelector('#tabbar');
      if (!a || bar.contains(a) || a === document.body) return null;
      const box = a.getBoundingClientRect();
      const m = bar.getBoundingClientRect();
      // The menu sits at the bottom on phones and at the top on desktops, so any overlap counts.
      const under = box.bottom > m.top + 1 && box.top < m.bottom - 1 && box.right > m.left && box.left < m.right;
      return box.height && under && box.top < innerHeight ? a.textContent.trim().slice(0, 30) || a.tagName : null;
    });
    if (r) hidden.push(r);
  }
  return hidden;
}

for (const width of [390, 1280]) {
  await run('focus above the menu ' + width, async () => {
    const { c, p } = await context({ loc: { s: 'MA', d: 7 }, width });
    await p.goto(BASE + '#s=MA&d=7&i=Health');
    await p.waitForSelector('article.bill', T);
    await p.waitForTimeout(800);
    const hidden = await coveredByMenu(p, 40);
    check(hidden.length === 0, `${width}px: no focused control sits under the floating menu (${hidden.join(' | ')})`);
    await c.close();
  });
}

await run('shared ask keeps its issue', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  const row = p.locator('.vote-row:has(.askwhy)').first();
  await row.locator('.askwhy').click();
  await p.waitForSelector('#askpanel', T);
  await p.fill('#own', 'I live in Chelsea and my family depends on this coverage every single month.');
  await p.locator('#askpanel [data-act="send"]').click().catch(() => {});
  await p.locator('#askpanel [data-act="sent"]').click();
  await p.locator('[data-act="share-asked"]').first().click();
  await p.click('#sharebox [data-act="do-copy"]');
  const url = decodeURIComponent(await p.evaluate(() => navigator.clipboard.readText()));
  check(/[#&]i=Health(&|$)/.test(url), 'a shared ask from the Health page links back to Health: ' + url.slice(url.indexOf('#')));
  await c.close();
});

await run('footer, How and shared wording', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE + '#p=how');
  await p.waitForSelector('.how', T);
  check((await p.locator('.foot a', { hasText: 'congress-legislators' }).getAttribute('href')) === 'https://github.com/unitedstates/congress-legislators', 'the member data credit links to a page that exists');
  check(!/Searches map/.test(await p.locator('.how').innerText()), 'How does not explain a Searches map visitors cannot see');
  await p.goto('about:blank');
  await p.goto(BASE + '#s=NY&i=' + LEADER + '&t=' + encodeURIComponent('x:senate-democratic-leader-election-secret-ballot~G000555~qc20261202'));
  await p.waitForSelector('aside.shared', T);
  const t = await p.locator('#app').innerText();
  check(/Members in this link/.test(t) && !/Members in this take/.test(t), 'a shared ask is not called a take');
  await c.close();
});

await run('home order by state', async () => {
  for (const [loc, first, name] of [[{ s: 'TX', d: 18 }, 'issues', 'TX-18 (no senator in the vote): your record comes before the Schumer story'], [{ s: 'MA', d: 7 }, 'feature', 'MA-7 (both senators voted): the Schumer story comes first']]) {
    const { c, p } = await context({ loc });
    await p.goto(BASE + `#s=${loc.s}&d=${loc.d}`);
    await p.waitForSelector('.feature', T);
    const order = await p.evaluate(() => { const f = document.querySelector('.feature'); const h = [...document.querySelectorAll('#app h1')].find((e) => /Issues Congress voted on/.test(e.textContent)); return h.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING ? 'issues' : 'feature'; });
    check(order === first, name);
    await c.close();
  }
});

await run('desktop toast clears the menu', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 }, width: 1280 });
  await p.goto(BASE + '#p=news');
  await p.waitForSelector('#tabbar .tab', T);
  await p.click('[data-act="share-page"]');
  await p.click('#sharebox [data-act="do-copy"]');
  await p.waitForSelector('#toast.on', T);
  await p.waitForTimeout(400);
  const [t, b] = await p.evaluate(() => ['#toast', '#tabbar'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top, r.bottom]; }));
  check(t[1] <= b[0] || b[1] <= t[0], `the toast does not cover the menu (${t.map(Math.round)} vs ${b.map(Math.round)})`);
  await c.close();
});

await run('senators already on the record', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE + '#s=MA&d=7&i=' + LEADER);
  await p.waitForSelector('#evmine', T);
  const markey = p.locator('.evmine .pcard', { hasText: 'Markey' });
  const btn = markey.locator('[data-act="ask"]');
  check((await btn.innerText()).trim() === 'Ask Sen. Markey why', 'Markey, who said how he voted, is asked why, not to confirm');
  await btn.click();
  await p.waitForSelector('#askpanel', T);
  check((await p.locator('#askpanel .opener').innerText()) === 'The Washington Post reported that after the vote on December 1, 2026, you said you supported Van Hollen for Senate Democratic leader. Thank you for saying where you stood. Why did you choose Van Hollen?', 'the draft cites what he said after the vote: ' + await p.locator('#askpanel .opener').innerText());
  const warren = p.locator('.evmine .pcard', { hasText: 'Warren' }).locator('[data-act="ask"]');
  check(/^Ask Sen\. Warren about this vote$/.test((await warren.innerText()).trim()), 'Warren, who declined to say, still gets the ballot question');
  // Closing the message puts focus back on the button that opened it.
  await p.keyboard.press('Escape');
  await p.waitForTimeout(300);
  check(await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-act="ask"][data-m="M000133"]')), 'Escape returns focus to the ask button');
  await c.close();
});

await run('take keeps focus', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  const b = p.locator('.vote-row .take [data-tone="disagree"]').first();
  await b.focus();
  await p.keyboard.press('Enter');
  await p.waitForSelector('#askpanel', T);
  await p.waitForTimeout(300);
  check(await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-act="take"][aria-pressed="true"]')), 'after Enter on I disagree, focus stays on that button');
  await p.locator('#askpanel [data-act="close-ask"]').click();
  await p.waitForTimeout(300);
  check(await p.evaluate(() => document.activeElement && document.activeElement.matches('[data-act="take"]')), 'Close returns focus to the take button');
  await c.close();
});

await run('tab order and targets', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  const order = [];
  for (let i = 0; i < 10; i++) { await p.keyboard.press('Tab'); order.push(await p.evaluate(() => (document.activeElement.closest('#tabbar') ? 'menu' : document.activeElement.closest('header') ? 'header' : 'other'))); }
  const firstMenu = order.indexOf('menu');
  check(firstMenu === -1 || !order.slice(firstMenu).includes('header'), 'the header controls come before the menu in tab order: ' + order.join(','));
  const small = await p.evaluate(() => [...document.querySelectorAll('.after > .link, .billlink > a')].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent.trim()));
  const any = await p.locator('.after > .link, .billlink > a').count();
  check(any > 0 && small.length === 0, `standalone links are 44px tall (${any} checked; small: ${small.join(', ')})`);
  await c.close();
});

// Review round: an old "confirm" link is not requoted as a different question, Close keeps focus on screen,
// the all-senators view says link, and a thank-you can still share a reply.
await run('review fixes', async () => {
  const { c, p } = await context();
  const ev = 'x:senate-democratic-leader-election-secret-ballot';
  await p.goto(BASE + '#s=MA&i=' + LEADER + '&t=' + encodeURIComponent(ev + '~M000133~qc20261201'));
  await p.waitForSelector('.sidetally', T);
  check((await p.locator('aside.shared').count()) === 0, 'a confirm link for a senator now asked why is dropped, not requoted');
  await p.goto('about:blank');
  await p.goto(BASE + '#s=MA&i=' + LEADER + '&t=' + encodeURIComponent(ev + '~M000133~qh20261202'));
  await p.waitForSelector('aside.shared', T);
  check(/Why did you choose Van Hollen\?/.test(await p.locator('aside.shared').innerText()), 'the why link quotes the why question');
  await p.locator('[data-act="mode"][data-m="all"]').first().click();
  await p.waitForSelector('[data-act="mode"][data-m="mine"]', T);
  check(/members in this link/.test(await p.locator('[data-act="mode"][data-m="mine"]').first().innerText()), 'the all-senators view says link too');
  await c.close();
});
await run('close keeps focus on screen', async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 600 } });
  await c.route('https://cdn.jsdelivr.net/**', (r) => r.abort('aborted'));
  await c.addInitScript(() => { try { localStorage.setItem('wts-a-loc', JSON.stringify({ s: 'MA', d: 7 })); } catch { /* fine */ } });
  const p = await c.newPage();
  await p.goto(BASE + '#s=MA&d=7&i=' + LEADER);
  await p.waitForSelector('#evmine', T);
  await p.locator('.evmine .pcard', { hasText: 'Markey' }).locator('[data-act="ask"]').click();
  await p.waitForSelector('#askpanel', T);
  await p.locator('#askpanel [data-act="close-ask"]').click();
  await p.waitForTimeout(400);
  const r = await p.evaluate(() => { const b = document.activeElement.getBoundingClientRect(); return [b.top, b.bottom, innerHeight, document.activeElement.dataset.act]; });
  check(r[3] === 'ask' && r[0] >= 0 && r[1] <= r[2], 'after Close the focused ask button is on screen: ' + JSON.stringify(r));
  await c.close();
});
await run('thank-you keeps reply sharing', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await c.unroute('https://cdn.jsdelivr.net/**');
  await p.route('**/a/tally.js', async (route) => { const real = await route.fetch(); await route.fulfill({ response: real, body: (await real.text()).replace(/^\s*script\.integrity = .*$/m, '') }); });
  await p.route('https://cdn.jsdelivr.net/**', (route) => route.fulfill({ contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: 'window.convex = { ConvexClient: class { onUpdate(n, a, cb) { cb({ n: 0, answers: [] }); return () => {}; } } };' }));
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  const row = p.locator('.vote-row:has(.take [data-tone="agree"])').first();
  await row.locator('.take [data-tone="agree"]').click();
  await p.waitForSelector('#askpanel', T);
  await p.fill('#own', 'I live in Chelsea and my family depends on this coverage every single month.');
  await p.locator('#askpanel [data-act="sent"]').click();
  await p.waitForSelector('.askedrow', T);
  await p.locator('.askedrow').getByText('Did they answer you? Share it').waitFor({ timeout: 8000 });
  check((await p.locator('.askedrow .tally-count').count()) === 0, 'a thank-you is not offered for the asked count but can still share a reply');
  await c.close();
});
check(errors.length === 0, 'no page errors: ' + JSON.stringify(errors.slice(0, 3)));
await browser.close();
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exitCode = fails ? 1 : 0;
