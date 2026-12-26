// ============================================================================
// LIAMVSCAN — GUDANG 3D (prosedural, gaya game) dikoreksi dari video Liam
// 2026-12-26 (88 detik, rute jalan dibedah per frame). Rute: pintu masuk,
// rak kecil tengah (Triset/Airwalk), lorong Diadora kiri vs Airwalk+Puma
// kanan, ujung karton/steamer, lorong panjang Triset/Watchout oranye,
// area karton + rak aksesori plastik, lorong sempit tas/apparel plastik,
// Skechers biru/ungu, Puma merah, ujung rak Laviola ungu, rak apparel
// kotak MAP hijau/merah + Skechers Memory Foam di atasnya.
// Ukuran ruangan tetap perkiraan (video tanpa skala), menunggu map arsitek.
// Nama rak = kunci bersama sesi scan / Final / Lokasi.
// ============================================================================

const LiamGudang3D = {
  // name, brand label, warna kotak, posisi x/z, rotasi Y, panjang rak
  RACKS: [
    { name: 'STORAGE-MIX-01', brand: 'Campuran dekat pintu (Triset/Airwalk)', color: 0xd8542e, x: -1.5, z: 5.2, rot: 0, len: 1.6, h: 1.7 },
    { name: 'STORAGE-DIA-01', brand: 'Diadora (lorong pertama, kiri)', color: 0xc9a06c, x: -8.0, z: 2.2, rot: Math.PI / 2, len: 5.0, h: 3.1 },
    { name: 'STORAGE-DIA-02', brand: 'Diadora (lanjutan ke ujung lorong)', color: 0xbd945e, x: -8.0, z: -3.4, rot: Math.PI / 2, len: 5.0, h: 3.1 },
    { name: 'STORAGE-AIW-01', brand: 'Airwalk (lorong pertama, kanan)', color: 0x2b2b30, x: -5.4, z: 3.2, rot: Math.PI / 2, len: 3.6, h: 3.1 },
    { name: 'STORAGE-PUM-01', brand: 'Puma (kanan, sesudah Airwalk)', color: 0xd63a2f, x: -5.4, z: -2.2, rot: Math.PI / 2, len: 6.0, h: 3.3 },
    { name: 'STORAGE-TRI-01', brand: 'Triset (lorong panjang oranye)', color: 0xc93b2a, x: -2.8, z: 0.4, rot: Math.PI / 2, len: 9.0, h: 3.2 },
    { name: 'STORAGE-WAT-01', brand: 'Watchout (lorong panjang oranye)', color: 0xe86a17, x: -0.2, z: 0.4, rot: Math.PI / 2, len: 9.0, h: 3.2 },
    { name: 'STORAGE-APP-01', brand: 'Apparel & aksesori plastik (area karton)', color: 0x5f9e4d, x: 2.4, z: 3.4, rot: Math.PI / 2, len: 4.2, h: 2.6 },
    { name: 'STORAGE-BAG-01', brand: 'Tas (lorong sempit plastik)', color: 0x8a7a5c, x: 2.4, z: -2.6, rot: Math.PI / 2, len: 6.0, h: 2.6 },
    { name: 'STORAGE-SKE-01', brand: 'Skechers biru', color: 0x4f8fc9, x: 5.0, z: 2.6, rot: Math.PI / 2, len: 5.0, h: 3.2 },
    { name: 'STORAGE-SKE-02', brand: 'Skechers ungu', color: 0x7a5fb0, x: 5.0, z: -3.0, rot: Math.PI / 2, len: 5.0, h: 3.2 },
    { name: 'STORAGE-LOT-01', brand: 'Lotto ungu-putih', color: 0x8d7fc4, x: 7.6, z: 3.6, rot: Math.PI / 2, len: 3.6, h: 3.1 },
    { name: 'STORAGE-PUM-02', brand: 'Puma merah (lorong belakang)', color: 0xc93328, x: 7.6, z: -1.6, rot: Math.PI / 2, len: 5.4, h: 3.3 },
    { name: 'STORAGE-LAV-01', brand: 'Laviola ungu (ujung lorong)', color: 0x5b2d8e, x: 5.6, z: -6.7, rot: 0, len: 3.6, h: 2.4 },
    { name: 'STORAGE-SKE-03', brand: 'Apparel MAP + Skechers Memory Foam (ujung)', color: 0x3f7fbf, x: 0.4, z: -6.7, rot: 0, len: 5.6, h: 3.0 }
  ],
  mode: '2d',
  started: false,
  failed: false,
  _raf: null,
  _markers: {},
  _marked: new Set(),
  _onPick: null,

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

  // Isi rack_map dengan posisi sementara model ini (provisional).
  seedRackMap() {
    try {
      const map = JSON.parse(localStorage.getItem('liamvscan_rack_map_v1') || '{}');
      this.RACKS.forEach((r) => {
        if (!map[r.name] || map[r.name].x == null || map[r.name].provisional) {
          map[r.name] = { name: r.name, zone: 'STORAGE', x: r.x, y: r.z, w: r.len, h: r.h, provisional: true, source: 'video-2026-12-26' };
        }
      });
      localStorage.setItem('liamvscan_rack_map_v1', JSON.stringify(map));
    } catch (e) { /* penyimpanan diblokir: model tetap tampil */ }
  },

  copyRackNames() {
    const text = this.RACKS.map((r) => `${r.name} — ${r.brand}`).join('\n');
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
        <span><b>${r.name}</b><small>${r.brand}</small></span>
        <span class="loc-rack-count">${n ? n.artikel + ' artikel · ' + n.pcs + ' pcs scan' : 'belum ada scan'}</span>
      </button>`;
    }).join('');
  },

  pickByName(name) {
    if (this.mode !== '3d') this.setMode('3d');
    const rack = this.RACKS.find((r) => r.name === name);
    if (rack && this._onPick) this._onPick(rack);
  },

  // Tandai rak (titik merah melayang) dari nama sesi/home-loc artikel terpilih.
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
    this.seedRackMap();

    const fail = () => {
      this.failed = true;
      const note = document.getElementById('locGudang3dNote');
      if (note) { note.hidden = false; note.textContent = 'Model 3D tidak bisa tampil di browser ini (WebGL tidak tersedia). Denah 2D dan daftar nama rak tetap bisa dipakai.'; }
    };
    if (typeof THREE === 'undefined') return fail();

    let renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch (e) { return fail(); }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.domElement.setAttribute('aria-label', 'Model 3D gudang dari video. Geser untuk memutar, cubit atau tombol plus minus untuk zoom, ketuk rak untuk detail.');
    holder.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1c1a24);
    scene.fog = new THREE.Fog(0x1c1a24, 26, 46);
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);

    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const sun = new THREE.DirectionalLight(0xfff2d9, 0.9);
    sun.position.set(8, 14, 6);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbfd4ff, 0.35);
    fill.position.set(-8, 8, -6);
    scene.add(fill);

    const mat = (c, rough) => new THREE.MeshStandardMaterial({ color: c, roughness: rough == null ? 0.85 : rough, metalness: 0.05 });
    const box = (w, h, d, c, x, y, z, parent) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
      m.position.set(x, y, z);
      (parent || scene).add(m);
      return m;
    };

    // Lantai + dinding belakang/samping (depan terbuka agar isi terlihat)
    box(18, 0.2, 15, 0x8f8a80, 0, -0.1, 0);
    box(18, 4.6, 0.25, 0x6e6a63, 0, 2.3, -7.6);
    box(0.25, 4.6, 15, 0x77726a, -9, 2.3, 0);
    box(0.25, 4.6, 15, 0x77726a, 9, 2.3, 0);
    // Dinding depan rendah + kusen pintu masuk
    box(6.4, 1.0, 0.25, 0x6e6a63, -5.8, 0.5, 7.6);
    box(8.4, 1.0, 0.25, 0x6e6a63, 4.8, 0.5, 7.6);
    box(0.18, 3.4, 0.3, 0x9aa0a6, -2.6, 1.7, 7.6);
    box(0.18, 3.4, 0.3, 0x9aa0a6, -0.4, 1.7, 7.6);
    box(2.4, 0.18, 0.3, 0x9aa0a6, -1.5, 3.45, 7.6);

    const labelSprite = (text) => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 96;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = 'rgba(18,16,28,0.88)';
      const r = 26;
      ctx.beginPath();
      ctx.moveTo(r, 4); ctx.lineTo(512 - r, 4); ctx.quadraticCurveTo(508, 4, 508, r);
      ctx.lineTo(508, 96 - r); ctx.quadraticCurveTo(508, 92, 512 - r, 92);
      ctx.lineTo(r, 92); ctx.quadraticCurveTo(4, 92, 4, 96 - r);
      ctx.lineTo(4, r); ctx.quadraticCurveTo(4, 4, r, 4); ctx.fill();
      ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 40px Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 50);
      const tex = new THREE.CanvasTexture(cv);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
      sp.scale.set(2.5, 0.47, 1);
      sp.renderOrder = 10;
      return sp;
    };

    const pickables = [];
    this.RACKS.forEach((rack) => {
      const g = new THREE.Group();
      g.position.set(rack.x, 0, rack.z);
      g.rotation.y = rack.rot;
      scene.add(g);
      const depth = 0.85;
      // Rangka besi: 4 tiang + papan tiap tingkat
      const steel = 0x7d848c;
      [[-rack.len / 2, -depth / 2], [rack.len / 2, -depth / 2], [-rack.len / 2, depth / 2], [rack.len / 2, depth / 2]]
        .forEach(([px, pz]) => box(0.09, rack.h, 0.09, steel, px, rack.h / 2, pz, g));
      const levels = 4;
      for (let i = 0; i < levels; i++) {
        const y = 0.18 + (rack.h - 0.36) * (i / (levels - 1));
        box(rack.len, 0.07, depth, 0x9aa0a6, 0, y, 0, g);
        // Kotak sepatu berderet di atas papan (warna brand dari video)
        const n = Math.max(3, Math.floor(rack.len / 0.62));
        for (let j = 0; j < n; j++) {
          const bx = -rack.len / 2 + 0.35 + j * ((rack.len - 0.7) / Math.max(1, n - 1));
          const shade = new THREE.Color(rack.color).offsetHSL(0, 0, ((j * 7 + i * 3) % 5 - 2) * 0.025);
          const b = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.72),
            new THREE.MeshStandardMaterial({ color: shade, roughness: 0.9 }));
          b.position.set(bx, y + 0.21, 0);
          b.userData.rack = rack;
          g.add(b);
          pickables.push(b);
        }
      }
      // Tumpukan kotak di atas rak (seperti video: penuh sampai plafon)
      const topN = Math.max(3, Math.floor(rack.len / 0.7));
      for (let j = 0; j < topN; j++) {
        const bx = -rack.len / 2 + 0.4 + j * ((rack.len - 0.8) / Math.max(1, topN - 1));
        const b = box(0.56, 0.36, 0.74, rack.color, bx, rack.h + 0.2, 0, g);
        b.userData.rack = rack;
        pickables.push(b);
      }
      const label = labelSprite(rack.name);
      label.position.set(0, rack.h + 0.85, 0);
      g.add(label);
      // Titik merah melayang (artikel terpilih ada di rak ini)
      const marker = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, roughness: 0.35 }));
      const pin = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 16),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x7f1d1d, roughness: 0.35 }));
      pin.rotation.x = Math.PI;
      pin.position.y = -0.38;
      marker.add(ball); marker.add(pin);
      marker.position.set(rack.x, rack.h + 1.75, rack.z);
      marker.visible = this._marked.has(rack.name);
      scene.add(marker);
      this._markers[rack.name] = marker;
    });

    // Kamera orbit sederhana: drag putar, pinch/wheel/tombol zoom
    let theta = 0.5, phi = 0.92, dist = 21;
    const target = new THREE.Vector3(0, 1.1, -0.4);
    const applyCam = () => {
      phi = Math.max(0.25, Math.min(1.35, phi));
      dist = Math.max(9, Math.min(34, dist));
      camera.position.set(
        target.x + dist * Math.sin(phi) * Math.sin(theta),
        target.y + dist * Math.cos(phi),
        target.z + dist * Math.sin(phi) * Math.cos(theta));
      camera.lookAt(target);
    };
    this._zoom = (f) => { dist *= f; applyCam(); this._kick(); };

    const el = renderer.domElement;
    el.style.touchAction = 'none';
    const pointers = new Map();
    let moved = 0, lastPinch = 0;
    el.addEventListener('pointerdown', (e) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = 0;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!pointers.has(e.pointerId)) return;
      const prev = pointers.get(e.pointerId);
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        theta -= dx * 0.008;
        phi -= dy * 0.006;
        applyCam(); this._kick();
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (lastPinch) { dist *= lastPinch / d; applyCam(); this._kick(); }
        lastPinch = d;
        moved += 10;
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
    el.addEventListener('wheel', (e) => { e.preventDefault(); dist *= e.deltaY > 0 ? 1.09 : 0.92; applyCam(); this._kick(); }, { passive: false });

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
    let last = 0;
    const loop = (t) => {
      this._raf = null;
      const view = document.getElementById('view-lokasi');
      const visible = this.mode === '3d' && view && view.classList.contains('active') && !document.hidden;
      if (!visible) return;
      const pulse = 1 + Math.sin(t / 260) * 0.16;
      Object.values(this._markers).forEach((m) => { if (m.visible) m.scale.set(pulse, pulse, pulse); });
      renderer.render(scene, camera);
      this._frames = (this._frames || 0) + 1;
      if (t - last > 4000 && !Object.values(this._markers).some((m) => m.visible)) return; // diam: berhenti
      last = t;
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
