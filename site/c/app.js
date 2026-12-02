(() => {
'use strict';

const app = document.getElementById('app');
const D = { votes: {} };
let ui = { path: '', all: false, limit: 12 };
let seq = 0;

/* ---------- small helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fdate = d => { const p = String(d || '').slice(0, 10).split('-'); return p.length === 3 ? `${MON[+p[1] - 1]} ${+p[2]}, ${p[0]}` : esc(d); };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

const store = {
  get(k, dflt) { try { const v = localStorage.getItem(k); return v == null ? dflt : JSON.parse(v); } catch (e) { return dflt; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode: takes just won't persist */ } }
};
let place = store.get('wts-place', {}) || {};
let takes = store.get('wts-c-takes', {}) || {};

const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', DC: 'District of Columbia', AS: 'American Samoa', GU: 'Guam', MP: 'Northern Mariana Islands', PR: 'Puerto Rico', VI: 'U.S. Virgin Islands' };

const KIND = {
  passage: ['Final vote', 'A final vote on the bill or resolution itself.'],
  amendment: ['Change to the bill', 'A vote on changing part of a bill, not on the bill itself.'],
  cloture: ['Vote to end debate', 'A vote to end debate and move toward a final vote. On most bills it needs 60 yes votes.'],
  procedural: ['Procedure step', 'A procedure step, such as whether to take a bill up, set it aside or send it back. Not the final vote, and a yes here is not always a yes on the bill.'],
  nomination: ['Confirm a nominee', 'A vote to confirm a person the President picked for a job.'],
  other: ['Other vote', '']
};
const POS = { Y: ['Voted yes', 'y'], N: ['Voted no', 'n'], P: ['Voted present', 'p'], '-': ['Did not vote', 'x'], '.': ['Not in office', 'o'] };
const isKey = v => v.kind === 'passage' || v.kind === 'nomination';

/* ---------- data ---------- */
const load = f => fetch(`../data/${f}.json`).then(r => { if (!r.ok) throw new Error(`${f}.json: ${r.status}`); return r.json(); });

async function base() {
  if (D.ready) return;
  const [members, statements, issues, meta] = await Promise.all([load('members'), load('statements'), load('issues'), load('meta')]);
  D.members = members; D.statements = statements; D.issues = issues; D.meta = meta;
  D.byId = new Map(members.map(m => [m.id, m]));
  D.stById = new Map(statements.map(s => [s.id, s]));
  D.ready = true;
  foot();
}
// Vote files are ~0.6 MB each, so a chamber is only fetched when a view needs it.
function votes(ch) {
  if (!D.votes[ch]) {
    D.votes[ch] = load(`votes-${ch}`).then(d => {
      d.idx = new Map(d.members.map((id, i) => [id, i]));
      d.byId = new Map(d.votes.map(v => [v.id, v]));
      d.votes.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.roll - a.roll));
      return d;
    });
  }
  return D.votes[ch];
}
const chOf = voteId => (voteId[0] === 's' ? 'senate' : 'house');

/* ---------- people ---------- */
const title = m => (m.chamber === 'senate' ? 'Sen.' : 'Rep.');
const tag = m => `${m.party}-${m.state}${m.chamber === 'house' ? (m.district ? '-' + m.district : ' at large') : ''}`;
const full = m => `${title(m)} ${m.name} (${tag(m)})`;
const mine = m => !!place.state && m.state === place.state && (m.chamber === 'senate' || String(m.district) === String(place.district) || repsOf(place.state).length === 1);
const repsOf = st => D.members.filter(m => m.chamber === 'house' && m.state === st).sort((a, b) => a.district - b.district);
function myMembers(ch) {
  if (!place.state) return [];
  return D.members.filter(m => mine(m) && (!ch || m.chamber === ch)).sort((a, b) => (a.chamber < b.chamber ? 1 : a.chamber > b.chamber ? -1 : a.last.localeCompare(b.last)));
}
const byMineThenLast = (a, b) => (mine(b) - mine(a)) || a.last.localeCompare(b.last);
const whoHtml = m => `<span class="who"><a href="#/m/${m.id}">${esc(title(m))} ${esc(m.name)}</a><span class="tag">${esc(tag(m))}</span>${mine(m) ? '<span class="you">yours</span>' : ''}</span>`;
const stName = s => { const m = s.member && D.byId.get(s.member); return m ? m.name : (s.name || 'Unknown'); };
const stLast = s => { const m = s.member && D.byId.get(s.member); return m ? m.last : (s.name || '').split(' ').pop(); };
const stWho = s => { const m = s.member && D.byId.get(s.member); return m ? whoHtml(m) : `<span class="who">${esc(s.name || 'Unknown')}<span class="tag">not a sitting member</span></span>`; };

/* ---------- events that are not roll calls (the secret ballot) ---------- */
function events() {
  if (D.events) return D.events;
  const map = new Map();
  for (const s of D.statements) {
    if (s.event.kind === 'roll') continue;
    const k = slug(s.event.title);
    if (!map.has(k)) map.set(k, { slug: k, title: s.event.title, date: s.event.date, items: [] });
    map.get(k).items.push(s);
  }
  for (const ev of map.values()) {
    // Who could have spoken: for a Senate Democratic caucus vote, sitting senators who are Democrats or independents.
    ev.scope = /senate democratic/i.test(ev.title) ? D.members.filter(m => m.chamber === 'senate' && (m.party === 'D' || m.party === 'I')) : null;
    ev.said = ev.items.filter(s => s.type === 'said' || s.type === 'voted-secret');
    ev.dodged = ev.items.filter(s => s.type === 'declined' || s.type === 'abstained');
    const have = new Set(ev.items.map(s => s.member).filter(Boolean));
    ev.none = ev.scope ? ev.scope.filter(m => !have.has(m.id)) : [];
  }
  D.events = [...map.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
  return D.events;
}
const evLink = s => (s.event.kind === 'roll' && s.event.voteId ? `#/v/${s.event.voteId}` : `#/e/${slug(s.event.title)}`);
const eventCount = () => new Set(D.statements.map(s => s.event.voteId || s.event.title)).size;

/* ---------- vote wording ---------- */
function vTitle(v) {
  if (v.kind === 'amendment') return v.desc || `Amendment to ${v.billTitle || v.bill || 'a bill'}`;
  return v.billTitle || v.desc || v.question;
}
function vMeta(v) {
  const k = KIND[v.kind] || KIND.other;
  const label = v.kind === 'other' ? v.question : k[0];
  return `${fdate(v.date)} · ${v.chamber === 'senate' ? 'Senate' : 'House'} · ${label}${v.bill && v.issue !== 'Nominations' ? ' · ' + v.bill : ''}`;
}
const vResult = v => `${v.result}. ${v.yea} yes, ${v.nay} no`;

/* ---------- my take ---------- */
// Keys: r~<voteId> (the outcome), v~<voteId>~<memberId>, s~<statementId>, n~<eventSlug>~<memberId>
function takeBox(key) {
  const t = takes[key];
  const none = key[0] === 'n';
  const a = none ? 'Fine by me' : 'Agree';
  const d = none ? 'Should say' : 'Disagree';
  return `<div class="take" data-key="${esc(key)}"><span class="lbl">My take</span>` +
    `<button type="button" class="tk${t === 'a' ? ' on' : ''}" data-t="a" aria-pressed="${t === 'a'}">${a}</button>` +
    `<button type="button" class="tk${t === 'd' ? ' on' : ''}" data-t="d" aria-pressed="${t === 'd'}">${d}</button>` +
    (t ? `<button type="button" class="sh" data-share="${esc(key)}">Share</button>` : '') + `</div>`;
}
// Plain sentence for a take. Returns null if the data it needs is not loaded.
function describe(key, t, voice) {
  const p = key.split('~');
  const I = voice === 'they' ? 'Someone' : 'I';
  const verb = t === 'a' ? (voice === 'they' ? 'agrees' : 'agree') : (voice === 'they' ? 'disagrees' : 'disagree');
  if (p[0] === 'v') {
    const m = D.byId.get(p[2]); const dv = D.loaded && D.loaded[chOf(p[1])];
    const v = dv && dv.byId.get(p[1]);
    if (!m || !v) return null;
    const c = v.pos[dv.idx.get(m.id)];
    const did = { Y: 'voted yes on', N: 'voted no on', P: 'voted present on', '-': 'did not vote on' }[c];
    if (!did) return null;
    return { text: `${I} ${verb} with ${full(m)}, who ${did} "${vTitle(v)}" (${(KIND[v.kind] || KIND.other)[0].toLowerCase()}, ${fdate(v.date)}).`, hash: `#/v/${v.id}` };
  }
  if (p[0] === 'r') {
    const dv = D.loaded && D.loaded[chOf(p[1])]; const v = dv && dv.byId.get(p[1]);
    if (!v) return null;
    return { text: `${I} ${verb} with the outcome of this ${v.chamber === 'senate' ? 'Senate' : 'House'} vote: "${vTitle(v)}" (${(KIND[v.kind] || KIND.other)[0].toLowerCase()}, ${fdate(v.date)}). ${vResult(v)}.`, hash: `#/v/${v.id}` };
  }
  if (p[0] === 's') {
    const s = D.stById.get(p[1]); if (!s) return null;
    const m = s.member && D.byId.get(s.member);
    return { text: `${I} ${verb} with ${m ? full(m) : stName(s)} on the ${s.event.title}. On record: ${s.summary} Source: ${s.source.outlet}.`, hash: evLink(s) };
  }
  if (p[0] === 'n') {
    const ev = events().find(e => e.slug === p[1]); const m = D.byId.get(p[2]);
    if (!ev || !m) return null;
    const tail = t === 'a' ? (voice === 'they' ? 'Someone is fine with that.' : 'I am fine with that.') : (voice === 'they' ? 'Someone thinks they should say where they stand.' : 'I think they should say where they stand.');
    return { text: `Where They Stand found no public statement from ${full(m)} on the ${ev.title}. ${tail}`, hash: `#/e/${ev.slug}` };
  }
  return null;
}
const shareUrl = (hash, t, key) => `${location.origin}${location.pathname}${hash}?t=${t}.${enc(key)}`;

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200);
}
async function share(text, url) {
  if (navigator.share) {
    try { await navigator.share({ text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const all = `${text} ${url}`;
  try { await navigator.clipboard.writeText(all); toast('Copied. Paste it anywhere.'); return; } catch (e) { /* fall through to a box the person can copy from */ }
  const box = document.createElement('div');
  box.className = 'sharebox';
  box.innerHTML = `<textarea readonly></textarea><button type="button" class="tk">Close</button>`;
  box.querySelector('textarea').value = all;
  box.querySelector('button').onclick = () => box.remove();
  document.body.appendChild(box);
  box.querySelector('textarea').select();
}

/* ---------- shared row builders ---------- */
const posPill = c => `<span class="pos ${POS[c][1]}">${POS[c][0]}</span>`;
function memberVoteLine(v, dv, m) {
  const c = v.pos[dv.idx.get(m.id)];
  if (c == null) return '';
  const key = `v~${v.id}~${m.id}`;
  return `<li class="mrow" data-row="${key}">${whoHtml(m)}${posPill(c)}${c === '.' ? '' : takeBox(key)}</li>`;
}
function ledgerVoteRow(v, dv, m) {
  const c = v.pos[dv.idx.get(m.id)];
  const key = `v~${v.id}~${m.id}`;
  const q = isKey(v) ? '' : ` · ${esc(v.question)}`;
  return `<li class="row" data-row="${key}"><div class="meta">${esc(vMeta(v))}${q}</div>` +
    `<a class="ttl" href="#/v/${v.id}">${esc(vTitle(v))}</a>` +
    `<div class="line">${posPill(c)}<span>${esc(vResult(v))}</span></div>${takeBox(key)}</li>`;
}
const BADGE = { declined: ['d', 'Declined to say'], abstained: ['d', 'Abstained'], 'voted-secret': ['s', 'Secret ballot'] };
function stRow(s, o = {}) {
  const key = `s~${s.id}`;
  const m = s.member && D.byId.get(s.member);
  const b = BADGE[s.type];
  return `<li class="row${m && mine(m) ? ' yours' : ''}" data-row="${key}">` +
    (o.who === false ? '' : stWho(s)) +
    (o.event ? `<div class="meta"><a href="${evLink(s)}">${esc(s.event.title)}</a> · ${fdate(s.event.date)}</div>` : '') +
    (b ? `<span class="badge ${b[0]}">${b[1]}</span>` : '') +
    `<p class="sum">${esc(s.summary)}</p>` +
    (s.quote ? `<blockquote>&ldquo;${esc(s.quote)}&rdquo;</blockquote>` : '') +
    `<a class="src" href="${esc(s.source.url)}" target="_blank" rel="noopener">Source: ${esc(s.source.outlet)}, ${fdate(s.source.date)}</a>` +
    takeBox(key) + `</li>`;
}
const col = (cls, id, name, count, sub, body) => `<section class="col ${cls}" id="${id}"><header><h2>${name}<small>${count}</small></h2><p>${sub}</p></header>${body}</section>`;
const jump = items => `<nav class="jump" aria-label="Jump to">${items.map(i => `<button type="button" class="${i[0]}" data-jump="${i[1]}"><b>${i[3]}</b><span>${i[2]}</span></button>`).join('')}</nav>`;
const collectedNote = () => `We have hand-collected sourced statements for ${plural(eventCount(), 'event', 'events')} so far. A blank here is a gap in our collection, not a finding about the member.`;
const filterSeg = () => `<div class="seg" role="group" aria-label="Which votes"><button type="button" data-all="0" class="${ui.all ? '' : 'on'}">Final votes</button><button type="button" data-all="1" class="${ui.all ? 'on' : ''}">All votes</button></div>`;
const moreBtn = (shown, total) => (total > shown ? `<button type="button" class="morebtn" data-more="1">Show more (${total - shown} left)</button>` : '');
const issueSelect = cur => `<label class="pick"><select id="issuepick" aria-label="Issue"><option value="">All issues</option>${D.issues.map(i => `<option value="${esc(i.name)}"${i.name === cur ? ' selected' : ''}>${esc(i.name)} (${i.count})</option>`).join('')}</select></label>`;

function sharedBanner(q) {
  if (!q.t) return '';
  const t = q.t[0], key = q.t.slice(2);
  if ((t !== 'a' && t !== 'd') || !key) return '';
  const d = describe(key, t, 'they');
  if (!d) return '';
  ui.hl = key;
  return `<div class="shared"><b>A take shared with you</b>${esc(d.text)} Tap your own take on the highlighted row below.</div>`;
}

/* ---------- views ---------- */
function home() {
  const ev = events()[0];
  const mm = myMembers();
  const states = [...new Set(D.members.map(m => m.state))].sort((a, b) => (STATES[a] || a).localeCompare(STATES[b] || b));
  const reps = place.state ? repsOf(place.state) : [];
  const top = D.issues.filter(i => i.name !== 'Other').slice(0, 12), rest = D.issues.filter(i => !top.includes(i));
  const chip = i => `<a href="#/i/${enc(i.name)}">${esc(i.name)}<small>${i.count}</small></a>`;
  const people = new Set(ev ? ev.said.map(s => s.member || s.name) : []).size;
  document.title = 'Where They Stand: voted, said, dodged';
  app.innerHTML = `
  <section class="hero">
    <p class="kicker">U.S. Congress, on the record and off it</p>
    <h1><span class="w1">Voted. </span><span class="w2">Said. </span><span class="w3">Dodged.</span></h1>
    <p class="lede">Three kinds of evidence about your members of Congress, kept apart: how they voted, what they said, and what they left blank.</p>
  </section>
  ${ev ? `<a class="lead" href="#/e/${ev.slug}">
    <p class="kicker">The vote no tracker can show · ${fdate(ev.date)}</p>
    <h2>${esc(ev.title)}</h2>
    <p>There is no roll call for a secret ballot. So here is what each senator has said about it, with sources, and who has not said.</p>
    <div class="tiles">
      <div class="tile s"><b>${people}</b><span>said where they stood</span></div>
      <div class="tile d"><b>${new Set(ev.dodged.filter(s => s.type === 'abstained').map(s => s.member || s.name)).size}</b><span>abstained</span></div>
      <div class="tile d"><b>${new Set(ev.dodged.filter(s => s.type === 'declined').map(s => s.member || s.name)).size}</b><span>declined to say</span></div>
      <div class="tile n"><b>${ev.none.length}</b><span>no public statement found by us</span></div>
    </div>
    <span class="go">See who said what</span>
  </a>` : ''}
  <h2 class="sec">Start with a person or an issue</h2>
  <div class="entry">
    <div class="field">
      <label for="q">Find any member by name</label>
      <input id="q" type="search" placeholder="Try Warren, Ossoff, or a state" autocomplete="off">
      <div class="results" id="results"></div>
    </div>
    <div class="field">
      <label for="st">Or pick your state</label>
      <div class="two">
        <select id="st"><option value="">State</option>${states.map(s => `<option value="${s}"${s === place.state ? ' selected' : ''}>${esc(STATES[s] || s)}</option>`).join('')}</select>
        <select id="dist" ${reps.length > 1 ? '' : 'disabled'} aria-label="House district"><option value="">${reps.length > 1 ? 'House district' : (place.state ? 'One House seat' : 'District')}</option>${reps.length > 1 ? reps.map(r => `<option value="${r.district}"${String(r.district) === String(place.district) ? ' selected' : ''}>District ${r.district}: ${esc(r.name)}</option>`).join('') : ''}</select>
      </div>
      ${mm.length ? `<div class="mine">${mm.map(m => `<a href="#/m/${m.id}"><span>${esc(title(m))} ${esc(m.name)}</span><span class="tag">${esc(tag(m))}</span></a>`).join('')}</div>` : ''}
      <p class="note">${place.state ? (reps.length > 1 && !place.district ? 'Add your House district to see your representative too. ' : '') + 'Remembered on this device only.' : 'Your pick stays on this device. Your members then show first everywhere.'}</p>
    </div>
    <div class="field wide">
      <label>Pick an issue to see the key votes</label>
      <div class="issues">${top.map(chip).join('')}</div>
      <details class="more"><summary>${rest.length} more issues</summary><div class="issues">${rest.map(chip).join('')}</div></details>
      <p class="note">Issues are the policy areas Congress.gov assigns to each bill. The number is how many recorded votes we have.</p>
    </div>
  </div>`;
  const q = document.getElementById('q'), res = document.getElementById('results');
  q.addEventListener('input', () => {
    const words = q.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!words.length) { res.innerHTML = ''; return; }
    const hit = D.members.filter(m => { const h = `${m.name} ${m.first} ${m.last} ${m.state} ${STATES[m.state] || ''}`.toLowerCase(); return words.every(w => h.includes(w)); })
      .sort((a, b) => (a.chamber < b.chamber ? 1 : a.chamber > b.chamber ? -1 : a.last.localeCompare(b.last))).slice(0, 8);
    res.innerHTML = hit.length ? hit.map(m => `<a href="#/m/${m.id}"><span>${esc(title(m))} ${esc(m.name)}</span><span class="tag">${esc(tag(m))}</span></a>`).join('') : '<div class="nores">No current member matches that.</div>';
  });
  document.getElementById('st').addEventListener('change', e => { place = { state: e.target.value, district: '' }; store.set('wts-place', place); home(); });
  document.getElementById('dist').addEventListener('change', e => { place.district = e.target.value; store.set('wts-place', place); home(); });
}

function eventView(sl, q) {
  const ev = events().find(e => e.slug === sl);
  if (!ev) return notFound();
  document.title = `${ev.title} | Where They Stand`;
  const said = ev.said.slice().sort((a, b) => { const ma = a.member && D.byId.get(a.member), mb = b.member && D.byId.get(b.member); return ((mb && mine(mb)) - (ma && mine(ma))) || stLast(a).localeCompare(stLast(b)); });
  const dodged = ev.dodged.slice().sort((a, b) => (a.type < b.type ? -1 : a.type > b.type ? 1 : stLast(a).localeCompare(stLast(b))));
  const none = ev.none.slice().sort(byMineThenLast);
  const my = myMembers('senate');
  const status = m => {
    if (ev.scope && !ev.scope.includes(m)) return 'Not in this caucus, so not part of this vote.';
    const it = ev.items.filter(s => s.member === m.id);
    if (!it.length) return 'No public statement found by us.';
    return it.some(s => s.type === 'abstained') ? 'Abstained.' : it.some(s => s.type === 'declined') ? 'Declined to say.' : 'Said where they stood. See the Said column.';
  };
  const noneRow = m => { const key = `n~${ev.slug}~${m.id}`; return `<li class="row${mine(m) ? ' yours' : ''}" data-row="${key}">${whoHtml(m)}<span class="badge n">No public statement found by us</span>` +
    `<p class="contact">Ask the office: ${m.phone ? `<a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>` : ''}${m.phone && m.url ? ' · ' : ''}${m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener">website</a>` : ''}</p>${takeBox(key)}</li>`; };
  app.innerHTML = `
  <p class="crumb"><a href="#/">Home</a> / Not a roll call</p>
  ${sharedBanner(q)}
  <p class="kicker">${fdate(ev.date)} · no recorded vote</p>
  <h1>${esc(ev.title)}</h1>
  <p class="sub">A secret ballot leaves no public record of how anyone voted. What follows is what people said in public, each with its source. A statement is a claim, not a recorded vote.</p>
  ${my.length ? `<div class="callout"><b>Your senators</b>${my.map(m => `<div>${esc(m.name)} (${esc(tag(m))}): ${status(m)}</div>`).join('')}</div>` : `<p class="note"><a href="#/">Pick your state</a> to put your senators first.</p>`}
  ${jump([['v', 'c-voted', 'Voted', 0], ['s', 'c-said', 'Said', said.length], ['d', 'c-dodged', 'Dodged', dodged.length], ['n', 'c-none', 'Not found', none.length]])}
  <div class="cols">
    ${col('v', 'c-voted', 'Voted', 0, 'Roll calls. On the record.', `<p class="empty">Nothing here, and there never will be. This was a secret ballot, so no roll call exists. Everything we know comes from what people chose to say.</p>`)}
    ${col('s', 'c-said', 'Said', said.length, 'Public statements, with the source for each.', `<ul class="rows">${said.map(s => stRow(s)).join('')}</ul>`)}
    ${col('d', 'c-dodged', 'Dodged', dodged.length, 'Abstained, or declined to say, according to the linked source.', dodged.length ? `<ul class="rows">${dodged.map(s => stRow(s)).join('')}</ul>` : `<p class="empty">No sourced abstentions or refusals collected.</p>`)}
    ${ev.scope ? col('n', 'c-none', 'No public statement found by us', none.length,
      `These ${none.length} sitting senators are Democrats or independents and have no entry in our collection for this event. That means we did not find a statement. It does not mean they refused to give one, and some may not have taken part in the vote. Our collection is gathered by hand and can be incomplete.`,
      `<ul class="rows">${none.map(noneRow).join('')}</ul>`) : ''}
  </div>`;
}

async function memberView(id, issue, q) {
  const m = D.byId.get(id);
  if (!m) return notFound();
  const my = ++seq;
  if (!D.loaded || !D.loaded[m.chamber]) app.innerHTML = `<p class="loading">Loading ${m.chamber === 'senate' ? 'Senate' : 'House'} votes...</p>`;
  const dv = await votes(m.chamber);
  (D.loaded = D.loaded || {})[m.chamber] = dv;
  if (my !== seq) return;
  document.title = `${m.name}${issue ? ' on ' + issue : ''} | Where They Stand`;
  const i = dv.idx.get(m.id);
  const inIssue = dv.votes.filter(v => (!issue || v.issue === issue) && i != null && v.pos[i] !== '.');
  const anyKey = inIssue.some(isKey);
  const scope = inIssue.filter(v => ui.all || !anyKey || isKey(v));
  const voted = scope.filter(v => v.pos[i] !== '-');
  const missed = scope.filter(v => v.pos[i] === '-');
  const cnt = c => scope.filter(v => v.pos[i] === c).length;
  const sts = D.statements.filter(s => s.member === m.id);
  const said = sts.filter(s => s.type === 'said' || s.type === 'voted-secret');
  const refused = sts.filter(s => s.type === 'declined' || s.type === 'abstained');
  const onIssue = s => issue && s.event.voteId && (dv.byId.get(s.event.voteId) || {}).issue === issue;
  const saidHere = issue ? said.filter(onIssue) : said, saidElse = issue ? said.filter(s => !onIssue(s)) : [];
  const what = `${ui.all || !anyKey ? 'votes' : 'final votes'}${issue ? ' on ' + esc(issue) : ''}`;
  app.innerHTML = `
  <p class="crumb"><a href="#/">Home</a> / Member</p>
  ${sharedBanner(q)}
  <p class="kicker">${m.chamber === 'senate' ? 'Senator' : 'Representative'} · ${esc(STATES[m.state] || m.state)}${mine(m) ? ' · yours' : ''}</p>
  <h1>${esc(m.name)} <span class="tag">${esc(tag(m))}</span></h1>
  <p class="sub">${m.phone ? `<a href="tel:${esc(m.phone)}">${esc(m.phone)}</a>` : ''}${m.phone && m.url ? ' · ' : ''}${m.url ? `<a href="${esc(m.url)}" target="_blank" rel="noopener">Official website</a>` : ''}</p>
  <div class="controls">${issueSelect(issue)}${anyKey ? filterSeg() : ''}</div>
  ${!anyKey && inIssue.length ? `<p class="note">No final votes here yet, so this shows every recorded vote, including procedure steps.</p>` : ''}
  ${jump([['v', 'c-voted', 'Voted', voted.length], ['s', 'c-said', 'Said', said.length], ['d', 'c-dodged', 'Dodged', missed.length + refused.length]])}
  <div class="cols">
    ${col('v', 'c-voted', 'Voted', voted.length, `Recorded ${what}.`,
      (scope.length ? `<p class="tally">Yes ${cnt('Y')} · No ${cnt('N')} · Present ${cnt('P')}</p>` : '') +
      (voted.length ? `<ul class="rows">${voted.slice(0, ui.limit).map(v => ledgerVoteRow(v, dv, m)).join('')}</ul>${moreBtn(Math.min(ui.limit, voted.length), voted.length)}` : `<p class="empty">No recorded ${what} for this member in our data.</p>`))}
    ${col('s', 'c-said', 'Said', said.length, 'Public statements, with the source for each.',
      (saidHere.length ? `<ul class="rows">${saidHere.map(s => stRow(s, { who: false, event: true })).join('')}</ul>` : `<p class="empty">${issue ? 'No statement collected from this member on these votes. ' : 'No statement collected from this member. '}${collectedNote()}</p>`) +
      (saidElse.length ? `<h3>On other things</h3><ul class="rows">${saidElse.map(s => stRow(s, { who: false, event: true })).join('')}</ul>` : ''))}
    ${col('d', 'c-dodged', 'Dodged', missed.length + refused.length, 'Missed votes, abstentions, and times they declined to say.',
      (refused.length ? `<ul class="rows">${refused.map(s => stRow(s, { who: false, event: true })).join('')}</ul>` : '') +
      `<h3>Missed votes</h3>` +
      (scope.length ? `<p class="tally">Did not vote on ${missed.length} of ${scope.length} ${what}</p>` : '') +
      (missed.length ? `<ul class="rows">${missed.slice(0, ui.limit).map(v => ledgerVoteRow(v, dv, m)).join('')}</ul>${moreBtn(Math.min(ui.limit, missed.length), missed.length)}<p class="note">Members miss votes for many reasons, including illness and family. The record shows the miss, not the reason.</p>` : `<p class="empty">No missed ${what}.</p>`) +
      (refused.length ? '' : `<p class="note">No sourced refusal to comment collected for this member. ${collectedNote()}</p>`))}
  </div>`;
  document.getElementById('issuepick').addEventListener('change', e => { location.hash = `#/m/${m.id}${e.target.value ? '/' + enc(e.target.value) : ''}`; });
}

async function issueView(issue, ch, q) {
  if (!D.issues.some(i => i.name === issue)) return notFound();
  ch = ch === 'house' ? 'house' : 'senate';
  const my = ++seq;
  if (!D.loaded || !D.loaded[ch]) app.innerHTML = `<p class="loading">Loading ${ch === 'senate' ? 'Senate' : 'House'} votes...</p>`;
  const dv = await votes(ch);
  (D.loaded = D.loaded || {})[ch] = dv;
  if (my !== seq) return;
  document.title = `${issue} | Where They Stand`;
  const all = dv.votes.filter(v => v.issue === issue);
  const anyKey = all.some(isKey);
  const list = all.filter(v => ui.all || !anyKey || isKey(v));
  const mm = myMembers(ch);
  const ids = new Set(all.map(v => v.id));
  const sts = D.statements.filter(s => s.event.voteId && ids.has(s.event.voteId));
  const said = sts.filter(s => s.type === 'said'), refused = sts.filter(s => s.type !== 'said');
  // Who stayed quiet: missed votes on this issue, counted only while the member was in office.
  const quiet = dv.members.map((id, i) => { let miss = 0, of = 0; for (const v of all) { const c = v.pos[i]; if (c === '.') continue; of++; if (c === '-') miss++; } return { m: D.byId.get(id), miss, of }; })
    .filter(x => x.m && x.of);
  const mineQ = quiet.filter(x => mine(x.m));
  const topQ = quiet.filter(x => x.miss > 0 && !mine(x.m)).sort((a, b) => b.miss - a.miss || a.m.last.localeCompare(b.m.last)).slice(0, 10);
  const qRow = x => `<li class="row${mine(x.m) ? ' yours' : ''}">${`<a class="who" href="#/m/${x.m.id}/${enc(issue)}" style="text-decoration:none">${esc(title(x.m))} ${esc(x.m.name)} <span class="tag">${esc(tag(x.m))}</span>${mine(x.m) ? '<span class="you">yours</span>' : ''}</a>`}<div class="tally" style="margin:4px 0 0;color:var(--dodged)">missed ${x.miss} of ${x.of}</div></li>`;
  const card = v => `<li class="row" data-row="r~${v.id}"><div class="meta">${esc(vMeta(v))}${isKey(v) ? '' : ' · ' + esc(v.question)}</div>
    <a class="ttl" href="#/v/${v.id}">${esc(vTitle(v))}</a>
    <div class="line"><span>${esc(vResult(v))}</span></div>
    ${mm.length ? `<ul class="mrows">${mm.map(m => memberVoteLine(v, dv, m)).join('')}</ul>` : takeBox(`r~${v.id}`)}
    <div class="line" style="margin-top:8px"><a href="#/v/${v.id}">How everyone voted</a></div></li>`;
  const other = ch === 'senate' ? 'house' : 'senate';
  app.innerHTML = `
  <p class="crumb"><a href="#/">Home</a> / Issue</p>
  ${sharedBanner(q)}
  <p class="kicker">Issue · ${all.length} ${ch === 'senate' ? 'Senate' : 'House'} votes</p>
  <h1>${esc(issue)}</h1>
  <div class="controls">
    <div class="seg" role="group" aria-label="Chamber"><a class="${ch === 'senate' ? 'on' : ''}" href="#/i/${enc(issue)}/senate">Senate</a><a class="${ch === 'house' ? 'on' : ''}" href="#/i/${enc(issue)}/house">House</a></div>
    ${anyKey ? filterSeg() : ''}
  </div>
  ${mm.length ? '' : `<p class="callout">${place.state ? (ch === 'house' ? 'Add your House district on the <a href="#/">home page</a> to see how your representative voted on each of these.' : `No senators found for ${esc(STATES[place.state] || place.state)}.`) : '<a href="#/">Pick your state</a> to see how your own members voted on each of these.'}</p>`}
  ${!anyKey && all.length ? `<p class="note">No final votes on this issue in the ${ch === 'senate' ? 'Senate' : 'House'} yet, so this shows every recorded vote, including procedure steps.</p>` : ''}
  ${jump([['v', 'c-voted', 'Voted', list.length], ['s', 'c-said', 'Said', said.length], ['d', 'c-dodged', 'Stayed quiet', mineQ.length + topQ.length + refused.length]])}
  <div class="cols issue">
    ${col('v', 'c-voted', 'Voted', list.length, `${ui.all || !anyKey ? 'Every recorded vote' : 'Final votes'} in the ${ch === 'senate' ? 'Senate' : 'House'}, newest first${mm.length ? ', with your members' : ''}.`,
      list.length ? `<ul class="rows">${list.slice(0, ui.limit).map(card).join('')}</ul>${moreBtn(Math.min(ui.limit, list.length), list.length)}` : `<p class="empty">No recorded votes on this issue in the ${ch === 'senate' ? 'Senate' : 'House'}. Try the <a href="#/i/${enc(issue)}/${other}">${other === 'senate' ? 'Senate' : 'House'}</a>.</p>`)}
    ${col('s', 'c-said', 'Said', said.length, 'Statements about these votes, with the source for each.',
      said.length ? `<ul class="rows">${said.map(s => stRow(s, { event: true })).join('')}</ul>` : `<p class="empty">No statements collected on these votes. ${collectedNote()}</p>`)}
    ${col('d', 'c-dodged', 'Who stayed quiet', '', `Missed votes on this issue, out of all ${all.length} recorded ${ch === 'senate' ? 'Senate' : 'House'} votes, procedure steps included.`,
      (refused.length ? `<ul class="rows">${refused.map(s => stRow(s, { event: true })).join('')}</ul>` : '') +
      (mineQ.length ? `<h3>Your members</h3><ul class="rows">${mineQ.map(qRow).join('')}</ul>` : '') +
      (topQ.length ? `<h3>Missed the most</h3><ul class="rows">${topQ.map(qRow).join('')}</ul>` : (all.length ? `<p class="empty">Nobody else missed a vote on this issue.</p>` : '')) +
      `<p class="note">Members miss votes for many reasons, including illness and family. The record shows the miss, not the reason.</p>`)}
  </div>`;
}

async function voteView(id, q) {
  const ch = chOf(id);
  const my = ++seq;
  if (!D.loaded || !D.loaded[ch]) app.innerHTML = `<p class="loading">Loading the vote...</p>`;
  const dv = await votes(ch);
  (D.loaded = D.loaded || {})[ch] = dv;
  if (my !== seq) return;
  const v = dv.byId.get(id);
  if (!v) return notFound();
  document.title = `${vTitle(v).slice(0, 70)} | Where They Stand`;
  const groups = { Y: [], N: [], P: [], '-': [] };
  dv.members.forEach((mid, i) => { const m = D.byId.get(mid), c = v.pos[i]; if (m && groups[c]) groups[c].push(m); });
  Object.values(groups).forEach(g => g.sort(byMineThenLast));
  const mm = myMembers(ch);
  const sts = D.statements.filter(s => s.event.voteId === id);
  const said = sts.filter(s => s.type === 'said'), refused = sts.filter(s => s.type !== 'said');
  const k = KIND[v.kind] || KIND.other;
  const grp = (c, label) => groups[c].length ? `<details class="grp" data-grp="${c}"><summary>${label}: ${groups[c].length}</summary><ul class="mrows">${groups[c].map(m => memberVoteLine(v, dv, m)).join('')}</ul></details>` : '';
  app.innerHTML = `
  <p class="crumb"><a href="#/">Home</a> / <a href="#/i/${enc(v.issue)}/${ch}">${esc(v.issue)}</a></p>
  ${sharedBanner(q)}
  <p class="kicker">${esc(vMeta(v))}</p>
  <h1 style="font-size:26px">${esc(vTitle(v).length > 220 ? vTitle(v).slice(0, 220) + '...' : vTitle(v))}</h1>
  <div data-row="r~${v.id}"><p class="lede" style="font-size:16px">${esc(vResult(v))}.</p>${takeBox(`r~${v.id}`)}</div>
  ${k[1] ? `<p class="note"><b>${esc(k[0])}.</b> ${esc(k[1])}</p>` : ''}
  <p class="note">Official wording: ${esc(v.question)}${v.bill ? ' · ' + esc(v.bill) : ''}${v.kind === 'amendment' && v.billTitle ? ' · amendment to ' + esc(v.billTitle) : ''} · roll call ${v.roll}</p>
  ${jump([['v', 'c-voted', 'Voted', groups.Y.length + groups.N.length + groups.P.length], ['s', 'c-said', 'Said', said.length], ['d', 'c-dodged', 'Dodged', groups['-'].length + refused.length]])}
  <div class="cols">
    ${col('v', 'c-voted', 'Voted', groups.Y.length + groups.N.length + groups.P.length, 'Recorded positions on this roll call.',
      (mm.length ? `<h3>Your members</h3><div class="row"><ul class="mrows" style="margin:0;border:0">${mm.map(m => memberVoteLine(v, dv, m)).join('') || '<li class="mrow">Not in this vote.</li>'}</ul></div>` : `<p class="note" style="margin:0 0 8px"><a href="#/">Pick your state</a> to see your members first.</p>`) +
      `<h3>Everyone</h3>` + grp('Y', 'Voted yes') + grp('N', 'Voted no') + grp('P', 'Voted present'))}
    ${col('s', 'c-said', 'Said', said.length, 'Statements about this vote, with the source for each.',
      said.length ? `<ul class="rows">${said.map(s => stRow(s)).join('')}</ul>` : `<p class="empty">No statements collected on this vote. ${collectedNote()}</p>`)}
    ${col('d', 'c-dodged', 'Dodged', groups['-'].length + refused.length, 'Did not vote, or declined to say.',
      (refused.length ? `<ul class="rows">${refused.map(s => stRow(s)).join('')}</ul>` : '') +
      (groups['-'].length ? grp('-', 'Did not vote') + `<p class="note">Members miss votes for many reasons, including illness and family. The record shows the miss, not the reason.</p>` : `<p class="empty">Every member in office cast a vote.</p>`))}
  </div>`;
  if (groups['-'].length && groups['-'].length <= 12) { const d = app.querySelector('details[data-grp="-"]'); if (d) d.open = true; }
}

function notFound() {
  app.innerHTML = `<p class="err">Nothing at this address. <a href="#/">Go to the start.</a></p>`;
}

function foot() {
  const m = D.meta;
  document.getElementById('foot').innerHTML =
    `<p>Recorded votes through ${esc(m.votesThrough.senate)} (Senate) and ${esc(m.votesThrough.house)} (House). Sources: ${m.sources.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//, '').split('/')[0])}</a>`).join(', ')}.</p>` +
    `<p>Statements are collected by hand and each one links to its source. This page reports what is on the record. It does not rate or endorse anyone.</p>` +
    `<p>Your takes and your state stay on this device unless you share them.</p>`;
}

/* ---------- routing ---------- */
function parse() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const seg = path.split('/').filter(Boolean).map(s => { try { return decodeURIComponent(s); } catch (e) { return s; } });
  const q = {};
  (qs || '').split('&').forEach(kv => { const i = kv.indexOf('='); if (i > 0) { try { q[kv.slice(0, i)] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* ignore a broken share link */ } } });
  return { path, seg, q };
}
async function route(keep) {
  const r = parse();
  if (ui.path !== r.path) { ui = { path: r.path, all: false, limit: 12 }; }
  ui.hl = null;
  try {
    await base();
    const s = r.seg;
    if (!s.length) { seq++; home(); }
    else if (s[0] === 'e') { seq++; eventView(s[1], r.q); }
    else if (s[0] === 'm') await memberView(s[1], s[2] || '', r.q);
    else if (s[0] === 'i') await issueView(s[1], s[2], r.q);
    else if (s[0] === 'v') await voteView(s[1] || '', r.q);
    else notFound();
  } catch (e) {
    console.error(e);
    app.innerHTML = `<p class="err">Could not load the data. Check your connection and reload.</p>`;
    return;
  }
  if (ui.hl) {
    const el = [...app.querySelectorAll('[data-row]')].find(x => x.dataset.row === ui.hl);
    if (el) { const d = el.closest('details'); if (d) d.open = true; el.classList.add('hl'); el.scrollIntoView({ block: 'center' }); }
  } else if (!keep) window.scrollTo(0, 0);
}

app.addEventListener('click', e => {
  const t = e.target.closest('button');
  if (!t) return;
  if (t.dataset.t) {
    const box = t.closest('.take'), key = box.dataset.key;
    if (takes[key] === t.dataset.t) delete takes[key]; else takes[key] = t.dataset.t;
    store.set('wts-c-takes', takes);
    box.outerHTML = takeBox(key);
  } else if (t.dataset.share) {
    const key = t.dataset.share, d = describe(key, takes[key], 'i');
    if (d) share(d.text, shareUrl(d.hash, takes[key], key));
  } else if (t.dataset.jump) {
    const el = document.getElementById(t.dataset.jump);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (t.dataset.all) {
    ui.all = t.dataset.all === '1'; ui.limit = 12; route(true);
  } else if (t.dataset.more) {
    ui.limit += 30; route(true);
  }
});
document.getElementById('pageshare').addEventListener('click', () => share(document.title, location.href.split('?')[0]));
window.addEventListener('hashchange', () => route());
route();
})();
