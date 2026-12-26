// ============================================================================
// LIAMVSCAN — Menu LOKASI: denah toko skematik + cari artikel.
// Denah dibangun dari daftar lokasi/sesi yang sudah ada (LiamDB.locations);
// artikel ditandai titik merah di lokasi tempat ia terhitung (data scan
// nyata) atau di "lokasi asal" yang ditetapkan pengguna. Penetapan lokasi
// asal disimpan di key localStorage TERPISAH agar format data lama utuh.
// ============================================================================

const LIAM_HOME_LOC_KEY = 'liamvscan_home_loc_v1';
const LIAM_RACK_MAP_KEY = 'liamvscan_rack_map_v1';

const LiamLokasi = {
  selectedArticle: null,   // kodeArtikel yang sedang ditandai di denah
  selectedLocId: null,     // blok denah yang sedang dibuka detailnya
  _searchTimer: null,
  _homeLoc: null,          // cache { kodeArtikel: locId }

  // ---------- lokasi asal (data baru, key terpisah) ----------
  homeLocMap() {
    if (this._homeLoc) return this._homeLoc;
    let map = {};
    try {
      const parsed = JSON.parse(localStorage.getItem(LIAM_HOME_LOC_KEY) || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) map = parsed;
    } catch (e) {
      console.warn('Data lokasi asal rusak dan diabaikan:', e);
    }
    // Buang penetapan yang menunjuk lokasi yang sudah tidak ada.
    Object.keys(map).forEach((code) => {
      if (!LiamDB.locations[map[code]]) delete map[code];
    });
    this._homeLoc = map;
    return map;
  },

  setHomeLoc(kodeArtikel, locId) {
    const map = this.homeLocMap();
    if (locId && LiamDB.locations[locId]) map[kodeArtikel] = locId;
    else delete map[kodeArtikel];
    try {
      localStorage.setItem(LIAM_HOME_LOC_KEY, JSON.stringify(map));
    } catch (e) {
      console.error('Gagal menyimpan lokasi asal:', e);
      alert('Penyimpanan HP penuh/diblokir, lokasi asal mungkin tidak tersimpan.');
    }
  },

  applyHomeLoc() {
    if (!this.selectedArticle) return;
    const sel = document.getElementById('homeLocSelect');
    if (!sel) return;
    this.setHomeLoc(this.selectedArticle, sel.value || null);
    this.render();
  },

  // ---------- struktur denah arsitek (posisi menyusul dari Liam) ----------
  // Kunci = nama rak (mis. FLOOR-SKE-01). x/y/w/h masih null sampai map
  // arsitek dikirim; jangan mengarang layout fisik dari data ini.
  rackMap() {
    let map = {};
    try {
      const parsed = JSON.parse(localStorage.getItem(LIAM_RACK_MAP_KEY) || '{}');
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) map = parsed;
    } catch (e) { console.warn('Data denah rak rusak dan diabaikan:', e); }
    let changed = false;
    Object.values(LiamDB.locations).forEach((loc) => {
      const name = String(loc.noLokasi || '').trim().toUpperCase();
      if (!name) return;
      if (!map[name]) {
        const zone = /^(FLOOR|DISPLAY)-/.test(name) ? 'FLOOR'
          : /^(STORAGE|GUDANG)-/.test(name) ? 'STORAGE' : 'FLOOR';
        map[name] = { name, zone, x: null, y: null, w: null, h: null };
        changed = true;
      }
    });
    if (changed) {
      try { localStorage.setItem(LIAM_RACK_MAP_KEY, JSON.stringify(map)); } catch (e) {}
    }
    return map;
  },

  // ---------- data turunan ----------
  sortedLocations() {
    this.rackMap();
    return Object.values(LiamDB.locations)
      .sort((a, b) => String(a.noLokasi).localeCompare(String(b.noLokasi), 'id', { numeric: true }));
  },

  locSummary(loc) {
    const entries = Object.entries(loc.scans || {});
    return {
      artikel: entries.length,
      pcs: entries.reduce((s, [, q]) => s + q, 0)
    };
  },

  // Lokasi tempat artikel terhitung (qty > 0) dari data scan nyata.
  countedIn(kodeArtikel) {
    return this.sortedLocations()
      .filter((loc) => (loc.scans || {})[kodeArtikel] > 0)
      .map((loc) => ({ loc, qty: loc.scans[kodeArtikel] }));
  },

  // Semua blok yang harus ditandai titik merah untuk artikel terpilih.
  markedLocIds(kodeArtikel) {
    const ids = new Set(this.countedIn(kodeArtikel).map((x) => x.loc.id));
    const home = this.homeLocMap()[kodeArtikel];
    if (home && LiamDB.locations[home]) ids.add(home);
    return ids;
  },

  barcodesOf(kodeArtikel) {
    return Object.values(LiamDB.kamus)
      .filter((k) => k.kodeArtikel === kodeArtikel)
      .map((k) => k.barcode);
  },

  // ---------- pencarian artikel ----------
  onSearchInput() {
    clearTimeout(this._searchTimer);
    this._searchTimer = setTimeout(() => this.renderSearchResults(), 160);
  },

  searchArticles(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q) return [];
    // Indeks barcode -> kode artikel untuk pencarian lewat kamus.
    const byBarcode = {};
    Object.values(LiamDB.kamus).forEach((k) => {
      byBarcode[String(k.barcode).toLowerCase()] = k.kodeArtikel;
    });
    const exactCode = byBarcode[q] || (LiamDB.articles[q.toUpperCase()] ? q.toUpperCase() : null);
    const barcodeMatchCodes = new Set(
      Object.keys(byBarcode).filter((bc) => bc.includes(q)).map((bc) => byBarcode[bc])
    );
    const results = [];
    for (const a of Object.values(LiamDB.articles)) {
      const code = a.kodeArtikel.toLowerCase();
      const name = a.namaArtikel.toLowerCase();
      let score = -1;
      if (exactCode && a.kodeArtikel === exactCode) score = 0;
      else if (code === q) score = 1;
      else if (code.startsWith(q)) score = 2;
      else if (name.startsWith(q)) score = 3;
      else if (code.includes(q) || name.includes(q)) score = 4;
      else if (barcodeMatchCodes.has(a.kodeArtikel)) score = 5;
      if (score >= 0) results.push({ a, score });
      if (results.length >= 400) break;
    }
    return results
      .sort((x, y) => x.score - y.score || x.a.namaArtikel.localeCompare(y.a.namaArtikel))
      .slice(0, 30)
      .map((x) => x.a);
  },

  renderSearchResults() {
    const box = document.getElementById('locSearchResults');
    const input = document.getElementById('locSearchInput');
    if (!box || !input) return;
    const q = input.value.trim();
    if (!q) { box.innerHTML = ''; return; }
    const results = this.searchArticles(q);
    if (!results.length) {
      box.innerHTML = `<p class="loc-empty-note">Tidak ada artikel yang cocok dengan “${liamEscapeHtml(q)}”. Coba potongan nama, kode artikel, atau nomor barcode.</p>`;
      return;
    }
    box.innerHTML = results.map((a) => {
      const counted = this.countedIn(a.kodeArtikel);
      const home = this.homeLocMap()[a.kodeArtikel];
      let where;
      if (counted.length) {
        where = counted.map((x) => `${liamEscapeHtml(x.loc.noLokasi)} · ${x.qty} pcs`).join(' &nbsp;|&nbsp; ');
      } else if (home && LiamDB.locations[home]) {
        where = `Lokasi asal: ${liamEscapeHtml(LiamDB.locations[home].noLokasi)}`;
      } else {
        where = 'Belum terhitung di lokasi mana pun';
      }
      const bcs = this.barcodesOf(a.kodeArtikel);
      return `<button class="loc-result${this.selectedArticle === a.kodeArtikel ? ' on' : ''}" onclick="LiamLokasi.selectArticle(${liamJsArg(a.kodeArtikel)})">
        <span class="loc-result-main">
          <b>${liamEscapeHtml(a.namaArtikel)}</b>
          <small>${liamEscapeHtml(a.kodeArtikel)}${bcs.length ? ' · BC ' + liamEscapeHtml(bcs[0]) : ''} · Stok sistem ${a.systemQty}</small>
          <small class="loc-result-where">${LiamIcons.icon('map','ic-sm')} ${where}</small>
        </span>
        <span class="loc-result-pin">${LiamIcons.icon('map')}</span>
      </button>`;
    }).join('');
  },

  selectArticle(kodeArtikel) {
    this.selectedArticle = kodeArtikel;
    this.render();
    const denah = document.getElementById('locDenahPanel');
    if (denah) denah.scrollIntoView({ behavior: 'smooth', block: 'center' });
  },

  clearSelection() {
    this.selectedArticle = null;
    const input = document.getElementById('locSearchInput');
    if (input) input.value = '';
    this.render();
  },

  // ---------- kartu penjelasan artikel terpilih ----------
  renderExplain() {
    const box = document.getElementById('locExplain');
    if (!box) return;
    const a = this.selectedArticle ? LiamDB.articles[this.selectedArticle] : null;
    if (!a) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    const counted = this.countedIn(a.kodeArtikel);
    const totalCounted = counted.reduce((s, x) => s + x.qty, 0);
    const homeId = this.homeLocMap()[a.kodeArtikel];
    const homeLoc = homeId ? LiamDB.locations[homeId] : null;
    const bcs = this.barcodesOf(a.kodeArtikel);
    const locs = this.sortedLocations();

    let whereHtml;
    if (counted.length) {
      whereHtml = `<p class="loc-explain-where">${LiamIcons.icon('target','ic-sm')} Artikel ini ada di <b>${counted.map((x) => liamEscapeHtml(x.loc.noLokasi)).join(', ')}</b> — titik merah di denah menandai posisinya.</p>
        <div class="loc-explain-rows">${counted.map((x) => `
          <div class="loc-explain-row"><span>${LiamIcons.icon('map','ic-sm')} ${liamEscapeHtml(x.loc.noLokasi)} <small>(terhitung di sini)</small></span><b>${x.qty} pcs</b></div>`).join('')}
        </div>`;
    } else if (homeLoc) {
      whereHtml = `<p class="loc-explain-where">${LiamIcons.icon('target','ic-sm')} Artikel ini belum terhitung, tetapi lokasi asalnya di <b>${liamEscapeHtml(homeLoc.noLokasi)}</b> — titik merah di denah menandai lokasi asalnya.</p>`;
    } else {
      whereHtml = `<p class="loc-explain-where">Artikel ini ada di master, tetapi <b>belum terhitung di lokasi mana pun</b>, jadi belum ada titik merah di denah. Tetapkan lokasi asalnya di bawah agar pencarian berikutnya langsung menandai posisinya.</p>`;
    }
    if (homeLoc && counted.length) {
      whereHtml += `<p class="loc-explain-sub">Lokasi asal tercatat: <b>${liamEscapeHtml(homeLoc.noLokasi)}</b>.</p>`;
    }

    const homeForm = locs.length ? `
      <div class="loc-home-form">
        <label for="homeLocSelect">${homeLoc ? 'Ubah lokasi asal' : 'Tetapkan lokasi asal'}</label>
        <div class="loc-home-row">
          <select id="homeLocSelect">
            <option value="">— belum ditetapkan —</option>
            ${locs.map((l) => `<option value="${liamEscapeHtml(l.id)}"${homeId === l.id ? ' selected' : ''}>${liamEscapeHtml(l.noLokasi)}</option>`).join('')}
          </select>
          <button class="btn btn-accent" onclick="LiamLokasi.applyHomeLoc()">Simpan</button>
        </div>
      </div>` : '';

    box.innerHTML = `
      <div class="loc-explain-head">
        <div>
          <b class="loc-explain-name">${liamEscapeHtml(a.namaArtikel)}</b>
          <small>${liamEscapeHtml(a.kodeArtikel)}${a.brand ? ' · ' + liamEscapeHtml(a.brand) : ''}${bcs.length ? ' · Barcode ' + bcs.map(liamEscapeHtml).join(', ') : ''}</small>
        </div>
        <button class="circle-btn loc-explain-close" aria-label="Tutup penjelasan" onclick="LiamLokasi.clearSelection()">${LiamIcons.icon('x')}</button>
      </div>
      <div class="loc-explain-stats">
        <div><small>Stok sistem</small><b>${a.systemQty} pcs</b></div>
        <div><small>Total terhitung</small><b>${totalCounted} pcs</b></div>
        <div><small>Selisih</small><b>${totalCounted - a.systemQty}</b></div>
      </div>
      ${whereHtml}
      ${homeForm}`;
  },

  // ---------- denah ----------
  renderDenah() {
    const grid = document.getElementById('locDenahGrid');
    const empty = document.getElementById('locDenahEmpty');
    if (!grid) return;
    const locs = this.sortedLocations();
    if (empty) empty.hidden = locs.length > 0;
    grid.hidden = locs.length === 0;
    if (!locs.length) { grid.innerHTML = ''; return; }

    const marked = this.selectedArticle ? this.markedLocIds(this.selectedArticle) : new Set();
    const countedIds = this.selectedArticle
      ? new Set(this.countedIn(this.selectedArticle).map((x) => x.loc.id))
      : new Set();
    const activeId = LiamDB.activeLocationId;

    grid.innerHTML = locs.map((loc) => {
      const s = this.locSummary(loc);
      const isMarked = marked.has(loc.id);
      const qtyHere = this.selectedArticle ? (loc.scans || {})[this.selectedArticle] || 0 : 0;
      const markLabel = isMarked
        ? (countedIds.has(loc.id) ? `${qtyHere} pcs di sini` : 'lokasi asal')
        : '';
      return `<button class="denah-block${isMarked ? ' marked' : ''}${this.selectedLocId === loc.id ? ' selected' : ''}"
          onclick="LiamLokasi.selectLoc(${liamJsArg(loc.id)})"
          aria-label="Lokasi ${liamEscapeHtml(loc.noLokasi)}${isMarked ? ', artikel terpilih ada di sini' : ''}">
        ${isMarked ? '<span class="denah-dot" aria-hidden="true"></span>' : ''}
        <span class="denah-name">${liamEscapeHtml(loc.noLokasi)}</span>
        <span class="denah-meta">${s.artikel} artikel · ${s.pcs} pcs</span>
        ${loc.id === activeId ? '<span class="denah-active"><i class="legend-dot-active"></i> lokasi aktif</span>' : ''}
        ${isMarked ? `<span class="denah-mark-label">${LiamIcons.icon('target','ic-sm')} ${liamEscapeHtml(markLabel)}</span>` : ''}
      </button>`;
    }).join('');
  },

  selectLoc(locId) {
    this.selectedLocId = this.selectedLocId === locId ? null : locId;
    this.render();
    if (this.selectedLocId) {
      const detail = document.getElementById('locDetail');
      if (detail) detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  },

  renderLocDetail() {
    const box = document.getElementById('locDetail');
    if (!box) return;
    const loc = this.selectedLocId ? LiamDB.locations[this.selectedLocId] : null;
    if (!loc) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    const rows = Object.entries(loc.scans || {})
      .map(([code, qty]) => ({ code, qty, art: LiamDB.articles[code] }))
      .sort((x, y) => y.qty - x.qty || x.code.localeCompare(y.code));
    const s = this.locSummary(loc);
    const isActive = LiamDB.activeLocationId === loc.id;
    box.innerHTML = `
      <div class="loc-detail-head">
        <div>
          <b>${LiamIcons.icon('map','ic-sm')} ${liamEscapeHtml(loc.noLokasi)}</b>
          <small>${s.artikel} artikel · ${s.pcs} pcs terhitung · Pemeriksa ${liamEscapeHtml(loc.pemeriksa || '-')} · ${liamEscapeHtml(loc.tanggal || '')}</small>
        </div>
        <button class="circle-btn loc-explain-close" aria-label="Tutup detail lokasi" onclick="LiamLokasi.selectLoc(${liamJsArg(loc.id)})">${LiamIcons.icon('x')}</button>
      </div>
      ${rows.length ? `<div class="loc-detail-rows">${rows.slice(0, 100).map((r) => `
        <button class="loc-detail-row${this.selectedArticle === r.code ? ' on' : ''}" onclick="LiamLokasi.selectArticle(${liamJsArg(r.code)})">
          <span><b>${liamEscapeHtml(r.art ? r.art.namaArtikel : r.code)}</b><small>${liamEscapeHtml(r.code)}</small></span>
          <b class="loc-detail-qty">${r.qty} pcs</b>
        </button>`).join('')}
        ${rows.length > 100 ? `<p class="loc-empty-note">Menampilkan 100 dari ${rows.length} artikel.</p>` : ''}
      </div>` : '<p class="loc-empty-note">Belum ada artikel terhitung di lokasi ini.</p>'}
      <button class="btn ${isActive ? 'btn-glass' : 'btn-accent'} btn-full" onclick="LiamLokasi.activateAndScan(${liamJsArg(loc.id)})">
        ${isActive ? LiamIcons.icon('scan','ic-sm') + ' Lokasi ini aktif — buka Scan' : LiamIcons.icon('scan','ic-sm') + ' Jadikan lokasi aktif &amp; scan di sini'}
      </button>`;
  },

  activateAndScan(locId) {
    LiamDB.setActiveLocation(locId);
    if (window.LiamApp) {
      LiamApp.activeArticleCode = null;
      if (LiamApp.resetLastScanCard) LiamApp.resetLastScanCard();
      LiamApp.switchView('scan');
    }
  },

  // ---------- Gudang 3D sementara ----------
  setMode(mode) {
    if (window.LiamGudang3D) {
      LiamGudang3D._onPick = (rack) => this.showRackDetail(rack);
      LiamGudang3D.setMode(mode);
    }
    this.syncGudang3D();
  },

  scanCountsByRackName() {
    const counts = {};
    Object.values(LiamDB.locations).forEach((loc) => {
      const name = String(loc.noLokasi || '').trim().toUpperCase();
      const sum = this.locSummary(loc);
      if (!counts[name]) counts[name] = { artikel: 0, pcs: 0 };
      counts[name].artikel += sum.artikel;
      counts[name].pcs += sum.pcs;
    });
    return counts;
  },

  showRackDetail(rack) {
    const box = document.getElementById('locRackDetail');
    if (!box) return;
    const n = this.scanCountsByRackName()[rack.name];
    const loc = Object.values(LiamDB.locations)
      .find((l) => String(l.noLokasi || '').trim().toUpperCase() === rack.name);
    box.hidden = false;
    box.innerHTML = `
      <div class="loc-detail-head"><div>
        <b>${liamEscapeHtml(rack.name)}</b>
        <small>Isi zona: ${liamEscapeHtml(rack.brand)} · ±${window.LiamGudang3D ? LiamGudang3D.meterOf(rack) : '?'} m dari pintu (±${window.LiamGudang3D ? LiamGudang3D.pctOf(rack) : '?'}% dari 40 m, skala perkiraan Liam)</small>
        <small>${n ? 'Hasil scan sesi bernama sama: ' + n.artikel + ' artikel · ' + n.pcs + ' pcs' : 'Belum ada sesi scan bernama ' + liamEscapeHtml(rack.name) + ' — buat sesi scan dengan nama ini agar hitungannya masuk STORAGE di Final.'}</small>
      </div></div>
      ${loc ? `<button class="btn btn-accent btn-full" onclick="LiamLokasi.activateAndScan(${liamJsArg(loc.id)})">Jadikan lokasi aktif &amp; scan di sini</button>` : ''}`;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  },

  syncGudang3D() {
    if (!window.LiamGudang3D) return;
    LiamGudang3D._onPick = (rack) => this.showRackDetail(rack);
    LiamGudang3D.renderRackList(this.scanCountsByRackName());
    let names = [];
    if (this.selectedArticle) {
      names = [...this.markedLocIds(this.selectedArticle)]
        .map((id) => LiamDB.locations[id] && LiamDB.locations[id].noLokasi)
        .filter(Boolean);
    }
    LiamGudang3D.setMarked(names);
  },

  render() {
    // Artikel/lokasi terpilih bisa hilang setelah reset/import ulang.
    if (this.selectedArticle && !LiamDB.articles[this.selectedArticle]) this.selectedArticle = null;
    if (this.selectedLocId && !LiamDB.locations[this.selectedLocId]) this.selectedLocId = null;
    this.renderSearchResults();
    this.renderExplain();
    this.renderDenah();
    this.renderLocDetail();
    this.syncGudang3D();
  }
};

window.LiamLokasi = LiamLokasi;
