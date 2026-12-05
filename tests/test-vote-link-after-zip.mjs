// A newsletter link to one vote (at=) must still land on that vote after a new reader types their ZIP.
// Before the fix, setting where you live dropped at= and left the reader at the top of the issue page.
import { launchChromium } from './browser.mjs';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const browser = await launchChromium();
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) failures++; };

async function landsOnVote(hash, pick, label) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  try {
    await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
    await page.goto(BASE + hash);
    await pick(page);
    const id = '#vote-' + /at=([sh]\d+-\d+)/.exec(hash)[1];
    const el = page.locator(id);
    await el.waitFor({ state: 'attached', timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(800);
    const top = (await el.count()) ? await el.evaluate((e) => e.getBoundingClientRect().top) : null;
    check(top !== null && top > -2 && top < 400, `${label}: lands on the vote (top ${top})`);
  } finally { await page.close(); }
}

// The ZIP box paints before the data and redraws once it arrives, so wait for the map first.
const zip = (z) => async (page) => {
  await page.waitForSelector('.map .tile');
  await page.waitForLoadState('networkidle');
  await page.fill('#zip', z);
  await page.locator('[data-act="zip-go"]').dispatchEvent('click');
};
try {
  // One-district ZIP (Bangor, ME-2) on an older, procedural vote deep in the issue.
  await landsOnVote('#i=Government+Operations+and+Politics&at=h119-658', zip('04401'), 'ZIP with one district');
  // A Senate vote that is not the newest in its issue.
  await landsOnVote('#i=Congress&at=s119-912', zip('10001'), 'Senate vote after ZIP');
  // ZIP split across districts: the reader picks one, and still lands on the vote.
  // 02139 overlaps MA-7 and MA-5.
  await landsOnVote('#i=International+Affairs&at=h119-530', async (page) => {
    await zip('02139')(page);
    await page.waitForFunction(() => document.querySelectorAll('.dtile').length === 2);
    await page.locator('.dtile').first().dispatchEvent('click');
  }, 'split ZIP, then pick a district');
  // A shared link that already names a place: claiming it as home is not leaving the vote.
  await landsOnVote('#s=ME&d=2&i=Government+Operations+and+Politics&at=h119-658', async (page) => {
    await page.waitForLoadState('networkidle');
    await page.locator('[data-act="claim-loc"]').first().dispatchEvent('click');
  }, 'I live here on a link with a place');
} finally { await browser.close(); }
if (failures) process.exit(1);
