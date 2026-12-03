import assert from 'node:assert/strict';

const url = process.env.TALLY_DEV_SITE;
assert.match(url ?? '', /^https:\/\/descriptive-manatee-671\.convex\.site$/);
const origin = 'http://localhost:8731';
const pair = { e: 'x:tally-proof', m: 'W000817' };
const ask = { ...pair, state: 'MA', day: '20261202', tone: 'ballot' };
const call = (kind, body, from = origin, method = 'POST') => fetch(url + '/tally/' + kind, {
  method, headers: { Origin: from, 'Content-Type': 'application/json' },
  ...(method === 'POST' ? { body: JSON.stringify(body) } : {}),
});
for (const from of [origin, 'https://onthestand.org', 'https://www.onthestand.org', 'https://where-they-stand-f6dbe6.pages.dev', 'https://preview.where-they-stand-f6dbe6.pages.dev']) {
  const r = await call('ask', null, from, 'OPTIONS');
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('access-control-allow-origin'), from);
}
for (const from of ['https://other.example', 'https://where-they-stand-f6dbe6.pages.dev.evil.test', 'https://onthestand.org.evil.test', 'https://evilonthestand.org', 'http://onthestand.org', 'http://127.0.0.1:8731']) {
  const r = await call('ask', ask, from);
  assert.equal(r.status, 403);
  assert.equal(r.headers.get('access-control-allow-origin'), null);
}
for (const bad of [{ e: 'x:bad key' }, { m: 'bad' }, { tone: 'bogus' }, { day: '20260230' }, { state: 'XX' }, { district: 1.5 }, { district: 7 }, { m: 'P000617' }, { state: 'NY' }, { words: 'private' }]) {
  assert.equal((await call('ask', { ...ask, ...bad })).status, 400);
}
for (const bad of [{ text: ' '.repeat(3) }, { text: 'a'.repeat(2001) }, { link: 'javascript:alert(1)' }, { status: 'approved' }]) {
  assert.equal((await call('answer', { ...pair, text: 'Dev-only reply.', ...bad })).status, 400);
}
const first = await call('ask', ask);
assert.equal(first.status, 200);
const count = await first.json();
assert.ok(count.n > 0);
const second = await call('ask', ask);
assert.equal(second.status, 200);
assert.deepEqual(await second.json(), count);
console.log('PASS deployed HTTP CORS, field validation and duplicate count');
