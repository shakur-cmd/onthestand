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

`site/data/overrides.json` has a `votes` map keyed by roll-call ID. Each entry needs `why` and `source`, takes precedence over `bills`, and can set `displayTitle`, replace `issue`, or add `alsoIssues`. Setting a title or issue gives the vote its own card.

The statement checker verifies member, vote, and issue references. It also checks quotes against any saved `.cache/statements-src/<sha1(url)>.txt` text. Missing source text is reported without failing the check, but a quote mismatch fails it. Statements with vote references need editorial review when that Congress's votes leave the published data.

## Sources

- [Voteview](https://voteview.com/data) supplies roll calls, member votes, and former members’ party, state, and district. Its presidential position rows are excluded from congressional tallies.
- [GovInfo BILLSTATUS](https://www.govinfo.gov/bulkdata/BILLSTATUS) supplies bill titles, CRS summaries, and Congress.gov policy areas. `site/data/bills.json` uses bill IDs from the roll calls and excludes nominations. Look up a vote with `vote.billKey ?? vote.bill` because an older Congress can reuse the same bill number. Its previews excerpt the latest CRS summary by action date, then update date. `summaryDate` is the action date and `summaryVersion` is the BILLSTATUS version code. Bills without a CRS summary have null summary fields. Bills without a usable policy area and votes without a resolved bill are tagged Other.
- [United States Congress Legislators](https://unitedstates.github.io/congress-legislators/) supplies the current roster and [historical member names](https://unitedstates.github.io/congress-legislators/legislators-historical.json).
- The [U.S. Census Bureau 119th Congressional District to 2020 ZCTA relationship file](https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_cd11920_zcta520_natl.txt) supplies ZIP overlaps for the 119th Congress, not the maps that take effect in 2027.
- Statements are manually sourced. The builder does not create or modify `site/data/statements.json`.

## Deploy

`sh ~/Documents/CodeMyVibe/Business/agent-setup/skills/cf-pages/scripts/deploy.sh site where-they-stand-f6dbe6` (Cloudflare Pages, public since 2026-12-03). Live: https://onthestand.org/a/ (www and where-they-stand-f6dbe6.pages.dev serve the same site; the canonical link points at onthestand.org). The early drafts in b/, c/ and d1-d3/ stay noindex. Newsletter: https://onthestand.substack.com. All Substack work (drafting, scheduling, posting, the subscriber sync) runs on p330, not mac-mini. Drafts go in newsletter/; read newsletter/WRITING.md before writing one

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

The Mac’s 48-hour T3 gate runs `bun scripts/forward-review.ts gate` before scheduled reviews. Only an exact `skip` suppresses the agent. That requires a current main copy of the map, no reply cards or previews and a clean production read with no pending replies. Warnings, timeouts and failures leave review to the agent. Manual runs bypass the gate. Test with `bun test scripts/forward-review.test.ts` using synthetic replies.

On mac-mini, pull the stages map (`~/Documents/CodeMyVibe/Projects/stages-map`, main), then run `bun scripts/forward-review.ts sync` from this project. It reconciles only On the Stand forward cards. Commit/push the Now changes and run `sh publish.sh` from the stages-map main checkout. The T3 task “On the Stand: refresh private reply review cards” runs every two hours. The script itself does not send email, commit, or publish.

One-time setup: add `see/wts-forward-*` to the stages-map repo's local Git excludes (`.git/info/exclude`). Previews contain redacted reply text and must never enter Git or the viewer copy. Publish from the main checkout while any forward cards are active so that the local previews are included. The owner Pages site and its deployment aliases must stay behind Cloudflare Access.

The refresh agent saves exact cleaned proposals in the private mac-mini file `~/Library/Application Support/onthestand/forward-proposals.json`, keyed by forward ID. Until a proposal is ready, the card offers rejection only. Tap Approve only when the office, issue and proposed text are right, or choose a rejection reason. Domain matching is only a review clue, not proof of sender. Approval checks a proposal fingerprint, then calls the existing internal mutation with the exact site issue key, Bioguide ID and answer shown in the preview. No mutation runs if those fields cannot be confirmed. Either decision strips sender details from the reviewed record. The separately stored newsletter opt-in is unchanged.

The private record includes `originalSha256`, the SHA-256 of the full decoded, trimmed body text (plain text preferred, otherwise text converted from HTML), before the review copy is capped or redacted. For forwards already pending before this change, the digest can only be made from the text that was stored. A match confirms the text, not the authenticity of the email's headers.

### Four-week test

Run `bun scripts/forward-review.ts count`. The window is Dec 3 through Dec 30, 2026 (New York dates), with targets of 50 asks and 10 forwarded replies. Asks are the opt-in events that increment the public tally. Forwarded replies count once they appear publicly through approval in the window. Unreviewed, rejected and separately submitted answers do not count.

### Newsletter opt-ins go to Substack daily

`scripts/newsletter-sync.ts` runs every day at 7:10 AM on p330 (systemd user timer `onthestand-newsletter.timer`, units in agent-setup `bin/`, log `journalctl --user -u onthestand-newsletter`). It reads unexported addresses from Convex prod, up to 50 a run. For each one it makes the Substack dashboard's own "Add subscribers" call (`/api/v1/subscriber/add`, with Substack's welcome email) inside p330's automation Chrome, whose `Profile 1` must stay signed in to the account that owns onthestand.substack.com. It searches the subscriber list to confirm each address, then runs `newsletter:markExported` for the confirmed ones only. Anything that fails stays queued for the next run. If Substack is signed out, it exits non-zero, and the daily On the Stand job on p330 reports it. It never logs addresses. Substack has no subscriber API and its signup form needs a captcha, which is why this goes through the dashboard.

To export by hand instead, run `(umask 077; bun scripts/newsletter-export.ts --prod > /path/to/private/onthestand-newsletter.csv)` from the repo root, upload the CSV in Substack's Add subscribers, then run `newsletter:markExported` with `{ "emails": [...] }` (up to 500 per call). Later forwards from an exported address do not put it back in the queue.
