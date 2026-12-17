// ============================================================================
// LIAMVSCAN THEME SWITCHER — preset: dark | light | accent (belum dikunci)
// Pilihan tersimpan di localStorage dan dipakai index.html + promo.html.
// ============================================================================

const LiamTheme = {
  STORAGE_KEY: 'liamvscan_theme',
  PRESETS: {
    dark: { label: 'Dark', themeColor: '#020806' },
    light: { label: 'Light', themeColor: '#edf3f0' },
    accent: { label: 'Accent', themeColor: '#0a0918' }
  },

  current() {
    const active = document.documentElement.dataset.theme;
    return this.PRESETS[active] ? active : 'dark';
  },

  apply(name, persist = true) {
    const theme = this.PRESETS[name] ? name : 'dark';
    document.documentElement.dataset.theme = theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', this.PRESETS[theme].themeColor);

    document.querySelectorAll('[data-theme-select]').forEach((select) => {
      select.value = theme;
    });

    if (persist) {
      try {
        localStorage.setItem(this.STORAGE_KEY, theme);
      } catch (e) {
        // Penyimpanan penuh/diblokir: tema tetap berlaku untuk sesi ini.
      }
    }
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
    this.apply(saved || this.current(), false);
  }
};

window.LiamTheme = LiamTheme;
LiamTheme.init();
