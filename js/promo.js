// ========================================================================
// PROCEDURAL WEB AUDIO API SOUND ENGINE (ZERO EXTERNAL FILES)
// ========================================================================
const SoundFX = {
  ctx: null,
  muted: false,

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  playBootSwell() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Deep Sub-Bass Drop
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.75);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.88);

    // High Emerald Shimmer
    this.playSuccessChord();
  },

  playWhoosh() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.35;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.18);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.34);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  },

  playScannerBeep() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    // Authentic Dual-Tone Retail PDT Beep
    [2150, 2720].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);

      gain.gain.setValueAtTime(0.001, now + idx * 0.065);
      gain.gain.linearRampToValueAtTime(0.22, now + idx * 0.065 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.075);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.08);
    });
  },

  playChime() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  },

  playSuccessChord() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Emerald Major-9th Arpeggio (C5, E5, G5, B5, D6)
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const start = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.13, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.58);
    });
  }
};

// ========================================================================
// MOTION CHOREOGRAPHY & AUTO-REEL DIRECTOR
// ========================================================================
const MotionShow = {
  pcsCount: 0,
  reelTimers: [],
  isReelPlaying: false,

  startExperience() {
    SoundFX.unlock();
    SoundFX.playBootSwell();
    document.getElementById('bootGate').classList.add('hidden');
    this.setupObservers();
    this.setup3DTilt();
    this.setupRipples();

    // Trigger initial counter roll
    setTimeout(() => this.animateCounterTo(142), 550);
  },

  toggleMute() {
    SoundFX.unlock();
    SoundFX.muted = !SoundFX.muted;
    const btn = document.getElementById('btnMute');
    btn.textContent = SoundFX.muted ? '🔇 Mute' : '🔊 SFX';
    if (!SoundFX.muted) SoundFX.playChime();
  },

  setupObservers() {
    const scenes = document.querySelectorAll('.scene');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !entry.target.classList.contains('in-view')) {
            entry.target.classList.add('in-view');
            SoundFX.playWhoosh();

            if (entry.target.id === 'scene-4') {
              setTimeout(() => {
                const arc = document.getElementById('promoDonutArc');
                const pct = document.getElementById('promoDonutPct');
                if (arc) arc.style.strokeDasharray = '241 251.2';
                if (pct) pct.textContent = '96%';
                SoundFX.playSuccessChord();
              }, 250);
            }
          }
        });
      },
      { threshold: 0.18 }
    );
    scenes.forEach((s) => io.observe(s));
  },

  setup3DTilt() {
    const card = document.getElementById('heroCard3D');
    if (!card) return;
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `rotateY(${x * 26 - 6}deg) rotateX(${-y * 24 + 4}deg) scale(1.03)`;
    });
    const reset = () => {
      card.style.transform = 'rotateY(-10deg) rotateX(6deg) rotateZ(-2deg)';
    };
    card.addEventListener('pointerleave', reset);
    card.addEventListener('pointerup', reset);
  },

  setupRipples() {
    document.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.cta-btn, .hud-pill, .feat-box, .scanner-demo-box');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const size = Math.max(r.width, r.height);
      const span = document.createElement('span');
      span.className = 'ripple';
      span.style.width = span.style.height = `${size}px`;
      span.style.left = `${e.clientX - r.left - size / 2}px`;
      span.style.top = `${e.clientY - r.top - size / 2}px`;
      el.appendChild(span);
      setTimeout(() => span.remove(), 560);
    });
  },

  triggerCardPulse() {
    SoundFX.unlock();
    SoundFX.playChime();
    const card = document.getElementById('heroCard3D');
    card.style.transform = 'rotateY(8deg) rotateX(-4deg) scale(1.04)';
    setTimeout(() => {
      card.style.transform = 'rotateY(-10deg) rotateX(6deg) rotateZ(-2deg)';
    }, 280);
  },

  simulateScanHit() {
    SoundFX.unlock();
    SoundFX.playScannerBeep();

    const flash = document.getElementById('demoFlash');
    flash.classList.add('bang');
    setTimeout(() => flash.classList.remove('bang'), 180);

    const sampleCodes = [
      'SKESBP2865BK005040 (+1)',
      'LOTRU260302B005040 (+1)',
      'SKE149710BBK005038 (+1)',
      'ADIID2481WHT005041 (+1)'
    ];
    const pick = sampleCodes[Math.floor(Math.random() * sampleCodes.length)];
    document.getElementById('demoScanReadout').textContent = 'LOCKED: ' + pick;

    this.animateCounterTo(this.pcsCount + 1);
  },

  animateCounterTo(target) {
    const start = this.pcsCount;
    this.pcsCount = target;
    const el = document.getElementById('demoPcsCounter');
    const t0 = performance.now();
    const dur = 450;
    const step = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const ease = 1 - Math.pow(1 - p, 3);
      el.textContent = `${Math.round(start + (target - start) * ease)} Pcs`;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },

  // Automated 15-second IG Reel Director
  toggleAutoReel() {
    SoundFX.unlock();
    const btn = document.getElementById('btnAutoReel');
    if (this.isReelPlaying) {
      this.stopAutoReel();
      return;
    }

    this.isReelPlaying = true;
    btn.textContent = '⏹ Stop Reel';
    btn.classList.add('active-reel');

    // Reset scenes for fresh recording
    window.scrollTo({ top: 0, behavior: 'smooth' });
    this.pcsCount = 0;
    document.getElementById('demoPcsCounter').textContent = '0 Pcs';
    document.getElementById('promoDonutArc').style.strokeDasharray = '0 251.2';
    document.getElementById('promoDonutPct').textContent = '0%';

    const timeline = [
      { t: 600, fn: () => this.triggerCardPulse() },
      { t: 2600, fn: () => document.getElementById('scene-2').scrollIntoView({ behavior: 'smooth', block: 'center' }) },
      { t: 3600, fn: () => this.simulateScanHit() },
      { t: 4400, fn: () => this.simulateScanHit() },
      { t: 5200, fn: () => { this.simulateScanHit(); this.animateCounterTo(148); } },
      { t: 7400, fn: () => document.getElementById('scene-3').scrollIntoView({ behavior: 'smooth', block: 'center' }) },
      { t: 10200, fn: () => document.getElementById('scene-4').scrollIntoView({ behavior: 'smooth', block: 'center' }) },
      { t: 13800, fn: () => this.stopAutoReel() }
    ];

    this.reelTimers = timeline.map((step) => setTimeout(step.fn, step.t));
  },

  stopAutoReel() {
    this.isReelPlaying = false;
    const btn = document.getElementById('btnAutoReel');
    if (btn) {
      btn.textContent = '🎬 Auto-Play Reel';
      btn.classList.remove('active-reel');
    }
    if (this.reelTimers) this.reelTimers.forEach((id) => clearTimeout(id));
  }
};
