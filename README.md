# On the Stand

See how your members of Congress voted on the issues you care about.

## Rebuild the data

From the repository root, run:

```sh
bun scripts/build-data.ts
bun scripts/build-summary.ts
bun scripts/check-data.ts
bun scripts/check-statements.ts
```

For a scheduled run, use `./scripts/refresh.sh`. It pulls with rebase, rebuilds, and runs both checks. It exits nonzero if a step fails and writes the checked snapshot to `.cache/refresh-data/` without changing tracked files. It does not commit, push, or deploy. Run it from a checkout without uncommitted edits. The builder fetches fresh Voteview and roster files on each run. It reuses Census downloads and caches recent GovInfo XML for up to seven days.

The 120th Congress starts January 3, 2027. The roster follows `legislators-current`, even if Voteview has not caught up. Vote files use the newest Congress with published roll calls in at least one chamber. Each chamber keeps the previous Congress's votes until it has 200 rolls in the new one. `meta.json` lists the roster and vote Congresses, the Congresses present in either vote file, and the latest date by chamber. Each vote file must be under 1.6 MB.

Current members and former voters have one entry each in `members.json`. Someone who switched chambers can appear in both vote files. A former member's entry describes their most recent included service. In a vote's `pos`, `.` marks members not in office for that vote and `-` marks members recorded as not voting. The checker requires exact yea and nay tallies.

`site/data/zip-districts.json` lists districts overlapping each 2020 ZIP Code Tabulation Area (ZCTA), largest overlap first by land plus water area. ZCTAs approximate USPS ZIP codes. A split ZIP gives possible districts, not an address-level match. At-large seats and nonvoting delegate districts use district `0`. The builder uses the 119th crosswalk until Census lists a newer national file, and records which map it used in `meta.json.zipDistrictsCongress`.

The statement checker verifies member, vote, and issue references. It also checks quotes against any saved `.cache/statements-src/<sha1(url)>.txt` text. Missing source text is reported without failing the check, but a quote mismatch fails it. Statements with vote references need editorial review when that Congress's votes leave the published data.

## Sources

- [Voteview](https://voteview.com/data) supplies roll calls, member votes, and former members’ party, state, and district. Its presidential position rows are excluded from congressional tallies.
- [GovInfo BILLSTATUS](https://www.govinfo.gov/bulkdata/BILLSTATUS) supplies bill titles, CRS summaries, and Congress.gov policy areas. `site/data/bills.json` uses bill IDs from the roll calls and excludes nominations. Look up a vote with `vote.billKey ?? vote.bill` because an older Congress can reuse the same bill number. Its previews excerpt the latest CRS summary by action date, then update date. `summaryDate` is the action date and `summaryVersion` is the BILLSTATUS version code. Bills without a CRS summary have null summary fields. Bills without a usable policy area and votes without a resolved bill are tagged Other.
- [United States Congress Legislators](https://unitedstates.github.io/congress-legislators/) supplies the current roster and [historical member names](https://unitedstates.github.io/congress-legislators/legislators-historical.json).
- The [U.S. Census Bureau 119th Congressional District to 2020 ZCTA relationship file](https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_cd11920_zcta520_natl.txt) supplies ZIP overlaps for the 119th Congress, not the maps that take effect in 2027.
- Statements are manually sourced. The builder does not create or modify `site/data/statements.json`.

## Deploy

`sh ~/Documents/CodeMyVibe/Business/agent-setup/skills/cf-pages/scripts/deploy.sh site where-they-stand-f6dbe6` (Cloudflare Pages, public since 2026-12-03). Live: https://onthestand.org/a/ (www and where-they-stand-f6dbe6.pages.dev serve the same site; the canonical link points at onthestand.org). The early drafts in b/, c/ and d1-d3/ stay noindex. Newsletter: https://onthestand.substack.com

## Forwarded office replies

Deploy the backend and mail handler before publishing the Pages copy. From the repo root, with the existing Convex project selected and Wrangler authenticated:

```sh
(cd convex && bun install --frozen-lockfile && bunx --no-install convex deploy)
(cd convex && bunx --no-install convex env set --prod MAIL_SECRET)
(cd mail-worker && bun install --frozen-lockfile && bunx wrangler deploy)
(cd mail-worker && bunx wrangler secret put MAIL_SECRET)
```

Use the same random 64-character hex value at both secret prompts (generate one with `openssl rand -hex 32`). Leave the existing Convex `TALLY_IP_SALT` in place. The Worker's `CONVEX_SITE_URL` var in `mail-worker/wrangler.toml` is set to the production tally's `.convex.site` URL, not `.convex.cloud`. Change it before deploying to another environment.

In the Cloudflare zone for `onthestand.org`, enable Email Routing if it is not already enabled. Check existing MX records before doing so, because enabling routing can affect any existing mail service for the domain. Add a named address rule for `replies@onthestand.org` with action **Send to a Worker** and destination **onthestand-mail**. Test a synthetic inline forward through that rule, confirm it arrived privately in Convex, and reject it. Then publish the site:

```sh
sh ~/Documents/CodeMyVibe/Business/agent-setup/skills/cf-pages/scripts/deploy.sh site where-they-stand-f6dbe6
```

### Review a forward

In the Convex dashboard, open **Data → forwards** and look for rows marked `pending`. The queue keeps the delivered email's text (up to 20,000 characters), subject and sender details privately until review, with no automatic expiry. Attachments are not stored. `officeVerified` only means the first recognized forwarded From address ends in `senate.gov` or `house.gov`, including subdomains. Forwarded headers can be edited, so the flag is a clue for review, not proof.

- Run internal mutation `forwards:approve` with `{ "id": "<forward ID>", "e": "<vote or issue key>", "m": "<Bioguide ID>", "text": "<office answer only>" }`. Check the sender and context. Remove the constituent's name, address, phone, email and any quoted message from the edited answer. Include none of the forwarded headers. The mutation publishes only the edited text and links to it from the private record.
- Run internal mutation `forwards:reject` with `{ "id": "<forward ID>" }` to keep a private record without publishing. Either decision removes the forwarder's name and email fields and strips recognizable personal details, covering notes and quoted original messages from the review copy. The redaction is pattern-based and the record stays private. The separately stored newsletter opt-in is unchanged.

The private record includes `originalSha256`, the SHA-256 of the full decoded, trimmed body text (plain text preferred, otherwise text converted from HTML), before the review copy is capped or redacted. For forwards already pending before this change, the digest can only be made from the text that was stored. A match confirms the text, not the authenticity of the email's headers.

### Import newsletter opt-ins

Using the authenticated Convex CLI for the project, run from the repo root:

```sh
(umask 077; bun scripts/newsletter-export.ts --prod > /path/to/private/onthestand-newsletter.csv)
```

In an environment with `CONVEX_DEPLOY_KEY` holding a production deployment key, omit `--prod` and the CLI will use the key's deployment. The CSV contains only not-yet-exported addresses. Keep it private and outside the repo. Upload it in [Substack's Add subscribers flow](https://support.substack.com/hc/en-us/articles/360037829931-How-do-I-import-my-mailing-list-from-another-platform-such-as-Mailchimp-Ghost-or-Beehiiv). Once the import is confirmed, run internal mutation `newsletter:markExported` with `{ "emails": ["<successfully imported or already subscribed address>"] }`, up to 500 per call. Failed imports remain eligible for the next export. Later forwards from an exported address do not put it back in the import queue.
