(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const SEAFLOOR_BASE = HEIGHT - 78;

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
  ]);

  window.addEventListener("keydown", (e) => {
    if (MOVE_KEYS.has(e.code)) {
      e.preventDefault();
      keys.add(e.code);
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("blur", () => {
    keys.clear();
  });

  // Player state
  const player = {
    x: WIDTH * 0.5,
    y: HEIGHT * 0.45,
    vx: 0,
    vy: 0,
    radius: 22,
    accel: 950,
    drag: 4.5,
    maxSpeed: 290,
    facing: 1, // 1 = right, -1 = left
    bobPhase: 0,
    bubbleTimer: 0,
  };

  // Ambient rising bubbles
  const bubbles = Array.from({ length: 28 }, (_, i) => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    r: 2 + Math.random() * 5.5,
    speed: 22 + Math.random() * 44,
    wobblePhase: Math.random() * Math.PI * 2,
    wobbleSpeed: 1.2 + Math.random() * 1.8,
    alpha: 0.2 + Math.random() * 0.35,
    id: i,
  }));

  // Player-emitted bubbles
  const trailBubbles = [];

  // Floating plankton / motes
  const motes = Array.from({ length: 40 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * (HEIGHT - 90),
    r: 0.8 + Math.random() * 1.8,
    driftX: -8 + Math.random() * 16,
    driftY: -6 + Math.random() * 12,
    phase: Math.random() * Math.PI * 2,
  }));

  // Sunbeams
  const sunbeams = [
    { x: 140, width: 110, speed: 0.35, phase: 0.2, alpha: 0.08 },
    { x: 340, width: 150, speed: 0.28, phase: 1.4, alpha: 0.1 },
    { x: 560, width: 95, speed: 0.42, phase: 2.8, alpha: 0.07 },
    { x: 760, width: 135, speed: 0.31, phase: 4.1, alpha: 0.09 },
  ];

  // Swaying kelp strands
  const kelpStrands = [
    { x: 64, height: 140, segments: 7, color: "#115e59", phase: 0.0 },
    { x: 92, height: 110, segments: 6, color: "#0f766e", phase: 1.2 },
    { x: 175, height: 125, segments: 6, color: "#134e4a", phase: 2.1 },
    { x: 790, height: 130, segments: 6, color: "#115e59", phase: 0.7 },
    { x: 830, height: 155, segments: 7, color: "#0f766e", phase: 1.9 },
    { x: 895, height: 115, segments: 6, color: "#134e4a", phase: 3.1 },
  ];

  // Decorative coral silhouettes
  const corals = [
    { x: 130, scale: 1.0, color: "#f07167", branches: 3 },
    { x: 255, scale: 0.72, color: "#f4a261", branches: 2 },
    { x: 420, scale: 0.65, color: "#e76f51", branches: 3 },
    { x: 660, scale: 0.8, color: "#ff8c7a", branches: 3 },
    { x: 745, scale: 0.6, color: "#f4a261", branches: 2 },
    { x: 865, scale: 0.9, color: "#e76f51", branches: 3 },
  ];

  function update(dt, time) {
    // Movement input vector
    let ix = 0;
    let iy = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) ix -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) ix += 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) iy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      player.vx += ix * player.accel * dt;
      player.vy += iy * player.accel * dt;
      if (ix !== 0) {
        player.facing = ix > 0 ? 1 : -1;
      }
    }

    // Underwater drag
    const damping = Math.exp(-player.drag * dt);
    player.vx *= damping;
    player.vy *= damping;

    // Clamp max speed
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > player.maxSpeed) {
      const scale = player.maxSpeed / speed;
      player.vx *= scale;
      player.vy *= scale;
    }

    // Integrate position
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.bobPhase += dt * (2.6 + speed * 0.01);

    // Keep player within game screen and above seafloor
    const padX = player.radius + 10;
    const minY = player.radius + 26;
    const maxY = SEAFLOOR_BASE - player.radius + 6;
    if (player.x < padX) {
      player.x = padX;
      player.vx = 0;
    } else if (player.x > WIDTH - padX) {
      player.x = WIDTH - padX;
      player.vx = 0;
    }
    if (player.y < minY) {
      player.y = minY;
      player.vy = 0;
    } else if (player.y > maxY) {
      player.y = maxY;
      player.vy = 0;
    }

    // Emit small trail bubbles when moving
    if (speed > 35) {
      player.bubbleTimer -= dt;
      if (player.bubbleTimer <= 0) {
        player.bubbleTimer = 0.09;
        trailBubbles.push({
          x: player.x - player.facing * 18,
          y: player.y + (Math.random() - 0.5) * 10,
          r: 1.8 + Math.random() * 2.8,
          vy: -38 - Math.random() * 25,
          life: 1.1,
          maxLife: 1.1,
        });
      }
    }

    // Update trail bubbles
    for (let i = trailBubbles.length - 1; i >= 0; i--) {
      const b = trailBubbles[i];
      b.y += b.vy * dt;
      b.x += Math.sin(time * 5 + i) * 10 * dt;
      b.life -= dt;
      if (b.life <= 0) {
        trailBubbles.splice(i, 1);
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

    // Floating plankton / motes
    for (const m of motes) {
      const twinkle = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 + m.phase));
      ctx.fillStyle = `rgba(207, 250, 254, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Swaying kelp behind seafloor front
    for (const k of kelpStrands) {
      ctx.strokeStyle = k.color;
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(k.x, SEAFLOOR_BASE + 14);
      const segH = k.height / k.segments;
      let px = k.x;
      let py = SEAFLOOR_BASE + 14;
      for (let i = 1; i <= k.segments; i++) {
        const sway = Math.sin(time * 1.6 + k.phase + i * 0.55) * (i * 4.5);
        const nx = k.x + sway;
        const ny = SEAFLOOR_BASE + 14 - segH * i;
        ctx.quadraticCurveTo(px, (py + ny) * 0.5, nx, ny);
        px = nx;
        py = ny;
      }
      ctx.stroke();
    }

    // Decorative branching coral
    for (const c of corals) {
      drawCoral(c.x, SEAFLOOR_BASE + 10, c.scale, c.color, c.branches);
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
      const dune =
        SEAFLOOR_BASE +
        Math.sin(x * 0.011 + 0.5) * 10 +
        Math.cos(x * 0.023) * 4;
      ctx.lineTo(x, dune);
    }
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.closePath();
    ctx.fill();

    // Subtle rim highlight along seabed crest
    ctx.strokeStyle = "rgba(94, 234, 212, 0.2)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= WIDTH; x += 20) {
      const dune =
        SEAFLOOR_BASE +
        Math.sin(x * 0.011 + 0.5) * 10 +
        Math.cos(x * 0.023) * 4;
      if (x === 0) ctx.moveTo(x, dune);
      else ctx.lineTo(x, dune);
    }
    ctx.stroke();
  }

  function drawCoral(x, baseY, scale, color, branches) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);
    ctx.strokeStyle = color;
    ctx.lineCap = "round";
    ctx.lineWidth = 9;

    // Main stem
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-4, -28, 0, -56);
    ctx.stroke();

    // Side branches
    ctx.lineWidth = 6.5;
    if (branches >= 2) {
      ctx.beginPath();
      ctx.moveTo(-1, -24);
      ctx.quadraticCurveTo(-22, -32, -26, -54);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(1, -30);
      ctx.quadraticCurveTo(20, -38, 24, -58);
      ctx.stroke();
    }
    if (branches >= 3) {
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(-12, -34);
      ctx.quadraticCurveTo(-12, -52, -14, -68);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(10, -40);
      ctx.quadraticCurveTo(10, -56, 12, -72);
      ctx.stroke();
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

  function drawPlayer(time) {
    const bobOffset = Math.sin(player.bobPhase) * 4;
    const tilt = Math.max(-0.35, Math.min(0.35, player.vy * 0.0011)) * player.facing;

    ctx.save();
    ctx.translate(player.x, player.y + bobOffset);

    // Soft underwater glow around the player
    const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, 46);
    aura.addColorStop(0, "rgba(94, 234, 212, 0.26)");
    aura.addColorStop(1, "rgba(94, 234, 212, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(player.facing, 1);
    ctx.rotate(tilt);

    // Flowing tail / fin
    const finWave = Math.sin(time * 9) * 5;
    ctx.fillStyle = "#ff8c7a";
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(-28, -4 + finWave, -36, -12 + finWave);
    ctx.quadraticCurveTo(-30, 2 + finWave * 0.5, -36, 14 + finWave);
    ctx.quadraticCurveTo(-26, 8 + finWave * 0.4, -14, 6);
    ctx.closePath();
    ctx.fill();

    // Diver body capsule
    ctx.fillStyle = "#e0f7fa";
    ctx.beginPath();
    ctx.ellipse(0, 2, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coral accent stripe on suit
    ctx.fillStyle = "#ff8c7a";
    ctx.beginPath();
    ctx.ellipse(-4, 2, 6, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Helmet glass visor
    const visorGrad = ctx.createLinearGradient(2, -9, 18, 11);
    visorGrad.addColorStop(0, "#7dd3fc");
    visorGrad.addColorStop(1, "#0284c7");
    ctx.fillStyle = visorGrad;
    ctx.beginPath();
    ctx.ellipse(10, 0, 8.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#f0fdff";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Visor reflection
    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.beginPath();
    ctx.ellipse(12.5, -3, 3.2, 1.8, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Small dorsal fin / musical crest
    ctx.fillStyle = "#5eead4";
    ctx.beginPath();
    ctx.moveTo(-4, -10);
    ctx.quadraticCurveTo(2, -20, 8, -10);
    ctx.closePath();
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
    drawPlayer(time);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
