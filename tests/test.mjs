import { chromium } from 'playwright';

const BASE = 'http://localhost:8731/a/';
const errors = [];
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'PASS ' : 'FAIL ') + msg); };

const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const requested = [];
page.on('request', (r) => requested.push(r.url()));

await page.goto(BASE);
await page.waitForSelector('#state');
// No vote files before a location is chosen.
check(!requested.some((u) => u.includes('votes-')), 'no vote files loaded on landing');

// Pick Georgia, then District 5 by tapping the tile.
await page.selectOption('#state', 'GA');
await page.click('[data-act="add-district"]');
await page.waitForSelector('.dtile');
check(await page.locator('.dtile', { hasText: 'Nikema Williams' }).count() === 1, 'district tile shows rep name');
await page.fill('#dfilter', 'willi');
check(await page.locator('.dtile').count() === 1, 'district filter narrows to one');
await page.click('.dtile');
await page.waitForSelector('.where.done .mylist');
const my = await page.textContent('.mylist');
check(my.includes('Jon Ossoff') && my.includes('Raphael G. Warnock') && my.includes('Nikema Williams'), 'your three members shown: ' + my.replace(/\s+/g, ' ').trim());
check((await page.evaluate(() => localStorage.getItem('wts-a-loc'))) === '{"s":"GA","d":5}', 'location remembered on device');

// Pick Immigration.
await page.click('.chip[data-i="Immigration"]');
await page.waitForSelector('.group');
check(page.url().includes('s=GA') && page.url().includes('d=5') && page.url().includes('i=Immigration'), 'hash has state, district, issue: ' + page.url());
const firstTitle = await page.textContent('.group .gt');
console.log('  first group:', firstTitle);
const firstGroup = await page.locator('.group').first().innerText();
check(/Final vote/.test(firstGroup), 'first group leads with a final vote');
check(/Voted (yes|no)|Did not vote/.test(firstGroup), 'member positions render');

// Cross-check a real vote: Laken Riley Act Senate passage s119-7, Ossoff's position from the data.
const truth = await page.evaluate(async () => {
  const d = await (await fetch('../data/votes-senate.json')).json();
  const v = d.votes.find((x) => x.id === 's119-7');
  const h = await (await fetch('../data/votes-house.json')).json();
  const hv = h.votes.find((x) => x.id === 'h119-22');
  return { oss: v.pos[d.members.indexOf('O000174')], wil: hv.pos[h.members.indexOf('W000788')] };
});
const laken = page.locator('.group', { hasText: 'Laken Riley Act' }).first();
const lakenText = await laken.innerText();
const want = { Y: 'Voted yes', N: 'Voted no', '-': 'Did not vote' };
check(lakenText.includes('Passed 64 to 35'), 'Laken Riley Senate tally 64 to 35');
const ossRow = await laken.locator('.row', { hasText: 'Jon Ossoff' }).first().innerText();
check(ossRow.includes(want[truth.oss]), `Ossoff on Laken Riley matches data (${truth.oss}): ${ossRow.replace(/\s+/g, ' ')}`);
const wilRow = await laken.locator('.row', { hasText: 'Nikema Williams' }).first().innerText();
check(wilRow.includes(want[truth.wil]), `Williams on Laken Riley matches data (${truth.wil}): ${wilRow.replace(/\s+/g, ' ')}`);

// Expand a "more votes" and see procedural explanations.
const more = laken.locator('details.more summary');
if (await more.count()) {
  await more.click();
  await laken.locator('.more-body .vote').first().waitFor();
  const body = await laken.locator('.more-body').innerText();
  check(/ending debate|starting debate|Amendment/i.test(body), 'procedural votes explained in plain words');
}

// React and share.
await laken.locator('.row', { hasText: 'Jon Ossoff' }).first().locator('.rbtn.agree').click();
await laken.locator('.row', { hasText: 'Nikema Williams' }).first().locator('.rbtn.disagree').click();
await page.waitForSelector('#takebar:not([hidden])');
check((await page.textContent('#takecount')).includes('1 agree, 1 disagree'), 'take bar counts reactions');
await page.screenshot({ path: 'phone-issue.png', fullPage: false });
await page.click('[data-act="open-share"]');
const shareText = await page.locator('#sharetext').textContent();
console.log('  share text:\n' + shareText.split('\n').map((l) => '    ' + l).join('\n'));
check(/On Laken Riley Act \(S\. 5\), which passed 64 to 35 in the Senate on Jan 20, 2025, I agree with Sen\. Jon Ossoff \(D-GA\), who voted yes\./.test(shareText), 'share text states the take plainly');
check(!/—/.test(shareText), 'no em-dash in share text');
const shareUrl = shareText.trim().split('\n').pop();
await page.keyboard.press('Escape');

// Open the shared URL in a fresh context (no saved location): the view and the take reproduce.
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
const p2 = await ctx2.newPage();
p2.on('pageerror', (e) => errors.push('shared: ' + e));
p2.on('console', (m) => { if (m.type() === 'error') errors.push('shared: ' + m.text()); });
await p2.goto(shareUrl);
await p2.waitForSelector('.shared');
check((await p2.textContent('.shared')).includes('Jon Ossoff'), 'shared link shows the sender\'s take');
check((await p2.textContent('.mylist')).includes('Nikema Williams'), 'shared link reproduces the location');
await ctx2.close();

// Everyone mode.
await page.click('.res-head [data-act="mode"][data-m="all"]');
await page.waitForSelector('.tally');
check(page.url().includes('v=all'), 'everyone mode in hash');
const tally = await page.locator('.tally').first().innerText();
check(/Democrats/.test(tally) && /Republicans/.test(tally), 'party tally renders');
await page.locator('details.names summary').first().click();
await page.locator('.names-body li').first().waitFor();
check((await page.locator('.names-body li').count()) > 50, 'all names list renders');

// Leader vote, secret ballot.
await page.click('[data-act="edit-issue"]');
await page.click('.eventcard');
await page.waitForSelector('.sidetally');
const ev = await page.locator('#results').innerText();
check(ev.includes('Abstained') && ev.includes('Ossoff'), 'Ossoff abstention shown for Georgia');
check(/House members do not vote in this/.test(ev), 'House member explained as not voting');
await page.goto(BASE + '#s=MA&d=7&i=' + encodeURIComponent((await page.evaluate(() => new URLSearchParams(location.hash.slice(1)).get('i')))));
await page.waitForSelector('.sidetally');
const ma = await page.locator('#results').innerText();
check(/Declined to say/.test(ma) && /Warren/.test(ma) && /gazettenet|Gazette/.test(ma), 'Warren declined shown with source for MA');
check((await page.locator('.stmt .src a').count()) >= 2, 'each statement shows a source link');
await page.click('.seeall [data-act="mode"][data-m="all"]');
await page.waitForSelector('.evsec');
check(/No public statement found/.test(await page.locator('#results').innerText()), 'gaps listed honestly');

// Statement inline next to its roll call (Booker, NJ, s119-843).
await page.goto(BASE + '#s=NJ&d=10&i=International%20Affairs');
await page.waitForSelector('.group');
const nj = await page.locator('#results').innerText();
check(nj.includes('chipping away'), 'Booker quote inline on International Affairs for NJ');

// A Senate-only nominations view for an at-large state.
await page.goto(BASE + '#s=WY&d=0&i=Nominations');
await page.waitForSelector('.group');
check(/House does not vote on nominations/.test(await page.locator('#results').innerText()), 'nominations explain House does not vote');

check(errors.length === 0, 'no console errors: ' + JSON.stringify(errors));
await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASSED');
process.exit(fails.length ? 1 : 0);
