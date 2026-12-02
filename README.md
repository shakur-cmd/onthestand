# Where They Stand

See how your members of Congress voted on the issues you care about.

## Rebuild the data

From the repository root, run:

```sh
bun scripts/build-data.ts
bun scripts/check-data.ts
```

The builder reuses downloads in `.cache/`. Move that folder aside before rebuilding if you want a fresh snapshot. Voteview can lag the current roster or the official roll-call records. A current member without a chamber match is still listed, but the builder does not infer their votes. A member whose ICPSR ID is not available has `icpsr: null`.

Vote files include current members and everyone with a Voteview record in that chamber this Congress. A person who switched chambers can appear in both vote files but has one entry in `members.json`. The entry describes their current chamber and seat if `current` is true, or their most recent recorded 119th Congress service otherwise. In a vote's `pos`, `.` marks members not in office for that vote and `-` marks members recorded as not voting. The checker requires every recorded yea and nay tally to match exactly.

`site/data/zip-districts.json` lists all 119th Congress districts overlapping each 2020 ZIP Code Tabulation Area (ZCTA), largest overlap first by land plus water area. ZCTAs approximate USPS ZIP codes. A split ZIP gives possible districts, not an address-level match. At-large seats and nonvoting delegate districts use district `0`.

## Sources

- [Voteview](https://voteview.com/data) supplies 119th Congress roll calls, member votes, and former members’ party, state, and district. Its presidential position rows are excluded from congressional tallies.
- [GovInfo BILLSTATUS](https://www.govinfo.gov/bulkdata/BILLSTATUS/119) supplies bill titles, CRS summaries, and Congress.gov policy areas. `site/data/bills.json` uses the bill IDs from the roll calls and excludes nominations. Its previews excerpt the latest CRS summary by action date, then update date. `summaryDate` is the action date and `summaryVersion` is the BILLSTATUS version code. Bills without a CRS summary have null summary fields. Bills without a usable policy area and votes without a resolved bill are tagged Other.
- [United States Congress Legislators](https://unitedstates.github.io/congress-legislators/) supplies the current roster and [historical member names](https://unitedstates.github.io/congress-legislators/legislators-historical.json).
- The [U.S. Census Bureau 119th Congressional District to 2020 ZCTA relationship file](https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/tab20_cd11920_zcta520_natl.txt) supplies ZIP overlaps for the 119th Congress, not the maps that take effect in 2027.
- Statements are manually sourced. The builder does not create or modify `site/data/statements.json`.

## Deploy

`sh ~/Documents/CodeMyVibe/Business/agent-setup/skills/cf-pages/scripts/deploy.sh site where-they-stand-f6dbe6 --unlisted` (Cloudflare Pages, unlisted). Live: https://where-they-stand-f6dbe6.pages.dev/a/
