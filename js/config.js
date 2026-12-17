/**
 * 네온 서바이버 (NEON SURVIVOR) - 게임 밸런스 및 데이터 설정
 *
 * 이 파일의 숫자만 바꿔도 게임 난이도와 무기 성능을 쉽게 커스터마이징할 수 있습니다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GameConfig = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const WORLD = {
    width: 2400,
    height: 2400,
    gridSize: 80,
    victoryTimeSec: 300, // 5분 생존 후 보스 처치 시 클리어 (무한 모드 계속 가능)
  };

  const PLAYER_BASE = {
    maxHp: 100,
    speed: 225,
    radius: 15,
    pickupRadius: 82,
    dashCooldown: 3.2,
    dashDuration: 0.18,
    dashSpeedMultiplier: 3.1,
    invulnDuration: 0.55,
  };

  const WEAPONS = {
    bolt: {
      id: 'bolt',
      name: '플라즈마 볼트',
      icon: '⚡',
      color: '#38bdf8',
      maxLevel: 5,
      desc: '가장 가까운 적에게 유도 에너지탄을 발사합니다.',
      levels: [
        { damage: 18, cooldown: 0.72, count: 1, speed: 520, pierce: 1, summary: '에너지탄 1발 발사' },
        { damage: 22, cooldown: 0.65, count: 2, speed: 540, pierce: 1, summary: '발사 수 2발, 피해량 증가' },
        { damage: 26, cooldown: 0.58, count: 2, speed: 580, pierce: 2, summary: '관통 +1, 발사 속도 증가' },
        { damage: 32, cooldown: 0.50, count: 3, speed: 620, pierce: 2, summary: '발사 수 3발, 피해량 대폭 증가' },
        { damage: 40, cooldown: 0.40, count: 4, speed: 680, pierce: 3, summary: '[오버드라이브] 4연발 고속 관통탄' },
      ],
    },
    orbit: {
      id: 'orbit',
      name: '궤도 블레이드',
      icon: '🌀',
      color: '#a855f7',
      maxLevel: 5,
      desc: '플레이어 주위를 회전하며 접근하는 적을 베어냅니다.',
      levels: [
        { damage: 16, count: 2, radius: 74, angularSpeed: 3.2, bladeSize: 12, summary: '회전 칼날 2개 생성' },
        { damage: 21, count: 3, radius: 82, angularSpeed: 3.6, bladeSize: 13, summary: '칼날 3개, 회전 반경 확대' },
        { damage: 27, count: 4, radius: 90, angularSpeed: 4.1, bladeSize: 14, summary: '칼날 4개, 회전 속도 증가' },
        { damage: 34, count: 5, radius: 98, angularSpeed: 4.6, bladeSize: 15, summary: '칼날 5개, 피해량 증가' },
        { damage: 45, count: 6, radius: 110, angularSpeed: 5.4, bladeSize: 17, summary: '[오버드라이브] 6연쇄 폭풍 블레이드' },
      ],
    },
    lightning: {
      id: 'lightning',
      name: '번개 체인',
      icon: '🌩️',
      color: '#facc15',
      maxLevel: 5,
      desc: '주변 적에게 낙뢰를 내리고 근처 적에게 연쇄 전파합니다.',
      levels: [
        { damage: 28, cooldown: 1.85, chains: 2, range: 260, summary: '적 2명에게 연쇄 낙뢰' },
        { damage: 36, cooldown: 1.65, chains: 3, range: 290, summary: '연쇄 3명, 쿨다운 감소' },
        { damage: 45, cooldown: 1.45, chains: 4, range: 320, summary: '연쇄 4명, 피해량 증가' },
        { damage: 56, cooldown: 1.25, chains: 5, range: 350, summary: '연쇄 5명, 사거리 확대' },
        { damage: 72, cooldown: 0.95, chains: 7, range: 400, summary: '[오버드라이브] 7연쇄 초고압 폭풍' },
      ],
    },
    nova: {
      id: 'nova',
      name: '충격파 링',
      icon: '💥',
      color: '#fb7185',
      maxLevel: 5,
      desc: '주기적으로 충격파를 방출해 주변 적에게 피해와 넉백을 줍니다.',
      levels: [
        { damage: 24, cooldown: 2.6, radius: 125, knockback: 180, summary: '범위 125 충격파 + 넉백' },
        { damage: 32, cooldown: 2.35, radius: 150, knockback: 210, summary: '범위 확대, 쿨다운 감소' },
        { damage: 42, cooldown: 2.1, radius: 175, knockback: 240, summary: '강력한 넉백과 피해 증가' },
        { damage: 54, cooldown: 1.85, radius: 205, knockback: 270, summary: '광역 205 충격파' },
        { damage: 70, cooldown: 1.45, radius: 245, knockback: 320, summary: '[오버드라이브] 초광역 플라즈마 노바' },
      ],
    },
    railgun: {
      id: 'railgun',
      name: '관통 레이저',
      icon: '🔫',
      color: '#34d399',
      maxLevel: 5,
      desc: '바라보는 방향으로 모든 적을 관통하는 고출력 빔을 발사합니다.',
      levels: [
        { damage: 42, cooldown: 2.3, length: 340, width: 16, summary: '직선 관통 레이저 발사' },
        { damage: 55, cooldown: 2.05, length: 390, width: 20, summary: '빔 두께·사거리 증가' },
        { damage: 70, cooldown: 1.8, length: 440, width: 24, summary: '고출력 관통 피해 증가' },
        { damage: 90, cooldown: 1.55, length: 500, width: 28, summary: '쿨다운 단축, 광폭 빔' },
        { damage: 120, cooldown: 1.2, length: 580, width: 36, summary: '[오버드라이브] 전후방 양방향 초관통 빔' },
      ],
    },
  };

  const PASSIVES = {
    speed: {
      id: 'speed',
      name: '가속 부스터',
      icon: '👟',
      color: '#22d3ee',
      maxLevel: 5,
      desc: '이동 속도가 +12% 증가합니다.',
      perLevel: 0.12,
    },
    magnet: {
      id: 'magnet',
      name: '자석 코어',
      icon: '🧲',
      color: '#60a5fa',
      maxLevel: 5,
      desc: '경험치 보석 흡수 반경이 +35% 넓어집니다.',
      perLevel: 0.35,
    },
    armor: {
      id: 'armor',
      name: '나노 장갑',
      icon: '🛡️',
      color: '#4ade80',
      maxLevel: 5,
      desc: '최대 체력 +25 및 즉시 체력 30 회복.',
      hpBonus: 25,
      healAmount: 30,
    },
    overclock: {
      id: 'overclock',
      name: '오버클럭',
      icon: '🔥',
      color: '#f97316',
      maxLevel: 5,
      desc: '모든 무기 공격력 +14%, 쿨다운 -8%.',
      damageBonus: 0.14,
      cooldownReduction: 0.08,
    },
  };

  const ENEMIES = {
    swarmer: {
      id: 'swarmer',
      name: '드론',
      radius: 12,
      hp: 24,
      speed: 96,
      damage: 10,
      xp: 6,
      score: 10,
      color: '#f43f5e',
    },
    brute: {
      id: 'brute',
      name: '중장갑 탱커',
      radius: 20,
      hp: 95,
      speed: 62,
      damage: 18,
      xp: 22,
      score: 35,
      color: '#fb923c',
    },
    dasher: {
      id: 'dasher',
      name: '돌격기',
      radius: 13,
      hp: 40,
      speed: 135,
      damage: 14,
      xp: 12,
      score: 20,
      color: '#e879f9',
    },
    spitter: {
      id: 'spitter',
      name: '플라즈마 포탑',
      radius: 15,
      hp: 55,
      speed: 74,
      damage: 12,
      xp: 16,
      score: 28,
      color: '#facc15',
      shootCooldown: 2.4,
      preferredDist: 230,
    },
    boss: {
      id: 'boss',
      name: '오메가 코어',
      radius: 36,
      hp: 1400,
      speed: 78,
      damage: 26,
      xp: 200,
      score: 500,
      color: '#ef4444',
      shootCooldown: 2.1,
      isBoss: true,
    },
  };

  return {
    WORLD,
    PLAYER_BASE,
    WEAPONS,
    PASSIVES,
    ENEMIES,
  };
});
