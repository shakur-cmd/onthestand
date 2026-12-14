type Override = { issue?: string; alsoIssues?: string[] };
type Overrides = { votes?: Record<string, Override>; bills?: Record<string, Override> };

// The issue picker loads before the vote files. Count each roll once per page it appears on.
export function countVote(counts: Map<string, number>, overrides: Overrides, id: string, billKey: string | null, issue: string) {
  const o = overrides.votes?.[id] ?? (billKey ? overrides.bills?.[billKey] : undefined);
  for (const name of new Set([o?.issue ?? issue, ...(o?.alsoIssues ?? [])])) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
}
