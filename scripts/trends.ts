import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { homedir } from "node:os";
import { chromium, type Page } from "../tests/node_modules/playwright";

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
// Google rate-limits regional comparisons per IP; slow runs (TRENDS_DELAY_MS) get through where 20s did not.
const delay = Number(process.env.TRENDS_DELAY_MS) || 20_000;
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
function exploreUrl(ids: string[], geo: string, time: string) {
  return `${root}/trends/explore?${new URLSearchParams({ date: time, geo, q: ids.join(","), hl: "en-US" })}`;
}

let lastBatchFinished = 0;
async function readBatch(page: Page, ids: string[], geo: string, time: string): Promise<Batch> {
  await Bun.sleep(Math.max(0, lastBatchFinished + delay - Date.now()));
  console.log(`Reading ${geo || "worldwide"} batch: ${ids.join(", ")}`);
  const [response] = await Promise.all([
    page.waitForResponse(r => {
      const url = new URL(r.url());
      if (url.pathname !== "/trends/api/widgetdata/comparedgeo") return false;
      const req = JSON.parse(url.searchParams.get("req") ?? "{}");
      // Single-term maps can finish first, so match the requested terms, not response order.
      return (req.geo?.country ?? "") === geo && req.comparisonItem?.length === ids.length
        && req.comparisonItem.every((item, i) => item.time === time
          && item.complexKeywordsRestriction?.keyword?.[0]?.value === ids[i]);
    }, { timeout: 45_000 }),
    page.goto(exploreUrl(ids, geo, time), { waitUntil: "domcontentloaded" }),
  ]);
  if (response.status() !== 200) throw new Error(`Google Trends regional comparison returned HTTP ${response.status()}. Stopping without publishing.`);
  const body = await response.text();
  const rows = JSON.parse(body.slice(body.indexOf("{"))).default?.geoMapData;
  if (!Array.isArray(rows) || !rows.length || rows.some(row => row.value?.length !== ids.length)) {
    throw new Error("Google Trends did not return a regional comparison for all batch topics.");
  }
  lastBatchFinished = Date.now();
  return { ids, rows };
}

async function main() {
  const [to, idFile = path("../data/search-interest-topics.json")] = Bun.argv.slice(2);
  if (!to || !/^\d{4}-\d{2}-\d{2}$/.test(to) || !(new Date(to).toJSON()?.startsWith(to))
    || to >= new Date().toISOString().slice(0, 10)) {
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
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    || join(homedir(), "Library/Caches/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-mac-arm64/chrome-headless-shell") });
  const wins = Object.fromEntries(topics.map(t => [t.id, 0]));
  let regions: Array<readonly [string, ReturnType<typeof rank>]>;
  let dominant: boolean;
  let national: ReturnType<typeof anchorScores> | undefined;
  try {
    const page = await browser.newPage({ userAgent, locale: "en-US" });
    const home = await page.goto(`${root}/trends/`, { waitUntil: "domcontentloaded" });
    if (!home?.ok()) throw new Error(`Google Trends home returned HTTP ${home?.status()}.`);
    await Bun.sleep(3000);
    const batches = [];
    for (const group of groups) batches.push(await readBatch(page, group, "US", time));
    regions = states.map(state => [state, rank(batches, `US-${state}`)] as const);
    for (const [, r] of regions) if (r.top && !r.tie) wins[r.top]++;
    const eligible = regions.filter(([, r]) => !r.lowData).length;
    if (!eligible) throw new Error("No state has enough comparable data. No map written.");
    dominant = Math.max(...Object.values(wins)) >= 0.8 * eligible;
    if (dominant) {
      const nationalBatches = [];
      for (const group of groups) nationalBatches.push(await readBatch(page, group, "", time));
      national = anchorScores(nationalBatches, "US");
      if (national.lowData) throw new Error("The national US row lacks enough data to compute standout. No map written.");
    }
  } finally {
    await browser.close();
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
  const url = exploreUrl(groups[0], "US", time);
  const data = {
    source: "Google Trends", url, window: { from, to }, fetched: new Date().toISOString(),
    method: method + (dominant ? " Standout compares each topic’s share of the fixed set with its US-wide share of that set." : ""),
    topics, states: stateData,
  };
  console.table(regions.map(([state, r]) => ({
    state, top: r.top ? labels[r.top] : "—", runnerUp: r.runnerUp ? labels[r.runnerUp] : "—",
    tie: r.tie, lowData: r.lowData,
    ...(national ? { standout: stateData[state].standout ? labels[stateData[state].standout] : "—" } : {}),
  })));
  console.table(topics.map(t => ({ topic: t.label, wins: wins[t.id] })));
  if (dominant) console.log("One topic won at least 80% of states with comparable data. Standout included.");
  await Bun.write(path("../site/data/search-interest.json"), JSON.stringify(data, null, 2) + "\n");
}
if (import.meta.main) await main();
