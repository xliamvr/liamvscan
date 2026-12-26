# Liamvscan — xliamvr · Olympus Forge

Aplikasi all-in-one toko berbasis web oleh **Ilham Maulana Nur Al Rasyid**
(@xliamvr): Home dengan kastil 3D melayang buatan sendiri (dijaga peleton
prajurit patroli), Report untuk laporan Excel, denah Lokasi + cari artikel,
Scan stok per lokasi, dan Profil + credit.

Live: https://xliamvr.github.io/liamvscan/ ·
Promo/showcase: https://xliamvr.github.io/liamvscan/promo.html

## Navigasi 5 tab

- **Home** — judul LIAMVSCAN berfont fantasi emas (OLYMPUS FORGE · XLIAMVR), logo
  resmi mata-kompas emas-ungu, chip statistik nyata (artikel master,
  terhitung/sistem, kamus barcode), saklar tema Olympus/Tartarus, dan
  kastil 3D prosedural mengambang di tengah area yang polos (bob
  naik-turun, bayangan lembut, batu melayang, awan lewat, bendera
  berkibar, peleton prajurit patroli + penjaga gerbang; bisa digeser,
  orb-nya berdenyut saat scan berhasil), sapaan, progres hitung, dan
  jalan pintas menu.
- **Report** — hub kartu menu tertata: **Sales YKN**, **Analisa BPA MTD YTD**,
  **Broken Size**, **IL SSFE** (MSR 3 bulan + EOH), **Final Stock Opname**
  (PLU per brand dari export stok; FLOOR bisa diisi dari hasil scan), dan **Ringkasan Stok
  Opname** (hero kastil, kartu metrik gauge artikel klop + grafik pcs per
  lokasi dari data scan nyata). Ketuk kartu untuk membuka sub-halamannya,
  tombol kembali untuk balik ke hub; hasil upload tetap bertahan di DOM.
  analytics donat klop/selisih/belum scan, dan ringkasan per-lokasi.
  Panel merchandise menerima dua file laporan (.xls/.xlsx/.csv):
  File 1 periode 10 harian menghasilkan Tabel 1 sales per brand
  (BRAND | RP | QTY + TOTAL, brand tanpa penjualan ditulis 0) yang
  diverifikasi persis terhadap Grand Total laporan; File 2 periode
  bulan berjalan menghasilkan Tabel 2 best seller 3 teratas per brand
  (grup model+warna = kode artikel tanpa 3 karakter terakhir ukuran,
  seri qty diurutkan total Rp dan artikel tersingkir dicatat, ukuran
  diturunkan dari akhiran kode). Hasil bisa di-export ke Excel
  (sheet Tabel1/BestSeller/Catatan) atau disalin sebagai teks siap
  tempel. File laporan hanya diproses lokal di perangkat pengguna —
  tidak disimpan, tidak diunggah, dan tidak masuk repository.
  Panel **Analisa MTD YTD** (logika sementara/test awal, logika lebih
  dalam menyusul) menerima File MTD (merchandise bulan ini) dan File TY
  (merchandise Jan–bulan berjalan), lalu menghasilkan tabel Brand
  (QTY + Sales, urutan template BPA) dan Kategori dari Division
  (Apparel/Footwear/Accessories/Sports Equipment/Bags) untuk sheet
  BPA MTD/YTD SS Non LC, dengan verifikasi terhadap Grand Total laporan.
  Brand kosong/"0" dihitung masuk brand dari awalan kode artikel
  (SKE/REE/AIW/DIA/PMA/ASC/LOT) dan dicatat transparan di panel
  peringatan; division kosong/"0" tidak masuk tabel kategori dan
  selisih kategori vs Grand Total dijelaskan (keputusan Liam).
  Export Excel bernama `Analisa Mtd Ytd.xlsx` (2 sheet BPA MTD/YTD
  SS Non LC) plus salin teks ringkasan.
  Panel **Broken Size** menerima satu file Stock Position Report
  (.xls/.xlsx/.csv, data mulai baris 3, tanggal periode dari header
  file): ART = kode sebelum " / " dibuang 6 karakter terakhir bila
  panjang > 13, SIZE COUNT = baris per ART qty > 0, batas Broken
  FOOTWEAR 3 / APPAREL 2 / ACCESSORIES 2 / BAGS 3 / SPORTS EQUIPMENT 4.
  Hasil blok per kategori (SKU & Qty Broken/Not Broken per brand,
  persen, EOH, IL kosong) terverifikasi ke Grand Total laporan;
  kategori di luar daftar diperingatkan, tidak ditebak. Export
  `Broken Size SSFE [tanggal].xlsx` 3 sheet (Broken Size Print di
  depan siap print A4, Stock Mentah, Broken Generate) dengan semua
  angka rumus Excel hidup, plus salin teks ringkasan. Export ditulis
  penulis OOXML kecil buatan sendiri (`js/xlsx-writer.js`, tanpa library
  tambahan) supaya styling (header navy/biru, garis tabel, Grand Total
  abu, IL kuning), page setup A4 fit 1 halaman lebar, page break antar
  kategori, dan footer periode + nomor halaman benar-benar tertulis di
  file — SheetJS Community Edition mengabaikan semuanya saat menulis.
- **Absensi** (kartu di Home, ringkasan shift hari ini + besok di Home) —
  kalender shift Pagi/Middle/Siang/Libur yang bisa diisi manual per tanggal
  (jam per shift bisa diatur), tombol Masuk/Pulang mencatat jam asli +
  koreksi, rekap bulan + export Excel + salin ringkasan. Upload Excel
  jadwal toko (.xls/.xlsx/.csv) dibaca heuristik (roster nama x tanggal
  1-31, kolom Tanggal + Shift, sel tanggal Excel asli; kode P/M/S/L dan
  jam "08.00-16.00") dengan pratijau wajib sebelum diterapkan; sel tak
  dikenali ditampilkan apa adanya, tidak ditebak. Upload gambar jadwal
  hanya acuan visual selama panel terbuka (OCR menyusul setelah contoh
  asli). Data di kunci localStorage terpisah `liamvscan_absensi_v1`.
  Panel **IL SSFE** menerima MSR merchandise 3 bulan + EOH Stock
  Position: per Brand+Division Sales 3 bulan, Avg (÷3), EOH Qty,
  IL = EOH ÷ Avg Qty (kosong bila penjualan 0), ringkasan division +
  TOTAL. Kolom Qty/Nilai EOH dideteksi dari harga×qty=nilai (format
  baru G/H/I, lama F/G/H) dan ditampilkan; verifikasi Grand Total
  kedua file; peringatan rentang bukan 3 bulan penuh, EOH jauh dari
  akhir MSR, brand/division baru. Export `IL SSFE.xlsx` 3 sheet
  (IL SSFE siap print A4 landscape fit 1 halaman, MSR 3 BLN, EOH)
  rumus SUMIFS hidup via penulis OOXML sendiri.
  Panel **Final Stock Opname** menerima export stok Crystal: artikel =
  kode sebelum "/" tanpa 3 karakter terakhir (size digabung), deskripsi
  dipotong sampai kurung musim, DISC dari 3 digit terakhir harga, PLU per
  brand ARTIKEL|DESCRIPTION|PRICE|DISC|QTY|FLOOR|STORAGE|SELISIH rumus
  hidup (kosong bila FLOOR/STORAGE kosong, minus merah plus biru), TOTAL
  SUM, export per brand atau semua brand satu workbook, A4 landscape fit
  1 halaman lebar, judul+header ulang tiap halaman. Saklar "Isi FLOOR
  dari hasil scan" menggabungkan sesi scan per artikel ke FLOOR.
  Push notifikasi pengingat belum aktif; jam pengingat baru tersimpan lokal.
- **Scan** (orb menyala di tengah menu lengkung) — scanner barcode kamera
  (html5-qrcode, mode Auto/Single, senter, bunyi + getar), input manual,
  kartu hasil scan, kartu metrik lokasi, cari/filter artikel, sesi
  per-lokasi (nomor lokasi, pemeriksa, no document, tanggal), import
  master stok & kamus barcode, export CSV ICC + audit Excel + backup
  kamus, kelola kamus, dan reset data.
- **Lokasi** — toggle Denah 2D / Gudang 3D (model prosedural dikoreksi dari video gudang 26 Des 2026 mengikuti rute lorong: Diadora/Airwalk/Puma, Triset/Watchout, apparel/tas, Skechers/Lotto, Laviola; rak bernama STORAGE-DIA/AIW/PUM/TRI/WAT/APP/BAG/SKE/LOT/LAV-01 dst, pola penampang depan 1-2-1 bertambah belakang 1-2-2-2-1, rak tengah nyatu punggung-punggungan, ukuran perkiraan menunggu map arsitek); denah toko skematik dari atas: blok-blok rak dari daftar
  lokasi yang ada (nama + jumlah artikel/pcs terhitung), ketuk blok untuk
  detail isi dan menjadikannya lokasi aktif scan. Kolom pencarian artikel
  (nama, kode, atau barcode lewat kamus) menandai posisi artikel dengan
  titik merah berdenyut di denah + kartu penjelasan (stok sistem, total
  terhitung, qty per lokasi). Artikel yang belum terhitung bisa
  ditetapkan "lokasi asal"-nya (tersimpan di key localStorage terpisah
  `liamvscan_home_loc_v1`); pencarian berikutnya menandai lokasi asal itu.
  Denah bersifat skematik mengikuti daftar lokasi, bukan denah fisik toko.
- **Profil** — banner kastil, logo resmi, Ilham Maulana Nur
  Al Rasyid, Owner & CEO Olympus Forge · @xliamvr, pilihan tema, kode
  toko, nama operator, menu saran & permintaan fitur (nanti), versi, dan
  blok credit.

Menu bawah berbentuk lengkung kaca melayang: empat tombol mengikuti
lengkungan atas (Home, Report, Lokasi, Profil) dan orb **SCAN**
menyala di bawah tengah. Font judul fantasi Cinzel Decorative + Cinzel (ditanam lokal di
`assets/fonts/`, lisensi OFL, tampil offline) dengan gradasi emas +
glow mengikuti tema; teks isi Plus Jakarta Sans, angka Sora. Transisi halus,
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
terbaca; penetapan lokasi asal artikel di key baru
`liamvscan_home_loc_v1`). Tidak ada server dan tidak ada data toko yang masuk ke
repository publik ini; repo hanya berisi kode.

## Struktur folder

```
index.html            Aplikasi utama (Home / Report / Lokasi / Scan / Profil)
promo.html            Halaman promo/showcase
manifest.json         Manifest PWA
sw.js                 Service worker (network-first + fallback offline)
css/
  themes.css          Theme engine: olympus (gold-putih) / tartarus (ungu)
  style.css           Gaya aplikasi utama (arc nav, orb, kartu metrik)
  promo.css           Gaya halaman promo
js/
  icons.js            Set ikon SVG inline OLF (pengganti semua emoji UI)
  theme.js            Saklar tema ikon matahari/bulan + migrasi nilai lama
  db.js               Database lokal (artikel, kamus, lokasi, konfigurasi)
  excel.js            Import/export Excel & CSV ICC
  scanner.js          Kamera barcode + bunyi/getar
  kingdom3d.js        Kastil 3D prosedural melayang + peleton penjaga
  lokasi.js           Denah lokasi + cari artikel (titik merah) + lokasi asal
  report-sales.js     Parser + logika Laporan Merchandise Sales (Tabel 1 & best seller)
  report-mtd-ytd.js   Parser + logika Analisa MTD YTD (Brand + Kategori BPA)
  report-broken.js    Parser + logika Broken Size SSFE (blok kategori + export)
  absensi.js          Jadwal shift, masuk/pulang, rekap + parser Excel jadwal
  xlsx-writer.js      Penulis .xlsx OOXML kecil (styling + print setup export)
  app.js              UI & logika aplikasi utama
  promo.js            Audio & motion halaman promo
assets/logo.webp      Logo resmi Liam / Olympus Forge (mata-kompas emas-ungu)
assets/icons/         Ikon PWA dari logo resmi (192, 512, maskable, apple-touch, favicon)
assets/kingdoms/      Gambar kastil OLF (fallback 3D & banner Profil)
assets/fonts/         Font fantasi Cinzel Decorative + Cinzel (woff2, OFL)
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
naikkan query versi aset (`?v=3121`) di HTML dan `CACHE_NAME` di `sw.js`
agar perangkat mengambil file terbaru.

## Lisensi & pemilik

© 2026 xliamvr (Ilham Maulana Nur Al Rasyid). All Rights Reserved.
Project ID: `com.xliamvr.scan` · Versi 3.12.1
