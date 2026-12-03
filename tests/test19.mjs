import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { stubNewsletter } from './stub-newsletter.mjs';

const publication = 'https://onthestand.substack.com';
const endpoint = 'https://formal-salamander-546.convex.site/posts';
const title = 'Questions & answers';
const post = { title, url: publication + '/p/questions', date: '2026-12-03T18:00:00.000Z', subtitle: 'What did Congress do?' };
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || process.env.HOME + '/Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell' });
let failures = 0;

try {
  for (const [name, status, posts, colorScheme, width] of [
    ['populated', 200, [post], 'light', 360],
    ['populated', 200, [post], 'dark', 1280],
    ['empty', 200, [], 'dark', 360],
    ['failed', 502, [], 'light', 360],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 780 }, colorScheme, reducedMotion: 'reduce' });
    page.setDefaultTimeout(4000);
    try {
      await page.route('https://cdn.jsdelivr.net/**', route => route.abort());
      await stubNewsletter(page, { status, posts });
      const response = page.waitForResponse(endpoint, { timeout: 5000 });
      response.catch(() => {});
      await page.goto((process.env.BASE || 'http://127.0.0.1:8731/a/') + '#p=news');
      const titleHeading = page.getByRole('heading', { name: 'From the newsletter' });
      await titleHeading.waitFor();
      const section = page.getByRole('region', { name: 'From the newsletter' });
      await section.locator('iframe[title="Subscribe to On the Stand"]').waitFor();
      assert.match(await section.locator('iframe').getAttribute('src'), /^https:\/\/onthestand\.substack\.com\/embed(\?v=\d+)?$/);
      assert.equal(await section.locator('iframe').getAttribute('loading'), 'lazy');
      assert.equal(await section.getByRole('link', { name: 'All posts' }).getAttribute('href'), publication + '/archive');
      await page.getByRole('button', { name: /senate democratic leader/i }).first().waitFor();
      assert.equal((await response).status(), status);
      if (posts.length) {
        await section.getByRole('heading', { name: title }).waitFor();
        await section.getByText(post.subtitle).waitFor();
        await section.getByText('Dec 3, 2026').waitFor();
        const read = section.getByRole('link', { name: 'Read on Substack' });
        assert.equal(await read.getAttribute('href'), post.url);
        assert.equal(await read.getAttribute('target'), '_blank');
      } else {
        assert.equal(await section.locator('ul').isHidden(), true);
        assert.equal(await section.getByRole('list').count(), 0);
        assert.equal(await section.getByRole('link', { name: 'Read on Substack' }).count(), 0);
      }
      const frame = await section.locator('iframe').boundingBox();
      assert.ok(frame.x >= 0 && frame.x + frame.width <= width, `subscribe box fits ${width}px viewport`);
      assert.equal(frame.height, 320);
      console.log(`PASS newsletter ${name} (${colorScheme}, ${width}px)`);
    } catch (error) {
      failures++;
      console.error(`FAIL newsletter ${name}: ${error.message}`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }

assert.equal(failures, 0);
