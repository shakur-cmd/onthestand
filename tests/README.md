# Tests

Playwright checks for version A (On the Stand). Serve the site first: `cd site && python3 -m http.server 8731`, then `cd tests && bun install && bun test.mjs` (and test2 to test7). test7 covers the Ask flow; it stubs member websites, so nothing leaves the machine. Scripts expect the headless Chromium path set inside each file; adjust per machine.
