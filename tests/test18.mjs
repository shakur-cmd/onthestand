import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.BASE || 'http://127.0.0.1:8731/a/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
const failures = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.addInitScript(() => {
    localStorage.setItem('wts-a-loc', JSON.stringify({ s: 'MA', d: 7 }));
    localStorage.setItem('wts-a-asked', JSON.stringify({
      'h119-371~P000617': { tone: 'disagree', date: '2026-12-01', i: 'Health' },
    }));
  });
  // Keep subscriptions off the live database while exercising the real tally UI.
  await page.route('**/a/tally.js', async route => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(/^\s*script\.integrity = .*$/m, '') });
  });
  await page.route('https://cdn.jsdelivr.net/**', route => route.fulfill({
    contentType: 'application/javascript',
    headers: { 'access-control-allow-origin': '*' },
    body: 'window.convex = { ConvexClient: class { onUpdate(n, a, cb) { cb({ n: 0, answers: [] }); return () => {}; } } };',
  }));
  await page.goto(base + '#s=MA&d=7');
  const reply = page.locator('.myasks .tally-answer').first();
  await reply.getByText('Did they answer you? Share it').click({ timeout: 8000 });
  assert.ok(await reply.locator('textarea').isVisible(), 'the paste form opened');

  async function checkNotice(area, name) {
    try {
      const link = area.getByRole('link', { name: 'replies@onthestand.org', exact: true });
      assert.ok(await link.isVisible(), 'the forwarding address is visible');
      assert.equal(await link.getAttribute('href'), 'mailto:replies@onthestand.org');
      const notice = await link.locator('..').innerText();
      assert.match(notice, /Got it by email\? Forward it to replies@onthestand\.org\./);
      assert.match(notice, /Forwarding adds you to the On the Stand newsletter \(unsubscribe anytime\)\./);
      assert.match(notice, /Only the office's answer is published\./);
      console.log('PASS ' + name);
    } catch (error) {
      failures.push(error.message);
      console.error('FAIL ' + name + ': ' + error.message);
    }
  }

  await checkNotice(reply, 'reply form notice');
  await page.getByRole('link', { name: 'How', exact: true }).click({ timeout: 8000 });
  await page.getByRole('heading', { name: 'Telling your members' }).waitFor({ timeout: 8000 });
  await checkNotice(page.locator('#app'), 'How page notice');
} finally {
  await browser.close();
}
process.exitCode = failures.length ? 1 : 0;
