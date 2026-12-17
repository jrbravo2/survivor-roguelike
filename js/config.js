/**
 * SOOP SURVIVOR - 게임 밸런스, 스트리머 캐릭터, 무기/패시브 설정
 *
 * 이 파일의 데이터만 수정해도 새 SOOP 스트리머 추가나 밸런스 조정이 가능합니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GameConfig = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const WORLD = {
    width: 2600,
    height: 2600,
    tileSize: 64,
    victoryTimeSec: 1800, // 30분(1800초) 생존 + 30분 보스 격파 시 클리어, 이후 무한 모드
    bossIntervalNormalSec: 120, // 30분 이전: 2분(120초)마다 보스 출현
    bossIntervalEndlessSec: 60, // 30분 이후(무한모드): 1분(60초)마다 보스 출현
  };

  const PLAYER_BASE = {
    maxHp: 110,
    speed: 220,
    radius: 15,
    pickupRadius: 88,
    dashCooldown: 3.0,
    dashDuration: 0.18,
    dashSpeedMultiplier: 3.0,
    invulnDuration: 0.6,
  };

  // SOOP 스트리머 캐릭터 목록 (향후 스트리머를 자유롭게 추가 가능)
  const CHARACTERS = [
    {
      id: 'gambler',
      name: '감블러',
      engName: 'GAMBLER',
      title: 'SOOP 힐러·종겜 스트리머',
      desc: '안정적인 생존력과 침착한 판단력의 스트리머. 시작 무기로 별빛 볼트를 장착하고, 최대 체력이 +15 높습니다.',
      startWeapon: 'bolt',
      bonusHp: 15,
      bonusSpeedMult: 1.0,
      accentColor: '#3b82f6',
      unlocked: true,
    },
    {
      id: 'soon_1',
      name: '다음 스트리머',
      engName: 'COMING SOON',
      title: '업데이트 예정',
      desc: '원하는 SOOP 스트리머를 다음 캐릭터로 추가할 수 있습니다.',
      startWeapon: 'orbit',
      bonusHp: 0,
      bonusSpeedMult: 1.0,
      accentColor: '#64748b',
      unlocked: false,
    },
  ];

  // 액티브 스킬 (자동 공격 무기)
  const WEAPONS = {
    bolt: {
      id: 'bolt',
      category: 'active',
      name: '별빛 볼트',
      icon: '⭐',
      color: '#38bdf8',
      maxLevel: 5,
      desc: '가장 가까운 적에게 빠르게 날아가는 별빛 탄환을 발사합니다.',
      levels: [
        { damage: 20, cooldown: 0.72, count: 1, speed: 520, pierce: 1, summary: '별빛 탄환 1발 발사' },
        { damage: 25, cooldown: 0.64, count: 2, speed: 550, pierce: 1, summary: '발사 수 2발, 피해량 증가' },
        { damage: 30, cooldown: 0.56, count: 2, speed: 590, pierce: 2, summary: '관통 +1, 탄속 증가' },
        { damage: 38, cooldown: 0.48, count: 3, speed: 630, pierce: 2, summary: '발사 수 3발, 피해량 증가' },
        { damage: 48, cooldown: 0.38, count: 4, speed: 680, pierce: 3, summary: '[각성] 4연발 고속 관통 별빛탄' },
      ],
    },
    orbit: {
      id: 'orbit',
      category: 'active',
      name: '회전 방패검',
      icon: '⚔️',
      color: '#60a5fa',
      maxLevel: 5,
      desc: '캐릭터 주위를 회전하며 다가오는 적을 베어냅니다.',
      levels: [
        { damage: 18, count: 2, radius: 74, angularSpeed: 3.1, bladeSize: 13, summary: '회전 검 2개 소환' },
        { damage: 24, count: 3, radius: 82, angularSpeed: 3.5, bladeSize: 14, summary: '검 3개, 회전 반경 확대' },
        { damage: 31, count: 4, radius: 90, angularSpeed: 4.0, bladeSize: 15, summary: '검 4개, 회전 속도 증가' },
        { damage: 40, count: 5, radius: 98, angularSpeed: 4.5, bladeSize: 16, summary: '검 5개, 피해량 증가' },
        { damage: 54, count: 6, radius: 110, angularSpeed: 5.2, bladeSize: 18, summary: '[각성] 6연쇄 수호 검진' },
      ],
    },
    lightning: {
      id: 'lightning',
      category: 'active',
      name: '연쇄 낙뢰',
      icon: '⚡',
      color: '#eab308',
      maxLevel: 5,
      desc: '주변 적에게 번개를 내리고 근처 적에게 연쇄 전파합니다.',
      levels: [
        { damage: 30, cooldown: 1.85, chains: 2, range: 265, summary: '적 2명에게 연쇄 번개' },
        { damage: 39, cooldown: 1.65, chains: 3, range: 295, summary: '연쇄 3명, 쿨다운 감소' },
        { damage: 50, cooldown: 1.45, chains: 4, range: 325, summary: '연쇄 4명, 피해량 증가' },
        { damage: 64, cooldown: 1.25, chains: 5, range: 355, summary: '연쇄 5명, 사거리 확대' },
        { damage: 84, cooldown: 0.95, chains: 7, range: 410, summary: '[각성] 7연쇄 천둥 폭풍' },
      ],
    },
    nova: {
      id: 'nova',
      category: 'active',
      name: '숲의 충격파',
      icon: '🌿',
      color: '#22c55e',
      maxLevel: 5,
      desc: '주기적으로 충격파를 퍼뜨려 주변 적에게 피해와 넉백을 줍니다.',
      levels: [
        { damage: 26, cooldown: 2.55, radius: 130, knockback: 185, summary: '범위 130 충격파 + 밀어내기' },
        { damage: 35, cooldown: 2.3, radius: 155, knockback: 215, summary: '범위 확대, 쿨다운 감소' },
        { damage: 46, cooldown: 2.05, radius: 180, knockback: 245, summary: '강한 넉백과 피해 증가' },
        { damage: 60, cooldown: 1.8, radius: 210, knockback: 275, summary: '광역 210 충격파' },
        { damage: 80, cooldown: 1.4, radius: 250, knockback: 325, summary: '[각성] 대자연 초광역 파동' },
      ],
    },
    railgun: {
      id: 'railgun',
      category: 'active',
      name: '직선 관통 빔',
      icon: '🎯',
      color: '#14b8a6',
      maxLevel: 5,
      desc: '바라보는 방향과 무관하게 가장 가까운 적이 오는 방향으로 일자 관통 빔을 발사합니다.',
      levels: [
        { damage: 46, cooldown: 2.2, length: 380, width: 18, summary: '적이 오는 방향으로 일자 관통 빔' },
        { damage: 60, cooldown: 1.95, length: 430, width: 22, summary: '빔 두께·사거리 증가' },
        { damage: 78, cooldown: 1.72, length: 480, width: 26, summary: '고출력 관통 피해 증가' },
        { damage: 100, cooldown: 1.48, length: 540, width: 30, summary: '쿨다운 단축, 광폭 일자 빔' },
        { damage: 135, cooldown: 1.15, length: 620, width: 38, summary: '[각성] 적 방향 + 반대 방향 양면 초관통 빔' },
      ],
    },
  };

  // 패시브 스킬 (능력치 강화)
  const PASSIVES = {
    speed: {
      id: 'speed',
      category: 'passive',
      name: '가벼운 발걸음',
      icon: '👟',
      color: '#f59e0b',
      maxLevel: 5,
      desc: '이동 속도가 +12% 증가합니다.',
      perLevel: 0.12,
    },
    magnet: {
      id: 'magnet',
      category: 'passive',
      name: '별풍선 자석',
      icon: '🧲',
      color: '#f59e0b',
      maxLevel: 5,
      desc: '경험치 흡수 반경이 +35% 넓어집니다.',
      perLevel: 0.35,
    },
    armor: {
      id: 'armor',
      category: 'passive',
      name: '튼튼한 멘탈',
      icon: '🛡️',
      color: '#f59e0b',
      maxLevel: 5,
      desc: '최대 체력 +25 및 즉시 체력 35 회복.',
      hpBonus: 25,
      healAmount: 35,
    },
    overclock: {
      id: 'overclock',
      category: 'passive',
      name: '텐션 업',
      icon: '🔥',
      color: '#f59e0b',
      maxLevel: 5,
      desc: '모든 액티브 무기 공격력 +15%, 쿨다운 -8%.',
      damageBonus: 0.15,
      cooldownReduction: 0.08,
    },
  };

  const ENEMIES = {
    swarmer: {
      id: 'swarmer',
      name: '어그로 슬라임',
      radius: 13,
      hp: 24,
      speed: 92,
      damage: 9,
      xp: 6,
      score: 10,
      color: '#e11d48',
    },
    brute: {
      id: 'brute',
      name: '철갑 골렘',
      radius: 21,
      hp: 105,
      speed: 60,
      damage: 17,
      xp: 24,
      score: 35,
      color: '#ea580c',
    },
    dasher: {
      id: 'dasher',
      name: '돌진 박쥐',
      radius: 14,
      hp: 42,
      speed: 132,
      damage: 13,
      xp: 12,
      score: 20,
      color: '#9333ea',
    },
    spitter: {
      id: 'spitter',
      name: '도배 포탑',
      radius: 16,
      hp: 58,
      speed: 70,
      damage: 11,
      xp: 17,
      score: 28,
      color: '#ca8a04',
      shootCooldown: 2.5,
      preferredDist: 235,
    },
    boss: {
      id: 'boss',
      name: '숲의 대마왕',
      radius: 34,
      hp: 950,
      speed: 76,
      damage: 24,
      xp: 180,
      score: 500,
      color: '#dc2626',
      shootCooldown: 2.2,
      isBoss: true,
    },
  };

  return {
    WORLD,
    PLAYER_BASE,
    CHARACTERS,
    WEAPONS,
    PASSIVES,
    ENEMIES,
  };
});
