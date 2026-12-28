(() => {
  "use strict";

  // =========================================================================
  // Core Configuration
  // =========================================================================
  const CONFIG = Object.freeze({
    TITLE: "G0069: Bridge Racer",
    WIDTH: 1280,
    HEIGHT: 720,
    MAX_DT: 0.05,
    HORIZON_Y: 424,
    WATER_Y: 576,
    ROAD_HEIGHT: 46,
    GIRDER_HEIGHT: 30,
    PIXELS_PER_METER: 10,
    GRAVITY: 1380,
    // Vehicle tuning
    CAR_HALF_WIDTH: 88,
    CAR_WHEEL_RADIUS: 15,
    CAR_WHEEL_OFFSET_X: 48,
    CAR_ROAD_RIDE_HEIGHT: 32, // Distance from platform top surface to car body baseline
    CAR_ACCEL: 620,
    CAR_REVERSE_ACCEL: 410,
    CAR_BRAKE_DECEL: 940,
    CAR_BOOST_ACCEL: 980,
    CAR_FRICTION: 290,
    CAR_MAX_SPEED: 540, // ~194 km/h
    CAR_BOOST_MAX_SPEED: 700, // ~252 km/h
    CAR_MAX_REVERSE: -220, // ~-79 km/h
    LEFT_WALL_X: 16,
    RIGHT_WALL_OFFSET: 22,
    KMH_SCALE: 0.36,
    SPLASH_RESPAWN_DELAY: 1.15,
    NITRO_DRAIN_RATE: 0.42,
    NITRO_RECHARGE_RATE: 0.24,
    // Temporary bridge system tuning (Level 1 beginner-friendly duration)
    LEVEL_NAME: "LEVEL 1 • COASTAL WARMUP",
    BRIDGE_DEPLOY_TIME: 0.44,
    BRIDGE_ACTIVE_TIME: 6.5,
    BRIDGE_WARNING_TIME: 2.0,
    BRIDGE_RETRACT_TIME: 0.44,
    BRIDGE_COOLDOWN_TIME: 0.9,
    BRIDGE_TRIGGER_RANGE: 680, // Generous distance ahead of car where E/B activates a gap bridge
  });

  // =========================================================================
  // Racing Track Blueprint (World Coordinates)
  // =========================================================================
  const PLATFORMS = [
    {
      id: "start",
      label: "START DECK",
      x: 0,
      width: 650,
      y: 500,
      type: "start",
      startLineX: 280,
      lampSpacing: 170,
    },
    {
      id: "mid-1",
      label: "SPAN ALPHA",
      x: 830,
      width: 590,
      y: 500,
      type: "road",
      lampSpacing: 180,
    },
    {
      id: "mid-2",
      label: "HIGH OVERPASS",
      x: 1630,
      width: 640,
      y: 472,
      type: "road",
      hasTower: true,
      lampSpacing: 190,
    },
    {
      id: "mid-3",
      label: "COASTAL STRAIGHT",
      x: 2510,
      width: 620,
      y: 512,
      type: "road",
      lampSpacing: 180,
    },
    {
      id: "mid-4",
      label: "SKYWAY APPROACH",
      x: 3350,
      width: 630,
      y: 484,
      type: "road",
      hasTower: true,
      lampSpacing: 190,
    },
    {
      id: "finish",
      label: "FINISH DECK",
      x: 4220,
      width: 780,
      y: 484,
      type: "finish",
      finishLineX: 4610,
      lampSpacing: 175,
    },
  ];

  // Derive gaps directly from consecutive platforms
  const GAPS = [];
  for (let i = 0; i < PLATFORMS.length - 1; i++) {
    const left = PLATFORMS[i];
    const right = PLATFORMS[i + 1];
    const gapX = left.x + left.width;
    const gapWidth = right.x - gapX;
    GAPS.push({
      index: i + 1,
      x: gapX,
      width: gapWidth,
      leftY: left.y,
      rightY: right.y,
      spanMeters: Math.round(gapWidth / CONFIG.PIXELS_PER_METER),
      elevationDelta: Math.round((left.y - right.y) / 2),
    });
  }

  const LEVEL_1_PLATFORMS = PLATFORMS;

  const LEVEL_2_PLATFORMS = [
    { id: "l2-start", label: "LAUNCH DECK", x: 0, width: 600, y: 500, type: "start", startLineX: 280, lampSpacing: 170 },
    { id: "l2-1", label: "TURBO STEP", x: 820, width: 490, y: 468, type: "road", lampSpacing: 170 },
    { id: "l2-2", label: "DROP ELEVATOR", x: 1550, width: 470, y: 508, type: "road", lampSpacing: 165, baseX: 1550, baseY: 508, dx: 0, dy: 0, motion: { axis: "y", amp: 24, speed: 1.35, phase: 0 } },
    { id: "l2-3", label: "HIGH ARCH", x: 2290, width: 520, y: 452, type: "road", hasTower: true, lampSpacing: 180 },
    { id: "l2-4", label: "WAVE DECK", x: 3060, width: 460, y: 504, type: "road", lampSpacing: 160, baseX: 3060, baseY: 504, dx: 0, dy: 0, motion: { axis: "y", amp: 28, speed: 1.65, phase: 1.8 } },
    { id: "l2-5", label: "SKY RIDGE", x: 3780, width: 500, y: 456, type: "road", hasTower: true, lampSpacing: 175 },
    { id: "l2-6", label: "SHIFTER SPAN", x: 4530, width: 470, y: 496, type: "road", lampSpacing: 170, baseX: 4530, baseY: 496, dx: 0, dy: 0, motion: { axis: "x", amp: 26, speed: 1.25, phase: 0.9 } },
    { id: "l2-finish", label: "FINISH DECK", x: 5260, width: 760, y: 472, type: "finish", finishLineX: 5640, lampSpacing: 175 },
  ];

  const LEVEL_CONFIGS = {
    1: {
      name: "LEVEL 1 • COASTAL WARMUP",
      platforms: LEVEL_1_PLATFORMS,
      bridgeActiveTime: 6.5,
      bridgeWarningTime: 2.0,
      bridgeCooldownTime: 0.9,
    },
    2: {
      name: "LEVEL 2 • SKYLINE RUSH",
      platforms: LEVEL_2_PLATFORMS,
      bridgeActiveTime: 4.5,
      bridgeWarningTime: 1.5,
      bridgeCooldownTime: 1.2,
      timeLimit: 38,
    },
  };

  function buildGapsFromPlatforms(platforms) {
    const gaps = [];
    for (let i = 0; i < platforms.length - 1; i++) {
      const left = platforms[i];
      const right = platforms[i + 1];
      const gapX = left.x + left.width;
      const gapWidth = right.x - gapX;
      gaps.push({
        index: i + 1,
        x: gapX,
        width: gapWidth,
        leftY: left.y,
        rightY: right.y,
        spanMeters: Math.round(gapWidth / CONFIG.PIXELS_PER_METER),
        elevationDelta: Math.round((left.y - right.y) / 2),
      });
    }
    return gaps;
  }

  const LAST_PLATFORM = PLATFORMS[PLATFORMS.length - 1];
  const TRACK = {
    platforms: PLATFORMS,
    gaps: GAPS,
    totalWidth: LAST_PLATFORM.x + LAST_PLATFORM.width,
    startX: PLATFORMS[0].startLineX,
    finishX: LAST_PLATFORM.finishLineX,
    // Position car cleanly inside the starting grid box with its nose right at the start line
    carSpawnX: PLATFORMS[0].startLineX - 86,
    carSpawnY: PLATFORMS[0].y + CONFIG.CAR_ROAD_RIDE_HEIGHT,
    minCarX: CONFIG.LEFT_WALL_X + CONFIG.CAR_HALF_WIDTH,
    maxCarX: LAST_PLATFORM.x + LAST_PLATFORM.width - CONFIG.RIGHT_WALL_OFFSET - CONFIG.CAR_HALF_WIDTH,
    maxCameraX: Math.max(0, LAST_PLATFORM.x + LAST_PLATFORM.width - CONFIG.WIDTH),
  };

  function createInitialBridges() {
    return TRACK.gaps.map((gap) => ({
      index: gap.index,
      gap,
      status: "inactive", // "inactive" | "deploying" | "active" | "warning" | "retracting" | "cooldown"
      rawProgress: 0, // Linear 0..1 animation clock
      progress: 0, // Eased 0..1 visual deck extension
      timer: 0,
      slopeAngle: Math.atan2(gap.rightY - gap.leftY, gap.width),
      flashTimer: 0,
      lockBounce: 0, // Damped spring snap on latch
      waveProgress: 1, // Traveling energy shimmer along truss (0..1)
      badgeShake: 0, // Subtle horizontal shake if triggered while cooling down
      lastWholeSecond: 0, // Tracks final 3-2-1 countdown ticks
      carCrossed: false,
    }));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInCubic(t) {
    return t * t * t;
  }

  window.BRIDGE_RACER_TRACK = TRACK;

  // =========================================================================
  // Centralized Game State
  // =========================================================================
  const state = {
    canvas: null,
    ctx: null,
    container: null,
    dpr: 1,
    running: false,
    lastTimestamp: 0,
    elapsed: 0,
    rafId: null,
    screen: "title", // "title" | "playing" | "paused" | "won" | "lost"
    level: 1,
    soundEnabled: true,
    cameraX: 0,
    targetCameraX: 0,
    cameraOverrideX: null, // Used briefly if user clicks the minimap to peek ahead
    bestScore: 0,
    score: 0,
    raceTime: 0,
    levelTimeLeft: null,
    lossReason: "water",
    bridgesCrossed: 0,
    bonusScore: 0,
    noticeText: "",
    noticeTimer: 0,
    particles: [],
    skidMarks: [],
    pulseRings: [],
    floatingTexts: [],
    bridges: createInitialBridges(),
    targetBridgeIndex: null,
    bridgeKeyFlash: 0,
    shakeTime: 0,
    shakeIntensity: 0,
    particleSpawnAccum: 0,
    keys: {
      left: false,
      right: false,
      up: false,
      down: false,
      boost: false,
    },
    controlsActive: {
      accel: false,
      brake: false,
      reverse: false,
      boost: false,
    },
    car: {
      x: TRACK.carSpawnX,
      y: TRACK.carSpawnY,
      vx: 0,
      vy: 0,
      angle: 0,
      pitchOffset: 0,
      wheelAngle: 0,
      grounded: true,
      braking: false,
      boosting: false,
      throttleActive: false,
      reversing: false,
      nitro: 1,
      splashed: false,
      respawnTimer: 0,
      maxXReached: TRACK.carSpawnX,
      speedKmh: 0,
      hitWallFlash: 0,
    },
    ui: {
      titleOverlay: null,
      btnReady: null,
      btnSound: null,
      btnFullscreen: null,
      hudDistance: null,
      hudSpeed: null,
      hudScore: null,
      hudBest: null,
      screenStatus: null,
    },
  };

  window.BRIDGE_RACER_STATE = state;

  // Deterministic scenery layers
  const SCENE_DATA = {
    stars: createStars(60),
    clouds: [
      { x: 140, y: 118, scale: 1.15, speed: 6 },
      { x: 480, y: 84, scale: 0.85, speed: 4.5 },
      { x: 820, y: 142, scale: 1.25, speed: 7 },
      { x: 1120, y: 104, scale: 0.95, speed: 5.2 },
      { x: 300, y: 192, scale: 0.72, speed: 8.5 },
      { x: 960, y: 210, scale: 0.78, speed: 9.2 },
    ],
    cityLeft: createCityBlocks(0, 470, 14, 17),
    cityRight: createCityBlocks(820, 1280, 13, 41),
  };

  function createStars(count) {
    const stars = [];
    let seed = 6913;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      stars.push({
        x: rand() * CONFIG.WIDTH,
        y: rand() * (CONFIG.HORIZON_Y * 0.56),
        r: 0.7 + rand() * 1.4,
        phase: rand() * Math.PI * 2,
        speed: 1.2 + rand() * 2.2,
      });
    }
    return stars;
  }

  function createCityBlocks(startX, endX, count, seedOffset) {
    const blocks = [];
    let seed = 9001 + seedOffset * 97;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const span = endX - startX;
    const step = span / count;
    for (let i = 0; i < count; i++) {
      const w = step * (0.68 + rand() * 0.42);
      const h = 42 + rand() * 112;
      const x = startX + i * step - w * 0.1;
      const windows = [];
      const cols = Math.max(2, Math.floor(w / 11));
      const rows = Math.max(3, Math.floor(h / 14));
      for (let r = 1; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rand() > 0.62) {
            windows.push({ cx: (c + 0.5) / cols, ry: r / rows, warm: rand() > 0.35 });
          }
        }
      }
      blocks.push({ x, w, h, windows });
    }
    return blocks;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  // =========================================================================
  // Canvas Sizing, Screen Transitions & Vehicle Reset
  // =========================================================================
  function resizeCanvas() {
    if (!state.canvas || !state.ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.dpr = dpr;
    state.canvas.width = Math.floor(CONFIG.WIDTH * dpr);
    state.canvas.height = Math.floor(CONFIG.HEIGHT * dpr);
    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    updateStatusBadge();
  }

  function loadLevel(levelNum) {
    const cfg = LEVEL_CONFIGS[levelNum] || LEVEL_CONFIGS[1];
    state.level = LEVEL_CONFIGS[levelNum] ? levelNum : 1;

    const plats = cfg.platforms;
    const gaps = buildGapsFromPlatforms(plats);
    const last = plats[plats.length - 1];

    TRACK.platforms = plats;
    TRACK.gaps = gaps;
    TRACK.totalWidth = last.x + last.width;
    TRACK.startX = plats[0].startLineX;
    TRACK.finishX = last.finishLineX;
    TRACK.carSpawnX = plats[0].startLineX - 86;
    TRACK.carSpawnY = plats[0].y + CONFIG.CAR_ROAD_RIDE_HEIGHT;
    TRACK.minCarX = CONFIG.LEFT_WALL_X + CONFIG.CAR_HALF_WIDTH;
    TRACK.maxCarX = last.x + last.width - CONFIG.RIGHT_WALL_OFFSET - CONFIG.CAR_HALF_WIDTH;
    TRACK.maxCameraX = Math.max(0, last.x + last.width - CONFIG.WIDTH);

    resetVehicle(true);
    showNotice(cfg.name, 1.4);
    updateStatusBadge();
  }

  function updateStatusBadge() {
    if (!state.ui.screenStatus) return;
    let nextText;
    if (state.screen === "title") {
      nextText = `${LEVEL_CONFIGS[state.level].name}`;
    } else if (state.screen === "paused") {
      nextText = "PAUSED • P / ESC TO RESUME";
    } else if (state.screen === "won") {
      nextText = "FINISH! • R / ENTER TO REPLAY";
    } else if (state.screen === "lost") {
      nextText = "CRASHED • R / ENTER TO RETRY";
    } else if (state.car.splashed) {
      nextText = "WATER HAZARD • RESPAWNING";
    } else if (state.car.braking) {
      nextText = "BRAKING • S / ↓";
    } else if (state.car.reversing) {
      nextText = "REVERSE • A / ←";
    } else if (state.car.boosting) {
      nextText = "NITRO BOOST • ACTIVE";
    } else if (!state.car.grounded) {
      nextText = "AIRBORNE • MIND THE GAP";
    } else {
      nextText = "DRIVING • WASD / ARROWS";
    }
    if (state.ui._lastStatusText !== nextText) {
      state.ui._lastStatusText = nextText;
      state.ui.screenStatus.textContent = nextText;
    }
  }

  function showNotice(text, duration = 1.6) {
    state.noticeText = text;
    state.noticeTimer = duration;
  }

  function resetVehicle(keepMessage = false) {
    const c = state.car;
    c.x = TRACK.carSpawnX;
    c.y = TRACK.carSpawnY;
    c.vx = 0;
    c.vy = 0;
    c.angle = 0;
    c.pitchOffset = 0;
    c.wheelAngle = 0;
    c.grounded = true;
    c.braking = false;
    c.boosting = false;
    c.throttleActive = false;
    c.reversing = false;
    c.nitro = 1;
    c.splashed = false;
    c.respawnTimer = 0;
    c.maxXReached = TRACK.carSpawnX;
    c.speedKmh = 0;
    c.hitWallFlash = 0;
    state.score = 0;
    state.raceTime = 0;
    state.levelTimeLeft = LEVEL_CONFIGS[state.level].timeLimit || null;
    state.lossReason = "water";
    state.bridgesCrossed = 0;
    state.bonusScore = 0;
    state.cameraOverrideX = null;
    state.targetCameraX = 0;
    state.particles.length = 0;
    state.skidMarks.length = 0;
    resetBridges();

    if (!keepMessage) {
      showNotice("RESET TO START", 1.0);
    }
    updateStatusBadge();
  }

  function triggerWinState() {
    if (state.screen !== "playing") return;
    state.screen = "won";
    state.bonusScore += 500;
    state.score += 500;
    if (state.score > state.bestScore) state.bestScore = state.score;
    state.car.boosting = false;
    state.car.throttleActive = false;
    for (let i = 0; i < 28; i++) {
      spawnParticle(
        state.car.x + (Math.random() - 0.5) * 140,
        state.car.y - 40,
        (Math.random() - 0.5) * 260,
        -180 - Math.random() * 240,
        4 + Math.random() * 4,
        0.9 + Math.random() * 0.5,
        i % 3 === 0 ? "#fde047" : i % 3 === 1 ? "#38bdf8" : "#4ade80",
        420
      );
    }
    triggerCameraShake(3.5, 0.2);
    updateStatusBadge();
  }

  function triggerLossState(reason = "water") {
    if (state.screen !== "playing") return;
    state.screen = "lost";
    state.lossReason = reason;
    state.car.vx = 0;
    state.car.vy = 0;
    if (reason === "water") {
      state.car.splashed = true;
      state.car.surfaceType = "water";
      state.car.activeBridgeIndex = null;
      spawnWaterSplash(state.car.x, CONFIG.WATER_Y + 26);
    }
    triggerCameraShake(5.5, 0.28);
    updateStatusBadge();
  }

  function formatNumber(value, width) {
    return String(Math.floor(Math.max(0, value))).padStart(width, "0");
  }

  function setScreen(nextScreen) {
    state.screen = nextScreen;
    const isTitle = nextScreen === "title";

    if (state.ui.titleOverlay) {
      state.ui.titleOverlay.classList.toggle("is-hidden", !isTitle);
    }

    if (isTitle) {
      resetVehicle(true);
      state.noticeTimer = 0;
    } else if (nextScreen === "playing") {
      state.cameraOverrideX = null;
      if (state.raceTime === 0) {
        showNotice("GO!", 1.1);
      }
    }
    updateStatusBadge();
  }

  function updateHudReadout() {
    const distanceMeters = Math.max(
      0,
      Math.round((state.car.x - TRACK.carSpawnX) / CONFIG.PIXELS_PER_METER)
    );
    const totalMeters = Math.round((TRACK.finishX - TRACK.carSpawnX) / CONFIG.PIXELS_PER_METER);

    const cache = state.ui._hudCache || (state.ui._hudCache = {});

    if (state.ui.hudLevel) {
      const val = formatNumber(state.level, 2);
      if (cache.level !== val) {
        cache.level = val;
        state.ui.hudLevel.textContent = val;
      }
    }
    if (state.ui.hudTime) {
      const displayTime = state.levelTimeLeft !== null ? state.levelTimeLeft : state.raceTime;
      const val = `${Math.max(0, displayTime).toFixed(1)}<small>s</small>`;
      if (cache.time !== val) {
        cache.time = val;
        state.ui.hudTime.innerHTML = val;
      }
    }
    if (state.ui.hudDistance) {
      const val = `${formatNumber(Math.min(distanceMeters, totalMeters), 4)}<small>m</small>`;
      if (cache.distance !== val) {
        cache.distance = val;
        state.ui.hudDistance.innerHTML = val;
      }
    }
    if (state.ui.hudSpeed) {
      const val = `${Math.round(Math.abs(state.car.speedKmh))}<small>km/h</small>`;
      if (cache.speed !== val) {
        cache.speed = val;
        state.ui.hudSpeed.innerHTML = val;
      }
    }
    if (state.ui.hudScore) {
      const val = formatNumber(state.score, 5);
      if (cache.score !== val) {
        cache.score = val;
        state.ui.hudScore.textContent = val;
      }
    }
    if (state.ui.hudBest) {
      const val = formatNumber(state.bestScore, 5);
      if (cache.best !== val) {
        cache.best = val;
        state.ui.hudBest.textContent = val;
      }
    }
  }

  // =========================================================================
  // Particle Effects
  // =========================================================================
  function spawnParticle(x, y, vx, vy, size, life, color, gravity = 0) {
    if (state.particles.length > 90) {
      state.particles.shift();
    }
    state.particles.push({
      x,
      y,
      vx,
      vy,
      size,
      life,
      maxLife: life,
      color,
      gravity,
    });
  }

  function spawnWaterSplash(x, y) {
    for (let i = 0; i < 24; i++) {
      const spread = (Math.random() - 0.5) * 320;
      const upVel = -(180 + Math.random() * 290);
      const size = 3 + Math.random() * 5.5;
      const color = i % 3 === 0 ? "#e0f2fe" : "#38bdf8";
      spawnParticle(x + (Math.random() - 0.5) * 70, y, spread, upVel, size, 0.55 + Math.random() * 0.45, color, 680);
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function drawParticles(ctx) {
    ctx.save();
    for (const p of state.particles) {
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.55 + 0.45 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // =========================================================================
  // Temporary Bridge System
  // =========================================================================
  function resetBridges() {
    state.bridges = createInitialBridges();
    state.targetBridgeIndex = null;
    state.pulseRings.length = 0;
    state.floatingTexts.length = 0;
    state.bridgeKeyFlash = 0;
    state.shakeTime = 0;
    state.shakeIntensity = 0;
  }

  function spawnPulseRing(x, y, maxRadius, color, duration = 0.48) {
    state.pulseRings.push({
      x,
      y,
      radius: 6,
      maxRadius,
      life: duration,
      maxLife: duration,
      color,
    });
  }

  function spawnFloatingText(x, y, text, color = "#7dd3fc", duration = 0.95) {
    state.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: duration,
      maxLife: duration,
    });
  }

  function triggerCameraShake(intensity = 3.2, duration = 0.18) {
    state.shakeIntensity = Math.max(state.shakeIntensity, intensity);
    state.shakeTime = Math.max(state.shakeTime, duration);
  }

  function updateBridgeFX(dt) {
    if (state.bridgeKeyFlash > 0) {
      state.bridgeKeyFlash = Math.max(0, state.bridgeKeyFlash - dt);
    }
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
      if (state.shakeTime === 0) state.shakeIntensity = 0;
    }

    for (let i = state.pulseRings.length - 1; i >= 0; i--) {
      const r = state.pulseRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        state.pulseRings.splice(i, 1);
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.radius = 6 + (r.maxRadius - 6) * easeOutCubic(p);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 34 * dt;
    }
  }

  function drawBridgeFX(ctx) {
    ctx.save();
    for (const r of state.pulseRings) {
      const alpha = clamp(r.life / r.maxLife, 0, 1);
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 2.5 * alpha + 0.8;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 13px "Cascadia Mono", Consolas, monospace';
    for (const ft of state.floatingTexts) {
      const alpha = clamp(ft.life / (ft.maxLife * 0.55), 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(8, 15, 29, 0.72)";
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  function isBridgeDrivable(bridge) {
    return (
      (bridge.status === "deploying" && bridge.progress >= 0.85) ||
      bridge.status === "active" ||
      bridge.status === "warning"
    );
  }

  function getBridgeSurfaceYAt(bridge, x) {
    const { gap } = bridge;
    const t = clamp((x - gap.x) / gap.width, 0, 1);
    return gap.leftY + (gap.rightY - gap.leftY) * t;
  }

  function findBestBridgeToTrigger() {
    const carX = state.car.x;
    let best = null;
    let bestScore = Infinity;

    for (const b of state.bridges) {
      if (b.status === "retracting" || b.status === "cooldown") continue;

      const gapCenter = b.gap.x + b.gap.width * 0.5;
      const distAhead = gapCenter - carX;
      // Allow triggering upcoming gaps within range, or a gap directly beside the car
      if (distAhead < -b.gap.width * 0.9 || distAhead > CONFIG.BRIDGE_TRIGGER_RANGE) {
        continue;
      }

      // Strongly prefer inactive bridges ahead of the car
      const priorityBias = b.status === "inactive" ? 0 : 10000;
      const metric = Math.abs(distAhead) + priorityBias;
      if (metric < bestScore) {
        bestScore = metric;
        best = b;
      }
    }
    return best;
  }

  function spawnBridgeLockSparks(x, y) {
    for (let i = 0; i < 14; i++) {
      spawnParticle(
        x,
        y + (Math.random() - 0.5) * 14,
        -60 - Math.random() * 160,
        -110 - Math.random() * 130,
        2.8 + Math.random() * 2.2,
        0.26 + Math.random() * 0.22,
        i % 2 === 0 ? "#7dd3fc" : "#fef08a",
        480
      );
    }
  }

  function activateBridge(bridge, isRefresh = false) {
    if (!bridge) return false;
    state.bridgeKeyFlash = 0.28;
    const midX = bridge.gap.x + bridge.gap.width * 0.5;
    const topY = Math.min(bridge.gap.leftY, bridge.gap.rightY) - 56;

    if (bridge.status === "cooldown" || bridge.status === "retracting") {
      bridge.badgeShake = 0.28;
      spawnFloatingText(midX, topY, "RECHARGING", "#fbbf24", 0.75);
      showNotice(`BRIDGE ${bridge.index} RECHARGING`, 0.85);
      return false;
    }
    if (bridge.status === "inactive") {
      bridge.status = "deploying";
      bridge.rawProgress = 0;
      bridge.progress = 0;
      bridge.timer = 0;
      bridge.flashTimer = 0.28;
      bridge.waveProgress = 0;
      spawnBridgeLockSparks(bridge.gap.x + 10, bridge.gap.leftY + 10);
      spawnPulseRing(bridge.gap.x + 4, bridge.gap.leftY + 10, 64, "#38bdf8", 0.48);
      spawnFloatingText(midX, topY, "DEPLOYING...", "#7dd3fc", 0.72);
      showNotice(`BRIDGE ${bridge.index} DEPLOYED!`, 0.95);
      return true;
    }
    if (isRefresh && (bridge.status === "active" || bridge.status === "warning")) {
      bridge.badgeShake = 0.16;
      spawnPulseRing(midX, (bridge.gap.leftY + bridge.gap.rightY) / 2, 46, "#7dd3fc", 0.34);
      showNotice(`BRIDGE ${bridge.index} ACTIVE`, 0.65);
      return false;
    }
    return false;
  }

  function triggerNearestBridge() {
    if (state.screen === "title") {
      setScreen("playing");
    }
    if (state.car.splashed) return;

    const target = findBestBridgeToTrigger();
    if (target) {
      activateBridge(target, true);
      updateStatusBadge();
      return;
    }

    // Fallback: check if any nearby bridge is on cooldown so player gets clear feedback
    const nearest = state.bridges.find((b) => {
      const gapCenter = b.gap.x + b.gap.width * 0.5;
      const d = gapCenter - state.car.x;
      return d >= -b.gap.width && d <= CONFIG.BRIDGE_TRIGGER_RANGE;
    });
    if (nearest && (nearest.status === "cooldown" || nearest.status === "retracting")) {
      showNotice(`BRIDGE ${nearest.index} RECHARGING`, 0.85);
    } else {
      showNotice("DRIVE CLOSER TO A GAP", 0.9);
    }
  }

  function triggerBridgeByNumber(bridgeNumber) {
    if (state.screen === "title") {
      setScreen("playing");
    }
    const bridge = state.bridges.find((b) => b.index === bridgeNumber);
    if (bridge) {
      activateBridge(bridge, true);
      updateStatusBadge();
    }
  }

  function updateMovingPlatforms(dt) {
    let anyMoved = false;
    for (const p of TRACK.platforms) {
      if (!p.motion) {
        p.dx = 0;
        p.dy = 0;
        continue;
      }
      const oldX = p.x;
      const oldY = p.y;
      const offset = Math.sin(state.elapsed * p.motion.speed + p.motion.phase) * p.motion.amp;
      if (p.motion.axis === "y") {
        p.y = p.baseY + offset;
      } else {
        p.x = p.baseX + offset;
      }
      p.dx = p.x - oldX;
      p.dy = p.y - oldY;
      if (p.dx !== 0 || p.dy !== 0) anyMoved = true;
    }

    if (!anyMoved) return;

    // Keep derived gaps and active bridge endpoints locked to moving platforms
    for (let i = 0; i < TRACK.gaps.length; i++) {
      const left = TRACK.platforms[i];
      const right = TRACK.platforms[i + 1];
      const g = TRACK.gaps[i];
      g.x = left.x + left.width;
      g.width = right.x - g.x;
      g.leftY = left.y;
      g.rightY = right.y;
      g.spanMeters = Math.round(g.width / CONFIG.PIXELS_PER_METER);
      if (state.bridges[i]) {
        state.bridges[i].slopeAngle = Math.atan2(g.rightY - g.leftY, g.width);
      }
    }
  }

  function updateBridges(dt) {
    const candidate = findBestBridgeToTrigger();
    state.targetBridgeIndex = candidate && candidate.status === "inactive" ? candidate.index : null;

    for (const b of state.bridges) {
      if (b.flashTimer > 0) {
        b.flashTimer = Math.max(0, b.flashTimer - dt);
      }
      if (b.lockBounce > 0) {
        b.lockBounce = Math.max(0, b.lockBounce - dt * 4.2);
      }
      if (b.badgeShake > 0) {
        b.badgeShake = Math.max(0, b.badgeShake - dt);
      }
      if (b.waveProgress < 1) {
        b.waveProgress = Math.min(1, b.waveProgress + dt * 1.9);
      }

      const midX = b.gap.x + b.gap.width * 0.5;
      const topY = Math.min(b.gap.leftY, b.gap.rightY) - 56;

      if (b.status === "deploying") {
        b.rawProgress += dt / CONFIG.BRIDGE_DEPLOY_TIME;
        if (b.rawProgress >= 1) {
          b.rawProgress = 1;
          b.progress = 1;
          b.status = "active";
          b.timer = CONFIG.BRIDGE_ACTIVE_TIME;
          b.lastWholeSecond = Math.ceil(CONFIG.BRIDGE_ACTIVE_TIME);
          b.flashTimer = 0.34;
          b.lockBounce = 1.0;
          b.waveProgress = 0;
          spawnBridgeLockSparks(b.gap.x + b.gap.width - 6, b.gap.rightY + 10);
          spawnPulseRing(b.gap.x + b.gap.width - 2, b.gap.rightY + 10, 74, "#4ade80", 0.52);
          spawnFloatingText(midX, topY, "LOCKED ✓", "#4ade80", 0.85);
          triggerCameraShake(3.2, 0.16);
        } else {
          b.progress = easeOutCubic(b.rawProgress);
        }
      } else if (b.status === "active") {
        b.timer -= dt;
        const whole = Math.ceil(b.timer);
        if (whole <= 3 && whole >= 1 && whole < b.lastWholeSecond) {
          b.lastWholeSecond = whole;
          spawnFloatingText(midX, topY, `${whole}`, "#7dd3fc", 0.55);
        }
        if (b.timer <= CONFIG.BRIDGE_WARNING_TIME) {
          b.status = "warning";
          spawnFloatingText(midX, topY, "CLOSING!", "#fb923c", 0.85);
        }
      } else if (b.status === "warning") {
        b.timer -= dt;
        const whole = Math.ceil(b.timer);
        if (whole <= 3 && whole >= 1 && whole < b.lastWholeSecond) {
          b.lastWholeSecond = whole;
          spawnFloatingText(midX, topY, `${whole}`, "#fca5a5", 0.55);
          spawnPulseRing(midX, (b.gap.leftY + b.gap.rightY) / 2, 42, "#ef4444", 0.32);
        }
        if (b.timer <= 0) {
          b.timer = 0;
          b.status = "retracting";
          b.rawProgress = 1;
          b.waveProgress = 0;
          spawnPulseRing(b.gap.x + b.gap.width - 4, b.gap.rightY + 10, 52, "#ef4444", 0.42);
          showNotice(`BRIDGE ${b.index} RETRACTING!`, 0.95);
        }
      } else if (b.status === "retracting") {
        b.rawProgress -= dt / CONFIG.BRIDGE_RETRACT_TIME;
        if (b.rawProgress <= 0) {
          b.rawProgress = 0;
          b.progress = 0;
          b.status = "cooldown";
          b.timer = CONFIG.BRIDGE_COOLDOWN_TIME;
          spawnPulseRing(b.gap.x + 4, b.gap.leftY + 10, 44, "#94a3b8", 0.36);
          spawnFloatingText(midX, topY, "RETRACTED", "#cbd5e1", 0.72);
        } else {
          b.progress = easeInCubic(b.rawProgress);
        }
      } else if (b.status === "cooldown") {
        b.timer -= dt;
        if (b.timer <= 0) {
          b.timer = 0;
          b.status = "inactive";
          spawnPulseRing(b.gap.x + 4, b.gap.leftY + 10, 32, "#38bdf8", 0.34);
        }
      }
    }
  }

  // =========================================================================
  // Platform Lookup & Basic Vehicle Physics
  // =========================================================================
  function getPlatformUnderCar(carX, prevY) {
    const leftWheel = carX - 30;
    const rightWheel = carX + 30;
    let bestSupport = null;

    // 1. Permanent racing platforms
    for (const p of TRACK.platforms) {
      if (rightWheel >= p.x && leftWheel <= p.x + p.width) {
        const surfaceY = p.y + CONFIG.CAR_ROAD_RIDE_HEIGHT;
        if (prevY <= surfaceY + 26) {
          const candidate = { surfaceY, slopeAngle: 0, type: "platform", id: p.id, platform: p };
          if (!bestSupport || candidate.surfaceY < bestSupport.surfaceY) {
            bestSupport = candidate;
          }
        }
      }
    }

    // 2. Temporary deployed bridges (including sloped elevation transitions)
    for (const b of state.bridges) {
      if (!isBridgeDrivable(b)) continue;
      const g = b.gap;
      if (rightWheel >= g.x - 10 && leftWheel <= g.x + g.width + 10) {
        const surfaceY = getBridgeSurfaceYAt(b, carX) + CONFIG.CAR_ROAD_RIDE_HEIGHT;
        if (prevY <= surfaceY + 32) {
          const candidate = {
            surfaceY,
            slopeAngle: b.slopeAngle,
            type: "bridge",
            bridge: b,
          };
          // Prefer bridge smoothly when car center is inside the gap or higher than overlapping deck lip
          const carInsideGap = carX >= g.x && carX <= g.x + g.width;
          if (!bestSupport || carInsideGap || candidate.surfaceY < bestSupport.surfaceY) {
            bestSupport = candidate;
          }
        }
      }
    }

    return bestSupport;
  }

  function addSkidMark(x, y, width, alpha = 0.45) {
    if (state.skidMarks.length > 75) {
      state.skidMarks.shift();
    }
    state.skidMarks.push({ x, y, width, alpha });
  }

  function spawnWallSparks(x, y, dir) {
    for (let i = 0; i < 8; i++) {
      spawnParticle(
        x,
        y - 10 + (Math.random() - 0.5) * 14,
        dir * (80 + Math.random() * 140),
        -70 - Math.random() * 120,
        2.6 + Math.random() * 2,
        0.22 + Math.random() * 0.16,
        i % 2 === 0 ? "#fef08a" : "#fb923c",
        460
      );
    }
  }

  function updateSkidMarks(dt) {
    for (let i = state.skidMarks.length - 1; i >= 0; i--) {
      state.skidMarks[i].alpha -= dt * 0.12;
      if (state.skidMarks[i].alpha <= 0.02) {
        state.skidMarks.splice(i, 1);
      }
    }
  }

  function drawSkidMarks(ctx) {
    ctx.save();
    for (const m of state.skidMarks) {
      ctx.fillStyle = `rgba(8, 11, 18, ${m.alpha.toFixed(3)})`;
      ctx.fillRect(m.x, m.y, m.width, 4);
    }
    ctx.restore();
  }

  function updateVehicle(dt) {
    const c = state.car;

    if (c.hitWallFlash > 0) {
      c.hitWallFlash = Math.max(0, c.hitWallFlash - dt);
    }

    // Splash respawn countdown
    if (c.splashed) {
      c.respawnTimer -= dt;
      c.speedKmh = 0;
      state.controlsActive.accel = false;
      state.controlsActive.brake = false;
      state.controlsActive.reverse = false;
      state.controlsActive.boost = false;
      if (c.respawnTimer <= 0) {
        resetVehicle(true);
        showNotice("RESPAWNED AT START", 1.1);
      }
      return;
    }

    const wantForward = state.keys.right || state.keys.up;
    const wantLeft = state.keys.left;
    const wantBrake = state.keys.down;
    const wantBoost = state.keys.boost;

    c.braking = false;
    c.boosting = false;
    c.throttleActive = false;
    c.reversing = false;

    if (c.grounded) {
      // Dedicated brake key (S / ArrowDown) always takes highest priority
      if (wantBrake) {
        c.braking = Math.abs(c.vx) > 8;
        if (c.vx > 0) {
          c.vx = Math.max(0, c.vx - CONFIG.CAR_BRAKE_DECEL * dt);
        } else if (c.vx < 0) {
          c.vx = Math.min(0, c.vx + CONFIG.CAR_BRAKE_DECEL * dt);
        }
      } else if (wantLeft && !wantForward) {
        // Left key brakes sharply when moving forward, then reverses smoothly
        if (c.vx > 18) {
          c.braking = true;
          c.vx = Math.max(0, c.vx - CONFIG.CAR_BRAKE_DECEL * dt);
        } else {
          c.reversing = true;
          c.vx = Math.max(CONFIG.CAR_MAX_REVERSE, c.vx - CONFIG.CAR_REVERSE_ACCEL * dt);
        }
      } else if (wantForward && !wantLeft) {
        c.throttleActive = true;
        if (wantBoost && c.nitro > 0.04) {
          c.boosting = true;
          c.nitro = Math.max(0, c.nitro - CONFIG.NITRO_DRAIN_RATE * dt);
        }
        // Subtle torque curve: punchy launch from low speed, smooth taper near top speed
        const maxSpeed = c.boosting ? CONFIG.CAR_BOOST_MAX_SPEED : CONFIG.CAR_MAX_SPEED;
        const baseAccel = c.boosting ? CONFIG.CAR_BOOST_ACCEL : CONFIG.CAR_ACCEL;
        const speedRatio = clamp(c.vx / maxSpeed, 0, 1);
        const torqueFactor = c.boosting ? 1.0 : 1.18 - speedRatio * 0.42;
        c.vx = Math.min(c.vx + baseAccel * torqueFactor * dt, maxSpeed);
      } else {
        // Gentle rolling friction when coasting
        if (c.vx > 0) {
          c.vx = Math.max(0, c.vx - CONFIG.CAR_FRICTION * dt);
        } else if (c.vx < 0) {
          c.vx = Math.min(0, c.vx + CONFIG.CAR_FRICTION * dt);
        }
      }
    } else {
      // Airborne air drag + subtle pitch control
      c.vx *= Math.pow(0.97, dt * 60);
      c.vy += CONFIG.GRAVITY * dt;
    }

    // Recharge nitro steadily when not actively boosting
    if (!c.boosting) {
      c.nitro = Math.min(1, c.nitro + CONFIG.NITRO_RECHARGE_RATE * dt);
    }

    // Update live HUD control indicator state
    state.controlsActive.accel = c.throttleActive;
    state.controlsActive.brake = c.braking;
    state.controlsActive.reverse = c.reversing;
    state.controlsActive.boost = c.boosting;

    // Integrate position
    const prevX = c.x;
    const prevY = c.y;
    c.x += c.vx * dt;
    c.y += c.vy * dt;

    // Hard horizontal movement boundaries (start abutment & finish safety wall)
    if (c.x < TRACK.minCarX) {
      const impactSpeed = Math.abs(c.vx);
      c.x = TRACK.minCarX;
      c.vx = impactSpeed > 90 ? impactSpeed * 0.18 : 0;
      if (impactSpeed > 110) {
        c.hitWallFlash = 0.25;
        spawnWallSparks(TRACK.minCarX - CONFIG.CAR_HALF_WIDTH + 6, c.y - 6, 1);
        showNotice("START BOUNDARY", 0.75);
      }
    } else if (c.x > TRACK.maxCarX) {
      const impactSpeed = Math.abs(c.vx);
      c.x = TRACK.maxCarX;
      c.vx = impactSpeed > 90 ? -impactSpeed * 0.2 : 0;
      if (impactSpeed > 110) {
        c.hitWallFlash = 0.25;
        spawnWallSparks(TRACK.maxCarX + CONFIG.CAR_HALF_WIDTH - 6, c.y - 6, -1);
        showNotice("TRACK END BOUNDARY", 0.85);
      }
    }

    // Ground collision check against track platforms & active temporary bridges
    const support = getPlatformUnderCar(c.x, prevY);
    const groundSlope = support ? support.slopeAngle : 0;
    if (support && c.y >= support.surfaceY - (c.grounded ? 12 : 0) && c.vy >= 0) {
      c.y = support.surfaceY;
      c.vy = 0;
      c.grounded = true;
      c.surfaceType = support.type;
      c.activeBridgeIndex = support.type === "bridge" && support.bridge ? support.bridge.index : null;
      if (support.type === "platform" && support.platform && support.platform.dx) {
        c.x += support.platform.dx;
      }
      if (support.type === "bridge" && support.bridge) {
        if (!support.bridge.carCrossed) {
          support.bridge.carCrossed = true;
          state.bridgesCrossed += 1;
          state.bonusScore += 250;
          state.score += 250;
          if (state.score > state.bestScore) state.bestScore = state.score;
          spawnFloatingText(
            c.x,
            c.y - 54,
            `+250 BRIDGE ${support.bridge.index}`,
            "#4ade80",
            1.1
          );
        }
      }
    } else if (!support) {
      c.grounded = false;
      c.surfaceType = "air";
      c.activeBridgeIndex = null;

      // Side abutment collision: prevent a falling car from tunneling into platform sides
      for (const p of TRACK.platforms) {
        const deckSurfaceY = p.y + CONFIG.CAR_ROAD_RIDE_HEIGHT;
        const deckBottomY = p.y + CONFIG.ROAD_HEIGHT + CONFIG.GIRDER_HEIGHT + 16;
        if (c.y > deckSurfaceY + 28 && c.y - 26 < deckBottomY) {
          const hitRightEdge = prevX <= p.x - 28 && c.x + 28 >= p.x && c.vx > 0;
          const hitLeftEdge = prevX >= p.x + p.width + 28 && c.x - 28 <= p.x + p.width && c.vx < 0;
          if (hitRightEdge) {
            c.x = p.x - 28;
            c.vx = -Math.max(40, Math.abs(c.vx) * 0.25);
            spawnWallSparks(p.x, c.y - 8, -1);
          } else if (hitLeftEdge) {
            c.x = p.x + p.width + 28;
            c.vx = Math.max(40, Math.abs(c.vx) * 0.25);
            spawnWallSparks(p.x + p.width, c.y - 8, 1);
          }
        }
      }
    }

    // Upper vertical safety ceiling
    if (c.y < 120) {
      c.y = 120;
      if (c.vy < 0) c.vy = 0;
    }

    // Check water hazard splash -> LOST state
    if (!c.grounded && c.y > CONFIG.WATER_Y + 34) {
      triggerLossState();
      return;
    }

    // Check finish line crossing -> WON state
    if (c.x >= TRACK.finishX) {
      triggerWinState();
      return;
    }

    // Wheel rotation directly follows horizontal distance traveled
    c.wheelAngle += (c.vx * dt) / CONFIG.CAR_WHEEL_RADIUS;
    c.speedKmh = c.vx * CONFIG.KMH_SCALE;

    // Dynamic chassis pitch (tracks sloped bridges + subtle air pitch trim)
    let targetAngle = groundSlope;
    if (!c.grounded) {
      const airTrim = (wantForward ? 0.08 : 0) - (wantLeft ? 0.08 : 0);
      targetAngle = clamp(c.vy / 850 + airTrim, -0.22, 0.36);
    } else if (c.braking) {
      targetAngle += 0.036;
    } else if (c.boosting) {
      targetAngle -= 0.032;
    } else if (c.throttleActive && c.vx < CONFIG.CAR_MAX_SPEED - 15) {
      targetAngle -= 0.016;
    }
    c.angle += (targetAngle - c.angle) * Math.min(1, dt * 12);

    // Track progress score based on furthest distance forward
    if (c.x > c.maxXReached) {
      c.maxXReached = c.x;
      const distMeters = Math.max(0, (c.maxXReached - TRACK.carSpawnX) / CONFIG.PIXELS_PER_METER);
      state.score = Math.round(distMeters * 10) + state.bonusScore;
      if (state.score > state.bestScore) {
        state.bestScore = state.score;
      }
    }

    // Tire skid marks on hard braking
    if (c.grounded && c.braking && Math.abs(c.vx) > 120) {
      addSkidMark(c.x - CONFIG.CAR_WHEEL_OFFSET_X - 8, c.y + 8, Math.max(10, Math.abs(c.vx) * dt * 1.4), 0.48);
      addSkidMark(c.x + CONFIG.CAR_WHEEL_OFFSET_X - 8, c.y + 8, Math.max(8, Math.abs(c.vx) * dt * 1.1), 0.28);
    }

    // Emit subtle tire dust / boost sparks
    state.particleSpawnAccum += dt;
    if (c.grounded && state.particleSpawnAccum >= 0.045) {
      if ((c.throttleActive && Math.abs(c.vx) > 25) || c.braking || c.reversing) {
        state.particleSpawnAccum = 0;
        const smokeColor = c.boosting
          ? "rgba(56, 189, 248, 0.85)"
          : c.braking
            ? "rgba(226, 232, 240, 0.62)"
            : "rgba(203, 213, 225, 0.32)";
        spawnParticle(
          c.x + (c.reversing ? 56 : -58),
          c.y + 4,
          -c.vx * 0.12 - (c.reversing ? -30 : 20 + Math.random() * 40),
          -18 - Math.random() * 24,
          c.boosting ? 4.2 : c.braking ? 6 : 5,
          0.32 + Math.random() * 0.18,
          smokeColor,
          -18
        );
      }
    }
  }

  // =========================================================================
  // Main Update Loop
  // =========================================================================
  function update(dt) {
    state.elapsed += dt;

    if (state.noticeTimer > 0) {
      state.noticeTimer = Math.max(0, state.noticeTimer - dt);
    }

    if (state.screen === "playing") {
      state.raceTime += dt;
      if (state.levelTimeLeft !== null) {
        state.levelTimeLeft -= dt;
        if (state.levelTimeLeft <= 0) {
          state.levelTimeLeft = 0;
          triggerLossState("timeout");
          return;
        }
      }
      updateMovingPlatforms(dt);
      updateBridges(dt);
      updateVehicle(dt);

      // Clear minimap peek if player actively drives
      if (
        state.keys.left ||
        state.keys.right ||
        state.keys.up ||
        state.keys.down ||
        state.keys.boost
      ) {
        state.cameraOverrideX = null;
      }

      if (state.cameraOverrideX != null) {
        state.targetCameraX = state.cameraOverrideX;
      } else {
        // Keep car near left-third with dynamic forward look-ahead
        const lookAhead = clamp(state.car.vx * 0.3, -40, 150);
        state.targetCameraX = clamp(
          state.car.x - CONFIG.WIDTH * 0.28 + lookAhead,
          0,
          TRACK.maxCameraX
        );
      }
      updateStatusBadge();
    } else {
      state.targetCameraX = 0;
    }

    const smooth = 1 - Math.exp(-7.5 * dt);
    state.cameraX += (state.targetCameraX - state.cameraX) * smooth;

    updateSkidMarks(dt);
    updateBridgeFX(dt);
    updateParticles(dt);
    updateHudReadout();
  }

  // =========================================================================
  // Background Scenery Rendering
  // =========================================================================
  function drawSky(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, CONFIG.HORIZON_Y);
    sky.addColorStop(0, "#081229");
    sky.addColorStop(0.32, "#13264c");
    sky.addColorStop(0.62, "#2f355c");
    sky.addColorStop(0.84, "#a64c43");
    sky.addColorStop(1, "#f4a259");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HORIZON_Y + 4);

    ctx.save();
    for (const s of SCENE_DATA.stars) {
      const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(state.elapsed * s.speed + s.phase));
      ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const sunX = CONFIG.WIDTH * 0.5 - state.cameraX * 0.025 + 48;
    const sunY = CONFIG.HORIZON_Y - 12;

    const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 290);
    halo.addColorStop(0, "rgba(255, 236, 179, 0.82)");
    halo.addColorStop(0.28, "rgba(251, 146, 60, 0.4)");
    halo.addColorStop(0.65, "rgba(234, 88, 12, 0.12)");
    halo.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 290, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, 72, Math.PI, 0);
    ctx.lineTo(sunX + 72, CONFIG.HORIZON_Y + 4);
    ctx.lineTo(sunX - 72, CONFIG.HORIZON_Y + 4);
    ctx.closePath();
    ctx.clip();

    const sunGrad = ctx.createLinearGradient(0, sunY - 72, 0, CONFIG.HORIZON_Y);
    sunGrad.addColorStop(0, "#fef08a");
    sunGrad.addColorStop(0.55, "#fb923c");
    sunGrad.addColorStop(1, "#ef4444");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - 76, sunY - 76, 152, 98);

    ctx.fillStyle = "rgba(166, 76, 67, 0.5)";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(sunX - 76, sunY - 28 + i * 10, 152, 2 + i * 0.6);
    }
    ctx.restore();
  }

  function drawClouds(ctx) {
    ctx.save();
    const wrapW = CONFIG.WIDTH + 260;
    for (const c of SCENE_DATA.clouds) {
      const rawX = c.x + state.elapsed * c.speed - state.cameraX * 0.08;
      const x = (((rawX % wrapW) + wrapW) % wrapW) - 130;
      const y = c.y;
      const s = c.scale;

      ctx.fillStyle = "rgba(254, 215, 170, 0.14)";
      ctx.beginPath();
      ctx.ellipse(x, y, 66 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 28 * s, y - 6 * s, 38 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 26 * s, y - 4 * s, 44 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(253, 186, 116, 0.1)";
      ctx.beginPath();
      ctx.ellipse(x, y + 6 * s, 58 * s, 6 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMountains(ctx) {
    const farShift = -(state.cameraX * 0.12) % CONFIG.WIDTH;
    ctx.fillStyle = "#1c2440";
    for (let rep = -1; rep <= 1; rep++) {
      const ox = farShift + rep * CONFIG.WIDTH;
      ctx.beginPath();
      ctx.moveTo(ox, CONFIG.HORIZON_Y);
      const pts = [
        [0, 390], [120, 348], [240, 380], [360, 338], [490, 388],
        [640, 408], [760, 390], [890, 344], [1020, 376], [1150, 334], [1280, 390],
      ];
      for (const [px, py] of pts) {
        ctx.lineTo(ox + px, py);
      }
      ctx.lineTo(ox + CONFIG.WIDTH, CONFIG.HORIZON_Y + 4);
      ctx.closePath();
      ctx.fill();
    }

    const nearShift = -(state.cameraX * 0.22) % CONFIG.WIDTH;
    ctx.fillStyle = "#111a31";
    for (let rep = -1; rep <= 1; rep++) {
      const ox = nearShift + rep * CONFIG.WIDTH;
      ctx.beginPath();
      ctx.moveTo(ox, CONFIG.HORIZON_Y);
      const pts = [
        [0, 412], [150, 388], [300, 414], [430, 424],
        [860, 424], [1000, 398], [1140, 384], [1280, 412],
      ];
      for (const [px, py] of pts) {
        ctx.lineTo(ox + px, py);
      }
      ctx.lineTo(ox + CONFIG.WIDTH, CONFIG.HORIZON_Y + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawSkyline(ctx) {
    const shift = -(state.cameraX * 0.28) % CONFIG.WIDTH;
    const drawGroup = (blocks, offsetX) => {
      for (const b of blocks) {
        const bx = b.x + offsetX;
        if (bx + b.w < -20 || bx > CONFIG.WIDTH + 20) continue;
        const top = CONFIG.HORIZON_Y - b.h;
        ctx.fillStyle = "#0e172a";
        ctx.fillRect(bx, top, b.w, b.h + 4);
        ctx.fillStyle = "rgba(251, 146, 60, 0.14)";
        ctx.fillRect(bx, top, b.w, 2);

        for (const win of b.windows) {
          ctx.fillStyle = win.warm
            ? "rgba(253, 224, 71, 0.42)"
            : "rgba(56, 189, 248, 0.28)";
          ctx.fillRect(bx + win.cx * b.w - 1.5, top + win.ry * b.h, 3, 4);
        }
      }
    };

    for (let rep = 0; rep <= 1; rep++) {
      const ox = shift + rep * CONFIG.WIDTH;
      drawGroup(SCENE_DATA.cityLeft, ox);
      drawGroup(SCENE_DATA.cityRight, ox);
    }
  }

  function drawWater(ctx) {
    const waterTop = CONFIG.HORIZON_Y;
    const waterH = CONFIG.HEIGHT - waterTop;

    const water = ctx.createLinearGradient(0, waterTop, 0, CONFIG.HEIGHT);
    water.addColorStop(0, "#1f3a5f");
    water.addColorStop(0.32, "#102845");
    water.addColorStop(0.68, "#0a1c33");
    water.addColorStop(1, "#050d1a");
    ctx.fillStyle = water;
    ctx.fillRect(0, waterTop, CONFIG.WIDTH, waterH);

    const sunX = CONFIG.WIDTH * 0.5 - state.cameraX * 0.025 + 48;
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const progress = i / 24;
      const y = waterTop + 6 + progress * (waterH - 16);
      const halfW = (30 + progress * 145) * (0.86 + 0.14 * Math.sin(state.elapsed * 2.2 + i * 0.8));
      const drift = Math.sin(state.elapsed * 1.5 + i * 1.1) * 14;
      const alpha = (1 - progress * 0.72) * 0.42;
      ctx.fillStyle = i < 6
        ? `rgba(254, 240, 138, ${alpha.toFixed(3)})`
        : `rgba(249, 115, 22, ${(alpha * 0.72).toFixed(3)})`;
      ctx.fillRect(sunX - halfW + drift, y, halfW * 2, 2 + progress * 2.4);
    }

    ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
    const wrapW = CONFIG.WIDTH + 240;
    for (let i = 0; i < 16; i++) {
      const y = waterTop + 148 + (i % 8) * 18;
      const rawX = i * 165 - state.cameraX * 0.65 - state.elapsed * (16 + (i % 3) * 8);
      const x = (((rawX % wrapW) + wrapW) % wrapW) - 120;
      ctx.fillRect(x, y, 56 + (i % 4) * 26, 2);
    }
    ctx.restore();
  }

  // =========================================================================
  // Track Rendering (World Space)
  // =========================================================================
  function isVisible(x, width, margin = 140) {
    return x + width + margin >= state.cameraX && x - margin <= state.cameraX + CONFIG.WIDTH;
  }

  function drawSuspensionTower(ctx, tx, deckY) {
    const towerTopY = deckY - 248;

    ctx.fillStyle = "#0b1424";
    ctx.fillRect(tx - 32, deckY + CONFIG.ROAD_HEIGHT, 64, CONFIG.HEIGHT - (deckY + CONFIG.ROAD_HEIGHT));

    ctx.fillStyle = "#16243d";
    ctx.fillRect(tx - 16, towerTopY, 32, deckY - towerTopY);
    ctx.fillStyle = "#223456";
    ctx.fillRect(tx - 16, towerTopY, 10, deckY - towerTopY);

    ctx.fillStyle = "#1d2f4d";
    ctx.fillRect(tx - 26, towerTopY + 36, 52, 11);
    ctx.fillRect(tx - 24, towerTopY + 106, 48, 11);
    ctx.fillRect(tx - 22, towerTopY + 176, 44, 10);

    ctx.save();
    ctx.strokeStyle = "rgba(226, 232, 240, 0.28)";
    ctx.lineWidth = 2;
    for (let i = 1; i <= 5; i++) {
      const span = i * 48;
      ctx.beginPath();
      ctx.moveTo(tx, towerTopY + 18 + i * 16);
      ctx.lineTo(tx - span, deckY - 4);
      ctx.moveTo(tx, towerTopY + 18 + i * 16);
      ctx.lineTo(tx + span, deckY - 4);
      ctx.stroke();
    }
    ctx.restore();

    const pulse = 0.45 + 0.55 * Math.sin(state.elapsed * 4.2 + tx * 0.01);
    ctx.fillStyle = "#334155";
    ctx.fillRect(tx - 2, towerTopY - 18, 4, 18);

    const glow = ctx.createRadialGradient(tx, towerTopY - 19, 1, tx, towerTopY - 19, 24);
    glow.addColorStop(0, `rgba(248, 113, 113, ${pulse.toFixed(3)})`);
    glow.addColorStop(1, "rgba(248, 113, 113, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(tx, towerTopY - 19, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fecaca";
    ctx.beginPath();
    ctx.arc(tx, towerTopY - 19, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHazardStripes(ctx, x, y, w, h) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "#0f172a";
    const stripe = 10;
    for (let sx = x - h; sx < x + w + h; sx += stripe * 2) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + stripe, y + h);
      ctx.lineTo(sx + stripe + h, y);
      ctx.lineTo(sx + h, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawWarningBeacon(ctx, x, y, phaseOffset) {
    const pulse = 0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(state.elapsed * 5.2 + phaseOffset)), 1.5);

    ctx.fillStyle = "#334155";
    ctx.fillRect(x - 3, y - 24, 6, 24);

    const glow = ctx.createRadialGradient(x, y - 26, 2, x, y - 26, 26);
    glow.addColorStop(0, `rgba(251, 191, 36, ${(pulse * 0.9).toFixed(3)})`);
    glow.addColorStop(0.5, `rgba(245, 158, 11, ${(pulse * 0.25).toFixed(3)})`);
    glow.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 26, 26, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = pulse > 0.55 ? "#fef08a" : "#b45309";
    ctx.beginPath();
    ctx.arc(x, y - 26, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCheckeredStrip(ctx, x, y, width, height, cellSize) {
    const cols = Math.ceil(width / cellSize);
    const rows = Math.ceil(height / cellSize);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#f8fafc" : "#0f172a";
        ctx.fillRect(
          x + c * cellSize,
          y + r * cellSize,
          Math.min(cellSize, x + width - (x + c * cellSize)),
          Math.min(cellSize, y + height - (y + r * cellSize))
        );
      }
    }
  }

  function drawStartGantry(ctx, x, deckY) {
    const topY = deckY - 118;

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - 14, topY, 12, 118);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x - 24, topY - 8, 92, 30);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 24, topY - 8, 92, 30);

    drawCheckeredStrip(ctx, x - 22, topY + 22, 88, 6, 8);

    ctx.fillStyle = "#38bdf8";
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("START", x + 22, topY + 7);

    const isRacing = state.screen === "playing";
    const lights = [
      { lx: x - 10, color: "#ef4444", active: !isRacing && Math.sin(state.elapsed * 3) < -0.2 },
      { lx: x + 6, color: "#f59e0b", active: !isRacing && Math.sin(state.elapsed * 3) >= -0.2 },
      { lx: x + 22, color: "#22c55e", active: isRacing },
    ];
    for (const light of lights) {
      ctx.fillStyle = light.active ? light.color : "#334155";
      ctx.beginPath();
      ctx.arc(light.lx + 16, topY - 16, 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (light.active) {
        ctx.fillStyle = light.color === "#22c55e"
          ? "rgba(34, 197, 94, 0.42)"
          : light.color === "#ef4444"
            ? "rgba(239, 68, 68, 0.35)"
            : "rgba(245, 158, 11, 0.35)";
        ctx.beginPath();
        ctx.arc(light.lx + 16, topY - 16, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(x - 22, topY - 38, 3, 30);
    const wave = Math.sin(state.elapsed * 6) * 3;
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.moveTo(x - 19, topY - 37);
    ctx.lineTo(x + 2, topY - 32 + wave);
    ctx.lineTo(x - 19, topY - 24);
    ctx.closePath();
    ctx.fill();
  }

  function drawFinishGantry(ctx, x, deckY) {
    const topY = deckY - 134;

    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - 16, topY, 14, 134);
    ctx.fillRect(x + 76, topY, 14, 134);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x - 28, topY - 10, 130, 40);
    drawCheckeredStrip(ctx, x - 26, topY + 26, 126, 10, 9);

    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x - 28, topY - 10, 130, 46);

    ctx.fillStyle = "#fef08a";
    ctx.shadowColor = "rgba(245, 158, 11, 0.7)";
    ctx.shadowBlur = 12;
    ctx.font = '900 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FINISH", x + 37, topY + 9);
    ctx.shadowBlur = 0;

    const flagPositions = [x - 22, x + 94];
    for (let i = 0; i < flagPositions.length; i++) {
      const fx = flagPositions[i];
      const wave = Math.sin(state.elapsed * 6.5 + i) * 3;
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(fx, topY - 46, 3, 36);
      ctx.fillStyle = i === 0 ? "#f59e0b" : "#ef4444";
      ctx.beginPath();
      ctx.moveTo(fx + 3, topY - 45);
      ctx.lineTo(fx + 28, topY - 38 + wave);
      ctx.lineTo(fx + 3, topY - 30);
      ctx.closePath();
      ctx.fill();
    }

    const cone = ctx.createLinearGradient(x + 37, topY + 36, x + 37, deckY + 28);
    cone.addColorStop(0, "rgba(254, 240, 138, 0.28)");
    cone.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(x - 10, topY + 36);
    ctx.lineTo(x + 84, topY + 36);
    ctx.lineTo(x + 128, deckY + 34);
    ctx.lineTo(x - 54, deckY + 34);
    ctx.closePath();
    ctx.fill();
  }

  function drawPlatform(ctx, plat, index) {
    if (!isVisible(plat.x, plat.width, 160)) return;

    const { x, width, y, type } = plat;
    const roadBottom = y + CONFIG.ROAD_HEIGHT;
    const girderBottom = roadBottom + CONFIG.GIRDER_HEIGHT;

    if (plat.hasTower) {
      drawSuspensionTower(ctx, x + width * 0.5, y);
    }

    const pierXs = [x + 52];
    if (width > 540) {
      pierXs.push(x + width * 0.5);
    }
    pierXs.push(x + width - 52);

    for (const px of pierXs) {
      ctx.fillStyle = "#0e172a";
      ctx.fillRect(px - 18, girderBottom - 2, 36, CONFIG.HEIGHT - (girderBottom - 2));
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(px - 18, girderBottom - 2, 10, CONFIG.HEIGHT - (girderBottom - 2));

      ctx.fillStyle = "#334155";
      ctx.fillRect(px - 26, girderBottom - 2, 52, 9);

      ctx.fillStyle = "rgba(186, 230, 253, 0.24)";
      const ripple = Math.sin(state.elapsed * 2.4 + px * 0.02) * 3;
      ctx.fillRect(px - 24 + ripple * 0.5, CONFIG.WATER_Y + 28, 48, 3);
    }

    const spacing = plat.lampSpacing || 180;
    for (let lx = x + 95; lx < x + width - 75; lx += spacing) {
      ctx.fillStyle = "#475569";
      ctx.fillRect(lx - 2, y - 42, 4, 34);
      ctx.fillRect(lx - 2, y - 42, 11, 3);

      const lampGlow = ctx.createRadialGradient(lx + 8, y - 39, 1, lx + 8, y - 39, 32);
      lampGlow.addColorStop(0, "rgba(254, 240, 138, 0.85)");
      lampGlow.addColorStop(0.45, "rgba(251, 191, 36, 0.18)");
      lampGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(lx + 8, y - 39, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "#64748b";
    ctx.fillRect(x, y - 10, width, 3);
    ctx.fillStyle = "#475569";
    for (let rx = x + 10; rx < x + width - 6; rx += 38) {
      ctx.fillRect(rx, y - 10, 4, 10);
    }

    const asphalt = ctx.createLinearGradient(0, y, 0, roadBottom);
    asphalt.addColorStop(0, "#273041");
    asphalt.addColorStop(0.5, "#1d2432");
    asphalt.addColorStop(1, "#141923");
    ctx.fillStyle = asphalt;
    ctx.fillRect(x, y, width, CONFIG.ROAD_HEIGHT);

    ctx.fillStyle = "rgba(241, 245, 249, 0.75)";
    ctx.fillRect(x, y + 3, width, 2);

    ctx.fillStyle = "#f59e0b";
    for (let dx = x + 28; dx < x + width - 36; dx += 68) {
      ctx.fillRect(dx, y + CONFIG.ROAD_HEIGHT / 2 - 2, Math.min(34, x + width - 26 - dx), 4);
    }

    const curbW = 26;
    for (let cx = x; cx < x + width; cx += curbW) {
      const segW = Math.min(curbW, x + width - cx);
      const isRed = Math.floor((cx - x) / curbW) % 2 === 0;
      ctx.fillStyle = isRed ? "#ef4444" : "#e2e8f0";
      ctx.fillRect(cx, roadBottom - 5, segW, 5);
    }

    if (index < PLATFORMS.length - 1) {
      ctx.save();
      ctx.strokeStyle = "rgba(253, 224, 71, 0.55)";
      ctx.lineWidth = 3;
      const arrowBase = x + width - 115;
      for (let i = 0; i < 3; i++) {
        const ax = arrowBase + i * 22;
        ctx.beginPath();
        ctx.moveTo(ax, y + 12);
        ctx.lineTo(ax + 11, y + 23);
        ctx.lineTo(ax, y + 34);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (type === "start" && plat.startLineX != null) {
      drawCheckeredStrip(ctx, plat.startLineX, y + 2, 18, CONFIG.ROAD_HEIGHT - 7, 6);
      // Grid box cleanly behind the start line where the player car spawns
      ctx.strokeStyle = "rgba(248, 250, 252, 0.62)";
      ctx.lineWidth = 2;
      ctx.strokeRect(plat.startLineX - 178, y + 9, 166, CONFIG.ROAD_HEIGHT - 20);
      drawStartGantry(ctx, plat.startLineX, y);

      // Left safety barrier abutment behind starting grid
      drawHazardStripes(ctx, x, y - 22, 16, CONFIG.ROAD_HEIGHT + 22);
      ctx.fillStyle = "#334155";
      ctx.fillRect(x, y - 26, 20, 6);

      ctx.fillStyle = "rgba(56, 189, 248, 0.75)";
      ctx.font = '800 10px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = "left";
      ctx.fillText("START GRID", plat.startLineX - 170, y - 16);
    }

    if (type === "finish" && plat.finishLineX != null) {
      drawCheckeredStrip(ctx, plat.finishLineX, y + 2, 30, CONFIG.ROAD_HEIGHT - 7, 7);
      drawCheckeredStrip(ctx, plat.finishLineX + 120, y + 14, 150, 16, 8);
      drawFinishGantry(ctx, plat.finishLineX, y);

      const wallX = x + width - 22;
      drawHazardStripes(ctx, wallX, y - 24, 22, CONFIG.ROAD_HEIGHT + 24);
      ctx.fillStyle = "#334155";
      ctx.fillRect(wallX - 4, y - 28, 26, 6);
    }

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x, roadBottom, width, CONFIG.GIRDER_HEIGHT);
    ctx.strokeStyle = "#2b3e60";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const trussW = 48;
    for (let tx = x; tx < x + width; tx += trussW) {
      const nextX = Math.min(tx + trussW, x + width);
      const midX = (tx + nextX) / 2;
      ctx.moveTo(tx, girderBottom - 2);
      ctx.lineTo(midX, roadBottom + 2);
      ctx.lineTo(nextX, girderBottom - 2);
    }
    ctx.stroke();

    ctx.fillStyle = "#334155";
    ctx.fillRect(x, roadBottom, width, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x, girderBottom - 4, width, 4);

    if (index > 0) {
      drawHazardStripes(ctx, x, y, 14, CONFIG.ROAD_HEIGHT + CONFIG.GIRDER_HEIGHT);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(x, y, 3, CONFIG.ROAD_HEIGHT);
      drawWarningBeacon(ctx, x + 8, y - 2, index * 1.3);
    }
    if (index < PLATFORMS.length - 1) {
      const edgeX = x + width - 14;
      drawHazardStripes(ctx, edgeX, y, 14, CONFIG.ROAD_HEIGHT + CONFIG.GIRDER_HEIGHT);
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(x + width - 3, y, 3, CONFIG.ROAD_HEIGHT);
      drawWarningBeacon(ctx, x + width - 8, y - 2, index * 1.3 + 0.6);
    }

    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    const labelW = Math.max(96, plat.label.length * 7.6 + 18);
    const labelX = x + 32;
    ctx.fillRect(labelX, roadBottom + 6, labelW, 18);
    ctx.strokeStyle = type === "start" ? "#38bdf8" : type === "finish" ? "#f59e0b" : "#475569";
    ctx.lineWidth = 1;
    ctx.strokeRect(labelX, roadBottom + 6, labelW, 18);
    ctx.fillStyle = type === "start" ? "#bae6fd" : type === "finish" ? "#fde047" : "#cbd5e1";
    ctx.font = '700 9.5px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(plat.label, labelX + labelW / 2, roadBottom + 15.5);
  }

  function drawDockingClamp(ctx, x, y, color, glowAlpha) {
    ctx.save();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x - 6, y - 4, 12, 32);

    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = glowAlpha > 0.25 ? 12 : 0;
    ctx.beginPath();
    ctx.roundRect(x - 3, y + 3, 6, 18, 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTemporaryBridge(ctx, bridge) {
    const { gap, status, progress, timer } = bridge;
    if (!isVisible(gap.x, gap.width, 80)) return;

    const isWarning = status === "warning";
    const isTargeted = state.screen === "playing" && state.targetBridgeIndex === bridge.index;

    // Hydraulic docking clamps mounted permanently on both gap lips
    let clampColor = "#475569";
    let clampGlow = 0.1;
    if (status === "active") {
      clampColor = "#4ade80";
      clampGlow = 0.9;
    } else if (status === "deploying") {
      clampColor = "#38bdf8";
      clampGlow = 0.9;
    } else if (isWarning || status === "retracting") {
      clampColor = "#ef4444";
      clampGlow = 0.9;
    } else if (status === "cooldown") {
      clampColor = "#f59e0b";
      clampGlow = 0.45;
    } else if (isTargeted) {
      clampColor = "#7dd3fc";
      clampGlow = 0.75;
    }
    drawDockingClamp(ctx, gap.x + 2, gap.leftY, clampColor, clampGlow);
    drawDockingClamp(ctx, gap.x + gap.width - 2, gap.rightY, clampColor, clampGlow);

    if (status === "inactive" || status === "cooldown" || progress <= 0.01) return;

    const shakeY = isWarning ? Math.sin(state.elapsed * 46 + bridge.index) * 1.9 : 0;
    const bounceY = bridge.lockBounce > 0
      ? Math.sin(bridge.lockBounce * Math.PI * 3) * bridge.lockBounce * 3.8
      : 0;
    const blink = isWarning ? 0.55 + 0.45 * Math.sin(state.elapsed * 18) : 1;

    const x0 = gap.x - 4;
    const y0 = gap.leftY + shakeY + bounceY;
    const fullW = gap.width + 8;
    const endX = x0 + fullW * progress;
    const endY = y0 + (gap.rightY - gap.leftY) * progress;
    const deckThick = 24;

    ctx.save();
    if (status === "retracting") {
      ctx.globalAlpha = clamp(0.35 + progress * 0.65, 0.35, 1);
    }

    // Subtle glowing under-truss silhouette
    const glowColor = isWarning
      ? `rgba(249, 115, 22, ${(0.3 * blink).toFixed(3)})`
      : bridge.flashTimer > 0
        ? "rgba(74, 222, 128, 0.45)"
        : "rgba(56, 189, 248, 0.28)";
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 12);
    ctx.lineTo(endX, endY + 12);
    ctx.stroke();

    // Main steel-energy bridge deck polygon
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(endX, endY);
    ctx.lineTo(endX, endY + deckThick);
    ctx.lineTo(x0, y0 + deckThick);
    ctx.closePath();

    const deckGrad = ctx.createLinearGradient(0, Math.min(y0, endY), 0, Math.max(y0, endY) + deckThick);
    if (isWarning) {
      deckGrad.addColorStop(0, "#7c2d12");
      deckGrad.addColorStop(0.45, "#431407");
      deckGrad.addColorStop(1, "#1c1917");
    } else if (bridge.flashTimer > 0 && status === "active") {
      deckGrad.addColorStop(0, "#065f46");
      deckGrad.addColorStop(0.5, "#0f2942");
      deckGrad.addColorStop(1, "#0b1a2e");
    } else {
      deckGrad.addColorStop(0, "#1e3a5f");
      deckGrad.addColorStop(0.5, "#0f2942");
      deckGrad.addColorStop(1, "#0b1a2e");
    }
    ctx.fillStyle = deckGrad;
    ctx.fill();

    // Clipped truss, wave shimmer, and chevrons
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = isWarning
      ? `rgba(251, 146, 60, ${(0.65 * blink).toFixed(3)})`
      : "rgba(56, 189, 248, 0.48)";
    ctx.lineWidth = 2;
    const step = 28;
    ctx.beginPath();
    for (let sx = x0; sx < endX + step; sx += step) {
      const t1 = clamp((sx - x0) / fullW, 0, 1);
      const t2 = clamp((sx + step / 2 - x0) / fullW, 0, 1);
      const t3 = clamp((sx + step - x0) / fullW, 0, 1);
      const sy1 = y0 + (gap.rightY - gap.leftY) * t1;
      const sy2 = y0 + (gap.rightY - gap.leftY) * t2;
      const sy3 = y0 + (gap.rightY - gap.leftY) * t3;
      ctx.moveTo(sx, sy1 + deckThick);
      ctx.lineTo(sx + step / 2, sy2 + 3);
      ctx.lineTo(sx + step, sy3 + deckThick);
    }
    ctx.stroke();

    // Traveling light wave across bridge upon activation/lock-in
    if (bridge.waveProgress < 1) {
      const waveX = x0 + fullW * bridge.waveProgress;
      const waveGrad = ctx.createLinearGradient(waveX - 42, 0, waveX + 42, 0);
      waveGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
      waveGrad.addColorStop(0.5, isWarning || status === "retracting" ? "rgba(251, 146, 60, 0.55)" : "rgba(186, 230, 253, 0.6)");
      waveGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = waveGrad;
      ctx.fillRect(waveX - 42, Math.min(y0, endY) - 4, 84, Math.abs(endY - y0) + deckThick + 12);
    }

    // Animated directional drive chevrons along the bridge surface
    ctx.strokeStyle = isWarning ? "#fde047" : "#7dd3fc";
    ctx.lineWidth = 2.4;
    const chevronPeriod = 36;
    const offset = (state.elapsed * 95) % chevronPeriod;
    for (let cx = x0 - chevronPeriod; cx < endX; cx += chevronPeriod) {
      const px = cx + offset;
      if (px < x0 || px + 10 > endX) continue;
      const t = (px - x0) / fullW;
      const py = y0 + (gap.rightY - gap.leftY) * t + 11;
      ctx.beginPath();
      ctx.moveTo(px, py - 5);
      ctx.lineTo(px + 8, py);
      ctx.lineTo(px, py + 5);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp illuminated driving road surface line
    ctx.strokeStyle = isWarning
      ? `rgba(251, 146, 60, ${blink.toFixed(3)})`
      : bridge.flashTimer > 0
        ? "#86efac"
        : "#38bdf8";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + 2);
    ctx.lineTo(endX, endY + 2);
    ctx.stroke();

    // Tire contact glow when the car rolls across this active bridge
    if (
      state.car.grounded &&
      !state.car.splashed &&
      state.car.x >= gap.x - 16 &&
      state.car.x <= gap.x + gap.width + 16
    ) {
      const cy = getBridgeSurfaceYAt(bridge, state.car.x) + shakeY + bounceY;
      const tireGlow = ctx.createRadialGradient(state.car.x, cy + 2, 4, state.car.x, cy + 2, 62);
      tireGlow.addColorStop(0, "rgba(186, 230, 253, 0.7)");
      tireGlow.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = tireGlow;
      ctx.fillRect(state.car.x - 62, cy - 10, 124, 24);
    }

    // Sequential pop-up safety railing posts rising behind the bridge head
    ctx.strokeStyle = isWarning ? "rgba(251, 191, 36, 0.55)" : "rgba(125, 211, 252, 0.55)";
    ctx.lineWidth = 1.6;
    const postSpacing = 36;
    let lastTopX = x0;
    let lastTopY = y0 - 9 * clamp(progress * 4, 0, 1);
    for (let rx = x0 + 24; rx < endX - 6; rx += postSpacing) {
      const t = (rx - x0) / fullW;
      const postRise = easeOutCubic(clamp((progress - t) * 4.5, 0, 1));
      const ry = y0 + (gap.rightY - gap.leftY) * t;
      const topY = ry - 10 * postRise;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx, topY);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(lastTopX, lastTopY);
      ctx.lineTo(rx, topY);
      ctx.stroke();
      lastTopX = rx;
      lastTopY = topY;
    }

    // Leading-edge laser welder cap while deploying/retracting
    if (status === "deploying" || status === "retracting") {
      ctx.fillStyle = "#e0f2fe";
      ctx.shadowColor = status === "retracting" ? "#f97316" : "#38bdf8";
      ctx.shadowBlur = 16;
      ctx.fillRect(endX - 4, endY - 3, 8, deckThick + 6);
      ctx.shadowBlur = 0;
    }

    // Integrated remaining-duration progress bar beneath the deck
    if (status === "active" || status === "warning") {
      const ratio = clamp(timer / CONFIG.BRIDGE_ACTIVE_TIME, 0, 1);
      const barYOff = deckThick + 5;
      ctx.strokeStyle = "rgba(15, 23, 42, 0.9)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0 + 8, y0 + barYOff);
      ctx.lineTo(x0 + fullW - 8, y0 + (gap.rightY - gap.leftY) + barYOff);
      ctx.stroke();

      ctx.strokeStyle = isWarning ? "#ef4444" : "#22d3ee";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x0 + 8, y0 + barYOff);
      ctx.lineTo(
        x0 + 8 + (fullW - 16) * ratio,
        y0 + (gap.rightY - gap.leftY) * ratio + barYOff
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawGapSignifiers(ctx, gap) {
    if (!isVisible(gap.x, gap.width, 60)) return;

    const bridge = state.bridges[gap.index - 1];
    const midX = gap.x + gap.width / 2;
    const midY = (gap.leftY + gap.rightY) / 2;
    const bracketY = Math.min(gap.leftY, gap.rightY) - 34;
    const isTargeted = state.screen === "playing" && state.targetBridgeIndex === gap.index;
    const shakeOffsetX = bridge && bridge.badgeShake > 0
      ? Math.sin(state.elapsed * 58) * bridge.badgeShake * 18
      : 0;

    ctx.save();

    if (!bridge || bridge.status === "inactive" || bridge.status === "cooldown") {
      // Dashed blueprint guide line indicating bridge span placement
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -state.elapsed * 22;
      ctx.strokeStyle = isTargeted ? "rgba(125, 211, 252, 0.95)" : "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = isTargeted ? 2.8 : 2;
      ctx.beginPath();
      ctx.moveTo(gap.x + 2, gap.leftY + 12);
      ctx.lineTo(gap.x + gap.width - 2, gap.rightY + 12);
      ctx.stroke();

      // Diegetic cooldown recharge fill bar sweeping smoothly across the gap
      if (bridge?.status === "cooldown") {
        const chargeRatio = clamp(1 - bridge.timer / CONFIG.BRIDGE_COOLDOWN_TIME, 0, 1);
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(gap.x + 4, gap.leftY + 12);
        ctx.lineTo(
          gap.x + 4 + (gap.width - 8) * chargeRatio,
          gap.leftY + 12 + (gap.rightY - gap.leftY) * chargeRatio
        );
        ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
        ctx.beginPath();
        ctx.moveTo(gap.x + 2, gap.leftY + CONFIG.ROAD_HEIGHT - 2);
        ctx.lineTo(gap.x + gap.width - 2, gap.rightY + CONFIG.ROAD_HEIGHT - 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Span dimension bracket above the gap
    ctx.strokeStyle = bridge?.status === "warning"
      ? "rgba(248, 113, 113, 0.85)"
      : isTargeted
        ? "rgba(56, 189, 248, 0.9)"
        : "rgba(253, 224, 71, 0.65)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(gap.x + 4, bracketY + 6);
    ctx.lineTo(gap.x + 4, bracketY - 4);
    ctx.moveTo(gap.x + gap.width - 4, bracketY + 6);
    ctx.lineTo(gap.x + gap.width - 4, bracketY - 4);
    ctx.moveTo(gap.x + 4, bracketY);
    ctx.lineTo(gap.x + gap.width - 4, bracketY);
    ctx.stroke();

    // Dynamic status badge
    let badgeText = `GAP ${gap.index} • ${gap.spanMeters}m`;
    let badgeW = 96;
    let borderColor = "rgba(245, 158, 11, 0.85)";
    let textColor = "#fde047";

    if (bridge?.status === "active") {
      badgeText = `BRIDGE ${gap.index} • ${bridge.timer.toFixed(1)}s`;
      badgeW = 114;
      borderColor = bridge.flashTimer > 0 ? "rgba(74, 222, 128, 1)" : "rgba(56, 189, 248, 0.95)";
      textColor = bridge.flashTimer > 0 ? "#86efac" : "#7dd3fc";
    } else if (bridge?.status === "warning") {
      badgeText = `CLOSING • ${bridge.timer.toFixed(1)}s`;
      badgeW = 112;
      borderColor = "rgba(239, 68, 68, 0.95)";
      textColor = "#fca5a5";
    } else if (bridge?.status === "deploying") {
      badgeText = `DEPLOYING...`;
      badgeW = 104;
      borderColor = "rgba(56, 189, 248, 0.95)";
      textColor = "#e0f2fe";
    } else if (bridge?.status === "retracting") {
      badgeText = `RETRACTING`;
      badgeW = 102;
      borderColor = "rgba(249, 115, 22, 0.9)";
      textColor = "#fed7aa";
    } else if (bridge?.status === "cooldown") {
      badgeText = `RECHARGE ${bridge.timer.toFixed(1)}s`;
      badgeW = 108;
      borderColor = "rgba(245, 158, 11, 0.78)";
      textColor = "#fde68a";
    } else if (isTargeted) {
      badgeText = `[E / B] BRIDGE ${gap.index}`;
      badgeW = 122;
      borderColor = "rgba(34, 211, 238, 0.95)";
      textColor = "#e0f2fe";
    }

    const pulseScale = isTargeted ? 1 + Math.sin(state.elapsed * 7) * 0.04 : 1;
    const badgeH = 22;
    ctx.save();
    ctx.translate(midX + shakeOffsetX, bracketY);
    ctx.scale(pulseScale, pulseScale);
    ctx.fillStyle = "rgba(9, 17, 34, 0.88)";
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = isTargeted || bridge?.flashTimer > 0 ? 2 : 1.2;
    ctx.beginPath();
    ctx.roundRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = '800 10.5px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(badgeText, 0, 0.5);
    ctx.restore();

    // Show subtle water-drop chevron only when gap is open/unsafe
    if (!bridge || !isBridgeDrivable(bridge)) {
      const bob = Math.sin(state.elapsed * 3.5 + gap.index) * 3;
      ctx.strokeStyle = "rgba(248, 113, 113, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(midX - 9, midY + 56 + bob);
      ctx.lineTo(midX, midY + 65 + bob);
      ctx.lineTo(midX + 9, midY + 56 + bob);
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // Player GT Racing Vehicle Rendering
  // =========================================================================
  function drawRaceCar(ctx) {
    const c = state.car;
    if (c.splashed) return;
    if (!isVisible(c.x - 100, 220)) return;

    const speedFactor = clamp(Math.abs(c.vx) / CONFIG.CAR_MAX_SPEED, 0, 1);
    const engineVib = Math.sin(state.elapsed * (c.grounded ? 16 + speedFactor * 28 : 8)) * (0.35 + speedFactor * 0.9);
    const carY = c.y + (c.grounded ? engineVib : 0);

    ctx.save();
    ctx.translate(c.x, carY);

    // Contact shadow stays flat on the road surface when grounded
    if (c.grounded) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
      ctx.beginPath();
      ctx.ellipse(0, 4, 88, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.rotate(c.angle);

    // Headlight beam ahead of nose
    const beam = ctx.createLinearGradient(76, -12, 330, 8);
    beam.addColorStop(0, "rgba(254, 249, 195, 0.44)");
    beam.addColorStop(0.55, "rgba(254, 240, 138, 0.14)");
    beam.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(76, -15);
    ctx.lineTo(325, -34);
    ctx.lineTo(325, 22);
    ctx.lineTo(76, -2);
    ctx.closePath();
    ctx.fill();

    // Reactive exhaust / nitro flame
    const flameBase = c.boosting
      ? 42 + Math.sin(state.elapsed * 65) * 14
      : c.throttleActive
        ? 18 + speedFactor * 16 + Math.sin(state.elapsed * 42) * 5
        : 6 + Math.sin(state.elapsed * 18) * 2;
    const exhaust = ctx.createLinearGradient(-82, -8, -82 - flameBase, -8);
    if (c.boosting) {
      exhaust.addColorStop(0, "#ffffff");
      exhaust.addColorStop(0.28, "rgba(56, 189, 248, 0.95)");
      exhaust.addColorStop(0.7, "rgba(99, 102, 241, 0.55)");
      exhaust.addColorStop(1, "rgba(56, 189, 248, 0)");
    } else {
      exhaust.addColorStop(0, "rgba(254, 240, 138, 0.85)");
      exhaust.addColorStop(0.45, "rgba(249, 115, 22, 0.72)");
      exhaust.addColorStop(1, "rgba(249, 115, 22, 0)");
    }
    ctx.fillStyle = exhaust;
    ctx.beginPath();
    ctx.moveTo(-82, c.boosting ? -15 : -11);
    ctx.lineTo(-82 - flameBase, -8);
    ctx.lineTo(-82, c.boosting ? -1 : -4);
    ctx.closePath();
    ctx.fill();

    // Rear GT wing
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-81, -38, 11, 17);
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(-91, -43);
    ctx.lineTo(-66, -41);
    ctx.lineTo(-64, -36);
    ctx.lineTo(-89, -38);
    ctx.closePath();
    ctx.fill();

    // Body shell
    const bodyGrad = ctx.createLinearGradient(-86, -40, 86, 0);
    bodyGrad.addColorStop(0, "#b91c1c");
    bodyGrad.addColorStop(0.45, "#ef4444");
    bodyGrad.addColorStop(0.85, "#f97316");
    bodyGrad.addColorStop(1, "#dc2626");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-82, -6);
    ctx.lineTo(-80, -25);
    ctx.lineTo(-55, -29);
    ctx.lineTo(-27, -45);
    ctx.lineTo(13, -44);
    ctx.lineTo(43, -26);
    ctx.lineTo(78, -19);
    ctx.quadraticCurveTo(89, -15, 85, -5);
    ctx.lineTo(-82, -5);
    ctx.closePath();
    ctx.fill();

    // Side racing stripe
    ctx.fillStyle = c.boosting ? "#38bdf8" : "#fde047";
    ctx.beginPath();
    ctx.moveTo(-78, -16);
    ctx.lineTo(81, -13);
    ctx.lineTo(79, -9);
    ctx.lineTo(-78, -12);
    ctx.closePath();
    ctx.fill();

    // Tinted cockpit glass
    const glassGrad = ctx.createLinearGradient(-28, -42, 28, -26);
    glassGrad.addColorStop(0, "#0f172a");
    glassGrad.addColorStop(0.5, "#1e3a5f");
    glassGrad.addColorStop(1, "#0b1220");
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(-40, -27);
    ctx.lineTo(-23, -41);
    ctx.lineTo(12, -40);
    ctx.lineTo(35, -26);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-17, -38);
    ctx.lineTo(10, -37);
    ctx.stroke();

    // Reactive taillights (brighter glow under braking)
    ctx.fillStyle = c.braking ? "#ff1f4b" : "#ff4d6d";
    ctx.shadowColor = c.braking ? "#ff0033" : "#ef4444";
    ctx.shadowBlur = c.braking ? 22 : 10;
    ctx.fillRect(-83, -23, 5, 8);
    ctx.shadowBlur = 0;

    // Reverse light indicator when backing up
    if (c.vx < -10) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-83, -15, 4, 4);
    }

    // Headlight lens
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(77, -17, 7, 5);

    // Side racing number badge
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -18, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = '800 8.5px "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("69", 0, -17.5);

    // Rotating wheels synced to vehicle travel distance
    drawWheel(ctx, -CONFIG.CAR_WHEEL_OFFSET_X, -3, CONFIG.CAR_WHEEL_RADIUS, c.wheelAngle);
    drawWheel(ctx, CONFIG.CAR_WHEEL_OFFSET_X, -3, CONFIG.CAR_WHEEL_RADIUS, c.wheelAngle);

    ctx.restore();
  }

  function drawWheel(ctx, x, y, radius, angle) {
    ctx.save();
    ctx.translate(x, y);

    ctx.fillStyle = "#0b0f19";
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.58, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(angle);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.1;
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, radius * 0.54);
      ctx.stroke();
    }

    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // =========================================================================
  // Track Minimap & Status Callout Banner
  // =========================================================================
  function getMinimapRect() {
    const mapW = 540;
    const mapH = 32;
    return {
      x: (CONFIG.WIDTH - mapW) / 2,
      y: CONFIG.HEIGHT - 98,
      w: mapW,
      h: mapH,
    };
  }

  function drawTrackMinimap(ctx) {
    const rect = getMinimapRect();
    const padX = 18;
    const innerW = rect.w - padX * 2;
    const scaleX = innerW / TRACK.totalWidth;

    ctx.save();
    ctx.fillStyle = "rgba(9, 17, 34, 0.78)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rect.x + padX, rect.y + 23);
    ctx.lineTo(rect.x + rect.w - padX, rect.y + 23);
    ctx.stroke();

    for (const p of TRACK.platforms) {
      const px = rect.x + padX + p.x * scaleX;
      const pw = Math.max(4, p.width * scaleX);
      const elevOffset = (p.y - 492) * 0.22;
      const py = rect.y + 14 + elevOffset;
      ctx.fillStyle = p.type === "start" ? "#38bdf8" : p.type === "finish" ? "#f59e0b" : "#cbd5e1";
      ctx.fillRect(px, py, pw, 5);
    }

    // Render active temporary bridges directly in the minimap gaps
    for (const b of state.bridges) {
      if (b.status === "inactive" || b.status === "cooldown" || b.progress <= 0.05) continue;
      const g = b.gap;
      const gx = rect.x + padX + g.x * scaleX;
      const gw = Math.max(2, g.width * b.progress * scaleX);
      const y1 = rect.y + 14 + (g.leftY - 492) * 0.22;
      const y2 = rect.y + 14 + ((g.leftY + (g.rightY - g.leftY) * b.progress) - 492) * 0.22;
      ctx.strokeStyle = b.status === "warning" ? "#ef4444" : "#22d3ee";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx, y1 + 2);
      ctx.lineTo(gx + gw, y2 + 2);
      ctx.stroke();
    }

    // Start & finish pins
    const startMx = rect.x + padX + TRACK.startX * scaleX;
    const finishMx = rect.x + padX + TRACK.finishX * scaleX;
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(startMx, rect.y + 10, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(finishMx, rect.y + 10, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Live player vehicle indicator dot on minimap
    const carMx = rect.x + padX + state.car.x * scaleX;
    ctx.fillStyle = "#ef4444";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(carMx, rect.y + 15, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Active camera viewport bracket
    const vx = rect.x + padX + state.cameraX * scaleX;
    const vw = CONFIG.WIDTH * scaleX;
    ctx.strokeStyle = "rgba(253, 224, 71, 0.72)";
    ctx.fillStyle = "rgba(253, 224, 71, 0.08)";
    ctx.lineWidth = 1.2;
    ctx.fillRect(vx, rect.y + 3, vw, rect.h - 6);
    ctx.strokeRect(vx, rect.y + 3, vw, rect.h - 6);

    ctx.fillStyle = "rgba(203, 213, 225, 0.85)";
    ctx.font = '700 8px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("S", rect.x + 6, rect.y + rect.h / 2 + 0.5);
    ctx.textAlign = "right";
    ctx.fillText("F", rect.x + rect.w - 6, rect.y + rect.h / 2 + 0.5);
    ctx.restore();

    if (state.screen === "playing") {
      drawControlsTelemetry(ctx, rect);
    }
  }

  function drawControlsTelemetry(ctx, mapRect) {
    const c = state.car;
    const panelY = mapRect.y + 3;
    const panelH = 26;

    // Left: live Brake / Reverse / Gas / Bridge trigger indicators
    const leftX = mapRect.x - 210;
    ctx.save();
    ctx.fillStyle = "rgba(9, 17, 34, 0.78)";
    ctx.strokeStyle = state.bridgeKeyFlash > 0 ? "rgba(56, 189, 248, 0.7)" : "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(leftX, panelY, 196, panelH, 8);
    ctx.fill();
    ctx.stroke();

    const pills = [
      { label: "REV", active: state.controlsActive.reverse, color: "#38bdf8", x: leftX + 27 },
      { label: "BRK", active: state.controlsActive.brake, color: "#ef4444", x: leftX + 74 },
      { label: "GAS", active: state.controlsActive.accel, color: "#22c55e", x: leftX + 121 },
      {
        label: "BRG",
        active: state.bridgeKeyFlash > 0 || state.targetBridgeIndex != null,
        color: state.bridgeKeyFlash > 0 ? "#4ade80" : "#38bdf8",
        x: leftX + 168,
      },
    ];
    ctx.font = '800 9.5px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const p of pills) {
      ctx.fillStyle = p.active ? p.color : "rgba(30, 41, 59, 0.9)";
      ctx.beginPath();
      ctx.roundRect(p.x - 20, panelY + 5, 40, panelH - 10, 5);
      ctx.fill();
      ctx.fillStyle = p.active ? "#0b1220" : "#64748b";
      ctx.fillText(p.label, p.x, panelY + panelH / 2 + 0.5);
    }

    // Right: rechargeable Nitro gauge
    const rightX = mapRect.x + mapRect.w + 14;
    ctx.fillStyle = "rgba(9, 17, 34, 0.78)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.beginPath();
    ctx.roundRect(rightX, panelY, 152, panelH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = c.boosting ? "#7dd3fc" : "#94a3b8";
    ctx.textAlign = "left";
    ctx.fillText("NOS", rightX + 10, panelY + panelH / 2 + 0.5);

    const barX = rightX + 38;
    const barW = 102;
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(barX, panelY + 8, barW, 10, 4);
    ctx.fill();

    const fillW = Math.max(0, barW * c.nitro);
    if (fillW > 0) {
      const nosGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      nosGrad.addColorStop(0, "#38bdf8");
      nosGrad.addColorStop(1, c.boosting ? "#f0f9ff" : "#f59e0b");
      ctx.fillStyle = nosGrad;
      ctx.beginPath();
      ctx.roundRect(barX, panelY + 8, fillW, 10, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawActiveBridgeTimers(ctx) {
    if (state.screen !== "playing") return;
    const live = state.bridges.filter(
      (b) => b.status === "deploying" || b.status === "active" || b.status === "warning" || b.status === "retracting"
    );
    if (live.length === 0) return;

    const chipW = 148;
    const chipH = 26;
    const gapX = 10;
    const totalW = live.length * chipW + (live.length - 1) * gapX;
    let startX = (CONFIG.WIDTH - totalW) / 2;
    const y = 80;

    ctx.save();
    for (const b of live) {
      const isWarn = b.status === "warning" || b.status === "retracting";
      const ratio = b.status === "deploying"
        ? b.progress
        : b.status === "retracting"
          ? 0
          : clamp(b.timer / CONFIG.BRIDGE_ACTIVE_TIME, 0, 1);

      ctx.fillStyle = "rgba(9, 17, 34, 0.82)";
      ctx.strokeStyle = isWarn ? "rgba(239, 68, 68, 0.9)" : "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(startX, y, chipW, chipH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isWarn ? "#fca5a5" : "#bae6fd";
      ctx.font = '800 10px "Cascadia Mono", Consolas, monospace';
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(`B${b.index}`, startX + 9, y + chipH / 2 + 0.5);

      const barX = startX + 32;
      const barW = 70;
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(barX, y + 9, barW, 8, 4);
      ctx.fill();

      if (ratio > 0.01) {
        ctx.fillStyle = isWarn ? "#ef4444" : "#22d3ee";
        ctx.beginPath();
        ctx.roundRect(barX, y + 9, barW * ratio, 8, 4);
        ctx.fill();
      }

      ctx.textAlign = "right";
      const label = b.status === "deploying"
        ? "OPEN"
        : b.status === "retracting"
          ? "CLOSE"
          : `${b.timer.toFixed(1)}s`;
      ctx.fillStyle = isWarn ? "#fecaca" : "#e0f2fe";
      ctx.fillText(label, startX + chipW - 8, y + chipH / 2 + 0.5);

      startX += chipW + gapX;
    }
    ctx.restore();
  }

  function drawNoticeBanner(ctx) {
    if (state.noticeTimer <= 0 || !state.noticeText) return;

    const alpha = clamp(state.noticeTimer / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 28px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = state.car.splashed ? "#fca5a5" : "#fef08a";
    ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
    ctx.shadowBlur = 16;
    ctx.fillText(state.noticeText, CONFIG.WIDTH / 2, 162);
    ctx.restore();
  }

  function drawAtmosphere(ctx) {
    // Subtle speed streaks at high speed / nitro boost
    const speedIntensity = clamp((Math.abs(state.car.speedKmh) - 115) / 130, 0, 1);
    if (speedIntensity > 0.05) {
      ctx.save();
      ctx.strokeStyle = state.car.boosting
        ? `rgba(125, 211, 252, ${(speedIntensity * 0.34).toFixed(3)})`
        : `rgba(255, 255, 255, ${(speedIntensity * 0.22).toFixed(3)})`;
      ctx.lineWidth = state.car.boosting ? 2 : 1.4;
      for (let i = 0; i < 8; i++) {
        const y = 370 + i * 24;
        const period = 900 + i * 110;
        const x = CONFIG.WIDTH - ((state.elapsed * 1200 * speedIntensity + i * 210) % period);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 42 + speedIntensity * 72, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const vignette = ctx.createRadialGradient(
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      CONFIG.WIDTH * 0.35,
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      CONFIG.WIDTH * 0.68
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(4, 9, 20, 0.4)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  }

  function drawTutorialInstructions(ctx) {
    if (state.screen !== "playing" || state.level !== 1) return;

    const steps = [
      {
        x: 240,
        y: 356,
        title: "STEP 1: DRIVE",
        hint: "Hold  W / D  or  →  to accelerate",
        visible: state.car.x < 720,
        accent: "#38bdf8",
      },
      {
        x: 680,
        y: 318,
        title: "STEP 2: DEPLOY BRIDGE",
        hint: "Press  E  or  B  before the gap!",
        visible: state.car.x > 160 && state.bridgesCrossed === 0,
        accent: "#4ade80",
      },
      {
        x: 1120,
        y: 356,
        title: "STEP 3: BOOST & BRAKE",
        hint: "Hold  Space  for Nitro  •  S / ↓  to Brake",
        visible: state.car.x > 740 && state.car.x < 1650,
        accent: "#f59e0b",
      },
    ];

    ctx.save();
    for (const s of steps) {
      if (!s.visible || !isVisible(s.x - 160, 320, 80)) continue;

      const boxW = 290;
      const boxH = 54;
      const bx = s.x - boxW / 2;
      const by = s.y - boxH / 2 + Math.sin(state.elapsed * 2.5 + s.x * 0.01) * 3;

      ctx.fillStyle = "rgba(9, 17, 34, 0.84)";
      ctx.strokeStyle = s.accent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, boxH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = s.accent;
      ctx.font = '800 11px "Cascadia Mono", Consolas, monospace';
      ctx.fillText(s.title, s.x, by + 17);

      ctx.fillStyle = "#f1f5f9";
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(s.hint, s.x, by + 37);
    }
    ctx.restore();
  }

  function render() {
    const ctx = state.ctx;
    if (!ctx) return;

    drawSky(ctx);
    drawClouds(ctx);
    drawMountains(ctx);
    drawSkyline(ctx);
    drawWater(ctx);

    ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTime > 0 && state.shakeIntensity > 0) {
      const decay = state.shakeTime / 0.18;
      shakeX = (Math.random() - 0.5) * 2 * state.shakeIntensity * clamp(decay, 0, 1);
      shakeY = (Math.random() - 0.5) * 2 * state.shakeIntensity * clamp(decay, 0, 1);
    }
    ctx.translate(-Math.round(state.cameraX) + shakeX, shakeY);

    for (let i = 0; i < TRACK.platforms.length; i++) {
      drawPlatform(ctx, TRACK.platforms[i], i);
    }
    for (const bridge of state.bridges) {
      drawTemporaryBridge(ctx, bridge);
    }
    for (const gap of TRACK.gaps) {
      drawGapSignifiers(ctx, gap);
    }
    drawSkidMarks(ctx);
    drawRaceCar(ctx);
    drawTutorialInstructions(ctx);
    drawBridgeFX(ctx);
    drawParticles(ctx);

    ctx.restore();

    drawAtmosphere(ctx);
    drawLevelCountdown(ctx);
    drawActiveBridgeTimers(ctx);
    drawNoticeBanner(ctx);
    drawTrackMinimap(ctx);
    drawGameStateOverlay(ctx);
  }

  function drawLevelCountdown(ctx) {
    if (state.screen !== "playing" || state.levelTimeLeft === null) return;
    const t = Math.max(0, state.levelTimeLeft);
    const urgent = t <= 10;
    const pulse = urgent ? 0.65 + 0.35 * Math.sin(state.elapsed * 12) : 1;

    const w = 136;
    const h = 30;
    const x = CONFIG.WIDTH - w - 24;
    const y = 80;

    ctx.save();
    ctx.fillStyle = "rgba(9, 17, 34, 0.86)";
    ctx.strokeStyle = urgent ? `rgba(239, 68, 68, ${pulse.toFixed(3)})` : "rgba(245, 158, 11, 0.85)";
    ctx.lineWidth = urgent ? 2 : 1.3;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = '800 13px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = urgent ? "#fca5a5" : "#fde047";
    ctx.fillText(`TIME ${t.toFixed(1)}s`, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
  }

  function getOverlayButtonRect() {
    const cardH = 228;
    const cardY = (CONFIG.HEIGHT - cardH) / 2 - 28;
    const btnW = 210;
    const btnH = 38;
    return {
      x: CONFIG.WIDTH / 2 - btnW / 2,
      y: cardY + 174,
      w: btnW,
      h: btnH,
    };
  }

  function drawGameStateOverlay(ctx) {
    if (state.screen !== "paused" && state.screen !== "won" && state.screen !== "lost") {
      return;
    }

    const isWon = state.screen === "won";
    const isLost = state.screen === "lost";
    const accent = isWon ? "#4ade80" : isLost ? "#ef4444" : "#38bdf8";
    const title = isWon
      ? `LEVEL ${state.level} COMPLETE!`
      : isLost
        ? state.lossReason === "timeout"
          ? "TIME'S UP!"
          : "SPLASH! RACE OVER"
        : "PAUSED";
    const subtitle = isWon
      ? state.level === 1
        ? `All ${TRACK.gaps.length} gaps cleared! Press N for Level 2.`
        : `You conquered all ${TRACK.gaps.length} Skyline Rush gaps!`
      : isLost
        ? state.lossReason === "timeout"
          ? "Reach the finish line before time runs out."
          : "Activate the bridge before crossing the gap."
        : "Press P or Esc to resume driving.";
    const actionLabel = isWon
      ? state.level === 1
        ? "NEXT LEVEL  [N]"
        : "RACE AGAIN  [R]"
      : isLost
        ? "RETRY  [R]"
        : "RESUME  [P]";

    const cardW = 420;
    const cardH = 228;
    const cardX = (CONFIG.WIDTH - cardW) / 2;
    const cardY = (CONFIG.HEIGHT - cardH) / 2 - 28;

    ctx.save();
    ctx.fillStyle = "rgba(5, 10, 22, 0.56)";
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    ctx.fillStyle = "rgba(10, 18, 36, 0.92)";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.font = '900 32px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(title, CONFIG.WIDTH / 2, cardY + 48);

    ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(subtitle, CONFIG.WIDTH / 2, cardY + 80);

    // Compact summary metrics
    const distMeters = Math.max(0, Math.round((state.car.x - TRACK.carSpawnX) / CONFIG.PIXELS_PER_METER));
    const stats = [
      { label: "SCORE", value: `${state.score}` },
      { label: "BEST", value: `${state.bestScore}` },
      { label: "TIME", value: `${state.raceTime.toFixed(1)}s` },
      { label: "BRIDGES", value: `${state.bridgesCrossed}/${TRACK.gaps.length}` },
    ];
    const statW = 86;
    const startSX = CONFIG.WIDTH / 2 - (stats.length * statW) / 2 + statW / 2;
    for (let i = 0; i < stats.length; i++) {
      const sx = startSX + i * statW;
      ctx.fillStyle = "#94a3b8";
      ctx.font = '700 10px "Cascadia Mono", Consolas, monospace';
      ctx.fillText(stats[i].label, sx, cardY + 116);
      ctx.fillStyle = "#f8fafc";
      ctx.font = '800 16px "Cascadia Mono", Consolas, monospace';
      ctx.fillText(stats[i].value, sx, cardY + 136);
    }

    // Distance note for lost screen
    if (isLost) {
      ctx.fillStyle = "#fca5a5";
      ctx.font = '600 11px "Cascadia Mono", Consolas, monospace';
      ctx.fillText(`Distance Reached: ${distMeters}m`, CONFIG.WIDTH / 2, cardY + 158);
    }

    // Action pill button
    const btn = getOverlayButtonRect();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10);
    ctx.fill();

    ctx.fillStyle = "#081229";
    ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(actionLabel, CONFIG.WIDTH / 2, btn.y + btn.h / 2 + 0.5);

    ctx.restore();
  }

  function gameLoop(timestamp) {
    if (!state.running) return;

    if (state.lastTimestamp === 0) {
      state.lastTimestamp = timestamp;
    }

    const rawDt = (timestamp - state.lastTimestamp) / 1000;
    state.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), CONFIG.MAX_DT);

    update(dt);
    render();

    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  // =========================================================================
  // UI, Minimap Peek & Keyboard Controls
  // =========================================================================
  function getCanvasLogicalPoint(event) {
    const rect = state.canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CONFIG.WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CONFIG.HEIGHT,
    };
  }

  function bindUI() {
    state.ui.titleOverlay = document.getElementById("title-overlay");
    state.ui.btnReady = document.getElementById("btn-ready");
    state.ui.btnRestart = document.getElementById("btn-restart");
    state.ui.btnNextLevel = document.getElementById("btn-next-level");
    state.ui.btnSound = document.getElementById("btn-sound");
    state.ui.btnFullscreen = document.getElementById("btn-fullscreen");
    state.ui.hudLevel = document.getElementById("hud-level");
    state.ui.hudTime = document.getElementById("hud-time");
    state.ui.hudDistance = document.getElementById("hud-distance");
    state.ui.hudSpeed = document.getElementById("hud-speed");
    state.ui.hudScore = document.getElementById("hud-score");
    state.ui.hudBest = document.getElementById("hud-best");
    state.ui.screenStatus = document.getElementById("screen-status");

    if (state.ui.btnReady) {
      state.ui.btnReady.addEventListener("click", () => setScreen("playing"));
    }

    if (state.ui.btnRestart) {
      state.ui.btnRestart.addEventListener("click", () => {
        resetVehicle(true);
        setScreen("playing");
      });
    }

    if (state.ui.btnNextLevel) {
      state.ui.btnNextLevel.addEventListener("click", () => {
        loadLevel(state.level === 1 ? 2 : 1);
        setScreen("playing");
      });
    }

    if (state.ui.btnSound) {
      state.ui.btnSound.addEventListener("click", () => {
        state.soundEnabled = !state.soundEnabled;
        state.ui.btnSound.setAttribute("aria-pressed", String(state.soundEnabled));
      });
    }

    if (state.ui.btnFullscreen && state.container) {
      state.ui.btnFullscreen.addEventListener("click", () => {
        if (!document.fullscreenElement) {
          state.container.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      });
    }

    // Clicking the canvas handles overlay action buttons (Paused / Won / Lost) and minimap peeking
    if (state.canvas) {
      state.canvas.addEventListener("pointerdown", (event) => {
        const pt = getCanvasLogicalPoint(event);

        if (state.screen === "paused" || state.screen === "won" || state.screen === "lost") {
          const btn = getOverlayButtonRect();
          if (pt.x >= btn.x && pt.x <= btn.x + btn.w && pt.y >= btn.y && pt.y <= btn.y + btn.h) {
            if (state.screen === "paused") {
              setScreen("playing");
            } else if (state.screen === "won" && state.level === 1) {
              loadLevel(2);
              setScreen("playing");
            } else {
              resetVehicle(true);
              setScreen("playing");
            }
            return;
          }
        }

        const map = getMinimapRect();
        if (
          pt.x >= map.x &&
          pt.x <= map.x + map.w &&
          pt.y >= map.y &&
          pt.y <= map.y + map.h
        ) {
          if (state.screen === "title") {
            setScreen("playing");
          }
          const padX = 18;
          const ratio = clamp((pt.x - (map.x + padX)) / (map.w - padX * 2), 0, 1);
          const centerWorldX = ratio * TRACK.totalWidth;
          state.cameraOverrideX = clamp(centerWorldX - CONFIG.WIDTH / 2, 0, TRACK.maxCameraX);
        }
      });
    }

    window.addEventListener("keydown", (event) => {
      const code = event.code;
      const key = event.key;
      const isRight = code === "ArrowRight" || code === "KeyD" || key === "d" || key === "D";
      const isLeft = code === "ArrowLeft" || code === "KeyA" || key === "a" || key === "A";
      const isUp = code === "ArrowUp" || code === "KeyW" || key === "w" || key === "W";
      const isDown = code === "ArrowDown" || code === "KeyS" || key === "s" || key === "S";
      const isBoost = code === "Space" || key === " ";
      const isBridge = code === "KeyE" || code === "KeyB" || key === "e" || key === "E" || key === "b" || key === "B";
      const isPause = code === "KeyP" || key === "p" || key === "P";
      const isReset = code === "KeyR" || key === "r" || key === "R";

      if (isRight || isLeft || isUp || isDown || isBoost) {
        event.preventDefault();
      }

      if ((isPause || code === "Escape" || key === "Escape") && !event.repeat) {
        if (state.screen === "playing") {
          setScreen("paused");
        } else if (state.screen === "paused") {
          setScreen("playing");
        } else if (state.screen === "won" || state.screen === "lost") {
          setScreen("title");
        }
        return;
      }

      if (state.screen === "paused") {
        if ((code === "Enter" || key === "Enter" || isBoost) && !event.repeat) {
          setScreen("playing");
        } else if (isReset && !event.repeat) {
          resetVehicle(false);
          setScreen("playing");
        }
        return;
      }

      if (state.screen === "won" || state.screen === "lost") {
        if ((code === "KeyN" || key === "n" || key === "N") && state.screen === "won" && state.level === 1 && !event.repeat) {
          loadLevel(2);
          setScreen("playing");
        } else if ((code === "Enter" || key === "Enter" || isBoost || isReset) && !event.repeat) {
          resetVehicle(true);
          setScreen("playing");
        }
        return;
      }

      if ((code === "KeyL" || key === "l" || key === "L") && !event.repeat) {
        loadLevel(state.level === 1 ? 2 : 1);
        return;
      }

      if (isBridge && !event.repeat) {
        triggerNearestBridge();
      } else if (/^[1-9]$/.test(key) && !event.repeat) {
        triggerBridgeByNumber(Number(key));
      } else if (isRight) {
        state.keys.right = true;
        if (state.screen === "title") setScreen("playing");
      } else if (isLeft) {
        state.keys.left = true;
        if (state.screen === "title") setScreen("playing");
      } else if (isUp) {
        state.keys.up = true;
        if (state.screen === "title") setScreen("playing");
      } else if (isDown) {
        state.keys.down = true;
      } else if (isBoost) {
        state.keys.boost = true;
        if (state.screen === "title") setScreen("playing");
      } else if ((code === "Enter" || key === "Enter") && state.screen === "title") {
        event.preventDefault();
        setScreen("playing");
      } else if (isReset) {
        if (state.screen === "title") {
          setScreen("playing");
        } else {
          resetVehicle(false);
        }
      }
    });

    window.addEventListener("keyup", (event) => {
      const code = event.code;
      const key = event.key;
      if (code === "ArrowRight" || code === "KeyD" || key === "d" || key === "D") {
        state.keys.right = false;
      } else if (code === "ArrowLeft" || code === "KeyA" || key === "a" || key === "A") {
        state.keys.left = false;
      } else if (code === "ArrowUp" || code === "KeyW" || key === "w" || key === "W") {
        state.keys.up = false;
      } else if (code === "ArrowDown" || code === "KeyS" || key === "s" || key === "S") {
        state.keys.down = false;
      } else if (code === "Space" || key === " ") {
        state.keys.boost = false;
      }
    });

    // Clear held keys on window blur so the car never gets stuck accelerating
    window.addEventListener("blur", () => {
      state.keys.left = false;
      state.keys.right = false;
      state.keys.up = false;
      state.keys.down = false;
      state.keys.boost = false;
    });
  }

  function handleVisibilityChange() {
    if (!document.hidden) {
      state.lastTimestamp = 0;
    }
  }

  function init() {
    const canvas = document.getElementById("gameCanvas");
    const container = document.getElementById("game-container");
    if (!canvas || !container) {
      console.error("Failed to initialize G0069: Bridge Racer viewport.");
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.error("Failed to acquire 2D rendering context.");
      return;
    }

    state.canvas = canvas;
    state.ctx = ctx;
    state.container = container;

    bindUI();
    resizeCanvas();

    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    state.running = true;
    state.lastTimestamp = 0;
    state.rafId = window.requestAnimationFrame(gameLoop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
