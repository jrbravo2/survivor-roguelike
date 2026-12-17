/**
 * SOOP SURVIVOR - Canvas 2D 픽셀 게임 엔진 및 UI 컨트롤러
 */
(function () {
  const Config = window.GameConfig;
  const Logic = window.GameLogic;
  const Audio = window.GameAudio;
  const Sprites = window.GameSprites.getSprites();

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const dashControl = document.getElementById('dash-control');
  const xpBarFill = document.getElementById('xp-bar-fill');
  const xpLabel = document.getElementById('xp-label');
  const hpBarFill = document.getElementById('hp-bar-fill');
  const hpText = document.getElementById('hp-text');
  const activeStrip = document.getElementById('active-strip');
  const passiveStrip = document.getElementById('passive-strip');
  const modePill = document.getElementById('mode-pill');
  const timerText = document.getElementById('timer-text');
  const killsText = document.getElementById('kills-text');
  const scoreText = document.getElementById('score-text');
  const bossBar = document.getElementById('boss-bar');
  const bossNameEl = document.getElementById('boss-name');
  const bossHpText = document.getElementById('boss-hp-text');
  const bossBarFill = document.getElementById('boss-bar-fill');
  const btnDash = document.getElementById('btn-dash');
  const dashCdEl = document.getElementById('dash-cd');
  const btnMute = document.getElementById('btn-mute');
  const btnPause = document.getElementById('btn-pause');

  const screenStart = document.getElementById('screen-start');
  const screenLevelup = document.getElementById('screen-levelup');
  const screenPause = document.getElementById('screen-pause');
  const screenGameover = document.getElementById('screen-gameover');
  const screenBackup = document.getElementById('screen-backup');
  const upgradeCardsEl = document.getElementById('upgrade-cards');
  const characterGridEl = document.getElementById('character-grid');

  let selectedCharId = Config.CHARACTERS[0].id;
  let meta = loadMeta();

  function getSelectedCharacter() {
    return Config.CHARACTERS.find((c) => c.id === selectedCharId) || Config.CHARACTERS[0];
  }

  function loadMeta() {
    try {
      const raw = localStorage.getItem(Logic.SAVE_KEY);
      return raw ? Logic.parseMeta(raw) : Logic.defaultMeta();
    } catch {
      return Logic.defaultMeta();
    }
  }

  function saveMeta(nextMeta) {
    meta = nextMeta;
    try {
      localStorage.setItem(Logic.SAVE_KEY, Logic.serializeMeta(meta));
    } catch {
      // storage 제한 환경 무시
    }
    renderStartMeta();
  }

  function renderStartMeta() {
    document.getElementById('meta-best-score').textContent = meta.bestScore.toLocaleString();
    document.getElementById('meta-best-time').textContent = Logic.formatTime(meta.bestTimeSec);
    document.getElementById('meta-best-kills').textContent = meta.bestKills.toLocaleString();
    document.getElementById('meta-clears').textContent = `${meta.clears}회`;
  }

  function renderCharacterGrid() {
    characterGridEl.innerHTML = '';
    Config.CHARACTERS.forEach((ch) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `char-card ${ch.id === selectedCharId ? 'selected' : ''} ${ch.unlocked ? '' : 'locked'}`;
      card.disabled = !ch.unlocked;

      const portrait = document.createElement('canvas');
      portrait.className = 'char-portrait';
      portrait.width = 58;
      portrait.height = 58;
      if (ch.unlocked) {
        window.GameSprites.drawPortrait(portrait, ch.id);
      } else {
        const pc = portrait.getContext('2d');
        pc.fillStyle = '#475569';
        pc.font = 'bold 22px sans-serif';
        pc.textAlign = 'center';
        pc.textBaseline = 'middle';
        pc.fillText('?', 29, 30);
      }

      const info = document.createElement('div');
      info.className = 'char-info';
      info.innerHTML = `
        <h3>${ch.name} <span style="font-size:11px;color:#9eb2a8;">${ch.engName}</span></h3>
        <div class="char-role">${ch.title}</div>
        <div class="char-desc">${ch.desc}</div>
      `;

      card.appendChild(portrait);
      card.appendChild(info);

      if (ch.unlocked) {
        card.addEventListener('click', () => {
          selectedCharId = ch.id;
          renderCharacterGrid();
        });
      }
      characterGridEl.appendChild(card);
    });
  }

  // 캔버스 크기 (레티나 대응 + 픽셀 선명도 유지)
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // 숲 바닥 장식물(풀/돌)을 결정적으로 미리 생성 (자연스러운 인디 2D 타일맵 느낌)
  const floorProps = [];
  for (let i = 0; i < 240; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 7 + 13) % 233280) / 233280;
    floorProps.push({
      x: 40 + r1 * (Config.WORLD.width - 80),
      y: 40 + r2 * (Config.WORLD.height - 80),
      kind: i % 3 === 0 ? 'stone' : 'grass',
    });
  }

  // 입력 상태
  const keys = new Set();
  const joystick = {
    active: false,
    pointerId: null,
    originX: 0,
    originY: 0,
    curX: 0,
    curY: 0,
    dx: 0,
    dy: 0,
    maxRadius: 56,
  };

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    keys.add(code);

    if (state.mode === 'playing') {
      if (code === 'Space') {
        e.preventDefault();
        triggerDash();
      } else if (code === 'KeyP' || code === 'Escape') {
        pauseGame();
      }
    } else if (state.mode === 'paused') {
      if (code === 'KeyP' || code === 'Escape') {
        resumeGame();
      }
    } else if (state.mode === 'levelup') {
      if (code === 'Digit1') selectUpgradeByIndex(0);
      else if (code === 'Digit2') selectUpgradeByIndex(1);
      else if (code === 'Digit3') selectUpgradeByIndex(2);
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'playing') return;
    Audio.unlock();
    if (joystick.active) return;
    joystick.active = true;
    joystick.pointerId = e.pointerId;
    joystick.originX = e.clientX;
    joystick.originY = e.clientY;
    joystick.curX = e.clientX;
    joystick.curY = e.clientY;
    joystick.dx = 0;
    joystick.dy = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!joystick.active || e.pointerId !== joystick.pointerId) return;
    const rawDx = e.clientX - joystick.originX;
    const rawDy = e.clientY - joystick.originY;
    const d = Math.hypot(rawDx, rawDy);
    const clamped = Math.min(d, joystick.maxRadius);
    if (d > 4) {
      joystick.dx = (rawDx / d) * (clamped / joystick.maxRadius);
      joystick.dy = (rawDy / d) * (clamped / joystick.maxRadius);
      joystick.curX = joystick.originX + (rawDx / d) * clamped;
      joystick.curY = joystick.originY + (rawDy / d) * clamped;
    } else {
      joystick.dx = 0;
      joystick.dy = 0;
      joystick.curX = joystick.originX;
      joystick.curY = joystick.originY;
    }
  });

  function endJoystick(e) {
    if (!joystick.active || (e && e.pointerId !== joystick.pointerId)) return;
    joystick.active = false;
    joystick.pointerId = null;
    joystick.dx = 0;
    joystick.dy = 0;
  }
  canvas.addEventListener('pointerup', endJoystick);
  canvas.addEventListener('pointercancel', endJoystick);

  let state = createInitialState();
  let currentUpgradeChoices = [];

  function createInitialState() {
    const ch = getSelectedCharacter();
    const baseStats = Logic.computePlayerStats({}, ch);
    return {
      mode: 'start',
      character: ch,
      elapsed: 0,
      endless: false,
      clearedOnce: false,
      nextBossTimeSec: Logic.getNextBossSpawnTime(0), // 120초(2분)부터 시작
      bossCount: 0,
      kills: 0,
      score: 0,
      shakeTime: 0,
      shakeMag: 0,
      spawnTimer: 0.6,
      bannerText: '',
      bannerTimer: 0,

      player: {
        x: Config.WORLD.width / 2,
        y: Config.WORLD.height / 2,
        faceX: 1,
        faceY: 0,
        facingLeft: false,
        moving: false,
        animTimer: 0,
        radius: Config.PLAYER_BASE.radius,
        hp: baseStats.maxHp,
        maxHp: baseStats.maxHp,
        level: 1,
        xp: 0,
        xpNext: Logic.xpRequiredForLevel(1),
        invuln: 0,
        dashTimer: 0,
        dashCd: 0,
        dashDirX: 1,
        dashDirY: 0,
        weapons: { [ch.startWeapon]: 1 },
        passives: {},
      },

      weaponTimers: {
        bolt: 0.2,
        lightning: 0.6,
        nova: 0.8,
        railgun: 0.9,
      },
      orbitAngle: 0,
      orbitHitMap: new Map(),

      enemies: [],
      bullets: [],
      enemyBullets: [],
      gems: [],
      particles: [],
      floatTexts: [],
      effects: [],
    };
  }

  function startNewGame() {
    Audio.unlock();
    state = createInitialState();
    state.mode = 'playing';
    hideAllOverlays();
    hud.classList.remove('hidden');
    dashControl.classList.remove('hidden');
    bossBar.classList.add('hidden');
    renderLoadout();
    updateHud();
    showBanner(`${state.character.name} 방송 시작! 2분마다 보스 출현 · 목표 30:00`);
  }

  function hideAllOverlays() {
    screenStart.classList.add('hidden');
    screenLevelup.classList.add('hidden');
    screenPause.classList.add('hidden');
    screenGameover.classList.add('hidden');
    screenBackup.classList.add('hidden');
  }

  function pauseGame() {
    if (state.mode !== 'playing') return;
    state.mode = 'paused';
    screenPause.classList.remove('hidden');
  }

  function resumeGame() {
    if (state.mode !== 'paused') return;
    state.mode = 'playing';
    screenPause.classList.add('hidden');
  }

  function goHome() {
    state.mode = 'start';
    hideAllOverlays();
    hud.classList.add('hidden');
    dashControl.classList.add('hidden');
    screenStart.classList.remove('hidden');
    renderStartMeta();
    renderCharacterGrid();
  }

  function showBanner(text) {
    state.bannerText = text;
    state.bannerTimer = 3.4;
  }

  function triggerDash() {
    const p = state.player;
    if (p.dashCd > 0 || p.dashTimer > 0) return;
    const dir = getMoveInput();
    if (Math.hypot(dir.x, dir.y) > 0.1) {
      const n = Logic.normalize(dir.x, dir.y);
      p.dashDirX = n.x;
      p.dashDirY = n.y;
    } else {
      p.dashDirX = p.faceX;
      p.dashDirY = p.faceY;
    }
    p.dashTimer = Config.PLAYER_BASE.dashDuration;
    p.dashCd = Config.PLAYER_BASE.dashCooldown;
    p.invuln = Math.max(p.invuln, Config.PLAYER_BASE.dashDuration + 0.14);
    Audio.dash();
    spawnBurst(p.x, p.y, '#86efac', 10, 140);
  }

  function getMoveInput() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;

    if (x !== 0 || y !== 0) {
      return Logic.normalize(x, y);
    }
    if (joystick.active) {
      return { x: joystick.dx, y: joystick.dy };
    }
    return { x: 0, y: 0 };
  }

  function openLevelUp() {
    state.mode = 'levelup';
    Audio.levelUp();
    currentUpgradeChoices = Logic.rollUpgradeChoices(state.player.weapons, state.player.passives, 3);
    upgradeCardsEl.innerHTML = '';

    currentUpgradeChoices.forEach((choice, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const kindClass = choice.type === 'weapon' ? 'is-active' : choice.type === 'passive' ? 'is-passive' : '';
      const catClass = choice.type === 'weapon' ? 'active' : choice.type === 'passive' ? 'passive' : 'bonus';
      btn.className = `upgrade-card ${kindClass}`;

      const lvText = choice.type === 'bonus'
        ? 'BONUS'
        : choice.isNew
          ? 'NEW'
          : `LV.${choice.currentLevel} → ${choice.nextLevel}`;

      btn.innerHTML = `
        <div class="card-cat-row">
          <span class="cat-badge ${catClass}">${choice.categoryLabel}</span>
          <span class="lv-badge ${choice.isNew ? 'new' : ''}">${lvText}</span>
        </div>
        <div class="card-head">
          <span class="card-icon">${choice.icon}</span>
          <span class="card-name">${choice.name}</span>
        </div>
        <div class="card-desc">${choice.description}</div>
        <div class="card-key">단축키 [${idx + 1}]</div>
      `;
      btn.addEventListener('click', () => selectUpgradeByIndex(idx));
      upgradeCardsEl.appendChild(btn);
    });

    screenLevelup.classList.remove('hidden');
  }

  function selectUpgradeByIndex(index) {
    const choice = currentUpgradeChoices[index];
    if (!choice || state.mode !== 'levelup') return;
    const p = state.player;

    if (choice.type === 'weapon') {
      p.weapons[choice.id] = (p.weapons[choice.id] || 0) + 1;
    } else if (choice.type === 'passive') {
      p.passives[choice.id] = (p.passives[choice.id] || 0) + 1;
      const stats = Logic.computePlayerStats(p.passives, state.character);
      p.maxHp = stats.maxHp;
      if (choice.id === 'armor') {
        p.hp = Math.min(p.maxHp, p.hp + Config.PASSIVES.armor.healAmount);
      }
    } else if (choice.type === 'bonus') {
      if (choice.id === 'heal') p.hp = Math.min(p.maxHp, p.hp + 50);
      else if (choice.id === 'score') state.score += 300;
    }

    screenLevelup.classList.add('hidden');
    state.mode = 'playing';
    renderLoadout();
    updateHud();
  }

  function renderLoadout() {
    const p = state.player;
    const actives = Object.entries(p.weapons)
      .map(([id, lv]) => {
        const def = Config.WEAPONS[id];
        return def ? `<span class="loadout-pill active" title="액티브: ${def.name}">${def.icon} Lv.${lv}</span>` : '';
      })
      .join('');
    const passives = Object.entries(p.passives)
      .map(([id, lv]) => {
        const def = Config.PASSIVES[id];
        return def ? `<span class="loadout-pill passive" title="패시브: ${def.name}">${def.icon} Lv.${lv}</span>` : '';
      })
      .join('');

    activeStrip.innerHTML = actives || '<span class="loadout-empty">없음</span>';
    passiveStrip.innerHTML = passives || '<span class="loadout-empty">없음</span>';
  }

  function finishRun(cleared) {
    state.mode = 'gameover';
    const nextMeta = Logic.recordRun(meta, {
      character: state.character.id,
      score: state.score,
      timeSec: state.elapsed,
      kills: state.kills,
      level: state.player.level,
      cleared: cleared || state.clearedOnce,
    });
    saveMeta(nextMeta);

    const badge = document.getElementById('result-badge');
    const title = document.getElementById('result-title');
    const sub = document.getElementById('result-subtitle');
    const btnEndless = document.getElementById('btn-endless');

    if (cleared) {
      badge.className = 'soop-tag';
      badge.textContent = '30:00 CLEAR!';
      title.textContent = `${state.character.name} 30분 생존 성공!`;
      sub.textContent = '30분 보스를 격파했습니다! 이제부터 1분마다 보스가 등장하는 무한 모드에 도전할 수 있어요.';
      btnEndless.classList.remove('hidden');
    } else {
      badge.className = 'soop-tag danger';
      badge.textContent = 'BROADCAST ENDED';
      title.textContent = '방송 종료';
      sub.textContent = '다시 출격해 액티브와 패시브 조합을 완성해 보세요.';
      btnEndless.classList.add('hidden');
    }

    document.getElementById('res-time').textContent = Logic.formatTime(state.elapsed);
    document.getElementById('res-score').textContent = state.score.toLocaleString();
    document.getElementById('res-kills').textContent = state.kills.toLocaleString();
    document.getElementById('res-level').textContent = `LV. ${state.player.level}`;

    screenGameover.classList.remove('hidden');
  }

  function spawnEnemy(typeId, bossMeta = null) {
    const def = Config.ENEMIES[typeId];
    const wave = Logic.getWaveParams(state.elapsed);
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = Math.max(viewW, viewH) * 0.56 + 60;
    const x = Math.max(48, Math.min(Config.WORLD.width - 48, state.player.x + Math.cos(angle) * spawnDist));
    const y = Math.max(48, Math.min(Config.WORLD.height - 48, state.player.y + Math.sin(angle) * spawnDist));

    const isBoss = Boolean(def.isBoss);
    const hpScale = isBoss
      ? 0.65 + (bossMeta ? bossMeta.waveIndex * 0.28 : 0.4)
      : wave.hpMult;
    const maxHp = Math.round(def.hp * hpScale);

    const isFinal30mBoss = Boolean(bossMeta && bossMeta.isFinal30m);
    const bossLabel = isFinal30mBoss
      ? '30분 최종 보스: 숲의 대마왕'
      : bossMeta && bossMeta.isEndless
        ? `무한 보스 #${bossMeta.waveIndex}`
        : `웨이브 보스 (${Logic.formatTime(bossMeta ? bossMeta.scheduledSec : state.elapsed)})`;

    state.enemies.push({
      id: Math.random().toString(36).slice(2),
      type: typeId,
      name: isBoss ? bossLabel : def.name,
      isBoss,
      isFinal30mBoss,
      x,
      y,
      radius: isFinal30mBoss ? 38 : def.radius,
      hp: maxHp,
      maxHp,
      speed: def.speed * (isBoss ? 1 + Math.min(0.35, state.elapsed / 3600) : wave.speedMult),
      damage: def.damage,
      xp: def.xp,
      score: def.score,
      color: def.color,
      hitFlash: 0,
      shootTimer: def.shootCooldown ? 1.3 + Math.random() : 0,
      knockX: 0,
      knockY: 0,
    });

    if (isBoss) {
      Audio.boss();
      addShake(0.3, 6);
      showBanner(`${bossLabel} 출현!`);
    }
  }

  function addShake(duration, mag) {
    state.shakeTime = Math.max(state.shakeTime, duration);
    state.shakeMag = Math.max(state.shakeMag, mag);
  }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.7) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 3 + Math.random() * 2.5,
        color,
        life: 0.24 + Math.random() * 0.22,
        maxLife: 0.46,
      });
    }
  }

  function spawnFloatText(x, y, text, color) {
    if (state.floatTexts.length > 42) return;
    state.floatTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 12,
      vy: -38,
      text,
      color,
      life: 0.52,
      maxLife: 0.52,
    });
  }

  function damageEnemy(enemy, dmg, knockX = 0, knockY = 0, color = '#ffffff') {
    if (enemy.hp <= 0) return;
    enemy.hp -= dmg;
    enemy.hitFlash = 0.09;
    if (!enemy.isBoss) {
      enemy.knockX += knockX;
      enemy.knockY += knockY;
    }
    spawnFloatText(enemy.x, enemy.y, `${dmg}`, color);

    if (enemy.hp <= 0) {
      state.kills += 1;
      state.score += enemy.score;
      spawnBurst(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 28 : 8, enemy.isBoss ? 220 : 120);
      state.gems.push({
        x: enemy.x,
        y: enemy.y,
        xp: enemy.xp,
        isBig: enemy.xp >= 20,
      });

      if (enemy.isBoss) {
        addShake(0.35, 8);
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 35);
        if (enemy.isFinal30mBoss && !state.clearedOnce) {
          state.clearedOnce = true;
          finishRun(true);
        } else {
          showBanner(`${enemy.name} 격파! 체력 +35 회복`);
        }
      }
    }
  }

  function findNearestEnemy(x, y, maxRange = Infinity, excludeSet = null) {
    let best = null;
    let bestD2 = maxRange * maxRange;
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (excludeSet && excludeSet.has(e.id)) continue;
      const d2 = Logic.distSq(x, y, e.x, e.y);
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  function updateWeapons(dt) {
    const p = state.player;

    // 1. 별빛 볼트
    if (p.weapons.bolt) {
      state.weaponTimers.bolt -= dt;
      if (state.weaponTimers.bolt <= 0) {
        const st = Logic.getWeaponStats('bolt', p.weapons.bolt, p.passives, state.character);
        const target = findNearestEnemy(p.x, p.y, 520);
        if (target) {
          state.weaponTimers.bolt = st.cooldown;
          const baseAngle = Math.atan2(target.y - p.y, target.x - p.x);
          const spread = 0.15;
          for (let i = 0; i < st.count; i++) {
            const offset = (i - (st.count - 1) / 2) * spread;
            const a = baseAngle + offset;
            state.bullets.push({
              x: p.x,
              y: p.y,
              vx: Math.cos(a) * st.speed,
              vy: Math.sin(a) * st.speed,
              radius: 5,
              damage: st.damage,
              pierce: st.pierce,
              hitIds: new Set(),
              life: 1.5,
              color: Config.WEAPONS.bolt.color,
            });
          }
          Audio.shoot();
        } else {
          state.weaponTimers.bolt = 0.15;
        }
      }
    }

    // 2. 회전 방패검
    if (p.weapons.orbit) {
      const st = Logic.getWeaponStats('orbit', p.weapons.orbit, p.passives, state.character);
      state.orbitAngle += st.angularSpeed * dt;
      for (const [id, cd] of state.orbitHitMap.entries()) {
        if (cd - dt <= 0) state.orbitHitMap.delete(id);
        else state.orbitHitMap.set(id, cd - dt);
      }
      for (let i = 0; i < st.count; i++) {
        const a = state.orbitAngle + (Math.PI * 2 * i) / st.count;
        const bx = p.x + Math.cos(a) * st.radius;
        const by = p.y + Math.sin(a) * st.radius;
        for (const e of state.enemies) {
          if (e.hp <= 0 || state.orbitHitMap.has(e.id)) continue;
          if (Logic.circlesOverlap(bx, by, st.bladeSize, e.x, e.y, e.radius)) {
            const n = Logic.normalize(e.x - p.x, e.y - p.y);
            damageEnemy(e, st.damage, n.x * 95, n.y * 95, '#93c5fd');
            state.orbitHitMap.set(e.id, 0.32);
          }
        }
      }
    }

    // 3. 연쇄 낙뢰
    if (p.weapons.lightning) {
      state.weaponTimers.lightning -= dt;
      if (state.weaponTimers.lightning <= 0) {
        const st = Logic.getWeaponStats('lightning', p.weapons.lightning, p.passives, state.character);
        const visited = new Set();
        const points = [{ x: p.x, y: p.y }];
        let curX = p.x;
        let curY = p.y;

        for (let i = 0; i < st.chains; i++) {
          const next = findNearestEnemy(curX, curY, st.range, visited);
          if (!next) break;
          visited.add(next.id);
          points.push({ x: next.x, y: next.y });
          damageEnemy(next, st.damage, 0, 0, '#fde047');
          curX = next.x;
          curY = next.y;
        }

        if (points.length > 1) {
          state.weaponTimers.lightning = st.cooldown;
          state.effects.push({
            type: 'lightning',
            points,
            life: 0.22,
            maxLife: 0.22,
            color: Config.WEAPONS.lightning.color,
          });
          Audio.lightning();
        } else {
          state.weaponTimers.lightning = 0.2;
        }
      }
    }

    // 4. 숲의 충격파
    if (p.weapons.nova) {
      state.weaponTimers.nova -= dt;
      if (state.weaponTimers.nova <= 0) {
        const st = Logic.getWeaponStats('nova', p.weapons.nova, p.passives, state.character);
        state.weaponTimers.nova = st.cooldown;
        state.effects.push({
          type: 'nova',
          x: p.x,
          y: p.y,
          maxRadius: st.radius,
          life: 0.32,
          maxLife: 0.32,
          color: Config.WEAPONS.nova.color,
        });
        Audio.nova();
        for (const e of state.enemies) {
          if (e.hp <= 0) continue;
          const d = Logic.dist(p.x, p.y, e.x, e.y);
          if (d <= st.radius + e.radius) {
            const n = Logic.normalize(e.x - p.x, e.y - p.y);
            damageEnemy(e, st.damage, n.x * st.knockback, n.y * st.knockback, '#86efac');
          }
        }
      }
    }

    // 5. 직선 관통 빔 (플레이어가 바라보는 방향이 아닌, 가장 가까운 적이 오는 방향으로 일자 발사!)
    if (p.weapons.railgun) {
      state.weaponTimers.railgun -= dt;
      if (state.weaponTimers.railgun <= 0) {
        const st = Logic.getWeaponStats('railgun', p.weapons.railgun, p.passives, state.character);
        const primaryDir = Logic.getDirectionToNearestEnemy(p.x, p.y, state.enemies, {
          x: p.faceX,
          y: p.faceY,
        });
        state.weaponTimers.railgun = st.cooldown;

        const dirs = [primaryDir];
        if (st.level >= 5) {
          dirs.push({ x: -primaryDir.x, y: -primaryDir.y });
        }

        for (const dir of dirs) {
          const x2 = p.x + dir.x * st.length;
          const y2 = p.y + dir.y * st.length;
          state.effects.push({
            type: 'railgun',
            x1: p.x,
            y1: p.y,
            x2,
            y2,
            width: st.width,
            life: 0.25,
            maxLife: 0.25,
            color: Config.WEAPONS.railgun.color,
          });
          for (const e of state.enemies) {
            if (e.hp <= 0) continue;
            const dSq = Logic.pointToSegmentDistSq(e.x, e.y, p.x, p.y, x2, y2);
            const hitR = st.width * 0.5 + e.radius;
            if (dSq <= hitR * hitR) {
              damageEnemy(e, st.damage, dir.x * 85, dir.y * 85, '#5eead4');
            }
          }
        }
        Audio.laser();
      }
    }
  }

  function update(dt) {
    if (state.mode !== 'playing') return;

    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);

    const p = state.player;
    const pStats = Logic.computePlayerStats(p.passives, state.character);
    p.maxHp = pStats.maxHp;

    if (p.invuln > 0) p.invuln -= dt;
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);

    const move = getMoveInput();
    const moveMag = Math.hypot(move.x, move.y);
    p.moving = moveMag > 0.08;
    if (p.moving) {
      const n = Logic.normalize(move.x, move.y);
      p.faceX = n.x;
      p.faceY = n.y;
      if (Math.abs(move.x) > 0.08) p.facingLeft = move.x < 0;
      p.animTimer += dt * 7;
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      const dashSpd = pStats.speed * Config.PLAYER_BASE.dashSpeedMultiplier;
      p.x += p.dashDirX * dashSpd * dt;
      p.y += p.dashDirY * dashSpd * dt;
    } else {
      p.x += move.x * pStats.speed * dt;
      p.y += move.y * pStats.speed * dt;
    }

    p.x = Math.max(p.radius + 16, Math.min(Config.WORLD.width - p.radius - 16, p.x));
    p.y = Math.max(p.radius + 16, Math.min(Config.WORLD.height - p.radius - 16, p.y));

    // 보스 출현 스케줄: 30분 이전 2분 단위, 30분(무한모드) 이후 1분 단위
    if (state.elapsed >= state.nextBossTimeSec) {
      const scheduled = state.nextBossTimeSec;
      state.bossCount += 1;
      const isFinal30m = scheduled === Config.WORLD.victoryTimeSec;
      const isEndlessBoss = scheduled > Config.WORLD.victoryTimeSec;
      spawnEnemy('boss', {
        waveIndex: state.bossCount,
        scheduledSec: scheduled,
        isFinal30m,
        isEndless: isEndlessBoss,
      });
      state.nextBossTimeSec = Logic.getNextBossSpawnTime(scheduled);
    }

    // 일반 적 스폰
    const wave = Logic.getWaveParams(state.elapsed);
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.enemies.length < wave.maxEnemies) {
      state.spawnTimer = wave.spawnInterval;
      spawnEnemy(Logic.pickWeighted(wave.weights));
    }

    updateWeapons(dt);

    // 플레이어 탄환
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0) {
        state.bullets.splice(i, 1);
        continue;
      }
      for (const e of state.enemies) {
        if (e.hp <= 0 || b.hitIds.has(e.id)) continue;
        if (Logic.circlesOverlap(b.x, b.y, b.radius, e.x, e.y, e.radius)) {
          b.hitIds.add(e.id);
          const n = Logic.normalize(b.vx, b.vy);
          damageEnemy(e, b.damage, n.x * 55, n.y * 55, '#bae6fd');
          b.pierce -= 1;
          if (b.pierce <= 0) {
            state.bullets.splice(i, 1);
            break;
          }
        }
      }
    }

    // 적 이동 및 공격
    let activeBoss = null;
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) {
        state.enemies.splice(i, 1);
        continue;
      }
      if (e.isBoss) activeBoss = e;
      if (e.hitFlash > 0) e.hitFlash -= dt;

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      let moveScale = 1;
      if (e.type === 'spitter' && d < Config.ENEMIES.spitter.preferredDist) {
        moveScale = -0.35;
      }

      e.x += (dx / d) * e.speed * moveScale * dt + e.knockX * dt;
      e.y += (dy / d) * e.speed * moveScale * dt + e.knockY * dt;
      e.knockX *= Math.pow(0.08, dt);
      e.knockY *= Math.pow(0.08, dt);

      if (e.type === 'spitter' || e.isBoss) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          if (e.isBoss) {
            e.shootTimer = Config.ENEMIES.boss.shootCooldown;
            const count = e.isFinal30mBoss ? 12 : 8;
            const baseA = Math.atan2(dy, dx);
            for (let k = 0; k < count; k++) {
              const a = baseA + (Math.PI * 2 * k) / count;
              state.enemyBullets.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 200,
                vy: Math.sin(a) * 200,
                radius: 6,
                damage: 14,
                life: 3.0,
                color: '#f97316',
              });
            }
          } else if (d < 440) {
            e.shootTimer = Config.ENEMIES.spitter.shootCooldown;
            state.enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: (dx / d) * 220,
              vy: (dy / d) * 220,
              radius: 5,
              damage: e.damage,
              life: 2.5,
              color: '#facc15',
            });
          } else {
            e.shootTimer = 0.5;
          }
        }
      }

      if (p.invuln <= 0 && Logic.circlesOverlap(p.x, p.y, p.radius - 2, e.x, e.y, e.radius - 2)) {
        hurtPlayer(e.damage);
      }
    }

    // 적 탄환
    for (let i = state.enemyBullets.length - 1; i >= 0; i--) {
      const eb = state.enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      if (eb.life <= 0) {
        state.enemyBullets.splice(i, 1);
        continue;
      }
      if (p.invuln <= 0 && Logic.circlesOverlap(p.x, p.y, p.radius - 2, eb.x, eb.y, eb.radius)) {
        state.enemyBullets.splice(i, 1);
        hurtPlayer(eb.damage);
      }
    }

    // 경험치 보석
    for (let i = state.gems.length - 1; i >= 0; i--) {
      const g = state.gems[i];
      const d = Logic.dist(p.x, p.y, g.x, g.y);
      if (d < pStats.pickupRadius) {
        const pull = 360 + (pStats.pickupRadius - d) * 2.4;
        const n = Logic.normalize(p.x - g.x, p.y - g.y);
        g.x += n.x * pull * dt;
        g.y += n.y * pull * dt;
      }
      if (d <= p.radius + 11) {
        p.xp += g.xp;
        state.score += g.xp;
        state.gems.splice(i, 1);
        Audio.xp();
        if (p.xp >= p.xpNext) {
          p.xp -= p.xpNext;
          p.level += 1;
          p.xpNext = Logic.xpRequiredForLevel(p.level);
          openLevelUp();
          break;
        }
      }
    }

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floatTexts.length - 1; i >= 0; i--) {
      const ft = state.floatTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatTexts.splice(i, 1);
    }
    for (let i = state.effects.length - 1; i >= 0; i--) {
      state.effects[i].life -= dt;
      if (state.effects[i].life <= 0) state.effects.splice(i, 1);
    }

    if (activeBoss) {
      bossBar.classList.remove('hidden');
      bossNameEl.textContent = activeBoss.name;
      bossHpText.textContent = `${Math.max(0, Math.ceil(activeBoss.hp))} / ${activeBoss.maxHp}`;
      bossBarFill.style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
    } else {
      bossBar.classList.add('hidden');
    }

    updateHud();
  }

  function hurtPlayer(dmg) {
    const p = state.player;
    p.hp = Math.max(0, p.hp - dmg);
    p.invuln = Config.PLAYER_BASE.invulnDuration;
    Audio.hurt();
    addShake(0.2, 5);
    spawnBurst(p.x, p.y, '#e11d48', 12, 145);
    if (p.hp <= 0) {
      finishRun(false);
    }
  }

  function updateHud() {
    const p = state.player;
    xpBarFill.style.width = `${Math.min(100, (p.xp / p.xpNext) * 100)}%`;
    xpLabel.textContent = `LV. ${p.level}`;
    hpBarFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    timerText.textContent = Logic.formatTime(state.elapsed);
    killsText.textContent = state.kills.toLocaleString();
    scoreText.textContent = state.score.toLocaleString();

    if (state.endless || state.elapsed >= Config.WORLD.victoryTimeSec) {
      modePill.textContent = '무한 모드 (보스 1분)';
      modePill.classList.add('endless');
    } else {
      modePill.textContent = `다음 보스 ${Logic.formatTime(state.nextBossTimeSec)}`;
      modePill.classList.remove('endless');
    }

    if (p.dashCd > 0) {
      btnDash.classList.add('cooling');
      dashCdEl.textContent = `${p.dashCd.toFixed(1)}s`;
    } else {
      btnDash.classList.remove('cooling');
      dashCdEl.textContent = 'READY';
    }
  }

  function render() {
    // 따뜻한 다크 숲 바닥 배경
    ctx.fillStyle = '#1b2620';
    ctx.fillRect(0, 0, viewW, viewH);

    const p = state.player;
    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * state.shakeMag * 2;
      shakeY = (Math.random() - 0.5) * state.shakeMag * 2;
    }

    const camX = Math.floor(p.x - viewW / 2 + shakeX);
    const camY = Math.floor(p.y - viewH / 2 + shakeY);

    ctx.save();
    ctx.translate(-camX, -camY);

    // 체커보드 느낌의 숲 타일 바닥 (AI 네온 그리드 대신 따뜻한 2D RPG 지형)
    const ts = Config.WORLD.tileSize;
    const startCol = Math.max(0, Math.floor(camX / ts));
    const endCol = Math.min(Math.ceil(Config.WORLD.width / ts), Math.ceil((camX + viewW) / ts));
    const startRow = Math.max(0, Math.floor(camY / ts));
    const endRow = Math.min(Math.ceil(Config.WORLD.height / ts), Math.ceil((camY + viewH) / ts));

    for (let r = startRow; r < endRow; r++) {
      for (let c = startCol; c < endCol; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#1e2b24' : '#1b2720';
        ctx.fillRect(c * ts, r * ts, ts, ts);
      }
    }

    // 풀과 조약돌 디테일
    for (const prop of floorProps) {
      if (prop.x < camX - 20 || prop.x > camX + viewW + 20 || prop.y < camY - 20 || prop.y > camY + viewH + 20) {
        continue;
      }
      if (prop.kind === 'grass') {
        ctx.fillStyle = '#2d4739';
        ctx.fillRect(prop.x, prop.y, 4, 8);
        ctx.fillRect(prop.x + 5, prop.y + 2, 4, 6);
      } else {
        ctx.fillStyle = '#313d37';
        ctx.fillRect(prop.x, prop.y, 8, 5);
        ctx.fillStyle = '#405048';
        ctx.fillRect(prop.x + 1, prop.y, 5, 2);
      }
    }

    // 숲 울타리 경계
    ctx.strokeStyle = '#6b4f35';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, Config.WORLD.width - 8, Config.WORLD.height - 8);

    // 경험치 별 보석
    for (const g of state.gems) {
      const sp = g.isBig ? Sprites.gemBig : Sprites.gemSmall;
      ctx.drawImage(sp, Math.round(g.x - sp.width / 2), Math.round(g.y - sp.height / 2));
    }

    // 이펙트
    for (const fx of state.effects) {
      const alpha = Math.max(0, fx.life / fx.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (fx.type === 'nova') {
        const curR = fx.maxRadius * (1 - alpha * 0.65);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, curR, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.type === 'railgun') {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = fx.width * alpha;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        ctx.lineTo(fx.x2, fx.y2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, fx.width * 0.32 * alpha);
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        ctx.lineTo(fx.x2, fx.y2);
        ctx.stroke();
      } else if (fx.type === 'lightning') {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        fx.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }

    // 회전 방패검
    if (p.weapons.orbit) {
      const st = Logic.getWeaponStats('orbit', p.weapons.orbit, p.passives, state.character);
      for (let i = 0; i < st.count; i++) {
        const a = state.orbitAngle + (Math.PI * 2 * i) / st.count;
        const bx = p.x + Math.cos(a) * st.radius;
        const by = p.y + Math.sin(a) * st.radius;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-3, -st.bladeSize, 6, st.bladeSize * 1.7);
        ctx.fillStyle = '#3b82f6';
        ctx.fillRect(-6, 2, 12, 4);
        ctx.restore();
      }
    }

    // 적 스프라이트 렌더링
    for (const e of state.enemies) {
      // 바닥 그림자
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + e.radius * 0.85, e.radius * 0.8, e.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();

      const sp = Sprites[e.type] || Sprites.swarmer;
      ctx.save();
      if (e.hitFlash > 0) {
        ctx.filter = 'brightness(2.2)';
      }
      const bob = Math.sin(state.elapsed * 6 + e.x * 0.05) * 1.5;
      ctx.drawImage(sp, Math.round(e.x - sp.width / 2), Math.round(e.y - sp.height / 2 + bob));
      ctx.restore();

      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = e.radius * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.65)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw, 4);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 10, bw * (e.hp / e.maxHp), 4);
      }
    }

    // 탄환
    for (const b of state.bullets) {
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const eb of state.enemyBullets) {
      ctx.fillStyle = eb.color;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 플레이어 (감블러 16비트 픽셀 스프라이트)
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 17, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const frame = p.moving && Math.floor(p.animTimer) % 2 === 1 ? Sprites.gambler1 : Sprites.gambler0;
    ctx.translate(Math.round(p.x), Math.round(p.y));
    if (p.facingLeft) ctx.scale(-1, 1);
    ctx.drawImage(frame, Math.round(-frame.width / 2), Math.round(-frame.height / 2));
    ctx.restore();

    // 캐릭터 이름표
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(state.character.name, p.x + 1, p.y - 24);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(state.character.name, p.x, p.y - 25);

    // 파티클
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x - pt.size / 2), Math.round(pt.y - pt.size / 2), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 데미지 팝업
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const ft of state.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#000000';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 알림 배너
    if (state.bannerTimer > 0 && state.mode === 'playing') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.bannerTimer);
      const bw = Math.min(viewW - 28, 430);
      ctx.fillStyle = 'rgba(20, 28, 25, 0.92)';
      ctx.fillRect((viewW - bw) / 2, 124, bw, 36);
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect((viewW - bw) / 2, 124, bw, 36);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 13.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.bannerText, viewW / 2, 147);
      ctx.restore();
    }

    // 모바일 가상 조이스틱
    if (joystick.active && state.mode === 'playing') {
      ctx.save();
      ctx.strokeStyle = 'rgba(134, 239, 172, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joystick.originX, joystick.originY, joystick.maxRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(34, 197, 94, 0.65)';
      ctx.beginPath();
      ctx.arc(joystick.curX, joystick.curY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 버튼 연결
  document.getElementById('btn-start').addEventListener('click', startNewGame);
  document.getElementById('btn-retry').addEventListener('click', startNewGame);
  document.getElementById('btn-restart-pause').addEventListener('click', startNewGame);
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-quit-pause').addEventListener('click', goHome);
  document.getElementById('btn-home').addEventListener('click', goHome);
  document.getElementById('btn-endless').addEventListener('click', () => {
    state.endless = true;
    screenGameover.classList.add('hidden');
    state.mode = 'playing';
    showBanner('무한 모드 진입! 이제부터 1분마다 보스가 등장합니다');
  });

  btnPause.addEventListener('click', () => {
    if (state.mode === 'playing') pauseGame();
    else if (state.mode === 'paused') resumeGame();
  });

  btnMute.addEventListener('click', () => {
    const isMuted = Audio.toggleMute();
    btnMute.textContent = isMuted ? '🔇' : '🔊';
  });

  btnDash.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (state.mode === 'playing') triggerDash();
  });

  // 백업 / 복원
  const backupTextarea = document.getElementById('backup-textarea');
  const backupStatus = document.getElementById('backup-status');

  document.getElementById('btn-open-backup').addEventListener('click', () => {
    backupTextarea.value = Logic.serializeMeta(meta);
    backupStatus.textContent = '';
    screenBackup.classList.remove('hidden');
  });

  document.getElementById('btn-close-backup').addEventListener('click', () => {
    screenBackup.classList.add('hidden');
  });

  document.getElementById('btn-copy-backup').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(backupTextarea.value);
      backupStatus.style.color = '#22c55e';
      backupStatus.textContent = '백업 텍스트를 클립보드에 복사했습니다!';
    } catch {
      backupTextarea.select();
      document.execCommand('copy');
      backupStatus.style.color = '#22c55e';
      backupStatus.textContent = '텍스트를 선택·복사했습니다.';
    }
  });

  document.getElementById('btn-download-backup').addEventListener('click', () => {
    const blob = new Blob([Logic.serializeMeta(meta)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `soop-survivor-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById('input-import-file').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = Logic.parseMeta(String(reader.result));
        saveMeta(parsed);
        backupTextarea.value = Logic.serializeMeta(parsed);
        backupStatus.style.color = '#22c55e';
        backupStatus.textContent = 'JSON 파일에서 전적을 복원했습니다!';
      } catch (err) {
        backupStatus.style.color = '#e11d48';
        backupStatus.textContent = `복원 실패: ${err.message}`;
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-restore-text').addEventListener('click', () => {
    try {
      const parsed = Logic.parseMeta(backupTextarea.value);
      saveMeta(parsed);
      backupStatus.style.color = '#22c55e';
      backupStatus.textContent = '텍스트에서 전적을 복원했습니다!';
    } catch (err) {
      backupStatus.style.color = '#e11d48';
      backupStatus.textContent = `복원 실패: ${err.message}`;
    }
  });

  renderCharacterGrid();
  renderStartMeta();
})();
