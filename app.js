(function () {
  "use strict";

  const cfg = window.ANNIVERSARY_CONFIG || {};

  // ==================== DOM REFS ====================
  const stages = Array.from(document.querySelectorAll(".stage"));
  const dots = Array.from(document.querySelectorAll(".step-dots .dot"));
  const soundToggle = document.getElementById("sound-toggle");
  const soundIcon = document.getElementById("sound-icon");

  const giftTrigger = document.getElementById("gift-trigger");
  const giftOpenBtn = document.getElementById("gift-open-btn");
  const cakeNextBtn = document.getElementById("cake-next-btn");
  const letterNextBtn = document.getElementById("letter-next-btn");

  const choiceArena = document.getElementById("choice-arena");
  const btnYes = document.getElementById("btn-yes");
  const btnNo = document.getElementById("btn-no");
  const invalidToast = document.getElementById("invalid-toast");
  const invalidToastText = document.getElementById("invalid-toast-text");
  const questionSticker = document.getElementById("question-sticker");
  const attemptHint = document.getElementById("attempt-hint");
  const replayBtn = document.getElementById("replay-btn");

  // ==================== STATE ====================
  let currentStage = 0;
  let isTransitioning = false;
  let soundEnabled = true;
  let audioCtx = null;

  let noAttempts = 0;
  let lastNoTriggerTime = 0;
  let toastHideTimer = null;

  const REACTION_STICKERS = [
    "./assets/dudu-shy.webp",
    "./assets/dudu-sad-1.webp",
    "./assets/dudu-sad-2.webp"
  ];

  // ==================== POPULATE CONFIG CONTENT ====================
  function setText(id, value) {
    const el = document.getElementById(id);
    if (el && typeof value === "string") el.textContent = value;
  }

  function hydrateContent() {
    setText("brand-label", cfg.badgeText);
    if (cfg.gift) {
      setText("gift-pill", cfg.gift.pill);
      setText("gift-title", cfg.gift.title);
      setText("gift-subtitle", cfg.gift.subtitle);
      setText("gift-btn-text", cfg.gift.buttonText);
    }
    if (cfg.cake) {
      setText("cake-ribbon", cfg.cake.ribbon);
      setText("cake-title", cfg.cake.title);
      setText("cake-subtitle", cfg.cake.subtitle);
      setText("cake-next-text", cfg.cake.nextButton);
    }
    if (cfg.letter) {
      setText("letter-tag", cfg.letter.tag);
      setText("letter-date", cfg.letter.dateLabel);
      setText("letter-greeting", cfg.letter.greeting);
      setText("letter-closing", cfg.letter.closing);
      const closingEl = document.getElementById("letter-closing");
      if (closingEl) {
        closingEl.style.display = cfg.letter.closing ? "" : "none";
      }
      setText("letter-signature", cfg.letter.signature);
      setText("letter-next-text", cfg.letter.nextButton);

      const bodyEl = document.getElementById("letter-body");
      if (bodyEl && Array.isArray(cfg.letter.paragraphs)) {
        bodyEl.innerHTML = "";
        cfg.letter.paragraphs.forEach((para) => {
          const p = document.createElement("p");
          p.textContent = para;
          bodyEl.appendChild(p);
        });
      }
    }
    if (cfg.question) {
      setText("question-title", cfg.question.title);
      setText("question-subtitle", cfg.question.subtitle);
      setText("yes-btn-text", cfg.question.yesButton);
      setText("no-btn-text", cfg.question.noButton);
    }
    if (cfg.finale) {
      setText("finale-badge", cfg.finale.badge);
      setText("finale-title", cfg.finale.title);
      setText("finale-subtitle", cfg.finale.subtitle);
      setText("finale-years", cfg.yearsLabel);
      setText("finale-footer-note", cfg.finale.footerNote);
      setText("replay-btn-text", cfg.finale.replayButton);
    }
  }

  // ==================== PRELOAD STICKERS ====================
  function preloadAssets() {
    const assets = [
      "./assets/gift-box.png",
      "./assets/dudu-cake.webp",
      "./assets/bubu-letter.webp",
      "./assets/dudu-shy.webp",
      "./assets/dudu-sad-1.webp",
      "./assets/dudu-sad-2.webp",
      "./assets/bubu-dudu-hug.gif",
      "./assets/bubu-dudu-dance.gif",
      "./assets/dudu-cheer.gif"
    ];
    assets.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }

  // ==================== AMBIENT FLOATING HEARTS ====================
  function initAmbientDecor() {
    const container = document.getElementById("floating-decor");
    if (!container) return;
    const symbols = ["♡", "♥", "✦", "✿", "♡"];
    const colors = ["#FF9EB5", "#FFCE85", "#CFA07E", "#FF789B", "#9AD4F5"];
    const count = 14;

    for (let i = 0; i < count; i++) {
      const span = document.createElement("span");
      span.className = "ambient-heart";
      span.textContent = symbols[i % symbols.length];
      span.style.left = `${(i * 7.2 + Math.random() * 5) % 98}%`;
      span.style.fontSize = `${14 + Math.random() * 14}px`;
      span.style.color = colors[i % colors.length];
      span.style.setProperty("--drift", `${(Math.random() - 0.5) * 60}px`);
      span.style.animationDuration = `${11 + Math.random() * 10}s`;
      span.style.animationDelay = `${-Math.random() * 14}s`;
      container.appendChild(span);
    }
  }

  // ==================== CUTE SYNTH WEB AUDIO (iPad Safari safe) ====================
  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.08, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playGiftOpenSound() {
    playTone(523.25, 0.14, "triangle", 0.09, 0);
    playTone(659.25, 0.14, "triangle", 0.09, 0.09);
    playTone(783.99, 0.16, "triangle", 0.09, 0.18);
    playTone(1046.5, 0.34, "sine", 0.1, 0.27);
  }

  function playSoftPop() {
    playTone(587.33, 0.1, "sine", 0.07, 0);
    playTone(783.99, 0.12, "sine", 0.06, 0.05);
  }

  function playBoingSound() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.2);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  function playCelebrateSound() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.26, "triangle", 0.09, idx * 0.08);
    });
  }

  soundToggle.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundIcon.textContent = soundEnabled ? "🔊" : "🔇";
    if (soundEnabled) playSoftPop();
  });

  // ==================== CONFETTI & HEARTS CANVAS ====================
  const canvas = document.getElementById("fx-canvas");
  const ctx2d = canvas ? canvas.getContext("2d") : null;
  let particles = [];
  let animFrameId = null;

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    if (ctx2d) ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  function spawnBurst(originX, originY, count = 48, spread = 1) {
    const palette = ["#FF789B", "#FFB3C6", "#FFCE85", "#CFA07E", "#8ECAE6", "#FFE066", "#FFFFFF"];
    const shapes = ["heart", "circle", "ribbon", "heart"];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (3.2 + Math.random() * 6.8) * spread;
      particles.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.6,
        gravity: 0.16 + Math.random() * 0.08,
        size: 6 + Math.random() * 8,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: shapes[Math.floor(Math.random() * shapes.length)],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.18,
        alpha: 1,
        decay: 0.011 + Math.random() * 0.009
      });
    }
    if (!animFrameId) tickParticles();
  }

  function drawHeart(c, x, y, size) {
    c.beginPath();
    const topCurveHeight = size * 0.3;
    c.moveTo(x, y + topCurveHeight);
    c.bezierCurveTo(x, y, x - size / 2, y, x - size / 2, y + topCurveHeight);
    c.bezierCurveTo(x - size / 2, y + (size + topCurveHeight) / 2, x, y + (size + topCurveHeight) / 1.4, x, y + size);
    c.bezierCurveTo(x, y + (size + topCurveHeight) / 1.4, x + size / 2, y + (size + topCurveHeight) / 2, x + size / 2, y + topCurveHeight);
    c.bezierCurveTo(x + size / 2, y, x, y, x, y + topCurveHeight);
    c.closePath();
    c.fill();
  }

  function tickParticles() {
    if (!ctx2d) return;
    ctx2d.clearRect(0, 0, window.innerWidth, window.innerHeight);

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.985;
      p.rot += p.vrot;
      p.alpha -= p.decay;

      if (p.alpha <= 0 || p.y > window.innerHeight + 40) {
        particles.splice(i, 1);
        continue;
      }

      ctx2d.save();
      ctx2d.globalAlpha = Math.max(0, p.alpha);
      ctx2d.translate(p.x, p.y);
      ctx2d.rotate(p.rot);
      ctx2d.fillStyle = p.color;

      if (p.shape === "heart") {
        drawHeart(ctx2d, 0, -p.size / 2, p.size * 1.15);
      } else if (p.shape === "ribbon") {
        ctx2d.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.5);
      } else {
        ctx2d.beginPath();
        ctx2d.arc(0, 0, p.size * 0.42, 0, Math.PI * 2);
        ctx2d.fill();
      }
      ctx2d.restore();
    }

    if (particles.length > 0) {
      animFrameId = requestAnimationFrame(tickParticles);
    } else {
      animFrameId = null;
      ctx2d.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  // ==================== STAGE TRANSITIONS ====================
  function updateDots(index) {
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === index);
      dot.classList.toggle("is-done", i < index);
    });
  }

  function goToStage(nextIndex) {
    if (isTransitioning || nextIndex === currentStage || nextIndex < 0 || nextIndex >= stages.length) {
      return;
    }
    isTransitioning = true;
    const prevEl = stages[currentStage];
    const nextEl = stages[nextIndex];

    prevEl.classList.remove("is-active");
    prevEl.classList.add("is-leaving");

    setTimeout(() => {
      prevEl.classList.remove("is-leaving");
      currentStage = nextIndex;
      updateDots(currentStage);
      nextEl.classList.add("is-active");

      if (currentStage === 3) {
        resetQuestionStage();
      }
      if (currentStage === 4) {
        launchFinaleCelebration();
      }

      isTransitioning = false;
    }, 240);
  }

  // ==================== STAGE 1: GIFT BOX INTERACTION ====================
  function openGiftBox() {
    if (isTransitioning || currentStage !== 0) return;
    if (giftTrigger.classList.contains("is-opening")) return;

    giftTrigger.classList.add("is-opening");
    playGiftOpenSound();

    const rect = giftTrigger.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 56, 1.05);

    setTimeout(() => {
      goToStage(1);
      setTimeout(() => {
        giftTrigger.classList.remove("is-opening");
        spawnBurst(window.innerWidth / 2, window.innerHeight * 0.34, 34, 0.9);
      }, 320);
    }, 460);
  }

  giftTrigger.addEventListener("click", openGiftBox);
  giftOpenBtn.addEventListener("click", openGiftBox);

  // ==================== STAGE 2 -> 3 & STAGE 3 -> 4 ====================
  cakeNextBtn.addEventListener("click", () => {
    playSoftPop();
    goToStage(2);
  });

  letterNextBtn.addEventListener("click", () => {
    playSoftPop();
    goToStage(3);
  });

  // ==================== STAGE 4: iPad-PROOF RUNAWAY + INVALID ANSWER TRICK ====================
  function resetQuestionStage() {
    noAttempts = 0;
    lastNoTriggerTime = 0;
    questionSticker.src = REACTION_STICKERS[0];
    invalidToast.classList.remove("is-visible", "is-popping");
    invalidToast.setAttribute("aria-hidden", "true");
    attemptHint.textContent = "";

    btnYes.style.transform = "scale(1)";
    btnNo.classList.remove("is-roaming", "is-gone", "is-shaking");
    btnNo.style.left = "";
    btnNo.style.top = "";
    btnNo.style.transform = "scale(1)";
    btnNo.disabled = false;
  }

  function showInvalidSpeech(message) {
    invalidToastText.textContent = message;
    invalidToast.setAttribute("aria-hidden", "false");
    invalidToast.classList.add("is-visible");
    invalidToast.classList.remove("is-popping");
    // Force reflow so shake animation replays cleanly on every tap
    void invalidToast.offsetWidth;
    invalidToast.classList.add("is-popping");

    if (toastHideTimer) clearTimeout(toastHideTimer);
    toastHideTimer = setTimeout(() => {
      // Keep the latest funny message visible until she picks Yes, just remove pop class
      invalidToast.classList.remove("is-popping");
    }, 400);
  }

  function moveNoButtonSafely() {
    const arenaRect = choiceArena.getBoundingClientRect();
    const noRectBefore = btnNo.getBoundingClientRect();
    const pad = 12;
    const btnW = noRectBefore.width || 124;
    const btnH = noRectBefore.height || 54;
    const maxX = Math.max(pad, arenaRect.width - btnW - pad);
    const maxY = Math.max(pad, arenaRect.height - btnH - pad);

    // Current position relative to arena
    const curX = noRectBefore.left - arenaRect.left;
    const curY = noRectBefore.top - arenaRect.top;

    // Lock current position FIRST when switching from flex -> absolute so btnYes re-centers BEFORE we measure yesRect!
    if (!btnNo.classList.contains("is-roaming")) {
      btnNo.style.left = `${Math.max(pad, Math.min(curX, maxX))}px`;
      btnNo.style.top = `${Math.max(pad, Math.min(curY, maxY))}px`;
      btnNo.classList.add("is-roaming");
      void btnNo.offsetWidth;
    }

    // Measure Yes button AFTER it has centered in the arena (with generous margin for growth!)
    const yesRect = btnYes.getBoundingClientRect();
    const yesRel = {
      left: yesRect.left - arenaRect.left - 24,
      right: yesRect.right - arenaRect.left + 24,
      top: yesRect.top - arenaRect.top - 18,
      bottom: yesRect.bottom - arenaRect.top + 18
    };

    // Deterministic alternating corner/edge anchors + jitter so every tap on iPad visibly leaps far away!
    const zones = [
      [pad, pad],
      [maxX, pad],
      [pad, maxY],
      [maxX, maxY],
      [pad + (maxX - pad) * 0.12, (pad + maxY) * 0.5],
      [pad + (maxX - pad) * 0.88, (pad + maxY) * 0.5]
    ];

    let bestX = pad;
    let bestY = pad;
    let bestScore = -1;

    // Evaluate corner anchors + random candidates to pick the farthest non-overlapping spot from current pos
    const candidates = zones.map(([zx, zy]) => [
      Math.max(pad, Math.min(maxX, zx + (Math.random() - 0.5) * 32)),
      Math.max(pad, Math.min(maxY, zy + (Math.random() - 0.5) * 24))
    ]);
    for (let i = 0; i < 36; i++) {
      candidates.push([
        pad + Math.random() * Math.max(1, maxX - pad),
        pad + Math.random() * Math.max(1, maxY - pad)
      ]);
    }

    for (let i = 0; i < candidates.length; i++) {
      const [cx, cy] = candidates[i];
      const overlapsYes =
        cx < yesRel.right &&
        cx + btnW > yesRel.left &&
        cy < yesRel.bottom &&
        cy + btnH > yesRel.top;

      if (overlapsYes) continue;

      const distFromCur = Math.hypot(cx - curX, cy - curY);
      if (distFromCur > bestScore) {
        bestScore = distFromCur;
        bestX = cx;
        bestY = cy;
      }
    }

    const shrinkScale = Math.max(0.72, 1 - noAttempts * 0.06);
    btnNo.style.left = `${Math.round(bestX)}px`;
    btnNo.style.top = `${Math.round(bestY)}px`;
    btnNo.style.transform = `scale(${shrinkScale.toFixed(2)})`;
  }

  function handleNoAttempt(ev) {
    if (ev) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    if (btnNo.classList.contains("is-gone")) return;

    // Prevent double firing on iPad touch (pointerdown + click)
    const now = Date.now();
    if (now - lastNoTriggerTime < 220) return;
    lastNoTriggerTime = now;

    noAttempts += 1;
    playBoingSound();

    // Update Dudu's adorable pleading/crying reaction sticker
    const stickerIdx = Math.min(noAttempts, REACTION_STICKERS.length - 1);
    const nextStickerSrc = REACTION_STICKERS[stickerIdx];
    if (!questionSticker.src.endsWith(nextStickerSrc.replace("./", ""))) {
      questionSticker.src = nextStickerSrc;
    }
    questionSticker.classList.remove("is-sad-bounce");
    void questionSticker.offsetWidth;
    questionSticker.classList.add("is-sad-bounce");

    // Gently grow Yes button so it becomes irresistibly inviting
    const yesScale = Math.min(1.26, 1 + noAttempts * 0.055);
    btnYes.style.transform = `scale(${yesScale.toFixed(3)})`;

    const messages = (cfg.question && cfg.question.invalidMessages) || [
      "Đáp án không hợp lệ! 😤"
    ];

    if (noAttempts <= messages.length) {
      showInvalidSpeech(messages[noAttempts - 1]);
      btnNo.classList.remove("is-shaking");
      void btnNo.offsetWidth;
      btnNo.classList.add("is-shaking");
      moveNoButtonSafely();
      attemptHint.textContent = `Số lần cố bấm No không thành công: ${noAttempts} 😅`;
    } else {
      // After 5 attempts, No button playfully pops out of existence!
      const rect = btnNo.getBoundingClientRect();
      spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 20, 0.65);
      btnNo.classList.add("is-gone");
      btnNo.disabled = true;
      const goneMsg =
        (cfg.question && cfg.question.finalNoGoneMessage) ||
        "Hệ thống đã xóa đáp án No rồi nha 😌 Chỉ còn mỗi Yes thôi!";
      showInvalidSpeech(goneMsg);
      attemptHint.textContent = "Hết đường chọn No rồi nha, bấm Yes thôiii 💖";
    }
  }

  // Works seamlessly on iPad touch (pointerdown/touchstart) AND desktop click!
  btnNo.addEventListener("pointerdown", (e) => {
    handleNoAttempt(e);
  });

  // Fallback click handler (e.g. keyboard Enter/Space accessibility)
  btnNo.addEventListener("click", (e) => {
    handleNoAttempt(e);
  });

  // On desktop mouse only (NOT touch!), after 1st attempt, hovering near No makes it cheekily dodge too!
  btnNo.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse" && noAttempts >= 1 && !btnNo.classList.contains("is-gone")) {
      handleNoAttempt(e);
    }
  });

  // Keep roaming No button neatly inside arena if the iPad is rotated between portrait & landscape
  window.addEventListener("resize", () => {
    if (currentStage === 3 && btnNo.classList.contains("is-roaming") && !btnNo.classList.contains("is-gone")) {
      moveNoButtonSafely();
    }
  });

  // ==================== YES -> STAGE 5 FINALE ====================
  btnYes.addEventListener("click", () => {
    playCelebrateSound();
    const rect = btnYes.getBoundingClientRect();
    spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 65, 1.15);
    goToStage(4);
  });

  function launchFinaleCelebration() {
    setTimeout(() => {
      spawnBurst(window.innerWidth * 0.28, window.innerHeight * 0.34, 40, 1.0);
    }, 180);
    setTimeout(() => {
      spawnBurst(window.innerWidth * 0.72, window.innerHeight * 0.34, 40, 1.0);
    }, 420);
    setTimeout(() => {
      spawnBurst(window.innerWidth * 0.5, window.innerHeight * 0.26, 48, 1.1);
    }, 760);
  }

  // ==================== REPLAY ====================
  replayBtn.addEventListener("click", () => {
    playSoftPop();
    goToStage(0);
  });

  // ==================== INIT ====================
  hydrateContent();
  preloadAssets();
  initAmbientDecor();
  updateDots(0);
})();
