const DB_KEYS = {
  MASTER: 'liamvscan_master_v11',
  KAMUS: 'liamvscan_kamus_v11',
  LOCATIONS: 'liamvscan_locations_v11',
  ACTIVE_LOC: 'liamvscan_active_loc_v11',
  CONFIG: 'liamvscan_config_v11'
};

// Tanggal lokal (bukan UTC) agar sesi dini hari WIB tidak tercatat kemarin.
function liamTodayLocal() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function liamSafeParse(raw, fallback) {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch (e) {
    console.warn('Data tersimpan rusak dan diabaikan:', e);
    return fallback;
  }
}

const LiamDB = {
  config: {
    storeCode: 'SSFE',
    operator: 'Liam',
    cooldownMs: 1400
  },

  articles: {},
  kamus: {},
  locations: {},
  activeLocationId: null,

  init() {
    let saved = {};
    try {
      saved = {
        config: localStorage.getItem(DB_KEYS.CONFIG),
        master: localStorage.getItem(DB_KEYS.MASTER),
        kamus: localStorage.getItem(DB_KEYS.KAMUS),
        locations: localStorage.getItem(DB_KEYS.LOCATIONS),
        activeLoc: localStorage.getItem(DB_KEYS.ACTIVE_LOC)
      };
    } catch (e) {
      console.warn('localStorage tidak bisa dibaca:', e);
    }

    this.config = { ...this.config, ...liamSafeParse(saved.config, {}) };
    this.articles = liamSafeParse(saved.master, {});
    this.kamus = liamSafeParse(saved.kamus, {});
    this.locations = liamSafeParse(saved.locations, {});
    this.normalize();
    if (saved.activeLoc && this.locations[saved.activeLoc]) {
      this.activeLocationId = saved.activeLoc;
    }
  },

  // Rapikan data lama/impor agar field yang hilang tidak membuat UI crash.
  normalize() {
    Object.entries(this.articles).forEach(([code, a]) => {
      if (!a || typeof a !== 'object') { delete this.articles[code]; return; }
      a.kodeArtikel = String(a.kodeArtikel || code).toUpperCase();
      a.namaArtikel = String(a.namaArtikel || a.kodeArtikel);
      a.brand = String(a.brand || '');
      a.subCategory = String(a.subCategory || '');
      a.harga = Number(a.harga) || 0;
      a.systemQty = Number(a.systemQty) || 0;
    });
    Object.entries(this.kamus).forEach(([bc, k]) => {
      if (!k || typeof k !== 'object' || !k.kodeArtikel) { delete this.kamus[bc]; return; }
      k.barcode = String(k.barcode || bc);
      k.kodeArtikel = String(k.kodeArtikel).toUpperCase();
      k.tipe = String(k.tipe || 'Barcode');
    });
    Object.entries(this.locations).forEach(([id, loc]) => {
      if (!loc || typeof loc !== 'object') { delete this.locations[id]; return; }
      loc.id = String(loc.id || id);
      loc.noLokasi = String(loc.noLokasi || 'RAK-01');
      loc.pemeriksa = String(loc.pemeriksa || this.config.operator || 'Liam');
      loc.noDocument = String(loc.noDocument || '-');
      loc.tanggal = String(loc.tanggal || liamTodayLocal());
      if (!loc.scans || typeof loc.scans !== 'object') loc.scans = {};
      Object.entries(loc.scans).forEach(([code, qty]) => {
        const clean = Math.max(0, parseInt(qty, 10) || 0);
        if (clean === 0) delete loc.scans[code]; else loc.scans[code] = clean;
      });
    });
    this.config.storeCode = String(this.config.storeCode || 'SSFE');
    this.config.operator = String(this.config.operator || 'Liam');
    this.config.cooldownMs = Number(this.config.cooldownMs) || 1400;
  },

  saveAll() {
    try {
      localStorage.setItem(DB_KEYS.CONFIG, JSON.stringify(this.config));
      localStorage.setItem(DB_KEYS.MASTER, JSON.stringify(this.articles));
      localStorage.setItem(DB_KEYS.KAMUS, JSON.stringify(this.kamus));
      localStorage.setItem(DB_KEYS.LOCATIONS, JSON.stringify(this.locations));
      if (this.activeLocationId) {
        localStorage.setItem(DB_KEYS.ACTIVE_LOC, this.activeLocationId);
      } else {
        localStorage.removeItem(DB_KEYS.ACTIVE_LOC);
      }
      return true;
    } catch (e) {
      console.error('Gagal menyimpan ke localStorage:', e);
      if (!this._saveWarned) {
        this._saveWarned = true;
        alert('Penyimpanan HP penuh/diblokir, data terbaru mungkin tidak tersimpan. Export CSV/Excel sekarang sebagai cadangan.');
      }
      return false;
    }
  },

  createLocation({ noLokasi, pemeriksa, noDocument, tanggal }) {
    const id = 'LOC_' + Date.now();
    this.locations[id] = {
      id,
      noLokasi: String(noLokasi || 'RAK-01').trim().toUpperCase(),
      pemeriksa: String(pemeriksa || this.config.operator || 'Liam').trim(),
      noDocument: String(noDocument || '-').trim().toUpperCase(),
      tanggal: tanggal || liamTodayLocal(),
      scans: {},
      updatedAt: new Date().toISOString()
    };
    this.activeLocationId = id;
    this.saveAll();
    return this.locations[id];
  },

  setActiveLocation(locId) {
    if (this.locations[locId]) {
      this.activeLocationId = locId;
      this.saveAll();
      return this.locations[locId];
    }
    return null;
  },

  getActiveLocation() {
    if (!this.activeLocationId) return null;
    return this.locations[this.activeLocationId] || null;
  },

  deleteLocation(locId) {
    delete this.locations[locId];
    if (this.activeLocationId === locId) {
      const remaining = Object.keys(this.locations);
      this.activeLocationId = remaining.length ? remaining[0] : null;
    }
    this.saveAll();
  },

  getScannedQty(kodeArtikel) {
    const loc = this.getActiveLocation();
    if (!loc) return 0;
    return loc.scans[kodeArtikel] || 0;
  },

  setScannedQty(kodeArtikel, newQty) {
    const loc = this.getActiveLocation();
    if (!loc) return 0;
    const cleanQty = Math.max(0, parseInt(newQty, 10) || 0);
    if (cleanQty === 0) {
      delete loc.scans[kodeArtikel];
    } else {
      loc.scans[kodeArtikel] = cleanQty;
    }
    loc.updatedAt = new Date().toISOString();
    this.saveAll();
    return cleanQty;
  },

  incrementScan(kodeArtikel, delta = 1) {
    const current = this.getScannedQty(kodeArtikel);
    return this.setScannedQty(kodeArtikel, current + delta);
  },

  getCombinedScansMap() {
    const combined = {};
    Object.values(this.locations).forEach((loc) => {
      Object.entries(loc.scans || {}).forEach(([artCode, qty]) => {
        combined[artCode] = (combined[artCode] || 0) + qty;
      });
    });
    return combined;
  },

  findArticleByBarcode(rawBarcode) {
    const bc = String(rawBarcode).trim();
    const mapping = this.kamus[bc];
    if (mapping && this.articles[mapping.kodeArtikel]) {
      return this.articles[mapping.kodeArtikel];
    }
    const upper = bc.toUpperCase();
    const ciMapping = this.kamus[upper] || this.kamus[bc.toLowerCase()];
    if (ciMapping && this.articles[ciMapping.kodeArtikel]) {
      return this.articles[ciMapping.kodeArtikel];
    }
    if (this.articles[upper]) {
      return this.articles[upper];
    }
    return null;
  },

  pairBarcode(barcode, kodeArtikel, namaArtikel = '', tipe = 'Barcode Tambahan') {
    const bc = String(barcode).trim();
    const code = String(kodeArtikel).trim().toUpperCase();
    if (!bc || !code) return null;

    if (!this.articles[code]) {
      this.articles[code] = {
        kodeArtikel: code,
        namaArtikel: String(namaArtikel || '').trim() || code,
        brand: code.slice(0, 3),
        subCategory: 'BARU',
        harga: 0,
        systemQty: 0
      };
    }

    this.kamus[bc] = {
      barcode: bc,
      kodeArtikel: code,
      tipe: tipe,
      updatedAt: new Date().toISOString()
    };

    this.saveAll();
    return this.articles[code];
  },

  getSiblingSizes(kodeArtikel) {
    const prefix = kodeArtikel.slice(0, 12);
    const combined = this.getCombinedScansMap();
    return Object.values(this.articles)
      .filter((a) => a.kodeArtikel.startsWith(prefix))
      .map((a) => ({
        ...a,
        activeScanQty: this.getScannedQty(a.kodeArtikel),
        totalAllLocQty: combined[a.kodeArtikel] || 0
      }))
      .sort((a, b) => a.kodeArtikel.localeCompare(b.kodeArtikel));
  },

  getBarcodesForArticle(kodeArtikel) {
    return Object.values(this.kamus)
      .filter((k) => k.kodeArtikel === kodeArtikel)
      .map((k) => k.barcode);
  },

  resetActiveLocationScans() {
    const loc = this.getActiveLocation();
    if (loc) {
      loc.scans = {};
      loc.updatedAt = new Date().toISOString();
      this.saveAll();
    }
  },

  resetAll() {
    this.articles = {};
    this.kamus = {};
    this.locations = {};
    this.activeLocationId = null;
    this.saveAll();
  }
};
