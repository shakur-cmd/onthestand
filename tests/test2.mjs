// Round 2 checks: one or more per must-fix item. Items waiting on data report PENDING instead of FAIL.
import { chromium } from 'playwright';

const BASE = 'http://localhost:8731/a/';
const DATA = 'http://localhost:8731/data/';
const errors = [];
const fails = [];
const pend = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); console.log((ok ? 'PASS ' : 'FAIL ') + msg); };
const pending = (msg) => { pend.push(msg); console.log('PENDING ' + msg); };

const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const W = +(process.env.W || 390);
const ctx = await browser.newContext({ viewport: { width: W, height: 844 } });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
const res = () => page.locator('#results').innerText();
const open = async (hash, sel = '.group') => { await page.goto(BASE + '#' + hash); await page.waitForSelector(sel, { timeout: 8000 }); await page.waitForTimeout(150); };
const exists = async (f) => (await fetch(DATA + f, { method: 'HEAD' })).ok;
const statements = await (await fetch(DATA + 'statements.json')).json();
const members = await (await fetch(DATA + 'members.json')).json();
const hasBacked = statements.some((s) => 'backed' in s);
const hasFormer = members.some((m) => m.current === false);
const hasZip = await exists('zip-districts.json');

try {
  // 1. Outcome wording from result text: S.J.Res. 71 was "Joint Resolution Defeated".
  await open('s=GA&d=5&i=Emergency%20Management');
  const sj = page.locator('.group', { hasText: 'S.J.Res. 71' }).first();
  const sjText = await sj.innerText();
  check(/Defeated 47 to 51/.test(sjText) && !/Passed 47 to 51/.test(sjText), '1 S.J.Res. 71 says Defeated 47 to 51');
  await sj.locator('.row').first().locator('.rbtn[data-v="a"]').click();
  await page.click('[data-act="open-share"]');
  const sjShare = await page.locator('#sharetext').evaluate((e) => e.value ?? e.textContent);
  check(/defeated 47 to 51/i.test(sjShare) && !/passed 47 to 51/i.test(sjShare), '1 share text says defeated');
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.removeItem('wts-a-takes'));

  // 2 + 11 + 17. International Affairs in Georgia.
  await open('s=GA&d=5&i=International%20Affairs');
  const g928 = page.locator('.group', { hasText: 'H.Con.Res. 93' }).first();
  const t928 = await g928.innerText();
  check(!/Senate's version/.test(t928) && /Final vote/.test(t928), '2 s119-928 labelled Final vote, not Senate\'s version');
  const g86 = page.locator('.group', { hasText: 'H.Con.Res. 86' });
  check((await g86.count()) >= 1 && !(await g86.first().innerText()).includes('H.Con.Res. 93'), '11 H.Con.Res. 86 and 93 are separate measures');
  check(/chipping away/.test(await g86.first().innerText()), '17 Booker statement shows inline for a Georgia user, no Everyone switch');

  // 3. No misleading purpose on HR5334; entities decoded.
  const hr = page.locator('.group', { hasText: 'Sanctioning Russia and Iran' }).first();
  const hrText = await hr.innerText();
  check(!/Purpose, as written/.test(hrText) && !/early childhood/.test(hrText.replace(/What it does[\s\S]*?Congress\.gov/, '')), '3 no shell-bill purpose on HR5334');
  await open('s=GA&d=5&i=Health');
  check(!/&#\d+;|&amp;/.test(await res()), '3 HTML entities decoded');

  // 4. Former members: tallies add up to the official count.
  await open('s=GA&d=5&i=Immigration&v=all', '.tally');
  const sums = await page.evaluate(() => [...document.querySelectorAll('.tally')].slice(0, 6).map((t) => {
    const yes = [...t.querySelectorAll('tbody tr')].reduce((a, r) => a + (+r.children[1].textContent || 0), 0);
    return { yes, official: +t.dataset.yea };
  }));
  const match = sums.every((s) => s.yes === s.official);
  if (hasFormer) check(match, '4 tallies match official yes counts ' + JSON.stringify(sums));
  else if (match) check(true, '4 tallies match'); else pending('4 tallies vs official (needs former members in data): ' + JSON.stringify(sums));

  // 5. Missed-vote note; 7. state only shows senators.
  await open('s=GA&d=5&i=Immigration');
  check(/miss votes for many reasons, including illness and family/.test(await res()), '5 missed-vote context line');
  await page.goto(BASE + '#s=GA&i=Immigration');
  await page.waitForSelector('.mylist');
  const where = await page.locator('#where').innerText();
  check(/Jon Ossoff/.test(where) && /Warnock/.test(where) && /Add your district/i.test(where), '7 state only shows both senators and asks for district');
  await page.waitForSelector('.group');
  check(/Ossoff/.test(await page.locator('.mtab').innerText()), '7 state-only results use the senators');

  // 9. CRS summary on final votes.
  await open('s=GA&d=5&i=Immigration');
  const lr = page.locator('.group', { hasText: /\bS\. 5\b/ }).first();
  const lrText = await lr.innerText();
  check(/What it does \(Congressional Research Service summary\)/.test(lrText) && /requires the Department of Homeland Security/.test(lrText), '9 CRS summary on Laken Riley final vote');
  check((await lr.locator('a[href*="congress.gov/bill/119th-congress/senate-bill/5"]').count()) === 1, '9 Congress.gov link');

  // 10. Plain issue names.
  await page.click('[data-act="edit-issue"]');
  const chipText = await page.locator('.chip[data-i="Economics and Public Finance"]').innerText();
  check(/Budget, taxes and spending/.test(chipText) && /Economics and Public Finance/.test(chipText), '10 plain alias with official name');
  await page.keyboard.press('Escape');

  // 12 + 13 + 16. Own vote, agree on an amendment, share text.
  await open('s=GA&d=5&i=Immigration');
  const lr2 = page.locator('.group', { hasText: /\bS\. 5\b/ }).first();
  check((await lr2.locator('text=How would you have voted?').count()) >= 1, '12 own-vote question on final vote');
  await lr2.locator('[data-act="own"][data-v="Y"]').first().click();
  await lr2.locator('.row', { hasText: 'Jon Ossoff' }).first().locator('.rbtn[data-v="a"]').click();
  await lr2.locator('details.more summary').click();
  await lr2.locator('.more-body .rbtn').first().waitFor({ timeout: 3000 }).catch(() => {});
  check((await lr2.locator('.more-body .rbtn').count()) > 0, '13 agree/disagree on expanded votes');
  if (await lr2.locator('.more-body .rbtn').count()) await lr2.locator('.more-body .rbtn[data-v="d"]').first().click();
  await page.click('[data-act="open-share"]');
  const share = await page.locator('#sharetext').evaluate((e) => e.value ?? e.textContent);
  console.log(share.split('\n').map((l) => '    ' + l).join('\n'));
  check(/On Laken Riley Act \(S\. 5\), which passed[^\n]*I would have voted yes/.test(share), '12 own vote in share text');
  check(/Ossoff \(D-GA\) voted with me 1 of 1/.test(share), '12 "voted with me N of M" in share text');
  check(/voteview\.com\/rollcall\/RS119\d{4}/.test(share), '13 each take links to its roll call');
  const firstLine = share.trim().split('\n')[0];
  check(/^(My take|I )/.test(firstLine) && /agree|would have voted/.test(share.split('\n').slice(0, 3).join(' ')), '16 share preview starts with the take: ' + firstLine);
  const scrollTop = await page.locator('#sharetext').evaluate((e) => e.scrollTop);
  check(scrollTop === 0, '16 share preview scrolled to the top');
  await page.keyboard.press('Escape');

  // 15. Recipient view.
  const url = share.trim().split('\n').pop();
  const ctx2 = await browser.newContext({ viewport: { width: W, height: 844 } });
  const p2 = await ctx2.newPage();
  p2.on('pageerror', (e) => errors.push('shared: ' + e));
  await p2.goto(url);
  await p2.waitForSelector('.shared');
  check(/Members in this take/.test(await p2.locator('#where').innerText()), '15 recipient sees Members in this take');
  check(!/Your members/.test(await p2.locator('#where').innerText()), '15 recipient does not see Your members');
  await ctx2.close();

  // 14. No-show gets "Should have voted".
  await open('s=FL&d=24&i=Immigration');
  const xrow = page.locator('.row.pX').first();
  check((await xrow.count()) > 0 && /Should have voted/.test(await xrow.innerText()) && !/Agree/.test(await xrow.innerText()), '14 no-show offers Should have voted');

  // 6 + 18. Leader vote.
  await open('s=GA&d=5&i=x%3Asenate-democratic-leader-election-secret-ballot', '.sidetally');
  const lg = await res();
  check(/Abstained \((his|their) office said so publicly\)/.test(lg), '5 Ossoff: abstained, office said so publicly');
  await open('s=MA&d=7&i=x%3Asenate-democratic-leader-election-secret-ballot&v=all', '.evsec');
  const lall = await res();
  check(/before the vote/.test(lall) && /after the vote/.test(lall), '6 statements say before or after the vote');
  check(/No public statement found by us/.test(lall) && /Declined to say how they voted \(/.test(lall) && /Abstained \(/.test(lall), '18 Declined, Abstained and No statement found are separate');
  if (hasBacked) {
    const st = await page.locator('.sidetally').innerText().catch(() => '');
    check(/Backed Schumer/.test(st) && /Backed Van Hollen/.test(st) && /Neither/.test(st) && /No public statement found by us/.test(st) && /as of/i.test(st) && /secret ballot/i.test(st), '18 tally by side with as-of and caveat');
  } else pending('18 tally by side (needs backed field)');

  // 8. ZIP lookup.
  if (hasZip) {
    await page.goto(BASE);
    await page.fill('#zip', '30303');
    await page.waitForTimeout(600);
    check(/Georgia/.test(await page.locator('#where').innerText()) && /Nikema Williams/.test(await page.locator('#where').innerText()), '8 ZIP 30303 finds GA-5');
    await page.click('[data-act="edit-where"]');
    await page.fill('#zip', '02139');
    await page.waitForSelector('.dtile');
    const w = await page.locator('#where').innerText();
    check(/overlaps districts 7 and 5/.test(w) && (await page.locator('.dtile').count()) === 2 && /Pressley/.test(w), '8 split ZIP 02139 offers districts 7 and 5 with names');
    await page.fill('#zip', '00000');
    await page.waitForTimeout(300);
    check(/We do not have ZIP 00000/.test(await page.locator('#where').innerText()), '8 unknown ZIP says so');
  } else {
    await page.goto(BASE);
    await page.waitForSelector('#state');
    check((await page.locator('#zip').count()) === 0, '8 no ZIP box while the ZIP table is missing');
    pending('8 ZIP lookup (needs zip-districts.json)');
  }
} catch (e) { fails.push('exception: ' + e.message.split('\n')[0]); console.log('EXCEPTION ' + e.message.split('\n')[0]); }

check(errors.length === 0, 'no console errors: ' + JSON.stringify(errors));
await browser.close();
console.log(`\n${fails.length} failed, ${pend.length} pending`);
process.exit(fails.length ? 1 : 0);
