// Writes summary.json from the vote files: each current member's record (yes, no, present, missed, of how many
// roll calls they were in office for) and the latest roll call in each chamber. It exists so pages that only
// need these small facts (My members, the home page) don't download both vote files, about 1.3 MB.
//   bun scripts/build-summary.ts [data-dir]   (default site/data)
import { join } from "node:path";

const dir = process.argv[2] ?? "site/data";
const read = async (f: string) => JSON.parse(await Bun.file(join(dir, f)).text());
const members: { id: string; current?: boolean }[] = await read("members.json");
const current = new Set(members.filter((m) => m.current !== false).map((m) => m.id));

type Vote = { id: string; date: string; pos: string; [k: string]: unknown };
const record: Record<string, Record<string, { y: number; n: number; p: number; m: number; of: number }>> = {};
const latest: Record<string, unknown> = {};
// How many roll calls each chamber has held in the included Congresses, and the first date, for the home page's count.
const rolls: Record<string, { n: number; since: string }> = {};
for (const chamber of ["senate", "house"]) {
  const file: { members: string[]; votes: Vote[] } = await read(`votes-${chamber}.json`);
  const rows: Record<string, { y: number; n: number; p: number; m: number; of: number }> = {};
  file.members.forEach((id, i) => {
    if (!current.has(id)) return;
    const r = { y: 0, n: 0, p: 0, m: 0, of: 0 };
    for (const v of file.votes) {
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
  rolls[chamber] = { n: file.votes.length, since: file.votes.map((x) => x.date).sort()[0] };
}

const out = { through: (await read("meta.json")).votesThrough, rolls, record, latest };
const bytes = await Bun.write(join(dir, "summary.json"), JSON.stringify(out) + "\n");
console.log(`summary.json: ${bytes} bytes`);
