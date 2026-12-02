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
  zipAvailable: false, zip: null, zipMsg: '', zipHits: null,
  loc: store.get('wts-a-loc', null),
  takes: store.get('wts-a-takes', {}),
  view: { s: null, d: null, i: null, mode: 'mine', t: null },
  editingWhere: false, editingIssue: false, shown: 10, districtFilter: '',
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
// A CRS summary in the data can stop mid-sentence; show only whole sentences.
function wholeSentences(t) {
  t = (t || '').trim();
  if (/[.!?]["')\]]?$/.test(t)) return t;
  const re = /[.!?]["')\]]?(?=\s+["'(A-Z0-9])/g;
  let cut = -1; let m;
  while ((m = re.exec(t))) {
    const before = t.slice(0, m.index).split(/\s+/).pop();
    // Skip abbreviations like "U.S." or "Sec." that are not sentence ends.
    if (/^([A-Z]|[A-Z]\.[A-Z]|U\.S|Sec|No|Dept|Inc|Co|Jr|Sr|Mr|Ms|Mrs|Dr|St|Pub|Stat|et al|e\.g|i\.e|vs)$/i.test(before)) continue;
    cut = m.index + m[0].length;
  }
  return cut > 0 ? t.slice(0, cut) : '';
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
const voteviewUrl = (v) => 'https://voteview.com/rollcall/R' + (v.chamber === 'senate' ? 'S' : 'H') + v.congress + String(v.roll).padStart(4, '0');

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
  return `${st.joint ? `<p class="pk">Joint letter or statement${st.jointWith ? ' with ' + esc(st.jointWith) : ''}</p>` : ''}${st.votedInEvent === false ? `<p class="pk">Did not take part in this vote${vsUrl ? ` (<a href="${esc(vsUrl)}" target="_blank" rel="noopener">source</a>)` : ''}</p>` : ''}${st.quote ? `<blockquote>"${esc(st.quote)}"</blockquote>` : ''}
    <p class="stmt-s">${esc(st.summary)}</p>
    <p class="src">${whenHTML(st)}Source: <a href="${esc(st.source.url)}" rel="noopener" target="_blank">${esc(st.source.outlet)}</a>${whenOf(st).date === st.source.date ? '' : `, published ${esc(fmtDate(st.source.date))}`}</p>`;
}
function stmtHTML(st, opts = {}) {
  const k = kindOf(st);
  const w = stmtWho(st);
  const reactable = opts.react && w.m;
  return `<div class="stmt ${k.cls}" data-st="${esc(st.id)}">
    <p class="stmt-h"><span class="kind">${esc(k.word)}</span>${opts.noName ? '' : ` <b>${esc(w.name)}</b> <span class="tagp">${esc(w.tag)}</span>`}${opts.note ? ` <span class="brk">${esc(opts.note)}</span>` : ''}</p>
    ${opts.topic ? `<p class="topic">On: ${esc(st.event.title)}</p>` : ''}
    ${stmtBody(st)}
    ${reactable ? reactHTML(st.id, w.m.id) : ''}
  </div>`;
}

// ---------- reactions ----------
const takeKey = (eventId, who) => eventId + '~' + who;
function reactHTML(eventId, bioguide, missed) {
  const k = takeKey(eventId, bioguide);
  const cur = S.takes[k];
  // Agreeing with an absence reads oddly, so a no-show gets one clear choice instead.
  if (missed) return `<div class="react" role="group" aria-label="Your take"><button type="button" class="rbtn" data-act="react" data-k="${esc(k)}" data-v="d" aria-pressed="${cur === 'd'}">Should have voted</button></div>`;
  return `<div class="react" role="group" aria-label="Your take">
    <button type="button" class="rbtn agree" data-act="react" data-k="${esc(k)}" data-v="a" aria-pressed="${cur === 'a'}">Agree</button>
    <button type="button" class="rbtn disagree" data-act="react" data-k="${esc(k)}" data-v="d" aria-pressed="${cur === 'd'}">Disagree</button>
  </div>`;
}
function ownHTML(v) {
  const k = takeKey(v.id, 'me');
  const cur = S.takes[k];
  return `<div class="own" role="group" aria-label="How would you have voted?">
    <p>How would you have voted? <span class="tagp">Optional</span></p>
    <div class="react">
      <button type="button" class="rbtn" data-act="own" data-k="${esc(k)}" data-v="Y" aria-pressed="${cur === 'Y'}">Yes</button>
      <button type="button" class="rbtn" data-act="own" data-k="${esc(k)}" data-v="N" aria-pressed="${cur === 'N'}">No</button>
    </div>
  </div>`;
}

const measureName = (v) => {
  const t = groupTitle([v]);
  return v.bill && !isNomBill(v) ? t + ' (' + billLabelV(v) + ')' : t;
};
// What a vote was, in plain words, for a sentence like "On <phrase>, which passed ...".
function phraseFor(v) {
  const c = v._c || classify(v);
  const name = measureName(v);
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
      out.push({ id, vote: true, text: `On ${phraseFor(v)}, which ${res}, ${clauses.join('; ')}.`, url: voteviewUrl(v) });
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
// "voted with me N of M": over the votes where the person gave their own yes or no.
// A missed vote is counted on its own, never as a vote against.
function agreementLines(entries) {
  const own = entries.filter(([k, v]) => k.endsWith('~me') && (v === 'Y' || v === 'N')).map(([k, v]) => [voteById(k.split('~')[0]), v]).filter(([v]) => v);
  if (!own.length) return [];
  const ids = new Set(myMembers().map((m) => m.id));
  for (const [k] of entries) { const who = k.split('~')[1]; if (who !== 'me' && S.byId.has(who)) ids.add(who); }
  const out = [];
  for (const id of ids) {
    const m = S.byId.get(id);
    let n = 0; let of = 0; let missed = 0;
    for (const [v, mine] of own) {
      if (v.chamber !== m.chamber) continue;
      const p = posOf(v, id);
      if (p === '.') continue;
      if (p === '-') { missed++; continue; }
      of++;
      if (p === mine) n++;
    }
    const name = `${fullName(m)} (${tag(m)})`;
    if (of) out.push(`${name} voted with me ${n} of ${of} ${of === 1 ? 'time' : 'times'}${missed ? `, and missed ${missed}` : ''}.`);
    else if (missed) out.push(`${name} missed ${missed} of the votes I weighed in on.`);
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
function saveLoc(s, d) { S.loc = { s, d }; store.set('wts-a-loc', S.loc); }

// ---------- render: where ----------
const locComplete = () => !!S.view.s;
// The ZIP table is stale once the calendar Congress (rosterCongress, which turns over Jan 3 even before
// any new votes exist) is newer than the maps it was built from.
const zipStale = () => {
  const m = S.meta || {};
  const now = m.rosterCongress ?? m.currentCongress;
  return !!(m.zipDistrictsCongress && now && m.zipDistrictsCongress < now);
};
const viewingShared = () => !!S.view.t;

function memberList(mm) {
  return `<ul class="mylist">${mm.map((m) => `<li><span><b>${esc(fullName(m))}</b> <span class="tagp" title="${esc(PARTY[m.party] || '')}">${esc(tag(m))}</span></span>${m.phone ? `<a class="call" href="tel:${esc(m.phone)}" aria-label="Call ${esc(fullName(m))}, ${esc(m.phone)}">Call</a>` : ''}</li>`).join('')}</ul>`;
}
function districtPicker() {
  const { s, d } = S.view;
  const hs = houseOf(s);
  const hit = S.zipHits && S.zipHits.filter(([st]) => st === s).map(([, dd]) => dd);
  const f = S.districtFilter.trim().toLowerCase();
  let shown = hs.filter((m) => !f || String(m.district) === f || m.name.toLowerCase().includes(f));
  if (hit && hit.length > 1) shown = hit.map((dd) => hs.find((m) => m.district === dd)).filter(Boolean);
  return `<div class="field">
    <label for="dfilter">Add your district for your House member</label>
    <p class="hint">${hit && hit.length > 1 ? `Your ZIP code overlaps districts ${hit.join(' and ')} (listed with the biggest overlap first). Pick yours. ZIP areas are approximate. ` : 'Tap your district, or your representative if you know their name. '}Not sure? <a href="https://www.house.gov/representatives/find-your-representative" target="_blank" rel="noopener">Look it up at house.gov</a>.</p>
    ${hs.length > 8 && !(hit && hit.length > 1) ? `<input id="dfilter" type="search" inputmode="search" autocomplete="off" placeholder="District number or name" value="${esc(S.districtFilter)}">` : ''}
    <div class="dgrid" id="dgrid">${shown.map((m) => `<button type="button" class="dtile${m.district === d ? ' on' : ''}" data-act="pick-district" data-d="${m.district}"><span class="dn">${m.district === 0 ? 'AL' : m.district}</span><span class="dname">${esc(m.name)} <span class="tagp">${esc(m.party)}</span></span></button>`).join('') || '<p class="hint">No match.</p>'}</div>
  </div>`;
}
function renderWhere() {
  const el = $('#where');
  const { s, d } = S.view;
  const shared = viewingShared();
  if (s && !S.editingWhere) {
    const mm = myMembers();
    const rep = repOf(s, d);
    const place = STATES[s] + (rep ? (d === 0 ? ', at-large' : ', District ' + d) : '');
    const mine = S.loc && (S.loc.s !== s || S.loc.d !== d) ? S.loc : null;
    el.className = 'panel where done';
    el.innerHTML = `<div class="where-row">
        <h2 id="where-h">${shared ? 'Members in this take' : 'Your members'} <span class="place">${esc(place)}</span></h2>
        <button type="button" class="btn plain small" data-act="edit-where">Change</button>
      </div>
      ${memberList(mm)}
      ${needsDistrict() ? `<button type="button" class="btn small adddist" data-act="add-district">Add your district for your House member</button>` : ''}
      ${shared && mine ? `<button type="button" class="btn plain small" data-act="use-mine">Show my own members instead (${esc(STATES[mine.s])}${mine.d != null ? ', District ' + mine.d : ''})</button>` : ''}
      ${DELEGATE.has(s) ? `<p class="hint">${esc(STATES[s])} has no senators, and its delegate can vote only on some House votes.</p>` : ''}`;
    return;
  }
  el.className = 'panel where';
  const opts = Object.entries(STATES).map(([k, n]) => `<option value="${k}"${k === s ? ' selected' : ''}>${esc(n)}</option>`).join('');
  let more = '';
  if (s) {
    const sen = senatorsOf(s);
    if (sen.length) more += `<div class="field"><p class="label">Your senators</p>${memberList(sen)}</div>`;
    const hs = houseOf(s);
    if (hs.length === 1) more += `<p class="hint">${esc(STATES[s])} has one House seat: ${esc(fullName(hs[0]))}.</p>`;
    else if (hs.length) more += districtPicker();
  }
  const zip = S.zipAvailable ? `<div class="field"><label for="zip">ZIP code</label>
      <input id="zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5" pattern="[0-9]*" placeholder="5 digits" value="${esc(S.zip || '')}">
      <p class="hint">Finds your district from Census ZIP areas, which are close to but not exactly postal ZIP codes. Nothing leaves your device.</p>
      ${zipStale() ? `<p class="hint warn">These ZIP-to-district matches are from the ${ordinal(S.meta.zipDistrictsCongress)} Congress. District lines may have changed since our last update, so check your district at house.gov.</p>` : ''}
      ${S.zipMsg ? `<p class="hint" role="status">${esc(S.zipMsg)}</p>` : ''}
      ${S.zipHits && new Set(S.zipHits.map(([st]) => st)).size > 1 ? `<div class="chips">${S.zipHits.map(([st, dd]) => `<button type="button" class="chip" data-act="pick-zip" data-s="${st}" data-d="${dd}">${esc(STATES[st])}, ${dd === 0 ? 'at-large' : 'District ' + dd}${repOf(st, dd) ? ': ' + esc(repOf(st, dd).name) : ''}</button>`).join('')}</div>` : ''}
    </div><p class="or">or</p>` : '';
  el.innerHTML = `<h2 id="where-h">Where do you live?</h2>
    ${zip}
    <div class="field"><label for="state">Your state</label>
      <select id="state"><option value="">Choose a state</option>${opts}</select></div>
    ${more}
    ${s && !needsDistrict() ? `<button type="button" class="btn ink small" data-act="done-where">Done</button>` : ''}`;
}

// ---------- render: issues ----------
function issueName(i) {
  if (i && i.startsWith('x:')) { const e = S.events.find((x) => x.key === i); return e ? e.title : i; }
  return alias(i);
}
function renderIssues() {
  const el = $('#issues');
  el.hidden = false;
  const cur = S.view.i;
  if (cur && !S.editingIssue) {
    el.className = 'panel issues done';
    el.innerHTML = `<div class="where-row"><h2 id="issues-h">Issue <span class="place">${esc(issueName(cur))}</span></h2>
      <button type="button" class="btn plain small" data-act="edit-issue">Change</button></div>`;
    return;
  }
  el.className = 'panel issues';
  const main = S.issues.filter((x) => !LATER_ISSUES.has(x.name));
  const later = S.issues.filter((x) => LATER_ISSUES.has(x.name));
  const chip = (x) => `<button type="button" class="chip${cur === x.name ? ' on' : ''}" data-act="pick-issue" data-i="${esc(x.name)}" aria-pressed="${cur === x.name}"><span class="cn">${esc(alias(x.name))} <span class="n">${x.count}</span></span>${alias(x.name) !== x.name ? `<span class="off">${esc(x.name)}</span>` : ''}</button>`;
  const events = S.events.map((e) => {
    const c = categoryCounts(e);
    const parts = [c.Schumer ? `${c.Schumer} publicly backed Schumer` : '', c['Van Hollen'] ? `${c['Van Hollen']} Van Hollen` : '', c.declined ? `${c.declined} declined to say how they voted` : ''].filter(Boolean);
    return `<button type="button" class="eventcard${cur === e.key ? ' on' : ''}" data-act="pick-issue" data-i="${esc(e.key)}" aria-pressed="${cur === e.key}">
      <span class="ev-t">${esc(e.title)}</span>
      <span class="ev-s">${esc(fmtDate(e.date))}. Secret ballot, so there is no official record of who voted how. From public statements: ${esc(parts.join(', '))}.</span>
    </button>`;
  }).join('');
  el.innerHTML = `<h2 id="issues-h">${locComplete() ? 'Pick an issue' : 'And which issue?'}</h2>
    ${events ? `<div class="events"><p class="sub">In the news</p>${events}</div>` : ''}
    <p class="sub">Votes by issue</p>
    <div class="chips">${main.map(chip).join('')}</div>
    <p class="sub">Also</p>
    <div class="chips">${later.map(chip).join('')}</div>
    <p class="hint">Numbers are roll-call votes in both chambers since January 2025. Each issue is the Congress.gov policy area of the bill, shown in small type.</p>`;
}

// ---------- render: results ----------
async function renderResults() {
  const el = $('#results');
  const i = S.view.i;
  if (!i) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  if (!locComplete() && S.view.mode !== 'all') {
    el.innerHTML = `<div class="panel nudge"><p><b>${esc(issueName(i))}</b>: choose your state above to see how your own senators and House member voted.</p>
      <button type="button" class="btn" data-act="mode" data-m="all">Or see everyone</button></div>`;
    return;
  }
  if (i.startsWith('x:')) {
    const ev = S.events.find((e) => e.key === i);
    if (!ev) { el.innerHTML = `<p class="panel">That topic is not in our data. Pick another one above.</p>`; return; }
    el.innerHTML = renderEvent(ev);
    updateTakebar();
    return;
  }
  if (!S.issues.some((x) => x.name === i)) { el.innerHTML = `<p class="panel">"${esc(i)}" is not an issue in our data. Pick one above.</p>`; return; }
  const mine = myMembers();
  const need = S.view.mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const sharedVotes = parseTakes(S.view.t).map(([k]) => k.split('~')[0]).filter((id) => /^[sh]\d/.test(id));
  for (const id of sharedVotes) { const ch = id.startsWith('s') ? 'senate' : 'house'; if (!need.includes(ch)) need.push(ch); }
  if (need.some((ch) => !S.votes[ch]) || !S.bills) {
    el.innerHTML = `<div class="panel loading"><p>Loading votes.</p></div>`;
    try { await Promise.all([...need.map(loadChamber), loadBills()]); } catch (e) {
      el.innerHTML = `<div class="panel"><p>Could not load the vote data (${esc(e.message)}). Check your connection and reload the page.</p></div>`;
      return;
    }
    if (S.view.i !== i) return; // user moved on while loading
  }
  const chambers = S.view.mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  el.innerHTML = renderIssue(i, chambers);
  updateTakebar();
}

function memberTable(mine, votes) {
  const rows = mine.map((m) => {
    const cv = votes.filter((v) => v.chamber === m.chamber);
    const c = { Y: 0, N: 0, P: 0, '-': 0, '.': 0 };
    for (const v of cv) c[posOf(v, m.id)]++;
    const cast = cv.length - c['.'];
    const name = `<th scope="row"><b>${esc(fullName(m))}</b> <span class="tagp" title="${esc(PARTY[m.party] || '')}">${esc(tag(m))}</span></th>`;
    if (!cast) return `<tr>${name}<td colspan="3" class="none">${cv.length ? 'Not eligible for these votes' : 'No ' + (m.chamber === 'senate' ? 'Senate' : 'House') + ' votes on this issue'}</td></tr>`;
    return `<tr>${name}<td>${c.Y}</td><td>${c.N}${c.P ? ` <span class="tagp">+${c.P} present</span>` : ''}</td><td>${c['-']}</td></tr>`;
  }).join('');
  return `<table class="mtab"><caption>${viewingShared() ? 'Members in this take' : 'Your members'} on this issue, every roll call</caption><thead><tr><th scope="col"><span class="vh-only">Member</span></th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Missed</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="hint missnote">Members miss votes for many reasons, including illness and family. A missed vote is shown as missed, not as a dodge.</p>
    ${needsDistrict() ? `<p class="hint">This shows your senators. <button type="button" class="btn plain small inline" data-act="add-district">Add your district</button> to include your House member.</p>` : ''}`;
}

function renderIssue(issue, chambers) {
  const mode = S.view.mode;
  const mine = myMembers();
  const votes = issueVotes(issue, chambers);
  const groups = buildGroups(votes);
  const stmtVotes = S.byVote.size;
  const stmtHereVotes = votes.filter((v) => S.byVote.has(v.id));
  const stmtHere = stmtHereVotes.reduce((a, v) => a + S.byVote.get(v.id).length, 0);
  const between = S.byIssue.get(issue) || [];
  const betweenAll = [...S.byIssue.values()].reduce((a, l) => a + l.length, 0);
  const toggle = `<div class="seg" role="group" aria-label="Whose votes">
    <button type="button" data-act="mode" data-m="mine" aria-pressed="${mode === 'mine'}">${viewingShared() ? 'Members in this take' : 'Your members'}</button>
    <button type="button" data-act="mode" data-m="all" aria-pressed="${mode === 'all'}">Everyone</button></div>`;
  const shown = groups.slice(0, S.shown);
  return `${sharedTakeHTML()}
    <div class="res-head">
      <h2 id="res-h">${esc(alias(issue))}</h2>
      ${alias(issue) !== issue ? `<p class="off">Congress.gov policy area: ${esc(issue)}</p>` : ''}
      <p class="sub">${votes.length} roll-call votes on ${groups.length} ${issue === 'Nominations' ? 'nominations' : 'measures'}, newest ${esc(fmtDate(groups.reduce((a, g) => (g.last > a ? g.last : a), '')))}. Final votes come first.</p>
      ${toggle}
    </div>
    ${mode === 'mine' && mine.length ? memberTable(mine, votes) : ''}
    <p class="coverage">Statements: so far we have collected public statements on ${stmtVotes} roll-call votes${betweenAll ? `, plus ${betweenAll} said between votes` : ''}. On this issue: ${stmtHere ? `${stmtHere} ${stmtHere === 1 ? "statement" : "statements"} on ${stmtHereVotes.length} ${stmtHereVotes.length === 1 ? 'vote' : 'votes'}` : 'none on its votes'}${betweenAll ? `, and ${between.length ? between.length + ' said between votes' : 'none said between votes'}` : ''}. A missing statement means we have not found one, not that none exists.</p>
    ${betweenHTML(between, mine)}
    ${!votes.length ? '<p class="panel">No votes on this issue in the chambers shown.</p>' : ''}
    <div class="groups">${shown.map((g) => groupHTML(g, mine, mode)).join('')}</div>
    ${groups.length > S.shown ? `<button type="button" class="btn wide" data-act="more">Show ${Math.min(10, groups.length - S.shown)} more of ${groups.length - S.shown} remaining</button>` : ''}
    ${mode === 'mine' ? `<div class="seeall"><p>See how every member voted on ${esc(alias(issue))}, by party and by name.</p><button type="button" class="btn ink" data-act="mode" data-m="all">See everyone</button></div>` : ''}`;
}

// "Said between votes": what members said on this issue when no vote was happening.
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
  const card = (st) => stmtHTML(st, { react: true, topic: !oneTopic });
  const whose = viewingShared() ? 'Members in this take' : 'Your members';
  // Only your own members stay open so the votes are not pushed off the screen by everyone else's quotes.
  return `<section class="between" aria-labelledby="between-h">
    <h3 id="between-h">Said between votes (${list.length})</h3>
    <p class="hint order">What members said about this issue outside a roll call${oneTopic ? `, all on ${esc(oneTopic)}` : ''}. ${ofMine.length ? `${whose} first, then everyone else, newest first.` : `None from ${viewingShared() ? 'these members' : 'your members'} yet.`}</p>
    ${ofMine.map(card).join('')}
    ${others.length ? `<details class="morestmt"><summary>${others.length} from other members, newest first</summary>${others.map(card).join('')}</details>` : ''}
  </section>`;
}

function rowHTML(v, m, compact) {
  const p = posOf(v, m.id);
  const can = !!posPast[p];
  const own = S.takes[takeKey(v.id, 'me')];
  const withYou = own && (p === 'Y' || p === 'N') ? (p === own ? '<span class="with">Voted with you</span>' : '<span class="with not">Voted against you</span>') : '';
  return `<div class="row${compact ? ' compact' : ''} p${p === '-' ? 'X' : p === '.' ? 'O' : p}">
    <span class="mark" aria-hidden="true"></span>
    <p class="who"><b>${esc(compact ? m.last : fullName(m))}</b> <span class="tagp">${esc(tag(m))}</span></p>
    <p class="pos">${esc(posWords(p, m))} ${withYou}</p>
    ${can ? reactHTML(v.id, m.id, p === '-') : ''}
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
function statementsFor(v, mine) {
  const list = S.byVote.get(v.id) || [];
  if (!list.length) return '';
  const ids = new Set(mine.map((m) => m.id));
  const rank = (st) => (ids.has(st.member) ? 0 : brokeWithParty(v, st.member) ? 1 : 2);
  const sorted = [...list].sort((a, b) => rank(a) - rank(b));
  const card = (st) => stmtHTML(st, { react: true, note: rank(st) === 1 ? 'Voted against most of their party here' : '' });
  const SHOW = 3;
  const first = sorted.slice(0, Math.max(SHOW, sorted.filter((st) => rank(st) === 0).length));
  const rest = sorted.slice(first.length);
  return `<p class="stmt-sec">What members said about this vote (${list.length})</p>
    <p class="hint order">Order: ${viewingShared() ? 'members in this take' : 'your members'} first, then members who broke with their party on this vote, then others.</p>
    ${first.map(card).join('')}
    ${rest.length ? `<details class="morestmt"><summary>${rest.length} more ${rest.length === 1 ? 'statement' : 'statements'} on this vote</summary>${rest.map(card).join('')}</details>` : ''}`;
}

function voteBlock(v, mine, mode, isHead, seen) {
  const c = v._c || classify(v);
  const chName = v.chamber === 'senate' ? 'Senate' : 'House';
  const purpose = purposeOf(v);
  const who = mine.filter((m) => m.chamber === v.chamber);
  let body = '';
  if (mode === 'mine') body = who.map((m) => rowHTML(v, m, !isHead)).join('');
  else body = isHead ? tallyHTML(v, mine) : tallyLine(v);
  const showExplain = c.explain && !(seen && seen.has(c.label));
  if (seen) seen.add(c.label);
  const o = outcomeOf(v);
  return `<div class="vote${isHead ? ' head' : ' sub'}" id="vote-${esc(v.id)}">
    <p class="vh"><span class="ch">${chName}</span> <span class="lbl">${esc(c.label)}</span></p>
    <p class="vo"><b class="${o.ok === false ? 'fail' : 'pass'}">${esc(outcome(v))}</b> on ${esc(fmtDate(v.date))}${v.bill ? `, ${esc(billLabelV(v))}` : ''}. <a href="${voteviewUrl(v)}" target="_blank" rel="noopener">Record</a></p>
    ${showExplain ? `<p class="explain">${esc(c.explain)}</p>` : ''}
    ${purpose ? `<p class="purpose">${isHead ? 'Purpose, as written: ' : ''}${esc(purpose)}</p>` : ''}
    ${body}
    ${mode === 'mine' && isHead && c.tier === 0 && !isNomBill(v) && !isSpeaker(v) && who.length ? ownHTML(v) : ''}
    ${statementsFor(v, mine)}
  </div>`;
}

function crsHTML(g) {
  const b = g.bv && billInfo(bkey(g.bv));
  if (!b || !b.summary || g.tier !== 0) return '';
  let sum = b.summary.trim();
  // CRS summaries often open by repeating the title; drop it so the line starts with what the bill does.
  for (const t of [b.title, b.shortTitle]) if (t && sum.startsWith(t)) { sum = sum.slice(t.length).trim(); break; }
  sum = wholeSentences(sum);
  if (!sum) return '';
  return `<div class="crs"><p class="crs-h">What it does (Congressional Research Service summary)</p>
    <p>${esc(sum)}</p>
    ${b.url ? `<p class="src"><a href="${esc(b.url)}" target="_blank" rel="noopener">Read ${esc(billLabel(g.bill))} on Congress.gov</a>${b.summaryDate ? `, summary dated ${esc(fmtDate(b.summaryDate))}` : ''}</p>` : ''}
  </div>`;
}
// Shown when a vote appears under an issue other than its official policy area.
function vehicleNote(g) {
  const o = g.bv && ovFor(g.bv);
  const v = g.vs[0];
  if (!o || v.issue === S.view.i) return '';
  return `<p class="vehicle">${o.why ? esc(o.why) + ' ' : ''}Congress.gov files it under &ldquo;${esc(v.issue)}&rdquo;.${o.source ? ` <a href="${esc(o.source)}" target="_blank" rel="noopener">Source</a>` : ''}</p>`;
}

function groupHTML(g, mine, mode) {
  const chambers = mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const heads = chambers.map((ch) => g.head[ch]).filter(Boolean);
  // Show any vote with a statement up front, so what they said sits next to the vote it is about.
  const front = new Set(heads.map((v) => v.id));
  for (const v of g.vs) if (S.byVote.has(v.id) && chambers.includes(v.chamber)) front.add(v.id);
  const frontVotes = g.vs.filter((v) => front.has(v.id)).sort(byImportance);
  const rest = g.vs.filter((v) => !front.has(v.id) && chambers.includes(v.chamber)).sort(byImportance);
  const noVoteChambers = mode === 'mine' ? chambers.filter((ch) => !g.head[ch]) : [];
  if (!frontVotes.length) return '';
  let missedRest = 0;
  if (mode === 'mine') for (const v of rest) for (const m of mine) if (m.chamber === v.chamber && posOf(v, m.id) === '-') missedRest++;
  return `<article class="group">
    <h3 class="gt">${esc(g.title)}</h3>
    ${g.bill && !isNomBill(g.vs[0]) ? `<p class="billno">${esc(billLabelV(g.bv))}</p>` : ''}
    ${vehicleNote(g)}
    ${crsHTML(g)}
    ${frontVotes.map((v) => voteBlock(v, mine, mode, true, null)).join('')}
    ${noVoteChambers.length ? `<p class="hint nochamber">${noVoteChambers.map((ch) => (ch === 'senate' ? 'The Senate' : 'The House')).join(' and ')} did not hold a recorded vote on ${isNomBill(g.vs[0]) ? 'this' : 'this bill number'}${noVoteChambers.includes('house') && isNomBill(g.vs[0]) ? ' (the House does not vote on nominations)' : ''}.</p>` : ''}
    ${rest.length ? `<details class="more" data-g="${esc(g.key)}">
      <summary>${rest.length} more ${rest.length === 1 ? 'vote' : 'votes'} on this: ${esc(summarizeKinds(rest))}${missedRest ? ` <span class="missed">${missedRest} missed by ${viewingShared() ? 'these members' : 'your members'}</span>` : ''}</summary>
      <div class="more-body"></div>
    </details>` : ''}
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
  const issue = S.view.i;
  const mode = S.view.mode;
  const mine = myMembers();
  const chambers = mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const votes = issueVotes(issue, chambers).filter((v) => groupKey(v) === det.dataset.g);
  const g = buildGroups(votes)[0];
  if (!g) return;
  const heads = new Set(chambers.map((ch) => g.head[ch] && g.head[ch].id));
  const rest = g.vs.filter((v) => !heads.has(v.id) && !S.byVote.has(v.id)).sort(byImportance);
  const seen = new Set();
  body.innerHTML = rest.map((v) => voteBlock(v, mine, mode, false, seen)).join('');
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
  const yours = mineHere.length ? `<p class="yours">${mineHere.map((m) => `${esc(fullName(m))}: <b>${esc(posWords(posOf(v, m.id), m).toLowerCase())}</b>`).join('. ')}.</p>` : '';
  const gap = named !== v.yea || namedN !== v.nay ? `<p class="hint">The official count is ${v.yea} yes and ${v.nay} no. Our member list accounts for ${named} yes and ${namedN} no; the rest were cast by members not in our list yet.</p>` : '';
  return `<table class="tally" data-yea="${v.yea}" data-nay="${v.nay}"><thead><tr><th scope="col">Party</th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Present</th><th scope="col">Did not vote</th></tr></thead>
    <tbody>${ROWS.filter(([k]) => t[k]).map(([k, label]) => `<tr><th scope="row">${label}</th><td>${t[k].Y}</td><td>${t[k].N}</td><td>${t[k].P}</td><td>${t[k]['-']}</td></tr>`).join('')}</tbody></table>
    ${gap}${yours}
    <details class="names" data-v="${esc(v.id)}"><summary>All ${v.chamber === 'senate' ? 'senators' : 'House members'} by name</summary><div class="names-body"></div></details>`;
}
function tallyLine(v) {
  const t = countVote(v);
  return `<p class="tline">${ROWS.filter(([k]) => t[k]).map(([k, label]) => `<span>${label}: ${t[k].Y} yes, ${t[k].N} no${t[k]['-'] ? `, ${t[k]['-']} did not vote` : ''}</span>`).join('')}</p>`;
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
  body.innerHTML = order.filter(([p]) => names[p].length).map(([p, w]) => `<div class="nl"><p class="nl-h">${w} (${names[p].length})</p><ul>${names[p].sort((a, b) => a.state.localeCompare(b.state) || a.last.localeCompare(b.last)).map((m) => `<li>${esc(m.name)} <span class="tagp">${esc(m.party !== '?' ? tag(m) : '')}${isCurrent(m) ? '' : ' former member'}</span></li>`).join('')}</ul></div>`).join('');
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
  const note = p.note ? `<div class="pst"><p class="stmt-s">${esc(p.note.text)}</p><p class="src">Source: <a href="${esc(p.note.url)}" target="_blank" rel="noopener">${esc(p.note.outlet)}</a>, published ${esc(fmtDate(p.note.date))}</p></div>` : '';
  const body = p.list.length || note
    ? note + p.list.map((st) => `<div class="pst">${st.type !== 'said' && kindOf(st).word !== c.label ? `<p class="pk">${esc(kindOf(st).word)}</p>` : ''}${stmtBody(st)}</div>`).join('')
    : `<p class="hint">We have not found anything ${esc(who.m ? who.m.last : p.name)} said about how they voted. That is not proof of silence; it is what we have collected so far.</p>`;
  return `<div class="stmt pcard ${cls}">
    <p class="stmt-h"><span class="kind cat"><span class="sw ${c.cls}" aria-hidden="true"></span> ${esc(c.label)}</span>${opts.noName ? '' : ` <b>${esc(who.name)}</b> <span class="tagp">${esc(who.tag)}</span>`}</p>
    ${body}
    ${who.m && p.list.length ? reactHTML(p.list[0].id, who.m.id) : ''}
  </div>`;
}
function sideTally(ev, people) {
  const counts = {};
  for (const p of people.values()) counts[p.cat] = (counts[p.cat] || 0) + 1;
  const total = people.size;
  const asOf = ev.list.reduce((a, st) => (st.source.date > a ? st.source.date : a), '');
  const shown = CATS.filter(([k]) => counts[k]);
  return `<div class="sidetally">
    <p class="lk">Everyone in the caucus, by what they said publicly</p>
    <div class="bar" aria-hidden="true">${shown.map(([k, , cls]) => `<span class="${cls}" style="flex:${counts[k]}"></span>`).join('')}</div>
    <ul class="sides">${shown.map(([k, label, cls]) => `<li><span class="sw ${cls}"></span>${esc(label)} <b>${counts[k]}</b></li>`).join('')}</ul>
    <p class="hint">${total} people: the Democratic and independent senators who will serve in the next Congress, including senators-elect${(evOv(ev).outgoing || []).length ? ` (outgoing senators could not vote${evOv(ev).source ? `, per <a href="${esc(evOv(ev).source)}" target="_blank" rel="noopener">The Washington Post</a>` : ''})` : ''}. As of ${esc(fmtDate(asOf))}. There is no official record by name: it was a secret ballot. A pledge made before the vote does not prove how someone voted. Undecided before the vote is not a refusal.</p>
  </div>`;
}

function renderEvent(ev) {
  const mode = S.view.mode;
  const mine = myMembers();
  const eligible = eligibleFor(ev);
  const people = eventPeople(ev);

  const mineHTML = mine.map((m) => {
    // A House member with statements on a Senate caucus vote is there as a senator-elect, who could vote.
    if (m.chamber === 'house' && people.has(m.id) && people.get(m.id).list.length) return personCard(people.get(m.id));
    if (m.chamber === 'house') return `<div class="evm"><p class="msum-n"><b>${esc(fullName(m))}</b> <span class="tagp">${esc(tag(m))}</span></p><p class="hint">House members do not vote in this.</p></div>`;
    if (isOutgoing(ev, m)) { const o = evOv(ev); return `<div class="evm"><p class="msum-n"><b>${esc(fullName(m))}</b> <span class="tagp">${esc(tag(m))}</span></p><p class="hint">Outgoing senator, so not part of this vote. ${esc(o.note || '')} <a href="${esc(o.source)}" target="_blank" rel="noopener">Source</a></p></div>`; }
    if (!eligible(m)) return `<div class="evm"><p class="msum-n"><b>${esc(fullName(m))}</b> <span class="tagp">${esc(tag(m))}</span></p><p class="hint">Not part of this vote. Only Senate Democrats and the independents who caucus with them chose this leader.</p></div>`;
    return personCard(people.get(m.id));
  }).join('');

  // The incoming senator-elect for the reader's state voted in this even though they aren't a senator yet.
  const shownIds = new Set(mine.map((m) => m.id));
  const incoming = S.view.s ? [...people.values()].filter((p) => p.list.length && !shownIds.has(p.member) && (p.member
    ? (() => { const m = S.byId.get(p.member); return m && m.chamber === 'house' && m.state === S.view.s; })()
    : p.list.some((st) => st.state === S.view.s))) : [];
  const incomingHTML = incoming.length ? `<p class="lk evinc">Incoming senator-elect for ${esc(S.view.s)}</p>${incoming.map((p) => personCard(p)).join('')}` : '';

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
      if (k === 'none') return `<section class="evsec"><h3>${esc(label)} (${list.length})</h3><p class="hint">${notes.none}</p><ul class="silent">${list.map((p) => { const w = personName(p); return `<li>${esc(w.name)} <span class="tagp">${esc(w.tag)}</span></li>`; }).join('')}</ul></section>`;
      return `<section class="evsec"><h3>${esc(label)} (${list.length})</h3>${notes[k] ? `<p class="hint">${esc(notes[k])}</p>` : ''}${list.map((p) => personCard(p)).join('')}</section>`;
    }).join('');
  }
  return `${sharedTakeHTML()}
    <div class="res-head">
      <h2 id="res-h">${esc(ev.title)}</h2>
      <p class="sub">${esc(fmtDate(ev.date))}. Secret ballot: no official record of who voted how.</p>
    </div>
    ${mine.length ? `<h3 class="evh">${viewingShared() ? 'Members in this take' : 'Your members'}</h3><div class="evmine">${mineHTML}${incomingHTML}</div>` : ''}
    ${sideTally(ev, people)}
    ${mode === 'mine' ? `<div class="seeall"><p>See every senator in the caucus, grouped as above, with each source.</p><button type="button" class="btn ink" data-act="mode" data-m="all">See everyone</button></div>` : `<div class="seg" role="group" aria-label="Whose statements"><button type="button" data-act="mode" data-m="mine" aria-pressed="false">Only ${viewingShared() ? 'members in this take' : 'your members'}</button><button type="button" data-act="mode" data-m="all" aria-pressed="true">Everyone</button></div>${all}`}`;
}

// ---------- shared takes ----------
function parseTakes(t) {
  if (!t) return [];
  return t.split(',').map((x) => { const [e, b, v] = x.split('~'); return e && b && ['a', 'd', 'Y', 'N'].includes(v) ? [e + '~' + b, v] : null; }).filter(Boolean);
}
function sharedTakeHTML() {
  const entries = parseTakes(S.view.t);
  const list = takeSentences(entries);
  if (!list.length) return '';
  const agree = agreementLines(entries);
  return `<aside class="shared"><h2>A take someone shared with you</h2><ul>${list.map((x) => `<li>${esc(x.text)} ${x.vote ? `<button type="button" class="btn plain small inline" data-act="jump" data-v="${esc(x.id)}">See this vote</button>` : `<a href="${esc(x.url)}" target="_blank" rel="noopener">Source</a>`}</li>`).join('')}${agree.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    <p class="hint">Every vote is from the public record. Tap Agree or Disagree below to make your own take.</p>
    <button type="button" class="btn plain small" data-act="clear-shared">Hide this</button></aside>`;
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
function updateTakebar() {
  const bar = $('#takebar');
  const list = currentTakes();
  bar.hidden = !list.length;
  document.body.classList.toggle('hasbar', !!list.length);
  if (!list.length) return;
  const n = (f) => list.filter(([k, v]) => f(k, v)).length;
  const a = n((k, v) => v === 'a');
  const d = n((k, v) => v === 'd');
  const own = n((k) => k.endsWith('~me'));
  $('#takecount').innerHTML = `<b>Your take</b> ${[a ? a + ' agree' : '', d ? d + ' disagree' : '', own ? own + ' own ' + (own === 1 ? 'vote' : 'votes') : ''].filter(Boolean).join(', ')}`;
}
function shareText() {
  const list = currentTakes();
  const topic = issueName(S.view.i);
  // Votes you cast yourself first, so the first line is already your take.
  const hasOwn = (id) => list.some(([k]) => k === id + '~me');
  const sentences = takeSentences(list).sort((a, b) => (hasOwn(b.id) ? 1 : 0) - (hasOwn(a.id) ? 1 : 0));
  const agree = agreementLines(list);
  const t = list.map(([k, v]) => k + '~' + v).join(',');
  const url = location.origin + location.pathname + hashFor({ t, mode: 'mine' });
  const lines = [...sentences.map((x) => x.text + ' ' + x.url), ...agree];
  return { text: 'My take on ' + topic + ':\n' + lines.map((l) => '- ' + l).join('\n') + '\n\nSee every vote:', url, title: 'Where They Stand: ' + topic };
}

// ---------- ZIP ----------
async function lookupZip(z) {
  S.zip = z; S.zipMsg = ''; S.zipHits = null;
  if (!/^\d{5}$/.test(z)) { renderWhere(); return; }
  try {
    if (!S.zipTable) S.zipTable = await getJSON('zip-districts.json');
  } catch { S.zipMsg = 'ZIP lookup is not available right now. Pick your state below.'; renderWhere(); return; }
  const hits = (S.zipTable[z] || []).filter(([st]) => STATES[st]);
  if (!hits.length) { S.zipMsg = `We do not have ZIP ${z}. Pick your state below.`; renderWhere(); focusZip(); return; }
  const states = new Set(hits.map(([st]) => st));
  if (states.size > 1) { S.zipHits = hits; S.zipMsg = `ZIP ${z} crosses state lines. Pick yours.`; renderWhere(); return; }
  const s = hits[0][0];
  if (hits.length === 1) {
    saveLoc(s, hits[0][1]); S.editingWhere = false; S.zip = null;
    go({ s, d: hits[0][1], t: null });
    prefetch(s);
    return;
  }
  S.zipHits = hits;
  saveLoc(s, null);
  S.editingWhere = true;
  go({ s, d: null, t: null });
  prefetch(s);
}
function focusZip() { const z = $('#zip'); if (z) { z.focus(); z.setSelectionRange(z.value.length, z.value.length); } }

// ---------- render all ----------
function render() {
  readHash();
  renderWhere();
  renderIssues();
  renderResults();
  if (!S.view.i) updateTakebar();
}

// ---------- events ----------
document.addEventListener('change', (e) => {
  if (e.target.id === 'state') {
    const s = e.target.value || null;
    S.districtFilter = ''; S.zipHits = null; S.zipMsg = '';
    const hs = s ? houseOf(s) : [];
    const d = hs.length === 1 ? hs[0].district : null;
    if (s) saveLoc(s, d);
    // A state alone already shows both senators; the district list stays behind "Add your district".
    S.editingWhere = false;
    go({ s, d, t: null });
    if (s) prefetch(s);
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'dfilter') {
    S.districtFilter = e.target.value;
    const pos = e.target.selectionStart;
    renderWhere();
    const f = $('#dfilter'); if (f) { f.focus(); f.setSelectionRange(pos, pos); }
  }
  if (e.target.id === 'zip') {
    const z = e.target.value.replace(/\D/g, '').slice(0, 5);
    if (z.length === 5) lookupZip(z); else S.zip = z;
  }
});
document.addEventListener('toggle', (e) => {
  const t = e.target;
  if (!t.open) return;
  if (t.matches('details.more')) fillMore(t);
  if (t.matches('details.names')) fillNames(t);
}, true);

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'edit-where' || act === 'add-district') {
    S.editingWhere = true; renderWhere();
    const t = act === 'add-district' ? ($('#dfilter') || $('#dgrid')) : $('#state');
    scrollTo($('#where'));
    if (t && t.focus && act === 'edit-where') t.focus({ preventScroll: true });
  }
  else if (act === 'done-where') { S.editingWhere = false; render(); }
  else if (act === 'use-mine') { go({ s: S.loc.s, d: S.loc.d, t: null }); }
  else if (act === 'pick-zip') { const s = b.dataset.s; const d = +b.dataset.d; saveLoc(s, d); S.editingWhere = false; S.zipHits = null; go({ s, d, t: null }); prefetch(s); }
  else if (act === 'pick-district') {
    const d = +b.dataset.d;
    saveLoc(S.view.s, d);
    S.editingWhere = false; S.districtFilter = ''; S.zipHits = null; S.zipMsg = '';
    go({ d, t: null });
    setTimeout(() => scrollTo(S.view.i ? $('#results') : $('#issues')), 30);
  }
  else if (act === 'edit-issue') { S.editingIssue = true; renderIssues(); const c = $('#issues .chip.on, #issues .eventcard.on'); if (c) c.focus(); }
  else if (act === 'pick-issue') {
    S.shown = 10; S.editingIssue = false;
    go({ i: b.dataset.i, mode: 'mine', t: null });
    setTimeout(() => {
      scrollTo(locComplete() ? $('#results') : $('#where'));
      if (!locComplete()) { const st = $('#state'); if (st) st.focus({ preventScroll: true }); }
    }, 30);
  }
  else if (act === 'mode') {
    S.shown = 10;
    go({ mode: b.dataset.m });
    if (b.closest('.seeall')) setTimeout(() => scrollTo($('#res-h')), 30);
  }
  else if (act === 'more') { S.shown += 10; renderResults(); }
  else if (act === 'clear-shared') go({ t: null });
  else if (act === 'jump') {
    const id = b.dataset.v;
    let el = document.getElementById('vote-' + id);
    if (!el) {
      // The vote may sit in a folded list or further down; open its measure.
      S.shown = 1000; await renderResults();
      const v = voteById(id);
      const det = v && [...document.querySelectorAll('details.more')].find((d) => d.dataset.g === groupKey(v));
      if (det) { det.open = true; fillMore(det); }
      el = document.getElementById('vote-' + id);
    }
    if (el) { scrollTo(el); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
  }
  else if (act === 'react' || act === 'own') {
    const k = b.dataset.k;
    const v = b.dataset.v;
    if (S.takes[k] === v) delete S.takes[k]; else S.takes[k] = v;
    store.set('wts-a-takes', S.takes);
    b.parentElement.querySelectorAll('.rbtn').forEach((x) => x.setAttribute('aria-pressed', String(S.takes[k] === x.dataset.v)));
    if (act === 'own') {
      // Re-mark the member rows on this vote as with or against you.
      const vote = voteById(k.split('~')[0]);
      const block = b.closest('.vote');
      if (vote && block) block.querySelectorAll('.row').forEach((row, idx) => {
        const m = myMembers().filter((x) => x.chamber === vote.chamber)[idx];
        if (m) row.outerHTML = rowHTML(vote, m, row.classList.contains('compact'));
      });
    }
    updateTakebar();
  }
  else if (act === 'open-share') {
    const s = shareText();
    const box = $('#sharetext');
    box.textContent = s.text + '\n' + s.url;
    $('#sharestatus').textContent = '';
    $('#sharebtn').hidden = !navigator.share;
    const dlg = $('#sharebox');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    box.scrollTop = 0;
    dlg.scrollTop = 0;
  }
  else if (act === 'do-share') {
    const s = shareText();
    try { await navigator.share({ title: s.title, text: s.text, url: s.url }); $('#sharestatus').textContent = 'Shared.'; }
    catch (err) { if (err && err.name !== 'AbortError') $('#sharestatus').textContent = 'Sharing did not work here. Use Copy text instead.'; }
  }
  else if (act === 'do-copy') {
    const box = $('#sharetext');
    let ok = false;
    try { await navigator.clipboard.writeText(box.textContent); ok = true; } catch {
      try { const r = document.createRange(); r.selectNodeContents(box); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); ok = document.execCommand('copy'); } catch { ok = false; }
    }
    $('#sharestatus').textContent = ok ? 'Copied. Paste it anywhere.' : 'Select the text above and copy it.';
  }
});
window.addEventListener('hashchange', render);

function prefetch(s) {
  // Start loading what this state needs while the person picks a district and issue.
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
    $('#dataline').textContent = `Votes through ${fmtDate(meta.votesThrough.senate)} (Senate) and ${fmtDate(meta.votesThrough.house)} (House), ${(meta.congresses && meta.congresses.length ? meta.congresses : [119]).map(ordinal).join(' and ')} Congress. Source: Voteview. Bill summaries: Congressional Research Service via Congress.gov.`;
    render();
    if (S.view.s) prefetch(S.view.s);
    S.zipAvailable = await zipProbe;
    if (S.zipAvailable && (!S.view.s || S.editingWhere)) renderWhere();
  } catch (e) {
    $('#where').innerHTML = `<p>Could not load the data (${esc(e.message)}). Reload the page to try again.</p>`;
  }
})();
