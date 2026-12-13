// Every vote's Record and Share line also carries a Subscribe link to the newsletter (Shakur, 2026-12-13).
import { launchChromium } from './browser.mjs';

const BASE = process.env.BASE || 'http://localhost:8731/a/';
const SUB = 'https://onthestand.substack.com/subscribe';
const browser = await launchChromium();
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + msg); if (!ok) failures++; };

async function everyVote(hash, label) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  try {
    await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
    await page.goto(BASE + hash);
    await page.waitForSelector('.result');
    // Load every bill and open every folded vote, so the check covers all of them, not just the first cards.
    while (await page.locator('[data-act="more-bills"]').count()) {
      await page.locator('[data-act="more-bills"]').first().dispatchEvent('click');
      await page.waitForTimeout(200);
    }
    for (let i = 0; i < 3; i++) {
      await page.$$eval('details:not([open])', (ds) => ds.forEach((d) => { d.open = true; }));
      await page.waitForTimeout(300);
    }
    const blocks = await page.$$eval('.vote', (els) => els.map((e) => !!e.querySelector(':scope > .result .sublink, :scope > .choice')));
    check(blocks.length > 10 && blocks.every(Boolean), `${label}: all ${blocks.length} votes on the page offer Subscribe (or are candidate elections)`);
    const lines = await page.$$eval('.result', (els) => els.map((e) => {
      const a = [...e.querySelectorAll('a')].find((x) => x.textContent.trim() === 'Subscribe');
      return a ? { href: a.href, target: a.target, rel: a.rel, label: a.getAttribute('aria-label') } : null;
    }));
    check(lines.length > 10, `${label}: found ${lines.length} vote lines`);
    check(lines.every(Boolean), `${label}: every vote line has Subscribe (${lines.filter(Boolean).length} of ${lines.length})`);
    check(lines.every((l) => l && l.href === SUB && l.target === '_blank' && /noopener/.test(l.rel)),
      `${label}: Subscribe opens ${SUB} in a new tab`);
    check(lines.every((l) => l && /newsletter/i.test(l.label || '')), `${label}: screen readers hear it's the newsletter`);
    // On a phone the first one must stay on screen, not push the line sideways.
    const box = await page.locator('.result a.sublink').first().boundingBox();
    check(box && box.x >= 0 && box.x + box.width <= 390, `${label}: Subscribe fits a 390px screen`);
  } finally { await page.close(); }
}

try {
  await everyVote('#s=OH&d=3&i=Labor+and+Employment', 'your members');
  await everyVote('#v=all&i=Labor+and+Employment', 'everyone');
} finally { await browser.close(); }
if (failures) process.exit(1);
