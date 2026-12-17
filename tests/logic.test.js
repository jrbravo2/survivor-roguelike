const test = require('node:test');
const assert = require('node:assert/strict');
const Config = require('../js/config.js');
const Logic = require('../js/logic.js');

test('xpRequiredForLevel increases monotonically', () => {
  const lv1 = Logic.xpRequiredForLevel(1);
  const lv2 = Logic.xpRequiredForLevel(2);
  const lv5 = Logic.xpRequiredForLevel(5);
  assert.ok(lv1 > 0);
  assert.ok(lv2 > lv1);
  assert.ok(lv5 > lv2);
});

test('vector normalize and circle collision work accurately', () => {
  const n = Logic.normalize(3, 4);
  assert.ok(Math.abs(n.x - 0.6) < 1e-6);
  assert.ok(Math.abs(n.y - 0.8) < 1e-6);
  assert.deepEqual(Logic.normalize(0, 0), { x: 0, y: 0 });

  assert.equal(Logic.circlesOverlap(0, 0, 10, 15, 0, 5), true);
  assert.equal(Logic.circlesOverlap(0, 0, 10, 16, 0, 5), false);
});

test('pointToSegmentDistSq detects beam hits properly', () => {
  // 선분 (0,0) -> (100,0), 점 (50, 10) 거리 제곱 = 100
  assert.equal(Logic.pointToSegmentDistSq(50, 10, 0, 0, 100, 0), 100);
  // 선분 끝 바깥 점 (110, 0) 거리 제곱 = 100
  assert.equal(Logic.pointToSegmentDistSq(110, 0, 0, 0, 100, 0), 100);
});

test('computePlayerStats and getWeaponStats apply passive bonuses', () => {
  const base = Logic.computePlayerStats({});
  const buffed = Logic.computePlayerStats({ speed: 2, magnet: 1, armor: 2, overclock: 3 });

  assert.equal(buffed.maxHp, base.maxHp + 50);
  assert.ok(buffed.speed > base.speed);
  assert.ok(buffed.pickupRadius > base.pickupRadius);
  assert.ok(buffed.damageMult > 1);
  assert.ok(buffed.cooldownMult < 1);

  const boltBase = Logic.getWeaponStats('bolt', 1, {});
  const boltBuffed = Logic.getWeaponStats('bolt', 1, { overclock: 3 });
  assert.ok(boltBuffed.damage > boltBase.damage);
  assert.ok(boltBuffed.cooldown < boltBase.cooldown);
  assert.equal(Logic.getWeaponStats('bolt', 0, {}), null);
});

test('rollUpgradeChoices excludes max-level items and falls back to bonus cards', () => {
  const choices = Logic.rollUpgradeChoices({ bolt: 1 }, {}, 3, () => 0.5);
  assert.equal(choices.length, 3);

  const allMaxWeapons = {};
  for (const k of Object.keys(Config.WEAPONS)) allMaxWeapons[k] = Config.WEAPONS[k].maxLevel;
  const allMaxPassives = {};
  for (const k of Object.keys(Config.PASSIVES)) allMaxPassives[k] = Config.PASSIVES[k].maxLevel;

  const fallback = Logic.rollUpgradeChoices(allMaxWeapons, allMaxPassives, 3);
  assert.ok(fallback.length >= 1);
  assert.equal(fallback[0].type, 'bonus');
});

test('getWaveParams scales difficulty over time and unlocks enemy types', () => {
  const early = Logic.getWaveParams(5);
  const late = Logic.getWaveParams(180);

  assert.ok(late.hpMult > early.hpMult);
  assert.ok(late.spawnInterval < early.spawnInterval);
  assert.equal(early.weights.length, 1);
  assert.equal(late.weights.length, 4);
});

test('formatTime and meta recordRun/serialize/parse round-trip', () => {
  assert.equal(Logic.formatTime(0), '00:00');
  assert.equal(Logic.formatTime(125), '02:05');

  const meta1 = Logic.recordRun(Logic.defaultMeta(), {
    date: '2026-12-17',
    score: 1250,
    timeSec: 185,
    kills: 94,
    level: 11,
    cleared: true,
  });
  assert.equal(meta1.bestScore, 1250);
  assert.equal(meta1.clears, 1);
  assert.equal(meta1.totalRuns, 1);

  const raw = Logic.serializeMeta(meta1);
  const parsed = Logic.parseMeta(raw);
  assert.equal(parsed.bestScore, 1250);
  assert.equal(parsed.history.length, 1);
});
