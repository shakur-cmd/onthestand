// The share sheet: every Share button opens one, with a prefilled button per network that fits each network's limit,
// the phone's own share sheet when there is one, and Copy.
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0;
const check = (ok, name) => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name); };
const errors = [];
const T = { timeout: 8000 };
const run = async (name, fn) => { try { await fn(); } catch (e) { check(false, name + ': ' + String(e).split('\n')[0]); } };
const NETS = ['X', 'Facebook', 'Bluesky', 'Threads', 'Reddit', 'LinkedIn', 'WhatsApp', 'Email'];

async function context({ width = 1280, nativeShare = false } = {}) {
  const c = await browser.newContext({ viewport: { width, height: 800 } });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.route('https://cdn.jsdelivr.net/**', (r) => r.abort('aborted'));
  await c.addInitScript((native) => {
    try {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify({ s: 'MA', d: 7 })); sessionStorage.setItem('seeded', '1'); }
      window.open = () => null;
      Object.defineProperty(navigator, 'share', { value: native ? (d) => { window.__shared = d; return Promise.resolve(); } : undefined });
    } catch { /* about:blank */ }
  }, nativeShare);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  return { c, p };
}
const ask = async (p) => {
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  await p.locator('.vote-row .take [data-tone="disagree"]').first().click();
  await p.waitForSelector('#askpanel #own', T);
  await p.fill('#own', 'My mother in Chelsea depends on this clinic and already waits weeks for care.');
  await p.locator('#askpanel [data-act="sent"]').click();
  await p.waitForSelector('.askedrow', T);
};
const links = (p) => p.locator('#sharenets a').evaluateAll((as) => as.map((a) => [a.textContent, a.href]));

await run('share that you asked, on a desktop', async () => {
  const { c, p } = await context();
  await ask(p);
  await p.locator('[data-act="share-asked"]').first().click();
  await p.waitForSelector('#sharebox[open]', T);
  const l = await links(p);
  check(NETS.every((n) => l.some(([t]) => t === n)), 'a button for each network: ' + l.map(([t]) => t).join(', '));
  const get = (n) => new URL(l.find(([t]) => t === n)[1]);
  const x = get('X');
  check(x.hostname === 'x.com' && x.searchParams.get('text').length <= 256 && /t=h/.test(decodeURIComponent(x.searchParams.get('url'))), 'X: text fits beside the link (' + x.searchParams.get('text').length + ' chars), link opens the ask');
  const b = get('Bluesky').searchParams.get('text');
  check([...b].length <= 300 && /^I asked Rep\. /.test(b) && /https?:\/\//.test(b), 'Bluesky: whole post fits in 300 (' + [...b].length + ')');
  check([...get('Threads').searchParams.get('text')].length <= 500, 'Threads: fits in 500');
  check(/facebook\.com\/sharer/.test(get('Facebook').href) && /linkedin\.com\/sharing/.test(get('LinkedIn').href) && /reddit\.com\/submit/.test(get('Reddit').href) && /^https:\/\/wa\.me\//.test(get('WhatsApp').href) && get('Email').protocol === 'mailto:', 'Facebook, LinkedIn, Reddit, WhatsApp and Email go to their own share pages');
  check(!/My mother in Chelsea/.test(l.map(([, h]) => decodeURIComponent(h)).join(' ')), 'your own words are in none of them');
  check(await p.locator('#sharebtn').isHidden(), 'no phone share sheet here, so no More apps button');
  await p.click('#sharebox [data-act="do-copy"]');
  await p.waitForSelector('#toast.on', T);
  check(!(await p.locator('#sharebox').evaluate((d) => d.open)) && /http/.test(await p.evaluate(() => navigator.clipboard.readText())), 'Copy closes the sheet and copies the text and link');
  await c.close();
});

await run('every Share button opens the sheet', async () => {
  const { c, p } = await context();
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  for (const sel of ['[data-act="share-page"]', '.sharelink']) {
    await p.locator(sel).first().click();
    await p.waitForSelector('#sharebox[open]', T);
    check((await links(p)).length === 8, sel + ': opens the sheet with every network');
    await p.click('#sharebox [value="close"]');
  }
  // The take card under a vote carries the same networks.
  await p.locator('.vote-row .take [data-tone="agree"]').first().click();
  await p.waitForSelector('.sharewrap', T);
  const card = await p.locator('.sharewrap .sharegrid a').evaluateAll((as) => as.map((a) => a.textContent));
  check(NETS.every((n) => card.includes(n)), 'take card: every network: ' + card.join(', '));
  await c.close();
});

await run('on a phone, More apps opens its own share sheet', async () => {
  const { c, p } = await context({ width: 390, nativeShare: true });
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  await p.click('[data-act="share-page"]');
  await p.waitForSelector('#sharebox[open]', T);
  await p.click('#sharebtn');
  await p.waitForTimeout(200);
  const shared = await p.evaluate(() => window.__shared);
  check(!!shared && /#/.test(shared.url) && shared.text.length > 20, 'More apps hands the text and link to the phone');
  await c.close();
});

check(errors.length === 0, 'no page errors: ' + JSON.stringify(errors.slice(0, 3)));
await browser.close();
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exitCode = fails ? 1 : 0;
