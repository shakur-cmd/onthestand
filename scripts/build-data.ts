import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { billParts, billUrl } from "./bill-url";
import { countVote } from "./issue-counts";
import { censusZipDirectory, censusZipUrl, zipDistricts } from "./zip-districts";

const directory = process.argv[2] ?? "site/data";
const maxVoteBytes = 1_600_000;
const rosterUrl = "https://unitedstates.github.io/congress-legislators/legislators-current.json";
const historicalUrl = "https://unitedstates.github.io/congress-legislators/legislators-historical.json";
const voteviewUrl = "https://voteview.com/static/data/out";
const billStatusUrl = "https://www.govinfo.gov/bulkdata/BILLSTATUS";
const chambers = ["senate", "house"] as const;
type Chamber = typeof chambers[number];
type Row = Record<string, string>;
type Legislator = {
  id: { bioguide: string; icpsr?: number };
  name: { first: string; middle?: string; last: string; suffix?: string; official_full?: string };
  terms: { type: "rep" | "sen"; state: string; party: string; district?: number; url?: string; phone?: string; contact_form?: string }[];
};

async function download(url: string, cache: string, maxAge = Infinity): Promise<string>;
async function download(url: string, cache: string, maxAge: number, optional: true): Promise<string | null>;
async function download(url: string, cache: string, maxAge = Infinity, optional = false) {
  const file = Bun.file(`.cache/${cache}`);
  if (maxAge && await file.exists() && Date.now() - file.lastModified < maxAge) return file.text();
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (optional && response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  const body = await response.text();
  if (cache.endsWith(".xml") && !body.includes("<billStatus")) throw new Error(`Invalid BILLSTATUS XML for ${url}`);
  await Bun.write(file, body);
  return body;
}

function* csv(input: string): Generator<Row> {
  const lines = input.matchAll(/(?:^|,|\r?\n)("(?:[^"]|"")*"|[^",\r\n]*)/g);
  let headers: string[] | undefined;
  let fields: string[] = [];
  for (const { 0: token, 1: raw, index } of lines) {
    if (token.startsWith("\n") || token.startsWith("\r\n")) {
      if (!headers) headers = fields;
      else {
        if (fields.length !== headers.length) throw new Error("Malformed Voteview CSV row");
        yield Object.fromEntries(headers.map((key, i) => [key, fields[i]]));
      }
      fields = [];
      if (!raw && index + token.length === input.length) break;
    }
    fields.push(raw.startsWith('"') ? raw.slice(1, -1).replaceAll('""', '"') : raw);
  }
  if (headers && fields.length) {
    if (fields.length !== headers.length) throw new Error("Malformed final Voteview CSV row");
    yield Object.fromEntries(headers.map((key, i) => [key, fields[i]]));
  }
}

function kind(question: string) {
  if (/cloture/i.test(question)) return "cloture";
  if (/nomination|confirmation/i.test(question)) return "nomination";
  if (/^(on (the|agreeing to the) amendment|on retaining division)/i.test(question)) return "amendment";
  if (/passage|^on the bill$|^on (the (joint |concurrent )?resolution|agreeing to the resolution)|^on (the )?motion to (suspend the rules and (pass|agree|concur)|concur)/i.test(question)) return "passage";
  if (/motion|previous question|quorum|journal|adjourn|point of order|decision of the chair|consideration of the resolution|^on the rule$/i.test(question)) return "procedural";
  return "other";
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
function xmlText(value?: string) {
  return value?.trim().replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, raw: string) => {
    const entity = raw.toLowerCase();
    return entities[entity] ?? String.fromCodePoint(entity.startsWith("#x")
      ? parseInt(entity.slice(2), 16) : Number(entity.slice(1)));
  }) || null;
}

function field(xml: string, tag: string) {
  return new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(xml)?.[1];
}

function items(xml: string, section: string, tag: string) {
  return [...(field(xml, section) ?? "").matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map(([, item]) => item);
}

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
function summaryPreview(text?: string) {
  const html = text?.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)?.[1] ?? xmlText(text);
  if (!html) return null;
  const plain = (xmlText(html.replace(/<\/?(?:p|li|ul|ol|div|br)\b[^>]*>/gi, "\n").replace(/<[^>]*>/g, "")) ?? "")
    .split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");

  let preview = "";
  let complete = 0;
  let pending = "";
  for (const { segment } of sentences.segment(plain)) {
    pending += segment;
    // The default segmenter splits legislative citations and abbreviations like “U.S. Department”.
    if (/\b(?:(?:[A-Z]\.)+|(?:Sec|Con|Res|No|Dr|Mr|Ms|Jr|Sr)\.)[ \t]+$/.test(segment)) continue;
    const sentence = pending.trim();
    pending = "";
    const next = [preview, sentence].filter(Boolean).join(" ");
    if (next.length > 300 && complete) break;
    // Some first sentences are longer than the hard limit. Keep an excerpt at a word boundary.
    if (next.length > 400) return next.slice(0, 300).replace(/\s+\S*$/, "") + "…";
    preview = next;
    if (/[.!?]["”’')\]]?$/.test(sentence) && ++complete === 2) break;
  }
  return preview || null;
}

async function billInfo(congress: number, type: string, number: string, maxAge: number) {
  const key = type + number;
  const xml = await download(`${billStatusUrl}/${congress}/${type}/BILLSTATUS-${congress}${key}.xml`, `bill-${congress === 119 ? "" : congress + "-"}${key}.xml`, maxAge);
  // The top-level fields have the same indentation as the bill's other direct children.
  const indent = xml.match(/^([ \t]+)<bill>/m)?.[1];
  const direct = new RegExp(`^(${indent ?? "  "}[ \\t]+)<(?:number|type|congress)>`, "m").exec(xml)?.[1];
  const issue = xmlText(direct && xml.match(new RegExp(`^${direct}<policyArea>\\s*<name>([^<]*)</name>`, "m"))?.[1]);
  const title = xmlText(direct && xml.match(new RegExp(`^${direct}<title>([^<]*)</title>`, "m"))?.[1]);
  // CRS legislative subjects ("Firearms and explosives") let plain-word search find bills whose titles don't say it.
  const subjectBlock = direct ? new RegExp(`^${direct}<subjects>([\\s\\S]*?)^${direct}</subjects>`, "m").exec(xml)?.[1] : undefined;
  const subjects = [...new Set(items(subjectBlock ?? "", "legislativeSubjects", "item")
    .map((item) => xmlText(field(item, "name"))).filter((name): name is string => !!name))].sort();
  if (!title) throw new Error(`Missing BILLSTATUS title for ${key}`);

  const update = (item: string) => field(item, "updateDate") ?? "";
  const action = (item: string) => field(item, "actionDate") ?? "";
  const latest = items(xml, "summaries", "summary").sort((a, b) =>
    action(b).localeCompare(action(a)) || update(b).localeCompare(update(a)))[0];
  const summary = latest ? summaryPreview(field(latest, "text")) : null;
  const short = items(xml, "titles", "item")
    // "Short Title(s) as Passed House for portions of this bill" names one section, not the bill (H.R. 2189, H.R. 8800).
    .filter((item) => /short title/i.test(field(item, "titleType") ?? "") && !/portions of this bill/i.test(field(item, "titleType") ?? ""))
    .sort((a, b) => update(b).localeCompare(update(a)))[0];
  return {
    issue,
    record: {
      title, shortTitle: short ? xmlText(field(short, "title")) : null,
      summary, summaryDate: summary ? action(latest) : null,
      summaryVersion: summary ? xmlText(field(latest, "versionCode")) : null,
      url: billUrl(congress, type, number),
      subjects,
    },
  };
}

const parties: Record<string, "D" | "R" | "I"> = { Democrat: "D", Republican: "R", Independent: "I" };
const partyCodes = { D: "100", R: "200", I: "328" } as const;
const voteviewParties = new Map(Object.entries(partyCodes).map(([party, code]) => [code as string, party]));
const cast = ".YYYNNNPP-";

function displayName(name: Legislator["name"]) {
  return name.official_full?.includes(name.last)
    ? name.official_full : [name.first, name.middle, name.last, name.suffix].filter(Boolean).join(" ");
}

function voteviewFile(chamber: Chamber, congress: number, file: string) {
  return `${chamber[0].toUpperCase()}${congress}_${file}.csv`;
}

async function loadRolls(congress: number) {
  return Promise.all(chambers.map(async (chamber) => {
    const file = voteviewFile(chamber, congress, "rollcalls");
    const raw = await download(`${voteviewUrl}/rollcalls/${file}`, file, 0, true);
    if (raw?.trim() && !/^\uFEFF?congress,chamber,rollnumber,/.test(raw)) throw new Error(`Invalid roll calls in ${file}`);
    return { chamber, congress, rollcalls: raw?.trim() ? [...csv(raw.replace(/^\uFEFF/, ""))] : [] };
  }));
}

async function selectRolls() {
  // The calendar bounds the search; a Congress isn't usable until Voteview has actual rows.
  const now = new Date();
  const year = now.getUTCFullYear();
  const scheduled = 1 + Math.floor((year - 1789) / 2);
  const rosterCongress = year % 2 && now < new Date(Date.UTC(year, 0, 3, 17)) ? scheduled - 1 : scheduled;
  for (let congress = scheduled; congress >= 2; congress--) {
    const latest = await loadRolls(congress);
    if (!latest.some(({ rollcalls }) => rollcalls.length)) continue;
    const previous = latest.some(({ rollcalls }) => rollcalls.length < 200) ? await loadRolls(congress - 1) : [];
    return { congress, rosterCongress, rolls: [...previous.filter(({ chamber, rollcalls }) =>
      rollcalls.length && latest.find((input) => input.chamber === chamber)!.rollcalls.length < 200),
    ...latest.filter(({ rollcalls }) => rollcalls.length)] };
  }
  throw new Error("Voteview has no Congress with published roll calls");
}

async function loadZipCrosswalk(congress: number) {
  let url = censusZipUrl;
  let zipDistrictsCongress = 119;
  if (congress >= 120) {
    const listing = await download(censusZipDirectory, "census-cd-sld.html", 0);
    const files = [...listing.matchAll(/href="(tab20_(?:cd(\d+)20_zcta520|zcta520_cd(\d+)20)_natl\.txt)"/gi)]
      .map(([, file, first, second]) => ({ file, congress: Number(first ?? second) }))
      .filter((match) => match.congress >= 120 && match.congress <= congress)
      .sort((a, b) => b.congress - a.congress);
    if (files.length) {
      url = new URL(files[0].file, censusZipDirectory).href;
      zipDistrictsCongress = files[0].congress;
    }
  }
  return {
    url, zipDistrictsCongress,
    data: zipDistricts(await download(url, url.split("/").at(-1)!), zipDistrictsCongress),
  };
}

await mkdir(".cache", { recursive: true });
const [{ congress, rosterCongress, rolls }, roster, historical] = await Promise.all([
  selectRolls(),
  download(rosterUrl, "legislators-current.json", 0).then((body) => JSON.parse(body) as Legislator[]),
  download(historicalUrl, "legislators-historical.json", 0).then((body) => JSON.parse(body) as Legislator[]),
]);
const [crosswalk, ...inputs] = await Promise.all([
  loadZipCrosswalk(rosterCongress),
  ...rolls.map(async (input) => {
    const [votes, members] = await Promise.all(["votes", "members"].map((kind) => {
      const file = voteviewFile(input.chamber, input.congress, kind);
      return download(`${voteviewUrl}/${kind}/${file}`, file, 0);
    }));
    return { ...input, votes, members: [...csv(members)] };
  }),
]);

const billKey = (session: number, bill: string) => session === congress ? bill : `${session}-${bill}`;
const keys = new Map<string, { congress: number; type: string; number: string }>();
for (const input of inputs) {
  for (const { bill_number } of input.rollcalls) {
    const parts = billParts(bill_number);
    if (parts) keys.set(billKey(input.congress, bill_number), { congress: input.congress, ...parts });
  }
}
const bills = new Map<string, Awaited<ReturnType<typeof billInfo>>>();
const pending = [...keys].sort(([a], [b]) => a.localeCompare(b));
console.log(`Looking up ${keys.size} voted-on bills`);
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < pending.length) {
    const [key, { congress: session, type, number }] = pending[next++];
    const maxAge = session >= rosterCongress - 1 ? 7 * 24 * 60 * 60 * 1000 : Infinity;
    bills.set(key, await billInfo(session, type, number, maxAge));
  }
}));

const members = [];
const currentIds = new Set(roster.map(({ id }) => id.bioguide));
const historicalNames = new Map(historical.map(({ id, name }) => [id.bioguide, name]));
const formerService = new Map<string, { row: Row; chamber: Chamber; date: string }>();
const overrides = await Bun.file("site/data/overrides.json").json();
const issueCounts = new Map<string, number>();
const votesThrough: Partial<Record<Chamber, string>> = {};
const output: Record<string, unknown> = {};
let missingBill = 0;
let missingPolicy = 0;
for (const chamber of chambers) {
  const segments = inputs.filter((input) => input.chamber === chamber);
  const byBio = Map.groupBy(segments.toReversed().flatMap(({ members }) => members), (row) => row.bioguide_id);
  const slots = new Map<string, number>();
  const order: string[] = [];
  for (const { id: { bioguide, icpsr }, name, terms } of roster) {
    const term = terms.at(-1)!;
    if ((term.type === "sen" ? "senate" : "house") !== chamber) continue;
    const matches = byBio.get(bioguide) ?? [];
    const party = parties[term.party];
    if (!party) throw new Error(`Unexpected party ${term.party} for ${bioguide}`);
    const preferredMatch = matches.find((row) => row.party_code === partyCodes[party]) ?? matches[0];
    if (!preferredMatch) console.warn(`No ${chamber} Voteview member row for ${bioguide} (${name.first} ${name.last})`);
    slots.set(bioguide, order.push(bioguide) - 1);
    members.push({
      id: bioguide, icpsr: preferredMatch ? Number(preferredMatch.icpsr) : icpsr ?? null,
      name: displayName(name), first: name.first, last: name.last, party, state: term.state,
      district: term.district ?? null, chamber, current: true, url: term.url, phone: term.phone, contactForm: term.contact_form ?? null,
    });
  }

  const segmentsWithBallots = segments.map(({ congress, rollcalls, votes, members: voteview }) => {
    const byIcpsr = new Map(voteview.map((row) => [row.icpsr, row]));
    const ballots = new Map(rollcalls.map(({ rollnumber, date }) => [rollnumber, { date, pos: [] as string[] }]));
    for (const { rollnumber, icpsr, cast_code } of csv(votes)) {
      const row = byIcpsr.get(icpsr);
      // Voteview records presidential positions for support scores, not as actual votes.
      if (row?.chamber === "President") continue;
      if (!row?.bioguide_id || row.chamber.toLowerCase() !== chamber) {
        throw new Error(`Unmapped ${chamber} voter ICPSR ${icpsr}`);
      }
      const id = row.bioguide_id;
      // The same person can have multiple ICPSR IDs after a party change.
      let i = slots.get(id);
      if (i === undefined) {
        i = order.push(id) - 1;
        slots.set(id, i);
      }
      const ballot = ballots.get(rollnumber);
      const value = cast[Number(cast_code)];
      if (!ballot || !value || cast_code === "") throw new Error(`Invalid cast in ${chamber} roll ${rollnumber}`);
      const { date, pos } = ballot;
      if (!currentIds.has(id)) {
        const serviceDate = value === "." ? "" : date;
        if (serviceDate >= (formerService.get(id)?.date ?? "")) {
          formerService.set(id, { row, chamber, date: serviceDate });
        }
      }
      if (pos[i] && value !== "." && pos[i] !== value) throw new Error(`Conflicting casts for ${id} on ${chamber} roll ${rollnumber}`);
      if (value !== ".") pos[i] = value;
    }
    return { congress, rollcalls, ballots };
  });

  output[`votes-${chamber}.json`] = {
    members: order,
    votes: segmentsWithBallots.flatMap(({ congress: session, rollcalls, ballots }) => rollcalls.map((row) => {
      const bill = row.bill_number || null;
      const key = bill ? billKey(session, bill) : null;
      const info = key ? bills.get(key) : undefined;
      const nomination = bill?.startsWith("PN");
      if (!nomination && !info) missingBill++;
      if (info && !info.issue) missingPolicy++;
      const issue = nomination ? "Nominations" : info?.issue ?? "Other";
      const id = `${chamber[0]}${session}-${row.rollnumber}`;
      countVote(issueCounts, overrides, id, key, issue);
      if (!votesThrough[chamber] || row.date > votesThrough[chamber]) votesThrough[chamber] = row.date;
      const { pos } = ballots.get(row.rollnumber)!;
      return {
        id, chamber, congress: session, roll: Number(row.rollnumber),
        // Chamber clerks number votes per session; these build the link to the official record.
        session: Number(row.session), clerkRoll: Number(row.clerk_rollnumber),
        date: row.date, question: row.vote_question, result: row.vote_result, desc: row.vote_desc || row.dtl_desc,
        bill, ...(info && key !== bill ? { billKey: key } : {}), billTitle: info?.record.title ?? null, issue, kind: kind(row.vote_question),
        yea: Number(row.yea_count), nay: Number(row.nay_count),
        pos: order.map((_, i) => pos[i] ?? ".").join(""),
      };
    })),
  };
}

output["bills.json"] = Object.fromEntries([...keys.keys()].sort().map((key) => [key, bills.get(key)!.record]));
for (const [id, { row, chamber }] of formerService) {
  const [last, given] = row.bioname.split(", ");
  const name = historicalNames.get(id) ?? { first: given, last };
  const party = voteviewParties.get(row.party_code);
  if (!party) throw new Error(`Unexpected Voteview party ${row.party_code} for ${id}`);
  members.push({
    id, icpsr: Number(row.icpsr), name: displayName(name), first: name.first, last: name.last,
    party, state: row.state_abbrev, district: chamber === "house" ? Number(row.district_code) : null,
    chamber, current: false,
  });
}
output["members.json"] = members;
output["zip-districts.json"] = crosswalk.data;
output["issues.json"] = [...issueCounts].map(([name, count]) => ({ name, count }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
const congresses = [...new Set(inputs.map((input) => input.congress))].sort((a, b) => a - b);
output["meta.json"] = {
  generated: new Date().toISOString(), currentCongress: congress, rosterCongress, congresses, votesThrough,
  zipDistrictsCongress: crosswalk.zipDistrictsCongress,
  sources: ["https://voteview.com/data", ...congresses.map((session) => `${billStatusUrl}/${session}`),
    rosterUrl, historicalUrl, crosswalk.url],
};

const serialized = Object.entries(output).map(([name, data]) => [name, JSON.stringify(data) + "\n"] as const);
for (const [name, data] of serialized) {
  if (name.startsWith("votes-") && Buffer.byteLength(data) >= maxVoteBytes) {
    throw new Error(`${name} exceeds the ${maxVoteBytes}-byte limit`);
  }
}
await mkdir(directory, { recursive: true });
for (const [name, data] of serialized) {
  const bytes = await Bun.write(join(directory, name), data);
  console.log(`${name}: ${bytes} bytes`);
}
console.log(`Other: ${issueCounts.get("Other") ?? 0} votes (${missingBill} without a resolved bill, ${missingPolicy} without a policy area)`);
