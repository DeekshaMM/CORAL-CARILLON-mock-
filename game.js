(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // Phase 19: Game Interface State & Overlay Elements
  let gameState = "menu"; // "menu" | "playing" | "paused" | "victory"
  const mainMenuEl = document.getElementById("mainMenu");
  const levelSelectEl = document.getElementById("levelSelectMenu");
  const pauseMenuEl = document.getElementById("pauseMenu");
  const victoryMenuEl = document.getElementById("victoryMenu");

  function showOverlay(el) {
    [mainMenuEl, levelSelectEl, pauseMenuEl, victoryMenuEl].forEach((m) => {
      if (m) m.classList.toggle("hidden", m !== el);
    });
  }

  function updateLevelButtons() {
    const b2 = document.getElementById("btnLvl2");
    const b3 = document.getElementById("btnLvl3");
    if (b2) {
      b2.disabled = unlockedLevel < 2;
      b2.textContent = unlockedLevel >= 2 ? "2 — Tidal Resonance" : "2 — Tidal Resonance (Locked)";
    }
    if (b3) {
      b3.disabled = unlockedLevel < 3;
      b3.textContent = unlockedLevel >= 3 ? "3 — Abyssal Symphony" : "3 — Abyssal Symphony (Locked)";
    }
  }

  document.getElementById("btnPlay")?.addEventListener("click", () => {
    startBackgroundMusic();
    loadLevel(1);
    gameState = "playing";
    showOverlay(null);
  });
  document.getElementById("btnOpenLevels")?.addEventListener("click", () => {
    updateLevelButtons();
    showOverlay(levelSelectEl);
  });
  document.getElementById("btnBackMenu")?.addEventListener("click", () => showOverlay(mainMenuEl));
  document.getElementById("btnLvl1")?.addEventListener("click", () => {
    startBackgroundMusic();
    loadLevel(1);
    gameState = "playing";
    showOverlay(null);
  });
  document.getElementById("btnLvl2")?.addEventListener("click", () => {
    if (unlockedLevel >= 2) {
      startBackgroundMusic();
      loadLevel(2);
      gameState = "playing";
      showOverlay(null);
    }
  });
  document.getElementById("btnLvl3")?.addEventListener("click", () => {
    if (unlockedLevel >= 3) {
      startBackgroundMusic();
      loadLevel(3);
      gameState = "playing";
      showOverlay(null);
    }
  });
  document.getElementById("btnResume")?.addEventListener("click", () => {
    gameState = "playing";
    showOverlay(null);
  });
  document.getElementById("btnRestart")?.addEventListener("click", () => {
    loadLevel(currentLevel);
    gameState = "playing";
    showOverlay(null);
  });
  document.getElementById("btnPauseLevels")?.addEventListener("click", () => {
    updateLevelButtons();
    showOverlay(levelSelectEl);
  });
  document.getElementById("btnPauseMenu")?.addEventListener("click", () => {
    gameState = "menu";
    showOverlay(mainMenuEl);
  });
  document.getElementById("btnVictoryReplay")?.addEventListener("click", () => {
    loadLevel(1);
    gameState = "playing";
    showOverlay(null);
  });
  document.getElementById("btnVictoryMenu")?.addEventListener("click", () => {
    gameState = "menu";
    showOverlay(mainMenuEl);
  });

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const SEAFLOOR_BASE = HEIGHT - 78;

  // Physics constants (underwater feel: floaty gravity, crisp jumps)
  const GRAVITY = 780;
  const JUMP_VELOCITY = -430;
  const WALK_ACCEL = 1550;
  const AIR_ACCEL = 980;
  const MAX_WALK_SPEED = 250;
  const GROUND_FRICTION = 10.5;
  const AIR_DRAG = 1.6;
  const COYOTE_TIME = 0.12;
  const JUMP_BUFFER_TIME = 0.12;

  // Input state
  const keys = new Set();
  const MOVE_KEYS = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyW",
    "KeyA",
    "KeyS",
    "KeyD",
    "KeyQ",
    "KeyE",
    "Space",
  ]);

  let jumpJustPressed = false;
  let jumpHeld = false;

  window.addEventListener("keydown", (e) => {
    if (e.code === "KeyP" || e.code === "Escape") {
      if (gameState === "playing") {
        gameState = "paused";
        showOverlay(pauseMenuEl);
      } else if (gameState === "paused") {
        gameState = "playing";
        showOverlay(null);
      }
      return;
    }
    if (e.code === "KeyM") {
      toggleBackgroundMusic();
      return;
    }
    if (!musicStarted) startBackgroundMusic();
    if (e.code === "KeyR") {
      resetPuzzle();
      return;
    }
    if (e.code === "Digit1") {
      loadLevel(1);
      return;
    }
    if (e.code === "Digit2") {
      if (unlockedLevel >= 2) loadLevel(2);
      else playErrorSound();
      return;
    }
    if (e.code === "Digit3") {
      if (unlockedLevel >= 3) loadLevel(3);
      else playErrorSound();
      return;
    }
    if ((e.code === "KeyN" || e.code === "Enter") && levelComplete) {
      const next = currentLevel < 3 ? currentLevel + 1 : 1;
      loadLevel(next);
      return;
    }
    if (MOVE_KEYS.has(e.code)) {
      e.preventDefault();
      if ((e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") && !keys.has(e.code)) {
        jumpJustPressed = true;
      }
      keys.add(e.code);
      jumpHeld = keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW");
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
    jumpHeld = keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW");
  });

  window.addEventListener("blur", () => {
    keys.clear();
    jumpHeld = false;
    jumpJustPressed = false;
  });

  // Terrain height function for the sandy seabed contour
  function getGroundY(x) {
    return (
      SEAFLOOR_BASE +
      Math.sin(x * 0.011 + 0.5) * 10 +
      Math.cos(x * 0.023) * 4
    );
  }

  // Phase 8: Level management (Level 1: Coral Awakening, Level 2: Tidal Resonance)
  let currentLevel = 1;
  // Phase 17: Unlocking system & checkpoint per level
  let unlockedLevel = 1;
  try {
    const saved = parseInt(localStorage.getItem("coralCarillonUnlocked") || "1", 10);
    if (saved >= 1 && saved <= 3) unlockedLevel = saved;
  } catch (_) {}

  const checkpoints = {
    1: { x: 448, activated: false },
    2: { x: 448, activated: false },
    3: { x: 448, activated: false },
  };

  function getSpawnX() {
    const cp = checkpoints[currentLevel];
    return cp && cp.activated ? cp.x : 76;
  }

  // Phase 9: Moving calcifying tide barriers (vertical, horizontal, pulse)
  const calcifyingBarriers = [
    { baseX: 280, baseY: 270, x: 280, y: 270, w: 28, h: 120, pattern: "vertical", amp: 85, speed: 1.5, phase: 0.0, warning: false, safeOpen: false },
    { baseX: 505, baseY: 315, x: 505, y: 315, w: 92, h: 24, pattern: "horizontal", amp: 70, speed: 1.25, phase: 1.4, warning: false, safeOpen: false },
    { baseX: 690, baseY: 240, x: 690, y: 240, w: 30, h: 160, pattern: "pulse", amp: 1, speed: 0.9, phase: 2.2, warning: false, safeOpen: false },
  ];

  // Environmental calcifying mineral dust flakes
  const mineralFlakes = Array.from({ length: 22 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    r: 1.5 + Math.random() * 2.5,
    speedY: 16 + Math.random() * 22,
    drift: -12 + Math.random() * 24,
    phase: Math.random() * Math.PI * 2,
  }));

  // Timed tidal geyser obstacles for Level 2
  const tidalObstacles = [
    { x: 325, w: 28, h: 175, cycle: 3.4, activeDur: 1.35, phase: 0.0, active: false, warning: false },
    { x: 565, w: 28, h: 210, cycle: 3.8, activeDur: 1.45, phase: 1.5, active: false, warning: false },
    { x: 745, w: 26, h: 165, cycle: 3.1, activeDur: 1.2, phase: 0.8, active: false, warning: false },
  ];

  // Level 1: Coral Awakening — simple, inviting reef platforms
  const level1Platforms = [
    { x: 185, y: HEIGHT - 170, w: 195, h: 22, accent: "#5eead4" },
    { x: 510, y: HEIGHT - 205, w: 205, h: 22, accent: "#ffd166" },
  ];

  // Level 2: Tidal Resonance — deeper stepped reef platforms
  const level2Platforms = [
    { x: 120, y: HEIGHT - 160, w: 155, h: 22, accent: "#38bdf8" },
    { x: 390, y: HEIGHT - 235, w: 140, h: 22, accent: "#c084fc" },
    { x: 615, y: HEIGHT - 190, w: 120, h: 22, accent: "#ff8fab" },
  ];

  // Phase 14: Powerful underwater current zone (Level 3)
  const oceanCurrent = {
    y: 205,
    h: 105,
    forceX: -260, // pushes player leftward against the tide
  };

  const currentStreaks = Array.from({ length: 18 }, () => ({
    x: Math.random() * WIDTH,
    y: oceanCurrent.y + Math.random() * oceanCurrent.h,
    len: 36 + Math.random() * 54,
    speed: 220 + Math.random() * 140,
  }));

  // Level 3: Abyssal Symphony — moving platforms & giant glowing corals
  const level3Platforms = [
    { x: 110, y: HEIGHT - 155, w: 135, h: 22, accent: "#22d3ee", baseX: 110, baseY: HEIGHT - 155, moveX: 0, moveY: 22, speed: 1.4, phase: 0.0 },
    { x: 295, y: HEIGHT - 225, w: 135, h: 22, accent: "#c084fc", baseX: 295, baseY: HEIGHT - 225, moveX: 38, moveY: 0, speed: 1.2, phase: 1.1 },
    { x: 485, y: HEIGHT - 275, w: 135, h: 22, accent: "#f472b6", baseX: 485, baseY: HEIGHT - 275, moveX: 0, moveY: 28, speed: 1.5, phase: 2.2 },
    { x: 670, y: HEIGHT - 205, w: 135, h: 22, accent: "#ffd166", baseX: 670, baseY: HEIGHT - 205, moveX: 32, moveY: 0, speed: 1.3, phase: 0.7 },
  ];

  const abyssalCorals = [
    { x: 120, scale: 1.9, color: "#06b6d4", glow: "#67e8f9", branches: 3, type: "branch", phase: 0.4 },
    { x: 310, scale: 1.75, color: "#9333ea", glow: "#d8b4fe", branches: 3, type: "fan", phase: 1.5 },
    { x: 520, scale: 2.05, color: "#ec4899", glow: "#f9a8d4", branches: 3, type: "tube", phase: 2.3 },
    { x: 745, scale: 1.85, color: "#f59e0b", glow: "#fde68a", branches: 3, type: "branch", phase: 3.1 },
  ];

  let platforms = [...level1Platforms];

  // Player state
  const player = {
    x: WIDTH * 0.5,
    y: getGroundY(WIDTH * 0.5) - 24,
    w: 32,
    h: 46,
    vx: 0,
    vy: 0,
    facing: 1, // 1 = right, -1 = left
    grounded: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    walkPhase: 0,
    bubbleTimer: 0,
  };

  // Ambient rising bubbles (two layers: foreground glossy + distant micro)
  const bubbles = Array.from({ length: 44 }, (_, i) => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    r: i < 20 ? 1.2 + Math.random() * 2.2 : 2.8 + Math.random() * 5.2,
    speed: i < 20 ? 14 + Math.random() * 22 : 24 + Math.random() * 44,
    wobblePhase: Math.random() * Math.PI * 2,
    wobbleSpeed: 1.0 + Math.random() * 2.0,
    alpha: i < 20 ? 0.14 + Math.random() * 0.2 : 0.22 + Math.random() * 0.35,
    id: i,
  }));

  // Bubble vents anchored near glowing coral reefs
  const bubbleVents = [
    { x: 132, timer: 0.2, rate: 0.38 },
    { x: 422, timer: 0.4, rate: 0.5 },
    { x: 662, timer: 0.1, rate: 0.42 },
    { x: 865, timer: 0.3, rate: 0.46 },
  ];

  // Player-emitted bubbles
  const trailBubbles = [];

  // Bioluminescent drifting spores / plankton
  const motes = Array.from({ length: 58 }, (_, i) => ({
    x: Math.random() * WIDTH,
    y: Math.random() * (HEIGHT - 80),
    r: 0.8 + Math.random() * 2.2,
    driftX: -9 + Math.random() * 18,
    driftY: -7 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    color:
      i % 5 === 0
        ? "255, 166, 158"
        : i % 3 === 0
        ? "94, 234, 212"
        : "186, 255, 250",
  }));

  // Sunbeams
  const sunbeams = [
    { x: 110, width: 115, speed: 0.35, phase: 0.2, alpha: 0.085 },
    { x: 310, width: 165, speed: 0.28, phase: 1.4, alpha: 0.11 },
    { x: 540, width: 105, speed: 0.42, phase: 2.8, alpha: 0.075 },
    { x: 745, width: 145, speed: 0.31, phase: 4.1, alpha: 0.095 },
  ];

  // Swaying kelp strands with leaf blades
  const kelpStrands = [
    { x: 54, height: 155, segments: 7, color: "#0f766e", glow: "#2dd4bf", phase: 0.0 },
    { x: 86, height: 120, segments: 6, color: "#115e59", glow: "#5eead4", phase: 1.2 },
    { x: 175, height: 135, segments: 6, color: "#134e4a", glow: "#2dd4bf", phase: 2.1 },
    { x: 782, height: 140, segments: 6, color: "#115e59", glow: "#5eead4", phase: 0.7 },
    { x: 825, height: 170, segments: 7, color: "#0f766e", glow: "#2dd4bf", phase: 1.9 },
    { x: 902, height: 125, segments: 6, color: "#134e4a", glow: "#5eead4", phase: 3.1 },
  ];

  // Seagrass tufts along the seabed
  const seaGrass = Array.from({ length: 24 }, (_, i) => ({
    x: 22 + i * 40 + (Math.sin(i * 3.1) * 10),
    height: 18 + (i % 4) * 9,
    phase: i * 0.7,
    hue: i % 3 === 0 ? "#2dd4bf" : i % 2 === 0 ? "#14b8a6" : "#0d9488",
  }));

  // Glowing coral reefs (branching, fan, and tube types)
  const corals = [
    { x: 132, scale: 1.08, color: "#ff758f", glow: "#ff8fab", branches: 3, type: "branch", phase: 0.2 },
    { x: 255, scale: 0.8, color: "#ffb703", glow: "#ffd166", branches: 2, type: "tube", phase: 1.1 },
    { x: 350, scale: 0.72, color: "#c084fc", glow: "#e9d5ff", branches: 3, type: "fan", phase: 2.0 },
    { x: 422, scale: 0.82, color: "#ff8c7a", glow: "#ffb3a7", branches: 3, type: "branch", phase: 2.7 },
    { x: 545, scale: 0.7, color: "#38bdf8", glow: "#7dd3fc", branches: 2, type: "tube", phase: 0.8 },
    { x: 662, scale: 0.9, color: "#ff758f", glow: "#ffa6b8", branches: 3, type: "fan", phase: 3.5 },
    { x: 745, scale: 0.72, color: "#f4a261", glow: "#ffd166", branches: 2, type: "branch", phase: 1.6 },
    { x: 865, scale: 1.0, color: "#5eead4", glow: "#99f6e4", branches: 3, type: "tube", phase: 2.4 },
  ];

  // Web Audio API synthesizer for tuned carillon bells
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  // Phase 18: Ambient underwater background music pad (Web Audio API)
  let musicStarted = false;
  let musicMuted = false;
  let musicGain = null;

  function startBackgroundMusic() {
    ensureAudio();
    if (!audioCtx || musicStarted) return;
    musicStarted = true;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, audioCtx.currentTime);

    musicGain = audioCtx.createGain();
    musicGain.gain.setValueAtTime(musicMuted ? 0 : 0.055, audioCtx.currentTime);
    filter.connect(musicGain);
    musicGain.connect(audioCtx.destination);

    // Warm underwater C-major ambient chord drone (C3, G3, E4)
    const freqs = [130.81, 196.0, 329.63];
    freqs.forEach((f, i) => {
      const osc = audioCtx.createOscillator();
      osc.type = i === 0 ? "sine" : "triangle";
      osc.frequency.setValueAtTime(f, audioCtx.currentTime);

      const lfo = audioCtx.createOscillator();
      lfo.frequency.setValueAtTime(0.12 + i * 0.05, audioCtx.currentTime);
      const lfoGain = audioCtx.createGain();
      lfoGain.gain.setValueAtTime(0.8 + i * 0.4, audioCtx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      osc.connect(filter);
      osc.start();
      lfo.start();
    });
  }

  function toggleBackgroundMusic() {
    if (!musicStarted) {
      startBackgroundMusic();
      musicMuted = false;
      return;
    }
    musicMuted = !musicMuted;
    if (musicGain && audioCtx) {
      musicGain.gain.setTargetAtTime(musicMuted ? 0 : 0.055, audioCtx.currentTime, 0.15);
    }
  }

  function playBellSound(freq) {
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;

    // Master gain envelope
    const master = audioCtx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.24, now + 0.015);
    master.gain.exponentialRampToValueAtTime(0.0008, now + 2.1);
    master.connect(audioCtx.destination);

    // Fundamental tone
    const osc1 = audioCtx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq, now);
    osc1.connect(master);

    // Harmonic bell overtone
    const overtoneGain = audioCtx.createGain();
    overtoneGain.gain.setValueAtTime(0.35, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    overtoneGain.connect(master);

    const osc2 = audioCtx.createOscillator();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(freq * 2.0, now);
    osc2.connect(overtoneGain);

    // Subtle shimmer partial
    const shimmerGain = audioCtx.createGain();
    shimmerGain.gain.setValueAtTime(0.14, now);
    shimmerGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    shimmerGain.connect(master);

    const osc3 = audioCtx.createOscillator();
    osc3.type = "sine";
    osc3.frequency.setValueAtTime(freq * 2.756, now);
    osc3.connect(shimmerGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + 2.2);
    osc2.stop(now + 1.2);
    osc3.stop(now + 0.8);
  }

  // Phase 13: Connected harmonic bell links for Level 3 (index pairs)
  const bellLinks = [
    [0, 1],
    [1, 2],
    [2, 3],
    [0, 2],
  ];

  // Level 1: Two interactive tuned bells (C5 -> G5)
  const bells = [
    { x: 282, y: HEIGHT - 260, r: 24, note: "C5", freq: 523.25, color: "#5eead4", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
    { x: 612, y: HEIGHT - 295, r: 24, note: "G5", freq: 783.99, color: "#ffd166", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
  ];

  // Expanding sound-wave rings & floating note particles
  const soundWaves = [];
  const noteParticles = [];
  let lastNotePlayed = "";
  let lastNoteTimer = 0;

  // Level 1: Coral Awakening basic 2-note puzzle & Acoustic Gate
  const targetSequence = ["C5", "G5"];
  let sequenceProgress = 0;
  let puzzleSolved = false;
  let levelComplete = false;
  let wrongFlashTimer = 0;

  // Phase 7: Crystal Balancing Beam
  const crystalBeam = {
    cx: 448,
    cy: HEIGHT - 122,
    halfLen: 72,
    thickness: 14,
    tilt: 0.19, // starts slightly tilted so player balances it
    tiltVel: 0,
    balanceProgress: 0, // 0..1
    balanced: false,
  };

  function isGateUnlocked() {
    return puzzleSolved && crystalBeam.balanced;
  }

  const acousticGate = {
    x: WIDTH - 94,
    y: 120,
    w: 28,
    h: SEAFLOOR_BASE - 108,
    openAmount: 0, // 0 = locked, 1 = fully open
  };

  function playErrorSound() {
    ensureAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    gain.connect(audioCtx.destination);
    const osc = audioCtx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.3);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  function playUnlockChord() {
    ensureAudio();
    if (!audioCtx) return;
    const freqs = [523.25, 659.25, 783.99, 1046.5];
    freqs.forEach((f, idx) => {
      setTimeout(() => playBellSound(f), idx * 120);
    });
  }

  function loadLevel(levelNum) {
    currentLevel = levelNum;
    sequenceProgress = 0;
    puzzleSolved = false;
    levelComplete = false;
    wrongFlashTimer = 0;
    acousticGate.openAmount = 0;
    player.x = 76;
    player.y = getGroundY(76) - player.h * 0.5;
    player.vx = 0;
    player.vy = 0;
    if (checkpoints[levelNum]) checkpoints[levelNum].activated = false;

    if (levelNum === 1) {
      platforms = [...level1Platforms];
      bells.splice(
        0,
        bells.length,
        { x: 282, y: HEIGHT - 260, r: 24, note: "C5", freq: 523.25, color: "#5eead4", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
        { x: 612, y: HEIGHT - 295, r: 24, note: "G5", freq: 783.99, color: "#ffd166", swing: 0, swingVel: 0, glow: 0, cooldown: 0 }
      );
      targetSequence.splice(0, targetSequence.length, "C5", "G5");
      crystalBeam.tilt = 0.19;
      crystalBeam.tiltVel = 0;
      crystalBeam.balanceProgress = 0;
      crystalBeam.balanced = false;
    } else if (levelNum === 2) {
      platforms = [...level2Platforms];
      bells.splice(
        0,
        bells.length,
        { x: 198, y: HEIGHT - 245, r: 22, note: "D5", freq: 587.33, color: "#38bdf8", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
        { x: 460, y: HEIGHT - 320, r: 22, note: "G5", freq: 783.99, color: "#c084fc", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
        { x: 675, y: HEIGHT - 275, r: 22, note: "A5", freq: 880.0, color: "#ff8fab", swing: 0, swingVel: 0, glow: 0, cooldown: 0 }
      );
      targetSequence.splice(0, targetSequence.length, "D5", "G5", "A5");
      crystalBeam.tilt = -0.21;
      crystalBeam.tiltVel = 0;
      crystalBeam.balanceProgress = 0;
      crystalBeam.balanced = false;
    } else {
      platforms = [...level3Platforms];
      bells.splice(
        0,
        bells.length,
        { x: 176, y: HEIGHT - 240, r: 21, note: "C5", freq: 523.25, color: "#22d3ee", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
        { x: 362, y: HEIGHT - 310, r: 21, note: "E5", freq: 659.25, color: "#c084fc", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
        { x: 552, y: HEIGHT - 360, r: 21, note: "G5", freq: 783.99, color: "#f472b6", swing: 0, swingVel: 0, glow: 0, cooldown: 0 },
        { x: 736, y: HEIGHT - 290, r: 21, note: "A5", freq: 880.0, color: "#ffd166", swing: 0, swingVel: 0, glow: 0, cooldown: 0 }
      );
      targetSequence.splice(0, targetSequence.length, "C5", "E5", "G5", "A5");
      crystalBeam.tilt = -0.25;
      crystalBeam.tiltVel = 0;
      crystalBeam.balanceProgress = 0;
      crystalBeam.balanced = false;
    }
  }

  function resetPuzzle() {
    loadLevel(currentLevel);
  }

  function ringBell(bell, pushDir = 1) {
    bell.swingVel += pushDir * 7.5;
    bell.glow = 1.0;
    bell.cooldown = 0.32;
    playBellSound(bell.freq);

    lastNotePlayed = bell.note;
    lastNoteTimer = 2.0;

    // Phase 13: Sympathetic harmonic resonance echo on connected bells in Level 3
    if (currentLevel === 3 && bell.cooldown >= 0.3) {
      const idx = bells.indexOf(bell);
      for (const [a, b] of bellLinks) {
        if (a === idx || b === idx) {
          const partnerIdx = a === idx ? b : a;
          const partner = bells[partnerIdx];
          if (partner) {
            setTimeout(() => {
              partner.swingVel += pushDir * 3.0;
              partner.glow = Math.max(partner.glow, 0.75);
              playBellSound(partner.freq * 1.5); // harmonious fifth overtone echo
              soundWaves.push({
                x: partner.x,
                y: partner.y,
                r: partner.r * 0.6,
                maxR: 95,
                color: partner.color,
                life: 0.75,
              });
            }, 220);
          }
        }
      }
    }

    // Chord puzzle progression check
    if (!puzzleSolved) {
      if (bell.note === targetSequence[sequenceProgress]) {
        sequenceProgress += 1;
        if (sequenceProgress === targetSequence.length) {
          puzzleSolved = true;
          if (isGateUnlocked()) {
            playUnlockChord();
            spawnBubbleBurst(acousticGate.x + acousticGate.w * 0.5, acousticGate.y + acousticGate.h * 0.5, 18);
          } else {
            playBellSound(1046.5);
          }
          for (let i = 0; i < 6; i++) {
            noteParticles.push({
              x: acousticGate.x + (Math.random() - 0.5) * 40,
              y: acousticGate.y + 80 + Math.random() * 140,
              vy: -45 - Math.random() * 35,
              vx: (Math.random() - 0.5) * 35,
              char: i % 2 === 0 ? "♪" : "♫",
              color: "#ffd166",
              life: 2.0,
              maxLife: 2.0,
            });
          }
        }
      } else {
        wrongFlashTimer = 0.55;
        playErrorSound();
        sequenceProgress = bell.note === targetSequence[0] ? 1 : 0;
      }
    }

    soundWaves.push({
      x: bell.x,
      y: bell.y,
      r: bell.r * 0.7,
      maxR: 135,
      color: bell.color,
      life: 1.0,
    });

    noteParticles.push({
      x: bell.x + (Math.random() - 0.5) * 14,
      y: bell.y - bell.r,
      vy: -42 - Math.random() * 18,
      vx: (Math.random() - 0.5) * 24,
      char: Math.random() > 0.5 ? "♪" : "♫",
      color: bell.color,
      life: 1.4,
      maxLife: 1.4,
    });
  }

  // Click/tap directly on a bell to ring it
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = WIDTH / rect.width;
    const scaleY = HEIGHT / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    for (const bell of bells) {
      if (Math.hypot(mx - bell.x, my - bell.y) <= bell.r + 16) {
        const dir = mx < bell.x ? 1 : -1;
        ringBell(bell, dir);
      }
    }
  });

  // Small glowing sea anemones resting on Level 1 platforms
  const anemones = [
    { x: 215, y: HEIGHT - 170, color: "#5eead4", phase: 0.3 },
    { x: 675, y: HEIGHT - 205, color: "#ffd166", phase: 1.5 },
  ];

  function spawnBubbleBurst(x, y, count) {
    for (let i = 0; i < count; i++) {
      trailBubbles.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 6,
        r: 2 + Math.random() * 3,
        vy: -30 - Math.random() * 45,
        vx: (Math.random() - 0.5) * 40,
        life: 0.7 + Math.random() * 0.4,
        maxLife: 1.1,
      });
    }
  }

  function update(dt, time) {
    const halfW = player.w * 0.5;
    const halfH = player.h * 0.5;

    // Horizontal walk input
    let ix = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) ix -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) ix += 1;

    const accel = player.grounded ? WALK_ACCEL : AIR_ACCEL;
    if (ix !== 0) {
      player.vx += ix * accel * dt;
      player.facing = ix > 0 ? 1 : -1;
    } else {
      const friction = player.grounded ? GROUND_FRICTION : AIR_DRAG;
      player.vx *= Math.exp(-friction * dt);
      if (Math.abs(player.vx) < 2) player.vx = 0;
    }

    // Clamp horizontal speed
    if (player.vx > MAX_WALK_SPEED) player.vx = MAX_WALK_SPEED;
    if (player.vx < -MAX_WALK_SPEED) player.vx = -MAX_WALK_SPEED;

    // Jump buffer & coyote time
    if (jumpJustPressed) {
      player.jumpBufferTimer = JUMP_BUFFER_TIME;
      jumpJustPressed = false;
    } else {
      player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);
    }

    if (player.grounded) {
      player.coyoteTimer = COYOTE_TIME;
    } else {
      player.coyoteTimer = Math.max(0, player.coyoteTimer - dt);
    }

    // Execute jump
    if (player.jumpBufferTimer > 0 && player.coyoteTimer > 0) {
      player.vy = JUMP_VELOCITY;
      player.grounded = false;
      player.coyoteTimer = 0;
      player.jumpBufferTimer = 0;
      spawnBubbleBurst(player.x, player.y + halfH, 6);
    }

    // Variable jump height when releasing jump early
    if (!jumpHeld && player.vy < -140) {
      player.vy *= Math.exp(-6.5 * dt);
    }

    // Gravity
    player.vy += GRAVITY * dt;
    if (player.vy > 620) player.vy = 620;

    // Horizontal move & platform side collisions
    player.x += player.vx * dt;
    for (const p of platforms) {
      if (
        player.y + halfH > p.y + 4 &&
        player.y - halfH < p.y + p.h - 4
      ) {
        if (player.vx > 0 && player.x + halfW > p.x && player.x - halfW < p.x) {
          player.x = p.x - halfW;
          player.vx = 0;
        } else if (
          player.vx < 0 &&
          player.x - halfW < p.x + p.w &&
          player.x + halfW > p.x + p.w
        ) {
          player.x = p.x + p.w + halfW;
          player.vx = 0;
        }
      }
    }

    // Acoustic gate opening animation & solid collision while locked
    const gateUnlocked = isGateUnlocked();
    if (gateUnlocked && acousticGate.openAmount < 1) {
      acousticGate.openAmount = Math.min(1, acousticGate.openAmount + dt * 0.75);
    } else if (!gateUnlocked && acousticGate.openAmount > 0) {
      acousticGate.openAmount = Math.max(0, acousticGate.openAmount - dt * 1.8);
    }

    // Phase 14: Moving platforms & powerful ocean current in Level 3
    if (currentLevel === 3) {
      for (const p of platforms) {
        if (p.baseX !== undefined) {
          p.x = p.baseX + Math.sin(time * p.speed + p.phase) * p.moveX;
          p.y = p.baseY + Math.cos(time * p.speed + p.phase) * p.moveY;
        }
      }

      // Powerful horizontal current push
      if (player.y > oceanCurrent.y && player.y < oceanCurrent.y + oceanCurrent.h) {
        player.vx += oceanCurrent.forceX * dt;
      }

      // Animate current streaks
      for (const s of currentStreaks) {
        s.x -= s.speed * dt;
        if (s.x + s.len < 0) {
          s.x = WIDTH + 20;
          s.y = oceanCurrent.y + Math.random() * oceanCurrent.h;
        }
      }
    }

    // Phase 17: Activate checkpoint beacon when player passes it
    const cp = checkpoints[currentLevel];
    if (cp && !cp.activated && Math.abs(player.x - cp.x) < 28) {
      cp.activated = true;
      playBellSound(880.0);
      spawnBubbleBurst(cp.x, getGroundY(cp.x) - 24, 12);
    }

    // Level 2 & 3: Timed tidal obstacle & moving calcifying barriers
    if (currentLevel === 2 || currentLevel === 3) {
      for (const b of calcifyingBarriers) {
        b.warning = false;
        b.safeOpen = false;
        if (b.pattern === "vertical") {
          const s = Math.sin(time * b.speed + b.phase);
          b.y = b.baseY + s * b.amp;
          b.x = b.baseX;
          b.warning = Math.abs(s) > 0.78;
          b.safeOpen = b.y < b.baseY - 40;
        } else if (b.pattern === "horizontal") {
          const s = Math.sin(time * b.speed + b.phase);
          b.x = b.baseX + s * b.amp;
          b.y = b.baseY;
          b.warning = Math.abs(s) > 0.8;
          b.safeOpen = Math.abs(s) > 0.45;
        } else if (b.pattern === "pulse") {
          const cycle = (time * b.speed + b.phase) % (Math.PI * 2);
          b.safeOpen = cycle > Math.PI * 1.15;
          b.warning = !b.safeOpen && cycle > Math.PI * 0.82;
          b.x = b.baseX;
          b.y = b.safeOpen ? -999 : b.baseY;
        }

        if (!b.safeOpen || b.pattern !== "pulse") {
          const hit =
            player.x + halfW > b.x &&
            player.x - halfW < b.x + b.w &&
            player.y + halfH > b.y &&
            player.y - halfH < b.y + b.h;
          if (hit) {
            playErrorSound();
            spawnBubbleBurst(player.x, player.y, 14);
            const sx = getSpawnX();
            player.x = sx;
            player.y = getGroundY(sx) - halfH;
            player.vx = 0;
            player.vy = 0;
          }
        }
      }

      for (const f of mineralFlakes) {
        f.y += f.speedY * dt;
        f.x += (f.drift + Math.sin(time * 2 + f.phase) * 8) * dt;
        if (f.y > HEIGHT) {
          f.y = -8;
          f.x = Math.random() * WIDTH;
        }
      }

      for (const obs of tidalObstacles) {
        const cyclePos = (time + obs.phase) % obs.cycle;
        obs.active = cyclePos < obs.activeDur;
        obs.warning = !obs.active && cyclePos > obs.cycle - 0.55;

        if (obs.active) {
          const topY = getGroundY(obs.x) - obs.h;
          const bottomY = getGroundY(obs.x);
          const hit =
            player.x + halfW > obs.x &&
            player.x - halfW < obs.x + obs.w &&
            player.y + halfH > topY &&
            player.y - halfH < bottomY;
          if (hit) {
            playErrorSound();
            spawnBubbleBurst(player.x, player.y, 12);
            player.x = 76;
            player.y = getGroundY(76) - halfH;
            player.vx = 0;
            player.vy = 0;
          }
        }
      }
    }

    // Crystal balancing beam physics & collision
    const onBeamX =
      player.x > crystalBeam.cx - crystalBeam.halfLen &&
      player.x < crystalBeam.cx + crystalBeam.halfLen;
    const beamSurfaceY =
      crystalBeam.cy + (player.x - crystalBeam.cx) * Math.tan(crystalBeam.tilt);

    let standingOnBeam = false;
    if (
      onBeamX &&
      player.vy >= 0 &&
      player.y + halfH - player.vy * dt <= beamSurfaceY + 14 &&
      player.y + halfH >= beamSurfaceY
    ) {
      player.y = beamSurfaceY - halfH;
      player.vy = 0;
      player.grounded = true;
      standingOnBeam = true;
    }

    if (!crystalBeam.balanced) {
      const isFinal = currentLevel === 3;
      let torque = (isFinal ? -1.1 : -1.6) * crystalBeam.tilt;
      if (isFinal) {
        // Subtle abyssal tremor making the final crystal beam extra sensitive
        torque += Math.sin(time * 2.4) * 0.55;
      }
      if (standingOnBeam) {
        const offset = (player.x - crystalBeam.cx) / crystalBeam.halfLen; // -1..1
        torque += offset * (isFinal ? 3.4 : 2.2);
      }
      // Manual crystal balance controls (Q / E)
      const nudge = isFinal ? 3.6 : 2.6;
      if (keys.has("KeyQ")) torque -= nudge;
      if (keys.has("KeyE")) torque += nudge;

      crystalBeam.tiltVel += torque * dt;
      crystalBeam.tiltVel *= Math.exp((isFinal ? -2.2 : -3.4) * dt);
      crystalBeam.tilt += crystalBeam.tiltVel * dt;
      crystalBeam.tilt = Math.max(-0.32, Math.min(0.32, crystalBeam.tilt));

      const tolerance = isFinal ? 0.048 : 0.065;
      if (standingOnBeam && Math.abs(crystalBeam.tilt) < tolerance) {
        crystalBeam.balanceProgress = Math.min(1, crystalBeam.balanceProgress + dt * 0.85);
        if (crystalBeam.balanceProgress >= 1) {
          crystalBeam.balanced = true;
          crystalBeam.tilt = 0;
          crystalBeam.tiltVel = 0;
          playBellSound(659.25);
          spawnBubbleBurst(crystalBeam.cx, crystalBeam.cy - 10, 14);
          if (isGateUnlocked()) {
            playUnlockChord();
          }
        }
      } else {
        crystalBeam.balanceProgress = Math.max(0, crystalBeam.balanceProgress - dt * 0.35);
      }
    } else {
      crystalBeam.tilt = 0;
    }

    if (wrongFlashTimer > 0) {
      wrongFlashTimer = Math.max(0, wrongFlashTimer - dt);
    }

    if (acousticGate.openAmount < 0.7) {
      const gateRight = acousticGate.x + acousticGate.w;
      if (player.x + halfW > acousticGate.x && player.x - halfW < gateRight) {
        if (player.vx > 0 && player.x < acousticGate.x) {
          player.x = acousticGate.x - halfW;
          player.vx = 0;
        } else if (player.vx < 0 && player.x > gateRight) {
          player.x = gateRight + halfW;
          player.vx = 0;
        }
      }
    } else if (!levelComplete && player.x > acousticGate.x + acousticGate.w * 0.5) {
      levelComplete = true;
      if (currentLevel < 3 && unlockedLevel < currentLevel + 1) {
        unlockedLevel = currentLevel + 1;
        try {
          localStorage.setItem("coralCarillonUnlocked", String(unlockedLevel));
        } catch (_) {}
      }
      playUnlockChord();
      spawnBubbleBurst(player.x, player.y, 16);
      if (currentLevel === 3) {
        gameState = "victory";
        showOverlay(victoryMenuEl);
      }
    }

    // Screen horizontal bounds
    if (player.x < halfW + 8) {
      player.x = halfW + 8;
      player.vx = 0;
    } else if (player.x > WIDTH - halfW - 8) {
      player.x = WIDTH - halfW - 8;
      player.vx = 0;
    }

    // Vertical move & collision resolution
    const wasGrounded = player.grounded;
    const prevBottom = player.y + halfH;
    const prevTop = player.y - halfH;
    player.y += player.vy * dt;
    player.grounded = false;

    // Platform top/bottom collisions
    for (const p of platforms) {
      const overlapsX = player.x + halfW > p.x + 2 && player.x - halfW < p.x + p.w - 2;
      if (!overlapsX) continue;

      if (player.vy >= 0 && prevBottom <= p.y + 8 && player.y + halfH >= p.y) {
        player.y = p.y - halfH;
        player.vy = 0;
        player.grounded = true;
      } else if (
        player.vy < 0 &&
        prevTop >= p.y + p.h - 8 &&
        player.y - halfH <= p.y + p.h
      ) {
        player.y = p.y + p.h + halfH;
        player.vy = 0;
      }
    }

    // Sandy seabed collision
    const groundY = getGroundY(player.x);
    if (player.y + halfH >= groundY) {
      player.y = groundY - halfH;
      if (!wasGrounded && player.vy > 180) {
        spawnBubbleBurst(player.x, groundY, 5);
      }
      player.vy = 0;
      player.grounded = true;
    }

    // Top ceiling bound
    if (player.y - halfH < 16) {
      player.y = 16 + halfH;
      if (player.vy < 0) player.vy = 0;
    }

    // Walk animation phase
    if (player.grounded && Math.abs(player.vx) > 10) {
      player.walkPhase += dt * (Math.abs(player.vx) * 0.055);
    } else if (player.grounded) {
      player.walkPhase = 0;
    }

    // Emit small trail bubbles when moving fast
    if (Math.hypot(player.vx, player.vy) > 95) {
      player.bubbleTimer -= dt;
      if (player.bubbleTimer <= 0) {
        player.bubbleTimer = 0.1;
        trailBubbles.push({
          x: player.x - player.facing * 12,
          y: player.y + (Math.random() - 0.5) * 14,
          r: 1.8 + Math.random() * 2.5,
          vy: -36 - Math.random() * 24,
          vx: 0,
          life: 1.0,
          maxLife: 1.0,
        });
      }
    }

    // Update trail bubbles
    for (let i = trailBubbles.length - 1; i >= 0; i--) {
      const b = trailBubbles[i];
      b.y += b.vy * dt;
      b.x += ((b.vx || 0) + Math.sin(time * 5 + i) * 10) * dt;
      b.life -= dt;
      if (b.life <= 0) {
        trailBubbles.splice(i, 1);
      }
    }

    // Update bells (pendulum spring physics + player collision)
    for (const bell of bells) {
      if (bell.cooldown > 0) bell.cooldown -= dt;

      // Damped harmonic pendulum swing
      const springForce = -28 * bell.swing;
      bell.swingVel += springForce * dt;
      bell.swingVel *= Math.exp(-2.8 * dt);
      bell.swing += bell.swingVel * dt;

      // Fade glow
      bell.glow = Math.max(0, bell.glow - dt * 1.15);

      // Player touching bell triggers chime
      if (bell.cooldown <= 0) {
        const dx = bell.x - player.x;
        const dy = bell.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < bell.r + 22) {
          const dir = player.vx >= 0 ? 1 : -1;
          ringBell(bell, dir);
        }
      }
    }

    // Update sound-wave rings
    for (let i = soundWaves.length - 1; i >= 0; i--) {
      const w = soundWaves[i];
      w.r += 115 * dt;
      w.life -= dt * 0.95;
      if (w.life <= 0) soundWaves.splice(i, 1);
    }

    // Update floating note particles
    for (let i = noteParticles.length - 1; i >= 0; i--) {
      const n = noteParticles[i];
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.life -= dt;
      if (n.life <= 0) noteParticles.splice(i, 1);
    }

    if (lastNoteTimer > 0) {
      lastNoteTimer = Math.max(0, lastNoteTimer - dt);
    }

    // Coral vent bubble emitters
    for (const v of bubbleVents) {
      v.timer -= dt;
      if (v.timer <= 0) {
        v.timer = v.rate + Math.random() * 0.35;
        trailBubbles.push({
          x: v.x + (Math.random() - 0.5) * 14,
          y: getGroundY(v.x) - 18,
          r: 1.8 + Math.random() * 3.2,
          vy: -32 - Math.random() * 30,
          vx: (Math.random() - 0.5) * 10,
          life: 2.6 + Math.random() * 1.4,
          maxLife: 4.0,
        });
      }
    }

    // Update ambient bubbles
    for (const b of bubbles) {
      b.y -= b.speed * dt;
      b.x += Math.sin(time * b.wobbleSpeed + b.wobblePhase) * 12 * dt;
      if (b.y < -12) {
        b.y = SEAFLOOR_BASE + 16;
        b.x = Math.random() * WIDTH;
      }
    }

    // Update floating motes
    for (const m of motes) {
      m.x += (m.driftX + Math.sin(time + m.phase) * 6) * dt;
      m.y += (m.driftY + Math.cos(time * 0.8 + m.phase) * 4) * dt;
      if (m.x < 0) m.x += WIDTH;
      if (m.x > WIDTH) m.x -= WIDTH;
      if (m.y < 0) m.y += HEIGHT - 90;
      if (m.y > HEIGHT - 90) m.y -= HEIGHT - 90;
    }
  }

  function drawOceanBackground(time) {
    // Vertical ocean gradient (darker in Level 2, deep abyssal in Level 3)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    if (currentLevel === 3) {
      bgGrad.addColorStop(0, "#051426");
      bgGrad.addColorStop(0.32, "#030c18");
      bgGrad.addColorStop(0.7, "#020710");
      bgGrad.addColorStop(1, "#01040a");
    } else if (currentLevel === 2) {
      bgGrad.addColorStop(0, "#0b3d59");
      bgGrad.addColorStop(0.32, "#072a45");
      bgGrad.addColorStop(0.7, "#041a30");
      bgGrad.addColorStop(1, "#020e1c");
    } else {
      bgGrad.addColorStop(0, "#126e82");
      bgGrad.addColorStop(0.28, "#0b4f6c");
      bgGrad.addColorStop(0.68, "#062c43");
      bgGrad.addColorStop(1, "#041c2c");
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Soft surface shimmer
    const surfaceGrad = ctx.createLinearGradient(0, 0, 0, 70);
    surfaceGrad.addColorStop(0, "rgba(186, 255, 250, 0.28)");
    surfaceGrad.addColorStop(1, "rgba(186, 255, 250, 0)");
    ctx.fillStyle = surfaceGrad;
    ctx.fillRect(0, 0, WIDTH, 70);

    // Animated sunbeams
    ctx.save();
    for (const beam of sunbeams) {
      const sway = Math.sin(time * beam.speed + beam.phase) * 28;
      const topX = beam.x + sway;
      const grad = ctx.createLinearGradient(topX, 0, topX + 90, HEIGHT * 0.85);
      grad.addColorStop(0, `rgba(186, 255, 248, ${beam.alpha})`);
      grad.addColorStop(0.6, `rgba(94, 234, 212, ${beam.alpha * 0.35})`);
      grad.addColorStop(1, "rgba(94, 234, 212, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(topX, 0);
      ctx.lineTo(topX + beam.width, 0);
      ctx.lineTo(topX + beam.width + 170, HEIGHT);
      ctx.lineTo(topX + 40, HEIGHT);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Distant underwater ridge silhouette
    ctx.fillStyle = "rgba(3, 28, 44, 0.55)";
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    for (let x = 0; x <= WIDTH; x += 24) {
      const y =
        SEAFLOOR_BASE -
        34 +
        Math.sin(x * 0.008) * 18 +
        Math.cos(x * 0.017) * 9;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Animated surface caustic ripples
    ctx.save();
    ctx.strokeStyle = "rgba(186, 255, 250, 0.16)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const yBase = 18 + i * 16;
      ctx.beginPath();
      for (let x = 0; x <= WIDTH; x += 28) {
        const wave = Math.sin(x * 0.015 + time * (1.1 + i * 0.18) + i) * 5;
        if (x === 0) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Bioluminescent drifting spores / motes
    for (const m of motes) {
      const twinkle = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(time * 2.2 + m.phase));
      ctx.fillStyle = `rgba(${m.color}, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Swaying kelp with leaf blades
    for (const k of kelpStrands) {
      ctx.save();
      ctx.strokeStyle = k.color;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      const baseY = getGroundY(k.x) + 8;
      ctx.moveTo(k.x, baseY);
      const segH = k.height / k.segments;
      let px = k.x;
      let py = baseY;
      for (let i = 1; i <= k.segments; i++) {
        const sway = Math.sin(time * 1.6 + k.phase + i * 0.55) * (i * 4.5);
        const nx = k.x + sway;
        const ny = baseY - segH * i;
        ctx.quadraticCurveTo(px, (py + ny) * 0.5, nx, ny);

        // Side leaf blades
        if (i > 1 && i < k.segments) {
          const dir = i % 2 === 0 ? 1 : -1;
          ctx.save();
          ctx.fillStyle = i % 2 === 0 ? k.glow : k.color;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.ellipse(
            nx + dir * 10,
            ny,
            11,
            4,
            dir * 0.45 + Math.sin(time * 2 + i) * 0.12,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.restore();
        }
        px = nx;
        py = ny;
      }
      ctx.stroke();
      ctx.restore();
    }

    // Glowing coral reefs (giant bioluminescent corals in Level 3)
    const activeCorals = currentLevel === 3 ? abyssalCorals : corals;
    for (const c of activeCorals) {
      drawCoral(c, getGroundY(c.x) + 8, time);
    }

    // Seagrass tufts along the seabed
    for (const g of seaGrass) {
      const gy = getGroundY(g.x) + 6;
      const sway = Math.sin(time * 2.1 + g.phase) * 7;
      ctx.strokeStyle = g.hue;
      ctx.lineWidth = 2.6;
      ctx.lineCap = "round";
      for (let b = -1; b <= 1; b++) {
        ctx.beginPath();
        ctx.moveTo(g.x + b * 4, gy);
        ctx.quadraticCurveTo(
          g.x + b * 6 + sway * 0.5,
          gy - g.height * 0.55,
          g.x + b * 9 + sway,
          gy - g.height + Math.abs(b) * 4
        );
        ctx.stroke();
      }
    }

    // Sandy seabed foreground
    const sandGrad = ctx.createLinearGradient(0, SEAFLOOR_BASE - 10, 0, HEIGHT);
    sandGrad.addColorStop(0, "#1d5b68");
    sandGrad.addColorStop(0.35, "#133f4d");
    sandGrad.addColorStop(1, "#0a2531");
    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT);
    for (let x = 0; x <= WIDTH; x += 20) {
      ctx.lineTo(x, getGroundY(x));
    }
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Subtle caustic rim highlight along seabed crest
    ctx.strokeStyle = "rgba(94, 234, 212, 0.32)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 20) {
      const dune = getGroundY(x);
      if (x === 0) ctx.moveTo(x, dune);
      else ctx.lineTo(x, dune);
    }
    ctx.stroke();

    // Draw solid underwater platforms & glowing anemones
    drawPlatforms();
    drawAnemones(time);
  }

  function drawAnemones(time) {
    for (const a of anemones) {
      ctx.save();
      ctx.translate(a.x, a.y);

      const glow = ctx.createRadialGradient(0, -6, 2, 0, -6, 22);
      glow.addColorStop(0, a.color + "55");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -6, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = a.color;
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      for (let i = -2; i <= 2; i++) {
        const sway = Math.sin(time * 2.6 + a.phase + i * 0.6) * 3.5;
        ctx.beginPath();
        ctx.moveTo(i * 3.2, 0);
        ctx.quadraticCurveTo(i * 4.5 + sway, -9, i * 5.2 + sway, -15 + Math.abs(i) * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPlatforms() {
    for (const p of platforms) {
      ctx.save();
      // Drop shadow
      ctx.fillStyle = "rgba(2, 16, 26, 0.45)";
      ctx.beginPath();
      ctx.roundRect(p.x + 2, p.y + 5, p.w, p.h, 8);
      ctx.fill();

      // Rock body
      const rockGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      rockGrad.addColorStop(0, "#1e5668");
      rockGrad.addColorStop(1, "#0f2e3d");
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.fill();

      // Top glowing coral/moss lip
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.roundRect(p.x + 4, p.y, p.w - 8, 5, [6, 6, 2, 2]);
      ctx.fill();

      // Subtle outline
      ctx.strokeStyle = "rgba(207, 250, 254, 0.22)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCoral(c, baseY, time) {
    const pulse = 0.72 + 0.28 * Math.sin(time * 2.0 + c.phase);
    ctx.save();
    ctx.translate(c.x, baseY);
    ctx.scale(c.scale, c.scale);

    // Bioluminescent coral reef aura
    const aura = ctx.createRadialGradient(0, -34, 6, 0, -34, 66);
    aura.addColorStop(0, c.glow + Math.round(pulse * 72).toString(16).padStart(2, "0"));
    aura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -34, 66, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = c.color;
    ctx.lineCap = "round";

    if (c.type === "tube") {
      // Tube coral cluster
      const tubes = [
        { x: -16, h: 42, w: 11 },
        { x: -3, h: 62, w: 13 },
        { x: 12, h: 48, w: 11 },
        { x: 24, h: 34, w: 9 },
      ];
      for (const t of tubes) {
        ctx.fillStyle = c.color;
        ctx.beginPath();
        ctx.roundRect(t.x - t.w * 0.5, -t.h, t.w, t.h, [t.w * 0.5, t.w * 0.5, 2, 2]);
        ctx.fill();
        ctx.fillStyle = c.glow;
        ctx.globalAlpha = 0.75 * pulse;
        ctx.beginPath();
        ctx.ellipse(t.x, -t.h + 2, t.w * 0.36, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (c.type === "fan") {
      // Glowing fan coral
      ctx.lineWidth = 4;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(i * 6, -34, i * 13, -58 + Math.abs(i) * 5);
        ctx.stroke();

        ctx.fillStyle = c.glow;
        ctx.globalAlpha = pulse;
        ctx.beginPath();
        ctx.arc(i * 13, -58 + Math.abs(i) * 5, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else {
      // Branching coral with glowing tips
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-4, -28, 0, -56);
      ctx.stroke();

      const tips = [[0, -56]];
      ctx.lineWidth = 6.5;
      if (c.branches >= 2) {
        ctx.beginPath();
        ctx.moveTo(-1, -24);
        ctx.quadraticCurveTo(-22, -32, -26, -54);
        ctx.stroke();
        tips.push([-26, -54]);

        ctx.beginPath();
        ctx.moveTo(1, -30);
        ctx.quadraticCurveTo(20, -38, 24, -58);
        ctx.stroke();
        tips.push([24, -58]);
      }
      if (c.branches >= 3) {
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(-12, -34);
        ctx.quadraticCurveTo(-12, -52, -14, -68);
        ctx.stroke();
        tips.push([-14, -68]);

        ctx.beginPath();
        ctx.moveTo(10, -40);
        ctx.quadraticCurveTo(10, -56, 12, -72);
        ctx.stroke();
        tips.push([12, -72]);
      }
      ctx.fillStyle = c.glow;
      ctx.globalAlpha = 0.85 * pulse;
      for (const [tx, ty] of tips) {
        ctx.beginPath();
        ctx.arc(tx, ty, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function drawBubbles() {
    // Ambient bubbles
    for (const b of bubbles) {
      ctx.strokeStyle = `rgba(207, 250, 254, ${b.alpha})`;
      ctx.fillStyle = `rgba(186, 255, 250, ${b.alpha * 0.25})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny highlight
      ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha + 0.2})`;
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player trail bubbles
    for (const b of trailBubbles) {
      const a = Math.max(0, b.life / b.maxLife) * 0.7;
      ctx.strokeStyle = `rgba(224, 255, 252, ${a})`;
      ctx.fillStyle = `rgba(94, 234, 212, ${a * 0.22})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawPlayer() {
    const stride = player.grounded ? Math.sin(player.walkPhase) * 7 : 0;
    const airTilt = player.grounded
      ? player.vx * 0.00035
      : Math.max(-0.22, Math.min(0.22, player.vy * 0.00045));

    ctx.save();
    ctx.translate(player.x, player.y);

    // Soft underwater glow around the player
    const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 44);
    aura.addColorStop(0, "rgba(94, 234, 212, 0.24)");
    aura.addColorStop(1, "rgba(94, 234, 212, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(player.facing, 1);
    ctx.rotate(airTilt);

    // Back leg
    ctx.strokeStyle = "#f07167";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, 10);
    ctx.lineTo(player.grounded ? -4 - stride : -8, player.grounded ? 21 : 19);
    ctx.stroke();

    // Front leg
    ctx.strokeStyle = "#ff8c7a";
    ctx.beginPath();
    ctx.moveTo(4, 10);
    ctx.lineTo(player.grounded ? 4 + stride : 9, player.grounded ? 21 : 16);
    ctx.stroke();

    // Torso / diving suit
    ctx.fillStyle = "#e0f7fa";
    ctx.beginPath();
    ctx.roundRect(-12, -4, 24, 20, 9);
    ctx.fill();

    // Coral belt/stripe
    ctx.fillStyle = "#ff8c7a";
    ctx.fillRect(-11, 5, 22, 5);

    // Oxygen tank on back
    ctx.fillStyle = "#5eead4";
    ctx.beginPath();
    ctx.roundRect(-17, -2, 7, 15, 3);
    ctx.fill();

    // Helmet
    ctx.fillStyle = "#e0f7fa";
    ctx.beginPath();
    ctx.arc(0, -12, 13, 0, Math.PI * 2);
    ctx.fill();

    // Helmet glass visor
    const visorGrad = ctx.createLinearGradient(0, -20, 12, -4);
    visorGrad.addColorStop(0, "#7dd3fc");
    visorGrad.addColorStop(1, "#0284c7");
    ctx.fillStyle = visorGrad;
    ctx.beginPath();
    ctx.ellipse(5, -12, 7.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f0fdff";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Visor reflection
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.beginPath();
    ctx.ellipse(7, -15, 2.8, 1.5, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Main game loop
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const time = now / 1000;

    if (gameState === "playing") {
      update(dt, time);
    }
  function drawBells(time) {
    // Phase 13: Glowing harmonic resonance filaments connecting Level 3 bells
    if (currentLevel === 3) {
      for (const [a, b] of bellLinks) {
        const ba = bells[a];
        const bb = bells[b];
        if (!ba || !bb) continue;
        const energy = Math.min(1, 0.25 + (ba.glow + bb.glow) * 0.55);
        ctx.save();
        ctx.strokeStyle = ba.color;
        ctx.globalAlpha = energy;
        ctx.lineWidth = 1.6 + (ba.glow + bb.glow) * 1.8;
        ctx.beginPath();
        const midX = (ba.x + bb.x) * 0.5;
        const midY = (ba.y + bb.y) * 0.5 + Math.sin(time * 3 + a) * 10;
        ctx.moveTo(ba.x, ba.y);
        ctx.quadraticCurveTo(midX, midY, bb.x, bb.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Sound-wave rings behind bells
    for (const w of soundWaves) {
      ctx.save();
      ctx.strokeStyle = w.color;
      ctx.globalAlpha = Math.max(0, w.life * 0.72);
      ctx.lineWidth = 3 * w.life + 1;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const bell of bells) {
      ctx.save();
      // Suspension cord from surface
      ctx.strokeStyle = "rgba(186, 255, 250, 0.25)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(bell.x, 0);
      ctx.lineTo(bell.x, bell.y - bell.r - 4);
      ctx.stroke();

      // Bell pivot at top hook
      ctx.translate(bell.x, bell.y - bell.r);
      ctx.rotate(bell.swing);

      // Idle subtle breathing glow + strong ring glow
      const pulse = 0.22 + 0.1 * Math.sin(time * 2.5 + bell.freq * 0.01) + bell.glow * 0.65;
      const aura = ctx.createRadialGradient(0, bell.r, 4, 0, bell.r, bell.r * 2.4);
      aura.addColorStop(0, bell.color + Math.round(Math.min(1, pulse) * 200).toString(16).padStart(2, "0"));
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, bell.r, bell.r * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Top loop
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.stroke();

      // Bell dome
      const bellGrad = ctx.createLinearGradient(-bell.r, 0, bell.r, bell.r * 1.9);
      bellGrad.addColorStop(0, "#fff8dc");
      bellGrad.addColorStop(0.5, bell.color);
      bellGrad.addColorStop(1, "#0f2e3d");
      ctx.fillStyle = bellGrad;
      ctx.beginPath();
      ctx.moveTo(-bell.r * 0.55, 6);
      ctx.quadraticCurveTo(0, -2, bell.r * 0.55, 6);
      ctx.quadraticCurveTo(bell.r * 0.85, bell.r * 1.15, bell.r, bell.r * 1.65);
      ctx.lineTo(-bell.r, bell.r * 1.65);
      ctx.quadraticCurveTo(-bell.r * 0.85, bell.r * 1.15, -bell.r * 0.55, 6);
      ctx.closePath();
      ctx.fill();

      // Rim highlight
      ctx.strokeStyle = bell.glow > 0.2 ? "#ffffff" : "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Clapper
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.arc(bell.swing * 6, bell.r * 1.78, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Note label
      ctx.fillStyle = "#04131f";
      ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(bell.note, 0, bell.r * 1.05);

      ctx.restore();
    }

    // Floating musical notes
    for (const n of noteParticles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, n.life / n.maxLife);
      ctx.fillStyle = n.color;
      ctx.font = "bold 20px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(n.char, n.x, n.y);
      ctx.restore();
    }

    // Subtle last-note HUD pill inside canvas
    if (lastNoteTimer > 0 && lastNotePlayed) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, lastNoteTimer);
      ctx.fillStyle = "rgba(4, 19, 31, 0.65)";
      ctx.strokeStyle = "rgba(94, 234, 212, 0.45)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(16, 16, 108, 30, 999);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e6f7f9";
      ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`♪ Note: ${lastNotePlayed}`, 70, 31);
      ctx.restore();
    }
  }

  function drawAcousticGate(time) {
    const isFinalGate = currentLevel === 3;
    const gw = isFinalGate ? 44 : acousticGate.w;
    const gh = isFinalGate ? acousticGate.h + 56 : acousticGate.h;
    const baseGateY = isFinalGate ? acousticGate.y - 56 : acousticGate.y;
    const lift = acousticGate.openAmount * (gh + 24);
    const gx = isFinalGate ? acousticGate.x - 8 : acousticGate.x;
    const gy = baseGateY - lift;

    ctx.save();
    // Gate frame pillars (fixed)
    ctx.fillStyle = "#103242";
    ctx.strokeStyle = puzzleSolved ? "#ffd166" : "rgba(94, 234, 212, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(gx - 6, acousticGate.y - 12, gw + 12, 16, 6);
    ctx.fill();
    ctx.stroke();

    // Sliding acoustic energy barrier
    if (acousticGate.openAmount < 0.99) {
      const barAlpha = 1 - acousticGate.openAmount * 0.85;
      ctx.globalAlpha = barAlpha;

      const glowColor = puzzleSolved ? "#ffd166" : "#5eead4";
      const aura = ctx.createLinearGradient(gx - 28, gy, gx + gw + 28, gy);
      aura.addColorStop(0, "rgba(0,0,0,0)");
      aura.addColorStop(0.5, puzzleSolved ? "rgba(255, 209, 102, 0.35)" : "rgba(94, 234, 212, 0.28)");
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.fillRect(gx - 28, gy, gw + 56, gh);

      ctx.fillStyle = "rgba(8, 38, 54, 0.82)";
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 8);
      ctx.fill();
      ctx.stroke();

      // Animated acoustic resonance wave inside gate
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = 12; y < gh - 12; y += 6) {
        const wave = Math.sin(y * 0.08 + time * 4.5) * 6;
        if (y === 12) ctx.moveTo(gx + gw * 0.5 + wave, gy + y);
        else ctx.lineTo(gx + gw * 0.5 + wave, gy + y);
      }
      ctx.stroke();

      // Dynamic lock rune gems matching the current level's chord (2, 3, or 4 notes)
      const colors = ["#5eead4", "#c084fc", "#f472b6", "#ffd166"];
      const spacing = isFinalGate ? 62 : 66;
      const startY = gy + gh * (isFinalGate ? 0.22 : 0.36);
      targetSequence.forEach((note, idx) => {
        const ry = startY + idx * spacing;
        const lit = puzzleSolved || idx < sequenceProgress;
        ctx.fillStyle = lit ? colors[idx % colors.length] : "rgba(15, 46, 61, 0.9)";
        ctx.strokeStyle = lit ? "#ffffff" : colors[idx % colors.length];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx + gw * 0.5, ry, isFinalGate ? 12 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = lit ? "#04131f" : "#e6f7f9";
        ctx.font = `bold ${isFinalGate ? 9 : 8}px 'Segoe UI', system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(note, gx + gw * 0.5, ry);
      });
    }
    ctx.restore();
  }

  function drawChordHUD() {
    const count = targetSequence.length;
    const boxW = 104 + count * 58;
    const boxH = 44;
    const bx = (WIDTH - boxW) * 0.5;
    const by = 14;

    ctx.save();
    const borderCol =
      wrongFlashTimer > 0
        ? "rgba(255, 117, 143, 0.95)"
        : puzzleSolved
        ? "rgba(255, 209, 102, 0.95)"
        : "rgba(94, 234, 212, 0.45)";

    ctx.fillStyle = "rgba(4, 19, 31, 0.72)";
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = puzzleSolved ? "#ffd166" : "#b8e6ea";
    ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(puzzleSolved ? "OPEN" : `LVL ${currentLevel}:`, bx + 20, by + boxH * 0.5);

    const colors = ["#5eead4", "#c084fc", "#f472b6", "#ffd166"];
    targetSequence.forEach((note, idx) => {
      const cx = bx + 104 + idx * 58;
      const cy = by + boxH * 0.5;
      const lit = puzzleSolved || idx < sequenceProgress;
      ctx.fillStyle = lit ? colors[idx % colors.length] : "rgba(255, 255, 255, 0.08)";
      ctx.strokeStyle = wrongFlashTimer > 0 ? "#ff758f" : colors[idx % colors.length];
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(cx - 22, cy - 13, 44, 26, 999);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = lit ? "#04131f" : "#e6f7f9";
      ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(note, cx, cy + 0.5);
    });
    ctx.restore();

    if (levelComplete) {
      ctx.save();
      ctx.fillStyle = "rgba(4, 19, 31, 0.8)";
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(WIDTH * 0.5 - 190, HEIGHT * 0.5 - 52, 380, 104, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffd166";
      ctx.font = "700 24px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Coral Awakened!", WIDTH * 0.5, HEIGHT * 0.5 - 14);

      ctx.fillStyle = "#e6f7f9";
      ctx.font = "500 13px 'Segoe UI', system-ui, sans-serif";
      const nextMsg =
        currentLevel < 3
          ? `Level ${currentLevel} Complete — Press Enter/N for Level ${currentLevel + 1} (or R to replay)`
          : "All 3 Levels Complete — Press R to replay";
      ctx.fillText(nextMsg, WIDTH * 0.5, HEIGHT * 0.5 + 22);
      ctx.restore();
    }
  }

  function drawCrystalBeam(time) {
    const { cx, cy, halfLen, thickness, tilt, balanceProgress, balanced } = crystalBeam;
    ctx.save();

    // Glowing crystal fulcrum anchored to the seabed
    const baseY = getGroundY(cx) + 4;
    const fGlow = ctx.createRadialGradient(cx, cy + 16, 4, cx, cy + 16, 36);
    fGlow.addColorStop(0, balanced ? "rgba(255, 209, 102, 0.55)" : "rgba(125, 211, 252, 0.35)");
    fGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = fGlow;
    ctx.beginPath();
    ctx.arc(cx, cy + 16, 36, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = balanced ? "#ffd166" : "#38bdf8";
    ctx.strokeStyle = "#e0f7fa";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 2);
    ctx.lineTo(cx - 14, baseY);
    ctx.lineTo(cx + 14, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tilting crystal beam
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    ctx.fillStyle = balanced ? "rgba(255, 209, 102, 0.9)" : "rgba(15, 58, 76, 0.92)";
    ctx.strokeStyle = balanced ? "#fff8dc" : "#5eead4";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-halfLen, -thickness * 0.5, halfLen * 2, thickness, 7);
    ctx.fill();
    ctx.stroke();

    // End crystal orbs
    const orbPulse = 0.7 + 0.3 * Math.sin(time * 4);
    for (const side of [-1, 1]) {
      const ox = side * (halfLen - 12);
      ctx.fillStyle = balanced ? "#ffd166" : "#7dd3fc";
      ctx.globalAlpha = balanced ? 1 : orbPulse;
      ctx.beginPath();
      ctx.arc(ox, -thickness * 0.5 - 5, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();

    // Balance stability meter above fulcrum
    const pct = Math.round((balanced ? 1 : balanceProgress) * 100);
    const stable = Math.abs(tilt) < 0.065;
    ctx.save();
    ctx.fillStyle = "rgba(4, 19, 31, 0.72)";
    ctx.strokeStyle = balanced ? "#ffd166" : stable ? "#5eead4" : "#ff8fab";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(cx - 56, cy - 58, 112, 22, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = balanced ? "#ffd166" : stable ? "#99f6e4" : "#ffb3c1";
    ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(balanced ? "STABLE ✓" : `STABILITY ${pct}%`, cx, cy - 47);
    ctx.restore();

    // Balance progress ring below fulcrum
    if (!balanced && balanceProgress > 0.02) {
      ctx.save();
      ctx.strokeStyle = "#ffd166";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(cx, cy + 26, 12, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * balanceProgress);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTidalObstacles(time) {
    if (currentLevel !== 2 && currentLevel !== 3) return;
    for (const obs of tidalObstacles) {
      const baseY = getGroundY(obs.x) + 4;
      const topY = baseY - obs.h;
      ctx.save();
      if (obs.active) {
        const g = ctx.createLinearGradient(obs.x, baseY, obs.x, topY);
        g.addColorStop(0, "rgba(255, 117, 143, 0.85)");
        g.addColorStop(0.5, "rgba(56, 189, 248, 0.78)");
        g.addColorStop(1, "rgba(186, 255, 250, 0.2)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(obs.x, topY, obs.w, obs.h, [12, 12, 4, 4]);
        ctx.fill();

        // Swirling current lines
        ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let y = 10; y < obs.h; y += 12) {
          const sx = obs.x + obs.w * 0.5 + Math.sin(y * 0.1 + time * 12) * 7;
          if (y === 10) ctx.moveTo(sx, baseY - y);
          else ctx.lineTo(sx, baseY - y);
        }
        ctx.stroke();
      } else if (obs.warning) {
        ctx.fillStyle = `rgba(255, 143, 171, ${0.22 + 0.18 * Math.sin(time * 18)})`;
        ctx.beginPath();
        ctx.roundRect(obs.x + 4, baseY - 26, obs.w - 8, 26, 6);
        ctx.fill();
      }

      // Vent nozzle on seabed
      ctx.fillStyle = "#103242";
      ctx.strokeStyle = obs.active ? "#ff8fab" : "#38bdf8";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(obs.x - 4, baseY - 12, obs.w + 8, 12, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawCalcifyingBarriers(time) {
    if (currentLevel !== 2 && currentLevel !== 3) return;
    // Drifting calcifying mineral flakes
    for (const f of mineralFlakes) {
      ctx.save();
      ctx.fillStyle = "rgba(226, 244, 255, 0.45)";
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const b of calcifyingBarriers) {
      ctx.save();
      if (b.pattern === "pulse" && b.safeOpen) {
        // Safe passage window indicator
        ctx.strokeStyle = "rgba(94, 234, 212, 0.45)";
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(b.baseX, b.baseY, b.w, b.h, 8);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const glowColor = b.warning ? "#ff758f" : "#99f6e4";
      const aura = ctx.createRadialGradient(
        b.x + b.w * 0.5,
        b.y + b.h * 0.5,
        4,
        b.x + b.w * 0.5,
        b.y + b.h * 0.5,
        Math.max(b.w, b.h) * 0.72
      );
      aura.addColorStop(0, b.warning ? "rgba(255, 117, 143, 0.38)" : "rgba(153, 246, 228, 0.22)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(b.x + b.w * 0.5, b.y + b.h * 0.5, Math.max(b.w, b.h) * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Calcified coral-stone barrier body
      const grad = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
      grad.addColorStop(0, b.warning ? "#fda4af" : "#cbd5e1");
      grad.addColorStop(0.5, "#334155");
      grad.addColorStop(1, b.warning ? "#f43f5e" : "#0f2e3d");
      ctx.fillStyle = grad;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = b.warning ? 2.6 + Math.sin(time * 20) * 0.8 : 2;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }
  }

  function drawOceanCurrent() {
    if (currentLevel !== 3) return;
    ctx.save();
    const grad = ctx.createLinearGradient(0, oceanCurrent.y, 0, oceanCurrent.y + oceanCurrent.h);
    grad.addColorStop(0, "rgba(34, 211, 238, 0)");
    grad.addColorStop(0.5, "rgba(34, 211, 238, 0.14)");
    grad.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, oceanCurrent.y, WIDTH, oceanCurrent.h);

    ctx.strokeStyle = "rgba(103, 232, 249, 0.45)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (const s of currentStreaks) {
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + s.len, s.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCheckpoint(time) {
    const cp = checkpoints[currentLevel];
    if (!cp) return;
    const baseY = getGroundY(cp.x) + 2;
    const lit = cp.activated;
    ctx.save();
    const glow = ctx.createRadialGradient(cp.x, baseY - 26, 2, cp.x, baseY - 26, 26);
    glow.addColorStop(0, lit ? "rgba(94, 234, 212, 0.7)" : "rgba(148, 163, 184, 0.25)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cp.x, baseY - 26, 26, 0, Math.PI * 2);
    ctx.fill();

    // Beacon pole
    ctx.strokeStyle = lit ? "#5eead4" : "#64748b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cp.x, baseY);
    ctx.lineTo(cp.x, baseY - 30);
    ctx.stroke();

    // Crystal flag/orb
    const pulse = lit ? 1 + Math.sin(time * 5) * 0.12 : 1;
    ctx.fillStyle = lit ? "#ffd166" : "#94a3b8";
    ctx.beginPath();
    ctx.arc(cp.x, baseY - 34, 6 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

    drawOceanBackground(time);
    drawOceanCurrent();
    drawBubbles();
    drawCheckpoint(time);
    drawCrystalBeam(time);
    if (currentLevel === 2 || currentLevel === 3) {
      drawTidalObstacles(time);
      drawCalcifyingBarriers(time);
    }
    drawAcousticGate(time);
    drawBells(time);
    drawPlayer();
    drawChordHUD();

    // Music status pill (top-right)
    ctx.save();
    ctx.fillStyle = "rgba(4, 19, 31, 0.65)";
    ctx.strokeStyle = musicMuted ? "rgba(148, 163, 184, 0.4)" : "rgba(94, 234, 212, 0.45)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(WIDTH - 126, 16, 110, 30, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = musicMuted ? "#94a3b8" : "#99f6e4";
    ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(musicMuted ? "♪ Music: OFF" : "♪ Music: ON", WIDTH - 71, 31);
    ctx.restore();

    // Subtle underwater vignette for depth
    const vig = ctx.createRadialGradient(
      WIDTH * 0.5,
      HEIGHT * 0.45,
      WIDTH * 0.28,
      WIDTH * 0.5,
      HEIGHT * 0.5,
      WIDTH * 0.65
    );
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(2, 14, 24, 0.38)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
