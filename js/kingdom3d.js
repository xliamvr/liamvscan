// ============================================================================
// LIAMVSCAN KINGDOM 3D — kastil prosedural buatan sendiri (Three.js).
// Terinspirasi gaya kastil isometrik game strategi (referensi dari Liam,
// tanpa menyalin asetnya): dinding benteng bersudut dengan crenellation,
// 5 menara kerucut beda tinggi, keep tengah tertinggi, bendera berkibar,
// gerbang depan, jendela bercahaya, pohon pinus, dan kristal — semua
// dibangun dari kode di pulau melayang. Olympus = batu terang, atap
// emas. Olympus = gold + putih (batu putih, atap/bendera emas).
// Tartarus = batu gelap, atap ungu, kristal ungu menyala. Kastil jelas
// MENGAMBANG (bob naik-turun, bayangan lembut di bawah, batu kecil
// melayang, awan lewat) dan dijaga PELETON prajurit kecil yang patroli
// mengelilingi benteng + dua penjaga gerbang. Bisa digeser untuk memutar.
// Render dijeda saat tab Home tidak aktif / halaman tersembunyi (hemat
// baterai). Bila WebGL/Three.js gagal, fallback gambar kerajaan tampil.
// ============================================================================

const LiamKingdom3D = {
  started: false,
  failed: false,
  active: true,
  _setKingdom: null,
  _pulse: null,
  _kick: null,
  _resize: null,
  _fail: null,

  init() {
    const holder = document.getElementById('kingdom3d');
    if (!holder || this.started) return;
    this.started = true;

    const fail = () => {
      if (this.failed) return;
      this.failed = true;
      holder.classList.remove('kingdom-3d-ready');
      holder.classList.add('kingdom-fallback');
      holder.querySelectorAll('canvas').forEach((c) => c.remove());
      const note = document.getElementById('kingdom3dNote');
      if (note) note.hidden = false;
    };
    this._fail = fail;

    if (typeof THREE === 'undefined') return fail();

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      return fail();
    }
    if (!renderer || !renderer.domElement) return fail();

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xf7f0dd, 17, 38);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(8.2, 6.0, 11.2);
    camera.lookAt(0, 1.35, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    // Tone mapping filmik agar dinding krem & atap emas tidak blown-out
    // (v3.1.1 tanpa tone mapping terlihat silau di HP). Eksposur per tema
    // diatur di _setKingdom.
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.78;
    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      fail();
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    holder.appendChild(renderer.domElement);

    const resize = () => {
      const w = holder.clientWidth || 320;
      const h = holder.clientHeight || 300;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    this._resize = resize;
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 120));

    const hemi = new THREE.HemisphereLight(0xfff2d8, 0xcbb489, 0.5);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffe2ae, 0.92);
    sun.position.set(6, 11, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);
    const rim = new THREE.PointLight(0xc9a24b, 0.75, 26);
    rim.position.set(-7, 3.5, -5);
    scene.add(rim);
    const core = new THREE.PointLight(0xffc766, 0.65, 13);
    core.position.set(0, 4.2, 2.6);
    scene.add(core);

    const mats = {
      stone: new THREE.MeshStandardMaterial({ color: 0xe7d7b4, roughness: 0.85, metalness: 0.05 }),
      stoneDark: new THREE.MeshStandardMaterial({ color: 0xc3a878, roughness: 0.9, metalness: 0.04 }),
      roof: new THREE.MeshStandardMaterial({ color: 0x9a741f, roughness: 0.5, metalness: 0.3 }),
      gold: new THREE.MeshStandardMaterial({ color: 0xa8842c, roughness: 0.38, metalness: 0.7, emissive: 0x241800 }),
      flag: new THREE.MeshStandardMaterial({ color: 0xb9923f, roughness: 0.65, side: THREE.DoubleSide, emissive: 0x1c1200 }),
      glow: new THREE.MeshStandardMaterial({ color: 0xffe9a8, emissive: 0xc9973f, emissiveIntensity: 0.95, roughness: 0.3 }),
      rock: new THREE.MeshStandardMaterial({ color: 0x97835f, roughness: 0.95, flatShading: true }),
      grass: new THREE.MeshStandardMaterial({ color: 0xd3bf92, roughness: 0.92 }),
      cloud: new THREE.MeshStandardMaterial({ color: 0xefe3c8, roughness: 1, transparent: true, opacity: 0.55 }),
      trunk: new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 0.9 }),
      leaf: new THREE.MeshStandardMaterial({ color: 0x67763f, roughness: 0.88, flatShading: true }),
      armor: new THREE.MeshStandardMaterial({ color: 0xcdb27f, roughness: 0.45, metalness: 0.55 }),
      skin: new THREE.MeshStandardMaterial({ color: 0xe8b98a, roughness: 0.8 })
    };

    const kingdom = new THREE.Group();
    scene.add(kingdom);
    const mesh = (geo, mat, x, y, z, parent) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = true;
      m.receiveShadow = true;
      (parent || kingdom).add(m);
      return m;
    };
    const flags = [];
    const addFlag = (x, y, z, scale = 1) => {
      mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.85 * scale, 8), mats.gold, x, y + 0.42 * scale, z);
      const flag = mesh(new THREE.PlaneGeometry(0.62 * scale, 0.34 * scale, 6, 1), mats.flag,
        x + 0.32 * scale, y + 0.68 * scale, z);
      flag.castShadow = false;
      flags.push(flag);
      return flag;
    };
    const addWindow = (x, y, z, ry = 0) => {
      const win = mesh(new THREE.BoxGeometry(0.16, 0.3, 0.05), mats.glow, x, y, z);
      win.rotation.y = ry;
      win.castShadow = false;
      return win;
    };

    // ---- Pulau melayang ----
    mesh(new THREE.CylinderGeometry(4.65, 3.8, 0.62, 10), mats.grass, 0, -0.32, 0);
    const under = mesh(new THREE.ConeGeometry(3.7, 3.5, 10), mats.rock, 0, -2.35, 0);
    under.rotation.x = Math.PI;
    under.rotation.y = 0.3;
    mesh(new THREE.CylinderGeometry(4.8, 4.8, 0.18, 10), mats.stoneDark, 0, -0.7, 0);
    // Pelataran batu di dalam benteng
    mesh(new THREE.CylinderGeometry(3.35, 3.45, 0.16, 10), mats.stoneDark, 0, 0.06, 0);

    // ---- Dinding benteng bersudut + crenellation ----
    const wallR = 3.05;
    const segments = 10;
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const x = Math.sin(a) * wallR;
      const z = Math.cos(a) * wallR;
      const isGate = i === 0; // sisi depan (+Z) jadi gerbang
      if (isGate) continue;
      const segLen = 2 * wallR * Math.tan(Math.PI / segments) + 0.12;
      const wall = mesh(new THREE.BoxGeometry(segLen, 0.92, 0.34), mats.stone, x, 0.56, z);
      wall.rotation.y = a;
      // Crenellation: gigi benteng di atas dinding
      for (let c = -2; c <= 2; c++) {
        const off = c * (segLen / 5.2);
        const tooth = mesh(new THREE.BoxGeometry(0.24, 0.26, 0.36), mats.stoneDark,
          x + Math.cos(a) * off, 1.14, z - Math.sin(a) * off);
        tooth.rotation.y = a;
      }
    }

    // ---- Gerbang depan: dua menara kecil + pintu bercahaya ----
    [-0.78, 0.78].forEach((x) => {
      mesh(new THREE.CylinderGeometry(0.34, 0.42, 1.55, 10), mats.stone, x, 0.85, wallR);
      mesh(new THREE.ConeGeometry(0.52, 0.78, 10), mats.roof, x, 2.0, wallR);
      addWindow(x, 1.15, wallR + 0.36);
    });
    mesh(new THREE.BoxGeometry(1.75, 0.42, 0.4), mats.stoneDark, 0, 1.52, wallR);
    for (let c = -2; c <= 2; c++) {
      mesh(new THREE.BoxGeometry(0.24, 0.26, 0.42), mats.stone, c * 0.36, 1.85, wallR);
    }
    const gateDoor = mesh(new THREE.BoxGeometry(0.82, 1.18, 0.1), mats.glow, 0, 0.68, wallR + 0.08);
    gateDoor.castShadow = false;
    addFlag(0, 1.95, wallR, 0.9);
    // Jalan setapak dari gerbang
    const path = mesh(new THREE.BoxGeometry(0.95, 0.07, 1.5), mats.stoneDark, 0, 0.05, wallR + 0.85);
    path.castShadow = false;

    // ---- Keep tengah (tertinggi) ----
    mesh(new THREE.BoxGeometry(2.05, 2.75, 2.05), mats.stone, 0, 1.5, -0.55);
    mesh(new THREE.BoxGeometry(2.3, 0.3, 2.3), mats.stoneDark, 0, 2.98, -0.55);
    // Turret sudut keep
    [[-1.02, -1.57], [1.02, -1.57], [-1.02, 0.47], [1.02, 0.47]].forEach(([x, z]) => {
      mesh(new THREE.CylinderGeometry(0.27, 0.33, 3.15, 10), mats.stone, x, 1.68, z);
      mesh(new THREE.ConeGeometry(0.42, 0.85, 10), mats.roof, x, 3.68, z);
    });
    // Atap utama kerucut besar + orb + cincin
    mesh(new THREE.ConeGeometry(1.62, 1.55, 4), mats.roof, 0, 3.9, -0.55).rotation.y = Math.PI / 4;
    const orbTop = mesh(new THREE.SphereGeometry(0.3, 24, 18), mats.glow, 0, 5.02, -0.55);
    mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.5, 10), mats.gold, 0, 4.62, -0.55);
    const ring = mesh(new THREE.TorusGeometry(0.54, 0.04, 10, 42), mats.gold, 0, 5.02, -0.55);
    ring.rotation.x = Math.PI / 2.35;
    addFlag(0.62, 4.35, -0.55, 1.05);
    // Jendela keep
    addWindow(0, 2.35, 0.5);
    addWindow(-0.55, 1.65, 0.5);
    addWindow(0.55, 1.65, 0.5);
    addWindow(0, 1.0, 0.5);
    addWindow(1.05, 2.1, -0.55, Math.PI / 2);
    addWindow(-1.05, 2.1, -0.55, -Math.PI / 2);

    // ---- 5 menara kerucut beda tinggi di sudut benteng ----
    const towers = [
      { x: -2.55, z: 1.55, h: 2.5, r: 0.5, flag: true },
      { x: 2.55, z: 1.55, h: 2.15, r: 0.46, flag: false },
      { x: -2.75, z: -1.35, h: 3.05, r: 0.55, flag: true },
      { x: 2.75, z: -1.35, h: 2.7, r: 0.52, flag: true },
      { x: 0, z: -2.95, h: 3.4, r: 0.58, flag: false }
    ];
    towers.forEach((t) => {
      mesh(new THREE.CylinderGeometry(t.r * 0.86, t.r * 1.08, t.h, 12), mats.stone, t.x, t.h / 2 + 0.1, t.z);
      mesh(new THREE.CylinderGeometry(t.r * 1.18, t.r * 1.18, 0.22, 12), mats.stoneDark, t.x, t.h + 0.18, t.z);
      mesh(new THREE.ConeGeometry(t.r * 1.42, t.r * 2.5, 12), mats.roof, t.x, t.h + 0.29 + t.r * 1.25, t.z);
      mesh(new THREE.SphereGeometry(0.11, 14, 10), mats.glow, t.x, t.h + 0.35 + t.r * 2.5, t.z);
      // Jendela menghadap keluar
      const ang = Math.atan2(t.x, t.z);
      addWindow(t.x + Math.sin(ang) * t.r * 0.92, t.h * 0.68, t.z + Math.cos(ang) * t.r * 0.92, ang);
      addWindow(t.x + Math.sin(ang) * t.r * 0.95, t.h * 0.38, t.z + Math.cos(ang) * t.r * 0.95, ang);
      if (t.flag) addFlag(t.x, t.h + 0.3 + t.r * 2.5, t.z, 0.85);
    });

    // ---- Rumah kecil di dalam benteng ----
    [[-1.85, 0.65, 0.5], [1.85, 0.5, -0.4], [-1.6, -1.9, 0.9], [1.7, -2.0, -0.8]].forEach(([x, z, ry]) => {
      const house = new THREE.Group();
      house.position.set(x, 0.12, z);
      house.rotation.y = ry;
      kingdom.add(house);
      mesh(new THREE.BoxGeometry(0.78, 0.62, 0.68), mats.stone, 0, 0.31, 0, house);
      const roofShape = new THREE.Shape();
      roofShape.moveTo(-0.52, 0); roofShape.lineTo(0.52, 0); roofShape.lineTo(0, 0.44); roofShape.closePath();
      mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 0.82, bevelEnabled: false }),
        mats.roof, 0, 0.62, -0.41, house);
      const win = mesh(new THREE.BoxGeometry(0.15, 0.2, 0.05), mats.glow, 0, 0.34, 0.36, house);
      win.castShadow = false;
    });

    // ---- Pohon pinus ----
    const pine = (x, z, s = 1) => {
      mesh(new THREE.CylinderGeometry(0.06 * s, 0.09 * s, 0.5 * s, 8), mats.trunk, x, 0.25 * s, z);
      mesh(new THREE.ConeGeometry(0.4 * s, 1.0 * s, 8), mats.leaf, x, 0.95 * s, z);
      mesh(new THREE.ConeGeometry(0.3 * s, 0.8 * s, 8), mats.leaf, x, 1.42 * s, z);
      mesh(new THREE.ConeGeometry(0.19 * s, 0.55 * s, 8), mats.leaf, x, 1.82 * s, z);
    };
    [[-3.95, 1.9, 1.1], [3.95, 1.7, 1], [-3.6, -0.9, 0.9], [3.65, -1.1, 1.15],
     [-2.2, 3.55, 0.85], [2.3, 3.5, 0.95], [-1.35, -3.9, 1], [1.5, -3.85, 0.9],
     [-4.15, 0.3, 0.8], [4.2, 0.15, 0.85]].forEach(([x, z, s]) => pine(x, z, s));

    // ---- Kristal bercahaya ----
    [[-3.85, -2.2, 1.25], [3.9, -2.4, 1.05], [-2.9, 2.9, 0.8], [3.0, 2.85, 0.9], [0.9, 3.95, 0.7]]
      .forEach(([x, z, s], i) => {
        const c = mesh(new THREE.OctahedronGeometry(0.26 * s), mats.glow, x, 0.42 * s, z);
        c.rotation.y = i * 0.8;
        c.scale.y = 1.9;
        const c2 = mesh(new THREE.OctahedronGeometry(0.16 * s), mats.glow, x + 0.3 * s, 0.26 * s, z + 0.18);
        c2.rotation.set(0.4, i, 0.3);
        c2.scale.y = 1.7;
      });


    // ---- Bayangan lembut di bawah pulau (menegaskan kesan mengambang) ----
    const shadowBlob = new THREE.Mesh(
      new THREE.CircleGeometry(3.9, 36),
      new THREE.MeshBasicMaterial({ color: 0x3a2d10, transparent: true, opacity: 0.2, depthWrite: false })
    );
    shadowBlob.rotation.x = -Math.PI / 2;
    shadowBlob.position.y = -4.85;
    scene.add(shadowBlob);

    // ---- Batu-batu kecil melayang di sekitar kastil ----
    const floatRocks = [];
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + 0.35;
      const r = 5.4 + (i % 3) * 0.75;
      const rock = mesh(new THREE.OctahedronGeometry(0.17 + (i % 4) * 0.06), mats.rock,
        Math.cos(a) * r, -1.7 + (i % 5) * 0.72, Math.sin(a) * r, scene);
      rock.scale.y = 1.55;
      rock.userData = { baseY: rock.position.y, phase: i * 1.37, spin: 0.25 + (i % 3) * 0.16 };
      floatRocks.push(rock);
    }

    // ---- Peleton penjaga: prajurit kecil prosedural ----
    // Badan berzirah, helm kerucut berplume, tombak, dan perisai.
    const makeGuard = () => {
      const g = new THREE.Group();
      const body = mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.46, 10), mats.armor, 0, 0.42, 0, g);
      body.castShadow = true;
      mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.12, 10), mats.gold, 0, 0.2, 0, g); // sabuk/skirt zirah
      mesh(new THREE.SphereGeometry(0.135, 14, 10), mats.skin, 0, 0.78, 0, g); // kepala
      mesh(new THREE.ConeGeometry(0.17, 0.3, 10), mats.gold, 0, 0.98, 0, g); // helm
      const plume = mesh(new THREE.BoxGeometry(0.05, 0.2, 0.3), mats.flag, 0, 1.08, -0.03, g);
      plume.castShadow = false;
      // Kaki kecil
      [-0.08, 0.08].forEach((x) => {
        mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 8), mats.stoneDark, x, 0.1, 0, g);
      });
      // Tombak di tangan kanan (grup agar bisa berayun)
      const spear = new THREE.Group();
      spear.position.set(0.24, 0.55, 0.05);
      g.add(spear);
      mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.25, 8), mats.trunk, 0, 0.42, 0, spear);
      mesh(new THREE.ConeGeometry(0.06, 0.24, 8), mats.glow, 0, 1.16, 0, spear);
      // Perisai di tangan kiri
      const shield = new THREE.Group();
      shield.position.set(-0.25, 0.48, 0.1);
      g.add(shield);
      const shieldPlate = mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.06, 6), mats.gold, 0, 0, 0, shield);
      shieldPlate.rotation.x = Math.PI / 2;
      mesh(new THREE.SphereGeometry(0.07, 12, 8), mats.glow, 0, 0, 0.06, shield);
      g.userData = { spear, shield, plume };
      return g;
    };
    // Patroli berbaris mengelilingi benteng di tepi pulau.
    const patrol = [];
    const PATROL_COUNT = 8;
    for (let i = 0; i < PATROL_COUNT; i++) {
      const guard = makeGuard();
      guard.scale.setScalar(1.18);
      kingdom.add(guard);
      patrol.push({ guard, offset: (i / PATROL_COUNT) * Math.PI * 2 });
    }
    // Dua penjaga gerbang, berdiri menghadap keluar.
    const gateGuards = [-1.35, 1.35].map((x) => {
      const guard = makeGuard();
      guard.scale.setScalar(1.3);
      guard.position.set(x, 0.12, wallR + 0.55);
      kingdom.add(guard);
      return guard;
    });
    const placePatrol = (t) => {
      patrol.forEach(({ guard, offset }, i) => {
        const a = offset + t * 0.14;
        const r = 3.95;
        guard.position.set(Math.sin(a) * r, 0.12 + Math.abs(Math.sin(t * 5.2 + i * 1.1)) * 0.055, Math.cos(a) * r);
        guard.rotation.y = a + Math.PI / 2; // menghadap arah jalan (tangen)
        guard.rotation.z = Math.sin(t * 5.2 + i * 1.1) * 0.045;
        guard.userData.spear.rotation.x = Math.sin(t * 5.2 + i * 1.1) * 0.16;
        guard.userData.shield.rotation.x = Math.sin(t * 5.2 + i * 1.1 + Math.PI) * 0.1;
        guard.userData.plume.rotation.x = Math.sin(t * 6 + i) * 0.14;
      });
      gateGuards.forEach((guard, i) => {
        guard.position.y = 0.12 + Math.abs(Math.sin(t * 2.1 + i * 2.4)) * 0.03;
        guard.userData.spear.rotation.x = Math.sin(t * 2.1 + i * 2.4) * 0.07;
        guard.userData.plume.rotation.x = Math.sin(t * 3 + i * 2) * 0.1;
      });
    };
    placePatrol(0);

    // ---- Awan ----
    const clouds = [];
    [[-4.1, -1.25, 1.5], [4.0, -1.45, 0.9], [0, -1.85, 2.9], [-2.6, -2.0, -2.4], [2.9, -1.9, -2.6]]
      .forEach((p) => {
        const g = new THREE.Group();
        g.position.set(p[0], p[1], p[2]);
        for (let i = 0; i < 5; i++) {
          const sm = new THREE.Mesh(
            new THREE.SphereGeometry(0.42 + Math.random() * 0.3, 16, 12), mats.cloud);
          sm.position.set((i - 2) * 0.42, Math.random() * 0.16, Math.random() * 0.3 - 0.15);
          sm.scale.y = 0.55;
          g.add(sm);
        }
        g.userData.baseX = p[0];
        kingdom.add(g);
        clouds.push(g);
      });

    // ---- Partikel cahaya ----
    const pGeo = new THREE.BufferGeometry();
    const pts = [];
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3.8 + Math.random() * 4.8;
      pts.push(Math.cos(a) * r, -1.4 + Math.random() * 7.2, Math.sin(a) * r);
    }
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0xffe9a8, size: 0.055, transparent: true, opacity: 0.85
    }));
    scene.add(particles);

    // ---- Interaksi geser untuk memutar ----
    let targetRot = 0.62;
    let rot = 0.62;
    let dragging = false;
    let lastX = 0;
    let vel = 0;
    holder.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      vel = 0;
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      targetRot += dx * 0.012;
      vel = dx * 0.012;
    });
    window.addEventListener('pointerup', () => { dragging = false; });

    // Denyut orb saat scan berhasil (dipanggil LiamApp).
    let pulseUntil = 0;
    this._pulse = () => { pulseUntil = performance.now() + 900; };

    const clock = new THREE.Clock();
    let rafId = null;
    const tick = () => {
      rafId = null;
      if (!this.active || document.hidden) return; // jeda: hemat baterai
      rafId = requestAnimationFrame(tick);
      const t = clock.getElapsedTime();
      if (!dragging && !reducedMotion) {
        targetRot += 0.0032 + vel;
        vel *= 0.94;
      }
      rot += (targetRot - rot) * 0.07;
      kingdom.rotation.y = rot;
      const bob = reducedMotion ? 0 : Math.sin(t * 0.85);
      kingdom.position.y = bob * 0.3;
      kingdom.rotation.z = reducedMotion ? 0 : Math.sin(t * 0.55) * 0.018;
      kingdom.rotation.x = reducedMotion ? 0 : Math.cos(t * 0.48) * 0.012;
      // Bayangan mengecil/memudar saat kastil naik, membesar saat turun.
      const shScale = 1 - bob * 0.09;
      shadowBlob.scale.set(shScale, shScale, 1);
      shadowBlob.material.opacity = 0.2 - bob * 0.045;
      if (!reducedMotion) {
        floatRocks.forEach((rock) => {
          rock.position.y = rock.userData.baseY + Math.sin(t * 0.9 + rock.userData.phase) * 0.22;
          rock.rotation.y = t * rock.userData.spin + rock.userData.phase;
          rock.rotation.x = Math.sin(t * 0.6 + rock.userData.phase) * 0.35;
        });
        placePatrol(t);
      }
      ring.rotation.z = reducedMotion ? 0 : t * 0.7;
      const pulse = performance.now() < pulseUntil ? 0.35 : 0;
      orbTop.scale.setScalar(1 + (reducedMotion ? 0 : Math.sin(t * 2.4) * 0.08) + pulse);
      core.intensity = 0.65 + pulse * 1.6;
      if (!reducedMotion) {
        // Bendera berkibar: gelombang sederhana pada bidang bendera.
        flags.forEach((flag, i) => {
          flag.rotation.y = Math.sin(t * 3.2 + i * 1.4) * 0.38;
          flag.rotation.z = Math.sin(t * 4.1 + i * 2.1) * 0.08;
          flag.scale.x = 1 + Math.sin(t * 5 + i * 1.7) * 0.07;
        });
        clouds.forEach((c, i) => { c.position.x = c.userData.baseX + Math.sin(t * 0.22 + i * 1.7) * 0.85; });
        particles.rotation.y = t * 0.035;
      }
      renderer.render(scene, camera);
      if (!verified) verifyFrame();
    };
    // Buktikan frame benar-benar terlukis (bukan canvas transparan):
    // baca piksel segera setelah render. Bila 40 frame tetap kosong,
    // tampilkan gambar fallback — area tengah tidak boleh kosong.
    let verified = false;
    let verifyFrames = 0;
    const verifyFrame = () => {
      verifyFrames += 1;
      try {
        const gl = renderer.getContext();
        const w = gl.drawingBufferWidth;
        const h = gl.drawingBufferHeight;
        if (w > 4 && h > 4) {
          const px = new Uint8Array(4);
          let lit = 0;
          for (let i = 0; i < 64; i += 1) {
            const x = Math.floor(((i % 8) + 0.5) * w / 8);
            const y = Math.floor((Math.floor(i / 8) + 0.5) * h / 8);
            gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            if (px[3] > 12) lit += 1;
          }
          if (lit >= 4) {
            verified = true;
            holder.classList.add('kingdom-3d-ready');
            return;
          }
        }
      } catch (e) { /* lanjut ke batas frame */ }
      if (verifyFrames >= 40) fail();
    };
    const kick = () => { if (rafId === null && this.active && !document.hidden) tick(); };
    this._kick = kick;
    document.addEventListener('visibilitychange', kick);
    kick();

    // ---- Palet kerajaan ----
    const palettes = {
      olympus: {
        stone: 0xe7d7b4, stoneDark: 0xc3a878, roof: 0x9a741f, gold: 0xa8842c,
        flag: 0xb9923f, glow: 0xffe9a8, emissive: 0xc9973f, grass: 0xd3bf92,
        leaf: 0x67763f, rock: 0x97835f, armor: 0xcdb27f,
        rim: 0xc9a24b, fog: 0xf3ead2, hemiSky: 0xfff2d8, hemiGround: 0xcbb489,
        shadow: 0x3a2d10, exposure: 0.78
      },
      tartarus: {
        stone: 0x4a4468, stoneDark: 0x322c4e, roof: 0x5b21b6, gold: 0xc4b5fd,
        flag: 0xa78bfa, glow: 0xe9d5ff, emissive: 0xa855f7, grass: 0x2c2a72,
        leaf: 0x2b3a8f, rock: 0x3b3560, armor: 0x6d639e,
        rim: 0xa78bfa, fog: 0x0d0a26, hemiSky: 0xd6cff5, hemiGround: 0x1a1542,
        shadow: 0x05030f, exposure: 1.05
      }
    };
    this._setKingdom = (k) => {
      const p = palettes[k] || palettes.olympus;
      mats.stone.color.setHex(p.stone);
      mats.stoneDark.color.setHex(p.stoneDark);
      mats.roof.color.setHex(p.roof);
      mats.gold.color.setHex(p.gold);
      mats.flag.color.setHex(p.flag);
      mats.glow.color.setHex(p.glow);
      mats.glow.emissive.setHex(p.emissive);
      mats.grass.color.setHex(p.grass);
      mats.leaf.color.setHex(p.leaf);
      mats.rock.color.setHex(p.rock);
      mats.armor.color.setHex(p.armor);
      hemi.color.setHex(p.hemiSky);
      hemi.groundColor.setHex(p.hemiGround);
      shadowBlob.material.color.setHex(p.shadow);
      rim.color.setHex(p.rim);
      scene.fog.color.setHex(p.fog);
      particles.material.color.setHex(p.glow);
      renderer.toneMappingExposure = p.exposure || 0.9;
      if (!this.active) renderer.render(scene, camera);
    };
    if (window.LiamTheme) this._setKingdom(LiamTheme.kingdom());
    window.addEventListener('liamthemechange', () => {
      if (window.LiamTheme) this._setKingdom(LiamTheme.kingdom());
    });
  },

  // Dipanggil LiamApp saat pindah tab: render hanya saat Home tampil.
  setActive(on) {
    this.active = !!on;
    if (this.active) {
      if (this._resize) this._resize();
      if (this._kick) this._kick();
    }
  },

  pulse() {
    if (this._pulse) this._pulse();
  }
};

window.LiamKingdom3D = LiamKingdom3D;
