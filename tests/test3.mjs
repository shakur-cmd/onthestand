// Titles and summaries, hand-checked overrides, the leader vote's fair categories, timing, and share sentences.
import { launchChromium } from './browser.mjs';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const errors = []; const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const browser = await launchChromium();
const W = +(process.env.W || 390);
const ctx = await browser.newContext({ viewport: { width: W, height: 844 } });
// Tests open pages by URL; treat the URL's place as the reader's own (as if they had picked it),
// except for shared takes, which must not change who the reader is.
await ctx.addInitScript(() => { const p = new URLSearchParams(location.hash.slice(1)); if (p.get('s') && !p.get('t')) localStorage.setItem('wts-a-loc', JSON.stringify({ s: p.get('s'), d: p.get('d') == null ? null : +p.get('d') })); });

const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' && !/search-interest\.json$/.test(m.location().url || '')) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const app = () => page.locator('#app').innerText();
const open = async (hash, sel = 'article.bill') => { await page.goto('about:blank'); await page.goto(BASE + '#' + hash); await page.waitForSelector(sel, { timeout: 8000 }); await page.waitForTimeout(150); };
const showAll = async () => { while (await page.locator('[data-act="more-bills"]').count()) { await page.click('[data-act="more-bills"]'); await page.waitForTimeout(60); } };
const take = async (loc, tone) => { await loc.click(); await page.waitForSelector('#askpanel'); if (tone) await page.locator('.vote-row:has(#askpanel) .take [data-tone="' + tone + '"]').click(); await page.click('#askpanel [data-act="close-ask"]'); await page.waitForSelector('#askpanel', { state: 'detached' }); };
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

  // H.R. 2913 carried different measures in the two chambers.
  await open('s=GA&d=5&i=Economics%20and%20Public%20Finance&at=s119-959');
  const funding = page.locator('article.bill:has(#vote-s119-959)');
  check((await funding.locator('h2').allTextContents())[0] === 'Year-end funding package', 'Senate funding vote has its own title under Economics and Public Finance');
  const note = (await funding.locator('.vehicle').allTextContents()).join('');
  check(/H\.R\. 2913.*vehicle/.test(note) && /Congress\.gov files it under .*International Affairs/.test(note) && await funding.locator('.vehicle a[href*="dailypress.senate.gov"]').count() === 1, 'funding note explains the vehicle and links its source');
  await open('s=GA&d=5&i=International%20Affairs&at=h119-567');
  await showAll();
  check(await page.locator('#vote-s119-959').count() === 0, 'Senate funding vote is absent from International Affairs');
  check(await page.locator('article.bill:has(#vote-h119-567) h2').innerText() === 'Ukraine Support Act', 'House vote keeps its Ukraine title under International Affairs');
  check(!/did not hold a recorded vote/.test(await page.locator('article.bill:has(#vote-h119-567)').innerText()), 'Ukraine card does not deny the Senate vote on the same bill');
  // Links shared before the correction name the old issue.
  const landed = async (how) => {
    const ok = await page.waitForSelector('article.bill #vote-s119-959', { timeout: 8000 }).then(() => true, () => false);
    check(ok && new URLSearchParams(new URL(page.url()).hash.slice(1)).get('i') === 'Economics and Public Finance', how + ' opens the moved vote under its new issue');
  };
  await open('s=GA&d=5&i=International%20Affairs&at=s119-959', '#app h1');
  await landed('an old vote link');
  await open('s=GA&d=5&i=International%20Affairs&t=s119-959~O000174~a,h119-567~W000788~a');
  await page.locator('[data-act="jump"][data-v="s119-959"]').first().click();
  await landed('"See this vote" in an old shared take');
  await page.locator('[data-act="jump"][data-v="h119-567"]').first().click();
  check(await page.waitForSelector('article.bill #vote-h119-567', { timeout: 8000 }).then(() => true, () => false), 'the other vote in the same shared take still opens');

  // The ordering rule for other members' statements lives in "How this works".
  check(/voted against most of their party listed first/.test(await page.locator('#how-tpl').evaluate((e) => e.innerHTML)), 'statement order explained in How this works');

  // Leader page.
  await open('s=GA&d=5&i=' + LEADER, '.sidetally');
  const order = await page.evaluate(() => { const a = document.querySelector('.evmine'); const b = document.querySelector('.sidetally'); return a && b && (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? 'ok' : 'bad'; });
  check(order === 'ok', 'your senators come before the tally');
  const legend = await page.locator('.sides').innerText();
  for (const c of ['Backed Schumer', 'Backed Van Hollen', 'Undecided before the vote', 'Declined to say', 'Abstained', 'Did not take part', 'No public statement found by us']) check(legend.includes(c), 'tally has ' + c);
  const mine = await page.locator('.evmine').innerText();
  check(/Abstained/.test(mine) && /Warnock/.test(mine), 'your senators shown with their category');
  check(!/Senate Democratic leader election.*\d+ publicly backed/.test(await (async () => { await page.click('[data-act="tab"][data-p="issues"]'); await page.waitForSelector('#irows'); return page.locator('#irows').innerText(); })()), 'the news row is the title only, no counts');
  await open('s=MA&d=7&i=' + LEADER + '&v=all', '.evsec');
  const warren = page.locator('.pcard', { hasText: 'Elizabeth Warren' });
  check((await warren.count()) === 1 && (await warren.locator('.src a').count()) === 2 && (await page.locator('.evsec .above', { hasText: 'Elizabeth Warren' }).count()) === 1, 'Warren is one card with two sources, shown above rather than repeated in the full list');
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

  // A missed vote is its own sentence, not a vote against; one sentence and one link per vote (from a shared link).
  await page.goto('about:blank');
  await page.goto(BASE + '#s=FL&d=24&i=Immigration&t=' + encodeURIComponent('h119-5~W000808~d,s119-7~S001217~a'));
  await page.waitForSelector('.shared');
  const share = await page.locator('.shared').innerText();
  console.log(share.split('\n').map((l) => '    ' + l).join('\n'));
  check(/Wilson \(D-FL-24\) did not vote and should have/.test(share) && !/I (agree|disagree) with Rep\. Frederica S\. Wilson/.test(share), 'a missed vote is counted as missed, not as agree or disagree');
  check(share.split('\n').filter((l) => /^On /.test(l)).length === 2, 'one sentence per vote');

  // Bills your members could vote on come first (Houston, Health: a new House member).
  await open('s=TX&d=18&i=Health');
  const firstCard = page.locator('article.bill').first();
  check((await firstCard.locator('[data-act="take"]').count()) > 0, 'TX-18 Health opens on a bill your members voted on, with buttons');
  check(/could not vote on/.test(await page.locator('details.before summary').innerText().catch(() => '')), 'bills from before they took office are folded into one line');

  // Procedure in plain words.
  await page.evaluate(() => localStorage.removeItem('wts-a-takes'));
  await open('s=GA&d=5&i=Immigration');
  const lr = page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first();
  await lr.locator('details.more summary').click();
  const procRow = lr.locator('.more-body details.vrow', { hasText: 'Procedure: ending debate' }).first();
  await procRow.locator('summary').click();
  await take(procRow.locator('.take [data-tone="agree"]').first());
  const ptxt = await shareText();
  check(/On a vote to end debate on (whether to take up )?the Laken Riley Act \(S\. 5\)/.test(ptxt) && !/cloture/i.test(ptxt), 'plain procedure phrasing');

  // State only: senators shown, the district list waits behind a link.
  await page.goto(BASE);
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank'); await page.goto(BASE);
  await page.click('.tile[data-s="GA"]');
  await page.click('#preview [data-act="live-here"]');
  await page.waitForSelector('[data-act="add-district"]');
  check((await page.locator('.dtile').count()) === 0 && /Ossoff/.test(await app()), 'state only: senators shown, district list collapsed');
} catch (e) { fails.push('exception: ' + e.message.split('\n')[0]); console.log('EXCEPTION ' + e.message.split('\n')[0]); }
check(errors.length === 0, 'no console errors: ' + JSON.stringify(errors));
await browser.close();
console.log(`\n${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
