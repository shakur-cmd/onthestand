# On the Stand: design brief (2026-12-02)

Goal: "a little easier to use", plus one new core action, **Ask them why**.
Method: drove the live app (`/a/`) as a first-time phone visitor (390x844, ZIP 30303, Immigration) and measured it, then studied 8 reference sites. Screenshots are in `versions/design-study/` (file names below). Status: awaiting verification, nobody else has checked this.

## 1. The 8 biggest friction points today

1. **The first vote is 2.3 screens down.** On Immigration the first "Voted no" row starts at 1,949 px. Above it: title, toggle, totals table, missed-vote note, a 60-word coverage paragraph, and a "Said between votes" block. `app-04a-results-top`, `app-04b-results-s2`
2. **One issue is 14 screens long.** 11,752 px, 1,920 words, 174 tappable things. The second bill starts at 4,972 px (screen 6). Opening "28 more votes" makes it 21.6 screens and 313 controls. `app-07-more-open`
3. **No primary action.** 106 Agree/Disagree buttons are visible (on every member row and every quote), plus 24 "How would you have voted" buttons, 48 links and "Call" links. Nothing says "do this next". `app-04c-results-s3`
4. **Other people's quotes bury my members.** My two senators' votes take 2 lines; Murkowski, Bennet and Thune then take a full screen of blue boxes before my House member appears. Statements are 550 words of the page. `app-04d-results-s4`
5. **The issue picker is a wall of pills.** 33 chips, each with a plain name, an official name in 11.5 px type and a count, in a ragged wrap. Immigration sits at 891 px, below the fold, under a 40-word news card. `app-03-issue-chips`
6. **The first screen asks two questions and explains too early.** "Where do you live?" and "And which issue?" both show (3.5 screens, 461 words). ZIP "or" State, with a 3-line Census caveat before I have typed anything. `app-01-landing`
7. **Caveats everywhere.** 14 hint paragraphs (216 words) on the results page, such as "Order: your members first, then members who broke with their party on this vote, then others." Honest, but it reads like fine print on every card.
8. **Small type, many sizes, boxes in boxes.** 12 font sizes. On results, 472 text elements are 13 or 14 px and only 23 are 16 px. More than half the text is grey. Grey page, white card, grey summary box, blue quote boxes, pills, a dark bar: 6 background colors. `app-05-after-react`

Also seen: after a ZIP is entered the page reflows with no confirmation; the "Your members / Everyone" toggle appears twice; the sticky "Share my take" bar covers content. What already works: ZIP 30303 resolves in one step with no button, and plain words like "Voted no".

## 2. What the well-designed sites do

| Site | Technique that makes it easy | Use it? |
|---|---|---|
| **5 Calls** `ref-5calls-home`, `ref-5calls-located` | Once set, location collapses to one word ("Atlanta") with a small "Change location". | Yes: members collapse to one line. |
| | Issues are plain full-width rows with a search box. No counts, no second name. | Yes: replaces the chips. |
| **Resistbot** `ref-resistbot-home`, `ref-resistbot-scrolled` | One promise with a time in it ("in minutes") and one filled button. | Yes: for the home screen and Ask them why. |
| | Shows the real message you will send before you commit. | Yes: show the exact question before Send. |
| **GOV.UK** `ref-govuk-postcode`, `ref-govuk-result` | One question per page: label, example ("For example SW1A 2AA"), one green button. | Yes: screen 1 is exactly this. |
| | The result is one sentence with the answer in bold, then one button. "Search for a different postcode" is a plain link. | Yes: caveats move behind links. |
| **NYT results** `ref-nyt-wayback` (Wayback copy; the live page blocks bots, and the Washington Post page could not be loaded at all) | The headline is the answer ("Trump Wins"), then two big numbers and one bar. Detail comes after. | Yes: each bill leads with how my members voted, in large words. No red/blue. |
| **The Pudding** `ref-pudding-home`, `ref-pudding-story` | One idea per screen; you advance on purpose. | Partly: one bill per card, about one screen tall. No scroll effects (static, fast). |
| **Stripe** `ref-stripe-home` | One filled button, one outlined button. Never two filled. | Yes: one filled button per screen. |
| **Linear** `ref-linear-home` | 3 type sizes, 2 text colors, no boxes; space does the grouping. | Yes: this is the type and color rule below. |
| **Apple** `ref-apple-iphone` | Each card is a title, one line, two buttons. | Yes: the bill card shape. |

## 3. The redesign

### The flow: 3 states, one primary action each

**State 1. Where you live.** Primary action: **Show my members**.
- Wordmark, one line ("See how your members of Congress voted. Ask them why."), one ZIP field with "For example 30303", one filled button.
- "No ZIP? Pick your state" is a plain link that swaps in the state list. Nothing else on the screen.
- Cut: the issue list from this screen, the Census caveat (show it only when a ZIP spans two districts), the "or" divider.
- A shared link skips straight to State 3.

**State 2. Pick an issue.** Primary action: **tap one row**.
- Top: one line, "Ossoff, Warnock, Williams. Georgia 5. Change". No Call links here.
- A search box, then the 8 biggest issues as full-width rows, plain name only. "All 33 issues" opens the rest. The news item is the first row, title only.
- Cut: vote counts, official policy-area names (move the official name to small type on State 3), the footnote about numbers.

**State 3. Your members' record.** Primary action: **Ask them why** (one per bill card).
- Header: issue name, one line ("16 bills, 54 votes, newest Jun 16, 2026"), and "Change issue".
- Then bill cards start at once. The first vote must be on the first screen. Each card:
  1. Bill title (20 px), and the first sentence of the CRS summary. "More" opens the rest and the Congress.gov link.
  2. One row per member: name, then the vote in large bold words ("Voted no", "Missed this vote"). Result line under it: "Passed 52 to 47, Jun 5, 2026".
  3. **Ask them why**: one filled button. If all my members voted the same, it asks all of them; otherwise it sits on each row.
  4. Quiet text links: "Agree", "Disagree", "What they said (8)", "28 more votes on this bill".
- **Ask them why** opens a bottom sheet: the exact question, editable ("Sen. Ossoff, why did you vote no on the Secure America Act?"), one **Send** button, and one line on what happens next ("We publish the answer, or that there was no answer, on this vote").
- After sending, the button becomes a status line that only ever shows real data: "Asked Dec 2. No answer yet." or the answer, quoted, with its date and source.
- Three kinds of evidence stay apart, as three labels on the card: **Voted**, **Said**, **Did not answer**.

### Collapse (still there, one tap away)
- Quotes: only my own members' quotes show open. Everyone else's sit under "What others said (8)".
- "Said between votes": moves below the bill cards, closed.
- Totals table (Yes / No / Missed per member): one line under the header, such as "Williams missed 2 of 17", shown only when a member has missed votes (none of these three has on Immigration). Full table behind "Totals".
- "Everyone" view: one link at the bottom of State 3. Remove the toggle at the top.
- Coverage and method notes: one line, "Statements found for 2 of 54 votes", linking to a "How this works" section in the footer. That section holds every caveat, in full. Nothing honest is deleted, it is moved.
- Share: appears after the first Agree, Disagree or Ask, as a text link on that card. No sticky bar.

### Cut
- Agree/Disagree on other members' quotes (106 buttons become about 2 per card).
- "How would you have voted?" as its own block. Agree/Disagree already says it.
- "Order:" explanations, "Purpose, as written", the repeated header and tagline on State 3, Call links (fold into the Ask sheet as "or call the office").
- Nested boxes and tinted backgrounds.

### Type scale: 4 sizes, 2 weights
| Use | Size | Weight |
|---|---|---|
| Screen title, and the vote word ("Voted no") | 28 px | 700 |
| Bill title, button text | 20 px | 700 |
| Body, member names, inputs | 17 px | 400 |
| Sources, dates, party tags | 14 px | 400 |

Nothing under 14 px. Line height 1.4. One typeface for text; the serif stays for the wordmark only. Buttons and rows at least 48 px tall.

### Color: ink, one grey, white, one accent
- White page. Ink `#16202c` for text and for the one filled button. One grey for 14 px text only. Hairline rules and space separate cards; no card backgrounds.
- **No red or blue anywhere**, and party tags stay grey text. Yes and No use the same ink, told apart by the word and a filled or hollow dot, so the page never signals that a vote was good or bad.
- One accent, amber (already used for the news card), reserved for one meaning: **no answer** (missed, declined, question unanswered). The only color on the page marks the silence.

### Hard rules kept
Nothing made up (statuses and counts come only from data; no sample answers, no "1,204 people asked"). Nonpartisan (no party colors, no good/bad colors, the question text is neutral). Phone first at 390 px, static HTML/CSS/JS. No em-dashes. Data date stays in the footer. Each quote keeps its source and date.

### Open questions for Shakur
1. **Ask them why needs a way to send and a place to keep answers.** SPEC says no server and no accounts. Which rule bends?
2. Is cutting Agree/Disagree on other members' quotes fine? It removes most of the button noise, but those reactions can no longer go in a shared take.

### How to check the redesign (same measures as above)
First vote within 844 px (now 1,949). One issue under 6 screens with cards closed (now 13.9). Under 40 tappable things on State 3 (now 174). At most 4 font sizes (now 12). Three taps from ZIP to a sent question.
