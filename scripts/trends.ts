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
const method = "US Google Web Search, all categories. Compared regional shares divided by the shared Education share in each batch and geography. Education = 100. Shares under 5 for the anchor or missing/nonpositive topic shares make a region low data. Top two within 5% of the top score are tied.";
const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

type Row = { geoCode: string; value: number[]; hasData?: boolean[] };
type Batch = { ids: string[]; rows: Row[] };

export function anchorScores(batches: Batch[], geoCode: string, minAnchor = 5) {
  const scores: Record<string, number> = {};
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
      const values = indexes.map(i => /^\d+(?:\.\d+)?%?$/.test(cells[i]) ? Number(cells[i].replace(/%$/, "")) : NaN);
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
      rows.push({ geoCode: "US", value: ids.map((_, i) =>
        [...byDate.values()].reduce((sum, values) => sum + values[i], 0) / dates.length) });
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

async function main() {
  const [to, mode, dir] = Bun.argv.slice(2);
  if (mode !== "--from-csv" || !dir || !to || !/^\d{4}-\d{2}-\d{2}$/.test(to) || !(new Date(to).toJSON()?.startsWith(to))
    || to >= new Date().toISOString().slice(0, 10)) {
    throw new Error("Usage: bun scripts/trends.ts YYYY-MM-DD --from-csv <dir> (end before today UTC)");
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
  const { batches, timelineBatches, exportDates } = await readExports(dir, groups, labels, from, to);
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
    exportDates,
    method: `Manual Google Trends CSV exports dated ${exportDates.join(", ")} (UTC file modification dates). ${method}`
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
