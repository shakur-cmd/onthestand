// Correctness: outcome words, measure grouping, summaries, tallies, statements, shared takes, ZIP lookup.
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const DATA = BASE.replace('/a/', '/data/');
const errors = [];
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'PASS ' : 'FAIL ') + msg); };

const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const W = +(process.env.W || 390);
const ctx = await browser.newContext({ viewport: { width: W, height: 844 } });
// Tests open pages by URL; treat the URL's place as the reader's own (as if they had picked it),
// except for shared takes, which must not change who the reader is.
await ctx.addInitScript(() => { const p = new URLSearchParams(location.hash.slice(1)); if (p.get('s') && !p.get('t')) localStorage.setItem('wts-a-loc', JSON.stringify({ s: p.get('s'), d: p.get('d') == null ? null : +p.get('d') })); });

await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const app = () => page.locator('#app').innerText();
const all = () => page.locator('#app').evaluate((e) => e.textContent);
const open = async (hash, sel = 'article.bill') => { await page.goto('about:blank'); await page.goto(BASE + '#' + hash); await page.waitForSelector(sel, { timeout: 8000 }); await page.waitForTimeout(150); };
const showAll = async () => { while (await page.locator('[data-act="more-bills"]').count()) { await page.click('[data-act="more-bills"]'); await page.waitForTimeout(60); } };
const card = (re) => page.locator('article.bill', { hasText: re }).first();
// Agree or disagree from a card, then close the sheet without sending anything.
// A take: tap I agree or I disagree (the message opens inline under that vote), optionally switch, then close it.
const take = async (loc, tone) => { await loc.click(); await page.waitForSelector('#askpanel'); if (tone) await page.locator('.vote-row:has(#askpanel) .take [data-tone="' + tone + '"]').click(); await page.click('#askpanel [data-act="close-ask"]'); await page.waitForSelector('#askpanel', { state: 'detached' }); };
const shareText = async () => { await page.locator('[data-act="open-share"]').first().click(); await page.waitForSelector('#sharebox[open]'); const t = await page.locator('#sharetext').textContent(); await page.keyboard.press('Escape'); return t; };
const members = await (await fetch(DATA + 'members.json')).json();

try {
  // Outcome wording from the result text: S.J.Res. 71 was "Joint Resolution Defeated".
  await open('s=GA&d=5&i=Emergency%20Management');
  await showAll();
  const sj = card('S.J.Res. 71');
  const sjText = await sj.innerText();
  check(/Defeated 47 to 51/.test(sjText) && !/Passed 47 to 51/.test(sjText), 'S.J.Res. 71 says Defeated 47 to 51');
  await take(sj.locator('.take [data-act="take"][data-tone="agree"]').first());
  const sjShare = await shareText();
  check(/defeated 47 to 51/i.test(sjShare) && !/passed 47 to 51/i.test(sjShare), 'share text says defeated');
  await page.evaluate(() => localStorage.removeItem('wts-a-takes'));

  // International Affairs in Georgia: labels, separate measures, and others' statements one tap away.
  await open('s=GA&d=5&i=International%20Affairs');
  await showAll();
  const t928 = await card('H.Con.Res. 93').innerText();
  check(!/Senate's version/.test(t928), 's119-928 is not labelled as the Senate\'s version');
  const g86 = card('H.Con.Res. 86');
  check((await page.locator('article.bill', { hasText: 'H.Con.Res. 86' }).count()) >= 1 && !(await g86.innerText()).includes('H.Con.Res. 93'), 'H.Con.Res. 86 and 93 are separate measures');
  const booker = g86.locator('details.fold', { hasText: 'What members said' }).first();
  check((await booker.count()) === 1 && /chipping away/.test(await booker.evaluate((e) => e.textContent)), 'Booker statement is one tap away for a Georgia reader');

  // No misleading shell-bill purpose on HR5334; entities decoded.
  // The CRS sentence itself mentions early childhood educators; the old shell-bill title must not show anywhere else.
  const hr = card('Sanctioning Russia and Iran');
  const hrText = (await hr.innerText()).replace(await hr.locator('.sum').innerText(), '');
  check(!/Purpose, as written/.test(hrText) && !/early childhood/.test(hrText), 'no shell-bill purpose on HR5334');
  await open('s=GA&d=5&i=Health');
  await showAll();
  check(!/&#\d+;|&amp;/.test(await all()), 'HTML entities decoded');

  // Former members: tallies add up to the official count.
  await open('s=GA&d=5&i=Immigration&v=all', '.tally');
  const sums = await page.evaluate(() => [...document.querySelectorAll('.tally')].slice(0, 6).map((t) => ({ yes: [...t.querySelectorAll('tbody tr')].reduce((a, r) => a + (+r.children[1].textContent || 0), 0), official: +t.dataset.yea })));
  check(sums.length > 0 && sums.every((s) => s.yes === s.official), 'tallies match official yes counts ' + JSON.stringify(sums));

  // Missed votes explained; totals one tap away.
  await open('s=GA&d=5&i=Immigration');
  await page.locator('details[data-key="totals"] summary').click();
  const totals = await page.locator('details[data-key="totals"]').innerText();
  check(/Yes/.test(totals) && /Missed/.test(totals) && /miss votes for many reasons, including illness and family/.test(totals), 'totals table with the missed-vote note, one tap away');

  // State only: both senators, and a way to add the district.
  await page.goto('about:blank'); await page.goto(BASE + '#s=GA&i=Immigration');
  await page.waitForSelector('article.bill');
  const head = await page.locator('.pagehead').innerText();
  check(/Add your district/.test(head) && (await page.locator('.vote-row[data-m="O000174"]').count()) > 0 && (await page.locator('.vote-row[data-m="W000790"]').count()) > 0 && (await page.locator('.vote-row[data-m="W000788"]').count()) === 0, 'state only shows both senators and asks for the district');

  // CRS summary: one whole sentence, with the Congress.gov link.
  await open('s=GA&d=5&i=Immigration');
  const lr = card(/\bS\. 5\b/);
  const lrSum = await lr.locator('.sum').innerText();
  check(/Congressional Research Service summary/.test(await lr.innerText()) && /requires the Department of Homeland Security/.test(lrSum) && /[.!?]$/.test(lrSum), 'CRS first sentence on Laken Riley: ' + lrSum.slice(0, 60));
  check((await lr.locator('a[href*="congress.gov/bill/119th-congress/senate-bill/5"]').count()) === 1, 'Congress.gov link');

  // Plain issue names, official name on the record page.
  await page.click('[data-act="edit-issue"]');
  await page.waitForSelector('#irows');
  check(/^Budget, taxes and spending\s+\d+ votes$/.test(await page.locator('#irows [data-i="Economics and Public Finance"]').innerText()), 'issue row uses the plain name, with its vote count');
  await page.click('[data-i="Economics and Public Finance"]');
  await page.waitForSelector('article.bill');
  check(/Congress\.gov policy area: Economics and Public Finance/.test(await page.locator('.pagehead').innerText()), 'official policy area named on the record page');

  // Takes on a final vote and a folded vote; each sentence links its roll call; the preview starts with the take.
  await page.evaluate(() => localStorage.removeItem('wts-a-takes'));
  await open('s=GA&d=5&i=Immigration');
  const lr2 = card(/\bS\. 5\b/);
  await take(lr2.locator('.vote.head .vote-row[data-m="O000174"] .take [data-tone="agree"]'));
  await lr2.locator('details.more summary').click();
  await lr2.locator('.more-body details.vrow summary').first().click();
  await lr2.locator('.more-body [data-act="take"]').first().waitFor();
  check((await lr2.locator('.more-body [data-act="take"]').count()) > 0, 'agree and disagree on folded votes too');
  await take(lr2.locator('.more-body .take [data-act="take"][data-tone="disagree"]').first());
  const share = await shareText();
  console.log(share.split('\n').map((l) => '    ' + l).join('\n'));
  check((share.match(/senate\.gov\/legislative\/LIS\/roll_call_votes\/vote119\d\/vote_119_\d_\d{5}\.htm/g) || []).length === 2, 'each take links to its roll call');
  check(/^My take on Immigration:\n- On /.test(share), 'share preview starts with the take');
  await page.locator('[data-act="open-share"]').first().click();
  check((await page.locator('#sharetext').evaluate((e) => e.scrollTop)) === 0, 'share preview scrolled to the top');
  await page.keyboard.press('Escape');

  // The person who gets the link sees "Members in this take", not "Your members".
  const url = share.trim().split('\n').pop();
  const ctx2 = await browser.newContext({ viewport: { width: W, height: 844 } });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push('shared: ' + e));
  await p2.goto(url);
  await p2.waitForSelector('.shared');
  const ph = await p2.locator('#app').innerText();
  check(/Members in this take/.test(ph) && !/Your members/.test(ph), 'recipient sees Members in this take, not Your members');
  await ctx2.close();

  // Leader vote.
  await open('s=GA&d=5&i=x%3Asenate-democratic-leader-election-secret-ballot', '.sidetally');
  check(/Abstained \((his|their) office said so publicly\)/.test(await page.locator('.evmine').evaluate((e) => e.textContent)), 'Ossoff: abstained, office said so publicly');
  await open('s=MA&d=7&i=x%3Asenate-democratic-leader-election-secret-ballot&v=all', '.evsec');
  const lall = await app();
  check(/before the vote/.test(lall) && /after the vote/.test(lall), 'statements say before or after the vote');
  check(/No public statement found by us/.test(lall) && /Declined to say how they voted \(/.test(lall) && /Abstained \(/.test(lall), 'Declined, Abstained and No statement found are separate');
  const st = await page.locator('.sidetally').innerText();
  check(/Backed Schumer/.test(st) && /Backed Van Hollen/.test(st) && /Neither/.test(st) && /No public statement found by us/.test(st) && /as of/i.test(st) && /secret ballot/i.test(st), 'tally by side with as-of and caveat');

  // ZIP lookup.
  await page.goto('about:blank'); await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank'); await page.goto(BASE);
  await page.fill('#zip', '30303');
  await page.waitForSelector('.loc');
  check(/Ossoff, Warnock, Williams/.test(await page.locator('.loc').innerText()), 'ZIP 30303 finds GA-5 in one step');
  check(JSON.parse(await page.evaluate(() => localStorage.getItem('wts-a-loc'))).zip === '30303', 'ZIP kept on the device for the call script');
  await page.click('[data-act="edit-where"]');
  await page.fill('#zip', '02139');
  await page.waitForSelector('.dtile');
  const w = await app();
  check(/overlaps districts 7 and 5/.test(w) && (await page.locator('.dtile').count()) === 2 && /Pressley/.test(w), 'split ZIP 02139 offers districts 7 and 5 with names');
  check(/only roughly match/.test(w), 'the ZIP caveat shows only when a ZIP is split');
  await page.click('[data-act="where-reset"]');
  await page.fill('#zip', '00000');
  await page.waitForTimeout(300);
  check(/We do not have ZIP 00000/.test(await app()), 'unknown ZIP says so');
  await page.fill('#zip', '303');
  await page.click('[data-act="zip-go"]');
  check(/5 digits/.test(await app()), 'short ZIP asks for 5 digits');
  // Next Congress, served as modified data: the ZIP table is older than the roster, and a vote from the
  // previous Congress keeps its own bill title and Congress label through billKey.
  {
    const c3 = await browser.newContext({ viewport: { width: W, height: 844 } });
    const real = (f) => fetch(DATA + f).then((r) => r.json());
    const meta = await real('meta.json');
    await c3.route('**/data/meta.json', (r) => r.fulfill({ json: { ...meta, rosterCongress: 120, currentCongress: 119, congresses: [119, 120] } }));
    const sen = await real('votes-senate.json');
    const v = sen.votes.find((x) => x.id === 's119-7');
    Object.assign(v, { congress: 118, billKey: 'T-S5' });
    await c3.route('**/data/votes-senate.json', (r) => r.fulfill({ json: sen }));
    const bills = await real('bills.json');
    bills['T-S5'] = { ...bills.S5, title: 'Earlier Congress test title' };
    await c3.route('**/data/bills.json', (r) => r.fulfill({ json: bills }));
    const p3 = await c3.newPage();
    p3.on('pageerror', (e) => errors.push('fixture: ' + e));
    await p3.goto(BASE);
    await p3.waitForSelector('#zip');
    check(/from the 119th Congress\. District lines may have changed/.test(await p3.locator('#app').innerText()), 'ZIP warning when the roster is newer than the ZIP table');
    await p3.goto(BASE + '#s=GA&i=Immigration');
    await p3.waitForSelector('article.bill');
    while (await p3.locator('[data-act="more-bills"]').count()) await p3.click('[data-act="more-bills"]');
    const old = p3.locator('article.bill', { hasText: 'Earlier Congress test title' });
    check((await old.count()) === 1 && /S\. 5 \(118th Congress\)/.test(await old.innerText()), 'previous-Congress vote keeps its own title and Congress label');
    check(/119th and 120th Congress/.test(await p3.locator('#dataline').innerText()), 'data line names both Congresses');
    await c3.close();
  }
} catch (e) { fails.push('exception: ' + e.message.split('\n')[0]); console.log('EXCEPTION ' + e.message.split('\n')[0]); }

check(errors.length === 0, 'no console errors: ' + JSON.stringify(errors));
await browser.close();
console.log(`\n${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
