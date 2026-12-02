import { createHash } from "node:crypto";
import { join } from "node:path";

const directory = process.argv[2] ?? "site/data";
const cache = process.argv[3] ?? ".cache/statements-src";
const read = (name: string) => Bun.file(join(directory, name + ".json")).json();
const types = new Set(["said", "undecided", "declined", "abstained", "voted-secret"]);
const timings = new Set(["before", "after", "day-of", "unknown"]);
const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
const isDate = (value: unknown): value is string => typeof value === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

function isHttps(value: unknown) {
  return typeof value === "string" && value.startsWith("https://") && URL.canParse(value);
}

try {
  const [statements, members, issues, senate, house] = await Promise.all(
    ["statements", "members", "issues", "votes-senate", "votes-house"].map(read),
  );
  if (!Array.isArray(statements)) throw new Error("Expected an array of statements");
  const memberIds = new Set(members.map(({ id }) => id));
  const issueNames = new Set(issues.map(({ name }) => name));
  const voteDates = new Map([...senate.votes, ...house.votes].map(({ id, date }) => [id, date]));
  const ids = new Set<string>();
  const sourceTexts = new Map<string, string | null>();
  const failures: string[] = [];
  let verified = 0;
  let unverifiable = 0;
  let namedNonmembers = 0;
  for (const [index, statement] of statements.entries()) {
    if (!statement || typeof statement !== "object" || Array.isArray(statement)) {
      failures.push(`Row ${index + 1}: Expected a statement object`);
      continue;
    }
    const { id, member, name, event, issue, type, timing, source, quote } = statement;
    const check = (condition: unknown, message: string) => {
      if (!condition) failures.push(`${id ?? `row ${index + 1}`}: ${message}`);
    };
    check(typeof id === "string" && id.trim() && !ids.has(id), "Missing or duplicate ID");
    ids.add(id);
    // Named people outside Congress can be reported in non-roll-call events.
    const namedNonmember = member === null && event?.kind === "other" && typeof name === "string" && name.trim();
    if (namedNonmember) namedNonmembers++;
    else check(memberIds.has(member), `Unknown member ${member}`);
    check(types.has(type), `Invalid type ${type}`);
    // Statements between votes have no vote to be before or after.
    check(timings.has(timing) || (timing === "n/a" && event?.kind === "issue"), `Invalid timing ${timing}`);
    check(!JSON.stringify(statement).includes("\u2014"), "Contains an em dash");
    check(event && typeof event.kind === "string", "Missing event kind");
    if (event?.kind === "roll" || (event && Object.hasOwn(event, "voteId"))) {
      check(voteDates.has(event.voteId), `Unknown vote ${event.voteId}`);
      if (voteDates.has(event.voteId)) check(event.date === voteDates.get(event.voteId), `Wrong date for vote ${event.voteId}`);
    }
    if (event?.kind === "issue") {
      check(issueNames.has(issue), `Unknown issue ${issue}`);
      check(isDate(event.date), "Missing or invalid issue event date");
    }
    check(isHttps(source?.url), "Source URL must be HTTPS");
    if (quote == null) continue;
    if (typeof quote !== "string" || !normalize(quote)) {
      check(false, "Quote must be nonempty text");
      continue;
    }
    if (!isHttps(source?.url)) continue;
    const url: string = source.url;
    if (!sourceTexts.has(url)) {
      const file = Bun.file(join(cache, createHash("sha1").update(url).digest("hex") + ".txt"));
      sourceTexts.set(url, await file.exists() ? normalize(await file.text()) : null);
    }
    const text = sourceTexts.get(url);
    if (text === null) unverifiable++;
    else if (text?.includes(normalize(quote))) verified++;
    else check(false, "Quote not found in saved source");
  }
  console.log(`${statements.length} statements (${namedNonmembers} named nonmembers), ${verified} quotes verified, ${unverifiable} unverifiable (no saved source)`);
  if (failures.length) throw new Error(failures.join("\n"));
  console.log("Statement checks passed.");
} catch (error) {
  console.error(`Statement check failed: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
}
