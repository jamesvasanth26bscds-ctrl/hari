/**
 * Mangrove Guardians — 2D Tropical Coastal Environment
 */
(function () {
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d');

  // UI Elements
  const startOverlay = document.getElementById('start-overlay');
  const startBtn = document.getElementById('start-btn');
  const howToPlayBtn = document.getElementById('how-to-play-btn');
  const howToPlayModal = document.getElementById('how-to-play-modal');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const soundToggleBtn = document.getElementById('sound-toggle');
  const soundIconOn = document.getElementById('sound-icon-on');
  const soundIconOff = document.getElementById('sound-icon-off');
  const soundLabel = document.getElementById('sound-label');
  const hud = document.getElementById('hud');
  const mangroveCountEl = document.getElementById('mangrove-count');
  const protectionFillEl = document.getElementById('protection-fill');
  const protectionPctEl = document.getElementById('protection-pct');
  const hudHintEl = document.getElementById('hud-hint');

  let width = 0;
  let height = 0;
  let gameStarted = false;
  let time = 0;

  // Clouds
  const clouds = Array.from({ length: 7 }, (_, i) => ({
    x: Math.random() * 1.2 - 0.1,
    y: 0.08 + (i % 3) * 0.07 + Math.random() * 0.03,
    scale: 0.7 + Math.random() * 0.7,
    speed: 0.008 + Math.random() * 0.008,
  }));

  // Birds
  const birds = Array.from({ length: 6 }, (_, i) => ({
    x: Math.random(),
    y: 0.14 + Math.random() * 0.2,
    speed: 0.035 + Math.random() * 0.025,
    flapOffset: Math.random() * Math.PI * 2,
    size: 0.7 + Math.random() * 0.5,
  }));

  // Mangrove planting zones along the shoreline (normalized x, y offsets)
  const plantingZones = [
    { nx: 0.14, planted: true, growth: 1, swayOffset: 0.2 },
    { nx: 0.25, planted: false, growth: 0, swayOffset: 1.1 },
    { nx: 0.36, planted: false, growth: 0, swayOffset: 2.0 },
    { nx: 0.47, planted: true, growth: 1, swayOffset: 2.9 },
    { nx: 0.58, planted: false, growth: 0, swayOffset: 3.7 },
    { nx: 0.69, planted: false, growth: 0, swayOffset: 4.5 },
    { nx: 0.80, planted: false, growth: 0, swayOffset: 5.2 },
    { nx: 0.90, planted: false, growth: 0, swayOffset: 6.0 },
  ];

  // Coastal houses
  const houses = [
    { nx: 0.18, roofColor: '#d35400', wallColor: '#fdf2e9', scale: 1.0 },
    { nx: 0.33, roofColor: '#c0392b', wallColor: '#fef9e7', scale: 0.9 },
    { nx: 0.54, roofColor: '#e67e22', wallColor: '#ebf5fb', scale: 1.05 },
    { nx: 0.74, roofColor: '#b03a2e', wallColor: '#fef5e7', scale: 0.95 },
  ];

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resize);
  resize();

  // Shoreline curve helper
  function getShoreY(x) {
    const base = height * 0.66;
    return base + Math.sin(x * 0.0045) * 18 + Math.cos(x * 0.009) * 8;
  }

  function updateHUD() {
    const planted = plantingZones.filter((z) => z.planted).length;
    const total = plantingZones.length;
    const pct = Math.round((planted / total) * 100);
    mangroveCountEl.textContent = `${planted} / ${total}`;
    protectionFillEl.style.width = `${pct}%`;
    protectionPctEl.textContent = `${pct}%`;

    if (planted === total) {
      hudHintEl.textContent = 'Amazing! The entire coastline is protected by thriving mangroves!';
    }
  }

  // UI Event Listeners
  startBtn.addEventListener('click', () => {
    window.tropicalAudio.start();
    gameStarted = true;
    startOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    updateHUD();
  });

  howToPlayBtn.addEventListener('click', () => {
    howToPlayModal.classList.remove('hidden');
  });

  closeModalBtn.addEventListener('click', () => {
    howToPlayModal.classList.add('hidden');
  });

  howToPlayModal.addEventListener('click', (e) => {
    if (e.target === howToPlayModal) {
      howToPlayModal.classList.add('hidden');
    }
  });

  soundToggleBtn.addEventListener('click', () => {
    const muted = window.tropicalAudio.toggleMute();
    soundIconOn.classList.toggle('hidden', muted);
    soundIconOff.classList.toggle('hidden', !muted);
    soundLabel.textContent = muted ? 'Sound: Off' : 'Sound: On';
  });

  // Canvas interaction for planting mangroves
  canvas.addEventListener('click', (e) => {
    if (!gameStarted) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    for (const zone of plantingZones) {
      if (zone.planted) continue;
      const zx = zone.nx * width;
      const zy = getShoreY(zx) + 18;
      const dist = Math.hypot(mx - zx, my - zy);
      if (dist < 36) {
        zone.planted = true;
        zone.growth = 0.05;
        window.tropicalAudio.playPlantChime();
        updateHUD();
        break;
      }
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!gameStarted) {
      canvas.style.cursor = 'default';
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hoveringZone = plantingZones.some((zone) => {
      if (zone.planted) return false;
      const zx = zone.nx * width;
      const zy = getShoreY(zx) + 18;
      return Math.hypot(mx - zx, my - zy) < 36;
    });
    canvas.style.cursor = hoveringZone ? 'pointer' : 'default';
  });

  // Drawing functions
  function drawSky() {
    const grad = ctx.createLinearGradient(0, 0, 0, height * 0.56);
    grad.addColorStop(0, '#2980b9');
    grad.addColorStop(0.55, '#6dd5fa');
    grad.addColorStop(1, '#fef9e7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height * 0.58);

    // Warm tropical sun
    const sunX = width * 0.82;
    const sunY = height * 0.17;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 95);
    sunGlow.addColorStop(0, 'rgba(255, 248, 200, 1)');
    sunGlow.addColorStop(0.35, 'rgba(255, 230, 140, 0.55)');
    sunGlow.addColorStop(1, 'rgba(255, 230, 140, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 95, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds(dt) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    for (const c of clouds) {
      c.x += c.speed * dt;
      if (c.x > 1.18) c.x = -0.18;

      const cx = c.x * width;
      const cy = c.y * height;
      const s = c.scale * 34;

      ctx.beginPath();
      ctx.arc(cx, cy, s, 0, Math.PI * 2);
      ctx.arc(cx + s * 0.9, cy - s * 0.2, s * 0.8, 0, Math.PI * 2);
      ctx.arc(cx + s * 1.7, cy + s * 0.05, s * 0.7, 0, Math.PI * 2);
      ctx.arc(cx - s * 0.85, cy + s * 0.1, s * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBirds(dt) {
    ctx.strokeStyle = '#1b3b4b';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';

    for (const b of birds) {
      b.x += b.speed * dt;
      if (b.x > 1.1) {
        b.x = -0.1;
        b.y = 0.12 + Math.random() * 0.22;
      }

      const bx = b.x * width;
      const by = b.y * height + Math.sin(time * 2 + b.flapOffset) * 6;
      const flap = Math.sin(time * 6.5 + b.flapOffset) * 7 * b.size;
      const span = 12 * b.size;

      ctx.beginPath();
      ctx.moveTo(bx - span, by - flap);
      ctx.quadraticCurveTo(bx - span * 0.45, by - 5 * b.size, bx, by);
      ctx.quadraticCurveTo(bx + span * 0.45, by - 5 * b.size, bx + span, by - flap);
      ctx.stroke();
    }
  }

  function drawBeachAndHills() {
    // Distant lush tropical hills behind the village
    ctx.fillStyle = '#27ae60';
    ctx.beginPath();
    ctx.moveTo(0, height * 0.56);
    for (let x = 0; x <= width; x += 40) {
      const y = height * 0.53 - Math.sin(x * 0.005) * 18 - Math.cos(x * 0.011) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Sandy beach
    const sandGrad = ctx.createLinearGradient(0, height * 0.54, 0, height * 0.72);
    sandGrad.addColorStop(0, '#f6d365');
    sandGrad.addColorStop(0.7, '#f3c677');
    sandGrad.addColorStop(1, '#d9a45b');

    ctx.fillStyle = sandGrad;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.55);
    ctx.lineTo(width, height * 0.55);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawPalmTree(x, y, scale, lean) {
    const sway = Math.sin(time * 1.4 + x * 0.01) * 4;
    ctx.save();
    ctx.translate(x, y);

    // Trunk
    ctx.strokeStyle = '#7e5109';
    ctx.lineWidth = 7 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(lean * 18 * scale, -35 * scale, (lean * 26 + sway) * scale, -72 * scale);
    ctx.stroke();

    // Fronds
    const topX = (lean * 26 + sway) * scale;
    const topY = -72 * scale;
    const angles = [-2.5, -1.8, -1.0, -0.3, 0.4, 1.1];
    ctx.fillStyle = '#1e8449';
    for (const a of angles) {
      ctx.save();
      ctx.translate(topX, topY);
      ctx.rotate(a + sway * 0.015);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(18 * scale, -10 * scale, 36 * scale, 6 * scale);
      ctx.quadraticCurveTo(16 * scale, 4 * scale, 0, 0);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawHouses() {
    for (const h of houses) {
      const hx = h.nx * width;
      const hy = height * 0.575;
      const s = h.scale;

      ctx.save();
      ctx.translate(hx, hy);

      // Stilts
      ctx.fillStyle = '#6e2c00';
      ctx.fillRect(-26 * s, 0, 5 * s, 14 * s);
      ctx.fillRect(21 * s, 0, 5 * s, 14 * s);

      // House body
      ctx.fillStyle = h.wallColor;
      ctx.fillRect(-30 * s, -34 * s, 60 * s, 36 * s);

      // Pitched roof
      ctx.fillStyle = h.roofColor;
      ctx.beginPath();
      ctx.moveTo(-38 * s, -32 * s);
      ctx.lineTo(0, -58 * s);
      ctx.lineTo(38 * s, -32 * s);
      ctx.closePath();
      ctx.fill();

      // Door & warm window
      ctx.fillStyle = '#784212';
      ctx.fillRect(-7 * s, -20 * s, 14 * s, 22 * s);

      ctx.fillStyle = '#f9e79f';
      ctx.fillRect(12 * s, -24 * s, 11 * s, 11 * s);
      ctx.fillRect(-23 * s, -24 * s, 11 * s, 11 * s);

      ctx.restore();

      // Accompanying palm tree
      drawPalmTree(hx - 48 * s, hy + 8 * s, 0.85 * s, -0.5);
    }
  }

  function drawOcean() {
    const plantedCount = plantingZones.filter((z) => z.planted).length;
    const calmFactor = 1 - (plantedCount / plantingZones.length) * 0.45;

    // Ocean base gradient
    const oceanGrad = ctx.createLinearGradient(0, height * 0.63, 0, height);
    oceanGrad.addColorStop(0, '#48c9b0');
    oceanGrad.addColorStop(0.28, '#1abc9c');
    oceanGrad.addColorStop(0.65, '#117864');
    oceanGrad.addColorStop(1, '#0b5345');

    ctx.fillStyle = oceanGrad;
    ctx.beginPath();
    ctx.moveTo(0, getShoreY(0));
    for (let x = 0; x <= width; x += 20) {
      const wave = Math.sin(x * 0.015 + time * 1.6) * 4 * calmFactor;
      ctx.lineTo(x, getShoreY(x) + wave);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    // Gentle shoreline foam
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 16) {
      const wave = Math.sin(x * 0.015 + time * 1.6) * 4 * calmFactor;
      const y = getShoreY(x) + wave + 2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Animated ocean wave crests
    for (let layer = 1; layer <= 3; layer++) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.28 - layer * 0.06})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const yOffset = layer * 42;
      for (let x = 0; x <= width; x += 24) {
        const wy =
          getShoreY(x) +
          yOffset +
          Math.sin(x * 0.012 - time * (1.2 + layer * 0.25) + layer) * 5 * calmFactor;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
  }

  function drawMangroves(dt) {
    for (const zone of plantingZones) {
      const zx = zone.nx * width;
      const zy = getShoreY(zx) + 18;

      if (!zone.planted) {
        // Glowing planting zone marker
        const pulse = 0.55 + Math.sin(time * 3 + zone.swayOffset) * 0.25;
        ctx.save();
        ctx.strokeStyle = `rgba(46, 204, 113, ${pulse})`;
        ctx.fillStyle = `rgba(46, 204, 113, ${pulse * 0.22})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(zx, zy, 22, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        if (zone.growth < 1) {
          zone.growth = Math.min(1, zone.growth + dt * 1.4);
        }
        const g = zone.growth;
        const sway = Math.sin(time * 1.8 + zone.swayOffset) * 3 * g;

        ctx.save();
        ctx.translate(zx, zy);

        // Prop roots in shallow water
        ctx.strokeStyle = '#5d4037';
        ctx.lineWidth = 2.5 * g;
        for (let r = -2; r <= 2; r++) {
          ctx.beginPath();
          ctx.moveTo(0, -12 * g);
          ctx.quadraticCurveTo(r * 7 * g, -4 * g, r * 10 * g, 6 * g);
          ctx.stroke();
        }

        // Lush mangrove canopy
        ctx.fillStyle = '#196f3d';
        ctx.beginPath();
        ctx.arc(sway, -24 * g, 18 * g, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#27ae60';
        ctx.beginPath();
        ctx.arc(sway - 9 * g, -20 * g, 13 * g, 0, Math.PI * 2);
        ctx.arc(sway + 9 * g, -20 * g, 13 * g, 0, Math.PI * 2);
        ctx.arc(sway, -30 * g, 14 * g, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }
  }

  let lastTimestamp = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;
    time += dt;

    drawSky();
    drawClouds(dt);
    drawBirds(dt);
    drawBeachAndHills();
    drawHouses();
    drawOcean();
    drawMangroves(dt);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
