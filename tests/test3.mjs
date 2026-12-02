// Titles and summaries, hand-checked overrides, the leader vote's fair categories, timing, and share sentences.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const errors = []; const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const W = +(process.env.W || 390);
const ctx = await browser.newContext({ viewport: { width: W, height: 844 } });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const app = () => page.locator('#app').innerText();
const open = async (hash, sel = 'article.bill') => { await page.goto('about:blank'); await page.goto(BASE + '#' + hash); await page.waitForSelector(sel, { timeout: 8000 }); await page.waitForTimeout(150); };
const showAll = async () => { while (await page.locator('[data-act="more-bills"]').count()) { await page.click('[data-act="more-bills"]'); await page.waitForTimeout(60); } };
const take = async (loc, tone) => { await loc.click(); await page.waitForSelector('#ask[open]'); if (tone) await page.click(`#ask [data-act="tone"][data-tone="${tone}"]`); await page.click('#ask [data-act="close-ask"]'); await page.waitForSelector('#ask:not([open])', { state: 'attached' }); };
const shareText = async () => { await page.locator('[data-act="open-share"]').first().click(); await page.waitForSelector('#sharebox[open]'); const t = await page.locator('#sharetext').textContent(); await page.keyboard.press('Escape'); return t; };
const statements = await (await fetch(BASE.replace('/a/', '/data/statements.json'))).json();
const LEADER = 'x%3Asenate-democratic-leader-election-secret-ballot';
try {
  // Display titles; CRS lines are always one whole sentence and never repeat the title.
  await open('s=GA&d=5&i=Armed%20Forces%20and%20National%20Security');
  await showAll();
  const t8800 = await page.locator('article.bill', { hasText: /\bH\.R\. 8800\b/ }).first().locator('h2').innerText();
  check(t8800 === 'National Defense Authorization Act for Fiscal Year 2027', 'H.R. 8800 headline is the display title: ' + t8800);
  let crs = [];
  for (const i of ['Armed%20Forces%20and%20National%20Security', 'Immigration', 'Health', 'Education']) {
    await open('s=GA&d=5&i=' + i);
    await showAll();
    crs = crs.concat(await page.$$eval('article.bill', (as) => as.filter((a) => a.querySelector('.sum')).map((a) => ({ t: a.querySelector('h2').textContent.trim(), s: a.querySelector('.sum').textContent.trim() }))));
  }
  const bad = crs.filter((x) => !/[.!?]["')\]]?$/.test(x.s));
  check(crs.length > 5 && bad.length === 0, `all ${crs.length} CRS lines end on a full sentence ${JSON.stringify(bad.slice(0, 2))}`);
  const titled = crs.filter((x) => !/^(This|The|Th[a-z]+)\b/.test(x.s) && x.s.startsWith(x.t.split(' ').slice(0, 3).join(' ')));
  check(titled.length === 0, 'no CRS line opens by repeating the bill title ' + JSON.stringify(titled.slice(0, 2)));

  // Overrides: H.R. 1834 under Health, with its display title and the vehicle note.
  await open('s=GA&d=5&i=Health');
  await showAll();
  const aca = page.locator('article.bill', { hasText: /\bH\.R\. 1834\b/ }).first();
  check((await aca.count()) === 1 && (await aca.locator('h2').innerText()) === 'Three-year extension of Affordable Care Act premium tax credits', 'H.R. 1834 shows under Health with its display title');
  const veh = await aca.locator('.vehicle').innerText().catch(() => '');
  check(/discharge petition/.test(veh) && /Congress\.gov files it under .*Congress/.test(veh) && (await aca.locator('.vehicle a[href*="yahoo.com"]').count()) === 1, 'vehicle note with official policy area and source');

  // The ordering rule for other members' statements lives in "How this works".
  check(/voted against most of their party listed first/.test(await page.locator('#how').evaluate((e) => e.textContent)), 'statement order explained in How this works');

  // Leader page.
  await open('s=GA&d=5&i=' + LEADER, '.sidetally');
  const order = await page.evaluate(() => { const a = document.querySelector('.evmine'); const b = document.querySelector('.sidetally'); return a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? 'ok' : 'bad'; });
  check(order === 'ok', 'your senators come before the tally');
  const legend = await page.locator('.sides').innerText();
  for (const c of ['Backed Schumer', 'Backed Van Hollen', 'Undecided before the vote', 'Declined to say', 'Abstained', 'Did not take part', 'No public statement found by us']) check(legend.includes(c), 'tally has ' + c);
  const mine = await page.locator('.evmine').innerText();
  check(/Abstained/.test(mine) && /Warnock/.test(mine), 'your senators shown with their category');
  check(!/Senate Democratic leader election.*\d+ publicly backed/.test(await (async () => { await page.click('[data-act="edit-issue"]'); return page.locator('#irows').innerText(); })()), 'the news row is the title only, no counts');
  await open('s=MA&d=7&i=' + LEADER + '&v=all', '.evsec');
  const warren = page.locator('.evsec .pcard', { hasText: 'Elizabeth Warren' });
  check((await warren.count()) === 1 && (await warren.locator('.src a').count()) === 2, 'Warren is one card with two sources');
  const sec = async (h) => page.locator('.evsec', { has: page.locator('h2', { hasText: h }) }).innerText().catch(() => '');
  check(/Murphy/.test(await sec('Did not take part')) && /Klobuchar/.test(await sec('Did not take part')), 'Murphy and Klobuchar under Did not take part');
  check(/Warren/.test(await sec('Declined to say how they voted')) && !/Pappas|Hassan/.test(await sec('Declined to say how they voted')), 'only after-the-vote refusals under Declined to say how they voted');
  check(/Pappas/.test(await sec("Would not say whom they'd back")) && /Hassan/.test(await sec("Would not say whom they'd back")), 'Pappas and Hassan under Would not say whom they would back');
  const und = page.locator('.evsec', { has: page.locator('h2', { hasText: 'Undecided before the vote' }) });
  check((await und.locator('.pcard').count()) > 0 && (await und.locator('.pcard.dodge').count()) === 0, 'undecided is not styled as a dodge');

  // Timing comes from the data and is never guessed.
  const unknownIds = statements.filter((s) => s.event.kind === 'other' && s.timing === 'unknown').length;
  const notKnown = (await app()).match(/When said: not known \(published /g) || [];
  check(notKnown.length === unknownIds, `unknown timing shown as not known (${notKnown.length} of ${unknownIds})`);
  const vh = await page.locator('.evsec .pcard', { hasText: 'Chris Van Hollen' }).first().innerText();
  check(/When said: not known \(published Dec 1, 2026\)/.test(vh), 'Van Hollen (timing unknown) is not guessed');

  // A missed vote is its own sentence, not a vote against; one sentence and one link per vote.
  await page.evaluate(() => localStorage.removeItem('wts-a-takes'));
  await open('s=FL&d=24&i=Immigration');
  await showAll();
  const hr29 = page.locator('article.bill', { hasText: /\bH\.R\. 29\b/ }).first();
  await take(hr29.locator('.vote-row.pX [data-tone="missed"]').first());
  const s5 = page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first();
  await take(s5.locator('.vote.head [data-tone="agree"]').first());
  const share = await shareText();
  console.log(share.split('\n').map((l) => '    ' + l).join('\n'));
  check(/Wilson \(D-FL-24\) did not vote and should have/.test(share) && !/I (agree|disagree) with Rep\. Frederica S\. Wilson/.test(share), 'a missed vote is counted as missed, not as agree or disagree');
  const urls = share.match(/https:\/\/voteview\.com\/\S+/g) || [];
  check(urls.length === new Set(urls).size && urls.length === 2, 'one link per vote, no duplicates');
  check(share.split('\n').filter((l) => /^- On /.test(l)).every((l) => (l.replace(/\b(Rep|Sen|Del|Comm|H\.R|S|H\.J\.Res|S\.J\.Res|H\.Con\.Res|S\.Con\.Res|H\.Res|S\.Res|U\.S|Jr)\. /g, '').match(/\. /g) || []).length <= 1), 'one sentence per vote');

  // Procedure in plain words.
  await page.evaluate(() => localStorage.removeItem('wts-a-takes'));
  await open('s=GA&d=5&i=Immigration');
  const lr = page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first();
  await lr.locator('details.more summary').click();
  await lr.locator('.more-body [data-act="ask"]').first().waitFor();
  await take(lr.locator('.more-body .vote', { hasText: 'Procedure: ending debate' }).first().locator('[data-tone="agree"]').first());
  const ptxt = await shareText();
  check(/On a vote to end debate on (whether to take up )?Laken Riley Act \(S\. 5\)/.test(ptxt) && !/cloture/i.test(ptxt), 'plain procedure phrasing');

  // State only: senators shown, the district list waits behind a link.
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank'); await page.goto(BASE);
  await page.click('[data-act="pick-state"]');
  await page.selectOption('#state', 'GA');
  await page.waitForSelector('[data-act="add-district"]');
  check((await page.locator('.dtile').count()) === 0 && /Ossoff/.test(await app()), 'state only: senators shown, district list collapsed');
} catch (e) { fails.push('exception: ' + e.message.split('\n')[0]); console.log('EXCEPTION ' + e.message.split('\n')[0]); }
check(errors.length === 0, 'no console errors: ' + JSON.stringify(errors));
await browser.close();
console.log(`\n${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
