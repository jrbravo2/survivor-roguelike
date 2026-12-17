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
  assert.equal(Logic.pointToSegmentDistSq(50, 10, 0, 0, 100, 0), 100);
  assert.equal(Logic.pointToSegmentDistSq(110, 0, 0, 0, 100, 0), 100);
});

test('getDirectionToNearestEnemy aims at nearest enemy instead of facing direction', () => {
  const enemies = [
    { x: 300, y: 0, hp: 50 },
    { x: 0, y: -100, hp: 30 },
    { x: 10, y: 0, hp: 0 }, // dead enemy ignored
  ];
  const dir = Logic.getDirectionToNearestEnemy(0, 0, enemies, { x: 1, y: 0 });
  assert.ok(Math.abs(dir.x - 0) < 1e-6);
  assert.ok(Math.abs(dir.y - -1) < 1e-6);

  const fallback = Logic.getDirectionToNearestEnemy(0, 0, [], { x: -1, y: 0 });
  assert.deepEqual(fallback, { x: -1, y: 0 });
});

test('getNextBossSpawnTime spawns every 2m before 30m and every 1m from 30m endless mode', () => {
  assert.equal(Logic.getNextBossSpawnTime(0), 120);
  assert.equal(Logic.getNextBossSpawnTime(120), 240);
  assert.equal(Logic.getNextBossSpawnTime(1680), 1800);
  // 30분(1800초) 이후 무한모드부터는 1분(60초) 단위
  assert.equal(Logic.getNextBossSpawnTime(1800), 1860);
  assert.equal(Logic.getNextBossSpawnTime(1860), 1920);
});

test('computePlayerStats includes Gambler character bonus and passive upgrades', () => {
  const gambler = Config.CHARACTERS.find((c) => c.id === 'gambler');
  assert.ok(gambler && gambler.unlocked);

  const base = Logic.computePlayerStats({}, gambler);
  assert.equal(base.maxHp, Config.PLAYER_BASE.maxHp + gambler.bonusHp);

  const buffed = Logic.computePlayerStats({ speed: 2, magnet: 1, armor: 2, overclock: 3 }, gambler);
  assert.equal(buffed.maxHp, base.maxHp + 50);
  assert.ok(buffed.speed > base.speed);
  assert.ok(buffed.pickupRadius > base.pickupRadius);
  assert.ok(buffed.damageMult > 1);
  assert.ok(buffed.cooldownMult < 1);
});

test('rollUpgradeChoices clearly labels active vs passive and handles max-level fallback', () => {
  const choices = Logic.rollUpgradeChoices({ bolt: 1 }, {}, 3, () => 0.4);
  assert.equal(choices.length, 3);
  for (const c of choices) {
    assert.ok(c.categoryLabel === '액티브 · 무기' || c.categoryLabel === '패시브 · 강화');
  }

  const allMaxWeapons = {};
  for (const k of Object.keys(Config.WEAPONS)) allMaxWeapons[k] = Config.WEAPONS[k].maxLevel;
  const allMaxPassives = {};
  for (const k of Object.keys(Config.PASSIVES)) allMaxPassives[k] = Config.PASSIVES[k].maxLevel;

  const fallback = Logic.rollUpgradeChoices(allMaxWeapons, allMaxPassives, 3);
  assert.ok(fallback.length >= 1);
  assert.equal(fallback[0].type, 'bonus');
});

test('getWaveParams scales smoothly for 30-minute run', () => {
  const early = Logic.getWaveParams(10);
  const late = Logic.getWaveParams(900);

  assert.ok(late.hpMult > early.hpMult);
  assert.ok(late.spawnInterval < early.spawnInterval);
  assert.equal(early.weights.length, 1);
  assert.equal(late.weights.length, 4);
});

test('formatTime and meta recordRun/serialize/parse round-trip', () => {
  assert.equal(Logic.formatTime(0), '00:00');
  assert.equal(Logic.formatTime(1800), '30:00');

  const meta1 = Logic.recordRun(Logic.defaultMeta(), {
    date: '2026-12-17',
    character: 'gambler',
    score: 2450,
    timeSec: 1805,
    kills: 420,
    level: 28,
    cleared: true,
  });
  assert.equal(meta1.bestScore, 2450);
  assert.equal(meta1.clears, 1);

  const parsed = Logic.parseMeta(Logic.serializeMeta(meta1));
  assert.equal(parsed.bestScore, 2450);
  assert.equal(parsed.history[0].character, 'gambler');
});
