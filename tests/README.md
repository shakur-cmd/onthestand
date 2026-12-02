# Tests

Playwright checks for version A. Serve the site first: `cd site && python3 -m http.server 8731`, then `cd tests && bun install && bun test.mjs` (and test2-4). Scripts expect the headless Chromium path set inside each file; adjust per machine.
