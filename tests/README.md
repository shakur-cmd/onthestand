# Tests

Playwright checks for version A (On the Stand). Serve the site first: `cd site && python3 -m http.server 8731`, then `cd tests && bun install && bun test.mjs` (and test2 to test9). test7 covers the Ask flow and test8 the review fixes to it; it stubs member websites, so nothing leaves the machine. Scripts expect the headless Chromium path set inside each file; adjust per machine.


test9 covers the Harbor pieces: the tile map and its preview card, the Searches tab, search in your own words, the menu bar, one card per member, and self-hosted fonts. The Searches checks serve `fixtures/search-interest.json` through a route; that file is test-only, shaped like `scripts/trends.ts` output, and never published. Until `scripts/trends.ts` writes real data, `site/data/search-interest.json` holds `null`, so the site hides the Searches tab without requesting a missing file.

test10 covers the fixes after the v3 review: the Speaker election (a vote between named candidates) gets no take, card or message; search uses official subject terms and a short synonym list and says what matched; the leader page shows your own senators once; keyboard focus stays put when the map redraws; and the Stands out wording matches `scripts/trends.ts`. Every check in it failed on 71a1e81 except the nonsense-word guard and two Stands out checks that already held.

test11 covers the second search review: your own words are searched first, and a synonym only adds a separate "Related subject" block; roll calls with no bill (the Speaker election, motions to adjourn) are searchable; the empty and partial-match wording; plain lookups for words like "constructor"; and the Stands out tie-break wording. The search checks that test10 used to hold now live here.

test12 covers getting members on the record and sharing it: Ask why with no take, Ask where they stand on an issue, asks on the secret-ballot leader vote for every one of your senators (a candidate is never asked; a reported backer is asked to confirm; Republicans, who had no vote, are asked where they stand), sharing that you asked and what a stranger sees from that link (a link whose question does not fit the record is dropped), one-tap share on a vote and the at= link that opens it, the Schumer story on the home page, the light and dark switch, and sections that wait to rise in only below the fold. Every block failed against 6cd97be.

test12 also covers drafts that name their source (the official roll call for a vote; the outlet that reported a senator's side on the secret ballot, with the report link at the end) and the pick-a-start prompts: a tap fills or swaps the start, keeps what you typed exactly, and starter words never count toward unlocking. The starter checks failed against 3b6d563 and c9fdc02.
