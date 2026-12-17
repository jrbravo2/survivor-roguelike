/**
 * SOOP SURVIVOR - 순수 게임 로직 및 수학 모듈
 *
 * UI나 Canvas에 의존하지 않는 순수 함수들을 모아 Node.js 단위 테스트로 검증합니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./config.js'));
  } else {
    root.GameLogic = factory(root.GameConfig);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Config) {
  const SAVE_KEY = 'soop_survivor_meta_v1';

  /**
   * 다음 레벨까지 필요한 경험치 계산
   */
  function xpRequiredForLevel(level) {
    const lv = Math.max(1, Math.floor(level));
    return Math.round(20 + (lv - 1) * 14 + Math.pow(lv - 1, 1.35) * 4.5);
  }

  /**
   * 2D 거리 제곱 / 거리 / 정규화 벡터
   */
  function distSq(x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    return dx * dx + dy * dy;
  }

  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }

  function normalize(dx, dy) {
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return { x: 0, y: 0 };
    return { x: dx / len, y: dy / len };
  }

  /**
   * 원-원 충돌 판정
   */
  function circlesOverlap(x1, y1, r1, x2, y2, r2) {
    const r = r1 + r2;
    return distSq(x1, y1, x2, y2) <= r * r;
  }

  /**
   * 점과 선분 사이의 최단 거리 제곱 (일자 관통 빔 판정용)
   */
  function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const wx = px - x1;
    const wy = py - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 1e-6) return distSq(px, py, x1, y1);
    let t = (wx * vx + wy * vy) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const projX = x1 + t * vx;
    const projY = y1 + t * vy;
    return distSq(px, py, projX, projY);
  }

  /**
   * 가장 가까운 적이 오는 방향 벡터 계산 (적 목록이 비면 fallback 방향 반환)
   */
  function getDirectionToNearestEnemy(px, py, enemies, fallbackDir) {
    let best = null;
    let bestD2 = Infinity;
    for (const e of enemies || []) {
      if (!e || e.hp <= 0) continue;
      const d2 = distSq(px, py, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    if (!best) {
      return fallbackDir ? normalize(fallbackDir.x, fallbackDir.y) : { x: 1, y: 0 };
    }
    const n = normalize(best.x - px, best.y - py);
    return n.x === 0 && n.y === 0 ? { x: 1, y: 0 } : n;
  }

  /**
   * 다음 보스 출현 시각(초) 계산
   * - 30분(1800초) 이전: 2분(120초) 단위 (120, 240, ..., 1800)
   * - 30분(1800초) 이후 무한모드: 1분(60초) 단위 (1860, 1920, ...)
   */
  function getNextBossSpawnTime(prevBossTimeSec) {
    const prev = Math.max(0, Math.floor(prevBossTimeSec || 0));
    const victorySec = Config.WORLD.victoryTimeSec;
    if (prev < victorySec) {
      return Math.min(victorySec, prev + Config.WORLD.bossIntervalNormalSec);
    }
    return prev + Config.WORLD.bossIntervalEndlessSec;
  }

  /**
   * 패시브 레벨 + 캐릭터 보너스가 반영된 플레이어 스탯 계산
   */
  function computePlayerStats(passives, character) {
    const p = passives || {};
    const ch = character || {};
    const speedLv = p.speed || 0;
    const magnetLv = p.magnet || 0;
    const armorLv = p.armor || 0;
    const overclockLv = p.overclock || 0;

    return {
      maxHp: Config.PLAYER_BASE.maxHp + (ch.bonusHp || 0) + armorLv * Config.PASSIVES.armor.hpBonus,
      speed: Config.PLAYER_BASE.speed * (ch.bonusSpeedMult || 1) * (1 + speedLv * Config.PASSIVES.speed.perLevel),
      pickupRadius: Config.PLAYER_BASE.pickupRadius * (1 + magnetLv * Config.PASSIVES.magnet.perLevel),
      damageMult: 1 + overclockLv * Config.PASSIVES.overclock.damageBonus,
      cooldownMult: Math.max(0.45, 1 - overclockLv * Config.PASSIVES.overclock.cooldownReduction),
    };
  }

  /**
   * 특정 액티브 무기의 현재 레벨 + 패시브 반영 스탯 반환
   */
  function getWeaponStats(weaponId, level, passives, character) {
    const def = Config.WEAPONS[weaponId];
    if (!def || level <= 0) return null;
    const clampedLv = Math.min(def.maxLevel, Math.max(1, Math.floor(level)));
    const base = def.levels[clampedLv - 1];
    const pStats = computePlayerStats(passives, character);

    return {
      ...base,
      level: clampedLv,
      damage: Math.round(base.damage * pStats.damageMult),
      cooldown: base.cooldown ? +(base.cooldown * pStats.cooldownMult).toFixed(3) : undefined,
    };
  }

  /**
   * 레벨업 시 선택 가능한 업그레이드 카드 3장 추출 (액티브/패시브 구분 메타데이터 포함)
   */
  function rollUpgradeChoices(weapons, passives, count = 3, rng = Math.random) {
    const pool = [];

    for (const key of Object.keys(Config.WEAPONS)) {
      const def = Config.WEAPONS[key];
      const curLv = (weapons && weapons[key]) || 0;
      if (curLv < def.maxLevel) {
        const nextLv = curLv + 1;
        pool.push({
          type: 'weapon',
          categoryLabel: '액티브 · 무기',
          id: def.id,
          name: def.name,
          icon: def.icon,
          color: def.color,
          currentLevel: curLv,
          nextLevel: nextLv,
          isNew: curLv === 0,
          description: curLv === 0 ? def.desc : def.levels[nextLv - 1].summary,
        });
      }
    }

    for (const key of Object.keys(Config.PASSIVES)) {
      const def = Config.PASSIVES[key];
      const curLv = (passives && passives[key]) || 0;
      if (curLv < def.maxLevel) {
        pool.push({
          type: 'passive',
          categoryLabel: '패시브 · 강화',
          id: def.id,
          name: def.name,
          icon: def.icon,
          color: def.color,
          currentLevel: curLv,
          nextLevel: curLv + 1,
          isNew: curLv === 0,
          description: def.desc,
        });
      }
    }

    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const chosen = pool.slice(0, count);
    if (chosen.length === 0) {
      chosen.push(
        {
          type: 'bonus',
          categoryLabel: '보너스',
          id: 'heal',
          name: '긴급 회복 포션',
          icon: '❤️',
          color: '#22c55e',
          currentLevel: 0,
          nextLevel: 0,
          isNew: false,
          description: '체력을 50 즉시 회복합니다.',
        },
        {
          type: 'bonus',
          categoryLabel: '보너스',
          id: 'score',
          name: '황금 별풍선',
          icon: '⭐',
          color: '#eab308',
          currentLevel: 0,
          nextLevel: 0,
          isNew: false,
          description: '보너스 점수 +300점을 획득합니다.',
        }
      );
    }
    return chosen;
  }

  /**
   * 30분 정규 생존 + 무한모드에 맞춘 부드러운 난이도 스케일링
   */
  function getWaveParams(elapsedSec) {
    const t = Math.max(0, elapsedSec);
    const minutes = t / 60;
    const hpMult = 1 + minutes * 0.24 + Math.pow(minutes, 1.35) * 0.03;
    const speedMult = Math.min(1.6, 1 + minutes * 0.02);
    const spawnInterval = Math.max(0.24, 1.15 - minutes * 0.032);
    const maxEnemies = Math.min(130, Math.floor(22 + minutes * 4.2));

    const weights = [{ id: 'swarmer', w: 58 }];
    if (t >= 30) weights.push({ id: 'dasher', w: 22 });
    if (t >= 75) weights.push({ id: 'brute', w: 18 });
    if (t >= 110) weights.push({ id: 'spitter', w: 16 });

    return { hpMult, speedMult, spawnInterval, maxEnemies, weights };
  }

  function pickWeighted(weights, rng = Math.random) {
    const total = weights.reduce((acc, item) => acc + item.w, 0);
    let r = rng() * total;
    for (const item of weights) {
      r -= item.w;
      if (r <= 0) return item.id;
    }
    return weights[weights.length - 1].id;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function defaultMeta() {
    return {
      version: 1,
      bestScore: 0,
      bestTimeSec: 0,
      bestKills: 0,
      totalRuns: 0,
      clears: 0,
      history: [],
    };
  }

  function recordRun(meta, run) {
    const base = { ...defaultMeta(), ...(meta || {}) };
    const entry = {
      date: run.date || new Date().toISOString().slice(0, 10),
      character: run.character || 'gambler',
      score: Math.max(0, Math.floor(run.score || 0)),
      timeSec: Math.max(0, Math.floor(run.timeSec || 0)),
      kills: Math.max(0, Math.floor(run.kills || 0)),
      level: Math.max(1, Math.floor(run.level || 1)),
      cleared: Boolean(run.cleared),
    };
    const history = [entry, ...(Array.isArray(base.history) ? base.history : [])].slice(0, 15);
    return {
      version: 1,
      bestScore: Math.max(base.bestScore, entry.score),
      bestTimeSec: Math.max(base.bestTimeSec, entry.timeSec),
      bestKills: Math.max(base.bestKills, entry.kills),
      totalRuns: base.totalRuns + 1,
      clears: base.clears + (entry.cleared ? 1 : 0),
      history,
    };
  }

  function serializeMeta(meta) {
    return JSON.stringify(meta || defaultMeta(), null, 2);
  }

  function parseMeta(raw) {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('올바른 백업 데이터 형식이 아닙니다.');
    }
    return {
      version: 1,
      bestScore: Number(parsed.bestScore) || 0,
      bestTimeSec: Number(parsed.bestTimeSec) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      totalRuns: Number(parsed.totalRuns) || 0,
      clears: Number(parsed.clears) || 0,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 15) : [],
    };
  }

  return {
    SAVE_KEY,
    xpRequiredForLevel,
    distSq,
    dist,
    normalize,
    circlesOverlap,
    pointToSegmentDistSq,
    getDirectionToNearestEnemy,
    getNextBossSpawnTime,
    computePlayerStats,
    getWeaponStats,
    rollUpgradeChoices,
    getWaveParams,
    pickWeighted,
    formatTime,
    defaultMeta,
    recordRun,
    serializeMeta,
    parseMeta,
  };
});
