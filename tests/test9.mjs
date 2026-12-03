// Harbor: the tile map and its preview card, the Searches tab (only when its data file exists), the search in
// your own words, the menu bar, one card per member, and self-hosted fonts.
import { chromium } from 'playwright';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const DATA = BASE.replace('/a/', '/data/');
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errors = [];
const requests = [];
const T = { timeout: 8000 };
// A test-only file shaped like scripts/trends.ts output. It is never served by the site itself.
const FIXTURE = new URL('./fixtures/search-interest.json', import.meta.url);
const fixture = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
const noStandout = fs.readFileSync(new URL('./fixtures/search-interest-no-standout.json', import.meta.url), 'utf8');

async function context({ loc = null, interest = null, width = 390, scheme = 'light' } = {}) {
  const c = await browser.newContext({ viewport: { width, height: 844 }, colorScheme: scheme });
  if (interest) await c.route('**/data/search-interest.json', (r) => r.fulfill({ body: interest, contentType: 'application/json' }));
  if (loc) await c.addInitScript((l) => { try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('wts-a-loc', JSON.stringify(l)); sessionStorage.setItem('seeded', '1'); } } catch { /* about:blank */ } }, loc);
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/search-interest\.json$/.test(m.location().url || '')) errors.push(m.text()); });
  p.on('request', (r) => requests.push(r.url()));
  return { c, p };
}

try {
  // 1. The map, plain by default. With no search data file, there is no Searches tab at all.
  {
    const { c, p } = await context();
    await p.goto(BASE);
    await p.waitForSelector('.map .tile', T);
    await p.waitForTimeout(400);
    // Until scripts/trends.ts has run, the published file holds null (so the site never requests a missing file).
    const published = fs.existsSync(new URL('../site/data/search-interest.json', import.meta.url)) ? JSON.parse(fs.readFileSync(new URL('../site/data/search-interest.json', import.meta.url), 'utf8')) : null;
    check(!published ? (await p.locator('[data-act="map-mode"]').count()) === 0 : true, 'no search data yet: no Searches tab');
    check((await p.locator('.map .tile').count()) === 56 && (await p.locator('.map .tile svg').count()) === 0, 'plain map: 56 tiles (50 states, DC, 5 territories), no topic colors');
    const order = await p.evaluate(() => ['#zip', '.map', '#irows'].map((s) => document.querySelector(s).getBoundingClientRect().top));
    check(order[0] < order[1] && order[1] < order[2], 'home order: ZIP box, then the map, then the issue list');
    const sizes = await p.locator('.map .tile').evaluateAll((ts) => ts.map((t) => Math.round(t.getBoundingClientRect().width)));
    console.log('    tile size at 390px: ' + Math.min(...sizes) + 'px');
    check(Math.min(...sizes) >= 29, 'tiles are as large as 11 columns allow at 390px (' + Math.min(...sizes) + 'px)');
    await p.click('.tile[data-s="MA"]');
    const pv = p.locator('#preview');
    check(/You tapped\s+Massachusetts/.test(await pv.innerText()) && (await p.locator('.tile[data-s="MA"]').getAttribute('class')).includes('sel'), 'tapping MA opens a card that names it and marks the tile');
    await pv.locator('[data-act="see-members"]').click();
    await p.waitForSelector('h1:has-text("Members for Massachusetts")', T);
    const mem = await p.locator('#app').innerText();
    check(/Sen\. Edward J\. Markey/.test(mem) && /Sen\. Elizabeth Warren/.test(mem) && (await p.locator('[data-act="view-district"]').count()) === 9, 'See its members: both senators and the 9 House districts');
    check(p.url().includes('p=members') && p.url().includes('s=MA'), 'members page has its own link: ' + p.url());
    await p.click('[data-act="view-district"][data-d="7"]');
    await p.waitForFunction(() => /Pressley/.test(document.querySelector('#app').innerText) && !document.querySelector('[data-act="view-district"]'));
    check(/House, District 7/.test(await p.locator('#app').innerText()), 'tapping a district narrows to that member');
    check(!(await p.evaluate(() => localStorage.getItem('wts-a-loc'))), 'browsing another state saves nothing about where you live');
    await c.close();
  }

  // 2. Searches tab with data: colors plus an icon on every tile, honest ties and thin data, legend links.
  {
    const { c, p } = await context({ interest: JSON.stringify(fixture) });
    await p.goto(BASE);
    await p.waitForSelector('[data-act="map-mode"][data-m="search"]', T);
    check((await p.locator('[data-act="map-mode"][data-m="plain"]').getAttribute('aria-pressed')) === 'true', 'Plain map is the default');
    await p.click('[data-act="map-mode"][data-m="search"]');
    // One topic leads nearly everywhere in this file, so the map opens on what stands out.
    check((await p.locator('[data-act="map-sub"][data-m="standout"]').getAttribute('aria-pressed')) === 'true', 'with standout data, Searches opens on Stands out');
    await p.click('[data-act="map-sub"][data-m="top"]');
    const tiles = p.locator('.map .tile');
    const states = await tiles.evaluateAll((ts) => ts.map((t) => ({ s: t.dataset.s, cls: t.className, label: t.getAttribute('aria-label'), icon: !!t.querySelector('svg') })));
    check(states.every((t) => t.icon), 'every tile carries an icon, so color is never the only signal');
    const ma = states.find((t) => t.s === 'MA');
    check(/ c\d/.test(ma.cls) && ma.label === 'MA, Massachusetts, most searched: Health care', 'MA colored by its top topic: ' + ma.label);
    const vt = states.find((t) => t.s === 'VT');
    check(/\btie\b/.test(vt.cls) && !/ c\d/.test(vt.cls) && /tie between/.test(vt.label), 'a tie is a neutral tile that says tie: ' + vt.label);
    const wy = states.find((t) => t.s === 'WY');
    check(/\bnd\b/.test(wy.cls) && /not enough search data/.test(wy.label), 'thin data is a neutral tile that says so');
    const legend = await p.locator('.legend').innerText();
    check(/Tie: the top two topics are within 5%/.test(legend) && /Not enough search data/.test(legend), 'legend explains ties and thin data');
    const note = await p.locator('#mapsec').innerText();
    check(note.includes('These are searches, not votes or polls. Most-searched of 12 topics, Google Trends, Nov 30, 2025 to Nov 30, 2026.'), 'the note says searches, not votes or polls, with the window');
    check((await p.locator('#mapsec a[href^="https://trends.google.com/"]').count()) === 1, 'the source links to Google Trends');
    // The color each topic gets matches its legend entry.
    const maFill = ma.cls.match(/c\d/)[0];
    check((await p.locator(`.legend .sw.${maFill}`).locator('xpath=..').innerText()).trim() === 'Health care', 'legend color for Health care matches the MA tile');
    // Standout: a sub-toggle with one line each.
    check((await p.locator('[data-act="map-sub"]').count()) === 2 && /most-searched topic of the 12/.test(await p.locator('#mapsec').innerText()), 'Most searched | Stands out toggle, with its one-line explanation');
    await p.click('[data-act="map-sub"][data-m="standout"]');
    check((await p.locator('.tile[data-s="MA"]').getAttribute('aria-label')) === 'MA, Massachusetts, stands out: Climate change' && /bigger share of the state's searches, among these 12, than it does nationally/.test(await p.locator('#mapsec').innerText()), 'Stands out recolors MA by its standout topic and explains it');
    await p.click('[data-act="map-sub"][data-m="top"]');
    // The preview names the topic in words and offers its votes.
    await p.click('.tile[data-s="MA"]');
    const pv = await p.locator('#preview').innerText();
    check(/Most searched:\s*Health care/.test(pv) && /Next: Inflation/.test(pv), 'preview names the top topic and the next one');
    await p.locator('#preview [data-act="pick-issue"]').click();
    await p.waitForSelector('article.bill', T);
    check(p.url().includes('i=Health') && p.url().includes('s=MA'), 'the topic button opens that issue for MA: ' + p.url());
    // Legend entries link to their issue pages.
    await p.goto('about:blank'); await p.goto(BASE);
    await p.waitForSelector('[data-act="map-mode"][data-m="search"]', T);
    await p.click('[data-act="map-mode"][data-m="search"]');
    await p.click('[data-act="map-sub"][data-m="top"]');
    await p.locator('.legend [data-act="pick-issue"]', { hasText: 'Inflation' }).click();
    await p.waitForURL(/i=Economics/, T);
    check(true, 'legend topic opens its issue (Inflation: Budget, taxes and spending)');
    await c.close();
    const ns = await context({ interest: noStandout });
    await ns.p.goto(BASE);
    await ns.p.waitForSelector('[data-act="map-mode"][data-m="search"]', T);
    await ns.p.click('[data-act="map-mode"][data-m="search"]');
    check((await ns.p.locator('[data-act="map-sub"]').count()) === 0, 'no standout data: no Stands out toggle');
    await ns.c.close();
  }

  // 3. Search in your own words: bill titles and summaries, honest when nothing matches.
  {
    const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
    await p.goto(BASE);
    await p.waitForSelector('#isearch', T);
    const search = async (q) => { await p.fill('#isearch', q); await p.waitForFunction((q) => document.querySelector('#iresults').innerText && !/Searching/.test(document.querySelector('#iresults').innerText) && document.querySelector('#isearch').value === q, q, T); await p.waitForTimeout(250); return p.locator('#iresults').innerText(); };
    const ss = await search('Social Security');
    check(/^\d+ bills with recorded votes match "Social Security" in a title, question or summary\./.test(ss) && (await p.locator('#iresults .found b').first().innerText()) === 'Social Security Child Protection Act of 2025', 'Social Security finds its voted bills, the one named for it first');
    const adhd = await search('ADHD');
    check(/Nothing we searched matched "ADHD"/.test(adhd) && !/Closest/.test(adhd) && (await p.locator('#irows li').count()) >= 33, 'ADHD: says no votes, invents no closest match, and leaves every issue in the list');
    const lunch = await search('school zzqx');
    check(/No bill or vote matches all of "school zzqx"/.test(lunch) && /Only "school" matched, in \d+ bills( \(\d+ results\))?\. The largest group, \d+ of \d+ results?, is filed under [^,]+, an issue with \d+ votes in all\./.test(lunch), 'two words with a partial match: says which word matched and that the count is the whole issue');
    const junk = await search('zzqx wqpz');
    check(/Nothing we searched matched "zzqx wqpz"/.test(junk) && !/Only .* matched/.test(junk), 'no partial match at all: no matched line');
    const imm = await search('immigration');
    check((await p.locator('#irows [data-i="Immigration"]').count()) === 1, 'an issue name still matches its row');
    // Opening a found bill lands on it in its issue.
    await search('Social Security');
    const id = await p.locator('#iresults [data-act="open-bill"]').first().getAttribute('data-v');
    await p.locator('#iresults [data-act="open-bill"]').first().click();
    await p.waitForSelector('#vote-' + id, T);
    await p.waitForTimeout(800);
    const top = await p.locator('#vote-' + id).evaluate((e) => e.getBoundingClientRect().top);
    check(/i=Social(%20|\+)Welfare/.test(p.url()) && top >= 0 && top < 844, 'a found bill opens its issue, scrolled to that vote (top ' + Math.round(top) + ')');
    await c.close();
  }

  // 4. The menu: a floating pill at the bottom on phones and at the top on desktop, the current page marked.
  {
    const { c, p } = await context({ loc: { s: 'GA', d: 5 } });
    await p.goto(BASE);
    await p.waitForSelector('#tabbar .tab', T);
    const tabs = await p.locator('#tabbar .tab').allInnerTexts();
    check(tabs.join('|') === 'Map|Members|Issues|News|How', 'five tabs: ' + tabs.join(', '));
    const bar = await p.locator('#tabbar').evaluate((e) => { const r = e.getBoundingClientRect(); return { pos: getComputedStyle(e).position, bottom: Math.round(innerHeight - r.bottom), left: Math.round(r.left), right: Math.round(innerWidth - r.right), radius: parseFloat(getComputedStyle(e).borderTopLeftRadius) }; });
    check(bar.pos === 'fixed' && bar.bottom >= 8 && bar.bottom <= 24 && bar.left >= 8 && bar.right >= 8 && bar.radius >= 16, 'phone: the menu floats near the bottom, clear of the edges: ' + JSON.stringify(bar));
    // It steps aside when you scroll down and comes back when you scroll up.
    const barTop = () => p.locator('#tabbar').evaluate((e) => e.getBoundingClientRect().top);
    await p.mouse.wheel(0, 700); await p.waitForTimeout(600);
    check((await barTop()) >= 844, 'scrolling down moves the menu off screen (top ' + Math.round(await barTop()) + ')');
    await p.mouse.wheel(0, -200); await p.waitForTimeout(600);
    check((await barTop()) < 844, 'scrolling up brings it back (top ' + Math.round(await barTop()) + ')');
    await p.mouse.wheel(0, 700); await p.waitForTimeout(600);
    await p.evaluate(() => document.querySelector('#tabbar .tab').focus());
    await p.waitForTimeout(600);
    check((await barTop()) < 844, 'moving keyboard focus into the hidden menu brings it back');
    await p.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await p.waitForTimeout(300);
    check((await p.locator('#tabbar [aria-current="page"]').innerText()) === 'Map', 'Map marked on the home page');
    await p.click('#tabbar [data-p="members"]');
    await p.waitForSelector('h1:has-text("My members")', T);
    check((await p.locator('#tabbar [aria-current="page"]').innerText()) === 'Members' && /Ossoff/.test(await p.locator('#app').innerText()) && /Nikema Williams/.test(await p.locator('#app').innerText()), 'Members: your three members, tab marked');
    await p.click('#tabbar [data-p="issues"]');
    await p.waitForSelector('h1:has-text("What do you care about?")', T);
    check((await p.locator('#irows li').count()) === 34, 'Issues: the search and every issue');
    await p.click('#tabbar [data-p="news"]');
    await p.waitForSelector('h1:has-text("In the news")', T);
    check(/Senate Democratic leader election/.test(await p.locator('#app').innerText()) && /Said between votes/.test(await p.locator('#app').innerText()), 'News: the leader election and topics said between votes');
    await p.locator('[data-act="pick-between"]').first().click();
    await p.waitForSelector('details.between[open]', T);
    check(true, 'a between-votes topic opens its issue with those statements open');
    await p.click('#tabbar [data-p="how"]');
    await p.waitForSelector('h1:has-text("How this works")', T);
    check(/statements on \d+ roll-call votes/.test(await p.locator('#app').innerText()) && (await p.locator('#tabbar [aria-current="page"]').innerText()) === 'How', 'How: the explanation, with live counts');
    await c.close();
    const d = await context({ loc: { s: 'GA', d: 5 }, width: 1280 });
    await d.p.goto(BASE);
    await d.p.waitForSelector('#tabbar .tab', T);
    const hb = await d.p.locator('#tabbar').evaluate((e) => { const r = e.getBoundingClientRect(); return { pos: getComputedStyle(e).position, top: Math.round(r.top), off: Math.abs(Math.round(r.left - (innerWidth - r.right))), w: Math.round(r.width), oneRow: new Set([...e.querySelectorAll('.tab')].map((t) => Math.round(t.getBoundingClientRect().top))).size === 1 }; });
    check(hb.pos === 'fixed' && hb.top >= 0 && hb.top <= 20 && hb.off <= 2 && hb.w < 800 && hb.oneRow, 'desktop: the menu floats centered at the top, in one row: ' + JSON.stringify(hb));
    const tabsBox = await d.p.locator('#tabbar .tab').evaluateAll((l) => l.map((t) => [Math.round(t.getBoundingClientRect().height), getComputedStyle(t.querySelector('svg')).display !== 'none']));
    check(tabsBox.every(([h, icon]) => h >= 44 && icon), 'desktop: each tab is 44px tall with its icon: ' + JSON.stringify(tabsBox));
    const dTop = () => d.p.locator('#tabbar').evaluate((e) => e.getBoundingClientRect().top);
    await d.p.mouse.move(640, 400);
    await d.p.mouse.wheel(0, 700); await d.p.waitForTimeout(600);
    check((await dTop()) < -40, 'desktop: scrolling down moves the menu away');
    await d.p.mouse.wheel(0, -200); await d.p.waitForTimeout(600);
    check((await dTop()) >= 0, 'desktop: scrolling up brings it back');
    await d.c.close();
  }

  // 5. One card per member, with all of their statements inside it.
  {
    const st = await (await fetch(DATA + 'statements.json')).json();
    const { c, p } = await context({ loc: { s: 'MA', d: 7 } });
    await p.goto(BASE + '#s=MA&d=7&i=x%3Asenate-democratic-leader-election-secret-ballot');
    await p.waitForSelector('.evmine', T);
    const warren = p.locator('.evmine .pcard', { hasText: 'Elizabeth Warren' });
    check((await warren.count()) === 1 && (await warren.locator('.stmt').count()) === 2 && /2 reports, same day/.test(await warren.innerText()), 'leader page: Warren is one card with both reports inside');
    // A roll call where one member has two statements.
    const pairs = new Map();
    for (const s of st) if (s.event.kind === 'roll' && s.member) { const k = s.event.voteId + '~' + s.member; pairs.set(k, (pairs.get(k) || 0) + 1); }
    const [k2] = [...pairs.entries()].find(([, n]) => n > 1) || [];
    if (k2) {
      const [vid, mid] = k2.split('~');
      const ms = await (await fetch(DATA + 'members.json')).json();
      const m = ms.find((x) => x.id === mid);
      const vs = await (await fetch(DATA + 'votes-' + (vid.startsWith('s') ? 'senate' : 'house') + '.json')).json();
      const v = vs.votes.find((x) => x.id === vid);
      await p.goto('about:blank');
      await p.goto(BASE + `#s=${m.state}&i=${encodeURIComponent(v.issue)}&v=all`);
      await p.waitForSelector('article.bill', T);
      while (await p.locator('[data-act="more-bills"]').count()) await p.click('[data-act="more-bills"]');
      const sec = p.locator(`#vote-${vid}`);
      const cards = sec.locator('.stmtcard').filter({ has: p.locator('.mhead', { hasText: m.name }) });
      check((await cards.count()) === 1 && (await cards.locator('.stmt').count()) === pairs.get(k2), `vote page: ${m.name} on ${vid} is one card with ${pairs.get(k2)} statements`);
    } else console.log('SKIP no member with two statements on one roll call');
    await c.close();
  }

  // 6. Fonts are self-hosted with their licences; nothing is fetched from Google at runtime.
  {
    const { c, p } = await context({ scheme: 'dark' });
    await p.goto(BASE);
    await p.waitForSelector('.map', T);
    await p.evaluate(() => document.fonts.ready);
    const loaded = await p.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')));
    check(loaded.includes('Archivo'), 'Archivo loads from site/a/fonts on the home page: ' + loaded.join(', '));
    check(!requests.some((u) => /fonts\.(googleapis|gstatic)\.com|google/.test(new URL(u).host)), 'no runtime calls to Google');
    const dir = new URL('../site/a/fonts/', import.meta.url);
    check(['archivo.woff2', 'libre-caslon-text.woff2', 'OFL-Archivo.txt', 'OFL-Libre-Caslon-Text.txt'].every((f) => fs.existsSync(new URL(f, dir))) && ['OFL-Archivo.txt', 'OFL-Libre-Caslon-Text.txt'].every((f) => /SIL Open Font License/.test(fs.readFileSync(new URL(f, dir), 'utf8'))), 'woff2 files and their OFL licences are in site/a/fonts');
    const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check(bg === 'rgb(26, 16, 39)', 'dark mode uses the ballot dark background: ' + bg);
    await c.close();
  }

  // 7. My members counts only yes-or-no roll calls: in the Speaker election, Y and N mean a member named a
  // candidate, so it is neither a yes nor a no. Expected numbers come straight from the vote file.
  {
    const house = JSON.parse(fs.readFileSync(new URL('../site/data/votes-house.json', import.meta.url), 'utf8'));
    const i = house.members.indexOf('W000788');
    const yesNo = house.votes.filter((v) => !/^election of/i.test(v.question || ''));
    const no = yesNo.filter((v) => v.pos[i] === 'N').length;
    const of = yesNo.filter((v) => v.pos[i] !== '.').length;
    const { c, p } = await context({ loc: { s: 'GA', d: 5, zip: '30303' } });
    await p.goto(BASE + '#s=GA&d=5&p=members');
    await p.waitForSelector('text=yes-or-no House roll calls', T);
    const text = await p.locator('#app').innerText();
    const card = text.slice(text.indexOf('Nikema Williams'));
    check(new RegExp('\\b' + no + '\\s+no\\b').test(card) && card.includes('Of ' + of + ' yes-or-no House roll calls'), `Williams: ${no} no of ${of} yes-or-no roll calls, the Speaker election left out`);
    await c.close();
  }
} catch (e) { fails++; console.log('EXCEPTION ' + e.message.split('\n')[0]); }
check(!errors.length, 'no page or console errors ' + errors.join('; '));
await browser.close(); console.log(fails ? fails + ' failed' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
