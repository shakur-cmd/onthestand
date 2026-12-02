# On the Stand: visual redesign brief (2026-12-02)

Shakur's ask: make the site beautiful enough to be proud of before it gets its own domain. The bar is Awwwards-level art direction, judged by a jury that did not build it. The site already works and has been reviewed hard for accuracy, so this round is about **look and feel**, not features.

## What the site is

On the Stand shows how your members of Congress voted on the issues you care about, what they said or refused to say, and lets you tell them what you think. Type a ZIP, pick an issue, see each member's vote ("Voted no"), agree or disagree, send them a message, share your take. Read `SPEC.md` (the three jobs and hard rules) and `versions/design-brief.md` (the usability redesign that produced today's layout).

Audience: ordinary voters, on a phone, often arriving from a shared link after seeing a news story. Many are angry or suspicious. The page must feel trustworthy and fair to someone on either side.

## What's wrong now (see `~/scratch/onthestand-design/before/`)

It is clean and usable but anonymous: it reads like a government form. Mist background, teal buttons, a grid of identical grey state boxes, small grey text, and on desktop a 760 px column floating in empty space. Nothing about it says "Congress", "the record" or "on the stand". Nobody would screenshot it and send it to a friend.

## The bar

- **Beauty 9/10**: art direction, type, color, composition, light. Something people screenshot.
- **Innovation 8/10**: one memorable idea specific to this subject, not a template.
- **Story 8/10**: the beauty makes the record clearer and more trustworthy, never hides it or slows it down.
- A phone version (390 px) as considered as desktop (1440 px). Desktop must use its width on purpose.

## Hard rules (unchanged, non-negotiable)

- **Nonpartisan.** No red or blue, no party colors, no color that says a vote was good or bad. Yes and No are told apart by the word and a mark, in the same ink.
- **Amber (or your one accent) means "no answer"**: a missed vote, a refusal, an unanswered question. The only signal color marks silence. You may pick a different accent hue, but keep that single meaning.
- **Nothing made up.** No invented numbers, quotes, people, testimonials or claims. Any visual made from data must use the real data files in `site/data/`. Copy edits only for clarity; never add a fact.
- **Static site.** Plain HTML/CSS/JS, no framework, no build step, no runtime calls to other sites. Fonts self-hosted as woff2 under the SIL Open Font License, with the license file beside them, total font weight under 300 KB.
- **Accessible.** Text contrast AA or better in light and dark mode, body text 16 px or more on phone, tap targets 44 px or more, visible keyboard focus, `prefers-reduced-motion` respected.
- **Motion:** at most one orchestrated moment plus motion that answers a tap. No fade-up-on-scroll on every section.
- **No em-dashes** in copy.
- **Behavior stays.** Every `id`, `data-act`, and class the tests use must keep working (grep `tests/*.mjs` before renaming anything). Prefer CSS and small markup changes in templates over logic changes in `app.js`. The share card is drawn on a canvas in `app.js`; restyle it to match if you change the palette.

## Avoid the generated-design defaults

Cream background with a serif display and terracotta accent; near-black with one acid accent; broadsheet hairlines and dense newspaper columns as costume; identical rounded cards with soft grey shadows; ALL-CAPS tracked eyebrow labels; "A · B · C" meta strings; monospace data labels; arrows appended to links; numbered 01/02/03 markers on things that are not a sequence; one word in a headline set in italic or color.

## The subject's own world (where distinctive choices should come from)

The roll call itself: names called in order, each answering yea or nay; the tally clerk's sheet; the lit vote board in the House chamber (names in columns, each with a mark); the Congressional Record as a typeset document; a witness on the stand, sworn, answering on the record; the silence of someone who will not answer. The map of states. The ballot. Pick what serves the story and make it yours.

## Where to work

Copy `site/a/` to your own folder `site/<your-id>/` and work only there. The data lives at `site/data/` and loads by relative path, so your copy works as is. A static server is already running: `http://localhost:8731/<your-id>/`. Do not run another server, do not commit, do not deploy, do not touch `site/a/`.

Screens that matter most, in order: the issue page with your members' votes (`#s=GA&d=5&i=Immigration` after setting ZIP 30303), the home page (ZIP box and state map), the home page once located, My members, Issues, News, How, the agree/disagree message panel, and the share sheet and share card.

Check your work by looking at it. `bun ~/scratch/onthestand-design/capture.mjs <out-dir>` with `BASE=http://localhost:8731/<your-id>/` saves those screens at phone and desktop, light and dark, plus a report of page errors and horizontal scroll. Look at every image, phone first. Fix what looks wrong. Remove one accessory before you finish.

## What to hand back

1. The direction in three sentences: the one memorable idea and why it belongs to this subject.
2. Palette (hex), type (families and roles, sizes), and what changed where.
3. Files you touched.
4. The weakest screen in your own honest view, and what you would do next.
