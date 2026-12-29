(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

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
    "Space",
  ]);

  let jumpJustPressed = false;
  let jumpHeld = false;

  window.addEventListener("keydown", (e) => {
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

  // Solid underwater stone/coral platforms
  const platforms = [
    { x: 110, y: HEIGHT - 175, w: 170, h: 22, accent: "#5eead4" },
    { x: 385, y: HEIGHT - 235, w: 190, h: 22, accent: "#ff8c7a" },
    { x: 675, y: HEIGHT - 185, w: 175, h: 22, accent: "#5eead4" },
    { x: 260, y: HEIGHT - 320, w: 130, h: 20, accent: "#f4a261" },
    { x: 575, y: HEIGHT - 325, w: 130, h: 20, accent: "#f4a261" },
  ];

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

  // Small glowing sea anemones resting on platforms
  const anemones = [
    { x: 145, y: HEIGHT - 175, color: "#ff8fab", phase: 0.3 },
    { x: 430, y: HEIGHT - 235, color: "#7dd3fc", phase: 1.5 },
    { x: 810, y: HEIGHT - 185, color: "#ffd166", phase: 2.6 },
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
    // Vertical ocean gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bgGrad.addColorStop(0, "#126e82");
    bgGrad.addColorStop(0.28, "#0b4f6c");
    bgGrad.addColorStop(0.68, "#062c43");
    bgGrad.addColorStop(1, "#041c2c");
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

    // Glowing coral reefs
    for (const c of corals) {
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

    update(dt, time);
    drawOceanBackground(time);
    drawBubbles();
    drawPlayer();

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
