/**
 * 네온 서바이버 (NEON SURVIVOR) - Canvas 2D 게임 엔진 및 UI 컨트롤러
 */
(function () {
  const Config = window.GameConfig;
  const Logic = window.GameLogic;
  const Audio = window.GameAudio;

  // DOM 요소
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const dashControl = document.getElementById('dash-control');
  const xpBarFill = document.getElementById('xp-bar-fill');
  const xpLabel = document.getElementById('xp-label');
  const hpBarFill = document.getElementById('hp-bar-fill');
  const hpText = document.getElementById('hp-text');
  const loadoutStrip = document.getElementById('loadout-strip');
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

  // 메타 기록(최고 점수 등)
  let meta = loadMeta();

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
      // 사지방 프라이빗 모드 등 storage 제한 무시
    }
    renderStartMeta();
  }

  function renderStartMeta() {
    document.getElementById('meta-best-score').textContent = meta.bestScore.toLocaleString();
    document.getElementById('meta-best-time').textContent = Logic.formatTime(meta.bestTimeSec);
    document.getElementById('meta-best-kills').textContent = meta.bestKills.toLocaleString();
    document.getElementById('meta-clears').textContent = `${meta.clears}회`;
  }

  // 캔버스 크기 (레티나 대응)
  let viewW = window.innerWidth;
  let viewH = window.innerHeight;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // 입력 상태 (키보드 + 모바일 가상 조이스틱)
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

  // 가상 조이스틱 (포인터 이벤트)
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

  // 게임 상태
  let state = createInitialState();
  let currentUpgradeChoices = [];

  function createInitialState() {
    return {
      mode: 'start', // start | playing | levelup | paused | gameover
      elapsed: 0,
      endless: false,
      clearedOnce: false,
      midBossSpawned: false,
      finalBossSpawned: false,
      nextEndlessBossAt: 420,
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
        vx: 0,
        vy: 0,
        faceX: 1,
        faceY: 0,
        radius: Config.PLAYER_BASE.radius,
        hp: Config.PLAYER_BASE.maxHp,
        maxHp: Config.PLAYER_BASE.maxHp,
        level: 1,
        xp: 0,
        xpNext: Logic.xpRequiredForLevel(1),
        invuln: 0,
        dashTimer: 0,
        dashCd: 0,
        dashDirX: 1,
        dashDirY: 0,
        weapons: { bolt: 1 },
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
      effects: [], // lightning chains, nova rings, railgun beams
    };
  }

  // 게임 시작 / 일시정지 / 재시작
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
    showBanner('생존 작전 개시! 5분 뒤 보스를 격파하세요');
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
  }

  function showBanner(text) {
    state.bannerText = text;
    state.bannerTimer = 3.2;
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
    p.invuln = Math.max(p.invuln, Config.PLAYER_BASE.dashDuration + 0.12);
    Audio.dash();
    spawnBurst(p.x, p.y, '#38bdf8', 12, 160);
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

  // 레벨업 UI
  function openLevelUp() {
    state.mode = 'levelup';
    Audio.levelUp();
    currentUpgradeChoices = Logic.rollUpgradeChoices(state.player.weapons, state.player.passives, 3);
    upgradeCardsEl.innerHTML = '';

    currentUpgradeChoices.forEach((choice, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-card';
      btn.style.borderColor = `${choice.color}66`;

      const tagText = choice.type === 'bonus'
        ? 'BONUS'
        : choice.isNew
          ? 'NEW'
          : `LV.${choice.currentLevel} → ${choice.nextLevel}`;

      btn.innerHTML = `
        <div class="card-top">
          <span class="card-icon">${choice.icon}</span>
          <span class="card-tag ${choice.isNew ? 'new' : ''}">${tagText}</span>
        </div>
        <div class="card-name">${choice.name}</div>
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
      const stats = Logic.computePlayerStats(p.passives);
      p.maxHp = stats.maxHp;
      if (choice.id === 'armor') {
        p.hp = Math.min(p.maxHp, p.hp + Config.PASSIVES.armor.healAmount);
      }
    } else if (choice.type === 'bonus') {
      if (choice.id === 'heal') {
        p.hp = Math.min(p.maxHp, p.hp + 50);
      } else if (choice.id === 'score') {
        state.score += 300;
      }
    }

    screenLevelup.classList.add('hidden');
    state.mode = 'playing';
    renderLoadout();
    updateHud();
  }

  function renderLoadout() {
    const p = state.player;
    const pills = [];
    for (const [id, lv] of Object.entries(p.weapons)) {
      const def = Config.WEAPONS[id];
      if (def) pills.push(`<span class="loadout-pill" style="border-color:${def.color}66">${def.icon} Lv.${lv}</span>`);
    }
    for (const [id, lv] of Object.entries(p.passives)) {
      const def = Config.PASSIVES[id];
      if (def) pills.push(`<span class="loadout-pill" style="border-color:${def.color}66">${def.icon} Lv.${lv}</span>`);
    }
    loadoutStrip.innerHTML = pills.join('');
  }

  // 게임 종료 / 클리어
  function finishRun(cleared) {
    state.mode = 'gameover';
    const nextMeta = Logic.recordRun(meta, {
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
      badge.className = 'badge success';
      badge.textContent = 'MISSION COMPLETE';
      title.textContent = '🎉 오메가 코어 격파!';
      sub.textContent = '5분 생존 작전에 성공했습니다! 무한 모드로 최고 점수에 도전해 보세요.';
      btnEndless.classList.remove('hidden');
    } else {
      badge.className = 'badge danger';
      badge.textContent = 'MISSION FAILED';
      title.textContent = '작전 종료';
      sub.textContent = '다시 출격해 더 강력한 무기 조합을 완성해 보세요.';
      btnEndless.classList.add('hidden');
    }

    document.getElementById('res-time').textContent = Logic.formatTime(state.elapsed);
    document.getElementById('res-score').textContent = state.score.toLocaleString();
    document.getElementById('res-kills').textContent = state.kills.toLocaleString();
    document.getElementById('res-level').textContent = `LV. ${state.player.level}`;

    screenGameover.classList.remove('hidden');
  }

  // 스폰 및 전투 도우미
  function spawnEnemy(typeId, isMidBoss = false) {
    const def = Config.ENEMIES[typeId];
    const wave = Logic.getWaveParams(state.elapsed);
    const angle = Math.random() * Math.PI * 2;
    const spawnDist = Math.max(viewW, viewH) * 0.58 + 70;
    const x = Math.max(40, Math.min(Config.WORLD.width - 40, state.player.x + Math.cos(angle) * spawnDist));
    const y = Math.max(40, Math.min(Config.WORLD.height - 40, state.player.y + Math.sin(angle) * spawnDist));

    const hpScale = def.isBoss ? (isMidBoss ? 0.55 : 1 + Math.max(0, state.elapsed - 300) / 180) : wave.hpMult;
    const maxHp = Math.round(def.hp * hpScale);

    state.enemies.push({
      id: Math.random().toString(36).slice(2),
      type: typeId,
      name: isMidBoss ? '중간 보스: 알파 코어' : def.name,
      isBoss: Boolean(def.isBoss),
      isMidBoss,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: isMidBoss ? 28 : def.radius,
      hp: maxHp,
      maxHp,
      speed: def.speed * (def.isBoss ? 1 : wave.speedMult),
      damage: def.damage,
      xp: def.xp,
      score: def.score,
      color: isMidBoss ? '#f97316' : def.color,
      hitFlash: 0,
      shootTimer: def.shootCooldown ? 1.2 + Math.random() : 0,
      knockX: 0,
      knockY: 0,
    });

    if (def.isBoss) {
      Audio.boss();
      addShake(0.35, 8);
      showBanner(`⚠️ ${isMidBoss ? '중간 보스 알파 코어' : '최종 보스 오메가 코어'} 출현!`);
    }
  }

  function addShake(duration, mag) {
    state.shakeTime = Math.max(state.shakeTime, duration);
    state.shakeMag = Math.max(state.shakeMag, mag);
  }

  function spawnBurst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2 + Math.random() * 3,
        color,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
      });
    }
  }

  function spawnFloatText(x, y, text, color) {
    if (state.floatTexts.length > 45) return;
    state.floatTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y: y - 10,
      vy: -42,
      text,
      color,
      life: 0.55,
      maxLife: 0.55,
    });
  }

  function damageEnemy(enemy, dmg, knockX = 0, knockY = 0, color = '#ffffff') {
    if (enemy.hp <= 0) return;
    enemy.hp -= dmg;
    enemy.hitFlash = 0.1;
    if (!enemy.isBoss) {
      enemy.knockX += knockX;
      enemy.knockY += knockY;
    }
    spawnFloatText(enemy.x, enemy.y, `${dmg}`, color);

    if (enemy.hp <= 0) {
      state.kills += 1;
      state.score += enemy.score;
      spawnBurst(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 36 : 10, enemy.isBoss ? 260 : 140);
      state.gems.push({
        x: enemy.x,
        y: enemy.y,
        xp: enemy.xp,
        isBig: enemy.xp >= 20,
      });

      if (enemy.isBoss) {
        addShake(0.45, 11);
        // 체력 회복 보너스
        state.player.hp = Math.min(state.player.maxHp, state.player.hp + 35);
        if (!enemy.isMidBoss && !state.clearedOnce) {
          state.clearedOnce = true;
          finishRun(true);
        } else {
          showBanner('보스 격파! 체력 +35 회복');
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

  // 무기 업데이트
  function updateWeapons(dt) {
    const p = state.player;

    // 1. 플라즈마 볼트
    if (p.weapons.bolt) {
      state.weaponTimers.bolt -= dt;
      if (state.weaponTimers.bolt <= 0) {
        const st = Logic.getWeaponStats('bolt', p.weapons.bolt, p.passives);
        const target = findNearestEnemy(p.x, p.y, 520);
        if (target) {
          state.weaponTimers.bolt = st.cooldown;
          const baseAngle = Math.atan2(target.y - p.y, target.x - p.x);
          const spread = 0.16;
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

    // 2. 궤도 블레이드
    if (p.weapons.orbit) {
      const st = Logic.getWeaponStats('orbit', p.weapons.orbit, p.passives);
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
            damageEnemy(e, st.damage, n.x * 95, n.y * 95, '#d8b4fe');
            state.orbitHitMap.set(e.id, 0.32);
          }
        }
      }
    }

    // 3. 번개 체인
    if (p.weapons.lightning) {
      state.weaponTimers.lightning -= dt;
      if (state.weaponTimers.lightning <= 0) {
        const st = Logic.getWeaponStats('lightning', p.weapons.lightning, p.passives);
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

    // 4. 충격파 링
    if (p.weapons.nova) {
      state.weaponTimers.nova -= dt;
      if (state.weaponTimers.nova <= 0) {
        const st = Logic.getWeaponStats('nova', p.weapons.nova, p.passives);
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
            damageEnemy(e, st.damage, n.x * st.knockback, n.y * st.knockback, '#fda4af');
          }
        }
      }
    }

    // 5. 관통 레이저
    if (p.weapons.railgun) {
      state.weaponTimers.railgun -= dt;
      if (state.weaponTimers.railgun <= 0) {
        const st = Logic.getWeaponStats('railgun', p.weapons.railgun, p.passives);
        state.weaponTimers.railgun = st.cooldown;
        const dirs = [{ x: p.faceX, y: p.faceY }];
        if (st.level >= 5) dirs.push({ x: -p.faceX, y: -p.faceY }); // Lv.5 양방향 오버드라이브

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
            life: 0.24,
            maxLife: 0.24,
            color: Config.WEAPONS.railgun.color,
          });
          for (const e of state.enemies) {
            if (e.hp <= 0) continue;
            const dSq = Logic.pointToSegmentDistSq(e.x, e.y, p.x, p.y, x2, y2);
            const hitR = st.width * 0.5 + e.radius;
            if (dSq <= hitR * hitR) {
              damageEnemy(e, st.damage, dir.x * 80, dir.y * 80, '#6ee7b7');
            }
          }
        }
        Audio.laser();
      }
    }
  }

  // 메인 업데이트 루프
  function update(dt) {
    if (state.mode !== 'playing') return;

    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);

    const p = state.player;
    const pStats = Logic.computePlayerStats(p.passives);
    p.maxHp = pStats.maxHp;

    if (p.invuln > 0) p.invuln -= dt;
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);

    // 플레이어 이동
    const move = getMoveInput();
    if (Math.hypot(move.x, move.y) > 0.08) {
      const n = Logic.normalize(move.x, move.y);
      p.faceX = n.x;
      p.faceY = n.y;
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

    // 월드 경계
    p.x = Math.max(p.radius + 10, Math.min(Config.WORLD.width - p.radius - 10, p.x));
    p.y = Math.max(p.radius + 10, Math.min(Config.WORLD.height - p.radius - 10, p.y));

    // 보스 스폰 체크
    if (!state.midBossSpawned && state.elapsed >= 150) {
      state.midBossSpawned = true;
      spawnEnemy('boss', true);
    }
    if (!state.finalBossSpawned && state.elapsed >= Config.WORLD.victoryTimeSec) {
      state.finalBossSpawned = true;
      spawnEnemy('boss', false);
    }
    if (state.endless && state.elapsed >= state.nextEndlessBossAt) {
      state.nextEndlessBossAt += 120;
      spawnEnemy('boss', false);
    }

    // 일반 적 스폰
    const wave = Logic.getWaveParams(state.elapsed);
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && state.enemies.length < wave.maxEnemies) {
      state.spawnTimer = wave.spawnInterval;
      const typeId = Logic.pickWeighted(wave.weights);
      spawnEnemy(typeId, false);
    }

    // 무기 공격
    updateWeapons(dt);

    // 플레이어 탄환 이동 및 충돌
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
          damageEnemy(e, b.damage, n.x * 60, n.y * 60, '#7dd3fc');
          b.pierce -= 1;
          if (b.pierce <= 0) {
            state.bullets.splice(i, 1);
            break;
          }
        }
      }
    }

    // 적 이동, 사격, 플레이어 충돌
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

      // 원거리 공격 (포탑 & 보스)
      if (e.type === 'spitter' || e.isBoss) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          if (e.isBoss) {
            e.shootTimer = Config.ENEMIES.boss.shootCooldown;
            const count = e.isMidBoss ? 8 : 12;
            const baseA = Math.atan2(dy, dx);
            for (let k = 0; k < count; k++) {
              const a = baseA + (Math.PI * 2 * k) / count;
              state.enemyBullets.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 210,
                vy: Math.sin(a) * 210,
                radius: 6,
                damage: 14,
                life: 3.0,
                color: '#fb7185',
              });
            }
          } else if (d < 440) {
            e.shootTimer = Config.ENEMIES.spitter.shootCooldown;
            state.enemyBullets.push({
              x: e.x,
              y: e.y,
              vx: (dx / d) * 230,
              vy: (dy / d) * 230,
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

      // 플레이어와 충돌
      if (p.invuln <= 0 && Logic.circlesOverlap(p.x, p.y, p.radius - 2, e.x, e.y, e.radius - 2)) {
        hurtPlayer(e.damage);
      }
    }

    // 적 탄환 이동 및 충돌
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

    // 경험치 보석 흡수
    for (let i = state.gems.length - 1; i >= 0; i--) {
      const g = state.gems[i];
      const d = Logic.dist(p.x, p.y, g.x, g.y);
      if (d < pStats.pickupRadius) {
        const pull = 360 + (pStats.pickupRadius - d) * 2.5;
        const n = Logic.normalize(p.x - g.x, p.y - g.y);
        g.x += n.x * pull * dt;
        g.y += n.y * pull * dt;
      }
      if (d <= p.radius + 10) {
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

    // 파티클 / 텍스트 / 이펙트 수명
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

    // 보스 바 업데이트
    if (activeBoss) {
      bossBar.classList.remove('hidden');
      bossNameEl.textContent = `⚠️ ${activeBoss.name}`;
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
    addShake(0.22, 6);
    spawnBurst(p.x, p.y, '#f43f5e', 14, 170);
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

    if (p.dashCd > 0) {
      btnDash.classList.add('cooling');
      dashCdEl.textContent = `${p.dashCd.toFixed(1)}s`;
    } else {
      btnDash.classList.remove('cooling');
      dashCdEl.textContent = 'READY';
    }
  }

  // 렌더링
  function render() {
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, viewW, viewH);

    const p = state.player;
    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTime > 0) {
      shakeX = (Math.random() - 0.5) * state.shakeMag * 2;
      shakeY = (Math.random() - 0.5) * state.shakeMag * 2;
    }

    const camX = p.x - viewW / 2 + shakeX;
    const camY = p.y - viewH / 2 + shakeY;

    ctx.save();
    ctx.translate(-camX, -camY);

    // 네온 배경 그리드
    const gs = Config.WORLD.gridSize;
    const startX = Math.max(0, Math.floor(camX / gs) * gs);
    const endX = Math.min(Config.WORLD.width, camX + viewW + gs);
    const startY = Math.max(0, Math.floor(camY / gs) * gs);
    const endY = Math.min(Config.WORLD.height, camY + viewH + gs);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += gs) {
      ctx.moveTo(x, startY);
      ctx.lineTo(x, endY);
    }
    for (let y = startY; y <= endY; y += gs) {
      ctx.moveTo(startX, y);
      ctx.lineTo(endX, y);
    }
    ctx.stroke();

    // 월드 경계선
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, Config.WORLD.width, Config.WORLD.height);

    // 경험치 보석
    for (const g of state.gems) {
      ctx.fillStyle = g.isBig ? '#a855f7' : '#38bdf8';
      ctx.beginPath();
      const s = g.isBig ? 7 : 4.5;
      ctx.moveTo(g.x, g.y - s);
      ctx.lineTo(g.x + s, g.y);
      ctx.lineTo(g.x, g.y + s);
      ctx.lineTo(g.x - s, g.y);
      ctx.closePath();
      ctx.fill();
    }

    // 이펙트 (노바, 레이저, 번개)
    for (const fx of state.effects) {
      const alpha = Math.max(0, fx.life / fx.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (fx.type === 'nova') {
        const curR = fx.maxRadius * (1 - alpha * 0.65);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 5;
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
      } else if (fx.type === 'lightning') {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        fx.points.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }

    // 궤도 블레이드
    if (p.weapons.orbit) {
      const st = Logic.getWeaponStats('orbit', p.weapons.orbit, p.passives);
      for (let i = 0; i < st.count; i++) {
        const a = state.orbitAngle + (Math.PI * 2 * i) / st.count;
        const bx = p.x + Math.cos(a) * st.radius;
        const by = p.y + Math.sin(a) * st.radius;
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(bx, by, st.bladeSize, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    // 적
    for (const e of state.enemies) {
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
      ctx.beginPath();
      if (e.isBoss) {
        // 보스는 팔각형
        for (let k = 0; k < 8; k++) {
          const a = (Math.PI * 2 * k) / 8 + state.elapsed;
          const px = e.x + Math.cos(a) * e.radius;
          const py = e.y + Math.sin(a) * e.radius;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
      }
      ctx.fill();

      // 적 체력바 (피격 시 표시)
      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = e.radius * 2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 8, bw, 4);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 8, bw * (e.hp / e.maxHp), 4);
      }
    }

    // 플레이어 탄환 & 적 탄환
    for (const b of state.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const eb of state.enemyBullets) {
      ctx.fillStyle = eb.color;
      ctx.beginPath();
      ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // 플레이어
    ctx.save();
    if (p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.fillStyle = p.dashTimer > 0 ? '#a855f7' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 바라보는 방향 표시기
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 9, p.y + p.faceY * 9, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 파티클
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 데미지 팝업 텍스트
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const ft of state.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 화면 고정 배너 (보스 출현 등)
    if (state.bannerTimer > 0 && state.mode === 'playing') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.bannerTimer);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      const bw = Math.min(viewW - 32, 420);
      ctx.fillRect((viewW - bw) / 2, 118, bw, 36);
      ctx.strokeStyle = '#38bdf8';
      ctx.strokeRect((viewW - bw) / 2, 118, bw, 36);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(state.bannerText, viewW / 2, 141);
      ctx.restore();
    }

    // 모바일 가상 조이스틱 시각화
    if (joystick.active && state.mode === 'playing') {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(joystick.originX, joystick.originY, joystick.maxRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.65)';
      ctx.beginPath();
      ctx.arc(joystick.curX, joystick.curY, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // rAF 메인 루프 (최대 dt 0.05초 제한으로 탭 전환 시 튐 방지)
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // 버튼 이벤트 연결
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
    showBanner('♾️ 무한 모드 진입! 2분마다 보스가 등장합니다');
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

  // 백업 / 복원 모달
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
      backupStatus.style.color = '#4ade80';
      backupStatus.textContent = '백업 텍스트를 클립보드에 복사했습니다!';
    } catch {
      backupTextarea.select();
      document.execCommand('copy');
      backupStatus.style.color = '#4ade80';
      backupStatus.textContent = '텍스트를 선택·복사했습니다.';
    }
  });

  document.getElementById('btn-download-backup').addEventListener('click', () => {
    const blob = new Blob([Logic.serializeMeta(meta)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `neon-survivor-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
        backupStatus.style.color = '#4ade80';
        backupStatus.textContent = 'JSON 파일에서 전적을 복원했습니다!';
      } catch (err) {
        backupStatus.style.color = '#f43f5e';
        backupStatus.textContent = `복원 실패: ${err.message}`;
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('btn-restore-text').addEventListener('click', () => {
    try {
      const parsed = Logic.parseMeta(backupTextarea.value);
      saveMeta(parsed);
      backupStatus.style.color = '#4ade80';
      backupStatus.textContent = '텍스트에서 전적을 복원했습니다!';
    } catch (err) {
      backupStatus.style.color = '#f43f5e';
      backupStatus.textContent = `복원 실패: ${err.message}`;
    }
  });

  renderStartMeta();
})();
