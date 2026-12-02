/* Where They Stand, version B: your take first.
   Flow: place + issue -> answer a short stack of real votes -> scorecard -> share. */
(() => {
'use strict';

const $ = (sel, el = document) => el.querySelector(sel);
const app = $('#app');
const KEY = 'wts-b';
const STACK = 8;

const S = {
  members: [], issues: [], meta: null, statements: [],
  votes: null,            // { list, byId, idx: { senate: {bioguide: i}, house: {...} } }
  state: '', district: null,
  takes: {},              // voteId -> 'y' | 'n' | 's' (skip). Stays on this device.
  shown: {},              // issue -> [voteId] listed this session without a take
  shared: null,           // a take opened from someone's link: { issue, state, district, takes }
  issue: null, stack: [], pos: 0,
};

/* ---------- storage (may be blocked; the page must still work) ---------- */
function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || '{}');
    S.state = d.state || '';
    S.district = d.district ?? null;
    S.takes = d.takes || {};
  } catch (e) { /* private mode or blocked storage */ }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ state: S.state, district: S.district, takes: S.takes })); } catch (e) {}
}

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = d => { const [y, m, day] = d.split('-').map(Number); return `${MONTHS[m - 1]} ${day}, ${y}`; };
const lowerFirst = s => s ? s[0].toLowerCase() + s.slice(1) : s;
const upperFirst = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const noDot = s => s.replace(/[.\s]+$/, '');
const times = n => n === 1 ? '1 time' : `${n} times`;
const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia', AS: 'American Samoa', GU: 'Guam', MP: 'Northern Mariana Islands', PR: 'Puerto Rico', VI: 'U.S. Virgin Islands' };

const getJSON = f => fetch(`../data/${f}.json`).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });

function memberTag(m) {
  const where = m.chamber === 'house' && m.district ? `${m.state}-${m.district}` : m.state;
  return `${m.party}-${where}`;
}
const title = m => (m.chamber === 'senate' ? 'Sen. ' : 'Rep. ') + m.name;

function myMembers(state, district) {
  const sens = S.members.filter(m => m.chamber === 'senate' && m.state === state).sort((a, b) => a.last.localeCompare(b.last));
  const rep = S.members.find(m => m.chamber === 'house' && m.state === state && m.district === district) || null;
  return { sens, rep, all: [...sens, ...(rep ? [rep] : [])] };
}
function districtsFor(state) {
  return S.members.filter(m => m.chamber === 'house' && m.state === state).sort((a, b) => a.district - b.district);
}

/* ---------- votes: load on demand, both chambers in parallel ---------- */
let votesPromise = null;
function loadVotes() {
  if (!votesPromise) {
    votesPromise = Promise.all([getJSON('votes-senate'), getJSON('votes-house')]).then(files => {
      const v = { list: [], byId: {}, idx: {} };
      for (const f of files) {
        const ch = f.votes[0].chamber;
        v.idx[ch] = {};
        f.members.forEach((id, i) => { v.idx[ch][id] = i; });
        for (const x of f.votes) { v.list.push(x); v.byId[x.id] = x; }
      }
      S.votes = v;
    }).catch(e => { votesPromise = null; throw e; });
  }
  return votesPromise;
}
// One character from the vote's position string: Y, N, P, '-' (did not vote), '.' (not in office), or null (no record).
function posOf(m, v) {
  const i = S.votes.idx[v.chamber][m.id];
  return i === undefined ? null : v.pos[i];
}

/* ---------- plain language for a roll call ---------- */
function subjectOf(v) {
  let t = v.billTitle || v.desc || v.bill || 'this measure';
  // House rule resolutions carry very long titles; the roll call description is the short form.
  if (v.chamber === 'house' && v.desc && v.kind !== 'amendment' && t.length > 140 && v.desc.length < t.length) t = v.desc;
  t = noDot(t.trim());
  const cra = t.match(/congressional disapproval(?: under chapter 8 of title 5, United States Code,)? of the rule (?:submitted|issued) by (?:the )?(.+?) relating to (.+)$/i);
  if (cra) return `a resolution to cancel a rule from the ${cra[1]} about ${cra[2].replace(/["“”‘’]|''/g, '').replace(/^the /, '')}`;
  const formal = t.match(/^An? (bill|act|joint resolution|concurrent resolution|executive resolution|resolution)\b(.*)$/i);
  if (formal) {
    const noun = formal[1].toLowerCase().replace(/^(joint|concurrent|executive) /, '');
    return `${noun === 'act' ? 'an' : 'a'} ${noun}${formal[2]}`;
  }
  const kind = /^(HR|S)\d/.test(v.bill || '') ? 'a bill' : 'a resolution';
  if (/^To [a-z]/.test(t)) return `${kind} ${lowerFirst(t)}`;
  // "Directing the President..." is a description; "Continuing Appropriations Act, 2026" is a name.
  if (/^[A-Z][a-z]+ing\b/.test(t) && !/\bAct\b/.test(t)) return `${kind} ${lowerFirst(t)}`;
  return 'the ' + t.replace(/^The /, '');
}

const NOTES = {
  cloture: 'Cloture is the vote to end debate. If it fails, the measure usually stalls.',
  proceed: 'A motion to proceed decides whether the Senate starts debating this at all.',
  table: 'To table something is to set it aside without a direct vote. A yes usually kills it.',
  discharge: 'A discharge motion pulls a measure out of committee so the full chamber can vote on it.',
  recommit: 'Sending a bill back to committee usually delays or changes it. It is often the last attempt to stop a bill.',
  previous: 'Ordering the previous question ends debate and blocks further changes.',
  amendment: 'An amendment changes the text before the final vote.',
  veto: 'Overriding a veto takes two thirds of the chamber.',
  suspend: 'Voted under a fast track that needs two thirds to pass.',
  generic: 'A procedure vote. It decides how the chamber handles the measure, not the measure itself.',
};

function plain(v) {
  const sub = subjectOf(v), q = v.question;
  const out = (lead, main, note) => ({ lead, main: upperFirst(noDot(main)) + '.', note: note || '' });
  if (v.kind === 'nomination') return out('Confirmation vote', `Confirm ${noDot(v.desc)}`);
  if (v.kind === 'amendment') {
    return v.desc
      ? out(`Proposed change to ${sub}`, v.desc, NOTES.amendment)
      : out('Proposed change', `An amendment to ${sub}`, NOTES.amendment);
  }
  if (v.kind === 'cloture') {
    const nom = v.issue === 'Nominations' && !v.billTitle;
    const what = nom ? `the nomination of ${noDot(v.desc)}` : sub;
    return /Motion to Proceed/i.test(q)
      ? out('Vote to end debate', `End debate on whether to take up ${what}`, NOTES.cloture)
      : out('Vote to end debate', `End debate on ${what} and move to a vote`, NOTES.cloture);
  }
  if (v.kind === 'passage') {
    if (/Objections of the President/i.test(q)) return out('Veto override', `Pass ${sub} over the President's veto`, NOTES.veto);
    if (/\bConcur\b/i.test(q)) return out('Final vote', `Accept the Senate's changes to ${sub}`);
    return out('Final vote', `Pass ${sub}`, /Suspend the Rules/i.test(q) ? NOTES.suspend : '');
  }
  if (/Motion to Proceed/i.test(q)) return out('Procedure vote', `Start debate on ${sub}`, NOTES.proceed);
  if (/Table/i.test(q)) return out('Procedure vote', `Set aside a motion on ${sub}`, NOTES.table);
  if (/Discharge/i.test(q)) return out('Procedure vote', `Pull ${sub} out of committee for a floor vote`, NOTES.discharge);
  if (/Recommit/i.test(q)) return out('Procedure vote', `Send ${sub} back to committee`, NOTES.recommit);
  if (/Previous Question/i.test(q)) return out('Procedure vote', `End debate and block further changes on ${sub}`, NOTES.previous);
  if (/Election of the Speaker/i.test(q)) return out('Leadership vote', 'Election of the Speaker of the House');
  return out('Procedure vote', `${q.replace(/^On (the )?/, '')} on ${sub}`, NOTES.generic);
}

const voteLink = v => `https://voteview.com/rollcall/R${v.chamber === 'senate' ? 'S' : 'H'}${v.congress}${String(v.roll).padStart(4, '0')}`;
const BILL = { HR: 'H.R.', S: 'S.', HJRES: 'H.J.Res.', SJRES: 'S.J.Res.', HCONRES: 'H.Con.Res.', SCONRES: 'S.Con.Res.', HRES: 'H.Res.', SRES: 'S.Res.' };
// Two votes can carry the same title (a resolution tried twice), so the bill number goes on the card too.
const billLabel = v => { const m = (v.bill || '').match(/^([A-Z]+)(\d+)$/); return m && BILL[m[1]] ? `${BILL[m[1]]} ${m[2]}` : ''; };
const chamberName = v => v.chamber === 'senate' ? 'Senate' : 'House';

/* ---------- which votes matter most on an issue ---------- */
const hasStatement = id => S.statements.some(s => s.event.kind === 'roll' && s.event.voteId === id);
function score(v) {
  const q = v.question;
  let w = { passage: 5, amendment: 4, nomination: 3, cloture: 2.5 }[v.kind];
  if (w === undefined) w = /Proceed|Table|Discharge|Recommit|Previous Question/i.test(q) ? 1.5 : 0.5;
  const total = v.yea + v.nay;
  const close = total ? 1 - Math.abs(v.yea - v.nay) / total : 0;   // a 50-50 vote says more than a 400-0 one
  return w + 3 * close + (hasStatement(v.id) ? 100 : 0);
}
// Best first, per chamber. At most two votes per bill, and one per kind unless they are amendments.
function ranked(issue, chamber) {
  const cand = S.votes.list.filter(v => v.issue === issue && v.chamber === chamber
    && !(v.kind === 'amendment' && !v.desc) && v.kind !== 'other');
  cand.forEach(v => { v._s ??= score(v); });
  cand.sort((a, b) => b._s - a._s || (a.date < b.date ? 1 : -1));
  const seen = {}, out = [];
  for (const v of cand) {
    const k = v.bill || v.id, e = (seen[k] ??= { n: 0, kinds: {} });
    const cap = v.kind === 'amendment' ? 2 : 1;
    if (e.n >= 2 || (e.kinds[v.kind] || 0) >= cap) continue;
    e.n++; e.kinds[v.kind] = (e.kinds[v.kind] || 0) + 1;
    out.push(v);
  }
  return out;
}
// The next short stack: unanswered votes, alternating chambers so each of your members is covered.
function nextStack(issue, takes, n = STACK) {
  const lists = [ranked(issue, 'senate'), ranked(issue, 'house')].map(l => l.filter(v => !takes[v.id]));
  if (!myMembers(S.state, S.district).sens.length) lists[0] = [];   // DC and the territories have no senators
  const out = [];
  while (out.length < n && (lists[0].length || lists[1].length)) {
    for (const l of lists) if (l.length && out.length < n) out.push(l.shift());
  }
  return out;
}

/* ---------- scoring a member against a take ---------- */
function tally(m, votes, takes) {
  const t = { with: 0, against: 0, present: 0, missed: 0, yes: 0, no: 0, out: 0, n: 0, norecord: false };
  for (const v of votes) {
    if (v.chamber !== m.chamber) continue;
    const p = posOf(m, v);
    if (p === null) { t.norecord = true; continue; }
    if (p === '.') { t.out++; continue; }
    t.n++;
    if (p === 'Y') t.yes++;
    if (p === 'N') t.no++;
    if (p === 'P') t.present++;
    if (p === '-') t.missed++;
    const mine = takes[v.id];
    if ((p === 'Y' || p === 'N') && (mine === 'y' || mine === 'n')) (p.toLowerCase() === mine ? t.with++ : t.against++);
  }
  return t;
}
const POS_WORD = { Y: 'Voted yes', N: 'Voted no', P: 'Voted present', '-': 'Did not vote', '.': 'Not in office' };
const POS_SHORT = { Y: 'Yes', N: 'No', P: 'Present', '-': 'Did not vote', '.': 'Not in office' };

/* ---------- the context a scorecard is drawn for (mine, or a shared one) ---------- */
function ctx() {
  if (S.shared) return { ...S.shared, readonly: true };
  return { issue: S.issue, state: S.state, district: S.district, takes: S.takes, readonly: false };
}
function listedVotes(c) {
  const ids = new Set((S.shown[c.issue] || []));
  for (const v of S.votes.list) if (v.issue === c.issue && c.takes[v.id]) ids.add(v.id);
  return [...ids].map(id => S.votes.byId[id]).filter(Boolean)
    .sort((a, b) => (b._s ?? score(b)) - (a._s ?? score(a)) || (a.date < b.date ? 1 : -1));
}
const answered = (votes, takes) => votes.filter(v => takes[v.id] === 'y' || takes[v.id] === 'n');

/* ---------- share link: the hash carries the whole take, nothing is sent anywhere ---------- */
function encodeTake(c) {
  const t = answered(listedVotes(c), c.takes).map(v => v.id.replace('119-', '') + c.takes[v.id]).join('.');
  return `#i=${encodeURIComponent(c.issue)}&at=${c.state}${c.district != null ? '-' + c.district : ''}&t=${t}`;
}
function parseHash() {
  const h = location.hash.slice(1);
  if (!h.startsWith('i=')) return null;
  const p = new URLSearchParams(h);
  const [state, d] = (p.get('at') || '').split('-');
  const takes = {};
  for (const part of (p.get('t') || '').split('.')) {
    const m = part.match(/^([sh])(\d+)([yn])$/);
    if (m) takes[`${m[1]}119-${m[2]}`] = m[3];
  }
  const issue = p.get('i');
  if (!S.issues.some(i => i.name === issue) || !Object.keys(takes).length) return null;
  return { issue, state: STATES[state] ? state : '', district: d === undefined || d === '' ? null : Number(d), takes };
}
const shareURL = c => location.origin + location.pathname + encodeTake(c);

/* ---------- statements ---------- */
const TYPE = {
  said: { label: 'Said', cls: 'said' },
  declined: { label: 'Declined to say', cls: 'dodged' },
  abstained: { label: 'Abstained', cls: 'dodged' },
  'voted-secret': { label: 'Secret ballot', cls: 'dodged' },
};
const stmtName = s => {
  const m = s.member && S.members.find(x => x.id === s.member);
  return m ? `${title(m)} (${memberTag(m)})` : (s.name || 'Unknown');
};
function stmtHTML(s, { name = true, recorded = '' } = {}) {
  const t = TYPE[s.type] || { label: s.type, cls: 'said' };
  return `<div class="stmt ${t.cls}">
    <div class="stmt-head"><span class="tag tag-${t.cls}">${esc(t.label)}</span>${name ? `<strong>${esc(stmtName(s))}</strong>` : ''}</div>
    ${recorded}
    <p>${esc(s.summary)}</p>
    ${s.quote ? `<blockquote>“${esc(s.quote)}”</blockquote>` : ''}
    <a class="src" href="${esc(s.source.url)}" target="_blank" rel="noopener">Source: ${esc(s.source.outlet)}, ${esc(fmtDate(s.source.date))}</a>
  </div>`;
}
const secretStatements = () => S.statements.filter(s => s.event.kind === 'other');

/* ---------- views ---------- */
let current = null;
function go(view, arg, push = true) {
  current = { view, arg };
  if (push) history.pushState(current, '', view === 'score' && S.votes ? encodeTake(ctx()) : location.pathname);
  VIEWS[view](arg);
  renderLoc();
  window.scrollTo(0, 0);
}
function renderLoc() {
  const b = $('#loc-btn');
  if (!S.state || current.view === 'home') { b.hidden = true; return; }
  b.hidden = false;
  b.textContent = S.state + (S.district ? '-' + S.district : '') + ' · change';
}
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2200);
}
const needsDistrict = () => S.state && districtsFor(S.state).length > 0 && S.district == null;
const placeReady = () => S.state && !needsDistrict();

const VIEWS = {};

VIEWS.home = () => {
  S.shared = null;
  const states = [...new Set(S.members.map(m => m.state))].sort((a, b) => STATES[a].localeCompare(STATES[b]));
  const secret = secretStatements();
  const dodges = secret.filter(s => s.type !== 'said').length;
  app.innerHTML = `
  <section class="hero">
    <h1>How would <em>you</em> have voted?</h1>
    <p>Answer a few real votes on an issue. Then see how often your two senators and your House member voted with you, and what they said or would not say.</p>
  </section>
  <section class="step">
    <h2><span class="num">1</span> Where do you live?</h2>
    <div class="place">
      <label>State<select id="st"><option value="">Choose a state</option>${states.map(s => `<option value="${s}">${esc(STATES[s])}</option>`).join('')}</select></label>
      <label id="dist-wrap">House district<select id="di"></select></label>
    </div>
    <div id="mine" class="mine"></div>
    <p class="fine">Saved on this device only.</p>
  </section>
  <section class="step">
    <h2><span class="num">2</span> Pick an issue</h2>
    <p id="issue-hint" class="hint"></p>
    <div class="issues" id="issues"></div>
  </section>
  <section class="step offrecord">
    <h2>Votes with no record</h2>
    <button class="card-link" data-go="secret">
      <span class="tag tag-dodged">Secret ballot</span>
      <strong>${esc(secret[0]?.event.title.replace(/ \(secret ballot\)/i, '') || 'Secret ballots')}</strong>
      <span>${secret[0] ? esc(fmtDate(secret[0].event.date)) + '. ' : ''}No roll call exists. ${secret.length} sourced statements so far, ${dodges} of them a refusal or an abstention.</span>
    </button>
  </section>`;

  const st = $('#st'), di = $('#di');
  st.value = S.state;
  const fillDistricts = () => {
    const ds = S.state ? districtsFor(S.state) : [];
    $('#dist-wrap').hidden = !S.state;
    // People rarely know their district number, so each option names the member too.
    di.innerHTML = (ds.length > 1 ? '<option value="">Choose a district</option>' : '') +
      ds.map(m => `<option value="${m.district}">${m.district === 0 ? 'At large' : 'District ' + m.district}: ${esc(m.name)}</option>`).join('');
    if (ds.length === 1) S.district = ds[0].district;
    else if (!ds.some(m => m.district === S.district)) S.district = null;
    di.value = S.district ?? '';
    di.disabled = ds.length <= 1;
  };
  const showMine = () => {
    const el = $('#mine');
    if (!S.state) { el.innerHTML = ''; return; }
    const { sens, rep } = myMembers(S.state, S.district);
    const row = m => `<li><strong>${esc(title(m))}</strong> <span>${memberTag(m)}</span></li>`;
    el.innerHTML = `<ul>${sens.map(row).join('')}${rep ? row(rep) : ''}</ul>` +
      (sens.length ? '' : `<p class="fine">${esc(STATES[S.state])} has no senators.</p>`);
  };
  const showIssues = () => {
    $('#issue-hint').textContent = placeReady() ? '' : (S.state ? 'Choose your district first.' : 'Choose your state first.');
    const meta = n => ['Nominations', 'Congress', 'Other'].includes(n);
    const list = [...S.issues.filter(i => !meta(i.name)), ...S.issues.filter(i => meta(i.name))];
    const TOP = 12;
    $('#issues').innerHTML = list.map((i, k) =>
      `<button class="issue${k >= TOP ? ' extra' : ''}" data-issue="${esc(i.name)}" ${placeReady() ? '' : 'disabled'}><span>${esc(i.name)}</span><small>${i.count} votes</small></button>`).join('')
      + (list.length > TOP ? `<button class="btn all-issues" id="all-issues">Show all ${list.length} issues</button>` : '');
    $('#all-issues') && ($('#all-issues').onclick = () => { $('#issues').classList.add('open'); });
  };
  fillDistricts(); showMine(); showIssues();
  st.onchange = () => { S.state = st.value; S.district = null; fillDistricts(); showMine(); showIssues(); save(); };
  di.onchange = () => { S.district = di.value === '' ? null : Number(di.value); showMine(); showIssues(); save(); };
};

async function startIssue(issue) {
  S.shared = null; S.issue = issue;
  app.innerHTML = '<p class="loading">Loading votes…</p>';
  try { await loadVotes(); } catch (e) { return fail(e); }
  S.stack = nextStack(issue, S.takes);
  S.pos = 0;
  const has = S.votes.list.some(v => v.issue === issue && S.takes[v.id] && S.takes[v.id] !== 's');
  if (!S.stack.length || has) return go('score');
  go('stack');
}

VIEWS.stack = () => {
  const v = S.stack[S.pos];
  if (!v) return go('score', null, false);
  const p = plain(v), n = S.stack.length;
  app.innerHTML = `
  <section class="stack">
    <div class="stack-top">
      <button class="link" id="back">${S.pos ? '← Previous' : '← Issues'}</button>
      <span class="issue-name">${esc(S.issue)}</span>
      <span class="count">${S.pos + 1} of ${n}</span>
    </div>
    <div class="dots" aria-hidden="true">${S.stack.map((x, i) => `<i class="${i < S.pos ? 'done' : i === S.pos ? 'now' : ''}"></i>`).join('')}</div>
    <article class="ballot" id="ballot">
      <div class="ballot-meta"><span class="tag tag-recorded">${chamberName(v)}</span><span>${esc(fmtDate(v.date))}${billLabel(v) ? ' · ' + billLabel(v) : ''}</span></div>
      <p class="lead">${esc(upperFirst(p.lead))}</p>
      <h1 class="q" id="q">${esc(p.main)}</h1>
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}
      <p class="fine"><a href="${voteLink(v)}" target="_blank" rel="noopener">Roll call ${v.roll} on Voteview</a></p>
    </article>
    <div class="answer">
      <p class="ask">How would you have voted?</p>
      <div class="btns">
        <button class="big yes" data-take="y">Yes</button>
        <button class="big no" data-take="n">No</button>
      </div>
      <button class="skip" data-take="s">Skip this one</button>
      <button class="link done-link" id="finish">See my scorecard now</button>
    </div>
  </section>`;
  const q = $('#q');
  if (q.textContent.length > 260) { q.classList.add('clamp'); q.onclick = () => q.classList.toggle('clamp'); q.title = 'Tap to read it all'; }
  $('#back').onclick = () => { if (S.pos) { S.pos--; VIEWS.stack(); } else go('home'); };
  $('#finish').onclick = () => go('score');
};

function answer(take) {
  const v = S.stack[S.pos];
  if (!v) return;
  S.takes[v.id] = take; save();
  S.pos++;
  if (S.pos >= S.stack.length) return go('score');
  const b = $('#ballot');
  b.classList.add('leave-' + take);
  setTimeout(VIEWS.stack, 140);
}

/* ----- scorecard ----- */
function memberCard(m, votes, c) {
  const mine = answered(votes, c.takes).filter(v => v.chamber === m.chamber);
  const all = votes.filter(v => v.chamber === m.chamber);
  const t = tally(m, mine.length ? mine : all, c.takes);
  const role = m.chamber === 'senate' ? 'Senator' : 'House member';
  let big, sub, bar = '';
  if (t.norecord && !t.n) { big = 'No record'; sub = 'We have no roll call data for this member yet.'; }
  else if (!all.length) { big = 'No votes'; sub = `No ${m.chamber === 'senate' ? 'Senate' : 'House'} votes in this list.`; }
  else if (!t.n) { big = 'Not in office'; sub = 'Was not in office for these votes.'; }
  else if (!mine.length) {
    big = `${t.yes} yes, ${t.no} no`;
    sub = `on ${t.n} listed ${t.n === 1 ? 'vote' : 'votes'}. Add your take below to compare.`;
  } else {
    big = `${t.with} of ${t.n}`;
    sub = `${t.n === 1 ? 'vote' : 'votes'} with you`;
    const seg = (n, cls) => n ? `<i class="${cls}" style="flex:${n}"></i>` : '';
    bar = `<div class="bar" role="img" aria-label="${t.with} with you, ${t.against} against you, ${t.present} present, ${t.missed} did not vote">${seg(t.with, 'w')}${seg(t.against, 'a')}${seg(t.present, 'p')}${seg(t.missed, 'm')}</div>
      <ul class="legend">
        <li class="w" data-n="with">With you <b>${t.with}</b></li>
        <li class="a" data-n="against">Against you <b>${t.against}</b></li>
        <li class="m" data-n="missed">Did not vote <b>${t.missed}</b></li>
        ${t.present ? `<li class="p">Present <b>${t.present}</b></li>` : ''}
      </ul>`;
  }
  const contact = [m.phone ? `<a href="tel:${esc(m.phone)}">Call ${esc(m.phone)}</a>` : '', m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener">Website</a>` : ''].filter(Boolean).join(' · ');
  return `<article class="mcard" data-member="${m.id}">
    <header><div><h3>${esc(m.name)}</h3><p>${role} · ${memberTag(m)}</p></div></header>
    <p class="score"><b>${big}</b> <span>${sub}</span></p>
    ${bar}
    ${!mine.length && t.n && t.missed ? `<p class="fine">Did not vote ${times(t.missed)}.</p>` : ''}
    ${t.out ? `<p class="fine">Not in office for ${t.out} of these.</p>` : ''}
    <p class="contact">${contact}</p>
  </article>`;
}

function voteRow(v, c, mine) {
  const p = plain(v), take = c.takes[v.id];
  const ms = v.chamber === 'senate' ? mine.sens : (mine.rep ? [mine.rep] : []);
  const cast = ms.map(m => posOf(m, v));
  const split = v.chamber === 'senate' && cast.length === 2 && 'YN'.includes(cast[0]) && 'YN'.includes(cast[1]) && cast[0] !== cast[1];
  const rel = pp => {
    if (!(take === 'y' || take === 'n') || !(pp === 'Y' || pp === 'N')) return pp === '-' ? 'miss' : '';
    return pp.toLowerCase() === take ? 'with' : 'against';
  };
  const relWord = { with: 'with you', against: 'against you', miss: '', '': '' };
  const stmts = S.statements.filter(s => s.event.kind === 'roll' && s.event.voteId === v.id);
  const myIds = new Set(ms.map(m => m.id));
  stmts.sort((a, b) => myIds.has(b.member) - myIds.has(a.member));
  const recordedFor = s => {
    const m = S.members.find(x => x.id === s.member);
    const pp = m && m.chamber === v.chamber ? posOf(m, v) : null;
    return pp && pp !== '.' ? `<p class="rec-line"><span class="tag tag-recorded">Recorded</span> ${POS_WORD[pp]} on this roll call.</p>` : '';
  };
  return `<li class="vrow${split ? ' is-split' : ''}" data-vote="${v.id}">
    <div class="vmeta"><span class="tag tag-recorded">${chamberName(v)}</span> ${esc(fmtDate(v.date))}${billLabel(v) ? ' · ' + billLabel(v) : ''}${split ? ' <span class="tag tag-split">Your senators split</span>' : ''}</div>
    <p class="vlead">${esc(upperFirst(p.lead))}</p>
    <p class="vq">${esc(p.main)}</p>
    <p class="vres">${esc(v.result)}: ${v.yea} yes, ${v.nay} no. <a href="${voteLink(v)}" target="_blank" rel="noopener">Roll call ${v.roll}</a></p>
    <div class="casts">
      <div class="cast you"><span>You</span>${c.readonly
        ? `<b>${take === 'y' ? 'Yes' : take === 'n' ? 'No' : 'Skipped'}</b>`
        : `<span class="tog"><button data-set="y" class="${take === 'y' ? 'on' : ''}" aria-pressed="${take === 'y'}">Yes</button><button data-set="n" class="${take === 'n' ? 'on' : ''}" aria-pressed="${take === 'n'}">No</button></span>`}</div>
      ${ms.map((m, i) => {
        const pp = cast[i], r = rel(pp);
        return `<div class="cast ${r}"><span>${esc(m.last)}</span><b>${pp === null ? 'No record' : POS_SHORT[pp]}</b>${relWord[r] ? `<em>${relWord[r]}</em>` : ''}</div>`;
      }).join('')}
    </div>
    ${stmts.length ? `<details class="vstmts"${stmts.some(s => myIds.has(s.member)) ? ' open' : ''}><summary>What members said about this vote (${stmts.length})</summary>${stmts.map(s => stmtHTML(s, { recorded: recordedFor(s) })).join('')}</details>` : ''}
  </li>`;
}

function shareText(c, votes, mine) {
  const mineVotes = answered(votes, c.takes);
  const lines = [`My take on ${c.issue}: ${mineVotes.length} real ${mineVotes.length === 1 ? 'vote' : 'votes'} in Congress.`];
  for (const m of mine.all) {
    const t = tally(m, mineVotes, c.takes);
    if (!t.n) continue;
    lines.push(`${title(m)} (${memberTag(m)}) voted with me ${t.with} of ${t.n}.${t.missed ? ` Did not vote ${times(t.missed)}.` : ''}`);
  }
  lines.push('See it and make your own:');
  return lines.join('\n');
}

VIEWS.score = () => {
  const c = ctx();
  if (!S.shown[c.issue] && !answered(listedVotes(c), c.takes).length && !c.readonly) S.shown[c.issue] = nextStack(c.issue, {}).map(v => v.id);
  const votes = listedVotes(c);
  const mine = myMembers(c.state, c.district);
  const mineVotes = answered(votes, c.takes);
  const n = mineVotes.length;
  const sv = mineVotes.filter(v => v.chamber === 'senate');
  const splits = mine.sens.length === 2 ? votes.filter(v => v.chamber === 'senate').filter(v => {
    const a = posOf(mine.sens[0], v), b = posOf(mine.sens[1], v);
    return a && b && 'YN'.includes(a) && 'YN'.includes(b) && a !== b;
  }) : [];
  const senVotes = votes.filter(v => v.chamber === 'senate').length;
  const more = c.readonly ? 0 : nextStack(c.issue, c.takes, 5).length;
  const issueStmtVotes = new Set(S.statements.filter(s => s.event.kind === 'roll').map(s => s.event.voteId));
  const stmtInIssue = S.votes.list.filter(v => v.issue === c.issue && issueStmtVotes.has(v.id)).length;
  const secret = secretStatements();
  const senIds = new Set(mine.sens.map(m => m.id));
  const mySecret = secret.filter(s => senIds.has(s.member));
  const where = c.state ? `${STATES[c.state]}${c.district ? ', district ' + c.district : ''}` : '';

  app.innerHTML = `
  ${c.readonly ? `<div class="banner"><p><strong>This is someone's shared take</strong> on ${esc(c.issue)}${where ? ', scored against the members for ' + esc(where) : ''}.</p><button class="btn" id="own">Make my own</button></div>` : ''}
  <section class="score-head">
    <p class="kicker">${esc(c.issue)}</p>
    <h1>${n ? `${c.readonly ? 'Their' : 'Your'} take on ${n} ${n === 1 ? 'vote' : 'votes'}` : 'How they voted'}</h1>
    ${n ? '' : `<p class="hint">You have not answered any votes yet. Tap Yes or No on a vote below, or <button class="link" id="resume">answer them one at a time</button>.</p>`}
  </section>
  ${!c.state ? '<p class="hint">This link has no location, so there are no members to score.</p>' : ''}
  <section class="mcards" id="mcards">${mine.all.map(m => memberCard(m, votes, c)).join('')}</section>
  ${mine.sens.length === 2 && senVotes ? `<p class="splitline" id="splitline">${splits.length
      ? `<span class="tag tag-split">Split</span> Your senators voted on opposite sides in <b>${splits.length}</b> of ${senVotes} Senate ${senVotes === 1 ? 'vote' : 'votes'} here.`
      : `Your senators did not vote on opposite sides in any of the ${senVotes} Senate ${senVotes === 1 ? 'vote' : 'votes'} here.`}</p>` : ''}
  ${c.state && !mine.sens.length ? `<p class="hint">${esc(STATES[c.state])} has no senators, so only House votes are scored.</p>` : ''}
  ${c.state && !mine.rep ? `<p class="hint">We have no current House member listed for this district.</p>` : ''}

  ${n ? `<section class="share" id="share">
    <h2>Share your take</h2>
    <pre id="share-text">${esc(shareText(c, votes, mine))}\n<span id="share-url">${esc(shareURL(c))}</span></pre>
    <div class="row"><button class="btn primary" id="share-btn">Share</button><button class="btn" id="copy-btn">Copy text</button></div>
    <p class="fine">The link carries your answers and the place you picked. Nothing is stored on a server.</p>
  </section>` : ''}

  <section class="votes">
    <h2><span class="tag tag-recorded">Recorded</span> The votes, one by one</h2>
    <ul class="vlist" id="vlist">${votes.map(v => voteRow(v, c, mine)).join('')}</ul>
    <div class="row wrap">
      ${more ? `<button class="btn primary" id="more">Answer ${more} more ${more === 1 ? 'vote' : 'votes'}</button>` : ''}
      <button class="btn" data-go="everyone">See everyone on this issue</button>
      <button class="btn" data-go="home">Pick another issue</button>
    </div>
  </section>

  <section class="words">
    <h2>What they said, and what they would not say</h2>
    <p class="hint">${stmtInIssue
      ? `We have collected statements for ${stmtInIssue} ${stmtInIssue === 1 ? 'vote' : 'votes'} on this issue so far. They sit under those votes above.`
      : 'We have not collected any statements for votes on this issue yet.'}
      Statements are gathered by hand, each with its source. So far there are ${S.statements.length} in all.</p>
    ${mine.sens.length ? `<div class="secret-box">
      <p class="kicker"><span class="tag tag-dodged">No recorded vote</span> ${esc(secret[0]?.event.title || '')}, ${secret[0] ? esc(fmtDate(secret[0].event.date)) : ''}</p>
      <p class="hint">A secret ballot leaves no roll call, so this never shows up in a voting record. All we can show is what each senator said in public.</p>
      ${mine.sens.map(m => {
        const own = mySecret.filter(s => s.member === m.id);
        return own.length ? own.map(s => stmtHTML(s)).join('')
          : `<div class="stmt none"><div class="stmt-head"><strong>${esc(title(m))} (${memberTag(m)})</strong></div><p>We have no sourced statement from this senator about this ballot.${m.party === 'R' ? ' It was a Democratic caucus election.' : ''}</p></div>`;
      }).join('')}
      <button class="btn" data-go="secret">See all ${secret.length} statements on this ballot</button>
    </div>` : `<button class="btn" data-go="secret">Secret ballot: see all ${secret.length} statements</button>`}
  </section>`;

  if (!c.readonly) history.replaceState(current, '', n ? encodeTake(c) : location.pathname);
};

/* ----- everyone on an issue ----- */
const EV = { chamber: 'senate', sort: 'with', q: '' };
VIEWS.everyone = () => {
  const c = ctx();
  const votes = listedVotes(c);
  const n = answered(votes, c.takes).length;
  app.innerHTML = `
  <section class="score-head">
    <button class="link" data-go="score">← Back to ${c.readonly ? 'the' : 'my'} scorecard</button>
    <p class="kicker">${esc(c.issue)}</p>
    <h1>Everyone's record</h1>
    <p class="hint">${n ? `Scored against ${c.readonly ? 'the shared' : 'your'} take on ${n} ${n === 1 ? 'vote' : 'votes'}.` : `Showing ${votes.length} listed votes. Answer some to see who voted with you.`} Tap a name to see each vote.</p>
  </section>
  <div class="ev-ctrl">
    <div class="seg" id="ev-ch"><button data-ch="senate">Senate</button><button data-ch="house">House</button></div>
    <select id="ev-sort" aria-label="Sort">
      ${n ? '<option value="with">Most often with you</option><option value="against">Most often against you</option>' : ''}
      <option value="missed">Most missed votes</option><option value="state">By state</option><option value="name">By name</option>
    </select>
    <input id="ev-q" type="search" placeholder="Name or state, like GA" aria-label="Filter by name or state">
  </div>
  <ul class="ev-list" id="ev-list"></ul>`;
  if (!n && (EV.sort === 'with' || EV.sort === 'against')) EV.sort = 'state';
  if (n && !['with', 'against', 'missed', 'state', 'name'].includes(EV.sort)) EV.sort = 'with';
  $('#ev-sort').value = EV.sort; $('#ev-q').value = EV.q;
  const draw = () => {
    [...$('#ev-ch').children].forEach(b => b.classList.toggle('on', b.dataset.ch === EV.chamber));
    const cv = votes.filter(v => v.chamber === EV.chamber);
    const scored = answered(cv, c.takes);
    const q = EV.q.trim().toLowerCase();
    let rows = S.members.filter(m => m.chamber === EV.chamber)
      .filter(m => !q || m.name.toLowerCase().includes(q) || m.state.toLowerCase() === q || (STATES[m.state] || '').toLowerCase().startsWith(q))
      .map(m => ({ m, t: tally(m, scored.length ? scored : cv, c.takes) }));
    const rate = (x, k) => x.t.n ? x.t[k] / x.t.n : -1;
    const by = {
      with: (a, b) => rate(b, 'with') - rate(a, 'with') || b.t.n - a.t.n,
      against: (a, b) => rate(b, 'against') - rate(a, 'against') || b.t.n - a.t.n,
      missed: (a, b) => b.t.missed - a.t.missed,
      state: (a, b) => a.m.state.localeCompare(b.m.state) || (a.m.district ?? 0) - (b.m.district ?? 0),
      name: () => 0,
    }[EV.sort];
    rows.sort((a, b) => by(a, b) || a.m.last.localeCompare(b.m.last));
    const seg = (k, cls) => k ? `<i class="${cls}" style="flex:${k}"></i>` : '';
    $('#ev-list').innerHTML = !cv.length ? `<li class="hint">No ${EV.chamber === 'senate' ? 'Senate' : 'House'} votes in this list.</li>` : rows.map(({ m, t }) => {
      const sum = !t.n ? (t.norecord ? 'No record' : 'Not in office')
        : scored.length ? `<b>${t.with}</b> of ${t.n} with you${t.missed ? ` · missed ${t.missed}` : ''}`
        : `${t.yes} yes · ${t.no} no${t.missed ? ` · missed ${t.missed}` : ''}`;
      const bar = !t.n ? '' : scored.length
        ? `<div class="bar sm">${seg(t.with, 'w')}${seg(t.against, 'a')}${seg(t.present, 'p')}${seg(t.missed, 'm')}</div>`
        : `<div class="bar sm">${seg(t.yes, 'y')}${seg(t.no, 'n')}${seg(t.present, 'p')}${seg(t.missed, 'm')}</div>`;
      return `<li><details data-m="${m.id}"><summary><span class="ev-name">${esc(m.name)} <small>${memberTag(m)}</small></span><span class="ev-sum">${sum}</span>${bar}</summary><div class="ev-detail"></div></details></li>`;
    }).join('') || '<li class="hint">No one matches that.</li>';
  };
  draw();
  $('#ev-ch').onclick = e => { if (e.target.dataset.ch) { EV.chamber = e.target.dataset.ch; draw(); } };
  $('#ev-sort').onchange = e => { EV.sort = e.target.value; draw(); };
  $('#ev-q').oninput = e => { EV.q = e.target.value; draw(); };
  // Per-vote detail is built only when a row is opened; 439 members times every vote is too much to draw up front.
  $('#ev-list').addEventListener('toggle', e => {
    const d = e.target;
    if (!d.open || d.dataset.done) return;
    d.dataset.done = 1;
    const m = S.members.find(x => x.id === d.dataset.m);
    $('.ev-detail', d).innerHTML = '<ul>' + votes.filter(v => v.chamber === m.chamber).map(v => {
      const pp = posOf(m, v), take = c.takes[v.id];
      const r = (take === 'y' || take === 'n') && (pp === 'Y' || pp === 'N') ? (pp.toLowerCase() === take ? 'with' : 'against') : (pp === '-' ? 'miss' : '');
      return `<li class="${r}"><b>${pp === null ? 'No record' : POS_SHORT[pp]}</b> ${esc(plain(v).main)} <small>${esc(fmtDate(v.date))}</small></li>`;
    }).join('') + '</ul>';
  }, true);
};

/* ----- the secret ballot: a vote with no record ----- */
VIEWS.secret = () => {
  const all = secretStatements();
  const ev = all[0]?.event;
  const mine = S.state ? new Set(myMembers(S.state, S.district).sens.map(m => m.id)) : new Set();
  const groups = [
    ['Would not say', 'Asked how they voted and declined to answer.', all.filter(s => s.type === 'declined')],
    ['Abstained', 'Said, or had their office say, that they voted for no one.', all.filter(s => s.type === 'abstained')],
    ['Said where they stood', 'A public statement, before or after the vote. The ballot was secret, so none of these can be checked against a record.', all.filter(s => s.type === 'said' || s.type === 'voted-secret')],
  ];
  const yours = all.filter(s => mine.has(s.member));
  const mySens = S.state ? myMembers(S.state, S.district).sens : [];
  const silent = mySens.filter(m => !all.some(s => s.member === m.id));
  app.innerHTML = `
  <section class="score-head">
    <button class="link" id="sback">← Back</button>
    <p class="kicker"><span class="tag tag-dodged">No recorded vote</span></p>
    <h1>${esc(ev ? ev.title.replace(/ \(secret ballot\)/i, '') : 'Secret ballots')}</h1>
    <p class="hint">${ev ? esc(fmtDate(ev.date)) + '. ' : ''}This was a secret ballot, so there is no roll call and no vote tracker can show it. What is left is what senators said in public, and what they refused to say. We have ${all.length} sourced statements so far. A senator who is not listed here has no statement we could source.</p>
  </section>
  ${mySens.length ? `<section class="sgroup yours"><h2>Your senators</h2>
    ${yours.map(s => stmtHTML(s)).join('')}
    ${silent.map(m => `<div class="stmt none"><div class="stmt-head"><strong>${esc(title(m))} (${memberTag(m)})</strong></div><p>We have no sourced statement from this senator about this ballot.${m.party === 'R' ? ' It was a Democratic caucus election.' : ''}</p></div>`).join('')}
  </section>` : ''}
  ${groups.filter(g => g[2].length).map(([h, sub, list]) => `<section class="sgroup"><h2>${h} <small>${list.length}</small></h2><p class="hint">${sub}</p>${list.map(s => stmtHTML(s)).join('')}</section>`).join('')}
  <section class="share">
    <h2>Share this</h2>
    <div class="row"><button class="btn primary" id="sshare">Share</button><button class="btn" id="scopy">Copy text</button></div>
  </section>`;
  $('#sback').onclick = () => history.length > 1 && history.state ? history.back() : go('home');
  const dodges = all.filter(s => s.type !== 'said').length;
  const text = `${ev ? ev.title : 'Secret ballot'}: no roll call exists. ${all.length} sourced statements on what senators said, ${dodges} of them a refusal or an abstention.`;
  const url = location.origin + location.pathname + '#secret';
  $('#sshare').onclick = () => share(text, url);
  $('#scopy').onclick = () => copy(text + '\n' + url);
};

/* ---------- share / copy ---------- */
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); return true; } catch (e) {}
  // Clipboard API can be blocked (http, old browsers): fall back to a selection the browser will copy.
  const ta = document.createElement('textarea');
  ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(ta); ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) {}
  ta.remove();
  toast(ok ? 'Copied' : 'Could not copy. Select the text and copy it by hand.');
  return ok;
}
async function share(text, url) {
  if (navigator.share) {
    try { await navigator.share({ text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copy(text + '\n' + url);
}

/* ---------- events ---------- */
app.addEventListener('click', e => {
  const t = e.target.closest('button, a');
  if (!t) return;
  if (t.dataset.issue) return startIssue(t.dataset.issue);
  if (t.dataset.take) return answer(t.dataset.take);
  if (t.dataset.go) return go(t.dataset.go);
  if (t.dataset.set) {
    const id = t.closest('[data-vote]').dataset.vote;
    S.takes[id] = S.takes[id] === t.dataset.set ? 's' : t.dataset.set;   // tapping the lit one clears it
    (S.shown[S.issue] ??= []).includes(id) || S.shown[S.issue].push(id);
    save();
    const y = window.scrollY; VIEWS.score(); window.scrollTo(0, y);
    return;
  }
  const c = ctx();
  if (t.id === 'share-btn') return share(shareText(c, listedVotes(c), myMembers(c.state, c.district)), shareURL(c));
  if (t.id === 'copy-btn') return copy(shareText(c, listedVotes(c), myMembers(c.state, c.district)) + '\n' + shareURL(c));
  if (t.id === 'more' || t.id === 'resume') {
    S.stack = nextStack(S.issue, t.id === 'resume' ? Object.fromEntries(Object.entries(S.takes).filter(([, v]) => v !== 's')) : S.takes, t.id === 'more' ? 5 : STACK);
    S.pos = 0;
    return go('stack');
  }
  if (t.id === 'own') {
    const issue = S.shared.issue;
    S.shared = null;
    if (placeReady()) return startIssue(issue);
    toast('Choose where you live first'); return go('home');
  }
});
$('#loc-btn').onclick = () => go('home');
$('#home-link').onclick = e => { e.preventDefault(); go('home'); };
document.addEventListener('keydown', e => {
  if (current?.view !== 'stack' || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = { y: 'y', n: 'n', s: 's', ArrowRight: 'y', ArrowLeft: 'n' }[e.key];
  if (k) answer(k);
});
window.addEventListener('popstate', e => {
  const st = e.state;
  if (!st) return boot(false);
  if ((st.view === 'stack' || st.view === 'score' || st.view === 'everyone') && (!S.votes || !ctx().issue)) return go('home', null, false);
  if (st.view === 'stack') S.pos = Math.min(S.pos, S.stack.length - 1);
  go(st.view, st.arg, false);
});
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#i=') || location.hash === '#secret') boot(false); });

function fail(e) {
  console.error(e);
  app.innerHTML = '<p class="hint">The vote data did not load. Check your connection and reload the page.</p>';
}

/* ---------- start ---------- */
async function boot(first = true) {
  try {
    if (first) {
      load();
      [S.members, S.issues, S.meta, S.statements] = await Promise.all(['members', 'issues', 'meta', 'statements'].map(getJSON));
      const m = S.meta;
      $('#foot').innerHTML = `Senate votes through ${esc(m.votesThrough.senate)}, House votes through ${esc(m.votesThrough.house)}. Votes from <a href="https://voteview.com/data" target="_blank" rel="noopener">Voteview</a>, bill topics from <a href="https://www.govinfo.gov/bulkdata/BILLSTATUS/119" target="_blank" rel="noopener">govinfo</a>, members from <a href="https://unitedstates.github.io/congress-legislators/" target="_blank" rel="noopener">congress-legislators</a>. Statements are collected by hand and each one links to its source. Your answers stay on this device.`;
    }
    if (location.hash === '#secret') { current = { view: 'secret' }; history.replaceState(current, ''); return go('secret', null, false); }
    const h = parseHash();
    if (h) {
      await loadVotes();
      for (const id of Object.keys(h.takes)) if (!S.votes.byId[id] || S.votes.byId[id].issue !== h.issue) delete h.takes[id];
      // My own link (same place, same answers) opens as mine and stays editable.
      const own = h.state === S.state && h.district === S.district
        && Object.entries(h.takes).every(([id, t]) => S.takes[id] === t)
        && S.votes.list.filter(v => v.issue === h.issue && (S.takes[v.id] === 'y' || S.takes[v.id] === 'n')).length === Object.keys(h.takes).length;
      if (own) { S.shared = null; S.issue = h.issue; } else S.shared = h;
      current = { view: 'score' }; history.replaceState(current, '');
      return go('score', null, false);
    }
    current = { view: 'home' }; history.replaceState(current, '');
    go('home', null, false);
  } catch (e) { fail(e); }
}
boot();
})();
