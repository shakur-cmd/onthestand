# What people searched for

## Weekly refresh through SerpApi

Direct scripted requests to Google Trends hit its unusual-traffic challenge, so
the weekly run goes through SerpApi's Google Trends API (free plan, 250
searches a month; a run uses 6). `scripts/trends-weekly.sh` runs Mondays at
6:20 AM from launchd on mac-mini (agent-setup
`bin/com.codemyvibe.onthestand-trends.plist`, log
`~/Library/Logs/onthestand-trends.log`). It takes the year ending last
Saturday, so every weekly bucket is complete, then commits, pushes and deploys.
The key is in the login keychain (`security find-generic-password -a
onthestand -s serpapi -w`). Each run saves SerpApi's six responses, without the
key, to `.cache/trends/<end date>/`. By hand:
`SERPAPI_KEY=... bun scripts/trends.ts YYYY-MM-DD --from-serpapi <dir>`.

## Refresh with manual exports (fallback)

In US Google Trends Explore, use the exact date range (2025-12-01 through
2026-12-01 for this snapshot), all categories, and Web Search. For each
group below, download **Compared breakdown by subregion** (`geoMap*.csv`)
and **Interest over time** (`multiTimeline*.csv`).

1. Education, Health care, Immigration, Inflation, Social Security
2. Education, Crime, Climate change, Abortion, Gun control
3. Education, Affordable housing, Taxes, Military

Use the entity IDs in `data/search-interest-topics.json` for the topics.
Put only these six exports in one directory, leaving the files unedited.
Run `bun scripts/trends.ts 2026-12-01 --from-csv /path/to/exports` from the
repo root. File order and download suffixes do not matter. The importer
validates topic headers and the stated date range. When a timeline header
only says “United States,” the weekly or daily dates must cover the range
at the export's cadence. A missing or duplicate batch, wrong range, or
unexpected header stops the import before replacing the snapshot. The
method records UTC CSV modification dates as the inferred export dates
and separately records when the import ran.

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

Missing shares, zero shares, and an anchor share below five points leave a
state unranked. A share Google reports as `<1%` counts as 0.5: it cannot lead
or change which topic leads, so it no longer blanks out the state (in the
first SerpApi pull it had grayed out 23 states, including CA, TX, NY and FL),
but it is never a state's standout, since a ratio of two sub-1% shares is noise. The national baseline averages only weeks that start inside the window, so a first week that begins before it does not count. The leading pair is tied if the second score is within
5% of the first. Ties don't count as wins. If one topic wins at least 80% of
rankable states, the national baseline comes from the US **Interest over time**
CSVs. In each batch, divide each topic's arithmetic mean across time buckets
by that batch's Education mean, then normalize the combined ratios to shares
of their sum. Standout compares each state's fixed-set share to that US
baseline. This is an estimate using the timeline, not a worldwide-map
score or an average of states. It reports no standout if no topic is above
its US share or the leading pair is within 5%.

Use “Most searched among these topics,” not “what people care about.”
Google Trends uses sampled, rounded search interest, and a later refresh of
the same dates may differ. The 5% margin is an editorial threshold, not a
confidence interval. See the [Google Trends data FAQ](https://support.google.com/trends/answer/4365533).
