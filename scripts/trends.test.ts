import { expect, test } from "bun:test";
import { rank, share } from "./trends";

const batch = (cells: string[][]) => ({ ids: ["edu", "a", "b", "c"], rows: cells.map((c, i) => ({ geoCode: `US-${i}`, value: c.map(share) })) });

test("a topic under 1% does not blank out the state, and cannot be its standout material", () => {
  const r = rank([batch([["30%", "50%", "19%", "<1%"]])], "US-0");
  expect(r.lowData).toBe(false);
  expect(r.top).toBe("a");
  expect(r.small).toEqual(["c"]);
});

test("a missing share or a thin anchor still leaves the state unranked", () => {
  expect(rank([batch([["50%", "30%", "", "20%"]])], "US-0").lowData).toBe(true);
  expect(rank([batch([["4%", "60%", "30%", "6%"]])], "US-0").lowData).toBe(true);
});

test("timeline cells read the same way", () => {
  expect(share("<1")).toBe(0.5);
  expect(share("42")).toBe(42);
  expect(share("n/a")).toBeNaN();
});
