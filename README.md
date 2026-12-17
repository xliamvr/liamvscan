# Liamvscan — Retail PDT Terminal

Terminal Portable Data Terminal (PDT) berbasis web untuk stock opname retail:
scan barcode lewat kamera HP, sesi hitung terpisah per lokasi/rak, kamus
barcode, import master stok Excel, dan export CSV ICC + laporan audit.

Live: https://xliamvr.github.io/liamvscan/
Promo/showcase: https://xliamvr.github.io/liamvscan/promo.html

## Fitur utama

- Scan barcode kamera (html5-qrcode) dengan mode Auto/Single, senter, bunyi + getar.
- Input manual barcode/kode artikel.
- Sesi per-lokasi: nomor lokasi, pemeriksa, no document, tanggal — hasil scan
  tersimpan terpisah dan bisa digabung untuk export.
- Kamus barcode: tautkan barcode dus/UPC pabrik ke kode artikel internal.
- Import master stok `.xls/.xlsx/.csv` (format mentah MAP maupun
  `Liamvscan_Master_Stok.xlsx`, bisa gabung multi-brand) dan kamus barcode.
- Export CSV ICC (semua lokasi / lokasi aktif), laporan audit `.xlsx`
  (rekap, rincian per-lokasi, tidak ada, selisih), backup kamus `.xlsx`.
- Analytics: grafik donat klop/selisih/belum scan + ringkasan per-lokasi.
- PWA: bisa di-install, aset aplikasi ter-cache untuk pemakaian offline
  (library scanner/Excel dari CDN tetap butuh koneksi saat pertama dimuat).
- Data tersimpan lokal di perangkat (`localStorage`) — tidak ada server dan
  tidak ada data yang dikirim ke mana pun.

## Tema tampilan

Tema final **belum dikunci**. Tersedia 3 preset netral yang bisa diganti dari
pemilih **Tema** di kanan atas aplikasi (pilihan tersimpan di perangkat):

| Preset   | `data-theme` | Karakter                          |
|----------|--------------|-----------------------------------|
| Dark     | `dark`       | Gelap emerald (tampilan bawaan)   |
| Light    | `light`      | Terang bersih                     |
| Accent   | `accent`     | Gelap ungu-biru                   |

Semua warna mengalir dari CSS Variables di `css/themes.css`. Untuk membuat
preset baru, salin satu blok `:root[data-theme="..."]`, ubah nilainya, lalu
tambahkan `<option>` pada pemilih tema di `index.html`/`promo.html` dan entri
di `PRESETS` pada `js/theme.js`. Jangan hardcode warna di file lain.

## Struktur folder

```
index.html            Aplikasi utama (terminal scanner)
promo.html            Halaman promo/showcase
manifest.json         Manifest PWA
sw.js                 Service worker (network-first + fallback offline)
css/
  themes.css          Theme engine: variabel + preset dark/light/accent
  style.css           Gaya aplikasi utama
  promo.css           Gaya halaman promo
js/
  theme.js            Pemilih & penyimpan tema
  db.js               Database lokal (artikel, kamus, lokasi, konfigurasi)
  excel.js            Import/export Excel & CSV ICC
  scanner.js          Kamera barcode + bunyi/getar
  app.js              UI & logika aplikasi utama
  promo.js            Audio & motion halaman promo
assets/icons/         Ikon PWA (192, 512, maskable)
```

## Menjalankan lokal

Butuh server statis (kamera dan service worker tidak jalan dari `file://`):

```bash
python3 -m http.server 8000
# buka http://localhost:8000
```

Kamera hanya aktif di `localhost` atau HTTPS.

## Rilis

Situs diterbitkan dari branch `main` lewat GitHub Pages. Setiap rilis:
naikkan query versi aset (`?v=22`) di HTML dan `CACHE_NAME` di `sw.js` agar
perangkat mengambil file terbaru.

## Lisensi & pemilik

© 2026 xliamvr (Ilham Maulana Nur Al Rasyid). All Rights Reserved.
Project ID: `com.xliamvr.scan` · Versi 2.2.0
