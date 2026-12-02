# Alternatives baseline for the three jobs (checked 2026-12-02)

Jobs (from SPEC.md): **1** pick an issue, see how MY members voted. **2** say what I think about a vote, quickly, and share it. **3** what they say or refuse to say (recorded / said / dodged).

How pages were read: WebFetch and web search. GovTrack, How Congress Votes, Vote Smart (justfacts), OpenSecrets and Congress.gov return a Cloudflare 403 to automated fetch. Before the "no browsers" instruction, a scripted Chrome captured the home pages of GovTrack, How Congress Votes, Vote Smart justfacts and OpenSecrets, plus GovTrack vote s282 and the Vote Smart /issues page; their deeper pages stayed behind the Cloudflare check. Congress.gov was never readable. "Unverified" = not seen on a live page today.

## Summary table

| Site | Start from an issue? | Steps to my senators' votes on an issue | Language | Job 2: share a take | Job 3: missed / said / dodged | Account |
|---|---|---|---|---|---|---|
| MyRepTracker | Yes, 12 AI-tagged issues | ~4 per senator (address, Find my reps, senator, topic) | "Voted Yes/No"; bill titles raw; confusing AI stance tag | No reactions; "Share / Embed" a scorecard | Missed: yes ("Attendance 97%, 24 missed"). Said: no. Dodged: no | Not for lookup |
| GovTrack | Subject list goes to bills, not votes | 5+ and per bill (subject, bills, bill, vote, find state rows) | Official titles ("On the Nomination PN1272-7") | None seen | Missed: "Not Voting"/"No Vote" on votes, "Missing Legislators" page. Said/dodged: no | Only for alerts |
| Congress.gov | Unverified (blocked) | Unverified; House votes on member profile, filter by Congress only | Official | None (unverified) | Missed: in roll call data. Said/dodged: no | Only for alerts |
| How Congress Votes | Not on home page | Unverified (Find My Reps, then member); deeper pages blocked | Plain-English guides + AI summaries | None seen | "Yea, Nay, Present, Not Voting" explainer. Said/dodged: no | Free account for alerts |
| Causes | No | Can't: no vote records on site today | n/a | "Act" feed empty; no bill voting seen | None | Login/Join |
| IssueVoter | Yes, issues picked at signup | After signup: alerts by issue; private scorecard | Bills summarized with both sides | Yes: 1-click support/oppose sent to your lawmakers; private, not a public share | Votes vs your view. Said/dodged: no | Required |
| Vote Smart | Yes, /issues page (national key votes + public statements) | Unverified per member (member pages blocked) | Official bill titles | No | Said: "Public Statements" by issue. Dodged: Political Courage Test refusals labeled. Missed: unverified | Not for reading |
| Capitol Lens (iOS) | Yes, "34 policy areas" | Zip, then your 2 senators + House member feed (listing claim) | Unverified (listing only) | No opinion feature; Share button unexplained | Missed: "Ghost Voter" tracks absences by topic. Said: no ("No spin. No commentary.") | None ("No accounts") |
| OpenSecrets | No (money only) | n/a | n/a | No | Money, not votes or statements | No |
| Drop Site whip count | One question (Dem leader races) | One page, seat map; no zip or state filter | Plain categories | No | Said: dated, sourced position per member. Dodged: "Undecided", "No statement found", "Ballot identities undisclosed" | No |

## Notes per site

**MyRepTracker** (https://myreptracker.com)
- Home: "Browse by issue" with 12 issues (e.g. /issues/healthcare, 943 bills); address box "Find my reps", "Address is not stored. Lookup only." "Free. No account required." No ZIP option.
- Issue page /issues/healthcare is a bill list (status, AI summary, "Supports Healthcare" tag with confidence %), no votes.
- Senator page /united-states/legislators/us-senate-ia-joni-ernst: "Voting record · by topic" (e.g. Budget & Taxes "8 support · 23 oppose"), "Attendance 97%, 24 missed", "With party 99%", FEC money, "Share / Embed" scorecard, Compare any two. No statements.
- Topic filtered by senator (/united-states/issues/healthcare?legislator=us-senate-ia-joni-ernst&session=1050): only 2 of the first 10 bills carry a vote ("Voted Yes" / "Voted No"); the rest are in committee. The AI stance tag can contradict itself (S 2882 shows "Voted No, Opposes Healthcare" next to a bill tagged "Supports Healthcare"). No explanation of cloture or procedural votes.
- **Best:** issue filter applied to one member, plain "Voted Yes/No", missed-vote count. **Weakness:** per-member, not "my three members on this issue"; AI support/oppose framing muddies what the vote was; no statements or dodges.

**GovTrack** (https://www.govtrack.us)
- Home: address box "Find My District", subject dropdown (Congress.gov-style policy areas) that leads to bills ("View Bills"), "Recent Major Votes", "Missing Legislators" link (/congress/members/missing). Recap of Nov. 20, 2026 says defeated House members "have not been showing up for votes."
- Vote page /congress/votes/119-2026/s282: party breakdown table, seat diagram, every member by state with Yea / Nay / "No Vote", population share of the Yea side, CSV download, "Notes: 'Aye' or 'Yea'?".
- Member pages and Missing Legislators page: blocked. Missed-vote % per member is reported by press citing GovTrack (carolinajournal.com/?p=36493); unverified today.
- **Best:** the complete vote page (every member, missed shown, CSV, context). **Weakness:** issue start goes to bills, not votes; titles are procedural jargon; nothing on statements or dodges; no share.

**Congress.gov** (https://www.congress.gov): blocked to automated fetch (403 to WebFetch; Cloudflare check). Per the Library of Congress blog (https://blogs.loc.gov/law/2025/08/congress-gov-enhanced-access-to-house-roll-call-votes-is-now-available/): House roll call votes since 2023 on member profiles under "Member Activity", filterable by Congress, downloadable, with email alerts. Senate votes on Congress.gov: not confirmed. Policy-area filter on bill search: known feature, unverified today.
- **Best:** it is the official source of the policy area we use. **Weakness:** built for researchers; no issue-to-my-members path; nothing for jobs 2 or 3.

**How Congress Votes** (https://howcongressvotes.app)
- Home: "The complete voting record for every senator and representative", "Find My Reps", "create a free account to get alerts when your representative votes", nav For You / Votes / Bills / Members / Map, guides incl. "Yea, Nay, Present, Not Voting" (/learn/yea-nay-present-not-voting). No issue browse on the home page.
- /votes loaded with "Error loading votes: Error: 403"; /members and /for-you blocked. Civic Tech Field Guide (https://civictech.guide/listing/howcongressvotes): "AI-generated plain-English summaries", alerts, "Free, no ads, no paywall."
- **Best:** plain-English learn guides next to the data. **Weakness:** no issue entry point seen; jobs 2 and 3 absent. Deeper features unverified.

**Causes** (https://www.causes.com)
- Home and /about: news, "Act" (advocacy), "Play" (puzzle), Login / Join Us. /feed/advocacy: "There are no articles for this feed." No bills, no yea/nay, no member votes seen. Only a YouTube handle "@CountableUs" hints at the Countable past.
- **Best:** nothing left for these jobs. **Weakness:** the bill yea/nay feature the spec mentions is not visible today (unverified whether it exists behind login).

**IssueVoter** (https://www.issuevoter.org)
- Home: "Choose issues you care about", thumbs up/down on sample bills link to /profiles/signup, "send your opinions directly to your lawmakers", private profile "tracks how often your lawmakers vote your way."
- About (/misc/about): 15 issue categories, max 3 alert emails a week, each bill with both sides, "IssueVoter compiles 'SUPPORT' and 'OPPOSE' data on each bill and shares it directly with lawmakers and their staff." Nothing on public sharing. Fast Company: opinions go to the office as anonymous messages (https://www.fastcompany.com/3066672/this-website-will-help-you-track-what-congress-is-doing).
- **Best:** one tap support/oppose, then later "did my member vote my way." **Weakness:** account wall before any tap; the take is private, not a shareable link or text; no statements or dodges.

**Vote Smart** (https://justfacts.votesmart.org, https://votesmart.org)
- justfacts /issues: issue picker with "Key Votes" (e.g. HR 4464, "Bill Passed - House (401 - 0)") and a "Public Statements" list per issue. Member pages (key votes, Political Courage Test, public statements for Warren, id 141272) blocked or 404.
- Refusals: candidate pages use the line "has failed to provide voters with positions on key issues covered by the 2020 Political Courage Test, despite repeated requests" (seen in search results for Mark Warner's page); Vote Smart then infers positions from public records. Warren is named among 2020 non-responders (search result from blog.votesmart.org; the blog host did not resolve for fetch). Unverified on a live page today.
- votesmart.org home: "Find a Candidate" (/find-officials), Civic Sage AI chat, "Vote Easy(er)" "Coming soon in 2027."
- **Best:** the only one that labels a refusal to answer as a refusal, and keeps statements by issue. **Weakness:** questionnaire refusals only, not refusals on a specific vote; old-fashioned, many clicks; key votes are a curated subset.

**Capitol Lens** (App Store listing only, https://apps.apple.com/us/app/capitol-lens/id6763437961)
- Listing: free, "No accounts", "Data Not Collected", zip stays on device, works offline; your two senators + House member feed from zip; "34 policy areas"; party-break highlights; "Ghost Voter" (absences and whether they cluster on topics); stock trades; "No spin. No commentary." iOS/macOS 26.2+, not enough ratings to show. App itself not tested.
- **Best:** zip to my three members with no account, plus missed votes by topic. **Weakness:** iPhone only (no link to share); no opinions; no statements or dodges by design.

**OpenSecrets** (https://www.opensecrets.org)
- Home: "Your home for money in politics", contributions, lobbying, election spending; story "Two contenders, two fundraising playbooks: Inside the Senate Democratic leadership race" (Nov. 23, 2026). Member pages blocked.
- **Best:** money context for the leader race. **Weakness:** no votes, issues-to-votes, opinions or statements. Not a real competitor for jobs 1-3.

**Drop Site whip count** (https://whipcount.dropsitenews.com)
- Senate Dem leader (Schumer vs. Van Hollen, result Dec. 1, 2026, 38-12) and House Speaker nomination (Jeffries, 251-11). Senate cards: "Schumer leaning" 16, "Van Hollen leaning" 11, "Undecided" 28, plus "No statement found" (Schiff). House labels: "Voted against", "Planned no vote", "Ballot identities undisclosed". Each card has "as of" date and source link; "the latest dated position takes precedence". "Statements through Dec. 1, 2026."
- Warren: "Undecided", as of Nov. 20, 2026, citing Punchbowl News. Ossoff: "Undecided", as of Nov. 21, 2026, citing AP. Ed Markey: "Van Hollen leaning", as of Dec. 1, 2026, his X post.
- Seat map, "Select a named seat to find its card"; no zip or state filter; no sharing or reactions seen.
- **Best:** every position dated and sourced, and silence shown as its own category. **Weakness:** one event only; no recorded votes, no issues, no "my members" lookup, no way to share a take.

## The bar per job

- **Job 1:** Capitol Lens (claimed: zip to your three, 34 policy areas, no account) and MyRepTracker on the web (issue filter per member, "Voted Yes/No"). Neither shows all three of my members on one issue on one screen, and neither explains procedural votes. That is the gap.
- **Job 2:** IssueVoter (one tap support/oppose, but account first and private). Nobody gives a no-account take that turns into a share link or plain text. Open field.
- **Job 3:** Drop Site sets the bar for said/dodged on the leader vote (dated, sourced, "No statement found"). Vote Smart for refusals (Political Courage Test). Missed votes: MyRepTracker ("24 missed"), Capitol Lens "Ghost Voter", GovTrack "No Vote" and Missing Legislators. Nobody joins recorded + said + dodged for one member on one vote.
