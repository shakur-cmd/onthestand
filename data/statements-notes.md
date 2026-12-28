# statements.json notes (collected 2026-12-02)

Every quote in statements.json was checked by script to appear word for word in the saved text of its source page.

## Sources opened

- https://thehill.com/homenews/senate/6251171-schumer-wins-senate-democrat-leader-van-hollen/ : NOT OPENED. HTTP 403 (bot block) via WebFetch and curl; no Wayback copy. Not used.
- https://thehill.com/homenews/senate/6251833-schumer-defeats-van-hollen/ : NOT OPENED. HTTP 403, no Wayback copy. Not used. (Search snippet title: "The senators who voted for Chris Van Hollen in loss to Chuck Schumer".)
- https://thehill.com/homenews/senate/6251822-ossoff-abstains-senate-leadership-vote/ : NOT OPENED. HTTP 403, no Wayback copy. Not used; Ossoff is sourced from WaPo instead, confirmed by Roll Call and CBS.
- https://thehill.com/homenews/senate/6252570-warren-schumer-van-hollen-vote/ : NOT OPENED directly (403). The same Hill story (Alexander Bolton, Dec 1 2026) was read in full via Yahoo syndication, below.
- https://www.washingtonpost.com/politics/interactive/2026/11/18/these-are-senate-democrats-backing-schumer-van-hollen-majority-leader/ : live page 403. Read in full through the Wayback copy https://web.archive.org/web/20261201215552/... (captured 2026-12-01 21:55 UTC, after the vote; byline Theodoric Meyer, Eric Lau, Praveena Somasundaram, dated Dec 1 2026). Says Schumer won 38-12 on Tuesday Dec 1 by secret ballot, 54 voted, Klobuchar (governor-elect) and Murphy (recovering from stroke) did not vote, 4 voted for neither. Lists named Schumer backers (18 sitting senators plus senators-elect Andrews, Colom, Brown), Van Hollen backers (6 sitting plus senators-elect El-Sayed, Flanagan, Hamilton, Jackson), "didn't vote for either" (Ossoff, Turek), and an "Unknown" group. Main source for 33 entries. source.url points at the Wayback copy because that is what was opened and anyone can read it.
- https://www.yahoo.com/news/politics/articles/warren-keeps-her-vote-schumer-231655256.html : The Hill story syndicated on Yahoo, Dec 1 2026. Warren "declined on Tuesday to say how she voted"; also says Merkley and Markey voted for Van Hollen. Used for Warren (declined). No direct Warren quote on the page.
- https://gazettenet.com/2026/12/01/western-mass-progressives-disappointed-as-schumer-wins-warren-stays-silent-on-her-vote/ : Daily Hampshire Gazette, Dec 1 2026. Warren "repeatedly said 'no comment'" when asked about her vote, did not answer the Gazette. Activists say they came away believing she sided with Schumer; that is their impression, not reported fact, and was NOT used. Used for a second Warren (declined) entry.
- https://www.blumenthal.senate.gov/newsroom/press/release/blumenthal-statement-on-senate-democratic-leadership : official release dated 11.12.2026, "I continue to support Senator Schumer for Majority Leader." Used for Blumenthal (WaPo's excerpt of the same statement left out that sentence).
- https://rollcall.com/2026/12/01/schumer-to-return-as-majority-leader-overcoming-van-hollen-challenge : Roll Call, Dec 1 2026. Confirms 38 of 54 votes cast, Colom backed Schumer, Hamilton voted Van Hollen, Turek voted Duckworth, Gallego "supported Schumer", Ossoff abstained per his office. Used only as cross-check.
- https://www.cbsnews.com/live-updates/jensen-huang-nvidia-testimony-congress-senate-leadership-elections/ : CBS live blog, Dec 1 2026. Confirms 38-12 secret ballot, Ossoff abstained per his office (quote of congratulations), Turek voted Duckworth. Cross-check only.
- https://www.yahoo.com/news/us/article/schumer-elected-by-democrats-to-become-next-senate-majority-leader-155257585.html : Yahoo News, Dec 1 2026. 38-12 "according to MS NOW"; Ossoff "reportedly abstained"; Stratton said only that she did not vote for Schumer; Welch "voted for Van Hollen". Cross-check only.
- https://whipcount.dropsitenews.com/ : Drop Site News whip count, statements through Dec 1 2026. Pre-vote positions for all 55 eligible members, plus Jeffries speaker nomination. Cross-check only; not cited, since it is an aggregator. Note: it is a direct competitor to this feature.
- https://unitedstates.github.io/congress-legislators/legislators-current.json : bioguide IDs. Senators-elect (Andrews, Brown, Colom, El-Sayed, Flanagan, Hamilton, Jackson, Stratton, Turek) are not in it, so member is null with name.
- https://rollcall.com/2026/06/23/senate-joins-house-in-calling-for-stop-to-us-war-on-iran/ : Roll Call, June 23 2026. Senate adopted H.Con.Res. 86, 50-48. Booker quote. Used for Booker.
- https://www.rollcall.com/2026/11/19/iran-resolution-blocked-in-first-war-powers-vote-since-midterms : Roll Call, Nov 19 2026. Senate rejected the Iran war powers resolution 48-51. Duckworth and Bennet quotes on defunding the war. Used for Duckworth and Bennet. Kaine quote there is about future plans, not this vote; not used.
- https://voteview.com/static/data/out/rollcalls/S119_rollcalls.csv : roll numbers. 2026-06-23 HCONRES86 = rollnumber 843 (session 2 roll 184, 50-48). 2026-11-19 HCONRES93 = rollnumber 928 (session 2 roll 269, 48-51). Senate.gov pages would be vote_119_2_00184 and vote_119_2_00269 (not opened).

## Could not confirm / judgment calls

- Vote date is 2026-12-01 (Tuesday), not mid/late November. The WaPo URL says 11/18 because the tracker page was started then.
- Fetterman, Gallego, Cortez Masto, Hirono quotes contain em-dashes on the page, so they were trimmed to a dash-free exact sentence or turned into a plain summary (Fetterman).
- "Said" entries mix pre-vote pledges and post-vote disclosures. Each summary says which ("in November", "after the vote"). Only Markey, Sanders, Hamilton, Welch, Kaine, Wyden, Colom, Turek, Stratton spoke after the vote; the rest are pledges, and the secret ballot means their actual ballot is unconfirmed.
- Andrews, Brown, Fetterman, Gallego, Gillibrand, Kelly, Schatz, Merkley, Flanagan, Jackson, Hamilton: placed by WaPo's listing; their quoted words alone do not name a candidate. Summaries say "Listed by The Washington Post as supporting".
- Stratton: said she did not vote for Schumer, not who she did vote for. Typed "said"; could also be read as a partial "declined".
- Four ballots went to neither candidate. Named: Turek (wrote in Duckworth) and Ossoff (abstained, per spokesperson). The other two are unknown. WaPo's text says three are unknown besides Turek, but its own list then names Ossoff, so it looks like two.
- Murphy did not vote (recovering from a stroke). Not a dodge, so no entry.
- WaPo's "Unknown" group (Booker, Coons, Hickenlooper, Luján, Padilla, Bennet, Blunt Rochester, Cantwell, Cooper, Duckworth, Hassan, Heinrich, Kim, Murray, Pappas, Peltola, Schiff, Talarico, Warnock, Warren): no entry except Warren, because no opened source says they declined to say. Hickenlooper said "I haven't given my support to anybody" before the vote; not counted as a dodge.
- Booker, Duckworth, Bennet: statements on the vote or issue, not explanations of their own recorded vote; their yes/no comes from Voteview.

# Additions, 2026-12-02 (second pass)

Every quote in statements.json (old and new) was re-checked by `~/scratch/wts-statements/check.py` against the saved text of its source in `~/scratch/statements-src/` (index.tsv maps each source URL to its saved file). The same script checks unique ids, member ids against site/data/members.json, voteIds and vote dates against the vote files, `backed` values, and em-dashes.

## New field: `backed` (leader-election entries only)

`"Schumer" | "Van Hollen" | "Neither" | null`, taken only from the entry's own source:
- WaPo-sourced entries: the group The Post put the person in ("Supporting Schumer", "Supporting Van Hollen", "Didn't vote for Schumer or Van Hollen"). Ossoff and Turek are "Neither".
- Blumenthal: his own release ("I continue to support Senator Schumer").
- null: Warren (both entries, declined to say), Stratton (said she did not support Schumer but not who she did support; WaPo lists her under "Unknown"), and every new Drop Site / WaPo "Unknown" entry.
- For pre-vote pledges `backed` means the stated backing, not a confirmed ballot (the vote was secret).

## Drop Site whip count as a source

- https://whipcount.dropsitenews.com/ fetched 2026-12-02 (page header "Schumer Elected Senate Democratic Leader", "Statements through Dec. 1, 2026"). Saved as statements-src/dropsite.html/.txt; the cards were parsed into wts-statements/dropsite-cards.json (name, chip, "as of" date, Drop Site's source link, its explanation).
- Added one entry for each senator or senator-elect not already covered whose Drop Site card has a dated position and its own source link (18). Skipped Adam Schiff ("No statement found", no date, no source). Already-covered people (Warner, Wyden, Ossoff, Kaine, Colom, Andrews, Turek, Warren, etc.) were not duplicated even where Drop Site's pre-vote card differs from the post-vote WaPo listing.
- source.url is the Drop Site page; source.outlet names Drop Site's underlying source; the summary repeats it and gives Drop Site's "as of" date. source.date is 2026-12-01 (the page's "statements through" date). The underlying articles were NOT opened by us.
- Underlying sources by person (from each card's link): Padilla: The New Republic (Nov 10). Kim: Punchbowl News (Nov 9; the card's March 2026 Hill quote was left out because it predates the race and reads as support). Coons: The Washington Sun (Nov 16). Murphy: The National News Desk via KUTV (March 22, before the race; the only dated source Drop Site has for him). Pappas, Hassan: NHPR (Nov 16). Booker: Drop Site's own X post and C-SPAN video (Nov 22). Talarico: AP (Nov 21). Hickenlooper: AP (Nov 20). Blunt Rochester: Puck (Nov 17). Cantwell: The Spokesman-Review, linked through a reprint on strickland.house.gov (Nov 4). Heinrich: Roll Call (Nov 17). Peltola: Alaska's News Source (Nov 23). Bennet: Axios Denver (Nov 17). Murray: KIRO 7 (Nov 12). Warnock: CNN/Manu Raju via 41NBC (Nov 10). Cooper: Queen City News via AOL (Nov 19). Duckworth: The Hill via AOL (Nov 18).
- Type: "declined" only where Drop Site says the person was asked or interviewed and would not commit, gave a noncommittal answer, withheld an endorsement, or disclosed no choice (Padilla, Murphy, Pappas, Booker, Hickenlooper, Blunt Rochester, Hassan, Murray, Warnock, Cooper). "said" where they stated they were undecided or still listening (Kim, Coons, Talarico, Cantwell, Heinrich, Peltola, Bennet, Duckworth). Duckworth is a judgment call ("has not announced a choice while seeking greater caucus input").
- Luján: Drop Site's only card for him is dated Oct. 12, before the race, so his entry uses the WaPo "Unknown" quote instead ("I’m in listening mode"). Hickenlooper has both a Drop Site entry and a WaPo entry ("I haven’t given my support to anybody").
- Pappas has a current bioguide id (P000614, House member) so `member` is set; Talarico, Peltola and Cooper are not in members.json, so `member` is null with `name`.
- Drop Site is a competitor to this feature; citing it is a deliberate choice for coverage of the secret ballot.

## Roll-call statements (11 votes, 85 entries)

How they were collected: four research agents, one brief (`~/scratch/wts-statements/BRIEF.txt`), each page saved by curl into `~/scratch/statements-src/` before use. Every voteId was matched to the vote file by date and question; every summary that says how someone voted was checked against that member's recorded cast in the vote file (`lookup.py cast`); crossover claims ("the only Republican to vote no", "one of six Democrats who voted yes") were checked against the vote file's party breakdown. Reviewed and merged here.

Votes, by issue:
- Health care: h119-371 (ACA premium tax credit 3-year extension, the H.R. 1834 discharge-petition vehicle, titled "Breaking the Gridlock Act" in the vote file); s119-879 (Erica Schwartz, CDC director).
- Government funding / shutdown: s119-679 (Senate, five-bill package with two-week DHS stopgap); h119-413 (House concurs, ending the short partial shutdown).
- Immigration / ICE funding: s119-697 (first failed cloture on full-year DHS funding before the DHS lapse); s119-822 and h119-574 (Secure America Act, ~$70B immigration-enforcement reconciliation bill).
- Armed Forces: h119-638 (FY2027 NDAA, 216-212).
- Major nominations: s119-722 (Mullin, Homeland Security), s119-889 (Blanche, Attorney General, 50-49), s119-779 (Warsh, Fed chair; the chair vote, not the May 12 board-seat vote).

Judgment calls:
- Explained absences where the reason comes from the outlet, not the member (s119-822 Bennet, h119-574 Mace and Norman) are typed "said"; the summary says who gave the reason. s119-889 McConnell: his office pointed to a July 27 statement about not being medically cleared; it is about his absence generally, not this vote. h119-371 Greg Murphy: did not vote, then issued a statement opposing the bill that does not mention his absence.
- s119-697 Thune: no quote; the Senate Press Gallery log says he voted no so he could move to reconsider. Kept because otherwise the majority leader's recorded no on his own bill reads backwards. Typed "said" for lack of a better type.
- s119-889 Cassidy has two entries: a "declined" (Deseret News, Aug 4: declined to comment on the nomination) and a "said" (announced support the day before the vote). Agent wording "cast the decisive yes vote" was changed to "He voted yes."
- Kiley (h119-574) is listed as an independent in members.json; the source says he caucuses with Republicans.
- Only one "declined" entry among roll calls: no source for the other ten votes said a member refused to say how they would vote.
- Lopsided coverage where sources were thin: s119-879 has one Republican (Cassidy); s119-697 and s119-722 lean Democratic (8 entries, 2-3 Republicans). Both parties are present on every vote.
- Statements dropped because they were about a different vote (committee votes, the Jan 29 procedural vote, later DHS cloture votes with similar numbers) or contradicted the recorded cast (Cantwell on s119-679). Blocked/403: Axios, Daily Signal, Washington Times, newsfromthestates, Missouri Independent, Alaska Beacon, durbin.senate.gov, cortezmasto.senate.gov, some AOL pages (404).
- Vote-file note (not changed): recorded casts in `pos` sum to fewer than the official yea/nay totals on several votes (for example h119-574: 213 Y in pos vs 214 yea; s119-889: 49 vs 50), apparently because members no longer in office are dropped from the members list. Worth checking in build-data.ts.

Sources by vote (entry id suffix: outlet, date, URL):

### h119-371 (2026-01-08): Three-year extension of Affordable Care Act premium tax credits (H.R. 1834), passed 230-196

- bresnahan: Office of Rep. Rob Bresnahan, 2026-01-08. https://bresnahan.house.gov/media/press-releases/bresnahan-statement-extension-aca-enhanced-premium-tax-credits
- lalota: Office of Rep. Nick LaLota, 2026-01-08. https://lalota.house.gov/media/press-releases/lalota-joins-bipartisan-effort-pass-aca-extension-senate-under-deadline
- joyce: Office of Rep. Dave Joyce, 2026-01-08. https://joyce.house.gov/posts/joyce-releases-statement-on-vote-to-extend-aca-advanced-premium-tax-credits
- golden: Office of Rep. Jared Golden, 2026-01-08. https://golden.house.gov/media/press-releases/golden-votes-to-lower-health-care-costs-by-renewing-aca-tax-credits
- jeffries: Associated Press (via Boston.com), 2026-01-08. https://www.boston.com/news/politics/2026/01/08/house-passes-bill-to-extend-health-care-subsidies-in-defiance-of-gop-leaders/
- kiggans: Office of Rep. Jen Kiggans, 2026-01-09. https://kiggans.house.gov/posts/rep-kiggans-votes-against-democrat-aca-discharge-while-continuing-to-fight-for-responsible-healthcare-reforms
- fitzgerald: Office of Rep. Scott Fitzgerald, 2026-01-08. https://fitzgerald.house.gov/media/press-releases/rep-fitzgerald-votes-against-obamacare-bailout
- murphy: Office of Rep. Greg Murphy, 2026-01-08. https://murphy.house.gov/media/press-releases/murphy-statement-passage-temporary-covid-era-obamacare-subsidies

### s119-679 (2026-01-30): Senate passage of five-bill government funding package with two-week Homeland Security extension (H.R. 7148), passed 71-29

- collins: Office of Sen. Susan Collins, 2026-01-30. https://www.collins.senate.gov/newsroom/senator-collins-statement-on-senate-passage-of-five-bill-fy26-funding-package
- murray: Senate Appropriations Committee Democrats (official press release), 2026-01-30. https://www.appropriations.senate.gov/news/minority/senate-passes-five-funding-bills-strips-out-dhs-bill-to-ensure-negotiations-proceed-to-rein-in-ice-and-cbp
- durbin: Office of Sen. Dick Durbin, 2026-01-30. https://www.durbin.senate.gov/newsroom/press-releases/durbin-votes-for-five-bipartisan-government-funding-bills
- budd: Office of Sen. Ted Budd, 2026-01-30. https://www.budd.senate.gov/2026/01/30/senator-budd-releases-statement-after-voting-to-support-appropriations-package
- lee: Deseret News (via Yahoo News), 2026-01-30. https://www.yahoo.com/news/articles/senate-passes-funding-deal-avoid-234529266.html
- alsobrooks: Office of Sen. Angela Alsobrooks, 2026-01-30. https://www.alsobrooks.senate.gov/?p=10802
- slotkin: Office of Sen. Elissa Slotkin, 2026-01-31. https://www.slotkin.senate.gov/?p=2308
- kim: Office of Sen. Andy Kim, 2026-01-30. https://www.kim.senate.gov/?p=32007

### h119-413 (2026-02-03): Final House passage of government funding package with two-week Homeland Security extension (H.R. 7148, Senate amendments), passed 217-214

- cole: Office of Rep. Tom Cole, 2026-02-03. https://cole.house.gov/media/press-releases/cole-re-votes-favor-five-full-year-funding-bills-restore-government-stability
- delauro: Office of Rep. Rosa DeLauro, 2026-02-03. https://delauro.house.gov/media-center/press-releases/delauro-votes-open-government
- kaptur: Office of Rep. Marcy Kaptur, 2026-02-03. https://kaptur.house.gov/media-center/press-releases/kaptur-votes-reopen-government-protect-nw-ohio-priorities-presses-ice
- mcclellan: Office of Rep. Jennifer McClellan, 2026-02-03. https://mcclellan.house.gov/media/press-releases/mcclellan-statement-government-funding-package-and-vote-extend-dhs-funding
- adamsmith: Office of Rep. Adam Smith, 2026-02-03. https://adamsmith.house.gov/news/press-releases/statement-congressman-adam-smith-todays-vote-against-federal-funding
- massie: Fox News, 2026-02-03. https://www.foxnews.com/politics/house-republicans-who-held-out-against-trump-johnson-1-2t-spending-bill.print
- boebert: Fox News, 2026-02-03. https://www.foxnews.com/politics/house-republicans-who-held-out-against-trump-johnson-1-2t-spending-bill.print
- burchett: Fox News, 2026-02-03. https://www.foxnews.com/politics/house-republicans-who-held-out-against-trump-johnson-1-2t-spending-bill.print

### s119-697 (2026-02-12): Cloture on the Homeland Security funding bill (H.R. 7147), rejected 52-47 (60 needed)

- fetterman: Fox News, 2026-02-13. https://www.foxnews.com/politics/fetterman-bucks-democrats-says-party-put-politics-over-country-dhs-shutdown-standoff
- barrasso: Congressional Record (GPO), 2026-02-12. https://www.govinfo.gov/content/pkg/CREC-2026-02-12/html/CREC-2026-02-12-pt1-PgS587-6.htm
- thune: U.S. Senate Press Gallery, 2026-02-12. https://www.dailypress.senate.gov/thursday-february-12-2026/
- murray: Congressional Record (GPO), 2026-02-12. https://www.govinfo.gov/content/pkg/CREC-2026-02-12/html/CREC-2026-02-12-pt1-PgS587-6.htm
- schumer: Washington Examiner, 2026-02-12. https://www.washingtonexaminer.com/?p=4456177
- whitehouse: Office of Sen. Sheldon Whitehouse, 2026-02-12. https://www.whitehouse.senate.gov/news/release/whitehouse-statement-on-dhs-funding-bill-2/
- hickenlooper: Office of Sen. John Hickenlooper, 2026-02-12. https://www.hickenlooper.senate.gov/press_releases/hickenlooper-statement-after-no-vote-on-dhs-funding-bill
- gillibrand: Office of Sen. Kirsten Gillibrand, 2026-02-12. https://www.gillibrand.senate.gov/news/press/release/senator-gillibrand-statement-on-dhs-funding

### s119-722 (2026-03-23): Confirmation of Markwayne Mullin as Secretary of Homeland Security, confirmed 54-45

- heinrich: CBS News, 2026-03-23. https://www.cbsnews.com/amp/news/markwayne-mullin-confirmed-dhs-secretary-senate
- fetterman: Newsweek, 2026-03-24. https://www.newsweek.com/democrats-who-voted-with-republicans-to-confirm-markwayne-mullin-11724864
- paul: Semafor, 2026-03-18. https://www.semafor.com/article/03/18/2026/rand-paul-to-oppose-mullin-but-wont-block-him
- ricketts: Office of Sen. Pete Ricketts, 2026-03-23. https://www.ricketts.senate.gov/?p=12384
- cornyn: Office of Sen. John Cornyn, 2026-03-23. https://www.cornyn.senate.gov/news/cornyn-votes-to-confirm-markwayne-mullin-for-dhs-secretary/
- rosen: Newsweek, 2026-03-24. https://www.newsweek.com/democrats-who-voted-with-republicans-to-confirm-markwayne-mullin-11724864
- duckworth: Office of Sen. Tammy Duckworth, 2026-03-23. https://www.duckworth.senate.gov/news/press-releases/duckworth-votes-against-confirmation-of-markwayne-mullin-as-dhs-secretary
- padilla: Office of Sen. Alex Padilla, 2026-03-23. https://www.padilla.senate.gov/?p=87693

### s119-779 (2026-05-13): Confirmation of Kevin Warsh as Chairman of the Federal Reserve, confirmed 54-45

- fetterman: Office of Sen. John Fetterman, 2026-05-13. https://www.fetterman.senate.gov/?p=4034
- scott: Senate Banking Committee (majority), 2026-05-13. https://www.banking.senate.gov/newsroom/majority/scott-applauds-senate-confirmation-of-kevin-warsh-to-lead-the-federal-reserve
- tillis: Office of Sen. Thom Tillis, 2026-04-26. https://www.tillis.senate.gov/2026/4/tillis-statement-on-powell-investigation
- warren: Senate Banking Committee (minority), 2026-05-13. https://www.banking.senate.gov/newsroom/minority/ahead-of-warshs-final-nomination-vote-warren-urges-colleagues-to-vote-no-on-trumps-fed-takeover
- warner: Office of Sen. Mark Warner, 2026-05-13. https://www.warner.senate.gov/newsroom/press-releases/warner-statement-on-voting-against-warshs-confirmation-as-fed-chair/
- bennet: Office of Sen. Michael Bennet, 2026-05-13. https://www.bennet.senate.gov/2026/05/13/bennet-statement-on-voting-against-the-confirmation-of-kevin-warsh-as-chairman-of-federal-reserve/
- durbin: Senate Judiciary Committee (Democrats), 2026-05-13. https://www.judiciary.senate.gov/press/dem/releases/durbin-statement-on-confirmation-of-kevin-warsh-to-be-the-next-federal-reserve-chair

### s119-822 (2026-06-05): Senate passage of the Secure America Act, a nearly $70 billion immigration enforcement reconciliation bill (S. 2), passed 52-47

- murkowski: Daily Montanan (States Newsroom), 2026-06-07. https://dailymontanan.com/2026/06/07/repub/republicans-push-70b-for-immigration-enforcement-through-us-senate-with-no-limits-on-ice/
- bennet: Daily Montanan (States Newsroom), 2026-06-07. https://dailymontanan.com/2026/06/07/repub/republicans-push-70b-for-immigration-enforcement-through-us-senate-with-no-limits-on-ice/
- thune: Daily Montanan (States Newsroom), 2026-06-07. https://dailymontanan.com/2026/06/07/repub/republicans-push-70b-for-immigration-enforcement-through-us-senate-with-no-limits-on-ice/
- cornyn: Office of Sen. John Cornyn, 2026-06-05. https://www.cornyn.senate.gov/news/cornyn-statement-on-senate-passage-of-secure-america-act/
- young: Office of Sen. Todd Young, 2026-06-05. https://www.young.senate.gov/newsroom/press-releases/young-supports-secure-america-act/
- schumer: Daily Montanan (States Newsroom), 2026-06-07. https://dailymontanan.com/2026/06/07/repub/republicans-push-70b-for-immigration-enforcement-through-us-senate-with-no-limits-on-ice/
- alsobrooks: Office of Sen. Angela Alsobrooks, 2026-06-05. https://www.alsobrooks.senate.gov/news/press-releases/alsobrooks-votes-no-on-an-additional-70-billion-to-ice/
- markey: Office of Sen. Edward J. Markey, 2026-06-05. https://www.markey.senate.gov/news/press-releases/senator-markey-statement-on-republican-passage-of-billions-more-for-ice

### h119-574 (2026-06-09): House passage of the Secure America Act, a nearly $70 billion immigration enforcement reconciliation bill (S. 2), passed 214-212

- kiley: Fox News, 2026-06-09. https://www.foxnews.com/politics/trump-locks-ice-funding-through-end-presidency-after-house-passes-70b-package
- walberg: Washington Examiner, 2026-06-09. https://www.washingtonexaminer.com/?p=4601274
- massie: Washington Examiner, 2026-06-09. https://www.washingtonexaminer.com/?p=4601274
- roy: Washington Examiner, 2026-06-09. https://www.washingtonexaminer.com/?p=4601274
- mace: NOTUS, 2026-06-11. https://www.notus.org/congress/house-republicans-absent-majority
- norman: NOTUS, 2026-06-11. https://www.notus.org/congress/house-republicans-absent-majority
- jeffries: Associated Press (via ABC7 News), 2026-06-09. https://abc7news.com/amp/post/house-passes-70b-bill-fund-immigration-enforcement-3-years-sending-measure-trump/19265295/
- aguilar: Fox News, 2026-06-09. https://www.foxnews.com/politics/trump-locks-ice-funding-through-end-presidency-after-house-passes-70b-package

### h119-638 (2026-07-22): House passage of the National Defense Authorization Act for Fiscal Year 2027 (H.R. 8800), passed 216-212

- rogers: Breaking Defense, 2026-07-22. https://breakingdefense.com/?p=90663
- smith: House Armed Services Committee Democrats (press release), 2026-07-22. https://democrats-armedservices.house.gov/2026/7/smith-statement-on-house-vote-for-fy27-ndaa
- golden: Office of Rep. Jared Golden (press release), 2026-07-22. https://golden.house.gov/media/press-releases/house-passes-defense-authorization-bill-with-golden-s-pro-shipbuilding-provisions
- gluesenkampperez: Office of Rep. Marie Gluesenkamp Perez (press release), 2026-07-23. https://gluesenkampperez.house.gov/posts/rep-marie-gluesenkamp-perez-statement-on-the-ndaa
- roy: Office of Rep. Chip Roy (press release), 2026-07-22. https://roy.house.gov/media/press-releases/rep-roy-votes-against-bloated-115-trillion-ndaa
- hageman: Cowboy State Daily, 2026-07-23. https://cowboystatedaily.com/2026/07/23/hageman-one-of-7-republican-no-votes-for-1-15-trillion-trump-backed-defense-act/
- massie: The Intercept, 2026-07-22. https://theintercept.com/2026/07/22/ndaa-defense-bill-pentagon-israel-massie/
- hoyle: Office of Rep. Val Hoyle (press release), 2026-07-22. https://hoyle.house.gov/media/press-releases/congresswoman-hoyle-votes-no-on-the-2027-national-defense-authorization-act

### s119-879 (2026-08-05): Senate confirmation of Erica Schwartz as Director of the Centers for Disease Control and Prevention, confirmed 51-44

- cassidy: NPR, 2026-08-05. https://www.npr.org/2026/08/05/nx-s1-5920379/cdc-director-confirmed-erica-schwartz
- kaine: Roll Call, 2026-07-30. https://rollcall.com/2026/07/30/cdc-public-health-preparedness-nominees-advance-in-senate/
- sanders: NPR, 2026-08-05. https://www.npr.org/2026/08/05/nx-s1-5920379/cdc-director-confirmed-erica-schwartz
- ossoff: Office of Sen. Jon Ossoff (press release), 2026-08-05. https://www.ossoff.senate.gov/press-releases/sen-ossoff-statement-on-cdc-director-confirmation-vote-2/
- warnock: Office of Sen. Raphael Warnock (press release), 2026-08-06. https://www.warnock.senate.gov/?p=78502
- bluntrochester: Office of Sen. Lisa Blunt Rochester (press release), 2026-07-23. https://www.bluntrochester.senate.gov/?p=12350

### s119-889 (2026-08-08): Confirmation of Todd Blanche as Attorney General, confirmed 50-49

- cassidy: PBS News (Associated Press), 2026-08-08. https://www.pbs.org/newshour/politics/todd-blanche-narrowly-confirmed-as-trumps-attorney-general-in-overnight-vote
- cassidy-declined: Deseret News, 2026-08-04. https://www.deseret.com/politics/2026/08/04/sen-john-curtis-makes-decision-on-todd-blanche/
- murkowski: Newsweek, 2026-08-08. https://www.newsweek.com/todd-blanche-confirmed-attorney-general-trump-all-senators-who-voted-against-12299899
- collins: Newsweek, 2026-08-08. https://www.newsweek.com/todd-blanche-confirmed-attorney-general-trump-all-senators-who-voted-against-12299899
- curtis: Deseret News, 2026-08-04. https://www.deseret.com/politics/2026/08/04/sen-john-curtis-makes-decision-on-todd-blanche/
- durbin: PBS News (Associated Press), 2026-08-08. https://www.pbs.org/newshour/politics/todd-blanche-narrowly-confirmed-as-trumps-attorney-general-in-overnight-vote
- lujan: Newsweek, 2026-08-08. https://www.newsweek.com/todd-blanche-confirmation-schumer-trump-corruption-12300554
- mcconnell: Fox News, 2026-08-05. https://www.foxnews.com/politics/mcconnells-absence-puts-trump-agenda-risk-kentucky-succession-questions-grow

# Fairness pass, 2026-12-02 (after review panel)

## New type "undecided"
`undecided` = publicly uncommitted before the vote. `declined` is now kept only where an opened source says the person declined or refused to say how they voted or would vote.
- Types before: said 130, declined 13, abstained 1. After: said 120, undecided 18, declined 5, abstained 1.
- Re-typed to undecided (18): Padilla, Murphy, Booker, Hickenlooper (both entries), Blunt Rochester, Murray, Warnock, Cooper (were declined); Kim, Coons, Talarico, Cantwell, Heinrich, Peltola, Bennet, Duckworth, Luján (were said). Drop Site's wording for these is "noncommittal", "would not commit", "withholding an endorsement", "declined to endorse", "disclosed no choice", "has not said"; Drop Site itself classes them all "Undecided". Booker ("declined to endorse either candidate") is the closest call; endorsing is not the same as saying how he would vote, so undecided.
- Kept declined (5): Warren x2 (leader vote, declined to say how she voted); Cassidy on s119-889 (Deseret News: "declined to comment on Blanche's nomination at all on Monday", Aug 3); Pappas and Hassan (see next).
- Pappas and Hassan re-sourced from Drop Site to NHPR, which we opened (https://www.nhpr.org/nh-news/2026-11-16/hassan-and-pappas-newhampshire-senate-majority-leader-schumer-vanhollen, saved as ldr-nhpr-pappas). NHPR: "U.S. Sen. Maggie Hassan and Senator-elect Chris Pappas have declined to say who they will support" and Pappas "has so far declined to spell out whether he plans to back Schumer or Van Hollen". Hassan quote is from her interview with NHPR that Monday (Nov 16). Drop Site entries are now 16, not 18. (Drop Site's note on Pappas, "does not establish a categorical refusal", is about refusing to back Schumer, not refusing to say.)
- Unchanged: Ossoff abstained; Stratton said; all roll-call entries other than Cassidy's are said.

## saidDate and timing (all 144 entries)
- `saidDate`: the day the remark was made, only when the source gives it: a member's own release or post (its date), a named day ("Monday", "Thursday interview", "the day before"), or a remark described as after the vote in a story published on the vote day. Otherwise null. A news story's publication date alone is NOT used as saidDate.
- `timing` relative to the event date: "before" / "after" when saidDate is earlier/later, or when the source says so ("last month", "after the vote", a story published before the vote); same-day remarks are "before"/"after" if the source says which, else "day-of"; "unknown" when the source gives no time.
- Counts: after 65, before 60, unknown 12, day-of 7.
- Unknown (12): leader Andrews, Brown, Gallego, Van Hollen, Flanagan (WaPo gives no time); h119-413 Burchett (video, undated); s119-697 Schumer; s119-822 Murkowski and Schumer; h119-574 Kiley and Jeffries; h119-638 Massie.
- Drop Site "as of" dates were treated as report dates, not remark dates; only Blunt Rochester (Puck interview Nov 17) and Murray (Thursday KIRO 7 interview, Nov 12) get a saidDate. Summaries for Padilla, Warnock, Cantwell and Peltola were reworded so they no longer present the outlet's date as the day of the remark.
- Outlet-explained absences (s119-822 Bennet, h119-574 Mace and Norman) are "after" with saidDate null (the explanation was reported after the vote). McConnell (s119-889): saidDate is his July 27 statement that his office pointed to.
- check.py now also validates timing against saidDate and the event date, and rejects day-of without a saidDate; tested with planted errors.

## votedInEvent
- Murphy (leader election): `votedInEvent: false`. His entry's main source is Drop Site, which does not mention his absence, so the reason comes from The Washington Post ("Sen. Chris Murphy (Connecticut), who has been absent from the Senate after suffering a stroke in late October, did not vote"). It is cited in a new optional field `votedInEventSource` and named in the summary.
- Pappas: NOT set. No opened source says he could not vote. The panel's claim was not found in NHPR, Drop Site or WaPo, or in a web search. WaPo points the other way: it lists him (senator-elect) among the "Unknown" eligible voters, and its arithmetic (56 seats next year, 54 voted, only Klobuchar's seat and Murphy missing) implies he voted. Drop Site also counts 55 eligible voters (56 caucus seats minus Klobuchar's), which includes Pappas, and lists him as an eligible undecided senator-elect.
- Klobuchar: Drop Site and WaPo both say she does not vote (governor-elect; successor appointed in January), but she has no statement entry and none of the types fit a non-statement, so no entry was added. The site could show this as a roster note instead.

## site/data/overrides.json
- HR1834: displayed as "Three-year extension of Affordable Care Act premium tax credits", also Health. Source: UPI via Yahoo (h119-371-yahoo): "House Bill 1834, known as Breaking the Gridlock Act" extends ACA premium tax credits for three years; it also mentions the discharge petition. Golden's release (h119-371-golden) says the same.
- Checked the other 10 roll calls: H.R. 7148 (Consolidated Appropriations Act, 2026), H.R. 7147 (Homeland Security and Further Additional Continuing Appropriations Act), S. 2 (Secure America Act), H.R. 8800 (FY2027 NDAA) all match what was voted on; the 4 nominations have no bill. No other vehicle overrides needed.

# Between-vote statements and `issue`, 2026-12-02

- **`issue` on every entry.** Roll calls use the vote's `issue` from the vote files, except H.R. 1834, which uses "Health" per `site/data/overrides.json`. The leader election is "Congress". Nomination votes keep "Nominations", as in the vote files.
- **Source texts moved into the repo cache.** All saved source texts are now at `.cache/statements-src/<sha1(url)>.txt` (gitignored). `index.tsv` there maps sha1 to URL (308 sources). The scratch copies are still in `~/scratch/statements-src/`. A new `scripts/save-source.ts` saves pages directly into the cache; see `data/collecting-statements.md`.
- **49 between-vote entries** (`event.kind: "issue"`, `timing: "n/a"`, `saidDate` = event date), all said between 2026-10-01 and 2026-12-01. All are type "said": no source in the window says a member refused to answer a question on these topics. Collected by three research agents from a shared brief, then reviewed here.

| Issue | D | R | Panel states covered |
|---|---|---|---|
| Immigration ("ICE and immigration enforcement") | 6 | 3 | GA D/R, TX D/R, MA D, MI D, IL D, NH D |
| Health ("ACA tax credits and health care costs") | 6 | 3 | GA D/R, MI D/R, TX D/R, MA D, IL D, NH D |
| Economics and Public Finance ("Government funding and shutdown", "Tariffs") | 5 | 5 | GA D/R, MI R, TX R, MA D, IL D, NH D |
| International Affairs ("The Iran war") | 4 | 3 | GA D/R, MI R, TX R, MA D, IL D, NH D |
| Armed Forces ("Defense Secretary Hegseth's leadership", "Hung Cao's nomination for Navy Secretary") | 5 | 3 | MI D, IL D, NH D only |
| Crime and Law Enforcement ("Justice Department actions against Trump critics", "Federal law enforcement and crime-fighting") | 4 | 2 | MI D, IL D, TX R |

## Judgment calls and gaps

- **Crime is thin.** It has 6 entries and only 2 Republicans. No Republican member commented on the U.S. attorney letters to Democratic lawmakers, so the Republican entries come from a second topic. One of them is weak: Cornyn's Oct 27 grant announcement for the Houston child-exploitation task force is a funding announcement, not a contested position. A further search for dated Republican crime statements in the window found nothing usable.
- **Armed Forces is also thin.** It covers only MI, IL and NH, and no Republican on Senate Armed Services is from a panel state.
- **Cornyn on ICE.** The agent's Hill quote ("overzealous ICE enforcement") has no stated day; the article only frames reactions as Republicans returned on Monday, Nov 9. I replaced it with his own Nov 4 Wall Street Journal op-ed from cornyn.senate.gov: "Voters wanted secure borders and peaceful streets, but got hyperaggressive immigration enforcement."
- **Jeffries on Hegseth (Nov 6, NPR) is typed "said", not "declined".** He gave a clear view of Hegseth ("most unqualified") and sidestepped only the narrower impeachment question ("I don't want to get out ahead of the caucus"). The summary says so.
- **Dates taken from the member's own release** where the remark itself had no separate date: Shaheen (Nov 17; the quote first ran in Punchbowl), James (Oct 8; the release says the bill was introduced "on Tuesday", Oct 6), Slotkin (Nov 24; the letter was reported on Nov 20). Warren's Nov 13 quote comes from Duckworth's joint release. Bacon's date (Fri Nov 27) is stated by Political.org, which has no direct quote.
- **Skipped because the source gives no day for the remark:** Clyde, McGovern and McCormick (funding), Mary Miller, Pressley, Ramirez and Thompson (ICE), Cruz on Hegseth, LaHood, Rounds and Tillis (Oct 7 Hill interviews), and Garcia, Raskin and Lynch (U.S. attorney letters).
- **Blocked (403):** The Hill (non-amp), Axios, AJC, Jewish Insider, Georgia Recorder and Michigan Advance (direct; Wayback or Yahoo copies used instead), Detroit News and newsfromthestates.
- **Background the sources report:** Democrats won both chambers on Nov 3; Cornyn lost his primary to Paxton; Collins (R-GA) lost to Ossoff; the funding deadline is Dec 11, and the fight is largely over restricting Iran war funds.
- **`scripts/check-statements.ts` rejects `timing: "n/a"`.** Its timings set has only before/after/day-of/unknown, so it fails all 49 issue entries on that alone. Everything else in it passes: 193 statements, 170 quotes verified, 0 unverifiable. My scratch `check.py` accepts "n/a" only for `kind: "issue"` and passes with 0 problems.

# Fixes after independent Codex check, 2026-12-02

- **Grassley (iss-crime-grassley-20261120).** Rewritten to match the release: he met Iowa Guard members stationed in D.C. since July and said they served "to help make" the city safe. I dropped "crime crackdown" and the implied result.
- **Casar (iss-ice-casar-20261015).** Now reads "in an Oct. 15 press release about a field hearing he held". The release confirms his words, but not that he said them at the hearing.
- **Warren on ICE (id now iss-ice-warren-20261122).** The quote is from the signed letter, which is dated November 22 although its filename says 11.20. I opened and saved the PDF (https://www.warren.senate.gov/wp-content/uploads/2026/11/2026.11.20-Letter-to-DHS-OIG-re-ODLS.pdf), and it is now the source. saidDate is 2026-11-22. The entry is marked joint, with 21 signers; Warren signed first. The Nov 23 release announced it.
- **Slotkin on promotions (id now iss-hegseth-slotkin-20261119).** The quote is from the joint letter dated Nov 19. The source is now the signed PDF (https://www.slotkin.senate.gov/wp-content/uploads/2026/11/11.19.26-Letter-to-Sec.-Hegseth-re-Military-Promotions.pdf). Signers: Kelly, Warren, Blumenthal, Hirono, Kaine, Duckworth, Peters, Slotkin.
- **PDF letters** were saved with `pdftotext -layout` into `.cache/statements-src/<sha1(url)>.txt`.
- **New optional fields `joint: true` and `jointWith`** (short co-signer list). They are on 6 of 198 entries, and each summary says the statement is joint:
  - Warren ICE letter
  - Slotkin Hegseth letter
  - Duckworth Iran joint statement (with Bennet, Van Hollen, Sanders)
  - Warren funding amendment announcement (with Duckworth, Gillibrand; her own quote inside the joint release)
  - Menefee Medicaid letters (Texas House Democrats; his own quote)
  - Roy crime letter (with Rep. Brecheen)
- **Checked and not marked joint:**
  - Individual quotes in single-member releases.
  - Press conferences with several members (Slotkin and Kelly, Nov 19; Duckworth and Gillibrand at the s119-928 news conference). Each spoke for themselves.
  - Committee-Democrats releases with one member's own quote.
  - Cosponsoring a bill (Duckworth, Medicare for All).
  - Leader-election and roll-call entries: none come from a joint letter or statement.
- **Republican balance pass.** One research agent scanned about 30 GA/TX/MI/IL Republican press pages plus coverage of the October debates. It added 5 entries:

  | Issue | Member | Date | What |
  |---|---|---|---|
  | Immigration | James (R-MI) | Oct 6 | Governor debate |
  | Immigration | Roy (R-TX) | Oct 26 | Letter to Mullin on deportation numbers |
  | Health | James (R-MI) | Oct 6 | Defended the Medicaid work rules |
  | Crime | Barrett (R-MI) | Oct 7 | Campaign event with police unions |
  | Crime | Roy (R-TX) | Nov 2 | Joint letter with Brecheen; date is his repost, the letter itself is undated |

  - Still thin: no Republican statement in the window on the U.S. attorney letters or the Comey case; the only one found, Tillis, is from about May.
  - Barrett is about local police, not federal deployments.
  - Skipped: Malliotakis (blocked, no archive); Mary Miller (still undated, and the "abolish ICE" line in her source is Pressley's); Guthrie (undated); committee GOP releases with no member quoted.
- **Between-vote counts now:**

  | Issue | D | R |
  |---|---|---|
  | Immigration | 6 | 5 |
  | Health | 6 | 4 |
  | Crime | 4 | 4 (the two parties speak to different topics) |
  | Economics | 5 | 5 |
  | International Affairs | 4 | 3 |
  | Armed Forces | 5 | 3 |

# Weekly refresh, 2026-12-07

No new roll calls this week: Voteview still ends Dec 3 in both chambers (Senate 952, House 699), the same as the Dec 5 build. The 37 new statements (19 on roll calls, 18 between votes) cover the Dec 1 to 3 votes, which had none yet, and between-vote remarks from Dec 1 to 4.

## Added (37)

| Vote or issue | D | R |
|---|---|---|
| h119-692, permitting overhaul (BAAJA), 249-176 | 8 (4 yes, 4 no) | 3 (Westerman, Cole yes; Roy no) |
| h119-693, Epstein Files Transparency Act II, 419-4 | 1 (Khanna yes) | 3 (Massie yes; Rutherford, McClintock no) |
| s119-944, ICE student visa rule, motion to proceed rejected | 1 (Durbin) | 0 |
| s119-947 / s119-950, California port waiver resolutions | 2 (Padilla) | 1 (Moreno) |
| Immigration (between votes) | 2 | 2 |
| Health | 2 | 2 |
| International Affairs | 1 | 1 |
| Economics and Public Finance | 2 | 2 |
| Armed Forces and National Security | 1 | 1 |
| Crime and Law Enforcement | 1 | 1 |

New `declined`: Kaine, Dec 1 (Daily Montanan). Asked what emergency defense amount would be fair in a trade for Iran war limits, he deferred to Murray.

## Judgment calls and gaps

- **Codex review (GPT-6.2 Astra) changes:** dropped Pressley (her office's medical update did not address the vote), Kennedy and Cramer (the releases do not date the floor speech or forum panel, and the page shows the date as the day said), and Wicker's undated "needs more work" on Iran funding, replaced by his Dec. 1 remark to reporters, per Breaking Defense, on attaching the NDAA to the stopgap. Fixed: Padilla's s119-950 quote now covers both waiver resolutions; Kaine's declined topic narrowed to "Emergency defense spending in a funding deal"; Auchincloss timing unknown; Raskin "deployed" wording; Auchincloss health bills wording; before-vote timing for Huffman, Massie, Durbin.
- **No quote:** Auchincloss on h119-692 (the WBUR page paraphrases him), McClintock (Daily Beast describes his website vote note; the note itself could not be loaded).
- **Kennedy (Dec 3) and Cramer (Dec 5)** were left out: their releases carry speeches without dating them.
- **Moreno's release** is dated Dec 4 and says the resolution passed "today". The release's own date is used.
- **Zinke:** NBC Montana says he "backed the bill", but Voteview records him as no on h119-692. He is left out; the vote file is the record.
- **Thin:** no Republican statement on s119-944 (Collins, the only R yes, had nothing findable) or s119-947; nothing from Cassidy or Curtis, the R no votes on the California waivers. Epstein no voters Sessions and Higgins had only "did not immediately respond", which is not a refusal. Armed Forces and Crime have one entry per party; International Affairs has one Democrat; no dated tariff statements. Panel-state Republicans are mostly Texas.
- **Skipped for no stated day:** Collins on Iran war funding limits, Thune, Kennedy/Cramer/Hoeven via Politico, Schatz, Gallego. Murray was not typed `declined` because she also stated a position.
- **New event titles:** "Vaccine policy at HHS", "Prescription drug prices", "U.S. alliances", "Border security funding for Texas", "The annual defense bill (NDAA)", "Emergency defense spending in a funding deal", "Attacks on a Georgia mosque".
- **Blocked:** newsfromthestates (Wayback copy used), idahocapitalsun, scdailygazette, metrotimes, Jewish Insider (direct and Wayback saved without article text).
- Web search barely indexes December 2026, so most between-vote entries came from members' own release pages.

# Weekly refresh, 2026-12-14

Voteview now runs through Dec 11 in both chambers: 29 new roll calls (Senate 953 to 965, House 700 to 715). The 65 new statements (45 on roll calls, 20 between votes) cover the Dec 8 to 11 votes and between-vote remarks from Dec 5 to 10. Research ran on three Codex agents (GPT-6.3 Astra); every source was re-fetched here with save-source.ts and every quote and recorded vote re-checked.

## Added (65)

| Vote or issue | D | R |
|---|---|---|
| h119-714, Iran war powers resolution, 213-208 | 3 (Tlaib, Meeks yes; Correa missed it, would have voted yes) | 3 (Massie, Davidson yes; Mast no) |
| h119-704, tabling the Trump impeachment, 232-149 | 2 (Green no; Clark present, joint with Jeffries and Aguilar) | 0 |
| h119-705 / h119-706, stock trading bills | 2 (Chu, Morelle no) | 2 (Luna, Roy yes) |
| h119-711, NDAA and FISA rule, failed 197-224 | 1 (McGovern no) | 1 (Austin Scott yes) |
| h119-709, college sports rule, failed 205-220 | 1 (Trahan no) | 1 (Gimenez no) |
| h119-715, farm bill, 376-43 | 1 (Tran yes) | 2 (Walberg yes; Riley Moore no) |
| h119-703, House funding bill to March 19, 344-74 | 1 (Vindman no) | 1 (Kelly yes) |
| s119-959, year-end package, rejected 45-50 | 2 (Duckworth, Schumer no) | 1 (Thune no, switched) |
| s119-957, Saudi nuclear deal, rejected 49-50 | 3 (Merkley, Markey, Warner yes) | 1 (Risch no) |
| s119-958, Paul budget, rejected 40-58 | 0 | 1 (Paul yes) |
| s119-961, Venezuela human rights, rejected 46-50 | 2 (Schiff, Kaine yes) | 1 (Risch no) |
| s119-962 / 963 / 964, Senate funding bill | 4 (Duckworth, Kaine, Markey no; Lujan yes) | 5 (Barrasso, Risch, Hern yes; Paul no) |
| Nominations (s119-955, 960, 965) | 2 (Durbin no) | 3 (Hern, Boozman yes) |
| Immigration (between votes) | 2 | 0 |
| Health | 2 | 2 |
| International Affairs | 1 | 2 |
| Economics and Public Finance | 1 | 4 (one `declined`) |
| Armed Forces and National Security | 1 | 1 |
| Crime and Law Enforcement | 2 | 2 |

New `declined`: Speaker Johnson, Dec 9 (HuffPost). After the House passed its funding bill he declined to say what Thune should do in the Senate.

## Judgment calls and gaps

- **Codex review (GPT-6.3 Astra) changes:** Paul's budget summary now says every Democrat who voted opposed it (Klobuchar and Murphy did not vote); Morelle's summary says the first stock bill had just been debated (both bills had voice votes, and both recorded votes were postponed); Warner and Kaine timing set to after the vote, Schiff to day-of (the release came after the vote); Cornyn and Whitehouse marked joint; Johnson's alliances summary narrowed to agreeing on the urgency of funding; Durbin's "Is that your view today?" quote dropped; Risch's two quotes replaced with his substantive arguments.
- **s119-959 is not a Ukraine vote.** The [Senate Press Gallery](https://www.dailypress.senate.gov/wednesday-december-9-2026/) names H.R. 2913 as the vehicle for a continuing resolution. [Roll Call](https://rollcall.com/2026/12/10/shutdown-risk-ebbs-as-senate-turns-to-house-passed-funding-bill/) describes the year-end package (funding, NDAA, farm bill, FISA). A per-vote override now puts s119-959 under Economics and Public Finance while h119-567 stays under International Affairs as the Ukraine Support Act.
- **Thune** is sourced to Roll Call, which reports he switched to no to keep the right to bring the package back. His own Dec 9 floor remarks are a separate between-vote entry.
- **Durbin on Pemberton and West** comes from the Sept. 16 hearing, the only Democratic statement found on either nominee. His question to West was shortened to the part after an em-dash, since quotes cannot contain one.
- **Rick Scott's** Aging Committee release is an "in case you missed it" dated Dec 10. The release's own date is used, per the rules.
- **Joint:** Clark (with Jeffries and Aguilar), Merkley and Markey (one release), Cornyn and Whitehouse (one release), Harder (members' letter), DelBene (Washington delegation statement).
- **Dropped:** Cruz Dec 8 (repeats the Dec 4 border letter already in), Davidson's speech as an Iran issue entry (same speech as his h119-714 entry), King on s119-959 (only a procedural fragment), Barrasso on s119-963 (only the motion text), Schmidt on h119-704 (only "I have a motion at the desk"), Durbin's Hiland QFR PDF.
- **Thin:** no Republican explanation of tabling the impeachment, and no statement from the 18 Democrats who voted to table; no statement from Fitzpatrick or Mace on h119-714; no individual explanation from the 14 Republicans who sank the NDAA rule (the Freedom Caucus statement was collective); no Democrat on Paul's budget; no word from Collins, Kennedy or Paul on the Saudi deal, or from Paul or Fetterman on Venezuela. No Republican immigration statement found in the window. No dated statements on vaccine policy or the Justice Department.
- **Blocked:** Benzinga (403; Tillis taken from the NBC Montana copy of the same National News Desk story), GovInfo's Dec 11 Senate pages (Civics Project transcript used), Yahoo copies of HuffPost, Crockett and DeLauro releases.

# Weekly refresh, 2026-12-21

Voteview now runs through Dec 20 in the Senate and Dec 17 in the House: 59 new roll calls (Senate 966 to 999, House 716 to 740). The 88 new statements (64 on roll calls, 24 between votes) cover the Dec 11 to 20 votes and between-vote remarks from Dec 11 to 20. Research ran on three Codex agents (GPT-6.3 Astra, on p330, old-hp and old-mac-pro); every source was re-fetched here with save-source.ts, and every quote and recorded vote was checked by script.

## Added (88)

| Vote or issue | D | R |
|---|---|---|
| h119-739 / s119-975, Epstein Files Transparency Act II veto override, 415-5 and 98-1 | 2 (Schneider, Luján yes) | 8 (Pfluger, Cotton yes; Johnson `declined`, yes; Edwards, McClintock, Higgins, Ogles, Tuberville no) |
| s119-966 / 974 / 976, farm bill, passed 88-9 | 3 (Schumer, Klobuchar, Ossoff yes) | 4 (Boozman, Banks yes; Barrasso, Schmitt no) |
| h119-719, NDAA rule, failed 212-216 | 1 (McGovern no) | 4 (Austin Scott yes; Burchett, Massie, Spartz no) |
| h119-726, NDAA under suspension, failed 205-216 | 2 (Moulton, Neal no) | 2 (Ronny Jackson yes; Brecheen no) |
| s119-999, Senate NDAA cloture, rejected 56-42 | 6 (Shaheen, Reed yes, Reed also `declined` before; Kaine `declined`, no; Sanders, Gallego no) | 2 (Wicker, Banks yes) |
| College sports bill (h119-721, 723, 724; s119-991, 992) | 5 (McGovern, Goodlander no; Trahan yes on the motion; Cantwell yes twice) | 6 (Jack, Walberg, Cruz twice yes; Roy, Hoeven no) |
| h119-730, unaccompanied children bill, failed 204-213 | 1 (Jayapal no) | 2 (Laurel Lee yes; Fitzgerald recorded no, says he meant yes) |
| h119-732, citizens-only voting amendment, failed 250-173 | 1 (Raskin no) | 1 (Laurel Lee yes) |
| h119-734, D.C. Violent Crime Accountability Act, failed 217-206 | 1 (Subramanyam no) | 1 (Gill yes) |
| h119-722, House staff background checks, failed 220-202 | 1 (McGovern no) | 1 (Cammack yes) |
| Nominations (s119-967 Hiland, 993 Mufarrige, 996 Morris, 997 Butler) | 3 (Durbin twice, Cantwell no) | 5 (Boozman, Cruz, Wicker yes; Tillis, Curtis no) |
| s119-964, Senate funding bill (Dec 11 remarks) | 1 (Schumer yes) | 1 (Collins yes) |
| Immigration (between votes) | 2 | 2 |
| Health | 3 | 3 |
| International Affairs | 3 | 4 |
| Economics and Public Finance | 1 | 1 |
| Armed Forces and National Security | 1 | 1 |
| Crime and Law Enforcement | 2 | 1 |

New `declined`: Speaker Johnson (CNN, before the Epstein override; he voted yes), Kaine (Roll Call, Dec 14, on the NDAA without Iran limits; he voted no), Reed (Roll Call, before the Senate NDAA vote; no quote, the page only describes it; he voted yes).

## Judgment calls and gaps

- **Sherrod Brown** was sworn in and is now in members.json (B000944, replacing Husted). His leader-vote entry `ldr26-brown` now uses his member id instead of `member: null`; the page had counted him twice (57 people).
- **Fitzgerald on h119-730:** Voteview records him as no. His Dec 17 personal explanation in the Congressional Record says he meant to vote yes. Both are shown; the vote file stays the record.
- **Senate Record dates:** the overnight session's Record is dated Dec 19 but the votes are Dec 20. Floor remarks before s119-991 (Cantwell, Cruz) and s119-997 (Durbin) have `saidDate: null`.
- **s119-992** is titled "Final Senate approval" because the Commerce Committee releases say the bill went to the president after it. Voteview's question is only "On the Motion".
- **Curtis on Morris** comes from the Aug. 5 confirmation hearing (Spectrum News).
- **Goodlander's** release is dated Dec 16 but says the vote was "this evening" (Dec 15). The release date is used, per the rules.
- **Joint:** Boozman (with Cotton), Wicker (with Hyde-Smith), Luján (with Merkley), Cotton (letter with two senators), Warnock (letter with seven senators), Tillis (with Shaheen).
- **New event title:** "U.S. policy toward Venezuela".
- **Dropped:** Thune's farm bill cloture filing and Trahan's "motion to commit at the desk" (procedural only), Rutherford's Dec 2 statement (about the original bill, not the override), Adams's college sports release (it misdates the vote and is about HBCU funding), Shaheen's August hearing remark on Morris (no position), duplicate NDAA entries for Wicker, Shaheen, Ronny Jackson and Kaine.
- **Roles removed from summaries** when the source page did not state them (Boozman, Collins, Adam Smith).
- **Thin:** no Republican on the motion to commit (h119-723) or on farm bill cloture s119-974; no Democrat on the Morris nomination; no word from Cassidy, Collins, Ernst or Tillis on Mufarrige; none of the 34 Democrats who backed the citizenship amendment explained it; Davidson (no on the NDAA rule) and Rutherford had no new statement. Nothing dated on vaccine policy or Justice Department actions against Trump critics. Lankford's tariff remark states no position on keeping tariffs.
- **Blocked:** AP, Axios, Breaking Defense, Louisiana Illuminator, Jewish Insider, UPI (403 or challenge), Congress.gov (browser challenge), Rick Scott's newsroom (503).
- **Codex release review (GPT-6.3 Astra) changes:** Fitzgerald's summary no longer says he "pressed the wrong button" (the Record gives no reason); Curtis's no longer says he did not state a vote at the hearing; Tuberville's no longer says he spoke to reporters after the vote. The reviewer re-fetched 76 pages and verified all 87 new quotes, all 64 recorded positions and all 15 vote-count claims.

# Weekly refresh, 2026-12-28

Voteview now runs through Dec 21 in the House (3 new roll calls, 741 to 743) and still Dec 20 in the Senate (no new votes). The 41 new statements (14 on roll calls, 27 between votes) cover the Dec 21 House votes and between-vote remarks from Dec 20 to 26. Research ran on two Codex agents (GPT-6.3 Astra, on p330 and old-hp); every source was re-fetched here with save-source.ts, and every quote and recorded vote was checked by script.

## Added (41)

| Vote or issue | D | R |
|---|---|---|
| h119-741, Mississippi national forest land (S. 2440), failed 159-173 | 2 (Salinas, Bennie Thompson no) | 2 (Guest, Nunn yes) |
| h119-742, Export Controls Modernization Act (S. 6088), passed 331-0 | 3 (Krishnamoorthi, Kamlager-Dove yes; Matsui did not vote, said she would have voted no) | 3 (Huizenga, McCaul, Moolenaar yes) |
| h119-743, Texas Panhandle wildfire tax relief (H.R. 6504), failed 182-150 | 1 (Mike Thompson no) | 3 (Jason Smith, Ronny Jackson, Van Duyne yes) |
| Immigration | 3 | 0 |
| Health | 3 | 3 |
| International Affairs | 3 | 2 |
| Economics and Public Finance | 2 | 2 |
| Armed Forces and National Security | 2 | 3 (Kennedy `declined`) |
| Crime and Law Enforcement | 2 | 2 |

New `declined`: Kennedy (CBS Face the Nation, Dec. 20). Asked whether Hegseth should have been at a political rally instead of rounding up votes for the defense bill, he would not judge the secretary's schedule.

## Judgment calls and gaps

- **Re-tagged votes:** BILLSTATUS now gives policy areas for four House votes that were "Other": h119-703 and h119-736 (Economics and Public Finance), h119-704 (Government Operations and Politics), h119-734 (Crime and Law Enforcement). The six statements on them now carry the new issue.
- **h119-743 override:** the Senate replaced H.R. 6504's original trade text with the Texas wildfire tax relief, but Congress.gov still files it under Foreign Trade. A per-vote override puts it under Taxation, sourced to the Dec. 21 Congressional Record.
- **Matsui on h119-742:** she did not vote; her personal explanation in the Record says she would have voted no on roll 382 (Voteview h119-742), with no reason. The vote file stays the record.
- **Roster:** Gomez (resigned Dec. 1) and Boebert (resigned Dec. 21) left legislators-current and are now former members.
- **New event titles:** "The year-end health care package" and "Drunk driving prevention".
- **Joint:** Bennet (letter with Hickenlooper, Schumer and others; the release's Dec. 23 date is used), Dingell (letter with Luján), Jayapal (DelBene's release), Fitzpatrick and Quigley (one caucus release), Schneider and McCormick (one release).
- **Dropped:** Ronny Jackson's post-vote release on h119-743 (his floor remarks are used), Sullivan's NDAA remark (the Republican side already had three), Cortez Masto's public safety facilities release (not saved), Ossoff, Kelly and Heinrich, and Whitehouse releases whose underlying letters predate the window.
- **Thin:** no dated Republican immigration statement found Dec. 20 to 28 after a real search (the Somali refugee ruling coverage quotes only Democrats). No Texas Democrat explained h119-743 (all nine who voted were yes). No Republican on ACA tax credits, prescription prices or vaccine policy, and nothing on Venezuela. Congress was out after Dec. 21, so most remarks are press releases.
- **Blocked:** AP (three stories), Bloomberg Government, Politico, The Hill, MSN, Amarillo Globe-News and Press Democrat (robots or paywall), Cloud and Tlaib press pages (maintenance), Husted's site (access denied).
- **Codex release review (GPT-6.3 Astra, p330) changes:** McCaul's summary names the Bureau of Industry and Security, not the whole Commerce Department; Moolenaar's says the Chinese Communist Party, as the release does; Casar's says "released by federal officials", not from ICE custody; Bennet's letter is with "other senators" (King, an independent, signed); Reed's hearings are announced plans, not confirmed testimony; Dingell moved to its own "Drunk driving prevention" topic. The reviewer re-fetched all 36 pages and verified all 41 quotes, 13 recorded votes and Matsui's nonvote.
