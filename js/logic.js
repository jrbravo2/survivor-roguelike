/**
 * 네온 서바이버 (NEON SURVIVOR) - 순수 게임 로직 및 수학 모듈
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
  const SAVE_KEY = 'neon_survivor_meta_v1';

  /**
   * 다음 레벨까지 필요한 경험치 계산
   */
  function xpRequiredForLevel(level) {
    const lv = Math.max(1, Math.floor(level));
    return Math.round(20 + (lv - 1) * 14 + Math.pow(lv - 1, 1.38) * 5);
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
   * 점과 선분 사이의 최단 거리 제곱 (관통 레이저 판정용)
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
   * 패시브 레벨이 반영된 플레이어 스탯 계산
   */
  function computePlayerStats(passives) {
    const p = passives || {};
    const speedLv = p.speed || 0;
    const magnetLv = p.magnet || 0;
    const armorLv = p.armor || 0;
    const overclockLv = p.overclock || 0;

    return {
      maxHp: Config.PLAYER_BASE.maxHp + armorLv * Config.PASSIVES.armor.hpBonus,
      speed: Config.PLAYER_BASE.speed * (1 + speedLv * Config.PASSIVES.speed.perLevel),
      pickupRadius: Config.PLAYER_BASE.pickupRadius * (1 + magnetLv * Config.PASSIVES.magnet.perLevel),
      damageMult: 1 + overclockLv * Config.PASSIVES.overclock.damageBonus,
      cooldownMult: Math.max(0.45, 1 - overclockLv * Config.PASSIVES.overclock.cooldownReduction),
    };
  }

  /**
   * 특정 무기의 현재 레벨 + 패시브 반영 스탯 반환
   */
  function getWeaponStats(weaponId, level, passives) {
    const def = Config.WEAPONS[weaponId];
    if (!def || level <= 0) return null;
    const clampedLv = Math.min(def.maxLevel, Math.max(1, Math.floor(level)));
    const base = def.levels[clampedLv - 1];
    const pStats = computePlayerStats(passives);

    return {
      ...base,
      level: clampedLv,
      damage: Math.round(base.damage * pStats.damageMult),
      cooldown: base.cooldown ? +(base.cooldown * pStats.cooldownMult).toFixed(3) : undefined,
    };
  }

  /**
   * 레벨업 시 선택 가능한 업그레이드 카드 3장 추출
   * - 이미 만렙인 항목은 제외
   * - 모든 항목이 만렙이면 회복/보너스 카드 제공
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

    // Fisher-Yates 셔플
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const chosen = pool.slice(0, count);
    if (chosen.length === 0) {
      chosen.push(
        {
          type: 'bonus',
          id: 'heal',
          name: '긴급 수리 키트',
          icon: '❤️',
          color: '#4ade80',
          currentLevel: 0,
          nextLevel: 0,
          isNew: false,
          description: '체력을 50 즉시 회복합니다.',
        },
        {
          type: 'bonus',
          id: 'score',
          name: '전술 데이터 코어',
          icon: '💎',
          color: '#38bdf8',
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
   * 경과 시간(초)에 따른 난이도 배율 및 스폰 구성 계산
   */
  function getWaveParams(elapsedSec) {
    const t = Math.max(0, elapsedSec);
    const minutes = t / 60;
    const hpMult = 1 + minutes * 0.38 + Math.pow(minutes, 1.5) * 0.08;
    const speedMult = Math.min(1.55, 1 + minutes * 0.06);
    const spawnInterval = Math.max(0.28, 1.18 - minutes * 0.16);
    const maxEnemies = Math.min(110, Math.floor(24 + minutes * 16));

    // 시간대에 따라 등장하는 적 가중치
    const weights = [{ id: 'swarmer', w: 60 }];
    if (t >= 20) weights.push({ id: 'dasher', w: 22 });
    if (t >= 45) weights.push({ id: 'brute', w: 18 });
    if (t >= 75) weights.push({ id: 'spitter', w: 16 });

    return { hpMult, speedMult, spawnInterval, maxEnemies, weights };
  }

  /**
   * 가중치 목록에서 적 타입 선택
   */
  function pickWeighted(weights, rng = Math.random) {
    const total = weights.reduce((acc, item) => acc + item.w, 0);
    let r = rng() * total;
    for (const item of weights) {
      r -= item.w;
      if (r <= 0) return item.id;
    }
    return weights[weights.length - 1].id;
  }

  /**
   * 시간 포맷 (mm:ss)
   */
  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  /**
   * 최고 기록 / 전적 저장 데이터 기본값 및 병합
   */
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
