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
const scrollToEl = (el) => { if (el) el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); };
// Source text arrives with entities, sometimes double-encoded ("&amp;#38;").
const decoder = document.createElement('textarea');
function dec(s) {
  if (!s || !/&[#a-z0-9]+;/i.test(s)) return s;
  for (let i = 0; i < 3 && /&[#a-z0-9]+;/i.test(s); i++) { decoder.innerHTML = s; s = decoder.value; }
  return s;
}

// A one-line note at the bottom of the screen ("Link copied"), read out by screen readers.
function toast(msg) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(S.toastT);
  S.toastT = setTimeout(() => t.classList.remove('on'), 2800);
}
// One tap: the phone's share sheet where there is one, otherwise the text and link are copied.
// Every Share button opens one sheet: a button per network, prefilled, plus the phone's own share sheet and copy.
function quickShare(data) { openSheet({ heading: 'Share', ...data }); }
function openSheet(s) {
  S.sheet = s;
  const box = $('#sharetext');
  box.textContent = s.text + '\n' + s.url;
  $('#share-h').textContent = s.heading;
  $('#sharenote').textContent = s.note || '';
  $('#sharenote').hidden = !s.note;
  $('#sharenets').innerHTML = netLinksHTML(s);
  $('#sharestatus').textContent = '';
  $('#sharebtn').hidden = !navigator.share;
  const dlg = $('#sharebox');
  if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  box.scrollTop = 0;
}
// Cut at a word, so a post never goes over a network's limit mid-word.
const clip = (t, max) => (t.length <= max ? t : max < 2 ? '' : t.slice(0, max - 1).replace(/\s+\S*$/, '') + '…');
function netLinks({ title = 'On the Stand', text, short, url }) {
  const e = encodeURIComponent;
  const fit = (max) => (text.length <= max ? text : clip(short || text, max));
  // Bluesky and Threads count the link as written, and a take with many votes makes a long link: when the link
  // alone leaves no room for a sentence, that network is left out rather than handed a post it would refuse.
  const room = (limit) => limit - url.length - 1;
  return [
    // X counts any link as 23 characters.
    ['X', `https://x.com/intent/tweet?text=${e(fit(280 - 24))}&url=${e(url)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${e(url)}`],
    room(300) >= 40 && ['Bluesky', `https://bsky.app/intent/compose?text=${e(fit(room(300)) + ' ' + url)}`],
    room(500) >= 40 && ['Threads', `https://www.threads.net/intent/post?text=${e(fit(room(500)) + ' ' + url)}`],
    ['Reddit', `https://www.reddit.com/submit?url=${e(url)}&title=${e(clip(short || text, 300))}`],
    ['LinkedIn', `https://www.linkedin.com/sharing/share-offsite/?url=${e(url)}`],
    ['WhatsApp', `https://wa.me/?text=${e(text + ' ' + url)}`],
    ['Email', `mailto:?subject=${e(title)}&body=${e(text + '\n\n' + url)}`],
  ].filter(Boolean);
}
const netLinksHTML = (s) => netLinks(s).map(([n, u]) => `<a class="sbtn" href="${esc(u)}"${n === 'Email' ? '' : ' target="_blank" rel="noopener"'} data-share="${n}">${n}</a>`).join('');
const SHARE_ICON = '<path d="M8 10V2.5M5 5.2L8 2.2l3 3M4 7.5H3v6h10v-6h-1"/>';
const themeNow = () => document.documentElement.dataset.theme || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
function themeLabel() { const b = $('#themebtn'); if (b) b.setAttribute('aria-label', themeNow() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'); }
function toggleTheme(btn) {
  const next = themeNow() === 'dark' ? 'light' : 'dark';
  const apply = () => { document.documentElement.dataset.theme = next; try { localStorage.setItem('wts-a-theme', next); } catch { /* the choice lasts this visit only */ } themeLabel(); };
  if (!document.startViewTransition || reduceMotion()) { apply(); return; }
  // The new theme wipes in as a circle from the switch itself.
  const r = btn.getBoundingClientRect();
  const root = document.documentElement;
  root.style.setProperty('--tx', r.left + r.width / 2 + 'px');
  root.style.setProperty('--ty', r.top + r.height / 2 + 'px');
  root.classList.add('themeswap');
  document.startViewTransition(apply).finished.finally(() => root.classList.remove('themeswap'));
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

// Tile map: one square per state, placed roughly where it sits. Territories sit off the coast.
const TILES = 'AK 1 1,ME 11 1,WI 6 2,VT 10 2,NH 11 2,WA 1 3,ID 2 3,MT 3 3,ND 4 3,MN 5 3,IL 6 3,MI 7 3,NY 9 3,MA 10 3,OR 1 4,NV 2 4,WY 3 4,SD 4 4,IA 5 4,IN 6 4,OH 7 4,PA 8 4,NJ 9 4,CT 10 4,RI 11 4,CA 1 5,UT 2 5,CO 3 5,NE 4 5,MO 5 5,KY 6 5,WV 7 5,VA 8 5,MD 9 5,DE 10 5,AZ 2 6,NM 3 6,KS 4 6,AR 5 6,TN 6 6,NC 7 6,SC 8 6,DC 9 6,OK 4 7,LA 5 7,MS 6 7,AL 7 7,GA 8 7,HI 1 8,TX 4 8,FL 9 8,PR 10 8,VI 11 8,GU 1 9,MP 2 9,AS 3 9'
  .split(',').map((x) => { const [s, c, r] = x.split(' '); return { s, c: +c, r: +r }; });
// One small icon per search topic, so a tile never relies on color alone.
const svg = (paths, size = 13) => `<svg class="ic" viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const TOPIC_ICON = {
  'Health care': '<path d="M8 3v10M3 8h10" stroke-width="2.6"/>',
  'Social Security': '<path d="M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4z"/>',
  'Immigration': '<circle cx="8" cy="8" r="5.5"/><path d="M2.5 8h11M8 2.5c-3 3-3 8 0 11M8 2.5c3 3 3 8 0 11"/>',
  'Inflation': '<path d="M10.8 5.2c-.5-1-1.5-1.5-2.8-1.5-1.6 0-2.8.8-2.8 2.1 0 3 5.8 1.3 5.8 4.3 0 1.3-1.3 2.2-3 2.2-1.4 0-2.5-.6-3-1.7M8 2v12"/>',
  'Affordable housing': '<path d="M2 8l6-5 6 5M4 7v6h8V7"/>',
  'Education': '<path d="M8 5v8M8 5C6.5 4 4.5 3.5 2 3.5v8c2.5 0 4.5.5 6 1.5 1.5-1 3.5-1.5 6-1.5v-8c-2.5 0-4.5.5-6 1.5z"/>',
  'Crime': '<path d="M4 12.5V9a4 4 0 018 0v3.5M2.5 12.5h11M8 1.8v1.4M2.8 4l1 1M13.2 4l-1 1"/>',
  'Climate change': '<path d="M6.5 9.6V3.5a1.5 1.5 0 013 0v6.1a2.8 2.8 0 11-3 0z"/>',
  'Abortion': '<path d="M8 2.5v11M5 13.5h6M3 4.5h10M3 4.5L1.5 9h3zM13 4.5L11.5 9h3z"/>',
  'Gun control': '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="1.8"/>',
  'Taxes': '<path d="M12 4L4 12"/><circle cx="5" cy="5" r="1.6"/><circle cx="11" cy="11" r="1.6"/>',
  'Military': '<path d="M8 2l1.8 3.8 4.2.5-3.1 2.9.8 4.1L8 11.3l-3.7 2 .8-4.1L2 6.3l4.2-.5z"/>',
};
const TIE_ICON = '<path d="M4 6h8M4 10h8"/>';
const LOW_ICON = '<path d="M4 8h.01M8 8h.01M12 8h.01" stroke-width="2.6"/>';
const topicIcon = (label, size) => svg(TOPIC_ICON[label] || '<circle cx="8" cy="8" r="3"/>', size);
const FILLS = 8;

// ---------- state ----------
const S = {
  members: [], byId: new Map(), issues: [], meta: null,
  statements: [], byVote: new Map(), byIssue: new Map(), events: [],
  sumOpen: new Set(), votes: {}, loading: {}, bills: null, billsLoading: null, overrides: {},
  zip: null, zipMsg: '', zipHits: null,
  loc: store.get('wts-a-loc', null),
  takes: store.get('wts-a-takes', {}),
  asked: store.get('wts-a-asked', {}),
  ask: null, cards: {},
  view: { s: null, d: null, i: null, mode: 'mine', t: null, p: null },
  editingWhere: false, districtStep: false, zipAvailable: true,
  shown: 3, districtFilter: '', issueQuery: '', allIssues: false,
  // The map: plain or colored by searches; in searches, most searched or what stands out; the tapped state.
  interest: null, mapMode: 'plain', mapSub: 'top', preview: null,
};

// ---------- data ----------
const getJSON = (f) => fetch('../data/' + f).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); });

function loadChamber(ch) {
  if (S.votes[ch]) return Promise.resolve(S.votes[ch]);
  if (!S.loading[ch]) {
    S.loading[ch] = getJSON('votes-' + ch + '.json').then((d) => {
      for (const v of d.votes) {
        v.desc = dec(v.desc); v.billTitle = dec(v.billTitle);
        const o = S.overrides.votes?.[v.id];
        // A separate measure keeps its filed issue for the source note, even for a title-only correction.
        if (o?.issue || o?.displayTitle) {
          v.filedIssue = v.issue;
          v.issue = o.issue ?? v.issue;
        }
      }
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
// Bill numbers repeat across Congresses. Only vote IDs can override a previous Congress's votes.
const bkey = (v) => v.billKey ?? v.bill;
const ovFor = (v) => S.overrides.votes?.[v.id] ?? (v.billKey ? null : S.overrides.bills?.[v.bill]);
const inIssue = (v, issue) => v.issue === issue || !!ovFor(v)?.alsoIssues?.includes(issue);
// A saved ask can predate a correction. Keep its original page only if the vote still appears there.
const askIssue = (v, saved) => inIssue(v, saved) ? saved : v.issue;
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
// A vote between named candidates (the Speaker election) has no yes or no side: the result is a name and our data
// does not say whom each member named. Any result text we cannot read as pass or fail is treated the same way.
const isChoice = (v) => /^election of/i.test(v.question || '') || outcomeOf(v).ok === null;
const choiceId = (id) => { const v = voteById(id); return !!v && isChoice(v); };
function choiceNote(v) {
  return `<p class="t14 choice">A vote between named candidates. See who each member voted for in <a href="${recordUrl(v)}" target="_blank" rel="noopener">the official record</a>.</p>`;
}

// tier 0 = the vote on the thing itself; higher tiers are steps along the way.
function classify(v) {
  const q = v.question || '';
  if (isSpeaker(v)) return { tier: 0, label: 'Election of the Speaker', explain: '' };
  if (isChoice(v)) return { tier: 0, label: 'Vote between candidates', explain: '' };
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
  if (isChoice(v)) return 'Result: ' + v.result;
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
  if (v.filedIssue) return 'v:' + v.id;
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
// One card per person, with every statement of theirs in the list inside it.
function byPerson(list) {
  const map = new Map();
  for (const st of list) { const k = st.member || st.name; if (!map.has(k)) map.set(k, []); map.get(k).push(st); }
  return [...map.values()];
}
function stmtCard(list, opts = {}) {
  const w = stmtWho(list[0]);
  const k = kindOf(list[0]);
  return `<div class="mcard stmtcard ${k.cls}">
    <div class="mhead"><p class="who">${esc(w.name)} <span class="t14">${esc(w.tag)}</span></p><span class="badge ${k.cls}">${esc(k.word)}</span></div>
    ${opts.note ? `<p class="t14 brk">${esc(opts.note)}</p>` : ''}
    ${list.length > 1 ? `<p class="t14">${list.length} statements</p>` : ''}
    ${list.map((st) => `<div class="stmt ${kindOf(st).cls}" data-st="${esc(st.id)}">
      ${kindOf(st).word !== k.word ? `<p class="pk t14">${esc(kindOf(st).word)}</p>` : ''}
      ${opts.topic ? `<p class="topic">On: ${esc(st.event.title)}</p>` : ''}
      ${stmtBody(st)}
      ${opts.react && w.m ? stmtReact(st, w.m) : ''}
    </div>`).join('')}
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
  return `<div class="askedrow"><p class="asked">${a.tone === 'agree' ? 'You thanked' : 'You asked'} ${esc(fullName(m))} on ${esc(fmtDate(a.date))}. Saved on this device.</p>
    <button type="button" class="link" data-act="share-asked" data-k="${esc(k)}">${svg(SHARE_ICON, 15)}${a.tone === 'agree' ? 'Share that you thanked them' : 'Share that you asked'}</button>${tallySlot(k.split('~')[0], m, true)}</div>`;
}
// The ask button, the open message, or the line saying you already asked: one place decides which.
function askAction(e, m, tone, label, cls = 'btn') {
  const k = takeKey(e, m.id);
  if (S.asked[k]) return askedLine(k, m);
  if (S.ask && S.ask.e === e && S.ask.m === m.id) return askPanelHTML();
  return `<button type="button" class="${cls}" data-act="ask" data-tone="${tone}" data-e="${esc(e)}" data-m="${esc(m.id)}">${esc(label)}</button>${tallySlot(e, m)}`;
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
// A shared ask is "q", the kind of question, and the date asked: "qw20261202". Only the question we wrote goes in the
// link, rebuilt here from the public record, never the asker's own words.
const TONE_CODE = { agree: 'a', disagree: 'd', missed: 'm', why: 'w', ballot: 'b', confirm: 'c', chose: 'h', abstain: 'n', stand: 's' };
const CODE_TONE = Object.fromEntries(Object.entries(TONE_CODE).map(([t, c]) => [c, t]));
const Q_RE = /^q[admwbchns]\d{8}$/;
const isVoteId = (id) => /^[sh]\d/.test(id);
const issueBySlug = (sl) => (S.issues.find((x) => slug(x.name) === sl) || {}).name || null;
// Could this question have been asked of this member? Anything else in a link is dropped.
function askable(e, id, tone) {
  const m = S.byId.get(id);
  if (!m || !tone) return false;
  if (e.startsWith('i:')) return tone === 'stand' && !!issueBySlug(e.slice(2));
  if (e.startsWith('x:')) {
    const ev = S.events.find((x) => x.key === e);
    if (!ev) return false;
    return eventAskTone(ev, m) === tone;
  }
  const v = voteById(e);
  if (!v || isChoice(v) || v.chamber !== m.chamber) return false;
  const p = posOf(v, id);
  return tone === 'missed' ? p === '-' : ['Y', 'N', 'P'].includes(p) && ['agree', 'disagree', 'why'].includes(tone);
}
function askSentence(id, who, val) {
  const tone = CODE_TONE[val[1]];
  if (!askable(id, who, tone)) return null;
  const m = S.byId.get(who);
  const date = val.slice(2, 6) + '-' + val.slice(6, 8) + '-' + val.slice(8, 10);
  const d = new Date(date + 'T12:00:00');
  if (isNaN(d) || d.toLocaleDateString('en-CA') !== date) return null;
  const v = isVoteId(id) ? voteById(id) : null;
  return { id, vote: !!v, ask: true, text: `Someone says they ${tone === 'agree' ? 'thanked' : 'asked'} ${fullName(m)} (${tag(m)}) on ${fmtDate(date)}: "${openerFor({ e: id, m: who, tone })}"`, url: v ? recordUrl(v) : null };
}
function takeSentences(entries) {
  const byEvent = new Map();
  const asks = [];
  for (const [k, val] of entries) {
    if (val[0] === 'q') { const [id, who] = k.split('~'); const x = askSentence(id, who, val); if (x) asks.push(x); continue; }
    const [id, who] = k.split('~');
    if (!byEvent.has(id)) byEvent.set(id, []);
    byEvent.get(id).push([who, val]);
  }
  const out = [];
  for (const [id, list] of byEvent) {
    const v = voteById(id);
    if (v && isChoice(v)) continue;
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
      out.push({ id, vote: true, text: `On ${phraseFor(v, true)}, which ${res}, ${clauses.join('; ')}.`, url: recordUrl(v) });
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
  return [...asks, ...out];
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
  S.view.p = ['members', 'issues', 'news', 'how'].includes(p.get('p')) ? p.get('p') : null;
  S.view.at = p.get('at');
}
function hashFor(over = {}) {
  const v = { ...S.view, ...over };
  const p = new URLSearchParams();
  if (v.s) p.set('s', v.s);
  if (v.s && v.d != null) p.set('d', v.d);
  if (v.i) p.set('i', v.i);
  if (v.mode === 'all') p.set('v', 'all');
  if (v.t) p.set('t', v.t);
  if (v.p && !v.i) p.set('p', v.p);
  if (v.at && v.i) p.set('at', v.at);
  return '#' + p.toString();
}
function go(over) {
  // A link to one vote (at=) opens it once; moving anywhere else drops it.
  const h = hashFor({ at: null, ...over });
  if (h === location.hash) render(); else location.hash = h;
}
// Saying where you live is part of following a vote link, not leaving it: keep at= so a reader
// who arrives from a newsletter link and types their ZIP still lands on that vote.
const goWhere = (over) => go({ at: S.view.at, ...over });
function saveLoc(s, d, zip) { S.loc = { s, d, ...(zip ? { zip } : {}) }; store.set('wts-a-loc', S.loc); }

// ---------- where you live ----------
// The ZIP table is stale once the calendar Congress (rosterCongress, which turns over Jan 3 even before
// any new votes exist) is newer than the maps it was built from.
const zipStale = () => {
  const m = S.meta || {};
  const now = m.rosterCongress ?? m.currentCongress;
  return !!(m.zipDistrictsCongress && now && m.zipDistrictsCongress < now);
};
const viewingShared = () => !!S.view.t;
// A link that only says someone asked carries no take, so it is not called one.
const sharedWord = () => (parseTakes(S.view.t).every(([, v]) => Q_RE.test(v)) ? 'Members in this link' : 'Members in this take');
const placeName = (s, d) => STATES[s] + (repOf(s, d) && houseOf(s).length > 1 ? ', District ' + d : '');

function districtPicker() {
  const { s, d } = S.view;
  const hs = houseOf(s);
  const hit = S.zipHits && S.zipHits.filter(([st]) => st === s).map(([, dd]) => dd);
  const split = hit && hit.length > 1;
  const f = S.districtFilter.trim().toLowerCase();
  let shown = hs.filter((m) => !f || String(m.district) === f || m.name.toLowerCase().includes(f));
  if (split) shown = hit.map((dd) => hs.find((m) => m.district === dd)).filter(Boolean);
  return `<h1 class="h1">Pick your district</h1>
    <p>${split ? `Your ZIP code overlaps districts ${hit.join(' and ')} in ${esc(STATES[s])}, biggest overlap first.` : `${esc(STATES[s])} has ${hs.length} House districts. Tap yours, or your representative if you know their name.`}</p>
    <p class="t14">${split ? 'ZIP areas only roughly match districts. ' : ''}Not sure? <a href="https://www.house.gov/representatives/find-your-representative" target="_blank" rel="noopener">Look it up at house.gov</a>.</p>
    ${hs.length > 8 && !split ? `<input id="dfilter" type="search" inputmode="search" autocomplete="off" placeholder="District number or name" aria-label="District number or name" value="${esc(S.districtFilter)}">` : ''}
    <ul class="rows" id="dgrid">${shown.map((m) => `<li><button type="button" class="dtile${m.district === d ? ' on' : ''}" data-act="pick-district" data-d="${m.district}"><span><b>${m.district === 0 ? 'At-large' : 'District ' + m.district}</b> <span class="t14">${esc(m.name)}, ${esc(m.party)}</span></span></button></li>`).join('') || '<li><p class="t14">No match.</p></li>'}</ul>
    <p class="after"><button type="button" class="link" data-act="where-reset">Start over</button></p>`;
}
function zipFormHTML() {
  if (!S.zipAvailable) return '<p class="t14">ZIP lookup is not available right now. Tap your state on the map below.</p>';
  const multi = S.zipHits && new Set(S.zipHits.map(([st]) => st)).size > 1;
  return `<div class="field zipform"><label for="zip">Your ZIP code</label>
      <input id="zip" class="zip" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="5" pattern="[0-9]*" placeholder="For example 30303" value="${esc(S.zip || '')}">
      ${zipStale() ? `<p class="t14 warn">These ZIP-to-district matches are from the ${ordinal(S.meta.zipDistrictsCongress)} Congress. District lines may have changed since our last update, so check your district at house.gov.</p>` : ''}
      ${S.zipMsg ? `<p class="msg" role="status">${esc(S.zipMsg)}</p>` : ''}
    </div>
    ${multi ? `<ul class="rows">${S.zipHits.map(([st, dd]) => `<li><button type="button" data-act="pick-zip" data-s="${st}" data-d="${dd}">${esc(STATES[st])}, ${dd === 0 ? 'at-large' : 'District ' + dd}${repOf(st, dd) ? ': ' + esc(repOf(st, dd).name) : ''}</button></li>`).join('')}</ul>` : ''}
    <button type="button" class="btn fill" data-act="zip-go">Find my members</button>`;
}

// ---------- home: where you live, the map, and the issues ----------
function issueName(i) {
  if (i && i.startsWith('x:')) { const e = S.events.find((x) => x.key === i); return e ? e.title : i; }
  return alias(i);
}
const isOwnView = () => !!S.loc && S.loc.s === S.view.s && S.loc.d === S.view.d;
function locLine() {
  const { s, d } = S.view;
  const mm = myMembers();
  const own = isOwnView();
  return `<div class="loc">
    <p><b>${esc(mm.map((m) => m.last).join(', ') || STATES[s])}</b><br><span class="t14">${viewingShared() ? sharedWord() + '. ' : own ? 'Your members. ' : ''}${esc(placeName(s, d))}</span></p>
    ${own || !S.loc ? '<button type="button" class="link" data-act="edit-where">Change</button>' : '<button type="button" class="link" data-act="use-mine">Show my members</button>'}
  </div>
  ${!own && !viewingShared() ? `<p class="t14">Not saved as where you live. <button type="button" class="link" data-act="claim-loc">I live here</button></p>` : ''}`;
}
// The count of roll calls comes from summary.json. Until it lands the sentence holds its space unseen, so nothing moves.
function rollsHTML() {
  const r = S.summary && S.summary.rolls;
  if (!r) return '<span class="rolls wait" aria-hidden="true">Congress has held 000 Senate and 000 House roll call votes since January 2025.</span>';
  const since = new Date((r.senate.since < r.house.since ? r.senate.since : r.house.since) + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const num = (n) => `<span class="num" data-n="${n}" style="min-width:${String(n.toLocaleString('en-US')).length}ch">${n.toLocaleString('en-US')}</span>`;
  return `<span class="rolls">Congress has held ${num(r.senate.n)} Senate and ${num(r.house.n)} House roll call votes since ${esc(since)}.</span>`;
}
// The roll call counts run up from zero once, the first time the home page shows them.
function countUp() {
  if (S.counted) return;
  const els = [...document.querySelectorAll('.rolls .num[data-n]')];
  if (!els.length) return;
  S.counted = true;
  if (reduceMotion()) return;
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / 1200);
    const e = 1 - Math.pow(1 - k, 3);
    for (const el of els) el.textContent = Math.round(+el.dataset.n * e).toLocaleString('en-US');
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const teaserHTML = () => (S.events[0] ? `<p class="teaser"><a href="#i=${encodeURIComponent(S.events[0].key)}" data-act="pick-issue" data-i="${esc(S.events[0].key)}"><span class="livedot" aria-hidden="true"></span>In the news: ${esc((EVENT_FACTS[S.events[0].key.slice(2)] || {}).teaser || S.events[0].title)}</a></p>` : '');
// Your asks, newest first, on your own home page: when an office answers weeks later, the reply form is one tap away
// instead of back on the vote's page.
const asksTried = new Set();
function myAsksHTML() {
  if (!isOwnView() || viewingShared()) return '';
  // The home page doesn't wait for the vote files, so this section fills in on its own once they arrive.
  const need = [...new Set(Object.keys(S.asked).map((k) => k.split('~')[0]).filter((e) => !/^[xi]:/.test(e))
    .map((e) => (e.startsWith('s') ? 'senate' : 'house')))].filter((ch) => !S.votes[ch] && !asksTried.has(ch));
  if (need.length) {
    // A file that fails to load drops only its own asks; the rest still show.
    need.forEach((ch) => asksTried.add(ch));
    Promise.allSettled(need.map(loadChamber)).then(() => { const el = $('.myasks'); if (el) el.outerHTML = myAsksHTML(); });
    return '<section class="myasks" hidden></section>';
  }
  const rows = Object.entries(S.asked).map(([k, a]) => {
    const [e, id] = k.split('~');
    const m = S.byId.get(id);
    if (!m) return null;
    const v = !e.startsWith('x:') && !e.startsWith('i:') ? voteById(e) : null;
    if (!v && !e.startsWith('x:') && !e.startsWith('i:')) return null;
    const i = e.startsWith('x:') ? e : e.startsWith('i:') ? issueBySlug(e.slice(2)) : askIssue(v, a.i);
    const what = v ? 'On ' + phraseFor(v, true) : issueName(i);
    // The member's own place, so the vote is on the page even if your saved location has changed since.
    const d = m.chamber === 'house' ? m.district : S.loc.s === m.state ? S.loc.d : null;
    const href = hashFor({ i, s: m.state, d, at: v ? v.id : null, t: null, p: null, mode: 'mine' });
    return { date: a.date, html: `<li class="myask"><p><a href="${esc(href)}">${esc(what)}</a></p>${askedLine(k, m)}</li>` };
  }).filter(Boolean).sort((x, y) => (x.date < y.date ? 1 : -1));
  if (!rows.length) return '';
  const first = rows.slice(0, 3).map((r) => r.html).join('');
  const rest = rows.slice(3).map((r) => r.html).join('');
  return `<section class="myasks"><h2 class="t20">Your asks</h2>
    <p class="t14">When an office answers, share its reply here. We read every reply before it shows.</p>
    <ul>${first}</ul>${rest ? `<details class="fold small"><summary>${rows.length - 3} older</summary><ul>${rest}</ul></details>` : ''}</section>`;
}
function homeHTML() {
  if (S.view.s && S.districtStep) return districtPicker();
  const located = S.view.s && !S.editingWhere;
  if (!located) {
    const ev = S.view.i && S.view.i.startsWith('x:');
    const intro = S.view.i ? `<p>Pick where you live to ${ev ? 'see what your senators said about' : 'see how your members voted on'} <b>${esc(issueName(S.view.i))}</b>${ev ? ', and to ask them' : ''}. <button type="button" class="link" data-act="mode" data-m="all">Or see everyone</button></p>` : '';
    return `<section class="hero"><h1 class="h1"><span>They work for you.</span> <span>Hold them to it.</span></h1>
      <p class="lede">${rollsHTML()} See how your members voted on the issues you care about, then tell them what you want next, with their vote attached.</p>${intro}
      ${zipFormHTML()}
      ${S.loc && S.editingWhere ? `<p><button type="button" class="link" data-act="done-where">Keep ${esc(placeName(S.loc.s, S.loc.d))}</button></p>` : ''}
      ${S.view.i || S.editingWhere ? '' : teaserHTML()}</section>
      <section class="mapsec" id="mapsec" data-title="Or pick your state">${mapHTML('Or pick your state')}</section>
      ${S.view.i ? '' : `${featureHTML()}<section class="issec">${issuesBlock(true, false)}</section>`}`;
  }
  const s = S.view.s;
  return `${locLine()}
    ${needsDistrict() ? `<p class="t14">Showing your senators. <button type="button" class="link" data-act="add-district">Add your district</button> to include your House member.</p>` : ''}
    ${DELEGATE.has(s) ? `<p class="t14">${esc(STATES[s])} has no senators, and its delegate can vote only on some House votes.</p>` : ''}
    ${myAsksHTML()}
    ${inFeature() ? featureHTML() : ''}
    <h1 class="h1">Issues Congress voted on</h1>
    ${issuesBlock(false, false)}
    ${inFeature() ? '' : featureHTML()}
    <section class="mapsec" id="mapsec" data-title="Other states">${mapHTML('Other states')}</section>`;
}
const SEARCH_ICON = '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/>';
function issuesBlock(heading, page) {
  return `${heading ? '<h2 class="t20">Issues Congress voted on</h2>' : ''}
    <label class="searchbox" for="isearch">${svg(SEARCH_ICON, 18)}<input id="isearch" type="search" placeholder="Your own words: ADHD, rent, insulin" aria-label="Search the votes in your own words" autocomplete="off" enterkeyhint="search" value="${esc(S.issueQuery)}"></label>
    <div id="iresults">${searchResultsHTML()}</div>
    <ul class="rows" id="irows">${issueRows()}</ul>
    ${S.allIssues || page ? '' : `<p class="after"><button type="button" class="link" data-act="all-issues">All ${S.issues.length} issues</button></p>`}`;
}
function issueRows() {
  const q = S.issueQuery.trim().toLowerCase();
  const hit = (name, extra = '') => !q || (name + ' ' + extra).toLowerCase().includes(q);
  const later = S.issues.filter((x) => LATER_ISSUES.has(x.name));
  const row = (x) => `<li${x === later[0] ? ' class="later1"' : ''}><button type="button" data-act="pick-issue" data-i="${esc(x.name)}"><span>${esc(alias(x.name))}</span><span class="t14">${x.count} ${x.count === 1 ? 'vote' : 'votes'}</span></button></li>`;
  const news = S.events.filter((e) => hit(e.title)).map((e) => `<li class="news"><button type="button" data-act="pick-issue" data-i="${esc(e.key)}"><span><span class="t14">In the news</span><b>${esc(e.title)}</b></span></button></li>`).join('');
  const main = S.issues.filter((x) => !LATER_ISSUES.has(x.name)).sort((a, b) => b.count - a.count);
  const all = S.allIssues || S.view.p === 'issues' || q;
  // The 8 biggest, plus Health, which people look for by name even though it has fewer votes.
  const top = main.slice(0, 8);
  for (const name of ['Health']) { const x = main.find((y) => y.name === name); if (x && !top.includes(x)) top.push(x); }
  const list = (all ? [...main, ...later] : top).filter((x) => hit(alias(x.name), x.name));
  // Words that match no issue name leave the whole list in place, so there is always somewhere to go.
  if (q && !news && !list.length) return [...main, ...later].map(row).join('');
  return news + list.map(row).join('');
}

// ---------- the map ----------
function topicById(I, id) { return I.topics.find((t) => t.id === id) || null; }
const hasStandout = (I) => Object.values(I.states).some((r) => 'standout' in r);
// Colors go to topics in order of how many states they lead, so the commonest get the clearest fills.
function topicFills(I, sub) {
  const wins = new Map();
  for (const r of Object.values(I.states)) {
    const id = sub === 'standout' ? r.standout : (!r.lowData && !r.tie ? r.top : null);
    if (id && !r.lowData) wins.set(id, (wins.get(id) || 0) + 1);
  }
  const order = [...wins.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return new Map(order.map(([id, n], i) => [id, { fill: (i % FILLS) + 1, n }]));
}
function stateTopic(I, s, sub, fills) {
  const r = I.states[s];
  if (!r) return { cls: 'nd', icon: LOW_ICON, kind: 'none', say: 'not in the search data' };
  if (r.lowData) return { cls: 'nd', icon: LOW_ICON, kind: 'low', say: 'not enough search data' };
  if (sub === 'standout') {
    const t = r.standout && topicById(I, r.standout);
    if (!t) return { cls: 'tie', icon: TIE_ICON, kind: 'flat', say: 'no single topic stands out' };
    return { cls: 'c' + fills.get(t.id).fill, topic: t, say: 'stands out: ' + t.label };
  }
  const t = topicById(I, r.top);
  const u = topicById(I, r.runnerUp);
  if (r.tie && t && u) return { cls: 'tie', icon: TIE_ICON, kind: 'tie', say: `tie between ${t.label} and ${u.label}`, pair: [t, u] };
  if (!t) return { cls: 'nd', icon: LOW_ICON, kind: 'low', say: 'not enough search data' };
  return { cls: 'c' + fills.get(t.id).fill, topic: t, next: u, say: 'most searched: ' + t.label };
}
const NEUTRAL = {
  tie: ['Tie: the top two topics are within 5% of each other', TIE_ICON],
  flat: ['No single topic stands out', TIE_ICON],
  low: ['Not enough search data', LOW_ICON],
  none: ['Territories: not in the search data', LOW_ICON],
};
// States too small to tap on the map get a ballot oval beside it; territories, which the map does not draw, get a row.
const NE_OVALS = ['VT', 'NH', 'MA', 'RI', 'CT', 'NJ', 'DE', 'MD', 'DC'];
const TERR_OVALS = ['PR', 'VI', 'GU', 'MP', 'AS'];
const NE_X = 948, NE_Y0 = 212, NE_STEP = 47;
// Where each state's label sits on the 975 by 610 map (us-map.json label centers; WV and VA nudged apart so
// their labels never cover each other). Kept here so the map works before, and without, the shapes file.
const MAP_C = {"AL":[672,432],"AK":[102,523],"AZ":[208,382],"CO":[332,290],"FL":[768,516],"GA":[736,428],"IN":[665,269],"KS":[456,309],"ME":[919,94],"MN":[525,132],"NC":[801,351],"ND":[429,104],"OK":[471,376],"PA":[806,226],"SD":[430,172],"TX":[434,469],"WY":[308,195],"MO":[560,312],"WV":[770,292],"IL":[615,270],"NM":[311,393],"AR":[564,391],"CA":[82,288],"HI":[299,573],"IA":[540,227],"KY":[688,321],"MI":[670,167],"MS":[618,438],"MT":[287,100],"NY":[834,172],"OH":[724,253],"OR":[103,134],"TN":[674,361],"UT":[227,269],"VA":[822,306],"WA":[124,59],"WI":[595,167],"NE":[434,239],"SC":[779,392],"ID":[199,147],"NV":[142,252],"LA":[576,478]};
function shapesHTML(cls) {
  const U = S.usmap;
  if (!U) return '';
  // --d is how far east the state sits, so the first drawing sweeps across the country.
  return Object.keys(U.states).map((s) => `<path class="st ${cls(s)}" d="${U.states[s].d}" data-act="tile" data-s="${s}" style="--d:${(U.states[s].c[0] / 975).toFixed(2)}"/>`).join('')
    + `<path class="borders" d="${U.borders}"/>`
    + NE_OVALS.map((s, i) => `<line class="leader" x1="${U.states[s].c[0]}" y1="${U.states[s].c[1]}" x2="${NE_X - 26}" y2="${NE_Y0 + NE_STEP * i}"/>`).join('');
}
function ensureMap() {
  if (S.usmap || S.usmapLoading) return;
  S.usmapLoading = getJSON('us-map.json').then((d) => {
    if (!d || !d.states) throw new Error('no shapes');
    S.usmap = d;
    // Only the drawing is filled in. The buttons stay as they are, so whatever had focus keeps it.
    const svgEl = $('.map .shapes');
    if (svgEl && pageNow() === 'home') {
      const own = S.loc && S.loc.s;
      const search = !!S.interest && S.mapMode === 'search';
      if (search) redrawMapKeepingFocus();
      else svgEl.innerHTML = shapesHTML((s) => [s === own ? 'on' : '', S.preview === s ? 'sel' : ''].filter(Boolean).join(' '));
      const drawn = $('.map .shapes');
      if (drawn && !reduceMotion()) { drawn.classList.add('intro'); setTimeout(() => drawn.classList.remove('intro'), 1600); }
    }
  }).catch(() => {
    // No shapes: the labels still work where they are, and the list opens as the plain way in.
    S.usmapFailed = true;
    // Opened once. After that the list is the reader's to close, and a redraw leaves it as they left it.
    S.pickOpen = true;
    const dl = $('.picklist'); if (dl) dl.open = true;
    const m = $('.map'); if (m) m.classList.add('noshapes');
  });
}
function redrawMapKeepingFocus() {
  const a = document.activeElement;
  const sec = $('#mapsec');
  const attr = (k) => (a.dataset[k] ? `[data-${k}="${a.dataset[k]}"]` : '');
  let sel = null;
  if (a && sec && sec.contains(a)) {
    if (a.dataset.act) sel = (a.closest('#preview') ? '#preview ' : '') + (a.classList.contains('pick') ? '.pick' : a.classList.contains('tile') ? '.tile' : '') + attr('act') + attr('s') + attr('m') + attr('i');
    else if (a.tagName === 'SUMMARY') sel = a.parentElement.classList.contains('picklist') ? '.picklist > summary' : a.parentElement.dataset.key ? `details[data-key="${a.parentElement.dataset.key}"] > summary` : null;
  }
  redrawMap();
  const again = sel && $(sel);
  if (again) again.focus({ preventScroll: true });
}
function mapHTML(title) {
  const I = S.interest;
  const search = !!I && S.mapMode === 'search';
  const sub = search && S.mapSub === 'standout' && hasStandout(I) ? 'standout' : 'top';
  const fills = search ? topicFills(I, sub) : null;
  const own = S.loc && S.loc.s;
  const info = (s) => (search ? stateTopic(I, s, sub, fills) : null);
  ensureMap();
  const cls = (s) => { const x = info(s); return [x ? x.cls : '', !search && s === own ? 'on' : '', S.preview === s ? 'sel' : ''].filter(Boolean).join(' '); };
  const btn = (s, kind, style) => {
    const x = info(s);
    const label = s + ', ' + STATES[s] + (x ? ', ' + x.say : s === own ? ', where you live' : '');
    return `<button type="button" class="tile ${kind} ${cls(s)}"${style ? ` style="${style}"` : ''} data-act="tile" data-s="${s}" aria-label="${esc(label)}" aria-expanded="${S.preview === s}">${s}${x ? svg(x.topic ? TOPIC_ICON[x.topic.label] || '<circle cx="8" cy="8" r="3"/>' : x.icon, 12) : ''}</button>`;
  };
  const pct = (n, of) => (n / of * 100).toFixed(2) + '%';
  const land = TILES.map((t) => t.s).filter((s) => !NE_OVALS.includes(s) && !TERR_OVALS.includes(s));
  // Each state is drawn as its own shape, and the whole shape is the target. The buttons are the same targets for
  // keyboards and screen readers: one sits unseen at each state's center, and small states get an oval of their own.
  // The label buttons and ovals work on their own, placed from MAP_C; the shapes are drawn under them when
  // us-map.json arrives, without touching the buttons, so focus stays where it was.
  const tiles = `<div class="usa"><div class="maptip" id="maptip" aria-hidden="true"></div><div class="land"><svg class="shapes" viewBox="0 0 975 610" aria-hidden="true">${shapesHTML(cls)}</svg>
      ${land.map((s) => btn(s, 'lbl', `left:${pct(MAP_C[s][0], 975)};top:${pct(MAP_C[s][1], 610)}`)).join('')}</div>
      <div class="ne">${NE_OVALS.map((s, i) => btn(s, 'so', `--x:${pct(NE_X, 975)};--y:${pct(NE_Y0 + NE_STEP * i, 610)}`)).join('')}</div></div>
    <div class="terr">${TERR_OVALS.map((s) => btn(s, 'so', '')).join('')}</div>`;
  // Every state and territory by name, each a full-size target: the sure way in on a small screen, and the
  // whole way in if the shapes never arrive.
  const names = Object.keys(STATES).filter((s) => TILES.some((t) => t.s === s)).sort((x, y) => STATES[x].localeCompare(STATES[y]));
  const list = `<details class="picklist"${S.pickOpen ? ' open' : ''}><summary>Pick from a list</summary>
      <ul class="picks">${names.map((s) => `<li><button type="button" class="pick${!search && s === own ? ' on' : ''}${S.preview === s ? ' sel' : ''}" data-act="tile" data-s="${s}" aria-expanded="${S.preview === s}">${esc(STATES[s])}</button></li>`).join('')}</ul></details>`;
  const tabs = I ? `<div class="seg" role="group" aria-label="Map view">
      <button type="button" data-act="map-mode" data-m="plain" aria-pressed="${!search}">Plain map</button>
      <button type="button" data-act="map-mode" data-m="search" aria-pressed="${search}">Searches</button></div>` : '';
  let extra = '<p class="t14">Tap a state to see its senators and House members.</p>';
  let subTabs = '';
  if (search) {
    const standout = hasStandout(I);
    subTabs = standout ? `<div class="seg sub" role="group" aria-label="Which topic each state shows">
        <button type="button" data-act="map-sub" data-m="top" aria-pressed="${sub === 'top'}">Most searched</button>
        <button type="button" data-act="map-sub" data-m="standout" aria-pressed="${sub === 'standout'}">Stands out</button></div>
      <p class="t14">${sub === 'top' ? `Each state's most-searched topic of the ${I.topics.length}.` : `The topic that takes a bigger share of the state's search interest, among these ${I.topics.length}, than it does nationally, by Google Trends estimates. Where several do, the one whose share is the largest multiple of its national share. If the top two are within 5%, no single topic stands out.`}</p>` : '';
    const kinds = new Set(TILES.map((t) => info(t.s).kind).filter(Boolean));
    const legend = [...fills.keys()].map((id) => { const t = topicById(I, id); return `<li><button type="button" data-act="pick-issue" data-i="${esc(t.issue)}"><i class="sw c${fills.get(id).fill}">${topicIcon(t.label, 12)}</i><span>${esc(t.label)}</span></button></li>`; }).join('')
      + Object.entries(NEUTRAL).filter(([k]) => kinds.has(k)).map(([k, [text, icon]]) => `<li><span class="lg"><i class="sw ${k === 'tie' || k === 'flat' ? 'tie' : 'nd'}">${svg(icon, 12)}</i><span>${esc(text)}</span></span></li>`).join('');
    const rest = I.topics.filter((t) => !fills.has(t.id)).map((t) => t.label);
    extra = `<ul class="legend">${legend}</ul>
      ${rest.length ? `<p class="t14">Also on the list, not ${sub === 'top' ? 'top' : 'the standout'} in any state: ${esc(rest.join(', '))}.</p>` : ''}
      <p class="t14">These are searches, not votes or polls. ${sub === 'top' ? `Most-searched of ${I.topics.length} topics` : `Each topic's share of searches among these ${I.topics.length}, by state and nationally`}, <a href="${esc(I.url)}" target="_blank" rel="noopener">${esc(I.source || 'Google Trends')}</a>, ${esc(fmtDate(I.window.from))} to ${esc(fmtDate(I.window.to))}.</p>
      <details class="fold small" data-key="trends-method"><summary>How this is measured</summary><p class="t14">${esc(I.method)}</p></details>`;
  }
  return `<h2 class="t20">${search ? 'What people searched for' : esc(title)}</h2>
    ${tabs}
    ${subTabs}
    <div class="map${search ? ' searches' : ''}${S.usmapFailed ? ' noshapes' : ''}">${tiles}</div>
    ${S.preview ? previewHTML(S.preview, search ? info(S.preview) : null, sub) : ''}
    ${extra}
    ${list}`;
}
// The card that follows the pointer over the map: the state, its senators and its House seats.
function tipHTML(s) {
  const sens = senatorsOf(s);
  const hs = houseOf(s);
  const own = S.loc && S.loc.s === s;
  return `<b>${esc(STATES[s])}</b>${sens.length ? `<span>${esc(sens.map((m) => m.last + ' (' + m.party + ')').join(', '))}</span>` : ''}<span>${DELEGATE.has(s) ? 'A House delegate' : plural(hs.length, 'House seat', 'House seats')}${own ? '. Where you live' : ''}</span>`;
}
function previewHTML(s, x, mapSub) {
  const sub = mapSub === 'standout' ? 'Stands out' : 'Most searched';
  let line = '';
  let issueBtn = '';
  if (x && x.topic) {
    line = `<p>${sub}: <b><i class="sw ${x.cls}">${topicIcon(x.topic.label, 12)}</i>${esc(x.topic.label)}</b></p>${x.next ? `<p class="t14">Next: ${esc(x.next.label)}</p>` : ''}`;
    issueBtn = `<button type="button" class="btn sm" data-act="pick-issue" data-i="${esc(x.topic.issue)}" data-s="${s}">${esc(alias(x.topic.issue))} votes</button>`;
  } else if (x) line = `<p>${esc(x.say[0].toUpperCase() + x.say.slice(1))}.</p>`;
  const own = S.loc && S.loc.s === s;
  const live = own ? '' : `<button type="button" class="${issueBtn ? 'link' : 'btn sm'}" data-act="live-here" data-s="${s}">I live here</button>`;
  return `<div class="preview" id="preview">
    <p class="t14">You tapped</p>
    <p class="t20">${esc(STATES[s])}</p>
    ${line}
    <div class="two"><button type="button" class="btn fill sm" data-act="see-members" data-s="${s}">See its members</button>${issueBtn || live || `<button type="button" class="btn sm" data-act="pick-issue-here" data-s="${s}">Its votes by issue</button>`}</div>
    ${issueBtn && live ? `<p>${live}</p>` : ''}
  </div>`;
}

// ---------- personal-issue search: plain words matched to vote questions, bill titles, CRS summaries and subjects ----------
const STOP = new Set('a an and are about any as at be by can did do does for from how i in is it me my of on or our the their this to was what when who why with you your'.split(' '));
const tokensOf = (s) => (String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().match(/[a-z0-9]+/g) || []);
// Short plurals too ("guns" finds "gun"), but not words like "bus" or "less".
const NOT_PLURAL = new Set(['news', 'lens', 'bias', 'axis', 'gas', 'yes']);
const stem = (w) => (NOT_PLURAL.has(w) ? w : w.length > 4 ? w.replace(/ies$/, 'y').replace(/(ing|ers|er|es|ed|s)$/, '') : w.length === 4 && /[^su]s$/.test(w) ? w.slice(0, -1) : w);
// Plain words people use that the official records say differently. Kept short and explicit on purpose.
// A synonym never counts as a match for what was typed: its bills only add a separate "Related subject" block.
// A Map, so typing "constructor" or "__proto__" looks up nothing.
const SYNONYMS = new Map([
  ['gun', 'firearms'], ['guns', 'firearms'],
  ['student loan', 'student aid'], ['student loans', 'student aid'],
  ['vet', 'veterans'], ['vets', 'veterans'],
  ['insulin', 'prescription drugs'], ['drug prices', 'prescription drugs'],
  ['homeschool', 'home schooling'], ['homeschooling', 'home schooling'],
  // Short words match exactly (so "cars" never finds "cargo"); this brings back the official "Taxation" bills.
  ['tax', 'taxation'], ['taxes', 'taxation'],
  ['crypto', 'digital asset'], ['cryptocurrency', 'digital asset'], ['bitcoin', 'digital asset'],
]);
// What was typed, minus filler words, plus any related subject for the whole phrase or for one of its words.
function queryParts(q) {
  const words = [...new Set(tokensOf(q).filter((w) => !STOP.has(w)))];
  const whole = words.join(' ');
  const pairs = SYNONYMS.has(whole) ? [[whole, SYNONYMS.get(whole)]] : words.filter((w) => SYNONYMS.has(w)).map((w) => [w, SYNONYMS.get(w)]);
  const related = [];
  for (const [said, as] of pairs) { const r = related.find((x) => x.as === as); if (r) r.said.push(said); else related.push({ as, said: [said], stems: tokensOf(as).map(stem) }); }
  return { words, stems: words.map(stem), related };
}
// Same word after stemming. Only longer words also match a slightly longer form ("immigra" never; "firearm" finds
// "firearms"), so "cars" cannot find "cargo" or "care".
const wordHit = (stems, q) => { for (const w of stems) if (w === q || (q.length >= 5 && w.startsWith(q) && w.length - q.length <= 3) || (w.length >= 5 && q.startsWith(w) && q.length - w.length <= 2)) return true; return false; };
const fieldOf = (t) => { const seq = tokensOf(t).map(stem); return { stems: new Set(seq), seq: ' ' + seq.join(' ') + ' ' }; };
// One word can sit anywhere in a field; several words count as a phrase only in that order.
const phraseIn = (f, st) => (st.length === 1 ? wordHit(f.stems, st[0]) : f.seq.includes(' ' + st.join(' ') + ' '));
// Spending, budget and defense bills carry hundreds of subject terms, so they touch nearly every search.
const BIG = /\b(appropriations?|reconciliation|national defense authorization|omnibus|rescissions?|congressional budget)\b/i;
function ensureSearch() {
  if (S.searchIndex || S.searchLoading) return;
  S.searchLoading = Promise.all([loadChamber('senate'), loadChamber('house'), loadBills()]).then(() => {
    const groups = new Map();
    for (const ch of ['senate', 'house']) for (const v of S.votes[ch].votes) {
      // A House rule's title lists every bill it schedules, and a block of nominations lists every nominee,
      // so either would match almost anything.
      if (isRule(v) || isNomBill(v)) continue;
      v._c = v._c || classify(v);
      const k = v.bill ? groupKey(v) : 'v:' + v.id;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(v);
    }
    // One result per bill: a House bill and a Senate bill with the same title are one entry, with each chamber's vote.
    const entries = new Map();
    for (const [key, vs] of groups) {
      const title = groupTitle(vs);
      const k = key.startsWith('v:') ? key : 't:' + title.toLowerCase();
      if (!entries.has(k)) entries.set(k, { key, title, vs: [], bills: [] });
      const e = entries.get(k);
      e.vs.push(...vs);
      // The vehicle's original subjects and summary describe a different measure.
      const b = key.startsWith('b:') ? billInfo(bkey(vs[0])) : null;
      if (b) e.bills.push(b);
    }
    const best = (vs) => [...vs].sort((a, b) => a._c.tier - b._c.tier || b.date.localeCompare(a.date) || b.roll - a.roll)[0];
    S.searchIndex = [...entries.values()].map(({ key, title, vs, bills }) => {
      const head = best(vs);
      const heads = {};
      for (const ch of ['house', 'senate']) { const cv = vs.filter((v) => v.chamber === ch); if (cv.length) heads[ch] = best(cv); }
      const subjects = [...new Set(bills.flatMap((b) => b.subjects || []))];
      // A roll call with no bill (the Speaker election, a motion to adjourn) is found by its own question and description.
      // Amendment descriptions are left out on purpose: budget resolutions carry hundreds of amendment votes and
      // would then match nearly every search. The wording says so ("amendment descriptions are not searched").
      const titles = head.filedIssue ? [title] : head.bill
        ? [...bills.flatMap((b) => [b.title, b.shortTitle]), head.billTitle].filter(Boolean)
        : [head.question, head.desc].filter(Boolean);
      const summaries = bills.map((b) => b.summary).filter(Boolean);
      // A long legal title gives way to the bill's short title, when it has one.
      const b0 = bills[0];
      const shown = b0 && b0.title && b0.title.length > 90 && b0.shortTitle ? b0.shortTitle.replace(/\.$/, '') : title;
      return {
        key, head, heads, title: shown, issue: head.issue, bill: !!head.bill, src: { titles, summaries, subjects },
        name: fieldOf(titles.join(' ; ')), summ: fieldOf(summaries.join(' ; ')), subj: fieldOf(subjects.join(' ; ')),
        nsub: Math.max(0, ...bills.map((b) => (b.subjects || []).length)), big: !!head.bill && (BIG.test(titles.join(' ')) || subjects.length >= 60),
      };
    });
    const box = $('#iresults');
    if (box) box.innerHTML = searchResultsHTML();
  }).catch(() => { S.searchFailed = true; const box = $('#iresults'); if (box) box.innerHTML = searchResultsHTML(); });
}
const quoted = (l) => l.map((x) => `"${x}"`).join(' and ');
// Distinct bills (a row can hold a House bill and its Senate companion) and roll calls with no bill, in words.
function countOf(docs) {
  const nb = new Set(docs.flatMap((d) => Object.values(d.heads).map((v) => v.bill && bkey(v)).filter(Boolean))).size;
  const nv = docs.filter((d) => !d.bill).length;
  return { nb, nv, text: !nv ? plural(nb, 'bill', 'bills') : !nb ? plural(nv, 'roll-call vote', 'roll-call votes') : `${plural(nb, 'bill', 'bills')} and ${plural(nv, 'roll-call vote', 'roll-call votes')}` };
}
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
// Found items: named in the title or question first, then the official summary, then only a subject term;
// within that, the most focused bills (fewest subject terms), then the newest. Big bills fold away unless named for it.
// A verbatim piece of the source text around the first match: about five words either side, the match in bold.
function snippetIn(text, st) {
  if (!text || !st.length) return '';
  const toks = [...String(text).matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ at: m.index, end: m.index + m[0].length, s: stem(tokensOf(m[0]).join('')) }));
  for (let i = 0; i + st.length <= toks.length; i++) {
    if (st.length === 1 ? !wordHit([toks[i].s], st[0]) : !st.every((x, k) => toks[i + k].s === x)) continue;
    const j = i + st.length - 1;
    const a = Math.max(0, i - 5);
    const z = Math.min(toks.length - 1, j + 6);
    return (a > 0 ? '…' : '') + esc(text.slice(toks[a].at, toks[i].at)) + '<strong>' + esc(text.slice(toks[i].at, toks[j].end)) + '</strong>'
      + esc(text.slice(toks[j].end, toks[z].end)) + (z < toks.length - 1 ? '…' : '');
  }
  return '';
}
// Why a direct hit matched, unless the title on screen already shows it: title, then summary, then a subject term.
function whyHTML(d, st) {
  if (d.title.length <= 90 && snippetIn(d.title, st)) return '';
  for (const t of [...d.src.titles, ...d.src.summaries]) { const s = snippetIn(t, st); if (s) return `<span class="t14 blk snip">${s}</span>`; }
  const sub = d.src.subjects.find((x) => phraseIn(fieldOf(x), st));
  return sub ? `<span class="t14 blk snip">Official subject: <strong>${esc(sub)}</strong></span>` : '';
}
// Several typed words that appear only apart (not as the phrase) fold away too.
function foundList(docs, rank, what, apart = () => false, why = () => '') {
  const order = (a, b) => rank(a) - rank(b) || a.nsub - b.nsub || b.head.date.localeCompare(a.head.date);
  const loose = docs.filter(apart).sort(order);
  const rest = docs.filter((d) => !apart(d));
  const main = rest.filter((d) => !d.big || rank(d) === 0).sort(order);
  const big = rest.filter((d) => d.big && rank(d) !== 0).sort(order);
  // One row per bill; each chamber's vote is its own link, opening that vote.
  const row = (d, withWhy) => {
    const link = (v) => {
      const label = v._c.label === 'Final vote' || v._c.label === d.title ? '' : esc(v._c.label) + ', ';
      return `<li><button type="button" data-act="open-bill" data-v="${esc(v.id)}" data-i="${esc(v.issue)}"><span>${v.chamber === 'senate' ? 'Senate' : 'House'}${v.bill ? ', ' + esc(billLabel(v.bill)) : ''}: ${label}${esc(outcome(v))}, ${esc(fmtDate(v.date))}</span></button></li>`;
    };
    return `<li class="hit"><b>${esc(d.title)}</b>${withWhy ? why(d) : ''}<span class="t14 blk">${esc(alias(d.issue))}</span>
      <ul class="cv">${['house', 'senate'].filter((ch) => d.heads[ch]).map((ch) => link(d.heads[ch])).join('')}</ul></li>`;
  };
  return `${main.length ? `<ul class="rows found">${main.slice(0, 20).map((d) => row(d, true)).join('')}</ul>` : ''}
    ${main.length > 20 ? `<p class="t14">Showing 20: ${what} first, then the most focused. Add a word to narrow it.</p>` : ''}
    ${big.length ? `<details class="fold small bigbills"><summary>Big bills that also touch this (${big.length})</summary>
      <p class="t14">Spending, budget and defense bills cover hundreds of subjects, this among them.</p><ul class="rows found">${big.map((d) => row(d, true)).join('')}</ul></details>` : ''}
    ${loose.length ? `<details class="fold small apart"><summary>${loose.every((d) => d.bill) ? 'Bills' : loose.some((d) => d.bill) ? 'Bills and votes' : 'Votes'} that use these words, but not together (${loose.length})</summary><ul class="rows found">${loose.map((d) => row(d, false)).join('')}</ul></details>` : ''}`;
}
function searchResultsHTML() {
  const q = S.issueQuery.trim();
  const { words, stems, related } = queryParts(q);
  if (!words.length) return '';
  if (S.searchFailed) return '<p class="t14">Could not load the votes to search. Check your connection and reload.</p>';
  if (!S.searchIndex) { ensureSearch(); return '<p class="t14">Searching the votes.</p>'; }
  const fields = (d) => [d.name, d.summ, d.subj];
  const hasWord = (d, s) => fields(d).some((f) => wordHit(f.stems, s));
  // The person's own words first: every word somewhere in the vote question, title, summary or subject terms.
  const found = S.searchIndex.filter((d) => stems.every((s) => hasWord(d, s)));
  const rankOwn = (d) => (phraseIn(d.name, stems) ? 0 : phraseIn(d.summ, stems) ? 1 : phraseIn(d.subj, stems) ? 2 : 3);
  // Related subjects only add bills, apart from the direct matches, and never count as a match for what was typed.
  const seen = new Set(found);
  const rel = related.map((r) => {
    const docs = S.searchIndex.filter((d) => !seen.has(d) && fields(d).some((f) => f.seq.includes(' ' + r.stems.join(' ') + ' ')));
    const rank = (d) => (phraseIn(d.name, r.stems) ? 0 : phraseIn(d.summ, r.stems) ? 1 : 2);
    return { ...r, docs, rank };
  }).filter((r) => r.docs.length);
  const relHTML = rel.map((r) => `<section class="related"><p class="t20">Related subject: ${esc(r.as[0].toUpperCase() + r.as.slice(1))} (${countOf(r.docs).text})</p>
      <p class="t14">The official records use "${esc(r.as)}". These bills are about that, and may not mention ${esc(quoted(r.said))}.</p>
      ${foundList(r.docs, r.rank, 'bills named for it', undefined, (d) => whyHTML(d, r.stems))}</section>`).join('');
  const searched = 'we searched bill titles, summaries and official subject terms, and the questions of votes with no bill; amendment descriptions are not searched yet';
  if (found.length) {
    const apart = (d) => stems.length > 1 && rankOwn(d) === 3;
    const named = found.filter((d) => rankOwn(d) <= 1);
    const tagged = found.filter((d) => rankOwn(d) === 2).length;
    // Count bills, not rows: a row can hold a House bill and its Senate companion.
    const { nb, nv } = countOf(named);
    const noun = !nv ? plural(nb, 'bill with recorded votes matches', 'bills with recorded votes match')
      : !nb ? plural(nv, 'roll-call vote matches', 'roll-call votes match') : `${plural(nb, 'bill', 'bills')} and ${plural(nv, 'roll-call vote', 'roll-call votes')} match`;
    const issues = [...new Set(named.map((d) => d.issue))];
    const one = issues.length === 1 && S.issues.find((x) => x.name === issues[0]);
    const tagLine = !tagged ? '' : `<p class="t14">${plural(tagged, named.length ? 'more result matches' : 'result matches', named.length ? 'more results match' : 'results match')} "${esc(q)}" only through official subject terms.</p>`;
    return `<p class="t20">${named.length ? `${noun} "${esc(q)}" in a title, question or summary.` : `No title, question or summary matches "${esc(q)}".`}</p>${tagLine}
      ${foundList(found, rankOwn, 'those that name it', apart, (d) => whyHTML(d, stems))}
      <p class="t14">${one ? `${named.length > 1 ? 'All filed' : 'Filed'} under <button type="button" class="link" data-act="pick-issue" data-i="${esc(one.name)}">${esc(alias(one.name))}</button>, an issue with ${one.count} votes in all. ` : ''}We searched bill titles, summaries and official subject terms, and the questions of votes with no bill. Amendment descriptions are not searched yet.</p>
      ${relHTML}`;
  }
  if (!rel.length && S.issues.some((x) => (alias(x.name) + ' ' + x.name).toLowerCase().includes(q.toLowerCase()))) return '';
  // Some words matched and some did not: say which, how many bills, and the issue with the largest share of them.
  const matched = words.filter((w, i) => S.searchIndex.some((d) => hasWord(d, stems[i])));
  if (matched.length && matched.length < words.length) {
    const ms = matched.map(stem);
    const docs = S.searchIndex.filter((d) => ms.some((s) => hasWord(d, s)));
    const by = new Map();
    for (const d of docs) by.set(d.issue, (by.get(d.issue) || 0) + 1);
    const [name, n] = [...by.entries()].sort((a, b) => b[1] - a[1])[0];
    const iss = S.issues.find((x) => x.name === name);
    const c = countOf(docs);
    // Grouped results are counted as results here; the headline count above is of bills and votes.
    return `<div class="empty"><p class="t20">No bill or vote matches all of "${esc(q)}".</p>
        <p>Only ${esc(quoted(matched))} matched, in ${c.text}${c.nb + c.nv !== docs.length ? ` (${plural(docs.length, 'result', 'results')})` : ''}. The largest group, ${n} of ${plural(docs.length, 'result', 'results')}, is filed under ${esc(alias(name))}, an issue with ${iss ? iss.count : n} votes in all.</p></div>
      <ul class="rows"><li><button type="button" data-act="pick-issue" data-i="${esc(name)}"><span>${esc(alias(name))}</span><span class="t14">${iss ? iss.count : n} votes</span></button></li></ul>
      ${relHTML}`;
  }
  if (rel.length) return `<div class="empty"><p class="t20">No bill title or summary we searched uses ${tokensOf(q).length > 1 ? '' : 'the word '}"${esc(q)}".</p><p class="t14">${searched[0].toUpperCase() + searched.slice(1)}.</p></div>${relHTML}`;
  // A word miss is not proof Congress never voted on the topic, so say what was searched, not what happened.
  return `<div class="empty"><p class="t20">Nothing we searched matched "${esc(q)}" (${searched}).</p>
      <p>Congress may have voted on it under other words. Try a broader word, or pick an issue below.</p></div>
    <p>Try another word, or pick from the issues below.</p>`;
}

// ---------- members, issues, news and how pages ----------
const siteOf = (m) => m.url || m.contactForm;
// One member's whole record as a ballot line: yes on the left, no on the right, in the same ink; missed votes
// are an empty oval, stated plainly and never in the signal color.
function recordHTML(m) {
  const R = S.summary;
  const r = R && R.record && R.record[m.chamber] && R.record[m.chamber][m.id];
  if (!R) return S.summaryTried ? '' : '<div class="rec sk" aria-hidden="true"></div>';
  if (!r || !r.of) return '';
  const ch = m.chamber === 'senate' ? 'Senate' : 'House';
  const parts = [['ry', r.y, 'yes'], ['rn', r.n, 'no'], ['rp', r.p, 'present'], ['rm', r.m, 'missed']].filter(([, n, w]) => n || w === 'yes' || w === 'no');
  let latest = '';
  const L = R.latest && R.latest[m.chamber];
  const i = L ? L.members.indexOf(m.id) : -1;
  const pos = i > -1 ? L.vote.pos[i] : '.';
  if (pos !== '.') {
    const marks = pos === '-' ? '' : `<span class="compact p${pos}"><span class="ovals" aria-hidden="true"><i class="ov y"></i><i class="ov n"></i></span></span>`;
    latest = `<p class="t14 latest"><span>Newest ${ch} roll call, ${esc(fmtDate(L.vote.date))}:</span> <span class="lv">${marks}<b>${esc(posPast[pos])}</b>. <a href="${recordUrl(L.vote)}" target="_blank" rel="noopener">Record</a></span></p>`;
  }
  // The bar is drawn to scale and nothing else: a small count is a sliver. The numbers sit under it.
  const choice = (R.rolls && R.rolls[m.chamber] && R.rolls[m.chamber].choice) || 0;
  return `<div class="rec">
      <p class="recbar" aria-hidden="true">${parts.filter(([, n]) => n).map(([c, n]) => `<i class="${c}" style="flex:${n} 0 0"></i>`).join('')}</p>
      <p class="recnums">${parts.map(([c, n, w]) => `<span><i class="${c}" aria-hidden="true"></i><b>${n}</b> ${w}</span>`).join('')}</p>
      <p class="t14">Of ${r.of} yes-or-no ${ch} roll calls ${congressWords()} that ${esc(m.last)} was in office for, through ${esc(fmtDate(R.through[m.chamber]))}.${choice ? ` ${choice === 1 ? 'One vote' : choice + ' votes'} to elect a candidate ${choice === 1 ? 'is' : 'are'} not counted.` : ''}</p>
      ${latest}
    </div>`;
}
// "in the 119th Congress", or both when two are in the data during the January turnover.
function congressWords() {
  const c = (S.summary && S.summary.congresses) || (S.meta && S.meta.congresses) || [];
  return c.length ? `in the ${c.map(ordinal).join(' and ')} ${c.length > 1 ? 'Congresses' : 'Congress'}` : 'on record here';
}
function membersHTML() {
  const { s, d } = S.view;
  if (!s) return `<h1 class="h1">Members</h1><p>Find your senators and House member with your ZIP code, or tap a state on the map.</p>
    <p><a class="btn fill" href="${hashFor({ p: null, i: null, t: null })}" data-act="tab" data-p="">Go to the map</a></p>`;
  const own = isOwnView();
  const rep = repOf(s, d);
  const house = rep ? [rep] : houseOf(s);
  const row = (m) => {
    const where = m.chamber === 'senate' ? 'Senate' : 'House' + (houseOf(s).length > 1 ? (m.district === 0 ? ', at-large' : ', District ' + m.district) : '');
    const pick = !rep && m.chamber === 'house' && houseOf(s).length > 1;
    const body = `<span><b>${esc(fullName(m))}</b><span class="t14 blk">${esc(PARTY[m.party] || m.party)}, ${esc(where)}</span></span>`;
    if (pick) return `<li><button type="button" data-act="view-district" data-d="${m.district}">${body}</button></li>`;
    return `<li class="mrow">${body}${recordHTML(m)}<span class="t14 blk contact">${m.phone ? `<a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>` : ''}${siteOf(m) ? `<a href="${esc(siteOf(m))}" target="_blank" rel="noopener">${esc(hostOf(siteOf(m)))}</a>` : ''}</span></li>`;
  };
  return `<div class="pagehead"><h1 class="h1">${own ? 'My members' : 'Members for ' + esc(STATES[s])}</h1>
    <p>${esc(placeName(s, d))}${!own && !viewingShared() ? ` <button type="button" class="link" data-act="claim-loc">I live here</button>` : ''}</p>
    <p class="t14">Each bar is every yes-or-no roll call a member was in office for ${congressWords()}, drawn to scale. Yes is solid, no is hatched, in the same ink. Members miss votes for many reasons, including illness and family.</p>${railHTML().replace(/<p class="lbl">(Your members|Members shown)<\/p><ul>.*?<\/ul>/s, '')}</div>
    ${senatorsOf(s).length ? `<h2 class="t20">Senate</h2><ul class="rows">${senatorsOf(s).map(row).join('')}</ul>` : `<p class="t14">${esc(STATES[s])} has no senators.</p>`}
    <h2 class="t20">House</h2>
    ${!rep && house.length > 1 ? `<p class="t14">${house.length} districts. Tap one to see that member's votes with your senators'.</p>` : ''}
    <ul class="rows">${house.map(row).join('')}</ul>
    <button type="button" class="btn fill" data-act="tab" data-p="issues">See how they voted, by issue</button>`;
}
function railHTML() {
  const mine = S.view.s ? myMembers() : [];
  const vals = Object.values(S.takes);
  const a = vals.filter((v) => v === 'a').length;
  const d = vals.filter((v) => v === 'd').length;
  return `<div class="rail">
    ${mine.length ? `<p class="lbl">${isOwnView() ? 'Your members' : 'Members shown'}</p><ul>${mine.map((m) => `<li>${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></li>`).join('')}</ul>` : ''}
    <p class="lbl">Your marks, saved on this device</p>
    ${a + d ? `<p class="marks"><span><i class="k3"></i><b>${a}</b> agree</span><span><i class="k3"></i><b>${d}</b> disagree</span></p>` : '<p class="t14">None yet. Open an issue and fill in an oval under a vote.</p>'}
  </div>`;
}
function issuesPageHTML() {
  return `<div class="pagehead"><h1 class="h1">What do you care about?</h1>${railHTML()}</div>
    <p>Use your own words. We match them to what Congress voted on.</p>
    ${S.view.s ? `<p class="t14">Showing votes for ${esc(myMembers().map(fullName).join(', ') || STATES[S.view.s])}.</p>` : ''}
    ${issuesBlock(false, true)}`;
}
const NEWSLETTER_URL = 'https://onthestand.substack.com';
// Substack's CDN keeps serving an old /embed after a logo or color change; bump v to get the current one.
let newsletterRequest;
function loadNewsletter(list) {
  newsletterRequest ??= fetch(CONVEX_SITE_URL + '/posts')
    .then(r => {
      if (!r.ok) throw new Error('Newsletter unavailable');
      return r.json();
    })
    .then(({ posts }) => posts.filter(p => p?.url?.startsWith(NEWSLETTER_URL + '/')).map(p => `<li class="mcard">
      <h3>${esc(p.title)}</h3>
      <time class="t14" datetime="${esc(p.date)}">${esc(fmtDate(p.date.slice(0, 10)))}</time>
      ${p.subtitle ? `<p>${esc(p.subtitle)}</p>` : ''}
      <p class="after"><a href="${esc(p.url)}" target="_blank" rel="noopener">Read on Substack</a></p>
    </li>`).join(''))
    .catch(() => { newsletterRequest = null; return ''; });
  newsletterRequest.then(html => {
    if (!list.isConnected || !html) return;
    list.innerHTML = html;
    list.hidden = false;
  });
}
function newsHTML() {
  const topics = new Map();
  for (const [issue, list] of S.byIssue) for (const st of list) {
    const k = st.event.title;
    if (!topics.has(k)) topics.set(k, { title: k, issue, n: 0, last: '' });
    const t = topics.get(k);
    t.n++;
    const d = st.saidDate || st.event.date || '';
    if (d > t.last) t.last = d;
  }
  const said = [...topics.values()].sort((a, b) => b.last.localeCompare(a.last));
  return `<div class="pagehead"><h1 class="h1">In the news</h1>${railHTML()}</div>
    <p>Votes with no public record by name, and what members said between votes.</p>
    <ul class="rows">${S.events.map((e) => `<li class="news"><button type="button" data-act="pick-issue" data-i="${esc(e.key)}"><span><b>${esc(e.title)}</b><span class="t14 blk">${esc(fmtDate(e.date))}. ${e.list.length} statements, each with a source.</span></span></button></li>`).join('')}</ul>
    ${said.length ? `<h2 class="t20">Said between votes</h2><ul class="rows">${said.map((t) => `<li><button type="button" data-act="pick-between" data-i="${esc(t.issue)}"><span><b>${esc(t.title)}</b><span class="t14 blk">${t.n} ${t.n === 1 ? 'statement' : 'statements'}, newest ${esc(fmtDate(t.last))}. Under ${esc(alias(t.issue))}.</span></span></button></li>`).join('')}</ul>` : ''}
    <section class="newsletter" aria-labelledby="newsletter-title">
      <h2 class="t20" id="newsletter-title">From the newsletter</h2>
      <p>Longer reads on what Congress did and what members would not say. Free, by email.</p>
      <ul id="newsletter-posts" hidden></ul>
      <p class="after"><a href="${NEWSLETTER_URL}/archive">All posts</a></p>
      <iframe src="${NEWSLETTER_URL}/embed?v=2" width="480" height="320" title="Subscribe to On the Stand" loading="lazy"></iframe>
    </section>`;
}
const howStmts = () => `So far we have statements on ${S.byVote.size} roll-call votes, plus ${[...S.byIssue.values()].reduce((a, l) => a + l.length, 0)} said between votes.`;
function howHTML() {
  // The Searches part explains a map that only shows once there is search data.
  const how = $('#how-tpl').innerHTML.replace(/<!-- searches -->[\s\S]*?<!-- \/searches -->/, S.interest ? '$&' : '');
  return `<h1 class="h1">How this works</h1><div class="how">${how}</div>`;
}

// ---------- state 3: your members' record ----------
async function renderResults() {
  const el = $('#app');
  const i = S.view.i;
  if (i.startsWith('x:')) {
    const ev = S.events.find((e) => e.key === i);
    el.innerHTML = ev ? renderEvent(ev) : `<p>That topic is not in our data. <button type="button" class="link" data-act="edit-issue">Pick another issue</button></p>`;
    updateLock();
    toAnchor();
    return;
  }
  if (!S.issues.some((x) => x.name === i)) { el.innerHTML = `<p>"${esc(i)}" is not an issue in our data. <button type="button" class="link" data-act="edit-issue">Pick another issue</button></p>`; return; }
  const mine = myMembers();
  const need = S.view.mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const sharedVotes = parseTakes(S.view.t).map(([k]) => k.split('~')[0]).filter((id) => /^[sh]\d/.test(id));
  for (const id of sharedVotes) { const ch = id.startsWith('s') ? 'senate' : 'house'; if (!need.includes(ch)) need.push(ch); }
  if (need.some((ch) => !S.votes[ch]) || !S.bills) {
    el.innerHTML = shellHTML('record');
    try { await Promise.all([...need.map(loadChamber), loadBills()]); } catch (e) {
      el.innerHTML = `<p>Could not load the vote data (${esc(e.message)}). Check your connection and reload the page.</p>`;
      return;
    }
    if (S.view.i !== i) return; // the person moved on while loading
  }
  const chambers = S.view.mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  el.innerHTML = renderIssue(i, chambers);
  markCuts();
  updateLock();
  fillCards();
  if (S.pendingJump) { const id = S.pendingJump; S.pendingJump = null; jumpTo(id); }
  else if (S.view.at && S.atDone !== location.hash) { S.atDone = location.hash; jumpTo(S.view.at); }
  toAnchor();
  if (S.openBetween) { S.openBetween = false; const d = $('details.between'); if (d) { d.open = true; scrollToEl(d); } }
}

function memberTable(mine, votes) {
  const rows = mine.map((m) => {
    const cv = votes.filter((v) => v.chamber === m.chamber && !isChoice(v));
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
    const cv = votes.filter((v) => v.chamber === m.chamber && !isChoice(v) && posOf(v, m.id) !== '.');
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
      <p class="crumb"><button type="button" class="link" data-act="edit-issue">All issues</button>${mode === 'mine' && mine.length ? '<span class="names">' + esc(mine.map((m) => m.last).join(', ')) + '</span>' : ''}</p>
      <h1 class="h1" id="res-h">${esc(alias(issue))}${mode === 'all' ? ': everyone' : ''}</h1>
      <p class="t14">${groups.length} ${groups.length === 1 ? kind.replace(/s$/, '') : kind}, ${votes.length} ${votes.length === 1 ? 'vote' : 'votes'}. Newest ${esc(fmtDate(newest))}.${mode === 'mine' ? esc(place) : ''}${alias(issue) !== issue ? ` Congress.gov policy area: ${esc(issue)}.` : ''}</p>
      ${shared && mode === 'mine' ? `<p class="t14">${sharedWord()}: ${esc(mine.map(fullName).join(', '))}.${mineSaved ? ` <button type="button" class="link" data-act="use-mine">Show my own members</button>` : ''}</p>` : ''}
      ${mode === 'mine' ? askGate(mine) : ''}
      ${mode === 'mine' && standable(issue, mine) ? `<p><button type="button" class="link jumplink" data-act="to-anchor" data-a="onrecord">Ask ${mine.filter((m) => canAsk(m.id)).length > 1 ? 'them' : esc(shortName(mine.find((m) => canAsk(m.id))))} where they stand on ${esc(issueWords(issue))}</button></p>` : ''}
      ${mode === 'mine' && needsDistrict() ? `<p class="t14">Showing your senators. <button type="button" class="link" data-act="add-district">Add your district</button> to include your House member.</p>` : ''}
      ${mode === 'mine' && mine.length ? `${missedLine(mine, votes)}<details class="fold" data-key="totals"><summary>Totals</summary>${memberTable(mine, votes)}</details>` : ''}
      <p class="t14">Statements found for ${withStmt} of ${votes.length} ${votes.length === 1 ? 'vote' : 'votes'}. <button type="button" class="link" data-act="how">How this works</button></p>
      ${mode === 'mine' && mine.length ? '<ul class="key"><li><i class="k1"></i><span class="kl">A filled oval is how they voted.</span><span class="ks">Their vote</span></li><li><i class="k2"></i><span class="kl">Empty ovals ringed in amber: they missed the vote.</span><span class="ks">Missed</span></li><li><i class="k3"></i><span class="kl">A scribbled oval is your own take.</span><span class="ks">Your take</span></li></ul>' : ''}
    </div>
    ${!votes.length ? '<p>No votes on this issue in the chambers shown.</p>' : ''}
    <div class="bills">${shown.map((g) => billCard(g, mine, mode)).join('')}</div>
    ${live.length > S.shown ? `<p class="after rule"><button type="button" class="link" data-act="more-bills">${live.length - S.shown} more ${live.length - S.shown === 1 ? kind.replace(/s$/, '') : kind}</button></p>` : ''}
    ${dead.length ? `<details class="fold before rule" data-key="before"><summary>${dead.length} ${dead.length === 1 ? kind.replace(/s$/, '') : kind} your members could not vote on</summary>
      <p class="t14">They were not in office yet, or the vote was not open to them.</p><div class="before-body" data-g="${esc(dead.map((g) => g.key).join('|'))}"></div></details>` : ''}
    ${mode === 'mine' ? betweenHTML(between, mine) : ''}
    ${mode === 'mine' ? standHTML(issue, mine) : ''}
    <p class="after rule">${mode === 'mine'
      ? `<button type="button" class="link" data-act="mode" data-m="all">See how everyone voted on ${esc(alias(issue))}</button>`
      : (S.view.s ? `<button type="button" class="link" data-act="mode" data-m="mine">Back to ${shared ? 'the members in this link' : 'your members'}</button>` : `<button type="button" class="link" data-act="edit-where">See your own members</button>`)}</p>`;
}

// An issue in everyday words, inside a sentence: "where do you stand on budget, taxes and spending?"
const issueWords = (i) => { const a = alias(i); return /^(Congress|Native)/.test(a) ? a : a[0].toLowerCase() + a.slice(1); };
const standable = (issue, mine) => !LATER_ISSUES.has(issue) && mine.some((m) => canAsk(m.id));
// Not about one vote: ask your own members where they stand on the whole issue, so it is on the record.
function standHTML(issue, mine) {
  if (!standable(issue, mine)) return '';
  const own = mine.filter((m) => canAsk(m.id));
  const e = 'i:' + slug(issue);
  return `<section class="onrecord" id="onrecord" tabindex="-1"><h2 class="t20">Get them on the record</h2>
    <p>Not about one vote? Ask ${own.length > 1 ? 'your members' : esc(shortName(own[0]))} where they stand on ${esc(issueWords(issue))}. You add a line in your own words and send it yourself.</p>
    ${own.map((m) => `<div class="askrow"><p class="who">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></p>${askAction(e, m, 'stand', 'Ask ' + shortName(m) + ' where they stand')}</div>`).join('')}
  </section>`;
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
  const cards = (l, own) => byPerson(l).map((g) => stmtCard(g, { react: own, topic: !oneTopic })).join('');
  const whose = viewingShared() ? 'the members in this link' : 'your members';
  return `<details class="fold between" data-key="between"><summary>Said between votes (${list.length})</summary>
    <p class="t14 intro">What members said about this issue outside a roll call${oneTopic ? `, all on ${esc(oneTopic)}` : ''}. ${ofMine.length ? `From ${whose} first, newest first.` : `None from ${whose} yet.`}</p>
    ${cards(ofMine, true)}
    ${others.length ? `<p class="subh">From other members (${others.length})</p>${cards(others, false)}` : ''}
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
  const open = S.ask && S.ask.e === v.id && S.ask.m === m.id;
  const btn = compact ? 'qbtn' : 'btn sm';
  const ids = `data-e="${esc(v.id)}" data-m="${esc(m.id)}"`;
  let act = '';
  if (isChoice(v)) {
    // No yes or no to agree with, so no take, card or message; the row says only whether they voted.
    const said = p === 'Y' || p === 'N' ? 'Voted for a candidate' : word;
    return `<div class="vote-row p${p === '-' ? 'X' : p === '.' ? 'O' : 'C'}${compact ? ' compact' : ''}" data-m="${esc(m.id)}" data-v="${esc(v.id)}">
    <p class="who">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></p>
    <p class="pos"><span class="word">${esc(said)}</span><span class="ovals" aria-hidden="true"><i class="ov y"></i><i class="ov n"></i></span></p>
  </div>`;
  }
  if (p === '-') {
    if (S.asked[k]) act = askedLine(k, m);
    else if (canAsk(m.id) && !open) act = `<div class="take"><button type="button" class="${btn}" data-act="ask" data-tone="missed" ${ids}>Ask about the missed vote</button></div>`;
  } else if (POS_WORD[p]) {
    // Anyone can agree or disagree and get a share card; only your own members get the message.
    act = `<div class="take two" role="group" aria-label="Your take on ${esc(fullName(m))}'s vote">
      <button type="button" class="${btn}" data-act="take" data-tone="agree" ${ids} aria-pressed="${cur === 'a'}">I agree</button>
      <button type="button" class="${btn}" data-act="take" data-tone="disagree" ${ids} aria-pressed="${cur === 'd'}">I disagree</button>
    </div>`;
    if (S.asked[k]) act += askedLine(k, m);
    if (cur && !open) act += `<p class="t14"><button type="button" class="link" data-act="take" data-tone="${cur === 'a' ? 'agree' : 'disagree'}" ${ids}>${canAsk(m.id) && !S.asked[k] ? 'Your message and share card' : 'Your share card'}</button></p>`;
    // Not sure yet, or just want it on the record: a question with no take attached.
    else if (!cur && !open && !S.asked[k] && canAsk(m.id)) act += `<p><button type="button" class="link askwhy" data-act="ask" data-tone="why" ${ids}>Just ask why, no take</button></p>`;
  }
  return `<div class="vote-row p${p === '-' ? 'X' : p === '.' ? 'O' : p}${compact ? ' compact' : ''}" data-m="${esc(m.id)}" data-v="${esc(v.id)}">
    <p class="who">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></p>
    <p class="pos"><span class="word">${esc(word)}</span><span class="ovals" aria-hidden="true"><i class="ov y"></i><i class="ov n"></i></span></p>
    ${act}
    ${open ? askPanelHTML() : ''}
    ${canAsk(m.id) && !S.asked[k] ? tallySlot(v.id, m) : ''}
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
  return `${byPerson(own).map((g) => stmtCard(g, { react: true })).join('')}
    ${others.length ? `<details class="fold" data-key="said:${esc(v.id)}"><summary>${own.length ? 'What others said' : 'What members said'} (${others.length})</summary>
      ${byPerson(others).map((g) => stmtCard(g, { note: rank(g[0]) === 0 ? 'Voted against most of their party here' : '' })).join('')}</details>` : ''}`;
}

const shareBtn = (v) => `<button type="button" class="link sharelink" data-act="share-vote" data-v="${esc(v.id)}" aria-label="Share this vote">${svg(SHARE_ICON, 15)}Share</button>`;
// Every vote is a reason to follow along, so each one offers the newsletter (Shakur, 2026-12-13).
const subLink = `<a class="sublink" href="${NEWSLETTER_URL}/subscribe" target="_blank" rel="noopener" aria-label="Subscribe to the On the Stand newsletter">Subscribe</a>`;
// withId: the line is the vote's only place on the page (a bill your members could not vote on), so links can land on it.
function resultLine(v, withId) {
  const ch = v.chamber === 'senate' ? 'Senate' : 'House';
  return `<p class="t14 result"${withId === true ? ` id="vote-${esc(v.id)}"` : ''}><span>${ch}: ${esc(outcome(v))} on ${esc(fmtDate(v.date))}.</span> <a href="${recordUrl(v)}" target="_blank" rel="noopener">Record</a>${shareBtn(v)}${subLink}</p>`;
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
  const choice = isChoice(v);
  if (mode === 'mine') body = who.map((m) => voteRow(v, m, !isHead)).join('');
  else body = choice ? '' : isHead ? tallyHTML(v, mine) : tallyLine(v);
  return `<div class="vote${isHead ? ' head' : ' sub'}" id="vote-${esc(v.id)}">
    ${plain ? '' : `<p class="lbl">${esc(c.label)}${v.bill && !isHead ? `, ${esc(billLabelV(v))}` : ''}</p>`}
    ${resultLine(v)}
    ${showExplain ? `<p class="t14">${esc(c.explain)}</p>` : ''}
    ${purpose ? `<p class="t14">${esc(purpose)}</p>` : ''}
    ${choice ? choiceNote(v) : ''}
    ${body}
    ${mode === 'mine' && isHead && !choice ? `<details class="fold small" data-key="tally:${esc(v.id)}"><summary>Totals by party</summary>${tallyHTML(v, [])}</details>` : ''}
    ${statementsFor(v, mine)}
  </div>`;
}

// The first whole sentence of the CRS summary, with the link to the rest.
function crsHTML(g) {
  const b = g.bv && billInfo(bkey(g.bv));
  const label = g.bill && !isNomBill(g.vs[0]) ? billLabelV(g.bv) : '';
  let sum = '';
  if (b && b.summary && g.tier === 0 && !g.bv.filedIssue) {
    sum = b.summary.trim();
    // CRS summaries often open by repeating the title; drop it so the line starts with what the bill does.
    for (const t of [b.title, b.shortTitle]) if (t && sum.startsWith(t)) { sum = sum.slice(t.length).trim(); break; }
    // Some open with a variant of the title and no period ("... Compliance Act This bill prohibits ...").
    const lead = /^[^.!?]{1,200}?\s+(?=This (bill|act|joint resolution|concurrent resolution|resolution)\b)/.exec(sum);
    if (lead) sum = sum.slice(lead[0].length);
    sum = firstSentence(sum);
  }
  if (!sum) return label ? `<p class="t14 billlink">${b && b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(label)} on Congress.gov</a>` : esc(label)}</p>` : '';
  const open = S.sumOpen.has(g.key);
  return `<p class="sum${open ? ' open' : ''}" id="sum-${esc(slug(g.key))}">${esc(sum)}</p>
    <p class="summore"><button type="button" class="link" data-act="sum-more" data-g="${esc(g.key)}" aria-expanded="${open}" aria-controls="sum-${esc(slug(g.key))}">${open ? 'Less' : 'More'}</button></p>
    <p class="t14 crs">Congressional Research Service summary${b.summaryDate ? `, ${esc(fmtDate(b.summaryDate))}` : ''}. ${b.url ? `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(label)} on Congress.gov</a>` : esc(label)}</p>`;
}
function vehicleNote(g) {
  const v = g.vs[0];
  const o = ovFor(v);
  const filed = v.filedIssue ?? v.issue;
  if (!o || (!v.filedIssue && filed === S.view.i)) return '';
  return `<p class="t14 vehicle">${o.why ? esc(o.why) + ' ' : ''}Congress.gov files it under &ldquo;${esc(filed)}&rdquo;.${o.source ? ` <a href="${esc(o.source)}" target="_blank" rel="noopener">Source</a>` : ''}</p>`;
}
function shareLinkFor(ids) {
  const set = new Set(ids);
  return Object.keys(S.takes).some((k) => set.has(k.split('~')[0]) && !choiceId(k.split('~')[0])) ? '<p class="t14"><button type="button" class="link" data-act="open-share">Share my take</button></p>' : '';
}

function billCard(g, mine, mode) {
  const chambers = mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const heads = chambers.map((ch) => g.head[ch]).filter(Boolean);
  // Any vote with a statement sits up front, so what they said is next to the vote it is about.
  const front = new Set(heads.map((v) => v.id));
  for (const v of g.vs) if (S.byVote.has(v.id) && chambers.includes(v.chamber)) front.add(v.id);
  const frontVotes = g.vs.filter((v) => front.has(v.id)).sort(byImportance);
  const rest = g.vs.filter((v) => !front.has(v.id) && chambers.includes(v.chamber)).sort(byImportance);
  // Ask the chamber's own votes: a corrected vote on this bill can sit on another card.
  const noVote = mode === 'mine' ? chambers.filter((ch) => !g.head[ch] && !S.votes[ch].votes.some((v) => v.bill && bkey(v) === bkey(g.vs[0]))) : [];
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
  const choice = isChoice(v);
  const who = mine.filter((m) => m.chamber === v.chamber && SHORT_POS[posOf(v, m.id)]);
  const short = (p) => (choice && (p === 'Y' || p === 'N') ? 'voted' : SHORT_POS[p]);
  const words = mode === 'mine' ? who.map((m) => `${esc(m.last)} ${short(posOf(v, m.id))}`).join(', ') : '';
  return `<details class="vrow" id="vote-${esc(v.id)}" data-key="v:${esc(v.id)}"><summary><span><b>${esc(c.label)}</b> <span class="t14">${v.chamber === 'senate' ? 'Senate' : 'House'}, ${esc(outcome(v))}, ${esc(fmtDate(v.date))}</span>${words ? `<br>${words}` : ''}</span></summary>
    <div class="vote sub">
      ${c.explain ? `<p class="t14">${esc(c.explain)}</p>` : ''}
      ${purposeOf(v) ? `<p class="t14">${esc(purposeOf(v))}</p>` : ''}
      ${choice ? choiceNote(v) : `<p class="t14 result"><a href="${recordUrl(v)}" target="_blank" rel="noopener">Record</a>${shareBtn(v)}${subLink}</p>`}
      ${mode === 'mine' ? mine.filter((m) => m.chamber === v.chamber).map((m) => voteRow(v, m, true)).join('') : choice ? '' : tallyLine(v)}
    </div></details>`;
}
// Bills your members could not vote on: title and result lines only.
function fillBefore(det) {
  const body = det.querySelector('.before-body');
  if (!body || body.dataset.filled) return;
  const keys = new Set(body.dataset.g.split('|'));
  const chambers = [...new Set(myMembers().map((m) => m.chamber))];
  const groups = buildGroups(issueVotes(S.view.i, chambers).filter((v) => keys.has(groupKey(v))));
  body.innerHTML = groups.map((g) => `<div class="plainbill"><p><b>${esc(g.title)}</b></p>${chambers.map((ch) => g.head[ch]).filter(Boolean).map((v) => resultLine(v, true)).join('')}</div>`).join('');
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

// ---------- the story we lead with ----------
// Hand-checked facts for an event off the record, each from a source we opened (data/statements-notes.md).
const EVENT_FACTS = {
  'senate-democratic-leader-election-secret-ballot': {
    teaser: 'did your senators back Schumer?',
    head: 'Schumer won the secret vote for Senate Democratic leader, <em>38 to 12</em>. Where did your senators stand?',
    url: 'https://web.archive.org/web/20261201215552/https://www.washingtonpost.com/politics/interactive/2026/11/18/these-are-senate-democrats-backing-schumer-van-hollen-majority-leader/',
    outlet: 'The Washington Post',
    standLead: 'Senate Democrats chose Chuck Schumer as their leader on December 1, 2026.',
    candidates: ['S000148', 'V000128'],
    stand: 'Senator Schumer leading Senate Democrats',
    role: 'Senate Democratic leader',
  },
};
// The newest vote off the record, with where the caucus stood and, once we know where you live, your own senators.
// Whether any of your senators had a vote in the story on the home page.
const inFeature = () => { const ev = S.events[0]; return !!ev && myMembers().some((m) => m.chamber === 'senate' && eligibleFor(ev)(m)); };
function featureHTML() {
  const ev = S.events[0];
  if (!ev) return '';
  const f = EVENT_FACTS[ev.key.slice(2)] || {};
  const people = eventPeople(ev);
  const counts = {};
  for (const p of people.values()) counts[p.cat] = (counts[p.cat] || 0) + 1;
  // Three groups, not the page's ten: the two sides people named, and everyone who did not say (or we have not found).
  const sides = CATS.filter(([k]) => k === 'Schumer' || k === 'Van Hollen').filter(([k]) => counts[k]);
  const named = sides.reduce((a, [k]) => a + counts[k], 0);
  const rest = people.size - named;
  const located = S.view.s && !S.editingWhere;
  const sens = located ? myMembers().filter((m) => m.chamber === 'senate') : [];
  const rows = sens.map((m) => {
    const p = people.get(m.id);
    const c = p ? CAT[p.cat] : null;
    const label = c ? c.label : isOutgoing(ev, m) ? 'Outgoing, could not vote' : 'Not part of this vote';
    const cls = p && DODGE_CATS.has(p.cat) ? ' dodge' : p && p.cat === 'none' ? ' none' : '';
    return `<li><span class="who">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></span><span class="badge${cls}">${c ? `<span class="sw ${c.cls}" aria-hidden="true"></span>` : ''}${esc(label)}</span>${tallySlot(ev.key, m)}</li>`;
  }).join('');
  const askable = sens.some((m) => canAsk(m.id));
  return `<section class="feature" aria-labelledby="feat-h">
    <p class="kicker"><span class="livedot" aria-hidden="true"></span>In the news, ${esc(fmtDate(ev.date))}</p>
    <h2 class="fh" id="feat-h">${f.head || esc(ev.title)}</h2>
    <div class="bar" aria-hidden="true">${sides.map(([k, , cls]) => `<span class="${cls}" style="flex:${counts[k]}"></span>`).join('')}${rest ? `<span class="s4" style="flex:${rest}"></span>` : ''}</div>
    <ul class="fsides">${sides.map(([k, label, cls]) => `<li><span class="sw ${cls}"></span><b>${counts[k]}</b> ${esc(label[0].toLowerCase() + label.slice(1))}</li>`).join('')}${rest ? `<li><span class="sw s4"></span><b>${rest}</b> everyone else</li>` : ''}</ul>
    <p class="fnote">Of the ${people.size} who could vote, ${named} were on record backing a side, in their own words or in news reports. The other ${rest} were undecided, would not say, backed neither, did not vote, or we have not found what they said. Their voters can ask.</p>
    ${rows ? `<ul class="fmine" aria-label="Your senators">${rows}</ul>` : ''}
    <div class="two"><button type="button" class="btn fill" data-act="pick-issue" data-i="${esc(ev.key)}">${rows ? 'See what they said' : 'What each senator said'}</button><button type="button" class="btn" data-act="feature-ask" data-i="${esc(ev.key)}">${askable ? 'Ask your senators' : 'Ask yours'}</button></div>
    <p class="t14 src">Each senator's public statements, with sources. It was a secret ballot, so a pledge before the vote is not proof of how anyone voted.${f.url ? ` Result: <a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.outlet)}</a>.` : ''}</p>
  </section>`;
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
  const note = p.note ? `<div class="stmt pst"><p class="stmt-s">${esc(p.note.text)}</p><p class="src t14">Source: <a href="${esc(p.note.url)}" target="_blank" rel="noopener">${esc(p.note.outlet)}</a>, published ${esc(fmtDate(p.note.date))}</p></div>` : '';
  // A statement's own label shows only when it adds to the category ("Declined to say" is not repeated).
  const body = p.list.length || note
    ? note + p.list.map((st) => `<div class="stmt pst">${st.type !== 'said' && !c.label.startsWith(kindOf(st).word) ? `<p class="pk t14">${esc(kindOf(st).word)}</p>` : ''}${stmtBody(st)}</div>`).join('')
    : `<p class="t14">We have not found anything ${esc(who.m ? who.m.last : p.name)} said about this vote. That is not proof of silence; it is what we have collected so far.</p>`;
  const n = p.list.length + (p.note ? 1 : 0);
  const sameDay = n > 1 && new Set(p.list.map((st) => st.saidDate || st.source.date)).size === 1;
  const head = `<div class="mhead"><p class="who">${esc(who.name)} <span class="t14">${esc(who.tag)}</span></p><span class="badge ${cls}"><span class="sw ${c.cls}" aria-hidden="true"></span>${esc(c.label)}</span></div>
    ${n > 1 ? `<p class="t14">${n} reports${sameDay ? ', same day' : ''}</p>` : ''}`;
  let ask = '';
  const tone = opts.mine && who.m && eventAskTone(opts.ev, who.m);
  if (tone && canAsk(who.m.id)) {
    const short = shortName(who.m);
    ask = askAction(opts.ev.key, who.m, tone, { ballot: `Ask ${short} about this vote`, chose: `Ask ${short} why`, confirm: `Ask ${short} to confirm the vote`, abstain: `Ask ${short} about abstaining`, stand: `Ask ${short} where they stand` }[tone], tone === 'stand' ? 'btn' : 'btn fill');
  }
  const react = opts.mine && who.m && p.list.length ? stmtReact(p.list[0], who.m) : '';
  // The action sits under the name so it stays on the first screen; what they said follows.
  return `<div class="mcard pcard ${cls}">${head}${ask || (opts.ev && who.m ? tallySlot(opts.ev.key, who.m) : '')}${body}${react}</div>`;
}
// The question that fits what a person said: confirm a reported side, explain an abstention, or say how they voted.
// Candidates and people a source says did not take part are not asked.
function eventTone(p, m) {
  if (p.cat === 'abstained') return 'abstain';
  // Someone who said after the vote whom they supported is asked why; anyone else reported on a side, to confirm it.
  if (p.backed && p.cat === p.backed) return onRecord(p) ? 'chose' : 'confirm';
  return p.cat === 'notpart' ? null : 'ballot';
}
// The one rule for which question a member can be asked about an event, for the buttons and for shared links alike.
// A candidate is never asked. Someone in the vote gets the question that fits what they said; anyone who had no vote
// in it, or did not take part, can be asked where they stand when we have a plain question for that.
function eventAskTone(ev, m) {
  const f = EVENT_FACTS[ev.key.slice(2)] || {};
  if ((f.candidates || []).includes(m.id)) return null;
  const p = eventPeople(ev).get(m.id);
  const t = p && (p.list.length || p.note) ? eventTone(p, m) : p && eligibleFor(ev)(m) ? 'ballot' : null;
  return t || (f.stand ? 'stand' : null);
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
  // Members who had no vote in it can still be asked where they stand, when we have a plain question for that.
  const stand = (m) => (canAsk(m.id) && eventAskTone(ev, m) === 'stand' ? askAction(ev.key, m, 'stand', `Ask ${shortName(m)} where they stand`) : '');
  const plain = (m, text) => `<div class="evm"><p class="who">${esc(fullName(m))} <span class="t14">${esc(tag(m))}</span></p><p class="t14">${text}</p>${stand(m)}</div>`;

  // Everyone whose full card is already on the page above the full list, so the list does not repeat it.
  const above = new Set();
  const mineCard = (p) => { above.add(p); return personCard(p, { mine: true, ev }); };
  const mineHTML = mine.map((m) => {
    // A House member with statements on a Senate caucus vote is there as a senator-elect, who could vote.
    if (m.chamber === 'house' && people.has(m.id) && people.get(m.id).list.length) return mineCard(people.get(m.id));
    if (m.chamber === 'house') return plain(m, 'House members do not vote in this.');
    if (isOutgoing(ev, m)) { const o = evOv(ev); return plain(m, `Outgoing senator, so not part of this vote. ${esc(o.note || '')} <a href="${esc(o.source)}" target="_blank" rel="noopener">Source</a>`); }
    if (!eligible(m)) return plain(m, 'Not part of this vote. Only Senate Democrats and the independents who caucus with them chose this leader.');
    return mineCard(people.get(m.id));
  }).join('');

  // The incoming senator-elect for the reader's state voted in this even though they aren't a senator yet.
  const shownIds = new Set(mine.map((m) => m.id));
  const incoming = S.view.s ? [...people.values()].filter((p) => p.list.length && !shownIds.has(p.member) && (p.member
    ? (() => { const m = S.byId.get(p.member); return m && m.chamber === 'house' && m.state === S.view.s; })()
    : p.list.some((st) => st.state === S.view.s))) : [];
  const incomingHTML = incoming.length ? `<p class="subh">Incoming senator-elect for ${esc(STATES[S.view.s])}</p>${incoming.map(mineCard).join('')}` : '';

  const shownAbove = (p) => { const w = personName(p); return `<div class="evm above"><p class="who">${esc(w.name)} <span class="t14">${esc(w.tag)}</span></p><p class="t14">Shown above, with ${viewingShared() ? 'the members in this link' : 'your members'}.</p></div>`; };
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
      if (k === 'none') return `<section class="evsec"><h2 class="t20">${esc(label)} (${list.length})</h2><p class="t14">${notes.none}</p><ul class="silent">${list.map((p) => { const w = personName(p); return `<li>${esc(w.name)} <span class="t14">${esc(w.tag)}</span>${!above.has(p) && w.m ? tallySlot(ev.key, w.m) : ''}</li>`; }).join('')}</ul></section>`;
      return `<section class="evsec"><h2 class="t20">${esc(label)} (${list.length})</h2>${notes[k] ? `<p class="t14">${esc(notes[k])}</p>` : ''}${list.map((p) => (above.has(p) ? shownAbove(p) : personCard(p, { ev }))).join('')}</section>`;
    }).join('');
  }
  return `${sharedTakeHTML()}
    <div class="pagehead">
      <p class="crumb"><button type="button" class="link" data-act="tab" data-p="news">In the news</button></p>
      <h1 class="h1" id="res-h">${esc(ev.title)}</h1>
      <p class="t14">${esc(fmtDate(ev.date))}. Secret ballot, so there is no official record of who voted how. What each senator said publicly, with sources.</p>
    </div>
    ${mine.length ? `<p class="subh">${viewingShared() ? sharedWord() : 'Your members'}</p>${askGate(mine)}<div class="evmine" id="evmine" tabindex="-1">${mineHTML}${incomingHTML}</div>` : ''}
    ${sideTally(ev, people)}
    <p class="after rule">${mode === 'mine' ? '<button type="button" class="link" data-act="mode" data-m="all">See every senator in the caucus, with sources</button>' : `<button type="button" class="link" data-act="mode" data-m="mine">Back to ${viewingShared() ? 'the members in this link' : 'your members'}</button>`}</p>
    ${all}`;
}

// ---------- shared takes ----------
function parseTakes(t) {
  if (!t) return [];
  return t.split(',').map((x) => { const [e, b, v] = x.split('~'); return e && b && (['a', 'd', 'Y', 'N'].includes(v) || Q_RE.test(v)) ? [e + '~' + b, v] : null; }).filter(Boolean);
}
function sharedTakeHTML() {
  const list = takeSentences(parseTakes(S.view.t));
  if (!list.length) return '';
  const asks = list.filter((x) => x.ask);
  const head = asks.length === list.length ? 'Someone says they asked their member to go on the record' : 'A take someone shared with you';
  const link = (x) => (x.vote ? `<button type="button" class="link" data-act="jump" data-v="${esc(x.id)}">See this vote</button>` : x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">Source</a>` : '');
  return `<aside class="shared"><p class="subh">${head}</p><ul>${list.map((x) => `<li>${esc(x.text)} ${link(x)}</li>`).join('')}</ul>
    ${asks.length ? `<button type="button" class="btn fill sm" data-act="ask-yours" data-v="${esc(asks[0].id)}">Ask your own members</button>` : ''}
    <p class="t14">${asks.length ? 'Shared from their device: we do not know whether the office answered. ' : ''}Every vote is from the public record. <button type="button" class="link" data-act="clear-shared">Hide this</button></p></aside>`;
}
// What sharing an ask sends: the question as written here, who it went to and when, and a link that opens the same
// vote, issue or event for the person who gets it, so they can ask their own members.
function askShare(e, m, a) {
  const op = openerFor({ e, m: m.id, tone: a.tone });
  const v = isVoteId(e) ? voteById(e) : null;
  const i = v ? askIssue(v, a.i || S.view.i) : e.startsWith('x:') ? e : issueBySlug(e.slice(2));
  const t = e + '~' + m.id + '~q' + TONE_CODE[a.tone] + a.date.replace(/-/g, '');
  const url = location.origin + location.pathname + hashFor({ i, s: m.state, d: m.chamber === 'house' ? m.district : null, t, mode: 'mine', p: null, at: null });
  const after = a.tone === 'agree' ? 'Tell yours what you think too:' : 'Ask yours too:';
  const about = v ? phraseFor(v, true) : e.startsWith('x:') ? issueName(e) : i ? alias(i).toLowerCase() : '';
  return { title: 'On the Stand', text: `I ${a.tone === 'agree' ? 'thanked' : 'asked'} ${fullName(m)} (${tag(m)}) on ${fmtDate(a.date)}: "${op}" ${after}`,
    short: `I ${a.tone === 'agree' ? 'thanked' : 'asked'} ${fullName(m)} (${tag(m)})${about ? ' about ' + about : ''}. ${after}`, url };
}
// Share one vote: what it was, the result, and how the members on screen voted, with a link that opens that vote.
function voteShare(v) {
  const ch = v.chamber === 'senate' ? 'Senate' : 'House';
  const url = location.origin + location.pathname + hashFor({ i: S.view.i && !S.view.i.startsWith('x:') ? S.view.i : v.issue, at: v.id, t: null, p: null });
  if (isChoice(v)) return { title: 'On the Stand', text: `${groupTitle([v])}, ${ch}, ${fmtDate(v.date)}. ${outcome(v)}.`, url };
  const who = S.view.mode === 'all' ? [] : myMembers().filter((m) => m.chamber === v.chamber && posPast[posOf(v, m.id)]);
  const how = who.map((m) => `${fullName(m)} (${tag(m)}) ${posPast[posOf(v, m.id)]}`).join('; ');
  return { title: 'On the Stand', text: `On ${phraseFor(v, true)}, which ${outcomeOf(v).verb} ${v.yea} to ${v.nay} in the ${ch} on ${fmtDate(v.date)}${how ? ': ' + how : ''}. How did your members vote?`,
    short: `${ch} vote on ${phraseFor(v, true)}, ${fmtDate(v.date)}. How did your members vote?`, url };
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
  return Object.entries(S.takes).filter(([k]) => ids.has(k.split('~')[0]) && !choiceId(k.split('~')[0]));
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
  openSheet({ heading: 'Your take', note: 'The link at the end opens the same votes for whoever gets it. Nothing is sent to your members.', ...shareText() });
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
  if (a.e.startsWith('i:')) return `Where do you stand on ${issueWords(issueBySlug(a.e.slice(2)))}? I am your constituent, and I would like your answer on the record.`;
  if (a.e.startsWith('x:')) {
    const ev = S.events.find((e) => e.key === a.e);
    const when = longDate(ev.date);
    const f = EVENT_FACTS[ev.key.slice(2)] || {};
    if (tone === 'stand') return `${f.standLead ? f.standLead + ' ' : ''}Where do you stand on ${f.stand}? I would like your answer on the record.`;
    const race = f.role ? `for ${f.role}` : `in the ${ev.title.replace(/\s*\([^)]*\)\s*$/, '')}`;
    const p = eventPeople(ev).get(a.m) || { list: [], cat: 'none' };
    // Name the report first, so the office knows the asker has already read what is out there.
    const st = citedStatement(p, tone);
    const by = st && reportedBy(st);
    const secret = `The vote on ${when} was a secret ballot, so there is no official record of how you voted.`;
    if (tone === 'abstain') return `${by ? by + ' that you' : 'You'} abstained in the vote ${race} on ${when}. Why did you abstain? Please explain it on the record.`;
    if (tone === 'chose') return `${by} that after the vote on ${when}, you said you supported ${p.backed} ${race}. Thank you for saying where you stood. Why did you choose ${p.backed}?`;
    if (tone === 'confirm') {
      if (p.backed === 'Neither') return `${by} that you backed neither candidate ${race}. ${secret} How did you vote, and why?`;
      return `${by} that you backed ${p.backed} ${race}. ${secret} Did you vote for ${p.backed}? Please confirm it on the record.`;
    }
    const said = { declined: `declined to say how you voted ${race}`, wouldnt: `would not say whom you would back ${race}`, undecided: `had not said whom you would back ${race}` }[p.cat];
    const known = by && said ? `${by} that you ${said}.`
      : by ? `${by} what you said about the race ${race}, but not whom you backed.`
      : `I could not find anything you said publicly about the vote ${race}.`;
    return `${known} ${secret} How did you vote, and why?`;
  }
  const v = voteById(a.e);
  const what = phraseFor(v, true);
  const when = longDate(v.date);
  // Start from the official record, so the office knows the asker has already looked it up.
  const shows = `The official ${v.chamber === 'senate' ? 'Senate' : 'House'} roll call shows you`;
  if (tone === 'missed') return `${shows} did not vote on ${what} on ${when}. Why did you miss it?`;
  const w = { Y: 'yes', N: 'no', P: 'present' }[posOf(v, a.m)];
  const voted = `${shows} voted ${w} on ${what} on ${when}.`;
  if (tone === 'agree') return `${voted} Thank you for that vote.`;
  if (tone === 'why') return `${voted} Why did you vote ${w}? Please explain your vote on the record.`;
  return `${voted} I disagree with that vote. Why did you vote ${w}?`;
}
// The statement a draft names: the one that put them in their group.
// Said after the vote whom they voted for: already on the record, so the question is why, not whether.
const onRecord = (p) => p.backed && p.backed !== 'Neither' && p.list.some((st) => st.backed === p.backed && st.timing === 'after');
function citedStatement(p, tone) {
  const l = p.list;
  if (tone === 'chose') return l.find((st) => st.backed === p.backed && st.timing === 'after');
  if (tone === 'abstain') return l.find((st) => st.type === 'abstained');
  if (tone === 'confirm') return l.find((st) => st.backed === p.backed);
  if (p.cat === 'declined') return l.find((st) => st.type === 'declined' && (st.timing === 'after' || st.timing === 'day-of'));
  if (p.cat === 'wouldnt') return l.find((st) => st.type === 'declined');
  if (p.cat === 'undecided') return l.find((st) => st.type === 'undecided');
  return l[0];
}
// Who reported it, as the office would say it. Our outlet names carry notes for readers (an archive copy, the site
// that syndicated it, the outlet a whip count cites) that an office does not need.
function reportedBy(st) {
  const o = st.source.outlet;
  if (/^Office of /.test(o)) return 'Your office said';
  // A whip count is named as itself, not by the outlets it cites: its page is the link the draft attaches.
  return o.replace(/\s*\([^)]*\)$/, '').replace(/ whip count$/, '') + ' reported';
}
// A few ways to start their own line. Tapping one puts it in the box; the words that are theirs still have to follow.
const STARTERS = {
  why: ['This vote matters to me because', 'I want to understand your reasons because'],
  disagree: ['I disagree because', 'This vote hurts people like me because'],
  agree: ['This vote matters to me because', 'Please keep voting this way because'],
  missed: ['This vote mattered to me because', 'I want to know you will be there next time because'],
  ballot: ['Who leads Senate Democrats matters to me because', 'I am asking because'],
  confirm: ['Who leads Senate Democrats matters to me because', 'I am asking because'],
  chose: ['Who leads Senate Democrats matters to me because', 'I am asking because'],
  abstain: ['Who leads Senate Democrats matters to me because', 'I am asking because'],
  stand: ['This issue affects me because', 'What I hope you will do is'],
};
const startersFor = (a) => (a.e.startsWith('x:') && !EVENT_FACTS[a.e.slice(2)] && a.tone !== 'stand'
  ? ['This matters to me because', 'I am asking because'] : STARTERS[a.tone] || []);
// Their own words: at least 8 different words, and at least 4 that are not in any opening line, so a trimmed or
// reworded copy of the opener, or one word repeated, stays locked. Invisible characters (format and combining marks)
// are removed so they cannot split opener words into "new" ones, and a word that mixes alphabets does not count.
// This is a nudge against pasted form letters, not a wall: someone set on typing filler can always get past it.
const SCRIPTS = ['Latin', 'Cyrillic', 'Greek', 'Arabic', 'Hebrew', 'Han', 'Hiragana', 'Katakana', 'Hangul', 'Devanagari'].map((x) => new RegExp(`^\\p{Script=${x}}+$`, 'u'));
const wordsOf = (s) => (s.normalize('NFKC').replace(/[\p{Cf}\p{Mn}\p{Me}]/gu, '').toLowerCase().match(/\p{L}+/gu) || [])
  .filter((w) => w.length >= 2 && SCRIPTS.some((r) => r.test(w)));
function wordsNeeded(a) {
  const tones = isVoteId(a.e) ? ['agree', 'disagree', 'missed', 'why'] : [a.tone];
  const opener = new Set(tones.flatMap((t) => wordsOf(openerFor(a, t))));
  // Words from a starter they tapped are ours, not theirs, so they count toward neither number.
  const starter = new Set(tones.flatMap((t) => startersFor({ ...a, tone: t })).flatMap(wordsOf));
  const words = new Set(wordsOf(a.own).filter((w) => !starter.has(w)));
  const fresh = [...words].filter((w) => !opener.has(w)).length;
  // One new word moves both counts, so the larger shortfall is exactly how many more words it takes.
  return { total: Math.max(0, 8 - words.size), fresh: Math.max(0, 4 - fresh) };
}
const ownOK = (a) => { const n = wordsNeeded(a); return !n.total && !n.fresh; };
function lockNote(a) {
  const { total, fresh } = wordsNeeded(a);
  const n = Math.max(total, fresh);
  const w = n === 1 ? 'word' : 'words';
  return total >= fresh
    ? `${n} more different ${w} of your own to unlock. Offices discount identical messages.`
    : `${n} more ${w} of your own to unlock. Words from our ready-made lines don't count.`;
}
function whereFrom() {
  const { s, d, zip } = S.loc;
  if (zip) return 'in ZIP ' + zip;
  return 'in ' + (repOf(s, d) && houseOf(s).length > 1 ? `${STATES[s]}'s ${ordinal(d)} District` : STATES[s]);
}
const scriptHTML = (op) => `<div class="script"><p class="t14">Your call script</p><p>Hi, I am a constituent ${esc(whereFrom())}. ${esc(op)} <span class="echo"></span></p></div>`;
// The message and share card open inline, right under the vote they are about.
function askPanelHTML() {
  const a = S.ask;
  const m = S.byId.get(a.m);
  const k = takeKey(a.e, a.m);
  const take = a.tone === 'agree' || a.tone === 'disagree';
  let msg = '';
  if (canAsk(m.id) && !S.asked[k]) {
    const op = openerFor(a);
    const senate = m.chamber === 'senate';
    const site = m.contactForm || m.url;
    const action = senate
      ? `<button type="button" class="btn fill" data-act="send" disabled>Send ${esc(shortName(m))} this message</button>
         <p class="t14">One tap copies it and opens ${m.contactForm ? 'the official contact form' : 'their website'} at ${esc(hostOf(site))}. Paste it there and send it yourself.</p>
         <details class="fold small" data-key="orcall"><summary>Or call ${esc(m.phone)}</summary>${scriptHTML(op)}
           <a class="btn" id="call" href="tel:${esc(m.phone)}" aria-disabled="true">Call ${esc(m.phone)}</a></details>`
      : `${scriptHTML(op)}
         <a class="btn fill" id="call" href="tel:${esc(m.phone)}" aria-disabled="true">Call ${esc(shortName(m))}: ${esc(m.phone)}</a>
         <p class="t14">Their Washington office. Or write at <a href="${esc(site)}" target="_blank" rel="noopener">${esc(hostOf(site))}</a>.</p>`;
    msg = `<div class="draft">
        <p class="t14">Your message, ready to send</p>
        <p class="opener">${esc(op)}</p>
        <label for="own" class="addline">Add a line in your own words. Offices count those most. We never change them.</label>
        <div class="starters"><p class="t14">Pick a start, then finish it:</p>${startersFor(a).map((t) => `<button type="button" class="starter" data-act="starter" data-s="${esc(t)}">${esc(t)}…</button>`).join('')}</div>
        <textarea id="own" rows="3">${esc(a.own)}</textarea>
        <p class="t14" id="ask-note" role="status"></p>
      </div>
      ${action}
      <button type="button" class="btn" data-act="sent" disabled>${senate ? 'I sent it or called' : 'I called'}</button>`;
  } else if (take && !canAsk(m.id)) {
    msg = `<p class="t14">Messages go only to your own members, from where you said you live.</p>`;
  }
  const v = take ? voteById(a.e) : null;
  return `<div class="askpanel" id="askpanel">${msg}${v && S.takes[k] ? shareCardHTML(v, m, S.takes[k]) : ''}
    <p><button type="button" class="link" data-act="close-ask">Close</button></p></div>`;
}
function updateLock() {
  const a = S.ask;
  const note = $('#ask-note');
  if (!a || !note) return;
  const ok = ownOK(a);
  for (const b of document.querySelectorAll('#askpanel [data-act="send"], #askpanel [data-act="sent"]')) b.disabled = !ok;
  const call = $('#call');
  if (call) call.setAttribute('aria-disabled', String(!ok));
  for (const e of document.querySelectorAll('#askpanel .echo')) e.innerHTML = ok ? esc(a.own) : '<span class="t14">[your sentence]</span>';
  if (!a.status) note.textContent = ok ? `"${$('#askpanel [data-act="sent"]').textContent}" saves this on your device only.` : lockNote(a);
  else note.textContent = a.status;
}
const saveDraft = () => { try { sessionStorage.setItem('wts-a-draft', JSON.stringify(S.lastOwn)); } catch { /* the draft just won't carry over */ } };
// Closing the message puts focus back on what opened it, so keyboard and screen reader users keep their place.
function closeAsk() {
  const { e, m } = S.ask;
  S.ask = null;
  const sel = `[data-e="${CSS.escape(e)}"][data-m="${CSS.escape(m)}"]`;
  redraw().then(() => { const b = $(`[data-act="take"][aria-pressed="true"]${sel}`) || $(`[data-act="ask"]${sel}`) || $(`[data-act="take"]${sel}`); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' }); } });
}
function openAsk(e, m, tone) {
  const take = tone === 'agree' || tone === 'disagree';
  if (choiceId(e)) return;
  // Messages about a missed vote or a secret ballot are only for your own members.
  if (!take && !canAsk(m)) return;
  // A take is recorded only when the person picks one (I agree, I disagree), never by opening a message.
  if (take) setTake(takeKey(e, m), tone === 'agree' ? 'a' : 'd');
  if (S.lastOwn == null) { try { S.lastOwn = JSON.parse(sessionStorage.getItem('wts-a-draft')) || {}; } catch { S.lastOwn = {}; } }
  let own;
  if (S.ask && S.ask.e === e && S.ask.m === m && S.ask.own) {
    // Switching take in the open message: only the words in it move to the new take.
    own = S.ask.own;
    S.lastOwn = { e, tone, own };
    saveDraft();
  } else {
    // Their sentence comes along as an editable draft only to another member on the same vote with the same take,
    // so words written about one vote never unlock a message about another.
    const d0 = S.lastOwn;
    own = d0.e === e && d0.tone === tone && typeof d0.own === 'string' ? d0.own : '';
  }
  S.ask = { e, m, tone, own };
  redraw().then(() => { if (!take) { const o = $('#own'); if (o) o.focus({ preventScroll: true }); } const j = take && document.querySelector(`.vote-row[data-v="${CSS.escape(e)}"][data-m="${CSS.escape(m)}"] .take [aria-pressed="true"]`); if (j) { j.classList.add('just'); j.focus({ preventScroll: true }); } const p = $('#askpanel'); if (p) p.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' }); });
}

// ---------- the share card ----------
function cardLines(v, m, val) {
  const place = m.chamber === 'senate' || !m.district ? STATES[m.state] : `${STATES[m.state]} ${ordinal(m.district)}`;
  return {
    who: `${fullName(m)} (${m.party}, ${place})`,
    vote: POS_WORD[posOf(v, m.id)],
    what: 'on ' + phraseFor(v, true),
    res: `${v.chamber === 'senate' ? 'Senate' : 'House'}: ${outcome(v)} · ${fmtDate(v.date)}`,
    take: `My take: I ${val === 'a' ? 'agree' : 'disagree'}.`,
    foot: 'See the vote at ' + location.host + location.pathname.replace(/index\.html$/, ''),
  };
}
function cardShare(v, m, val) {
  const k = takeKey(v.id, m.id);
  const url = location.origin + location.pathname + hashFor({ t: k + '~' + val, mode: 'mine', i: S.view.i && !S.view.i.startsWith('x:') ? S.view.i : v.issue, p: null });
  const text = takeSentences([[k, val]])[0].text;
  // Bluesky allows 300 characters, so a long sentence gives way to a shorter one that says the same.
  const short = `${fullName(m)} (${tag(m)}) ${posPast[posOf(v, m.id)]} on ${v.bill && !isNomBill(v) ? billLabelV(v) : 'this vote'}. I ${val === 'a' ? 'agree' : 'disagree'}.`;
  return { url, text, short };
}
const enc = encodeURIComponent;
function shareCardHTML(v, m, val) {
  const L = cardLines(v, m, val);
  const sh = cardShare(v, m, val);
  const canFiles = (() => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'card.png', { type: 'image/png' })] })); } catch { return false; } })();
  const key = takeKey(v.id, m.id) + '~' + val;
  return `<div class="sharewrap">
    <p class="lbl">Your share card is ready</p>
    <img class="sharecard" data-card="${esc(key)}" width="1080" height="1350" alt="${esc([L.who, L.vote, L.what, L.res, L.take].join('. '))}">
    <div class="sharegrid">
      ${netLinksHTML(sh)}
      <button type="button" class="sbtn" data-act="copy-take" data-url="${esc(sh.url)}">Copy link</button>
      <button type="button" class="sbtn wide" data-act="save-card" data-card="${esc(key)}">Save image</button>
      ${canFiles ? `<button type="button" class="sbtn wide alt" data-act="share-card" data-card="${esc(key)}">Share image…</button>` : ''}
    </div>
    <p class="t14" id="card-note" role="status"></p>
  </div>`;
}
// Wrap text to a width, shrinking the font until it fits in the lines allowed.
function fitText(ctx, text, font, size, min, width, maxLines) {
  for (let px = size; ; px -= 2) {
    ctx.font = font.replace('#', px);
    const lines = [];
    let line = '';
    for (const w of text.split(' ')) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > width && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    if (lines.length <= maxLines || px <= min) {
      if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
      return { lines, px };
    }
  }
}
async function cardBlob(key) {
  if (S.cards[key]) return S.cards[key];
  const [e, id, val] = key.split('~');
  const v = voteById(e);
  const m = S.byId.get(id);
  if (!v || !m) return null;
  const L = cardLines(v, m, val);
  const css = getComputedStyle(document.documentElement);
  const col = (n) => css.getPropertyValue(n).trim();
  try { await Promise.all(['800 condensed 120px Archivo', '400 40px Archivo', '700 40px Archivo'].map((f) => document.fonts.load(f))); } catch { /* falls back to system fonts */ }
  const W = 1080, H = 1350, X = 84, TW = W - 2 * X;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const display = '800 condensed #px Archivo, "Arial Narrow", Arial, sans-serif';
  const sans = (w) => `${w} #px Archivo, -apple-system, Arial, sans-serif`;
  const oval = (x, y, w, h, on) => { g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); g.lineWidth = 6; g.strokeStyle = g.fillStyle; if (on) g.fill(); g.stroke(); };
  g.fillStyle = col('--scbg'); g.fillRect(0, 0, W, H);
  g.textBaseline = 'alphabetic';
  g.fillStyle = col('--scink');
  // The strip of timing marks along a ballot's edge, as in the site's header.
  for (let x = X; x < W; x += 52) g.fillRect(x, 0, 28, 22);
  oval(X, 96, 52, 32, true);
  g.font = display.replace('#', 56); g.fillText('On the Stand', X + 70, 132);
  // The footer keeps its strip at the bottom. The middle block is measured, and shrunk step by step until it
  // fits between the site name and that strip, so long titles never run into the footer or off the card.
  const TOP = 200, FLOOR = H - 150 - 44, pill = 108, GAP = 56;
  let blocks, total;
  for (let k = 1; ; k -= 0.06) {
    blocks = [
      { t: L.who, font: sans(400), size: 44, min: 32, max: 2, lh: 1.3, alpha: 0.92, gap: 0 },
      { t: L.vote, font: display, size: 210, min: 130, max: 1, lh: 0.98, gap: 30 },
      { ovals: true, h: 64, gap: 26 },
      { t: L.what, font: sans(400), size: 58, min: 40, max: 6, lh: 1.25, gap: 44 },
      { t: L.res, font: sans(400), size: 40, min: 30, max: 2, lh: 1.3, alpha: 0.85, gap: 28 },
    ].map((x) => (x.t ? { ...x, gap: x.gap * k, f: fitText(g, x.t, x.font, Math.round(x.size * k), Math.round(x.min * k), TW, x.max) } : { ...x, gap: x.gap * k }));
    total = blocks.reduce((a, x) => a + x.gap + (x.f ? x.f.lines.length * x.f.px * x.lh : x.h), 0) + GAP * k + pill;
    if (TOP + total <= FLOOR || k < 0.5) { blocks.k = k; break; }
  }
  let y = TOP + Math.max(0, (FLOOR - TOP - total) / 2);
  const pos = posOf(v, m.id);
  for (const x of blocks) {
    y += x.gap;
    if (x.ovals) {
      // Yes on the left, No on the right, the one they cast filled in: the same mark as on the site.
      g.font = sans(700).replace('#', 40);
      oval(X, y + 4, 92, 56, pos === 'Y'); g.fillText('Yes', X + 110, y + 46);
      oval(X + 250, y + 4, 92, 56, pos === 'N'); g.fillText('No', X + 360, y + 46);
      y += x.h;
      continue;
    }
    g.globalAlpha = x.alpha || 1;
    g.font = x.font.replace('#', x.f.px);
    for (const l of x.f.lines) { y += x.f.px * x.lh; g.fillText(l, X, y - x.f.px * (x.lh - 1) - x.f.px * 0.18); }
    g.globalAlpha = 1;
  }
  y += GAP * blocks.k;
  // The reader's own mark: a paper slip with an oval filled in by hand.
  g.font = sans(700).replace('#', 54);
  const tw = g.measureText(L.take).width;
  g.fillStyle = col('--scink'); g.fillRect(X, y, tw + 64 + 98, pill);
  g.fillStyle = col('--sconaccent'); g.save(); oval(X + 28, y + 26, 92, 56, false); g.restore();
  g.strokeStyle = col('--sconaccent'); g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  [[8, 34], [20, 8], [19, 46], [34, 5], [33, 50], [48, 4], [47, 51], [62, 6], [61, 48], [74, 12], [73, 40], [82, 26]].forEach(([px, py], i) => g[i ? 'lineTo' : 'moveTo'](X + 28 + px, y + 27 + py));
  g.stroke();
  g.fillStyle = col('--sconaccent'); g.fillText(L.take, X + 32 + 98, y + 73);
  g.fillStyle = col('--scline'); g.fillRect(X, H - 150, TW, 3);
  g.fillStyle = col('--scink'); g.globalAlpha = 0.85;
  const foot = fitText(g, L.foot, sans(400), 36, 24, TW, 1);
  g.font = sans(400).replace('#', foot.px); g.fillText(foot.lines[0], X, H - 82);
  g.globalAlpha = 1;
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  if (blob) S.cards[key] = { fit: { takeBottom: Math.round(y + pill), takeRight: Math.round(X + tw + 64 + 98), floor: FLOOR, k: +blocks.k.toFixed(2) }, blob, url: URL.createObjectURL(blob), name: `on-the-stand-${v.id}-${slug(m.last)}.png` };
  return S.cards[key] || null;
}
async function fillCards() {
  for (const img of document.querySelectorAll('img.sharecard[data-card]:not([src])')) {
    const c = await cardBlob(img.dataset.card);
    if (c) img.src = c.url;
  }
}

function messageText(a) {
  // Their words exactly as typed, then the official record of the vote.
  const v = isVoteId(a.e) ? voteById(a.e) : null;
  const ev = a.e.startsWith('x:') && a.tone !== 'stand' && S.events.find((e) => e.key === a.e);
  const st = ev && citedStatement(eventPeople(ev).get(a.m) || { list: [] }, a.tone);
  return openerFor(a) + '\n\n' + a.own + (v ? '\n\nThe vote: ' + recordUrl(v) : st ? '\n\nThe report: ' + st.source.url : '');
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    // Inside an open dialog the rest of the page is inert, so the helper box has to live in the dialog to be selected.
    try { const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; (document.querySelector('dialog[open]') || document.body).appendChild(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok; } catch { return false; }
  }
}

// What the share button in the header sends: the page you are on, in a sentence.
function pageShare() {
  const page = pageNow();
  // The address bar, read at the tap, is the page on screen even while its data is still loading.
  const url = location.href;
  if (page === 'record' && S.view.i.startsWith('x:')) {
    const f = EVENT_FACTS[S.view.i.slice(2)];
    return { title: 'On the Stand', text: `${f && f.teaser ? f.teaser[0].toUpperCase() + f.teaser.slice(1) : issueName(S.view.i)} What each senator said publicly, with sources.`, url };
  }
  if (page === 'record') return { title: 'On the Stand', text: `How ${S.view.mode === 'all' || !S.view.s ? 'Congress' : STATES[S.view.s] + "'s members"} voted on ${alias(S.view.i).toLowerCase()}, from the public record.`, url };
  return { title: 'On the Stand', text: 'See how your members of Congress voted on the issues you care about, and get them on the record.', url: page === 'home' ? location.href.split('#')[0] : url };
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
  if (hits.length === 1) { saveLoc(s, hits[0][1], z); S.editingWhere = false; S.zip = null; goWhere({ s, d: hits[0][1], t: null }); return; }
  S.zipHits = hits;
  saveLoc(s, null, z);
  S.editingWhere = true; S.districtStep = true;
  goWhere({ s, d: null, t: null });
}
function focusZip() { const z = $('#zip'); if (z) { z.focus(); z.setSelectionRange(z.value.length, z.value.length); } }

// ---------- render ----------
function pageNow() {
  if (S.editingWhere) return 'home';
  if (S.view.i) return !S.view.s && S.view.mode !== 'all' ? 'home' : 'record';
  return S.view.p || 'home';
}
const TABS = [
  ['', 'Map', '<path d="M2 4l4-1.5 4 1.5 4-1.5v9l-4 1.5-4-1.5-4 1.5zM6 2.5v9M10 4v9"/>'],
  ['members', 'Members', '<path d="M8 8a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM3 13.5c.5-2.5 2.5-3.5 5-3.5s4.5 1 5 3.5"/>'],
  ['issues', 'Issues', '<path d="M3 4h10M3 8h10M3 12h6"/>'],
  ['news', 'News', '<path d="M3 3h8v10H3zM11 6h2v7h-2M5 6h4M5 9h4"/>'],
  ['how', 'How', '<path d="M8 14A6 6 0 108 2a6 6 0 000 12zM6.5 6.5a1.5 1.5 0 113 0c0 1-1.5 1.2-1.5 2.5M8 11.2v.1"/>'],
];
function tabNow(page) {
  if (page === 'record') return S.view.i.startsWith('x:') ? 'news' : 'issues';
  return page === 'home' ? '' : page;
}
function chrome(page) {
  const cur = tabNow(page);
  $('#tabbar').classList.remove('away');
  $('#tabbar').innerHTML = TABS.map(([p, label, icon]) => `<a class="tab" href="${hashFor({ p: p || null, i: null, t: null, mode: 'mine' })}" data-act="tab" data-p="${p}"${cur === p ? ' aria-current="page"' : ''}>${svg(icon, 22).replace('stroke-width="1.7"', 'stroke-width="1.5"')}<span>${label}</span></a>`).join('');
  const l = S.loc;
  $('#topact').innerHTML = l && STATES[l.s] ? `<button type="button" class="loc-chip" data-act="edit-where" aria-label="Where you live: ${esc(placeName(l.s, l.d))}. Change">${l.s}${repOf(l.s, l.d) && houseOf(l.s).length > 1 ? '-' + l.d : ''} <u>Change</u></button>` : '';
}
const SK_BILL = '<div class="sk sk-band"></div><div class="sk sk-line"></div><div class="sk sk-line w80"></div><div class="sk sk-row"></div><div class="sk sk-row"></div>';
function shellHTML(page) {
  const wait = '<p class="vh-only" role="status">Loading votes.</p>';
  if (page === 'record') {
    const i = S.view.i || '';
    const mine = S.members ? myMembers() : [];
    const name = i.startsWith('x:') ? (S.events && S.events.find((e) => e.key === i) || {}).title : alias(i);
    return `<div class="pagehead headshell"><p class="crumb"><button type="button" class="link" data-act="edit-issue">All issues</button>${mine.length ? '<span class="names">' + esc(mine.map((m) => m.last).join(', ')) + '</span>' : ''}</p>
      ${name ? `<h1 class="h1" id="res-h">${esc(name)}</h1>` : '<div class="sk sk-h1"></div>'}<div class="sk sk-line w60"></div></div>
      <div class="skbills" aria-hidden="true">${SK_BILL}${SK_BILL}</div>${wait}`;
  }
  const h1 = { members: S.view.s ? (S.loc && S.loc.s === S.view.s && S.loc.d === S.view.d ? 'My members' : 'Members for ' + STATES[S.view.s]) : 'Members', issues: 'What do you care about?', news: 'In the news', how: 'How this works', home: 'Issues Congress voted on' }[page];
  if (page === 'how') return howHTML();
  return `<h1 class="h1">${esc(h1)}</h1><div class="skbills" aria-hidden="true"><div class="sk sk-box"></div><div class="sk sk-rows"></div></div>${wait}`;
}
function titleFor(page) {
  const s = S.view.s && STATES[S.view.s];
  const who = S.view.mode === 'all' || !s ? 'Congress' : s + "'s members";
  // Events off the record (the secret-ballot leader election) have statements, not recorded votes.
  if (page === 'record' && /^x:/.test(S.view.i || '')) return `${issueName(S.view.i)}: what ${who} said | On the Stand`;
  if (page === 'record') return `${issueName(S.view.i)}: how ${who} voted | On the Stand`;
  if (page === 'members') return `${s ? 'Members for ' + s : 'Members'} | On the Stand`;
  return { issues: 'Issues Congress voted on | On the Stand', news: 'In the news | On the Stand', how: 'How this works | On the Stand' }[page] || 'On the Stand';
}
async function render() {
  // A link tapped before the data arrives is drawn once the data is in, not before.
  if (!S.ready) return;
  readHash();
  const page = pageNow();
  // A new screen, issue or view starts at the top; a redraw of the same one keeps its place.
  const place = [page, S.view.p, S.view.i, S.view.mode].join('|');
  const was = S.lastPlace;
  S.lastPlace = place;
  if (was !== place) { S.ask = null; S.preview = null; }
  // The ovals are marked once when a record opens, not again on every redraw.
  // A new page rises in (not the first one, which is already on screen), and its bars fill.
  if (was !== place) { document.body.classList.add('enter', 'pagein'); if (was) document.body.classList.add('swap'); clearTimeout(S.enterT); S.enterT = setTimeout(() => document.body.classList.remove('enter', 'pagein', 'swap'), 1400); }
  document.body.dataset.page = page;
  document.title = titleFor(page);
  chrome(page);
  const el = $('#app');
  // To the top before drawing, so a jump to one vote made while drawing is not undone.
  if (was && was !== place) window.scrollTo(0, 0);
  if (page === 'record') await renderResults();
  else el.innerHTML = page === 'members' ? membersHTML() : page === 'issues' ? issuesPageHTML() : page === 'news' ? newsHTML() : page === 'how' ? howHTML() : homeHTML();
  if (page === 'news') loadNewsletter($('#newsletter-posts', el));
  if (page === 'how') $('#app .how-stmts').textContent = howStmts();
  if (page === 'home') countUp();
  // Focus asked for before the draw (the ZIP box after "Ask your own members") goes to the box that is now on screen.
  if (S.zipFocus && page === 'home') { S.zipFocus = false; focusZip(); }
  reveal();
}
// Sections below the fold rise in as they scroll into view. Anything already on screen is left alone, so nothing
// visible ever blinks out; redraws after a tap skip this, so an open message never fades.
let revealIO = null;
function reveal() {
  if (reduceMotion() || !('IntersectionObserver' in window)) return;
  if (!revealIO) revealIO = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }, { rootMargin: '0px 0px -6% 0px' });
  revealIO.disconnect();
  const h = window.innerHeight;
  for (const el of document.querySelectorAll('#app .bill, #app .feature, #app .onrecord, #app .sidetally, #app .evsec, #app .evmine > .mcard, #app .between, #app .rows > li')) {
    if (!el.classList.contains('rv') && el.getBoundingClientRect().top > h) el.classList.add('rv');
  }
  for (const el of document.querySelectorAll('#app .rv:not(.in)')) revealIO.observe(el);
}
// Redraw the record after a take or an ask, keeping folded sections open and the scroll where it was.
// Which summaries run past two lines: only those get the ellipsis and the More button.
function markCuts() {
  for (const p of document.querySelectorAll('.sum:not(.open)')) if (p.clientHeight) p.classList.toggle('cut', p.scrollHeight > p.clientHeight + 2);
}
window.addEventListener('resize', markCuts);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(markCuts);
async function redraw() {
  if (pageNow() !== 'record') return;
  const open = [...document.querySelectorAll('#app details[data-key][open]')].map((d) => d.dataset.key);
  const y = window.scrollY;
  await renderResults();
  // Folded rows live inside folded sections, so reopen in passes: outer sections fill, then their rows.
  for (let pass = 0; pass < 3; pass++) for (const d of document.querySelectorAll('#app details[data-key]')) if (!d.open && open.includes(d.dataset.key)) { d.open = true; fillDetails(d); }
  window.scrollTo(0, y);
  updateLock();
  fillCards();
}
function fillDetails(t) {
  if (t.matches('details.more')) fillMore(t);
  if (t.matches('details.before')) fillBefore(t);
  if (t.matches('details.names')) fillNames(t);
}
function redrawMap() {
  const sec = $('#mapsec');
  if (sec) sec.innerHTML = mapHTML(sec.dataset.title);
}
// A jump lands where the target will rest, so anything still rising in around it is settled first.
function settle(el) {
  document.body.classList.remove('swap');
  for (let x = el.closest('.rv'); x; x = x.parentElement && x.parentElement.closest('.rv')) { x.style.transition = 'none'; x.classList.add('in'); void x.offsetHeight; x.style.transition = ''; }
}
// Scroll to a section asked for before the page was drawn ("Ask your senators" lands on them), and move focus there.
function toAnchor() {
  if (!S.pendingAnchor) return;
  const a = document.getElementById(S.pendingAnchor);
  S.pendingAnchor = null;
  if (!a) return;
  settle(a);
  scrollToEl(a);
  a.focus({ preventScroll: true });
}
// Open a vote by id: its bill may sit further down or in a folded list.
async function jumpTo(id) {
  // A shared link can name votes from two issues, or a vote's issue before a correction. Replace the
  // address, so Back does not land on the old issue and bounce.
  const moved = voteById(id);
  if (moved && !inIssue(moved, S.view.i)) { location.replace(hashFor({ i: moved.issue, at: id })); return; }
  let el = document.getElementById('vote-' + id);
  if (!el) {
    S.shown = 1000; await renderResults();
    const v = voteById(id);
    const det = v && [...document.querySelectorAll('details.more')].find((d) => d.dataset.g === groupKey(v));
    if (det) { det.open = true; fillMore(det); }
    // Or it is a bill your members could not vote on, folded at the end.
    const before = v && !document.getElementById('vote-' + id) && [...document.querySelectorAll('details.before')].find((d) => d.querySelector('.before-body').dataset.g.split('|').includes(groupKey(v)));
    if (before) { before.open = true; fillBefore(before); }
    el = document.getElementById('vote-' + id);
  }
  if (el && el.tagName === 'DETAILS') el.open = true;
  if (el) { settle(el); scrollToEl(el); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
}

// ---------- events ----------
let searchTimer = null;
for (const [on, off] of [['pointerover', 'pointerout'], ['focusin', 'focusout']]) {
  const hot = (e, v) => { const t = e.target.closest && e.target.closest('.map [data-s]'); if (t) for (const x of document.querySelectorAll(`.map [data-s="${t.dataset.s}"]`)) x.classList.toggle('hot', v); };
  document.addEventListener(on, (e) => hot(e, true));
  document.addEventListener(off, (e) => hot(e, false));
}
document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'dfilter') {
    S.districtFilter = e.target.value;
    const pos = e.target.selectionStart;
    $('#app').innerHTML = districtPicker();
    const f = $('#dfilter'); if (f) { f.focus(); f.setSelectionRange(pos, pos); }
  } else if (id === 'zip') {
    const z = e.target.value.replace(/\D/g, '').slice(0, 5);
    S.zip = z;
    if (z.length === 5) lookupZip(z);
  } else if (id === 'isearch') {
    S.issueQuery = e.target.value;
    $('#irows').innerHTML = issueRows();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { const box = $('#iresults'); if (box) box.innerHTML = searchResultsHTML(); }, 200);
  } else if (id === 'own' && S.ask) {
    S.ask.own = e.target.value;
    S.lastOwn = { e: S.ask.e, tone: S.ask.tone, own: e.target.value };
    saveDraft();
    S.ask.status = '';
    updateLock();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'zip') lookupZip(e.target.value.replace(/\D/g, ''));
  // Escape closes an open message; "/" jumps to the search box, as on most sites with one.
  else if (e.key === 'Escape' && S.ask && !$('#sharebox[open]')) closeAsk();
  else if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && $('#isearch')) { e.preventDefault(); $('#isearch').focus(); }
});
// The map's hover card follows a mouse; touch taps open the preview card instead.
document.addEventListener('pointermove', (e) => {
  const tip = $('#maptip');
  if (!tip) return;
  const t = e.pointerType === 'mouse' && e.target.closest && e.target.closest('.map [data-s]');
  if (!t || t.classList.contains('pick')) { tip.classList.remove('on'); S.tipS = null; return; }
  if (S.tipS !== t.dataset.s) { S.tipS = t.dataset.s; tip.innerHTML = tipHTML(t.dataset.s); }
  const box = tip.parentElement.getBoundingClientRect();
  const half = tip.offsetWidth / 2;
  tip.style.left = Math.min(Math.max(e.clientX - box.left, half), box.width - half) + 'px';
  tip.style.top = e.clientY - box.top + 'px';
  tip.classList.add('on');
});
document.addEventListener('toggle', (e) => { if (e.target.classList && e.target.classList.contains('picklist')) S.pickOpen = e.target.open; if (e.target.open) setTimeout(markCuts, 0); if (e.target.open && e.target.matches && e.target.matches('details')) fillDetails(e.target); }, true);

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act], #call');
  if (!b) return;
  if (b.id === 'call') { if (b.getAttribute('aria-disabled') === 'true') e.preventDefault(); return; }
  const act = b.dataset.act;
  // Links with an action keep their href for new tabs and screen readers; a plain tap runs the action.
  if (b.tagName === 'A') e.preventDefault();
  if (act === 'zip-go') lookupZip((($('#zip') || {}).value || '').replace(/\D/g, ''));
  else if (act === 'theme') toggleTheme(b);
  else if (act === 'share-page') quickShare(pageShare());
  else if (act === 'share-vote') { const v = voteById(b.dataset.v); if (v) quickShare(voteShare(v)); }
  else if (act === 'share-asked') {
    const k = b.dataset.k;
    const [e2, id] = k.split('~');
    const m = S.byId.get(id);
    if (m && S.asked[k]) quickShare(askShare(e2, m, S.asked[k]));
  }
  else if (act === 'to-anchor') { S.pendingAnchor = b.dataset.a; toAnchor(); }
  else if (act === 'feature-ask' || act === 'ask-yours') {
    // Land on the question with your own members. Without a saved place, the ZIP box comes first and the page follows.
    const id = act === 'feature-ask' ? b.dataset.i : b.dataset.v;
    if (isVoteId(id)) S.pendingJump = id; else S.pendingAnchor = id.startsWith('x:') ? 'evmine' : 'onrecord';
    if (S.loc) go({ s: S.loc.s, d: S.loc.d, t: null, p: null, mode: 'mine', ...(act === 'feature-ask' ? { i: id } : {}) });
    else { S.zipMsg = 'Type your ZIP code to find your own members.'; S.editingWhere = true; S.zipFocus = true; go({ s: null, d: null, t: null, p: null, mode: 'mine', ...(act === 'feature-ask' ? { i: id } : {}) }); }
  }
  else if (act === 'tab') {
    S.editingWhere = false; S.districtStep = false;
    go({ p: b.dataset.p || null, i: null, t: null, mode: 'mine' });
  }
  else if (act === 'edit-where') { S.editingWhere = true; S.districtStep = false; S.zip = null; S.zipMsg = ''; S.zipHits = null; render(); window.scrollTo(0, 0); focusZip(); }
  else if (act === 'add-district') { S.editingWhere = true; S.districtStep = true; render(); }
  else if (act === 'where-reset') { S.districtStep = false; S.zipHits = null; S.zip = null; render(); }
  else if (act === 'done-where') { S.editingWhere = false; S.districtStep = false; goWhere({ s: S.loc.s, d: S.loc.d }); }
  else if (act === 'use-mine') go({ s: S.loc.s, d: S.loc.d, t: null });
  else if (act === 'pick-zip') { const s = b.dataset.s; const d = +b.dataset.d; saveLoc(s, d, S.zip); S.editingWhere = false; S.districtStep = false; S.zipHits = null; goWhere({ s, d, t: null }); prefetch(s); }
  else if (act === 'pick-district') {
    const d = +b.dataset.d;
    saveLoc(S.view.s, d, S.loc && S.loc.s === S.view.s ? S.loc.zip : null);
    S.editingWhere = false; S.districtStep = false; S.districtFilter = ''; S.zipHits = null; S.zipMsg = '';
    goWhere({ d, t: null });
  }
  else if (act === 'view-district') go({ d: +b.dataset.d });
  else if (act === 'sum-more') {
    // Opened in place, without a redraw, so the page does not jump.
    const k = b.dataset.g;
    const open = !S.sumOpen.has(k);
    if (open) S.sumOpen.add(k); else S.sumOpen.delete(k);
    const sum = b.closest('.bill').querySelector('.sum');
    sum.classList.toggle('open', open);
    if (open) sum.classList.remove('cut'); else markCuts();
    b.setAttribute('aria-expanded', open);
    b.textContent = open ? 'Less' : 'More';
  }
  else if (act === 'tile') {
    S.preview = S.preview === b.dataset.s ? null : b.dataset.s;
    redrawMap();
    // The redraw replaces the button that had focus; keyboard users land on the preview's first action, or back on the tile.
    const first = S.preview && $('#preview button');
    (first || $(`${b.classList.contains('pick') ? '.pick' : '.tile'}[data-s="${b.dataset.s}"]`)).focus({ preventScroll: true });
    const pv = $('#preview');
    if (pv) pv.scrollIntoView({ block: 'nearest', behavior: reduceMotion() ? 'auto' : 'smooth' });
  }
  else if (act === 'map-mode' || act === 'map-sub') {
    if (act === 'map-mode') S.mapMode = b.dataset.m; else S.mapSub = b.dataset.m;
    redrawMap();
    const again = $(`[data-act="${act}"][data-m="${b.dataset.m}"]`);
    if (again) again.focus({ preventScroll: true });
  }
  else if (act === 'see-members' || act === 'pick-issue-here') {
    const s = b.dataset.s;
    go({ p: act === 'see-members' ? 'members' : 'issues', s, d: S.loc && S.loc.s === s ? S.loc.d : null, i: null, t: null, mode: 'mine' });
    prefetch(s);
  }
  else if (act === 'live-here') {
    // A state alone already shows both senators; the district list stays behind "Add your district".
    const s = b.dataset.s;
    const hs = houseOf(s);
    const d = hs.length === 1 ? hs[0].district : null;
    saveLoc(s, d);
    S.editingWhere = false; S.districtStep = false; S.zipHits = null; S.zipMsg = '';
    goWhere({ s, d, t: null, p: null });
    prefetch(s);
  }
  else if (act === 'all-issues') { S.allIssues = true; $('#irows').innerHTML = issueRows(); b.closest('p').remove(); }
  else if (act === 'edit-issue') go({ i: null, p: 'issues', mode: 'mine', t: null });
  else if (act === 'pick-issue') {
    S.shown = 3;
    const s = b.dataset.s;
    go({ i: b.dataset.i, p: null, mode: 'mine', t: null, ...(s ? { s, d: S.loc && S.loc.s === s ? S.loc.d : null } : {}) });
  }
  else if (act === 'pick-between') {
    S.shown = 3;
    S.openBetween = true;
    go({ i: b.dataset.i, p: null, mode: 'mine', t: null });
  }
  else if (act === 'open-bill') {
    S.shown = 1000;
    S.pendingJump = b.dataset.v;
    go({ i: b.dataset.i, p: null, t: null, mode: S.view.s ? 'mine' : 'all' });
  }
  else if (act === 'mode') { S.shown = 3; go({ mode: b.dataset.m }); window.scrollTo(0, 0); }
  else if (act === 'more-bills') { S.shown += 5; redraw(); }
  else if (act === 'clear-shared') go({ t: null });
  else if (act === 'how') go({ p: 'how', i: null, t: null });
  else if (act === 'jump') jumpTo(b.dataset.v);
  else if (act === 'react') {
    const k = b.dataset.k;
    setTake(k, S.takes[k] === b.dataset.v ? null : b.dataset.v);
    redraw().then(() => { const j = document.querySelector(`.qbtn[data-k="${CSS.escape(k)}"][aria-pressed="true"]`); if (j) j.classList.add('just'); });
  }
  else if (act === 'take' || act === 'ask') openAsk(b.dataset.e, b.dataset.m, b.dataset.tone);
  else if (act === 'claim-loc') {
    // Same hash, but the page redraws around your own members, so jump to the linked vote again.
    saveLoc(S.view.s, S.view.d); S.atDone = null; goWhere({ t: null }); render();
  }
  else if (act === 'close-ask') closeAsk();
  else if (act === 'starter') {
    const o = $('#own');
    const cur = o.value.trim();
    // An untouched start is swapped for the new one; anything they wrote is kept exactly and the start goes after it.
    o.value = (!cur || startersFor(S.ask).includes(cur) ? '' : o.value + (/\s$/.test(o.value) ? '' : ' ')) + b.dataset.s + ' ';
    o.focus();
    o.setSelectionRange(o.value.length, o.value.length);
    o.dispatchEvent(new Event('input', { bubbles: true }));
  }
  else if (act === 'send' && S.ask) {
    const m = S.byId.get(S.ask.m);
    // Start the copy inside the tap, then open the page, so neither is blocked by the browser.
    const copied = copyText(messageText(S.ask));
    window.open(m.contactForm || m.url, '_blank', 'noopener');
    const where = m.contactForm ? 'Paste it into the contact form that just opened' : 'We opened their website. Look for Contact and paste it there';
    S.ask.status = (await copied) ? `Copied. ${where}, then come back and tap "I sent it or called".` : 'Could not copy. Select your message above and copy it by hand.';
    updateLock();
  }
  else if (act === 'sent' && S.ask) {
    const k = takeKey(S.ask.e, S.ask.m);
    // The issue page it was asked from: a vote can sit under several issues, and Your asks links back to this one.
    S.asked[k] = { tone: S.ask.tone, date: todayISO(), ...(S.view.i && !S.view.i.startsWith('x:') ? { i: S.view.i } : {}) };
    store.set('wts-a-asked', S.asked);
    // The share card stays open after a message about a take; a ballot or missed-vote message closes.
    if (!(S.ask.tone === 'agree' || S.ask.tone === 'disagree')) S.ask = null;
    redraw();
  }
  else if (act === 'copy-take') {
    const ok = await copyText(b.dataset.url);
    $('#card-note').textContent = ok ? 'Link copied. It opens this vote with your take.' : 'Could not copy. Long-press a share button instead.';
  }
  else if (act === 'save-card' || act === 'share-card') {
    const c = await cardBlob(b.dataset.card);
    if (!c) return;
    if (act === 'save-card') {
      const a = document.createElement('a');
      a.href = c.url; a.download = c.name; document.body.appendChild(a); a.click(); a.remove();
      $('#card-note').textContent = 'Image saved to your downloads.';
    } else {
      const [ev, id, val] = b.dataset.card.split('~');
      const sh = cardShare(voteById(ev), S.byId.get(id), val);
      try { await navigator.share({ files: [new File([c.blob], c.name, { type: 'image/png' })], text: sh.text + ' ' + sh.url }); }
      catch (err) { if (err && err.name !== 'AbortError') $('#card-note').textContent = 'Sharing the image did not work here. Use Save image instead.'; }
    }
  }
  else if (act === 'open-share') openShare();
  else if (act === 'do-share') {
    // The note belongs to this share only: by the time the phone answers, the sheet may hold a different one.
    const s = S.sheet;
    const note = (t) => { if (S.sheet === s) $('#sharestatus').textContent = t; };
    try { await navigator.share({ title: s.title, text: s.text, url: s.url }); note('Shared.'); }
    catch (err) { if (err && err.name !== 'AbortError') note('Sharing did not work here. Use a button above or Copy.'); }
  }
  else if (act === 'do-copy') {
    const ok = await copyText(S.sheet.text + ' ' + S.sheet.url);
    if (ok) { $('#sharebox').close(); toast('Copied. Paste it anywhere.'); }
    else $('#sharestatus').textContent = 'Select the text above and copy it.';
  }
});
// Leaving a vote link lets the same link jump to its vote again next time.
window.addEventListener('hashchange', () => { if (!/[#&]at=/.test(location.hash)) S.atDone = null; render(); });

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
    // Before any data: the title and blank shapes for a linked page. The plain home page is already in the HTML.
    readHash();
    if (document.documentElement.classList.contains('deep')) {
      const page = pageNow();
      document.body.dataset.page = page;
      $('#app').innerHTML = shellHTML(page);
      if (page === 'how') $('#app .how-stmts').textContent = '';
    }
    themeLabel();
    // The counts run up only on the page that is staying: before the data is in, the first full draw shows them.
    getJSON('summary.json').catch(() => null).then((d) => { S.summary = d && d.record ? d : null; S.summaryTried = true; const w = $('.rolls.wait'); if (w && S.summary && S.ready) { w.outerHTML = rollsHTML(); countUp(); } if (S.ready && pageNow() === 'members') render(); });
    const zipProbe = fetch('../data/zip-districts.json', { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
    const interestProbe = getJSON('search-interest.json').then((d) => (d && d.states && Array.isArray(d.topics) && d.window ? d : null)).catch(() => null);
    const [members, issues, meta, statements, overrides] = await Promise.all([...['members.json', 'issues.json', 'meta.json', 'statements.json'].map(getJSON), getJSON('overrides.json').catch(() => ({}))]);
    S.overrides = overrides || {};
    S.members = members; S.issues = issues; S.meta = meta; S.statements = statements;
    for (const m of members) S.byId.set(m.id, m);
    indexStatements();
    $('#dataline').textContent = `Votes through ${fmtDate(meta.votesThrough.senate)} (Senate) and ${fmtDate(meta.votesThrough.house)} (House), ${(meta.congresses && meta.congresses.length ? meta.congresses : [119]).map(ordinal).join(' and ')} Congress. Source: Voteview.`;
    // Digits typed into the ZIP box before the data arrived carry over, with the cursor.
    const z0 = $('#zip');
    const typing = z0 && document.activeElement === z0;
    if (z0 && z0.value) S.zip = z0.value.replace(/\D/g, '');
    document.documentElement.classList.remove('deep');
    S.ready = true;
    await render();
    requestAnimationFrame(() => setTimeout(startTally, 0));
    if (typing) focusZip();
    if (S.view.s) prefetch(S.view.s);
    // The ZIP box shows from the start; the map alone is the way in if the ZIP table is missing.
    if (!(await zipProbe)) { S.zipAvailable = false; if (pageNow() === 'home') render(); }
    // Search interest is optional: without its file the map has no Searches tab.
    S.interest = await interestProbe;
    // Standout data exists only when one topic leads nearly every state, so the map opens on what differs.
    if (S.interest && hasStandout(S.interest)) S.mapSub = 'standout';
    if (S.interest && pageNow() === 'home') redrawMapKeepingFocus();
  } catch (e) {
    $('#app').innerHTML = `<p>Could not load the data (${esc(e.message)}). Reload the page to try again.</p>`;
  }
})();
// Coming back must not land the menu on top of the control that has focus. offsetTop ignores the slide-away transform,
// so it is where the menu will rest.
function coversFocus(bar) {
  const a = document.activeElement;
  if (!a || a === document.body || bar.contains(a)) return false;
  const r = a.getBoundingClientRect();
  return r.height > 0 && r.bottom > bar.offsetTop && r.top < bar.offsetTop + bar.offsetHeight;
}
// The floating menu steps aside while you read down the page and comes back as soon as you scroll up,
// reach the end, or move focus into it.
let lastY = scrollY;
addEventListener('scroll', () => {
  const bar = $('#tabbar');
  const y = scrollY;
  if (Math.abs(y - lastY) < 8) return;
  const end = innerHeight + y >= document.documentElement.scrollHeight - 40;
  bar.classList.toggle('away', (y > lastY && y > 160 && !end && !bar.contains(document.activeElement)) || (y < lastY && coversFocus(bar)));
  lastY = y;
}, { passive: true });
document.addEventListener('focusin', (e) => { if (e.target.closest && e.target.closest('#tabbar')) $('#tabbar').classList.remove('away'); });
