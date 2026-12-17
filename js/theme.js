// ============================================================================
// LIAMVSCAN THEME SWITCHER v3 — olympus | asgard | light
// Pilihan tersimpan di localStorage (key lama tetap dipakai) dan dipakai
// index.html + promo.html. Nilai lama dark/accent dimigrasikan aman:
// dark -> olympus, accent -> asgard, light tetap light.
// ============================================================================

const LiamTheme = {
  STORAGE_KEY: 'liamvscan_theme',
  PRESETS: {
    olympus: { label: 'Olympus', kingdom: 'Kerajaan Olympus', themeColor: '#071a21' },
    asgard: { label: 'Asgard', kingdom: 'Kerajaan Asgard', themeColor: '#0d0a26' },
    light: { label: 'Terang', kingdom: 'Kerajaan Olympus', themeColor: '#e8f2ef' }
  },
  LEGACY: { dark: 'olympus', accent: 'asgard' },

  normalize(name) {
    if (this.PRESETS[name]) return name;
    if (this.LEGACY[name]) return this.LEGACY[name];
    return 'olympus';
  },

  current() {
    return this.normalize(document.documentElement.dataset.theme);
  },

  // Kerajaan yang ditampilkan model 3D/gambar: tema terang memakai Olympus.
  kingdom() {
    return this.current() === 'asgard' ? 'asgard' : 'olympus';
  },

  apply(name, persist = true) {
    const theme = this.normalize(name);
    document.documentElement.dataset.theme = theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', this.PRESETS[theme].themeColor);

    document.querySelectorAll('[data-theme-select]').forEach((select) => {
      select.value = theme;
    });
    document.querySelectorAll('[data-kingdom-btn]').forEach((btn) => {
      const on = btn.dataset.kingdomBtn === theme;
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('.kingdomTitle').forEach((el) => {
      el.textContent = this.PRESETS[theme].kingdom;
    });
    document.querySelectorAll('.kingdomName').forEach((el) => {
      el.textContent = this.PRESETS[theme].label + ' ›';
    });
    // Gambar kerajaan (banner Profil / fallback 3D) mengikuti kerajaan aktif.
    document.querySelectorAll('.imgOlympus').forEach((im) => {
      im.classList.toggle('on', this.kingdom() === 'olympus');
    });
    document.querySelectorAll('.imgAsgard').forEach((im) => {
      im.classList.toggle('on', this.kingdom() === 'asgard');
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
