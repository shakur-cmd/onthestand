// "Said between votes": statements with event.kind "issue" on the issue page, in the share text and the coverage note.
// Picks the issue and member from the data, so it keeps working as statements are added.
import { launchChromium } from './browser.mjs';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const DATA = new URL('../data/', BASE).href;
const W = +(process.env.W || 390);
const b = await launchChromium();
const ctx = await b.newContext({ viewport: { width: W, height: 900 } });
const page = await ctx.newPage();
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => { if (m.type() === 'error' && !/search-interest\.json$/.test(m.location().url || '')) errs.push(m.text()); });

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
await page.waitForSelector('article.bill', { timeout: 15000 });
await page.waitForTimeout(300);
const sec = page.locator('details.between');
check((await sec.count()) === 1, 'issue page has a Said between votes section');
check(!(await sec.evaluate((d) => d.open)), 'it starts closed, below the bill cards');
check(await page.evaluate(() => { const d = document.querySelector('details.between'); const b = [...document.querySelectorAll('article.bill')].pop(); return !!(b && (b.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING)); }), 'it comes after the bill cards');
check(new RegExp(`Said between votes \\(${here.length}\\)`).test(await sec.locator('summary').innerText()), `section counts all ${here.length} statements on ${issue}`);
await sec.locator('summary').click();

// Order: your members first, newest first; then others newest first.
const mineIds = new Set([m.id, ...members.filter((x) => x.current !== false && x.chamber === 'senate' && x.state === m.state).map((x) => x.id)]);
// One card per member: a member with several statements is placed by their newest one, with the rest beside it.
const newestGrouped = (l) => { const g = new Map(); for (const s of [...l].sort((a, c) => dateOf(c).localeCompare(dateOf(a)))) { const k = s.member || s.name; if (!g.has(k)) g.set(k, []); g.get(k).push(s); } return [...g.values()]; };
const expected = [...newestGrouped(here.filter((s) => mineIds.has(s.member))), ...newestGrouped(here.filter((s) => !mineIds.has(s.member)))];
const shownCards = await sec.locator('.stmtcard').evaluateAll((els) => els.map((c) => [...c.querySelectorAll('.stmt')].map((e) => e.dataset.st)));
const cards = sec.locator('.stmt');
const shownIds = await cards.evaluateAll((els) => els.map((e) => e.dataset.st));
const firstMine = here.filter((s) => mineIds.has(s.member)).length;
check(shownIds.slice(0, firstMine).every((id) => mineIds.has((here.find((s) => s.id === id) || {}).member)), 'your members\' statements come first');
const datesOf = (cs) => JSON.stringify(cs.map((c) => c.map((x) => dateOf(typeof x === 'string' ? here.find((s) => s.id === x) : x))));
check(datesOf(shownCards) === datesOf(expected), 'one card per member, newest first within each group');
check(shownCards.every((c) => new Set(c.map((id) => { const s = here.find((x) => x.id === id) || {}; return s.member || s.name; })).size === 1), 'every statement in a card is from that card\'s member');
check((await sec.locator('.stmt .qreact').count()) === firstMine, `agree and disagree only on your members' ${firstMine} statements`);

// Each card: topic, date, source link. One shared topic is said once, in the intro.
const first = cards.first();
const firstText = await first.innerText();
const st0 = here.find((s) => s.id === shownIds[0]);
const topics = new Set(here.map((s) => s.event.title));
if (topics.size === 1) check((await sec.locator('.intro').innerText()).includes(st0.event.title) && (await sec.locator('.topic').count()) === 0, 'one shared topic named once, not on every card');
else check(firstText.includes('On: ' + st0.event.title), 'card shows the topic title');
check(firstText.includes('Said ' + fmt(dateOf(st0))), 'card shows the date it was said');
check((await first.locator(`.src a[href="${st0.source.url}"]`).count()) === 1, 'card links its source');
const srcLine = await first.locator('.src').innerText();
check(st0.source.date !== dateOf(st0) || !srcLine.includes('published'), 'said date not repeated as published date: ' + srcLine);

// A place with none of its members on this issue says so.
{
  const pg = await ctx.newPage();
  await pg.goto(BASE + '#s=MI&d=11&i=Health');
  await pg.waitForSelector('article.bill', { timeout: 15000 });
  const hs = statements.filter((s) => s.event && s.event.kind === 'issue' && s.issue === 'Health');
  const miIds = new Set(members.filter((x) => x.current !== false && x.state === 'MI' && (x.chamber === 'senate' || x.district === 11)).map((x) => x.id));
  if (hs.length && !hs.some((s) => miIds.has(s.member))) {
    await pg.locator('details.between summary').click();
    const txt = await pg.locator('details.between').innerText();
    check(/None from your members yet/.test(txt) && txt.includes(`From other members (${hs.length})`), `MI-11 Health: none from your members, ${hs.length} from others`);
    const ht = new Set(hs.map((s) => s.event.title));
    if (ht.size === 1) check((await pg.locator('details.between .intro').innerText()).includes([...ht][0]) && (await pg.locator('details.between .topic').count()) === 0, 'MI-11 Health: shared topic named once in the intro, not per card');
  } else console.log('SKIP MI-11 Health case no longer applies');
  await pg.close();
}

// Declined is a dodge card.
const declined = here.find((s) => s.type === 'declined') || between.find((s) => s.type === 'declined');
if (declined) {
  await page.goto(BASE + '#' + loc + '&i=' + encodeURIComponent(declined.issue)); await page.waitForSelector('details.between');
  // Open, not toggle: when the declined entry is on the issue already shown, the section is still open from above.
  await page.locator('details.between').evaluate((d) => { d.open = true; });
  const dcard = page.locator(`details.between .stmt[data-st="${declined.id}"]`);
  check((await dcard.count()) === 1 && /Would not answer/.test(await dcard.innerText()) && /\bdodge\b/.test(await dcard.getAttribute('class')), 'a declined entry is a dodge card: Would not answer');
} else console.log('SKIP no declined between-vote statement yet');

// Agree with your member's statement, then the share text says it plainly.
await page.evaluate(() => localStorage.removeItem('wts-a-takes'));
await page.goto('about:blank'); await page.goto(BASE + '#' + loc + '&i=' + encodeURIComponent(issue)); await page.waitForSelector('details.between');
await page.locator('details.between summary').click();
await page.locator(`details.between [data-k="${pick.id}~${m.id}"][data-v="a"]`).click();
await page.waitForTimeout(150);
check(await page.locator('details.between').evaluate((d) => d.open), 'the section stays open after agreeing');
await page.locator('details.between [data-act="open-share"]').click();
const share = await page.locator('#sharetext').textContent();
console.log(share.split('\n').map((l) => '    ' + l).join('\n'));
const title = m.chamber === 'senate' ? 'Sen.' : 'Rep.';
check(share.includes(`I agree with ${title} ${m.name}`) && share.includes(`on ${pick.event.title} (${fmt(dateOf(pick))})`) && (!pick.quote || share.includes('who said "')), 'share text: I agree with X, who said ... on <topic> (<date>)');
check(share.includes(pick.source.url), 'share text links the source');

check(!errs.length, 'no console errors ' + errs.join(';'));
await b.close(); console.log(fails ? fails + ' failed' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
