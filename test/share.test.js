import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeGarden, decodeGarden, X_STEPS, MAX_PLANTS } from '../src/share.js';

test('a garden survives the round trip', () => {
  const plants = [
    { species: 0, x: 0.1, seed: 0 },
    { species: 4, x: 0.999, seed: 0xffffffff },
    { species: 2, x: 0.5, seed: 123456789 },
  ];
  const { plants: back, phase } = decodeGarden('#' + encodeGarden(plants, 0.73), 5);
  assert.equal(phase, 0.73);
  assert.equal(back.length, 3);
  back.forEach((p, i) => {
    assert.equal(p.species, plants[i].species);
    assert.equal(p.seed, plants[i].seed);
    assert.ok(Math.abs(p.x - plants[i].x) <= 1 / X_STEPS);
  });
});

test('phase is optional and wraps', () => {
  assert.equal(decodeGarden(encodeGarden([], null), 5).phase, null);
  assert.equal(decodeGarden(encodeGarden([], 1.25), 5).phase, 0.25);
});

test('junk is ignored rather than trusted', () => {
  const { plants, phase } = decodeGarden('#g=0.10.abc~9.10.1~x~1.zzzz.1~2.-1.3~3.1g.zzzzzzzz&t=999', 5);
  assert.deepEqual(plants, [{ species: 0, x: 36 / X_STEPS, seed: parseInt('abc', 36) }]);
  assert.equal(phase, null);
  assert.deepEqual(decodeGarden('', 5), { plants: [], phase: null });
  assert.deepEqual(decodeGarden(undefined, 5), { plants: [], phase: null });
});

test('plant count is capped', () => {
  const many = Array.from({ length: 100 }, (_, i) => ({ species: 0, x: i / 100, seed: i }));
  assert.equal(decodeGarden(encodeGarden(many), 5).plants.length, MAX_PLANTS);
});
