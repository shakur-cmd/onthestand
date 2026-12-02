# Tests

Playwright checks for version A (On the Stand). Serve the site first: `cd site && python3 -m http.server 8731`, then `cd tests && bun install && bun test.mjs` (and test2 to test9). test7 covers the Ask flow and test8 the review fixes to it; it stubs member websites, so nothing leaves the machine. Scripts expect the headless Chromium path set inside each file; adjust per machine.


test9 covers the Harbor pieces: the tile map and its preview card, the Searches tab, search in your own words, the menu bar, one card per member, and self-hosted fonts. The Searches checks serve `fixtures/search-interest.json` through a route; that file is test-only, shaped like `scripts/trends.ts` output, and never published. Without a real `site/data/search-interest.json` the site hides the Searches tab, and the expected 404 for it is ignored in the console checks.
