import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expand, choose, compile, FWD, PUSH, POP, MAX_LENGTH } from '../src/lsystem.js';
import { mulberry32 } from '../src/rng.js';
import { SPECIES } from '../src/species.js';

test("deterministic rules reproduce Lindenmayer's algae", () => {
  const rules = { A: 'AB', B: 'A' };
  assert.equal(expand('A', rules, 5, mulberry32(0)), 'ABAABABAABAAB');
});

test('choose respects weights', () => {
  const rng = mulberry32(9);
  const counts = { a: 0, b: 0 };
  for (let i = 0; i < 10000; i++) counts[choose([[3, 'a'], [1, 'b']], rng)]++;
  const ratio = counts.a / counts.b;
  assert.ok(ratio > 2.6 && ratio < 3.4, `ratio ${ratio}`);
});

test('expansion stops before exceeding the length cap', () => {
  const s = expand('F', { F: 'FFFF' }, 20, mulberry32(1));
  assert.ok(s.length <= MAX_LENGTH);
  assert.ok(s.length > MAX_LENGTH / 4);
});

for (const sp of SPECIES) {
  test(`${sp.name} grows the same plant from the same seed`, () => {
    const a = compile(sp, 1234);
    const b = compile(sp, 1234);
    assert.deepEqual(a.ops, b.ops);
    assert.equal(a.sizeVar, b.sizeVar);
  });

  test(`${sp.name} grows sensibly across many seeds`, () => {
    for (let seed = 0; seed < 40; seed++) {
      const c = compile(sp, seed * 7919);
      const fwd = c.ops.filter((o) => o.t === FWD);
      assert.ok(fwd.length > 5, 'has some stem');
      assert.ok(c.ops.length < 12000, `op count ${c.ops.length}`);
      assert.ok(c.maxDist > 0 && c.extent > 0);
      assert.equal(c.ops.filter((o) => o.t === PUSH).length, c.ops.filter((o) => o.t === POP).length);
      for (const o of fwd) assert.ok(o.w > 0 && Number.isFinite(o.w));
    }
  });
}

test('different seeds give different plants', () => {
  const sp = SPECIES[0];
  assert.notDeepEqual(compile(sp, 1).ops, compile(sp, 2).ops);
});
