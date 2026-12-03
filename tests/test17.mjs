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

async function context({ width = 1280, nativeShare = false, noClipboardApi = false } = {}) {
  const c = await browser.newContext({ viewport: { width, height: 800 } });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.route('https://cdn.jsdelivr.net/**', (r) => r.abort('aborted'));
  await c.addInitScript((native) => {
    try {
      if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify({ s: 'MA', d: 7 })); sessionStorage.setItem('seeded', '1'); }
      window.open = () => null;
      // A slow phone share, released by the test, to catch a late answer landing on a different share.
      Object.defineProperty(navigator, 'share', { value: native ? (d) => { window.__shared = d; return native === 'slow' ? new Promise((r) => { window.__release = r; }) : Promise.resolve(); } : undefined });
    } catch { /* about:blank */ }
  }, nativeShare);
  if (noClipboardApi) await c.addInitScript(() => { try { const w = navigator.clipboard.writeText.bind(navigator.clipboard); window.__write = w; navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); } catch { /* fine */ } });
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

await run('Share my take: every network, each within its limit, even with many votes', async () => {
  const { c, p } = await context();
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  // Many takes make a long link.
  const n = await p.locator('.vote-row .take [data-tone="agree"]').count();
  for (let i = 0; i < Math.min(n, 12); i++) { await p.locator('.vote-row .take [data-tone="agree"]').nth(i).click(); await p.waitForTimeout(80); }
  await p.locator('[data-act="open-share"]').first().click();
  await p.waitForSelector('#sharebox[open]', T);
  check(/^Your take/.test(await p.locator('#share-h').innerText()) && /\n/.test(await p.locator('#sharetext').textContent()), 'Share my take opens the sheet with your take');
  const l = await links(p);
  const over = l.filter(([t, h]) => {
    const u = new URL(h);
    if (t === 'Bluesky') return [...u.searchParams.get('text')].length > 300;
    if (t === 'Threads') return [...u.searchParams.get('text')].length > 500;
    if (t === 'X') return u.searchParams.get('text').length > 256;
    return false;
  });
  check(l.length >= 6 && over.length === 0, `${l.length} networks, none over its limit (${Math.min(n, 12)} takes)` + (over.length ? ': ' + over.map(([t]) => t).join(', ') : ''));
  // A take on many votes: a 600-character link leaves Bluesky no room and Threads very little.
  const long = await p.evaluate(() => netLinks({ text: 'I agree with how they voted on these. '.repeat(8), url: 'https://onthestand.org/a/#t=' + 'h119-371~P000617~a,'.repeat(30) }).map(([t, h]) => [t, h]));
  const lover = long.filter(([t, h]) => { const u = new URL(h); return (t === 'Bluesky' && [...u.searchParams.get('text')].length > 300) || (t === 'Threads' && [...u.searchParams.get('text')].length > 500); });
  check(lover.length === 0 && !long.some(([t]) => t === 'Bluesky'), 'a very long link: Bluesky left out, nothing over its limit: ' + long.map(([t]) => t).join(', '));
  await c.close();
});

await run('Copy works when the clipboard API is refused', async () => {
  const { c, p } = await context({ noClipboardApi: true });
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  await p.evaluate(() => window.__write('SENTINEL'));
  await p.click('[data-act="share-page"]');
  await p.waitForSelector('#sharebox[open]', T);
  const want = await p.locator('#sharetext').textContent();
  await p.click('#sharebox [data-act="do-copy"]');
  await p.waitForTimeout(300);
  const got = await p.evaluate(() => navigator.clipboard.readText());
  check(got !== 'SENTINEL' && got.includes(want.split('\n')[1]), 'the fallback copy really lands on the clipboard: ' + got.slice(0, 40));
  await c.close();
});

await run('a late phone share never marks a different one as shared', async () => {
  const { c, p } = await context({ width: 390, nativeShare: 'slow' });
  await p.goto(BASE + '#s=MA&d=7&i=Health');
  await p.waitForSelector('article.bill', T);
  await p.click('[data-act="share-page"]');
  await p.waitForSelector('#sharebox[open]', T);
  await p.click('#sharebtn');
  await p.click('#sharebox [value="close"]');
  await p.locator('.sharelink').first().click();
  await p.waitForSelector('#sharebox[open]', T);
  await p.evaluate(() => window.__release());
  await p.waitForTimeout(200);
  check(!/Shared/.test(await p.locator('#sharestatus').innerText()), 'the vote sheet does not say Shared');
  await c.close();
});

await run('robots lets crawlers see the drafts are noindex', async () => {
  const r = await (await fetch(BASE.replace(/a\/$/, 'robots.txt'))).text();
  check(!/Disallow:\s*\/\S/.test(r) && /Sitemap: https:\/\/onthestand\.org\/sitemap\.xml/.test(r), 'robots.txt blocks nothing, so the noindex headers on the drafts can be read');
});

check(errors.length === 0, 'no page errors: ' + JSON.stringify(errors.slice(0, 3)));
await browser.close();
console.log(fails ? fails + ' FAILED' : 'ALL PASS');
process.exitCode = fails ? 1 : 0;
