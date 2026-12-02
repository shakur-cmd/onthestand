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

const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia', PR: 'Puerto Rico', GU: 'Guam', VI: 'U.S. Virgin Islands', AS: 'American Samoa', MP: 'Northern Mariana Islands' };
const DELEGATE = new Set(['DC', 'PR', 'GU', 'VI', 'AS', 'MP']);
const PARTY = { D: 'Democrat', R: 'Republican', I: 'Independent' };
// Issues that are about how Congress runs itself rather than a policy area people pick.
const LATER_ISSUES = new Set(['Nominations', 'Congress', 'Other']);

// ---------- state ----------
const S = {
  members: [], byId: new Map(), issues: [], meta: null,
  statements: [], byVote: new Map(), events: [],
  votes: {}, loading: {},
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
      d.idx = new Map(d.members.map((id, i) => [id, i]));
      d.byId = new Map(d.votes.map((v) => [v.id, v]));
      S.votes[ch] = d;
      return d;
    });
  }
  return S.loading[ch];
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
const senatorsOf = (s) => S.members.filter((m) => m.chamber === 'senate' && m.state === s).sort((a, b) => a.last.localeCompare(b.last));
const houseOf = (s) => S.members.filter((m) => m.chamber === 'house' && m.state === s).sort((a, b) => a.district - b.district);
function repOf(s, d) { return d == null ? null : S.members.find((m) => m.chamber === 'house' && m.state === s && m.district === d) || null; }
function myMembers() {
  const { s, d } = S.view;
  if (!s) return [];
  const out = senatorsOf(s);
  const r = repOf(s, d);
  if (r) out.push(r);
  return out;
}

// ---------- votes in plain words ----------
const isRule = (v) => v.chamber === 'house' && /^providing for (the )?consideration/i.test(v.billTitle || v.desc || '');
const isNomBill = (v) => /^PN/.test(v.bill || '');

// tier 0 = the vote on the thing itself; higher tiers are steps along the way.
function classify(v) {
  const q = v.question || '';
  if (v.kind === 'other' && /speaker/i.test(q)) return { tier: 0, label: 'Election of the Speaker', explain: 'Members name their choice for Speaker out loud. Here, yes means a vote for the winner, ' + v.result + ', and no means a vote for someone else.' };
  if (isRule(v)) {
    if (/previous question/i.test(q)) return { tier: 4, label: 'Procedure: ending debate on the rule', explain: 'A vote to stop debating the rule and vote on it. A no vote is often an attempt to bring up a different bill instead.' };
    return { tier: 4, label: 'Rule vote', explain: 'A "rule" sets the terms for debating other bills, like time limits and which changes may be offered. It is not a vote on those bills themselves.' };
  }
  if (/objections of the president/i.test(q)) return { tier: 0, label: 'Veto override', explain: 'A vote to override the President\'s veto. It needs two-thirds to succeed.' };
  if (v.kind === 'nomination') return { tier: 0, label: 'Confirmation', explain: 'The final vote to confirm or reject the nominee.' };
  if (v.kind === 'passage') {
    if (/suspend the rules/i.test(q)) return { tier: 0, label: 'Final vote (fast track)', explain: 'A fast-track vote that allows no changes and needs two-thirds to pass. Usually used for less contested bills.' };
    if (/concur/i.test(q)) return { tier: 0, label: 'Final vote on the Senate\'s version', explain: 'A vote to accept the version the Senate passed, which settles the bill in Congress.' };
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
  return { tier: 3, label: 'Procedure', explain: 'A procedural motion on this measure, described below by its sponsor. Some motions need 60 votes, so a majority can still fall short.' };
}

function passed(v) { return !/reject|fail|not agreed|not sustained|not invoked/i.test(v.result || ''); }
function outcome(v, c) {
  if (v.kind === 'other' && /speaker/i.test(v.question)) return v.result + ' elected with ' + v.yea + ' votes';
  const ok = passed(v);
  let word = ok ? 'Passed' : 'Failed';
  if (c.label === 'Confirmation') word = ok ? 'Confirmed' : 'Rejected';
  else if (c.tier === 2) word = ok ? 'Adopted' : 'Rejected';
  else if (c.tier >= 3) word = ok ? 'Agreed to' : 'Rejected';
  return word + ' ' + v.yea + ' to ' + v.nay;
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

// ---------- grouping an issue's votes into measures ----------
function groupKey(v) {
  if (isNomBill(v)) return 'pn:' + v.bill;
  const t = (v.billTitle || '').trim().replace(/\.$/, '').toLowerCase();
  if (t) return 't:' + t;
  if (v.bill) return 'b:' + v.bill;
  return 'v:' + v.id;
}
function groupTitle(vs) {
  const v = vs.find((x) => x.billTitle) || vs[0];
  if (isNomBill(v)) return (vs.find((x) => x.kind === 'nomination') || v).desc || billLabel(v.bill);
  if (v.billTitle) return v.billTitle.replace(/\.$/, '');
  if (v.kind === 'other') return v.question;
  return v.desc || v.question;
}
function buildGroups(votes) {
  const map = new Map();
  for (const v of votes) {
    const k = groupKey(v);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(v);
  }
  const groups = [];
  for (const [key, vs] of map) {
    for (const v of vs) v._c = classify(v);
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
    const bills = [...new Set(vs.map((v) => v.bill).filter(Boolean))];
    groups.push({ key, vs, tier, head, last, bills, title: groupTitle(vs) });
  }
  // Votes on the thing itself first; then measures Congress fought over most (more roll calls); then newest.
  groups.sort((a, b) => a.tier - b.tier || b.vs.length - a.vs.length || b.last.localeCompare(a.last));
  return groups;
}

// ---------- statements ----------
const KIND = {
  said: { word: 'Said', cls: 'said' },
  declined: { word: 'Declined to say', cls: 'dodge' },
  abstained: { word: 'Abstained', cls: 'dodge' },
  'voted-secret': { word: 'Secret ballot', cls: 'dodge' },
};
function indexStatements() {
  const ev = new Map();
  for (const st of S.statements) {
    if (st.event.kind === 'roll' && st.event.voteId) {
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
function stmtHTML(st, opts = {}) {
  const k = KIND[st.type] || { word: st.type, cls: 'said' };
  const w = stmtWho(st);
  const reactable = opts.react && w.m;
  return `<div class="stmt ${k.cls}">
    <p class="stmt-h"><span class="kind">${esc(k.word)}</span>${opts.noName ? '' : ` <b>${esc(w.name)}</b> <span class="tagp">${esc(w.tag)}</span>`}</p>
    ${st.quote ? `<blockquote>"${esc(st.quote)}"</blockquote>` : ''}
    <p class="stmt-s">${esc(st.summary)}</p>
    <p class="src">Source: <a href="${esc(st.source.url)}" rel="noopener" target="_blank">${esc(st.source.outlet)}</a>, ${esc(fmtDate(st.source.date))}</p>
    ${reactable ? reactHTML(st.id, w.m.id) : ''}
  </div>`;
}

// ---------- reactions ----------
const takeKey = (eventId, bioguide) => eventId + '~' + bioguide;
function reactHTML(eventId, bioguide) {
  const k = takeKey(eventId, bioguide);
  const cur = S.takes[k];
  return `<div class="react" role="group" aria-label="Your take">
    <button type="button" class="rbtn agree" data-act="react" data-k="${esc(k)}" data-v="a" aria-pressed="${cur === 'a'}">Agree</button>
    <button type="button" class="rbtn disagree" data-act="react" data-k="${esc(k)}" data-v="d" aria-pressed="${cur === 'd'}">Disagree</button>
  </div>`;
}

function takeLine(k, val) {
  const [eventId, bio] = k.split('~');
  const m = S.byId.get(bio);
  if (!m) return null;
  const who = fullName(m) + ' (' + tag(m) + ')';
  const lead = val === 'a' ? 'I agree with ' : 'I disagree with ';
  const v = voteById(eventId);
  if (v) {
    const p = posOf(v, bio);
    if (!posPast[p]) return null;
    const c = classify(v);
    const what = groupTitle([v]);
    const step = c.tier === 0 ? '' : ' (' + c.label.replace(/^Procedure: /, 'procedure, ').toLowerCase() + ')';
    return lead + who + ', who ' + posPast[p] + ' on ' + what + step + '. It ' + outcome(v, c).replace(/^(\w)/, (x) => x.toLowerCase()) + ' on ' + fmtDate(v.date) + '.';
  }
  const st = S.statements.find((x) => x.id === eventId);
  if (!st) return null;
  if (st.type === 'declined') return lead + who + ', who declined to say how they voted in the ' + st.event.title + '.';
  if (st.type === 'abstained') return lead + who + ', who abstained in the ' + st.event.title + '.';
  return lead + who + ' on the ' + st.event.title + (st.quote ? ': "' + st.quote + '"' : ': ' + st.summary);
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

// ---------- render: where ----------
function locComplete() {
  const { s, d } = S.view;
  if (!s) return false;
  return houseOf(s).length === 0 || d != null;
}

function renderWhere() {
  const el = $('#where');
  const { s, d } = S.view;
  if (locComplete() && !S.editingWhere) {
    const mm = myMembers();
    const place = STATES[s] + (repOf(s, d) ? (d === 0 ? ', at-large' : ', District ' + d) : '');
    el.className = 'panel where done';
    el.innerHTML = `<div class="where-row">
        <h2 id="where-h">Your members <span class="place">${esc(place)}</span></h2>
        <button type="button" class="btn plain small" data-act="edit-where">Change</button>
      </div>
      <ul class="mylist">${mm.map((m) => `<li><span><b>${esc(fullName(m))}</b> <span class="tagp" title="${esc(PARTY[m.party] || '')}">${esc(tag(m))}</span></span>${m.phone ? `<a class="call" href="tel:${esc(m.phone)}" aria-label="Call ${esc(fullName(m))}, ${esc(m.phone)}">Call</a>` : ''}</li>`).join('')}</ul>
      ${DELEGATE.has(s) ? `<p class="hint">${esc(STATES[s])} has no senators, and its delegate can vote only on some House votes.</p>` : ''}`;
    return;
  }
  el.className = 'panel where';
  const opts = Object.entries(STATES).map(([k, n]) => `<option value="${k}"${k === s ? ' selected' : ''}>${esc(n)}</option>`).join('');
  let dist = '';
  if (s) {
    const hs = houseOf(s);
    if (hs.length === 1) {
      dist = `<p class="hint">${esc(STATES[s])} has one House seat.</p>`;
    } else if (hs.length) {
      const f = S.districtFilter.trim().toLowerCase();
      const shown = hs.filter((m) => !f || String(m.district) === f || m.name.toLowerCase().includes(f));
      dist = `<div class="field">
        <label for="dfilter">Your House district</label>
        <p class="hint">Tap your district, or your representative if you know their name. Not sure? <a href="https://www.house.gov/representatives/find-your-representative" target="_blank" rel="noopener">Look it up by ZIP code at house.gov</a>.</p>
        ${hs.length > 8 ? `<input id="dfilter" type="search" inputmode="search" autocomplete="off" placeholder="District number or name" value="${esc(S.districtFilter)}">` : ''}
        <div class="dgrid" id="dgrid">${shown.map((m) => `<button type="button" class="dtile${m.district === d ? ' on' : ''}" data-act="pick-district" data-d="${m.district}"><span class="dn">${m.district === 0 ? 'AL' : m.district}</span><span class="dname">${esc(m.name)} <span class="tagp">${esc(m.party)}</span></span></button>`).join('') || '<p class="hint">No match.</p>'}</div>
      </div>`;
    }
  }
  el.innerHTML = `<h2 id="where-h">Where do you live?</h2>
    <div class="field"><label for="state">Your state</label>
      <select id="state"><option value="">Choose a state</option>${opts}</select></div>
    ${dist}`;
}

// ---------- render: issues ----------
function eventCounts(e) {
  const who = (x) => x.member || x.name;
  const dodgers = new Set(e.list.filter((x) => KIND[x.type] && KIND[x.type].cls === 'dodge').map(who));
  const sayers = new Set(e.list.filter((x) => x.type === 'said').map(who));
  return { said: sayers.size, dodged: dodgers.size };
}
function issueName(i) {
  if (i && i.startsWith('x:')) { const e = S.events.find((x) => x.key === i); return e ? e.title : i; }
  return i;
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
  const chip = (x) => `<button type="button" class="chip${cur === x.name ? ' on' : ''}" data-act="pick-issue" data-i="${esc(x.name)}" aria-pressed="${cur === x.name}">${esc(x.name)} <span class="n">${x.count}</span></button>`;
  const events = S.events.map((e) => {
    const c = eventCounts(e);
    return `<button type="button" class="eventcard${cur === e.key ? ' on' : ''}" data-act="pick-issue" data-i="${esc(e.key)}" aria-pressed="${cur === e.key}">
      <span class="ev-t">${esc(e.title)}</span>
      <span class="ev-s">${esc(fmtDate(e.date))}. There is no official record of who voted how. See what ${c.said} senators and senators-elect said, and who would not say.</span>
    </button>`;
  }).join('');
  el.innerHTML = `<h2 id="issues-h">${locComplete() ? 'Pick an issue' : 'And which issue?'}</h2>
    ${events ? `<div class="events"><p class="sub">In the news</p>${events}</div>` : ''}
    <p class="sub">Votes by issue</p>
    <div class="chips">${main.map(chip).join('')}</div>
    <p class="sub">Also</p>
    <div class="chips">${later.map(chip).join('')}</div>
    <p class="hint">Numbers are roll-call votes in both chambers since January 2025. Issues follow the Congress.gov policy area of each bill.</p>`;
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
  if (need.some((ch) => !S.votes[ch])) {
    el.innerHTML = `<div class="panel loading"><p>Loading ${need.filter((c) => !S.votes[c]).map((c) => (c === 'senate' ? 'Senate' : 'House')).join(' and ')} votes.</p></div>`;
    try { await Promise.all(need.map(loadChamber)); } catch (e) {
      el.innerHTML = `<div class="panel"><p>Could not load the vote data (${esc(e.message)}). Check your connection and reload the page.</p></div>`;
      return;
    }
    if (S.view.i !== i) return; // user moved on while loading
  }
  el.innerHTML = renderIssue(i, need);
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
    return `<tr>${name}<td>${c.Y}</td><td>${c.N}${c.P ? ` <span class="tagp">+${c.P} present</span>` : ''}</td><td>${c['-'] ? `<span class="hl">${c['-']}</span>` : '0'}</td></tr>`;
  }).join('');
  return `<table class="mtab"><caption>Your members on this issue, every roll call</caption><thead><tr><th scope="col"><span class="vh-only">Member</span></th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Missed</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function renderIssue(issue, chambers) {
  const mode = S.view.mode;
  const mine = myMembers();
  const votes = [];
  for (const ch of chambers) for (const v of S.votes[ch].votes) if (v.issue === issue) votes.push(v);
  const groups = buildGroups(votes);
  const stmtVotes = [...S.byVote.keys()];
  const stmtHere = votes.filter((v) => S.byVote.has(v.id)).length;
  const toggle = `<div class="seg" role="group" aria-label="Whose votes">
    <button type="button" data-act="mode" data-m="mine" aria-pressed="${mode === 'mine'}">Your members</button>
    <button type="button" data-act="mode" data-m="all" aria-pressed="${mode === 'all'}">Everyone</button></div>`;
  const shown = groups.slice(0, S.shown);
  return `${sharedTakeHTML()}
    <div class="res-head">
      <h2 id="res-h">${esc(issue)}</h2>
      <p class="sub">${votes.length} roll-call votes on ${groups.length} ${issue === 'Nominations' ? 'nominations' : 'measures'}, newest ${esc(fmtDate(groups.reduce((a, g) => (g.last > a ? g.last : a), '')))}. Final votes come first.</p>
      ${toggle}
    </div>
    ${mode === 'mine' && mine.length ? memberTable(mine, votes) : ''}
    <p class="coverage">Statements: we have collected public statements on ${stmtVotes.length} roll-call votes so far${stmtHere ? `, ${stmtHere} of them on this issue` : ', none on this issue yet'}. Missing statements mean we have not found one, not that none exists.</p>
    ${!votes.length ? '<p class="panel">No votes on this issue in the chambers shown.</p>' : ''}
    <div class="groups">${shown.map((g) => groupHTML(g, mine, mode)).join('')}</div>
    ${groups.length > S.shown ? `<button type="button" class="btn wide" data-act="more">Show ${Math.min(10, groups.length - S.shown)} more of ${groups.length - S.shown} remaining</button>` : ''}
    ${mode === 'mine' ? `<div class="seeall"><p>See how all 535 members voted on ${esc(issue)}, by party and by name.</p><button type="button" class="btn ink" data-act="mode" data-m="all">See everyone</button></div>` : ''}`;
}

function rowHTML(v, m) {
  const p = posOf(v, m.id);
  const can = !!posPast[p];
  return `<div class="row p${p === '-' ? 'X' : p === '.' ? 'O' : p}">
    <span class="mark" aria-hidden="true"></span>
    <p class="who"><b>${esc(fullName(m))}</b> <span class="tagp">${esc(tag(m))}</span></p>
    <p class="pos">${esc(posWords(p, m))}</p>
    ${can ? reactHTML(v.id, m.id) : ''}
  </div>`;
}

function miniRow(v, m) {
  const p = posOf(v, m.id);
  const cls = p === '-' ? 'X' : p === '.' ? 'O' : p;
  return `<span class="mini p${cls}"><span class="mark" aria-hidden="true"></span>${esc(m.last)}: <b>${esc(posWords(p, m).replace(/^Voted /, '').toLowerCase())}</b></span>`;
}

// seen: explanations already shown in this group, so ten amendments do not repeat the same paragraph.
function voteBlock(v, mine, mode, isHead, seen) {
  const c = v._c || classify(v);
  const chName = v.chamber === 'senate' ? 'Senate' : 'House';
  const purpose = v.desc && v.desc !== v.billTitle && !isNomBill(v) && v.desc.replace(/\.$/, '') !== groupTitle([v]) ? `<p class="purpose">${isHead ? 'Purpose, as written: ' : ''}${esc(v.desc)}</p>` : '';
  const who = mine.filter((m) => m.chamber === v.chamber);
  const stm = (S.byVote.get(v.id) || []).filter((st) => mode === 'all' || who.some((m) => m.id === st.member));
  let body = '';
  if (mode === 'mine') {
    if (isHead) body = who.map((m) => rowHTML(v, m)).join('');
    else if (who.length) body = `<p class="minis">${who.map((m) => miniRow(v, m)).join('')}</p>`;
  } else {
    body = isHead ? tallyHTML(v, mine) : tallyLine(v, mine);
  }
  const showExplain = c.explain && !(seen && seen.has(c.label));
  if (seen) seen.add(c.label);
  return `<div class="vote${isHead ? ' head' : ' sub'}">
    <p class="vh"><span class="ch">${chName}</span> <span class="lbl">${esc(c.label)}</span></p>
    <p class="vo"><b class="${passed(v) ? 'pass' : 'fail'}">${esc(outcome(v, c))}</b> on ${esc(fmtDate(v.date))}${v.bill ? `, ${esc(billLabel(v.bill))}` : ''}. <a href="${voteviewUrl(v)}" target="_blank" rel="noopener">Record</a></p>
    ${showExplain ? `<p class="explain">${esc(c.explain)}</p>` : ''}
    ${purpose}
    ${body}
    ${stm.map((st) => stmtHTML(st, { react: true })).join('')}
  </div>`;
}

function groupHTML(g, mine, mode) {
  const chambers = mode === 'all' ? ['senate', 'house'] : [...new Set(mine.map((m) => m.chamber))];
  const heads = chambers.map((ch) => g.head[ch]).filter(Boolean);
  // Show any vote with a statement up front, so what they said sits next to the vote it is about.
  const front = new Set(heads.map((v) => v.id));
  for (const v of g.vs) if (S.byVote.has(v.id) && chambers.includes(v.chamber)) front.add(v.id);
  const chOrder = (v) => (v.chamber === 'senate' ? 0 : 1);
  const frontVotes = g.vs.filter((v) => front.has(v.id)).sort((a, b) => a._c.tier - b._c.tier || chOrder(a) - chOrder(b) || b.date.localeCompare(a.date));
  const rest = g.vs.filter((v) => !front.has(v.id) && chambers.includes(v.chamber)).sort((a, b) => a._c.tier - b._c.tier || b.date.localeCompare(a.date));
  const noVoteChambers = mode === 'mine' ? chambers.filter((ch) => !g.head[ch]) : [];
  if (!frontVotes.length) return '';
  let missedRest = 0;
  if (mode === 'mine') for (const v of rest) for (const m of mine) if (m.chamber === v.chamber && posOf(v, m.id) === '-') missedRest++;
  const restKinds = summarizeKinds(rest);
  return `<article class="group">
    <h3 class="gt">${esc(g.title)}</h3>
    ${frontVotes.map((v) => voteBlock(v, mine, mode, true, null)).join('')}
    ${noVoteChambers.length ? `<p class="hint nochamber">${noVoteChambers.map((ch) => (ch === 'senate' ? 'The Senate' : 'The House')).join(' and ')} did not hold a recorded vote on this${noVoteChambers.includes('house') && isNomBill(g.vs[0]) ? ' (the House does not vote on nominations)' : ''}.</p>` : ''}
    ${rest.length ? `<details class="more" data-g="${esc(g.key)}">
      <summary>${rest.length} more ${rest.length === 1 ? 'vote' : 'votes'} on this: ${esc(restKinds)}${missedRest ? ` <span class="hl">${missedRest} missed by your members</span>` : ''}</summary>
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
  const votes = [];
  for (const ch of chambers) if (S.votes[ch]) for (const v of S.votes[ch].votes) if (v.issue === issue && groupKey(v) === det.dataset.g) votes.push(v);
  for (const v of votes) v._c = v._c || classify(v);
  const g = buildGroups(votes)[0];
  if (!g) return;
  const heads = new Set(chambers.map((ch) => g.head[ch] && g.head[ch].id));
  const rest = g.vs.filter((v) => !heads.has(v.id) && !S.byVote.has(v.id)).sort((a, b) => a._c.tier - b._c.tier || b.date.localeCompare(a.date));
  const seen = new Set();
  body.innerHTML = rest.map((v) => voteBlock(v, mine, mode, false, seen)).join('');
  body.dataset.filled = '1';
}

// ---------- everyone: tallies ----------
function tallyHTML(v, mine) {
  const d = S.votes[v.chamber];
  const t = {};
  const names = { Y: [], N: [], P: [], '-': [] };
  d.members.forEach((id, i) => {
    const p = v.pos[i];
    if (p === '.') return;
    const m = S.byId.get(id);
    const party = m ? m.party : '?';
    t[party] = t[party] || { Y: 0, N: 0, P: 0, '-': 0 };
    t[party][p]++;
    names[p].push(m);
  });
  const parties = ['D', 'R', 'I'].filter((p) => t[p]);
  const mineHere = mine.filter((m) => m.chamber === v.chamber);
  const yours = mineHere.length ? `<p class="yours">${mineHere.map((m) => `${esc(fullName(m))}: <b>${esc(posWords(posOf(v, m.id), m).toLowerCase())}</b>`).join('. ')}.</p>` : '';
  return `<table class="tally"><thead><tr><th scope="col">Party</th><th scope="col">Yes</th><th scope="col">No</th><th scope="col">Present</th><th scope="col">Did not vote</th></tr></thead>
    <tbody>${parties.map((p) => `<tr><th scope="row">${PARTY[p]}s</th><td>${t[p].Y}</td><td>${t[p].N}</td><td>${t[p].P}</td><td class="${t[p]['-'] ? 'hlc' : ''}">${t[p]['-']}</td></tr>`).join('')}</tbody></table>
    ${yours}
    <details class="names" data-v="${esc(v.id)}"><summary>All ${v.chamber === 'senate' ? 'senators' : 'House members'} by name</summary><div class="names-body"></div></details>`;
}
function tallyLine(v, mine) {
  const d = S.votes[v.chamber];
  const t = {};
  d.members.forEach((id, i) => {
    const p = v.pos[i];
    if (p === '.') return;
    const m = S.byId.get(id);
    const party = m ? m.party : '?';
    t[party] = t[party] || { Y: 0, N: 0, P: 0, '-': 0 };
    t[party][p]++;
  });
  return `<p class="tline">${['D', 'R', 'I'].filter((p) => t[p]).map((p) => `<span>${PARTY[p]}s: ${t[p].Y} yes, ${t[p].N} no${t[p]['-'] ? `, <span class="hl">${t[p]['-']} missed</span>` : ''}</span>`).join('')}</p>`;
}
function fillNames(det) {
  const body = det.querySelector('.names-body');
  if (!body || body.dataset.filled) return;
  const v = voteById(det.dataset.v);
  if (!v) return;
  const d = S.votes[v.chamber];
  const names = { Y: [], N: [], P: [], '-': [] };
  d.members.forEach((id, i) => { const p = v.pos[i]; if (names[p]) names[p].push(S.byId.get(id)); });
  const order = [['Y', 'Voted yes'], ['N', 'Voted no'], ['P', 'Voted present'], ['-', 'Did not vote']];
  body.innerHTML = order.filter(([p]) => names[p].length).map(([p, w]) => `<div class="nl"><p class="nl-h">${w} (${names[p].length})</p><ul>${names[p].filter(Boolean).sort((a, b) => a.state.localeCompare(b.state) || a.last.localeCompare(b.last)).map((m) => `<li>${esc(m.name)} <span class="tagp">${esc(tag(m))}</span></li>`).join('')}</ul></div>`).join('');
  body.dataset.filled = '1';
}

// ---------- the leader vote and other unrecorded events ----------
function renderEvent(ev) {
  const mode = S.view.mode;
  const mine = myMembers();
  const counts = eventCounts(ev);
  const isSenateDem = /senate democratic/i.test(ev.title);
  const eligible = (m) => m.chamber === 'senate' && (!isSenateDem || m.party === 'D' || m.party === 'I');
  const byMember = (id) => ev.list.filter((x) => x.member === id);

  const mineHTML = mine.map((m) => {
    const list = byMember(m.id);
    let body;
    if (m.chamber === 'house') body = `<p class="hint">House members do not vote in this.</p>`;
    else if (!eligible(m)) body = `<p class="hint">Not part of this vote. Only Senate Democrats and the independents who caucus with them chose this leader.</p>`;
    else if (!list.length) body = `<div class="row pX"><span class="mark" aria-hidden="true"></span><p class="who"><b>${esc(fullName(m))}</b></p><p class="pos">No public statement found</p></div><p class="hint">We have not found anything ${esc(m.last)} said about how they voted. That is not proof of silence; it is what we have collected so far.</p>`;
    else body = list.map((st) => stmtHTML(st, { react: true, noName: true })).join('');
    return `<div class="evm"><p class="msum-n"><b>${esc(fullName(m))}</b> <span class="tagp">${esc(tag(m))}</span></p>${body}</div>`;
  }).join('');

  let all = '';
  if (mode === 'all') {
    const sitting = ev.list.filter((x) => x.member);
    const elect = ev.list.filter((x) => !x.member);
    const silent = isSenateDem ? S.members.filter((m) => eligible(m) && !ev.list.some((x) => x.member === m.id)).sort((a, b) => a.last.localeCompare(b.last)) : [];
    const people = (list) => new Set(list.map((x) => x.member || x.name)).size;
    const sec = (h, list, note) => list.length ? `<section class="evsec"><h3>${esc(h)} (${people(list)})</h3>${note ? `<p class="hint">${esc(note)}</p>` : ''}${list.map((st) => stmtHTML(st, { react: true })).join('')}</section>` : '';
    all = `${sec('Declined to say or abstained', sitting.filter((x) => x.type !== 'said'), '')}
      ${sec('Said how they voted or whom they backed', sitting.filter((x) => x.type === 'said'), 'Statements made before the vote are pledges. The ballot was secret, so a pledge is not proof of the actual vote. Each summary says when they spoke.')}
      ${sec('Senators-elect', elect, 'Not yet sworn in, but they voted in this caucus election.')}
      ${silent.length ? `<section class="evsec"><h3>No public statement found (${silent.length})</h3><p class="hint">Senators in the caucus we have no sourced statement for yet. This is a gap in what we have collected, not a finding that they stayed silent.</p><ul class="silent">${silent.map((m) => `<li>${esc(fullName(m))} <span class="tagp">${esc(tag(m))}</span></li>`).join('')}</ul></section>` : ''}`;
  }
  const toggle = `<div class="seg" role="group" aria-label="Whose statements">
    <button type="button" data-act="mode" data-m="mine" aria-pressed="${mode === 'mine'}">Your senators</button>
    <button type="button" data-act="mode" data-m="all" aria-pressed="${mode === 'all'}">Everyone</button></div>`;
  return `${sharedTakeHTML()}
    <div class="res-head">
      <h2 id="res-h">${esc(ev.title)}</h2>
      <p class="sub">${esc(fmtDate(ev.date))}</p>
      ${toggle}
    </div>
    <div class="ledger">
      <div><p class="lk">Recorded</p><p class="lv">None</p><p class="ld">It was a secret ballot inside the caucus, so no official tally by name exists.</p></div>
      <div><p class="lk">Said</p><p class="lv">${counts.said}</p><p class="ld">People with a public statement, each with a source.</p></div>
      <div class="dodge"><p class="lk">Dodged</p><p class="lv">${counts.dodged}</p><p class="ld">Declined to say how they voted, or abstained.</p></div>
    </div>
    ${mode === 'mine' ? `<div class="evmine">${mineHTML}</div><div class="seeall"><p>See every senator in the caucus: who said what, who declined, and who we have nothing on.</p><button type="button" class="btn ink" data-act="mode" data-m="all">See everyone</button></div>` : all}`;
}

// ---------- shared takes ----------
function parseTakes(t) {
  if (!t) return [];
  return t.split(',').map((x) => { const [e, b, v] = x.split('~'); return e && b && (v === 'a' || v === 'd') ? [e + '~' + b, v] : null; }).filter(Boolean);
}
function sharedTakeHTML() {
  const list = parseTakes(S.view.t).map(([k, v]) => takeLine(k, v)).filter(Boolean);
  if (!list.length) return '';
  return `<aside class="shared"><h2>A take someone shared with you</h2><ul>${list.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    <p class="hint">Every vote below is from the public record. Tap Agree or Disagree to make your own take.</p>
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
    for (const ch of ['senate', 'house']) if (S.votes[ch]) for (const v of S.votes[ch].votes) if (v.issue === i) ids.add(v.id);
    for (const [vid, list] of S.byVote) for (const st of list) if (ids.has(vid)) ids.add(st.id);
  }
  return Object.entries(S.takes).filter(([k]) => ids.has(k.split('~')[0]));
}
function updateTakebar() {
  const bar = $('#takebar');
  const list = currentTakes();
  bar.hidden = !list.length;
  document.body.classList.toggle('hasbar', !!list.length);
  if (!list.length) return;
  const a = list.filter(([, v]) => v === 'a').length;
  const d = list.length - a;
  $('#takecount').innerHTML = `<b>Your take</b> ${a} agree, ${d} disagree`;
}
function shareText() {
  const list = currentTakes();
  const i = S.view.i;
  const topic = i.startsWith('x:') ? (S.events.find((e) => e.key === i) || {}).title : i;
  const lines = list.map(([k, v]) => takeLine(k, v)).filter(Boolean);
  const t = list.map(([k, v]) => k + '~' + v).join(',');
  const url = location.origin + location.pathname + hashFor({ t, mode: 'mine' });
  return { text: 'Where my members of Congress stand on ' + topic + ':\n\n' + lines.map((l) => '- ' + l).join('\n') + '\n\nSee the votes:', url, title: 'Where They Stand: ' + topic };
}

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
    S.districtFilter = '';
    const hs = s ? houseOf(s) : [];
    const d = hs.length === 1 ? hs[0].district : null;
    if (s && (hs.length <= 1)) { S.loc = { s, d }; store.set('wts-a-loc', S.loc); S.editingWhere = false; }
    S.editingWhere = !(s && hs.length <= 1);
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
  if (act === 'edit-where') { S.editingWhere = true; renderWhere(); const s = $('#state'); if (s) s.focus(); }
  else if (act === 'pick-district') {
    const d = +b.dataset.d;
    S.loc = { s: S.view.s, d }; store.set('wts-a-loc', S.loc);
    S.editingWhere = false; S.districtFilter = '';
    go({ d, t: null });
    const to = S.view.i ? $('#results') : $('#issues');
    setTimeout(() => { if (to) to.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); }, 30);
  }
  else if (act === 'edit-issue') { S.editingIssue = true; renderIssues(); const c = $('#issues .chip.on, #issues .eventcard.on'); if (c) c.focus(); }
  else if (act === 'pick-issue') {
    S.shown = 10; S.editingIssue = false;
    go({ i: b.dataset.i, mode: 'mine', t: null });
    setTimeout(() => {
      const r = locComplete() ? $('#results') : $('#where');
      if (r) r.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
      if (!locComplete()) { const st = $('#state'); if (st) st.focus({ preventScroll: true }); }
    }, 30);
  }
  else if (act === 'mode') {
    S.shown = 10;
    go({ mode: b.dataset.m });
    if (b.closest('.seeall')) setTimeout(() => { const r = $('#res-h'); if (r) r.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); }, 30);
  }
  else if (act === 'more') { S.shown += 10; renderResults(); }
  else if (act === 'clear-shared') go({ t: null });
  else if (act === 'react') {
    const k = b.dataset.k;
    const v = b.dataset.v;
    if (S.takes[k] === v) delete S.takes[k]; else S.takes[k] = v;
    store.set('wts-a-takes', S.takes);
    const grp = b.parentElement;
    grp.querySelectorAll('.rbtn').forEach((x) => x.setAttribute('aria-pressed', String(S.takes[k] === x.dataset.v)));
    updateTakebar();
  }
  else if (act === 'open-share') {
    const s = shareText();
    $('#sharetext').value = s.text + '\n' + s.url;
    $('#sharestatus').textContent = '';
    $('#sharebtn').hidden = !navigator.share;
    const dlg = $('#sharebox');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  else if (act === 'do-share') {
    const s = shareText();
    try { await navigator.share({ title: s.title, text: s.text, url: s.url }); $('#sharestatus').textContent = 'Shared.'; }
    catch (err) { if (err && err.name !== 'AbortError') $('#sharestatus').textContent = 'Sharing did not work here. Use Copy text instead.'; }
  }
  else if (act === 'do-copy') {
    const ta = $('#sharetext');
    let ok = false;
    try { await navigator.clipboard.writeText(ta.value); ok = true; } catch {
      try { ta.select(); ok = document.execCommand('copy'); } catch { ok = false; }
    }
    $('#sharestatus').textContent = ok ? 'Copied. Paste it anywhere.' : 'Select the text above and copy it.';
  }
});
window.addEventListener('hashchange', render);

function prefetch(s) {
  // Start loading the vote files this state needs while the person picks a district and issue.
  const run = () => {
    if (senatorsOf(s).length) loadChamber('senate').catch(() => {});
    if (houseOf(s).length) loadChamber('house').catch(() => {});
  };
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1500 }); else setTimeout(run, 300);
}

// ---------- boot ----------
(async function boot() {
  try {
    const [members, issues, meta, statements] = await Promise.all(['members.json', 'issues.json', 'meta.json', 'statements.json'].map(getJSON));
    S.members = members; S.issues = issues; S.meta = meta; S.statements = statements;
    for (const m of members) S.byId.set(m.id, m);
    indexStatements();
    $('#dataline').textContent = `Votes through ${fmtDate(meta.votesThrough.senate)} (Senate) and ${fmtDate(meta.votesThrough.house)} (House), 119th Congress. Source: Voteview.`;
    render();
    if (S.view.s) prefetch(S.view.s);
  } catch (e) {
    $('#where').innerHTML = `<p>Could not load the data (${esc(e.message)}). Reload the page to try again.</p>`;
  }
})();
