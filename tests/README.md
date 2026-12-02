# Tests

Playwright checks for version A (On the Stand). Serve the site first: `cd site && python3 -m http.server 8731`, then `cd tests && bun install && bun test.mjs` (and test2 to test9). test7 covers the Ask flow and test8 the review fixes to it; it stubs member websites, so nothing leaves the machine. Scripts expect the headless Chromium path set inside each file; adjust per machine.


test9 covers the Harbor pieces: the tile map and its preview card, the Searches tab, search in your own words, the menu bar, one card per member, and self-hosted fonts. The Searches checks serve `fixtures/search-interest.json` through a route; that file is test-only, shaped like `scripts/trends.ts` output, and never published. Until `scripts/trends.ts` writes real data, `site/data/search-interest.json` holds `null`, so the site hides the Searches tab without requesting a missing file.

test10 covers the fixes after the v3 review: the Speaker election (a vote between named candidates) gets no take, card or message; search uses official subject terms and a short synonym list and says what matched; the leader page shows your own senators once; keyboard focus stays put when the map redraws; and the Stands out wording matches `scripts/trends.ts`. Every check in it failed on 71a1e81 except the nonsense-word guard and two Stands out checks that already held.

test11 covers the second search review: your own words are searched first, and a synonym only adds a separate "Related subject" block; roll calls with no bill (the Speaker election, motions to adjourn) are searchable; the empty and partial-match wording; plain lookups for words like "constructor"; and the Stands out tie-break wording. The search checks that test10 used to hold now live here.
