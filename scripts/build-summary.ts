// Writes summary.json from the vote files: each current member's record (yes, no, present, missed, of how many
// yes-or-no roll calls they were in office for; candidate elections are left out) and the latest roll call in each chamber. It exists so pages that only
// need these small facts (My members, the home page) don't download both vote files, about 1.3 MB.
//   bun scripts/build-summary.ts [data-dir]   (default site/data)
import { join } from "node:path";

const dir = process.argv[2] ?? "site/data";
const read = async (f: string) => JSON.parse(await Bun.file(join(dir, f)).text());
const members: { id: string; current?: boolean }[] = await read("members.json");
const current = new Set(members.filter((m) => m.current !== false).map((m) => m.id));

type Vote = { id: string; date: string; pos: string; question?: string; result?: string; [k: string]: unknown };
// A vote between named candidates (the Speaker election) has no yes or no side: Y and N there only mean a member
// named a candidate. Same rule as isChoice in site/a/app.js: an election, or a result we cannot read as pass or fail.
const readable = /defeated|not sustained|rejected|failed|confirmed|sustained|well taken|passed|agreed to/i;
const isChoice = (v: Vote) => /^election of/i.test(v.question ?? "") || !readable.test(v.result ?? "");
const record: Record<string, Record<string, { y: number; n: number; p: number; m: number; of: number }>> = {};
const latest: Record<string, unknown> = {};
// How many roll calls each chamber has held in the included Congresses, and the first date, for the home page's count.
const rolls: Record<string, { n: number; since: string; choice: number }> = {};
for (const chamber of ["senate", "house"]) {
  const file: { members: string[]; votes: Vote[] } = await read(`votes-${chamber}.json`);
  const yesNo = file.votes.filter((v) => !isChoice(v));
  const rows: Record<string, { y: number; n: number; p: number; m: number; of: number }> = {};
  file.members.forEach((id, i) => {
    if (!current.has(id)) return;
    const r = { y: 0, n: 0, p: 0, m: 0, of: 0 };
    for (const v of yesNo) {
      const c = v.pos[i];
      if (c === "." || c === undefined) continue;
      r.of++;
      if (c === "Y") r.y++; else if (c === "N") r.n++; else if (c === "P") r.p++; else if (c === "-") r.m++;
    }
    if (r.of) rows[id] = r;
  });
  record[chamber] = rows;
  // Votes are in roll order; the last one is the newest. It keeps its own member order so its pos string reads as is.
  const v = file.votes[file.votes.length - 1];
  latest[chamber] = { members: file.members, vote: v };
  rolls[chamber] = { n: file.votes.length, since: file.votes.map((x) => x.date).sort()[0], choice: file.votes.length - yesNo.length };
}

const meta = await read("meta.json");
// record counts only yes-or-no roll calls (rolls.n minus rolls.choice), across every Congress in `congresses`.
const out = { through: meta.votesThrough, congresses: meta.congresses, rolls, record, latest };
const bytes = await Bun.write(join(dir, "summary.json"), JSON.stringify(out) + "\n");
console.log(`summary.json: ${bytes} bytes`);
