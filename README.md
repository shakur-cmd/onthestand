# Where They Stand

See how your members of Congress voted on the issues you care about.

## Rebuild the data

From the repository root, run:

```sh
bun scripts/build-data.ts
bun scripts/check-data.ts
```

The builder reuses downloads in `.cache/`. Move that folder aside before rebuilding if you want a fresh snapshot. Voteview can lag the current roster or the official roll-call records. A current member without a chamber match is still listed, but the builder does not infer their votes. A member whose ICPSR ID is not available has `icpsr: null`.

## Sources

- [Voteview](https://voteview.com/data) supplies 119th Congress roll calls and member votes.
- [GovInfo BILLSTATUS](https://www.govinfo.gov/bulkdata/BILLSTATUS/119) supplies bill titles, CRS summaries, and Congress.gov policy areas. `site/data/bills.json` uses the bill IDs from the roll calls and excludes nominations. Its previews excerpt the latest CRS summary by action date, then update date. `summaryDate` is the action date and `summaryVersion` is the BILLSTATUS version code. Bills without a CRS summary have null summary fields. Bills without a usable policy area and votes without a resolved bill are tagged Other.
- [United States Congress Legislators](https://unitedstates.github.io/congress-legislators/) supplies the current roster.
- Statements are manually sourced. The builder does not create or modify `site/data/statements.json`.
