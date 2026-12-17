// ============================================================================
// LIAMVSCAN THEME SWITCHER v3.1 — dua tema saja: olympus | tartarus
// Olympus = gold + putih, Tartarus = ungu gelap. Pilihan tersimpan di
// localStorage (key lama tetap dipakai) dan dipakai index.html + promo.html.
// Nilai lama dimigrasikan aman: dark/light/olympus -> olympus,
// accent/asgard/tartarus -> tartarus.
// ============================================================================

const LiamTheme = {
  STORAGE_KEY: 'liamvscan_theme',
  PRESETS: {
    olympus: { label: 'Olympus', themeColor: '#f7f0dd' },
    tartarus: { label: 'Tartarus', themeColor: '#0d0a26' }
  },
  LEGACY: {
    dark: 'olympus', light: 'olympus', olympus: 'olympus',
    accent: 'tartarus', asgard: 'tartarus', tartarus: 'tartarus'
  },

  normalize(name) {
    return this.LEGACY[name] || 'olympus';
  },

  current() {
    return this.normalize(document.documentElement.dataset.theme);
  },

  // Palet model 3D/gambar mengikuti tema aktif.
  kingdom() {
    return this.current();
  },

  apply(name, persist = true) {
    const theme = this.normalize(name);
    document.documentElement.dataset.theme = theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', this.PRESETS[theme].themeColor);

    // Pemilih tema = tombol ikon saja (matahari Olympus / bulan Tartarus),
    // tanpa teks. Ikon menunjukkan tema yang sedang aktif.
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      const next = theme === 'olympus' ? 'tartarus' : 'olympus';
      btn.innerHTML = window.LiamIcons ? LiamIcons.icon(theme === 'olympus' ? 'sun' : 'moon') : '';
      btn.setAttribute('aria-label',
        'Tema aktif ' + this.PRESETS[theme].label + '. Ketuk untuk ganti ke ' + this.PRESETS[next].label);
      btn.setAttribute('title', 'Tema ' + this.PRESETS[theme].label);
      btn.dataset.themeActive = theme;
    });
    // Gambar fallback/banner mengikuti tema aktif.
    document.querySelectorAll('.imgOlympus').forEach((im) => {
      im.classList.toggle('on', theme === 'olympus');
    });
    document.querySelectorAll('.imgTartarus').forEach((im) => {
      im.classList.toggle('on', theme === 'tartarus');
    });

    if (persist) {
      try {
        localStorage.setItem(this.STORAGE_KEY, theme);
      } catch (e) {
        // Penyimpanan penuh/diblokir: tema tetap berlaku untuk sesi ini.
      }
    }
    window.dispatchEvent(new CustomEvent('liamthemechange', { detail: { theme } }));
    return theme;
  },

  set(name) {
    return this.apply(name, true);
  },

  toggle() {
    return this.apply(this.current() === 'olympus' ? 'tartarus' : 'olympus', true);
  },

  init() {
    let saved = null;
    try {
      saved = localStorage.getItem(this.STORAGE_KEY);
    } catch (e) {
      saved = null;
    }
    // Tulis balik hasil migrasi agar nilai lama tidak tertinggal.
    this.apply(saved || this.current(), !!saved && saved !== this.normalize(saved));
  }
};

window.LiamTheme = LiamTheme;
LiamTheme.init();
