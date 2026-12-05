/* ============================================================
   摸鱼勇者 · 游戏核心
   Canvas 2D / 自动战斗 / 肉鸽成长
   ============================================================ */

(function () {
  "use strict";

  const D = window.MOYU_DATA;
  const A = window.MOYU_ART;
  const TARGET = D.TARGET_KILLS;
  const MAX_LEVEL = D.MAX_LEVEL;
  const PROFILE_KEY = "moyu_profile_v1";
  const RUN_KEY = "moyu_run_v1";

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const now = () => performance.now();

  function emit(name, detail) {
    document.dispatchEvent(new CustomEvent("moyu:" + name, { detail: detail || {} }));
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
  }

  function sendCoopEvent(ev) {
    if (!G.coop.active || G.coop.role !== "host") return;
    if (window.MOYU_NET) window.MOYU_NET.sendEvent(ev);
  }

  function xpNeed(level) {
    return Math.round(42 + 26 * level + 1.2 * level * level);
  }

  function starsFor(time, target) {
    const scale = (target || D.TARGET_KILLS) / D.TARGET_KILLS;
    if (time <= 150 * scale) return 3;
    if (time <= 230 * scale) return 2;
    return 1;
  }

  function loadProfile() {
    let p = null;
    try {
      p = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null");
    } catch (e) {
      p = null;
    }
    const base = {
      nickname: "",
      charId: "yi",
      stars: {},
      bestTime: {},
      sound: true,
      shake: true,
      autoUlt: true,
      speed: 1,
      secretZhu: false,
      totalKills: 0,
      runs: 0,
      clears: 0
    };
    if (p && typeof p === "object") Object.assign(base, p);
    if (!base.stars || typeof base.stars !== "object") base.stars = {};
    if (!base.bestTime || typeof base.bestTime !== "object") base.bestTime = {};
    // 旧版五层通关存档：新增 6F 后取消“已通关”标记，等玩家真正打上天台
    if (base.allClear && !Object.keys(base.stars).some((k) => Number(k) >= 6)) base.allClear = false;
    return base;
  }

  function saveProfile() {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(G.profile));
    } catch (e) {
      /* ignore */
    }
  }

  function readRunSave() {
    try {
      return JSON.parse(localStorage.getItem(RUN_KEY) || "null");
    } catch (e) {
      return null;
    }
  }

  function writeRunSave(data) {
    try {
      if (data) localStorage.setItem(RUN_KEY, JSON.stringify(data));
      else localStorage.removeItem(RUN_KEY);
    } catch (e) {
      /* ignore */
    }
  }

  /* ============================================================
     全局状态
     ============================================================ */

  const G = {
    canvas: null,
    ctx: null,
    dpr: 1,
    vw: 1280,
    vh: 720,
    scale: 1,
    state: "title",
    time: 0,
    last: 0,
    raf: 0,
    keys: Object.create(null),
    settings: { sound: true, shake: true, autoUlt: true, speed: 1 },
    profile: null,
    run: null,
    player: null,
    ally: null,
    players: [],
    coop: {
      active: false,
      role: null,
      room: null,
      me: null,
      peer: null,
      input: {},
      snapshot: null,
      snapPrev: null,
      snapTime: 0,
      inputTimer: 0,
      stateTimer: 0,
      lastSnapshot: 0,
      guestStarted: false
    },
    floor: null,
    bg: null,
    cam: { x: 0, y: 0, shake: 0 },
    enemies: [],
    projectiles: [],
    enemyBullets: [],
    gems: [],
    pickups: [],
    particles: [],
    texts: [],
    turrets: [],
    interns: [],
    hazards: [],
    effects: [],
    delayed: [],
    introLeft: 0,
    pendingLevelUps: 0,
    choices: [],
    checkpoint: null,
    hudTimer: 0,
    spawnTimer: 0,
    hazardTimer: 0,
    meteorTimer: 0,
    eliteNext: 0,
    bossSpawned: false,
    bossAlive: false,
    bossRef: null,
    combo: 0,
    comboTimer: 0,
    maxCombo: 0,
    highlight: null,
    floorKills: 0,
    floorTime: 0,
    damageDealt: 0,
    damageTaken: 0,
    pausedFrom: null,
    ambient: [],
    lastHudSecond: -1
  };

  /* ============================================================
     初始化
     ============================================================ */

  function init(canvas) {
    G.canvas = canvas;
    G.ctx = canvas.getContext("2d");
    G.profile = loadProfile();
    G.settings = {
      sound: !!G.profile.sound,
      shake: !!G.profile.shake,
      autoUlt: !!G.profile.autoUlt,
      speed: G.profile.speed === 2 ? 2 : 1
    };
    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", () => {
      G.keys = Object.create(null);
      if (G.state === "playing") pause();
    });
    initAmbient();
    G.last = now();
    G.raf = requestAnimationFrame(loop);
    emit("ready");
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    G.dpr = dpr;
    G.vw = window.innerWidth;
    G.vh = window.innerHeight;
    G.canvas.width = Math.floor(G.vw * dpr);
    G.canvas.height = Math.floor(G.vh * dpr);
    G.canvas.style.width = G.vw + "px";
    G.canvas.style.height = G.vh + "px";
    G.scale = clamp(Math.min(G.vw / 1280, G.vh / 720), 0.72, 1.6);
    if (G.player) clampCamera(true);
  }

  function initAmbient() {
    G.ambient = [];
    for (let i = 0; i < 26; i++) {
      G.ambient.push({
        x: Math.random(),
        y: Math.random(),
        s: 0.4 + Math.random() * 1.2,
        a: 0.05 + Math.random() * 0.2,
        p: Math.random() * Math.PI * 2,
        v: 0.01 + Math.random() * 0.03
      });
    }
  }

  /* ============================================================
     输入
     ============================================================ */

  function onKeyDown(e) {
    const k = e.key;
    const code = e.code;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) e.preventDefault();
    G.keys[code] = true;
    if (G.state === "playing" || G.state === "coopguest") {
      if (code === "Space") {
        if (G.state === "coopguest") G.coop.dashReq = true;
        else dash();
      }
      if (code === "KeyE") {
        if (G.state === "coopguest") G.coop.ultReq = true;
        else castUlt();
      }
    }
    if (code === "Escape" || code === "KeyP") {
      if (G.state === "coopguest") emit("coopleave", {});
      else if (G.state === "playing") pause();
      else if (G.state === "paused") resume();
    }
    if (code === "KeyM") {
      toggleSound();
    }
    if (code === "KeyV") {
      toggleSpeed();
    }
    if (code === "KeyF") {
      toggleFullscreen();
    }
    if (G.state === "levelup" && ["Digit1", "Digit2", "Digit3", "Numpad1", "Numpad2", "Numpad3"].includes(code)) {
      const n = parseInt(code.slice(-1), 10) - 1;
      chooseCard(n);
    }
    if (G.state === "intro" && (code === "Space" || code === "Enter" || code === "Escape")) {
      beginPlay();
    }
  }

  function onKeyUp(e) {
    G.keys[e.code] = false;
  }

  function mobileMove(nx, ny) {
    if (!G.keys) G.keys = Object.create(null);
    const dead = 0.28;
    G.keys.KeyA = nx < -dead;
    G.keys.KeyD = nx > dead;
    G.keys.KeyW = ny < -dead;
    G.keys.KeyS = ny > dead;
  }

  function mobileAction(action) {
    if (!action) return;
    if (G.state === "coopguest") {
      if (action === "dash") G.coop.dashReq = true;
      else if (action === "ult") G.coop.ultReq = true;
      return;
    }
    if (G.state !== "playing") return;
    if (action === "dash") dash();
    else if (action === "ult") castUlt();
  }

  function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    } catch (e) {
      /* ignore */
    }
  }

  function toggleSound() {
    G.settings.sound = !G.settings.sound;
    G.profile.sound = G.settings.sound;
    saveProfile();
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.setMuted(!G.settings.sound);
    emit("settings", { settings: G.settings });
  }

  function toggleSpeed() {
    G.settings.speed = G.settings.speed === 2 ? 1 : 2;
    G.profile.speed = G.settings.speed;
    saveProfile();
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("tick");
    emit("settings", { settings: G.settings });
  }

  function setSpeed(v) {
    G.settings.speed = v === 2 ? 2 : 1;
    G.profile.speed = G.settings.speed;
    saveProfile();
    emit("settings", { settings: G.settings });
  }

  function toggleAutoUlt() {
    G.settings.autoUlt = !G.settings.autoUlt;
    G.profile.autoUlt = G.settings.autoUlt;
    saveProfile();
    emit("settings", { settings: G.settings });
  }

  function toggleShake() {
    G.settings.shake = !G.settings.shake;
    G.profile.shake = G.settings.shake;
    saveProfile();
    emit("settings", { settings: G.settings });
  }

  /* ============================================================
     循环
     ============================================================ */

  function loop(t) {
    const dtReal = clamp((t - G.last) / 1000, 0, 0.06);
    G.last = t;
    G.time += dtReal;
    update(dtReal);
    render();
    G.raf = requestAnimationFrame(loop);
  }

  function update(dtReal) {
    if (G.coop.active && G.coop.role === "guest") {
      updateCoopGuest(dtReal);
      return;
    }
    if (G.coop.active && G.coop.role === "host") {
      updateCoopHostNet(dtReal);
    }
    if (G.state === "intro") {
      G.introLeft -= dtReal;
      updateParticles(dtReal * 0.6);
      if (G.introLeft <= 0) beginPlay();
      return;
    }
    if (G.state !== "playing" || !G.player) {
      updateParticles(dtReal * 0.55);
      updateTexts(dtReal * 0.5);
      return;
    }

    const dt = dtReal * G.settings.speed;
    G.floorTime += dtReal;
    G.run.runTime += dtReal;
    if (G.highlight) {
      G.highlight.t += dtReal;
      if (G.highlight.t >= G.highlight.dur) G.highlight = null;
    }
    G.hudTimer += dtReal;

    updatePlayer(dt);
    updateSpawn(dt);
    updateEnemies(dt);
    updateTurrets(dt);
    updateInterns(dt);
    updateProjectiles(dt);
    updateEnemyBullets(dt);
    updateGems(dt);
    updatePickups(dt);
    updateHazards(dt);
    updateUltimate(dt);
    updateParticles(dt);
    updateTexts(dt);
    updateEffects(dt);
    updateDelayed(dt);
    updateCombo(dt);

    if (G.bossAlive && G.bossRef && !G.bossRef.dead) {
      G.bossRef.hp = Math.max(0, G.bossRef.hp);
    }

    if (G.hudTimer > 0.07) {
      G.hudTimer = 0;
      if (!G.simulating) pushHud();
    }

    if (G.floorKills >= G.target && (!G.floor.boss || !G.bossAlive)) {
      completeFloor();
    }
  }

  /* ============================================================
     角色与属性
     ============================================================ */

  function getCard(id) {
    return D.CARDS.find((c) => c.id === id) || null;
  }

  function withPlayer(p, fn) {
    const oldPlayer = G.player;
    const oldCharId = G.run.charId;
    const oldChar = G.run.char;
    G.player = p;
    G.run.charId = p.charId;
    G.run.char = p.char;
    try {
      return fn();
    } finally {
      G.player = oldPlayer;
      G.run.charId = oldCharId;
      G.run.char = oldChar;
    }
  }

  function syncOrbitNodes(p) {
    if (p.charId !== "zhu") {
      p.orbitNodes = [];
      return;
    }
    const count = Math.max(0, (p.stats && p.stats.orbCount) || 0);
    if (!p.orbitNodes) p.orbitNodes = [];
    while (p.orbitNodes.length < count) {
      p.orbitNodes.push({ alive: true, respawn: 0, fire: rand(0.4, 1.2), flash: 0 });
    }
    while (p.orbitNodes.length > count) p.orbitNodes.pop();
  }

  function computeStatsFor(p, healDelta) {
    const char = p.char;
    const base = char.base;
    const m = {
      dmgPct: 0, aspdPct: 0, movePct: 0, maxHp: 0, pickup: 0, xpPct: 0,
      pierce: 0, projectiles: 0, crit: 0, critMult: 0, areaPct: 0,
      drPct: 0, regen: 0, thornsPct: 0, dodge: 0, ultPowerPct: 0,
      ultChargePct: 0, dashCdPct: 0, shieldHp: 0, meteorLvl: 0,
      internLvl: 0, healOnKill: 0, slowAuraPct: 0, revive: 0,
      turretMax: 0, turretDmgPct: 0, turretAspdPct: 0, turretBounce: 0,
      turretDuration: 0, turretProjectiles: 0, deployCdPct: 0, turretRangePct: 0,
      ultRadiusPct: 0, ultDuration: 0, ultNodes: 0, volleyChance: 0,
      projSpeedPct: 0, projSizePct: 0, deflectChance: 0, levelHeal: 0,
      critExplode: 0, resetChance: 0, minuteDrop: 0, ultAspdPct: 0,
      paperSplitChance: 0, noteSplitChance: 0,
      markDuration: 0, markBonus: 0, bounce: 0,
      profilePower: 0, profileRadiusPct: 0, agentCount: 0,
      deliverPower: 0, deliverRadiusPct: 0,
      burnPowerPct: 0, burnDuration: 0,
      archPower: 0, archRangePct: 0, orbCount: 0,
      orbLaserPct: 0, orbRespawnPct: 0, carPowerPct: 0
    };
    for (const id in G.run.cards) {
      const card = getCard(id);
      if (!card) continue;
      if (card.owner !== "all" && card.owner !== p.charId) continue;
      const lvl = G.run.cards[id];
      const mod = card.mods(lvl) || {};
      for (const k in mod) {
        if (typeof mod[k] === "number") m[k] = (m[k] || 0) + mod[k];
      }
    }
    // 工位外设：3 槽 + 套装
    const gear = G.run.gear || {};
    const setCounts = { esports: 0, efficiency: 0, wellness: 0 };
    for (const slot of ["keyboard", "mouse", "headset"]) {
      const gc = gear[slot] ? getCard(gear[slot]) : null;
      if (!gc || !gc.gear) continue;
      const gm = gc.mods(1) || {};
      for (const k in gm) {
        if (typeof gm[k] === "number") m[k] = (m[k] || 0) + gm[k];
      }
      if (setCounts[gc.set] != null) setCounts[gc.set]++;
    }
    for (const setId in setCounts) {
      const set = D.GEAR_SETS[setId];
      if (!set) continue;
      const n = setCounts[setId];
      if (n >= 2) for (const k in set.two) if (typeof set.two[k] === "number") m[k] = (m[k] || 0) + set.two[k];
      if (n >= 3) for (const k in set.three) if (typeof set.three[k] === "number") m[k] = (m[k] || 0) + set.three[k];
    }
    if (G.run.weapon) {
      const wc = getCard(G.run.weapon);
      if (wc && wc.weapon && (wc.owner === "all" || wc.owner === p.charId)) {
        const wm = wc.mods(1) || {};
        for (const k in wm) if (typeof wm[k] === "number") m[k] = (m[k] || 0) + wm[k];
      }
    }
    const awake = G.run.level >= D.AWAKEN_LEVEL;
    if (awake && char.awakening && char.awakening.mods) {
      const am = char.awakening.mods;
      for (const k in am) {
        if (typeof am[k] === "number") m[k] = (m[k] || 0) + am[k];
      }
    }
    const s = {
      maxHp: Math.round(base.hp + m.maxHp),
      speed: base.speed * (1 + m.movePct),
      damage: base.damage * (1 + m.dmgPct),
      attackInterval: base.interval / (1 + m.aspdPct),
      projectiles: Math.max(1, Math.round(base.projectiles + m.projectiles)),
      spread: base.spread || 0.09,
      pierce: Math.max(0, Math.round(base.pierce + m.pierce)),
      crit: clamp(base.crit + m.crit, 0, 0.85),
      critMult: base.critMult + m.critMult,
      pickup: base.pickup + m.pickup,
      xpMult: 1 + base.xpPct + m.xpPct,
      area: 1 + (base.areaPct || 0) + m.areaPct,
      dr: clamp(base.drPct + m.drPct, 0, 0.6),
      regen: base.regen + m.regen,
      dodge: clamp(m.dodge, 0, 0.55),
      thorns: m.thornsPct,
      ultPower: 1 + m.ultPowerPct,
      ultCharge: 1 + m.ultChargePct,
      dashCd: 3.2 * (1 - clamp(m.dashCdPct, 0, 0.6)),
      shieldHp: m.shieldHp,
      meteorLvl: Math.round(m.meteorLvl),
      internLvl: Math.min(3, Math.round(m.internLvl)),
      healOnKill: m.healOnKill,
      slowAura: clamp((base.slowAuraPct || 0) + m.slowAuraPct, 0, 0.5),
      revive: Math.round(m.revive),
      turretMax: Math.max(0, Math.round((base.turretMax || 0) + m.turretMax)),
      turretDmg: (base.turretDmg || 0) * (1 + m.turretDmgPct),
      turretInterval: (base.turretInterval || 0.5) / (1 + m.turretAspdPct + (base.turretAspdBonus || 0)),
      turretBounce: Math.round((base.turretBounce || 0) + m.turretBounce),
      turretDuration: ((base.turretDuration || 10) + m.turretDuration) * 1.3,
      turretRange: (base.turretRange || 380) * (1 + m.turretRangePct),
      turretProjectiles: Math.max(1, (base.turretProjectiles || 1) + m.turretProjectiles),
      deployInterval: (base.deployInterval || 1) * (1 - clamp(0.2 + m.deployCdPct, 0, 0.7)),
      volleyChance: clamp((base.volleyChance || 0) + m.volleyChance, 0, 0.65),
      projSpeed: 1 + m.projSpeedPct,
      projSize: 1 + m.projSizePct,
      deflectChance: clamp(m.deflectChance, 0, 0.6),
      levelHeal: m.levelHeal,
      critExplode: !!m.critExplode,
      resetChance: m.resetChance,
      minuteDrop: m.minuteDrop,
      ultRadius: 1 + m.ultRadiusPct,
      ultDuration: m.ultDuration,
      ultNodes: Math.round(m.ultNodes),
      ultAspd: m.ultAspdPct,
      paperSplitChance: clamp(m.paperSplitChance, 0, 1),
      noteSplitChance: clamp(m.noteSplitChance, 0, 1),
      markDuration: Math.max(1, 4 + m.markDuration),
      markBonus: 1.12 + m.markBonus,
      bounce: Math.max(0, Math.round((base.bounce || 0) + m.bounce)),
      profilePower: 1 + m.profilePower,
      profileRadius: 70 * (1 + m.profileRadiusPct),
      agentCount: Math.round(m.agentCount),
      deliverPower: 1 + m.deliverPower,
      deliverRadius: 80 * (1 + m.deliverRadiusPct),
      burnDps: base.damage * (1 + m.dmgPct) * 0.45 * (1 + m.burnPowerPct),
      burnDuration: 3 + m.burnDuration,
      overtimeMax: G.run.level >= D.AWAKEN_LEVEL ? 15 : 10,
      archPower: 1 + m.archPower,
      archRange: 300 * (1 + m.archRangePct),
      orbCount: 4 + Math.round(m.orbCount),
      orbLaser: 8 * (1 + m.orbLaserPct),
      orbRespawn: Math.max(3, 6 * (1 - m.orbRespawnPct)),
      carPower: 1 + m.carPowerPct,
      gearProc: {
        esports: setCounts.esports >= 3,
        efficiency: setCounts.efficiency >= 3,
        wellness: setCounts.wellness >= 3
      },
      gearSets: setCounts,
      awake,
      volleySpecial: 0
    };
    p.stats = s;
    syncOrbitNodes(p);

    const oldMax = p.maxHp || s.maxHp;
    p.maxHp = s.maxHp;
    if (healDelta) {
      const diff = s.maxHp - oldMax;
      p.hp = clamp(p.hp + Math.max(0, diff), 1, s.maxHp);
    } else {
      p.hp = clamp(p.hp, 1, s.maxHp);
    }
    if (!p.hp || p.hp <= 0) p.hp = s.maxHp;

    const newMax = s.revive;
    if (newMax > (p.reviveMax || 0)) {
      p.revives = (p.revives || 0) + (newMax - (p.reviveMax || 0));
      p.reviveMax = newMax;
    } else {
      p.reviveMax = newMax;
      p.revives = Math.min(p.revives || 0, newMax);
    }

    if (s.shieldHp > 0) {
      const oldShieldMax = p.shieldMax || 0;
      p.shieldMax = s.shieldHp;
      if (s.shieldHp > oldShieldMax) p.shield = (p.shield || 0) + (s.shieldHp - oldShieldMax);
      if (p.shieldTimer == null) p.shieldTimer = 12;
    } else if (p.charId !== "jie") {
      // 杰哥的家庭护盾不依赖护盾卡，升级重算时保留
      p.shieldMax = 0;
      p.shield = 0;
    }
  }

  function computeStats(healDelta) {
    for (const p of G.players) computeStatsFor(p, healDelta);
    syncInterns();
  }

  function makePlayerEntity(charId, nickname, isGuest) {
    const char = D.CHARS[charId] || D.CHARS.yi;
    const p = {
      id: isGuest ? "guest" : "host",
      isGuest: !!isGuest,
      charId: char.id,
      char,
      nickname: (nickname || char.name).slice(0, 10),
      x: A.WORLD.w / 2 + (isGuest ? 64 : -32),
      y: A.WORLD.h / 2,
      vx: 0,
      vy: 0,
      r: 13,
      facing: 1,
      moving: false,
      anim: 0,
      hp: 100,
      maxHp: 100,
      stats: null,
      attackTimer: 0,
      deployTimer: 0,
      dashCd: 0,
      dashTimer: 0,
      wifeTimer: 15,
      familyTimer: 15,
      chainStep: 0,
      overtimeStacks: 0,
      overtimeTimer: 25,
      highlightCd: 0,
      highlightKills: 0,
      highlightShots: 0,
      highlightTimer: 24,
      highlightLai3: false,
      highlightLai10: false,
      gearAttackCount: 0,
      gearWellnessTimer: 0,
      orbitNodes: [],
      authorUsed: false,
      carAngle: 0,
      invuln: 1.5,
      flash: 0,
      shield: 0,
      shieldMax: 0,
      shieldTimer: 12,
      ultCharge: 28,
      ult: null,
      hitCount: 0,
      regenTick: 0,
      meteorTimer: 4,
      reviveFlash: 0,
      reviveMax: 0,
      revives: 0,
      downed: false,
      downTimer: 0
    };
    return p;
  }

  function createPlayer() {
    const host = makePlayerEntity(G.run.charId, G.run.nickname, false);
    G.players = [host];
    G.ally = null;
    G.player = host;
    computeStats(false);
    host.hp = host.maxHp;
    return host;
  }

  function createAlly(charId, nickname) {
    const ally = makePlayerEntity(charId, nickname, true);
    G.players = [G.player, ally];
    G.ally = ally;
    computeStats(true);
    ally.hp = ally.maxHp;
    return ally;
  }

  /* ============================================================
     开局 / 楼层
     ============================================================ */

  function prepareRun(charId, nickname) {
    const id = D.CHARS[charId] ? charId : "yi";
    const char = D.CHARS[id];
    const nick = (nickname || "").trim().slice(0, 10) || char.name;
    G.profile.charId = id;
    G.profile.nickname = nick;
    G.profile.runs = (G.profile.runs || 0) + 1;
    saveProfile();
    G.target = TARGET;
    G.run = {
      charId: id,
      char,
      nickname: nick,
      floorIndex: 0,
      level: 1,
      xp: 0,
      cards: {},
      gear: { keyboard: null, mouse: null, headset: null },
      weapon: null,
      hp: 0,
      reviveMax: 0,
      revives: 0,
      totalKills: 0,
      runTime: 0,
      damageDealt: 0,
      damageTaken: 0,
      awakened: false,
      startedAt: Date.now()
    };
    G.pendingLevelUps = 0;
    G.choices = [];
    G.autoUltNotified = false;
    G.pendingAwakening = null;
  }

  function newRun(charId, nickname) {
    G.coop.active = false;
    G.coop.role = null;
    G.coop.room = null;
    prepareRun(charId, nickname);
    createPlayer();
    startFloor(0, "fresh");
    emit("runstart", getRunSummary());
  }

  function startCoopHost(room, me) {
    const hostInfo = (room.players || []).find((p) => p.role === "host") || me;
    const guestInfo = (room.players || []).find((p) => p.role === "guest");
    if (!guestInfo) {
      toast("队友还没有加入", "warn");
      return;
    }
    G.coop = {
      active: true,
      role: "host",
      room,
      me: hostInfo,
      peer: guestInfo,
      input: {},
      snapshot: null,
      snapPrev: null,
      snapTime: 0,
      inputTimer: 0,
      stateTimer: 0,
      lastSnapshot: 0,
      netTimer: 0,
      hudTimer: 0,
      firstSnapshot: false,
      guestStarted: false
    };
    prepareRun(hostInfo.charId, hostInfo.name);
    createPlayer();
    createAlly(guestInfo.charId, guestInfo.name);
    G.players = [G.player, G.ally];
    G.state = "intro";
    startFloor(0, "fresh");
    emit("runstart", Object.assign(getRunSummary(), { coop: true, ally: { nickname: G.ally.nickname, charId: G.ally.charId } }));
    sendCoopEvent({ type: "host_ready", room });
  }

  function startCoopGuest(room, me) {
    const hostInfo = (room.players || []).find((p) => p.role === "host");
    const guestInfo = (room.players || []).find((p) => p.role === "guest") || me;
    if (!hostInfo) return;
    G.coop = {
      active: true,
      role: "guest",
      room,
      me: guestInfo,
      peer: hostInfo,
      input: {},
      snapshot: null,
      snapPrev: null,
      snapTime: 0,
      inputTimer: 0,
      stateTimer: 0,
      lastSnapshot: 0,
      netTimer: 0,
      hudTimer: 0,
      firstSnapshot: false,
      guestStarted: false
    };
    prepareRun(guestInfo.charId, guestInfo.name);
    G.run.floorIndex = 0;
    G.floor = D.FLOORS[0];
    G.target = G.floor.target || TARGET;
    G.bg = A.buildBackground(G.floor);
    G.state = "coopguest";
    const hostP = makePlayerEntity(hostInfo.charId, hostInfo.name, false);
    const guestP = makePlayerEntity(guestInfo.charId, guestInfo.name, true);
    G.players = [hostP, guestP];
    G.player = guestP;
    G.ally = hostP;
    G.player.hp = G.player.maxHp = charOfBase(guestInfo.charId).base.hp;
    G.player.stats = { dashCd: 3.2, shieldHp: 0 };
    G.ally.hp = G.ally.maxHp = charOfBase(hostInfo.charId).base.hp;
    G.ally.stats = { dashCd: 3.2, shieldHp: 0 };
    clampCamera(true);
    emit("runstart", Object.assign(getRunSummary(), { coop: true, guest: true, ally: { nickname: G.ally.nickname, charId: G.ally.charId } }));
    emit("hud", guestHudFromSnapshot(null));
  }

  function charOfBase(id) {
    return D.CHARS[id] || D.CHARS.yi;
  }

  function getRunSummary() {
    if (!G.run) return null;
    return {
      charId: G.run.charId,
      name: G.run.char.name,
      nickname: G.run.nickname,
      role: G.run.char.role,
      color: G.run.char.color,
      floor: G.run.floorIndex + 1,
      level: G.run.level,
      totalKills: G.run.totalKills,
      runTime: G.run.runTime
    };
  }

  function startFloor(index, mode) {
    const floor = D.FLOORS[index];
    if (!floor) return;
    G.run.floorIndex = index;
    G.floor = floor;
    G.target = floor.target || TARGET;
    G.bg = A.buildBackground(floor);
    G.state = "intro";
    G.introLeft = 2.8;

    // reset per-floor stuff
    G.enemies = [];
    G.projectiles = [];
    G.enemyBullets = [];
    G.gems = [];
    G.pickups = [];
    G.particles = [];
    G.texts = [];
    G.turrets = [];
    G.interns = [];
    G.hazards = [];
    G.effects = [];
    G.delayed = [];
    G.floorKills = 0;
    G.floorTime = 0;
    G.combo = 0;
    G.comboTimer = 0;
    G.maxCombo = 0;
    G.spawnTimer = 0;
    G.hazardTimer = 7;
    G.meteorTimer = 4;
    G.eliteNext = floor.eliteEvery || 100;
    G.bossSpawned = false;
    G.bossAlive = false;
    G.bossRef = null;
    G.highlight = null;
    G.pausedFrom = null;
    G.nextCheckpoint = null;
    G.pendingLevelUps = 0;
    G.choices = [];
    G.autoUltNotified = false;

    const players = G.players && G.players.length ? G.players : [G.player];
    let idx = 0;
    for (const pl of players) {
      if (!pl) continue;
      pl.x = A.WORLD.w / 2 + (idx === 0 ? -26 : 58);
      pl.y = A.WORLD.h / 2 + (idx === 0 ? 0 : 16);
      pl.vx = 0;
      pl.vy = 0;
      pl.dashTimer = 0;
      pl.dashCd = 0;
      pl.invuln = 2;
      pl.attackTimer = 0.3;
      pl.deployTimer = 0.2;
      pl.shield = 0;
      pl.ult = null;
      pl.wifeTimer = 15;
      pl.familyTimer = 15;
      pl.chainStep = 0;
      pl.overtimeStacks = 0;
      pl.overtimeTimer = 25;
      pl.highlightCd = 0;
      pl.highlightKills = 0;
      pl.highlightShots = 0;
      pl.highlightTimer = 24;
      pl.highlightLai3 = false;
      pl.highlightLai10 = false;
      pl.gearAttackCount = 0;
      pl.gearWellnessTimer = 0;
      pl.orbitNodes = [];
      pl.authorUsed = false;
      pl.carAngle = 0;
      pl.ultCharge = clamp(pl.ultCharge, 20, 100);
      pl.flash = 0;
      pl.facing = 1;
      pl.downed = false;
      pl.downTimer = 0;
      idx++;
    }
    const p = G.player;

    if (mode === "restore" && G.checkpoint) {
      restoreSnapshot(G.checkpoint);
      computeStats(false);
      p.hp = clamp(G.checkpoint.hp, 1, p.maxHp);
      p.ultCharge = Math.max(28, G.checkpoint.ultCharge || 28);
    } else {
      if (mode === "next") {
        for (const pl of players) {
          if (!pl) continue;
          const heal = Math.round(pl.maxHp * 0.25);
          pl.hp = clamp(pl.hp + heal, 1, pl.maxHp);
          pl.ultCharge = clamp(pl.ultCharge + 25, 0, 100);
        }
      }
      computeStats(false);
      if (mode === "fresh") {
        for (const pl of players) if (pl) pl.hp = pl.maxHp;
      }
    }

    p.x = A.WORLD.w / 2 - 26;
    p.y = A.WORLD.h / 2;
    clampCamera(true);

    // single-player checkpoints; co-op sessions live only while the room lives
    if (!G.coop.active) {
      G.checkpoint = snapshotRun();
      writeRunSave(G.checkpoint);
    }

    emit("intro", {
      floor: {
        id: floor.id,
        code: floor.code,
        name: floor.name,
        subtitle: floor.subtitle,
        intro: floor.intro,
        mod: floor.mod,
        modDesc: floor.modDesc,
        color: floor.color,
        tip: floor.tip,
        target: floor.target || TARGET
      },
      run: getRunSummary()
    });
    if (G.coop.active && G.coop.role === "host") {
      sendCoopEvent({ type: "intro", floorId: floor.id, code: floor.code, name: floor.name, subtitle: floor.subtitle, mod: floor.modDesc, target: floor.target || TARGET, run: getRunSummary() });
    }
    pushHud(true);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.music("battle");
  }

  function beginPlay() {
    if (G.state !== "intro") return;
    G.state = "playing";
    G.last = now();
    for (const pl of G.players) if (pl) pl.invuln = 1.7;
    G.introLeft = 0;
    spawnRing(14, 480);
    emit("playstart", { floor: G.floor.id });
    if (G.coop.active && G.coop.role === "host") sendCoopEvent({ type: "playstart", floorId: G.floor.id });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("start");
    toast(G.floor.tip, "gold");
    pushHud(true);
  }

  function snapshotRun() {
    return {
      charId: G.run.charId,
      nickname: G.run.nickname,
      floor: G.run.floorIndex + 1,
      level: G.run.level,
      xp: G.run.xp,
      hp: Math.round(G.player.hp),
      cards: Object.assign({}, G.run.cards),
      gear: Object.assign({}, G.run.gear || {}),
      weapon: G.run.weapon || null,
      totalKills: G.run.totalKills,
      runTime: G.run.runTime,
      damageDealt: G.run.damageDealt,
      damageTaken: G.run.damageTaken,
      reviveMax: G.player.reviveMax || 0,
      revives: G.player.revives || 0,
      ultCharge: G.player.ultCharge,
      savedAt: Date.now()
    };
  }

  function restoreSnapshot(snap) {
    G.run.level = snap.level;
    G.run.xp = snap.xp;
    G.run.cards = Object.assign({}, snap.cards);
    G.run.gear = Object.assign({}, snap.gear || {});
    G.run.weapon = snap.weapon || null;
    G.run.totalKills = snap.totalKills || 0;
    G.run.runTime = snap.runTime || 0;
    G.run.damageDealt = snap.damageDealt || 0;
    G.run.damageTaken = snap.damageTaken || 0;
    G.run.reviveMax = snap.reviveMax || 0;
    G.run.revives = snap.revives || 0;
    if (G.player) {
      G.player.reviveMax = snap.reviveMax || 0;
      G.player.revives = snap.revives || 0;
    }
    computeStats(false);
    G.player.hp = clamp(snap.hp, 1, G.player.maxHp);
  }

  function continueRun() {
    const save = readRunSave();
    if (!save) return false;
    const char = D.CHARS[save.charId];
    if (!char) return false;
    G.run = {
      charId: save.charId,
      char,
      nickname: save.nickname || char.name,
      floorIndex: (save.floor || 1) - 1,
      level: save.level || 1,
      xp: save.xp || 0,
      cards: save.cards || {},
      gear: save.gear || { keyboard: null, mouse: null, headset: null },
      weapon: save.weapon || null,
      hp: save.hp || char.base.hp,
      reviveMax: save.reviveMax || 0,
      revives: save.revives || 0,
      totalKills: save.totalKills || 0,
      runTime: save.runTime || 0,
      damageDealt: save.damageDealt || 0,
      damageTaken: save.damageTaken || 0,
      awakened: (save.level || 1) >= D.AWAKEN_LEVEL,
      startedAt: Date.now()
    };
    createPlayer();
    G.player.hp = save.hp || G.player.maxHp;
    G.player.ultCharge = save.ultCharge || 28;
    G.checkpoint = save;
    startFloor(G.run.floorIndex, "restore");
    emit("runstart", getRunSummary());
    return true;
  }

  function nextFloor() {
    if (!G.run) return;
    if (G.run.floorIndex >= D.FLOORS.length - 1) return;
    startFloor(G.run.floorIndex + 1, "next");
  }

  function replayFloor() {
    if (!G.run) return;
    if (!G.checkpoint) return;
    startFloor(G.run.floorIndex, "restore");
  }

  function quitToTitle(save) {
    const wasCoop = G.coop.active;
    if (wasCoop) {
      if (G.coop.role === "host") sendCoopEvent({ type: "session_end", msg: "队长结束了本次合作" });
      if (window.MOYU_NET) {
        window.MOYU_NET.leaveMatch();
        window.MOYU_NET.leaveLobby();
      }
      G.coop.active = false;
    }
    if (save && G.run && !wasCoop) {
      if (G.nextCheckpoint && G.state === "result") {
        writeRunSave(G.nextCheckpoint);
      } else if (G.checkpoint) {
        writeRunSave(G.checkpoint);
      } else {
        writeRunSave(snapshotRun());
      }
    }
    G.state = "title";
    G.run = null;
    G.player = null;
    G.floor = null;
    G.bg = null;
    G.nextCheckpoint = null;
    clearEntities();
    emit("title", { hasRun: !!readRunSave() });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.music("menu");
  }

  function abandonRun() {
    G.run = null;
    G.checkpoint = null;
    writeRunSave(null);
    quitToTitle(false);
  }

  function openSelect() {
    G.state = "select";
    clearEntities();
    emit("select", {
      profile: G.profile,
      hasRun: !!readRunSave(),
      chars: Object.values(D.CHARS)
    });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.music("menu");
  }

  function showTitle() {
    G.state = "title";
    G.run = null;
    G.player = null;
    G.floor = null;
    G.bg = null;
    clearEntities();
    emit("title", { hasRun: !!readRunSave() });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.music("menu");
  }

  function clearEntities() {
    G.enemies = [];
    G.projectiles = [];
    G.enemyBullets = [];
    G.gems = [];
    G.pickups = [];
    G.particles = [];
    G.texts = [];
    G.turrets = [];
    G.interns = [];
    G.hazards = [];
    G.effects = [];
    G.delayed = [];
  }

  /* ============================================================
     玩家
     ============================================================ */

  function updatePlayer(dt) {
    const hostKeys = G.keys;
    for (const pl of G.players) {
      if (!pl) continue;
      if (pl.downed) {
        pl.downTimer = Math.max(0, pl.downTimer - dt);
        if (pl.downTimer <= 0) {
          const mate = G.players.find((q) => q && q !== pl && !q.downed);
          if (mate) {
            pl.downed = false;
            pl.hp = pl.maxHp * 0.5;
            pl.x = mate.x + 34;
            pl.y = mate.y;
            pl.invuln = 2;
            spawnBurst(pl.x, pl.y, "#7ee0d5", 18, 140, 3);
            toast(pl.nickname + " 重新上线了", "gold");
            if (G.coop.active) sendCoopEvent({ type: "revive", who: pl.isGuest ? "guest" : "host" });
          }
        }
        continue;
      }
      const input = pl.isGuest ? (G.coop.input || {}) : hostKeys;
      G.keys = input;
      withPlayer(pl, () => {
        if (pl.isGuest) {
          if (input.dash) {
            input.dash = false;
            dash();
          }
          if (input.ult) {
            input.ult = false;
            castUlt();
          }
        }
        updatePlayerEntity(dt);
      });
    }
    G.keys = hostKeys;
  }

  function updatePlayerEntity(dt) {
    const p = G.player;
    const s = p.stats;
    const keys = G.keys;
    let mx = 0, my = 0;
    if (keys.KeyA || keys.ArrowLeft) mx -= 1;
    if (keys.KeyD || keys.ArrowRight) mx += 1;
    if (keys.KeyW || keys.ArrowUp) my -= 1;
    if (keys.KeyS || keys.ArrowDown) my += 1;
    const len = Math.hypot(mx, my);
    if (len > 0) {
      mx /= len;
      my /= len;
    }
    p.moving = len > 0;

    p.invuln = Math.max(0, p.invuln - dt);
    p.flash = Math.max(0, p.flash - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.reviveFlash = Math.max(0, p.reviveFlash - dt);
    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      if (Math.random() < 0.7) {
        G.effects.push({ type: "afterimage", x: p.x, y: p.y, life: 0.26, max: 0.26, facing: p.facing });
      }
    }

    let speed = s.speed;
    if (p.ult && p.ult.type === "rui") speed *= 1.2;
    if (p.ult && p.ult.type === "bin") speed *= 0.85;
    if (p.ult && p.ult.type === "lai") speed *= 0.85;
    if (p.ult && p.ult.type === "zhu") speed *= 2.2;
    if (G.run.charId === "tian" && p.hp < p.maxHp * 0.4) speed *= 1.15;
    if (p.dashTimer > 0) speed *= 4.4;
    const targetVx = mx * speed;
    const targetVy = my * speed;
    p.vx = lerp(p.vx, targetVx, clamp(dt * 14, 0, 1));
    p.vy = lerp(p.vy, targetVy, clamp(dt * 14, 0, 1));
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const margin = 58;
    p.x = clamp(p.x, margin, A.WORLD.w - margin);
    p.y = clamp(p.y, margin, A.WORLD.h - margin);
    if (Math.abs(p.vx) > 8) p.facing = p.vx > 0 ? 1 : -1;
    if (p.moving) p.anim += dt * 9;
    else p.anim += dt * 2.4;

    // regen
    if (s.regen > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + s.regen * dt);
    }
    // shields
    if (s.shieldHp > 0) {
      p.shieldTimer -= dt;
      if (p.shieldTimer <= 0) {
        p.shield = s.shieldHp;
        p.shieldTimer = 12;
        spawnBurst(p.x, p.y - 20, "#6fa8ff", 8, 90, 3);
      }
    }
    // 赖工：越晚越肝，每 25 秒叠一层加班
    if (G.run.charId === "lai") {
      p.overtimeTimer = (p.overtimeTimer == null ? 25 : p.overtimeTimer) - dt;
      if (p.overtimeTimer <= 0) {
        p.overtimeTimer = 25;
        const cap = s.overtimeMax || 10;
        if ((p.overtimeStacks || 0) < cap) {
          p.overtimeStacks = (p.overtimeStacks || 0) + 1;
          addDamageText(p.x, p.y - 36, "加班 x" + p.overtimeStacks, "#ffcf5c", 1);
          G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.35, max: 0.35, color: "#ff6b4a", r: 55 });
          if (p.overtimeStacks === 3 && !p.highlightLai3) {
            p.highlightLai3 = true;
            fireHighlight(p, "lai");
          }
          if (p.overtimeStacks === 10 && !p.highlightLai10) {
            p.highlightLai10 = true;
            fireHighlight(p, "lai");
          }
        }
      }
    }
    // 杰哥：三宝爸的家庭护盾
    if (G.run.charId === "jie") {
      p.familyTimer = (p.familyTimer == null ? 15 : p.familyTimer) - dt;
      if (p.familyTimer <= 0) {
        p.familyTimer = s.awake ? 10 : 15;
        familyBlessing(p, s);
      }
    }
    if (G.run.charId === "zhu") updateOrbitNodes(p, dt);
    updateHighlightTimers(p, dt);
    // 天翼觉醒：老婆查岗
    if (s.awake && G.run.charId === "tian") {
      p.wifeTimer = (p.wifeTimer == null ? 15 : p.wifeTimer) - dt;
      if (p.wifeTimer <= 0) {
        p.wifeTimer = 15;
        wifeCheck(p);
      }
    }
    // ultimate charge
    if (!p.ult) {
      p.ultCharge = clamp(p.ultCharge + 2.25 * s.ultCharge * dt, 0, 100);
    }
    if (p.ultCharge >= 100 && !p.ult) {
      if (G.settings.autoUlt && G.enemies.length >= 5) castUlt();
      else if (!G.autoUltNotified) {
        G.autoUltNotified = true;
        toast("必杀已就绪 · 按 E 释放", "gold");
      }
    }
    if (p.ultCharge < 100) G.autoUltNotified = false;

    // weapon
    p.attackTimer -= dt;
    if (p.attackTimer <= 0) {
      if (G.run.charId === "ji") {
        fireWrench();
      } else {
        fireVolley();
      }
    }
    p.deployTimer -= dt;
    if (G.run.charId === "ji") {
      if (G.turrets.length < s.turretMax && p.deployTimer <= 0) {
        deployTurret(false);
        p.deployTimer = s.deployInterval;
      }
    }

    // meteors
    if (s.meteorLvl > 0) {
      p.meteorTimer -= dt;
      if (p.meteorTimer <= 0) {
        p.meteorTimer = Math.max(4.2, 10 - s.meteorLvl * 0.8);
        castMeteor();
      }
    }

    // slow aura
    if (s.slowAura > 0) {
      for (const e of G.enemies) {
        if (!e.dead && dist(e.x, e.y, p.x, p.y) < 170) e.slow = Math.max(e.slow || 0, s.slowAura);
      }
    }

    // contact heal on kills is handled in killEnemy
  }

  function familyBlessing(p, s) {
    const shield = s.awake ? 35 : 20;
    p.shield = (p.shield || 0) + shield;
    p.shieldMax = Math.max(p.shieldMax || 0, p.shield);
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (s.awake ? 0.03 : 0.02));
    G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.55, max: 0.55, color: "#57e3a5", r: 80 });
    addDamageText(p.x, p.y - 34, "三宝加持 +" + shield, "#57e3a5", 1);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("coffee");
  }

  function shatterOrb(p, n, x, y) {
    n.alive = false;
    n.respawn = (p.stats && p.stats.orbRespawn) || 6;
    G.effects.push({ type: "smallBoom", x: x, y: y, life: 0.3, max: 0.3, color: "#9fb8d8", r: 34 });
    spawnBurst(x, y, "#c8e0ff", 12, 120, 3);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("bolt");
  }

  function orbBlockAt(p, x, y, radius) {
    if (!p || p.charId !== "zhu" || !p.orbitNodes || !p.orbitNodes.length) return false;
    const count = p.orbitNodes.length;
    for (let i = 0; i < count; i++) {
      const n = p.orbitNodes[i];
      if (!n.alive) continue;
      const pos = orbitNodePos(p, i, count);
      if (dist(pos.x, pos.y, x, y) < radius) {
        shatterOrb(p, n, pos.x, pos.y);
        return true;
      }
    }
    return false;
  }

  function orbitNodePos(p, i, count) {
    const a = G.time * (0.85 + i * 0.05) + (i / Math.max(1, count)) * Math.PI * 2;
    const base = p.ult && p.ult.type === "zhu" ? 72 : 48;
    const rr = base + (i % 2) * 8;
    return { x: p.x + Math.cos(a) * rr, y: p.y - 10 + Math.sin(a) * rr * 0.78, a };
  }

  function updateOrbitNodes(p, dt) {
    if (!p.orbitNodes || !p.orbitNodes.length) return;
    const count = p.orbitNodes.length;
    for (let i = 0; i < count; i++) {
      const n = p.orbitNodes[i];
      n.flash = Math.max(0, (n.flash || 0) - dt);
      if (!n.alive) {
        n.respawn = (n.respawn || 0) - dt;
        if (n.respawn <= 0) {
          n.alive = true;
          n.respawn = 0;
          n.fire = 0.6;
          n.flash = 0.2;
          const pos = orbitNodePos(p, i, count);
          G.effects.push({ type: "ultRing", x: pos.x, y: pos.y, life: 0.3, max: 0.3, color: "#9fb8d8", r: 26 });
        }
        continue;
      }
      n.fire = (n.fire == null ? 0.8 : n.fire) - dt;
      if (n.fire <= 0) {
        n.fire = 1.15;
        const pos = orbitNodePos(p, i, count);
        let target = null;
        let bd = 420 * 420;
        for (const e of G.enemies) {
          if (e.dead || e.archTimer <= 0) continue;
          const d = (e.x - pos.x) ** 2 + (e.y - pos.y) ** 2;
          if (d < bd) {
            bd = d;
            target = e;
          }
        }
        if (target) {
          hurtEnemy(target, p.stats.orbLaser, { color: "#9fb8d8", silent: true });
          G.effects.push({
            type: "zhuBeam",
            x: pos.x, y: pos.y, x2: target.x, y2: target.y,
            color: "#9fb8d8", life: 0.16, max: 0.16
          });
          n.flash = 0.12;
        }
      }
    }
  }

  const HIGHLIGHTS = {
    yi: { name: "一页定稿", color: "#ffcf5c", cd: 12, radius: 250, mult: 0.8, slow: 1.0 },
    rui: { name: "全栈并发", color: "#ff9868", cd: 10, radius: 260, mult: 0.6 },
    ji: { name: "自动化阅兵", color: "#7ee0d5", cd: 16, radius: 300, mult: 0.5 },
    peng: { name: "大哥到场", color: "#ffd166", cd: 18, radius: 280, mult: 0.6, slow: 1.2 },
    bin: { name: "胸肌格挡", color: "#ff9b6b", cd: 12, radius: 190, mult: 0.4, push: 60 },
    tian: { name: "智能体蜂群", color: "#b388ff", cd: 16, radius: 300, mult: 0.5, slow: 0.8 },
    jie: { name: "一米线", color: "#7ee0a8", cd: 14, radius: 230, mult: 0.3, push: 70 },
    lai: { name: "凌晨三点", color: "#ff6b4a", cd: 10, radius: 260, mult: 0.6, burn: 3 },
    zhu: { name: "准点下班", color: "#c8e0ff", cd: 12, radius: 250, mult: 0.8 }
  };

  function fireHighlight(p, key) {
    const h = HIGHLIGHTS[key];
    if (!p || p.downed || !h || p.highlightCd > 0) return false;
    p.highlightCd = h.cd;
    G.highlight = { name: h.name, color: h.color, t: 0, dur: 1.35 };
    G.cam.shake = Math.max(G.cam.shake, 8);
    G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.65, max: 0.65, color: h.color, r: h.radius * 0.7 });
    spawnBurst(p.x, p.y - 10, h.color, 26, 220, 4);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("highlight");
    let n = 0;
    for (const e of G.enemies) {
      if (e.dead || dist(e.x, e.y, p.x, p.y) > h.radius + e.r) continue;
      let dmg = p.stats.damage * h.mult * Math.max(0.45, 1 - n * 0.07);
      if (e.boss) dmg = Math.min(dmg, p.stats.damage * 1.5);
      hurtEnemy(e, dmg, { color: h.color });
      if (h.slow) e.slow = Math.max(e.slow || 0, h.slow);
      if (h.burn) {
        e.burnTimer = Math.max(e.burnTimer || 0, h.burn);
        e.burnDps = Math.max(e.burnDps || 0, p.stats.damage * 0.25);
      }
      if (h.push) {
        const kd = dist(e.x, e.y, p.x, p.y) || 1;
        e.x = clamp(e.x + ((e.x - p.x) / kd) * h.push, 50, A.WORLD.w - 50);
        e.y = clamp(e.y + ((e.y - p.y) / kd) * h.push, 50, A.WORLD.h - 50);
      }
      n++;
    }
    if (key === "yi") {
      G.effects.push({ type: "highlightPage", x: p.x, y: p.y, life: 0.7, max: 0.7, color: "#ffcf5c" });
    } else if (key === "rui") {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + G.time;
        G.effects.push({ type: "afterimage", x: p.x + Math.cos(a) * 36, y: p.y + Math.sin(a) * 20, life: 0.35, max: 0.35, facing: p.facing });
      }
      for (const e of nearestEnemies(p.x, p.y, 380, 3)) {
        G.effects.push({ type: "zhuBeam", x: p.x, y: p.y, x2: e.x, y2: e.y, color: "#ff9868", life: 0.22, max: 0.22 });
      }
    } else if (key === "ji") {
      const targets = nearestEnemies(p.x, p.y, 480, 4);
      for (let i = 0; i < G.turrets.length; i++) {
        const t = G.turrets[i];
        const e = targets[i % Math.max(1, targets.length)];
        if (e) G.effects.push({ type: "zhuBeam", x: t.x, y: t.y - 12, x2: e.x, y2: e.y, color: "#7ee0d5", life: 0.28, max: 0.28 });
      }
    } else if (key === "bin") {
      G.effects.push({ type: "highlightB", x: p.x, y: p.y, life: 0.65, max: 0.65, color: "#ff9b6b" });
    } else if (key === "tian") {
      for (const e of nearestEnemies(p.x, p.y, 420, 4)) {
        G.effects.push({ type: "tianBeam", x: p.x, y: p.y, x2: e.x, y2: e.y, color: "#b388ff", life: 0.25, max: 0.25 });
      }
    } else if (key === "jie") {
      G.enemyBullets = G.enemyBullets.filter((b) => dist(b.x, b.y, p.x, p.y) > h.radius);
      G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.55, max: 0.55, color: "#7ee0a8", r: h.radius });
    } else if (key === "lai") {
      G.effects.push({ type: "highlightClock", x: p.x, y: p.y, life: 0.8, max: 0.8, color: "#ff6b4a" });
    } else if (key === "zhu") {
      G.effects.push({ type: "highlightStamp", x: p.x, y: p.y, life: 0.8, max: 0.8, color: "#c8e0ff" });
    }
    return true;
  }

  function nearestEnemies(x, y, radius, count) {
    const out = [];
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = dist(e.x, e.y, x, y);
      if (d <= radius) out.push({ e, d });
    }
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, count).map((o) => o.e);
  }

  function gearBurst(p, radius, mult, color) {
    let n = 0;
    for (const e of G.enemies) {
      if (e.dead || dist(e.x, e.y, p.x, p.y) > radius + e.r) continue;
      let dmg = p.stats.damage * mult * Math.max(0.5, 1 - n * 0.08);
      if (e.boss) dmg = Math.min(dmg, p.stats.damage * 1.2);
      hurtEnemy(e, dmg, { color: color });
      n++;
    }
    G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.3, max: 0.3, color: color, r: radius });
    if (n) spawnBurst(p.x, p.y - 8, color, 8, 100, 3);
  }

  function updateHighlightTimers(p, dt) {
    p.highlightCd = Math.max(0, (p.highlightCd || 0) - dt);
    p.gearWellnessTimer = Math.max(0, (p.gearWellnessTimer || 0) - dt);
    if (p.stats.gearProc && p.stats.gearProc.wellness && p.hp < p.maxHp * 0.35 && p.gearWellnessTimer <= 0) {
      p.gearWellnessTimer = 25;
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12);
      addDamageText(p.x, p.y - 34, "枸杞茶 +12%", "#7ee0a8", 1);
      G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.45, max: 0.45, color: "#7ee0a8", r: 70 });
    }
    if (p.charId === "ji") {
      p.highlightTimer = (p.highlightTimer == null ? 24 : p.highlightTimer) - dt;
      if (p.highlightTimer <= 0) {
        p.highlightTimer = 30;
        fireHighlight(p, "ji");
      }
    } else if (p.charId === "tian") {
      p.highlightTimer = (p.highlightTimer == null ? 24 : p.highlightTimer) - dt;
      if (p.highlightTimer <= 0) {
        p.highlightTimer = 26;
        fireHighlight(p, "tian");
      }
    }
  }

  function wifeCheck(p) {
    let cleared = 0;
    for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
      const b = G.enemyBullets[i];
      if (dist(b.x, b.y, p.x, p.y) < 290) {
        G.enemyBullets.splice(i, 1);
        cleared++;
      }
    }
    let shoved = 0;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (d < 250) {
        const dd = d || 1;
        e.x = clamp(e.x + ((e.x - p.x) / dd) * 60, 50, A.WORLD.w - 50);
        e.y = clamp(e.y + ((e.y - p.y) / dd) * 60, 50, A.WORLD.h - 50);
        e.slow = Math.max(e.slow || 0, 0.55);
        shoved++;
      }
    }
    if (cleared === 0 && shoved === 0 && p.hp >= p.maxHp * 0.95) {
      p.wifeTimer = 8;
      return;
    }
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.05);
    G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.7, max: 0.7, color: "#ff9bbd", r: 290 });
    spawnBurst(p.x, p.y - 10, "#ff9bbd", 22, 180, 4);
    G.cam.shake = Math.max(G.cam.shake, 7);
    toast("老婆查岗！清空 " + cleared + " 发敌弹，击退 " + shoved + " 只怪", "warn");
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("wife");
  }

  function dash() {
    const p = G.player;
    if (!p || p.dashCd > 0 || G.state !== "playing") return;
    p.dashTimer = 0.16;
    p.dashCd = p.stats.dashCd;
    p.invuln = Math.max(p.invuln, 0.34);
    const mx = (G.keys.KeyD || G.keys.ArrowRight ? 1 : 0) - (G.keys.KeyA || G.keys.ArrowLeft ? 1 : 0);
    const my = (G.keys.KeyS || G.keys.ArrowDown ? 1 : 0) - (G.keys.KeyW || G.keys.ArrowUp ? 1 : 0);
    if (mx || my) {
      p.vx = mx * p.stats.speed * 4.4;
      p.vy = my * p.stats.speed * 4.4;
    } else {
      p.vx = p.facing * p.stats.speed * 4.4;
    }
    spawnBurst(p.x, p.y + 20, "#7ee0d5", 10, 80, 3);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("dash");
  }

  function nearestEnemy(x, y, maxDist, preferBoss) {
    if (preferBoss && G.bossRef && !G.bossRef.dead) {
      const db = (G.bossRef.x - x) ** 2 + (G.bossRef.y - y) ** 2;
      if (db < maxDist * maxDist) return G.bossRef;
    }
    let best = null;
    let bd = maxDist * maxDist;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  function densestCluster(x, y, radius, maxDist) {
    let best = null;
    let bestScore = -1;
    for (let i = 0; i < G.enemies.length; i += 2) {
      const a = G.enemies[i];
      if (a.dead) continue;
      if (dist(a.x, a.y, x, y) > maxDist) continue;
      let count = 0;
      for (const b of G.enemies) {
        if (!b.dead && dist(a.x, a.y, b.x, b.y) < radius) count++;
      }
      if (count > bestScore) {
        bestScore = count;
        best = a;
      }
    }
    return best;
  }

  function fireVolley() {
    const p = G.player;
    const s = p.stats;
    const target = nearestEnemy(p.x, p.y, 900, true);
    if (!target) {
      p.attackTimer = 0.12;
      return;
    }
    const baseAng = Math.atan2(target.y - p.y, target.x - p.x);
    const n = s.projectiles;
    const spread = s.spread;
    if (G.run.charId === "rui") {
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
        spawnPlayerProjectile("note", baseAng + off, s.damage, {
          pierce: s.pierce,
          speed: 760 * s.projSpeed,
          size: s.projSize,
          splitChance: s.noteSplitChance,
          splitDmg: s.awake ? 0.6 : 0.45,
          color: i % 3 === 0 ? "#ffd166" : i % 3 === 1 ? "#78f0dd" : "#ff9bbd"
        });
      }
      if (Math.random() < s.volleyChance) {
        const owner = p;
        schedule(0.08, () => {
          if (G.state !== "playing" || !G.player) return;
          withPlayer(owner, () => {
            for (let i = 0; i < n; i++) {
              const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
              spawnPlayerProjectile("note", baseAng + off + 0.05, s.damage * 0.85, {
                pierce: s.pierce,
                speed: 760 * s.projSpeed,
                size: s.projSize,
                splitChance: s.noteSplitChance,
                splitDmg: s.awake ? 0.6 : 0.45,
                color: "#fff1b8"
              });
            }
          });
        });
      }
      p.attackTimer = s.attackInterval * (p.ult && p.ult.type === "rui" ? 0.56 : 1);
    } else if (G.run.charId === "peng") {
      // 彭总：SKILL 督办单，命中后打上督办标记
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
        spawnPlayerProjectile("skill", baseAng + off, s.damage, {
          pierce: s.pierce,
          speed: 640 * s.projSpeed,
          size: s.projSize,
          markDuration: s.markDuration,
          markBonus: s.markBonus,
          color: "#ffd166"
        });
      }
      p.attackTimer = s.attackInterval;
    } else if (G.run.charId === "bin") {
      // 彬哥哥：new 对象，命中后弹射
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
        spawnPlayerProjectile("object", baseAng + off, s.damage, {
          pierce: s.pierce,
          bounce: s.bounce,
          speed: 700 * s.projSpeed,
          size: s.projSize,
          color: "#6ba8ff"
        });
      }
      p.attackTimer = s.attackInterval;
    } else if (G.run.charId === "tian") {
      // 天翼：推荐卡片，叠满画像后精准推送
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
        spawnPlayerProjectile("rec", baseAng + off, s.damage, {
          pierce: s.pierce,
          speed: 720 * s.projSpeed,
          size: s.projSize,
          color: "#b388ff"
        });
      }
      p.attackTimer = s.attackInterval;
    } else if (G.run.charId === "jie") {
      // 杰哥：需求/代码一条龙，每第 3 次上线交付
      p.chainStep = ((p.chainStep || 0) + 1) % 3;
      if (p.chainStep === 0) {
        spawnPlayerProjectile("deliver", baseAng, s.damage * 2.2, {
          pierce: 3 + s.pierce,
          speed: 620 * s.projSpeed,
          size: s.projSize * 1.35,
          color: "#ffcf5c"
        });
      } else {
        for (let i = 0; i < n; i++) {
          const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
          spawnPlayerProjectile("req", baseAng + off, s.damage, {
            pierce: s.pierce,
            speed: 720 * s.projSpeed,
            size: s.projSize,
            color: i % 2 ? "#57e3a5" : "#ffcf5c"
          });
        }
      }
      p.attackTimer = s.attackInterval;
    } else if (G.run.charId === "lai") {
      // 赖工：辣条飞刀 + 加班攻速
      const ot = p.overtimeStacks || 0;
      const ulting = !!(p.ult && p.ult.type === "lai");
      const dmgMul = (1 + ot * 0.03) * (ulting ? 1.3 : 1);
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
        spawnPlayerProjectile("strip", baseAng + off, s.damage * dmgMul, {
          pierce: s.pierce,
          speed: 760 * s.projSpeed,
          size: s.projSize,
          burnDps: s.burnDps * dmgMul,
          burnDuration: s.burnDuration,
          color: i % 2 ? "#ff6b4a" : "#ffcf5c"
        });
      }
      p.attackTimer = s.attackInterval / (1 + ot * 0.05 + (ulting ? 1.2 : 0));
    } else if (G.run.charId === "zhu") {
      // 柱哥：架构蓝图
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : (i - (n - 1) / 2) * spread;
        spawnPlayerProjectile("arch", baseAng + off, s.damage, {
          pierce: s.pierce,
          speed: 680 * s.projSpeed,
          size: s.projSize,
          color: "#9fb8d8"
        });
      }
      p.attackTimer = s.attackInterval;
    } else {
      // 易公子：流程手册
      spawnPlayerProjectile("paper", baseAng, s.damage, {
        pierce: s.pierce,
        speed: 650 * s.projSpeed,
        size: s.projSize * 1.15,
        splitChance: s.paperSplitChance,
        splitDmg: s.awake ? 0.6 : 0.45,
        color: "#f8efd8"
      });
      p.attackTimer = s.attackInterval;
      // small recoil puff
      spawnBurst(p.x + Math.cos(baseAng) * 18, p.y + Math.sin(baseAng) * 18 - 6, "#e7bd62", 3, 50, 2);
    }
    if (p.charId === "rui") {
      p.highlightShots = (p.highlightShots || 0) + 1;
      if (p.highlightShots >= 15) {
        p.highlightShots = 0;
        fireHighlight(p, "rui");
      }
    }
    p.gearAttackCount = (p.gearAttackCount || 0) + 1;
    if (s.gearProc && s.gearProc.esports && p.gearAttackCount % 8 === 0) {
      gearBurst(p, 120, 0.5, "#ff6b78");
    }
    if (s.gearProc && s.gearProc.efficiency && p.gearAttackCount % 10 === 0) {
      gearBurst(p, 150, 0.6, "#7ee0d5");
    }
    if (window.MOYU_AUDIO) {
      window.MOYU_AUDIO.sfx(
        G.run.charId === "rui" ? "note" :
        G.run.charId === "peng" ? "skill" :
        G.run.charId === "bin" ? "object" :
        G.run.charId === "tian" ? "rec" :
        G.run.charId === "jie" ? "deliver" :
        G.run.charId === "lai" ? "strip" :
        G.run.charId === "zhu" ? "arch" : "paper"
      );
    }
  }

  function fireWrench() {
    const p = G.player;
    const s = p.stats;
    const target = nearestEnemy(p.x, p.y, 800, true);
    if (!target) {
      p.attackTimer = 0.2;
      return;
    }
    const ang = Math.atan2(target.y - p.y, target.x - p.x);
    spawnPlayerProjectile("wrench", ang, s.damage, {
      pierce: s.pierce + 1,
      speed: 600,
      size: 1,
      color: "#c8d0da"
    });
    p.attackTimer = s.attackInterval;
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("wrench");
  }

  function spawnPlayerProjectile(kind, angle, damage, opts) {
    const p = G.player;
    const o = opts || {};
    const speed = o.speed || 700;
    const proj = {
      kind,
      x: p.x + Math.cos(angle) * 18,
      y: p.y + Math.sin(angle) * 18 - 4,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: (kind === "paper" ? 6 : kind === "wrench" ? 7 : 4) * (o.size || 1),
      damage,
      pierce: o.pierce || 0,
      bounce: o.bounce || 0,
      splitChance: o.splitChance || 0,
      splitDmg: o.splitDmg || 0.45,
      splitDone: false,
      gen: 0,
      markDuration: o.markDuration || 0,
      markBonus: o.markBonus || 0,
      burnDps: o.burnDps || 0,
      burnDuration: o.burnDuration || 0,
      deliverExploded: false,
      life: 1.9,
      angle,
      spin: kind === "paper" ? rand(-5, 5) : rand(-9, 9),
      color: o.color || "#f8efd8",
      hit: new Set(),
      crit: Math.random() < (G.player.stats.crit || 0),
      origin: "player"
    };
    if (proj.crit) proj.damage *= G.player.stats.critMult;
    G.projectiles.push(proj);
    return proj;
  }

  /* 手册/便签分裂：在命中点生成两页低伤害分支弹道，只分裂一次 */
  function spawnSplitProjectiles(pr) {
    if (pr.splitDone || !(pr.splitChance > 0) || (pr.gen || 0) > 0) return;
    if (Math.random() >= pr.splitChance) return;
    pr.splitDone = true;
    const speed = Math.max(360, Math.hypot(pr.vx, pr.vy) * 0.92);
    const base = Math.atan2(pr.vy, pr.vx);
    let near1 = null;
    let near2 = null;
    let d1 = 380 * 380;
    let d2 = 380 * 380;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const d = (e.x - pr.x) ** 2 + (e.y - pr.y) ** 2;
      if (d < d1) {
        near2 = near1;
        d2 = d1;
        near1 = e;
        d1 = d;
      } else if (d < d2) {
        near2 = e;
        d2 = d;
      }
    }
    const targets = near1 ? (near2 ? [near1, near2] : [near1]) : [];
    for (let k = 0; k < 2; k++) {
      // 优先追向命中点附近的敌人：单体 Boss 也能吃满两页分支
      const target = targets[k] || targets[0];
      const angle = target
        ? Math.atan2(target.y - pr.y, target.x - pr.x) + rand(-0.06, 0.06)
        : base + (k === 0 ? -0.62 : 0.62) + rand(-0.1, 0.1);
      G.projectiles.push({
        kind: pr.kind,
        x: pr.x,
        y: pr.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: Math.max(3, pr.r * 0.62),
        damage: pr.damage * pr.splitDmg,
        pierce: 0,
        bounce: 0,
        splitChance: 0,
        splitDmg: 0,
        splitDone: true,
        gen: (pr.gen || 0) + 1,
        life: 0.62,
        angle,
        spin: rand(-10, 10),
        color: pr.color,
        hit: new Set(),
        crit: pr.crit,
        origin: "player"
      });
    }
    G.effects.push({ type: "smallBoom", x: pr.x, y: pr.y, life: 0.16, max: 0.16, color: pr.color, r: 26 });
  }

  /* 天翼：三层用户画像触发精准推送 */
  function profileBurst(e) {
    const s = G.player.stats;
    const r = s.profileRadius * (s.area || 1);
    for (const b of G.enemies) {
      if (!b.dead && dist(b.x, b.y, e.x, e.y) < r + b.r) {
        hurtEnemy(b, 46 * s.profilePower, { color: "#b388ff" });
      }
    }
    G.effects.push({ type: "smallBoom", x: e.x, y: e.y, life: 0.35, max: 0.35, color: "#b388ff", r: r });
    G.effects.push({ type: "ultRing", x: e.x, y: e.y, life: 0.3, max: 0.3, color: "#7ee0d5", r: r * 0.8 });
    addDamageText(e.x, e.y - e.r - 20, "精准推送", "#b388ff", 1.1);
  }

  /* 杰哥：上线交付爆炸 */
  function deliveryBurst(e) {
    const s = G.player.stats;
    const r = s.deliverRadius * (s.area || 1);
    for (const b of G.enemies) {
      if (!b.dead && dist(b.x, b.y, e.x, e.y) < r + b.r) {
        hurtEnemy(b, 58 * s.deliverPower, { color: "#ffcf5c" });
      }
    }
    G.effects.push({ type: "smallBoom", x: e.x, y: e.y, life: 0.4, max: 0.4, color: "#ffcf5c", r: r });
    G.effects.push({ type: "ultRing", x: e.x, y: e.y, life: 0.35, max: 0.35, color: "#57e3a5", r: r * 0.85 });
    addDamageText(e.x, e.y - e.r - 20, "上线交付", "#ffcf5c", 1.1);
  }

  function schedule(t, fn) {
    G.delayed.push({ t, fn });
  }

  function updateDelayed(dt) {
    for (const d of G.delayed) d.t -= dt;
    for (let i = G.delayed.length - 1; i >= 0; i--) {
      if (G.delayed[i].t <= 0) {
        const fn = G.delayed[i].fn;
        G.delayed.splice(i, 1);
        try { fn(); } catch (e) { console.error(e); }
      }
    }
  }

  /* ============================================================
     炮台 / 实习生
     ============================================================ */

  function deployTurret(instant, extra) {
    const p = G.player;
    const s = p.stats;
    if (s.turretMax <= 0) return;
    if (!extra && G.turrets.length >= s.turretMax) {
      if (!instant) p.deployTimer = 0.4;
      return;
    }
    const side = G.turrets.length % 2 === 0 ? -1 : 1;
    const tx = clamp(p.x + side * rand(26, 48), 80, A.WORLD.w - 80);
    const ty = clamp(p.y + rand(6, 32), 80, A.WORLD.h - 80);
    G.turrets.push({
      x: tx,
      y: ty,
      angle: 0,
      life: s.turretDuration,
      maxLife: s.turretDuration,
      timer: rand(0.1, 0.4),
      dmg: s.turretDmg,
      interval: s.turretInterval,
      range: s.turretRange,
      bounce: s.turretBounce,
      projectiles: s.turretProjectiles,
      flash: 0,
      born: 0.2
    });
    spawnBurst(tx, ty, "#b89cff", 8, 70, 3);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("deploy");
  }

  function updateTurrets(dt) {
    for (let i = G.turrets.length - 1; i >= 0; i--) {
      const t = G.turrets[i];
      t.life -= dt;
      t.born = Math.max(0, t.born - dt);
      t.flash = Math.max(0, t.flash - dt);
      if (t.life <= 0) {
        spawnBurst(t.x, t.y, "#6b5c8f", 8, 50, 2);
        G.turrets.splice(i, 1);
        continue;
      }
      const target = nearestEnemy(t.x, t.y, t.range);
      if (target) {
        const ang = Math.atan2(target.y - t.y, target.x - t.x);
        t.angle = ang;
        t.timer -= dt;
        if (t.timer <= 0) {
          t.timer = t.interval;
          t.flash = 0.1;
          for (let j = 0; j < t.projectiles; j++) {
            const off = t.projectiles === 1 ? 0 : (j - (t.projectiles - 1) / 2) * 0.08;
            const proj = spawnPlayerProjectile("bolt", ang + off, t.dmg, {
              pierce: 0,
              speed: 780,
              size: 1,
              color: "#c7a4ff"
            });
            proj.bounce = t.bounce;
            proj.x = t.x + Math.cos(ang) * 14;
            proj.y = t.y + Math.sin(ang) * 14 - 6;
          }
          if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("bolt");
        }
      } else {
        t.timer = Math.min(t.timer, 0.2);
      }
    }
  }

  function syncInterns() {
    let n = 0;
    for (const p of G.players) if (p && p.stats) n = Math.max(n, p.stats.internLvl || 0);
    while (G.interns.length > n) G.interns.pop();
    while (G.interns.length < n) {
      G.interns.push({
        angle: (G.interns.length / Math.max(1, n)) * Math.PI * 2,
        timer: rand(0.2, 0.8),
        flash: 0
      });
    }
  }

  function updateInterns(dt) {
    const p = G.player;
    const s = p.stats;
    const n = Math.max(1, G.interns.length);
    for (let i = 0; i < G.interns.length; i++) {
      const it = G.interns[i];
      it.angle += dt * 1.4;
      const ix = p.x + Math.cos(it.angle + (i / n) * Math.PI * 2) * 56;
      const iy = p.y + Math.sin(it.angle + (i / n) * Math.PI * 2) * 40 - 10;
      it.x = ix;
      it.y = iy;
      it.flash = Math.max(0, it.flash - dt);
      it.timer -= dt;
      if (it.timer <= 0) {
        const target = nearestEnemy(ix, iy, 460);
        if (target) {
          const ang = Math.atan2(target.y - iy, target.x - ix);
          const proj = spawnPlayerProjectile("intern", ang, s.damage * 0.32, {
            pierce: 0,
            speed: 680,
            size: 0.8,
            color: "#78f0dd"
          });
          proj.x = ix;
          proj.y = iy;
          it.timer = 0.9;
          it.flash = 0.1;
        } else {
          it.timer = 0.25;
        }
      }
    }
  }

  /* ============================================================
     必杀
     ============================================================ */

  function castUlt() {
    const p = G.player;
    if (!p || G.state !== "playing" || p.ult || p.ultCharge < 100) return;
    p.ultCharge = 0;
    p.invuln = Math.max(p.invuln, 0.8);
    G.cam.shake = Math.max(G.cam.shake, 8);
    const s = p.stats;
    if (G.run.charId === "yi") {
      p.ult = {
        type: "yi",
        t: 0,
        dur: 7 + s.ultDuration,
        radius: 150 * s.area * s.ultRadius,
        nodes: 5 + s.ultNodes,
        tick: 0,
        stamp: 0,
        x: p.x,
        y: p.y,
        power: s.ultPower
      };
      toast("流程落地 · 标准化风暴", "gold");
    } else if (G.run.charId === "rui") {
      p.ult = {
        type: "rui",
        t: 0,
        dur: 7 + s.ultDuration,
        strike: 0.25,
        index: 0,
        final: false,
        power: s.ultPower,
        labels: ["需求冻结", "UI 设计", "编码冲刺", "测试回归", "生产发布"],
        colors: ["#72d5ff", "#ff9bbd", "#a78bfa", "#ffb35c", "#ffd166"]
      };
      toast("一键上线 · 全链路冲刺", "gold");
    } else if (G.run.charId === "ji") {
      const target = densestCluster(p.x, p.y, 150, 650) || { x: p.x + p.facing * 300, y: p.y };
      p.ult = {
        type: "ji",
        t: 0,
        dur: 5 + s.ultDuration,
        x: clamp(target.x, 140, A.WORLD.w - 140),
        y: clamp(target.y, 140, A.WORLD.h - 140),
        radius: 175 * s.area * s.ultRadius,
        tick: 0,
        power: s.ultPower,
        exploded: false
      };
      deployTurret(true, true);
      deployTurret(true, true);
      for (const t of G.turrets) t.life = t.maxLife;
      p.deployTimer = 0;
      toast("紧急会议 · 全体都有，散会", "gold");
    } else if (G.run.charId === "peng") {
      p.ult = {
        type: "peng",
        t: 0,
        dur: 6 + s.ultDuration,
        radius: 200 * s.area * s.ultRadius,
        tick: 0.35,
        pressure: 2.2,
        power: s.ultPower,
        awake: s.awake,
        guard: s.awake ? 0.65 : 0.75,
        done: false,
        x: p.x,
        y: p.y
      };
      toast("大哥救我 · 二把手降临", "gold");
      fireHighlight(p, "peng");
    } else if (G.run.charId === "bin") {
      p.ult = {
        type: "bin",
        t: 0,
        dur: 5 + s.ultDuration,
        radius: 210 * s.area * s.ultRadius,
        tick: 0,
        pressure: 2,
        power: s.ultPower,
        awake: s.awake,
        guard: s.awake ? 0.6 : 0.7,
        done: false,
        pulled: 0,
        x: p.x,
        y: p.y
      };
      toast("来，试一下 · 胸肌嘲讽", "gold");
    } else if (G.run.charId === "tian") {
      p.ult = {
        type: "tian",
        t: 0,
        dur: 7 + s.ultDuration,
        agents: 3 + s.agentCount,
        fire: 0.2,
        orbit: 0,
        power: s.ultPower,
        x: p.x,
        y: p.y,
        done: false
      };
      toast("智能体矩阵 · 多智能体接管", "gold");
    } else if (G.run.charId === "jie") {
      p.ult = {
        type: "jie",
        t: 0,
        dur: 5 + s.ultDuration,
        radius: 230 * s.area * s.ultRadius,
        tick: 0,
        power: s.ultPower,
        guard: s.awake ? 0.55 : 0.6,
        done: false,
        x: p.x,
        y: p.y
      };
      toast("杰哥不要 · 保持社交距离", "gold");
      fireHighlight(p, "jie");
    } else if (G.run.charId === "lai") {
      p.ult = {
        type: "lai",
        t: 0,
        dur: 8 + s.ultDuration,
        tick: 0,
        power: s.ultPower,
        x: p.x,
        y: p.y,
        done: false
      };
      toast("通宵割接 · 凌晨上线", "gold");
    } else {
      p.ult = {
        type: "zhu",
        t: 0,
        dur: 6 + s.ultDuration,
        tick: 0,
        power: s.ultPower,
        carPower: s.carPower,
        done: false
      };
      p.carAngle = p.facing > 0 ? 0 : Math.PI;
      toast("BRZ 下班 · 漂移入库", "gold");
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("car");
    }
    spawnBurst(p.x, p.y - 10, "#ffd166", 26, 220, 5);
    G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.7, max: 0.7, color: "#ffd166", r: 20 });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ult");
    pushHud(true);
  }

  function updateUltimate(dt) {
    for (const pl of G.players) {
      if (!pl || !pl.ult) continue;
      withPlayer(pl, () => updateUltimateEntity(dt));
    }
  }

  function updateUltimateEntity(dt) {
    const p = G.player;
    if (!p.ult) return;
    const u = p.ult;
    u.t += dt;
    if (u.type === "yi") {
      u.x = lerp(u.x, p.x, clamp(dt * 8, 0, 1));
      u.y = lerp(u.y, p.y, clamp(dt * 8, 0, 1));
      for (const e of G.enemies) {
        if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius) e.slow = Math.max(e.slow || 0, 0.35);
      }
      u.tick -= dt;
      if (u.tick <= 0) {
        u.tick = 0.5;
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius) {
            hurtEnemy(e, 9 * u.power, { color: "#ffd166", silent: true });
          }
        }
      }
      u.stamp -= dt;
      if (u.stamp <= 0) {
        u.stamp = 1.15;
        const target = G.enemies.find((e) => !e.dead && dist(e.x, e.y, u.x, u.y) < u.radius * 1.1);
        if (target) {
          const sx = target.x + rand(-30, 30);
          const sy = target.y + rand(-30, 30);
          G.effects.push({ type: "stamp", x: sx, y: sy, life: 0.55, max: 0.55, color: "#48e0c8", r: 70 });
          for (const e of G.enemies) {
            if (!e.dead && dist(e.x, e.y, sx, sy) < 80 * p.stats.area) {
              hurtEnemy(e, 34 * u.power, { color: "#ffd166" });
            }
          }
          G.cam.shake = Math.max(G.cam.shake, 3);
        }
      }
      if (u.t >= u.dur) {
        const rr = u.radius * 1.5;
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < rr) {
            hurtEnemy(e, 92 * u.power, { color: "#ffd166" });
          }
        }
        G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.7, max: 0.7, color: "#ffd166", r: rr });
        spawnBurst(u.x, u.y, "#ffd166", 30, 280, 4);
        p.ult = null;
        G.cam.shake = 10;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    } else if (u.type === "rui") {
      u.strike -= dt;
      if (u.index < 5 && u.strike <= 0) {
        u.strike = 0.68;
        const target = densestCluster(p.x, p.y, 130, 700);
        const tx = target ? target.x : p.x + p.facing * rand(120, 260);
        const ty = target ? target.y : p.y + rand(-100, 100);
        ruiStrike(tx, ty, u.index, u.power);
        u.index++;
      }
      if (u.index >= 5 && !u.final && u.t > 4.4) {
        u.final = true;
        const tx = p.x + p.facing * 120;
        ruiStrike(tx, p.y, 5, u.power * 1.5, true);
        G.cam.shake = 13;
      }
      if (u.t >= u.dur) {
        p.ult = null;
        G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.6, max: 0.6, color: "#ffd166", r: 120 });
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    } else if (u.type === "ji") {
      u.tick -= dt;
      if (u.tick <= 0) {
        u.tick = 0.35;
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius) {
            const d = dist(e.x, e.y, u.x, u.y) || 1;
            const pull = 160 * dt * 0.35;
            e.x += ((u.x - e.x) / d) * pull;
            e.y += ((u.y - e.y) / d) * pull;
            hurtEnemy(e, 8 * u.power, { color: "#b89cff", silent: true });
          }
        }
      }
      if (!u.exploded) {
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius) {
            const d = dist(e.x, e.y, u.x, u.y) || 1;
            e.x += ((u.x - e.x) / d) * 170 * dt;
            e.y += ((u.y - e.y) / d) * 170 * dt;
            e.slow = Math.max(e.slow || 0, 0.55);
          }
        }
      }
      if (u.t >= u.dur && !u.exploded) {
        u.exploded = true;
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius * 1.2) {
            hurtEnemy(e, 190 * u.power, { color: "#c9a6ff" });
          }
        }
        G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.8, max: 0.8, color: "#b89cff", r: u.radius * 1.3 });
        spawnBurst(u.x, u.y, "#b89cff", 36, 300, 5);
        G.cam.shake = 12;
        u.done = true;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
      if (u.done && u.t > u.dur + 0.4) p.ult = null;
    } else if (u.type === "peng") {
      u.x = lerp(u.x, p.x, clamp(dt * 6, 0, 1));
      u.y = lerp(u.y, p.y, clamp(dt * 6, 0, 1));
      for (const e of G.enemies) {
        if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius * 1.2) {
          e.slow = Math.max(e.slow || 0, 0.3);
        }
      }
      u.tick -= dt;
      if (u.tick <= 0) {
        u.tick = 0.9;
        const target = densestCluster(u.x, u.y, 150, u.radius * 1.6);
        const tx = target ? target.x : u.x + p.facing * 140;
        const ty = target ? target.y : u.y + rand(-80, 80);
        G.hazards.push({
          type: "strike",
          x: tx,
          y: ty,
          r: 96 * p.stats.area,
          delay: 0.45,
          t: 0,
          dmg: 72 * u.power,
          color: "#ffb35c",
          source: "player",
          label: "大哥一拳",
          icon: "哥"
        });
        spawnBurst(tx, ty, "#ffcf70", 12, 160, 4);
      }
      if (u.awake) {
        u.pressure -= dt;
        if (u.pressure <= 0) {
          u.pressure = 2.2;
          for (const e of G.enemies) {
            if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius * 1.35) {
              hurtEnemy(e, 26 * u.power, { color: "#ffcf70" });
            }
          }
          G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.5, max: 0.5, color: "#ffb35c", r: u.radius * 1.35 });
          G.cam.shake = Math.max(G.cam.shake, 4);
        }
      }
      if (u.t >= u.dur && !u.done) {
        u.done = true;
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius * 1.6) {
            hurtEnemy(e, 210 * u.power, { color: "#ffb35c" });
          }
        }
        G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.9, max: 0.9, color: "#ffb35c", r: u.radius * 1.7 });
        spawnBurst(u.x, u.y, "#ffcf70", 40, 320, 5);
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.12);
        G.cam.shake = 14;
        p.ult = null;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    } else if (u.type === "bin") {
      u.x = lerp(u.x, p.x, clamp(dt * 8, 0, 1));
      u.y = lerp(u.y, p.y, clamp(dt * 8, 0, 1));
      let pulled = 0;
      for (const e of G.enemies) {
        if (e.dead) continue;
        const d = dist(e.x, e.y, u.x, u.y);
        if (d < u.radius) {
          const dd = d || 1;
          e.x += ((u.x - e.x) / dd) * 200 * dt;
          e.y += ((u.y - e.y) / dd) * 200 * dt;
          e.slow = Math.max(e.slow || 0, 0.45);
          pulled++;
        }
      }
      u.pulled = pulled;
      u.tick -= dt;
      if (u.tick <= 0) {
        u.tick = 0.35;
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius) {
            hurtEnemy(e, 8 * u.power, { color: "#ff9bbd", silent: true });
          }
        }
      }
      if (u.awake) {
        u.pressure -= dt;
        if (u.pressure <= 0) {
          u.pressure = 2;
          for (const e of G.enemies) {
            if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius * 1.2) {
              hurtEnemy(e, 26 * u.power, { color: "#ff9bbd" });
            }
          }
          G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.5, max: 0.5, color: "#ff9bbd", r: u.radius * 1.2 });
          G.cam.shake = Math.max(G.cam.shake, 4);
        }
      }
      if (u.t >= u.dur && !u.done) {
        u.done = true;
        // 觉醒后胸肌震击范围 +30%
        const rr = u.radius * (u.awake ? 1.56 : 1.2);
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < rr) {
            hurtEnemy(e, 160 * u.power + Math.min(240, u.pulled * 5), { color: "#ff9bbd" });
            const kd = dist(e.x, e.y, u.x, u.y) || 1;
            e.x = clamp(e.x + ((e.x - u.x) / kd) * 30, 50, A.WORLD.w - 50);
            e.y = clamp(e.y + ((e.y - u.y) / kd) * 30, 50, A.WORLD.h - 50);
          }
        }
        G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.9, max: 0.9, color: "#ff9bbd", r: rr * 1.25 });
        spawnBurst(u.x, u.y, "#ff9bbd", 36, 300, 5);
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1);
        G.cam.shake = 13;
        p.ult = null;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    } else if (u.type === "tian") {
      u.x = lerp(u.x, p.x, clamp(dt * 7, 0, 1));
      u.y = lerp(u.y, p.y, clamp(dt * 7, 0, 1));
      u.orbit += dt * 1.25;
      u.fire -= dt;
      if (u.fire <= 0) {
        u.fire = 0.6;
        const targets = G.enemies
          .filter((e) => !e.dead && dist(e.x, e.y, u.x, u.y) < 760)
          .sort((a, b) => dist(a.x, a.y, u.x, u.y) - dist(b.x, b.y, u.x, u.y))
          .slice(0, u.agents);
        if (targets.length) {
          for (let i = 0; i < u.agents; i++) {
            const a = u.orbit + (i / u.agents) * Math.PI * 2;
            const ax = u.x + Math.cos(a) * 58;
            const ay = u.y - 26 + Math.sin(a) * 30;
            const target = targets[i % targets.length];
            if (!target || target.dead) continue;
            hurtEnemy(target, 24 * u.power, { color: "#7ee0d5", silent: true });
            G.effects.push({
              type: "tianBeam",
              x: ax, y: ay, x2: target.x, y2: target.y,
              color: "#7ee0d5", life: 0.18, max: 0.18
            });
          }
        }
      }
      if (u.t >= u.dur && !u.done) {
        u.done = true;
        const rr = 220 * (p.stats.area || 1);
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < rr) {
            hurtEnemy(e, 180 * u.power, { color: "#b388ff" });
            e.slow = Math.max(e.slow || 0, 0.6);
          }
        }
        G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.9, max: 0.9, color: "#b388ff", r: rr });
        spawnBurst(u.x, u.y, "#b388ff", 36, 300, 5);
        G.cam.shake = 12;
        p.ult = null;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    } else if (u.type === "jie") {
      u.x = lerp(u.x, p.x, clamp(dt * 7, 0, 1));
      u.y = lerp(u.y, p.y, clamp(dt * 7, 0, 1));
      for (const e of G.enemies) {
        if (e.dead) continue;
        const d = dist(e.x, e.y, u.x, u.y);
        if (d < u.radius) {
          const dd = d || 1;
          e.x = clamp(e.x + ((e.x - u.x) / dd) * 240 * dt, 50, A.WORLD.w - 50);
          e.y = clamp(e.y + ((e.y - u.y) / dd) * 240 * dt, 50, A.WORLD.h - 50);
          e.slow = Math.max(e.slow || 0, 0.5);
        }
      }
      u.tick -= dt;
      if (u.tick <= 0) {
        u.tick = 0.35;
        // 清掉结界内的敌弹
        for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
          const b = G.enemyBullets[i];
          if (dist(b.x, b.y, u.x, u.y) < u.radius) G.enemyBullets.splice(i, 1);
        }
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < u.radius * 0.92) {
            hurtEnemy(e, 7 * u.power, { color: "#57e3a5", silent: true });
          }
        }
      }
      if (u.t >= u.dur && !u.done) {
        u.done = true;
        const rr = u.radius * 1.3;
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < rr) {
            hurtEnemy(e, 150 * u.power, { color: "#ffcf5c" });
            const kd = dist(e.x, e.y, u.x, u.y) || 1;
            e.x = clamp(e.x + ((e.x - u.x) / kd) * 70, 50, A.WORLD.w - 50);
            e.y = clamp(e.y + ((e.y - u.y) / kd) * 70, 50, A.WORLD.h - 50);
            e.slow = Math.max(e.slow || 0, 0.6);
          }
        }
        G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.9, max: 0.9, color: "#57e3a5", r: rr });
        spawnBurst(u.x, u.y, "#57e3a5", 36, 300, 5);
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1);
        G.cam.shake = 12;
        p.ult = null;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    } else if (u.type === "lai") {
      u.x = lerp(u.x, p.x, clamp(dt * 7, 0, 1));
      u.y = lerp(u.y, p.y, clamp(dt * 7, 0, 1));
      u.tick -= dt;
      if (u.tick <= 0) {
        u.tick = 0.3;
        const rr = 140 * (p.stats.area || 1);
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < rr) {
            hurtEnemy(e, 7 * u.power, { color: "#ff6b4a", silent: true });
            e.burnTimer = Math.max(e.burnTimer || 0, 2.5);
            e.burnDps = Math.max(e.burnDps || 0, (p.stats.burnDps || 0) * 1.5 * u.power);
          }
        }
        G.effects.push({ type: "smallBoom", x: u.x, y: u.y, life: 0.25, max: 0.25, color: "#ff6b4a", r: rr });
      }
      if (u.t >= u.dur && !u.done) {
        u.done = true;
        const rr = 240 * (p.stats.area || 1);
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, u.x, u.y) < rr) {
            hurtEnemy(e, 180 * u.power, { color: "#ff6b4a" });
            e.burnTimer = Math.max(e.burnTimer || 0, 3);
            e.burnDps = Math.max(e.burnDps || 0, (p.stats.burnDps || 0) * 2 * u.power);
          }
        }
        G.effects.push({ type: "ultRing", x: u.x, y: u.y, life: 0.9, max: 0.9, color: "#ff6b4a", r: rr });
        spawnBurst(u.x, u.y, "#ff6b4a", 36, 300, 5);
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.1);
        G.cam.shake = 12;
        p.ult = null;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    } else if (u.type === "zhu") {
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > 20) p.carAngle = Math.atan2(p.vy, p.vx) + Math.PI / 2;
      u.trail = (u.trail == null ? 0 : u.trail) - dt;
      if (u.trail <= 0) {
        u.trail = 0.075;
        G.effects.push({
          type: "tireFire",
          x: p.x + rand(-8, 8),
          y: p.y + rand(-4, 4),
          power: u.power * u.carPower,
          life: 1.1,
          max: 1.1,
          tick: 0
        });
      }
      for (const e of G.enemies) {
        if (e.dead) continue;
        e.carHitCd = Math.max(0, (e.carHitCd || 0) - dt);
        if (e.carHitCd <= 0 && dist(e.x, e.y, p.x, p.y) < 38 + e.r) {
          e.carHitCd = 0.45;
          hurtEnemy(e, 22 * u.power * u.carPower, { color: "#c8e0ff" });
          const kd = dist(e.x, e.y, p.x, p.y) || 1;
          e.x = clamp(e.x + ((e.x - p.x) / kd) * 45, 50, A.WORLD.w - 50);
          e.y = clamp(e.y + ((e.y - p.y) / kd) * 45, 50, A.WORLD.h - 50);
          G.effects.push({ type: "smallBoom", x: e.x, y: e.y, life: 0.2, max: 0.2, color: "#c8e0ff", r: 26 });
        }
      }
      if (u.t >= u.dur && !u.done) {
        u.done = true;
        const rr = 230 * (p.stats.area || 1);
        for (const e of G.enemies) {
          if (!e.dead && dist(e.x, e.y, p.x, p.y) < rr) {
            hurtEnemy(e, 180 * u.power * u.carPower, { color: "#c8e0ff" });
            const kd = dist(e.x, e.y, p.x, p.y) || 1;
            e.x = clamp(e.x + ((e.x - p.x) / kd) * 80, 50, A.WORLD.w - 50);
            e.y = clamp(e.y + ((e.y - p.y) / kd) * 80, 50, A.WORLD.h - 50);
          }
        }
        for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
          const b = G.enemyBullets[i];
          if (dist(b.x, b.y, p.x, p.y) < rr) G.enemyBullets.splice(i, 1);
        }
        G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 1.0, max: 1.0, color: "#c8e0ff", r: rr });
        spawnBurst(p.x, p.y, "#c8e0ff", 44, 340, 5);
        G.cam.shake = 14;
        fireHighlight(p, "zhu");
        p.ult = null;
        p.carAngle = 0;
        if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("ultEnd");
      }
    }
  }

  function ruiStrike(x, y, index, power, final) {
    const labels = ["需求冻结", "UI 设计", "编码冲刺", "测试回归", "生产发布", "上线成功"];
    const colors = ["#72d5ff", "#ff9bbd", "#a78bfa", "#ffb35c", "#ffd166", "#ffffff"];
    const color = colors[Math.min(index, colors.length - 1)];
    const radius = (final ? 190 : 120) * G.player.stats.area;
    const dmg = (final ? 140 : 55) * power;
    G.hazards.push({
      type: "strike",
      x,
      y,
      r: radius,
      delay: 0.55,
      t: 0,
      dmg,
      color,
      label: labels[Math.min(index, labels.length - 1)],
      source: "player",
      final
    });
  }

  /* ============================================================
     生成怪物
     ============================================================ */

  function chooseEnemyType() {
    const weights = G.floor.weights;
    let total = 0;
    for (const k in weights) total += weights[k];
    let r = Math.random() * total;
    for (const k in weights) {
      r -= weights[k];
      if (r <= 0) return k;
    }
    return "bug";
  }

  function spawnEnemy(typeId, sx, sy, opts) {
    const et = D.ENEMY_TYPES[typeId] || D.ENEMY_TYPES.bug;
    const o = opts || {};
    const progress = G.floorKills / G.target;
    const coopHp = G.coop.active ? 1 + 0.8 * Math.max(0, G.players.length - 1) : 1;
    const hpScale = G.floor.hpMul * (1 + progress * 0.45) * coopHp * (o.hpMul || 1);
    const dmgScale = G.floor.dmgMul * (1 + progress * 0.15);
    const e = {
      type: typeId,
      art: et.art,
      name: o.name || et.name,
      x: sx,
      y: sy,
      vx: 0,
      vy: 0,
      r: et.radius,
      hp: et.hp * hpScale,
      maxHp: et.hp * hpScale,
      speed: et.speed * G.floor.speedMul * (1 + progress * 0.08),
      damage: et.damage * dmgScale,
      xp: et.xp,
      coin: et.coin || 0,
      elite: !!et.elite,
      boss: !!et.boss,
      phase: !!et.phase,
      erratic: !!et.erratic,
      ranged: et.ranged || 0,
      fireRate: et.fireRate || 2.5,
      fireTimer: rand(0.8, 2),
      burst: et.burst || 1,
      armor: et.armor || 0,
      splitInto: et.splitInto || null,
      splitDepth: o.splitDepth || 0,
      explode: !!et.explode,
      charge: !!et.charge,
      chargeTimer: rand(2.5, 4.5),
      chargeState: 0,
      chargeDir: { x: 0, y: 0 },
      anim: rand(0, 10),
      flash: 0,
      slow: 0,
      dead: false,
      hitCooldown: 0,
      spawn: 0.45,
      bossRing: 2.2,
      bossSummon: 5.5,
      bossHazard: 8,
      bossWipe: 10,
      bossPhase: 1,
      phaseInvuln: 0,
      carHitCd: 0,
      label: o.label || ""
    };
    if (e.boss) {
      e.hp = et.hp * G.floor.hpMul * coopHp * 0.95;
      e.maxHp = e.hp;
      e.r = et.radius;
      e.damage = et.damage * G.floor.dmgMul;
      G.bossAlive = true;
      G.bossRef = e;
      G.bossSpawned = true;
      G.cam.shake = 16;
      toast("部门级威胁出现：" + et.name, "warn");
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("boss");
    }
    G.enemies.push(e);
    spawnBurst(sx, sy + 10, e.boss ? "#ff6b78" : "#7f5aa8", e.boss ? 30 : 6, e.boss ? 240 : 50, e.boss ? 5 : 2);
    return e;
  }

  function spawnPoint(minDist, maxDist) {
    const p = G.player;
    for (let tries = 0; tries < 14; tries++) {
      const a = Math.random() * Math.PI * 2;
      const d = rand(minDist, maxDist);
      const x = clamp(p.x + Math.cos(a) * d, 90, A.WORLD.w - 90);
      const y = clamp(p.y + Math.sin(a) * d, 90, A.WORLD.h - 90);
      if (dist(x, y, p.x, p.y) > minDist * 0.8) return { x, y };
    }
    return { x: clamp(p.x + rand(-500, 500), 90, A.WORLD.w - 90), y: clamp(p.y + rand(-500, 500), 90, A.WORLD.h - 90) };
  }

  function spawnRing(count, radius) {
    const p = G.player;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const x = clamp(p.x + Math.cos(a) * radius, 100, A.WORLD.w - 100);
      const y = clamp(p.y + Math.sin(a) * radius, 100, A.WORLD.h - 100);
      spawnEnemy(chooseEnemyType(), x, y);
    }
  }

  function updateSpawn(dt) {
    if (G.floorKills >= G.target - 5 && (!G.floor.boss || G.bossAlive)) {
      // still let the final wave exist, but stop adding more
      if (G.floorKills >= G.target) return;
    }
    const progress = clamp(G.floorKills / G.target, 0, 1);
    const rate = (4.5 + progress * 7.1 + (G.floor.id - 1) * 0.9) * G.floor.spawnMul;
    const cap = Math.min(110, 42 + G.floor.id * 9);
    if (G.enemies.length >= cap) {
      G.spawnTimer = Math.max(G.spawnTimer, 0.18);
      return;
    }
    G.spawnTimer += dt;
    const interval = 1 / rate;
    let guard = 0;
    while (G.spawnTimer >= interval && G.enemies.length < cap && guard++ < 4) {
      G.spawnTimer -= interval;
      const pt = spawnPoint(520, 780);
      spawnEnemy(chooseEnemyType(), pt.x, pt.y);
      if (Math.random() < 0.22) {
        const pt2 = spawnPoint(540, 820);
        spawnEnemy(chooseEnemyType(), pt2.x, pt2.y);
      }
    }

    // elites
    if (G.floorKills >= G.eliteNext) {
      G.eliteNext = G.floorKills + (G.floor.eliteEvery || 100);
      const pt = spawnPoint(420, 620);
      const elite = spawnEnemy("elite", pt.x, pt.y);
      elite.name = "背锅侠";
      elite.r = 30;
      elite.hp *= 1 + G.floor.id * 0.08;
      elite.maxHp = elite.hp;
      toast("精英出现：背锅侠带着锅来了", "warn");
      G.cam.shake = 8;
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("elite");
    }

    // final boss
    if (G.floor.boss && !G.bossSpawned && G.floorKills >= (G.floor.bossAt || 950)) {
      const pt = spawnPoint(380, 460);
      spawnEnemy(G.floor.boss, pt.x, pt.y);
      G.bossSpawned = true;
    }
  }

  /* ============================================================
     怪物 AI
     ============================================================ */

  function nearestLivePlayer(x, y) {
    let best = null;
    let bd = Infinity;
    for (const p of G.players) {
      if (!p || p.downed) continue;
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best || G.player;
  }

  function updateEnemies(dt) {
    let bossSeen = false;
    for (const e of G.enemies) {
      if (e.dead) continue;
      e.spawn = Math.max(0, e.spawn - dt);
      e.flash = Math.max(0, e.flash - dt);
      e.anim += dt * (2.2 + e.speed * 0.012);
      e.hitCooldown = Math.max(0, e.hitCooldown - dt);
      if (e.markTimer > 0) e.markTimer = Math.max(0, e.markTimer - dt);
      if (e.profileTimer > 0) {
        e.profileTimer = Math.max(0, e.profileTimer - dt);
        if (e.profileTimer <= 0) e.profile = 0;
      }
      if (e.burnTimer > 0) {
        e.burnTimer = Math.max(0, e.burnTimer - dt);
        e.burnTick = (e.burnTick || 0) + dt;
        if (e.burnTick >= 0.5) {
          e.burnTick -= 0.5;
          hurtEnemy(e, (e.burnDps || 0) * 0.5, { color: "#ff6b4a", silent: true });
        }
      }
      if (e.archTimer > 0) e.archTimer = Math.max(0, e.archTimer - dt);
      if (e.slow) e.slow = Math.max(0, e.slow - dt * 0.9);
      if (e.spawn > 0) continue;

      const p = nearestLivePlayer(e.x, e.y);
      if (e.boss) bossSeen = true;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      let speed = e.speed * (1 - (e.slow || 0));
      if (e.phase) speed *= 0.85 + Math.sin(G.time * 2 + e.anim) * 0.2;

      if (e.boss) {
        const finalBoss = e.type === "okr";
        const managerBoss = e.type === "manager";
        const rage = e.hp < e.maxHp * 0.5;
        if (managerBoss) {
          const ph = e.hp > e.maxHp * 0.66 ? 1 : e.hp > e.maxHp * 0.33 ? 2 : 3;
          if (ph !== e.bossPhase) {
            e.bossPhase = ph;
            e.phaseInvuln = 1.2;
            G.enemyBullets = [];
            G.cam.shake = 12;
            if (ph === 2) {
              for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2;
                spawnEnemy(i % 2 ? "legal" : "flea", e.x + Math.cos(a) * 90, e.y + Math.sin(a) * 90, { hpMul: 0.9 });
              }
              toast("部门经理进入第二阶段 · 绩效面谈", "warn");
            } else if (ph === 3) {
              for (let i = 0; i < 2; i++) {
                const a = (i / 2) * Math.PI * 2;
                spawnEnemy("elite", e.x + Math.cos(a) * 100, e.y + Math.sin(a) * 100, { hpMul: 0.55, name: "绩效镜像" });
              }
              toast("部门经理进入第三阶段 · 末位淘汰", "warn");
            }
            G.effects.push({ type: "ultRing", x: e.x, y: e.y, life: 1.1, max: 1.1, color: "#ff6b78", r: 260 });
          }
        }
        // slow chase + bullet rings + summons
        if (d > 110) {
          e.x += (dx / d) * speed * dt;
          e.y += (dy / d) * speed * dt;
        }
        e.bossRing -= dt;
        if (e.bossRing <= 0) {
          e.bossRing = managerBoss ? (rage ? 1.6 : 2.3) : rage ? (finalBoss ? 1.5 : 1.7) : finalBoss ? 2.1 : 2.4;
          const n = managerBoss ? (rage ? 26 : 18) : finalBoss ? (rage ? 26 : 18) : rage ? 20 : 14;
          for (let i = 0; i < n; i++) {
            spawnEnemyBullet(e.x, e.y, (i / n) * Math.PI * 2, managerBoss ? 200 : finalBoss ? 210 : 190, managerBoss ? 10 : finalBoss ? 11 : 9, managerBoss ? "#ffcf5c" : "#ff8792", 6);
          }
          G.cam.shake = 5;
        }
        e.bossSummon -= dt;
        if (e.bossSummon <= 0) {
          e.bossSummon = managerBoss ? 6.5 : finalBoss ? 6 : 7;
          const count = managerBoss || finalBoss ? 6 : 4;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2;
            const addType = managerBoss ? (i % 3 === 0 ? "audit" : i % 3 === 1 ? "flea" : "legal") : "bug";
            spawnEnemy(addType, e.x + Math.cos(a) * 80, e.y + Math.sin(a) * 80, { hpMul: managerBoss ? 0.8 : finalBoss ? 1.2 : 0.8 });
          }
          if (managerBoss) toast("部门经理叫来了项目组", "warn");
          else toast(finalBoss ? "OKR 吞星者召回了六条需求" : "Boss 召回了四个需求", "warn");
        }
        if (managerBoss) {
          e.bossHazard -= dt;
          if (e.bossHazard <= 0) {
            e.bossHazard = e.bossPhase === 3 ? 4.2 : e.bossPhase === 2 ? 5 : 5.8;
            for (const pl of G.players) {
              if (!pl || pl.downed) continue;
              G.hazards.push({
                type: "layoff",
                x: pl.x,
                y: pl.y,
                r: e.bossPhase >= 2 ? 105 : 90,
                delay: 1.3,
                t: 0,
                dmg: 22 * G.floor.dmgMul,
                color: "#ff6b78",
                source: "enemy",
                label: e.bossPhase >= 2 ? "绩效面谈" : "临时需求",
                icon: e.bossPhase >= 2 ? "绩" : "需"
              });
              if (e.bossPhase >= 3) {
                G.hazards.push({
                  type: "layoff",
                  x: pl.x + rand(-70, 70),
                  y: pl.y + rand(-70, 70),
                  r: 75,
                  delay: 1.7,
                  t: 0,
                  dmg: 18 * G.floor.dmgMul,
                  color: "#ffcf5c",
                  source: "enemy",
                  label: "末位淘汰",
                  icon: "淘"
                });
              }
            }
          }
          e.bossWipe -= dt;
          if (e.bossPhase >= 2 && e.bossWipe <= 0) {
            e.bossWipe = e.bossPhase >= 3 ? 9 : 12;
            const safe = [];
            const baseAng = rand(0, Math.PI * 2);
            for (let i = 0; i < 3; i++) {
              const a = baseAng + (i / 3) * Math.PI * 2;
              safe.push({
                x: clamp(p.x + Math.cos(a) * 190, 80, A.WORLD.w - 80),
                y: clamp(p.y + Math.sin(a) * 190, 80, A.WORLD.h - 80),
                r: 78
              });
            }
            G.hazards.push({
              type: "wipe",
              x: p.x,
              y: p.y,
              r: 900,
              delay: 3.2,
              t: 0,
              dmg: 30 * G.floor.dmgMul,
              color: "#ff6b78",
              source: "enemy",
              label: "部门大会",
              icon: "会",
              safe
            });
            toast("部门大会 · 站进绿色安全圈", "warn");
          }
        } else if (finalBoss) {
          e.bossHazard -= dt;
          if (e.bossHazard <= 0) {
            e.bossHazard = rage ? 6.5 : 8;
            for (const pl of G.players) {
              if (!pl || pl.downed) continue;
              G.hazards.push({
                type: "layoff",
                x: pl.x,
                y: pl.y,
                r: 96,
                delay: 1.4,
                t: 0,
                dmg: 22 * G.floor.dmgMul,
                color: "#ff6b78",
                source: "enemy",
                label: "裁员通知",
                icon: "裁"
              });
            }
            toast("OKR 吞星者降下裁员通知 · 快离开红圈", "warn");
          }
        }
      } else if (e.charge) {
        e.chargeTimer -= dt;
        if (e.chargeState === 0 && e.chargeTimer <= 0 && d < 520) {
          e.chargeState = 1;
          e.chargeTimer = 0.65;
          e.chargeDir = { x: dx / d, y: dy / d };
          G.effects.push({ type: "telegraph", x: e.x, y: e.y, life: 0.65, max: 0.65, color: "#ff6b78", r: 34 });
        } else if (e.chargeState === 1) {
          if (e.chargeTimer <= 0) {
            e.chargeState = 2;
            e.chargeTimer = 0.38;
            G.cam.shake = 3;
          }
        } else if (e.chargeState === 2) {
          e.x += e.chargeDir.x * 430 * dt;
          e.y += e.chargeDir.y * 430 * dt;
          if (e.chargeTimer <= 0) {
            e.chargeState = 0;
            e.chargeTimer = rand(3.2, 4.8);
          }
        } else {
          if (d > 30) {
            e.x += (dx / d) * speed * dt;
            e.y += (dy / d) * speed * dt;
          }
        }
      } else if (e.ranged > 0) {
        if (d > e.ranged) {
          e.x += (dx / d) * speed * dt;
          e.y += (dy / d) * speed * dt;
        } else if (d < e.ranged * 0.65) {
          e.x -= (dx / d) * speed * 0.45 * dt;
          e.y -= (dy / d) * speed * 0.45 * dt;
        }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && d < e.ranged + 40) {
          e.fireTimer = e.fireRate;
          const ang = Math.atan2(dy, dx);
          const shots = Math.max(1, e.burst || 1);
          for (let k = 0; k < shots; k++) {
            const off = shots === 1 ? 0 : (k - (shots - 1) / 2) * 0.16;
            spawnEnemyBullet(e.x, e.y - 8, ang + off, 225, e.damage * 0.6, "#ffcf5c", 5);
          }
        }
      } else {
        let tx = dx / d;
        let ty = dy / d;
        if (e.erratic) {
          const wob = Math.sin(G.time * 4 + e.anim * 2.3) * 0.55;
          const ca = Math.cos(wob), sa = Math.sin(wob);
          const nx = tx * ca - ty * sa;
          const ny = tx * sa + ty * ca;
          tx = nx;
          ty = ny;
        }
        if (d > 22) {
          e.x += tx * speed * dt;
          e.y += ty * speed * dt;
        }
      }

      // world clamp
      e.x = clamp(e.x, 66, A.WORLD.w - 66);
      e.y = clamp(e.y, 66, A.WORLD.h - 66);

      // contact with either player
      if (e.hitCooldown <= 0) {
        for (const pl of G.players) {
          if (!pl || pl.downed) continue;
          if (dist(e.x, e.y, pl.x, pl.y) >= e.r + pl.r) continue;
          e.hitCooldown = 0.7;
          if (pl.invuln <= 0 && pl.dashTimer <= 0) {
            hurtPlayer(e.damage, e, pl);
          } else if (pl.dashTimer > 0) {
            hurtEnemy(e, pl.stats.damage * 0.8, { color: "#7ee0d5" });
          }
          const kd = dist(e.x, e.y, pl.x, pl.y) || 1;
          e.x += ((e.x - pl.x) / kd) * 12;
          e.y += ((e.y - pl.y) / kd) * 12;
          break;
        }
      }
    }

    // separation, keeps crowds readable
    const n = G.enemies.length;
    if (n <= 170) {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n; i++) {
          const a = G.enemies[i];
          if (a.dead) continue;
          for (let j = i + 1; j < n; j++) {
            const b = G.enemies[j];
            if (b.dead) continue;
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const min = Math.max(36, (a.r + b.r) * 1.08);
            const d2 = dx * dx + dy * dy;
            if (d2 > 0.01 && d2 < min * min) {
              const d = Math.sqrt(d2);
              const push = (min - d) / d * 0.42;
              const ox = dx * push;
              const oy = dy * push;
              a.x -= ox; a.y -= oy;
              b.x += ox; b.y += oy;
            }
          }
        }
      }
      // keep each player from being completely buried by the front row
      for (const e of G.enemies) {
        if (e.dead) continue;
        for (const pl of G.players) {
          if (!pl || pl.downed) continue;
          const dx = e.x - pl.x;
          const dy = e.y - pl.y;
          const d = Math.hypot(dx, dy) || 1;
          const min = (e.r + pl.r) * 0.7;
          if (d < min) {
            e.x = pl.x + (dx / d) * min;
            e.y = pl.y + (dy / d) * min;
          }
        }
      }
    }

    // remove dead
    for (let i = G.enemies.length - 1; i >= 0; i--) {
      if (G.enemies[i].dead) {
        if (G.enemies[i] === G.bossRef) G.bossRef = null;
        G.enemies.splice(i, 1);
      }
    }
    G.bossAlive = !!G.bossRef && !G.bossRef.dead;
  }

  /* ============================================================
     子弹
     ============================================================ */

  function updateProjectiles(dt) {
    for (let i = G.projectiles.length - 1; i >= 0; i--) {
      const pr = G.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      pr.angle += pr.spin * dt;
      if (pr.life <= 0 || pr.x < 40 || pr.x > A.WORLD.w - 40 || pr.y < 40 || pr.y > A.WORLD.h - 40) {
        G.projectiles.splice(i, 1);
        continue;
      }
      let hitSomething = false;
      for (const e of G.enemies) {
        if (e.dead || pr.hit.has(e)) continue;
        if (dist(pr.x, pr.y, e.x, e.y) < pr.r + e.r) {
          pr.hit.add(e);
          const dmg = pr.damage;
          hurtEnemy(e, dmg, { color: pr.color, crit: pr.crit, source: pr.kind });
          if (pr.kind === "skill" && pr.markDuration > 0) {
            e.markTimer = Math.max(e.markTimer || 0, pr.markDuration);
            e.markBonus = Math.max(e.markBonus || 1.12, pr.markBonus);
            addDamageText(e.x, e.y - e.r - 14, "督办", "#ffd166", 1);
          }
          if (pr.kind === "rec") {
            e.profile = (e.profile || 0) + 1;
            e.profileTimer = 4;
            if (e.profile >= 3) {
              e.profile = 0;
              profileBurst(e);
            }
          }
          if (pr.kind === "deliver" && !pr.deliverExploded) {
            pr.deliverExploded = true;
            deliveryBurst(e);
          }
          if (pr.kind === "strip" && pr.burnDps > 0) {
            e.burnTimer = Math.max(e.burnTimer || 0, pr.burnDuration);
            e.burnDps = Math.max(e.burnDps || 0, pr.burnDps);
          }
          if (pr.kind === "arch") {
            const st = G.player.stats;
            e.archTimer = Math.max(e.archTimer || 0, 4);
            e.archPower = st.archPower || 1;
            e.archRange = st.archRange || 300;
            for (const b of G.enemies) {
              if (b === e || b.dead || b.archTimer <= 0) continue;
              if (dist(b.x, b.y, e.x, e.y) <= (st.archRange || 300)) {
                hurtEnemy(b, dmg * 0.3 * (st.archPower || 1), { color: "#9fb8d8", silent: true });
                G.effects.push({
                  type: "zhuLink", x: e.x, y: e.y, x2: b.x, y2: b.y,
                  color: "#9fb8d8", life: 0.2, max: 0.2
                });
              }
            }
          }
          hitSomething = true;
          if (pr.crit && G.player.stats.critExplode) {
            for (const b of G.enemies) {
              if (!b.dead && b !== e && dist(b.x, b.y, e.x, e.y) < 70) hurtEnemy(b, dmg * 0.35, { color: "#ffd166" });
            }
            G.effects.push({ type: "smallBoom", x: e.x, y: e.y, life: 0.3, max: 0.3, color: "#ffd166", r: 50 });
          }
          spawnSplitProjectiles(pr);
          if (pr.bounce > 0) {
            pr.bounce--;
            const next = G.enemies.find((b) => !b.dead && !pr.hit.has(b) && dist(b.x, b.y, e.x, e.y) < 260);
            if (next) {
              const ang = Math.atan2(next.y - pr.y, next.x - pr.x);
              const sp = Math.hypot(pr.vx, pr.vy);
              pr.vx = Math.cos(ang) * sp;
              pr.vy = Math.sin(ang) * sp;
              pr.hit.add(e);
              continue;
            }
          }
          if (pr.pierce > 0) {
            pr.pierce--;
            continue;
          }
          G.projectiles.splice(i, 1);
          break;
        }
      }
      if (hitSomething && pr.pierce < 0) {
        // already removed
      }
    }
  }

  function spawnEnemyBullet(x, y, angle, speed, damage, color, size) {
    G.enemyBullets.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: size || 5,
      damage,
      color: color || "#ff8792",
      life: 4.5,
      angle,
      spin: rand(-4, 4)
    });
  }

  function updateEnemyBullets(dt) {
    for (let i = G.enemyBullets.length - 1; i >= 0; i--) {
      const b = G.enemyBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      b.angle += b.spin * dt;
      if (b.life <= 0 || b.x < 30 || b.x > A.WORLD.w - 30 || b.y < 30 || b.y > A.WORLD.h - 30) {
        G.enemyBullets.splice(i, 1);
        continue;
      }
      let hit = false;
      for (const pl of G.players) {
        if (!pl || pl.downed) continue;
        if (orbBlockAt(pl, b.x, b.y, b.r + 13)) {
          hit = true;
          break;
        }
        if (dist(b.x, b.y, pl.x, pl.y) < b.r + pl.r * 0.8) {
          hurtPlayer(b.damage, null, pl);
          hit = true;
          break;
        }
      }
      if (hit) {
        G.enemyBullets.splice(i, 1);
        spawnBurst(b.x, b.y, b.color, 4, 60, 2);
      }
    }
  }

  /* ============================================================
     伤害 / 死亡 / 掉落
     ============================================================ */

  function hurtEnemy(e, dmg, opts) {
    if (e.dead || dmg <= 0) return;
    const o = opts || {};
    if (e.markTimer > 0) dmg *= e.markBonus || 1.12;
    if (e.armor) dmg *= 1 - e.armor;
    e.hp -= dmg;
    e.flash = 0.09;
    G.damageDealt += dmg;
    G.run.damageDealt += dmg;
    if (!o.silent) {
      addDamageText(e.x + rand(-6, 6), e.y - e.r - 8, Math.max(1, Math.round(dmg)), o.crit ? "#ffd166" : (o.color || "#f8efd8"), o.crit ? 1.35 : 1);
      if (Math.random() < 0.4) spawnBurst(e.x, e.y - 4, o.color || "#f8efd8", 2, 70, 2);
    }
    if (e.hp <= 0) killEnemy(e);
  }

  function killEnemy(e) {
    if (e.dead) return;
    e.dead = true;
    if (G.floorKills < G.target) {
      G.floorKills++;
      G.run.totalKills++;
      G.combo++;
      G.comboTimer = 3.2;
      G.maxCombo = Math.max(G.maxCombo, G.combo);
      const hp = G.player;
      if (hp && hp.charId === "yi") {
        hp.highlightKills = (hp.highlightKills || 0) + 1;
        if (hp.highlightKills >= 20) {
          hp.highlightKills = 1;
          fireHighlight(hp, "yi");
        }
      }
    }
    const isElite = e.elite;
    const isBoss = e.boss;

    // 服务器蠕虫：死亡分裂
    if (e.splitInto && (e.splitDepth || 0) < 1 && !e.boss) {
      for (let k = 0; k < 2; k++) {
        const a = Math.PI * 2 * (k / 2) + rand(-0.4, 0.4);
        spawnEnemy(e.splitInto, clamp(e.x + Math.cos(a) * 28, 40, A.WORLD.w - 40), clamp(e.y + Math.sin(a) * 28, 40, A.WORLD.h - 40), {
          hpMul: 0.35,
          splitDepth: (e.splitDepth || 0) + 1,
          name: "小蠕虫"
        });
      }
      G.effects.push({ type: "smallBoom", x: e.x, y: e.y, life: 0.25, max: 0.25, color: "#7ee0a8", r: 30 });
    }

    // 架构节点：服务下线，沿调用链传导
    if (e.archTimer > 0 && !e.archDeathDone) {
      e.archDeathDone = true;
      const r = e.archRange || 300;
      for (const b of G.enemies) {
        if (b === e || b.dead) continue;
        if (dist(b.x, b.y, e.x, e.y) <= r) {
          hurtEnemy(b, 52 * (e.archPower || 1), { color: "#9fb8d8" });
          G.effects.push({ type: "zhuLink", x: e.x, y: e.y, x2: b.x, y2: b.y, color: "#c8e0ff", life: 0.25, max: 0.25 });
        }
      }
      G.effects.push({ type: "ultRing", x: e.x, y: e.y, life: 0.45, max: 0.45, color: "#6fa8ff", r: r });
    }

    // xp gems
    const xp = e.xp;
    if (isBoss) {
      for (let i = 0; i < 8; i++) spawnGem(e.x + rand(-60, 60), e.y + rand(-40, 40), Math.max(2, xp / 8), true);
      spawnPickup(e.x, e.y, "coffee");
      G.cam.shake = 18;
      G.effects.push({ type: "ultRing", x: e.x, y: e.y, life: 0.9, max: 0.9, color: "#ffd166", r: 240 });
      toast(e.name + "已被归档", "gold");
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("bossDown");
    } else if (isElite) {
      for (let i = 0; i < 4; i++) spawnGem(e.x + rand(-30, 30), e.y + rand(-24, 24), Math.max(1, xp / 4), true);
      spawnPickup(e.x, e.y, "coffee");
      G.cam.shake = Math.max(G.cam.shake, 9);
      G.effects.push({ type: "smallBoom", x: e.x, y: e.y, life: 0.45, max: 0.45, color: "#ffd166", r: 110 });
      toast(e.name + "下班了，留下了一杯咖啡", "gold");
    } else {
      const gems = xp >= 3 ? 2 : 1;
      for (let i = 0; i < gems; i++) spawnGem(e.x + rand(-10, 10), e.y + rand(-8, 8), xp / gems, false);
    }

    // particles
    spawnBurst(e.x, e.y, isBoss ? "#ffd166" : isElite ? "#ff9bbd" : "#b68cff", isBoss ? 40 : isElite ? 26 : 8, isBoss ? 320 : 120, 3);
    if (!isElite && !isBoss && Math.random() < 0.025) {
      spawnPickup(e.x, e.y, "coffee");
    }
    if (!isElite && !isBoss) {
      G.particles.push({
        type: "paper",
        x: e.x,
        y: e.y,
        vx: rand(-80, 80),
        vy: rand(-140, -40),
        g: 220,
        life: 0.7,
        max: 0.7,
        rot: rand(0, 6),
        spin: rand(-6, 6),
        color: "#e9dfc5",
        s: rand(1, 2)
      });
    }

    // exploder
    if (e.explode) {
      G.hazards.push({
        type: "enemyExplosion",
        x: e.x,
        y: e.y,
        r: 82,
        delay: 0.32,
        t: 0,
        dmg: e.damage * 1.2,
        color: "#ff6b5c",
        source: "enemy"
      });
    }

    // heal on kill
    if (G.player.stats.healOnKill > 0) {
      G.player.hp = Math.min(G.player.maxHp, G.player.hp + G.player.stats.healOnKill);
    }
    if (G.player.stats.minuteDrop > 0 && Math.random() < G.player.stats.minuteDrop) {
      spawnPickup(e.x, e.y, "minute");
    }
    if (G.player.stats.resetChance > 0 && Math.random() < G.player.stats.resetChance) {
      G.player.attackTimer = Math.min(G.player.attackTimer, 0.03);
    }

    if (window.MOYU_AUDIO && !isElite && !isBoss && Math.random() < 0.3) window.MOYU_AUDIO.sfx("kill");
    if (isElite || isBoss) pushHud(true);
  }

  function hurtPlayer(amount, source, target) {
    const p = target || G.player;
    if (!p || p.downed || p.invuln > 0 || G.state !== "playing") return;
    const s = p.stats;
    if (Math.random() < s.dodge) {
      addDamageText(p.x, p.y - 30, "闪避", "#6fe6ff", 1);
      p.invuln = 0.25;
      return;
    }
    if (Math.random() < s.deflectChance) {
      const target = nearestEnemy(p.x, p.y, 260);
      if (target) {
        hurtEnemy(target, amount * 1.5, { color: "#ffd166" });
        addDamageText(p.x, p.y - 30, "责任到人！", "#ffd166", 1.1);
        p.invuln = 0.3;
        return;
      }
    }
    if (source && orbBlockAt(p, source.x, source.y, 46)) return;
    let dmg = amount * (1 - s.dr);
    if (p.ult && p.ult.type === "peng") dmg *= p.ult.guard || 0.75;
    if (p.ult && p.ult.type === "bin") dmg *= p.ult.guard || 0.7;
    if (p.ult && p.ult.type === "jie") dmg *= p.ult.guard || 0.6;
    if (p.ult && p.ult.type === "zhu") dmg *= 0.2;
    if (p.charId === "bin" && p.ult && p.ult.type === "bin") fireHighlight(p, "bin");
    if (G.run.charId === "lai" && s.awake && p.overtimeStacks) {
      dmg *= 1 - Math.min(0.075, p.overtimeStacks * 0.005);
    }
    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      dmg -= absorbed;
      addDamageText(p.x, p.y - 26, "盾 -" + Math.round(absorbed), "#6fa8ff", 1);
      if (p.charId === "bin" && absorbed > 0) fireHighlight(p, "bin");
      if (p.shield <= 0) spawnBurst(p.x, p.y, "#6fa8ff", 10, 100, 2);
    }
    if (dmg <= 0) {
      p.invuln = 0.3;
      return;
    }
    p.hp -= dmg;
    p.flash = 0.16;
    G.damageTaken += dmg;
    G.run.damageTaken += dmg;
    p.invuln = 1.0;
    p.regenTick = 0;
    // shove the player out of the pile so contact damage does not chain-stun
    if (source && source.x != null) {
      const kx = p.x - source.x;
      const ky = p.y - source.y;
      const kd = Math.hypot(kx, ky) || 1;
      p.x = clamp(p.x + (kx / kd) * 26, 58, A.WORLD.w - 58);
      p.y = clamp(p.y + (ky / kd) * 26, 58, A.WORLD.h - 58);
      source.x -= (kx / kd) * 16;
      source.y -= (ky / kd) * 16;
      for (const e of G.enemies) {
        if (e === source || e.dead) continue;
        if (dist(e.x, e.y, p.x, p.y) < 70) {
          const d2 = dist(e.x, e.y, p.x, p.y) || 1;
          e.x += ((e.x - p.x) / d2) * 12;
          e.y += ((e.y - p.y) / d2) * 12;
        }
      }
    }
    G.cam.shake = Math.max(G.cam.shake, 5 + Math.min(8, dmg * 0.18));
    if (source && s.thorns > 0) {
      hurtEnemy(source, Math.max(2, amount * s.thorns), { color: "#ffcf5c" });
    }
    addDamageText(p.x + rand(-8, 8), p.y - 28, "-" + Math.round(dmg), "#ff5d73", 1.3);
    spawnBurst(p.x, p.y, "#ff5d73", 10, 120, 3);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("hurt");
    if (p.hp <= 0) onPlayerDeath(p);
  }

  function onPlayerDeath(p) {
    if (!p) p = G.player;
    // 柱哥觉醒：作者权限，每层一次改稿
    if (p.charId === "zhu" && p.stats && p.stats.awake && !p.authorUsed) {
      p.authorUsed = true;
      p.hp = p.maxHp * 0.5;
      p.invuln = 3;
      p.reviveFlash = 1.2;
      p.ult = null;
      p.carAngle = 0;
      p.ultCharge = 100;
      G.enemyBullets = [];
      G.cam.shake = 16;
      G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 1.1, max: 1.1, color: "#c8e0ff", r: 260 });
      spawnBurst(p.x, p.y - 10, "#c8e0ff", 34, 260, 5);
      toast("作者权限 · 这段重写", "gold");
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("awake");
      pushHud(true);
      return;
    }
    if (p.revives > 0) {
      p.revives--;
      p.hp = p.maxHp * 0.5;
      p.invuln = 3;
      p.reviveFlash = 1.2;
      G.cam.shake = 14;
      G.effects.push({ type: "ultRing", x: p.x, y: p.y, life: 0.9, max: 0.9, color: "#72d5ff", r: 220 });
      toast("一键回滚成功 · 回到上一次能跑的版本", "gold");
      if (G.coop.active) sendCoopEvent({ type: "revive", who: p.isGuest ? "guest" : "host" });
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("revive");
      pushHud(true);
      return;
    }
    if (G.coop.active) {
      const mate = G.players.find((q) => q && q !== p && !q.downed);
      if (mate) {
        p.downed = true;
        p.downTimer = 10;
        p.hp = 0;
        p.vx = 0;
        p.vy = 0;
        p.ult = null;
        p.dashTimer = 0;
        spawnBurst(p.x, p.y, "#ff9bbd", 20, 140, 3);
        toast(p.nickname + " 倒下了，10 秒后自动归位", "warn");
        if (G.coop.active) sendCoopEvent({ type: "down", who: p.isGuest ? "guest" : "host" });
        pushHud(true);
        return;
      }
    }
    p.hp = 0;
    G.state = "dead";
    G.cam.shake = 16;
    if (G.coop.active && G.coop.role === "host") sendCoopEvent({ type: "death" });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("death");
    emit("death", getResultData(true));
    pushHud(true);
  }

  function spawnGem(x, y, value, big) {
    G.gems.push({
      x: clamp(x, 50, A.WORLD.w - 50),
      y: clamp(y, 50, A.WORLD.h - 50),
      value: Math.max(1, value),
      big: !!big,
      life: 30,
      vx: rand(-40, 40),
      vy: rand(-70, -10),
      anim: rand(0, 6)
    });
    if (G.gems.length > 320) {
      const old = G.gems.shift();
      if (old) gainXp(old.value * 0.5);
    }
  }

  function spawnPickup(x, y, type) {
    G.pickups.push({
      x: clamp(x, 50, A.WORLD.w - 50),
      y: clamp(y, 50, A.WORLD.h - 50),
      type,
      life: 30,
      anim: rand(0, 6)
    });
  }

  function updateGems(dt) {
    for (let i = G.gems.length - 1; i >= 0; i--) {
      const g = G.gems[i];
      g.life -= dt;
      g.anim += dt * 3;
      let target = null;
      let d = Infinity;
      for (const pl of G.players) {
        if (!pl || pl.downed) continue;
        const dd = dist(g.x, g.y, pl.x, pl.y);
        if (dd < d) { d = dd; target = pl; }
      }
      if (!target) target = G.player;
      const pickupR = target.stats.pickup;
      if (d < pickupR) {
        const pull = 1 - d / pickupR;
        const ang = Math.atan2(target.y - g.y, target.x - g.x);
        g.x += Math.cos(ang) * (140 + 520 * pull) * dt;
        g.y += Math.sin(ang) * (140 + 520 * pull) * dt;
      } else {
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.vx *= 0.92;
        g.vy *= 0.92;
      }
      if (d < 22 || g.life <= 0 && d < pickupR * 1.4) {
        gainXp(g.value);
        G.particles.push({ type: "spark", x: g.x, y: g.y, vx: 0, vy: -30, life: 0.3, max: 0.3, color: g.big ? "#ffd166" : "#6fe6ff", s: 2 });
        G.gems.splice(i, 1);
        if (window.MOYU_AUDIO && Math.random() < 0.3) window.MOYU_AUDIO.sfx("gem");
      } else if (g.life <= 0) {
        G.gems.splice(i, 1);
      }
    }
  }

  function updatePickups(dt) {
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const it = G.pickups[i];
      it.life -= dt;
      it.anim += dt * 2;
      let target = null;
      let d = Infinity;
      for (const pl of G.players) {
        if (!pl || pl.downed) continue;
        const dd = dist(it.x, it.y, pl.x, pl.y);
        if (dd < d) { d = dd; target = pl; }
      }
      if (!target) target = G.player;
      if (d < (it.type === "coffee" ? 52 : 40) || it.life <= 0) {
        if (it.life > 0) {
          if (it.type === "coffee") {
            const heal = Math.round(target.maxHp * 0.22);
            target.hp = Math.min(target.maxHp, target.hp + heal);
            addDamageText(target.x, target.y - 34, "+" + heal, "#65ffb0", 1.1);
            toast("捡到一杯咖啡，回复 " + heal + " 点生命", "gold");
            if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("coffee");
          } else if (it.type === "minute") {
            target.hp = Math.min(target.maxHp, target.hp + 4);
            gainXp(4);
            addDamageText(target.x, target.y - 34, "复盘纪要 +4", "#ffd166", 1);
          }
        }
        G.pickups.splice(i, 1);
      }
    }
  }

  function gainXp(v) {
    if (!G.run) return;
    if (G.run.level >= MAX_LEVEL) {
      for (const pl of G.players) {
        if (pl && !pl.downed) pl.hp = Math.min(pl.maxHp, pl.hp + 0.35);
      }
      return;
    }
    let xpMult = 1;
    for (const pl of G.players) {
      if (pl && pl.stats) xpMult = Math.max(xpMult, pl.stats.xpMult || 1);
    }
    const add = v * xpMult * (1 + Math.min(50, G.combo) * 0.008);
    G.run.xp += add;
    let leveled = false;
    while (G.run.level < MAX_LEVEL && G.run.xp >= xpNeed(G.run.level)) {
      G.run.xp -= xpNeed(G.run.level);
      G.run.level++;
      G.pendingLevelUps++;
      leveled = true;
    }
    if (G.run.level >= MAX_LEVEL) {
      G.run.xp = 0;
    }
    if (leveled) {
      for (const pl of G.players) {
        if (!pl) continue;
        pl.hp = Math.min(pl.maxHp, pl.hp + pl.maxHp * 0.12 + (pl.stats.levelHeal || 0));
        pl.invuln = Math.max(pl.invuln, 1.2);
        G.effects.push({ type: "levelup", x: pl.x, y: pl.y, life: 0.8, max: 0.8, color: "#ffd166", r: 30 });
      }
      G.player.invuln = Math.max(G.player.invuln, 1.2);
      spawnBurst(G.player.x, G.player.y - 16, "#ffd166", 22, 200, 4);
      if (G.run.level >= D.AWAKEN_LEVEL && !G.run.awakened) awakenParty();
      if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("level");
      if (G.state === "playing") {
        G.state = "levelup";
        showNextLevelUp();
      }
    }
  }

  function awakenParty() {
    G.run.awakened = true;
    computeStats(true);
    const names = [];
    for (const pl of G.players) {
      if (!pl) continue;
      pl.awake = true;
      pl.invuln = Math.max(pl.invuln, 2.5);
      const aw = pl.char && pl.char.awakening;
      if (aw) names.push(pl.char.name + "「" + aw.name + "」");
      G.effects.push({ type: "ultRing", x: pl.x, y: pl.y, life: 1.1, max: 1.1, color: "#ffd166", r: 180 });
      spawnBurst(pl.x, pl.y - 10, "#ffd166", 30, 240, 5);
    }
    G.cam.shake = 14;
    G.pendingAwakening = {
      names,
      name: G.run.char.awakening ? G.run.char.awakening.name : "",
      desc: G.run.char.awakening ? G.run.char.awakening.desc : ""
    };
    toast("Lv.24 觉醒 · " + names.join(" / "), "gold");
    emit("awakening", {
      level: G.run.level,
      names,
      charId: G.run.charId,
      awakening: G.run.char.awakening || null
    });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("awake");
  }

  /* ============================================================
     升级三选一
     ============================================================ */

  function rollChoices() {
    const charIds = [...new Set(G.players.map((p) => p.charId))];
    const owned = G.run.cards;
    const eligible = D.CARDS.filter((c) => !c.gear && !c.weapon && (c.owner === "all" || charIds.includes(c.owner)) && (owned[c.id] || 0) < c.max);
    const result = [];
    const used = new Set();

    // 工位外设：每 5 级给一次选择；专属武器：Lv.24
    const gear = G.run.gear || {};
    const openGear = D.GEAR_CARDS.filter((c) => !gear[c.slot]);
    if (G.run.level % 5 === 0 && openGear.length) {
      const c = openGear[Math.floor(Math.random() * openGear.length)];
      result.push(c);
      used.add(c.id);
    }
    if (G.run.level >= D.AWAKEN_LEVEL && !G.run.weapon) {
      const c = D.WEAPON_CARDS.find((w) => w.owner === charIds[0]);
      if (c) {
        result.push(c);
        used.add(c.id);
      }
    }

    const weightedPick = (pool) => {
      let total = 0;
      for (const c of pool) total += (D.RARITY[c.rarity].weight || 30) * (c.owner !== "all" ? 1.35 : 1);
      let r = Math.random() * total;
      for (const c of pool) {
        r -= (D.RARITY[c.rarity].weight || 30) * (c.owner !== "all" ? 1.35 : 1);
        if (r <= 0) return c;
      }
      return pool[pool.length - 1];
    };

    // guarantee one signature card for each distinct role in the party
    for (const charId of charIds) {
      const pool = eligible.filter((c) => c.owner === charId && !used.has(c.id));
      if (!pool.length) continue;
      const c = weightedPick(pool);
      result.push(c);
      used.add(c.id);
      if (result.length >= 3) break;
    }
    const pool = eligible.filter((c) => !used.has(c.id));
    while (result.length < 3 && pool.length) {
      const c = weightedPick(pool.filter((p) => !used.has(p.id)));
      if (!c) break;
      result.push(c);
      used.add(c.id);
    }
    while (result.length < 3) {
      result.push(D.FALLBACK_CARD);
      break;
    }
    return result.map((card) => {
      const lvl = (owned[card.id] || 0) + 1;
      return {
        card,
        level: lvl,
        rarity: D.RARITY[card.rarity] || D.RARITY.common,
        ownerLabel: D.CARD_OWNER[card.owner],
        typeLabel: D.CARD_TYPE[card.type] || "通用摸鱼"
      };
    });
  }

  function showNextLevelUp() {
    G.choices = rollChoices();
    const awakening = G.pendingAwakening || null;
    G.pendingAwakening = null;
    emit("levelup", {
      level: G.run.level,
      max: MAX_LEVEL,
      awakening,
      choices: G.choices.map((c) => ({
        id: c.card.id,
        name: c.card.name,
        icon: c.card.icon,
        desc: c.card.desc,
        flavor: c.card.flavor,
        rarity: c.card.rarity,
        rarityLabel: c.rarity.label,
        rarityColor: c.rarity.color,
        owner: c.card.owner,
        ownerLabel: c.ownerLabel,
        typeLabel: c.typeLabel,
        level: c.level,
        max: c.card.max
      }))
    });
    if (G.coop.active && G.coop.role === "host") {
      sendCoopEvent({ type: "levelup", level: G.run.level, choices: G.choices.map((c) => c.card.name) });
    }
    pushHud(true);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("card");
  }

  function chooseCard(index) {
    if (G.state !== "levelup" || !G.choices[index]) return;
    const card = G.choices[index].card;
    if (!card) return;
    let pickLevel = 1;
    if (card.gear) {
      G.run.gear = G.run.gear || {};
      G.run.gear[card.slot] = card.id;
    } else if (card.weapon) {
      G.run.weapon = card.id;
    } else {
      const cur = G.run.cards[card.id] || 0;
      pickLevel = Math.min(card.max, cur + 1);
      G.run.cards[card.id] = pickLevel;
    }
    G.pendingLevelUps = Math.max(0, G.pendingLevelUps - 1);
    computeStats(true);
    for (const pl of G.players) {
      if (pl) pl.hp = Math.min(pl.maxHp, pl.hp + (pl.stats.levelHeal || 0));
    }
    spawnBurst(G.player.x, G.player.y - 10, "#ffd166", 18, 180, 3);
    toast((card.gear ? "装备：" : card.weapon ? "专属武器：" : "获得：") + card.name, "gold");
    emit("cardpicked", { id: card.id, name: card.name, level: pickLevel, max: card.max, gear: !!card.gear, weapon: !!card.weapon });
    pushHud(true);
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("pick");
    if (G.pendingLevelUps > 0) {
      G.state = "levelup";
      showNextLevelUp();
    } else {
      G.state = "playing";
      G.last = now();
      emit("levelupclose", {});
      if (G.coop.active && G.coop.role === "host") sendCoopEvent({ type: "levelupclose" });
      G.player.invuln = Math.max(G.player.invuln, 0.7);
    }
  }

  function rerollChoices() {
    if (G.state !== "levelup") return;
    G.choices = rollChoices();
    const awakening = G.pendingAwakening || null;
    G.pendingAwakening = null;
    emit("levelup", {
      level: G.run.level,
      max: MAX_LEVEL,
      awakening,
      choices: G.choices.map((c) => ({
        id: c.card.id,
        name: c.card.name,
        icon: c.card.icon,
        desc: c.card.desc,
        flavor: c.card.flavor,
        rarity: c.card.rarity,
        rarityLabel: c.rarity.label,
        rarityColor: c.rarity.color,
        owner: c.card.owner,
        ownerLabel: c.ownerLabel,
        typeLabel: c.typeLabel,
        level: c.level,
        max: c.card.max
      }))
    });
    if (G.coop.active && G.coop.role === "host") {
      sendCoopEvent({ type: "levelup", level: G.run.level, choices: G.choices.map((c) => c.card.name) });
    }
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("card");
  }

  /* ============================================================
     危险区域 / 陨石 / 会议
     ============================================================ */

  const HAZARD_STYLES = {
    meeting: {
      count: 3, r: 74, delay: 1.35, dmg: 16, interval: [7.5, 10],
      minDist: 60, maxDist: 210, color: "#ff6b78", icon: "会",
      label: "紧急会议", toast: "收到三张会议邀请 · 快离开红圈"
    },
    audit: {
      count: 4, r: 56, delay: 0.95, dmg: 13, interval: [6, 8],
      minDist: 40, maxDist: 190, color: "#ffd166", icon: "审",
      label: "合规审计", toast: "审计组开始抽查 · 保持移动"
    },
    restructure: {
      count: 2, r: 112, delay: 1.8, dmg: 26, interval: [8, 10.5],
      minDist: 0, maxDist: 160, color: "#b68cff", icon: "组",
      label: "组织架构调整", toast: "组织架构调整中 · 离开大圈"
    },
    budget: {
      count: 5, r: 64, delay: 1.15, dmg: 18, interval: [6, 8.2],
      minDist: 50, maxDist: 240, color: "#6fa8ff", icon: "薪",
      label: "预算冻结", toast: "预算冻结通知已下发 · 别被砸中"
    }
  };

  function castMeteor() {
    const p = G.player;
    const lvl = p.stats.meteorLvl;
    const target = densestCluster(p.x, p.y, 100, 520) || nearestEnemy(p.x, p.y, 520);
    if (!target) return;
    G.hazards.push({
      type: "meteor",
      x: target.x,
      y: target.y,
      r: (66 + lvl * 9) * p.stats.area,
      delay: 0.85,
      t: 0,
      dmg: 28 + lvl * 22,
      color: "#ffcf5c",
      source: "player",
      label: "空降领导"
    });
    toast("空降领导正在降落", "warn");
  }

  function updateHazards(dt) {
    for (let i = G.hazards.length - 1; i >= 0; i--) {
      const h = G.hazards[i];
      if (h.done) continue;
      h.t += dt;
      if (h.t >= h.delay) {
        h.done = true;
        if (h.source === "player") {
          for (const e of G.enemies) {
            if (!e.dead && dist(e.x, e.y, h.x, h.y) < h.r + e.r * 0.5) {
              hurtEnemy(e, h.dmg, { color: h.color });
            }
          }
          G.effects.push({ type: "smallBoom", x: h.x, y: h.y, life: 0.45, max: 0.45, color: h.color, r: h.r });
          G.effects.push({ type: "ultRing", x: h.x, y: h.y, life: 0.4, max: 0.4, color: h.color, r: h.r });
          spawnBurst(h.x, h.y, h.color, 18, 180, 4);
          G.cam.shake = Math.max(G.cam.shake, 7);
          if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("boom");
        } else if (h.type === "wipe") {
          for (const pl of G.players) {
            if (!pl || pl.downed) continue;
            let safe = false;
            for (const z of h.safe || []) {
              if (dist(pl.x, pl.y, z.x, z.y) < z.r) {
                safe = true;
                break;
              }
            }
            if (!safe) hurtPlayer(h.dmg, null, pl);
          }
          G.effects.push({ type: "ultRing", x: h.x, y: h.y, life: 0.7, max: 0.7, color: h.color, r: 500 });
          G.cam.shake = Math.max(G.cam.shake, 12);
          if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("boom");
        } else {
          for (const pl of G.players) {
            if (pl && !pl.downed && dist(pl.x, pl.y, h.x, h.y) < h.r + pl.r) hurtPlayer(h.dmg, null, pl);
          }
          G.effects.push({ type: "smallBoom", x: h.x, y: h.y, life: 0.4, max: 0.4, color: h.color, r: h.r });
          spawnBurst(h.x, h.y, h.color, 14, 160, 4);
          G.cam.shake = Math.max(G.cam.shake, 6);
          if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("boom");
        }
        G.hazards.splice(i, 1);
      }
    }

    // 各楼层部门减益：会议邀请 / 审计 / 架构调整 / 预算冻结
    const hazardCfg = G.floor && G.floor.hazard ? HAZARD_STYLES[G.floor.hazard] : null;
    if (hazardCfg) {
      G.hazardTimer -= dt;
      if (G.hazardTimer <= 0) {
        G.hazardTimer = rand(hazardCfg.interval[0], hazardCfg.interval[1]);
        const p0 = G.player;
        for (let i = 0; i < hazardCfg.count; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = rand(hazardCfg.minDist, hazardCfg.maxDist);
          const x = clamp(p0.x + Math.cos(a) * d, 100, A.WORLD.w - 100);
          const y = clamp(p0.y + Math.sin(a) * d, 100, A.WORLD.h - 100);
          G.hazards.push({
            type: "meeting",
            x,
            y,
            r: hazardCfg.r,
            delay: hazardCfg.delay,
            t: 0,
            dmg: hazardCfg.dmg * G.floor.dmgMul,
            color: hazardCfg.color,
            source: "enemy",
            label: hazardCfg.label,
            icon: hazardCfg.icon
          });
        }
        toast(hazardCfg.toast, "warn");
      }
    }
  }

  /* ============================================================
     连击 / 粒子 / 飘字
     ============================================================ */

  function updateCombo(dt) {
    if (G.combo <= 0) return;
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) {
      if (G.combo >= 10) emit("comboend", { combo: G.combo });
      G.combo = 0;
      G.comboTimer = 0;
    }
  }

  function spawnBurst(x, y, color, count, speed, size) {
    if (G.particles.length > 620) count = Math.min(count, 4);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rand(speed * 0.2, speed);
      G.particles.push({
        type: "spark",
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp + rand(-40, 20),
        g: 180,
        life: rand(0.25, 0.65),
        max: 0.65,
        color,
        s: size || 2
      });
    }
  }

  function addDamageText(x, y, text, color, scale) {
    if (G.texts.length > 90) G.texts.shift();
    G.texts.push({
      x,
      y,
      text: String(text),
      color: color || "#f8efd8",
      scale: scale || 1,
      life: 0.75,
      max: 0.75,
      vy: -45
    });
  }

  function updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const p = G.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        G.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
      p.vx *= 0.985;
      if (p.rot != null) p.rot += p.spin * dt;
    }
  }

  function updateTexts(dt) {
    for (let i = G.texts.length - 1; i >= 0; i--) {
      const t = G.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= 0.95;
      if (t.life <= 0) G.texts.splice(i, 1);
    }
  }

  /* ============================================================
     楼层结束
     ============================================================ */

  function getResultData(isDeath) {
    if (!G.run) return {};
    return {
      death: !!isDeath,
      floor: G.floor ? G.floor.id : 1,
      floorCode: G.floor ? G.floor.code : "1F",
      floorName: G.floor ? G.floor.name : "",
      isFinal: !!(G.floor && G.floor.id === D.FLOORS.length),
      nickname: G.run.nickname,
      charId: G.run.charId,
      charName: G.run.char.name,
      role: G.run.char.role,
      level: G.run.level,
      maxLevel: MAX_LEVEL,
      kills: Math.min(G.target, G.floorKills),
      target: G.target,
      totalKills: G.run.totalKills,
      time: G.floorTime,
      totalTime: G.run.runTime,
      maxCombo: G.maxCombo,
      damageDealt: Math.round(G.run.damageDealt),
      damageTaken: Math.round(G.run.damageTaken),
      revives: G.player.revives,
      stars: starsFor(G.floorTime, G.target),
      cards: Object.assign({}, G.run.cards),
      line: G.floor ? (D.FLOOR_QUOTES[G.floor.id] || [G.floor.resultLine])[0] : ""
    };
  }

  function completeFloor() {
    if (G.state !== "playing") return;
    G.state = "result";
    G.player.invuln = 3;
    G.projectiles = [];
    G.enemyBullets = [];
    G.hazards = [];
    const data = getResultData(false);
    const floorId = G.floor.id;
    const oldStars = G.profile.stars[floorId] || 0;
    G.profile.stars[floorId] = Math.max(oldStars, data.stars);
    if (!G.profile.bestTime[floorId] || data.time < G.profile.bestTime[floorId]) {
      G.profile.bestTime[floorId] = data.time;
    }
    G.profile.totalKills = (G.profile.totalKills || 0) + G.floorKills;
    if (G.floor.id === D.FLOORS.length) {
      G.profile.clears = (G.profile.clears || 0) + 1;
    }
    saveProfile();
    data.unlockedNext = floorId < D.FLOORS.length;
    data.nextFloorName = floorId < D.FLOORS.length ? D.FLOORS[floorId].name : "";
    data.hasRunSave = true;

    // fireworks
    for (let i = 0; i < 8; i++) {
      const x = G.player.x + rand(-300, 300);
      const y = G.player.y + rand(-220, 120);
      spawnBurst(x, y, pick(["#ffd166", "#ff6b78", "#48e0c8", "#b89cff"]), 24, 260, 3);
    }
    G.cam.shake = 6;
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("clear");

    if (G.floor.id === D.FLOORS.length) {
      G.profile.allClear = true;
      saveProfile();
      writeRunSave(null);
      G.state = "victory";
      const vdata = Object.assign(data, { line: pick(D.VICTORY_LINES) });
      if (G.coop.active && G.coop.role === "host") sendCoopEvent({ type: "victory", data: vdata });
      emit("victory", vdata);
    } else {
      // checkpoint for "save & quit" from the result screen
      const nc = snapshotRun();
      nc.floor = G.floor.id + 1;
      nc.hp = Math.min(G.player.maxHp, Math.round(G.player.hp + G.player.maxHp * 0.25));
      nc.ultCharge = Math.min(100, Math.round(G.player.ultCharge + 25));
      G.nextCheckpoint = nc;
      if (G.coop.active && G.coop.role === "host") sendCoopEvent({ type: "result", data });
      emit("floorclear", data);
    }
    pushHud(true);
  }

  function deathRetry() {
    if (!G.run || !G.checkpoint) {
      showTitle();
      return;
    }
    startFloor(G.run.floorIndex, "restore");
  }

  /* ============================================================
     暂停 / 继续 / 退出
     ============================================================ */

  function pause() {
    if (G.state !== "playing") return;
    G.pausedFrom = "playing";
    G.state = "paused";
    G.keys = Object.create(null);
    emit("pause", getPauseData());
    if (G.coop.active && G.coop.role === "host") sendCoopEvent({ type: "pause" });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("pause");
  }

  function resume() {
    if (G.state !== "paused") return;
    G.state = "playing";
    G.last = now();
    G.player.invuln = Math.max(G.player.invuln, 0.6);
    emit("resume", {});
    if (G.coop.active && G.coop.role === "host") sendCoopEvent({ type: "resume" });
    if (window.MOYU_AUDIO) window.MOYU_AUDIO.sfx("resume");
  }

  function getPauseData() {
    return {
      run: getRunSummary(),
      floor: G.floor,
      time: G.floorTime,
      kills: G.floorKills,
      target: G.target,
      level: G.run.level,
      hp: Math.round(G.player.hp),
      maxHp: Math.round(G.player.maxHp),
      totalKills: G.run.totalKills,
      damage: Math.round(G.run.damageDealt),
      build: getBuildList(),
      settings: G.settings
    };
  }

  function getBuildList() {
    if (!G.run) return [];
    const list = Object.keys(G.run.cards)
      .map((id) => {
        const c = getCard(id);
        if (!c) return null;
        return {
          id,
          name: c.name,
          icon: c.icon,
          level: G.run.cards[id],
          max: c.max,
          rarity: c.rarity,
          owner: c.owner
        };
      })
      .filter(Boolean);
    const gear = G.run.gear || {};
    for (const slot of ["keyboard", "mouse", "headset"]) {
      const c = gear[slot] ? getCard(gear[slot]) : null;
      if (c && c.gear) list.push({ id: c.id, name: c.name, icon: c.icon, level: 1, max: 1, rarity: c.rarity, owner: c.owner, gear: true });
    }
    if (G.run.weapon) {
      const c = getCard(G.run.weapon);
      if (c && c.weapon) list.push({ id: c.id, name: c.name, icon: c.icon, level: 1, max: 1, rarity: c.rarity, owner: c.owner, weapon: true });
    }
    return list.sort((a, b) => b.level - a.level);
  }

  /* ============================================================
     相机
     ============================================================ */

  function viewSize() {
    return { w: G.vw / G.scale, h: G.vh / G.scale };
  }

  function clampCamera(instant) {
    if (!G.player) return;
    const v = viewSize();
    let cx = G.player.x;
    let cy = G.player.y;
    if (G.coop.active && G.players.length > 1) {
      let sx = 0, sy = 0, n = 0;
      for (const p of G.players) {
        if (!p) continue;
        sx += p.x;
        sy += p.y;
        n++;
      }
      if (n) {
        cx = sx / n;
        cy = sy / n;
      }
    }
    let tx = cx - v.w / 2;
    let ty = cy - v.h / 2;
    if (v.w >= A.WORLD.w) tx = (A.WORLD.w - v.w) / 2;
    else tx = clamp(tx, 0, A.WORLD.w - v.w);
    if (v.h >= A.WORLD.h) ty = (A.WORLD.h - v.h) / 2;
    else ty = clamp(ty, 0, A.WORLD.h - v.h);
    if (instant) {
      G.cam.x = tx;
      G.cam.y = ty;
    } else {
      G.cam.x = lerp(G.cam.x, tx, 0.12);
      G.cam.y = lerp(G.cam.y, ty, 0.12);
    }
  }

  /* ============================================================
     渲染
     ============================================================ */

  function render() {
    const ctx = G.ctx;
    const dpr = G.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (G.state === "title") {
      renderTitle(ctx);
      return;
    }
    if (G.state === "select") {
      renderSelect(ctx);
      return;
    }
    if (!G.player || !G.floor) {
      ctx.fillStyle = "#090b14";
      ctx.fillRect(0, 0, G.vw, G.vh);
      return;
    }
    renderWorld(ctx);
  }

  function renderTitle(ctx) {
    const bg = A.buildTitleBackground();
    const s = Math.max(G.vw / bg.w, G.vh / bg.h);
    const dw = bg.w * s;
    const dh = bg.h * s;
    ctx.drawImage(bg.canvas, (G.vw - dw) / 2, (G.vh - dh) / 2, dw, dh);

    // darken left for copy
    const grad = ctx.createLinearGradient(0, 0, G.vw * 0.62, 0);
    grad.addColorStop(0, "rgba(5,7,14,.85)");
    grad.addColorStop(0.62, "rgba(5,7,14,.28)");
    grad.addColorStop(1, "rgba(5,7,14,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, G.vw, G.vh);

    const base = Math.max(2.6, Math.min(5.2, G.vh / 900 * 4.8));
    const groundY = G.vh * 0.77;
    let chars = G.vw > 1400 ? [
      { id: "yi", x: G.vw * 0.47, flip: 1, phase: 0, scale: base * 0.59 },
      { id: "rui", x: G.vw * 0.5312, flip: -1, phase: 1.4, scale: base * 0.57 },
      { id: "ji", x: G.vw * 0.5925, flip: 1, phase: 2.5, scale: base * 0.58 },
      { id: "peng", x: G.vw * 0.6537, flip: -1, phase: 3.6, scale: base * 0.59 },
      { id: "bin", x: G.vw * 0.715, flip: 1, phase: 4.7, scale: base * 0.58 },
      { id: "tian", x: G.vw * 0.7762, flip: -1, phase: 5.8, scale: base * 0.58 },
      { id: "jie", x: G.vw * 0.8375, flip: 1, phase: 6.9, scale: base * 0.58 },
      { id: "lai", x: G.vw * 0.8987, flip: -1, phase: 8.0, scale: base * 0.58 },
      { id: "zhu", x: G.vw * 0.96, flip: 1, phase: 9.1, scale: base * 0.58 }
    ] : G.vw > 1180 ? [
      { id: "yi", x: G.vw * 0.49, flip: 1, phase: 0, scale: base * 0.86 },
      { id: "rui", x: G.vw * 0.578, flip: -1, phase: 1.4, scale: base * 0.82 },
      { id: "ji", x: G.vw * 0.666, flip: 1, phase: 2.5, scale: base * 0.84 },
      { id: "peng", x: G.vw * 0.754, flip: -1, phase: 3.6, scale: base * 0.86 },
      { id: "bin", x: G.vw * 0.842, flip: 1, phase: 4.7, scale: base * 0.84 },
      { id: "tian", x: G.vw * 0.93, flip: -1, phase: 5.8, scale: base * 0.84 }
    ] : G.vw > 920 ? [
      { id: "yi", x: G.vw * 0.58, flip: 1, phase: 0, scale: base * 1.06 },
      { id: "rui", x: G.vw * 0.69, flip: -1, phase: 1.4, scale: base },
      { id: "ji", x: G.vw * 0.80, flip: 1, phase: 2.5, scale: base * 1.02 },
      { id: "peng", x: G.vw * 0.90, flip: -1, phase: 3.6, scale: base * 1.04 }
    ] : [];
    if (!G.profile || !G.profile.secretZhu) chars = chars.filter((c) => c.id !== "zhu");
    for (const c of chars) {
      const bob = Math.sin(G.time * 1.8 + c.phase) * 4;
      drawTitleChar(ctx, c, groundY + bob, c.scale);
    }

    // floating papers
    for (let i = 0; i < 14; i++) {
      const ph = (G.time * 0.03 + i * 0.137) % 1;
      const x = G.vw * 0.58 + ((i * 97) % (G.vw * 0.4)) + Math.sin(G.time * 0.5 + i) * 18;
      const y = G.vh * 0.2 + ph * G.vh * 0.62;
      if (y > groundY - 40) continue;
      ctx.save();
      ctx.globalAlpha = 0.35 + Math.sin(ph * Math.PI) * 0.45;
      A.drawPaper(ctx, x, y, Math.sin(G.time + i) * 0.7, 0.8, i % 3 === 0 ? "#ffd166" : "#c74a58");
      ctx.restore();
    }
    ctx.fillStyle = "rgba(0,0,0,.22)";
    ctx.fillRect(0, G.vh * 0.8, G.vw, G.vh * 0.2);
  }

  function drawTitleChar(ctx, c, groundY, scale) {
    const sprite = A.sprite(c.id, Math.floor(G.time * 2 + c.phase) % 3);
    const w = sprite.width * scale;
    const h = sprite.height * scale;
    ctx.save();
    ctx.translate(c.x, groundY);
    // glow
    const grad = ctx.createRadialGradient(0, 10, 4, 0, 10, w * 0.9);
    grad.addColorStop(0, "rgba(255,209,102,.18)");
    grad.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(-w, -h * 0.8, w * 2, h * 1.2);
    // shadow
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.beginPath();
    ctx.ellipse(0, 4, w * 0.32, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(c.flip, 1);
    ctx.drawImage(sprite, -w / 2, -h + 4, w, h);
    ctx.restore();
    // name plaque
    const color = D.CHARS[c.id].color;
    ctx.save();
    ctx.font = '12px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(8,9,16,.82)";
    ctx.fillRect(c.x - 34, groundY + 14, 68, 21);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(c.x - 34.5, groundY + 13.5, 69, 22);
    ctx.fillStyle = color;
    ctx.fillText(D.CHARS[c.id].name, c.x, groundY + 29);
    ctx.restore();
  }

  function renderSelect(ctx) {
    const bg = A.buildTitleBackground();
    const s = Math.max(G.vw / bg.w, G.vh / bg.h);
    const dw = bg.w * s;
    const dh = bg.h * s;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.drawImage(bg.canvas, (G.vw - dw) / 2 - 40, (G.vh - dh) / 2, dw, dh);
    ctx.restore();
    ctx.fillStyle = "rgba(7,9,17,.82)";
    ctx.fillRect(0, 0, G.vw, G.vh);
    // floating sparks
    for (let i = 0; i < 24; i++) {
      const ph = (G.time * 0.02 + i * 0.07) % 1;
      const x = (i * 173) % G.vw;
      const y = G.vh - ph * G.vh;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.3;
      A.R(ctx, x, y, 2, 2, i % 3 ? "#48e0c8" : "#ffd166");
    }
    ctx.globalAlpha = 1;
  }

  function renderWorld(ctx) {
    clampCamera(false);
    const v = viewSize();
    const shake = G.settings.shake ? G.cam.shake : 0;
    const sx = shake > 0 ? rand(-shake, shake) : 0;
    const sy = shake > 0 ? rand(-shake, shake) : 0;
    G.cam.shake *= 0.88;
    if (G.cam.shake < 0.2) G.cam.shake = 0;

    ctx.save();
    ctx.scale(G.scale, G.scale);
    ctx.translate(-G.cam.x + sx, -G.cam.y + sy);

    // background crop
    const sx0 = Math.max(0, Math.floor(G.cam.x - 20));
    const sy0 = Math.max(0, Math.floor(G.cam.y - 20));
    const sw = Math.min(A.WORLD.w - sx0, Math.ceil(v.w + 40));
    const sh = Math.min(A.WORLD.h - sy0, Math.ceil(v.h + 40));
    if (sw > 0 && sh > 0) ctx.drawImage(G.bg.canvas, sx0, sy0, sw, sh, sx0, sy0, sw, sh);

    // ambient dust
    ctx.save();
    ctx.globalAlpha = 0.35;
    for (const a of G.ambient) {
      const x = ((a.x * A.WORLD.w + G.time * 8 * a.v) % A.WORLD.w);
      const y = (a.y * A.WORLD.h + Math.sin(G.time * 0.6 + a.p) * 18) % A.WORLD.h;
      if (x > G.cam.x - 30 && x < G.cam.x + v.w + 30 && y > G.cam.y - 30 && y < G.cam.y + v.h + 30) {
        ctx.fillStyle = "rgba(255,241,184,.22)";
        ctx.fillRect(x, y, a.s, a.s);
      }
    }
    ctx.restore();

    // floor effects that belong under the actors
    for (const pl of G.players) {
      if (pl && pl.ult && pl.ult.type === "ji" && !pl.ult.done) drawJiZone(ctx, pl.ult);
    }

    drawGems(ctx);
    drawPickups(ctx);
    drawHazards(ctx);
    drawEffects(ctx);
    drawTurrets(ctx);
    drawInterns(ctx);
    drawArchLinks(ctx);
    drawEnemies(ctx);
    drawPlayers(ctx);
    drawOrbitNodes(ctx);
    drawProjectiles(ctx);
    drawEnemyBullets(ctx);
    drawUlt(ctx);
    drawParticles(ctx);
    drawTexts(ctx);

    // soft darkness at edges of world
    ctx.restore();
    drawHighlightBanner(ctx);

    // screen space: damage vignette / low hp
    if (G.player.hp / G.player.maxHp < 0.3) {
      const pulse = 0.12 + Math.sin(G.time * 6) * 0.05;
      const g = ctx.createRadialGradient(G.vw / 2, G.vh / 2, G.vh * 0.28, G.vw / 2, G.vh / 2, G.vh * 0.75);
      g.addColorStop(0, "rgba(180,20,40,0)");
      g.addColorStop(1, `rgba(180,20,40,${pulse})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, G.vw, G.vh);
    }
  }

  function drawShadow(ctx, x, y, w, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.32 : alpha;
    ctx.fillStyle = "#04050a";
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tintCache = new Map();
  function tintedSprite(src, color) {
    const key = src.__id || (src.__id = Math.random().toString(36).slice(2));
    const ck = key + color;
    if (tintCache.has(ck)) return tintCache.get(ck);
    const c = A.make(src.width, src.height);
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = "source-in";
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    tintCache.set(ck, c);
    return c;
  }

  function drawPlayers(ctx) {
    for (const pl of G.players.slice().sort((a, b) => (a.isGuest ? 0 : 1) - (b.isGuest ? 0 : 1))) {
      if (!pl) continue;
      withPlayer(pl, () => drawPlayer(ctx));
    }
  }

  function drawPlayer(ctx) {
    const p = G.player;
    if (!p) return;
    const s = p.stats;
    const scale = 2.2;
    const bob = p.moving ? Math.sin(p.anim * 2) * 1.5 : Math.sin(p.anim) * 0.8;
    const frame = p.moving ? (Math.floor(p.anim * 2) % 3) : 0;
    drawShadow(ctx, p.x, p.y + 27, 22, 0.36);
    if (p.ult && p.ult.type === "zhu") return;

    // aura
    if (p.ult) {
      const col = p.ult.type === "yi" ? "#ffd166" : p.ult.type === "rui" ? "#72d5ff" : p.ult.type === "peng" ? "#ffb35c" : p.ult.type === "bin" ? "#ff9bbd" : p.ult.type === "tian" ? "#b388ff" : p.ult.type === "jie" ? "#57e3a5" : p.ult.type === "lai" ? "#ff6b4a" : "#b89cff";
      ctx.save();
      ctx.globalAlpha = 0.16 + Math.sin(G.time * 8) * 0.05;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 16, 44, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (p.shield > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(111,168,255,.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 32, 44, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const sprite = A.sprite(G.run.charId, frame);
    const w = sprite.width * scale;
    const h = sprite.height * scale;

    // locator ring + soft outline keep the player readable inside a crowd
    ctx.save();
    ctx.globalAlpha = 0.42 + Math.sin(G.time * 3) * 0.08;
    ctx.strokeStyle = "#7ee0d5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 25, 22, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = "#7ee0d5";
    ctx.beginPath();
    ctx.moveTo(p.x - 4, p.y - h + 8);
    ctx.lineTo(p.x + 4, p.y - h + 8);
    ctx.lineTo(p.x, p.y - h + 13);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(p.x, p.y + bob);
    if (p.downed) ctx.globalAlpha *= 0.35;
    if (p.invuln > 0 && Math.floor(G.time * 20) % 2 === 0 && p.flash <= 0) ctx.globalAlpha = 0.55;
    ctx.scale(p.facing, 1);
    // outline pass
    if (tintedSprite) {
      const tint = tintedSprite(sprite, "#f8efd8");
      ctx.save();
      ctx.globalAlpha *= 0.7;
      ctx.drawImage(tint, -w / 2 - 3, -h + 9, w, h);
      ctx.drawImage(tint, -w / 2 + 3, -h + 15, w, h);
      ctx.restore();
    }
    ctx.drawImage(sprite, -w / 2, -h + 12, w, h);
    if (p.flash > 0) {
      ctx.globalAlpha = 0.45;
      ctx.drawImage(tintedSprite(sprite, "#ff5d73"), -w / 2, -h + 12, w, h);
    }
    ctx.restore();

    // level/health tiny marker? no
    if (p.reviveFlash > 0) {
      ctx.save();
      ctx.globalAlpha = p.reviveFlash / 1.2;
      ctx.strokeStyle = "#72d5ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 44 + (1.2 - p.reviveFlash) * 80, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawArchLinks(ctx) {
    const nodes = G.enemies.filter((e) => !e.dead && e.archTimer > 0);
    if (nodes.length < 2) return;
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = "#9fb8d8";
    ctx.lineWidth = 1;
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        if (dist(a.x, a.y, b.x, b.y) <= (a.archRange || 300)) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawOrbitNodes(ctx) {
    for (const p of G.players) {
      if (!p || p.charId !== "zhu" || !p.orbitNodes || !p.orbitNodes.length) continue;
      const count = p.orbitNodes.length;
      const pts = [];
      for (let i = 0; i < count; i++) {
        const n = p.orbitNodes[i];
        const pos = orbitNodePos(p, i, count);
        pts.push({ n, pos });
      }
      ctx.save();
      // 环线
      ctx.globalAlpha = 0.18;
      ctx.strokeStyle = "#9fb8d8";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const a = pts[i].pos;
        const b = pts[(i + 1) % count].pos;
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      for (const it of pts) {
        if (!it.n.alive) continue;
        const { x, y } = it.pos;
        const glow = 0.35 + (it.n.flash > 0 ? 0.4 : 0) + Math.sin(G.time * 4 + x) * 0.1;
        ctx.globalAlpha = 0.16 + glow * 0.15;
        ctx.fillStyle = "#9fb8d8";
        ctx.beginPath();
        ctx.arc(x, y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = "#c8e0ff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2 + G.time * 0.8;
          const px = x + Math.cos(a) * 6;
          const py = y + Math.sin(a) * 6;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#6fa8ff";
        ctx.fillRect(x - 2, y - 2, 4, 4);
      }
      ctx.restore();
    }
  }

  function drawEnemies(ctx) {
    // draw the rank-and-file first, then elites, then the boss, so the big threats stay visible
    const ordered = G.enemies.slice().sort((a, b) => {
      const ra = a.boss ? 2 : a.elite ? 1 : 0;
      const rb = b.boss ? 2 : b.elite ? 1 : 0;
      return ra - rb;
    });
    for (const e of ordered) {
      if (e.dead) continue;
      const sprite = A.enemy(e.art, Math.floor(e.anim) % 3);
      const scale = e.boss ? 1.9 : e.elite ? 1.5 : 2;
      const w = sprite.width * scale;
      const h = sprite.height * scale;
      const bob = e.boss ? Math.sin(G.time * 2) * 3 : Math.sin(e.anim * 2) * 1.2;
      drawShadow(ctx, e.x, e.y + h * 0.32, w * 0.3, e.boss ? 0.5 : 0.26);
      if (e.boss) {
        ctx.save();
        ctx.globalAlpha = 0.2 + Math.sin(G.time * 4) * 0.05;
        ctx.fillStyle = "#ff5d73";
        ctx.beginPath();
        ctx.arc(e.x, e.y, 74, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(e.x, e.y + bob);
      if (e.spawn > 0) {
        ctx.globalAlpha = 1 - e.spawn / 0.45;
        ctx.scale(0.7 + (1 - e.spawn / 0.45) * 0.3, 0.7 + (1 - e.spawn / 0.45) * 0.3);
      }
      if (e.phase) ctx.globalAlpha *= 0.72 + Math.sin(G.time * 3 + e.anim) * 0.2;
      ctx.drawImage(sprite, -w / 2, -h * 0.62, w, h);
      if (e.flash > 0) {
        ctx.globalAlpha = 0.85;
        ctx.drawImage(tintedSprite(sprite, "#ffffff"), -w / 2, -h * 0.62, w, h);
      }
      ctx.restore();

      // 督办标记：被彭总点名过的怪物，受到伤害提高
      if (e.markTimer > 0 || e.mark) {
        ctx.save();
        ctx.translate(e.x, e.y - h * 0.62 - 9 + Math.sin(G.time * 6 + e.anim) * 1.5);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#0b0c14";
        ctx.fillRect(-10, -7, 20, 11);
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(-9, -6, 18, 9);
        ctx.fillStyle = "#3a2a12";
        ctx.font = '7px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText("SK", 0, 1);
        ctx.restore();
      }

      // 上火：辣条灼烧
      if (e.burnTimer > 0 || e.burn) {
        ctx.save();
        const fx = e.x + Math.sin(G.time * 12 + e.anim) * 3;
        const fy = e.y - h * 0.62 - 3;
        ctx.globalAlpha = 0.7 + Math.sin(G.time * 14) * 0.2;
        A.R(ctx, fx - 2, fy - 5, 4, 5, "#ff6b4a");
        A.R(ctx, fx - 1, fy - 8, 3, 4, "#ffcf5c");
        ctx.restore();
      }

      // 架构节点标记
      if (e.archTimer > 0 || e.arch) {
        ctx.save();
        ctx.translate(e.x, e.y - h * 0.62 - 14 + Math.sin(G.time * 4 + e.anim) * 1.2);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = "#9fb8d8";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = Math.cos(a) * 5;
          const py = Math.sin(a) * 5;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = "#6fa8ff";
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }

      // 用户画像：叠满 3 层触发精准推送
      if (e.profile > 0 || e.profileCount) {
        const n = e.profile || e.profileCount || 0;
        ctx.save();
        ctx.translate(e.x, e.y - h * 0.62 - 22 + Math.sin(G.time * 5 + e.anim) * 1.2);
        for (let i = 0; i < 3; i++) {
          ctx.globalAlpha = i < n ? 1 : 0.3;
          ctx.fillStyle = i < n ? "#b388ff" : "#3a2a52";
          ctx.fillRect(-10 + i * 7, -3, 5, 5);
          if (i < n) {
            ctx.fillStyle = "#e0d0ff";
            ctx.fillRect(-9 + i * 7, -2, 3, 1);
          }
        }
        ctx.restore();
      }

      // elite hp
      if (e.elite && !e.boss) {
        const pct = clamp(e.hp / e.maxHp, 0, 1);
        const bw = 48;
        ctx.fillStyle = "rgba(5,6,12,.8)";
        ctx.fillRect(e.x - bw / 2, e.y - h * 0.62 - 14, bw, 4);
        ctx.fillStyle = "#ff6b78";
        ctx.fillRect(e.x - bw / 2 + 1, e.y - h * 0.62 - 13, (bw - 2) * pct, 2);
        if (e.name) {
          ctx.save();
          ctx.font = '8px "Ark Pixel", monospace';
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffd7d9";
          ctx.fillText(e.name, e.x, e.y - h * 0.62 - 18);
          ctx.restore();
        }
      }
    }
  }

  function drawTurrets(ctx) {
    for (const t of G.turrets) {
      const bob = t.born > 0 ? (1 - t.born / 0.2) * 0 : 0;
      drawShadow(ctx, t.x, t.y + 10, 14, 0.3);
      ctx.save();
      ctx.translate(t.x, t.y + bob);
      // base
      A.R(ctx, -11, -2, 22, 12, "#0b0c14");
      A.R(ctx, -9, -1, 18, 8, "#3b3352");
      A.R(ctx, -9, -1, 18, 2, "#5d4d7d");
      // screen/laptop
      A.R(ctx, -8, -12, 16, 11, "#0b0c14");
      A.R(ctx, -7, -11, 14, 8, "#20283c");
      A.R(ctx, -6, -10, 11, 1, "#b89cff");
      A.R(ctx, -6, -8, 7, 1, "#78f0dd");
      // gun
      ctx.save();
      ctx.rotate(t.angle);
      A.R(ctx, 4, -3, 12, 3, "#1a1824");
      A.R(ctx, 5, -2, 10, 1, "#aab4c2");
      if (t.flash > 0) {
        A.R(ctx, 16, -4, 4, 4, "#ffd166");
        A.R(ctx, 18, -2, 3, 2, "#fff1b8");
      }
      ctx.restore();
      // legs
      A.R(ctx, -8, 10, 3, 4, "#20202c");
      A.R(ctx, 5, 10, 3, 4, "#20202c");
      // life bar
      const pct = clamp(t.life / t.maxLife, 0, 1);
      ctx.fillStyle = "rgba(5,6,12,.8)";
      ctx.fillRect(-10, 16, 20, 2);
      ctx.fillStyle = pct < 0.25 ? "#ff6b78" : "#b89cff";
      ctx.fillRect(-10, 16, 20 * pct, 2);
      ctx.restore();
    }
  }

  function drawInterns(ctx) {
    for (const it of G.interns) {
      if (it.x == null) continue;
      drawShadow(ctx, it.x, it.y + 14, 9, 0.25);
      ctx.save();
      ctx.translate(it.x, it.y);
      // tiny intern
      A.R(ctx, -5, -9, 10, 9, "#0b0c14");
      A.R(ctx, -4, -8, 8, 7, "#f1d4b4");
      A.R(ctx, -4, -10, 8, 4, "#3a2b28");
      A.R(ctx, -3, -4, 6, 1, "#8a5b5e");
      A.R(ctx, -6, 0, 12, 10, "#0b0c14");
      A.R(ctx, -5, 1, 10, 8, "#3d7c8b");
      A.R(ctx, -3, 2, 6, 1, "#d7f3ec");
      A.R(ctx, -6, 10, 4, 4, "#1a1b26");
      A.R(ctx, 2, 10, 4, 4, "#1a1b26");
      if (it.flash > 0) A.R(ctx, 7, 0, 3, 3, "#78f0dd");
      ctx.restore();
    }
  }

  function drawProjectiles(ctx) {
    for (const pr of G.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === "paper") {
        ctx.rotate(pr.angle * 0.3 + Math.sin(pr.angle) * 0.2);
        A.R(ctx, -8, -5, 16, 10, "#f8efd8");
        A.R(ctx, -8, -5, 16, 2, "#48b8d0");
        A.R(ctx, -5, -1, 9, 1, "#9d947f");
        A.R(ctx, -5, 2, 7, 1, "#9d947f");
        A.R(ctx, 2, -2, 2, 1, "#48b8d0");
        ctx.globalAlpha = 0.35;
        A.R(ctx, -14, 0, 8, 1, "#ffd166");
      } else if (pr.kind === "note") {
        ctx.rotate(pr.angle + Math.PI / 4);
        A.R(ctx, -4, -4, 8, 8, pr.color);
        A.R(ctx, -4, -4, 8, 1, "rgba(255,255,255,.5)");
        A.R(ctx, -2, -1, 4, 1, "rgba(0,0,0,.35)");
      } else if (pr.kind === "object") {
        ctx.rotate(pr.angle * 0.25 + Math.sin(pr.angle * 2) * 0.2);
        A.R(ctx, -5, -5, 10, 10, "#0b0c14");
        A.R(ctx, -4, -4, 8, 8, "#6ba8ff");
        A.R(ctx, -4, -4, 8, 2, "#bfe0ff");
        ctx.fillStyle = "#14243a";
        ctx.font = '6px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText("{}", 0, 2);
        ctx.globalAlpha = 0.35;
        A.R(ctx, -9, 0, 4, 1, "#6ba8ff");
      } else if (pr.kind === "arch") {
        ctx.rotate(pr.angle * 0.2 + Math.sin(pr.angle) * 0.1);
        A.R(ctx, -8, -6, 16, 12, "#0b0c14");
        A.R(ctx, -7, -5, 14, 10, "#dce8f6");
        A.R(ctx, -7, -5, 14, 2, "#6fa8ff");
        A.R(ctx, -5, -2, 2, 2, "#2f4e72");
        A.R(ctx, 2, -2, 2, 2, "#2f4e72");
        A.R(ctx, -2, 1, 2, 2, "#2f4e72");
        A.R(ctx, -3, -1, 6, 1, "#6fa8ff");
        A.R(ctx, -1, 1, 3, 1, "#6fa8ff");
      } else if (pr.kind === "strip") {
        ctx.rotate(pr.angle * 0.25 + Math.sin(pr.angle * 3) * 0.2);
        A.R(ctx, -8, -3, 16, 6, "#0b0c14");
        A.R(ctx, -7, -2, 14, 4, pr.color || "#ff6b4a");
        A.R(ctx, -5, -2, 3, 1, "#ffe6a7");
        A.R(ctx, 1, 1, 3, 1, "#c44550");
        A.R(ctx, 5, -1, 2, 1, "#ffcf5c");
        ctx.globalAlpha = 0.35;
        A.R(ctx, -13, 0, 5, 1, "#ff6b4a");
      } else if (pr.kind === "req") {
        ctx.rotate(pr.angle * 0.2 + Math.sin(pr.angle) * 0.15);
        A.R(ctx, -6, -7, 12, 14, "#0b0c14");
        A.R(ctx, -5, -6, 10, 12, "#f2e8d1");
        A.R(ctx, -5, -6, 10, 2, pr.color || "#57e3a5");
        A.R(ctx, -3, -3, 6, 1, "#8d826c");
        A.R(ctx, -3, 0, 7, 1, "#8d826c");
        A.R(ctx, -3, 3, 5, 1, "#8d826c");
        A.R(ctx, 3, -6, 2, 2, "#57e3a5");
      } else if (pr.kind === "deliver") {
        ctx.rotate(pr.angle * 0.3);
        A.R(ctx, -9, -8, 18, 16, "#0b0c14");
        A.R(ctx, -8, -7, 16, 14, "#c99b5a");
        A.R(ctx, -8, -7, 16, 3, "#e8c48a");
        A.R(ctx, -1, -7, 2, 14, "#f2e8d1");
        A.R(ctx, -8, -1, 16, 2, "#f2e8d1");
        A.R(ctx, -5, -4, 4, 3, "#57e3a5");
        ctx.globalAlpha = 0.3;
        A.R(ctx, -13, 5, 5, 1, "#ffcf5c");
      } else if (pr.kind === "rec") {
        ctx.rotate(pr.angle * 0.2 + Math.sin(pr.angle) * 0.15);
        A.R(ctx, -6, -7, 12, 14, "#0b0c14");
        A.R(ctx, -5, -6, 10, 12, "#3a2a52");
        A.R(ctx, -5, -6, 10, 2, "#b388ff");
        A.R(ctx, -3, -3, 3, 3, "#7ee0d5");
        A.R(ctx, 1, -3, 2, 3, "#ff9bbd");
        A.R(ctx, -3, 1, 2, 2, "#ffd166");
        A.R(ctx, 0, 1, 3, 2, "#b388ff");
        A.R(ctx, -3, 4, 6, 1, "#8d7aa8");
        ctx.fillStyle = "#7ee0d5";
        ctx.font = '5px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText("AI", 0, 11);
      } else if (pr.kind === "skill") {
        ctx.rotate(pr.angle * 0.25 + Math.sin(pr.angle) * 0.15);
        A.R(ctx, -7, -8, 14, 16, "#0b0c14");
        A.R(ctx, -6, -7, 12, 14, "#e9dcc0");
        A.R(ctx, -6, -7, 12, 2, "#c44550");
        A.R(ctx, -4, -3, 7, 1, "#8d826c");
        A.R(ctx, -4, 0, 8, 1, "#8d826c");
        A.R(ctx, -4, 3, 5, 1, "#8d826c");
        A.R(ctx, -5, -9, 5, 2, "#ffd166");
        A.R(ctx, 3, 4, 6, 6, "rgba(255,209,102,.22)");
      } else if (pr.kind === "wrench") {
        ctx.rotate(pr.angle);
        A.R(ctx, -6, -2, 12, 4, "#aab4c2");
        A.R(ctx, 4, -4, 5, 8, "#7e8796");
        A.R(ctx, 6, -3, 2, 2, "#3b4150");
        A.R(ctx, -8, -1, 3, 2, "#d8e0e8");
        ctx.globalAlpha = 0.3;
        A.R(ctx, -14, 0, 6, 1, "#d8e0e8");
      } else if (pr.kind === "bolt") {
        A.R(ctx, -2, -5, 4, 10, "#c7a4ff");
        A.R(ctx, -1, -4, 2, 6, "#fff1ff");
        ctx.globalAlpha = 0.4;
        A.R(ctx, -4, -7, 8, 14, "#7f5aff");
      } else {
        A.R(ctx, -2, -2, 4, 4, pr.color);
      }
      ctx.restore();
    }
  }

  function drawEnemyBullets(ctx) {
    for (const b of G.enemyBullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.globalAlpha = 0.85;
      A.R(ctx, -b.r, -b.r * 0.55, b.r * 2, b.r * 1.1, "#201018");
      A.R(ctx, -b.r + 1, -b.r * 0.55 + 1, b.r * 2 - 2, b.r * 1.1 - 2, b.color);
      A.R(ctx, -1, -2, 3, 4, "#fff1e8");
      ctx.restore();
    }
  }

  function drawGems(ctx) {
    for (const g of G.gems) {
      const pulse = 0.8 + Math.sin(g.anim) * 0.2;
      const s = g.big ? 1.35 : 1;
      ctx.save();
      ctx.translate(g.x, g.y + Math.sin(g.anim) * 2);
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = g.big ? "#ffd166" : "#54e1cf";
      ctx.beginPath();
      ctx.arc(0, 0, 12 * s * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      A.R(ctx, -4 * s, -5 * s, 8 * s, 10 * s, "#0b0c14");
      A.R(ctx, -3 * s, -4 * s, 6 * s, 8 * s, g.big ? "#ffd166" : "#d8f7ef");
      A.R(ctx, -2 * s, -3 * s, 2 * s, 2 * s, g.big ? "#fff8dc" : "#ffffff");
      A.R(ctx, -1 * s, 0, 3 * s, 1 * s, "#8a7a55");
      ctx.restore();
    }
  }

  function drawPickups(ctx) {
    for (const it of G.pickups) {
      const bob = Math.sin(it.anim) * 3;
      ctx.save();
      ctx.translate(it.x, it.y + bob);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = it.type === "coffee" ? "#ffd166" : "#6fe6ff";
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (it.type === "coffee") {
        A.R(ctx, -7, -8, 14, 14, "#0b0c14");
        A.R(ctx, -6, -7, 12, 11, "#f2ead8");
        A.R(ctx, -4, -5, 8, 5, "#6b3f2a");
        A.R(ctx, 6, -3, 4, 5, "#e4d7c1");
        A.R(ctx, -6, 4, 12, 2, "#d8cbb5");
      } else {
        A.R(ctx, -7, -8, 14, 14, "#0b0c14");
        A.R(ctx, -6, -7, 12, 12, "#f2e8d1");
        A.R(ctx, -4, -5, 7, 1, "#48b8d0");
        A.R(ctx, -4, -2, 8, 1, "#a99e85");
        A.R(ctx, -4, 1, 5, 1, "#a99e85");
      }
      ctx.restore();
    }
  }

  function drawHazards(ctx) {
    for (const h of G.hazards) {
      if (h.done) continue;
      const pct = clamp(h.t / h.delay, 0, 1);
      ctx.save();
      ctx.translate(h.x, h.y);
      if (h.type === "wipe") {
        ctx.globalAlpha = 0.08 + pct * 0.12;
        ctx.fillStyle = h.color || "#ff6b78";
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        for (const z of h.safe || []) {
          ctx.globalAlpha = 0.2 + pct * 0.25;
          ctx.fillStyle = "#7ee0a8";
          ctx.beginPath();
          ctx.arc(z.x - h.x, z.y - h.y, z.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 0.9;
          ctx.strokeStyle = "#b8ffd0";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(z.x - h.x, z.y - h.y, z.r, 0, Math.PI * 2);
          ctx.stroke();
        }
        const left = Math.max(0, h.delay - h.t);
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = "#fff1e8";
        ctx.font = '14px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText((h.label || "部门大会") + " " + left.toFixed(1) + "s", 0, -140);
        ctx.restore();
        continue;
      }
      if (h.type === "meteor" || h.type === "strike") {
        ctx.globalAlpha = 0.18 + pct * 0.2;
        ctx.fillStyle = h.color;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = h.color;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // inner fill by pct
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(0, 0, h.r * pct, 0, Math.PI * 2);
        ctx.fill();
        if (h.type === "strike") {
          ctx.globalAlpha = 0.8;
          ctx.font = '10px "Ark Pixel", monospace';
          ctx.textAlign = "center";
          ctx.fillStyle = h.color;
          ctx.fillText(h.label || "", 0, -h.r - 8);
        }
        if (h.type === "meteor") {
          // falling coffee cup
          const fy = -420 * (1 - pct);
          ctx.translate(0, fy);
          ctx.globalAlpha = 1;
          A.R(ctx, -10, -14, 20, 24, "#0b0c14");
          A.R(ctx, -9, -13, 18, 20, "#f2ead8");
          A.R(ctx, -7, -11, 14, 8, "#6b3f2a");
          A.R(ctx, 10, -7, 5, 8, "#e4d7c1");
          A.R(ctx, -6, 8, 12, 2, "#d8cbb5");
        }
      } else {
        ctx.globalAlpha = 0.2 + pct * 0.25;
        ctx.fillStyle = h.type === "enemyExplosion" ? "#ff8a4c" : h.color || "#ff5d73";
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = h.type === "enemyExplosion" ? "#ffcf5c" : h.color || "#ff8792";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, h.r, 0, Math.PI * 2);
        ctx.stroke();
        if (h.type !== "enemyExplosion") {
          ctx.fillStyle = "#fff1e8";
          ctx.font = '12px "Ark Pixel", monospace';
          ctx.textAlign = "center";
          ctx.fillText(h.icon || "会", 0, -4);
        }
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, h.r * pct, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawEffects(ctx) {
    for (const e of G.effects) {
      const pct = 1 - e.life / e.max;
      if (e.type === "afterimage") {
        ctx.save();
        ctx.globalAlpha = (e.life / e.max) * 0.25;
        const sprite = A.sprite(G.run.charId, 1);
        const w = sprite.width * 2;
        const h = sprite.height * 2;
        ctx.translate(e.x, e.y);
        ctx.scale(e.facing, 1);
        ctx.drawImage(tintedSprite(sprite, "#7ee0d5"), -w / 2, -h + 12, w, h);
        ctx.restore();
      } else if (e.type === "telegraph") {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + pct * 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.type === "highlightPage") {
        ctx.save();
        ctx.translate(e.x, e.y - 10);
        ctx.rotate(-0.12 + (1 - e.life / e.max) * 0.1);
        ctx.globalAlpha = Math.min(1, e.life / e.max * 1.5);
        A.R(ctx, -70, -44, 140, 88, "#0b0c14");
        A.R(ctx, -67, -41, 134, 82, "#f2e8d1");
        A.R(ctx, -60, -33, 120, 3, "#c8bda4");
        A.R(ctx, -60, -24, 90, 2, "#c8bda4");
        A.R(ctx, -60, -16, 104, 2, "#c8bda4");
        A.R(ctx, -60, -8, 72, 2, "#c8bda4");
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = "#c44550";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(52, 26, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#c44550";
        ctx.font = '10px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText("已阅", 52, 30);
        ctx.restore();
      } else if (e.type === "highlightB") {
        ctx.save();
        ctx.translate(e.x, e.y - 20);
        ctx.globalAlpha = Math.min(1, e.life / e.max * 1.4);
        ctx.strokeStyle = "#ff9b6b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 42 + (1 - e.life / e.max) * 28, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#ffcf5c";
        ctx.font = '34px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText("B", 0, 12);
        ctx.restore();
      } else if (e.type === "highlightClock") {
        ctx.save();
        ctx.translate(e.x, e.y - 46);
        ctx.globalAlpha = Math.min(1, e.life / e.max * 1.4);
        ctx.fillStyle = "#ff6b4a";
        ctx.font = '14px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText("03:00", 0, 0);
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = "#ffcf5c";
        ctx.beginPath();
        ctx.arc(0, -6, 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.type === "highlightStamp") {
        ctx.save();
        ctx.translate(e.x, e.y - 24);
        ctx.globalAlpha = Math.min(1, e.life / e.max * 1.5);
        ctx.rotate(-0.08);
        ctx.strokeStyle = "#c8e0ff";
        ctx.lineWidth = 3;
        ctx.strokeRect(-40, -18, 80, 36);
        ctx.fillStyle = "#c8e0ff";
        ctx.font = '18px "Ark Pixel", monospace';
        ctx.textAlign = "center";
        ctx.fillText("下班", 0, 6);
        ctx.restore();
      } else if (e.type === "tireFire") {
        ctx.save();
        const a = Math.max(0, e.life / e.max);
        ctx.globalAlpha = a * 0.8;
        ctx.fillStyle = a > 0.5 ? "#ff6b4a" : "#5a3a3a";
        ctx.beginPath();
        ctx.arc(e.x, e.y, 8 + (1 - a) * 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = a * 0.5;
        ctx.fillStyle = "#ffcf5c";
        ctx.beginPath();
        ctx.arc(e.x + Math.sin(G.time * 8) * 2, e.y - 3, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (e.type === "zhuLink" || e.type === "zhuBeam") {
        ctx.save();
        ctx.globalAlpha = (e.life / e.max) * (e.type === "zhuBeam" ? 0.85 : 0.55);
        ctx.strokeStyle = e.color || "#9fb8d8";
        ctx.lineWidth = e.type === "zhuBeam" ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x2, e.y2);
        ctx.stroke();
        ctx.fillStyle = "#e8f4ff";
        ctx.fillRect(e.x - 1, e.y - 1, 2, 2);
        ctx.restore();
      } else if (e.type === "tianBeam") {
        ctx.save();
        ctx.globalAlpha = (e.life / e.max) * 0.9;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x2, e.y2);
        ctx.stroke();
        ctx.fillStyle = "#e0d0ff";
        ctx.fillRect(e.x - 2, e.y - 2, 4, 4);
        ctx.fillStyle = "#7ee0d5";
        ctx.fillRect(e.x2 - 3, e.y2 - 3, 6, 6);
        ctx.restore();
      } else if (e.type === "stamp") {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.globalAlpha = 1 - pct;
        ctx.scale(1 + pct * 0.6, 1 + pct * 0.6);
        ctx.fillStyle = "rgba(9,24,26,.35)";
        ctx.fillRect(-42, -25, 84, 50);
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        ctx.strokeRect(-42, -25, 84, 50);
        ctx.font = '9px "Ark Pixel", monospace';
        ctx.fillStyle = e.color;
        ctx.textAlign = "center";
        ctx.fillText("标准落地", 0, -7);
        // tiny process diagram
        ctx.lineWidth = 1;
        ctx.strokeStyle = e.color;
        ctx.strokeRect(-28, 2, 14, 10);
        ctx.strokeRect(-4, 2, 14, 10);
        ctx.strokeRect(20, 2, 14, 10);
        ctx.beginPath();
        ctx.moveTo(-14, 7);
        ctx.lineTo(-4, 7);
        ctx.moveTo(10, 7);
        ctx.lineTo(20, 7);
        ctx.stroke();
        ctx.restore();
      } else if (e.type === "smallBoom") {
        ctx.save();
        ctx.globalAlpha = (1 - pct) * 0.8;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 4 * (1 - pct) + 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * (0.3 + pct * 0.9), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.type === "ultRing") {
        ctx.save();
        ctx.globalAlpha = (1 - pct) * 0.8;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 5 * (1 - pct) + 1;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * pct, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.type === "levelup") {
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.globalAlpha = 1 - pct;
        ctx.strokeStyle = e.color;
        ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(0, 0, e.r + pct * 80 + i * 14, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  function updateEffects(dt) {
    for (let i = G.effects.length - 1; i >= 0; i--) {
      const ef = G.effects[i];
      ef.life -= dt;
      if (ef.type === "tireFire") {
        ef.tick = (ef.tick || 0) + dt;
        if (ef.tick >= 0.3) {
          ef.tick -= 0.3;
          for (const e of G.enemies) {
            if (!e.dead && dist(e.x, e.y, ef.x, ef.y) < 30 + e.r) {
              hurtEnemy(e, 5 * (ef.power || 1), { color: "#ff6b4a", silent: true });
            }
          }
        }
      }
      if (ef.life <= 0) G.effects.splice(i, 1);
    }
  }

  function drawUlt(ctx) {
    for (const pl of G.players) {
      if (!pl || !pl.ult) continue;
      withPlayer(pl, () => drawUltEntity(ctx, pl.ult));
    }
  }

  function drawUltEntity(ctx, u) {
    if (!u) return;
    if (u.type === "yi") drawYiUlt(ctx, u);
    else if (u.type === "rui") drawRuiUlt(ctx, u);
    else if (u.type === "peng") drawPengUlt(ctx, u);
    else if (u.type === "bin") drawBinUlt(ctx, u);
    else if (u.type === "tian") drawTianUlt(ctx, u);
    else if (u.type === "jie") drawJieUlt(ctx, u);
    else if (u.type === "lai") drawLaiUlt(ctx, u);
    else if (u.type === "zhu") drawZhuUlt(ctx, u);
    // Ji's conference table is drawn beneath the actors (see renderWorld)
  }

  function drawYiUlt(ctx, u) {
    const nodes = u.nodes;
    const rot = G.time * 0.7;
    ctx.save();
    ctx.translate(u.x, u.y);
    // field
    ctx.globalAlpha = 0.08 + Math.sin(G.time * 4) * 0.02;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "rgba(255,209,102,.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.stroke();
    // connections
    const pts = [];
    for (let i = 0; i < nodes; i++) {
      const a = rot + (i / nodes) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * u.radius * 0.72, y: Math.sin(a) * u.radius * 0.72 });
    }
    ctx.globalAlpha = 0.7;
    ctx.strokeStyle = "#7ee0d5";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = "#ffd166";
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 2) % pts.length];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    // nodes
    ctx.font = '8px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    const labels = ["梳理", "设计", "标准", "培训", "试点", "推广", "复盘"];
    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#0b0c14";
      ctx.fillRect(pt.x - 13, pt.y - 13, 26, 26);
      ctx.fillStyle = "#173e40";
      ctx.fillRect(pt.x - 11, pt.y - 11, 22, 22);
      ctx.strokeStyle = "#7ee0d5";
      ctx.lineWidth = 1;
      ctx.strokeRect(pt.x - 11.5, pt.y - 11.5, 23, 23);
      ctx.fillStyle = "#fff1b8";
      ctx.fillText(labels[i % labels.length], pt.x, pt.y + 3);
    }
    // center blueprint card
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = "rgba(9,24,26,.55)";
    ctx.fillRect(-38, -21, 76, 42);
    ctx.strokeStyle = "#7ee0d5";
    ctx.lineWidth = 2;
    ctx.strokeRect(-38, -21, 76, 42);
    ctx.font = '13px "Ark Pixel", monospace';
    ctx.fillStyle = "#d7fff8";
    ctx.fillText("流程蓝图", 0, 1);
    ctx.font = '7px "Ark Pixel", monospace';
    ctx.fillStyle = "#ffd166";
    ctx.fillText("SOP · 标准化落地", 0, 13);
    // rotating sparks
    for (let i = 0; i < 8; i++) {
      const a = -rot * 1.6 + (i / 8) * Math.PI * 2;
      const rr = u.radius * (0.35 + (i % 3) * 0.2);
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = i % 2 ? "#ffd166" : "#7ee0d5";
      ctx.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, 2, 2);
    }
    ctx.restore();
  }

  function drawRuiUlt(ctx, u) {
    const p = G.player;
    ctx.save();
    // code rain background
    ctx.globalAlpha = 0.18;
    ctx.font = '8px "Ark Pixel", monospace';
    for (let i = 0; i < 28; i++) {
      const x = G.cam.x + ((i * 53 + G.time * 30) % (G.vw / G.scale));
      const y = G.cam.y + ((G.time * 90 + i * 77) % (G.vh / G.scale));
      ctx.fillStyle = i % 3 ? "#65e0a0" : "#72d5ff";
      ctx.fillText(i % 4 ? "01" : "deploy", x, y);
    }
    ctx.globalAlpha = 1;
    // aura
    ctx.globalAlpha = 0.5 + Math.sin(G.time * 10) * 0.2;
    ctx.strokeStyle = "#72d5ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 10, 34 + Math.sin(G.time * 6) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = "#72d5ff";
    ctx.beginPath();
    ctx.arc(p.x, p.y + 10, 48, 0, Math.PI * 2);
    ctx.fill();
    // deploy arrows
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = "#ffd166";
    for (let i = 0; i < 5; i++) {
      const yy = p.y - 120 - i * 26 + ((G.time * 90 + i * 20) % 130);
      ctx.beginPath();
      ctx.moveTo(p.x - 5, yy);
      ctx.lineTo(p.x + 5, yy);
      ctx.lineTo(p.x, yy + 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawJiUlt(ctx, u) {
    drawJiZone(ctx, u);
  }

  function drawJiZone(ctx, u) {
    const pct = clamp(u.t / u.dur, 0, 1);
    ctx.save();
    ctx.translate(u.x, u.y);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = "#b89cff";
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = "#b89cff";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // table
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#0b0c14";
    ctx.beginPath();
    ctx.ellipse(0, 0, 100, 45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#6b5747";
    ctx.beginPath();
    ctx.ellipse(0, -2, 94, 39, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#8a7058";
    ctx.beginPath();
    ctx.ellipse(0, -4, 78, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    // chairs
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + G.time * 0.2;
      const cx = Math.cos(a) * 118;
      const cy = Math.sin(a) * 58;
      ctx.fillStyle = "#2b2d3b";
      ctx.fillRect(cx - 8, cy - 5, 16, 10);
      ctx.fillStyle = "#3d3f52";
      ctx.fillRect(cx - 6, cy - 4, 12, 5);
    }
    // clock
    ctx.fillStyle = "#f8efd8";
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#c23a4a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -9);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(pct * Math.PI * 2) * 7, Math.sin(pct * Math.PI * 2) * 7);
    ctx.stroke();
    // invite cards
    ctx.font = '8px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + G.time * 0.6;
      const rr = u.radius * (1.15 + Math.sin(G.time * 2 + i) * 0.05);
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr * 0.7;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillStyle = "#f2e8d1";
      ctx.fillRect(-12, -8, 24, 16);
      ctx.fillStyle = "#c23a4a";
      ctx.fillRect(-10, -6, 20, 2);
      ctx.fillStyle = "#8d826c";
      ctx.fillRect(-10, -2, 16, 1);
      ctx.fillRect(-10, 1, 11, 1);
      ctx.restore();
    }
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#ffd166";
    ctx.font = '10px "Ark Pixel", monospace';
    ctx.fillText("紧急会议 · 散会倒计时", 0, -u.radius * 0.85);
    ctx.restore();
  }

  function drawPengUlt(ctx, u) {
    const bob = Math.sin(G.time * 2) * 3;
    const pulse = 0.5 + Math.sin(G.time * 5) * 0.12;
    ctx.save();
    ctx.translate(u.x, u.y);
    // 地面气场
    ctx.globalAlpha = 0.13;
    ctx.fillStyle = "#ffb35c";
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#ffb35c";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, u.radius * 1.1, G.time * 0.4, G.time * 0.4 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 大哥救我：半透明巨大身影站在彭总身后
    ctx.save();
    ctx.translate(0, -70);
    ctx.scale(0.88, 0.88);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = "#100c16";
    ctx.beginPath();
    ctx.moveTo(-78, 38);
    ctx.lineTo(-68, -46);
    ctx.lineTo(-34, -74);
    ctx.lineTo(34, -74);
    ctx.lineTo(68, -46);
    ctx.lineTo(78, 38);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#ffcf70";
    ctx.beginPath();
    ctx.moveTo(-70, 36);
    ctx.lineTo(-61, -42);
    ctx.lineTo(-30, -66);
    ctx.lineTo(30, -66);
    ctx.lineTo(61, -42);
    ctx.lineTo(70, 36);
    ctx.closePath();
    ctx.fill();

    // 头和墨镜
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = "#ffcf70";
    ctx.fillRect(-27, -142 + bob, 54, 52);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#16101e";
    ctx.fillRect(-24, -119 + bob, 18, 10);
    ctx.fillRect(6, -119 + bob, 18, 10);
    ctx.fillRect(-6, -116 + bob, 12, 3);
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(-26, -146 + bob, 52, 6);
    // 金链子
    ctx.fillStyle = "#ffd166";
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(-24 + i * 8, -70 + Math.sin(i * 0.9) * 3 + bob, 5, 4);
    }
    // 领带
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = "#c44550";
    ctx.beginPath();
    ctx.moveTo(-6, -62 + bob);
    ctx.lineTo(6, -62 + bob);
    ctx.lineTo(9, 26 + bob);
    ctx.lineTo(0, 42 + bob);
    ctx.lineTo(-9, 26 + bob);
    ctx.closePath();
    ctx.fill();

    // 法相威压：环绕的金色拳风
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = "#ffcf70";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = G.time * 0.8 + (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, -60, 74 + Math.sin(G.time * 3 + i) * 8, a, a + 0.5);
      ctx.stroke();
    }

    ctx.restore();

    // 浮空督办单
    ctx.font = '8px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    for (let i = 0; i < 5; i++) {
      const a = G.time * 0.5 + (i / 5) * Math.PI * 2;
      const rx = Math.cos(a) * u.radius * 0.95;
      const ry = Math.sin(a) * u.radius * 0.55 - 20;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(a + Math.PI / 2);
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = "#f2e8d1";
      ctx.fillRect(-10, -7, 20, 14);
      ctx.fillStyle = "#c44550";
      ctx.fillRect(-8, -5, 16, 2);
      ctx.fillStyle = "#8d826c";
      ctx.fillRect(-8, -1, 12, 1);
      ctx.fillRect(-8, 2, 9, 1);
      ctx.restore();
    }

    ctx.globalAlpha = 0.92;
    ctx.fillStyle = "#ffe2b0";
    ctx.font = '11px "Ark Pixel", monospace';
    ctx.fillText("大哥救我 · 二把手降临", 0, -u.radius * 0.72);
    ctx.restore();
  }

  function drawBinUlt(ctx, u) {
    const pulse = 0.5 + Math.sin(G.time * 6) * 0.15;
    ctx.save();
    ctx.translate(u.x, u.y);
    // 胸肌气场
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = "#ff9bbd";
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = "#ff9bbd";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, -G.time * 0.5, -G.time * 0.5 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 屈臂展示：左右两条手臂
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = "#ffd7bb";
    A.P(ctx, [[-52, -26], [-78, -62], [-96, -56], [-104, -30], [-88, -18], [-72, -26], [-66, -2], [-48, -2]], "#ffd7bb");
    A.P(ctx, [[52, -26], [78, -62], [96, -56], [104, -30], [88, -18], [72, -26], [66, -2], [48, -2]], "#ffd7bb");
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = "#eeb298";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-88, -22);
    ctx.lineTo(-76, -16);
    ctx.lineTo(-66, -8);
    ctx.moveTo(88, -22);
    ctx.lineTo(76, -16);
    ctx.lineTo(66, -8);
    ctx.stroke();

    // 胸肌轮廓（抽象化，不挡玩家）
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = "#fff1e8";
    ctx.beginPath();
    ctx.ellipse(-17, -18, 17, 13, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(17, -18, 17, 13, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#ff9bbd";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(-17, -18, 17, 13, -0.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(17, -18, 17, 13, 0.15, 0, Math.PI * 2);
    ctx.stroke();

    // B 罩杯徽章
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#141827";
    ctx.fillRect(-9, -22, 18, 16);
    ctx.fillStyle = "#6ba8ff";
    ctx.fillRect(-8, -21, 16, 14);
    ctx.fillStyle = "#fff1e8";
    ctx.font = '10px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    ctx.fillText("B", 0, -10);

    // 飘浮爱心
    for (let i = 0; i < 6; i++) {
      const a = G.time * 0.7 + (i / 6) * Math.PI * 2;
      const rr = u.radius * (0.7 + (i % 3) * 0.12);
      const hx = Math.round(Math.cos(a) * rr);
      const hy = Math.round(Math.sin(a) * rr * 0.65 - 20);
      const hc = i % 2 ? "#ff9bbd" : "#ffd166";
      ctx.globalAlpha = 0.65;
      A.R(ctx, hx - 3, hy - 2, 2, 2, hc);
      A.R(ctx, hx + 2, hy - 2, 2, 2, hc);
      A.R(ctx, hx - 4, hy, 9, 2, hc);
      A.R(ctx, hx - 2, hy + 2, 5, 1, hc);
      A.R(ctx, hx - 1, hy + 3, 3, 1, hc);
    }

    // 向内箭头：来，都过来试一下
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = "#ff9bbd";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = G.time * 0.4 + (i / 4) * Math.PI * 2;
      const x1 = Math.cos(a) * u.radius * 0.8;
      const y1 = Math.sin(a) * u.radius * 0.55;
      const x2 = Math.cos(a) * u.radius * 0.35;
      const y2 = Math.sin(a) * u.radius * 0.25;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#ffe2ea";
    ctx.font = '11px "Ark Pixel", monospace';
    ctx.fillText("来，试一下 · 胸肌嘲讽", 0, -u.radius * 0.72);
    ctx.restore();
  }

  function drawTianUlt(ctx, u) {
    const rot = G.time * 1.1;
    ctx.save();
    ctx.translate(u.x, u.y);
    // 数据矩阵场
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = "#b388ff";
    ctx.beginPath();
    ctx.arc(0, 0, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#b388ff";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 190, rot, rot + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 数据网格
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = "#7ee0d5";
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const r = 45 + i * 32;
      ctx.beginPath();
      ctx.arc(0, 0, r, rot + i, rot + i + Math.PI * 1.4);
      ctx.stroke();
    }
    // 智能体
    const n = Math.max(1, u.agents || 3);
    for (let i = 0; i < n; i++) {
      const a = u.orbit + (i / n) * Math.PI * 2;
      const ax = Math.cos(a) * 58;
      const ay = -26 + Math.sin(a) * 30;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "#0b0c14";
      ctx.fillRect(ax - 8, ay - 8, 16, 16);
      ctx.fillStyle = i % 2 ? "#b388ff" : "#7ee0d5";
      ctx.fillRect(ax - 6, ay - 6, 12, 12);
      ctx.fillStyle = "#10121e";
      ctx.font = '6px "Ark Pixel", monospace';
      ctx.textAlign = "center";
      ctx.fillText("AI", ax, ay + 2);
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = "#7ee0d5";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(ax, ay);
      ctx.stroke();
    }
    // 中心矩阵
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#b388ff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(14, 10);
    ctx.lineTo(-14, 10);
    ctx.closePath();
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#e0d0ff";
    ctx.font = '10px "Ark Pixel", monospace';
    ctx.fillText("智能体矩阵 · 多智能体接管", 0, -150);
    // 数据流
    for (let i = 0; i < 10; i++) {
      const a = rot * 1.7 + i * 0.9;
      const rr = 50 + (i % 4) * 30;
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = i % 2 ? "#b388ff" : "#7ee0d5";
      ctx.fillRect(Math.cos(a) * rr, Math.sin(a) * rr * 0.65, 2, 2);
    }
    ctx.restore();
  }

  function drawJieUlt(ctx, u) {
    const pulse = 0.5 + Math.sin(G.time * 6) * 0.15;
    ctx.save();
    ctx.translate(u.x, u.y);
    // 社交距离结界
    ctx.globalAlpha = 0.09;
    ctx.fillStyle = "#57e3a5";
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#57e3a5";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, u.radius, -G.time * 0.35, -G.time * 0.35 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 向外推的箭头
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = "#ffcf5c";
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = G.time * 0.3 + (i / 8) * Math.PI * 2;
      const x1 = Math.cos(a) * u.radius * 0.45;
      const y1 = Math.sin(a) * u.radius * 0.3;
      const x2 = Math.cos(a) * u.radius * 0.82;
      const y2 = Math.sin(a) * u.radius * 0.55;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(a - 0.4) * 8, y2 - Math.sin(a - 0.4) * 8);
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - Math.cos(a + 0.4) * 8, y2 - Math.sin(a + 0.4) * 8);
      ctx.stroke();
    }
    // 拒绝手势
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#0b0c14";
    ctx.fillRect(-17, -102, 34, 44);
    ctx.fillStyle = "#ffd7bb";
    ctx.fillRect(-14, -99, 28, 38);
    // 手掌和五指
    ctx.fillStyle = "#ffd7bb";
    ctx.fillRect(-14, -99, 6, 22);
    ctx.fillRect(-7, -104, 6, 27);
    ctx.fillRect(0, -106, 6, 29);
    ctx.fillRect(7, -102, 6, 25);
    ctx.fillRect(-20, -88, 7, 20);
    ctx.fillStyle = "#eeb298";
    ctx.fillRect(-13, -86, 24, 2);
    // 手掌上的“不要”
    ctx.fillStyle = "#c44550";
    ctx.font = '7px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    ctx.fillText("不要", 0, -74);
    // 袖口
    ctx.fillStyle = "#3b3352";
    ctx.fillRect(-15, -61, 30, 9);
    ctx.fillStyle = "#57e3a5";
    ctx.fillRect(-15, -61, 30, 2);

    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#d8ffe9";
    ctx.font = '11px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    ctx.fillText("杰哥不要 · 保持社交距离", 0, -u.radius * 0.72);
    ctx.restore();
  }

  function drawLaiUlt(ctx, u) {
    const rot = G.time * 2.2;
    ctx.save();
    ctx.translate(u.x, u.y);
    // 深夜工位气场
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = "#ff6b4a";
    ctx.beginPath();
    ctx.arc(0, 0, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = "#ff6b4a";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 130, rot, rot + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 03:00 时钟
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = "#0b0c14";
    ctx.fillRect(-28, -105, 56, 26);
    ctx.fillStyle = "#ffcf5c";
    ctx.font = '12px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    ctx.fillText("03:00", 0, -88);
    ctx.font = '6px "Ark Pixel", monospace';
    ctx.fillStyle = "#ff9bbd";
    ctx.fillText("还在割接", 0, -78);
    // 辣条螺旋
    for (let i = 0; i < 12; i++) {
      const a = rot + (i / 12) * Math.PI * 2;
      const rr = 45 + (i % 4) * 20;
      ctx.save();
      ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr * 0.65 - 10);
      ctx.rotate(a);
      ctx.globalAlpha = 0.75;
      A.R(ctx, -5, -1, 10, 3, i % 2 ? "#ff6b4a" : "#ffcf5c");
      A.R(ctx, -3, -1, 2, 1, "#ffe6a7");
      ctx.restore();
    }
    // 能量饮料罐
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = "#1f2438";
    ctx.fillRect(-70, -24, 12, 20);
    ctx.fillStyle = "#ff6b4a";
    ctx.fillRect(-69, -22, 10, 4);
    ctx.fillStyle = "#ffcf5c";
    ctx.fillRect(-68, -16, 8, 2);
    // 提示文字
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = "#ffe2b0";
    ctx.font = '11px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    ctx.fillText("通宵割接 · 天亮再回", 0, -118);
    ctx.restore();
  }

  function drawZhuUlt(ctx, u) {
    const p = G.player;
    const angle = p.carAngle || 0;
    const sp = Math.hypot(p.vx, p.vy);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    // 长条形车影和底盘光（车长 : 车宽约 2.3 : 1）
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = "#05060c";
    ctx.beginPath();
    ctx.ellipse(0, 3, 23, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = "#6fa8ff";
    ctx.beginPath();
    ctx.ellipse(0, 2, 18, 45, 0, 0, Math.PI * 2);
    ctx.fill();
    // 轮胎烟
    if (sp > 80) {
      ctx.globalAlpha = 0.13;
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? "#c8e0ff" : "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 42 + i * 13, 7 + i * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 车灯前光
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = "#dcecff";
    ctx.beginPath();
    ctx.moveTo(-16, -43);
    ctx.lineTo(-34, -78);
    ctx.lineTo(-27, -42);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -43);
    ctx.lineTo(34, -78);
    ctx.lineTo(27, -42);
    ctx.closePath();
    ctx.fill();

    // 车身轮廓：车头 -46，车尾 +46，车宽 40
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#0b0c14";
    ctx.beginPath();
    ctx.moveTo(-16, -47);
    ctx.quadraticCurveTo(-21, -42, -21, -31);
    ctx.lineTo(-21, 31);
    ctx.quadraticCurveTo(-21, 42, -16, 47);
    ctx.lineTo(16, 47);
    ctx.quadraticCurveTo(21, 42, 21, 31);
    ctx.lineTo(21, -31);
    ctx.quadraticCurveTo(21, -42, 16, -47);
    ctx.closePath();
    ctx.fill();
    // 白色车漆
    ctx.fillStyle = "#f2f4f7";
    ctx.beginPath();
    ctx.moveTo(-13, -44);
    ctx.quadraticCurveTo(-18, -39, -18, -30);
    ctx.lineTo(-18, 30);
    ctx.quadraticCurveTo(-18, 40, -13, 44);
    ctx.lineTo(13, 44);
    ctx.quadraticCurveTo(18, 40, 18, 30);
    ctx.lineTo(18, -30);
    ctx.quadraticCurveTo(18, -39, 13, -44);
    ctx.closePath();
    ctx.fill();
    // 引擎盖 / 车顶 / 后备箱分缝
    ctx.strokeStyle = "#cfd7e2";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-16, -26);
    ctx.lineTo(16, -26);
    ctx.moveTo(-15, 24);
    ctx.lineTo(15, 24);
    ctx.stroke();
    // 黑色前唇 / 侧裙 / 后扩散
    ctx.fillStyle = "#1e2430";
    ctx.fillRect(-18, -47, 36, 4);
    ctx.fillRect(-19, -4, 3, 30);
    ctx.fillRect(16, -4, 3, 30);
    ctx.fillRect(-18, 44, 36, 4);
    // 座舱
    ctx.fillStyle = "#c9d2de";
    ctx.beginPath();
    ctx.moveTo(-14, -18);
    ctx.lineTo(14, -18);
    ctx.lineTo(16, 20);
    ctx.lineTo(-16, 20);
    ctx.closePath();
    ctx.fill();
    // 前挡风
    ctx.fillStyle = "#1a2738";
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(12, -16);
    ctx.lineTo(15, -3);
    ctx.lineTo(-15, -3);
    ctx.closePath();
    ctx.fill();
    // 后窗
    ctx.fillStyle = "#223044";
    ctx.beginPath();
    ctx.moveTo(-15, 1);
    ctx.lineTo(15, 1);
    ctx.lineTo(12, 17);
    ctx.lineTo(-12, 17);
    ctx.closePath();
    ctx.fill();
    // 车顶高光
    ctx.fillStyle = "#f7f9fc";
    ctx.fillRect(-11, -2, 22, 1);
    // 轮子（前后各两只，长轴沿车身方向）
    ctx.fillStyle = "#06070c";
    for (const wx of [-22, 22]) {
      for (const wy of [-27, 25]) {
        ctx.beginPath();
        ctx.ellipse(wx, wy, 4.5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 轮毂
    ctx.fillStyle = "#6d7583";
    for (const wx of [-22, 22]) {
      for (const wy of [-27, 25]) {
        ctx.fillRect(wx - 2, wy - 2, 4, 4);
      }
    }
    // 后视镜
    ctx.fillStyle = "#111827";
    ctx.fillRect(-25, -14, 4, 3);
    ctx.fillRect(21, -14, 4, 3);
    // 大灯 / 尾灯
    ctx.fillStyle = "#e8f4ff";
    ctx.fillRect(-15, -45, 10, 3);
    ctx.fillRect(5, -45, 10, 3);
    ctx.fillStyle = "#ff4a5a";
    ctx.fillRect(-15, 42, 10, 3);
    ctx.fillRect(5, 42, 10, 3);
    // 蓝色车标
    ctx.fillStyle = "#2f6bff";
    ctx.fillRect(-4, -41, 8, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-1, -40, 2, 1);
    // 车牌「准点下班」
    ctx.fillStyle = "#1b54b8";
    ctx.fillRect(-14, 34, 28, 6);
    ctx.fillStyle = "#ffffff";
    ctx.font = '5px "Ark Pixel", monospace';
    ctx.textAlign = "center";
    ctx.fillText("准点下班", 0, 39);
    // 速度线
    if (sp > 120) {
      ctx.globalAlpha = 0.4;
      ctx.strokeStyle = "#c8e0ff";
      ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-30 - i * 9, 30 + i * 5);
        ctx.lineTo(-22 - i * 6, 30 + i * 5);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawHighlightBanner(ctx) {
    const h = G.highlight;
    if (!h) return;
    const a = Math.min(1, h.t * 8, (h.dur - h.t) * 4);
    if (a <= 0) return;
    const w = Math.min(680, G.vw * 0.62);
    const x = G.vw / 2;
    const y = G.vh * 0.245;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = "rgba(5,7,14,.78)";
    ctx.fillRect(x - w / 2, y - 50, w, 108);
    ctx.globalAlpha = a * 0.9;
    ctx.strokeStyle = h.color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 18, y - 50);
    ctx.lineTo(x + w / 2 - 18, y - 44);
    ctx.moveTo(x - w / 2 + 18, y + 58);
    ctx.lineTo(x + w / 2 - 18, y + 48);
    ctx.stroke();
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.font = '11px "Ark Pixel", monospace';
    ctx.fillStyle = h.color;
    ctx.fillText("SIGNATURE MOMENT", x, y - 22);
    ctx.font = '40px "Ark Pixel", monospace';
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#05060c";
    ctx.strokeText(h.name, x, y + 31);
    ctx.fillStyle = "#fff8e6";
    ctx.fillText(h.name, x, y + 30);
    ctx.font = '10px "Ark Pixel", monospace';
    ctx.fillStyle = h.color;
    ctx.fillText("高光时刻", x, y + 48);
    ctx.restore();
  }

  function drawParticles(ctx) {
    for (const p of G.particles) {
      const a = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.type === "paper") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.fillRect(-6, -4, 12, 8);
        ctx.fillStyle = "rgba(0,0,0,.25)";
        ctx.fillRect(-4, -2, 6, 1);
        ctx.restore();
      } else {
        const s = (p.s || 2) * (0.6 + a * 0.6);
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = '10px "Ark Pixel", monospace';
    for (const t of G.texts) {
      const a = clamp(t.life / t.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `${Math.round(10 * (t.scale || 1))}px "Ark Pixel", monospace`;
      ctx.fillStyle = "#05060c";
      ctx.fillText(t.text, t.x + 1, t.y + 1);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  /* ============================================================
     HUD 数据
     ============================================================ */

  function isCoopActive() {
    return !!G.coop.active;
  }

  function coopSnapshot() {
    if (!G.run || !G.player || !G.floor) return null;
    const players = G.players.map((p) => ({
      id: p.id,
      isGuest: !!p.isGuest,
      charId: p.charId,
      nickname: p.nickname,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      hp: Math.max(0, Math.round(p.hp)),
      maxHp: Math.round(p.maxHp),
      shield: Math.round(p.shield || 0),
      facing: p.facing,
      moving: !!p.moving,
      anim: Math.round(p.anim * 100) / 100,
      ultCharge: Math.round(p.ultCharge),
      dashCd: Math.round((p.dashCd || 0) * 100) / 100,
      dashMax: p.stats ? p.stats.dashCd : 3.2,
      downed: !!p.downed,
      downTimer: Math.ceil(p.downTimer || 0),
      revives: p.revives || 0,
      overtime: p.overtimeStacks || 0,
      orbits: p.orbitNodes ? p.orbitNodes.map((n) => (n.alive ? 1 : 0)) : null,
      carAngle: p.carAngle || 0,
      ult: p.ult || null
    }));
    return {
      st: G.state,
      floorId: G.floor.id,
      level: G.run.level,
      xp: Math.floor(G.run.xp),
      cards: Object.assign({}, G.run.cards),
      gear: Object.assign({}, G.run.gear || {}),
      weapon: G.run.weapon || null,
      kills: Math.min(G.target, G.floorKills),
      target: G.target,
      totalKills: G.run.totalKills,
      time: Math.round(G.floorTime),
      combo: G.combo,
      players,
      enemies: G.enemies.filter((e) => !e.dead).map((e) => ({
        type: e.type,
        art: e.art,
        name: e.name,
        x: Math.round(e.x * 10) / 10,
        y: Math.round(e.y * 10) / 10,
        r: e.r,
        hp: Math.max(0, Math.round(e.hp)),
        maxHp: Math.round(e.maxHp),
        elite: !!e.elite,
        boss: !!e.boss,
        anim: Math.round(e.anim * 10) / 10,
        flash: e.flash > 0 ? 1 : 0,
        spawn: Math.round((e.spawn || 0) * 100) / 100,
        slow: Math.round((e.slow || 0) * 100) / 100,
        phase: !!e.phase,
        mark: e.markTimer > 0,
        profile: e.profile || 0,
        burn: e.burnTimer > 0,
        arch: e.archTimer > 0
      })),
      projectiles: G.projectiles.map((p) => ({
        kind: p.kind, x: Math.round(p.x), y: Math.round(p.y), angle: p.angle,
        r: p.r, color: p.color
      })),
      bullets: G.enemyBullets.map((b) => ({
        x: Math.round(b.x), y: Math.round(b.y), angle: b.angle, r: b.r, color: b.color
      })),
      gems: G.gems.map((g) => ({ x: Math.round(g.x), y: Math.round(g.y), big: !!g.big, anim: g.anim })),
      pickups: G.pickups.map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), type: p.type, anim: p.anim })),
      turrets: G.turrets.map((t) => ({
        x: Math.round(t.x), y: Math.round(t.y), angle: t.angle, life: Math.round(t.life * 10) / 10,
        maxLife: t.maxLife, flash: t.flash > 0 ? 1 : 0, born: t.born
      })),
      hazards: G.hazards.map((h) => ({
        type: h.type, x: Math.round(h.x), y: Math.round(h.y), r: h.r, t: Math.round(h.t * 100) / 100,
        delay: h.delay, color: h.color, source: h.source, label: h.label, icon: h.icon, done: false
      })),
      boss: G.bossAlive && G.bossRef && !G.bossRef.dead ? {
        name: G.bossRef.name,
        hp: Math.max(0, Math.ceil(G.bossRef.hp)),
        maxHp: Math.ceil(G.bossRef.maxHp)
      } : null
    };
  }

  function updateCoopHostNet(dt) {
    if (!G.coop.active || G.coop.role !== "host" || !window.MOYU_NET) return;
    G.coop.netTimer = (G.coop.netTimer || 0) + dt;
    if (G.coop.netTimer < 0.055) return;
    G.coop.netTimer = 0;
    const snap = coopSnapshot();
    if (snap) window.MOYU_NET.sendState(snap);
  }

  function hydrateGuestPlayer(data) {
    let p = G.players.find((q) => q && q.isGuest === !!data.isGuest);
    if (!p) {
      p = makePlayerEntity(data.charId, data.nickname, !!data.isGuest);
      G.players.push(p);
    }
    p.id = data.id;
    p.charId = data.charId;
    p.char = D.CHARS[data.charId] || D.CHARS.yi;
    p.nickname = data.nickname;
    p.maxHp = data.maxHp;
    p.hp = data.hp;
    p.shield = data.shield || 0;
    p.facing = data.facing || 1;
    p.overtimeStacks = data.overtime || 0;
    p.carAngle = data.carAngle || 0;
    if (Array.isArray(data.orbits)) {
      p.orbitNodes = data.orbits.map((alive) => ({ alive: !!alive, respawn: 0, fire: 1, flash: 0 }));
    }
    p.moving = !!data.moving;
    p.anim = data.anim || 0;
    p.ultCharge = data.ultCharge || 0;
    p.dashCd = data.dashCd || 0;
    p.downed = !!data.downed;
    p.downTimer = data.downTimer || 0;
    p.revives = data.revives || 0;
    p.invuln = 0;
    p.flash = 0;
    p.ult = data.ult || null;
    p.stats = p.stats || { dashCd: data.dashMax || 3.2, shieldHp: 0 };
    p.stats.dashCd = data.dashMax || 3.2;
    p.netX = data.x;
    p.netY = data.y;
    if (p.x == null || G.coop.firstSnapshot) {
      p.x = data.x;
      p.y = data.y;
    }
    return p;
  }

  function applyCoopSnapshot(snap) {
    if (!snap || G.coop.role !== "guest") return;
    G.coop.snapshot = snap;
    const first = !G.coop.firstSnapshot;
    G.coop.firstSnapshot = true;
    if (!G.floor || G.floor.id !== snap.floorId) {
      G.floor = D.FLOORS[snap.floorId - 1] || D.FLOORS[0];
      G.bg = A.buildBackground(G.floor);
    }
    G.target = G.floor.target || TARGET;
    G.run.level = snap.level;
    G.run.xp = snap.xp;
    G.run.cards = snap.cards || {};
    G.run.gear = snap.gear || { keyboard: null, mouse: null, headset: null };
    G.run.weapon = snap.weapon || null;
    G.run.totalKills = snap.totalKills || 0;
    G.run.floorIndex = snap.floorId - 1;
    G.floorKills = snap.kills || 0;
    G.floorTime = snap.time || 0;
    G.combo = snap.combo || 0;

    G.players = [];
    for (const pd of snap.players || []) hydrateGuestPlayer(pd);
    G.players.sort((a, b) => (a.isGuest ? 1 : 0) - (b.isGuest ? 1 : 0));
    const guest = G.players.find((p) => p.isGuest);
    const host = G.players.find((p) => !p.isGuest);
    if (guest) G.player = guest;
    if (host) G.ally = host;

    G.enemies = (snap.enemies || []).map((e) => {
      const et = D.ENEMY_TYPES[e.type] || D.ENEMY_TYPES.bug;
      return {
        type: e.type,
        art: e.art || et.art,
        name: e.name || et.name,
        x: e.x,
        y: e.y,
        r: e.r || et.radius,
        hp: e.hp,
        maxHp: e.maxHp,
        elite: !!e.elite,
        boss: !!e.boss,
        anim: e.anim || 0,
        flash: e.flash ? 0.1 : 0,
        spawn: e.spawn || 0,
        slow: e.slow || 0,
        phase: !!e.phase,
        mark: !!e.mark,
        profile: e.profile || 0,
        burn: !!e.burn,
        arch: !!e.arch,
        dead: false
      };
    });
    G.projectiles = (snap.projectiles || []).map((p) => ({
      kind: p.kind, x: p.x, y: p.y, angle: p.angle, r: p.r, color: p.color, life: 1, hit: new Set()
    }));
    G.enemyBullets = (snap.bullets || []).map((b) => ({
      x: b.x, y: b.y, angle: b.angle, r: b.r, color: b.color, life: 1
    }));
    G.gems = (snap.gems || []).map((g) => ({ x: g.x, y: g.y, big: !!g.big, anim: g.anim || 0 }));
    G.pickups = (snap.pickups || []).map((p) => ({ x: p.x, y: p.y, type: p.type, anim: p.anim || 0 }));
    G.turrets = (snap.turrets || []).map((t) => ({
      x: t.x, y: t.y, angle: t.angle, life: t.life, maxLife: t.maxLife, flash: t.flash ? 0.1 : 0, born: t.born || 0
    }));
    G.hazards = (snap.hazards || []).map((h) => ({
      type: h.type, x: h.x, y: h.y, r: h.r, t: h.t, delay: h.delay, color: h.color, source: h.source, label: h.label, icon: h.icon, done: false
    }));
    G.effects = [];
    G.particles = [];
    G.texts = [];
    G.bossRef = G.enemies.find((e) => e.boss) || null;
    G.bossAlive = !!G.bossRef;
    if (first) {
      for (const p of G.players) {
        p.x = p.netX;
        p.y = p.netY;
      }
    }
    clampCamera(first);
    emit("hud", guestHudFromSnapshot(snap));
  }

  function guestHudFromSnapshot(snap) {
    const p = G.player;
    const ch = p ? p.char : (G.run ? G.run.char : D.CHARS.yi);
    const level = (G.run && G.run.level) || 1;
    const maxed = level >= MAX_LEVEL;
    const floor = G.floor || D.FLOORS[0];
    const me = snap && snap.players ? snap.players.find((x) => x.isGuest) : null;
    const allyD = snap && snap.players ? snap.players.find((x) => !x.isGuest) : null;
    const hostChar = allyD ? (D.CHARS[allyD.charId] || D.CHARS.yi) : (G.ally ? G.ally.char : D.CHARS.yi);
    return {
      nickname: p ? p.nickname : (G.run ? G.run.nickname : ch.name),
      charName: ch.name,
      role: ch.role,
      color: ch.color,
      level,
      maxLevel: MAX_LEVEL,
      hp: p ? Math.max(0, Math.ceil(p.hp)) : ch.base.hp,
      maxHp: p ? Math.round(p.maxHp) : ch.base.hp,
      shield: p ? Math.ceil(p.shield || 0) : 0,
      downed: p ? !!p.downed : false,
      downTimer: p ? Math.ceil(p.downTimer || 0) : 0,
      xp: G.run ? Math.floor(G.run.xp) : 0,
      xpNeed: maxed ? 0 : xpNeed(level),
      maxed,
      awake: level >= D.AWAKEN_LEVEL,
      awakeName: ch.awakening ? ch.awakening.name : "",
      floorCode: floor.code,
      floorName: floor.name,
      floorMod: floor.modDesc,
      time: fmtTime(G.floorTime || 0),
      kills: Math.min(G.target, G.floorKills || 0),
      target: G.target,
      totalKills: G.run ? G.run.totalKills : 0,
      combo: G.combo || 0,
      ultName: ch.ultimate.name,
      ultSub: ch.ultimate.sub,
      ultIcon: ch.ultimate.icon,
      ultCharge: p ? Math.round(p.ultCharge) : 0,
      ultReady: p ? p.ultCharge >= 100 && !p.ult : false,
      ultActive: p ? !!p.ult : false,
      overtime: p ? p.overtimeStacks || 0 : 0,
      dashCd: p ? Math.max(0, p.dashCd || 0) : 0,
      dashMax: p && p.stats ? p.stats.dashCd : 3.2,
      build: getBuildList(),
      boss: snap ? snap.boss : null,
      revives: p ? p.revives || 0 : 0,
      speed: G.settings.speed,
      sound: G.settings.sound,
      coop: true,
      coopRole: "guest",
      ally: allyD ? {
        nickname: allyD.nickname,
        charId: allyD.charId,
        charName: hostChar.name,
        role: hostChar.role,
        hp: allyD.hp,
        maxHp: allyD.maxHp,
        downed: !!allyD.downed,
        downTimer: allyD.downTimer || 0,
        level
      } : null
    };
  }

  function updateCoopGuest(dt) {
    if (!G.coop.active || G.coop.role !== "guest") return;
    G.coop.inputTimer = (G.coop.inputTimer || 0) + dt;
    for (const p of G.players) {
      if (!p || p.netX == null) continue;
      p.x = lerp(p.x, p.netX, clamp(dt * 12, 0, 1));
      p.y = lerp(p.y, p.netY, clamp(dt * 12, 0, 1));
      p.anim += dt * (p.moving ? 9 : 2.4);
    }
    clampCamera(false);
    G.coop.hudTimer = (G.coop.hudTimer || 0) + dt;
    if (G.coop.hudTimer > 0.08) {
      G.coop.hudTimer = 0;
      emit("hud", guestHudFromSnapshot(G.coop.snapshot));
    }
    if (G.coop.inputTimer > 0.05) {
      G.coop.inputTimer = 0;
      const k = G.keys;
      const input = {
        KeyW: !!k.KeyW, KeyA: !!k.KeyA, KeyS: !!k.KeyS, KeyD: !!k.KeyD,
        ArrowUp: !!k.ArrowUp, ArrowDown: !!k.ArrowDown, ArrowLeft: !!k.ArrowLeft, ArrowRight: !!k.ArrowRight,
        dash: !!G.coop.dashReq, ult: !!G.coop.ultReq
      };
      G.coop.dashReq = false;
      G.coop.ultReq = false;
      if (window.MOYU_NET) window.MOYU_NET.sendInput(input);
    }
  }

  function onCoopEvent(ev) {
    if (!ev || G.coop.role !== "guest") return;
    emit("coopevent", ev);
    if (ev.type === "session_end") {
      coopDisconnect(ev.msg || "合作结束");
      return;
    }
    if (ev.type === "toast") {
      toast(ev.text, ev.kind);
    }
  }

  function setCoopInput(input) {
    if (G.coop.role === "host") G.coop.input = input || {};
  }

  function coopDisconnect(msg) {
    if (!G.coop.active) return;
    G.coop.active = false;
    if (window.MOYU_NET) {
      window.MOYU_NET.leaveMatch();
      window.MOYU_NET.leaveLobby();
    }
    toast(msg || "联机合作结束", "warn");
    quitToTitle(false);
    emit("coopend", { msg: msg || "" });
  }

  function getHudData() {
    if (!G.run || !G.player) return null;
    const p = G.player;
    const s = p.stats;
    return {
      nickname: G.run.nickname,
      charName: G.run.char.name,
      role: G.run.char.role,
      color: G.run.char.color,
      level: G.run.level,
      maxLevel: MAX_LEVEL,
      awake: G.run.level >= D.AWAKEN_LEVEL,
      awakeName: G.run.char.awakening ? G.run.char.awakening.name : "",
      hp: Math.max(0, Math.ceil(p.hp)),
      maxHp: Math.round(p.maxHp),
      shield: Math.ceil(p.shield || 0),
      downed: !!p.downed,
      downTimer: Math.ceil(p.downTimer || 0),
      xp: Math.floor(G.run.xp),
      xpNeed: G.run.level >= MAX_LEVEL ? 0 : xpNeed(G.run.level),
      maxed: G.run.level >= MAX_LEVEL,
      floorCode: G.floor.code,
      floorName: G.floor.name,
      floorMod: G.floor.modDesc,
      time: fmtTime(G.floorTime),
      kills: Math.min(G.target, G.floorKills),
      target: G.target,
      totalKills: G.run.totalKills,
      combo: G.combo,
      ultName: G.run.char.ultimate.name,
      ultSub: G.run.char.ultimate.sub,
      ultIcon: G.run.char.ultimate.icon,
      ultCharge: Math.round(p.ultCharge),
      ultReady: p.ultCharge >= 100 && !p.ult,
      ultActive: !!p.ult,
      dashCd: Math.max(0, p.dashCd),
      dashMax: s.dashCd,
      build: getBuildList(),
      boss: G.bossAlive && G.bossRef && !G.bossRef.dead ? {
        name: G.bossRef.name,
        hp: Math.max(0, Math.ceil(G.bossRef.hp)),
        maxHp: Math.ceil(G.bossRef.maxHp)
      } : null,
      revives: G.player.revives,
      overtime: p.overtimeStacks || 0,
      speed: G.settings.speed,
      sound: G.settings.sound,
      coop: !!G.coop.active,
      coopRole: G.coop.role,
      ally: G.ally ? {
        nickname: G.ally.nickname,
        charId: G.ally.charId,
        charName: G.ally.char.name,
        role: G.ally.char.role,
        hp: Math.max(0, Math.ceil(G.ally.hp)),
        maxHp: Math.round(G.ally.maxHp),
        downed: !!G.ally.downed,
        downTimer: Math.ceil(G.ally.downTimer || 0),
        level: G.run.level
      } : null
    };
  }

  function pushHud(force) {
    if (!G.run || !G.player) return;
    if (G.state === "title") return;
    // never let the guest's temporary withPlayer context overwrite the host HUD
    if (G.coop.active && G.coop.role === "host" && G.player.isGuest) return;
    emit("hud", getHudData());
  }

  function toast(text, kind) {
    if (!text) return;
    emit("toast", { text, kind: kind || "" });
  }

  /* ============================================================
     对外 API
     ============================================================ */

  const Game = {
    init,
    G,
    newRun,
    continueRun,
    nextFloor,
    replayFloor,
    quitToTitle,
    abandonRun,
    openSelect,
    showTitle,
    beginPlay,
    pause,
    resume,
    toggleSpeed,
    setSpeed,
    toggleSound,
    toggleShake,
    toggleAutoUlt,
    toggleFullscreen,
    chooseCard,
    rerollChoices,
    deathRetry,
    getRunSummary,
    getPauseData,
    getBuildList,
    getHudData,
    mobileMove,
    mobileAction,
    startCoopHost,
    startCoopGuest,
    applyCoopSnapshot,
    onCoopEvent,
    setCoopInput,
    coopDisconnect,
    isCoopActive,
    hasRunSave: () => !!readRunSave(),
    getProfile: () => G.profile,
    saveProfile,
    getState: () => G.state,
    pushHud,
    debug: {
      start(charId, floor) {
        const id = charId || "yi";
        newRun(id, (D.CHARS[id] || D.CHARS.yi).name);
        if (floor && floor > 1) {
          G.run.floorIndex = floor - 1;
          startFloor(floor - 1, "next");
        }
        beginPlay();
      },
      setKills(n) {
        G.floorKills = Math.max(0, Math.min(G.target, n | 0));
        pushHud(true);
      },
      addXp(n) { gainXp(n || 500); },
      levelTo(n) {
        while (G.run.level < Math.min(MAX_LEVEL, n || 24)) {
          G.run.xp += xpNeed(G.run.level);
          G.run.level++;
          G.pendingLevelUps++;
        }
        G.state = "levelup";
        showNextLevelUp();
      },
      pick(i) { chooseCard(i || 0); },
      addCard(id) {
        const c = getCard(id);
        if (!c) return;
        G.run.cards[id] = Math.min(c.max, (G.run.cards[id] || 0) + 1);
        computeStats(true);
        pushHud(true);
      },
      killAll() {
        for (const e of G.enemies) if (!e.dead) hurtEnemy(e, 999999, { silent: true });
      },
      winFloor() { G.floorKills = G.target; if (G.bossRef) { G.bossRef.dead = true; G.bossAlive = false; } completeFloor(); },
      die() {
        if (G.player) {
          G.player.invuln = 0;
          G.player.hp = 1;
        }
        hurtPlayer(999999, null);
      },
      spawnBoss() {
        const pt = spawnPoint(300, 400);
        spawnEnemy((G.floor && G.floor.boss) || "boss", pt.x, pt.y);
      },
      spawn(type) {
        const pt = spawnPoint(180, 300);
        return spawnEnemy(type || "bug", pt.x, pt.y);
      },
      hurt(e, dmg) {
        if (e) hurtEnemy(e, dmg || 100, { silent: true });
      },
      kill(e) {
        if (e) killEnemy(e);
      },
      highlight(key) {
        return fireHighlight(G.player, key);
      },
      hurtSelf(dmg) {
        if (G.player) hurtPlayer(dmg || 20, null);
      },
      ult() {
        if (!G.player) return;
        G.player.ultCharge = 100;
        castUlt();
      },
      simulate(seconds, opts) {
        const o = opts || {};
        const steps = Math.max(1, Math.round((seconds || 10) * 60));
        const oldKeys = Object.assign({}, G.keys);
        G.simulating = true;
        for (let i = 0; i < steps; i++) {
          if (G.state === "levelup") {
            chooseCard(0);
            if (G.state === "levelup") continue;
          }
          if (G.state !== "playing") break;
          if (o.move !== false) {
            const a = (i / 60) * 2.2;
            G.keys.KeyW = Math.sin(a) < -0.35;
            G.keys.KeyS = Math.sin(a) > 0.35;
            G.keys.KeyA = Math.cos(a) < -0.35;
            G.keys.KeyD = Math.cos(a) > 0.35;
          }
          update(1 / 60);
        }
        G.keys = oldKeys;
        G.simulating = false;
        render();
        pushHud(true);
        return getHudData();
      },
      render() { render(); },
      getChoices() { return G.choices; },
      skipIntro() { beginPlay(); }
    }
  };

  window.MOYU_GAME = Game;
})();
