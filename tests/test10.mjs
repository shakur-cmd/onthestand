// Review fixes after v3 (71a1e81): named-candidate votes, search by subject and plain words, no repeated leader
// cards, keyboard focus on the map, and what "Stands out" really measures.
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errors = [];
const T = { timeout: 8000 };
const fixture = fs.readFileSync(new URL('./fixtures/search-interest.json', import.meta.url), 'utf8');
const LEADER = 'x%3Asenate-democratic-leader-election-secret-ballot';

async function context({ loc = null, interest = null } = {}) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  if (interest) await c.route('**/data/search-interest.json', (r) => r.fulfill({ body: interest, contentType: 'application/json' }));
  if (loc) await c.addInitScript((l) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify(l)); sessionStorage.setItem('seeded', '1'); } } catch { /* about:blank */ } }, loc);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/search-interest\.json$/.test(m.location().url || '')) errors.push(m.text()); });
  return { c, p };
}
const run = async (name, fn) => { try { await fn(); } catch (e) { check(false, name + ': ' + String(e).split('\n')[0]); } };

// 1. The Speaker election is a vote between named candidates. Our data has no candidate per member, so there is
// nothing to agree or disagree with: no take, no card, no message, no yes or no.
await run('named-candidate vote', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE + '#s=MA&d=7&i=Other');
  const sp = p.locator('#vote-h119-1');
  await sp.waitFor(T);
  const text = await sp.innerText();
  check((await sp.locator('[data-act="take"], [data-act="ask"]').count()) === 0, 'Speaker election: no agree, disagree or ask buttons');
  check(!/Voted (yes|no)|yes means|no means/i.test(text) && /Pressley/.test(text), 'Speaker election: Pressley listed with no yes or no words');
  check(text.includes('A vote between named candidates. See who each member voted for in the official record.') && /^https:\/\/clerk\.house\.gov\/Votes\/20252$/.test(await sp.locator('.choice a').getAttribute('href')), 'Speaker election: points to the official record for who voted for whom');
  // A take on it saved by the old version, or a hand-made link, says nothing about the vote.
  await p.goto(BASE + '#s=MA&d=7&i=Other&t=' + encodeURIComponent('h119-1~P000617~a'));
  await p.locator('#vote-h119-1').waitFor(T);
  check((await p.locator('aside.shared').count()) === 0 && !/voted no/.test(await p.locator('#app').innerText()), 'a shared take on the Speaker election is dropped, not shown as "voted no"');
  await p.goto(BASE + '#s=MA&d=7&i=Other&v=all');
  await p.locator('#vote-h119-1').waitFor(T);
  check((await p.locator('#vote-h119-1 table.tally').count()) === 0, 'everyone view: no yes/no party table for the Speaker election');
  await c.close();
});

// 2. Search finds bills by their official subject terms and a short list of plain words, and says what matched.
await run('search', async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE);
  await p.waitForSelector('#isearch', T);
  const search = async (q) => { await p.fill('#isearch', q); await p.waitForFunction((q) => document.querySelector('#iresults').innerText && !/Searching/.test(document.querySelector('#iresults').innerText) && document.querySelector('#isearch').value === q, q, T); await p.waitForTimeout(250); return p.locator('#iresults').innerText(); };
  const guns = await search('guns');
  check(/^\d+ bills with recorded votes match firearms \(matched "guns"\)\./.test(guns) && /To modernize Federal firearms laws/.test(guns), 'guns: finds H.R. 2189 through "firearms" and says it matched "guns"');
  const ab = await search('abortion');
  check(/^\d+ bills with recorded votes match abortion\./.test(ab) && /Born-Alive Abortion Survivors Protection Act/.test(ab), 'abortion: finds bills, named ones first');
  const sl = await search('student loans');
  check(/match student aid \(matched "student loans"\)/.test(sl), 'student loans: searched as "student aid" and says so');
  const vets = await search('veterans');
  check(/^\d+ bills with recorded votes match veterans\./.test(vets), 'veterans: finds bills');
  const ins = await search('insulin');
  check(/match prescription drugs \(matched "insulin"\)/.test(ins), 'insulin: searched as "prescription drugs" and says so');
  const hs = await search('homeschooling');
  check(/No recorded votes on homeschooling this Congress\./.test(hs) && /and for "home schooling"/.test(hs), 'homeschooling: looked for "home schooling" and says nothing matched');
  const adhd = await search('ADHD');
  check(/No recorded votes on ADHD this Congress\./.test(adhd) && /subject terms/.test(adhd), 'ADHD: no votes, after titles, summaries and subjects');
  const junk = await search('zzqx wqpz');
  check(/No recorded votes on zzqx wqpz this Congress\./.test(junk) && !/matched/.test(junk), 'nonsense: no votes, nothing claimed to match');
  const part = await search('zzqx tax');
  check(/No bill matches all of "zzqx tax"\./.test(part) && /Only "tax" matched\. Most of those bills are filed under Tax law, an issue with 15 votes in all\./.test(part) && !/Closest/.test(part), 'zzqx tax: says only "tax" matched and that 15 is the whole issue');
  await c.close();
});

// 3. The leader page shows your own senators once: on top, not again in the full list.
await run('leader page', async () => {
  for (const [loc, name] of [[{ s: 'MA', d: 7 }, 'Elizabeth Warren'], [{ s: 'GA', d: 5 }, 'Jon Ossoff']]) {
    const { c, p } = await context({ loc });
    await p.goto(BASE + `#s=${loc.s}&d=${loc.d}&i=${LEADER}&v=all`);
    await p.waitForSelector('.evsec', T);
    const cards = await p.locator('.pcard', { hasText: name }).count();
    const above = await p.locator('.evsec .above', { hasText: name }).count();
    check(cards === 1 && above === 1, `${name}: one card (on top) and a "shown above" line in the full list (cards ${cards}, lines ${above})`);
    await c.close();
  }
});

// 4. Keyboard focus survives the map redrawing itself.
await run('map focus', async () => {
  const { c, p } = await context({ interest: fixture });
  await p.goto(BASE);
  await p.waitForSelector('.map .tile', T);
  await p.focus('.tile[data-s="MA"]');
  await p.keyboard.press('Enter');
  await p.waitForSelector('#preview', T);
  const f1 = await p.evaluate(() => ({ tag: document.activeElement.tagName, inPreview: !!document.activeElement.closest('#preview'), tile: document.activeElement.dataset.s || '' }));
  check(f1.tag !== 'BODY' && (f1.inPreview || f1.tile === 'MA'), 'Enter on a tile keeps focus on the tile or the preview: ' + JSON.stringify(f1));
  await p.focus('[data-act="map-mode"][data-m="search"]');
  await p.keyboard.press('Enter');
  await p.waitForSelector('.map.searches', T);
  const f2 = await p.evaluate(() => { const a = document.activeElement; return a.dataset.act + ':' + a.dataset.m; });
  check(f2 === 'map-mode:search', 'Enter on the Searches toggle keeps focus on it: ' + f2);
  await p.focus('[data-act="map-sub"][data-m="standout"]');
  await p.keyboard.press('Space');
  await p.waitForSelector('[data-act="map-sub"][data-m="standout"][aria-pressed="true"]', T);
  const f3 = await p.evaluate(() => { const a = document.activeElement; return a.dataset.act + ':' + a.dataset.m; });
  check(f3 === 'map-sub:standout', 'Space on the Stands out toggle keeps focus on it: ' + f3);
  await c.close();
});

// 5. "Stands out" says what scripts/trends.ts computes: a topic's share of the state's searches among the 12,
// compared with its share nationally. Not "searched more than the country".
await run('stands out wording', async () => {
  const { c, p } = await context({ interest: fixture });
  await p.goto(BASE);
  await p.waitForSelector('[data-act="map-mode"][data-m="search"]', T);
  await p.click('[data-act="map-mode"][data-m="search"]');
  await p.click('[data-act="map-sub"][data-m="standout"]');
  const sec = await p.locator('#mapsec').innerText();
  check(/The topic that takes a bigger share of the state's searches, among these 12, than it does nationally\./.test(sec) && !/more than the country/.test(sec), 'Stands out line describes the share comparison');
  check(!/Most-searched/i.test(sec) && /These are searches, not votes or polls\./.test(sec), 'Stands out footer does not say "Most-searched"');
  await p.click('.tile[data-s="MA"]');
  check(/Stands out:\s*Climate change/.test(await p.locator('#preview').innerText()), 'preview in Stands out names the standout topic');
  await p.click('[data-act="map-sub"][data-m="top"]');
  check(/Most-searched of 12 topics/.test(await p.locator('#mapsec').innerText()), 'Most searched footer still says Most-searched');
  await c.close();
});

check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
