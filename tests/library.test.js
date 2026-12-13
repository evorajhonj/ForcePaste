// Exercise the worker's actual migration/merge code with independent durable stores.
// Only built-in Node APIs; no browser profile or user data.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { webcrypto } = require('node:crypto');
const vm = require('node:vm');
const source = readFileSync(require.resolve('../extension/library.js'), 'utf8');

function store(data = {}) {
  return {
    data,
    async get(keys) {
      if (!keys) return structuredClone(data);
      return structuredClone(Object.fromEntries([keys].flat().filter(k => k in data).map(k => [k, data[k]])));
    },
    async set(patch) {
      if (this.full) throw new Error('quota');
      Object.assign(data, structuredClone(patch));
    },
    async remove(keys) { for (const k of keys) delete data[k]; },
  };
}

function profile(initial = {}) {
  const storage = { sync: store(initial), local: store() };
  const lib = vm.runInNewContext(source + '\nLibrary', { chrome: { storage }, crypto: webcrypto, TextEncoder });
  const request = async message => structuredClone(await lib.request(message));
  return { ...storage, request };
}

const old = { name: 'Sample', content: '  one\n\ttwo\n' };
const save = (content, id) => ({ op: 'save', item: { name: 'Sample', content }, id });

test('duplicate and multiline legacy snippets survive repeated migration and rollback', async () => {
  const db = profile({ snippets: [old, old] });
  const first = await db.request();
  assert.deepEqual(first.snippets.map(({name, content}) => ({name, content})), [old, old]);
  assert.deepEqual(db.local.data.fpRecovery, [old, old]);
  assert.deepEqual(db.sync.data.snippets, [old, old]);
  assert.deepEqual(await db.request(), first);
  await db.request({ op: 'delete', ids: [first.snippets[0].id] });
  const fresh = profile(structuredClone(db.sync.data));
  assert.equal((await fresh.request()).snippets.length, 1);
  assert.equal((await db.request()).snippets.length, 1);
});

test('failed backup aborts migration before any remote changes', async () => {
  const db = profile({ snippets: [old] });
  db.local.full = true;
  await assert.rejects(db.request(), /quota/);
  assert.deepEqual(db.sync.data, { snippets: [old] });
  db.local.full = false;
  assert.equal((await db.request()).snippets[0].content, old.content);
});

test('offline edits to the same snippet keep both versions after reconnection', async () => {
  const a = profile({ snippets: [old] });
  const id = (await a.request()).snippets[0].id;
  const b = profile(structuredClone(a.sync.data));
  await b.request();
  await a.request({ op: 'toggle', enabled: false });
  await a.request(save('left', id));
  assert.equal((await b.request(save('right', id))).snippets.length, 1);
  assert.equal(Object.keys(a.sync.data).length, 2);
  Object.assign(a.sync.data, b.sync.data);
  assert.equal((await a.request()).snippets.length, 1);
  const result = await a.request({ op: 'toggle', enabled: true });
  assert.deepEqual(result.snippets.map(s => s.content).sort(), ['left', 'right']);
  Object.assign(b.sync.data, a.sync.data);
  assert.deepEqual((await b.request()).snippets, result.snippets);
  const stale = await b.request(save('later', id));
  assert.equal(stale.snippets.length, 3);
  assert.ok(stale.notice);
});

test('sync quota failures keep local edits, retried on next access', async () => {
  const db = profile();
  db.sync.full = true;
  const result = await db.request(save('pending'));
  assert.ok(result.pending);
  assert.equal(result.snippets[0].content, 'pending');
  db.sync.full = false;
  assert.equal((await db.request()).pending, false);
  assert.deepEqual((await profile(db.sync.data).request()).snippets, result.snippets);
});

test('chunked code survives out-of-order delivery without a partial result', async () => {
  const db = profile();
  const text = '👩‍💻\t"\\\n'.repeat(1600);
  await db.request(save(text));
  const data = structuredClone(db.sync.data);
  const last = Object.keys(data).at(-1);
  const piece = data[last];
  delete data[last];
  const receiver = profile(data);
  assert.equal((await receiver.request()).snippets.length, 0);
  data[last] = piece;
  assert.equal((await receiver.request()).snippets[0].content, text);
  for (const [key, value] of Object.entries(data)) {
    assert.ok(Buffer.byteLength(JSON.stringify(value)) + key.length < 8192);
  }
});
test('imports are additive, atomic and repeatable even for repeated names', async () => {
  const db = profile({ snippets: [old] });
  const items = [old, old, { name: old.name, content: 'different' }];
  const first = await db.request({ op: 'import', items });
  assert.equal(first.snippets.length, 3);
  assert.deepEqual((await db.request({ op: 'import', items })).snippets, first.snippets);
  await assert.rejects(db.request({ op: 'import', items: [old, { content: 4 }] }));
  assert.deepEqual((await db.request()).snippets, first.snippets);
});
