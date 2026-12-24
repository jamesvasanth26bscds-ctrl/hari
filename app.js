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
  const saplingTray = document.getElementById('sapling-tray');
  const saplingSlotsEl = document.getElementById('sapling-slots');
  const saplingInventoryEl = document.getElementById('sapling-inventory');
  const dragGhost = document.getElementById('drag-ghost');
  const continueBanner = document.getElementById('continue-banner');
  const replayBtn = document.getElementById('replay-btn');
  const nextLevelBtn = document.getElementById('next-level-btn');
  const plantActionBtn = document.getElementById('plant-action-btn');
  const cancelSelectBtn = document.getElementById('cancel-select-btn');
  const timerDisplayEl = document.getElementById('timer-display');
  const scoreDisplayEl = document.getElementById('score-display');
  const multiplierDisplayEl = document.getElementById('multiplier-display');
  const finalScoreEl = document.getElementById('final-score');
  const finalMultEl = document.getElementById('final-mult');
  const starEls = document.querySelectorAll('#star-row .star');

  let width = 0;
  let height = 0;
  let gameStarted = false;
  let gameEnded = false;
  let time = 0;
  let timeLeft = 60;
  let score = 0;
  let multiplier = 1.0;
  let maxMultiplier = 1.0;
  let saplingsLeft = 6;
  let selectedSaplingIndex = 0;
  let isDraggingSapling = false;
  let dragX = 0;
  let dragY = 0;
  let pointerX = -100;
  let pointerY = -100;
  let hoveredZone = null;

  const particles = [];
  const confirmations = [];
  const incomingWaves = Array.from({ length: 5 }, (_, i) => ({
    nx: 0.12 + i * 0.19 + Math.random() * 0.05,
    yOffset: 40 + Math.random() * 140,
    speed: 28 + Math.random() * 14,
    baseSpeed: 28 + Math.random() * 14,
    width: 55 + Math.random() * 35,
    slowed: false,
  }));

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

  // Three coastal houses with individual health bars
  const houses = [
    { nx: 0.22, roofColor: '#d35400', wallColor: '#fdf2e9', scale: 1.0, hp: 100, maxHp: 100, shakeTimer: 0, flashTimer: 0 },
    { nx: 0.50, roofColor: '#c0392b', wallColor: '#fef9e7', scale: 1.05, hp: 100, maxHp: 100, shakeTimer: 0, flashTimer: 0 },
    { nx: 0.78, roofColor: '#e67e22', wallColor: '#ebf5fb', scale: 0.98, hp: 100, maxHp: 100, shakeTimer: 0, flashTimer: 0 },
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
    saplingInventoryEl.textContent = `${saplingsLeft} left`;

    if (planted === total) {
      hudHintEl.textContent = 'Amazing! The entire coastline is protected by thriving mangroves!';
      setTimeout(() => {
        continueBanner.classList.remove('hidden');
      }, 650);
    }

    plantActionBtn.disabled = selectedSaplingIndex < 0 || saplingsLeft <= 0;
    cancelSelectBtn.disabled = selectedSaplingIndex < 0;
  }

  function renderSaplingTray() {
    saplingSlotsEl.innerHTML = '';
    const totalSlots = 6;
    const usedCount = totalSlots - saplingsLeft;

    for (let i = 0; i < totalSlots; i++) {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'sapling-item';
      const isUsed = i < usedCount;
      if (isUsed) {
        item.classList.add('used');
      } else if (i === selectedSaplingIndex) {
        item.classList.add('selected');
      }
      item.setAttribute('aria-label', `Mangrove Sapling ${i + 1}`);
      item.innerHTML = `
        <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true">
          <path d="M24 38 C24 28, 24 22, 24 14" stroke="#5d4037" stroke-width="3.5" stroke-linecap="round" fill="none"/>
          <path d="M24 34 Q16 37 13 42" stroke="#5d4037" stroke-width="2.2" stroke-linecap="round" fill="none"/>
          <path d="M24 34 Q32 37 35 42" stroke="#5d4037" stroke-width="2.2" stroke-linecap="round" fill="none"/>
          <ellipse cx="17" cy="18" rx="8" ry="5" transform="rotate(-25 17 18)" fill="#2ecc71"/>
          <ellipse cx="31" cy="18" rx="8" ry="5" transform="rotate(25 31 18)" fill="#27ae60"/>
          <ellipse cx="24" cy="12" rx="7" ry="6" fill="#58d68d"/>
        </svg>
      `;

      if (!isUsed) {
        item.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          window.tropicalAudio.playSelect();
          selectedSaplingIndex = i;
          renderSaplingTray();
          updateHUD();
          isDraggingSapling = true;
          dragX = e.clientX;
          dragY = e.clientY;
          dragGhost.style.left = `${dragX}px`;
          dragGhost.style.top = `${dragY}px`;
          dragGhost.classList.remove('hidden');
        });
      }

      saplingSlotsEl.appendChild(item);
    }
  }

  function spawnPlantingEffects(zx, zy) {
    for (let i = 0; i < 14; i++) {
      const angle = -Math.PI * Math.random();
      const speed = 35 + Math.random() * 65;
      particles.push({
        x: zx + (Math.random() - 0.5) * 18,
        y: zy + 2,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        life: 0.6 + Math.random() * 0.3,
        maxLife: 0.9,
        color: i % 2 === 0 ? '#8d6e63' : '#d7ccc8',
        size: 2.5 + Math.random() * 2.5,
      });
    }
    confirmations.push({
      x: zx,
      y: zy - 36,
      text: '+1 Mangrove Planted!',
      life: 1.5,
      maxLife: 1.5,
    });
  }

  function plantInZone(zone) {
    if (!zone || zone.planted || saplingsLeft <= 0) return false;
    zone.planted = true;
    zone.growth = 0.05;
    saplingsLeft--;
    selectedSaplingIndex = Math.min(5, 6 - saplingsLeft);

    const zx = zone.nx * width;
    const zy = getShoreY(zx) + 18;
    spawnPlantingEffects(zx, zy);
    window.tropicalAudio.playSoilDig();
    window.tropicalAudio.playPlantChime();
    renderSaplingTray();
    updateHUD();
    return true;
  }

  // UI Event Listeners
  startBtn.addEventListener('click', () => {
    window.tropicalAudio.playButtonClick();
    window.tropicalAudio.start();
    gameStarted = true;
    startOverlay.classList.add('hidden');
    hud.classList.remove('hidden');
    saplingTray.classList.remove('hidden');
    renderSaplingTray();
    updateHUD();
  });

  howToPlayBtn.addEventListener('click', () => {
    window.tropicalAudio.playButtonClick();
    howToPlayModal.classList.remove('hidden');
  });

  closeModalBtn.addEventListener('click', () => {
    window.tropicalAudio.playButtonClick();
    howToPlayModal.classList.add('hidden');
  });

  howToPlayModal.addEventListener('click', (e) => {
    if (e.target === howToPlayModal) {
      howToPlayModal.classList.add('hidden');
    }
  });

  soundToggleBtn.addEventListener('click', () => {
    const muted = window.tropicalAudio.toggleMute();
    if (!muted) window.tropicalAudio.playButtonClick();
    soundIconOn.classList.toggle('hidden', muted);
    soundIconOff.classList.toggle('hidden', !muted);
    soundLabel.textContent = muted ? 'Sound: Off' : 'Sound: On';
  });

  function showPerformanceScreen() {
    gameEnded = true;
    finalScoreEl.textContent = score;
    finalMultEl.textContent = `x${maxMultiplier.toFixed(1)}`;

    const minHp = Math.min(...houses.map((h) => h.hp));
    const stars = minHp >= 70 ? 3 : minHp > 0 ? 2 : 1;

    starEls.forEach((el) => el.classList.remove('earned'));
    continueBanner.classList.remove('hidden');
    window.tropicalAudio.playVictoryMusic();

    for (let i = 0; i < stars; i++) {
      setTimeout(() => {
        starEls[i].classList.add('earned');
      }, 220 * (i + 1));
    }
  }

  function resetLevel() {
    timeLeft = 60;
    score = 0;
    multiplier = 1.0;
    maxMultiplier = 1.0;
    saplingsLeft = 6;
    selectedSaplingIndex = 0;
    gameEnded = false;
    scoreDisplayEl.textContent = '0 pts';
    multiplierDisplayEl.textContent = 'x1.0';
    timerDisplayEl.textContent = '60s';
    houses.forEach((h) => {
      h.hp = 100;
      h.shakeTimer = 0;
      h.flashTimer = 0;
    });
    plantingZones.forEach((z, idx) => {
      z.planted = idx === 0 || idx === 3;
      z.growth = z.planted ? 1 : 0;
    });
    continueBanner.classList.add('hidden');
    renderSaplingTray();
    updateHUD();
  }

  replayBtn.addEventListener('click', () => {
    window.tropicalAudio.playButtonClick();
    resetLevel();
  });

  nextLevelBtn.addEventListener('click', () => {
    window.tropicalAudio.playButtonClick();
    continueBanner.classList.add('hidden');
    hudHintEl.textContent = 'Level 1 Complete! Enjoy the protected coastline or click Replay.';
  });

  plantActionBtn.addEventListener('click', () => {
    if (!gameStarted || selectedSaplingIndex < 0 || saplingsLeft <= 0) return;
    window.tropicalAudio.playButtonClick();
    const target = hoveredZone || plantingZones.find((z) => !z.planted);
    if (target) {
      plantInZone(target);
    }
  });

  cancelSelectBtn.addEventListener('click', () => {
    window.tropicalAudio.playButtonClick();
    selectedSaplingIndex = -1;
    renderSaplingTray();
    updateHUD();
  });

  // Global pointer events for dragging & moving saplings
  window.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointerX = e.clientX - rect.left;
    pointerY = e.clientY - rect.top;

    if (gameStarted && selectedSaplingIndex >= 0) {
      const prevHovered = hoveredZone;
      hoveredZone = plantingZones.find((zone) => {
        if (zone.planted) return false;
        const zx = zone.nx * width;
        const zy = getShoreY(zx) + 18;
        return Math.hypot(pointerX - zx, pointerY - zy) < 42;
      }) || null;

      if (hoveredZone && hoveredZone !== prevHovered) {
        window.tropicalAudio.playSelect();
      }
    }

    if (!isDraggingSapling) return;
    dragX = e.clientX;
    dragY = e.clientY;
    dragGhost.style.left = `${dragX}px`;
    dragGhost.style.top = `${dragY}px`;
  });

  window.addEventListener('pointerup', (e) => {
    if (!isDraggingSapling) return;
    isDraggingSapling = false;
    dragGhost.classList.add('hidden');

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const targetZone = plantingZones.find((zone) => {
      if (zone.planted) return false;
      const zx = zone.nx * width;
      const zy = getShoreY(zx) + 18;
      return Math.hypot(mx - zx, my - zy) < 42;
    });

    if (targetZone) {
      plantInZone(targetZone);
    }
    hoveredZone = null;
  });

  // Canvas click fallback for planting selected sapling
  canvas.addEventListener('click', (e) => {
    if (!gameStarted || saplingsLeft <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    for (const zone of plantingZones) {
      if (zone.planted) continue;
      const zx = zone.nx * width;
      const zy = getShoreY(zx) + 18;
      if (Math.hypot(mx - zx, my - zy) < 36) {
        plantInZone(zone);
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

  function drawHouses(dt) {
    for (const h of houses) {
      if (h.shakeTimer > 0) h.shakeTimer = Math.max(0, h.shakeTimer - dt);
      if (h.flashTimer > 0) h.flashTimer = Math.max(0, h.flashTimer - dt);

      const shakeX = h.shakeTimer > 0 ? Math.sin(time * 55) * 5 * (h.shakeTimer / 0.35) : 0;
      const hx = h.nx * width + shakeX;
      const hy = height * 0.575;
      const s = h.scale;

      ctx.save();
      ctx.translate(hx, hy);

      // Stilts
      ctx.fillStyle = '#6e2c00';
      ctx.fillRect(-26 * s, 0, 5 * s, 14 * s);
      ctx.fillRect(21 * s, 0, 5 * s, 14 * s);

      // House body (flashes red on wave hit)
      ctx.fillStyle = h.flashTimer > 0 ? '#f1948a' : h.wallColor;
      ctx.fillRect(-30 * s, -34 * s, 60 * s, 36 * s);

      // Pitched roof
      ctx.fillStyle = h.flashTimer > 0 ? '#e74c3c' : h.roofColor;
      ctx.beginPath();
      ctx.moveTo(-38 * s, -32 * s);
      ctx.lineTo(0, -58 * s);
      ctx.lineTo(38 * s, -32 * s);
      ctx.closePath();
      ctx.fill();

      // Door & warm window
      ctx.fillStyle = '#784212';
      ctx.fillRect(-7 * s, -20 * s, 14 * s, 22 * s);

      ctx.fillStyle = h.hp > 0 ? '#f9e79f' : '#566573';
      ctx.fillRect(12 * s, -24 * s, 11 * s, 11 * s);
      ctx.fillRect(-23 * s, -24 * s, 11 * s, 11 * s);

      // Individual Health Bar
      const barW = 56 * s;
      const barH = 7;
      const barY = -72 * s;
      const pct = Math.max(0, h.hp / h.maxHp);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(-barW / 2 - 1, barY - 1, barW + 2, barH + 2);

      ctx.fillStyle = pct > 0.6 ? '#2ecc71' : pct > 0.3 ? '#f39c12' : '#e74c3c';
      ctx.fillRect(-barW / 2, barY, barW * pct, barH);

      // Warning icon when house is damaged or unprotected
      if (pct < 0.6 || h.flashTimer > 0) {
        const pulse = 0.75 + Math.sin(time * 7) * 0.25;
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#f1c40f';
        ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⚠', 0, barY - 7);
      }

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
        // Glowing planting zone marker (brighter when dragging or hovered)
        const isHovered = hoveredZone === zone;
        const pulse = (isHovered ? 0.95 : isDraggingSapling ? 0.78 : 0.55) + Math.sin(time * 3 + zone.swayOffset) * 0.2;
        ctx.save();
        ctx.strokeStyle = `rgba(46, 204, 113, ${Math.min(1, pulse)})`;
        ctx.fillStyle = `rgba(46, 204, 113, ${isHovered ? 0.42 : pulse * 0.24})`;
        ctx.lineWidth = isHovered ? 3 : 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(zx, zy, isHovered ? 26 : 22, isHovered ? 12 : 10, 0, 0, Math.PI * 2);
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

  function drawEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 180 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (let i = confirmations.length - 1; i >= 0; i--) {
      const c = confirmations[i];
      c.life -= dt;
      if (c.life <= 0) {
        confirmations.splice(i, 1);
        continue;
      }
      c.y -= 26 * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 1.4);
      ctx.font = 'bold 14px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#06281e';
      ctx.fillText(c.text, c.x + 1, c.y + 1);
      ctx.fillStyle = '#a8ffcb';
      ctx.fillText(c.text, c.x, c.y);
      ctx.restore();
    }
  }

  function spawnSplashEffects(wx, wy) {
    for (let i = 0; i < 6; i++) {
      const angle = -Math.PI * (0.2 + Math.random() * 0.6);
      const speed = 22 + Math.random() * 35;
      particles.push({
        x: wx + (Math.random() - 0.5) * 16,
        y: wy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        color: '#e8f8f5',
        size: 2 + Math.random() * 2,
      });
    }
    confirmations.push({
      x: wx,
      y: wy - 24,
      text: '+10 Shield',
      life: 1.1,
      maxLife: 1.1,
    });
  }

  function drawIncomingWaves(dt) {
    for (const w of incomingWaves) {
      w.yOffset -= w.speed * dt;
      const wx = w.nx * width;
      const shoreY = getShoreY(wx);
      const wy = shoreY + w.yOffset;

      // Check if wave hits a planted mangrove barrier
      if (!w.slowed && w.yOffset < 34 && w.yOffset > 10) {
        const hitMangrove = plantingZones.some((z) => {
          if (!z.planted) return false;
          const zx = z.nx * width;
          return Math.abs(wx - zx) < 42;
        });

        if (hitMangrove) {
          w.slowed = true;
          w.speed = w.baseSpeed * 0.22; // Slow down after hitting mangrove barrier
          if (gameStarted && !gameEnded) {
            const gained = Math.round(10 * multiplier);
            score += gained;
            multiplier = Math.min(3.0, +(multiplier + 0.2).toFixed(1));
            maxMultiplier = Math.max(maxMultiplier, multiplier);
            scoreDisplayEl.textContent = `${score} pts`;
            multiplierDisplayEl.textContent = `x${multiplier.toFixed(1)}`;
            spawnSplashEffects(wx, wy);
            window.tropicalAudio.playWaterSplash();
          }
        }
      }

      // Reset wave when it reaches the shore (damage nearest unprotected house)
      if (w.yOffset <= 4) {
        if (gameStarted && !gameEnded && !w.slowed) {
          let nearestHouse = null;
          let minDist = Infinity;
          for (const h of houses) {
            const d = Math.abs(h.nx * width - wx);
            if (d < minDist && h.hp > 0) {
              minDist = d;
              nearestHouse = h;
            }
          }
          if (nearestHouse && minDist < width * 0.22) {
            nearestHouse.hp = Math.max(0, nearestHouse.hp - 12);
            nearestHouse.shakeTimer = 0.35;
            nearestHouse.flashTimer = 0.35;
            multiplier = 1.0;
            multiplierDisplayEl.textContent = 'x1.0';
            window.tropicalAudio.playWaveHit();
            confirmations.push({
              x: nearestHouse.nx * width,
              y: height * 0.5,
              text: '-12 HP',
              life: 0.9,
              maxLife: 0.9,
            });
          }
        }
        w.yOffset = 130 + Math.random() * 90;
        w.nx = 0.1 + Math.random() * 0.8;
        w.speed = w.baseSpeed;
        w.slowed = false;
      }

      const alpha = w.slowed ? 0.32 : 0.72;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = w.slowed ? 2 : 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(wx - w.width * 0.5, wy);
      ctx.quadraticCurveTo(wx, wy - (w.slowed ? 3 : 8), wx + w.width * 0.5, wy);
      ctx.stroke();
      ctx.restore();
    }
  }

  let lastTimestamp = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;
    time += dt;

    if (gameStarted && !gameEnded) {
      timeLeft = Math.max(0, timeLeft - dt);
      timerDisplayEl.textContent = `${Math.ceil(timeLeft)}s`;
      const allDestroyed = houses.every((h) => h.hp <= 0);
      if (timeLeft <= 0 || allDestroyed) {
        showPerformanceScreen();
      }
    }

    drawSky();
    drawClouds(dt);
    drawBirds(dt);
    drawBeachAndHills();
    drawHouses(dt);
    drawOcean();
    drawIncomingWaves(dt);
    drawMangroves(dt);
    drawPlacementIndicator();
    drawEffects(dt);

    requestAnimationFrame(loop);
  }

  function drawPlacementIndicator() {
    if (!gameStarted || selectedSaplingIndex < 0 || saplingsLeft <= 0) return;
    if (pointerX < 0 || pointerY < 0 || pointerY > height - 95) return;

    const isValid = Boolean(hoveredZone);
    ctx.save();
    ctx.strokeStyle = isValid ? '#2ecc71' : '#e74c3c';
    ctx.fillStyle = isValid ? 'rgba(46, 204, 113, 0.22)' : 'rgba(231, 76, 60, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pointerX, pointerY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isValid ? '#a8ffcb' : '#ffb3ab';
    ctx.fillText(isValid ? 'Valid Zone' : 'Invalid', pointerX, pointerY - 24);
    ctx.restore();
  }

  requestAnimationFrame(loop);
})();
