# Collecting statements (weekly)

How to add what members of Congress say, so the page can show it next to how they voted. A scheduled agent can follow this as written. Field shapes are in SPEC.md; past judgment calls are in `statements-notes.md`.

## Rules (never bend these)

1. **Only what a page you opened says.** Every entry comes from a page you fetched and saved. If the page doesn't state it, it doesn't go in.
2. **Exact quotes only.** Copy the words from the saved text, keeping the page's own apostrophes and quote marks. Keep it short: one sentence or a clause. Leave the quote out if you can't copy it exactly.
3. **No inference.**
   - Never guess how someone voted, why they missed a vote, or what their silence means.
   - A summary that says "voted yes" must match the recorded vote in `site/data/votes-*.json`.
4. **Types:**
   - `said`: they stated a position or explained a vote.
   - `declined`: a source says they refused to answer when asked.
   - `undecided`: publicly uncommitted before a vote. Not answering yet is not a refusal.
   - `abstained`: chose not to vote.
5. **Both sides.**
   - Every issue and every vote needs statements from both parties, and from crossover voters where there are any.
   - Look first in the states readers test: MA, GA, TX, NH, MI, IL.
   - If one side is thin after a real search, say so in the notes. Don't pad.
6. **Plain, neutral summaries.**
   - Say what they did or said, and when ("Before the vote", "On Nov. 12").
   - No loaded verbs like "slammed" or "blasted".
   - No em-dashes anywhere.
7. **Members** are bioguide ids from `site/data/members.json`. For someone not in that file, such as a senator-elect, use `member: null` plus `name`.
8. **Paywalled or blocked pages:** try a syndicated copy (Yahoo, AOL, MSN, local TV), an official .senate.gov or .house.gov release, or a Wayback copy. If none works, skip it.

## Entry kinds

- **Roll call:**
  - `event: { kind: "roll", voteId, title, date }`.
  - `issue` is the vote's `issue`, unless `site/data/overrides.json` gives an `alsoIssues` for the bill.
  - `timing` is before / after / day-of / unknown.
- **Between votes:**
  - `event: { kind: "issue", title: "<short topic>", date: <day said> }`.
  - `issue` is a name from `site/data/issues.json`.
  - `saidDate` equals the event date.
  - `timing: "n/a"`.
  - Reuse an existing title for the same topic, for example "ICE and immigration enforcement" or "The Iran war".
- **Other events** (for example, the leader election): `kind: "other"`, `issue: "Congress"`.
- **`saidDate`:** the day the remark was made, only when the source gives it:
  - a release or post's own date;
  - a named day in a dated story ("on Tuesday");
  - "after the vote" in a story published that day.

  Otherwise use null. A story's publication date is not the day of the remark.
- **Ids:**
  - Roll call: `<voteId>-<lastname>`.
  - Between votes: `iss-<topic-slug>-<lastname>-<yyyymmdd>`.
  - Leader election: `ldr26-<lastname>`.

## Weekly steps

1. **Window.** Cover statements made since the last run. Check the newest `saidDate` among `kind: "issue"` entries, and every vote date in `site/data/meta.json` newer than the last run.
2. **Pick targets.**
   - Issues: Immigration, Health, International Affairs, Economics and Public Finance, Armed Forces and National Security, and Crime and Law Enforcement, plus any issue with a close or high-profile vote that week.
   - Votes: anything close, any crossovers, and missed votes on big bills.
3. **Find sources** with web search. Search per issue and per state, for example "Ossoff ICE statement November 2026".
   - Good: member press releases, Congressional Record floor remarks, Roll Call, AP, local papers and TV, and The Hill via Yahoo or AOL.
   - For dodges, search "declined to say", "would not say", "no comment" plus the topic.
4. **Save every page before using it:**
   ```
   bun scripts/save-source.ts '<url>'
   ```
   This writes `.cache/statements-src/<sha1(url)>.txt` and `.html` (gitignored) and appends to `index.tsv`. Open the `.txt` and confirm it holds the article, not a bot wall or a paywall stub. The entry's `source.url` must be exactly the URL you saved.
5. **Write entries.** For each one:
   - copy the quote straight from the `.txt`;
   - for roll calls, look up the member's recorded vote (the `pos` string in the votes file, indexed by `members`);
   - write the summary in plain words, saying when it was said;
   - check that no em-dash crept in.
6. **Balance pass.** Count entries per issue and party, and per vote and party. Fill gaps, or note them in `statements-notes.md`.
7. **Run the checks** until both pass:
   ```
   bun scripts/check-statements.ts
   bun scripts/check-data.ts
   ```
   They check:
   - unique ids;
   - member ids exist;
   - voteIds and dates match the vote files;
   - `issue` is a valid issues.json name;
   - `saidDate` and `timing` are consistent;
   - every quote appears word for word in its cached source text;
   - there are no em-dashes.
8. **Publish the data.**
   - Copy `data/statements.json` to `site/data/statements.json`.
   - Append a dated section to `data/statements-notes.md`: what was added, sources that were blocked, judgment calls, and any thin side.
9. **Leave a short summary for Shakur.** Include counts by issue and party, new `declined` entries, and anything ambiguous.
