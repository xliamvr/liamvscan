// ============================================================================
// LIAMVSCAN — GUDANG 3D v3.12.1 (ditulis ulang dari awal, 2026-12-26)
// Koreksi Liam: gudang MEMANJANG. Ruangan TRAPESIUM memanjang 40 m: depan/pintu SEMPIT ±6 m,
// makin ke belakang makin LEBAR ±10 m (koreksi Liam 2026-12-26:
// "makin ke belakang makin lebar ding. kan yg depan yg sempitnya";
// angka 10 m dari Liam = lebar belakang/maks, 6 m depan perkiraan),
// pintu di sisi pendek (z=+20), ujung jauh z=-20, lorong rak panjang
// sejajar sumbu panjang ruangan. Posisi zona mengikuti GERAKAN kamera
// video Liam (88 dtk): tiap zona dipetakan ke persentase panjang gudang
// dari pintu (0%) ke ujung (100%) dari timestamp rute + kecepatan jalan
// relatif. Persentase = perkiraan rute, BUKAN ukuran meter terukur;
// ukuran ruangan sebenarnya belum diketahui (menunggu data Liam).
//   0-8%    pintu + rak kecil tengah Triset/Airwalk (t 0-4 dtk)
//   10-35%  lorong pertama Diadora kiri, Airwalk+Puma kanan (t 4-12)
//   38-62%  lorong panjang oranye Triset/Watchout (t 12-36)
//   60-75%  area karton, aksesori + lorong tas/apparel (t 36-56)
//   75-92%  Skechers, Lotto, Puma belakang (t 56-72)
//   95-100% ujung: Laviola + apparel MAP/Skechers Memory Foam (t 72-88)
// Teknik render diverifikasi ke dokumentasi/sumber publik Three.js
// (r128 lokal): MeshStandardMaterial (PBR), ACESFilmicToneMapping +
// outputEncoding sRGBEncoding (API r128; colorSpace adalah API r152+),
// PCFSoftShadowMap, texture.anisotropy = capabilities.getMaxAnisotropy(),
// InstancedMesh (satu draw call per material), Fog. Tekstur prosedural
// canvas buatan sendiri — tanpa aset luar, tanpa foto Liam di repo.
// Pola penampang (koreksi Liam 2026-12-26): DEPAN 1-2-1 (kiri 1, tengah
// 2 rak NYATU punggung-punggungan, kanan 1 = 4 rak, 2 lorong); BELAKANG
// bertambah 1-2-2-2-1 (kiri 1, tiga unit ganda nyatu di tengah, kanan 1
// = 8 rak, 4 lorong) mengikuti trapesium yang melebar. Kolom x skala
// belakang (lebar 10 m, kedalaman rak 0.85, lorong ±0.8 m): -4.575 |
// -2.925/-2.075 | -0.425/+0.425 | +2.075/+2.925 | +4.575. Pasangan
// tengah punggungnya bersentuhan tanpa celah (spine = pusat pasangan).
// Label brand mengikuti muka lorong masing-masing.
// Nama rak = kunci bersama sesi scan / Final / Lokasi.
// ============================================================================

const LiamGudang3D = {
  ROOM: { wFront: 6, wBack: 10, l: 40, h: 4.4 }, // trapesium: depan sempit, belakang lebar
  // name, brand, warna kotak, x, z (pusat), rot, panjang, tinggi.
  // pct dihitung dari z: (20 - z) / 40 * 100; meter dari pintu = pct x 40 m.
  RACKS: [
    { name: 'STORAGE-MIX-01', brand: 'Campuran dekat pintu (Triset/Airwalk)', color: '#d8542e', accent: '#7c2d12', x: 0, z: 17.5, rot: 0, len: 2.0, h: 1.7 },
    { name: 'STORAGE-DIA-01', brand: 'Diadora (rak kiri 1, muka lorong kiri)', color: '#c9a06c', accent: '#8a6a3b', x: -4.575, z: 11.5, rot: Math.PI / 2, len: 9.6, h: 3.1 },
    { name: 'STORAGE-DIA-02', brand: 'Diadora (rak kanan 1, muka lorong kanan)', color: '#bd945e', accent: '#7d5f33', x: 4.575, z: 11.5, rot: Math.PI / 2, len: 9.6, h: 3.1 },
    { name: 'STORAGE-AIW-01', brand: 'Airwalk (rak tengah nyatu, muka lorong kiri)', color: '#2b2b30', accent: '#dc2626', x: -0.425, z: 11.5, rot: Math.PI / 2, len: 9.6, h: 3.1, spine: 0 },
    { name: 'STORAGE-PUM-01', brand: 'Puma (rak tengah nyatu, muka lorong kanan)', color: '#d63a2f', accent: '#7f1d1d', x: 0.425, z: 11.5, rot: Math.PI / 2, len: 9.6, h: 3.3, spine: 0 },
    { name: 'STORAGE-TRI-01', brand: 'Triset (rak kiri 1, lorong oranye)', color: '#c93b2a', accent: '#7c2d12', x: -4.575, z: 0.3, rot: Math.PI / 2, len: 12.3, h: 3.2 },
    { name: 'STORAGE-WAT-01', brand: 'Watchout (rak tengah nyatu, muka lorong kiri)', color: '#e86a17', accent: '#9a3412', x: -2.925, z: 0.3, rot: Math.PI / 2, len: 12.3, h: 3.2, spine: -2.5 },
    { name: 'STORAGE-APP-01', brand: 'Apparel & aksesori plastik (rak tengah nyatu, muka lorong kanan)', color: '#5f9e4d', accent: '#365314', x: -2.075, z: -1.9, rot: Math.PI / 2, len: 7.2, h: 2.6, spine: -2.5 },
    { name: 'STORAGE-BAG-01', brand: 'Tas (rak kanan 1, lorong plastik)', color: '#8a7a5c', accent: '#57534e', x: 0.425, z: -2.4, rot: Math.PI / 2, len: 8.3, h: 2.6, spine: 0 },
    { name: 'STORAGE-SKE-01', brand: 'Skechers biru (rak kiri 1)', color: '#4f8fc9', accent: '#1e3a5f', x: -4.575, z: -11.7, rot: Math.PI / 2, len: 9.9, h: 3.2 },
    { name: 'STORAGE-SKE-02', brand: 'Skechers ungu (rak tengah nyatu, muka lorong kanan)', color: '#7a5fb0', accent: '#3b2a63', x: -0.425, z: -11.7, rot: Math.PI / 2, len: 9.9, h: 3.2, spine: 0 },
    { name: 'STORAGE-LOT-01', brand: 'Lotto ungu-putih (rak tengah nyatu, muka lorong kiri)', color: '#8d7fc4', accent: '#4c1d95', x: -2.925, z: -10.9, rot: Math.PI / 2, len: 8.3, h: 3.1, spine: -2.5 },
    { name: 'STORAGE-PUM-02', brand: 'Puma merah (rak kanan 1, belakang)', color: '#c93328', accent: '#7f1d1d', x: 4.575, z: -11.7, rot: Math.PI / 2, len: 9.9, h: 3.3 },
    { name: 'STORAGE-LAV-01', brand: 'Laviola ungu (ujung jauh)', color: '#5b2d8e', accent: '#2e1065', x: 2.075, z: -16.5, rot: Math.PI / 2, len: 6.0, h: 2.4, spine: 2.5 },
    { name: 'STORAGE-SKE-03', brand: 'Apparel MAP + Skechers Memory Foam (ujung jauh)', color: '#3f7fbf', accent: '#14532d', x: 2.925, z: -16.5, rot: Math.PI / 2, len: 6.0, h: 3.0, spine: 2.5 }
  ],
  mode: '2d',
  started: false,
  failed: false,
  _raf: null,
  _markers: {},
  _marked: new Set(),
  _onPick: null,
  _stats: null,

  pctOf(rack) { return Math.round(((this.ROOM.l / 2 - rack.z) / this.ROOM.l) * 100); },
  meterOf(rack) { return Math.round((this.ROOM.l / 2 - rack.z) * 10) / 10; },
  widthAt(z) { const t = (this.ROOM.l / 2 - z) / this.ROOM.l; return this.ROOM.wFront + (this.ROOM.wBack - this.ROOM.wFront) * t; },
  // Rak depan lebih pendek/sempit/rendah, rak belakang lebih panjang/lebar/tinggi
  // (gradasi per persen panjang, perkiraan dari frame video depan vs belakang).
  _applyTaper() {
    if (this._tapered) return; this._tapered = true;
    this.RACKS.forEach((r) => {
      const t = this.pctOf(r) / 100;
      r.x = Math.round(r.x * (this.widthAt(r.z) / this.ROOM.wBack) * 100) / 100;
      if (r.spine != null) r.spine = Math.round(r.spine * (this.widthAt(r.z) / this.ROOM.wBack) * 100) / 100;
      if (Math.abs(r.rot) > 0.1) r.len = Math.round(r.len * (0.78 + 0.3 * t) * 10) / 10;
      r.h = Math.round(r.h * (0.86 + 0.18 * t) * 100) / 100;
    });
  },

  setMode(mode) {
    this.mode = mode === '3d' ? '3d' : '2d';
    document.querySelectorAll('[data-loc-mode]').forEach((b) => {
      const on = b.dataset.locMode === this.mode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const frame2d = document.getElementById('locDenahFrame');
    const wrap3d = document.getElementById('locGudang3dWrap');
    if (frame2d) frame2d.hidden = this.mode !== '2d';
    if (wrap3d) wrap3d.hidden = this.mode !== '3d';
    if (this.mode === '3d') { this.init(); this._kick(); }
  },

  rackNames() { return this.RACKS.map((r) => r.name); },

  seedRackMap() {
    try {
      const map = JSON.parse(localStorage.getItem('liamvscan_rack_map_v1') || '{}');
      this.RACKS.forEach((r) => {
        if (!map[r.name] || map[r.name].x == null || map[r.name].provisional) {
          map[r.name] = { name: r.name, zone: 'STORAGE', x: r.x, y: r.z, w: r.len, h: r.h, pctDariPintu: this.pctOf(r), meterDariPintu: this.meterOf(r), provisional: true, source: 'video-gerakan-2026-12-26' };
        }
      });
      localStorage.setItem('liamvscan_rack_map_v1', JSON.stringify(map));
    } catch (e) { /* penyimpanan diblokir: model tetap tampil */ }
  },

  copyRackNames() {
    const text = this.RACKS.map((r) => `${r.name} — ${r.brand} (±${this.meterOf(r)} m dari pintu (±${this.pctOf(r)}%))`).join('\n');
    const done = () => alert('Daftar nama rak tersalin. Tempel label fisiknya di rak yang sama persis.');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => window.prompt('Salin daftar nama rak:', text));
    } else window.prompt('Salin daftar nama rak:', text);
  },

  renderRackList(scanCounts) {
    const box = document.getElementById('locRackList');
    if (!box) return;
    box.innerHTML = this.RACKS.map((r) => {
      const n = scanCounts && scanCounts[r.name];
      return `<button class="loc-rack-row" onclick="LiamGudang3D.pickByName('${r.name}')">
        <span><b>${r.name}</b><small>${r.brand} · ±${this.meterOf(r)} m dari pintu (±${this.pctOf(r)}%)</small></span>
        <span class="loc-rack-count">${n ? n.artikel + ' artikel · ' + n.pcs + ' pcs scan' : 'belum ada scan'}</span>
      </button>`;
    }).join('');
  },

  pickByName(name) {
    if (this.mode !== '3d') this.setMode('3d');
    const rack = this.RACKS.find((r) => r.name === name);
    if (rack && this._onPick) this._onPick(rack);
  },

  setMarked(names) {
    this._marked = new Set((names || []).map((n) => String(n).trim().toUpperCase()));
    Object.entries(this._markers).forEach(([name, m]) => { m.visible = this._marked.has(name); });
    this._kick();
  },

  _kick() { if (this._startLoop) this._startLoop(); },

  init() {
    if (this.started) return;
    const holder = document.getElementById('locGudang3d');
    if (!holder) return;
    this.started = true;
    this._applyTaper();
    this.seedRackMap();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const fail = () => {
      this.failed = true;
      const note = document.getElementById('locGudang3dNote');
      if (note) { note.hidden = false; note.textContent = 'Model 3D tidak bisa tampil di browser ini (WebGL tidak tersedia). Denah 2D dan daftar nama rak tetap bisa dipakai.'; }
    };
    if (typeof THREE === 'undefined') return fail();

    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); } catch (e) { return fail(); }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // HD, dibatasi 2x demi HP
    renderer.outputEncoding = THREE.sRGBEncoding; // API warna r128
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-label', 'Model 3D gudang memanjang dari video. Geser untuk memutar, cubit atau tombol plus minus untuk zoom, ketuk rak untuk detail.');
    holder.appendChild(renderer.domElement);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x191722);
    scene.fog = new THREE.Fog(0x191722, 42, 95);
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 140);

    // ---------- Tekstur prosedural canvas 512 (buatan sendiri) ----------
    const tex = (draw, rx, ry) => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      draw(cv.getContext('2d'), 512);
      const t = new THREE.CanvasTexture(cv);
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = maxAniso;
      if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || rx); }
      return t;
    };
    const speckle = (ctx, s, n, alpha) => {
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * alpha})`;
        ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
      }
    };
    // Kotak sepatu per brand: karton, garis tutup, label putih + barcode, lubang jari
    const shoeboxTex = (rack) => tex((ctx, s) => {
      ctx.fillStyle = rack.color; ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, 2600, 0.07);
      ctx.fillStyle = rack.accent; ctx.fillRect(0, 0, s, 54);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(0, 118, s, 7); // garis tutup
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(0, 125, s, 5);
      // label putih
      ctx.fillStyle = '#f4f1ea'; ctx.fillRect(268, 168, 208, 252);
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.strokeRect(268, 168, 208, 252);
      ctx.fillStyle = '#222';
      ctx.font = '700 30px Arial'; ctx.fillText(rack.name.replace('STORAGE-', ''), 284, 210);
      ctx.font = '24px Arial'; ctx.fillStyle = '#555';
      ctx.fillText('SIZE  41   QTY 1', 284, 248);
      ctx.fillText('SSFE YOGYA KUNINGAN', 284, 282);
      let bx = 284; // barcode garis
      while (bx < 452) { const w = 2 + Math.random() * 6; ctx.fillStyle = '#111'; ctx.fillRect(bx, 306, w, 78); bx += w + 2 + Math.random() * 5; }
      // lubang jari
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath(); ctx.ellipse(120, 300, 34, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.stroke();
    });
    const steelTex = tex((ctx, s) => {
      ctx.fillStyle = '#79828c'; ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, 1500, 0.08);
      ctx.fillStyle = '#454c54';
      for (let y = 26; y < s; y += 52) for (let x = 26; x < s; x += 52) {
        ctx.beginPath(); ctx.ellipse(x, y, 9, 13, 0, 0, Math.PI * 2); ctx.fill();
      }
    }, 1, 3);
    const floorTex = tex((ctx, s) => {
      ctx.fillStyle = '#b8b2a4'; ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, 5200, 0.1);
      ctx.strokeStyle = '#8d8778'; ctx.lineWidth = 6;
      ctx.strokeRect(0, 0, s / 2, s / 2); ctx.strokeRect(s / 2, 0, s / 2, s / 2);
      ctx.strokeRect(0, s / 2, s / 2, s / 2); ctx.strokeRect(s / 2, s / 2, s / 2, s / 2);
    }, 5, 15);
    const wallTex = tex((ctx, s) => {
      ctx.fillStyle = '#a49c8d'; ctx.fillRect(0, 0, s, s);
      speckle(ctx, s, 3200, 0.07);
      for (let i = 0; i < 9; i++) { // noda lembap halus
        const g = ctx.createRadialGradient(Math.random() * s, Math.random() * s, 4, Math.random() * s, Math.random() * s, 90);
        g.addColorStop(0, 'rgba(90,80,60,0.16)'); g.addColorStop(1, 'rgba(90,80,60,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      }
    }, 8, 1);

    const std = (opts) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.88, metalness: 0.04 }, opts));
    const steelMat = std({ map: steelTex, roughness: 0.55, metalness: 0.55 });

    // ---------- Pencahayaan ----------
    scene.add(new THREE.HemisphereLight(0xf5f0e2, 0x4a4438, 0.62));
    const sun = new THREE.DirectionalLight(0xfff1d6, 0.85);
    sun.position.set(10, 18, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -18; sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -20;
    sun.shadow.camera.far = 55;
    sun.shadow.bias = -0.0006;
    scene.add(sun);
    const aisleLights = [];
    [13, 0, -13].forEach((z) => {
      const p = new THREE.PointLight(0xeef2ff, 0.5, 17, 1.6);
      p.position.set(0, 3.9, z);
      scene.add(p); aisleLights.push(p);
    });

    // ---------- Ruangan memanjang 30 x 10 ----------
    const W = this.ROOM.wBack, L = this.ROOM.l, H = this.ROOM.h;
    const addBox = (w, h, d, material, x, y, z, parent) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      (parent || scene).add(m);
      return m;
    };
    // Lantai trapesium: depan ±6 m, belakang ±10 m
    const wf = this.ROOM.wFront / 2, wb = W / 2;
    const fgeo = new THREE.BufferGeometry();
    fgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -wf, 0, L / 2, wf, 0, L / 2, wb, 0, -L / 2, -wb, 0, -L / 2]), 3));
    fgeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    fgeo.setIndex([0, 2, 1, 0, 3, 2]);
    fgeo.computeVertexNormals();
    const floor = new THREE.Mesh(fgeo, std({ map: floorTex, roughness: 0.6 }));
    floor.receiveShadow = true;
    scene.add(floor);
    addBox(W, H, 0.25, std({ map: wallTex }), 0, H / 2, -L / 2);            // dinding ujung jauh (lebar)
    const wallLen = Math.hypot(L, wb - wf), wallAng = Math.atan2(wb - wf, L);
    const wl = addBox(0.25, H, wallLen, std({ map: wallTex }), -(wf + wb) / 2, H / 2, 0);
    wl.rotation.y = -wallAng;                                               // dinding kiri miring melebar
    const wr = addBox(0.25, H, wallLen, std({ map: wallTex }), (wf + wb) / 2, H / 2, 0);
    wr.rotation.y = wallAng;                                                // dinding kanan miring melebar
    // Dinding sisi pendek dekat pintu: rendah + kusen pintu di tengah
    const frontMat = std({ map: wallTex });
    addBox(1.7, 1.0, 0.25, frontMat, -2.15, 0.5, L / 2);
    addBox(1.7, 1.0, 0.25, frontMat, 2.15, 0.5, L / 2);
    addBox(0.2, 3.3, 0.32, steelMat, -1.25, 1.65, L / 2);
    addBox(0.2, 3.3, 0.32, steelMat, 1.25, 1.65, L / 2);
    addBox(2.7, 0.22, 0.32, steelMat, 0, 3.4, L / 2);
    // Balok plafon melintang + lampu fluorescent menyala sepanjang lorong
    const beamMat = std({ color: 0x565d66, roughness: 0.6, metalness: 0.4 });
    const tubeMats = [];
    for (let z = -18; z <= 18; z += 3) addBox(this.widthAt(z), 0.28, 0.34, beamMat, 0, H + 0.05, z);
    [-2.85, 0, 2.85].forEach((x) => {
      for (let z = -16; z <= 16; z += 4) {
        const tm = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf2f6ff, emissiveIntensity: 1.35, roughness: 0.4 });
        tubeMats.push(tm);
        addBox(0.16, 0.07, 2.6, tm, x, H - 0.12, z);
        addBox(0.3, 0.05, 2.8, beamMat, x, H - 0.04, z);
      }
    });

    // ---------- Rak: kotak InstancedMesh per rak, rangka instanced global ----------
    const labelSprites = [];
    const labelSprite = (text) => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 96;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = 'rgba(18,16,28,0.88)';
      const r = 26;
      ctx.beginPath();
      ctx.moveTo(r, 4); ctx.lineTo(508 - r, 4); ctx.quadraticCurveTo(508, 4, 508, r);
      ctx.lineTo(508, 92 - r); ctx.quadraticCurveTo(508, 92, 508 - r, 92);
      ctx.lineTo(r, 92); ctx.quadraticCurveTo(4, 92, 4, 92 - r);
      ctx.lineTo(4, r); ctx.quadraticCurveTo(4, 4, r, 4); ctx.fill();
      ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 40px Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 50);
      const t = new THREE.CanvasTexture(cv);
      t.encoding = THREE.sRGBEncoding;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, opacity: reduced ? 1 : 0 }));
      sp.scale.set(2.4, 0.45, 1);
      sp.renderOrder = 10;
      labelSprites.push(sp);
      return sp;
    };

    const postMats = [], shelfMats = [], pickables = [];
    const dummy = new THREE.Object3D();
    const DEPTH = 0.85;
    this.RACKS.forEach((rack) => {
      const cos = Math.cos(rack.rot), sin = Math.sin(rack.rot);
      const toWorld = (lx, ly, lz) => [rack.x + lx * cos + lz * sin, ly, rack.z - lx * sin + lz * cos];
      // tiang + papan (dikumpulkan untuk instancing global)
      [[-rack.len / 2, -DEPTH / 2], [rack.len / 2, -DEPTH / 2], [-rack.len / 2, DEPTH / 2], [rack.len / 2, DEPTH / 2]].forEach(([px, pz]) => {
        const [wx, , wz] = toWorld(px, 0, pz);
        postMats.push({ x: wx, y: rack.h / 2, z: wz, h: rack.h });
      });
      const levels = 4;
      const levelY = [];
      for (let i = 0; i < levels; i++) {
        const y = 0.18 + (rack.h - 0.36) * (i / (levels - 1));
        levelY.push(y);
        shelfMats.push({ x: rack.x, y, z: rack.z, rot: rack.rot, len: rack.len });
      }
      // kotak sepatu bertekstur brand, satu InstancedMesh per rak
      const perLevel = Math.max(3, Math.floor(rack.len / 0.58));
      const count = perLevel * (levels + 1); // + tumpukan di atas rak
      const inst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.52, 0.33, 0.7),
        std({ map: shoeboxTex(rack), roughness: 0.92 }), count);
      inst.castShadow = true; inst.receiveShadow = true;
      let idx = 0;
      for (let lv = 0; lv <= levels; lv++) {
        const y = lv < levels ? levelY[lv] + 0.2 : rack.h + 0.2;
        for (let j = 0; j < perLevel; j++) {
          const lx = -rack.len / 2 + 0.32 + j * ((rack.len - 0.64) / Math.max(1, perLevel - 1));
          const jitter = ((j * 13 + lv * 7) % 5 - 2) * 0.012;
          const [wx, , wz] = toWorld(lx, 0, jitter);
          dummy.position.set(wx, y, wz);
          dummy.rotation.set(0, rack.rot + jitter * 0.6, 0);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          inst.setMatrixAt(idx++, dummy.matrix);
        }
      }
      inst.instanceMatrix.needsUpdate = true;
      scene.add(inst);
      // proksi ketuk tak terlihat
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(rack.len, rack.h + 0.5, DEPTH + 0.3),
        new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.set(rack.x, (rack.h + 0.5) / 2, rack.z);
      proxy.rotation.y = rack.rot;
      proxy.userData.rack = rack;
      scene.add(proxy);
      pickables.push(proxy);
      // label + marker merah
      const label = labelSprite(rack.name);
      label.position.set(rack.x, rack.h + 0.8, rack.z);
      scene.add(label);
      const marker = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16),
        std({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.8, roughness: 0.35 }));
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 16),
        std({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.8, roughness: 0.35 }));
      pin.rotation.x = Math.PI; pin.position.y = -0.38;
      marker.add(ball); marker.add(pin);
      marker.position.set(rack.x, rack.h + 1.65, rack.z);
      marker.userData.baseY = rack.h + 1.65;
      marker.visible = this._marked.has(rack.name);
      scene.add(marker);
      this._markers[rack.name] = marker;
    });
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 1, 0.09), steelMat, postMats.length);
    postMats.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, p.h, 1);
      dummy.updateMatrix(); posts.setMatrixAt(i, dummy.matrix);
    });
    posts.instanceMatrix.needsUpdate = true;
    posts.castShadow = true;
    scene.add(posts);
    const shelves = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.07, DEPTH), steelMat, shelfMats.length);
    shelfMats.forEach((s, i) => {
      dummy.position.set(s.x, s.y, s.z); dummy.rotation.set(0, s.rot, 0); dummy.scale.set(s.len, 1, 1);
      dummy.updateMatrix(); shelves.setMatrixAt(i, dummy.matrix);
    });
    shelves.instanceMatrix.needsUpdate = true;
    shelves.receiveShadow = true;
    scene.add(shelves);

    // Punggung unit ganda nyatu: pelat baja di pusat tiap pasangan rak
    // tengah (depan 1 pasangan, belakang 3 pasangan), tanpa celah lorong.
    const spineSeen = new Set();
    this.RACKS.filter((r) => r.spine != null && Math.abs(r.rot) > 0.1).forEach((r) => {
      const key = r.spine.toFixed(2) + '@' + Math.round(r.z);
      if (spineSeen.has(key)) return; spineSeen.add(key);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(r.len, r.h, 0.06), steelMat);
      spine.position.set(r.spine, r.h / 2, r.z);
      spine.rotation.y = r.rot;
      scene.add(spine);
    });
    // Partikel debu halus di cahaya lorong
    let dust = null;
    if (!reduced) {
      const n = 320, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * (this.widthAt(pos[i * 3 + 2] || 0) - 1);
        pos[i * 3 + 1] = 0.3 + Math.random() * 3.6;
        pos[i * 3 + 2] = (Math.random() - 0.5) * (L - 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      dust = new THREE.Points(geo, new THREE.PointsMaterial({
        color: 0xfff6dd, size: 0.035, transparent: true, opacity: 0.5, depthWrite: false
      }));
      scene.add(dust);
    }

    // ---------- Kamera: intro dolly dari pintu, lalu orbit ----------
    let theta = 0.88, phi = 0.92, dist = 35;
    const target = new THREE.Vector3(0, 0.8, -1.5);
    const applyCam = () => {
      phi = Math.max(0.22, Math.min(1.38, phi));
      dist = Math.max(8, Math.min(64, dist));
      camera.position.set(
        target.x + dist * Math.sin(phi) * Math.sin(theta),
        target.y + dist * Math.cos(phi),
        target.z + dist * Math.sin(phi) * Math.cos(theta));
      camera.lookAt(target);
    };
    this._zoom = (f) => { dist *= f; applyCam(); this._kick(); };
    const intro = { t: reduced ? 1 : 0, dur: 2600, from: new THREE.Vector3(0, 1.7, 19.0), lookFrom: new THREE.Vector3(0, 1.5, 6) };
    const ease = (x) => 1 - Math.pow(1 - x, 3);

    const el = renderer.domElement;
    el.style.touchAction = 'none';
    const pointers = new Map();
    let moved = 0, lastPinch = 0;
    el.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0; intro.t = 1;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        theta -= dx * 0.008; phi -= dy * 0.006;
        applyCam(); this._kick();
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinch) { dist *= lastPinch / d; applyCam(); this._kick(); }
        lastPinch = d; moved += 10;
      }
    });
    const endPointer = (e) => {
      const wasTap = pointers.size === 1 && moved < 7;
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = 0;
      if (wasTap) {
        const rect = el.getBoundingClientRect();
        const nd = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1);
        const ray = new THREE.Raycaster();
        ray.setFromCamera(nd, camera);
        const hit = ray.intersectObjects(pickables, false)[0];
        if (hit && hit.object.userData.rack && this._onPick) this._onPick(hit.object.userData.rack);
      }
    };
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('wheel', (e) => { e.preventDefault(); intro.t = 1; dist *= e.deltaY > 0 ? 1.09 : 0.92; applyCam(); this._kick(); }, { passive: false });

    const resize = () => {
      const w = holder.clientWidth || 320;
      const h = holder.clientHeight || 340;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', resize);
    resize();
    applyCam();

    // Render hanya saat mode 3D + tab Lokasi aktif + halaman terlihat.
    let startT = null, lastFrame = 0;
    const loop = (t) => {
      this._raf = null;
      const view = document.getElementById('view-lokasi');
      const visible = this.mode === '3d' && view && view.classList.contains('active') && !document.hidden;
      if (!visible) return;
      if (startT == null) startT = t;
      if (t - lastFrame < 33 && intro.t >= 1) { this._raf = requestAnimationFrame(loop); return; } // ~30fps hemat
      lastFrame = t;
      if (intro.t < 1) {
        intro.t = Math.min(1, (t - startT) / intro.dur);
        const k = ease(intro.t);
        applyCam();
        camera.position.lerpVectors(intro.from, camera.position.clone(), k);
        const look = intro.lookFrom.clone().lerp(target, k);
        camera.lookAt(look);
        labelSprites.forEach((s) => { s.material.opacity = Math.min(1, k * 1.4); });
      }
      if (!reduced) {
        const pulse = 1 + Math.sin(t / 260) * 0.16;
        Object.values(this._markers).forEach((m) => {
          if (!m.visible) return;
          m.scale.set(pulse, pulse, pulse);
          m.position.y = m.userData.baseY + Math.sin(t / 480) * 0.14;
        });
        if (dust) { dust.rotation.y = t * 0.000012; dust.position.y = Math.sin(t / 2400) * 0.08; }
        // flicker fluorescent sangat halus di satu titik lorong tengah
        const fl = 0.94 + 0.06 * Math.sin(t / 90) * (Math.sin(t / 1700) > 0.92 ? 1 : 0.15);
        if (tubeMats[10]) tubeMats[10].emissiveIntensity = 1.35 * fl;
        if (aisleLights[1]) aisleLights[1].intensity = 0.5 * (0.96 + 0.04 * fl);
      }
      renderer.render(scene, camera);
      this._frames = (this._frames || 0) + 1;
      const info = renderer.info;
      this._stats = { calls: info.render.calls, triangles: info.render.triangles, geometries: info.memory.geometries, textures: info.memory.textures };
      this._raf = requestAnimationFrame(loop);
    };
    this._startLoop = () => { if (!this._raf) this._raf = requestAnimationFrame(loop); };
    document.addEventListener('visibilitychange', () => this._kick());
    this._kick();
  },

  zoomIn() { if (this._zoom) this._zoom(0.85); },
  zoomOut() { if (this._zoom) this._zoom(1.18); }
};

window.LiamGudang3D = LiamGudang3D;
