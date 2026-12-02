// "Said between votes": statements with event.kind "issue" on the issue page, in the share text and the coverage note.
// Picks the issue and member from the data, so it keeps working as statements are added.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const DATA = new URL('../data/', BASE).href;
const W = +(process.env.W || 390);
const b = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const ctx = await b.newContext({ viewport: { width: W, height: 900 } });
const page = await ctx.newPage();
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });

const statements = await (await fetch(DATA + 'statements.json')).json();
const members = await (await fetch(DATA + 'members.json')).json();
const byId = new Map(members.map((m) => [m.id, m]));
const between = statements.filter((s) => s.event.kind === 'issue' && s.issue);
if (!between.length) { console.log('SKIP no "issue" statements in the data yet'); await b.close(); process.exit(0); }

const count = {};
for (const s of between) count[s.issue] = (count[s.issue] || 0) + 1;
const issue = Object.entries(count).sort((a, c) => c[1] - a[1])[0][0];
const here = between.filter((s) => s.issue === issue);
// A current member with a "said" statement with a quote on this issue becomes "your member".
const pick = here.find((s) => s.type === 'said' && s.quote && byId.get(s.member) && byId.get(s.member).current !== false) || here.find((s) => byId.get(s.member));
const m = byId.get(pick.member);
const loc = m.chamber === 'house' ? `s=${m.state}&d=${m.district}` : `s=${m.state}`;
const dateOf = (s) => s.saidDate || s.event.date;
const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
console.log(`  issue ${issue}: ${here.length} between-vote statements; your member ${m.name} (${loc})`);

await page.goto(BASE + '#' + loc + '&i=' + encodeURIComponent(issue));
await page.waitForSelector('#results .res-head', { timeout: 15000 });
await page.waitForTimeout(300);
const sec = page.locator('section.between');
check((await sec.count()) === 1, 'issue page has a Said between votes section');
check(new RegExp(`Said between votes \\(${here.length}\\)`).test(await sec.locator('h3').innerText()), `section counts all ${here.length} statements on ${issue}`);

// Order: your members first, newest first; then others newest first.
const mineIds = new Set([m.id, ...members.filter((x) => x.current !== false && x.chamber === 'senate' && x.state === m.state).map((x) => x.id)]);
const expected = [...here.filter((s) => mineIds.has(s.member)).sort((a, c) => dateOf(c).localeCompare(dateOf(a))), ...here.filter((s) => !mineIds.has(s.member)).sort((a, c) => dateOf(c).localeCompare(dateOf(a)))];
const cards = sec.locator('.stmt');
const shownIds = await cards.evaluateAll((els) => els.map((e) => e.dataset.st));
const firstMine = here.filter((s) => mineIds.has(s.member)).length;
check(shownIds.slice(0, firstMine).every((id) => mineIds.has((here.find((s) => s.id === id) || {}).member)), 'your members\' statements come first');
check(JSON.stringify(shownIds.map((id) => dateOf(here.find((s) => s.id === id)))) === JSON.stringify(expected.map(dateOf)), 'newest first within each group');

// Only your members' statements are open, so the votes stay near the top; everyone else is folded.
const openCards = await sec.evaluate((s) => [...s.querySelectorAll(':scope > .stmt')].length);
const others = here.length - firstMine;
check(openCards === firstMine && (others ? (await sec.locator('details.morestmt summary').innerText()).includes(`${others} from other members`) : (await sec.locator('details.morestmt').count()) === 0), `your ${firstMine} open, ${others} from other members folded`);

// Each card: topic, date, source link. One shared topic is said once, in the section intro.
await sec.locator('details.morestmt summary').click().catch(() => {});
const first = cards.first();
const firstText = await first.innerText();
const st0 = here.find((s) => s.id === shownIds[0]);
const topics = new Set(here.map((s) => s.event.title));
if (topics.size === 1) check((await sec.locator('.hint.order').innerText()).includes(st0.event.title) && (await sec.locator('.topic').count()) === 0, 'one shared topic named once, not on every card');
else check(firstText.includes('On: ' + st0.event.title), 'card shows the topic title');
check(firstText.includes('Said ' + fmt(dateOf(st0))), 'card shows the date it was said');
check((await first.locator(`.src a[href="${st0.source.url}"]`).count()) === 1, 'card links its source');
const srcLine = await first.locator('.src').innerText();
check(st0.source.date !== dateOf(st0) || !srcLine.includes('published'), 'said date not repeated as published date: ' + srcLine);

// A place with none of its members on this issue: nothing open, all folded behind one line.
{
  const pg = await ctx.newPage();
  await pg.goto(BASE + '#s=MI&d=11&i=Health');
  await pg.waitForSelector('#results .res-head', { timeout: 15000 });
  const hs = statements.filter((s) => s.event && s.event.kind === 'issue' && s.issue === 'Health');
  const miIds = new Set(members.filter((x) => x.current !== false && x.state === 'MI' && (x.chamber === 'senate' || x.district === 11)).map((x) => x.id));
  if (hs.length && !hs.some((s) => miIds.has(s.member))) {
    const n = await pg.evaluate(() => document.querySelectorAll('section.between > .stmt').length);
    const sum = await pg.locator('section.between details.morestmt summary').innerText();
    check(n === 0 && sum.includes(`${hs.length} from other members`), `MI-11 Health: none open, ${hs.length} folded (${sum})`);
    const ht = new Set(hs.map((s) => s.event.title));
    if (ht.size === 1) check((await pg.locator('section.between .hint.order').innerText()).includes([...ht][0]) && (await pg.locator('section.between .topic').count()) === 0, 'MI-11 Health: shared topic named once in the intro, not per card');
  } else console.log('SKIP MI-11 Health case no longer applies');
  await pg.close();
}

// Declined is a dodge card.
const declined = here.find((s) => s.type === 'declined') || between.find((s) => s.type === 'declined');
if (declined) {
  if (declined.issue !== issue) { await page.goto(BASE + '#' + loc + '&i=' + encodeURIComponent(declined.issue)); await page.waitForSelector('section.between'); }
  await page.locator('section.between details.morestmt summary').click().catch(() => {});
  const dcard = page.locator(`section.between .stmt[data-st="${declined.id}"]`);
  check((await dcard.count()) === 1 && /Would not answer/.test(await dcard.innerText()) && /\bdodge\b/.test(await dcard.getAttribute('class')), 'a declined entry is a dodge card: Would not answer');
  await page.goto(BASE + '#' + loc + '&i=' + encodeURIComponent(issue)); await page.waitForSelector('section.between');
} else console.log('SKIP no declined between-vote statement yet');

// Coverage note counts them.
const cov = await page.locator('.coverage').innerText();
check(new RegExp(`plus ${between.length} said between votes`).test(cov) && new RegExp(`${here.length} said between votes`).test(cov), 'coverage note counts statements between votes');

// Agree, then the share text says it plainly.
await page.evaluate(() => localStorage.removeItem('wts-a-takes'));
await page.reload(); await page.waitForSelector('section.between');
await page.locator(`section.between [data-k="${pick.id}~${m.id}"][data-v="a"]`).click();
await page.click('[data-act="open-share"]');
const share = await page.locator('#sharetext').textContent();
console.log(share.split('\n').map((l) => '    ' + l).join('\n'));
const title = m.chamber === 'senate' ? 'Sen.' : 'Rep.';
check(share.includes(`I agree with ${title} ${m.name}`) && share.includes(`on ${pick.event.title} (${fmt(dateOf(pick))})`) && (!pick.quote || share.includes('who said "')), 'share text: I agree with X, who said ... on <topic> (<date>)');
check(share.includes(pick.source.url), 'share text links the source');

check(!errs.length, 'no console errors ' + errs.join(';'));
await b.close(); console.log(fails ? fails + ' failed' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
