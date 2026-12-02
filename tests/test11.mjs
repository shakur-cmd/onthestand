// Second review of search (after 14af5bb): the person's own words first, synonyms only as a separate related
// subject, every roll call searchable, honest empty and partial wording, no inherited-property lookups, and the
// Stands out headline saying what trends.ts ranks by.
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errors = [];
const T = { timeout: 8000 };
const fixture = fs.readFileSync(new URL('./fixtures/search-interest.json', import.meta.url), 'utf8');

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
// Section texts: the direct results (before any related block), and each related block.
const parts = (p) => p.evaluate(() => {
  const box = document.querySelector('#iresults');
  const rel = [...box.querySelectorAll('section.related')];
  const clone = box.cloneNode(true);
  clone.querySelectorAll('section.related').forEach((s) => s.remove());
  const firsts = (root) => [...root.querySelectorAll(':scope > ul.found li b')].map((b) => b.textContent);
  const none = { text: '', top: [], big: [] };
  return { all: box.innerText, direct: clone.textContent, directTop: firsts(clone), rel0: none, rel: rel.map((s) => ({ text: s.innerText, top: firsts(s), big: [...s.querySelectorAll('details.bigbills li b')].map((b) => b.textContent) })) };
});

// Each section opens its own page, so one failure cannot hide the checks after it.
const section = (name, fn) => run(name, async () => {
  const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
  await p.goto(BASE);
  await p.waitForSelector('#isearch', T);
  const search = async (q) => { await p.fill('#isearch', q); await p.waitForFunction((q) => document.querySelector('#iresults').innerText && !/Searching/.test(document.querySelector('#iresults').innerText) && document.querySelector('#isearch').value === q, q, T); await p.waitForTimeout(250); const r = await parts(p); r.rel0 = r.rel[0] || r.rel0; return r; };
  try { await fn(p, search); } finally { await c.close(); }
});

await section('synonyms', async (p, search) => {

  // 1. Synonyms never pass as matches. They add a separate related-subject block.
  const ins = await search('insulin');
  check(!/matched "insulin"/.test(ins.all) && /^No bill title or summary we searched uses the word "insulin"\./.test(ins.all), 'insulin: no bill names it, and it says so plainly');
  check(ins.rel.length === 1 && /^Related subject: Prescription drugs \(\d+ bills\)/.test(ins.rel0.text), 'insulin: prescription drug bills shown under "Related subject: Prescription drugs (N bills)"');
  check(ins.rel0.top.every((t) => !/appropriations|reconciliation|defense authorization/i.test(t)) && ins.rel0.big.some((t) => /appropriations|reconciliation/i.test(t)), 'insulin: spending and reconciliation bills sit in the "Big bills" fold, not the top list');
  const sl = await search('student loans');
  check(/^A joint resolution providing for congressional disapproval .*Department of Education/.test(sl.directTop[0] || ''), 'student loans: the resolution on the Federal Student Loan Program ranks first, as a direct hit: ' + (sl.directTop[0] || '').slice(0, 90));
  check(!/matched "student loans"/.test(sl.all) && sl.rel.length === 1 && /^Related subject: Student aid/.test(sl.rel0.text), 'student loans: "student aid" bills are a related subject, not a match');
  const guns = await search('guns');
  check(/^1 bill with recorded votes matches "guns" in a title, question or summary\./.test(guns.all) && /^Law-Enforcement Innovate to De-Escalate Act$/.test(guns.directTop[0] || ''), 'guns: H.R. 2189 is a direct hit (its summary says "gun")');
  check(guns.rel.length === 1 && /^Related subject: Firearms/.test(guns.rel0.text) && !guns.rel0.top.some((t) => /Law-Enforcement Innovate to De-Escalate Act/.test(t)), 'guns: firearms bills are a related subject, without repeating the direct hit');
  const ab = await search('abortion');
  check(/^Born-Alive Abortion Survivors Protection Act$/.test(ab.directTop[0] || '') && ab.directTop.every((t) => !/appropriations|reconciliation/i.test(t)), 'abortion: bills named for it first, big bills folded');
});

await section('every roll call', async (p, search) => {
  // 2. Every roll call is searchable, including those with no bill. "Speaker" opens the named-candidate view.
  const sp = await search('Speaker');
  check(sp.directTop[0] === 'Election of the Speaker', 'Speaker: finds the Speaker election (no bill number)');
  await p.locator('#iresults [data-act="open-bill"][data-v="h119-1"]').click(T);
  await p.waitForSelector('#vote-h119-1 .choice', T);
  check((await p.locator('#vote-h119-1 [data-act="take"], #vote-h119-1 [data-act="ask"]').count()) === 0, 'Speaker: the result opens the named-candidate view, with no take');
  await p.goto(BASE);
  await p.waitForSelector('#isearch', T);
  const adj = await search('adjourn');
  check(/^4 roll-call votes match "adjourn" in a title, question or summary\./.test(adj.all), 'adjourn: finds the four motions to adjourn, which have no bill');
});

await section('wording', async (p, search) => {
  // 3. Honest "no results" wording.
  const adhd = await search('ADHD');
  check(adhd.all.includes('Nothing we searched matched "ADHD" (we searched bill titles, summaries and official subject terms, and the questions of votes with no bill; amendment descriptions are not searched yet).') && /may have voted on it under other words/.test(adhd.all), 'ADHD: says what was searched');

  // 4. A partial match gives the real count, not "most".
  const part = await search('zzqx tax');
  check(/Only "tax" matched, in 21 bills\. The largest group, 11 of 21 results, is filed under Tax law, an issue with 15 votes in all\./.test(part.all) && !/Most of/.test(part.all), 'zzqx tax: "the largest group, 11 of 21 results", not "most"');

  // 5. Words that are names of built-in object properties look up nothing.
  for (const q of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const r = await search(q);
    check(!/native code|function|object Object/i.test(r.all) && /Nothing we searched matched/.test(r.all), `"${q}": treated as a plain word`);
  }
});

// 7. Why a bill matched: a verbatim piece of its title or summary, the match in bold. One result per bill.
const bills = JSON.parse(fs.readFileSync(new URL('../site/data/bills.json', import.meta.url), 'utf8'));
const sources = Object.values(bills).flatMap((b) => [b.title, b.shortTitle, b.summary]).filter(Boolean);
await section('why and once', async (p, search) => {
  await search('student loans');
  const first = p.locator('#iresults .found > li.hit').first();
  const snip = await first.locator('.snip').innerText().catch(() => '');
  const bold = await first.locator('.snip strong').innerText().catch(() => '');
  check(/Federal Student Loan Program/.test(snip) && bold === 'Student Loan', 'student loans: the snippet shows "Federal **Student Loan** Program": ' + snip);
  // Every snippet, minus the ellipses that mark where it was cut, appears word for word in our bill data.
  for (const q of ['student loans', 'guns', 'veterans', 'Social Security', 'insulin']) {
    await search(q);
    const snips = await p.locator('#iresults .snip').evaluateAll((els) => els.map((e) => e.textContent));
    const bad = snips.filter((t) => !/^Official subject: /.test(t) && t.split('…').filter(Boolean).some((piece) => !sources.some((src) => src.includes(piece))));
    check(bad.length === 0 && (q === 'insulin' || snips.length > 0), `${q}: ${snips.length} snippets, all verbatim from a title or summary` + (bad.length ? ': ' + bad[0] : ''));
  }
  await search('guns');
  check(/gun/i.test(await p.locator('#iresults .found > li.hit').first().locator('.snip strong').innerText().catch(() => '')) && (await p.locator('#iresults .found > li.hit b').first().innerText()) === 'Law-Enforcement Innovate to De-Escalate Act', 'guns: H.R. 2189 shows its short title (not a section name) and the summary words that matched');
  await search('abortion');
  const titles = await p.locator('#iresults .found > li.hit > b').allTextContents();
  check(titles.length > 0 && new Set(titles).size === titles.length, 'abortion: each bill listed once (' + titles.length + ' results)');
  const born = p.locator('#iresults .found > li.hit', { has: p.locator('b', { hasText: 'Born-Alive Abortion Survivors Protection Act' }) });
  const links = await born.locator('[data-act="open-bill"]').evaluateAll((bs) => bs.map((b) => b.dataset.v + ' ' + b.textContent.split(':')[0].split(',')[0]));
  check(links.length === 2 && links.some((x) => /^h\d+-\d+ House$/.test(x)) && links.some((x) => /^s\d+-\d+ Senate$/.test(x)), 'Born-Alive: one result with a House link and a Senate link: ' + links.join(', '));
  const sid = links.find((x) => / Senate$/.test(x)).split(' ')[0];
  await born.locator(`[data-act="open-bill"][data-v="${sid}"]`).click();
  await p.waitForSelector('#vote-' + sid, T);
  check(true, 'the Senate link opens the Senate vote');
});

// 6. Stands out: trends.ts ranks by the state share divided by the national share, so the tie-break says "multiple".
await run('stands out', async () => {
  const { c, p } = await context({ interest: fixture });
  await p.goto(BASE);
  await p.waitForSelector('[data-act="map-mode"][data-m="search"]', T);
  await p.click('[data-act="map-mode"][data-m="search"]');
  await p.click('[data-act="map-sub"][data-m="standout"]');
  const sec = await p.locator('#mapsec').innerText();
  check(/Where several do, the one whose share is the largest multiple of its national share\./.test(sec) && !/furthest ahead/.test(sec), 'Stands out: ties go to the largest multiple of the national share');
  await c.close();
});

// Third review (after 339a254): no loose prefix matches, subject-tag-only bills are not counted as mentions,
// related rows say why they are there, and companion bills grouped by title name their own bill numbers.
await section('honest matching', async (p, search) => {
  const rows = () => p.evaluate(() => {
    const box = document.querySelector('#iresults').cloneNode(true);
    box.querySelectorAll('section.related, details').forEach((x) => x.remove());
    return [...box.querySelectorAll('li.hit')].map((li) => li.innerText);
  });
  await search('cars');
  const cars = await rows();
  check(cars.every((t) => /\bcars?\b/i.test(t)), 'cars: every direct result really says car or cars (no cargo, care): ' + cars.filter((t) => !/\bcars?\b/i.test(t)).slice(0, 2).map((t) => t.split('\n')[0]).join(' | '));
  await search('news');
  const news = await rows();
  check(news.every((t) => /\bnews\b/i.test(t)), 'news: no "New Ventures" style matches: ' + news.filter((t) => !/\bnews\b/i.test(t)).slice(0, 2).map((t) => t.split('\n')[0]).join(' | '));
  const ab = await search('abortion');
  const head = Number((/^(\d+) bills? with recorded votes match(?:es)? "abortion" in a title, question or summary\./m.exec(ab.all) || [])[1]);
  const abRows = await rows();
  const saidRows = abRows.filter((t) => !/Official subject:/.test(t));
  // Count bills, not rows: Born-Alive's row holds H.R. 21 and S. 6.
  const saidBills = new Set(saidRows.flatMap((t) => [...t.matchAll(/(?:House|Senate), ([A-Z][A-Za-z.]* ?\d+):/g)].map((m) => m[1]))).size;
  check(head === saidBills && saidBills === 2 && abRows.length > saidRows.length && /match "abortion" only through official subject terms/.test(ab.all), `abortion: headline counts bills that say it (${head} vs ${saidBills}), tag-only results counted apart`);
  const born = await p.evaluate(() => { const li = [...document.querySelectorAll('#iresults li.hit')].find((x) => /Born-Alive/.test(x.innerText)); return li ? li.innerText : ''; });
  check(/House, H\.R\. 21:/.test(born) && /Senate, S\. 6:/.test(born), 'Born-Alive row names each bill: ' + born.replace(/\n/g, ' / ').slice(0, 160));
  const cr = await search('crypto');
  check(/Related subject: Digital asset/.test(cr.all) && /GENIUS Act/.test(cr.all) && !/^Nothing we searched matched/m.test(cr.all), 'crypto: the GENIUS Act shows up under Digital asset, never "no votes"');
  // Fourth review (after 009821f): every count names what it counts, and a miss says amendment descriptions are not searched.
  await search('cryptocurrency');
  const cl = await p.locator('#iresults li.hit').first().locator('[data-act="open-bill"]').evaluateAll((bs) => bs.map((x) => x.dataset.v));
  const cc = await p.locator('#iresults').innerText();
  check(/Related subject: Digital asset/.test(cc) && /amendment descriptions are not searched yet/i.test(cc) && !/No vote records/.test(cc), 'cryptocurrency: digital asset bills, and says amendment descriptions are not searched: ' + cl.length);
  const za = (await search('zzqx abortion')).all;
  const zm = /in (\d+) bills \((\d+) results\)\. The largest group, \d+ of \2 results,/.exec(za);
  check(!!zm && +zm[1] > +zm[2], 'zzqx abortion: counts bills and results separately: ' + (/Only[^\n]*/.exec(za) || [''])[0]);
  const zj = (await search('zzqx adjourn')).all;
  check(/Only "adjourn" matched, in 4 roll-call votes\./.test(zj) && !/Only[^\n]*bills? (and|or) votes?/.test(zj), 'zzqx adjourn: four roll-call votes, not "bills and votes"');
  const se = (await search('speaker election')).all;
  check(/Votes that use these words, but not together/.test(se) && !/Bills that use these words/.test(se), 'speaker election: the fold says votes, not bills');
  const zi = (await search('zzqx insulin')).all;
  check(/No bill title or summary we searched uses "zzqx insulin"\./.test(zi) && !/the word "zzqx insulin"/.test(zi), 'zzqx insulin: two words are not called "the word"');
  const tc = (await search('the cryptocurrency')).all;
  check(!/the word "the cryptocurrency"/.test(tc), '"the cryptocurrency": two typed words are not called "the word"');
  const sl = (await search('student loans')).all;
  check(/Related subject: Student aid \(5 bills\)/.test(sl), 'student loans: related count is of bills (H.R. 6359 and S. 3627 are two): ' + (/Related subject[^\n]*/.exec(sl) || [''])[0]);
  await search('insulin');
  const why = await p.evaluate(() => { const s = document.querySelector('#iresults section.related'); return s ? [...s.querySelectorAll(':scope > ul.found > li.hit')].map((li) => !!li.querySelector('.snip') || /prescription drug/i.test(li.querySelector('b').textContent)) : []; });
  check(why.length > 0 && why.every(Boolean), 'insulin: every related row shows why it is there (' + why.filter(Boolean).length + ' of ' + why.length + ')');
});

check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
