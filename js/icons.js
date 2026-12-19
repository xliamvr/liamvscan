// ============================================================================
// LIAMVSCAN ICONS v3.4 — set ikon SVG inline buatan sendiri, satu keluarga
// gaya Olympus Forge: stroke currentColor ketebalan seragam, sudut membulat,
// aksen mengikuti tema (Olympus emas / Tartarus ungu). Menggantikan semua
// emoji/simbol keyboard sebagai ikon UI.
//
// Pakai di HTML:  <i data-icon="home"></i>   (di-hydrate otomatis)
// Pakai di JS:    LiamIcons.icon('scan')    -> string <svg> siap innerHTML
// Ukuran mengikuti font-size konteks (1em) kecuali diberi class .ic-lg dsb.
// ============================================================================

(function () {
  var P = {
    // Kuil/kastil mini — Home
    home: '<path d="M3.5 9.5 12 4l8.5 5.5"/><path d="M5.5 9.5v8M9.5 9.5v8M14.5 9.5v8M18.5 9.5v8"/><path d="M3.5 20.5h17"/><circle cx="12" cy="7.2" r="1.1"/>',
    // Gulungan perkamen + grafik batang — Report
    report: '<path d="M7 4h10.5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7"/><path d="M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2"/><path d="M5 6h2M5 18h2"/><path d="M10.5 15.5v-3M13.5 15.5V9.5M16.5 15.5v-4.5"/>',
    // Barcode dalam bingkai sudut pindai — Scan
    scan: '<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M8 8.5v7M10.8 8.5v7M13.2 8.5v7M16 8.5v7"/>',
    // Denah peta + titik penanda — Lokasi
    map: '<path d="M9 4 4 6v14l5-2 6 2 5-2V4l-5 2-6-2Z"/><path d="M9 4v14M15 6v14"/><path d="M12 13.2c-1.7-1.9-2.4-3-2.4-4.1a2.4 2.4 0 1 1 4.8 0c0 1.1-.7 2.2-2.4 4.1Z"/><circle cx="12" cy="9" r="0.9" fill="currentColor" stroke="none"/>',
    // Perisai + siluet — Profil
    profile: '<path d="M12 3.5 5 6v5.5c0 4.4 2.9 7.4 7 9 4.1-1.6 7-4.6 7-9V6l-7-2.5Z"/><circle cx="12" cy="10" r="2.2"/><path d="M8.2 16.4c.8-1.6 2.1-2.4 3.8-2.4s3 .8 3.8 2.4"/>',
    // Peti masuk + panah turun — Import
    import: '<path d="M12 3.5v9M8.5 9 12 12.5 15.5 9"/><path d="M4 14.5v3A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5v-3"/><path d="M4 14.5h5l1.2 2h3.6l1.2-2h5"/>',
    // Panah keluar dari peti — Export/unduh
    download: '<path d="M12 12.5v-9M8.5 7 12 3.5 15.5 7"/><path d="M4 14.5v3A2.5 2.5 0 0 0 6.5 20h11a2.5 2.5 0 0 0 2.5-2.5v-3"/><path d="M4 14.5h5l1.2 2h3.6l1.2-2h5"/>',
    upload: '<path d="M12 15V4.5M8 8l4-3.5L16 8"/><path d="M4.5 15v2.5A2.5 2.5 0 0 0 7 20h10a2.5 2.5 0 0 0 2.5-2.5V15"/>',
    // Grafik naik dalam bingkai — Sales YKN / analitik
    chart: '<path d="M4 4v15a1 1 0 0 0 1 1h15"/><path d="M7.5 15.5 11 11l2.5 2.5L18 8"/><path d="M14.5 8H18v3.5"/>',
    boxes: '<path d="M4 8.5 12 4l8 4.5v7L12 20l-8-4.5v-7Z"/><path d="M4 8.5 12 13l8-4.5M12 13v7"/><path d="M8 6.2l8 4.5"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
    barcode: '<path d="M4.5 6v12M8 6v12M10.5 6v12M14 6v12M16.5 6v12M19.5 6v12"/>',
    menu: '<path d="M5 7h14M5 12h14M5 17h9"/>',
    back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
    chevron: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    play: '<path d="M8 5.5v13l10-6.5-10-6.5Z"/>',
    stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2"/>',
    torch: '<path d="M9.5 3.5h5l-.8 4.5H10.3L9.5 3.5Z"/><path d="M10.3 8h3.4l.7 12.5H9.6L10.3 8Z"/><path d="M12 12.5v3"/>',
    bolt: '<path d="M13 3 5.5 13.5H11L9.8 21l7.7-10.5H12L13 3Z"/>',
    single: '<circle cx="12" cy="12" r="8.5"/><path d="M10 9.5 12.5 8v8"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 1 0-5.7-5.7l-1.5 1.5"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 1 0 5.7 5.7l1.5-1.5"/>',
    check: '<path d="m4.5 12.5 5 5 10-11"/>',
    x: '<path d="m6 6 12 12M18 6 6 18"/>',
    warn: '<path d="M12 4 2.8 20h18.4L12 4Z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r="0.9" fill="currentColor" stroke="none"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r="0.9" fill="currentColor" stroke="none"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    trash: '<path d="M4.5 6.5h15M9.5 6V4.5A1.5 1.5 0 0 1 11 3h2a1.5 1.5 0 0 1 1.5 1.5V6"/><path d="M6.5 6.5l1 13a1.5 1.5 0 0 0 1.5 1.4h6a1.5 1.5 0 0 0 1.5-1.4l1-13"/><path d="M10 10.5v6M14 10.5v6"/>',
    archive: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5V9H4V5.5Z"/><path d="M5.5 9v9A1.5 1.5 0 0 0 7 19.5h10a1.5 1.5 0 0 0 1.5-1.5V9"/><path d="M9.5 13h5"/>',
    refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20.5 3.5v4h-4"/>',
    file: '<path d="M7 3.5h7L19 8v12a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V5A1.5 1.5 0 0 1 6.5 3.5H7Z"/><path d="M13.5 3.5V8.5H19"/><path d="M8.5 13h7M8.5 16.5h7"/>',
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
    camera: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.6-2.5h5.8L16.5 7h2A1.5 1.5 0 0 1 20 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V8.5Z"/><circle cx="12" cy="13" r="3.6"/>',
    door: '<path d="M6 20.5v-17h9v17"/><path d="M3.5 20.5h17"/><circle cx="12.4" cy="12" r="1" fill="currentColor" stroke="none"/><path d="M15 3.5l4 1.6v15.4"/>',
    castle: '<path d="M5 20.5v-9M19 20.5v-9M5 11.5h14"/><path d="M5 11.5V8h2.5v2h2V8h5v2h2V8H19v3.5"/><path d="M9.8 20.5v-4a2.2 2.2 0 0 1 4.4 0v4"/><path d="M12 8V4.5M12 4.5l3.2 1.1L12 6.8"/>',
    star: '<path d="m12 4 1.9 5.1L19 11l-5.1 1.9L12 18l-1.9-5.1L5 11l5.1-1.9L12 4Z"/>',
    // Sepatu + garis ukuran — Broken Size
    shoe: '<path d="M3 15.5V9.8c2.6.4 4.4 1.6 5.9 3.4l1.7-3.2 2.5 2.4c1.9 1.3 4.4 2 7.9 2.1v3.4a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 15.5Z"/><path d="M3 19.5h18M6 19.5v-1.6M10 19.5v-1.6M14 19.5v-1.6M18 19.5v-1.6"/>',
    // Kalender + lingkaran penanda — Absensi
    calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><circle cx="12" cy="15" r="2.6"/><path d="M12 13.6V15l1.1.8"/>',
    // Pengukur level stok — IL SSFE
    gauge: '<path d="M4.5 17.5a8.5 8.5 0 1 1 15 0"/><path d="M12 16.5 15.8 9.8"/><circle cx="12" cy="16.5" r="1.4"/><path d="M5.8 13.2h2M18.2 13.2h-2M12 6.2v2"/><path d="M4 20.5h16"/>',
    // Papan final + centang — Final Stock Opname
    finalcheck: '<rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9.5 4.5a2.5 2.5 0 0 1 5 0"/><path d="m9 13.5 2.2 2.2L15.5 11"/><path d="M9 18h6"/>',
    trend: '<path d="M4 17.5 9.5 11l3.5 3L19.5 6.5"/><path d="M15 6.5h4.5V11"/>',
    film: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4"/>',
    gem: '<path d="M7 4h10l3.5 5L12 20 3.5 9 7 4Z"/><path d="M3.5 9h17M12 20 8.5 9 12 4l3.5 5L12 20"/>',
    // Matahari emas bergerigi halus — tema Olympus
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8"/>',
    // Bulan sabit + bintang — tema Tartarus
    moon: '<path d="M19.5 14.5A8.5 8.5 0 1 1 9.5 4.5a7 7 0 0 0 10 10Z"/><path d="m17.8 3.8.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9Z"/>'
  };

  function icon(name, cls) {
    var body = P[name] || P.star;
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ' +
      'aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  // Ganti placeholder <i data-icon="nama"></i> jadi SVG (idempoten).
  function hydrate(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(function (el) {
      if (el.dataset.iconDone) return;
      el.dataset.iconDone = '1';
      el.innerHTML = icon(el.dataset.icon, el.dataset.iconClass || '');
    });
  }

  window.LiamIcons = { icon: icon, hydrate: hydrate, names: Object.keys(P) };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { hydrate(); });
  } else {
    hydrate();
  }
})();
