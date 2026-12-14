const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../extension/tips.js'), 'utf8');
const openPopup = localStorage => runInNewContext(source + '\nnextTip;', { localStorage });

test('50 unique tips per cycle, including across popup restarts', () => {
  const data = new Map();
  const store = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  let last;
  for (let cycle = 0; cycle < 3; cycle++) {
    const next = openPopup(store);
    const tips = Array.from({ length: 25 }, next).concat(Array.from({ length: 25 }, openPopup(store)));
    assert.equal(new Set(tips).size, 50);
    assert.notEqual(tips[0], last);
    assert.ok(tips.every(tip => typeof tip === 'string' && tip.trim()));
    last = tips.at(-1);
  }
  assert.deepEqual([...data.keys()], ['fpTipHistory']);
});

test('unavailable storage or invalid history does not break hints', () => {
  for (const store of [undefined, { getItem: () => '{' }, { getItem: () => '[-1,"x",1000]' }]) {
    assert.equal(new Set(Array.from({ length: 50 }, openPopup(store))).size, 50);
  }
});
