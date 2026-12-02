import { fileURLToPath } from "node:url";

const definitions = [
  ["Education", "Education"],
  ["Health care", "Health"],
  ["Immigration", "Immigration"],
  ["Inflation", "Economics and Public Finance"],
  ["Social Security", "Social Welfare"],
  ["Crime", "Crime and Law Enforcement"],
  ["Climate change", "Environmental Protection"],
  ["Abortion", "Health"],
  ["Gun control", "Crime and Law Enforcement"],
  ["Affordable housing", "Housing and Community Development"],
  ["Taxes", "Taxation"],
  ["Military", "Armed Forces and National Security"],
] as const;
const states = "AK AL AR AZ CA CO CT DC DE FL GA HI IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split(" ");
const delay = 2500;
const method = "US Google Web Search, all categories. Compared regional shares divided by the shared Education share in each batch and geography. Education = 100. Shares under 5 for the anchor or missing/nonpositive topic shares make a region low data. Top two within 5% of the top score are tied.";
const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

type Row = { geoCode: string; value: number[]; hasData?: boolean[] };
type Batch = { ids: string[]; rows: Row[] };

export function anchorScores(batches: Batch[], geoCode: string) {
  const scores: Record<string, number> = {};
  let lowData = false;
  for (const { ids, rows } of batches) {
    const row = rows.find(row => row.geoCode === geoCode);
    const anchor = row?.value?.[0];
    if (!row || !Number.isFinite(anchor) || anchor! < 5 || row.hasData?.[0] === false) {
      lowData = true;
      continue;
    }
    ids.forEach((id, i) => {
      const share = row.value[i];
      if (!Number.isFinite(share) || share <= 0 || row.hasData?.[i] === false) lowData = true;
      else scores[id] = 100 * share / anchor!;
    });
  }
  return { scores, lowData };
}

export function rank(batches: Batch[], geoCode: string) {
  const { scores, lowData } = anchorScores(batches, geoCode);
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [first, second] = ranked;
  if (lowData || !second) return { scores, lowData: true, top: null, runnerUp: null, tie: false };
  return { scores, lowData: false, top: first[0], runnerUp: second[0], tie: second[1] >= first[1] * 0.95 };
}

const root = "https://trends.google.com";
const userAgent = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const cookies = new Map<string, string>();
let nextRequest = 0;
let retried = false;
async function request(url: URL) {
  await Bun.sleep(Math.max(0, nextRequest - Date.now()));
  nextRequest = Date.now() + delay;
  const res = await fetch(url, {
    headers: { "User-Agent": userAgent, Cookie: [...cookies.values()].join("; ") },
    signal: AbortSignal.timeout(20_000),
  });
  for (const cookie of res.headers.getSetCookie()) {
    const pair = cookie.split(";")[0];
    cookies.set(pair.split("=")[0], pair);
  }
  if (res.status === 429 && !retried) {
    retried = true;
    const retryAfter = res.headers.get("Retry-After");
    const wait = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000
      : retryAfter ? Date.parse(retryAfter) - Date.now() : 0;
    console.warn("Google Trends returned 429. Waiting at least 60 seconds before one retry.");
    await Bun.sleep(Math.max(60_000, Number.isFinite(wait) ? wait : 0));
    return request(url);
  }
  if (!res.ok) throw new Error(`Google Trends ${url.pathname}: HTTP ${res.status}. Stopping without publishing.`);
  return res;
}
async function trends(endpoint: string, params: Record<string, string> = {}) {
  const url = new URL(`/trends/api/${endpoint}`, root);
  url.search = new URLSearchParams({ hl: "en-US", tz: "0", ...params }).toString();
  const body = await (await request(url)).text();
  return JSON.parse(body.slice(body.indexOf("{")));
}
async function openSession() {
  await request(new URL("/trends/?geo=US", root));
  if (!cookies.size) throw new Error("Google Trends did not set a session cookie.");
}

async function readBatch(ids: string[], geo: string, time: string): Promise<Batch> {
  const explore = await trends("explore", { req: JSON.stringify({
    comparisonItem: ids.map(keyword => ({ keyword, geo, time })), category: 0, property: "",
  }) });
  const widget = explore.widgets?.find((w: { id: string }) => w.id === "GEO_MAP" || w.id === "comparedgeo");
  if (!widget?.token) throw new Error("Google Trends did not return the Compared breakdown by region widget.");
  const data = await trends("widgetdata/comparedgeo", {
    req: JSON.stringify({ ...widget.request, resolution: geo ? "REGION" : "COUNTRY", includeLowSearchVolumeGeos: false }),
    token: widget.token,
  });
  const rows = data.default?.geoMapData;
  if (!Array.isArray(rows) || !rows.length) throw new Error("Google Trends returned no regional rows.");
  return { ids, rows };
}

async function main() {
  const [to, idFile = path("../data/search-interest-topics.json")] = Bun.argv.slice(2);
  if (to === "--suggest") {
    await openSession();
    for (const label of Bun.argv.slice(3).length ? Bun.argv.slice(3) : definitions.map(([label]) => label)) {
      const data = await trends("autocomplete/" + encodeURIComponent(label));
      console.log(JSON.stringify({ label, suggestions: data.default?.topics ?? [] }));
    }
    return;
  }
  if (!to || !/^\d{4}-\d{2}-\d{2}$/.test(to) || !(new Date(to).toJSON()?.startsWith(to))
    || to >= new Date().toISOString().slice(0, 10) ) {
    throw new Error("Usage: bun scripts/trends.ts YYYY-MM-DD [path/to/verified-topic-ids.json] (end before today UTC)");
  }
  const fromDate = new Date(to);
  fromDate.setUTCFullYear(fromDate.getUTCFullYear() - 1);
  if (to.endsWith("-02-29")) fromDate.setUTCDate(0);
  const from = fromDate.toISOString().slice(0, 10);
  const time = `${from} ${to}`;
  const idsByLabel = await Bun.file(idFile).json();
  const issues = await Bun.file(path("../site/data/issues.json")).json();
  const topics = definitions.map(([label, issue]) => {
    const { id, type } = idsByLabel[label] ?? {};
    if (!((type === "topic" && typeof id === "string" && /^\/(m|g)\/\w+$/.test(id))
      || (type === "search term" && id === label))) throw new Error(`No verified topic or search term for ${label}`);
    if (!issues.some((entry: { name: string }) => entry.name === issue)) throw new Error(`Unknown policy area: ${issue}`);
    return { id, label, issue, type };
  });
  if (new Set(topics.map(t => t.id)).size !== topics.length) throw new Error("Duplicate topic ID");
  const labels = Object.fromEntries(topics.map(t => [t.id, t.label]));
  const groups = [];
  for (let i = 1; i < topics.length; i += 4) groups.push([topics[0].id, ...topics.slice(i, i + 4).map(t => t.id)]);
  await openSession();
  const batches = [];
  for (const group of groups) batches.push(await readBatch(group, "US", time));
  const regions = states.map(state => [state, rank(batches, `US-${state}`)] as const);
  const wins = Object.fromEntries(topics.map(t => [t.id, 0]));
  for (const [, r] of regions) if (r.top && !r.tie) wins[r.top]++;
  const eligible = regions.filter(([, r]) => !r.lowData).length;
  if (!eligible) throw new Error("No state has enough comparable data. No map written.");
  const dominant = Math.max(...Object.values(wins)) >= 0.8 * eligible;
  let national: ReturnType<typeof anchorScores> | undefined;
  if (dominant) {
    const nationalBatches = [];
    for (const group of groups) nationalBatches.push(await readBatch(group, "", time));
    national = anchorScores(nationalBatches, "US");
    if (national.lowData) throw new Error("The national US row lacks enough data to compute standout. No map written.");
  }
  const stateData = Object.fromEntries(regions.map(([state, r]) => {
    if (!national) return [state, r];
    const total = Object.values(r.scores).reduce((a, b) => a + b, 0);
    const nationalTotal = Object.values(national.scores).reduce((a, b) => a + b, 0);
    const ranked = r.lowData ? [] : Object.keys(r.scores).map(id =>
      [id, (r.scores[id] / total) / (national.scores[id] / nationalTotal)] as const).sort((a, b) => b[1] - a[1]);
    const [best, next] = ranked;
    return [state, { ...r, standout: best && best[1] > 1 && (!next || next[1] < best[1] * 0.95) ? best[0] : null }];
  }));
  const url = "https://trends.google.com/trends/explore?" + new URLSearchParams({ date: time, geo: "US", q: groups[0].join(",") });
  const data = {
    source: "Google Trends", url, window: { from, to }, fetched: new Date().toISOString(),
    method: method + (dominant ? " Standout compares each topic’s share of the fixed set with its US-wide share of that set." : ""),
    topics, states: stateData,
  };
  console.table(regions.map(([state, r]) => ({
    state, top: r.top ? labels[r.top] : "—", runnerUp: r.runnerUp ? labels[r.runnerUp] : "—",
    tie: r.tie, lowData: r.lowData,
  })));
  console.table(topics.map(t => ({ topic: t.label, wins: wins[t.id] })));
  if (dominant) console.log("One topic won at least 80% of states with comparable data. Standout included.");
  await Bun.write(path("../site/data/search-interest.json"), JSON.stringify(data, null, 2) + "\n");
}
if (import.meta.main) await main();
