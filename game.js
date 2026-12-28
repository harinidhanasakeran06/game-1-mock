(() => {
  "use strict";

  // Core logical canvas & scene configuration
  const CONFIG = Object.freeze({
    TITLE: "G0069: Bridge Racer",
    WIDTH: 1280,
    HEIGHT: 720,
    MAX_DT: 0.05,
    HORIZON_Y: 432,
    DECK_Y: 500,
    ROAD_HEIGHT: 46,
    WATER_Y: 582,
    IDLE_SPEED_KMH: 88,
    CRUISE_SPEED_KMH: 196,
  });

  // Centralized state (ready to expand with physics/gameplay in Phase 3+)
  const state = {
    canvas: null,
    ctx: null,
    container: null,
    dpr: 1,
    running: false,
    lastTimestamp: 0,
    elapsed: 0,
    scrollDistance: 0,
    currentSpeed: CONFIG.IDLE_SPEED_KMH,
    targetSpeed: CONFIG.IDLE_SPEED_KMH,
    rafId: null,
    screen: "title", // "title" | "cruise-preview"
    soundEnabled: true,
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

  // Deterministic scenery data for crisp, reproducible frames
  const SCENE_DATA = {
    stars: createStars(58),
    clouds: [
      { x: 140, y: 122, scale: 1.15, speed: 6 },
      { x: 480, y: 88, scale: 0.85, speed: 4.5 },
      { x: 820, y: 146, scale: 1.25, speed: 7 },
      { x: 1120, y: 108, scale: 0.95, speed: 5.2 },
      { x: 300, y: 195, scale: 0.72, speed: 8.5 },
      { x: 960, y: 215, scale: 0.78, speed: 9.2 },
    ],
    cityLeft: createCityBlocks(0, 470, 14, 17),
    cityRight: createCityBlocks(820, 1280, 13, 41),
    towerXs: [275, 1005],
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

  /**
   * Scales the canvas backing store cleanly for HiDPI displays while preserving
   * logical 1280×720 coordinates.
   */
  function resizeCanvas() {
    if (!state.canvas || !state.ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.dpr = dpr;
    state.canvas.width = Math.floor(CONFIG.WIDTH * dpr);
    state.canvas.height = Math.floor(CONFIG.HEIGHT * dpr);
    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    updateStatusBadge();
  }

  function updateStatusBadge() {
    if (!state.ui.screenStatus) return;
    const modeLabel = state.screen === "title" ? "SCREEN READY" : "TRACK PREVIEW";
    state.ui.screenStatus.textContent = `${modeLabel} • ${CONFIG.WIDTH}×${CONFIG.HEIGHT}`;
  }

  /**
   * Switches between the title screen and the unobstructed track preview.
   */
  function setScreen(nextScreen) {
    state.screen = nextScreen;
    const isTitle = nextScreen === "title";

    if (state.ui.titleOverlay) {
      state.ui.titleOverlay.classList.toggle("is-hidden", !isTitle);
    }
    state.targetSpeed = isTitle ? CONFIG.IDLE_SPEED_KMH : CONFIG.CRUISE_SPEED_KMH;
    updateStatusBadge();
  }

  function formatNumber(value, width) {
    return String(Math.floor(value)).padStart(width, "0");
  }

  function updateHudReadout() {
    if (state.ui.hudSpeed) {
      state.ui.hudSpeed.innerHTML = `${Math.round(state.currentSpeed)}<small>km/h</small>`;
    }
    if (state.screen === "cruise-preview") {
      if (state.ui.hudDistance) {
        state.ui.hudDistance.innerHTML = `${formatNumber(state.scrollDistance * 0.08, 4)}<small>m</small>`;
      }
      if (state.ui.hudScore) {
        state.ui.hudScore.textContent = formatNumber(state.scrollDistance * 0.45, 5);
      }
    }
  }

  /**
   * Advances simulation timers, parallax scroll, and smooth showcase speed.
   */
  function update(dt) {
    state.elapsed += dt;
    state.currentSpeed += (state.targetSpeed - state.currentSpeed) * Math.min(1, dt * 3.5);
    const pxPerSecond = state.currentSpeed * 4.4;
    state.scrollDistance += pxPerSecond * dt;

    updateHudReadout();
  }

  // =========================================================================
  // Scene Rendering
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

    // Twinkling upper-sky stars
    ctx.save();
    for (const s of SCENE_DATA.stars) {
      const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(state.elapsed * s.speed + s.phase));
      ctx.fillStyle = `rgba(241, 245, 249, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Setting sun glow on the horizon center
    const sunX = CONFIG.WIDTH * 0.5;
    const sunY = CONFIG.HORIZON_Y - 12;

    const halo = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 290);
    halo.addColorStop(0, "rgba(255, 236, 179, 0.85)");
    halo.addColorStop(0.28, "rgba(251, 146, 60, 0.42)");
    halo.addColorStop(0.65, "rgba(234, 88, 12, 0.12)");
    halo.addColorStop(1, "rgba(234, 88, 12, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 290, 0, Math.PI * 2);
    ctx.fill();

    // Crisp retro-modern striped sun disc
    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, 74, Math.PI, 0);
    ctx.lineTo(sunX + 74, CONFIG.HORIZON_Y + 4);
    ctx.lineTo(sunX - 74, CONFIG.HORIZON_Y + 4);
    ctx.closePath();
    ctx.clip();

    const sunGrad = ctx.createLinearGradient(0, sunY - 74, 0, CONFIG.HORIZON_Y);
    sunGrad.addColorStop(0, "#fef08a");
    sunGrad.addColorStop(0.55, "#fb923c");
    sunGrad.addColorStop(1, "#ef4444");
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - 78, sunY - 78, 156, 100);

    // Subtle horizon slice bands through lower sun
    ctx.fillStyle = "rgba(166, 76, 67, 0.5)";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(sunX - 78, sunY - 30 + i * 10, 156, 2 + i * 0.6);
    }
    ctx.restore();
  }

  function drawClouds(ctx) {
    ctx.save();
    for (const c of SCENE_DATA.clouds) {
      const wrapW = CONFIG.WIDTH + 260;
      const x = ((c.x + state.elapsed * c.speed) % wrapW) - 130;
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
    // Distant ridge
    ctx.fillStyle = "#1c2440";
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.HORIZON_Y);
    const farPoints = [
      [0, 392], [110, 355], [225, 384], [340, 344], [470, 392],
      [600, 412], [720, 395], [840, 350], [975, 380], [1110, 338], [1280, 382],
    ];
    for (const [px, py] of farPoints) {
      ctx.lineTo(px, py);
    }
    ctx.lineTo(CONFIG.WIDTH, CONFIG.HORIZON_Y + 4);
    ctx.closePath();
    ctx.fill();

    // Closer headland silhouettes
    ctx.fillStyle = "#111a31";
    ctx.beginPath();
    ctx.moveTo(0, CONFIG.HORIZON_Y);
    const nearPoints = [
      [0, 415], [140, 392], [290, 418], [410, 428],
      [870, 428], [1010, 404], [1145, 388], [1280, 410],
    ];
    for (const [px, py] of nearPoints) {
      ctx.lineTo(px, py);
    }
    ctx.lineTo(CONFIG.WIDTH, CONFIG.HORIZON_Y + 4);
    ctx.closePath();
    ctx.fill();
  }

  function drawSkyline(ctx) {
    const drawGroup = (blocks) => {
      for (const b of blocks) {
        const top = CONFIG.HORIZON_Y - b.h;
        ctx.fillStyle = "#0e172a";
        ctx.fillRect(b.x, top, b.w, b.h + 4);

        // Soft rim light on inner horizon-facing edge
        ctx.fillStyle = "rgba(251, 146, 60, 0.14)";
        ctx.fillRect(b.x, top, b.w, 2);

        for (const win of b.windows) {
          ctx.fillStyle = win.warm
            ? "rgba(253, 224, 71, 0.45)"
            : "rgba(56, 189, 248, 0.3)";
          ctx.fillRect(b.x + win.cx * b.w - 1.5, top + win.ry * b.h, 3, 4);
        }
      }
    };

    drawGroup(SCENE_DATA.cityLeft);
    drawGroup(SCENE_DATA.cityRight);
  }

  function drawWater(ctx) {
    const waterTop = CONFIG.HORIZON_Y;
    const waterH = CONFIG.HEIGHT - waterTop;

    const water = ctx.createLinearGradient(0, waterTop, 0, CONFIG.HEIGHT);
    water.addColorStop(0, "#1f3a5f");
    water.addColorStop(0.28, "#102845");
    water.addColorStop(0.65, "#0a1c33");
    water.addColorStop(1, "#06101f");
    ctx.fillStyle = water;
    ctx.fillRect(0, waterTop, CONFIG.WIDTH, waterH);

    // Warm sunset reflection shimmer down the water center
    ctx.save();
    for (let i = 0; i < 24; i++) {
      const progress = i / 24;
      const y = waterTop + 6 + progress * (waterH - 16);
      const halfW = (32 + progress * 145) * (0.85 + 0.15 * Math.sin(state.elapsed * 2.2 + i * 0.8));
      const drift = Math.sin(state.elapsed * 1.5 + i * 1.1) * 14;
      const alpha = (1 - progress * 0.72) * 0.46;
      ctx.fillStyle = i < 6
        ? `rgba(254, 240, 138, ${alpha.toFixed(3)})`
        : `rgba(249, 115, 22, ${(alpha * 0.75).toFixed(3)})`;
      ctx.fillRect(CONFIG.WIDTH / 2 - halfW + drift, y, halfW * 2, 2 + progress * 2.4);
    }

    // Subtle horizontal wave streaks below the deck
    ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
    for (let i = 0; i < 10; i++) {
      const y = CONFIG.WATER_Y + 12 + i * 13;
      const speed = 35 + (i % 3) * 18;
      const x = ((i * 190 - state.elapsed * speed) % (CONFIG.WIDTH + 220) + (CONFIG.WIDTH + 220)) % (CONFIG.WIDTH + 220) - 110;
      ctx.fillRect(x, y, 75 + (i % 4) * 28, 2);
    }
    ctx.restore();
  }

  function getMainCableY(x) {
    const [leftX, rightX] = SCENE_DATA.towerXs;
    const towerTopY = 236;
    const midDipY = CONFIG.DECK_Y - 14;

    if (x >= leftX && x <= rightX) {
      const t = (x - leftX) / (rightX - leftX);
      return (1 - t) * (1 - t) * towerTopY + 2 * (1 - t) * t * midDipY + t * t * towerTopY;
    }
    if (x < leftX) {
      const t = x / leftX;
      return (1 - t) * (CONFIG.DECK_Y - 8) + t * towerTopY - Math.sin(t * Math.PI) * 18;
    }
    const t = (x - rightX) / (CONFIG.WIDTH - rightX);
    return (1 - t) * towerTopY + t * (CONFIG.DECK_Y - 8) - Math.sin(t * Math.PI) * 18;
  }

  function drawBridgeBackground(ctx) {
    // Bridge support piers into water
    for (const tx of SCENE_DATA.towerXs) {
      // Pier base in water
      ctx.fillStyle = "#0b1424";
      ctx.fillRect(tx - 34, CONFIG.WATER_Y - 16, 68, CONFIG.HEIGHT - (CONFIG.WATER_Y - 16));
      ctx.fillStyle = "rgba(56, 189, 248, 0.2)";
      ctx.fillRect(tx - 36, CONFIG.WATER_Y + 4, 72, 3);

      // Steel A-frame tower
      ctx.fillStyle = "#16243d";
      ctx.fillRect(tx - 17, 224, 34, CONFIG.WATER_Y - 224);
      ctx.fillStyle = "#223456";
      ctx.fillRect(tx - 17, 224, 11, CONFIG.WATER_Y - 224);

      // Cross beams
      ctx.fillStyle = "#1d2f4d";
      ctx.fillRect(tx - 28, 260, 56, 12);
      ctx.fillRect(tx - 26, 336, 52, 12);
      ctx.fillRect(tx - 24, 412, 48, 12);

      // Warm rim highlight on inner side facing sunset
      const innerEdge = tx < CONFIG.WIDTH / 2 ? tx + 14 : tx - 17;
      ctx.fillStyle = "rgba(251, 146, 60, 0.35)";
      ctx.fillRect(innerEdge, 224, 3, CONFIG.DECK_Y - 224);

      // Pulsing aviation warning beacon on tower peak
      const beaconPulse = 0.45 + 0.55 * Math.sin(state.elapsed * 4.2 + (tx > 600 ? 1.4 : 0));
      ctx.fillStyle = "#334155";
      ctx.fillRect(tx - 2, 206, 4, 18);

      const beaconGlow = ctx.createRadialGradient(tx, 205, 1, tx, 205, 22);
      beaconGlow.addColorStop(0, `rgba(248, 113, 113, ${beaconPulse.toFixed(3)})`);
      beaconGlow.addColorStop(1, "rgba(248, 113, 113, 0)");
      ctx.fillStyle = beaconGlow;
      ctx.beginPath();
      ctx.arc(tx, 205, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(254, 202, 202, ${Math.min(1, beaconPulse + 0.2).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(tx, 205, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Vertical suspender cables
    ctx.save();
    ctx.strokeStyle = "rgba(226, 232, 240, 0.26)";
    ctx.lineWidth = 1.4;
    for (let x = 32; x < CONFIG.WIDTH; x += 36) {
      if (SCENE_DATA.towerXs.some((tx) => Math.abs(x - tx) < 20)) continue;
      const topY = getMainCableY(x);
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, CONFIG.DECK_Y);
      ctx.stroke();
    }

    // Main catenary suspension cable
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, getMainCableY(0));
    for (let x = 8; x <= CONFIG.WIDTH; x += 8) {
      ctx.lineTo(x, getMainCableY(x));
    }
    ctx.stroke();

    // Subtle amber sunset reflection on top of cable
    ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, getMainCableY(0) - 1.5);
    for (let x = 8; x <= CONFIG.WIDTH; x += 8) {
      ctx.lineTo(x, getMainCableY(x) - 1.5);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawBridgeDeckAndRoad(ctx) {
    const deckTop = CONFIG.DECK_Y;
    const roadBottom = deckTop + CONFIG.ROAD_HEIGHT;
    const girderBottom = roadBottom + 36;
    const scroll = state.scrollDistance;

    // Concrete deck backdrop / guardrail shadow
    ctx.fillStyle = "#334155";
    ctx.fillRect(0, deckTop - 10, CONFIG.WIDTH, 10);

    // Repeating glowing bridge deck street lamps
    const lampPeriod = 160;
    const lampOffset = scroll % lampPeriod;
    for (let x = -lampPeriod; x < CONFIG.WIDTH + lampPeriod; x += lampPeriod) {
      const lx = x - lampOffset;
      ctx.fillStyle = "#475569";
      ctx.fillRect(lx - 2, deckTop - 42, 4, 34);
      ctx.fillRect(lx - 2, deckTop - 42, 12, 3);

      const lampGlow = ctx.createRadialGradient(lx + 9, deckTop - 39, 1, lx + 9, deckTop - 39, 34);
      lampGlow.addColorStop(0, "rgba(254, 240, 138, 0.85)");
      lampGlow.addColorStop(0.4, "rgba(251, 191, 36, 0.2)");
      lampGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(lx + 9, deckTop - 39, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Top racing guardrail
    ctx.fillStyle = "#64748b";
    ctx.fillRect(0, deckTop - 10, CONFIG.WIDTH, 3);
    const postPeriod = 40;
    const postOffset = scroll % postPeriod;
    ctx.fillStyle = "#475569";
    for (let x = -postPeriod; x < CONFIG.WIDTH + postPeriod; x += postPeriod) {
      ctx.fillRect(x - postOffset, deckTop - 10, 4, 10);
    }

    // Asphalt road surface
    const asphalt = ctx.createLinearGradient(0, deckTop, 0, roadBottom);
    asphalt.addColorStop(0, "#242c3b");
    asphalt.addColorStop(0.5, "#1d2432");
    asphalt.addColorStop(1, "#141923");
    ctx.fillStyle = asphalt;
    ctx.fillRect(0, deckTop, CONFIG.WIDTH, CONFIG.ROAD_HEIGHT);

    // Top white shoulder edge line
    ctx.fillStyle = "rgba(241, 245, 249, 0.72)";
    ctx.fillRect(0, deckTop + 3, CONFIG.WIDTH, 2);

    // Scrolling dashed amber racing centerline
    const dashPeriod = 72;
    const dashOffset = scroll % dashPeriod;
    ctx.fillStyle = "#f59e0b";
    for (let x = -dashPeriod; x < CONFIG.WIDTH + dashPeriod; x += dashPeriod) {
      ctx.fillRect(x - dashOffset, deckTop + CONFIG.ROAD_HEIGHT / 2 - 2, 36, 4);
    }

    // Racing red/white rumble curb along lower road edge
    const curbW = 28;
    const curbOffset = scroll % (curbW * 2);
    for (let x = -curbW * 2; x < CONFIG.WIDTH + curbW * 2; x += curbW) {
      const idx = Math.floor((x + curbOffset) / curbW);
      ctx.fillStyle = idx % 2 === 0 ? "#ef4444" : "#e2e8f0";
      ctx.fillRect(x - curbOffset, roadBottom - 5, curbW + 0.5, 5);
    }

    // Steel truss girder below deck
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, roadBottom, CONFIG.WIDTH, girderBottom - roadBottom);
    ctx.strokeStyle = "#263653";
    ctx.lineWidth = 3;
    const trussPeriod = 56;
    const trussOffset = scroll % trussPeriod;
    ctx.beginPath();
    for (let x = -trussPeriod; x < CONFIG.WIDTH + trussPeriod; x += trussPeriod) {
      const tx = x - trussOffset;
      ctx.moveTo(tx, girderBottom);
      ctx.lineTo(tx + trussPeriod / 2, roadBottom + 2);
      ctx.lineTo(tx + trussPeriod, girderBottom);
    }
    ctx.stroke();

    // Girder top/bottom steel flanges
    ctx.fillStyle = "#334155";
    ctx.fillRect(0, roadBottom, CONFIG.WIDTH, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, girderBottom - 5, CONFIG.WIDTH, 5);
  }

  /**
   * Renders the hero GT race car positioned on the bridge deck for racing-theme framing.
   */
  function drawShowcaseCar(ctx) {
    const roadY = CONFIG.DECK_Y + 32;
    const bounce = Math.sin(state.elapsed * (state.currentSpeed * 0.14)) * 1.1;
    const carX = 430 + Math.sin(state.elapsed * 0.85) * 6;
    const carY = roadY + bounce;

    ctx.save();
    ctx.translate(carX, carY);

    // Headlight beam sweeping across the asphalt
    const beam = ctx.createLinearGradient(78, -12, 340, 12);
    beam.addColorStop(0, "rgba(254, 249, 195, 0.42)");
    beam.addColorStop(0.5, "rgba(254, 240, 138, 0.12)");
    beam.addColorStop(1, "rgba(254, 240, 138, 0)");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(78, -16);
    ctx.lineTo(355, -36);
    ctx.lineTo(355, 22);
    ctx.lineTo(78, -2);
    ctx.closePath();
    ctx.fill();

    // Exhaust glow / boost shimmer in preview mode
    const exhaustLen = state.screen === "cruise-preview"
      ? 26 + Math.sin(state.elapsed * 42) * 10
      : 10 + Math.sin(state.elapsed * 22) * 3;
    const exhaust = ctx.createLinearGradient(-84, -8, -84 - exhaustLen, -8);
    exhaust.addColorStop(0, "rgba(56, 189, 248, 0.9)");
    exhaust.addColorStop(0.45, "rgba(249, 115, 22, 0.7)");
    exhaust.addColorStop(1, "rgba(249, 115, 22, 0)");
    ctx.fillStyle = exhaust;
    ctx.beginPath();
    ctx.moveTo(-84, -12);
    ctx.lineTo(-84 - exhaustLen, -8);
    ctx.lineTo(-84, -3);
    ctx.closePath();
    ctx.fill();

    // Ground contact shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.52)";
    ctx.beginPath();
    ctx.ellipse(0, 4, 92, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear GT wing
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-84, -39, 12, 18);
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.moveTo(-94, -44);
    ctx.lineTo(-68, -42);
    ctx.lineTo(-66, -37);
    ctx.lineTo(-92, -39);
    ctx.closePath();
    ctx.fill();

    // Main aerodynamic body shell
    const bodyGrad = ctx.createLinearGradient(-88, -40, 88, 0);
    bodyGrad.addColorStop(0, "#b91c1c");
    bodyGrad.addColorStop(0.45, "#ef4444");
    bodyGrad.addColorStop(0.85, "#f97316");
    bodyGrad.addColorStop(1, "#dc2626");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-84, -6);
    ctx.lineTo(-82, -26);
    ctx.lineTo(-56, -30);
    ctx.lineTo(-28, -46);
    ctx.lineTo(14, -45);
    ctx.lineTo(44, -27);
    ctx.lineTo(80, -20);
    ctx.quadraticCurveTo(92, -16, 88, -5);
    ctx.lineTo(-84, -5);
    ctx.closePath();
    ctx.fill();

    // Crisp side racing stripe
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(-80, -16);
    ctx.lineTo(84, -13);
    ctx.lineTo(82, -9);
    ctx.lineTo(-80, -12);
    ctx.closePath();
    ctx.fill();

    // Tinted cockpit canopy glass
    const glassGrad = ctx.createLinearGradient(-30, -44, 30, -26);
    glassGrad.addColorStop(0, "#0f172a");
    glassGrad.addColorStop(0.5, "#1e3a5f");
    glassGrad.addColorStop(1, "#0b1220");
    ctx.fillStyle = glassGrad;
    ctx.beginPath();
    ctx.moveTo(-42, -28);
    ctx.lineTo(-24, -42);
    ctx.lineTo(12, -41);
    ctx.lineTo(36, -27);
    ctx.closePath();
    ctx.fill();

    // Specular window sheen
    ctx.strokeStyle = "rgba(186, 230, 253, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -39);
    ctx.lineTo(10, -38);
    ctx.stroke();

    // Taillight glow
    ctx.fillStyle = "#ff4d6d";
    ctx.shadowColor = "#ef4444";
    ctx.shadowBlur = 12;
    ctx.fillRect(-85, -24, 5, 8);
    ctx.shadowBlur = 0;

    // Headlight lens
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(80, -18, 7, 5);

    // Side door number badge
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -18, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = '800 9px "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("69", 0, -17.5);

    // Wheels
    drawWheel(ctx, -52, -3, 15.5);
    drawWheel(ctx, 52, -3, 15.5);

    ctx.restore();
  }

  function drawWheel(ctx, x, y, radius) {
    const angle = state.scrollDistance / radius;

    ctx.save();
    ctx.translate(x, y);

    // Tire
    ctx.fillStyle = "#0b0f19";
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Tire sidewall highlight
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 2.5, 0, Math.PI * 2);
    ctx.stroke();

    // Alloy rim
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.58, 0, Math.PI * 2);
    ctx.fill();

    // Spinning spokes
    ctx.rotate(angle);
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 5; i++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, radius * 0.54);
      ctx.stroke();
    }

    // Center lock nut
    ctx.fillStyle = "#ef4444";
    ctx.beginPath();
    ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawAtmosphere(ctx) {
    // Subtle racing speed streaks when previewing higher speed
    const intensity = Math.max(0, (state.currentSpeed - 95) / 110);
    if (intensity > 0.04) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${(intensity * 0.22).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 7; i++) {
        const y = CONFIG.DECK_Y - 120 + i * 26;
        const period = 900 + i * 110;
        const x = CONFIG.WIDTH - ((state.scrollDistance * 1.9 + i * 210) % period);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 48 + intensity * 72, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Soft cinema vignette to frame the racing viewport
    const vignette = ctx.createRadialGradient(
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      CONFIG.WIDTH * 0.34,
      CONFIG.WIDTH / 2,
      CONFIG.HEIGHT / 2,
      CONFIG.WIDTH * 0.68
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(4, 9, 20, 0.42)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  }

  /**
   * Main render pass in back-to-front painter's order.
   */
  function render() {
    const ctx = state.ctx;
    if (!ctx) return;

    drawSky(ctx);
    drawClouds(ctx);
    drawMountains(ctx);
    drawSkyline(ctx);
    drawWater(ctx);
    drawBridgeBackground(ctx);
    drawBridgeDeckAndRoad(ctx);
    drawShowcaseCar(ctx);
    drawAtmosphere(ctx);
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
  // UI & Lifecycle Bindings
  // =========================================================================

  function bindUI() {
    state.ui.titleOverlay = document.getElementById("title-overlay");
    state.ui.btnReady = document.getElementById("btn-ready");
    state.ui.btnSound = document.getElementById("btn-sound");
    state.ui.btnFullscreen = document.getElementById("btn-fullscreen");
    state.ui.hudDistance = document.getElementById("hud-distance");
    state.ui.hudSpeed = document.getElementById("hud-speed");
    state.ui.hudScore = document.getElementById("hud-score");
    state.ui.hudBest = document.getElementById("hud-best");
    state.ui.screenStatus = document.getElementById("screen-status");

    if (state.ui.btnReady) {
      state.ui.btnReady.addEventListener("click", () => {
        setScreen("cruise-preview");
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

    // Allow pressing Escape or R to return to the title overlay during preview
    window.addEventListener("keydown", (event) => {
      if ((event.key === "Escape" || event.key === "r" || event.key === "R") && state.screen === "cruise-preview") {
        setScreen("title");
        state.scrollDistance = 0;
        if (state.ui.hudDistance) {
          state.ui.hudDistance.innerHTML = '0000<small>m</small>';
        }
        if (state.ui.hudScore) {
          state.ui.hudScore.textContent = "00000";
        }
      } else if ((event.key === "Enter" || event.key === " ") && state.screen === "title") {
        setScreen("cruise-preview");
      }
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
