// ============================================================================
// LIAMVSCAN PROMO v3.4.0 — interaksi ringan halaman promo:
// reveal saat scroll + simulasi scan. Tema ditangani js/theme.js
// (Olympus/Tartarus, gambar kerajaan mengikuti tema aktif).
// ============================================================================

(function () {
  'use strict';

  // Reveal halus per bagian; tanpa IntersectionObserver semua langsung tampil.
  var sections = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    sections.forEach(function (el) { io.observe(el); });
  } else {
    sections.forEach(function (el) { el.classList.add('in'); });
  }

  // Jaring pengaman: bagian pertama selalu tampil walau observer terlambat.
  setTimeout(function () {
    if (sections[0]) sections[0].classList.add('in');
  }, 350);

  // Simulasi scan: tiap ketuk menambah hitungan contoh.
  var box = document.getElementById('demoBox');
  var readout = document.getElementById('demoReadout');
  var count = document.getElementById('demoCount');
  var total = 0;
  if (box && readout && count) {
    box.addEventListener('click', function () {
      total += 1;
      readout.innerHTML = LiamIcons.icon('check','ic-sm') + ' Terbaca (+1) — contoh simulasi';
      count.textContent = total + ' pcs';
      box.classList.remove('hit');
      void box.offsetWidth; // restart animasi kilat
      box.classList.add('hit');
      if (navigator.vibrate) navigator.vibrate(18);
    });
  }
})();
