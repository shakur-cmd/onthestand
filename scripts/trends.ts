import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { readdir, stat } from "node:fs/promises";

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
const method = "US Google Web Search, all categories. Compared regional shares divided by the shared Education share in each batch and geography. Education = 100. Shares under 5 for the anchor or missing/nonpositive topic shares make a region low data. A share Google reports as under 1% counts as 0.5 and cannot be a state's standout. Top two within 5% of the top score are tied.";
// Google reports small shares as "<1%". Such a topic can never lead, so it should not blank out the whole state.
export const share = (cell: string) => /^<1%?$/.test(cell) ? 0.5 : /^\d+(?:\.\d+)?%?$/.test(cell) ? Number(cell.replace(/%$/, "")) : NaN;
const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

type Row = { geoCode: string; value: number[]; hasData?: boolean[] };
type Batch = { ids: string[]; rows: Row[] };

export function anchorScores(batches: Batch[], geoCode: string, minAnchor = 5) {
  const scores: Record<string, number> = {};
  const small: string[] = [];
  let lowData = false;
  for (const { ids, rows } of batches) {
    const row = rows.find(row => row.geoCode === geoCode);
    const anchor = row?.value?.[0];
    if (!row || !Number.isFinite(anchor) || anchor! < minAnchor || row.hasData?.[0] === false) {
      lowData = true;
      continue;
    }
    ids.forEach((id, i) => {
      const share = row.value[i];
      if (!Number.isFinite(share) || share <= 0 || row.hasData?.[i] === false) lowData = true;
      else scores[id] = 100 * share / anchor!;
      if (share < 1) small.push(id);
    });
  }
  return { scores, lowData, small };
}

// A state's standout: the topic whose share of the fixed set is the largest multiple of its national share, above 1,
// and at least 5% clear of the next. A topic under 1% in the state is left out: a ratio of tiny shares is noise.
export function standout(r: { scores: Record<string, number>; small: string[]; lowData: boolean }, national: Record<string, number>) {
  if (r.lowData) return null;
  const total = Object.values(r.scores).reduce((a, b) => a + b, 0);
  const nationalTotal = Object.values(national).reduce((a, b) => a + b, 0);
  const ranked = Object.keys(r.scores).filter(id => !r.small.includes(id))
    .map(id => [id, (r.scores[id] / total) / (national[id] / nationalTotal)] as const).sort((a, b) => b[1] - a[1]);
  const [best, next] = ranked;
  return best && best[1] > 1 && (!next || next[1] < best[1] * 0.95) ? best[0] : null;
}

// The national baseline: each topic's mean over the timeline. A first week that starts before the window holds days
// outside it, so only weeks starting inside the window count.
export function meanFrom(points: [number, number[]][], from: string) {
  const inside = points.filter(([date]) => date >= Date.parse(from)).map(([, values]) => values);
  return inside[0].map((_, i) => inside.reduce((sum, values) => sum + values[i], 0) / inside.length);
}

export function rank(batches: Batch[], geoCode: string) {
  const { scores, lowData, small } = anchorScores(batches, geoCode);
  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [first, second] = ranked;
  if (lowData || !second) return { scores, small, lowData: true, top: null, runnerUp: null, tie: false };
  return { scores, small, lowData: false, top: first[0], runnerUp: second[0], tie: second[1] >= first[1] * 0.95 };
}

const root = "https://trends.google.com";
function exploreUrl(ids: string[], geo: string, time: string) {
  return `${root}/trends/explore?${new URLSearchParams({ date: time, geo, q: ids.join(","), hl: "en-US" })}`;
}

const stateNames = "Alaska|Alabama|Arkansas|Arizona|California|Colorado|Connecticut|District of Columbia|Delaware|Florida|Georgia|Hawaii|Iowa|Idaho|Illinois|Indiana|Kansas|Kentucky|Louisiana|Massachusetts|Maryland|Maine|Michigan|Minnesota|Missouri|Mississippi|Montana|North Carolina|North Dakota|Nebraska|New Hampshire|New Jersey|New Mexico|Nevada|New York|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Virginia|Vermont|Washington|Wisconsin|West Virginia|Wyoming".split("|");
const stateCodes = new Map(stateNames.map((name, i) => [name.toLowerCase(), states[i]]));
const topicAliases: Record<string, string> = { Taxes: "Tax", Military: "Armed forces" };

function csvLine(line: string) {
  return [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^",]*))(?=,|$)/g)]
    .map(([, quoted, plain]) => (quoted?.replace(/""/g, '"') ?? plain).trim());
}

function dateKey(input: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const us = input.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (!us) return null;
  const [, month, day, year] = us;
  return `${year.length === 2 ? "20" : ""}${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

async function readExports(dir: string, groups: string[][], labels: Record<string, string>, from: string, to: string) {
  const maps = new Map<number, Batch>();
  const timelines = new Map<number, Batch>();
  const exportDates: string[] = [];
  const day = 86_400_000;
  for (const name of await readdir(dir)) {
    const kind = /^(geoMap|multiTimeline).*\.csv$/i.exec(name)?.[1].toLowerCase();
    if (!kind) continue;
    const file = join(dir, name);
    const lines = (await Bun.file(file).text()).replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim());
    if (lines[0]?.trim().toLowerCase() === "category: all categories") lines.shift();
    const [axis, ...headers] = csvLine(lines.shift() ?? "");
    const regional = kind === "geomap";
    if (!(regional ? /^(region|subregion|state)$/i : /^(week|day|date)$/i).test(axis ?? "")) {
      throw new Error(`${name}: unexpected CSV header.`);
    }
    const columns = headers.map(header => {
      const field = header.match(/^(.*?)(?:\s*:\s*|\s+)\(([^()]*)\)$/);
      if (!field) throw new Error(`${name}: expected an annotated topic header: ${header}`);
      const [, label, annotation] = field;
      const date = "(\\d{4}-\\d{2}-\\d{2}|\\d{1,2}/\\d{1,2}/\\d{2,4})";
      const range = annotation.match(new RegExp(`^${date}\\s*[-–—]\\s*${date}$`));
      if (range ? dateKey(range[1]) !== from || dateKey(range[2]) !== to
        : regional || !/^United States$/i.test(annotation)) {
        throw new Error(`${name}: expected ${from} through ${to}, got (${annotation}).`);
      }
      return label.trim().toLowerCase();
    });
    const matches = groups.map((ids, index) => ({ ids, index, indexes: ids.map(id =>
      columns.findIndex(label => [labels[id], topicAliases[labels[id]]].some(alias => alias?.toLowerCase() === label)),
    ) })).filter(({ ids, indexes }) => ids.length === columns.length && new Set(indexes).size === ids.length && !indexes.includes(-1));
    if (matches.length !== 1) throw new Error(`${name}: topic columns do not match a configured batch.`);
    const { ids, index, indexes } = matches[0];
    const collection = regional ? maps : timelines;
    if (collection.has(index)) throw new Error(`${name}: duplicate batch ${index + 1}. Use a directory containing only these six exports.`);
    const rows: Row[] = [];
    const byDate = new Map<number, number[]>();
    for (const line of lines) {
      const [key, ...cells] = csvLine(line);
      if (cells.length !== columns.length) throw new Error(`${name}: wrong column count for ${key}.`);
      const values = indexes.map(i => share(cells[i]));
      if (values.some(value => value > 100)) throw new Error(`${name}: score above 100 for ${key}.`);
      if (regional) {
        const code = stateCodes.get(key.toLowerCase());
        if (!code) continue;
        const geoCode = `US-${code}`;
        if (rows.some(row => row.geoCode === geoCode)) throw new Error(`${name}: duplicate region ${key}.`);
        rows.push({ geoCode, value: values });
      } else {
        const date = Date.parse(dateKey(key) ?? "");
        if (!Number.isFinite(date) || byDate.has(date)) throw new Error(`${name}: invalid or duplicate date ${key}.`);
        byDate.set(date, values);
      }
    }
    if (!regional) {
      const dates = [...byDate.keys()].sort((a, b) => a - b);
      const step = /^week$/i.test(axis) ? 7 * day : day;
      if (dates.length < 2 || dates.some((date, i) => i > 0 && date - dates[i - 1] !== step)
        || dates[0] <= Date.parse(from) - step || dates[0] >= Date.parse(from) + step
        || dates.at(-1)! <= Date.parse(to) - step || dates.at(-1)! > Date.parse(to)) {
        throw new Error(`${name}: timeline dates do not cover ${from} through ${to}.`);
      }
      rows.push({ geoCode: "US", value: meanFrom([...byDate], from) });
    }
    if (!rows.length) throw new Error(`${name}: no matching rows.`);
    collection.set(index, { ids, rows });
    exportDates.push((await stat(file)).mtime.toISOString().slice(0, 10));
  }
  for (const [i] of groups.entries()) {
    if (!maps.has(i) || !timelines.has(i)) throw new Error(`Missing ${!maps.has(i) ? "geoMap" : "multiTimeline"} CSV for batch ${i + 1}.`);
  }
  return { batches: groups.map((_, i) => maps.get(i)!), timelineBatches: groups.map((_, i) => timelines.get(i)!),
    exportDates: [...new Set(exportDates)].sort() };
}

// The same two charts the manual exports hold, fetched through SerpApi (Google blocks scripted requests to Trends).
// Each response is saved to `dir` so a run can be checked or replayed later.
async function fetchSerpApi(dir: string, groups: string[][], from: string, to: string) {
  const key = process.env.SERPAPI_KEY;
  if (!key) throw new Error("Set SERPAPI_KEY.");
  const day = 86_400_000;
  const get = async (ids: string[], kind: "GEO_MAP" | "TIMESERIES", i: number) => {
    const params = new URLSearchParams({ engine: "google_trends", q: ids.join(","), geo: "US", date: `${from} ${to}`, data_type: kind, api_key: key });
    if (kind === "GEO_MAP") params.set("region", "REGION");
    // The key rides in the URL, and a network error (while connecting or while reading the body) would print that
    // URL, so it is replaced with our own.
    let res: Response, body: any;
    try {
      res = await fetch(`https://serpapi.com/search.json?${params}`);
      body = await res.json();
    } catch {
      throw new Error(`SerpApi ${kind} batch ${i + 1}: network error`);
    }
    await Bun.write(join(dir, `batch${i + 1}-${kind}.json`), JSON.stringify({ ...body, search_parameters: { ...body.search_parameters, api_key: undefined } }, null, 2));
    if (!res.ok || body.error) throw new Error(`SerpApi ${kind} batch ${i + 1}: ${body.error ?? res.status}`);
    return body;
  };
  // Percent strings, read exactly as the CSV cells are.
  const valuesFor = (ids: string[], values: { query: string; value: string }[], where: string) => ids.map(id => {
    const v = values.find(x => x.query === id);
    if (!v) throw new Error(`${where}: no value for ${id}.`);
    const n = share(v.value);
    if (n > 100) throw new Error(`${where}: score above 100 for ${id}.`);
    return n;
  });
  const batches: Batch[] = [];
  const timelineBatches: Batch[] = [];
  for (const [i, ids] of groups.entries()) {
    const map = await get(ids, "GEO_MAP", i);
    const rows = (map.compared_breakdown_by_region ?? [])
      .filter((r: { geo: string }) => states.includes(r.geo.replace(/^US-/, "")))
      .map((r: { geo: string; values: { query: string; value: string }[] }) => ({ geoCode: r.geo, value: valuesFor(ids, r.values, `batch ${i + 1} ${r.geo}`) }));
    if (rows.length < 45) throw new Error(`batch ${i + 1}: only ${rows.length} states returned.`);
    batches.push({ ids, rows });
    const line = await get(ids, "TIMESERIES", i);
    const points = (line.interest_over_time?.timeline_data ?? []) as { timestamp: string; values: { query: string; value: string }[] }[];
    const dates = points.map(p => Number(p.timestamp) * 1000);
    const step = 7 * day;
    if (dates.length < 2 || dates.some((d, j) => j > 0 && d - dates[j - 1] !== step)
      || dates[0] <= Date.parse(from) - step || dates[0] >= Date.parse(from) + step
      || dates.at(-1)! <= Date.parse(to) - step || dates.at(-1)! > Date.parse(to)) {
      throw new Error(`batch ${i + 1}: weekly timeline does not cover ${from} through ${to}.`);
    }
    const weeks = points.map((p, j) => [dates[j], valuesFor(ids, p.values, `batch ${i + 1} week ${j + 1}`)] as [number, number[]]);
    timelineBatches.push({ ids, rows: [{ geoCode: "US", value: meanFrom(weeks, from) }] });
  }
  return { batches, timelineBatches, exportDates: [new Date().toISOString().slice(0, 10)] };
}

async function main() {
  const [to, mode, dir] = Bun.argv.slice(2);
  if (!["--from-csv", "--from-serpapi"].includes(mode) || !dir || !to || !/^\d{4}-\d{2}-\d{2}$/.test(to) || !(new Date(to).toJSON()?.startsWith(to))
    || to >= new Date().toISOString().slice(0, 10)) {
    throw new Error("Usage: bun scripts/trends.ts YYYY-MM-DD --from-csv <dir> | --from-serpapi <dir to save responses> (end before today UTC)");
  }
  const fromDate = new Date(to);
  fromDate.setUTCFullYear(fromDate.getUTCFullYear() - 1);
  if (to.endsWith("-02-29")) fromDate.setUTCDate(0);
  const from = fromDate.toISOString().slice(0, 10);
  const time = `${from} ${to}`;
  const idsByLabel = await Bun.file(path("../data/search-interest-topics.json")).json();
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
  const serp = mode === "--from-serpapi";
  const { batches, timelineBatches, exportDates } = serp ? await fetchSerpApi(dir, groups, from, to) : await readExports(dir, groups, labels, from, to);
  const regions = states.map(state => [state, rank(batches, `US-${state}`)] as const);
  const wins = Object.fromEntries(topics.map(t => [t.id, 0]));
  for (const [, r] of regions) if (r.top && !r.tie) wins[r.top]++;
  const eligible = regions.filter(([, r]) => !r.lowData).length;
  if (!eligible) throw new Error("No state has enough comparable data. No map written.");
  const dominant = Math.max(...Object.values(wins)) >= 0.8 * eligible;
  // Timeline scores use a different scale from regional percentages.
  const national = dominant ? anchorScores(timelineBatches, "US", Number.MIN_VALUE) : undefined;
  if (national && Object.keys(national.scores).length !== topics.length) {
    throw new Error("Timeline exports lack enough data to compute standout. No map written.");
  }
  const stateData = Object.fromEntries(regions.map(([state, { small, ...r }]) =>
    [state, national ? { ...r, standout: standout({ ...r, small }, national.scores) } : r]));
  const url = exploreUrl(groups[0], "US", time);
  const data = {
    source: "Google Trends", url, window: { from, to }, fetched: new Date().toISOString(),
    exportDates,
    method: (serp ? `Google Trends data fetched through SerpApi on ${exportDates[0]}. ` : `Manual Google Trends CSV exports dated ${exportDates.join(", ")} (UTC file modification dates). `) + method
      + (dominant ? " Standout compares each topic’s share of the fixed set with the share calculated from US timeline means divided by the same-batch Education mean." : ""),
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
