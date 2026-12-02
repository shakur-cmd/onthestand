'use strict';

// ---------- small helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: reactions just won't persist */ } },
};
const fmtDate = (d) => {
  if (!d) return '';
  const t = new Date(d + 'T12:00:00');
  return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollTo = (el) => { if (el) el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); };
// Source text arrives with entities, sometimes double-encoded ("&amp;#38;").
const decoder = document.createElement('textarea');
function dec(s) {
  if (!s || !/&[#a-z0-9]+;/i.test(s)) return s;
  for (let i = 0; i < 3 && /&[#a-z0-9]+;/i.test(s); i++) { decoder.innerHTML = s; s = decoder.value; }
  return s;
}

const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia', PR: 'Puerto Rico', GU: 'Guam', VI: 'U.S. Virgin Islands', AS: 'American Samoa', MP: 'Northern Mariana Islands' };
const DELEGATE = new Set(['DC', 'PR', 'GU', 'VI', 'AS', 'MP']);
const PARTY = { D: 'Democrat', R: 'Republican', I: 'Independent' };
// Issues that are about how Congress runs itself rather than a policy area people pick.
const LATER_ISSUES = new Set(['Nominations', 'Congress', 'Other']);
// Everyday names for Congress.gov policy areas. The official name stays visible next to each.
const ALIAS = {
  'Economics and Public Finance': 'Budget, taxes and spending',
  'Armed Forces and National Security': 'Military and national security',
  'International Affairs': 'Foreign policy and war powers',
  'Environmental Protection': 'Environment',
  'Energy': 'Energy',
  'Immigration': 'Immigration',
  'Finance and Financial Sector': 'Banking and finance',
  'Public Lands and Natural Resources': 'Public lands and natural resources',
  'Government Operations and Politics': 'How the government runs',
  'Crime and Law Enforcement': 'Crime and policing',
  'Commerce': 'Business and consumers',
  'Transportation and Public Works': 'Roads, transit and infrastructure',
  'Education': 'Education',
  'Taxation': 'Tax law',
  'Agriculture and Food': 'Farming and food',
  'Science, Technology, Communications': 'Tech, science and telecom',
  'Health': 'Health care',
  'Housing and Community Development': 'Housing',
  'Sports and Recreation': 'Sports and recreation',
  'Labor and Employment': 'Jobs and workers',
  'Emergency Management': 'Disasters and emergencies',
  'Foreign Trade and International Finance': 'Trade and tariffs',
  'Law': 'Courts and the law',
  'Native Americans': 'Native American affairs',
  'Civil Rights and Liberties, Minority Issues': 'Civil rights',
  'Families': 'Families and children',
  'Animals': 'Animals',
  'Social Welfare': 'Social safety net',
  'Arts, Culture, Religion': 'Arts, culture and religion',
  'Water Resources Development': 'Water projects',
  'Nominations': 'Nominations (judges and officials)',
  'Congress': 'Congress\'s own rules',
  'Other': 'Other votes',
};
const alias = (name) => ALIAS[name] || name;

// ---------- state ----------
const S = {
  members: [], byId: new Map(), issues: [], meta: null,
  statements: [], byVote: new Map(), byIssue: new Map(), events: [],
  votes: {}, loading: {}, bills: null, billsLoading: null, overrides: {},
  zip: null, zipMsg: '', zipHits: null,
  loc: store.get('wts-a-loc', null),
  takes: store.get('wts-a-takes', {}),
  asked: store.get('wts-a-asked', {}),
  ask: null,
  view: { s: null, d: null, i: null, mode: 'mine', t: null },
  editingWhere: false, districtStep: false, pickState: false, zipAvailable: true,
  shown: 3, districtFilter: '', issueQuery: '', allIssues: false,
};

// ---------- data ----------
const getJSON = (f) => fetch('../data/' + f).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });

function loadChamber(ch) {
  if (S.votes[ch]) return Promise.resolve(S.votes[ch]);
  if (!S.loading[ch]) {
    S.loading[ch] = getJSON('votes-' + ch + '.json').then((d) => {
      for (const v of d.votes) { v.desc = dec(v.desc); v.billTitle = dec(v.billTitle); }
      d.idx = new Map(d.members.map((id, i) => [id, i]));
      d.byId = new Map(d.votes.map((v) => [v.id, v]));
      S.votes[ch] = d;
      return d;
    });
  }
  return S.loading[ch];
}
function loadBills() {
  if (S.bills) return Promise.resolve(S.bills);
  if (!S.billsLoading) {
    S.billsLoading = getJSON('bills.json').catch(() => ({})).then((b) => {
      for (const k in b) if (b[k]) { b[k].title = dec(b[k].title); b[k].shortTitle = dec(b[k].shortTitle); b[k].summary = dec(b[k].summary); }
      S.bills = b;
      return b;
    });
  }
  return S.billsLoading;
}
const billInfo = (b) => (b && S.bills && S.bills[b]) || null;
// Hand-checked corrections (overrides.json): a better display title, or extra issues for a bill
// whose official policy area hides what it does (a "vehicle" bill).
const ov = (b) => (b && S.overrides && S.overrides.bills && S.overrides.bills[b]) || null;
// From the 120th Congress the vote files can mix two Congresses. A previous-Congress vote carries
// billKey ("119-HR1834"), the bills.json key; overrides.json covers the current Congress only.
const bkey = (v) => v.billKey ?? v.bill;
const ovFor = (v) => (v.billKey ? null : ov(v.bill));
const inIssue = (v, issue) => v.issue === issue || !!(ovFor(v) && (ovFor(v).alsoIssues || []).includes(issue));
const ordinal = (n) => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// Bill number for display, naming the Congress when it is not the current one.
const billLabelV = (v) => billLabel(v.bill) + (v.billKey ? ' (' + ordinal(v.congress) + ' Congress)' : '');
function issueVotes(issue, chambers) {
  const out = [];
  for (const ch of chambers) if (S.votes[ch]) for (const v of S.votes[ch].votes) if (inIssue(v, issue)) out.push(v);
  return out;
}
// Where sentences end in a CRS summary, skipping abbreviations like "U.S." or "Sec.".
function sentenceEnds(t) {
  const re = /[.!?]["')\]]?(?=\s+["'(A-Z0-9])/g;
  const out = []; let m;
  while ((m = re.exec(t))) {
    const before = t.slice(0, m.index).split(/\s+/).pop();
    if (/^([A-Z]|[A-Z]\.[A-Z]|U\.S|Sec|No|Dept|Inc|Co|Jr|Sr|Mr|Ms|Mrs|Dr|St|Pub|Stat|et al|e\.g|i\.e|vs)$/i.test(before)) continue;
    out.push(m.index + m[0].length);
  }
  return out;
}
// A summary in the data can stop mid-sentence, so only whole sentences are ever shown.
function firstSentence(t) {
  t = (t || '').trim();
  const ends = sentenceEnds(t);
  if (ends.length) return t.slice(0, ends[0]);
  return /[.!?]["')\]]?$/.test(t) ? t : '';
}

function voteById(id) {
  const ch = id.startsWith('s') ? 'senate' : 'house';
  return S.votes[ch] && S.votes[ch].byId.get(id);
}
function posOf(v, bioguide) {
  const d = S.votes[v.chamber];
  const i = d && d.idx.get(bioguide);
  return i == null ? '.' : v.pos[i];
}

// ---------- members ----------
function title(m) {
  if (!m) return '';
  if (m.chamber === 'senate') return 'Sen.';
  if (m.state === 'PR') return 'Res. Comm.';
  if (DELEGATE.has(m.state)) return 'Del.';
  return 'Rep.';
}
const fullName = (m) => title(m) + ' ' + m.name;
function tag(m) {
  if (m.chamber === 'senate') return m.party + '-' + m.state;
  return m.party + '-' + m.state + (m.district ? '-' + m.district : '');
}
// Members who left office stay in the data so tallies add up; they are never anyone's current member.
const isCurrent = (m) => m && m.current !== false;
const senatorsOf = (s) => S.members.filter((m) => isCurrent(m) && m.chamber === 'senate' && m.state === s).sort((a, b) => a.last.localeCompare(b.last));
const houseOf = (s) => S.members.filter((m) => isCurrent(m) && m.chamber === 'house' && m.state === s).sort((a, b) => a.district - b.district);
function repOf(s, d) { return d == null ? null : houseOf(s).find((m) => m.district === d) || null; }
function myMembers() {
  const { s, d } = S.view;
  if (!s) return [];
  const out = senatorsOf(s);
  const r = repOf(s, d);
  if (r) out.push(r);
  return out;
}
const needsDistrict = () => S.view.s && S.view.d == null && houseOf(S.view.s).length > 1;

// ---------- votes in plain words ----------
const isRule = (v) => v.chamber === 'house' && /^providing for (the )?consideration/i.test(v.billTitle || v.desc || '');
const isNomBill = (v) => /^PN/.test(v.bill || '');
const isSpeaker = (v) => v.kind === 'other' && /speaker/i.test(v.question || '');

// tier 0 = the vote on the thing itself; higher tiers are steps along the way.
function classify(v) {
  const q = v.question || '';
  if (isSpeaker(v)) return { tier: 0, label: 'Election of the Speaker', explain: 'Members name their choice for Speaker out loud. Here, yes means a vote for the winner, ' + v.result + ', and no means a vote for someone else.' };
  if (isRule(v)) {
    if (/previous question/i.test(q)) return { tier: 4, label: 'Procedure: ending debate on the rule', explain: 'A vote to stop debating the rule and vote on it. A no vote is often an attempt to bring up a different bill instead.' };
    return { tier: 4, label: 'Rule vote', explain: 'A "rule" sets the terms for debating other bills, like time limits and which changes may be offered. It is not a vote on those bills themselves.' };
  }
  if (/objections of the president/i.test(q)) return { tier: 0, label: 'Veto override', explain: 'A vote to override the President\'s veto. It needs two-thirds to succeed.' };
  if (v.kind === 'nomination') return { tier: 0, label: 'Confirmation', explain: 'The final vote to confirm or reject the nominee.' };
  if (v.kind === 'passage') {
    if (/suspend the rules/i.test(q)) return { tier: 0, label: 'Final vote (fast track)', explain: 'A fast-track vote that allows no changes and needs two-thirds to pass. Usually used for less contested bills.' };
    if (/motion to concur/i.test(q)) return { tier: 0, label: 'Final vote on the Senate\'s version', explain: 'A vote to accept the version the Senate passed, which settles the bill in Congress.' };
    return { tier: 0, label: 'Final vote', explain: '' };
  }
  if (v.kind === 'amendment') return { tier: 2, label: 'Amendment', explain: 'A vote on a proposed change to the measure, not on the measure itself. Yes means for the change.' };
  if (v.kind === 'cloture') {
    if (isNomBill(v)) return { tier: 3, label: 'Procedure: ending debate', explain: 'A vote to end debate and move to the final vote on the nominee. It needs a simple majority.' };
    if (/motion to proceed/i.test(q)) return { tier: 3, label: 'Procedure: ending debate on starting', explain: 'A vote to stop debating whether to take up the measure. It needs 60 votes, so a no vote can keep the measure off the floor.' };
    return { tier: 3, label: 'Procedure: ending debate', explain: 'A vote to end debate and move toward a final vote. It needs 60 votes, so a no vote can block the measure.' };
  }
  const p = [
    [/motion to proceed/i, 'Procedure: starting debate', 'A vote on whether to start debating the measure.'],
    [/table/i, 'Procedure: setting aside', 'A vote to set something aside. Yes usually kills it.'],
    [/discharge/i, 'Procedure: pulling out of committee', 'A vote to pull the measure out of committee so the full chamber can vote on it.'],
    [/recommit|commit/i, 'Procedure: sending back to committee', 'A vote to send the bill back to committee, usually with changes attached. Usually offered by the party in the minority.'],
    [/previous question/i, 'Procedure: ending debate', 'A vote to stop debating and move to a vote. A no vote is often an attempt to bring up something else.'],
    [/point of order|decision of the chair/i, 'Procedure: rules dispute', 'A vote on how the chamber\'s own rules apply here.'],
    [/adjourn/i, 'Procedure: adjourning', 'A vote to end the day\'s session.'],
    [/reconsider/i, 'Procedure: revoting', 'A vote on whether to hold an earlier vote again.'],
    [/refer/i, 'Procedure: sending to committee', 'A vote to send the measure to a committee.'],
    [/consideration of the resolution/i, 'Procedure: taking it up', 'A vote on whether to take up the measure now.'],
    [/instruct conferees/i, 'Procedure: instructing negotiators', 'A vote to give non-binding instructions to the House and Senate negotiators.'],
    [/retaining/i, 'Keeping part of the bill', 'A vote on whether to keep one part of the bill in it.'],
  ];
  for (const [re, label, explain] of p) if (re.test(q)) return { tier: 3, label, explain };
  return { tier: 3, label: 'Procedure', explain: 'A procedural motion on this measure. Some motions need 60 votes, so a majority can still fall short.' };
}

// The outcome word comes from the official result text, never from the counts:
// some votes need 60 or two-thirds, so more yes than no can still fail.
function outcomeOf(v) {
  const r = v.result || '';
  if (/defeated/i.test(r)) return { word: 'Defeated', verb: 'was defeated', ok: false };
  if (/not sustained/i.test(r)) return { word: 'Not upheld', verb: 'was not upheld', ok: false };
  if (/rejected/i.test(r)) return { word: 'Rejected', verb: 'was rejected', ok: false };
  if (/failed/i.test(r)) return { word: 'Failed', verb: 'failed', ok: false };
  if (/confirmed/i.test(r)) return { word: 'Confirmed', verb: 'was confirmed', ok: true };
  if (/sustained|well taken/i.test(r)) return { word: 'Upheld', verb: 'was upheld', ok: true };
  if (/passed/i.test(r)) return { word: 'Passed', verb: 'passed', ok: true };
  if (/agreed to/i.test(r)) return v.kind === 'amendment' ? { word: 'Adopted', verb: 'was adopted', ok: true } : { word: 'Agreed to', verb: 'was agreed to', ok: true };
  return { word: r, verb: 'ended: ' + r, ok: null };
}
function outcome(v) {
  if (isSpeaker(v)) return v.result + ' elected with ' + v.yea + ' votes';
  return outcomeOf(v).word + ' ' + v.yea + ' to ' + v.nay;
}

function posWords(p, m) {
  switch (p) {
    case 'Y': return 'Voted yes';
    case 'N': return 'Voted no';
    case 'P': return 'Voted present';
    case '-': return 'Did not vote';
    default: return m && DELEGATE.has(m.state) && m.chamber === 'house' ? 'Delegates cannot vote on this' : 'Not in office then';
  }
}
const posPast = { Y: 'voted yes', N: 'voted no', P: 'voted present', '-': 'did not vote' };

function billLabel(b) {
  if (!b) return '';
  const m = /^([A-Z]+)(\d+)$/.exec(b);
  if (!m) return b;
  const map = { HR: 'H.R.', S: 'S.', HJRES: 'H.J.Res.', SJRES: 'S.J.Res.', HRES: 'H.Res.', SRES: 'S.Res.', HCONRES: 'H.Con.Res.', SCONRES: 'S.Con.Res.', PN: 'Nomination PN' };
  return (map[m[1]] || m[1]) + ' ' + m[2];
}
// The chamber's own page for the vote. Clerks number votes per session, so this needs session and clerk roll.
function recordUrl(v) {
  if (!v.session || !v.clerkRoll) return 'https://voteview.com/rollcall/R' + (v.chamber === 'senate' ? 'S' : 'H') + v.congress + String(v.roll).padStart(4, '0');
  if (v.chamber === 'senate') return `https://www.senate.gov/legislative/LIS/roll_call_votes/vote${v.congress}${v.session}/vote_${v.congress}_${v.session}_${String(v.clerkRoll).padStart(5, '0')}.htm`;
  return `https://clerk.house.gov/Votes/${1787 + 2 * v.congress + v.session - 1}${v.clerkRoll}`;
}

// An amendment or motion carries its own stated purpose ("To prohibit ..."). Bill-level votes carry the bill's
// long title instead, which can be stale shell-bill text, so those get the CRS summary rather than a purpose line.
function purposeOf(v) {
  const d = (v.desc || '').trim();
  if (!d || !/^to\s/i.test(d)) return '';
  const t = (v.billTitle || '').trim().replace(/\.$/, '').toLowerCase();
  if (d.replace(/\.$/, '').toLowerCase() === t) return '';
  return d;
}

// ---------- grouping an issue's votes into measures ----------
// One group per bill number, so two resolutions with the same title stay apart.
function groupKey(v) {
  if (v.bill) return 'b:' + bkey(v);
  const t = (v.billTitle || '').trim().replace(/\.$/, '').toLowerCase();
  if (t) return 't:' + t;
  return 'v:' + v.id;
}
function groupTitle(vs) {
  const v = vs.find((x) => x.billTitle) || vs[0];
  if (isNomBill(v)) return (vs.find((x) => x.kind === 'nomination') || v).desc || billLabel(v.bill);
  const o = ovFor(v);
  if (o && o.displayTitle) return o.displayTitle;
  // Congress.gov's display title. The first short title can be a minor section name (H.R. 8800).
  const b = billInfo(bkey(v));
  if (b && b.title) return b.title.replace(/\.$/, '');
  if (b && b.shortTitle) return b.shortTitle.replace(/\.$/, '');
  if (v.billTitle) return v.billTitle.replace(/\.$/, '');
  if (v.kind === 'other') return v.question;
  return v.desc || v.question;
}
const chOrder = (v) => (v.chamber === 'senate' ? 0 : 1);
const byImportance = (a, b) => a._c.tier - b._c.tier || chOrder(a) - chOrder(b) || b.date.localeCompare(a.date) || b.roll - a.roll;
function buildGroups(votes) {
  const map = new Map();
  for (const v of votes) {
    v._c = v._c || classify(v);
    const k = groupKey(v);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(v);
  }
  const groups = [];
  for (const [key, vs] of map) {
    const tier = Math.min(...vs.map((v) => v._c.tier));
    const head = {};
    for (const ch of ['senate', 'house']) {
      const cv = vs.filter((v) => v.chamber === ch);
      if (!cv.length) continue;
      // The headline is the most decisive vote, and the latest one if there were several.
      cv.sort((a, b) => a._c.tier - b._c.tier || b.date.localeCompare(a.date) || b.roll - a.roll);
      head[ch] = cv[0];
    }
    const last = vs.reduce((a, v) => (v.date > a ? v.date : a), '');
    const bv = vs.find((v) => v.bill) || null;
    const bill = bv ? bv.bill : null;
    groups.push({ key, vs, tier, head, last, bill, bv, title: groupTitle(vs) });
  }
  // Votes on the thing itself first; then measures members spoke about; then those Congress fought over
  // most (more roll calls); then newest.
  const talked = (g) => (g.vs.some((v) => S.byVote.has(v.id)) ? 1 : 0);
  groups.sort((a, b) => a.tier - b.tier || talked(b) - talked(a) || b.vs.length - a.vs.length || b.last.localeCompare(a.last));
  return groups;
}

// ---------- statements ----------
function kindOf(st) {
  if (st.type === 'said') return { word: 'Said', cls: 'said' };
  if (st.type === 'undecided') return { word: 'Undecided before the vote', cls: 'said' };
  if (st.type === 'declined' && st.event.kind === 'issue') return { word: 'Would not answer', cls: 'dodge' };
  if (st.type === 'declined') return { word: 'Declined to say', cls: 'dodge' };
  if (st.type === 'abstained') return { word: /spokes|office|aide/i.test(st.summary || '') ? 'Abstained (their office said so publicly)' : 'Abstained (said so publicly)', cls: 'dodge' };
  if (st.type === 'voted-secret') return { word: 'Secret ballot', cls: 'dodge' };
  return { word: st.type, cls: 'said' };
}
const TIMING = { before: 'before the vote', after: 'after the vote', 'day-of': 'on the day of the vote' };
// When it was said. The data's own timing and saidDate win; the summary-wording fallback only runs
// for entries that predate those fields.
const isBetween = (st) => st.event && st.event.kind === 'issue';
function whenOf(st) {
  // Said between votes: there is no vote to be before or after, only a date.
  if (isBetween(st)) { const d = st.saidDate || st.event.date; return d ? { between: true, date: d } : { unknown: true }; }
  if ('timing' in st || 'saidDate' in st) {
    const t = TIMING[st.timing];
    if (!t) return { unknown: true };
    return { text: t, date: st.saidDate || null };
  }
  const ev = st.event.date;
  const rel = (d) => (d < ev ? 'before the vote' : d > ev ? 'after the vote' : 'on the day of the vote');
  if (st.source && st.source.date && st.source.date < ev) return { text: 'before the vote', date: null };
  const s = st.summary || '';
  if (/on the day of the vote|the day of the vote/i.test(s)) return { text: 'on the day of the vote', date: null };
  const md = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2})\b/.exec(s);
  if (md) {
    const mm = 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(md[1]) / 3 + 1;
    const d = ev.slice(0, 4) + '-' + String(mm).padStart(2, '0') + '-' + md[2].padStart(2, '0');
    if (d <= ev) return { text: rel(d), date: d };
  }
  if (/after (the|it|its|this) (vote|bill|election|ballot|passed|failed)|after the vote|after .{0,30}(passed|failed|vote)|following the vote/i.test(s)) return { text: 'after the vote', date: null };
  if (/before the vote|ahead of the vote|week before|in (a |an |early |mid-?|late )?(january|february|march|april|may|june|july|august|september|october|november)\b|pledge/i.test(s)) return { text: 'before the vote', date: null };
  return { unknown: true };
}
function whenHTML(st) {
  const w = whenOf(st);
  if (w.unknown) return `<span class="when">When said: not known (published ${esc(fmtDate(st.source.date))}).</span> `;
  if (w.between) return `<span class="when">Said ${esc(fmtDate(w.date))}.</span> `;
  return `<span class="when">When said: ${esc(w.text)}${w.date ? ', ' + esc(fmtDate(w.date)) : ''}.</span> `;
}
function indexStatements() {
  const ev = new Map();
  S.byVote = new Map();
  S.byIssue = new Map();
  for (const st of S.statements) {
    st.summary = dec(st.summary); st.quote = dec(st.quote);
    if (isBetween(st)) {
      // Statements made between votes live on their issue page, not on a vote card.
      if (!st.issue) continue;
      if (!S.byIssue.has(st.issue)) S.byIssue.set(st.issue, []);
      S.byIssue.get(st.issue).push(st);
    } else if (st.event.kind === 'roll' && st.event.voteId) {
      if (!S.byVote.has(st.event.voteId)) S.byVote.set(st.event.voteId, []);
      S.byVote.get(st.event.voteId).push(st);
    } else {
      const k = 'x:' + slug(st.event.title);
      if (!ev.has(k)) ev.set(k, { key: k, title: st.event.title, date: st.event.date, list: [] });
      ev.get(k).list.push(st);
    }
  }
  S.events = [...ev.values()].sort((a, b) => b.date.localeCompare(a.date));
}
function stmtWho(st) {
  const m = st.member && S.byId.get(st.member);
  return m ? { m, name: fullName(m), tag: tag(m) } : { m: null, name: st.name || 'Unknown', tag: 'senator-elect' };
}
function stmtBody(st) {
  const vs = st.votedInEventSource;
  const vsUrl = vs && (typeof vs === 'string' ? vs : vs.url);
  return `${st.joint ? `<p class="pk t14">Joint letter or statement${st.jointWith ? ' with ' + esc(st.jointWith) : ''}</p>` : ''}${st.votedInEvent === false ? `<p class="pk t14">Did not take part in this vote${vsUrl ? ` (<a href="${esc(vsUrl)}" target="_blank" rel="noopener">source</a>)` : ''}</p>` : ''}${st.quote ? `<blockquote>"${esc(st.quote)}"</blockquote>` : ''}
    <p class="stmt-s">${esc(st.summary)}</p>
    <p class="src t14">${whenHTML(st)}Source: <a href="${esc(st.source.url)}" rel="noopener" target="_blank">${esc(st.source.outlet)}</a>${whenOf(st).date === st.source.date ? '' : `, published ${esc(fmtDate(st.source.date))}`}</p>`;
}
function stmtHTML(st, opts = {}) {
  const k = kindOf(st);
  const w = stmtWho(st);
  return `<div class="stmt ${k.cls}" data-st="${esc(st.id)}">
    <p class="stmt-h"><span class="kind">${esc(k.word)}</span> ${esc(w.name)} <span class="t14">${esc(w.tag)}</span>${opts.note ? ` <span class="t14 brk">${esc(opts.note)}</span>` : ''}</p>
    ${opts.topic ? `<p class="topic">On: ${esc(st.event.title)}</p>` : ''}
    ${stmtBody(st)}
    ${opts.react && w.m ? stmtReact(st, w.m) : ''}
  </div>`;
}

// ---------- takes and asks (both stay on this device) ----------
const takeKey = (eventId, who) => eventId + '~' + who;
const todayISO = () => new Date().toLocaleDateString('en-CA');
const longDate = (d) => { const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); };
function setTake(k, v) {
  if (v) S.takes[k] = v; else delete S.takes[k];
  store.set('wts-a-takes', S.takes);
}
// Agree or Disagree on one of your own members' statements: adds to your take, sends nothing.
function stmtReact(st, m) {
  const k = takeKey(st.id, m.id);
  const cur = S.takes[k];
  return `<div class="qreact" role="group" aria-label="Your take on this statement">
    <button type="button" class="qbtn" data-act="react" data-k="${esc(k)}" data-v="a" aria-pressed="${cur === 'a'}">Agree</button>
    <button type="button" class="qbtn" data-act="react" data-k="${esc(k)}" data-v="d" aria-pressed="${cur === 'd'}">Disagree</button>
  </div>`;
}
function askedLine(k, m) {
  const a = S.asked[k];
  if (!a) return '';
  // Only what the person told us they did. Whether the office answered is not known here, so it is never claimed.
  return `<p class="asked">${a.tone === 'agree' ? 'You thanked' : 'You asked'} ${esc(fullName(m))} on ${esc(fmtDate(a.date))}. Saved on this device.${S.takes[k] ? ' <button type="button" class="link" data-act="open-share">Share my take</button>' : ''}</p>`;
}

const measureName = (v) => {
  const t = groupTitle([v]);
  return v.bill && !isNomBill(v) ? t + ' (' + billLabelV(v) + ')' : t;
};
// What a vote was, in plain words, for a sentence like "On <phrase>, which passed ...".
// "the Laken Riley Act" in a message; share sentences keep the bare title.
function phraseFor(v, article) {
  const c = v._c || classify(v);
  const bare = measureName(v);
  const name = article && /\b(Act|Resolution)\b/.test(bare) && !/^(the|a|an)\s/i.test(bare) ? 'the ' + bare : bare;
  const q = v.question || '';
  if (c.tier === 0) return isNomBill(v) ? 'the nomination of ' + name : name;
  if (c.tier === 2) return 'an amendment to ' + name;
  if (isRule(v)) return /previous question/i.test(q) ? 'a vote to end debate on a House rule (' + name + ')' : 'a House rule vote (' + name + ')';
  if (v.kind === 'cloture') {
    if (isNomBill(v)) return 'a vote to end debate on the nomination of ' + name;
    return /motion to proceed/i.test(q) ? 'a vote to end debate on whether to take up ' + name : 'a vote to end debate on ' + name;
  }
  if (/motion to proceed/i.test(q)) return 'a vote on whether to take up ' + name;
  if (/table/i.test(q)) return 'a vote to set aside a motion on ' + name;
  if (/discharge/i.test(q)) return 'a vote to pull ' + name + ' out of committee';
  if (/recommit|commit/i.test(q)) return 'a vote to send ' + name + ' back to committee';
  if (/previous question/i.test(q)) return 'a vote to end debate on ' + name;
  if (/point of order|decision of the chair/i.test(q)) return 'a rules dispute on ' + name;
  return 'a procedural vote on ' + name;
}
// One sentence and one link per vote (or per statement).
function takeSentences(entries) {
  const byEvent = new Map();
  for (const [k, val] of entries) {
    const [id, who] = k.split('~');
    if (!byEvent.has(id)) byEvent.set(id, []);
    byEvent.get(id).push([who, val]);
  }
  const out = [];
  for (const [id, list] of byEvent) {
    const v = voteById(id);
    if (v) {
      const clauses = [];
      const own = list.find(([w]) => w === 'me');
      if (own && (own[1] === 'Y' || own[1] === 'N')) clauses.push('I would have voted ' + (own[1] === 'Y' ? 'yes' : 'no'));
      for (const [who, val] of list) {
        if (who === 'me') continue;
        const m = S.byId.get(who);
        if (!m) continue;
        const p = posOf(v, who);
        if (!posPast[p]) continue;
        const name = fullName(m) + ' (' + tag(m) + ')';
        if (p === '-') clauses.push(name + ' did not vote and should have');
        else clauses.push(`I ${val === 'a' ? 'agree' : 'disagree'} with ${name}, who ${posPast[p]}`);
      }
      if (!clauses.length) continue;
      const res = `${outcomeOf(v).verb} ${v.yea} to ${v.nay} in the ${v.chamber === 'senate' ? 'Senate' : 'House'} on ${fmtDate(v.date)}`;
      out.push({ id, vote: true, text: `On ${phraseFor(v)}, which ${res}, ${clauses.join('; ')}.`, url: recordUrl(v) });
      continue;
    }
    const st = S.statements.find((x) => x.id === id);
    if (!st || !st.member) continue;
    for (const [who, val] of list) {
      // The speaker comes from the statement itself; a take (or a hand-edited link) naming anyone else is dropped.
      if (who !== st.member) continue;
      const m = S.byId.get(who);
      if (!m) continue;
      const name = fullName(m) + ' (' + tag(m) + ')';
      const lead = val === 'a' ? 'I agree with ' : 'I disagree with ';
      let text;
      const on = isBetween(st) ? `${st.event.title} (${fmtDate(st.saidDate || st.event.date)})` : '';
      if (isBetween(st) && st.type === 'declined') text = lead + name + ', who would not answer on ' + on + '.';
      else if (isBetween(st) && st.quote) text = lead + name + ', who said' + (st.joint ? ', in a joint letter or statement,' : '') + ' "' + st.quote + '" on ' + on + '.';
      else if (isBetween(st)) text = lead + name + ', who spoke on ' + on + ': ' + st.summary;
      else if (st.type === 'declined' && (st.timing === 'after' || st.timing === 'day-of')) text = lead + name + ', who declined to say how they voted in the ' + st.event.title + '.';
      else if (st.type === 'declined') text = lead + name + ', who declined to say before the ' + st.event.title + ' whom they would back.';
      else if (st.type === 'abstained') text = lead + name + ', who abstained in the ' + st.event.title + '.';
      else if (st.type === 'undecided') text = lead + name + ', who was publicly undecided before the ' + st.event.title + '.';
      else text = lead + name + ' on the ' + st.event.title + (st.quote ? ': "' + st.quote + '".' : ': ' + st.summary);
      out.push({ id, vote: false, text, url: st.source.url });
    }
  }
  return out;
}

// ---------- routing ----------
function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  const s = p.get('s');
  const d = p.get('d');
  if (s && STATES[s]) {
    S.view.s = s;
    S.view.d = d != null && d !== '' && !isNaN(+d) ? +d : null;
  } else if (S.loc && STATES[S.loc.s]) {
    S.view.s = S.loc.s;
    S.view.d = S.loc.d;
  } else {
    S.view.s = null; S.view.d = null;
  }
  S.view.i = p.get('i');
  S.view.mode = p.get('v') === 'all' ? 'all' : 'mine';
  S.view.t = p.get('t');
}
function hashFor(over = {}) {
  const v = { ...S.view, ...over };
  const p = new URLSearchParams();
  if (v.s) p.set('s', v.s);
  if (v.s && v.d != null) p.set('d', v.d);
  if (v.i) p.set('i', v.i);
  if (v.mode === 'all') p.set('v', 'all');
  if (v.t) p.set('t', v.t);
  return '#' + p.toString();
}
function go(over) {
  const h = hashFor(over);
  if (h === location.hash) render(); else location.hash = h;
}
function saveLoc(s, d, zip) { S.loc = { s, d, ...(zip ? { zip } : {}) }; store.set('wts-a-loc', S.loc); }

// ---------- state 1: where you live ----------
// The ZIP table is stale once the calendar Congress (rosterCongress, which turns over Jan 3 even before
// any new votes exist) is newer than the maps it was built from.
const zipStale = () => {
  const m = S.meta || {};
  const now = m.rosterCongress ?? m.currentCongress;
  return !!(m.zipDistrictsCongress && now && m.zipDistrictsCongress < now);
};
const viewingShared = () => !!S.view.t;
const placeName = (s, d) => STATES[s] + (repOf(s, d) && houseOf(s).length > 1 ? ', District ' + d : '');

function districtPicker() {
  const { s, d } = S.view;
  const hs = houseOf(s);
  const hit = S.zipHits && S.zipHits.filter(([st]) => st === s).map(([, dd]) => dd);
  const split = hit && hit.length > 1;
  const f = S.districtFilter.trim().toLowerCase();
  let shown = hs.filter((m) => !f || String(m.district) === f || m.name.toLowerCase().includes(f));
  if (split) shown = hit.map((dd) => hs.find((m) => m.district === dd)).filter(Boolean);
  return `<h1 class="t28">Pick your district</h1>
    <p>${split ? `Your ZIP code overlaps districts ${hit.join(' and ')} in ${esc(STATES[s])}, biggest overlap first.` : `${esc(STATES[s])} has ${hs.length} House districts. Tap yours, or your representative if you know their name.`}</p>
    <p class="t14">${split ? 'ZIP areas only roughly match districts. ' : ''}Not sure? <a href="https://www.house.gov/representatives/find-your-representative" target="_blank" rel="noopener">Look it up at house.gov</a>.</p>
    ${hs.length > 8 && !split ? `<input id="dfilter" type="search" inputmode="search" autocomplete="off" placeholder="District number or name" aria-label="District number or name" value="${esc(S.districtFilter)}">` : ''}
    <ul class="rows" id="dgrid">${shown.map((m) => `<li><button type="button" class="dtile${m.district === d ? ' on' : ''}" data-act="pick-district" data-d="${m.district}"><span><b>${m.district === 0 ? 'At-large' : 'District ' + m.district}</b> <span class="t14">${esc(m.name)}, ${esc(m.party)}</span></span></button></li>`).join('') || '<li><p class="t14">No match.</p></li>'}</ul>
    <p class="after"><button type="button" class="link" data-act="where-reset">Start over</button></p>`;
}
function whereHTML() {
  if (S.view.s && S.districtStep) return districtPicker();
  const intro = S.view.i && !S.view.s ? `<p>Pick where you live to see how your members voted on <b>${esc(issueName(S.view.i))}</b>. <button type="button" class="link" data-act="mode" data-m="all">Or see everyone</button></p>` : '';
  const head = `<h1 class="t28">See how your members of Congress voted. Then ask them why.</h1>${intro}`;
  if (S.pickState || !S.zipAvailable) {
    const opts = Object.entries(STATES).map(([k, n]) => `<option value="${k}"${k === S.view.s ? ' selected' : ''}>${esc(n)}</option>`).join('');
    return `${head}
      <div class="field"><label for="state">Your state</label>
        <select id="state"><option value="">Choose a state</option>${opts}</select></div>
      ${S.zipAvailable ? '<p><button type="button" class="link" data-act="use-zip">Use a ZIP code instead</button></p>' : ''}
      ${S.loc ? `<p><button type="button" class="link" data-act="done-where">Keep ${esc(placeName(S.loc.s, S.loc.d))}</button></p>` : ''}`;
  }
  const multi = S.zipHits && new Set(S.zipHits.map(([st]) => st)).size > 1;
  return `${head}
    <div class="field"><label for="zip">Your ZIP code</label>
      <p class="t14">For example 30303</p>
      <input id="zip" class="zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5" pattern="[0-9]*" value="${esc(S.zip || '')}">
      ${zipStale() ? `<p class="t14 warn">These ZIP-to-district matches are from the ${ordinal(S.meta.zipDistrictsCongress)} Congress. District lines may have changed since our last update, so check your district at house.gov.</p>` : ''}
      ${S.zipMsg ? `<p class="msg" role="status">${esc(S.zipMsg)}</p>` : ''}
    </div>
    ${multi ? `<ul class="rows">${S.zipHits.map(([st, dd]) => `<li><button type="button" data-act="pick-zip" data-s="${st}" data-d="${dd}">${esc(STATES[st])}, ${dd === 0 ? 'at-large' : 'District ' + dd}${repOf(st, dd) ? ': ' + esc(repOf(st, dd).name) : ''}</button></li>`).join('')}</ul>` : ''}
    <button type="button" class="btn fill" data-act="zip-go">Show my members</button>
    <p><button type="button" class="link" data-act="pick-state">No ZIP? Pick your state</button></p>
    ${S.loc ? `<p><button type="button" class="link" data-act="done-where">Keep ${esc(placeName(S.loc.s, S.loc.d))}</button></p>` : ''}`;
}

// ---------- state 2: pick an issue ----------
function issueName(i) {
  if (i && i.startsWith('x:')) { const e = S.events.find((x) => x.key === i); return e ? e.title : i; }
  return alias(i);
}
function locLine(action) {
  const { s, d } = S.view;
  const mm = myMembers();
  return `<div class="loc">
    <p><b>${esc(mm.map((m) => m.last).join(', ') || STATES[s])}</b><br><span class="t14">${viewingShared() ? 'Members in this take. ' : ''}${esc(placeName(s, d))}</span></p>
    ${action}
  </div>`;
}
function issueRows() {
  const q = S.issueQuery.trim().toLowerCase();
  const hit = (name, extra = '') => !q || (name + ' ' + extra).toLowerCase().includes(q);
  const row = (x) => `<li><button type="button" data-act="pick-issue" data-i="${esc(x.name)}">${esc(alias(x.name))}</button></li>`;
  const news = S.events.filter((e) => hit(e.title)).map((e) => `<li class="news"><button type="button" data-act="pick-issue" data-i="${esc(e.key)}"><span><span class="t14">In the news</span><b>${esc(e.title)}</b></span></button></li>`).join('');
  const main = S.issues.filter((x) => !LATER_ISSUES.has(x.name)).sort((a, b) => b.count - a.count);
  const later = S.issues.filter((x) => LATER_ISSUES.has(x.name));
  const all = S.allIssues || q;
  // The 8 biggest, plus Health, which people look for by name even though it has fewer votes.
  const top = main.slice(0, 8);
  for (const name of ['Health']) { const x = main.find((y) => y.name === name); if (x && !top.includes(x)) top.push(x); }
  const list = (all ? [...main, ...later] : top).filter((x) => hit(alias(x.name), x.name));
  return news + list.map(row).join('') + (q && !news && !list.length ? '<li><p class="t14">No issue matches that.</p></li>' : '');
}
function issuesHTML() {
  const { s } = S.view;
  return `${locLine('<button type="button" class="link" data-act="edit-where">Change</button>')}
    ${needsDistrict() ? `<p class="t14">Showing your senators. <button type="button" class="link" data-act="add-district">Add your district</button> to include your House member.</p>` : ''}
    ${DELEGATE.has(s) ? `<p class="t14">${esc(STATES[s])} has no senators, and its delegate can vote only on some House votes.</p>` : ''}
    <h1 class="t28">Pick an issue</h1>
    <input id="isearch" type="search" placeholder="Search issues" aria-label="Search issues" autocomplete="off" value="${esc(S.issueQuery)}">
    <ul class="rows" id="irows">${issueRows()}</ul>
    ${S.allIssues ? '' : `<p class="after"><button type="button" class="link" data-act="all-issues">All ${S.issues.length} issues</button></p>`}`;
}

// ---------- state 3: your members' record ----------
async function renderResults() {
  const el = $('#app');
  const i = S.view.i;
  if (i.startsWith('x:')) {
    const ev = S.events.find((e) => e.key === i);
    el.innerHTML = ev ? renderEvent(ev) : `<p>That topic is not in our data. <button type="button" class="link" data-act="edit-issue">Pick another issue</button></p>`;
    return;
  }
  if (!S.issues.some((x) => x.name === i)) { el.innerHTML = `<p>"${esc(i)}" is not an issue in our data. <button type="button" class="link" data-act="edit-issue">Pick another issue</button></p>`; return; }
  const mine = myMembers();
  const need = S.view.mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const sharedVotes = parseTakes(S.view.t).map(([k]) => k.split('~')[0]).filter((id) => /^[sh]\d/.test(id));
  for (const id of sharedVotes) { const ch = id.startsWith('s') ? 'senate' : 'house'; if (!need.includes(ch)) need.push(ch); }
  if (need.some((ch) => !S.votes[ch]) || !S.bills) {
    el.innerHTML = `<p class="loading">Loading votes.</p>`;
    try { await Promise.all([...need.map(loadChamber), loadBills()]); } catch (e) {
      el.innerHTML = `<p>Could not load the vote data (${esc(e.message)}). Check your connection and reload the page.</p>`;
      return;
    }
    if (S.view.i !== i) return; // the person moved on while loading
  }
  const chambers = S.view.mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  el.innerHTML = renderIssue(i, chambers);
}

function memberTable(mine, votes) {
  const rows = mine.map((m) => {
    const cv = votes.filter((v) => v.chamber === m.chamber);
    const c = { Y: 0, N: 0, P: 0, '-': 0, '.': 0 };
    for (const v of cv) c[posOf(v, m.id)]++;
    const cast = cv.length - c['.'];
    const name = `<th scope="row">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></th>`;
    if (!cast) return `<tr>${name}<td colspan="3" class="t14">${cv.length ? 'Not eligible for these votes' : 'No ' + (m.chamber === 'senate' ? 'Senate' : 'House') + ' votes on this issue'}</td></tr>`;
    return `<tr>${name}<td>${c.Y}</td><td>${c.N}${c.P ? ` <span class="t14">+${c.P} present</span>` : ''}</td><td>${c['-']}</td></tr>`;
  }).join('');
  return `<table class="mtab"><caption class="t14">Every roll call on this issue</caption><thead><tr><th scope="col"><span class="vh-only">Member</span></th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Missed</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="t14">Members miss votes for many reasons, including illness and family. A missed vote is shown as missed, not as a dodge.</p>`;
}
function missedLine(mine, votes) {
  const out = [];
  for (const m of mine) {
    const cv = votes.filter((v) => v.chamber === m.chamber && posOf(v, m.id) !== '.');
    const n = cv.filter((v) => posOf(v, m.id) === '-').length;
    if (n) out.push(`${esc(m.last)} missed ${n} of ${cv.length}`);
  }
  return out.length ? `<p class="missline"><span class="dot X" aria-hidden="true"></span>${out.join('. ')}.</p>` : '';
}

function renderIssue(issue, chambers) {
  const mode = S.view.mode;
  const mine = myMembers();
  const votes = issueVotes(issue, chambers);
  const groups = buildGroups(votes);
  const between = S.byIssue.get(issue) || [];
  const withStmt = votes.filter((v) => S.byVote.has(v.id)).length;
  // Bills your members could vote on come first. The rest (before they took office, or votes not open
  // to them) fold into one line so the page never opens on a dead end.
  const could = (g) => mine.some((m) => g.vs.some((v) => v.chamber === m.chamber && posOf(v, m.id) !== '.'));
  const live = mode === 'mine' ? groups.filter(could) : groups;
  const dead = mode === 'mine' ? groups.filter((g) => !could(g)) : [];
  const shown = live.slice(0, S.shown);
  const newest = groups.reduce((a, g) => (g.last > a ? g.last : a), '');
  const kind = issue === 'Nominations' ? 'nominations' : 'bills';
  const place = S.view.s ? ' ' + placeName(S.view.s, S.view.d) + '.' : '';
  const shared = viewingShared();
  const mineSaved = shared && S.loc && (S.loc.s !== S.view.s || S.loc.d !== S.view.d) ? S.loc : null;
  return `${sharedTakeHTML()}
    <div class="pagehead">
      <h1 class="t28" id="res-h">${esc(alias(issue))}${mode === 'all' ? ': everyone' : ''}</h1>
      <p class="t14">${groups.length} ${groups.length === 1 ? kind.replace(/s$/, '') : kind}, ${votes.length} ${votes.length === 1 ? 'vote' : 'votes'}. Newest ${esc(fmtDate(newest))}.${mode === 'mine' ? esc(place) : ''}${alias(issue) !== issue ? ` Congress.gov policy area: ${esc(issue)}.` : ''}</p>
      ${shared && mode === 'mine' ? `<p class="t14">Members in this take: ${esc(mine.map(fullName).join(', '))}.${mineSaved ? ` <button type="button" class="link" data-act="use-mine">Show my own members</button>` : ''}</p>` : ''}
      ${mode === 'mine' ? askGate(mine) : ''}
      ${mode === 'mine' && needsDistrict() ? `<p class="t14">Showing your senators. <button type="button" class="link" data-act="add-district">Add your district</button> to include your House member.</p>` : ''}
      ${mode === 'mine' && mine.length ? `${missedLine(mine, votes)}<details class="fold" data-key="totals"><summary>Totals</summary>${memberTable(mine, votes)}</details>` : ''}
      <p class="t14">Statements found for ${withStmt} of ${votes.length} ${votes.length === 1 ? 'vote' : 'votes'}. <button type="button" class="link" data-act="how">How this works</button></p>
    </div>
    ${!votes.length ? '<p>No votes on this issue in the chambers shown.</p>' : ''}
    <div class="bills">${shown.map((g) => billCard(g, mine, mode)).join('')}</div>
    ${live.length > S.shown ? `<p class="after rule"><button type="button" class="link" data-act="more-bills">${live.length - S.shown} more ${live.length - S.shown === 1 ? kind.replace(/s$/, '') : kind}</button></p>` : ''}
    ${dead.length ? `<details class="fold before rule" data-key="before"><summary>${dead.length} ${dead.length === 1 ? kind.replace(/s$/, '') : kind} your members could not vote on</summary>
      <p class="t14">They were not in office yet, or the vote was not open to them.</p><div class="before-body" data-g="${esc(dead.map((g) => g.key).join('|'))}"></div></details>` : ''}
    ${mode === 'mine' && votes.length ? '<p class="soon t14"><b>Coming soon:</b> the public record for each vote. How many constituents asked, and whether each member answered.</p>' : ''}
    ${mode === 'mine' ? betweenHTML(between, mine) : ''}
    <p class="after rule">${mode === 'mine'
      ? `<button type="button" class="link" data-act="mode" data-m="all">See how everyone voted on ${esc(alias(issue))}</button>`
      : (S.view.s ? `<button type="button" class="link" data-act="mode" data-m="mine">Back to ${shared ? 'the members in this take' : 'your members'}</button>` : `<button type="button" class="link" data-act="edit-where">See your own members</button>`)}</p>`;
}

// "Said between votes": what members said on this issue when no vote was happening. Closed by default,
// your own members first inside it.
function betweenHTML(list, mine) {
  if (!list.length) return '';
  const ids = new Set(mine.map((m) => m.id));
  const when = (st) => st.saidDate || st.event.date || '';
  const newest = (a, b) => when(b).localeCompare(when(a));
  const ofMine = list.filter((st) => ids.has(st.member)).sort(newest);
  const others = list.filter((st) => !ids.has(st.member)).sort(newest);
  // One topic across the whole issue gets named once, in the intro, instead of on every card.
  const topics = new Set(list.map((st) => st.event.title));
  const oneTopic = topics.size === 1 ? [...topics][0] : '';
  const card = (st, own) => stmtHTML(st, { react: own, topic: !oneTopic });
  const whose = viewingShared() ? 'the members in this take' : 'your members';
  return `<details class="fold between" data-key="between"><summary>Said between votes (${list.length})</summary>
    <p class="t14 intro">What members said about this issue outside a roll call${oneTopic ? `, all on ${esc(oneTopic)}` : ''}. ${ofMine.length ? `From ${whose} first, newest first.` : `None from ${whose} yet.`}</p>
    ${ofMine.map((st) => card(st, true)).join('')}
    ${others.length ? `<p class="subh">From other members (${others.length})</p>${others.map((st) => card(st, false)).join('')}` : ''}
    ${shareLinkFor(list.map((st) => st.id))}
  </details>`;
}

// One member's position on one vote, with the action under it.
const POS_WORD = { Y: 'Voted yes', N: 'Voted no', P: 'Voted present', '-': 'Missed this vote' };
function voteRow(v, m, compact) {
  const p = posOf(v, m.id);
  const k = takeKey(v.id, m.id);
  const cur = S.takes[k];
  const word = POS_WORD[p] || posWords(p, m);
  const btn = compact ? 'qbtn' : 'btn half';
  let act = '';
  if (S.asked[k]) act = askedLine(k, m);
  else if (!canAsk(m.id)) act = '';
  else if (p === '-') act = `<div class="take"><button type="button" class="${btn}" data-act="ask" data-tone="missed" data-e="${esc(v.id)}" data-m="${esc(m.id)}">Ask about the missed vote</button></div>`;
  else if (POS_WORD[p]) act = `<div class="take" role="group" aria-label="Your take on ${esc(fullName(m))}'s vote">
      <button type="button" class="${btn}" data-act="ask" data-tone="agree" data-e="${esc(v.id)}" data-m="${esc(m.id)}" aria-pressed="${cur === 'a'}">I agree</button>
      <button type="button" class="${btn}" data-act="ask" data-tone="disagree" data-e="${esc(v.id)}" data-m="${esc(m.id)}" aria-pressed="${cur === 'd'}">I disagree</button>
    </div>${cur ? '<p class="t14"><button type="button" class="link" data-act="open-share">Share my take</button></p>' : ''}`;
  return `<div class="vote-row p${p === '-' ? 'X' : p === '.' ? 'O' : p}${compact ? ' compact' : ''}" data-m="${esc(m.id)}" data-v="${esc(v.id)}">
    <p class="who">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></p>
    <p class="pos"><span class="dot" aria-hidden="true"></span><span class="word">${esc(word)}</span></p>
    ${act}
  </div>`;
}

// Did this member vote against most of their own party on this vote?
function brokeWithParty(v, id) {
  const m = S.byId.get(id);
  const p = m && posOf(v, id);
  if (!m || (p !== 'Y' && p !== 'N')) return false;
  v._t = v._t || countVote(v);
  const t = v._t[isCurrent(m) ? m.party : 'former'];
  if (!t || t.Y === t.N) return false;
  return p !== (t.Y > t.N ? 'Y' : 'N');
}
// Your members' statements open; everyone else's one tap away, party-breakers first.
function statementsFor(v, mine) {
  const list = S.byVote.get(v.id) || [];
  if (!list.length) return '';
  const ids = new Set(mine.map((m) => m.id));
  const own = list.filter((st) => ids.has(st.member));
  const rank = (st) => (brokeWithParty(v, st.member) ? 0 : 1);
  const others = list.filter((st) => !ids.has(st.member)).sort((a, b) => rank(a) - rank(b));
  return `${own.map((st) => stmtHTML(st, { react: true })).join('')}
    ${others.length ? `<details class="fold" data-key="said:${esc(v.id)}"><summary>${own.length ? 'What others said' : 'What members said'} (${others.length})</summary>
      ${others.map((st) => stmtHTML(st, { note: rank(st) === 0 ? 'Voted against most of their party here' : '' })).join('')}</details>` : ''}`;
}

function resultLine(v) {
  const ch = v.chamber === 'senate' ? 'Senate' : 'House';
  return `<p class="t14 result">${ch}: ${esc(outcome(v))} on ${esc(fmtDate(v.date))}. <a href="${recordUrl(v)}" target="_blank" rel="noopener">Record</a></p>`;
}
// One vote inside a card. The head vote of each chamber shows big; folded votes are compact.
function voteBlock(v, mine, mode, isHead, seen) {
  const c = v._c || classify(v);
  const who = mine.filter((m) => m.chamber === v.chamber);
  const purpose = purposeOf(v);
  const showExplain = c.explain && !(seen && seen.has(c.label));
  if (seen) seen.add(c.label);
  const plain = isHead && c.label === 'Final vote';
  let body;
  if (mode === 'mine') body = who.map((m) => voteRow(v, m, !isHead)).join('');
  else body = isHead ? tallyHTML(v, mine) : tallyLine(v);
  return `<div class="vote${isHead ? ' head' : ' sub'}" id="vote-${esc(v.id)}">
    ${plain ? '' : `<p class="lbl">${esc(c.label)}${v.bill && !isHead ? `, ${esc(billLabelV(v))}` : ''}</p>`}
    ${resultLine(v)}
    ${showExplain ? `<p class="t14">${esc(c.explain)}</p>` : ''}
    ${purpose ? `<p class="t14">${esc(purpose)}</p>` : ''}
    ${body}
    ${mode === 'mine' && isHead ? `<details class="fold small" data-key="tally:${esc(v.id)}"><summary>Totals by party</summary>${tallyHTML(v, [])}</details>` : ''}
    ${statementsFor(v, mine)}
  </div>`;
}

// The first whole sentence of the CRS summary, with the link to the rest.
function crsHTML(g) {
  const b = g.bv && billInfo(bkey(g.bv));
  const label = g.bill && !isNomBill(g.vs[0]) ? billLabelV(g.bv) : '';
  let sum = '';
  if (b && b.summary && g.tier === 0) {
    sum = b.summary.trim();
    // CRS summaries often open by repeating the title; drop it so the line starts with what the bill does.
    for (const t of [b.title, b.shortTitle]) if (t && sum.startsWith(t)) { sum = sum.slice(t.length).trim(); break; }
    // Some open with a variant of the title and no period ("... Compliance Act This bill prohibits ...").
    const lead = /^[^.!?]{1,200}?\s+(?=This (bill|act|joint resolution|concurrent resolution|resolution)\b)/.exec(sum);
    if (lead) sum = sum.slice(lead[0].length);
    sum = firstSentence(sum);
  }
  if (!sum) return label ? `<p class="t14">${b && b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(label)} on Congress.gov</a>` : esc(label)}</p>` : '';
  return `<p class="sum">${esc(sum)}</p>
    <p class="t14 crs">Congressional Research Service summary${b.summaryDate ? `, ${esc(fmtDate(b.summaryDate))}` : ''}. ${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(label)} on Congress.gov</a>` : esc(label)}</p>`;
}
// Shown when a vote appears under an issue other than its official policy area.
function vehicleNote(g) {
  const o = g.bv && ovFor(g.bv);
  const v = g.vs[0];
  if (!o || v.issue === S.view.i) return '';
  return `<p class="t14 vehicle">${o.why ? esc(o.why) + ' ' : ''}Congress.gov files it under &ldquo;${esc(v.issue)}&rdquo;.${o.source ? ` <a href="${esc(o.source)}" target="_blank" rel="noopener">Source</a>` : ''}</p>`;
}
function shareLinkFor(ids) {
  const set = new Set(ids);
  return Object.keys(S.takes).some((k) => set.has(k.split('~')[0])) ? '<p class="t14"><button type="button" class="link" data-act="open-share">Share my take</button></p>' : '';
}

function billCard(g, mine, mode) {
  const chambers = mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const heads = chambers.map((ch) => g.head[ch]).filter(Boolean);
  // Any vote with a statement sits up front, so what they said is next to the vote it is about.
  const front = new Set(heads.map((v) => v.id));
  for (const v of g.vs) if (S.byVote.has(v.id) && chambers.includes(v.chamber)) front.add(v.id);
  const frontVotes = g.vs.filter((v) => front.has(v.id)).sort(byImportance);
  const rest = g.vs.filter((v) => !front.has(v.id) && chambers.includes(v.chamber)).sort(byImportance);
  const noVote = mode === 'mine' ? chambers.filter((ch) => !g.head[ch]) : [];
  if (!frontVotes.length) return '';
  let missedRest = 0;
  if (mode === 'mine') for (const v of rest) for (const m of mine) if (m.chamber === v.chamber && posOf(v, m.id) === '-') missedRest++;
  const ids = g.vs.map((v) => v.id);
  for (const v of g.vs) for (const st of S.byVote.get(v.id) || []) ids.push(st.id);
  return `<article class="bill">
    <h2 class="t20">${esc(g.title)}</h2>
    ${vehicleNote(g)}
    ${crsHTML(g)}
    ${frontVotes.map((v) => voteBlock(v, mine, mode, true, null)).join('')}
    ${noVote.length ? `<p class="t14">${noVote.map((ch) => (ch === 'senate' ? 'The Senate' : 'The House')).join(' and ')} did not hold a recorded vote on ${isNomBill(g.vs[0]) ? 'this' : 'this bill number'}${noVote.includes('house') && isNomBill(g.vs[0]) ? ' (the House does not vote on nominations)' : ''}.</p>` : ''}
    ${rest.length ? `<details class="fold more" data-key="${esc(g.key)}" data-g="${esc(g.key)}">
      <summary>${rest.length} more ${rest.length === 1 ? 'vote' : 'votes'} on this: ${esc(summarizeKinds(rest))}${missedRest ? `. ${missedRest} missed by ${viewingShared() ? 'these members' : 'your members'}` : ''}</summary>
      <div class="more-body"></div>
    </details>` : ''}
    ${shareLinkFor(ids)}
  </article>`;
}
function summarizeKinds(vs) {
  const c = {};
  for (const v of vs) { const t = v._c.tier === 2 ? 'amendments' : v._c.tier === 0 ? 'other final votes' : 'procedure'; c[t] = (c[t] || 0) + 1; }
  return Object.entries(c).map(([k, n]) => n + ' ' + (n === 1 ? k.replace(/s$/, '') : k)).join(', ');
}
function fillMore(det) {
  const body = det.querySelector('.more-body');
  if (!body || body.dataset.filled) return;
  const mode = S.view.mode;
  const mine = myMembers();
  const chambers = mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const votes = issueVotes(S.view.i, chambers).filter((v) => groupKey(v) === det.dataset.g);
  const g = buildGroups(votes)[0];
  if (!g) return;
  const heads = new Set(chambers.map((ch) => g.head[ch] && g.head[ch].id));
  const rest = g.vs.filter((v) => !heads.has(v.id) && !S.byVote.has(v.id)).sort(byImportance);
  body.innerHTML = rest.map((v) => foldedVote(v, mine, mode)).join('');
  body.dataset.filled = '1';
}
// A folded vote is one plain row: what it was, the result, and your members' votes in words.
// Its explanation and buttons appear only when the row is opened.
const SHORT_POS = { Y: 'yes', N: 'no', P: 'present', '-': 'missed' };
function foldedVote(v, mine, mode) {
  const c = v._c || classify(v);
  const who = mine.filter((m) => m.chamber === v.chamber && SHORT_POS[posOf(v, m.id)]);
  const words = mode === 'mine' ? who.map((m) => `${esc(m.last)} ${SHORT_POS[posOf(v, m.id)]}`).join(', ') : '';
  return `<details class="vrow" id="vote-${esc(v.id)}" data-key="v:${esc(v.id)}"><summary><span><b>${esc(c.label)}</b> <span class="t14">${v.chamber === 'senate' ? 'Senate' : 'House'}, ${esc(outcome(v))}, ${esc(fmtDate(v.date))}</span>${words ? `<br>${words}` : ''}</span></summary>
    <div class="vote sub">
      ${c.explain ? `<p class="t14">${esc(c.explain)}</p>` : ''}
      ${purposeOf(v) ? `<p class="t14">${esc(purposeOf(v))}</p>` : ''}
      <p class="t14 result"><a href="${recordUrl(v)}" target="_blank" rel="noopener">Record</a></p>
      ${mode === 'mine' ? mine.filter((m) => m.chamber === v.chamber).map((m) => voteRow(v, m, true)).join('') : tallyLine(v)}
    </div></details>`;
}
// Bills your members could not vote on: title and result lines only.
function fillBefore(det) {
  const body = det.querySelector('.before-body');
  if (!body || body.dataset.filled) return;
  const keys = new Set(body.dataset.g.split('|'));
  const chambers = [...new Set(myMembers().map((m) => m.chamber))];
  const groups = buildGroups(issueVotes(S.view.i, chambers).filter((v) => keys.has(groupKey(v))));
  body.innerHTML = groups.map((g) => `<div class="plainbill"><p><b>${esc(g.title)}</b></p>${chambers.map((ch) => g.head[ch]).filter(Boolean).map(resultLine).join('')}</div>`).join('');
  body.dataset.filled = '1';
}

// ---------- everyone: tallies ----------
function countVote(v) {
  const d = S.votes[v.chamber];
  const t = {};
  d.members.forEach((id, i) => {
    const p = v.pos[i];
    if (p === '.') return;
    const m = S.byId.get(id);
    const k = isCurrent(m) && m ? m.party : 'former';
    t[k] = t[k] || { Y: 0, N: 0, P: 0, '-': 0 };
    t[k][p]++;
  });
  return t;
}
const ROWS = [['D', 'Democrats'], ['R', 'Republicans'], ['I', 'Independents'], ['former', 'Former members']];
function tallyHTML(v, mine) {
  const t = countVote(v);
  const named = Object.values(t).reduce((a, r) => a + r.Y, 0);
  const namedN = Object.values(t).reduce((a, r) => a + r.N, 0);
  const mineHere = mine.filter((m) => m.chamber === v.chamber);
  const yours = mineHere.length ? `<p class="t14 yours">${mineHere.map((m) => `${esc(fullName(m))}: <b>${esc(posWords(posOf(v, m.id), m).toLowerCase())}</b>`).join('. ')}.</p>` : '';
  const gap = named !== v.yea || namedN !== v.nay ? `<p class="t14">The official count is ${v.yea} yes and ${v.nay} no. Our member list accounts for ${named} yes and ${namedN} no; the rest were cast by members not in our list yet.</p>` : '';
  return `<table class="tally" data-yea="${v.yea}" data-nay="${v.nay}"><thead><tr><th scope="col">Party</th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Present</th><th scope="col">Did not vote</th></tr></thead>
    <tbody>${ROWS.filter(([k]) => t[k]).map(([k, label]) => `<tr><th scope="row">${label}</th><td>${t[k].Y}</td><td>${t[k].N}</td><td>${t[k].P}</td><td>${t[k]['-']}</td></tr>`).join('')}</tbody></table>
    ${gap}${yours}
    <details class="names" data-key="names:${esc(v.id)}" data-v="${esc(v.id)}"><summary>All ${v.chamber === 'senate' ? 'senators' : 'House members'} by name</summary><div class="names-body"></div></details>`;
}
function tallyLine(v) {
  const t = countVote(v);
  return `<p class="t14 tline">${ROWS.filter(([k]) => t[k]).map(([k, label]) => `<span>${label}: ${t[k].Y} yes, ${t[k].N} no${t[k]['-'] ? `, ${t[k]['-']} did not vote` : ''}</span>`).join('')}</p>`;
}
function fillNames(det) {
  const body = det.querySelector('.names-body');
  if (!body || body.dataset.filled) return;
  const v = voteById(det.dataset.v);
  if (!v) return;
  const d = S.votes[v.chamber];
  const names = { Y: [], N: [], P: [], '-': [] };
  d.members.forEach((id, i) => { const p = v.pos[i]; if (names[p]) names[p].push(S.byId.get(id) || { name: 'Member ' + id, last: id, state: '', party: '?', chamber: v.chamber, current: false }); });
  const order = [['Y', 'Voted yes'], ['N', 'Voted no'], ['P', 'Voted present'], ['-', 'Did not vote']];
  body.innerHTML = order.filter(([p]) => names[p].length).map(([p, w]) => `<div class="nl"><p class="subh">${w} (${names[p].length})</p><ul>${names[p].sort((a, b) => a.state.localeCompare(b.state) || a.last.localeCompare(b.last)).map((m) => `<li>${esc(m.name)} <span class="t14">${esc(m.party !== '?' ? tag(m) : '')}${isCurrent(m) ? '' : ' former member'}</span></li>`).join('')}</ul></div>`).join('');
  body.dataset.filled = '1';
}

// ---------- the leader vote and other unrecorded events ----------
// Display order of the categories. Each person lands in exactly one.
const CATS = [
  ['Schumer', 'Backed Schumer', 's1'],
  ['Van Hollen', 'Backed Van Hollen', 's2'],
  ['Neither', 'Neither candidate', 's3'],
  ['undecided', 'Undecided before the vote', 's5'],
  ['declined', 'Declined to say how they voted', 's6'],
  ['wouldnt', "Would not say whom they'd back", 's6'],
  ['abstained', 'Abstained', 's7'],
  ['notpart', 'Did not take part', 's8'],
  ['spoke', 'Spoke without naming a side', 's9'],
  ['none', 'No public statement found by us', 's4'],
];
const CAT = Object.fromEntries(CATS.map(([k, label, cls]) => [k, { label, cls }]));
const DODGE_CATS = new Set(['declined', 'wouldnt', 'abstained']);
// People a source says did not take part but who have no statement entry. Wording and link from
// data/statements-notes.md (The Washington Post's list of who did not vote).
const ROSTER_NOTES = {
  'senate-democratic-leader-election-secret-ballot': {
    K000367: { notpart: true, text: 'The Washington Post reports that Klobuchar (governor-elect) and Murphy (recovering from a stroke) did not vote.', url: 'https://web.archive.org/web/20261201215552/https://www.washingtonpost.com/politics/interactive/2026/11/18/these-are-senate-democrats-backing-schumer-van-hollen-majority-leader/', outlet: 'The Washington Post (Wayback Machine copy)', date: '2026-12-01' },
  },
};
// Which category a person belongs in. A source saying they did not take part wins, then abstaining,
// then a side they named, then a refusal, then being undecided beforehand.
function categorize(p) {
  const l = p.list;
  if (l.some((st) => st.votedInEvent === false) || (p.note && p.note.notpart)) return 'notpart';
  if (l.some((st) => st.type === 'abstained')) return 'abstained';
  if (p.backed && CAT[p.backed]) return p.backed;
  // Refusing after the ballot (how they voted) is different from refusing beforehand (whom they'd back).
  if (l.some((st) => st.type === 'declined' && (st.timing === 'after' || st.timing === 'day-of'))) return 'declined';
  if (l.some((st) => st.type === 'declined')) return 'wouldnt';
  if (l.some((st) => st.type === 'undecided')) return 'undecided';
  return l.length ? 'spoke' : 'none';
}
const isSenateDemEvent = (ev) => /senate democratic/i.test(ev.title);
// Hand-checked roster facts for an unrecorded event (overrides.json "events"), e.g. outgoing senators who could not vote.
const evOv = (ev) => (S.overrides && S.overrides.events && S.overrides.events[ev.key.slice(2)]) || {};
const isOutgoing = (ev, m) => (evOv(ev).outgoing || []).includes(m.id);
const eligibleFor = (ev) => (m) => isCurrent(m) && m.chamber === 'senate' && !isOutgoing(ev, m) && (!isSenateDemEvent(ev) || m.party === 'D' || m.party === 'I');
function eventPeople(ev) {
  const people = new Map();
  const add = (k, member, name) => { if (!people.has(k)) people.set(k, { key: k, member, name, list: [], backed: null }); return people.get(k); };
  for (const m of S.members.filter(eligibleFor(ev))) add(m.id, m.id, m.name);
  for (const st of ev.list) {
    const p = add(st.member || st.name, st.member, st.name);
    p.list.push(st);
    if (st.backed && !p.backed) p.backed = st.backed;
  }
  const notes = ROSTER_NOTES[ev.key.slice(2)] || {};
  for (const p of people.values()) { p.note = notes[p.member] || null; p.cat = categorize(p); }
  return people;
}
function categoryCounts(ev) {
  const c = {};
  for (const p of eventPeople(ev).values()) c[p.cat] = (c[p.cat] || 0) + 1;
  return c;
}
function personName(p) {
  const m = p.member && S.byId.get(p.member);
  // A House member in a Senate caucus vote is there as a senator-elect.
  return m ? { name: fullName(m), tag: tag(m) + (m.chamber === 'house' ? ', senator-elect' : ''), m } : { name: p.name || 'Unknown', tag: 'senator-elect' + ((p.list.find((st) => st.state) || {}).state ? ', ' + p.list.find((st) => st.state).state : ''), m: null };
}
// One card per person, with every statement and source of theirs inside it.
function personCard(p, opts = {}) {
  const who = personName(p);
  const c = CAT[p.cat];
  const cls = DODGE_CATS.has(p.cat) ? 'dodge' : p.cat === 'none' ? 'none' : 'said';
  const note = p.note ? `<div class="pst"><p class="stmt-s">${esc(p.note.text)}</p><p class="src t14">Source: <a href="${esc(p.note.url)}" target="_blank" rel="noopener">${esc(p.note.outlet)}</a>, published ${esc(fmtDate(p.note.date))}</p></div>` : '';
  // A statement's own label shows only when it adds to the category ("Declined to say" is not repeated).
  const body = p.list.length || note
    ? note + p.list.map((st) => `<div class="pst">${st.type !== 'said' && !c.label.startsWith(kindOf(st).word) ? `<p class="pk t14">${esc(kindOf(st).word)}</p>` : ''}${stmtBody(st)}</div>`).join('')
    : `<p class="t14">We have not found anything ${esc(who.m ? who.m.last : p.name)} said about this vote. That is not proof of silence; it is what we have collected so far.</p>`;
  const head = `<p class="stmt-h"><span class="kind cat"><span class="sw ${c.cls}" aria-hidden="true"></span> ${esc(c.label)}</span> ${esc(who.name)} <span class="t14">${esc(who.tag)}</span></p>`;
  if (!opts.mine) return `<div class="stmt pcard ${cls}">${head}${body}</div>`;
  // Your own members: one line each with the action right under it; what they said is one tap away.
  let ask = '';
  if (who.m && canAsk(who.m.id) && ['declined', 'wouldnt', 'none'].includes(p.cat)) {
    const k = takeKey(opts.ev.key, who.m.id);
    ask = S.asked[k] ? askedLine(k, who.m) : `<div class="take"><button type="button" class="btn half" data-act="ask" data-tone="ballot" data-e="${esc(opts.ev.key)}" data-m="${esc(who.m.id)}">Ask about this vote</button></div>`;
  }
  const n = p.list.length + (p.note ? 1 : 0);
  return `<div class="stmt pcard ${cls}">
    ${head}
    ${ask}
    ${n ? `<details class="fold small" data-key="said:${esc(opts.ev.key)}:${esc(p.key)}"><summary>Statements and sources (${n})</summary>${body}${who.m && p.list.length ? stmtReact(p.list[0], who.m) : ''}</details>` : body}
  </div>`;
}
function sideTally(ev, people) {
  const counts = {};
  for (const p of people.values()) counts[p.cat] = (counts[p.cat] || 0) + 1;
  const total = people.size;
  const asOf = ev.list.reduce((a, st) => (st.source.date > a ? st.source.date : a), '');
  const shown = CATS.filter(([k]) => counts[k]);
  return `<div class="sidetally">
    <p class="subh">Everyone in the caucus, by what they said publicly</p>
    <div class="bar" aria-hidden="true">${shown.map(([k, , cls]) => `<span class="${cls}" style="flex:${counts[k]}"></span>`).join('')}</div>
    <ul class="sides">${shown.map(([k, label, cls]) => `<li><span class="sw ${cls}"></span>${esc(label)} <b>${counts[k]}</b></li>`).join('')}</ul>
    <p class="t14">${total} people: the Democratic and independent senators who will serve in the next Congress, including senators-elect${(evOv(ev).outgoing || []).length ? ` (outgoing senators could not vote${evOv(ev).source ? `, per <a href="${esc(evOv(ev).source)}" target="_blank" rel="noopener">The Washington Post</a>` : ''})` : ''}. As of ${esc(fmtDate(asOf))}. There is no official record by name: it was a secret ballot. A pledge made before the vote does not prove how someone voted. Undecided before the vote is not a refusal.</p>
  </div>`;
}

function renderEvent(ev) {
  const mode = S.view.mode;
  const mine = myMembers();
  const eligible = eligibleFor(ev);
  const people = eventPeople(ev);
  const plain = (m, text) => `<div class="evm"><p class="who">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></p><p class="t14">${text}</p></div>`;

  const mineHTML = mine.map((m) => {
    // A House member with statements on a Senate caucus vote is there as a senator-elect, who could vote.
    if (m.chamber === 'house' && people.has(m.id) && people.get(m.id).list.length) return personCard(people.get(m.id), { mine: true, ev });
    if (m.chamber === 'house') return plain(m, 'House members do not vote in this.');
    if (isOutgoing(ev, m)) { const o = evOv(ev); return plain(m, `Outgoing senator, so not part of this vote. ${esc(o.note || '')} <a href="${esc(o.source)}" target="_blank" rel="noopener">Source</a>`); }
    if (!eligible(m)) return plain(m, 'Not part of this vote. Only Senate Democrats and the independents who caucus with them chose this leader.');
    return personCard(people.get(m.id), { mine: true, ev });
  }).join('');

  // The incoming senator-elect for the reader's state voted in this even though they aren't a senator yet.
  const shownIds = new Set(mine.map((m) => m.id));
  const incoming = S.view.s ? [...people.values()].filter((p) => p.list.length && !shownIds.has(p.member) && (p.member
    ? (() => { const m = S.byId.get(p.member); return m && m.chamber === 'house' && m.state === S.view.s; })()
    : p.list.some((st) => st.state === S.view.s))) : [];
  const incomingHTML = incoming.length ? `<p class="subh">Incoming senator-elect for ${esc(STATES[S.view.s])}</p>${incoming.map((p) => personCard(p, { mine: true, ev })).join('')}` : '';

  let all = '';
  if (mode === 'all') {
    all = CATS.map(([k, label]) => {
      const list = [...people.values()].filter((p) => p.cat === k).sort((a, b) => personName(a).name.localeCompare(personName(b).name));
      if (!list.length) return '';
      const notes = {
        Schumer: 'Most of these are pledges made before the vote. The ballot was secret, so a pledge is not proof of the actual vote. Each statement says when it was made.',
        undecided: 'Publicly uncommitted before the vote. That is not a refusal to say.',
        declined: 'Asked after the vote how they voted, they would not say.',
        wouldnt: 'Asked before the vote whom they would back, they would not say.',
        none: 'A gap in what we have collected, not a finding that they stayed silent.',
      };
      if (k === 'none') return `<section class="evsec"><h2 class="t20">${esc(label)} (${list.length})</h2><p class="t14">${notes.none}</p><ul class="silent">${list.map((p) => { const w = personName(p); return `<li>${esc(w.name)} <span class="t14">${esc(w.tag)}</span></li>`; }).join('')}</ul></section>`;
      return `<section class="evsec"><h2 class="t20">${esc(label)} (${list.length})</h2>${notes[k] ? `<p class="t14">${esc(notes[k])}</p>` : ''}${list.map((p) => personCard(p)).join('')}</section>`;
    }).join('');
  }
  return `${sharedTakeHTML()}
    <div class="pagehead">
      <h1 class="t28" id="res-h">${esc(ev.title)}</h1>
      <p class="t14">${esc(fmtDate(ev.date))}. Secret ballot, so there is no official record of who voted how. What each senator said publicly, with sources.</p>
    </div>
    ${mine.length ? `<p class="subh">${viewingShared() ? 'Members in this take' : 'Your members'}</p>${askGate(mine)}<div class="evmine">${mineHTML}${incomingHTML}</div>` : ''}
    ${sideTally(ev, people)}
    <p class="after rule">${mode === 'mine' ? '<button type="button" class="link" data-act="mode" data-m="all">See every senator in the caucus, with sources</button>' : `<button type="button" class="link" data-act="mode" data-m="mine">Back to ${viewingShared() ? 'the members in this take' : 'your members'}</button>`}</p>
    ${all}`;
}

// ---------- shared takes ----------
function parseTakes(t) {
  if (!t) return [];
  return t.split(',').map((x) => { const [e, b, v] = x.split('~'); return e && b && ['a', 'd', 'Y', 'N'].includes(v) ? [e + '~' + b, v] : null; }).filter(Boolean);
}
function sharedTakeHTML() {
  const list = takeSentences(parseTakes(S.view.t));
  if (!list.length) return '';
  return `<aside class="shared"><p class="subh">A take someone shared with you</p><ul>${list.map((x) => `<li>${esc(x.text)} ${x.vote ? `<button type="button" class="link" data-act="jump" data-v="${esc(x.id)}">See this vote</button>` : `<a href="${esc(x.url)}" target="_blank" rel="noopener">Source</a>`}</li>`).join('')}</ul>
    <p class="t14">Every vote is from the public record. <button type="button" class="link" data-act="clear-shared">Hide this</button></p></aside>`;
}
function currentTakes() {
  const i = S.view.i;
  if (!i) return [];
  let ids;
  if (i.startsWith('x:')) {
    const ev = S.events.find((e) => e.key === i);
    ids = new Set(ev ? ev.list.map((x) => x.id) : []);
  } else {
    ids = new Set();
    for (const v of issueVotes(i, ['senate', 'house'])) ids.add(v.id);
    for (const [vid, list] of S.byVote) for (const st of list) if (ids.has(vid)) ids.add(st.id);
    for (const st of S.byIssue.get(i) || []) ids.add(st.id);
  }
  return Object.entries(S.takes).filter(([k]) => ids.has(k.split('~')[0]));
}
// Everything you agreed or disagreed with on this issue: one plain sentence and one record link per vote.
function shareText() {
  const list = currentTakes();
  const topic = issueName(S.view.i);
  const sentences = takeSentences(list);
  const t = list.map(([k, v]) => k + '~' + v).join(',');
  const url = location.origin + location.pathname + hashFor({ t, mode: 'mine' });
  const text = sentences.length === 1
    ? sentences[0].text + ' ' + sentences[0].url + '\n\nSee the votes:'
    : 'My take on ' + topic + ':\n' + sentences.map((x) => '- ' + x.text + ' ' + x.url).join('\n') + '\n\nSee the votes:';
  return { text, url, title: 'On the Stand: ' + topic };
}
function openShare() {
  if ($('#ask').open) $('#ask').close();
  const s = shareText();
  const box = $('#sharetext');
  box.textContent = s.text + '\n' + s.url;
  $('#sharestatus').textContent = '';
  $('#sharebtn').hidden = !navigator.share;
  const dlg = $('#sharebox');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  box.scrollTop = 0;
}

// ---------- the ask sheet ----------
const shortName = (m) => title(m) + ' ' + m.last;
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
// Asking and calling are only ever for the reader's own members, from the place they chose themselves,
// never from the place in a link someone sent them.
function ownMembers() {
  const l = S.loc;
  if (!l || !STATES[l.s]) return [];
  const out = senatorsOf(l.s);
  const r = repOf(l.s, l.d);
  if (r) out.push(r);
  return out;
}
const canAsk = (id) => ownMembers().some((m) => m.id === id);
function askGate(mine) {
  if (!mine.length || mine.every((m) => canAsk(m.id))) return '';
  const claim = `<button type="button" class="link" data-act="claim-loc">I live here</button>`;
  if (!S.loc) return `<p class="t14">To ask these members about a vote, tell us this is where you live. ${claim}</p>`;
  // A shared take already offers "Show my own members" in its header.
  return `<p class="t14">You can ask only your own members (${esc(placeName(S.loc.s, S.loc.d))}). ${viewingShared() ? '' : '<button type="button" class="link" data-act="use-mine">Show my members</button> or '}${claim}</p>`;
}
function openerFor(a, tone = a.tone) {
  if (tone === 'ballot') {
    const ev = S.events.find((e) => e.key === a.e);
    return `How did you vote in the ${ev.title.replace(/\s*\([^)]*\)\s*$/, '')} on ${longDate(ev.date)}? It was a secret ballot, so I am asking you directly.`;
  }
  const v = voteById(a.e);
  const what = phraseFor(v, true);
  const when = longDate(v.date);
  if (tone === 'missed') return `Why did you miss the vote on ${what} on ${when}?`;
  const w = { Y: 'yes', N: 'no', P: 'present' }[posOf(v, a.m)];
  if (tone === 'agree') return `Thank you for voting ${w} on ${what} on ${when}.`;
  return `Why did you vote ${w} on ${what} on ${when}? I disagree with that vote.`;
}
// Their own words: at least 8 different words, and at least 4 that are not in any opening line, so a trimmed or
// reworded copy of the opener, or one word repeated, stays locked. Invisible characters (format and combining marks)
// are removed so they cannot split opener words into "new" ones, and a word that mixes alphabets does not count.
// This is a nudge against pasted form letters, not a wall: someone set on typing filler can always get past it.
const SCRIPTS = ['Latin', 'Cyrillic', 'Greek', 'Arabic', 'Hebrew', 'Han', 'Hiragana', 'Katakana', 'Hangul', 'Devanagari'].map((x) => new RegExp(`^\\p{Script=${x}}+$`, 'u'));
const wordsOf = (s) => (s.normalize('NFKC').replace(/[\p{Cf}\p{Mn}\p{Me}]/gu, '').toLowerCase().match(/\p{L}+/gu) || [])
  .filter((w) => w.length >= 2 && SCRIPTS.some((r) => r.test(w)));
function ownOK(a) {
  const tones = a.tone === 'ballot' ? ['ballot'] : ['agree', 'disagree', 'missed'];
  const opener = new Set(tones.flatMap((t) => wordsOf(openerFor(a, t))));
  const words = new Set(wordsOf(a.own));
  return words.size >= 8 && [...words].filter((w) => !opener.has(w)).length >= 4;
}
function whereFrom() {
  const { s, d, zip } = S.loc;
  if (zip) return 'in ZIP ' + zip;
  return 'in ' + (repOf(s, d) && houseOf(s).length > 1 ? `${STATES[s]}'s ${ordinal(d)} District` : STATES[s]);
}
const scriptHTML = (op) => `<div class="script"><p class="t14">Your call script</p><p>Hi, I am a constituent ${esc(whereFrom())}. ${esc(op)} <span class="echo"></span></p></div>`;
function askHTML() {
  const a = S.ask;
  const m = S.byId.get(a.m);
  const op = openerFor(a);
  const title = a.tone === 'agree' ? `Thank ${shortName(m)}` : a.tone === 'ballot' ? `Ask ${shortName(m)} about this vote` : `Ask ${shortName(m)} why`;
  const senate = m.chamber === 'senate';
  const site = m.contactForm || m.url;
  const tones = a.tone === 'agree' || a.tone === 'disagree'
    ? `<div class="seg" role="group" aria-label="Your take"><button type="button" data-act="tone" data-tone="agree" aria-pressed="${a.tone === 'agree'}">I agree</button><button type="button" data-act="tone" data-tone="disagree" aria-pressed="${a.tone === 'disagree'}">I disagree</button></div>` : '';
  // The main button sits in a sticky footer so the on-screen keyboard cannot hide it.
  const foot = senate
    ? `<div class="sheet-foot"><button type="button" class="btn fill" data-act="send" disabled>Copy and open ${esc(shortName(m))}'s ${m.contactForm ? 'form' : 'website'}</button></div>
       <p class="t14">Opens ${esc(hostOf(site))}${m.contactForm ? '' : ', their website'}. Paste your message there and send it yourself.</p>
       <details class="fold small" data-key="orcall"><summary>Or call ${esc(m.phone)}</summary>${scriptHTML(op)}
         <a class="btn" id="call" href="tel:${esc(m.phone)}" aria-disabled="true">Call ${esc(m.phone)}</a></details>`
    : `${scriptHTML(op)}
       <div class="sheet-foot"><a class="btn fill" id="call" href="tel:${esc(m.phone)}" aria-disabled="true">Call ${esc(m.phone)}</a></div>
       <p class="t14">Their Washington office. Or write at <a href="${esc(site)}" target="_blank" rel="noopener">${esc(hostOf(site))}</a>.</p>`;
  return `<div class="sheet-top"><h2 class="t20" id="ask-h">${esc(title)}</h2><button type="button" class="link" data-act="close-ask">Close</button></div>
    ${tones}
    <div><p class="t14">Your message starts with the vote</p><p class="opener">${esc(op)}</p></div>
    <div><label for="own">Now add your own sentence</label>
      <p class="t14">How does this affect you or ${esc(STATES[S.loc.s])}? We never change your words.</p>
      <textarea id="own" rows="3">${esc(a.own)}</textarea></div>
    ${foot}
    <button type="button" class="btn" data-act="sent" disabled>${senate ? 'I sent it or called' : 'I called'}</button>
    <p class="t14" id="ask-note" role="status"></p>
    ${a.tone === 'agree' || a.tone === 'disagree' ? '<p class="t14"><button type="button" class="link" data-act="share-take">Just share my take</button> No message to the member.</p>' : ''}`;
}
function updateLock() {
  const a = S.ask;
  if (!a) return;
  const ok = ownOK(a);
  for (const b of document.querySelectorAll('#ask [data-act="send"], #ask [data-act="sent"]')) b.disabled = !ok;
  const call = $('#call');
  if (call) call.setAttribute('aria-disabled', String(!ok));
  for (const e of document.querySelectorAll('#ask .echo')) e.innerHTML = ok ? esc(a.own) : '<span class="t14">[your sentence]</span>';
  if (!a.status) $('#ask-note').textContent = ok ? `"${$('#ask [data-act="sent"]').textContent}" saves this on your device only.` : 'Unlocks after 8 different words of your own. Offices discount identical messages.';
}
function openAsk(e, m, tone) {
  if (!canAsk(m)) return;
  // A take is recorded only when the person picks one (I agree, I disagree), never by opening a sheet.
  if (tone === 'agree' || tone === 'disagree') setTake(takeKey(e, m), tone === 'agree' ? 'a' : 'd');
  // Their sentence comes along as an editable draft only to another member on the same vote with the same take,
  // so words written about one vote never unlock a message about another.
  if (S.lastOwn == null) { try { S.lastOwn = JSON.parse(sessionStorage.getItem('wts-a-draft')) || {}; } catch { S.lastOwn = {}; } }
  const d0 = S.lastOwn;
  S.ask = { e, m, tone, own: d0.e === e && d0.tone === tone && typeof d0.own === 'string' ? d0.own : '' };
  $('#askbody').innerHTML = askHTML();
  updateLock();
  const d = $('#ask');
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  d.scrollTop = 0;
  fitSheet();
}
// Keep the sheet inside the visible area when the on-screen keyboard opens.
function fitSheet() {
  const d = $('#ask');
  const vv = window.visualViewport;
  // Phones only: on wider screens the sheet is a centered dialog.
  if (!d.open || !vv || window.innerWidth >= 700) return;
  d.style.maxHeight = Math.round(vv.height * 0.92) + 'px';
  d.style.marginBottom = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) + 'px';
}
if (window.visualViewport) { visualViewport.addEventListener('resize', fitSheet); visualViewport.addEventListener('scroll', fitSheet); }
function messageText(a) {
  // Their words exactly as typed, then the official record of the vote.
  const v = a.tone === 'ballot' ? null : voteById(a.e);
  return openerFor(a) + '\n\n' + a.own + (v ? '\n\nThe vote: ' + recordUrl(v) : '');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    try { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch { return false; }
  }
}

// ---------- ZIP ----------
async function lookupZip(z) {
  S.zip = z; S.zipMsg = ''; S.zipHits = null;
  if (!/^\d{5}$/.test(z)) { S.zipMsg = 'Type the 5 digits of your ZIP code.'; render(); focusZip(); return; }
  try {
    if (!S.zipTable) S.zipTable = await getJSON('zip-districts.json');
  } catch { S.zipMsg = 'ZIP lookup is not available right now. Pick your state instead.'; S.zipAvailable = false; render(); return; }
  const hits = (S.zipTable[z] || []).filter(([st]) => STATES[st]);
  if (!hits.length) { S.zipMsg = `We do not have ZIP ${z}. Check it, or pick your state.`; render(); focusZip(); return; }
  const states = new Set(hits.map(([st]) => st));
  if (states.size > 1) { S.zipHits = hits; S.zipMsg = `ZIP ${z} crosses state lines. Pick yours.`; render(); return; }
  const s = hits[0][0];
  prefetch(s);
  if (hits.length === 1) { saveLoc(s, hits[0][1], z); S.editingWhere = false; S.zip = null; go({ s, d: hits[0][1], t: null }); return; }
  S.zipHits = hits;
  saveLoc(s, null, z);
  S.editingWhere = true; S.districtStep = true;
  go({ s, d: null, t: null });
}
function focusZip() { const z = $('#zip'); if (z) { z.focus(); z.setSelectionRange(z.value.length, z.value.length); } }

// ---------- render ----------
function stateNow() {
  if (S.editingWhere || (!S.view.s && !(S.view.i && S.view.mode === 'all'))) return 1;
  return S.view.i ? 3 : 2;
}
async function render() {
  readHash();
  const st = stateNow();
  // A new screen, issue or view starts at the top; a redraw of the same one keeps its place.
  const place = [st, S.view.i, S.view.mode].join('|');
  const was = S.lastPlace;
  S.lastPlace = place;
  document.body.dataset.state = st;
  $('#topact').innerHTML = st === 3 ? '<button type="button" class="link" data-act="edit-issue">Change issue</button>' : '';
  if (st === 1) $('#app').innerHTML = whereHTML();
  else if (st === 2) $('#app').innerHTML = issuesHTML();
  else await renderResults();
  if (was && was !== place) window.scrollTo(0, 0);
}
// Redraw the record after a take or an ask, keeping folded sections open and the scroll where it was.
async function redraw() {
  if (stateNow() !== 3) return;
  const open = [...document.querySelectorAll('#app details[data-key][open]')].map((d) => d.dataset.key);
  const y = window.scrollY;
  await renderResults();
  // Folded rows live inside folded sections, so reopen in passes: outer sections fill, then their rows.
  for (let pass = 0; pass < 3; pass++) for (const d of document.querySelectorAll('#app details[data-key]')) if (!d.open && open.includes(d.dataset.key)) { d.open = true; fillDetails(d); }
  window.scrollTo(0, y);
}
function fillDetails(t) {
  if (t.matches('details.more')) fillMore(t);
  if (t.matches('details.before')) fillBefore(t);
  if (t.matches('details.names')) fillNames(t);
}

// ---------- events ----------
document.addEventListener('change', (e) => {
  if (e.target.id === 'state') {
    const s = e.target.value || null;
    if (!s) return;
    S.districtFilter = ''; S.zipHits = null; S.zipMsg = ''; S.pickState = false;
    const hs = houseOf(s);
    const d = hs.length === 1 ? hs[0].district : null;
    saveLoc(s, d);
    // A state alone already shows both senators; the district list stays behind "Add your district".
    S.editingWhere = false; S.districtStep = false;
    go({ s, d, t: null });
    prefetch(s);
  }
});
document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'dfilter') {
    S.districtFilter = e.target.value;
    const pos = e.target.selectionStart;
    $('#app').innerHTML = whereHTML();
    const f = $('#dfilter'); if (f) { f.focus(); f.setSelectionRange(pos, pos); }
  } else if (id === 'zip') {
    const z = e.target.value.replace(/\D/g, '').slice(0, 5);
    S.zip = z;
    if (z.length === 5) lookupZip(z);
  } else if (id === 'isearch') {
    S.issueQuery = e.target.value;
    $('#irows').innerHTML = issueRows();
  } else if (id === 'own' && S.ask) {
    S.ask.own = e.target.value;
    S.lastOwn = { e: S.ask.e, tone: S.ask.tone, own: e.target.value };
    try { sessionStorage.setItem('wts-a-draft', JSON.stringify(S.lastOwn)); } catch { /* the draft just won't carry over */ }
    S.ask.status = '';
    updateLock();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'zip') lookupZip(e.target.value.replace(/\D/g, ''));
});
// While typing, keep the box clear of the sticky button below it.
document.addEventListener('focusin', (e) => { if (e.target.id === 'own') setTimeout(() => e.target.scrollIntoView({ block: 'nearest' }), 50); });
document.addEventListener('toggle', (e) => { if (e.target.open && e.target.matches && e.target.matches('details')) fillDetails(e.target); }, true);

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act], #call');
  if (!b) return;
  if (b.id === 'call') { if (b.getAttribute('aria-disabled') === 'true') e.preventDefault(); return; }
  const act = b.dataset.act;
  if (act === 'zip-go') lookupZip((($('#zip') || {}).value || '').replace(/\D/g, ''));
  else if (act === 'pick-state') { S.pickState = true; S.zipMsg = ''; render(); const s = $('#state'); if (s) s.focus(); }
  else if (act === 'use-zip') { S.pickState = false; render(); focusZip(); }
  else if (act === 'edit-where') { S.editingWhere = true; S.districtStep = false; S.zip = null; S.zipMsg = ''; S.zipHits = null; render(); }
  else if (act === 'add-district') { S.editingWhere = true; S.districtStep = true; render(); }
  else if (act === 'where-reset') { S.districtStep = false; S.zipHits = null; S.zip = null; render(); }
  else if (act === 'done-where') { S.editingWhere = false; S.districtStep = false; S.pickState = false; go({ s: S.loc.s, d: S.loc.d }); }
  else if (act === 'use-mine') go({ s: S.loc.s, d: S.loc.d, t: null });
  else if (act === 'pick-zip') { const s = b.dataset.s; const d = +b.dataset.d; saveLoc(s, d, S.zip); S.editingWhere = false; S.districtStep = false; S.zipHits = null; go({ s, d, t: null }); prefetch(s); }
  else if (act === 'pick-district') {
    const d = +b.dataset.d;
    saveLoc(S.view.s, d, S.loc && S.loc.s === S.view.s ? S.loc.zip : null);
    S.editingWhere = false; S.districtStep = false; S.districtFilter = ''; S.zipHits = null; S.zipMsg = '';
    go({ d, t: null });
  }
  else if (act === 'all-issues') { S.allIssues = true; render(); }
  else if (act === 'edit-issue') { S.issueQuery = ''; go({ i: null, mode: 'mine', t: null }); }
  else if (act === 'pick-issue') { S.shown = 3; go({ i: b.dataset.i, mode: 'mine', t: null }); }
  else if (act === 'mode') { S.shown = 3; go({ mode: b.dataset.m }); window.scrollTo(0, 0); }
  else if (act === 'more-bills') { S.shown += 5; redraw(); }
  else if (act === 'clear-shared') go({ t: null });
  else if (act === 'how') { const h = $('#how'); h.open = true; scrollTo(h); }
  else if (act === 'jump') {
    const id = b.dataset.v;
    let el = document.getElementById('vote-' + id);
    if (!el) {
      // The vote may sit in a folded list or further down; open its bill.
      S.shown = 1000; await renderResults();
      const v = voteById(id);
      const det = v && [...document.querySelectorAll('details.more')].find((d) => d.dataset.g === groupKey(v));
      if (det) { det.open = true; fillMore(det); }
      el = document.getElementById('vote-' + id);
    }
    if (el && el.tagName === 'DETAILS') el.open = true;
    if (el) { scrollTo(el); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
  }
  else if (act === 'react') {
    const k = b.dataset.k;
    setTake(k, S.takes[k] === b.dataset.v ? null : b.dataset.v);
    redraw();
  }
  else if (act === 'ask') openAsk(b.dataset.e, b.dataset.m, b.dataset.tone);
  else if (act === 'claim-loc') { saveLoc(S.view.s, S.view.d); go({ t: null }); }
  else if (act === 'tone' && S.ask) {
    S.ask.tone = b.dataset.tone;
    // Only the words in this sheet move to the new take; an empty sheet leaves any saved draft where it was.
    if (S.ask.own) { S.lastOwn = { e: S.ask.e, tone: S.ask.tone, own: S.ask.own }; try { sessionStorage.setItem('wts-a-draft', JSON.stringify(S.lastOwn)); } catch { /* fine */ } }
    setTake(takeKey(S.ask.e, S.ask.m), S.ask.tone === 'agree' ? 'a' : 'd');
    const own = S.ask.own;
    $('#askbody').innerHTML = askHTML();
    $('#own').value = own;
    updateLock();
  }
  else if (act === 'close-ask') $('#ask').close();
  else if (act === 'send' && S.ask) {
    const m = S.byId.get(S.ask.m);
    // Start the copy inside the tap, then open the page, so neither is blocked by the browser.
    const copied = copyText(messageText(S.ask));
    window.open(m.contactForm || m.url, '_blank', 'noopener');
    const where = m.contactForm ? 'Paste it into the contact form that just opened' : 'We opened their website. Look for Contact and paste it there';
    S.ask.status = (await copied) ? `Copied. ${where}, then come back and tap "I sent it or called".` : 'Could not copy. Select your message above and copy it by hand.';
    $('#ask-note').textContent = S.ask.status;
  }
  else if (act === 'sent' && S.ask) {
    const k = takeKey(S.ask.e, S.ask.m);
    S.asked[k] = { tone: S.ask.tone, date: todayISO() };
    store.set('wts-a-asked', S.asked);
    $('#ask').close();
  }
  else if (act === 'share-take' || act === 'open-share') openShare();
  else if (act === 'do-share') {
    const s = shareText();
    try { await navigator.share({ title: s.title, text: s.text, url: s.url }); $('#sharestatus').textContent = 'Shared.'; }
    catch (err) { if (err && err.name !== 'AbortError') $('#sharestatus').textContent = 'Sharing did not work here. Use Copy text instead.'; }
  }
  else if (act === 'do-copy') {
    const ok = await copyText($('#sharetext').textContent);
    $('#sharestatus').textContent = ok ? 'Copied. Paste it anywhere.' : 'Select the text above and copy it.';
  }
});
$('#ask').addEventListener('close', () => { S.ask = null; redraw(); });
window.addEventListener('hashchange', render);

function prefetch(s) {
  // Start loading what this state needs while the person picks an issue.
  const run = () => {
    if (senatorsOf(s).length) loadChamber('senate').catch(() => {});
    if (houseOf(s).length) loadChamber('house').catch(() => {});
    loadBills();
  };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1500 }); else setTimeout(run, 300);
}

// ---------- boot ----------
(async function boot() {
  try {
    const zipProbe = fetch('../data/zip-districts.json', { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
    const [members, issues, meta, statements, overrides] = await Promise.all([...['members.json', 'issues.json', 'meta.json', 'statements.json'].map(getJSON), getJSON('overrides.json').catch(() => ({}))]);
    S.overrides = overrides || {};
    S.members = members; S.issues = issues; S.meta = meta; S.statements = statements;
    for (const m of members) S.byId.set(m.id, m);
    indexStatements();
    $('#dataline').textContent = `Votes through ${fmtDate(meta.votesThrough.senate)} (Senate) and ${fmtDate(meta.votesThrough.house)} (House), ${(meta.congresses && meta.congresses.length ? meta.congresses : [119]).map(ordinal).join(' and ')} Congress. Source: Voteview.`;
    $('#how-stmts').textContent = `So far we have statements on ${S.byVote.size} roll-call votes, plus ${[...S.byIssue.values()].reduce((a, l) => a + l.length, 0)} said between votes.`;
    render();
    if (S.view.s) prefetch(S.view.s);
    // The ZIP box shows from the start; it only gives way to the state list if the ZIP table is missing.
    if (!(await zipProbe)) { S.zipAvailable = false; if (stateNow() === 1) render(); }
  } catch (e) {
    $('#app').innerHTML = `<p>Could not load the data (${esc(e.message)}). Reload the page to try again.</p>`;
  }
})();
