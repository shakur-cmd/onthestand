// A shared take can only quote the person who said it, and quotes keep their own punctuation.
import { chromium } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8731/a/';
const b = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const page = await b.newPage({ viewport: { width: 390, height: 900 } });
let fails = 0; const check = (ok, m) => { console.log((ok ? 'PASS ' : 'FAIL ') + m); if (!ok) fails++; };
const statements = await (await fetch(BASE.replace('/a/', '/data/statements.json'))).json();
const members = await (await fetch(BASE.replace('/a/', '/data/members.json'))).json();
const st = statements.find((x) => x.event.kind === 'issue' && x.member && x.quote && /[.?!]$/.test(x.quote));
const speaker = members.find((m) => m.id === st.member);
const other = members.find((m) => m.current && m.id !== st.member && m.chamber === 'senate');
const open = async (who) => {
  await page.goto('about:blank');
  await page.goto(BASE + '#s=' + speaker.state + '&i=' + encodeURIComponent(st.issue) + '&t=' + encodeURIComponent(st.id + '~' + who + '~a'));
  await page.waitForSelector('#app .pagehead', { timeout: 15000 }); await page.waitForTimeout(800);
  return page.locator('aside.shared').innerText().catch(() => '');
};
const forged = await open(other.id);
check(!forged.includes(other.last), 'forged link does not put ' + st.id + ' in ' + other.name + "'s mouth");
const real = await open(st.member);
check(real.includes(speaker.last) && real.includes('"' + st.quote + '"'), 'real link quotes ' + speaker.name + ' with the quote punctuation intact');
const j = statements.find((x) => x.joint && x.member && x.event.kind === 'issue');
const js = members.find((m) => m.id === j.member);
await page.goto('about:blank');
await page.goto(BASE + '#s=' + js.state + '&i=' + encodeURIComponent(j.issue) + '&t=' + encodeURIComponent(j.id + '~' + j.member + '~a'));
await page.waitForSelector('#app .pagehead', { timeout: 15000 }); await page.waitForTimeout(800);
const jt = await page.locator('aside.shared').innerText().catch(() => '');
// Statements said between votes sit in a closed section; open it as a reader would.
await page.locator('details.between summary').click().catch(() => {});
const card = await page.locator('[data-st="' + j.id + '"]').first().innerText().catch(() => '');
check(/Joint letter or statement/.test(card), 'joint statement card is labelled joint (' + j.id + ')');
check(!j.quote || /in a joint letter or statement/.test(jt), 'share sentence for a joint quote says so');
await b.close(); console.log(fails ? fails + ' failed' : 'ALL PASSED'); process.exit(fails ? 1 : 0);
