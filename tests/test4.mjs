import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const LEADER = 'x%3Asenate-democratic-leader-election-secret-ballot';
const b = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const page = await b.newPage({ viewport: { width: 390, height: 900 } });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(BASE + '#s=NH&d=1&i=' + LEADER); await page.waitForSelector('.sidetally', { timeout: 15000 });
const mine = await page.locator('.evmine').innerText().catch(() => '');
check(/Pappas/.test(mine) && !/House members do not vote/.test(mine), 'NH-1: Pappas shown as senator-elect with his statement');
check(/Shaheen/.test(mine) && /Outgoing senator/.test(mine), 'NH: Shaheen marked outgoing');
const tally = await page.locator('.sidetally').innerText().catch(() => '');
check(/\b56 people/.test(tally), 'tally counts the 56-seat incoming caucus: ' + (tally.match(/\d+ people/) || [''])[0]);
for (const [st, d, who] of [['NH', 2, 'Pappas'], ['MI', 1, 'El-Sayed'], ['IL', 1, 'Stratton'], ['MN', 1, 'Flanagan']]) {
  await page.goto('about:blank'); await page.goto(BASE + '#s=' + st + '&d=' + d + '&i=' + LEADER); await page.waitForSelector('.sidetally', { timeout: 15000 });
  const t = await page.locator('.evmine').innerText().catch(() => '');
  check(t.includes(who) && /Outgoing senator/.test(t), st + '-' + d + ': incoming ' + who + ' shown alongside the outgoing senator');
}
check(!errs.length, 'no page errors ' + errs.join(';'));
await b.close(); console.log(fails ? fails + ' failed' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
