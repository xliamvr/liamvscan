# Liamvscan — xliamvr · Olympus Forge

Aplikasi all-in-one toko berbasis web oleh **Ilham Maulana Nur Al Rasyid**
(@xliamvr): Home dengan kastil 3D melayang buatan sendiri (dijaga peleton
prajurit patroli), Report untuk laporan Excel, Scan stok per lokasi,
Coming Soon, dan Profil + credit.

Live: https://xliamvr.github.io/liamvscan/ ·
Promo/showcase: https://xliamvr.github.io/liamvscan/promo.html

## Navigasi 5 tab

- **Home** — judul LIAMVSCAN (OLYMPUS FORGE · XLIAMVR), placeholder logo
  kosong siap diisi logo Liam, chip statistik nyata (artikel master,
  terhitung/sistem, kamus barcode), saklar tema Olympus/Tartarus, dan
  kastil 3D prosedural mengambang di tengah area yang polos (bob
  naik-turun, bayangan lembut, batu melayang, awan lewat, bendera
  berkibar, peleton prajurit patroli + penjaga gerbang; bisa digeser,
  orb-nya berdenyut saat scan berhasil), sapaan, progres hitung, dan
  jalan pintas menu.
- **Report** — hero kastil, kartu metrik gauge artikel klop + grafik pcs
  per lokasi (data scan nyata), Report Center dengan alur
  Tempel Excel → Pilih Logika → Export Excel Hasil dan chip
  Sales/Qty/SM/Sortir Artikel/Per Brand/Per Bulan, analytics donat
  klop/selisih/belum scan, dan ringkasan per-lokasi.
  Logika sales/sortir **belum dibangun**: menunggu contoh file Excel dan
  aturan hitung dari Liam. File yang ditempel saat ini hanya dibaca untuk
  pratinjau kolom (nama sheet, jumlah baris, judul kolom) di perangkat
  pengguna — tidak diunggah dan tidak dihitung sebagai sales.
- **Scan** (orb menyala di tengah menu lengkung) — scanner barcode kamera
  (html5-qrcode, mode Auto/Single, senter, bunyi + getar), input manual,
  kartu hasil scan, kartu metrik lokasi, cari/filter artikel, sesi
  per-lokasi (nomor lokasi, pemeriksa, no document, tanggal), import
  master stok & kamus barcode, export CSV ICC + audit Excel + backup
  kamus, kelola kamus, dan reset data.
- **Coming Soon** — halaman penanda fitur berikutnya yang sedang
  disiapkan, tanpa janji fitur/tanggal.
- **Profil** — banner kastil, placeholder logo kosong, Ilham Maulana Nur
  Al Rasyid, Owner & CEO Olympus Forge · @xliamvr, pilihan tema, kode
  toko, nama operator, menu saran & permintaan fitur (nanti), versi, dan
  blok credit.

Menu bawah berbentuk lengkung kaca melayang: empat tombol mengikuti
lengkungan atas (Home, Report, Coming Soon, Profil) dan orb **SCAN**
menyala di bawah tengah. Font Plus Jakarta Sans (isi) + Sora (judul/angka), transisi halus,
dan menghormati `prefers-reduced-motion`.

## Model 3D buatan sendiri

Kastil di Home adalah model prosedural Three.js yang dibangun dari kode
di `js/kingdom3d.js` — bukan file model dari internet. Bentuknya kastil
multi-menara terinspirasi gaya kastil isometrik game strategi (referensi
gaya dari Liam, tanpa menyalin asetnya): dinding benteng bersudut dengan
crenellation, 5 menara kerucut beda tinggi, keep tengah tertinggi,
bendera berkibar, gerbang depan, jendela bercahaya, pohon pinus, kristal,
awan, partikel, dan peleton prajurit kecil (zirah, helm berplume, tombak,
perisai) yang patroli mengelilingi benteng plus dua penjaga gerbang — di
pulau yang jelas mengambang dengan bob naik-turun, bayangan lembut di
bawahnya, dan batu-batu kecil melayang. Tema Olympus gold + putih: batu
krem hangat, atap/bendera antique gold dengan tone mapping filmik agar
tidak silau. Tema Tartarus ungu gelap: batu gelap, atap
ungu, kristal ungu menyala. Saklar tema mengganti palet tanpa ganti file. Render dijeda
saat tab Home tidak aktif atau halaman tersembunyi (hemat baterai). Bila
WebGL/Three.js gagal dimuat, gambar kerajaan OLF
(`assets/kingdoms/olympus.webp` / `tartarus.webp`) ditampilkan sebagai
fallback. Three.js r128 (MIT) ditanam lokal di `js/vendor/three.min.js`
dan ikut ter-cache service worker, jadi kastil tampil tanpa CDN dan saat
offline; watchdog piksel membuktikan frame 3D benar-benar terlukis,
selain itu gambar fallback yang tampil — area tengah tidak pernah kosong.

Catatan iPhone: scanner berjalan di Safari iOS (Chrome/Firefox iOS 15.1+),
buka langsung di Safari bukan browser dalam aplikasi chat. Senter tidak
bisa dikontrol browser iOS (batasan Apple), jadi tombol Flash tidak
berpengaruh di iPhone.

## Tema

| Preset | `data-theme` | Karakter |
| --- | --- | --- |
| Olympus | `olympus` | Gold + putih (bawaan) |
| Tartarus | `tartarus` | Ungu gelap |

Pilihan tersimpan di `localStorage` (`liamvscan_theme`). Nilai lama
dimigrasikan aman: `dark`/`light` → `olympus`, `accent`/`asgard` → `tartarus`. Semua warna
mengalir dari CSS Variables di `css/themes.css`; jangan hardcode warna di
file lain.

## Data

Data scan tersimpan lokal di perangkat (`localStorage`, key
`liamvscan_*_v11` — format tidak berubah dari v2.2, data lama tetap
terbaca). Tidak ada server dan tidak ada data toko yang masuk ke
repository publik ini; repo hanya berisi kode.

## Struktur folder

```
index.html            Aplikasi utama (Home / Report / Scan / Coming Soon / Profil)
promo.html            Halaman promo/showcase
manifest.json         Manifest PWA
sw.js                 Service worker (network-first + fallback offline)
css/
  themes.css          Theme engine: olympus (gold-putih) / tartarus (ungu)
  style.css           Gaya aplikasi utama (arc nav, orb, kartu metrik)
  promo.css           Gaya halaman promo
js/
  theme.js            Saklar kerajaan/tema + migrasi nilai lama
  db.js               Database lokal (artikel, kamus, lokasi, konfigurasi)
  excel.js            Import/export Excel & CSV ICC
  scanner.js          Kamera barcode + bunyi/getar
  kingdom3d.js        Kastil 3D prosedural melayang + peleton penjaga
  app.js              UI & logika aplikasi utama
  promo.js            Audio & motion halaman promo
assets/logo.webp      Logo resmi Liam / Olympus Forge (mata-kompas emas-ungu)
assets/icons/         Ikon PWA dari logo resmi (192, 512, maskable, apple-touch, favicon)
assets/kingdoms/      Gambar kastil OLF (fallback 3D & banner Profil)
```

## Menjalankan lokal

Butuh server statis (kamera dan service worker tidak jalan dari `file://`):

```
python3 -m http.server 8000
# buka http://localhost:8000
```

Kamera hanya aktif di `localhost` atau HTTPS.

## Rilis

Situs diterbitkan dari branch `main` lewat GitHub Pages. Setiap rilis:
naikkan query versi aset (`?v=312`) di HTML dan `CACHE_NAME` di `sw.js`
agar perangkat mengambil file terbaru.

## Lisensi & pemilik

© 2026 xliamvr (Ilham Maulana Nur Al Rasyid). All Rights Reserved.
Project ID: `com.xliamvr.scan` · Versi 3.1.2
