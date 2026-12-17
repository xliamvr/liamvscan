// ============================================================================
// LIAMVSCAN OPTICAL SCANNER & AUDIO ENGINE (com.xliamvr.scan)
// ============================================================================

const LiamScanner = {
  instance: null,
  isRunning: false,
  isStarting: false,
  isContinuous: true,
  torchOn: false,
  lastCode: '',
  lastTime: 0,
  audioCtx: null,
  onStopped: null,

  ensureAudio() {
    try {
      if (!this.audioCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      return this.audioCtx;
    } catch (e) {
      return null;
    }
  },

  beep(success = true) {
    try {
      const ctx = this.ensureAudio();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = success ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(success ? 1350 : 300, ctx.currentTime);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (success ? 0.11 : 0.25));

      if (navigator.vibrate) {
        navigator.vibrate(success ? 70 : [90, 50, 90]);
      }
    } catch (e) {
      // Audio/vibrasi hanya umpan balik; kegagalannya tidak boleh menghentikan scan.
    }
  },

  triggerGreenFlash() {
    const el = document.getElementById('scanFlashOverlay');
    if (!el) return;
    el.classList.add('active');
    setTimeout(() => el.classList.remove('active'), 160);
  },

  async start(onDetected, onStopped) {
    if (this.isRunning || this.isStarting) return;
    if (typeof Html5Qrcode === 'undefined') {
      throw new Error('Library scanner (html5-qrcode) belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
    }
    this.isStarting = true;
    this.onStopped = typeof onStopped === 'function' ? onStopped : null;
    this.ensureAudio();

    try {
      if (!this.instance) this.instance = new Html5Qrcode('reader');
      await this.instance.start(
        { facingMode: 'environment' },
        {
          fps: 18,
          qrbox: (viewW, viewH) => ({
            width: Math.min(Math.floor(viewW * 0.85), 320),
            height: Math.min(Math.floor(viewH * 0.45), 115)
          })
        },
        (decodedText) => {
          const code = String(decodedText).trim();
          const now = Date.now();
          const cooldown = (window.LiamDB && LiamDB.config.cooldownMs) || 1400;
          if (code === this.lastCode && now - this.lastTime < cooldown) return;
          this.lastCode = code;
          this.lastTime = now;
          onDetected(code);

          if (!this.isContinuous) {
            this.stop().catch(() => {});
          }
        },
        () => {}
      );
      this.isRunning = true;
    } catch (e) {
      this.isRunning = false;
      this.torchOn = false;
      throw e;
    } finally {
      this.isStarting = false;
    }
  },

  async stop() {
    const wasRunning = this.isRunning;
    this.isRunning = false;
    this.torchOn = false;
    try {
      if (this.instance && wasRunning) {
        await this.instance.stop();
      }
      if (this.instance) {
        try { this.instance.clear(); } catch (e) { /* elemen sudah kosong */ }
      }
    } finally {
      if (wasRunning && this.onStopped) this.onStopped();
    }
  },

  async toggleTorch() {
    if (!this.instance || !this.isRunning) return false;
    const next = !this.torchOn;
    try {
      await this.instance.applyVideoConstraints({
        advanced: [{ torch: next }]
      });
      this.torchOn = next;
      return this.torchOn;
    } catch (e) {
      this.torchOn = false;
      alert('Senter tidak didukung di browser/kamera perangkat ini.');
      return false;
    }
  }
};
