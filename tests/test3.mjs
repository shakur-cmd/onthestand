// Round 3 checks, one or more per item.
import { chromium } from 'playwright';
const BASE = 'http://localhost:8731/a/';
const errors = []; const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const W = +(process.env.W || 390);
const ctx = await browser.newContext({ viewport: { width: W, height: 844 } });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const res = () => page.locator('#results').innerText();
const open = async (hash, sel = '.group') => { await page.goto(BASE + '#' + hash); await page.waitForSelector(sel, { timeout: 8000 }); await page.waitForTimeout(150); };
const statements = await (await fetch('http://localhost:8731/data/statements.json')).json();
const LEADER = 'x%3Asenate-democratic-leader-election-secret-ballot';
try {
  // 1. Display title, whole-sentence CRS excerpts.
  await open('s=GA&d=5&i=Armed%20Forces%20and%20National%20Security');
  const g8800 = page.locator('.group', { hasText: /\bH\.R\. 8800\b/ }).first();
  const t8800 = await g8800.locator('.gt').innerText();
  check(t8800 === 'National Defense Authorization Act for Fiscal Year 2027', '1 H.R. 8800 headline is the display title: ' + t8800);
  let crs = [];
  for (const i of ['Armed%20Forces%20and%20National%20Security', 'Immigration', 'Health', 'Education']) {
    await open('s=GA&d=5&i=' + i);
    crs = crs.concat(await page.$$eval('.crs p:nth-of-type(2)', (ps) => ps.map((p) => p.textContent.trim())));
  }
  const bad = crs.filter((t) => !/[.!?]["')\]]?$/.test(t));
  check(crs.length > 5 && bad.length === 0, `1 all ${crs.length} CRS excerpts end on a full sentence ${JSON.stringify(bad.slice(0, 2))}`);

  // 3. Overrides: H.R. 1834 under Health.
  await open('s=GA&d=5&i=Health');
  const aca = page.locator('.group', { hasText: /\bH\.R\. 1834\b/ }).first();
  check((await aca.count()) === 1 && (await aca.locator('.gt').innerText()) === 'Three-year extension of Affordable Care Act premium tax credits', '3 H.R. 1834 shows under Health with its display title');
  const veh = await aca.locator('.vehicle').innerText().catch(() => '');
  check(/discharge petition/.test(veh) && /Congress\.gov files it under .*Congress/.test(veh) && (await aca.locator('.vehicle a[href*="yahoo.com"]').count()) === 1, '3 vehicle note with official policy area and source');

  // 6. Ordering rule stated on a vote with statements.
  check(/Order: your members first, then members who broke with their party on this vote, then others\./.test(await res()), '6 statement ordering rule shown');

  // 2. Leader page.
  await open('s=GA&d=5&i=' + LEADER, '.sidetally');
  const order = await page.evaluate(() => { const a = document.querySelector('.evmine'); const b = document.querySelector('.sidetally'); return a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? 'ok' : 'bad'; });
  check(order === 'ok', '2 your senators come before the tally');
  check((await page.locator('.ledger').count()) === 0, '2 no separate Said/Dodged cards');
  const legend = await page.locator('.sides').innerText();
  for (const c of ['Backed Schumer', 'Backed Van Hollen', 'Undecided before the vote', 'Declined to say', 'Abstained', 'Did not take part', 'No public statement found by us']) check(legend.includes(c), '2 tally has ' + c);
  const tallyDeclined = +(/Declined to say how they voted\s+(\d+)/.exec(legend) || [])[1];
  console.log('  legend:', JSON.stringify(legend));
  const ossoff = await page.locator('.evmine').innerText();
  check(/Abstained/.test(ossoff) && /Warnock/.test(ossoff), '2 your senators shown with their category');
  await page.click('[data-act="edit-issue"]');
  const card = await page.locator('.eventcard').innerText();
  check(!/would not say/.test(card) && new RegExp(tallyDeclined + ' declined to say').test(card), '2 home card matches the tally: ' + card.split('\n').pop());
  await open('s=MA&d=7&i=' + LEADER + '&v=all', '.evsec');
  const warren = page.locator('.evsec .pcard', { has: page.locator('.stmt-h b', { hasText: 'Elizabeth Warren' }) });
  check((await warren.count()) === 1 && (await warren.locator('.src a').count()) === 2, '2 Warren is one card with two sources');
  const sec = async (h) => page.locator('.evsec', { has: page.locator('h3', { hasText: h }) }).innerText().catch(() => '');
  check(/Murphy/.test(await sec('Did not take part')) && /Klobuchar/.test(await sec('Did not take part')), '2 Murphy and Klobuchar under Did not take part');
  check(/Warren/.test(await sec('Declined to say how they voted')) && !/Pappas|Hassan/.test(await sec('Declined to say how they voted')), '2 only after-the-vote refusals under Declined to say how they voted');
  check(/Pappas/.test(await sec("Would not say whom they'd back")) && /Hassan/.test(await sec("Would not say whom they'd back")), '2 Pappas and Hassan under Would not say whom they would back');
  const undecided = page.locator('.evsec', { has: page.locator('h3', { hasText: 'Undecided before the vote' }) }).locator('.pcard');
  check((await undecided.count()) > 0 && (await page.locator('.evsec', { has: page.locator('h3', { hasText: 'Undecided before the vote' }) }).locator('.pcard.dodge').count()) === 0, '2 undecided is not styled as a dodge');

  // 4. Timing from the data.
  const unknownIds = statements.filter((s) => s.event.kind === 'other' && s.timing === 'unknown').length;
  const notKnown = (await res()).match(/When said: not known \(published /g) || [];
  check(notKnown.length === unknownIds, `4 unknown timing shown as not known (${notKnown.length} of ${unknownIds})`);
  const vh = await page.locator('.evsec .pcard', { has: page.locator('.stmt-h b', { hasText: 'Chris Van Hollen' }) }).innerText();
  check(/When said: not known \(published Dec 1, 2026\)/.test(vh), '4 Van Hollen (timing unknown) is not guessed');

  // 5 + 7. Missed counted separately; one sentence and one link per vote.
  await page.evaluate(() => localStorage.removeItem('wts-a-takes'));
  await open('s=FL&d=24&i=Immigration');
  if (await page.locator('[data-act="more"]').count()) { await page.click('[data-act="more"]'); await page.waitForTimeout(200); }
  const hr29 = page.locator('.group', { hasText: /\bH\.R\. 29\b/ }).first();
  await hr29.locator('[data-act="own"][data-v="Y"]').first().click();
  await hr29.locator('.row.pX [data-act="react"]').first().click();
  const s5 = page.locator('.group', { hasText: /\bS\. 5\b/ }).first();
  await s5.locator('[data-act="own"][data-v="N"]').first().click();
  await s5.locator('.vote.head .rbtn[data-v="a"]').first().click();
  const btnH = await page.locator('#takebar .btn').evaluate((b) => b.getBoundingClientRect().height);
  check(btnH < 50, '7 Share my take stays on one line (height ' + btnH + ')');
  await page.click('[data-act="open-share"]');
  const share = await page.locator('#sharetext').textContent();
  console.log(share.split('\n').map((l) => '    ' + l).join('\n'));
  check(/Wilson \(D-FL-24\)[^\n]*missed 1/.test(share) && !/Wilson[^\n]*voted with me 0 of 1/.test(share), '5 a missed vote is counted as missed, not against');
  const urls = share.match(/https:\/\/voteview\.com\/\S+/g) || [];
  check(urls.length === new Set(urls).size && urls.length === 2, '7 one link per vote, no duplicates');
  check(share.split('\n').filter((l) => /^- On /.test(l)).every((l) => (l.replace(/\b(Rep|Sen|Del|Comm|H\.R|S|H\.J\.Res|S\.J\.Res|H\.Con\.Res|S\.Con\.Res|H\.Res|S\.Res|U\.S|Jr)\. /g, '').match(/\. /g) || []).length <= 1), '7 one sentence per vote');
  await page.keyboard.press('Escape');
  await open('s=GA&d=5&i=Immigration');
  await page.locator('.group', { hasText: /\bS\. 5\b/ }).first().locator('details.more summary').click();
  await page.locator('.more-body .rbtn').first().waitFor();
  const proc = page.locator('.more-body .vote', { hasText: 'Procedure: ending debate' }).first();
  await proc.locator('.rbtn[data-v="a"]').first().click();
  await page.click('[data-act="open-share"]');
  const ptxt = await page.locator('#sharetext').textContent();
  check(/On a vote to end debate on (whether to take up )?Laken Riley Act \(S\. 5\)/.test(ptxt) && !/cloture/i.test(ptxt), '7 plain procedure phrasing');
  await page.keyboard.press('Escape');

  // 8. State only: district list collapsed behind a link.
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE);
  await page.selectOption('#state', 'GA');
  await page.waitForSelector('[data-act="add-district"]');
  check((await page.locator('.dtile').count()) === 0 && /Ossoff/.test(await page.locator('#where').innerText()), '8 state only: senators shown, district list collapsed');
} catch (e) { fails.push('exception: ' + e.message.split('\n')[0]); console.log('EXCEPTION ' + e.message.split('\n')[0]); }
check(errors.length === 0, 'no console errors: ' + JSON.stringify(errors));
await browser.close();
console.log(`\n${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
