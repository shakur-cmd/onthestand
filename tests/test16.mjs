// Your asks: after you ask, your home page lists it, newest first, with the reply form one tap away and a link back
// to the vote. Someone else's state or a shared link never shows your asks.
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0;
const check = (ok, name) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name); };
const errors = [];
const T = { timeout: 8000 };
const run = async (name, fn) => { try { await fn(); } catch (e) { check(false, name + ': ' + String(e).split('\n')[0]); } };

async function context() {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify({ s: 'MA', d: 7 })); sessionStorage.setItem('seeded', '1'); } window.open = () => null; } catch { /* about:blank */ } });
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  // A stand-in for the public count, so the reply form shows without touching the real database.
  await p.route('**/a/tally.js', async (route) => { const real = await route.fetch(); await route.fulfill({ response: real, body: (await real.text()).replace(/^\s*script\.integrity = .*$/m, '') }); });
  await p.route('https://cdn.jsdelivr.net/**', (route) => route.fulfill({ contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' }, body: 'window.convex = { ConvexClient: class { onUpdate(n, a, cb) { cb({ n: 0, answers: [] }); return () => {}; } } };' }));
  return { c, p };
}
const askOn = async (p, n, words) => {
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  await p.locator('.vote-row .take [data-tone="disagree"]').nth(n).click();
  await p.waitForSelector('#askpanel #own', T);
  const vote = await p.locator('#askpanel').evaluate((e) => e.closest('[data-v], article')?.querySelector('h3, h2')?.textContent || '');
  await p.fill('#own', words);
  await p.locator('#askpanel [data-act="sent"]').click();
  await p.waitForSelector('.askedrow', T);
  return vote;
};

await run('your asks on the home page', async () => {
  const { c, p } = await context();
  await p.goto(BASE + '#s=MA&d=7');
  await p.waitForSelector('#irows', T);
  check((await p.locator('.myasks').count()) === 0, 'no asks yet: no Your asks section');
  await askOn(p, 0, 'My mother in Chelsea depends on this clinic and waits weeks already.');
  await p.goto(BASE + '#s=MA&d=7');
  await p.waitForSelector('.myasks .myask', T);
  const items = p.locator('.myasks .myask');
  check((await items.count()) === 1, 'one ask listed');
  const text = await items.first().innerText();
  check(/^On /.test(text) && /You asked (Sen|Rep)\./.test(text), 'it names the vote and who you asked: ' + text.split('\n').slice(0, 2).join(' | '));
  await items.first().getByText('Did they answer you? Share it').click();
  check(await items.first().locator('textarea[name="text"]').isVisible(), 'the reply form opens right there');
  const href = await items.first().locator('p a').first().getAttribute('href');
  check(/i=Health/.test(href) && /at=/.test(href) && /s=MA/.test(href), 'the link goes back to that vote on the issue page you asked from: ' + href);
  await items.first().locator('p a').first().click();
  await p.waitForSelector('article.bill', T);
  check(/i=Health/.test(p.url()), 'and opens it');
  // Another state's page is not yours, so your asks stay off it.
  await p.goto(BASE + '#s=TX&d=12');
  await p.waitForSelector('#irows', T);
  check((await p.locator('.myasks').count()) === 0, 'another state shows none of your asks');
  await c.close();
});

await run('newest first, three shown', async () => {
  const { c, p } = await context();
  await p.goto(BASE);
  // Four asks on four dates, set up directly from the vote rows on the Health page.
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  await p.evaluate(() => {
    // Three House votes plus the Schumer story, which has no vote file behind it.
    const keys = [...new Set([...document.querySelectorAll('.take [data-tone="disagree"][data-e][data-m]')].map((b) => b.dataset.e + '~' + b.dataset.m))].slice(0, 3)
      .concat('x:senate-democratic-leader-election-secret-ballot~M000133');
    localStorage.setItem('wts-a-asked', JSON.stringify(Object.fromEntries(keys.map((k, n) => [k, { tone: 'disagree', date: `2026-11-0${n + 1}`, i: 'Health' }]))));
  });
  await p.goto('about:blank'); await p.goto(BASE + '#s=MA&d=7');
  await p.waitForSelector('.myasks .myask', T);
  check((await p.locator('.myasks > ul > .myask').count()) === 3 && /1 older/.test(await p.locator('.myasks > details > summary').innerText()), 'three newest shown, the rest folded');
  const dates = await p.locator('.myasks .myask .asked').allInnerTexts();
  check(/Schumer|leader/i.test(await p.locator('.myasks > ul > .myask').first().innerText()), 'the story ask is named by its story');
  check(/Nov 4, 2026/.test(dates[0]) && /Nov 3, 2026/.test(dates[1]) && /Nov 2, 2026/.test(dates[2]), 'newest first: ' + dates.slice(0, 3).map((d) => d.match(/on (.*?)\./)?.[1]).join(', '));
  await c.close();
});

check(errors.length === 0, 'no page errors: ' + JSON.stringify(errors.slice(0, 3)));
await browser.close();
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exitCode = fails ? 1 : 0;
