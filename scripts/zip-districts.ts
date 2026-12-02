export const censusZipDirectory = "https://www2.census.gov/geo/docs/maps-data/data/rel2020/cd-sld/";
export const censusZipUrl = censusZipDirectory + "tab20_cd11920_zcta520_natl.txt";

const stateFips: Record<string, string> = {
  "01": "AL", "02": "AK", "04": "AZ", "05": "AR", "06": "CA", "08": "CO", "09": "CT",
  "10": "DE", "11": "DC", "12": "FL", "13": "GA", "15": "HI", "16": "ID", "17": "IL",
  "18": "IN", "19": "IA", "20": "KS", "21": "KY", "22": "LA", "23": "ME", "24": "MD",
  "25": "MA", "26": "MI", "27": "MN", "28": "MS", "29": "MO", "30": "MT", "31": "NE",
  "32": "NV", "33": "NH", "34": "NJ", "35": "NM", "36": "NY", "37": "NC", "38": "ND",
  "39": "OH", "40": "OK", "41": "OR", "42": "PA", "44": "RI", "45": "SC", "46": "SD",
  "47": "TN", "48": "TX", "49": "UT", "50": "VT", "51": "VA", "53": "WA", "54": "WV",
  "55": "WI", "56": "WY", "60": "AS", "66": "GU", "69": "MP", "72": "PR", "78": "VI",
};

export function zipDistricts(input: string, congress: number) {
  const [header, ...lines] = input.trim().split(/\r?\n/);
  const columns = header.split("|");
  const [districtCol, zipCol, landCol, waterCol] =
    [`GEOID_CD${congress}_20`, "GEOID_ZCTA5_20", "AREALAND_PART", "AREAWATER_PART"].map((key) => columns.indexOf(key));
  if ([districtCol, zipCol, landCol, waterCol].includes(-1)) throw new Error(`Invalid Census CD${congress} crosswalk header`);

  const overlaps = new Map<string, { state: string; district: number; area: number }[]>();
  for (const line of lines) {
    const fields = line.split("|");
    const zip = fields[zipCol];
    if (zip === "") continue;
    const geoid = fields[districtCol];
    // Unassigned areas (often water) are not congressional districts.
    if (/^\d{2}ZZ$/.test(geoid)) continue;
    const state = stateFips[geoid.slice(0, 2)];
    const code = Number(geoid.slice(2));
    const area = Number(fields[landCol]) + Number(fields[waterCol]);
    if (!/^\d{5}$/.test(zip) || !/^\d{4}$/.test(geoid) || !state || !Number.isSafeInteger(area) || area <= 0) {
      throw new Error(`Invalid Census CD${congress} crosswalk row for ${zip}: ${geoid}`);
    }
    // Census code 98 is an at-large delegate or resident commissioner.
    const entry = { state, district: code === 98 ? 0 : code, area };
    const matches = overlaps.get(zip);
    if (matches) matches.push(entry);
    else overlaps.set(zip, [entry]);
  }
  return Object.fromEntries([...overlaps].map(([zip, matches]) => [zip,
    matches.sort((a, b) => b.area - a.area).map(({ state, district }) => [state, district]),
  ]));
}
