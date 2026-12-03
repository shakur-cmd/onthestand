// Core flow: where you live, pick an issue, your members' record, share, everyone, the leader vote.
import { chromium } from 'playwright';
import { stubNewsletter } from './stub-newsletter.mjs';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const errors = [];
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'PASS ' : 'FAIL ') + msg); };

const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await stubNewsletter(ctx);
const page = await ctx.newPage();
// The search-interest file is optional until the Trends script has run; its 404 is expected.
page.on('console', (m) => { if (m.type() === 'error' && !/search-interest\.json$/.test(m.location().url || '')) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const requested = [];
page.on('request', (r) => requested.push(r.url()));
const app = () => page.locator('#app').innerText();

try {
  await page.goto(BASE);
  await page.waitForSelector('#zip');
  // The ZIP box paints before the data; the issue list fills in once it arrives.
  await page.waitForSelector('#irows li');
  check(!requested.some((u) => u.includes('votes-')), 'no vote files loaded on landing');
  check(/They work for you\.\s*Hold them to it\./.test(await app()) && (await page.locator('[data-act="zip-go"]').innerText()) === 'Find my members', 'home: the headline, ZIP field, one filled button');
  check((await page.title()) === 'On the Stand', 'site is named On the Stand');
  check((await page.locator('.map .tile').count()) === 56 && (await page.locator('#irows li').count()) === 10, 'home: tile map (50 states, DC, 5 territories) and the issue list below it');
  // The app's own helpers must not shadow the browser's globals: a top-level `scrollTo` once did, so any other
  // script's scrollTo(0, y) silently did nothing.
  check(await page.evaluate(() => { scrollTo(0, 400); const y = scrollY; scrollTo(0, 0); return y > 0; }), 'window.scrollTo still scrolls the page');

  // No ZIP: tap a state on the map, say you live there, then add a district.
  await page.click('.tile[data-s="GA"]');
  await page.waitForSelector('#preview');
  check(/Georgia/.test(await page.locator('#preview').innerText()), 'tapping a tile opens a card naming the state');
  await page.click('#preview [data-act="live-here"]');
  await page.waitForSelector('.loc');
  check(/Ossoff, Warnock/.test(await page.locator('.loc').innerText()), 'state alone shows both senators');
  await page.click('[data-act="add-district"]');
  await page.waitForSelector('.dtile');
  check(await page.locator('.dtile', { hasText: 'Nikema Williams' }).count() === 1, 'district tile shows rep name');
  await page.fill('#dfilter', 'willi');
  check(await page.locator('.dtile').count() === 1, 'district filter narrows to one');
  await page.click('.dtile');
  await page.waitForSelector('#isearch');
  const loc = await page.locator('.loc').innerText();
  check(/Ossoff, Warnock, Williams/.test(loc) && /Georgia, District 5/.test(loc), 'home names your three members: ' + loc.replace(/\s+/g, ' '));
  check((await page.evaluate(() => localStorage.getItem('wts-a-loc'))) === '{"s":"GA","d":5}', 'location remembered on device');

  // State 2: plain rows, search, the leader election under "In the news", all 33.
  const rows = await page.locator('#irows li').count();
  check(rows === 10 && /In the news/.test(await page.locator('#irows li').first().innerText()) && (await page.locator('#irows [data-i="Health"]').count()) === 1, 'news row, the 8 biggest issues, and Health (' + rows + ' rows)');
  await page.fill('#isearch', 'immig');
  check((await page.locator('#irows li').count()) === 1, 'search narrows the list');
  await page.fill('#isearch', '');
  await page.click('[data-act="all-issues"]');
  check((await page.locator('#irows li').count()) === 34, 'All 33 issues opens the rest');

  // State 3.
  await page.click('[data-i="Immigration"]');
  await page.waitForSelector('article.bill');
  check(page.url().includes('s=GA') && page.url().includes('d=5') && page.url().includes('i=Immigration'), 'hash has state, district, issue: ' + page.url());
  const first = page.locator('article.bill').first();
  check(/Passed|Defeated|Failed|Rejected|Agreed/.test(await first.locator('.result').first().innerText()) && (await first.locator('.vote.head .lbl').count()) === 0, 'first card leads with a final vote (no procedure label)');
  check(/Voted (yes|no)|Missed this vote/.test(await first.innerText()), 'member positions render in words');

  // Cross-check a real vote: Laken Riley Act, Senate s119-7 and House h119-22.
  const truth = await page.evaluate(async () => {
    const d = await (await fetch('../data/votes-senate.json')).json();
    const h = await (await fetch('../data/votes-house.json')).json();
    return { oss: d.votes.find((x) => x.id === 's119-7').pos[d.members.indexOf('O000174')], wil: h.votes.find((x) => x.id === 'h119-22').pos[h.members.indexOf('W000788')] };
  });
  const want = { Y: 'Voted yes', N: 'Voted no', '-': 'Missed this vote' };
  const laken = page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first();
  check((await laken.innerText()).includes('Passed 64 to 35'), 'Laken Riley Senate tally 64 to 35');
  check((await laken.locator('.vote-row[data-m="O000174"][data-v="s119-7"]').innerText()).includes(want[truth.oss]), 'Ossoff on Laken Riley matches data (' + truth.oss + ')');
  check((await laken.locator('.vote-row[data-m="W000788"][data-v="h119-22"]').innerText()).includes(want[truth.wil]), 'Williams on Laken Riley matches data (' + truth.wil + ')');

  // Procedure votes are folded and explained.
  await laken.locator('details.more summary').click();
  await laken.locator('.more-body details.vrow').first().waitFor();
  check(/ending debate|starting debate|Amendment/i.test(await laken.locator('.more-body').innerText()), 'folded votes listed in plain words');
  check((await laken.locator('.more-body [data-act="take"]:visible').count()) === 0, 'folded votes are plain rows: no buttons until a row is opened');
  await laken.locator('.more-body details.vrow summary').first().click();
  check(/A vote|A proposed|change/i.test(await laken.locator('.more-body details.vrow').first().innerText()) && (await laken.locator('.more-body details.vrow').first().locator('[data-act="take"]:visible, [data-act="ask"]:visible').count()) > 0, 'opening a row explains it and shows its buttons');

  // A take on two members, then share.
  for (const [m, tone] of [['O000174', 'agree'], ['W000788', 'disagree']]) {
    await laken.locator(`.vote.head .vote-row[data-m="${m}"] [data-act="take"][data-tone="${tone}"]`).click();
    await page.waitForSelector(`.vote-row[data-m="${m}"] #askpanel`);
    await page.click('#askpanel [data-act="close-ask"]');
    await page.waitForSelector('#askpanel', { state: 'detached' });
  }
  check((await laken.locator('.vote.head .vote-row[data-m="O000174"] .take [data-tone="agree"]').getAttribute('aria-pressed')) === 'true', 'agree stays marked after closing the message');
  await laken.locator('[data-act="open-share"]').first().click();
  await page.waitForSelector('#sharebox[open]');
  const shareText = await page.locator('#sharetext').textContent();
  console.log('  share text:\n' + shareText.split('\n').map((l) => '    ' + l).join('\n'));
  check(/On the Laken Riley Act \(S\. 5\), which passed 64 to 35 in the Senate on Jan 20, 2025, I agree with Sen\. Jon Ossoff \(D-GA\), who voted yes\./.test(shareText), 'share text states the take plainly');
  check(!/—/.test(shareText), 'no em-dash in share text');
  const shareUrl = shareText.trim().split('\n').pop();
  await page.keyboard.press('Escape');

  // The shared URL in a fresh browser: the take and the place come with it.
  const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push('shared: ' + e));
  await p2.goto(shareUrl);
  await p2.waitForSelector('.shared');
  check((await p2.textContent('.shared')).includes('Jon Ossoff'), 'shared link shows the sender\'s take');
  check(/Members in this take: .*Nikema Williams/.test(await p2.locator('.pagehead').innerText()), 'shared link reproduces the location');
  await ctx2.close();

  // Everyone, one tap away.
  await page.click('[data-act="mode"][data-m="all"]');
  await page.waitForSelector('.tally');
  check(page.url().includes('v=all'), 'everyone mode in hash');
  const tally = await page.locator('.tally').first().innerText();
  check(/Democrats/.test(tally) && /Republicans/.test(tally), 'party tally renders');
  await page.locator('details.names summary').first().click();
  await page.locator('.names li').first().waitFor();
  check((await page.locator('.names li').count()) > 50, 'all names list renders');

  // Leader vote, secret ballot, from "In the news". The menu hides while reading down the page, so scroll up to it as a person would.
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(500);
  await page.click('[data-act="tab"][data-p="news"]');
  await page.click('.news button');
  await page.waitForSelector('.sidetally');
  const ev = await app();
  check(ev.includes('Abstained') && ev.includes('Ossoff'), 'Ossoff abstention shown for Georgia');
  check(/House members do not vote in this/.test(ev), 'House member explained as not voting');
  await page.goto(BASE + '#s=MA&d=7&i=x%3Asenate-democratic-leader-election-secret-ballot');
  await page.waitForSelector('.sidetally');
  const ma = await page.locator('#app').evaluate((e) => e.textContent);
  check(/Declined to say/.test(ma) && /Warren/.test(ma) && /Gazette/.test(ma), 'Warren declined shown with source for MA');
  check((await page.locator('.stmt .src a').count()) >= 2, 'each statement shows a source link');
  await page.click('[data-act="mode"][data-m="all"]');
  await page.waitForSelector('.evsec');
  check(/No public statement found/.test(await app()), 'gaps listed honestly');

  // Your own senator's statement sits open next to the vote (Booker, NJ, s119-843).
  await page.goto(BASE + '#s=NJ&d=10&i=International%20Affairs');
  await page.waitForSelector('article.bill');
  if (await page.locator('[data-act="more-bills"]').count()) { await page.click('[data-act="more-bills"]'); await page.click('[data-act="more-bills"]').catch(() => {}); }
  const booker = page.locator('#vote-s119-843 > .stmtcard', { hasText: 'chipping away' });
  check((await booker.count()) === 1 && await booker.isVisible(), 'Booker quote open on International Affairs for NJ');

  // A Senate-only nominations view for an at-large state.
  await page.goto(BASE + '#s=WY&d=0&i=Nominations');
  await page.waitForSelector('article.bill');
  check(/House does not vote on nominations/.test(await app()), 'nominations explain House does not vote');
} catch (e) { fails.push('exception'); console.log('EXCEPTION ' + e.message.split('\n')[0]); }

check(errors.length === 0, 'no console errors: ' + JSON.stringify(errors));
await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
process.exit(fails.length ? 1 : 0);
