'use strict';

const TALLY_URL = 'https://formal-salamander-546.convex.cloud';
const CONVEX_SITE_URL = TALLY_URL.replace('.convex.cloud', '.convex.site');
const TALLY_BUNDLE = 'https://cdn.jsdelivr.net/npm/convex@1.50.0/dist/browser.bundle.js';

function tallySlot(e, m, controls = false) {
  return `<div hidden data-tally="${esc(takeKey(e, m.id))}"${controls ? ' data-tally-controls' : ''}></div>`;
}

function startTally() {
  let client;
  const subs = new Map();
  const counted = store.get('wts-a-counted', {});
  const pending = new Set();
  const busy = new Set();
  const root = $('#app');

  function paint(slot, data) {
    slot.hidden = !data || (!data.n && !data.answers.length && !slot.hasAttribute('data-tally-controls'));
    if (slot.hidden) return;
    const k = slot.dataset.tally;
    const [e, m] = k.split('~');
    let view = $('.tally-read', slot);
    if (!view) {
      slot.innerHTML = '<div class="tally-read"></div><div class="tally-controls"></div>';
      view = $('.tally-read', slot);
    }
    const replies = data.answers.map(a => `<div class="stmt tally-reply"><p>${esc(a.text)}</p>
      <p class="t14">${esc(fmtDate(a.day.replace(/^(....)(..)(..)$/, '$1-$2-$3')))} · Shared by a constituent. We read every answer before it shows.
      ${a.link && /^https?:\/\//i.test(a.link) ? `<a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">Link shared with the reply</a>` : ''}</p></div>`).join('');
    const html = (data.n > 0 ? `<p class="t14">${data.n} ${data.n === 1 ? 'person' : 'people'} asked</p>` : '') + replies;
    if (view.innerHTML !== html) view.innerHTML = html;
    if (!slot.hasAttribute('data-tally-controls')) return;
    const controls = $('.tally-controls', slot);
    if (controls.hasChildNodes()) return;
    const a = S.asked[k];
    const member = S.byId.get(m);
    if (!a || !member) return;
    const payload = { e, m, tone: a.tone, day: a.date.replaceAll('-', ''), state: member.state,
      ...(member.chamber === 'house' ? { district: member.district } : {}) };
    controls.innerHTML = `
      <div class="tally-consent">${a.tone === 'agree' ? '' : counted[k] ? '<p class="t14">Counted.</p>' : `<button type="button" class="link tally-count">Add me to the public count</button>
        <p class="t14">Sends the vote or issue, member, question type, date and your state${member.chamber === 'house' ? ' and House district' : ''}. Never your words.</p>`}</div>
      ${pending.has(k) ? '<p class="t14">Your reply is waiting for review.</p>' : `<details class="tally-answer"><summary>Did they answer you? Share it</summary>
        <p class="t14">Got it by email? Forward it to <a href="mailto:replies@onthestand.org">replies@onthestand.org</a>. Forwarding adds you to the On the Stand newsletter (unsubscribe anytime). Only the office's answer is published.</p>
        <form class="stack"><label>Their reply<textarea name="text" maxlength="2000" required></textarea></label>
          <label>Link (optional)<input name="link" type="url" maxlength="2000"></label>
          <p class="t14">Share only the reply and any public link. Leave out names and private details. We review it before publishing.</p>
          <button class="btn" type="submit">Submit for review</button>
        </form></details>`}`;
    $('.tally-count', controls)?.addEventListener('click', async ev => {
      const button = ev.currentTarget;
      await submit('ask', k, button, payload, result => {
        counted[k] = true;
        store.set('wts-a-counted', counted);
        const entry = subs.get(k);
        if (entry?.data && result.n > entry.data.n) entry.data.n = result.n;
        for (const node of slots(k)) {
          const consent = $('.tally-consent', node);
          if (consent) consent.innerHTML = `<p class="t14">Counted. ${result.n} ${result.n === 1 ? 'person has' : 'people have'} asked ${esc(fullName(member))} about this.</p>`;
          if (entry) paint(node, entry.data);
        }
      });
    });
    $('form', controls)?.addEventListener('submit', async ev => {
      ev.preventDefault();
      const form = ev.currentTarget;
      const fields = new FormData(form);
      const text = fields.get('text').trim();
      const link = fields.get('link').trim();
      if (!text) return;
      await submit('answer', k, $('button', form), { e, m, text, ...(link ? { link } : {}) }, () => {
        pending.add(k);
        for (const node of slots(k)) {
          const details = $('.tally-answer', node);
          if (details) details.outerHTML = '<p class="t14" role="status">Your reply is waiting for review.</p>';
        }
      });
    });
  }

  async function submit(kind, k, button, payload, success) {
    const lock = kind + k;
    if (busy.has(lock) || (kind === 'ask' ? counted[k] : pending.has(k))) return;
    busy.add(lock);
    button.disabled = true;
    try {
      const response = await fetch(CONVEX_SITE_URL + '/tally/' + kind, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error();
      success(await response.json());
    } catch {
      toast('Could not submit right now. Your ask is still saved here.');
    } finally {
      busy.delete(lock);
      button.disabled = false;
    }
  }

  const slots = k => [...root.querySelectorAll('[data-tally]')].filter(slot => slot.dataset.tally === k);
  function sync() {
    const keys = new Set([...root.querySelectorAll('[data-tally]')].map(slot => slot.dataset.tally));
    for (const [k, entry] of subs) if (!keys.has(k)) { entry.stop(); subs.delete(k); }
    for (const k of keys) {
      if (!subs.has(k)) {
        const [e, m] = k.split('~');
        const entry = { data: null };
        subs.set(k, entry);
        const update = data => {
          entry.data = data;
          for (const slot of slots(k)) paint(slot, data);
        };
        entry.stop = client.onUpdate('tally:read', { e, m }, update, () => update(null));
      }
      const { data } = subs.get(k);
      for (const slot of slots(k)) paint(slot, data);
    }
  }

  const script = document.createElement('script');
  script.src = TALLY_BUNDLE;
  // Pinned by hash so a changed copy on the CDN never runs on the page.
  script.integrity = 'sha384-fhLhY0+sQxJ8+2uSVVksSMS4JrJnMxwHiW/ariHJ6Oyp9SusGfofe3UwE3wbppWn';
  script.crossOrigin = 'anonymous';
  script.referrerPolicy = 'no-referrer';
  script.onload = () => {
    try {
      client = new window.convex.ConvexClient(TALLY_URL, { logger: false });
      client.subscribeToConnectionState?.(state => {
        if (!state.isWebSocketConnected) {
          for (const entry of subs.values()) entry.data = null;
          for (const slot of root.querySelectorAll('[data-tally]')) slot.hidden = true;
        } else {
          // A reconnect can reuse unchanged results without calling onUpdate again.
          for (const [k, entry] of subs) {
            entry.data = entry.stop.getCurrentValue?.() ?? entry.data;
            for (const slot of slots(k)) paint(slot, entry.data);
          }
        }
      });
    } catch { return; }
    new MutationObserver(records => {
      const affectsSlots = records.some(record => [...record.addedNodes, ...record.removedNodes].some(node =>
        node.nodeType === 1 && (node.matches('[data-tally]') || node.querySelector('[data-tally]'))));
      if (affectsSlots) sync();
    }).observe(root, { childList: true, subtree: true });
    sync();
  };
  document.head.append(script);
}
