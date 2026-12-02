// Review fixes for the ask flow: the own-words lock cannot be gamed, asking is tied to the reader's own
// saved location, opening a sheet records nothing, and the copied message is complete and unaltered.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const DATA = BASE.replace('/a/', '/data/');
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errors = [];
const T = { timeout: 6000 };
const members = await (await fetch(DATA + 'members.json')).json();
const ossoff = members.find((m) => m.id === 'O000174');
const OWN = 'My cousin works construction in Atlanta and this changes who gets detained here.';

async function context(loc) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  await c.route((u) => !u.href.startsWith('http://localhost'), (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'stub' }));
  if (loc) await c.addInitScript((l) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify(l)); sessionStorage.setItem('seeded', '1'); } }, loc);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  return { c, p };
}
const laken = (p) => p.locator('article.bill', { hasText: /\bS\. 5\b/ }).first();

try {
  // 1. The lock: whitespace tricks, digits, the other tone's prefill, and part of a prefill do not count.
  {
    const { c, p } = await context({ s: 'GA', d: 5, zip: '30303' });
    await p.goto(BASE + '#s=GA&d=5&i=Immigration');
    await p.waitForSelector('article.bill', T);
    await laken(p).locator('.vote.head .vote-row[data-m="O000174"] [data-act="ask"][data-tone="disagree"]').click();
    await p.waitForSelector('#ask[open]', T);
    const disagree = await p.locator('#ask .opener').innerText();
    const send = p.locator('#ask [data-act="send"]');
    const locked = async (text, what) => { await p.fill('#own', text); check(await send.isDisabled(), 'locked: ' + what); };
    await locked(disagree.replace(/ /g, '  '), 'prefill with double spaces');
    await locked(disagree.replace(/ /g, '\n'), 'prefill with newlines');
    await locked(disagree.replace(/ /g, ' '), 'prefill with nonbreaking spaces');
    await locked('1 2 3 4 5 6 7 8 9 10', 'ten standalone digits');
    await locked(disagree.split('?')[0] + '?', 'only the first sentence of the prefill');
    await locked(disagree.split(' ').slice(1).join(' '), 'prefill without its first word');
    await locked(disagree.replace('vote', 'v\u043Ete'), 'prefill with a Cyrillic letter inside "vote"');
    await locked(disagree.replace('vote', 'vo\u200Bte'), 'prefill with a zero-width space inside "vote"');
    await locked('neighbor '.repeat(8), 'one word typed eight times');
    const splitEach = (ch) => disagree.replace(/\b(Why|did|you|vote|with|that)\b/g, (w) => w.slice(0, 2) + ch + w.slice(2));
    await locked(splitEach('\u034F'), 'prefill with a combining grapheme joiner inside six words');
    await locked(splitEach('\u202E'), 'prefill with a right-to-left override inside six words');
    await p.fill('#own', '');
    check(/different words/.test(await p.locator('#ask-note').innerText()), 'the hint says the words must be different');
    await p.fill('#own', disagree);
    await p.locator('#ask [data-act="tone"][data-tone="agree"]').click();
    check(await send.isDisabled(), 'locked: disagree prefill pasted, then switched to agree');
    await p.fill('#own', OWN);
    check(!(await send.isDisabled()), 'unlocked by a real sentence');
    await c.close();
  }

  // 2. Asking follows the reader's own saved location, never the link's.
  {
    const share = BASE + '#s=GA&d=5&i=Immigration&t=' + encodeURIComponent('s119-7~O000174~a');
    const { c, p } = await context({ s: 'MA', d: 7, zip: '02139' });
    await p.goto(share);
    await p.waitForSelector('.shared', T);
    check((await p.locator('[data-act="ask"]').count()) === 0, 'MA reader viewing a GA take gets no ask buttons for GA members');
    check(!/I am a constituent/i.test(await p.locator('body').evaluate((e) => e.textContent)), 'no constituent claim on that page');
    await c.close();
    const fresh = await context(null);
    await fresh.p.goto(share);
    await fresh.p.waitForSelector('.shared', T);
    check((await fresh.p.locator('[data-act="ask"]').count()) === 0, 'a reader with no saved location gets no ask buttons from a shared link');
    await fresh.p.goto('about:blank');
    await fresh.p.goto(BASE + '#s=GA&d=5&i=Immigration');
    await fresh.p.waitForSelector('article.bill', T);
    check((await fresh.p.locator('[data-act="ask"]').count()) === 0, 'a plain link with no saved location: no ask buttons yet');
    await fresh.p.click('[data-act="claim-loc"]');
    await fresh.p.waitForSelector('[data-act="ask"]', T);
    check(JSON.parse(await fresh.p.evaluate(() => localStorage.getItem('wts-a-loc'))).s === 'GA', '"I live here" saves the place and turns asking on');
    await fresh.c.close();
    // A GA-5 reader asking from a link made in their own district: the script uses their own ZIP.
    const own = await context({ s: 'GA', d: 5, zip: '30303' });
    await own.p.goto(share);
    await own.p.waitForSelector('.shared', T);
    await laken(own.p).locator('.vote.head .vote-row[data-m="W000788"] [data-act="ask"][data-tone="disagree"]').click();
    check(/constituent in ZIP 30303/.test(await own.p.locator('#ask .script').innerText()), 'own members from a shared link: script uses the reader\'s own ZIP');
    await own.c.close();
  }

  // 3. Opening a sheet records no take; only choosing one does.
  {
    const { c, p } = await context({ s: 'FL', d: 24 });
    await p.goto(BASE + '#s=FL&d=24&i=Immigration');
    await p.waitForSelector('article.bill', T);
    while (await p.locator('[data-act="more-bills"]').count()) await p.click('[data-act="more-bills"]');
    await p.locator('.vote-row.pX [data-act="ask"]').first().click();
    await p.waitForSelector('#ask[open]', T);
    await p.click('#ask [data-act="close-ask"]');
    check(Object.keys(JSON.parse(await p.evaluate(() => localStorage.getItem('wts-a-takes') || '{}'))).length === 0, 'opening and closing a missed-vote sheet adds nothing to your take');
    check((await p.locator('[data-act="open-share"]').count()) === 0, 'and offers no share of a take you never made');
    await c.close();
  }

  // 4. The copied message: their words exactly, plus the official record link; the no-form fallback says so.
  {
    const { c, p } = await context({ s: 'GA', d: 5, zip: '30303' });
    await p.goto(BASE + '#s=GA&d=5&i=Immigration');
    await p.waitForSelector('article.bill', T);
    await laken(p).locator('.vote.head .vote-row[data-m="O000174"] [data-act="ask"][data-tone="agree"]').click();
    const typed = '  ' + OWN + '\n\nSigned, a neighbor  ';
    await p.fill('#own', typed);
    const opener = await p.locator('#ask .opener').innerText();
    const pop = c.waitForEvent('page', T).catch(() => null);
    await p.click('#ask [data-act="send"]');
    await pop;
    const clip = await p.evaluate(() => navigator.clipboard.readText());
    check(clip.includes(typed), 'clipboard keeps their words exactly, spaces and all');
    check(clip.startsWith(opener) && clip.includes('https://www.senate.gov/legislative/LIS/roll_call_votes/vote1191/vote_119_1_00007.htm'), 'clipboard includes the official Senate record link');
    await c.close();
    const nf = await context({ s: 'GA', d: 5, zip: '30303' });
    await nf.c.route('**/data/members.json', (r) => r.fulfill({ json: members.map((m) => (m.id === ossoff.id ? { ...m, contactForm: null } : m)) }));
    await nf.p.goto(BASE + '#s=GA&d=5&i=Immigration');
    await nf.p.waitForSelector('article.bill', T);
    await laken(nf.p).locator('.vote.head .vote-row[data-m="O000174"] [data-act="ask"][data-tone="agree"]').click();
    await nf.p.fill('#own', OWN);
    const pop2 = nf.c.waitForEvent('page', T).catch(() => null);
    await nf.p.click('#ask [data-act="send"]');
    await pop2;
    await nf.p.waitForTimeout(200);
    const note = await nf.p.locator('#ask-note').innerText();
    check(/website/i.test(note) && /Contact/.test(note) && !/form that just opened/.test(note), 'no-form fallback says it opened their website: ' + note);
    await nf.c.close();
  }
  // 5. A draft only carries to another member on the same vote with the same take, and the Senate
  //    done button fits a call as well as a message.
  {
    const { c, p } = await context({ s: 'GA', d: 5, zip: '30303' });
    await p.goto(BASE + '#s=GA&d=5&i=Immigration');
    await p.waitForSelector('article.bill', T);
    await laken(p).locator('.vote.head .vote-row[data-m="O000174"] [data-act="ask"][data-tone="disagree"]').click();
    await p.fill('#own', OWN);
    check(/called/.test(await p.locator('#ask [data-act="sent"]').innerText()), 'Senate done button covers calling too');
    await p.click('#ask [data-act="close-ask"]');
    await laken(p).locator('.vote.head .vote-row[data-m="W000790"] [data-act="ask"][data-tone="disagree"]').click();
    check((await p.inputValue('#own')) === OWN, 'draft carries to the other senator on the same vote and take');
    await p.click('#ask [data-act="close-ask"]');
    // Flipping the take on an empty sheet must not relabel a saved draft for the other take.
    await laken(p).locator('.vote.head .vote-row[data-m="W000790"] [data-act="ask"][data-tone="agree"]').click();
    await p.click('#ask [data-act="tone"][data-tone="disagree"]');
    await p.fill('#own', '');
    await p.click('#ask [data-act="tone"][data-tone="agree"]');
    await p.click('#ask [data-act="close-ask"]');
    await laken(p).locator('.vote.head .vote-row[data-m="O000174"] [data-act="ask"][data-tone="agree"]').click();
    check((await p.inputValue('#own')) === '' && await p.locator('#ask [data-act="send"]').isDisabled(), 'a disagree draft never shows up on an agree sheet');
    await p.click('#ask [data-act="close-ask"]');
    const other = p.locator('article.bill').filter({ hasNotText: /\bS\. 5\b/ }).locator('.vote-row[data-m="O000174"] [data-act="ask"]').first();
    await other.click();
    await p.waitForSelector('#ask[open]', T);
    check((await p.inputValue('#own')) === '' && await p.locator('#ask [data-act="send"]').isDisabled(), 'a different vote starts empty and locked');
    await c.close();
  }
} catch (e) { fails++; console.log('EXCEPTION ' + e.message.split('\n')[0]); }
check(!errors.length, 'no page errors ' + errors.join('; '));
await browser.close(); console.log(fails ? fails + ' failed' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
