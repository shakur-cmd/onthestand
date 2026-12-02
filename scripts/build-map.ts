// Writes site/data/us-map.json: one SVG path per state and DC, keyed by postal code, plus each shape's center
// for its label. Geometry is us-atlas 3.0.1 (states-albers-10m: Census cartographic boundaries, already projected
// to Albers USA in a 975 x 610 box; ISC license, Mike Bostock). Territories are not in it; the page shows them
// as their own buttons. Run once with no node_modules at the repo root so Bun fetches the pinned packages:
//   bun scripts/build-map.ts
import us from "us-atlas@3.0.1/states-albers-10m.json";
import { feature, mesh } from "topojson-client@3.1.0";
import { geoPath } from "d3-geo@3.1.1";

const NAMES: Record<string, string> = {
  Alabama: "AL", Alaska: "AK", Arizona: "AZ", Arkansas: "AR", California: "CA", Colorado: "CO", Connecticut: "CT",
  Delaware: "DE", Florida: "FL", Georgia: "GA", Hawaii: "HI", Idaho: "ID", Illinois: "IL", Indiana: "IN", Iowa: "IA",
  Kansas: "KS", Kentucky: "KY", Louisiana: "LA", Maine: "ME", Maryland: "MD", Massachusetts: "MA", Michigan: "MI",
  Minnesota: "MN", Mississippi: "MS", Missouri: "MO", Montana: "MT", Nebraska: "NE", Nevada: "NV",
  "New Hampshire": "NH", "New Jersey": "NJ", "New Mexico": "NM", "New York": "NY", "North Carolina": "NC",
  "North Dakota": "ND", Ohio: "OH", Oklahoma: "OK", Oregon: "OR", Pennsylvania: "PA", "Rhode Island": "RI",
  "South Carolina": "SC", "South Dakota": "SD", Tennessee: "TN", Texas: "TX", Utah: "UT", Vermont: "VT",
  Virginia: "VA", Washington: "WA", "West Virginia": "WV", Wisconsin: "WI", Wyoming: "WY", "District of Columbia": "DC",
};
// Whole pixels in a 975-wide box are finer than any screen shows the map at, and keep the file small.
const path = geoPath().digits(0);
const states: Record<string, { d: string; c: [number, number]; area: number }> = {};
for (const f of (feature(us as any, (us as any).objects.states) as any).features) {
  const code = NAMES[f.properties.name];
  if (!code) throw new Error("no postal code for " + f.properties.name);
  const [x, y] = path.centroid(f);
  states[code] = { d: path(f)!, c: [Math.round(x), Math.round(y)], area: Math.round(path.area(f)) };
}
// Interior borders as one path, so shared edges are drawn once.
const borders = path(mesh(us as any, (us as any).objects.states, (a: any, b: any) => a !== b));
const out = { source: "us-atlas 3.0.1 states-albers-10m (US Census Bureau boundaries, ISC license)", viewBox: "0 0 975 610", states, borders };
const bytes = await Bun.write("site/data/us-map.json", JSON.stringify(out) + "\n");
console.log(`us-map.json: ${bytes} bytes, ${Object.keys(states).length} shapes`);
