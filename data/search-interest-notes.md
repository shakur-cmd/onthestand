# What people searched for

No measured snapshot yet. For 2025-12-01 through 2026-12-01, headless Chromium
collected the first state batch, but the second comparison returned HTTP 429.
Collection stopped without writing a partial map.

## Refresh

With the repo's Playwright dependencies installed (`cd tests && bun install`),
run `bun scripts/trends.ts 2026-12-01` from the repo root. Use a new end date
for a new snapshot. It uses the checked-in `data/search-interest-topics.json`
mapping. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if the Chromium executable isn't
at the path used by the repo's browser tests.

The script starts an isolated headless Chromium context, opens Google Trends,
waits three seconds, and navigates to Explore for each group. It uses only the
comparedgeo response matching the full ordered batch and window, not
the single-topic maps that follow. It waits at least 20 seconds between
batches and stops without replacing output if a comparison returns non-200.
Inspect the printed rankings, win counts, and flags before committing the output.

The mapping was checked against the live Google Trends autocomplete
endpoint on 2026-12-02. Ten entries are entities marked **Topic** by Google.
The Military label maps to Armed forces, Taxes maps to Tax, and the housing
entry specifically measures Affordable Housing. Autocomplete did not return
an equivalent Topic for Education or Health care, so those two are literal
search terms and are marked as such in the output. Recheck ambiguous mappings in Explore
before changing them. Don't silently change the list between snapshots.

The JSON source URL opens the first batch in
[Google Trends Explore](https://trends.google.com/trends/explore?geo=US).
The complete topic list and exact dates are in the JSON itself.

## What it measures

Google Web Search, all categories, for the 50 states and DC. The script requests
Compared breakdown by region in groups of at most five, each including
Education. For each geography and batch, divide each topic's reported share
by Education's share and multiply by 100. The shared denominator puts each
state's batches on the same scale, with Education at 100. These scores are
not search counts and should not be used to compare absolute popularity
across states. Topics can overlap in what searches they capture.

Missing/suppressed shares, zero shares, and an anchor share below five points
leave a state unranked. The leading pair is tied if the second score is within
5% of the first. Ties don't count as wins. If one topic wins at least 80% of
rankable states, the script also requests the US country row from a worldwide
map for each batch. It finds the topic whose share of summed fixed-set scores
is highest relative to its share in the US row. It reports no standout if no
topic is above its US share or the leading pair is within 5%. It does not
substitute an average of state scores for the US row.

Use “Most searched among these topics,” not “what people care about.”
Google Trends uses sampled, rounded search interest, and a later refresh of
the same dates may differ. The 5% margin is an editorial threshold, not a
confidence interval. See the [Google Trends data FAQ](https://support.google.com/trends/answer/4365533).
