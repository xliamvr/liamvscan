// ============================================================================
// LIAMVSCAN ABSENSI v3.8.0 (com.xliamvr.scan)
// Jadwal shift (Pagi/Middle/Siang/Libur), absen Masuk/Pulang, rekap bulan,
// upload Excel jadwal dengan preview wajib, gambar jadwal sebagai acuan.
//
// Data HANYA di localStorage kunci baru terpisah "liamvscan_absensi_v1"
// (jadwal, catatan masuk/pulang, pengaturan jam) — data scan lama tidak
// disentuh. File Excel/gambar diproses lokal, tidak diunggah/disimpan.
// Pembacaan otomatis GAMBAR (OCR) belum ada: gambar hanya acuan visual
// selama panel terbuka, kalender diisi manual sambil melihatnya.
// Push notifikasi belum di tahap ini: jam pengingat hanya tersimpan lokal.
// ============================================================================

(function (global) {
  'use strict';

  var STORAGE_KEY = 'liamvscan_absensi_v1';
  var SHIFT_TYPES = ['Pagi', 'Middle', 'Siang', 'Libur', 'Cuti', 'RPL', 'OVT'];
  var WORK_TYPES = ['Pagi', 'Middle', 'Siang', 'OVT'];
  var MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var DAYS_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  // Jam awal yang wajar, BUKAN jam toko — bisa diubah Liam di pengaturan.
  var DEFAULT_SETTINGS = {
    // Jam doa area SSFE (area mulai 15 menit sesudahnya), bisa diubah.
    defaults: {
      Pagi: { start: '08:45', end: '' },
      Middle: { start: '10:45', end: '' },
      Siang: { start: '12:45', end: '' },
      Libur: { start: '', end: '' },
      Cuti: { start: '', end: '' },
      RPL: { start: '', end: '' },
      OVT: { start: '', end: '' }
    },
    remindNight: '20:00',
    remindMorning: '06:00'
  };
  var QUOTES = [
    'Kerajaan Olympus dibangun satu hari kerja yang jujur pada satu waktu.',
    'Langkah kecil hari ini adalah fondasi menara besok.',
    'Senyum pertamamu pagi ini bisa jadi alasan pelanggan kembali.',
    'Prajurit Olympus tidak menunggu semangat, ia menciptakan ritmenya.',
    'Kerja rapi hari ini, pulang tenang malam ini.',
    'Setiap rak yang tertata adalah wilayah yang kamu menangkan.',
    'Fokus pada satu pelanggan, satu artikel, satu kemenangan kecil.',
    'Istirahat cukup juga bagian dari strategi perang.',
    'Hari libur bukan kemunduran, itu pengisian ulang tenaga.',
    'Konsistensi mengalahkan ledakan semangat sesaat.',
    'Tartarus pun terang kalau kamu datang dengan kepala jernih.',
    'Jadilah alasan shift hari ini terasa ringan bagi timmu.',
    'Target besar dipecah jadi jam-jam kecil yang bisa dimenangkan.',
    'Datang tepat waktu adalah tanda tangan seorang profesional.'
  ];

  // ---------------------------------------------------------------- murni --
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKey(y, m, d) { return y + '-' + pad2(m + 1) + '-' + pad2(d); }
  function keyOfDate(dt) { return dateKey(dt.getFullYear(), dt.getMonth(), dt.getDate()); }
  function parseKey(key) {
    var p = String(key).split('-');
    return { y: +p[0], m: +p[1] - 1, d: +p[2] };
  }
  function daysInMonth(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function quoteOfDay(dt) {
    var start = new Date(dt.getFullYear(), 0, 0);
    var doy = Math.floor((dt - start) / 86400000);
    return QUOTES[doy % QUOTES.length];
  }
  function clean(v) {
    return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  }
  function normTime(s) {
    var m = clean(s).match(/^(\d{1,2})[.:](\d{2})$/);
    if (!m) return '';
    var h = +m[1], mi = +m[2];
    if (h > 23 || mi > 59) return '';
    return pad2(h) + ':' + pad2(mi);
  }
  // Kenali kode shift dari sel roster. Mengembalikan {type,start,end} atau
  // null bila tidak dikenali (tidak ditebak).
  function parseShiftCell(raw) {
    var s = clean(raw);
    if (!s) return null;
    var up = s.toUpperCase();
    var range = up.match(/(\d{1,2})[.:](\d{2})\s*[-–—s\/d]+\s*(\d{1,2})[.:](\d{2})/);
    var start = '', end = '';
    if (range) {
      start = normTime(range[1] + ':' + range[2]);
      end = normTime(range[3] + ':' + range[4]);
    }
    var word = up.replace(/[^A-Z]/g, ' ').replace(/\s+/g, ' ').trim();
    var type = null;
    if (/^(P|PAGI|MORNING|PG)$/.test(word) || /\bPAGI\b|\bMORNING\b/.test(word)) type = 'Pagi';
    else if (/^(M|MID|MIDDLE|MD)$/.test(word) || /\bMIDDLE\b|\bMID\b/.test(word)) type = 'Middle';
    else if (/^(S|SIANG|AFTERNOON|SG)$/.test(word) || /\bSIANG\b|\bAFTERNOON\b/.test(word)) type = 'Siang';
    else if (/^(L|OFF|LIBUR|LB|REST)$/.test(word) || /\bLIBUR\b|\bOFF\b/.test(word)) type = 'Libur';
    else if (/^CUTI$/.test(word) || /\bCUTI\b/.test(word)) type = 'Cuti';
    else if (/^RPL$/.test(word) || /\bRPL\b/.test(word)) type = 'RPL';
    else if (/^(OVT|OVERTIME|OT)$/.test(word) || /\bOVERTIME\b/.test(word)) type = 'OVT';
    if (!type && start) {
      // Sel hanya berisi jam: jenis ditentukan dari jam mulai secara kasar
      // dan ditandai di preview agar Liam bisa mengoreksi.
      var h = +start.slice(0, 2);
      type = h < 10 ? 'Pagi' : (h < 12 ? 'Middle' : 'Siang');
      return { type: type, start: start, end: end, fromTimeOnly: true };
    }
    if (!type) return null;
    if (type === 'Libur' || type === 'Cuti' || type === 'RPL') { start = ''; end = ''; }
    return { type: type, start: start, end: end };
  }
  function findMonthYear(texts) {
    var joined = texts.map(clean).join(' | ');
    var names = {
      januari: 0, january: 0, jan: 0, februari: 1, february: 1, feb: 1,
      maret: 2, march: 2, mar: 2, april: 3, apr: 3, mei: 4, may: 4,
      juni: 5, june: 5, jun: 5, juli: 6, july: 6, jul: 6,
      agustus: 7, august: 7, agu: 7, aug: 7, september: 8, sep: 8, sept: 8,
      oktober: 9, october: 9, okt: 9, oct: 9, november: 10, nov: 10,
      desember: 11, december: 11, des: 11, dec: 11
    };
    var m = joined.toLowerCase().match(
      /(januari|january|februari|february|maret|march|april|mei|may|juni|june|juli|july|agustus|august|september|oktober|october|november|desember|december|jan|feb|mar|apr|jun|jul|agu|aug|sept|sep|okt|oct|nov|des|dec)\D{0,4}(20\d{2})/);
    if (m) return { month: names[m[1]], year: +m[2] };
    m = joined.match(/\b(0?[1-9]|1[0-2])[\/\-](20\d{2})\b/);
    if (m) return { month: +m[1] - 1, year: +m[2] };
    return null;
  }
  function cellDate(v) {
    if (v instanceof Date && !isNaN(v)) return v;
    if (typeof v === 'number' && v > 20000 && v < 80000) {
      // Serial Excel (basis 1899-12-30, sudah termasuk bug kabisat 1900).
      return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    }
    var s = clean(v);
    var m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](20\d{2})$/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    m = s.match(/^(20\d{2})-(\d{1,2})-(\d{1,2})/);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    return null;
  }
  function isNameCell(v) {
    var s = clean(v);
    return /[A-Za-z]{3,}/.test(s) && !parseShiftCell(s) &&
      !/^(nama|name|karyawan|employee|tanggal|date|hari|day|shift|jadwal|roster|no|nomor)$/i.test(s);
  }

  // Daftar tanggal merah di sheet: sel tanggal + LN/CB + nama hari.
  function parseHolidays(rows) {
    var out = [];
    (rows || []).forEach(function (row) {
      for (var i = 0; i + 2 < (row || []).length; i++) {
        var dt = cellDate(row[i]);
        var kind = clean(row[i + 1]).toUpperCase();
        var name = clean(row[i + 2]);
        if (dt && (kind === 'LN' || kind === 'CB') && name &&
            !/^\d+$/.test(name)) {
          out.push({ key: keyOfDate(dt), y: dt.getFullYear(), m: dt.getMonth(),
            day: dt.getDate(), kind: kind, name: name });
        }
      }
    });
    return out;
  }

  // Parser roster heuristik. sheets: [{name, rows:[[cell,...],...]}]
  // Membaca SEMUA sheet bulan sekaligus. opts: {fallbackYear,
  // fallbackMonth, chosenName}. Hasil: {ok, names, chosenName,
  // months:[{sheet,format,year,month,monthSource,entries,unknown,holidays}]}
  function parseRoster(sheets, opts) {
    opts = opts || {};
    var months = [], allNames = [];
    (sheets || []).forEach(function (sheet) {
      var rows = (sheet.rows || []).map(function (r) { return (r || []).slice(); });
      var headTexts = [sheet.name || ''];
      rows.slice(0, 8).forEach(function (r) {
        r.forEach(function (c) { if (typeof c === 'string') headTexts.push(c); });
      });
      var my = findMonthYear(headTexts);
      var year = my ? my.year : opts.fallbackYear;
      var month = my ? my.month : opts.fallbackMonth;
      var monthSource = my ? 'header file' : 'bulan yang sedang tampil';
      var holidays = parseHolidays(rows);
      var col = parseColumnFormat(rows);
      var grid = parseGridFormat(rows, year, month, opts.chosenName);
      var cand = null;
      if (grid && (grid.names.length || grid.entries.length)) {
        grid.sheet = sheet.name; grid.monthSource = monthSource;
        grid.holidays = holidays; cand = grid;
      } else if (col && col.entries.length) {
        cand = { sheet: sheet.name, format: 'kolom Tanggal + Shift',
          year: col.entries[0].y, month: col.entries[0].m,
          monthSource: 'tanggal di file', names: [], chosenName: '',
          entries: col.entries, unknown: col.unknown, holidays: holidays };
      }
      if (cand) {
        months.push(cand);
        (cand.names || []).forEach(function (n) {
          if (allNames.indexOf(n) < 0) allNames.push(n);
        });
      }
    });
    if (!months.length) return { ok: false, months: [], names: [] };
    months.sort(function (a, b) { return a.year - b.year || a.month - b.month; });
    var chosen = '';
    months.forEach(function (m) { if (m.chosenName) chosen = m.chosenName; });
    return { ok: true, months: months, names: allNames, chosenName: chosen };
  }

  function parseColumnFormat(rows) {
    var headerRow = -1, dateCol = -1, shiftCol = -1, nameCol = -1;
    for (var r = 0; r < Math.min(rows.length, 15); r++) {
      rows[r].forEach(function (c, i) {
        var s = clean(c).toLowerCase();
        if (/^(tanggal|date|tgl)$/.test(s)) dateCol = i;
        if (/^(shift|jadwal|masuk|keterangan)$/.test(s)) shiftCol = i;
        if (/^(nama|name|karyawan|employee)$/.test(s)) nameCol = i;
      });
      if (dateCol >= 0 && shiftCol >= 0) { headerRow = r; break; }
      dateCol = -1; shiftCol = -1; nameCol = -1;
    }
    var entries = [], unknown = [];
    var startRow = headerRow >= 0 ? headerRow + 1 : 0;
    if (headerRow < 0) {
      // Tanpa header: cari pasangan (sel tanggal, sel shift) bersebelahan.
      for (var r2 = 0; r2 < rows.length; r2++) {
        for (var c2 = 0; c2 + 1 < rows[r2].length; c2++) {
          if (cellDate(rows[r2][c2]) && parseShiftCell(rows[r2][c2 + 1])) {
            dateCol = c2; shiftCol = c2 + 1; startRow = 0; r2 = rows.length; break;
          }
        }
      }
      if (dateCol < 0) return null;
    }
    for (var i = startRow; i < rows.length; i++) {
      var dt = cellDate(rows[i][dateCol]);
      if (!dt) continue;
      var raw = clean(rows[i][shiftCol]);
      if (!raw) continue;
      var parsed = parseShiftCell(raw);
      if (!parsed) { unknown.push({ day: dt.getDate(), raw: raw }); continue; }
      entries.push({
        key: keyOfDate(dt), y: dt.getFullYear(), m: dt.getMonth(),
        day: dt.getDate(), type: parsed.type,
        start: parsed.start, end: parsed.end, raw: raw,
        fromTimeOnly: !!parsed.fromTimeOnly
      });
    }
    return entries.length || unknown.length ? { entries: entries, unknown: unknown } : null;
  }

  function parseGridFormat(rows, year, month, chosenName) {
    // Cari baris header tanggal: banyak sel angka 1..31 berurutan.
    var headerRow = -1, dayCols = {};
    for (var r = 0; r < Math.min(rows.length, 15); r++) {
      var cols = {}, count = 0;
      rows[r].forEach(function (c, i) {
        var dt = cellDate(c);
        var n = dt && dt.getFullYear() === year && dt.getMonth() === month
          ? dt.getDate()
          : (typeof c === 'number' && c <= 31 ? c
            : (/^\d{1,2}$/.test(clean(c)) ? +clean(c) : NaN));
        if (n >= 1 && n <= 31 && cols[n] === undefined) { cols[n] = i; count++; }
      });
      if (count >= 20) { headerRow = r; dayCols = cols; break; }
    }
    if (headerRow < 0) return null;
    var maxDay = daysInMonth(year, month);
    var nameRows = [];
    for (var i = headerRow + 1; i < rows.length; i++) {
      // Blok nama berhenti di baris HARI/TGL MERAH (format SSFE) agar
      // baris keterangan/rekap di bawahnya tidak dianggap karyawan.
      var firstCell = clean(rows[i][0]).toUpperCase();
      if (firstCell === 'HARI' || firstCell === 'TGL MERAH') break;
      // Nama = sel teks pertama sebelum kolom tanggal pertama.
      var firstDayCol = Math.min.apply(null, Object.keys(dayCols).map(function (d) { return dayCols[d]; }));
      var name = '';
      for (var c = 0; c < firstDayCol; c++) {
        if (isNameCell(rows[i][c])) { name = clean(rows[i][c]); break; }
      }
      if (!name) continue;
      var filled = 0;
      Object.keys(dayCols).forEach(function (d) {
        if (clean(rows[i][dayCols[d]])) filled++;
      });
      // Sel kosong = belum dijadwalkan (template), nama tetap dikenali.
      if (filled >= 5 || i <= headerRow + 6) nameRows.push({ row: i, name: name });
    }
    if (!nameRows.length) return null;
    var names = nameRows.map(function (n) { return n.name; });
    var pick = null;
    if (chosenName) {
      pick = nameRows.filter(function (n) { return n.name === chosenName; })[0] || null;
    }
    if (!pick) {
      pick = nameRows.filter(function (n) { return /liam|ilham/i.test(n.name); })[0] ||
        (nameRows.length === 1 ? nameRows[0] : null);
    }
    var entries = [], unknown = [];
    if (pick) {
      Object.keys(dayCols).forEach(function (dStr) {
        var day = +dStr;
        if (day > maxDay) return;
        var raw = clean(rows[pick.row][dayCols[day]]);
        if (!raw) return;
        var parsed = parseShiftCell(raw);
        if (!parsed) { unknown.push({ day: day, raw: raw }); return; }
        entries.push({
          key: dateKey(year, month, day), y: year, m: month, day: day,
          type: parsed.type, start: parsed.start, end: parsed.end, raw: raw,
          fromTimeOnly: !!parsed.fromTimeOnly
        });
      });
      entries.sort(function (a, b) { return a.day - b.day; });
      unknown.sort(function (a, b) { return a.day - b.day; });
    }
    return {
      format: 'roster nama x tanggal', year: year, month: month,
      names: names, chosenName: pick ? pick.name : '',
      entries: entries, unknown: unknown
    };
  }

  function summarizeMonth(shifts, attendance, year, month) {
    var counts = { Pagi: 0, Middle: 0, Siang: 0, Libur: 0, Cuti: 0, RPL: 0, OVT: 0 };
    var liburDates = [], totalMinutes = 0, recordedDays = 0;
    var maxDay = daysInMonth(year, month);
    for (var d = 1; d <= maxDay; d++) {
      var key = dateKey(year, month, d);
      var sh = shifts[key];
      if (sh && counts[sh.type] !== undefined) {
        counts[sh.type]++;
        if (sh.type === 'Libur') liburDates.push(d);
      }
      var at = attendance[key];
      if (at && at.in && at.out) {
        var mins = minutesBetween(at.in, at.out);
        if (mins !== null) { totalMinutes += mins; recordedDays++; }
      }
    }
    return {
      counts: counts, liburDates: liburDates,
      totalMinutes: totalMinutes, recordedDays: recordedDays
    };
  }
  function minutesBetween(start, end) {
    var a = normTime(start), b = normTime(end);
    if (!a || !b) return null;
    var ma = (+a.slice(0, 2)) * 60 + (+a.slice(3));
    var mb = (+b.slice(0, 2)) * 60 + (+b.slice(3));
    if (mb < ma) mb += 1440; // pulang lewat tengah malam
    return mb - ma;
  }
  function fmtDuration(mins) {
    if (mins === null || mins === undefined) return '-';
    return Math.floor(mins / 60) + ' jam ' + pad2(mins % 60) + ' menit';
  }
  function summaryText(shifts, attendance, year, month, today) {
    var s = summarizeMonth(shifts, attendance, year, month);
    var lines = [];
    lines.push('Absensi ' + MONTHS_ID[month] + ' ' + year + ' — Liam (SSFE)');
    lines.push('Bulan ini kamu Pagi ' + s.counts.Pagi + ' hari, Middle ' +
      s.counts.Middle + ' hari, Siang ' + s.counts.Siang + ' hari, Libur ' +
      s.counts.Libur + ' hari, Cuti ' + s.counts.Cuti + ', RPL ' + s.counts.RPL +
      ', OVT ' + s.counts.OVT + '' +
      (s.liburDates.length ? ' (tanggal ' + s.liburDates.join(', ') + ')' : '') + '.');
    if (s.recordedDays) {
      lines.push('Jam absen tercatat ' + fmtDuration(s.totalMinutes) +
        ' dari ' + s.recordedDays + ' hari yang ada catatan masuk-pulangnya.');
    }
    var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    var tShift = shifts[keyOfDate(today)];
    var bShift = shifts[keyOfDate(tomorrow)];
    lines.push('Hari ini: ' + (tShift ? shiftLabel(tShift) : 'belum ada jadwal') +
      '. Besok: ' + (bShift ? shiftLabel(bShift) : 'belum ada jadwal') + '.');
    return lines.join('\n');
  }
  function shiftLabel(sh) {
    if (!sh) return '';
    if (sh.type === 'Libur' || sh.type === 'Cuti' || sh.type === 'RPL') return sh.type;
    return sh.type + (sh.start ? ' ' + sh.start + (sh.end ? '-' + sh.end : '') : '');
  }

  var Pure = {
    SHIFT_TYPES: SHIFT_TYPES, WORK_TYPES: WORK_TYPES,
    MONTHS_ID: MONTHS_ID, DAYS_ID: DAYS_ID,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS, QUOTES: QUOTES,
    dateKey: dateKey, keyOfDate: keyOfDate, parseKey: parseKey,
    daysInMonth: daysInMonth, quoteOfDay: quoteOfDay, normTime: normTime,
    parseShiftCell: parseShiftCell, findMonthYear: findMonthYear,
    cellDate: cellDate, parseRoster: parseRoster, parseHolidays: parseHolidays,
    summarizeMonth: summarizeMonth, minutesBetween: minutesBetween,
    fmtDuration: fmtDuration, summaryText: summaryText, shiftLabel: shiftLabel
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Pure;
  if (!global || !global.document) return;

  // ------------------------------------------------------------------- UI --
  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function icon(name) {
    return global.LiamIcons ? global.LiamIcons.icon(name) : '';
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  var state = null;
  var viewYear, viewMonth, selectedKey = null;
  var pendingImport = null; // {result, sheets}
  var imageUrl = null;

  function load() {
    if (state) return state;
    var fallback = {
      shifts: {}, attendance: {}, holidays: {}, settings: clone(DEFAULT_SETTINGS)
    };
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          fallback.shifts = parsed.shifts || {};
          fallback.attendance = parsed.attendance || {};
          fallback.holidays = parsed.holidays || {};
          if (parsed.settings) {
            fallback.settings.remindNight = parsed.settings.remindNight || fallback.settings.remindNight;
            fallback.settings.remindMorning = parsed.settings.remindMorning || fallback.settings.remindMorning;
            SHIFT_TYPES.forEach(function (t) {
              if (parsed.settings.defaults && parsed.settings.defaults[t]) {
                fallback.settings.defaults[t] = parsed.settings.defaults[t];
              }
            });
          }
        }
      }
    } catch (e) { /* data rusak: mulai bersih, jangan crash */ }
    state = fallback;
    var now = new Date();
    viewYear = now.getFullYear(); viewMonth = now.getMonth();
    selectedKey = keyOfDate(now);
    return state;
  }
  function save() {
    try { global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { alert('Penyimpanan HP penuh, data absensi gagal disimpan.'); }
  }
  function el(id) { return document.getElementById(id); }
  function nowTime() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function renderHome() {
    load();
    var box = el('absHomeSummary');
    if (!box) return;
    var today = new Date();
    var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    var t = state.shifts[keyOfDate(today)];
    var b = state.shifts[keyOfDate(tomorrow)];
    var sub = el('absHomeSub');
    if (t || b) {
      box.textContent = 'Hari ini ' + (t ? shiftLabel(t) : 'belum terjadwal') +
        ' · Besok ' + (b ? shiftLabel(b) : 'belum terjadwal');
      if (sub) sub.textContent = quoteOfDay(today);
    } else {
      box.textContent = 'Isi jadwal shift bulan ini';
      if (sub) sub.textContent = 'Ketuk untuk atur Pagi / Middle / Siang / Libur';
    }
  }

  function render() {
    load();
    renderHome();
    var root = el('absensiRoot');
    if (!root) return;
    var today = new Date();
    var todayKey = keyOfDate(today);
    var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    var tShift = state.shifts[todayKey];
    var bShift = state.shifts[keyOfDate(tomorrow)];
    var att = state.attendance[todayKey] || {};
    var dur = att.in && att.out ? minutesBetween(att.in, att.out) : null;

    var html = '';
    html += '<section class="glass-panel abs-hero">' +
      '<div class="eyebrow">ABSENSI SSFE</div>' +
      '<div class="abs-hero-shift">' + esc(tShift ? shiftLabel(tShift) : 'Belum ada jadwal hari ini') + '</div>' +
      '<p class="muted-text">Besok: <b>' + esc(bShift ? shiftLabel(bShift) : 'belum ada jadwal') + '</b></p>' +
      '<p class="abs-quote">' + esc(quoteOfDay(today)) + '</p>' +
      '<div class="abs-clock-row">' +
        '<button class="btn btn-accent" onclick="LiamAbsensi.clock(\'in\')">' + icon('play') + ' Masuk' +
          (att.in ? ' · ' + esc(att.in) : '') + '</button>' +
        '<button class="btn btn-glass" onclick="LiamAbsensi.clock(\'out\')">' + icon('stop') + ' Pulang' +
          (att.out ? ' · ' + esc(att.out) : '') + '</button>' +
      '</div>' +
      (dur !== null ? '<p class="muted-text small">Durasi tercatat hari ini: <b>' + fmtDuration(dur) + '</b></p>' : '') +
      '<div class="abs-att-edit">' +
        '<label>Masuk <input type="time" id="absInTime" value="' + esc(att.in || '') + '"></label>' +
        '<label>Pulang <input type="time" id="absOutTime" value="' + esc(att.out || '') + '"></label>' +
        '<button class="btn btn-glass btn-sm" onclick="LiamAbsensi.saveAttendance()">Simpan koreksi</button>' +
        ((att.in || att.out) ? '<button class="btn btn-danger btn-sm" onclick="LiamAbsensi.clearAttendance()">Hapus catatan</button>' : '') +
      '</div></section>';

    // Kalender
    html += '<section class="glass-panel">' +
      '<div class="row-between abs-cal-head">' +
        '<button class="circle-btn" aria-label="Bulan sebelumnya" onclick="LiamAbsensi.moveMonth(-1)">' + icon('back') + '</button>' +
        '<h3 class="panel-title abs-cal-title">' + MONTHS_ID[viewMonth] + ' ' + viewYear + '</h3>' +
        '<button class="circle-btn" aria-label="Bulan berikutnya" onclick="LiamAbsensi.moveMonth(1)">' + icon('chevron') + '</button>' +
      '</div><div class="abs-cal-grid abs-cal-days">' +
      DAYS_ID.map(function (d) { return '<span>' + d + '</span>'; }).join('') + '</div>' +
      '<div class="abs-cal-grid">';
    var firstDow = new Date(viewYear, viewMonth, 1).getDay();
    for (var i = 0; i < firstDow; i++) html += '<span class="abs-day empty"></span>';
    var maxDay = daysInMonth(viewYear, viewMonth);
    for (var d = 1; d <= maxDay; d++) {
      var key = dateKey(viewYear, viewMonth, d);
      var sh = state.shifts[key];
      var hol = state.holidays[key];
      var cls = 'abs-day' + (key === todayKey ? ' today' : '') +
        (hol ? ' holiday' : '') +
        (key === selectedKey ? ' selected' : '') +
        (sh ? ' shift-' + sh.type.toLowerCase() : '');
      html += '<button class="' + cls + '" onclick="LiamAbsensi.selectDay(\'' + key + '\')">' +
        '<b>' + d + (hol ? '<i class="abs-hol-dot"></i>' : '') + '</b>' +
        (sh ? '<small>' + esc(sh.type) + '</small>' : '<small>&nbsp;</small>') +
        '</button>';
    }
    html += '</div><div class="abs-legend">' +
      SHIFT_TYPES.map(function (t) {
        return '<span><i class="abs-dot shift-' + t.toLowerCase() + '"></i>' + t + '</span>';
      }).join('') + '<span><i class="abs-dot abs-dot-hol"></i>Tanggal merah</span></div>';
    var monthHolidays = Object.keys(state.holidays).filter(function (k) {
      var p = parseKey(k); return p.y === viewYear && p.m === viewMonth;
    }).sort();
    if (monthHolidays.length) {
      html += '<div class="abs-holidays">' + monthHolidays.map(function (k) {
        var h = state.holidays[k];
        return '<p><b>' + parseKey(k).d + ' ' + MONTHS_ID[viewMonth] + '</b> (' +
          esc(h.kind) + ') — ' + esc(h.name) + '</p>';
      }).join('') + '</div>';
    }

    // Editor hari terpilih
    if (selectedKey) {
      var pk = parseKey(selectedKey);
      var sel = state.shifts[selectedKey];
      html += '<div class="abs-editor"><div class="eyebrow">ATUR SHIFT</div>' +
        '<b>' + pk.d + ' ' + MONTHS_ID[pk.m] + ' ' + pk.y + '</b>' +
        '<div class="abs-shift-btns">' +
        SHIFT_TYPES.map(function (t) {
          return '<button class="pill' + (sel && sel.type === t ? ' active' : '') +
            '" onclick="LiamAbsensi.setShift(\'' + t + '\')">' + t + '</button>';
        }).join('') +
        '<button class="pill" onclick="LiamAbsensi.setShift(\'\')">Kosongkan</button></div>' +
        '<div class="abs-att-edit">' +
          '<label>Mulai <input type="time" id="absShiftStart" value="' + esc(sel ? sel.start || '' : '') + '"></label>' +
          '<label>Selesai <input type="time" id="absShiftEnd" value="' + esc(sel ? sel.end || '' : '') + '"></label>' +
          '<button class="btn btn-glass btn-sm" onclick="LiamAbsensi.saveShiftTime()">Simpan jam</button>' +
        '</div></div>';
    }
    html += '</section>';

    // Rekap
    var sum = summarizeMonth(state.shifts, state.attendance, viewYear, viewMonth);
    html += '<section class="glass-panel"><h3 class="panel-title">Rekap ' +
      MONTHS_ID[viewMonth] + ' ' + viewYear + '</h3>' +
      '<div class="abs-recap-grid">' +
      SHIFT_TYPES.map(function (t) {
        return '<div class="abs-recap-cell shift-' + t.toLowerCase() + '"><b>' +
          sum.counts[t] + '</b><span>' + t + '</span></div>';
      }).join('') + '</div>' +
      '<p class="muted-text">Libur tanggal: ' +
      (sum.liburDates.length ? sum.liburDates.join(', ') : 'belum ada') +
      '<br>Total jam absen tercatat: <b>' + fmtDuration(sum.totalMinutes) + '</b>' +
      ' (' + sum.recordedDays + ' hari masuk-pulang lengkap)</p>' +
      '<button class="btn btn-accent btn-full" onclick="LiamAbsensi.exportExcel()">' +
      icon('download') + ' Export Excel Rekap</button>' +
      '<button class="btn btn-glass btn-full" onclick="LiamAbsensi.copySummary()">' +
      icon('copy') + ' Salin Ringkasan</button></section>';

    // Upload Excel / gambar
    html += '<section class="glass-panel"><h3 class="panel-title">Isi Jadwal dari File</h3>' +
      '<p class="muted-text">Upload Excel jadwal (.xls/.xlsx/.csv) dari toko — hasil bacaannya ' +
      'selalu ditampilkan dulu untuk kamu periksa sebelum diterapkan. ' +
      'Upload gambar jadwal juga bisa, sebagai acuan sambil mengisi kalender manual; ' +
      'pembacaan otomatis gambar (OCR) menyusul setelah ada contoh aslinya.</p>' +
      '<label class="btn btn-accent btn-full abs-file-btn">' + icon('upload') +
      ' Upload Excel Jadwal<input type="file" id="absExcelInput" accept=".xls,.xlsx,.csv" hidden></label>' +
      '<label class="btn btn-glass btn-full abs-file-btn">' + icon('camera') +
      ' Upload Gambar Jadwal<input type="file" id="absImageInput" accept="image/*" hidden></label>' +
      '<div id="absImportBox"></div>' +
      (imageUrl ? '<img class="abs-schedule-img" src="' + imageUrl + '" alt="Gambar jadwal">' +
        '<p class="muted-text small">Gambar hanya tampil selama panel ini terbuka, tidak disimpan. ' +
        'Isi shift di kalender di atas sambil melihat gambar ini.</p>' : '') +
      '</section>';

    // Pengaturan
    html += '<section class="glass-panel"><h3 class="panel-title">Pengaturan Jam</h3>' +
      '<p class="muted-text">Jam doa area per shift (area mulai 15 menit sesudahnya; bisa diubah):</p>' +
      WORK_TYPES.map(function (t) {
        var def = state.settings.defaults[t];
        return '<div class="abs-att-edit"><b class="abs-set-name">' + t + '</b>' +
          '<label>Mulai <input type="time" id="absDefStart-' + t + '" value="' + esc(def.start) + '"></label>' +
          '<label>Selesai <input type="time" id="absDefEnd-' + t + '" value="' + esc(def.end) + '"></label></div>';
      }).join('') +
      '<p class="muted-text" style="margin-top:10px">Jam pengingat (push notifikasi menyusul, ' +
      'belum terkirim dari aplikasi ini):</p>' +
      '<div class="abs-att-edit">' +
        '<label>Malam sebelumnya <input type="time" id="absRemindNight" value="' + esc(state.settings.remindNight) + '"></label>' +
        '<label>Pagi hari H <input type="time" id="absRemindMorning" value="' + esc(state.settings.remindMorning) + '"></label>' +
      '</div>' +
      '<button class="btn btn-glass btn-full" onclick="LiamAbsensi.saveSettings()">' +
      icon('check') + ' Simpan Pengaturan</button></section>';

    root.innerHTML = html;
    var ex = el('absExcelInput');
    if (ex) ex.addEventListener('change', onExcelFile);
    var im = el('absImageInput');
    if (im) im.addEventListener('change', onImageFile);
    if (pendingImport) renderImportPreview();
  }

  function renderImportPreview() {
    var box = el('absImportBox');
    if (!box || !pendingImport) return;
    var r = pendingImport.result;
    var html = '<div class="abs-preview"><div class="eyebrow">PRATINJAU BACAAN</div>';
    if (!r.ok) {
      html += '<p class="muted-text">Format file belum dikenali. Kirim contoh file jadwal aslinya ' +
        'ke HEPHAESTUS supaya pembacanya disesuaikan; sementara isi kalender manual.</p>' +
        '<button class="btn btn-glass btn-full" onclick="LiamAbsensi.cancelImport()">Tutup</button></div>';
      box.innerHTML = html;
      return;
    }
    var totalEntries = 0;
    r.months.forEach(function (m) { totalEntries += m.entries.length; });
    html += '<p class="muted-text">Terbaca <b>' + r.months.length + ' bulan</b>' +
      (r.chosenName ? ' untuk <b>' + esc(r.chosenName) + '</b>' : '') +
      ' · ' + totalEntries + ' hari terjadwal. Sel kosong dianggap belum dijadwalkan.</p>';
    if (r.names && r.names.length > 1) {
      html += '<label class="abs-name-pick">Pilih nama kamu<select id="absNameSelect">' +
        r.names.map(function (n) {
          return '<option value="' + esc(n) + '"' +
            (n === r.chosenName ? ' selected' : '') + '>' + esc(n) + '</option>';
        }).join('') + '</select></label>';
    }
    r.months.forEach(function (m) {
      html += '<div class="abs-preview-month"><b>' + MONTHS_ID[m.month] + ' ' + m.year +
        '</b> <span class="muted-text">(' + esc(m.format) + ', dari ' + esc(m.monthSource) + ')</span>';
      if (m.entries.length) {
        html += '<div class="abs-preview-list">' + m.entries.map(function (e) {
          return '<span class="abs-preview-item shift-' + e.type.toLowerCase() + '">' +
            e.day + ' ' + esc(e.type) +
            (e.start ? ' ' + esc(e.start) + (e.end ? '-' + esc(e.end) : '') : '') +
            (e.fromTimeOnly ? ' (dari jam)' : '') + '</span>';
        }).join('') + '</div>';
      } else {
        html += '<p class="muted-text small">Belum ada jadwal terisi bulan ini.</p>';
      }
      if (m.holidays && m.holidays.length) {
        html += '<p class="muted-text small">Tanggal merah: ' + m.holidays.map(function (h) {
          return h.day + ' ' + MONTHS_ID[h.m] + ' ' + esc(h.name) + ' (' + esc(h.kind) + ')';
        }).join('; ') + '</p>';
      }
      if (m.unknown && m.unknown.length) {
        html += '<p class="muted-text abs-unknown">Sel tidak dikenali (tidak ditebak): ' +
          m.unknown.map(function (u) { return 'tgl ' + u.day + ' "' + esc(u.raw) + '"'; }).join(', ') + '</p>';
      }
      html += '</div>';
    });
    html += '<div class="abs-clock-row">' +
      '<button class="btn btn-accent" onclick="LiamAbsensi.applyImport()">' +
      icon('check') + ' Terapkan Semua</button>' +
      '<button class="btn btn-glass" onclick="LiamAbsensi.cancelImport()">Batal</button></div></div>';
    box.innerHTML = html;
    var sel = el('absNameSelect');
    if (sel) sel.addEventListener('change', function () {
      pendingImport.result = parseRoster(pendingImport.sheets, {
        fallbackYear: viewYear, fallbackMonth: viewMonth, chosenName: sel.value
      });
      renderImportPreview();
    });
  }

  function onExcelFile(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    if (!global.XLSX) { alert('Library Excel belum termuat, coba lagi sebentar.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var wb = global.XLSX.read(new Uint8Array(reader.result),
          { type: 'array', cellDates: true });
        var sheets = wb.SheetNames.map(function (name) {
          return {
            name: name,
            rows: global.XLSX.utils.sheet_to_json(wb.Sheets[name],
              { header: 1, raw: true, defval: '' })
          };
        });
        pendingImport = {
          sheets: sheets,
          result: parseRoster(sheets, { fallbackYear: viewYear, fallbackMonth: viewMonth })
        };
        renderImportPreview();
        var box = el('absImportBox');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (e) {
        alert('Gagal membaca file jadwal: ' + (e && e.message ? e.message : e));
      }
    };
    reader.readAsArrayBuffer(file);
  }
  function onImageFile(ev) {
    var file = ev.target.files && ev.target.files[0];
    if (!file) return;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    imageUrl = URL.createObjectURL(file);
    render();
  }

  var api = {
    pure: Pure,
    render: render,
    renderHome: renderHome,
    moveMonth: function (delta) {
      load();
      viewMonth += delta;
      if (viewMonth < 0) { viewMonth = 11; viewYear--; }
      if (viewMonth > 11) { viewMonth = 0; viewYear++; }
      render();
    },
    selectDay: function (key) { selectedKey = key; render(); },
    setShift: function (type) {
      load();
      if (!selectedKey) return;
      if (!type) delete state.shifts[selectedKey];
      else {
        var def = state.settings.defaults[type] || { start: '', end: '' };
        var prev = state.shifts[selectedKey];
        state.shifts[selectedKey] = {
          type: type,
          start: WORK_TYPES.indexOf(type) < 0 ? '' : (prev && prev.type === type && prev.start ? prev.start : def.start),
          end: WORK_TYPES.indexOf(type) < 0 ? '' : (prev && prev.type === type && prev.end ? prev.end : def.end)
        };
      }
      save(); render();
    },
    saveShiftTime: function () {
      load();
      var sh = state.shifts[selectedKey];
      if (!sh || WORK_TYPES.indexOf(sh.type) < 0) { alert('Pilih shift kerja dulu untuk tanggal ini.'); return; }
      sh.start = normTime(el('absShiftStart').value);
      sh.end = normTime(el('absShiftEnd').value);
      save(); render();
    },
    clock: function (kind) {
      load();
      var key = keyOfDate(new Date());
      var att = state.attendance[key] || {};
      att[kind] = nowTime();
      state.attendance[key] = att;
      save(); render();
    },
    saveAttendance: function () {
      load();
      var key = keyOfDate(new Date());
      var att = {};
      var i = normTime(el('absInTime').value);
      var o = normTime(el('absOutTime').value);
      if (i) att.in = i;
      if (o) att.out = o;
      if (att.in || att.out) state.attendance[key] = att;
      else delete state.attendance[key];
      save(); render();
    },
    clearAttendance: function () {
      load();
      delete state.attendance[keyOfDate(new Date())];
      save(); render();
    },
    saveSettings: function () {
      load();
      WORK_TYPES.forEach(function (t) {
        state.settings.defaults[t] = {
          start: normTime(el('absDefStart-' + t).value),
          end: normTime(el('absDefEnd-' + t).value)
        };
      });
      state.settings.remindNight = normTime(el('absRemindNight').value) || state.settings.remindNight;
      state.settings.remindMorning = normTime(el('absRemindMorning').value) || state.settings.remindMorning;
      save(); render();
      alert('Pengaturan jam tersimpan. Push notifikasi menyusul, belum terkirim.');
    },
    applyImport: function () {
      load();
      if (!pendingImport || !pendingImport.result.ok) return;
      var r = pendingImport.result;
      var applied = 0, holCount = 0;
      r.months.forEach(function (m) {
        m.entries.forEach(function (e) {
          var def = state.settings.defaults[e.type] || { start: '', end: '' };
          state.shifts[e.key] = {
            type: e.type,
            start: WORK_TYPES.indexOf(e.type) < 0 ? '' : (e.start || def.start),
            end: WORK_TYPES.indexOf(e.type) < 0 ? '' : (e.end || def.end)
          };
          applied++;
        });
        (m.holidays || []).forEach(function (h) {
          state.holidays[h.key] = { kind: h.kind, name: h.name };
          holCount++;
        });
      });
      if (r.months.length) { viewYear = r.months[0].year; viewMonth = r.months[0].month; }
      pendingImport = null;
      save(); render();
      alert('Jadwal diterapkan: ' + applied + ' hari dari ' + r.months.length +
        ' bulan, ' + holCount + ' tanggal merah ditandai.\n\n' +
        summaryText(state.shifts, state.attendance, viewYear, viewMonth, new Date()));
    },
    cancelImport: function () { pendingImport = null; render(); },
    exportExcel: function () {
      load();
      if (!global.XLSX) { alert('Library Excel belum termuat, coba lagi sebentar.'); return; }
      var rows = [['Tanggal', 'Hari', 'Shift', 'Jam Mulai', 'Jam Selesai',
        'Absen Masuk', 'Absen Pulang', 'Durasi (menit)']];
      var maxDay = daysInMonth(viewYear, viewMonth);
      for (var d = 1; d <= maxDay; d++) {
        var key = dateKey(viewYear, viewMonth, d);
        var sh = state.shifts[key] || {};
        var at = state.attendance[key] || {};
        var dur = at.in && at.out ? minutesBetween(at.in, at.out) : '';
        rows.push([key, DAYS_ID[new Date(viewYear, viewMonth, d).getDay()],
          sh.type || '', sh.start || '', sh.end || '', at.in || '', at.out || '', dur]);
      }
      var sum = summarizeMonth(state.shifts, state.attendance, viewYear, viewMonth);
      rows.push([]);
      rows.push(['Rekap', MONTHS_ID[viewMonth] + ' ' + viewYear]);
      SHIFT_TYPES.forEach(function (t) { rows.push([t, sum.counts[t] + ' hari']); });
      rows.push(['Total jam absen tercatat', fmtDuration(sum.totalMinutes)]);
      var ws = global.XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [{ wch: 12 }, { wch: 8 }, { wch: 10 }, { wch: 11 },
        { wch: 11 }, { wch: 12 }, { wch: 12 }, { wch: 15 }];
      var wb = global.XLSX.utils.book_new();
      global.XLSX.utils.book_append_sheet(wb, ws, 'Absensi');
      global.XLSX.writeFile(wb,
        'Absensi ' + MONTHS_ID[viewMonth] + ' ' + viewYear + '.xlsx');
    },
    copySummary: function () {
      load();
      var text = summaryText(state.shifts, state.attendance, viewYear, viewMonth, new Date());
      function done() { alert('Ringkasan absensi tersalin.'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { alert(text); });
      } else alert(text);
    }
  };

  global.LiamAbsensi = api;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderHome);
  } else renderHome();
})(typeof window !== 'undefined' ? window : null);
