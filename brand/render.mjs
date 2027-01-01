// Renders the Substack wordmark and one cover image per post in the site's own look
// (same fonts, purple field, dashed ballot edge and ovals as site/a/og.png).
// Covers are 3:2. Substack crops them differently per place (3:2 hero, about 2.3:1 on
// phone, about 1:1 thumbnails, 16:9 link previews), so the title sits centered inside
// the band every crop keeps (x 230..970, y 150..650); the post's subtitle is shown as text.
// Run from tests/ (where playwright is installed): bun ../brand/render.mjs
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
const root = new URL('..', import.meta.url).pathname;
// Inlined: a page set with setContent can't load file:// fonts.
const archivo = 'data:font/woff2;base64,' + readFileSync(root + 'site/a/fonts/archivo.woff2').toString('base64');
const head = `<meta charset="utf-8"><style>
@font-face { font-family: Archivo; font-weight: 400 800; font-stretch: 62% 100%; src: url(${archivo}) format('woff2'); }
* { margin: 0; box-sizing: border-box; }
body { font-family: Archivo, sans-serif; -webkit-font-smoothing: antialiased; }
.oval { display: inline-block; border-radius: 50%; }
</style>`;

const posts = [
  { slug: 'should-the-us-keep-the-renewable-fuel-minimum-that-supports-corn-ethanol', title: 'Should the U.S.<br>keep the renewable<br>fuel minimum that<br>supports corn<br>ethanol?', size: 88, sub: 'A week before the farm bill allowed summer sales of E15, the House rejected a bill to drop the overall minimum for renewable fuel.' },
  { slug: 'how-long-should-a-company-get-to-lease-a-national-park-building', title: 'How long should<br>a company get<br>to lease a national<br>park building?', size: 96, sub: 'The House passed a park lease bill in September with support from both parties. The Senate added leases of up to 99 years.' },
  { slug: 'who-should-set-gun-assault-sentences-in-dc', title: 'Who should set<br>gun assault<br>sentences in D.C.?', size: 108, sub: 'A House majority voted to add a five-year minimum and limit youth sentencing for some assaults in D.C. when the person was armed with a gun.' },
  { slug: 'would-your-members-change-anything-in-the-new-farm-bill', title: 'Would your<br>members change<br>anything in the<br>new farm bill?', size: 104, sub: 'The farm bill became law on December 23. It also allows summer sales of E15 gasoline and delays a SNAP cost rule for states.' },
  { slug: 'which-wildfire-survivors-should-get-tax-relief', title: 'Which wildfire<br>survivors should<br>get tax relief?', size: 108, sub: 'The Senate turned a Haiti trade bill into tax relief for two Texas Panhandle fires.' },
  { slug: 'does-your-representatives-office-check-its-own-staff', title: 'Does your<br>representative’s<br>office check its<br>own staff?', size: 96, sub: 'A majority of the House backed criminal background checks for new House staff.' },
  { slug: 'would-a-court-ruling-change-their-vote-on-the-citizenship-amendment', title: 'Would a court ruling<br>change their vote<br>on the citizenship<br>amendment?', size: 96, sub: 'The House fell short of the votes needed to put a citizenship requirement for federal elections in the Constitution.' },
  { slug: 'how-would-your-members-vote-on-military-bonuses-alone', title: 'How would<br>your members<br>vote on military<br>bonuses alone?', size: 108, sub: 'The House rejected the 2027 defense bill. The Senate stalled on taking it up.' },
  { slug: 'should-agents-need-a-court-order-to-read-americans-messages', title: 'Should agents<br>need a court order<br>to read Americans’<br>messages?', size: 96, sub: 'Congress passed a bill that would extend Section 702, a foreign surveillance law, if certain conditions are met.' },
  { slug: 'how-many-international-players-would-the-college-sports-bill-allow', title: 'How many<br>international players<br>would the college<br>sports bill allow?', size: 84, sub: 'Congress cleared a bill that would cap international athletes at 20 percent of each varsity roster.' },
  { slug: 'what-happens-on-march-19', title: 'What happens<br>on March 19?', sub: 'Congress finished two of its 12 yearly spending bills. It extended funding for most of the rest of the government through March 19, 2027.' },
  { slug: 'will-they-ask-to-see-the-epstein-files', title: 'Will they ask<br>to see the<br>Epstein files?', sub: 'Congress overrode a veto. Now any member can ask for the Epstein records unredacted.' },
  { slug: 'who-should-tell-congress-whats-happening-in-venezuela', title: 'Who should<br>tell Congress<br>what’s happening<br>in Venezuela?', size: 108, sub: 'On December 10, the Senate voted 46 to 50 against advancing a request for a human rights report on Venezuela.' },
  { slug: 'who-gets-the-last-word-on-a-first-contract', title: 'Who gets the<br>last word on a<br>first contract?', sub: 'One House bill paired deadlines to bargain with binding arbitration for first union contracts.' },
  { slug: 'what-about-the-stock-they-already-own', title: 'What about<br>the stock they<br>already own?', sub: 'The House passed a ban on members buying stock, 296 to 126. A stricter ban failed the same day.' },
  { slug: 'what-was-that-ukraine-vote-really-about', title: 'What was that<br>Ukraine vote<br>really about?', sub: 'On December 9, the Senate blocked a move to take up a bill to “authorize support for Ukraine.”' },
  { slug: 'how-far-should-the-inspectors-get', title: 'How far should<br>the inspectors<br>get to go?', sub: 'A Senate attempt to block a nuclear agreement with Saudi Arabia failed, 49 to 50.' },
  { slug: 'one-more', title: 'One<br>more.', sub: 'The House tied 212 to 212 on the Iran war. One more yes would have passed it.' },
  { slug: 'present', title: 'Not yes.<br>Not no.', sub: 'On a vote to set aside impeaching Trump, 47 House members picked the third button.' },
  { slug: 'its-law-now', title: 'It’s law<br>now.', sub: 'A big energy and building bill split Democrats and was signed Dec 3. Ask yours why.' },
  { slug: 'round-two-on-stocks', title: 'Round two<br>on stocks.', sub: 'The House is set to vote again on limiting its own stock trading. Ask where yours stand.' },
  { slug: 'same-question-three-votes', title: 'Same question,<br>three votes.', sub: 'Whether you’re for the war or against it, ask your senators why they voted the way they did.' },
  { slug: 'why-i-made-on-the-stand', title: 'Why I made<br>On the Stand.', sub: 'They work for you. You should be able to see what they did.' },
];

const cover = (p) => `<!doctype html>${head}<style>
body { width: 1200px; height: 800px; background: #3D1D5C; color: #fff; position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px; }
.edge { position: absolute; top: 0; left: 0; right: 0; height: 22px; background: repeating-linear-gradient(90deg, #EFE9F4 0 32px, transparent 32px 56px); background-position: 14px 0; }
.edge.b { top: auto; bottom: 0; }
.mark { display: flex; align-items: center; gap: 14px; font-weight: 800; font-stretch: 72%; font-size: 34px; }
.mark .oval { width: 48px; height: 25px; background: #FFB000; }
h1 { white-space: nowrap; text-align: center; font-weight: 800; font-stretch: 68%; font-size: 132px; line-height: .98; letter-spacing: -.005em; }
</style><body><div class="edge"></div><div class="edge b"></div>
<div class="mark"><span class="oval"></span>On the Stand</div>
<h1${p.size ? ` style="font-size: ${p.size}px"` : ''}>${p.title}</h1></body>`;

const wordmark = `<!doctype html>${head}<style>
html, body { background: transparent; }
body { width: 1344px; height: 256px; display: flex; align-items: center; justify-content: center; gap: 40px; color: #3D1D5C; font-weight: 800; font-stretch: 70%; font-size: 220px; line-height: 1; }
.oval { width: 180px; height: 96px; background: #3D1D5C; margin-top: 12px; }
</style><body>On the Stand</body>`;

const b = await chromium.launch({ executablePath: process.env.HEADLESS_SHELL });
const page = await b.newPage({ deviceScaleFactor: 2 });
for (const p of posts) {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.setContent(cover(p)); await page.evaluate(() => document.fonts.ready);
  if (!(await page.evaluate(() => document.fonts.check('800 40px Archivo')))) throw new Error('Archivo did not load');
  const out = await page.evaluate(() => { const r = document.querySelector('h1').getBoundingClientRect(); const m = document.querySelector('.mark').getBoundingClientRect(); return r.left < 230 || r.right > 970 || m.top < 150 || r.bottom > 650 ? JSON.stringify([r, m]) : ''; });
  if (out) throw new Error('outside the band every crop keeps: ' + p.slug + ' ' + out);
  await page.screenshot({ path: root + `brand/covers/${p.slug}.png` });
}
await page.setViewportSize({ width: 1344, height: 256 });
const wm = await b.newPage({ viewport: { width: 1344, height: 256 } });
await wm.setContent(wordmark); await wm.evaluate(() => document.fonts.ready);
await wm.screenshot({ path: root + 'brand/substack-wordmark.png', omitBackground: true });
await b.close();
console.log('ok');
