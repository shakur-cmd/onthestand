# Where They Stand: spec

## What Shakur wants (his words, 2026-12-02)

"Something like you put in an issue you care about and it shows how they voted. It would be nice if you could quickly share what you think about a vote as well. It should also look at what they say or refuse to say."

Context: a video where voters were angry that senators wouldn't say how they voted (Warren declined to say) or abstained (Ossoff) in the Senate Democratic leader vote, which was a secret caucus ballot, so no vote tracker shows it.

So the three jobs, in order:

1. **Pick an issue → see how my members voted.** Fast. Plain language. Your two senators and your House member first, then everyone.
2. **Say what I think about a vote, quickly.** One tap: agree / disagree with how each member voted, or my own yea/nay. Then a share link or text that says it plainly.
3. **What they say or refuse to say.** Three kinds of evidence, never blended:
   - **Recorded:** yea, nay, present, *not voting* (missed votes are a form of dodge; show them, don't hide them).
   - **Said:** public statements on that vote or issue, quoted, with a source link and date.
   - **Dodged:** declined to say, abstained, refused a questionnaire. Each with a source link.

## Alternatives we must beat (for these three jobs, not in general)

Capitol Lens (iOS, 34 policy areas), MyRepTracker (web, AI issue tags), GovTrack.us, Congress.gov, How Congress Votes, Causes (ex-Countable; yea/nay on bills), IssueVoter, Vote Smart (Political Courage Test, tracks refusals), OpenSecrets (money). The bar: someone with Shakur's question would pick ours over these for jobs 1-3.

## Hard rules

- **Nothing made up.** Every vote comes from the data files. Every statement and every dodge has a real source URL that was opened and says what we claim. No placeholder people, quotes or numbers on the live page. If a section has little data, say so honestly ("we've only collected statements for N votes so far").
- **Static site.** Plain HTML/CSS/JS, no framework, no build step for the page itself. Loads `site/data/*.json`. Must work on a phone (390px) and desktop. The optional public tally loads after the page and does not block the local ask flow.
- **Reactions stay on the device** (localStorage) and are shared by the user via Web Share API / copy text / a URL that encodes their take. No accounts. Wrap storage in try/catch. After marking an ask sent, a voter can opt in to a public count. The tally receives only the question record, member, question type, date, state and House district if applicable, never the message. A voter can also submit a reply and optional link for review. Only approved replies appear, and a missing reply proves nothing.
- **Forwarding a reply is optional.** Anywhere we show the forwarding address, say that forwarding joins the On the Stand newsletter (unsubscribe anytime) and only the office's answer is published. Keep the forwarded email text and sender details private until review, with no automatic expiry. After approval or rejection, keep a private record of the office's reply with recognizable personal details and the constituent's own message removed. Never publish the constituent's name, address, phone, email or quoted message. Keep the forwarder's email separately for import into Substack.
- **Nonpartisan presentation.** The tool reports; it doesn't editorialize.
- Plain language: "Voted yes", not "Yea on the Cloture Motion". Explain procedure votes (cloture, motion to proceed, amendment) in a few words.
- Data date shown on the page ("votes through 2026-11-20, source Voteview").
- No em-dashes in copy.

## Data contract (`site/data/`, produced by `scripts/build-data.ts`)

- `members.json`: `[{ id (bioguide), icpsr, name, first, last, party: "D"|"R"|"I", state (2-letter), district (number|null; 0 = at-large), chamber: "senate"|"house", url?, phone? }]` current members.
- `votes-senate.json`, `votes-house.json`: `{ members: [bioguide, ...], votes: [{ id: "s119-937" | "h119-687", chamber, congress, roll, date, question, result, desc, bill: "HR4464"|null, billTitle|null, issue: string, kind: "passage"|"amendment"|"cloture"|"procedural"|"nomination"|"other", yea, nay, pos: string }] }` where `pos` has one character per entry in `members`: `Y` yes, `N` no, `P` present, `-` not voting, `.` not in office for this vote.
- `issues.json`: `[{ name, count }]` sorted by count. Issue = Congress.gov policy area for the bill (from govinfo BILLSTATUS), "Nominations" for PN votes, else "Other".
- `statements.json`: `[{ id, member (bioguide or null + name for non-members), event: { kind: "roll"|"other", voteId?, title, date }, type: "said"|"declined"|"abstained"|"voted-secret", summary, quote?, source: { url, outlet, date } }]`. Hand-collected, every entry sourced.
- `meta.json`: `{ generated, votesThrough: { senate, house }, sources: [...] }`.

## Sources (no API key needed)

- Voteview: `https://voteview.com/static/data/out/{rollcalls,votes,members}/{S,H}119_{rollcalls,votes,members}.csv`. Cast codes: 1-3 yes, 4-6 no, 7-8 present, 9 not voting, 0 not in office.
- govinfo BILLSTATUS: `https://www.govinfo.gov/bulkdata/BILLSTATUS/119/{type}/BILLSTATUS-119{type}{number}.xml` → `<policyArea><name>`, `<title>`.
- Members: `https://unitedstates.github.io/congress-legislators/legislators-current.json`.
