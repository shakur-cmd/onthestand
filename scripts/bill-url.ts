export const billTypes: Record<string, string> = {
  hr: "house-bill", s: "senate-bill",
  hjres: "house-joint-resolution", sjres: "senate-joint-resolution",
  hconres: "house-concurrent-resolution", sconres: "senate-concurrent-resolution",
  hres: "house-resolution", sres: "senate-resolution",
};

export function billParts(bill: string) {
  const match = /^([A-Z]+)([1-9][0-9]*)$/.exec(bill);
  if (!match) return null;
  const type = ({ HJ: "hjres", SJ: "sjres", HC: "hconres", SC: "sconres" } as Record<string, string>)[match[1]] ?? match[1].toLowerCase();
  return Object.hasOwn(billTypes, type) ? { type, number: match[2] } : null;
}

export function billUrl(congress: number, type: string, number: string) {
  return `https://www.congress.gov/bill/${congress}th-congress/${billTypes[type]}/${number}`;
}
