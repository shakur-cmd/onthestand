import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const base = process.env.BASE || 'http://localhost:8731/a/';
const e = 'x:senate-democratic-leader-election-secret-ballot';
const browser = await chromium.launch({ executablePath: process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let failures = 0;
const requests = [];
for (const blocked of [false, true]) {
  const p = await browser.newPage();
  await p.addInitScript(() => localStorage.setItem('wts-a-loc', JSON.stringify({ s: 'MA', d: 7 })));
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on('pageerror', err => errors.push(err.message));
  p.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  // The page pins the real bundle by hash, so the stand-in below only runs once that pin is taken off this copy.
  await p.route('**/a/tally.js', async route => {
    const real = await route.fetch();
    await route.fulfill({ response: real, body: (await real.text()).replace(/^\s*script\.integrity = .*$/m, '') });
  });
  await p.route('https://cdn.jsdelivr.net/**', route => blocked ? route.abort('aborted') : route.fulfill({ body: `
    window.subscriptions = new Map();
    window.convex = { ConvexClient: class {
      onUpdate(name, {e, m}, callback) {
        window.subscriptions.set(e + '~' + m, callback);
        callback({ n: 0, answers: [] });
        return () => window.subscriptions.delete(e + '~' + m);
      }
    }};
  `, contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.route('https://*.convex.site/tally/*', async route => {
    const headers = { 'access-control-allow-origin': new URL(base).origin, 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    requests.push(route.request().postDataJSON());
    await route.fulfill({ headers, json: { n: 14 } });
  });
  const check = async (name, fn) => {
    try { await fn(); console.log('PASS ' + name); }
    catch (err) { failures++; console.log('FAIL ' + name + ': ' + err.message.split('\n')[0]); }
  };
  await p.goto(base + '#s=MA&d=7&i=' + encodeURIComponent(e));
  const row = p.locator('.evmine .pcard', { hasText: 'Warren' });
  const consent = row.getByRole('button', { name: 'Add me to the public count' });
  await row.locator('[data-act=ask]').click();
  await check('no consent before sending', async () => assert.equal(await consent.count(), 0));
  await p.fill('#own', 'I live in Massachusetts and want to understand how this decision affects my community.');
  await p.locator('[data-act=sent]').click();
  await row.locator('.askedrow').waitFor();
  if (!blocked) {
    await check('consent appears after sending', () => consent.waitFor());
    await check('count posts only allowed fields', async () => {
      await consent.click();
      await row.getByText(/Counted/).waitFor();
      assert.deepEqual(requests[0], { e, m: 'W000817', tone: 'ballot', day: new Date().toLocaleDateString('en-CA').replaceAll('-', ''), state: 'MA' });
    });
    await check('count is shown and updates live', async () => {
      await row.getByText('14 people asked', { exact: true }).waitFor();
      await p.evaluate(key => window.subscriptions.get(key)({ n: 15, answers: [] }), e + '~W000817');
      await row.getByText('15 people asked', { exact: true }).waitFor();
    });
    await check('count cannot be added again after reload', async () => {
      assert.ok(requests[0]);
      await p.reload();
      await row.getByText('Counted.', { exact: true }).waitFor();
      assert.equal(await consent.count(), 0);
    });
    await check('answer posts and shows pending note', async () => {
      await row.getByText('Did they answer you? Share it').click();
      await row.getByLabel('Their reply').fill('A reply from the office.');
      await row.getByLabel('Link (optional)').fill('https://example.org/reply');
      await row.getByRole('button', { name: 'Submit for review' }).click();
      await row.getByText(/waiting for review/).waitFor();
      assert.deepEqual(requests[1], { e, m: 'W000817', text: 'A reply from the office.', link: 'https://example.org/reply' });
    });
    await check('approved reply renders with moderation note', async () => {
      await p.evaluate(key => window.subscriptions.get(key)({ n: 15, answers: [{ text: 'A public reply.', day: '20261202' }] }), e + '~W000817');
      await row.getByText('A public reply.').waitFor();
      await row.getByText('Shared by a constituent. We read every answer before it shows.').waitFor();
    });
  } else {
    await check('blocked Convex leaves local ask working without tally or errors', async () => {
      await p.waitForLoadState('networkidle');
      assert.equal(await consent.count(), 0);
      assert.equal(await row.getByText('Did they answer you? Share it').count(), 0);
      assert.deepEqual(errors, [], JSON.stringify(errors));
    });
  }
  await p.close();
}
// The real bundle from the CDN matches the pinned hash and starts a client (needs the network; reads only).
{
  const p = await browser.newPage();
  const errors = [];
  p.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await p.goto(base + '#s=MA&d=7&i=' + encodeURIComponent(e));
  const check = async (name, fn) => {
    try { await fn(); console.log('PASS ' + name); }
    catch (err) { failures++; console.log('FAIL ' + name + ': ' + err.message.split('\n')[0]); }
  };
  await check('the pinned CDN bundle passes its integrity check and loads', async () => {
    await p.waitForFunction(() => window.convex && window.convex.ConvexClient, null, { timeout: 15000 });
    assert.ok(await p.evaluate(() => /^sha384-/.test(document.querySelector('script[src*="convex@"]').integrity)));
    assert.deepEqual(errors.filter(t => /integrity/i.test(t)), []);
  });
  await p.close();
}
await browser.close();
process.exitCode = failures ? 1 : 0;
