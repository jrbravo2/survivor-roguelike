/**
 * SOOP SURVIVOR - 16비트 픽셀 아트 스프라이트 렌더러 (외부 이미지 없이 캔버스에 직접 도트 생성)
 */
(function (root) {
  const cache = new Map();

  function bakeSprite(key, grid, palette, pixelScale = 2.5) {
    if (cache.has(key)) return cache.get(key);
    const rows = grid.length;
    const cols = grid[0].length;
    const off = document.createElement('canvas');
    off.width = Math.ceil(cols * pixelScale);
    off.height = Math.ceil(rows * pixelScale);
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = false;

    for (let r = 0; r < rows; r++) {
      const line = grid[r];
      for (let c = 0; c < cols; c++) {
        const ch = line[c];
        if (ch === '.' || !palette[ch]) continue;
        octx.fillStyle = palette[ch];
        octx.fillRect(
          Math.floor(c * pixelScale),
          Math.floor(r * pixelScale),
          Math.ceil(pixelScale),
          Math.ceil(pixelScale)
        );
      }
    }
    cache.set(key, off);
    return off;
  }

  // 감블러 (GAMBLER) 20x20 도트 캐릭터:
  // 연금발(살구빛 금발) + 크림 하이라이트 + 동그란 안경 + 실눈 + 분홍 볼터치 + 흰 셔츠 & 어두운 나비넥타이
  const GAMBLER_PALETTE = {
    o: '#171c2b', // 진한 남색 외곽선 & 안경테
    h: '#f8cf96', // 연금발(살구 금발) 머리
    y: '#fff4c2', // 머리 밝은 하이라이트
    z: '#6b4c35', // 구레나룻 포인트
    s: '#ffefe5', // 밝은 피부색
    p: '#ffc4cc', // 분홍 볼터치
    w: '#f8fafc', // 흰 셔츠
    d: '#cbd5e1', // 셔츠 명암
    t: '#374151', // 어두운 나비넥타이
    b: '#1e293b', // 바지/신발
  };

  const GAMBLER_FRAME_0 = [
    '......oooooooo......',
    '....oohhhhhhhhoo....',
    '...ohhhhhhhhhhhho...',
    '..ohyyyyyyyyyyyyho..',
    '..ohhyyhhhhhhhhhho..',
    '..ohhhhhhhhhhhhhho..',
    '..ohhhohhhohhhhhho..',
    '.oohhzoooosooozhhoo.',
    '.oshhossossossoshso.',
    '.ossssooossooosssso.',
    '.ossspossosssposss..',
    '..ossppooosooppsso..',
    '...oossssooosssso...',
    '....oossstttsssoo...',
    '...owwwstttttwwwwo..',
    '..owwwwwtttttwwwwwo.',
    '..odwwwwwwwwwwwwwdo.',
    '....oobbb..bbboo....',
    '....oobbb..bbboo....',
    '......ooo..ooo......',
  ];

  const GAMBLER_FRAME_1 = [
    '......oooooooo......',
    '....oohhhhhhhhoo....',
    '...ohhhhhhhhhhhho...',
    '..ohyyyyyyyyyyyyho..',
    '..ohhyyhhhhhhhhhho..',
    '..ohhhhhhhhhhhhhho..',
    '..ohhhohhhohhhhhho..',
    '.oohhzoooosooozhhoo.',
    '.oshhossossossoshso.',
    '.ossssooossooosssso.',
    '.ossspossosssposss..',
    '..ossppooosooppsso..',
    '...oossssooosssso...',
    '....oossstttsssoo...',
    '...owwwstttttwwwwo..',
    '..owwwwwtttttwwwwwo.',
    '..odwwwwwwwwwwwwwdo.',
    '...oobbb....bbboo...',
    '...oobbb....bbboo...',
    '.....ooo....ooo.....',
  ];

  // 어그로 슬라임 (12x12)
  const SLIME_PALETTE = {
    o: '#881337',
    r: '#e11d48',
    l: '#fda4af',
    w: '#ffffff',
    k: '#111827',
  };
  const SLIME_0 = [
    '....oooo....',
    '..oorrrroo..',
    '.orrlrrrrro.',
    '.orrwrrrwro.',
    'orrrkrrrkrrr',
    'orrrrrrrrrro',
    'orrrrrrrrrro',
    'orrrkkkrrrro',
    '.orrrrrrrro.',
    '..oooooooo..',
  ];

  // 철갑 골렘 (14x14)
  const BRUTE_PALETTE = {
    o: '#431407',
    b: '#9a3412',
    m: '#ea580c',
    l: '#fdba74',
    e: '#fef08a',
  };
  const BRUTE_0 = [
    '...oooooooo...',
    '..obmmmmmmbo..',
    '.obmlmmmmmlbo.',
    '.obmmeooemmbo.',
    'oobmmmmmmmmboo',
    'obmmmmmmmmmmbo',
    'obmbbmmmmbbmbo',
    'obmmmmmmmmmmbo',
    '.obmmmmmmmmbo.',
    '..obbbmmbbbo..',
    '..obbo..obbo..',
    '..ooo....ooo..',
  ];

  // 돌진 박쥐 (12x10)
  const DASHER_PALETTE = {
    o: '#3b0764',
    p: '#9333ea',
    l: '#d8b4fe',
    e: '#fde047',
  };
  const DASHER_0 = [
    'o..........o',
    'oo..oooo..oo',
    'oppplllppppo',
    'oppppeeppppo',
    '.oppppppppo.',
    '..oppppppo..',
    '...oo..oo...',
  ];

  // 도배 포탑 (12x12)
  const SPITTER_PALETTE = {
    o: '#422006',
    y: '#ca8a04',
    l: '#fde047',
    r: '#ef4444',
    w: '#ffffff',
  };
  const SPITTER_0 = [
    '....oooo....',
    '..ooyyyyoo..',
    '.oyyllyyyyo.',
    '.oyywwwwyyo.',
    'oyyywrrwyyyo',
    'oyyywrrwyyyo',
    '.oyywwwwyyo.',
    '.oyyyyyyyyo.',
    '..ooyyyyoo..',
    '....oooo....',
  ];

  // 보스: 숲의 대마왕 (16x16)
  const BOSS_PALETTE = {
    o: '#18181b',
    r: '#b91c1c',
    m: '#ef4444',
    l: '#fca5a5',
    y: '#facc15',
    w: '#ffffff',
  };
  const BOSS_0 = [
    '..yy........yy..',
    '..yyy..yy..yyy..',
    '...yoooyyoooy...',
    '..oorrmmmmrrro..',
    '.orrmlmmmmrmrro.',
    '.ormmyyoommyrro.',
    'orrmmwwmrmwwmrro',
    'orrmmmmmmmmmmrr.',
    'orrmmmooooommrro',
    'orrmmmwmmwmmmrro',
    '.orrmmmmmmmmrro.',
    '.oorrrmmmmrrroo.',
    '..oorrrrrrrroo..',
    '...ooorrrrooo...',
    '....oo....oo....',
    '................',
  ];

  // 별풍선/스타 XP 젬 (8x8)
  const GEM_SMALL = [
    '...yy...',
    '..ywwy..',
    '.ywwwwy.',
    'ywwyywwy',
    '.ywwwwy.',
    '..yyyy..',
    '...yy...',
  ];

  function getSprites() {
    return {
      gambler0: bakeSprite('gambler0', GAMBLER_FRAME_0, GAMBLER_PALETTE, 2.1),
      gambler1: bakeSprite('gambler1', GAMBLER_FRAME_1, GAMBLER_PALETTE, 2.1),
      swarmer: bakeSprite('swarmer', SLIME_0, SLIME_PALETTE, 2.3),
      brute: bakeSprite('brute', BRUTE_0, BRUTE_PALETTE, 3.1),
      dasher: bakeSprite('dasher', DASHER_0, DASHER_PALETTE, 2.5),
      spitter: bakeSprite('spitter', SPITTER_0, SPITTER_PALETTE, 2.7),
      boss: bakeSprite('boss', BOSS_0, BOSS_PALETTE, 4.4),
      gemSmall: bakeSprite('gemSmall', GEM_SMALL, { y: '#38bdf8', w: '#e0f2fe' }, 1.6),
      gemBig: bakeSprite('gemBig', GEM_SMALL, { y: '#f59e0b', w: '#fef3c7' }, 2.2),
    };
  }

  /**
   * 시작 화면 캐릭터 카드용 초상화 캔버스 렌더링
   */
  function drawPortrait(canvasEl, characterId) {
    if (!canvasEl) return;
    const c = canvasEl.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, canvasEl.width, canvasEl.height);
    if (characterId === 'gambler') {
      const sprite = bakeSprite('gambler_portrait', GAMBLER_FRAME_0, GAMBLER_PALETTE, 2.7);
      const x = Math.floor((canvasEl.width - sprite.width) / 2);
      const y = Math.floor((canvasEl.height - sprite.height) / 2);
      c.drawImage(sprite, x, y);
    }
  }

  root.GameSprites = {
    getSprites,
    drawPortrait,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
