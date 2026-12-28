(() => {
  "use strict";

  // Core game configuration
  const CONFIG = Object.freeze({
    TITLE: "G0069: BRIDGE RACER",
    SUBTITLE: "Phase 1 – Project Setup Ready",
    WIDTH: 1280,
    HEIGHT: 720,
    MAX_DT: 0.05, // Clamp delta time (seconds) to keep simulation stable
  });

  // Centralized game state (ready to expand in subsequent phases)
  const state = {
    canvas: null,
    ctx: null,
    dpr: 1,
    running: false,
    lastTimestamp: 0,
    elapsed: 0,
    rafId: null,
    scene: "boot",
  };

  /**
   * Scales the canvas backing store for sharp rendering on HiDPI displays
   * while maintaining a consistent logical coordinate system (WIDTH x HEIGHT).
   */
  function resizeCanvas() {
    if (!state.canvas || !state.ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.dpr = dpr;
    state.canvas.width = Math.floor(CONFIG.WIDTH * dpr);
    state.canvas.height = Math.floor(CONFIG.HEIGHT * dpr);
    state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * Updates simulation timers and future gameplay systems.
   * @param {number} dt Elapsed time in seconds since the previous frame.
   */
  function update(dt) {
    state.elapsed += dt;
  }

  /**
   * Draws a stylized dusk sky backdrop for the initial setup screen.
   */
  function drawBackground(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, CONFIG.HEIGHT);
    sky.addColorStop(0, "#0b1426");
    sky.addColorStop(0.55, "#172a4a");
    sky.addColorStop(0.8, "#253e63");
    sky.addColorStop(1, "#0d1b30");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);

    // Subtle engineering grid to confirm crisp logical coordinate scaling
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.06)";
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x <= CONFIG.WIDTH; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CONFIG.HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= CONFIG.HEIGHT; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CONFIG.WIDTH, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draws a subtle placeholder bridge silhouette and water reflection.
   */
  function drawBridgePreview(ctx) {
    const deckY = 485;
    const waterY = 565;

    // Water band
    const water = ctx.createLinearGradient(0, waterY, 0, CONFIG.HEIGHT);
    water.addColorStop(0, "rgba(14, 116, 144, 0.28)");
    water.addColorStop(1, "rgba(8, 22, 40, 0.9)");
    ctx.fillStyle = water;
    ctx.fillRect(0, waterY, CONFIG.WIDTH, CONFIG.HEIGHT - waterY);

    // Shimmering water line
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = waterY + 20 + i * 22;
      const offset = Math.sin(state.elapsed * 1.4 + i * 0.9) * 18;
      ctx.beginPath();
      ctx.moveTo(180 + offset + i * 35, y);
      ctx.lineTo(CONFIG.WIDTH - 180 + offset - i * 35, y);
      ctx.stroke();
    }
    ctx.restore();

    // Suspension towers
    ctx.fillStyle = "#0e172a";
    const towerXs = [300, 980];
    for (const tx of towerXs) {
      ctx.fillRect(tx - 14, 290, 28, waterY - 290);
      ctx.fillRect(tx - 24, 340, 48, 12);
      ctx.fillRect(tx - 20, 420, 40, 10);
    }

    // Main suspension cables
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, deckY - 12);
    ctx.quadraticCurveTo(150, deckY - 10, 300, 295);
    ctx.quadraticCurveTo(CONFIG.WIDTH / 2, deckY + 12, 980, 295);
    ctx.quadraticCurveTo(1130, deckY - 10, CONFIG.WIDTH, deckY - 12);
    ctx.stroke();

    // Vertical suspender lines
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    for (let x = 340; x < 980; x += 40) {
      const t = (x - 300) / (980 - 300);
      const cableY =
        (1 - t) * (1 - t) * 295 + 2 * (1 - t) * t * (deckY + 12) + t * t * 295;
      ctx.beginPath();
      ctx.moveTo(x, cableY);
      ctx.lineTo(x, deckY);
      ctx.stroke();
    }
    ctx.restore();

    // Bridge deck
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, deckY, CONFIG.WIDTH, 22);

    // Center dashed road stripe
    ctx.save();
    ctx.fillStyle = "#f59e0b";
    const dashPeriod = 56;
    const scroll = (state.elapsed * 45) % dashPeriod;
    for (let x = -dashPeriod; x < CONFIG.WIDTH + dashPeriod; x += dashPeriod) {
      ctx.fillRect(x - scroll, deckY + 9, 28, 4);
    }
    ctx.restore();
  }

  /**
   * Renders the Phase 1 title and canvas status confirmation.
   */
  function drawTitleOverlay(ctx) {
    const centerX = CONFIG.WIDTH / 2;

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Game code eyebrow
    ctx.font = '600 16px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#38bdf8";
    ctx.fillText("HTML5 CANVAS 2D PROJECT", centerX, 205);

    // Main title
    ctx.font = '800 58px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#f8fafc";
    ctx.shadowColor = "rgba(15, 23, 42, 0.65)";
    ctx.shadowBlur = 18;
    ctx.fillText(CONFIG.TITLE, centerX, 260);
    ctx.shadowBlur = 0;

    // Subtitle badge
    const pulse = 0.72 + Math.sin(state.elapsed * 2.5) * 0.28;
    ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = `rgba(245, 158, 11, ${pulse.toFixed(3)})`;
    ctx.fillText(CONFIG.SUBTITLE, centerX, 315);

    // Technical status line
    ctx.font = '400 14px "Cascadia Mono", Consolas, monospace';
    ctx.fillStyle = "rgba(148, 163, 184, 0.85)";
    ctx.fillText(
      `Canvas ${CONFIG.WIDTH}x${CONFIG.HEIGHT}  |  DPR ${state.dpr}x  |  index.html • style.css • game.js connected`,
      centerX,
      CONFIG.HEIGHT - 34
    );
    ctx.restore();
  }

  /**
   * Main render pass.
   */
  function render() {
    const ctx = state.ctx;
    if (!ctx) return;

    drawBackground(ctx);
    drawBridgePreview(ctx);
    drawTitleOverlay(ctx);
  }

  /**
   * Main fixed-clamped animation loop.
   * @param {number} timestamp High-resolution frame timestamp from rAF.
   */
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

  function handleVisibilityChange() {
    // Reset timestamp on tab return to avoid a huge delta jump
    if (!document.hidden) {
      state.lastTimestamp = 0;
    }
  }

  /**
   * Bootstraps the game project.
   */
  function init() {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) {
      console.error("Failed to find #gameCanvas element.");
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      console.error("Failed to initialize 2D rendering context.");
      return;
    }

    state.canvas = canvas;
    state.ctx = ctx;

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
