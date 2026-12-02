# Panel round 1 (2026-12-02)

Reviewers: Codex (gpt-6.2-sol, high), Fable 5.2, Opus 5.5. Each drove all three versions live at 390px and desktop.

| Reviewer | Winner | Job 1 beats alt? | Job 2 | Job 3 | Verdict |
|---|---|---|---|---|---|
| Codex | A | NO (wrong outcome label, named list misses former members) | YES (vs IssueVoter) | NO (vs Drop Site, Vote Smart) | NOT YET |
| Fable | A | YES (vs MyRepTracker) | YES | PARTIAL | NOT YET |
| Opus | A | YES, narrowly | YES | NO | NOT YET |

Scores (job1/job2/job3/phone/honesty): A 8,8,6,8,5 | 8,8,7,8,7 | 8,7,7,8,8. B 5,7,5,8,7 | 5,5,7,7,7 | 5,7,5,7,6. C 7,9,7,7,6 | 6,6,8,7,6 | 6,6,6,7,6.

## Consolidated must-fix list for A (round 2)

Correctness and trust
1. Outcome wording: S.J.Res. 71 shows "Passed 47 to 51", source says "Joint Resolution Defeated". Map outcomes from `result` text; never guess from counts. Same in share text.
2. Procedure label: s119-928 "On the Concurrent Resolution" labelled as "Final vote on the Senate's version". Use the new `kind` from data (passage = "Final vote").
3. "Purpose, as written": hide when it repeats the title, when it's a short title only, or when it doesn't match the bill (HR5334 shell-bill text about early childhood educators). Decode HTML entities (`&amp;#38;`).
4. Former members: party tallies and Everyone lists drop members who left (S. 2: 52 yes vs 50 named; H.R. 8800 215 vs 216). Data adds former members; show them as "former members" row.
5. Missed votes: add the line "Members miss votes for many reasons, including illness and family." Keep "missed" separate from "dodged". Ossoff: "Abstained (his office said so publicly)".
6. Statement dates: show when it was said and "before the vote" / "after the vote".

Job 1
7. State only, no district: show the two senators at once, "add your district for your House member".
8. ZIP lookup shipped with the site (data adds zip→district table), no outside API.
9. Plain line on what a bill does (data adds bills.json with CRS summary) on final votes.
10. Plain issue aliases ("Economics and Public Finance" → "Budget, taxes and spending", etc.), keep the official name visible small.
11. Split measures that share a heading (H.Con.Res. 86 and 93).

Job 2
12. Own yes/no ("How would you have voted?") on final votes, optional, never before the record. Share text includes "voted with me N of M".
13. Agree/Disagree on expanded amendment votes too; each shared take links to the exact roll call.
14. Agreeing with a no-show: offer "Should have voted" instead.
15. Recipient of a shared take sees "Members in this take", not "Your members".
16. Share box scrolls to the sentence first.

Job 3
17. Statements on issue votes: when a vote on the current issue has statements, show them inline on that vote card (no switching to Everyone).
18. Leader vote: tally by side (Schumer / Van Hollen / Neither / Did not say) from `backed`, with "as of" date and the secret-ballot caveat next to it; separate Declined, Abstained, and "No public statement found by us".
19. Coverage note per issue stays honest.

Data gaps (separate agents): more sourced statements across issues (in progress), bills.json (in progress), former members + ZIP table (next).
