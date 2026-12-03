import { expect, test } from "bun:test";
import { meanFrom, rank, share, standout } from "./trends";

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

test("a topic under 1% is never the standout, however far above its national share", () => {
  const r = rank([batch([["40%", "30%", "29%", "<1%"]])], "US-0");
  // c is tiny everywhere nationally, so its ratio would win by far if it were allowed.
  expect(standout(r, { edu: 100, a: 75, b: 72.5, c: 0.01 })).toBe(null);
  expect(standout(r, { edu: 100, a: 50, b: 72.5, c: 0.01 })).toBe("a");
});

test("no standout when the top two are within 5%", () => {
  const r = rank([batch([["40%", "30%", "30%", "0%"].slice(0, 3).concat("1%")])], "US-0");
  expect(standout(r, { edu: 100, a: 50, b: 50.5, c: 2.5 })).toBe(null);
});

test("the national mean leaves out a first week that starts before the window", () => {
  const day = 86_400_000, from = "2025-11-28", t = Date.parse("2025-11-23");
  expect(meanFrom([[t, [100]], [t + 7 * day, [10]], [t + 14 * day, [20]]], from)).toEqual([15]);
});
