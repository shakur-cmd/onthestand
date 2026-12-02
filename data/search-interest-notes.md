# What people searched for

No measured snapshot yet. For 2025-12-01 through 2026-12-01, Explore returned
a regional widget, but its data endpoint returned HTTP 429 and the one delayed
retry also returned 429. No rankings or output JSON were written.

## Refresh

Run `bun scripts/trends.ts 2026-12-01` from the repo root. Use a new end date
for a new snapshot. The script uses the checked-in
`data/search-interest-topics.json` mapping by default, opens a Google Trends
session, reuses its cookie and User-Agent, and spaces requests 2.5 seconds
apart. On the first HTTP 429 it waits at least 60 seconds (or longer if
requested by the server) and retries once. Any further HTTP error stops the
run without replacing the data. Inspect the state table, win counts, and
low-data flags before committing the output.

The mapping was checked against the live Google Trends autocomplete
endpoint on 2026-12-02. Ten entries are entities marked **Topic** by Google.
The Military label maps to Armed forces, Taxes maps to Tax, and the housing
entry specifically measures Affordable Housing. Autocomplete did not return
an equivalent Topic for Education or Health care, so those two are literal
search terms and are marked as such in the output. To recheck the mapping,
run `bun scripts/trends.ts --suggest` or pass specific labels after
`--suggest`. Don't silently change the list between snapshots.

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
