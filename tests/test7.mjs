// The message flow, inline under each vote: tone of the opening line, the lock until the person adds their own
// words, where each channel goes, what is saved on the device, and the share card for sharing without messaging anyone.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const DATA = BASE.replace('/a/', '/data/');
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
// Tests open pages by URL; treat the URL's place as the reader's own (as if they had picked it),
// except for shared takes, which must not change who the reader is.
await ctx.addInitScript(() => { const p = new URLSearchParams(location.hash.slice(1)); if (p.get('s') && !p.get('t')) localStorage.setItem('wts-a-loc', JSON.stringify({ s: p.get('s'), d: p.get('d') == null ? null : +p.get('d') })); });

await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
// Member sites are stubbed so the check is about where the page sends you, not their servers.
await ctx.route((u) => u.origin !== new URL(BASE).origin, (r) => r.request().resourceType() === 'script'
      ? r.abort('aborted') : r.fulfill({ status: 200, contentType: 'text/html', body: 'stub' }));
const popped = async (p) => { const pg = await p; if (pg) await pg.waitForURL(/^https?:/, { timeout: 4000 }).catch(() => {}); return pg; };
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error' && !/search-interest\.json$/.test(m.location().url || '')) errors.push(m.text()); });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const T = { timeout: 6000 };

const members = await (await fetch(DATA + 'members.json')).json();
const sen = await (await fetch(DATA + 'votes-senate.json')).json();
const hou = await (await fetch(DATA + 'votes-house.json')).json();
const posIn = (d, vid, id) => d.votes.find((v) => v.id === vid).pos[d.members.indexOf(id)];
const word = { Y: 'yes', N: 'no', P: 'present' };
const ossoff = members.find((m) => m.id === 'O000174');
const williams = members.find((m) => m.id === 'W000788');
const oss = posIn(sen, 's119-7', ossoff.id); // Laken Riley Act, Senate passage, Jan 20, 2025
const wil = posIn(hou, 'h119-22', williams.id); // Laken Riley Act, House passage, Jan 22, 2025
const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const OWN = 'My cousin works construction in Atlanta and this changes who gets detained here.';

try {
  await page.goto(BASE + '#s=GA&d=5&i=Immigration');
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '#s=GA&d=5&i=Immigration');
  await page.waitForSelector('article.bill', T);

  // The first vote is on the first screen.
  const top = await page.locator('.vote-row').first().evaluate((e) => e.getBoundingClientRect().top);
  check(top < 844 - 60, 'first member vote starts on the first screen at 390px (top ' + Math.round(top) + ')');

  // Measurable rules: type from the ballot scale only, no em-dashes.
  const sizes = await page.evaluate(() => [...new Set([...document.querySelectorAll('body *')].filter((e) => e.offsetParent && e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())).map((e) => getComputedStyle(e).fontSize))].sort());
  check(sizes.every((x) => ['12.5px', '14px', '15px', '16px', '17px', '18px', '25px', '44px', '46px'].includes(x)), 'only ballot type sizes on the record page: ' + sizes.join(' '));
  const fonts = await page.evaluate(() => [getComputedStyle(document.querySelector('h1')).fontFamily, getComputedStyle(document.body).fontFamily]);
  check(/^"?Archivo/.test(fonts[0]) && /^"?Archivo/.test(fonts[1]), 'Archivo headings and text: ' + fonts.join(' | '));
  // The coming public record of answers is said once, in How this works, not as a box on every record page.
  check((await page.locator('.soon').count()) === 0, 'no Coming soon box on the record page');
  check(!/\u2014/.test(await page.locator('body').innerText()), 'no em-dash on the page');
  const small = await page.evaluate(() => [...document.querySelectorAll('#topact .loc-chip, .crumb .link, .result a, .tab')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).filter((r) => r.height < 44 || r.width < 44).length);
  check(small === 0, '"Change", "All issues", "Record" and the menu are at least 44px tap targets');
  const row = page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first().locator('.vote-row[data-m="O000174"]').first();
  check(/Voted (yes|no)/.test(await row.innerText()), 'Ossoff row shows the vote in words');
  await row.locator('.take [data-tone="disagree"]').click();
  await page.waitForSelector('#askpanel', T);
  check((await row.locator('#askpanel').count()) === 1, 'the message opens right under that vote');
  const opener = () => page.locator('#askpanel .opener').innerText();
  check((await opener()) === `The official Senate roll call shows you voted ${word[oss]} on the Laken Riley Act (S. 5) on January 20, 2025. I disagree with that vote. Why did you vote ${word[oss]}?`, 'disagree prefill: ' + (await opener()));
  await row.locator('.take [data-tone="agree"]').click();
  await page.waitForFunction(() => /Thank you for that vote\.$/.test(document.querySelector('#askpanel .opener').textContent));
  check((await opener()) === `The official Senate roll call shows you voted ${word[oss]} on the Laken Riley Act (S. 5) on January 20, 2025. Thank you for that vote.`, 'agree prefill: ' + (await opener()));

  // Locked until the person's own words.
  const send = page.locator('#askpanel [data-act="send"]');
  const sent = page.locator('#askpanel [data-act="sent"]');
  check((await send.innerText()).trim() === 'Send Sen. Ossoff this message', 'the main button reads "Send Sen. Ossoff this message"');
  check(await send.isDisabled() && await sent.isDisabled(), 'send and "I sent it" locked with no words');
  await page.fill('#own', 'I agree with you.');
  check(await send.isDisabled(), 'still locked with 4 words');
  await page.fill('#own', await opener());
  check(await send.isDisabled(), 'still locked when the box only repeats the prefill');
  await page.fill('#own', OWN);
  check(!(await send.isDisabled()) && !(await sent.isDisabled()), 'unlocked with a sentence of their own');
  check((await page.locator('#own').inputValue()) === OWN, 'their words are left exactly as typed');

  // Senator: copy the message, open the official contact form.
  const popup = ctx.waitForEvent('page', { timeout: 4000 }).catch(() => null);
  await send.click();
  const pop = await popped(popup);
  const popUrl = pop ? pop.url() : '';
  check(popUrl === ossoff.contactForm, 'opens Ossoff\'s contact form: ' + popUrl);
  if (pop) await pop.close();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check(clip === `The official Senate roll call shows you voted ${word[oss]} on the Laken Riley Act (S. 5) on January 20, 2025. Thank you for that vote.\n\n${OWN}\n\nThe vote: https://www.senate.gov/legislative/LIS/roll_call_votes/vote1191/vote_119_1_00007.htm`, 'clipboard holds the opener, their words unedited, and the record link');

  // "I sent it": saved on the device, survives a reload, and never claims "no answer".
  await sent.click();
  await page.waitForSelector('#askpanel [data-act="send"]', { ...T, state: 'detached' });
  const status = () => page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first().locator('.vote-row[data-m="O000174"] .asked').first().innerText().catch(() => '');
  check((await status()).includes(`You thanked Sen. Jon Ossoff on ${today}`), 'status line after sending: ' + (await status()));
  await page.reload();
  await page.waitForSelector('article.bill', T);
  check((await status()).includes(`You thanked Sen. Jon Ossoff on ${today}`), '"I sent it" survives a reload');
  check(!/no answer|did not answer|no reply/i.test(await page.locator('main').innerText()), 'never says "no answer" for a fresh ask');

  // House member: a call script with the right number and a link to their site.
  const hrow = page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first().locator('.vote-row[data-m="W000788"]').first();
  await hrow.locator('.take [data-tone="disagree"]').click();
  await page.waitForSelector('.vote-row[data-m="W000788"] #askpanel', T);
  check((await opener()) === `The official House roll call shows you voted ${word[wil]} on the Laken Riley Act (S. 5) on January 22, 2025. I disagree with that vote. Why did you vote ${word[wil]}?`, 'House prefill uses the House vote date: ' + (await opener()));
  const call = page.locator('#askpanel a[href="tel:' + williams.phone + '"]');
  check((await call.count()) === 1, 'call link dials ' + williams.phone);
  // A sentence written about the Senate roll call does not carry into the House roll call (test8 covers same-vote carry).
  check((await page.locator('#own').inputValue()) === '', 'a sentence about a different roll call does not carry over');
  await page.fill('#own', '');
  check((await call.getAttribute('aria-disabled')) === 'true', 'call link locked before their own words');
  check((await page.locator('#askpanel a[href^="' + williams.url + '"]').count()) >= 1, 'link to their site ' + williams.url);
  await page.fill('#own', OWN);
  const script = await page.locator('#askpanel .script').innerText();
  check(script.includes('constituent') && script.includes(await opener()) && script.includes(OWN), 'call script carries the opener and their words');
  check((await call.getAttribute('aria-disabled')) !== 'true', 'call link unlocked after their own words');
  check((await page.locator('#askpanel [data-act="sent"]').innerText()).trim() === 'I called', 'House button reads "I called"');
  check((await page.locator('#askpanel .opener').innerText()).length > 0, 'House message open');
  await page.locator('#askpanel [data-act="sent"]').click();
  await page.waitForSelector('#askpanel [data-act="sent"]', { ...T, state: 'detached' });
  check((await hrow.locator('.asked').innerText()).includes(`You asked Rep. Nikema Williams on ${today}`), 'House status line');

  // The share card: no message to the member, a picture and links that say only the take.
  const wrow = page.locator('article.bill', { hasText: /\bS\. 5\b/ }).first().locator('.vote-row[data-m="W000790"]').first();
  const wpos = posIn(sen, 's119-7', 'W000790');
  await wrow.locator('.take [data-tone="agree"]').click();
  await page.waitForSelector('.vote-row[data-m="W000790"] #askpanel img.sharecard[src]', T);
  const card = page.locator('#askpanel .sharewrap');
  check(/Your share card is ready/.test(await card.innerText()), 'share card is ready after a pick');
  const alt = await card.locator('img.sharecard').getAttribute('alt');
  check(alt === `Sen. Raphael G. Warnock (D, Georgia). Voted ${word[wpos]}. on the Laken Riley Act (S. 5). Senate: Passed 64 to 35 · Jan 20, 2025. My take: I agree.`, 'card says the member, vote, result, date and the take, nothing more: ' + alt);
  const px = await card.locator('img.sharecard').evaluate((i) => [i.naturalWidth, i.naturalHeight]);
  check(px[0] === 1080 && px[1] === 1350, 'card is a 1080 by 1350 PNG drawn on the device');
  const hrefs = Object.fromEntries(await card.locator('a.sbtn').evaluateAll((as) => as.map((a) => [a.dataset.share, a.href])));
  check(['X', 'Facebook', 'Threads', 'Bluesky', 'Reddit'].every((n) => hrefs[n]), 'X, Facebook, Threads, Bluesky and Reddit buttons');
  const xText = new URL(hrefs.X).searchParams.get('text');
  const xUrl = new URL(hrefs.X).searchParams.get('url');
  console.log('    X: ' + xText + ' ' + xUrl);
  check(xText.includes(`I agree with Sen. Raphael G. Warnock (D-GA), who voted ${word[wpos]}`) && /^https?:\/\/x\.com\/intent\/tweet\?/.test(hrefs.X), 'X intent carries the take sentence from the data');
  check(new URL(xUrl).hash.includes('t=s119-7%7EW000790%7Ea') && hrefs.Facebook.includes(encodeURIComponent(xUrl)) && hrefs.Reddit.includes(encodeURIComponent(xUrl)), 'every button shares the take link');
  check(new URL(hrefs.Bluesky).searchParams.get('text').length <= 300 && new URL(hrefs.Threads).searchParams.get('text').includes(xUrl), 'Bluesky stays within 300 characters; Threads has the link');
  check(![xText, ...Object.values(hrefs)].some((u) => decodeURIComponent(u).includes(OWN)), 'nothing shared includes a private message');
  await card.locator('[data-act="copy-take"]').click();
  check((await page.evaluate(() => navigator.clipboard.readText())) === xUrl, 'Copy link copies the take link');
  const [dl] = await Promise.all([page.waitForEvent('download', T), card.locator('[data-act="save-card"]').click()]);
  check(/^on-the-stand-s119-7-warnock\.png$/.test(dl.suggestedFilename()), 'Save image downloads the PNG: ' + dl.suggestedFilename());
  check(!(await page.evaluate(() => localStorage.getItem('wts-a-asked') || '')).includes('W000790'), 'sharing does not mark the member as asked');
  check((await card.locator('[data-act="share-card"]').count()) === 0, '"Share image" only where the browser can share files');

  // A senator with no contact form falls back to their website (served a members file without Ossoff's form).
  {
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await c2.addInitScript(() => localStorage.setItem('wts-a-loc', JSON.stringify({ s: 'GA', d: 5 })));
    await c2.route((u) => u.origin !== new URL(BASE).origin, (r) => r.request().resourceType() === 'script'
      ? r.abort('aborted') : r.fulfill({ status: 200, contentType: 'text/html', body: 'stub' }));
    await c2.route('**/data/members.json', async (r) => r.fulfill({ json: members.map((m) => (m.id === ossoff.id ? { ...m, contactForm: null } : m)) }));
    const p = await c2.newPage();
    await p.goto(BASE + '#s=GA&d=5&i=Immigration');
    await p.waitForSelector('article.bill', T);
    await p.locator('article.bill', { hasText: /\bS\. 5\b/ }).first().locator('.vote-row[data-m="O000174"] .take [data-tone="disagree"]').first().click();
    await p.waitForSelector('#askpanel', T);
    check(/website/.test(await p.locator('#askpanel').innerText()), 'the note says it opens their website');
    await p.fill('#own', OWN);
    const pp = await popped(c2.waitForEvent('page', { timeout: 4000 }).catch(() => null), p.locator('#askpanel [data-act="send"]').click());
    check(pp && pp.url().replace(/\/$/, '') === ossoff.url.replace(/\/$/, ''), 'no contact form: opens their site ' + (pp ? pp.url() : ''));
    await c2.close();
  }

  // A missed vote gets one question about the absence, not agree or disagree.
  await page.goto('about:blank');
  await page.goto(BASE + '#s=FL&d=24&i=Immigration');
  await page.waitForSelector('article.bill', T);
  if ((await page.locator('[data-act="more-bills"]').count())) await page.click('[data-act="more-bills"]');
  const miss = page.locator('.vote-row.pX:visible').first();
  check((await miss.count()) === 1 && /Missed this vote/.test(await miss.innerText()) && (await miss.locator('[data-tone="agree"]').count()) === 0, 'missed vote shows "Missed this vote" with no agree button');
  await miss.locator('[data-act="ask"][data-tone="missed"]').click();
  await page.waitForSelector('#askpanel', T);
  check((await page.locator('#askpanel .sharewrap').count()) === 0, 'a missed vote gets no share card (there is no take)');
  check(/^The official (Senate|House) roll call shows you did not vote on .+ on [A-Z][a-z]+ \d{1,2}, \d{4}\. Why did you miss it\?$/.test(await opener()), 'missed prefill: ' + (await opener()));
  await page.keyboard.press('Escape');

  // Leader election: "Ask how they voted" for a senator who declined to say.
  await page.goto('about:blank');
  await page.goto(BASE + '#s=MA&d=7&i=x%3Asenate-democratic-leader-election-secret-ballot');
  await page.waitForSelector('.sidetally', T);
  const warren = page.locator('.pcard', { hasText: 'Elizabeth Warren' }).first();
  check((await warren.locator('[data-act="ask"][data-tone="ballot"]').innerText()).trim() === 'Ask Sen. Warren about this vote', 'Warren (declined) gets "Ask Sen. Warren about this vote", no "they"');
  // Every senator of yours can be asked now (Markey, first, to confirm a reported side), so the first ask on the page
  // is the one that has to be on the first screen.
  const wtop = await page.locator('.evmine [data-act="ask"]').first().evaluate((e) => e.getBoundingClientRect().top);
  check(wtop < 844, 'the first leader-page action is on the first screen (top ' + Math.round(wtop) + ')');
  check(((await warren.evaluate((e) => e.textContent)).match(/Declined to say/g) || []).length === 1, 'Warren shows "Declined to say" once');
  await warren.locator('[data-act="ask"][data-tone="ballot"]').click();
  await page.waitForSelector('.pcard #askpanel', T);
  check((await opener()) === 'The Hill reported that you declined to say how you voted for Senate Democratic leader. The vote on December 1, 2026 was a secret ballot, so there is no official record of how you voted. How did you vote, and why?', 'ballot prefill names the report: ' + (await opener()));
  check((await page.locator('.pcard', { hasText: 'Elizabeth Warren' }).locator('#askpanel').count()) === 1, 'the message opens inside her card');
  await page.keyboard.press('Escape');
  await page.goto('about:blank');
  await page.goto(BASE + '#s=GA&d=5&i=x%3Asenate-democratic-leader-election-secret-ballot');
  await page.waitForSelector('.sidetally', T);
  check((await page.locator('.pcard', { hasText: 'Jon Ossoff' }).locator('[data-tone="ballot"]').count()) === 0, 'Ossoff (abstained, said so publicly) is not asked how he voted');
} catch (e) { fails++; console.log('EXCEPTION ' + e.message.split('\n')[0]); }

check(!errors.length, 'no console errors ' + errors.join('; '));
await browser.close(); console.log(fails ? fails + ' failed' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
