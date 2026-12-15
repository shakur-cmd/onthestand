import { join } from "node:path";
import { billParts, billUrl } from "./bill-url";
import { countVote } from "./issue-counts";
import { censusZipDirectory } from "./zip-districts";

const directory = process.argv[2] ?? "site/data";
const states = new Set("AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const delegates = new Set(["AS", "DC", "GU", "MP", "PR", "VI"]);
const kinds = new Set(["passage", "amendment", "cloture", "procedural", "nomination", "other"]);
const date = /^\d{4}-\d{2}-\d{2}$/;

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function read(file: string) {
  return Bun.file(join(directory, file)).json();
}

try {
  const [members, issues, meta, bills, zips, overrides] = await Promise.all([
    read("members.json"), read("issues.json"), read("meta.json"), read("bills.json"), read("zip-districts.json"), read("overrides.json"),
  ]);
  check(bills && typeof bills === "object" && !Array.isArray(bills), "Expected a bills object");
  const unreferenced = new Set(Object.keys(bills));
  const { currentCongress, rosterCongress, congresses, zipDistrictsCongress } = meta;
  check(Number.isInteger(currentCongress) && Number.isInteger(rosterCongress) && Array.isArray(congresses) &&
    (JSON.stringify(congresses) === JSON.stringify([currentCongress]) ||
      JSON.stringify(congresses) === JSON.stringify([currentCongress - 1, currentCongress])),
    "Invalid meta Congress selection");
  check(Number.isFinite(Date.parse(meta.generated)) && Number.isInteger(zipDistrictsCongress) &&
    zipDistrictsCongress >= 119 && zipDistrictsCongress <= rosterCongress && Array.isArray(meta.sources) &&
    meta.sources.some((source: string) => source.startsWith(censusZipDirectory) &&
      new RegExp(`(?:cd${zipDistrictsCongress}20_zcta520|zcta520_cd${zipDistrictsCongress}20)_natl\\.txt$`).test(source)),
    "Invalid meta ZIP source or generation date");
  for (const [key, entry] of Object.entries(bills)) {
    const previous = key.startsWith(`${currentCongress - 1}-`);
    const parts = billParts(previous ? key.slice(key.indexOf("-") + 1) : key);
    check(parts && entry && typeof entry === "object", `Invalid bill entry: ${key}`);
    const { title, shortTitle, summary, summaryDate, summaryVersion, url } = entry as Record<string, unknown>;
    check(url === billUrl(previous ? currentCongress - 1 : currentCongress, parts.type, parts.number), `Invalid Congress.gov URL for ${key}`);
    check(typeof title === "string" && title.trim() &&
      (shortTitle === null || (typeof shortTitle === "string" && shortTitle.trim())), `Invalid title for ${key}`);
    check(summary === null || (typeof summary === "string" && summary.trim()), `Invalid summary for ${key}`);
    if (typeof summary === "string") {
      check(!/<(?:\/?[a-z]|!|\?)[^>]*>/i.test(summary), `Summary contains HTML for ${key}`);
      check(summary.length <= 400, `Summary exceeds 400 characters for ${key}`);
      check(typeof summaryDate === "string" && date.test(summaryDate) &&
        typeof summaryVersion === "string" && summaryVersion.trim(), `Invalid CRS summary version for ${key}`);
    } else {
      check(summaryDate === null && summaryVersion === null, `CRS metadata without a summary for ${key}`);
    }
  }
  check(Array.isArray(members) && Array.isArray(issues), "Expected members and issues arrays");
  const byId = new Map(members.map((member) => [member.id, member]));
  check(byId.size === members.length, "Duplicate member IDs");
  for (const { id, icpsr, name, first, last, state, chamber, district, party, current, url, phone } of members) {
    check(/^[A-Z]\d{6}$/.test(id) && (icpsr === null || (Number.isInteger(icpsr) && icpsr > 0)), `Invalid member ID: ${id}`);
    check([name, first, last].every((value) => typeof value === "string" && value.trim()), `Invalid name for ${id}`);
    check(chamber === "senate" || chamber === "house", `Invalid chamber for ${id}`);
    check(states.has(state) || (chamber === "house" && delegates.has(state)), `Invalid state or territory for ${id}: ${state}`);
    check(chamber === "senate" ? district === null : Number.isInteger(district) && district >= 0, `Invalid district for ${id}`);
    check(typeof current === "boolean", `Invalid current flag for ${id}`);
    check(["D", "R", "I"].includes(party), `Invalid party for ${id}`);
    check([url, phone].every((value) => value === undefined || typeof value === "string"), `Invalid contact for ${id}`);
  }

  const senators = members.filter((member) => member.current && member.chamber === "senate");
  check(senators.length >= 95 && [...states].every((state) => senators.filter((member) => member.state === state).length <= 2),
    `Unexpected Senate roster: ${senators.length} current senators`);
  const house = members.filter((member) => member.current && member.chamber === "house");
  const voting = house.filter((member) => states.has(member.state));
  check(voting.length >= 425 && voting.length <= 435, `Expected approximately 435 voting House members, found ${voting.length}`);
  check(new Set(house.map(({ state, district }) => `${state}-${district}`)).size === house.length, "Duplicate House districts");

  check(zips && typeof zips === "object" && !Array.isArray(zips), "Expected a ZIP lookup object");
  const zipCount = Object.keys(zips).length;
  check(zipCount > 33_000, `Incomplete ZIP lookup: ${zipCount} ZCTAs`);
  for (const [zip, districts] of Object.entries(zips)) {
    check(/^\d{5}$/.test(zip) && Array.isArray(districts) && districts.length, `Invalid ZIP lookup: ${zip}`);
    const seen = new Set<string>();
    for (const district of districts) {
      check(Array.isArray(district) && district.length === 2, `Invalid district pair for ZIP ${zip}`);
      const [state, number] = district;
      const key = `${state}-${number}`;
      check((states.has(state) || delegates.has(state)) && Number.isInteger(number) && number >= 0 &&
        number <= 52 && (!delegates.has(state) || number === 0) && !seen.has(key), `Invalid or duplicate ZIP district: ${zip} ${key}`);
      seen.add(key);
    }
  }

  const sessions = new Set<number>();
  const counts = new Map<string, number>();
  const seen = new Set<string>();
  const filedIssues = new Set<string>();
  for (const chamber of ["senate", "house"]) {
    const path = join(directory, `votes-${chamber}.json`);
    const file = Bun.file(path);
    const { members: order, votes } = await file.json();
    check(file.size < 1_600_000, `${path} exceeds the vote file budget`);
    const expected = members.filter((member) => member.chamber === chamber);
    check(Array.isArray(order) && new Set(order).size === order.length &&
      order.every((id) => byId.has(id)) && expected.every(({ id }) => order.includes(id)), `Invalid ${chamber} member order`);
    check(Array.isArray(votes) && votes.length > 0, `No votes for ${chamber}`);
    let latest = "";
    let currentCount = 0;
    let previousCount = 0;
    for (const vote of votes) {
      const { id, congress, roll, pos, yea, nay, issue, bill, billTitle } = vote;
      check(congresses.includes(congress) && Number.isInteger(roll) && roll > 0 && id === `${chamber[0]}${congress}-${roll}` &&
        !seen.has(id) && vote.chamber === chamber, `Invalid or duplicate roll: ${id}`);
      seen.add(id);
      sessions.add(congress);
      if (congress === currentCongress) currentCount++;
      else previousCount++;
      check(typeof pos === "string" && pos.length === order.length, `${id} pos length must equal ${order.length}`);
      check(/^[YNP.\-]+$/.test(pos), `${id} pos contains invalid characters`);
      check(Number.isInteger(yea) && yea === (pos.match(/Y/g)?.length ?? 0), `${id} Y casts do not match yea count ${yea}`);
      check(Number.isInteger(nay) && nay === (pos.match(/N/g)?.length ?? 0), `${id} N casts do not match nay count ${nay}`);
      check(typeof issue === "string" && issue.trim(), `${id} is missing an issue`);
      check(date.test(vote.date) && kinds.has(vote.kind) &&
        [bill, billTitle].every((value) => value === null || typeof value === "string") &&
        [vote.question, vote.result, vote.desc].every((value) => typeof value === "string"), `${id} has malformed vote metadata`);
      if (bill && !/^PN[1-9][0-9]*$/.test(bill)) {
        const key = congress === currentCongress ? bill : `${congress}-${bill}`;
        check((vote.billKey ?? bill) === key && Object.hasOwn(bills, key) &&
          bills[key].title === billTitle, `${id} references missing or mismatched bill ${key}`);
        unreferenced.delete(key);
      }
      filedIssues.add(issue);
      countVote(counts, overrides, id, vote.billKey ?? bill, issue);
      if (vote.date > latest) latest = vote.date;
    }
    check((currentCount < 200) === (previousCount > 0), `Incorrect previous-Congress coverage in ${chamber}`);
    check(meta.votesThrough?.[chamber] === latest, `Incorrect ${chamber} votesThrough date`);
    const former = order.filter((id) => {
      const member = byId.get(id);
      return !member.current || member.chamber !== chamber;
    }).length;
    console.log(`${chamber}: ${order.length} member slots (${former} former in this chamber), ${votes.length} votes through ${latest} with exact tallies`);
  }
  for (const id of Object.keys(overrides.votes ?? {})) {
    check(seen.has(id), `Unknown vote override: ${id}`);
    const { displayTitle, issue, alsoIssues = [], why, source, ...unknown } = overrides.votes[id];
    // A misspelled field would otherwise be ignored and leave the wrong title on the vote.
    check(!Object.keys(unknown).length, `Unknown field for ${id}: ${Object.keys(unknown)}`);
    check(displayTitle === undefined || (typeof displayTitle === "string" && displayTitle.trim()), `Invalid displayTitle for ${id}`);
    check(typeof why === "string" && why.trim(), `Missing why for ${id}`);
    check(typeof source === "string" && source.startsWith("https://") && URL.canParse(source), `Invalid source for ${id}`);
    check(Array.isArray(alsoIssues), `Invalid alsoIssues for ${id}`);
    for (const name of issue === undefined ? alsoIssues : [issue, ...alsoIssues]) {
      check(filedIssues.has(name), `Unknown issue for ${id}: ${name}`);
    }
  }
  check(congresses.every((session: number) => sessions.has(session)), "Meta lists a Congress without votes");
  check(issues.length === counts.size && issues.every(({ name, count }, i) =>
    counts.get(name) === count && (!i || issues[i - 1].count >= count) && counts.delete(name)),
    "Issue list does not match vote totals or is not sorted");
  check(unreferenced.size === 0, `Bills without votes: ${[...unreferenced].join(", ")}`);
  console.log(`ZIP lookup: ${zipCount} ZCTAs`);
  console.log(`Bills: ${Object.keys(bills).length}`);
  console.log(`Vacancies: Senate ${100 - senators.length}; House ${435 - voting.length} (${voting.length} voting members, ${house.length - voting.length} delegates)`);
  console.log("Data checks passed.");
} catch (error) {
  console.error(`Data check failed: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
