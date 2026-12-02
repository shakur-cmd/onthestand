# What people searched for

No measured snapshot yet. The first regional request returned HTTP 429, so
collection stopped. The attempted window was 2025-12-01 through 2026-12-01.
Do not show rankings or interpret missing data as no searches.

## Refresh

In [Google Trends Explore](https://trends.google.com/trends/explore?geo=US),
select the **Topic** suggestion for each of the 12 exact display labels in
`scripts/trends.ts`. Record its entity ID (the decoded `q` value in the
Explore URL) in a JSON object keyed by display label. Check the suggestion
description for ambiguous labels such as Housing, Taxes and Military. Do not
use search terms or silently substitute a different entity. Keep the verified
mapping for later refreshes and compare it with `topics` in the previous
snapshot before refreshing.

Run `bun scripts/trends.ts 2026-12-01 /path/to/verified-topic-ids.json` from
the repo root. Use a new date for a new snapshot. The script requests a fixed
12-month window ending on the supplied date, paces calls 2.5 seconds apart,
and stops without writing on any HTTP error. Inspect the printed state table,
win counts, and low-data flags before committing the output. Do not retry
immediately if rate limited. The JSON source URL opens the first batch in
Explore. The complete topic list and exact dates are in the JSON itself.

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
