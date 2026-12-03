# Same question, three votes

*Whether you're for the war or against it, your senators owe you a reason for their vote. So ask them why.*

This year the Senate voted three times on the same question: should the President remove U.S. forces from hostilities with Iran unless Congress authorizes it?

- **June 23:** yes, [50 to 48](https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00184.htm).
- **September 24:** no, [49 to 50](https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00244.htm).
- **November 19:** no, [48 to 51](https://www.senate.gov/legislative/LIS/roll_call_votes/vote1192/vote_119_2_00269.htm).

Most senators voted the same way every time. Of the ones who voted all three times, two didn't.

Bill Cassidy of Louisiana voted yes in June, then no in September and no in November.

Thom Tillis of North Carolina voted no in June, yes in September, then no in November.

People change their minds. Facts change. That's allowed, and sometimes it's the right call. But a switch like that is worth one sentence of explanation to the people they work for. We collect public statements by hand, and so far we have statements on these votes from three senators. Neither Cassidy nor Tillis is one of them. Maybe they said something we missed. If you find it, send it to me and we'll add it with the link.

## Ask yours why, whichever way they voted

The switches stand out, but they aren't the only votes worth asking about. A senator who voted the same way three times owes you a reason too. Nearly every senator voted all three times, and we have statements on these votes from only three of them.

This isn't about which side you're on. If you support the war and your senator voted yes, ask why. If you're against it and your senator voted no, ask why. If you agree with how they voted, ask anyway. A reason on the record is worth having either way.

You don't have to live in Louisiana or North Carolina. Here's how to ask your own senators:

1. Go to [the vote on On the Stand](https://onthestand.org/a/#i=International+Affairs&at=s119-928) and put in your ZIP code.
2. You'll see how your two senators voted. Tap **Just ask why, no take** to ask without saying where you stand, or **I agree** or **I disagree** to tell them.
3. Add a sentence or two in your own words. The site asks for at least a few, so the office hears from you and not a form letter. We never write or change them.
4. Tap **Send**. The site copies your message and opens the senator's official contact form. Paste it in and submit it there, so the office sees it's from a constituent.
5. Come back and tap **I sent it or called**. Then you can add it to the public count. That sends the vote, the member, the kind of question, the date and your state, never your message.

Not this issue? Pick any other. The same buttons are on every vote.

## Why I'm asking you to do this

I'm running a four-week test, December 3 to December 30. The goal is 50 asks that people tell the site they sent, and 10 replies from offices that we can publish.

If an office writes back, forward it to replies@onthestand.org. Forwarding adds you to this newsletter if you aren't on it yet (unsubscribe anytime). We publish only the office's answer, never your name or details.

Offices are slow. Some take months, some never answer. That's part of what we want to see. A missing reply proves nothing, and the site says so.

The site still won't tell you who to vote for. It shows what they did, and gives you a way to ask.

Start with your ZIP code at [onthestand.org](https://onthestand.org/a/#i=International+Affairs&at=s119-928).

Shakur

---

Sources (not for publishing):
- Three votes, dates, results and tallies: senate.gov roll call pages for 119th Congress, 2nd session, votes 184 (H.Con.Res. 86, June 23, 2026, 50-48 agreed to), 244 (H.Con.Res. 89, Sept 24, 49-50 rejected), 269 (H.Con.Res. 93, Nov 19, 48-51 rejected), opened 2026-12-03. Same in site/data/votes-senate.json as s119-843, s119-903, s119-928 (Voteview).
- What the question is: CRS summary shown on the site ("directs the President to remove U.S. Armed Forces from hostilities against Iran unless explicitly authorized by a declaration of war or a congressional authorization for use of military force against Iran"), Apr 28, 2026.
- Cassidy Y/N/N and Tillis N/Y/N: senate.gov pages above (checked each name on each page) and votes-senate.json. "Of the ones who voted all three times, two didn't": computed from votes-senate.json pos strings; every other senator who changed only missed a vote or was not in office.
- "So far we have statements on these votes from three senators" (Codex review: this is our collection, not a full search, so the wording says so): site/data/statements.json has s119-843-booker, s119-928-duckworth, s119-928-bennet; none for Cassidy or Tillis on these votes (checked 2026-12-03).
- Buttons and the count: site/a/app.js ("Just ask why, no take"; Send stays disabled until the reader writes 8+ words of their own, 4+ not in the opener, lines 2155-2165; Send copies the text and opens the form, 2770-2775; "I sent it or called", 2209) and the How tab (count sends question record, member, question type, date, state, never the message).
- Test window and targets: README.md "Four-week test" (Dec 3 through Dec 30, 50 asks, 10 forwarded replies).
- Link checked 2026-12-03 in a headless browser: the vote link opens H.Con.Res. 93 with the reader's own senators after a ZIP.
- "Nearly every senator voted all three times": 95 senators cast yes or no on all three (votes-senate.json, computed 2026-12-03).
- "Only three of them": statements.json has entries on these three votes for Booker, Duckworth and Bennet only (checked 2026-12-03); 95 senators voted all three times.
