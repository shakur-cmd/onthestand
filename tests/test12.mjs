// Getting members on the record and sharing it (Dec 2026): Ask why with no take, Ask where they stand on an issue,
// asks on the secret-ballot leader vote for every senator of yours, sharing that you asked (and what a stranger sees
// when they open that link), one-tap share on every vote, the Schumer story on the home page, the light and dark switch,
// and sections that rise in only below the fold.
import { chromium } from 'playwright';
import { stubNewsletter } from './stub-newsletter.mjs';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errors = [];
const T = { timeout: 8000 };
const LEADER = 'x%3Asenate-democratic-leader-election-secret-ballot';
const OWN = 'I live in Chelsea and I want to understand how this affects families like mine here.';
const today = new Date().toLocaleDateString('en-CA').replace(/-/g, '');

async function context({ loc = null, dark = false, reduce = false } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await stubNewsletter(c);
  await c.grantPermissions(['clipboard-read', 'clipboard-write']);
  // No share sheet here, so every share takes the copy path and can be read back.
  await c.addInitScript(() => { try { Object.defineProperty(navigator, 'share', { value: undefined }); } catch { /* fine */ } });
  if (loc) await c.addInitScript((l) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify(l)); sessionStorage.setItem('seeded', '1'); } } catch { /* about:blank */ } }, loc);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/search-interest\.json$/.test(m.location().url || '')) errors.push(m.text()); });
  return { c, p };
}
const run = async (name, fn) => { try { await fn(); } catch (e) { check(false, name + ': ' + String(e).split('\n')[0]); } };
const clip = (p) => p.evaluate(() => navigator.clipboard.readText());
const opener = (p) => p.locator('#askpanel .opener').innerText();

let sharedAsk = '';
await run('ask why', async () => {
  const { c, p } = await context({ loc: { s: 'NY', d: 12 } });
  await p.goto(BASE + '#s=NY&d=12&i=Immigration');
  await p.waitForSelector('article.bill', T);
  const row = p.locator('.vote-row', { has: p.locator('.askwhy') }).first();
  const vid = await row.getAttribute('data-v');
  const mid = await row.getAttribute('data-m');
  await row.locator('.askwhy').click();
  await p.waitForSelector('#askpanel', T);
  check(/^The official Senate roll call shows you voted (yes|no|present) on .+ on [A-Z][a-z]+ \d{1,2}, \d{4}\. Why did you vote (yes|no|present)\? Please explain your vote on the record\.$/.test(await opener(p)), 'Ask why opens a neutral question: ' + await opener(p));
  const takes = await p.evaluate(() => JSON.parse(localStorage.getItem('wts-a-takes') || '{}'));
  check(!Object.keys(takes).some((k) => k.startsWith(vid + '~')), 'Ask why records no take');
  check((await p.locator('#askpanel .sharewrap').count()) === 0, 'Ask why shows no take share card');
  check(await p.locator('#askpanel [data-act="sent"]').isDisabled(), 'the message stays locked until there are words of your own');
  await p.fill('#own', OWN);
  await p.click('#askpanel [data-act="sent"]');
  const asked = p.locator('.vote-row[data-v="' + vid + '"][data-m="' + mid + '"] .askedrow');
  await asked.waitFor(T);
  check(/You asked .+ on /.test(await asked.innerText()), 'after sending, the row says you asked');
  await asked.locator('[data-act="share-asked"]').click();
  await p.click('#sharebox [data-act="do-copy"]');
  await p.waitForFunction(() => document.querySelector('#toast').classList.contains('on'), null, T);
  const text = await clip(p);
  check(text.includes('Please explain your vote on the record.') && decodeURIComponent(text).includes('t=' + vid + '~' + mid + '~qw' + today) && !text.includes(OWN), 'share that you asked: our question, the date and a link, never your own words');
  sharedAsk = text.slice(text.indexOf('http'));
  // One-tap share on a vote: the result, how the members on screen voted, and a link that opens that vote.
  await p.locator('.sharelink').first().click();
  await p.click('#sharebox [data-act="do-copy"]');
  await p.waitForTimeout(300);
  const vtext = await clip(p);
  const at = /[#&]at=([sh]\d+-\d+)/.exec(vtext);
  check(/^On .+, which .+ \d+ to \d+ in the (Senate|House) on .+: (Sen|Rep)\. .+ voted (yes|no|present|did not vote).*\. How did your members vote\?/.test(vtext) && !!at, 'one-tap vote share: ' + vtext.slice(0, 140));
  if (at) {
    await p.goto('about:blank');
    await p.goto(vtext.slice(vtext.indexOf('http')));
    await p.waitForSelector('#vote-' + at[1], T);
    await p.waitForFunction((id) => { const r = document.getElementById(id).getBoundingClientRect().top; return r > -2 && r < 300; }, 'vote-' + at[1], T).catch(() => {});
    const top = await p.locator('#vote-' + at[1]).evaluate((e) => e.getBoundingClientRect().top);
    check(top >= -2 && top < 300, 'a shared vote link opens at that vote (top ' + Math.round(top) + ')');
  }
  // Folded votes can be shared too.
  await p.goto(BASE + '#s=NY&d=12&i=Immigration');
  await p.waitForSelector('article.bill', T);
  const fold = p.locator('details.more').first();
  await fold.locator('summary').click();
  const vrow = fold.locator('details.vrow').first();
  await vrow.locator('summary').click();
  check((await vrow.locator('.sharelink').count()) === 1, 'a folded vote has its own Share');
  const h = await p.locator('.sharelink').first().evaluate((e) => e.getBoundingClientRect().height);
  check(h >= 44, 'Share is a 44px target (' + h + ')');
  // The header share copies the page on screen.
  await p.goto(BASE + '#p=news');
  await p.waitForSelector('.news', T);
  await p.click('[data-act="share-page"]');
  await p.click('#sharebox [data-act="do-copy"]');
  await p.waitForTimeout(300);
  check(/#p=news/.test(await clip(p)), 'the header share copies the News page, not the home page');
  await c.close();
  // A link to a bill your members could not vote on opens that fold at the vote.
  const tx = await context({ loc: { s: 'TX', d: 18 } });
  await tx.p.goto(BASE + '#s=TX&d=18&i=Health&at=h119-371');
  await tx.p.waitForSelector('#vote-h119-371', T);
  await tx.p.waitForFunction(() => { const r = document.getElementById('vote-h119-371').getBoundingClientRect().top; return r > -2 && r < 300; }, null, T).catch(() => {});
  const t2 = await tx.p.locator('#vote-h119-371').evaluate((e) => [e.closest('details.before') && e.closest('details.before').open, Math.round(e.getBoundingClientRect().top)]);
  check(t2[0] === true && t2[1] > -2 && t2[1] < 300, 'an at= link into the "could not vote on" fold opens it at the vote (' + t2 + ')');
  await tx.c.close();
});

await run('a stranger opens a shared ask', async () => {
  const { c, p } = await context({ dark: true });
  await p.goto(sharedAsk);
  await p.waitForSelector('aside.shared', T);
  const box = await p.locator('aside.shared').innerText();
  check(/Someone says they asked Sen\. .+ \(D-NY\) on .+: "The official Senate roll call shows you voted/.test(box), 'the shared ask says who was asked, when, and our question');
  check(/we do not know whether the office answered/.test(box), 'the shared ask does not claim an answer');
  check((await p.evaluate(() => localStorage.getItem('wts-a-takes'))) === null, 'opening a shared ask saves nothing on the stranger\'s device');
  const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(bg === 'rgb(26, 16, 39)', 'dark device, no choice made: dark page (' + bg + ')');
  await p.click('[data-act="ask-yours"]');
  await p.waitForSelector('#zip', T);
  check(await p.evaluate(() => document.activeElement && document.activeElement.id === 'zip'), 'Ask your own members, with no saved place, goes to the ZIP box');
  await p.fill('#zip', '30303');
  await p.waitForSelector('article.bill', T);
  await p.waitForTimeout(900);
  const vid = /t=([sh]\d+-\d+)/.exec(sharedAsk)[1];
  check(/GA/.test(await p.locator('#topact').innerText()) && (await p.locator('#vote-' + vid).count()) === 1, 'after the ZIP, the same vote opens with their own members');
  // A link whose question does not fit the record is dropped: asking someone who voted why they missed it.
  const bad = sharedAsk.replace(/(~|%7E)qw/, '$1qm');
  check(bad !== sharedAsk, 'the tampered link differs from the real one');
  await p.goto('about:blank');
  await p.goto(bad);
  await p.waitForSelector('article.bill', T);
  check((await p.locator('aside.shared').count()) === 0, 'a shared ask that does not fit the vote record is not shown');
  await c.close();
});

await run('ask where they stand', async () => {
  const { c, p } = await context({ loc: { s: 'NY', d: 12 } });
  await p.goto(BASE + '#s=NY&d=12&i=Immigration');
  await p.waitForSelector('#onrecord', T);
  check((await p.locator('#onrecord [data-tone="stand"]').count()) === 3, 'every one of your three members can be asked where they stand');
  await p.click('[data-act="to-anchor"][data-a="onrecord"]');
  await p.waitForTimeout(800);
  const top = await p.locator('#onrecord').evaluate((e) => e.getBoundingClientRect().top);
  check(top >= 0 && top < 500, 'the link under the heading scrolls it onto the screen (it sits near the page end) (top ' + Math.round(top) + ')');
  await p.locator('#onrecord [data-tone="stand"]').first().click();
  await p.waitForSelector('#askpanel', T);
  check((await opener(p)) === 'Where do you stand on immigration? I am your constituent, and I would like your answer on the record.', 'stand opener: ' + await opener(p));
  await p.goto(BASE + '#s=NY&d=12&i=Nominations');
  await p.waitForSelector('article.bill', T);
  check((await p.locator('#onrecord').count()) === 0, 'no "where do you stand" for nominations or procedure');
  // Someone else's state: no asking.
  await p.goto(BASE + '#s=TX&d=7&i=Immigration');
  await p.waitForSelector('article.bill', T);
  check((await p.locator('#onrecord, .askwhy').count()) === 0, 'members who are not yours cannot be asked');
  await c.close();
});

await run('the leader vote', async () => {
  const { c, p } = await context({ loc: { s: 'NY', d: 12 } });
  await p.goto(BASE);
  await p.waitForSelector('.feature', T);
  const f = await p.locator('.feature').innerText();
  check(/38 to 12/.test(f) && /Where did your senators stand\?/.test(f), 'the home page leads with the Schumer vote');
  const nums = await p.locator('.fsides b').allInnerTexts();
  const total = +/Of the (\d+) who could vote/.exec(f)[1];
  check(nums.map(Number).reduce((a, b) => a + b, 0) === total, 'the three groups add up to everyone who could vote (' + nums.join('+') + ' = ' + total + ')');
  check(/backed Schumer/.test(f) && /backed Van Hollen/.test(f), 'the groups keep the names capitalized');
  check((await p.locator('.fmine li').count()) === 2, 'your two senators are listed with where they stood');
  await p.click('[data-act="feature-ask"]');
  await p.waitForSelector('#evmine', T);
  const sch = p.locator('.evmine .pcard', { hasText: 'Charles E. Schumer' });
  check((await sch.locator('[data-act="ask"]').count()) === 0, 'Schumer, a candidate, gets no ask');
  const gil = p.locator('.evmine .pcard', { hasText: 'Kirsten E. Gillibrand' });
  check((await gil.locator('[data-tone="confirm"]').innerText()).trim() === 'Ask Sen. Gillibrand to confirm the vote', 'a reported backer is asked to confirm');
  await gil.locator('[data-tone="confirm"]').click();
  await p.waitForSelector('#askpanel', T);
  check((await opener(p)) === 'The Washington Post reported that you backed Schumer for Senate Democratic leader. The vote on December 1, 2026 was a secret ballot, so there is no official record of how you voted. Did you vote for Schumer? Please confirm it on the record.', 'confirm opener makes no claim about when: ' + await opener(p));
  check(await p.evaluate(() => document.activeElement && document.activeElement.id === 'own'), 'opening a question puts focus in the box for your own words');
  // Starters: a tap puts the start in the box, a second tap swaps it, and a start alone never unlocks sending.
  const starters = p.locator('#askpanel .starter');
  check((await starters.count()) === 2, 'two starters to pick from');
  check((await starters.evaluateAll((l) => l.every((e) => e.getBoundingClientRect().height >= 44))), 'each starter is at least 44px tall');
  await starters.nth(0).click();
  check((await p.inputValue('#own')) === 'Who leads Senate Democrats matters to me because ', 'a starter fills the box: ' + await p.inputValue('#own'));
  check(await p.evaluate(() => document.activeElement && document.activeElement.id === 'own' && document.activeElement.selectionStart === document.activeElement.value.length), 'focus waits at the end of the starter');
  await starters.nth(1).click();
  check((await p.inputValue('#own')) === 'I am asking because ', 'a second starter replaces an untouched first one');
  check(await p.locator('#askpanel [data-act="sent"]').isDisabled(), 'a starter alone does not unlock sending');
  await starters.nth(0).click();
  await p.keyboard.type('housing wages schools childcare');
  check(await p.locator('#askpanel [data-act="sent"]').isDisabled(), 'a starter plus four words of your own stays locked');
  await p.fill('#own', 'I am asking because ');
  await p.focus('#own');
  await p.keyboard.press('End');
  await p.keyboard.type('my family in Albany wants a leader who fights for lower costs.');
  check(!(await p.locator('#askpanel [data-act="sent"]').isDisabled()), 'the starter plus their own words unlocks sending');
  await starters.nth(0).click();
  check((await p.inputValue('#own')) === 'I am asking because my family in Albany wants a leader who fights for lower costs. Who leads Senate Democrats matters to me because ', 'a starter after their own words is added, not swapped in');
  await p.fill('#own', '  Housing matters.\n\n');
  await starters.nth(1).click();
  check((await p.inputValue('#own')) === '  Housing matters.\n\nI am asking because ', 'a starter keeps their spacing and line breaks: ' + JSON.stringify(await p.inputValue('#own')));
  await p.fill('#own', 'I am asking because my family in Albany wants a leader who fights for lower costs.');
  const [pop] = await Promise.all([p.waitForEvent('popup', { timeout: 3000 }).catch(() => null), p.locator('#askpanel [data-act="send"]').click()]);
  if (pop) await pop.close();
  check(/\n\nThe report: https:\/\/web\.archive\.org\/web\/20261201215552\/https:\/\/www\.washingtonpost\.com\//.test(await clip(p)), 'the sent message ends with a link to the report it names');
  // One rule for buttons and links: a shared "where do you stand" for someone the page would ask something else is
  // dropped, and so is a date that does not exist.
  const ev = 'x:senate-democratic-leader-election-secret-ballot';
  await p.goto('about:blank');
  await p.goto(BASE + '#s=NY&i=' + encodeURIComponent(ev) + '&t=' + encodeURIComponent(ev + '~G000555~qs20261202'));
  await p.waitForSelector('.sidetally', T);
  check((await p.locator('aside.shared').count()) === 0, 'a shared ask with a question the page would not offer is dropped');
  await p.goto('about:blank');
  await p.goto(BASE + '#s=NY&i=' + encodeURIComponent(ev) + '&t=' + encodeURIComponent(ev + '~G000555~qc20260231'));
  await p.waitForSelector('.sidetally', T);
  check((await p.locator('aside.shared').count()) === 0, 'a shared ask dated February 31 is dropped');
  await p.goto('about:blank');
  await p.goto(BASE + '#s=NY&i=' + encodeURIComponent(ev) + '&t=' + encodeURIComponent(ev + '~G000555~qc20261202'));
  await p.waitForSelector('aside.shared', T);
  check(/^Someone says they asked/.test(await p.locator('aside.shared .subh').innerText()), 'the shared ask heading says it is their account');
  await c.close();

  // Wyden's report came after the vote; the draft must not say before.
  const o = await context({ loc: { s: 'OR', d: 1 } });
  await o.p.goto(BASE + '#s=OR&d=1&i=' + encodeURIComponent(ev));
  await o.p.waitForSelector('#evmine', T);
  await o.p.locator('.evmine .pcard', { hasText: 'Wyden' }).locator('[data-act="ask"]').click();
  await o.p.waitForSelector('#askpanel', T);
  check(!/^Before/.test(await opener(o.p)), 'no "before the vote" in a confirm draft: ' + await opener(o.p));
  await o.c.close();
  // Murphy did not take part: still someone his voters can ask where he stands.
  const ct = await context({ loc: { s: 'CT', d: 1 } });
  await ct.p.goto(BASE + '#s=CT&d=1&i=' + encodeURIComponent(ev));
  await ct.p.waitForSelector('#evmine', T);
  check((await ct.p.locator('.evmine .pcard', { hasText: 'Murphy' }).locator('[data-tone="stand"]').count()) === 1, 'a senator who did not take part can be asked where they stand');
  await ct.c.close();

  const t = await context({ loc: { s: 'TX', d: 7 } });
  await t.p.goto(BASE);
  await t.p.waitForSelector('.feature', T);
  await t.p.click('[data-act="feature-ask"]');
  await t.p.waitForSelector('#evmine', T);
  const btns = await t.p.locator('#evmine [data-tone="stand"]').allInnerTexts();
  check(btns.includes('Ask Sen. Cornyn where they stand') && btns.includes('Ask Sen. Cruz where they stand'), 'Republican senators, who had no vote in it, can be asked where they stand');
  await t.p.locator('#evmine [data-tone="stand"]').first().click();
  await t.p.waitForSelector('#askpanel', T);
  check(/^Senate Democrats chose Chuck Schumer as their leader on December 1, 2026\. Where do you stand on Senator Schumer leading Senate Democrats\?/.test(await opener(t.p)), 'stand opener on the leader vote');
  await t.c.close();
});

await run('light and dark', async () => {
  const { c, p } = await context();
  await p.goto(BASE);
  await p.waitForSelector('#themebtn', T);
  const bg0 = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check((await p.locator('#themebtn').getAttribute('aria-label')) === 'Switch to dark mode', 'the switch says what it does');
  await p.click('#themebtn');
  await p.waitForTimeout(800);
  const bg1 = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(bg0 === 'rgb(251, 250, 252)' && bg1 === 'rgb(26, 16, 39)', 'the switch turns the page dark (' + bg0 + ' to ' + bg1 + ')');
  await p.reload();
  await p.waitForSelector('#themebtn', T);
  check((await p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(26, 16, 39)' && (await p.locator('#themebtn').getAttribute('aria-label')) === 'Switch to light mode', 'the choice is kept after a reload');
  await c.close();
  const d = await context({ dark: true });
  await d.p.goto(BASE);
  await d.p.click('#themebtn');
  await d.p.waitForTimeout(800);
  check((await d.p.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(251, 250, 252)', 'on a dark device, the switch turns the page light');
  await d.c.close();
});

await run('motion', async () => {
  const { c, p } = await context({ loc: { s: 'NY', d: 12 } });
  await p.goto(BASE + '#s=NY&d=12&i=Immigration');
  await p.waitForSelector('article.bill', T);
  await p.waitForTimeout(300);
  const first = await p.locator('article.bill').first().evaluate((e) => e.classList.contains('rv'));
  const later = p.locator('article.bill.rv').first();
  check(!first && (await later.count()) === 1, 'only sections below the fold wait to rise in');
  await later.scrollIntoViewIfNeeded();
  await p.waitForTimeout(700);
  check(await later.evaluate((e) => e.classList.contains('in') && getComputedStyle(e).opacity === '1'), 'a section that scrolls into view is shown');
  await c.close();
  const r = await context({ loc: { s: 'NY', d: 12 }, reduce: true });
  await r.p.goto(BASE + '#s=NY&d=12&i=Immigration');
  await r.p.waitForSelector('article.bill', T);
  check((await r.p.locator('.rv').count()) === 0, 'with reduced motion nothing waits to appear');
  await r.c.close();
});

check(errors.length === 0, 'no page or console errors: ' + JSON.stringify(errors.slice(0, 3)));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
