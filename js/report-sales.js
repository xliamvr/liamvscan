// ============================================================================
// LIAMVSCAN REPORT SALES MERCHANDISE v3.3 (com.xliamvr.scan)
// Parser + logika laporan merchandise sales (format MAP / Sports Station):
//   Kolom A=Brand, F="KODEARTIKEL / NAMA TERPOTONG", G=Qty, I=Sales (Rp).
//   Baris "Total For <tanggal>" dan "Grand Total :" bukan data; nilai
//   Grand Total laporan MAP ada di kolom B (qty) dan D (Rp) — ditangkap
//   untuk verifikasi. File diproses lokal di browser, tidak disimpan,
//   tidak diunggah ke mana pun.
//
// Aturan ukuran dari 3 karakter terakhir kode artikel (terdokumentasi):
//   000, 00X, J03, T07, WSC, S39 (aksesoris/kaos kaki/one-size) -> "-"
//   020-048  -> ukuran EU/kids apa adanya (037=37, 041=41)
//   001-013  -> ukuran US utuh (008=8, 011=11)
//   03H-13H  -> ukuran US setengah (08H=8H, 10H=10H)
//   00S/00M/00L/0XS/0XL/XXL -> ukuran baju S/M/L/XS/XL/XXL
//   LXL      -> "L/XL" (armsleeves)
//   405/415  -> "40H"/"41H" (EU setengah, bila muncul)
//   selain itu -> "-" dan dicatat sebagai ambigu, tidak ditebak.
// Grup model+warna = kode artikel tanpa 3 karakter terakhir.
// ============================================================================

(function (global) {
  'use strict';

  var KNOWN_BRANDS = ['AIRWALK', 'ASTEC', 'DIADORA', 'LOTTO', 'PUMA', 'REEBOK', 'SKECHERS'];
  var BRAND_PREFIXES = ['AIW', 'ASC', 'DIA', 'LOT', 'PMA', 'REE', 'SKE'];
  var COLORS = [
    'BLACK', 'WHITE', 'BEIGE', 'NAVY', 'GREY', 'GRAY', 'PINK', 'BLUE', 'GREEN',
    'RED', 'BROWN', 'CREAM', 'OLIVE', 'MAROON', 'ORANGE', 'YELLOW', 'PURPLE',
    'GOLD', 'SILVER', 'CHARCOAL', 'KHAKI', 'BURGUNDY', 'TEAL', 'MINT', 'LILAC',
    'MULTI', 'TAN', 'CORAL', 'PEACH', 'SAND', 'STONE', 'BONE', 'IVORY', 'WINE'
  ];
  var CATEGORY_WORDS = [
    'ACTIVE', 'TSHIRT', 'T-SHIRT', 'SHIRT', 'SHOES', 'SNEAKERS', 'RUNNING',
    'TRAINING', 'LIFESTYLE', 'CASUAL', 'SANDAL', 'SANDALS', 'CAP', 'HAT',
    'SOCKS', 'BAG', 'BACKPACK', 'SHORTS', 'PANTS', 'TIGHTS', 'JACKET',
    'HOODIE', 'DRESS', 'SKIRT', 'LEGGINGS', 'ARMSLEEVES', 'GLOVES', 'ACT', 'TSHRT'
  ];

  // --------------------------------------------------------------------------
  // Angka: format Indonesia (1.299.000 / 1.234,56), internasional
  // (1,299,000), kurung negatif (1.234), minus di belakang, awalan Rp.
  // --------------------------------------------------------------------------
  function parseNumber(raw) {
    if (raw === null || raw === undefined || raw === '') return null;
    if (typeof raw === 'number') return isFinite(raw) ? Math.round(raw) : null;
    var str = String(raw).trim().replace(/^(rp|idr)\.?\s*/i, '').replace(/\s/g, '');
    if (!str) return null;
    var negative = false;
    if (/^\(.*\)$/.test(str)) { negative = true; str = str.slice(1, -1); }
    if (/-$/.test(str)) { negative = true; str = str.slice(0, -1); }
    if (!/^-?[\d.,]+$/.test(str)) return null;
    var hasDot = str.indexOf('.') !== -1;
    var hasComma = str.indexOf(',') !== -1;
    if (hasDot && hasComma) {
      if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
        str = str.replace(/\./g, '').replace(',', '.');
      } else {
        str = str.replace(/,/g, '');
      }
    } else if (hasComma) {
      str = /^-?\d{1,3}(,\d{3})+$/.test(str) ? str.replace(/,/g, '') : str.replace(',', '.');
    } else if (hasDot && /^-?\d{1,3}(\.\d{3})+$/.test(str)) {
      str = str.replace(/\./g, '');
    }
    var num = parseFloat(str);
    if (isNaN(num)) return null;
    return Math.round(negative ? -Math.abs(num) : num);
  }

  function formatRp(value) {
    var n = Math.round(Number(value) || 0);
    var sign = n < 0 ? '-' : '';
    return sign + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function cleanText(v) {
    return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  }

  function normalizeBrand(raw) {
    var b = cleanText(raw).toUpperCase();
    var aliases = {
      'SKECHER': 'SKECHERS', 'SKECHERS ': 'SKECHERS', 'AIR WALK': 'AIRWALK',
      'DIADORA ': 'DIADORA'
    };
    return aliases[b] || b;
  }

  // --------------------------------------------------------------------------
  // Ukuran dari 3 karakter terakhir kode. Mengembalikan {label, sort, system}
  // system: 'EU' | 'US' | 'APPAREL' | 'NONE'
  // --------------------------------------------------------------------------
  function sizeFromCode(code) {
    var c = String(code || '').toUpperCase().replace(/\s/g, '');
    if (c.length < 4) return { label: '-', sort: 999, system: 'NONE', ambiguous: true };
    var suf = c.slice(-3);
    if (suf === '000' || suf === '00X' || suf === 'J03' || suf === 'T07' ||
        suf === 'WSC' || suf === 'S39') {
      return { label: '-', sort: 999, system: 'NONE' };
    }
    if (suf === 'LXL') return { label: 'L/XL', sort: 104, system: 'APPAREL' };
    var apparel = { '0XS': ['XS', 100], '00S': ['S', 101], '00M': ['M', 102], '00L': ['L', 103], '0XL': ['XL', 105], 'XXL': ['XXL', 106] };
    if (apparel[suf]) return { label: apparel[suf][0], sort: apparel[suf][1], system: 'APPAREL' };
    var half = suf.match(/^(\d{2})H$/);
    if (half) {
      var us = parseInt(half[1], 10);
      if (us >= 1 && us <= 15) return { label: us + 'H', sort: us + 0.5, system: 'US' };
      return { label: '-', sort: 999, system: 'NONE', ambiguous: true };
    }
    if (/^\d{3}$/.test(suf)) {
      var v = parseInt(suf, 10);
      if (v >= 20 && v <= 48) return { label: String(v), sort: v, system: 'EU' };
      if (v >= 1 && v <= 13) return { label: String(v), sort: v, system: 'US' };
      if (v >= 50 && v <= 135 && v % 5 === 0) {
        // Pola US x10 (080=8, 085=8H, 105=10H) bila muncul di format lain.
        var whole = Math.floor(v / 10);
        return v % 10 === 5
          ? { label: whole + 'H', sort: whole + 0.5, system: 'US' }
          : { label: String(whole), sort: whole, system: 'US' };
      }
      if (/^[34]\d5$/.test(suf)) {
        var eu = parseInt(suf.slice(0, 2), 10);
        return { label: eu + 'H', sort: eu + 0.5, system: 'EU' };
      }
      return { label: '-', sort: 999, system: 'NONE', ambiguous: true };
    }
    return { label: '-', sort: 999, system: 'NONE', ambiguous: true };
  }

  // Gabungkan daftar ukuran terjual ala template Liam: rentang bila
  // berurutan tanpa celah (37-39, 40-41, 7H-9), daftar dengan "/" bila
  // loncat (31/33, 32/34/35). Apparel selalu daftar (M/L/XL).
  function combineSizes(sizeList) {
    var seen = {};
    var uniq = [];
    (sizeList || []).forEach(function (s) {
      if (!s || s.label === '-') return;
      if (!seen[s.label]) { seen[s.label] = true; uniq.push(s); }
    });
    if (!uniq.length) return '-';
    uniq.sort(function (a, b) { return a.sort - b.sort; });
    var labels = uniq.map(function (s) { return s.label; });
    var sameSystem = uniq.every(function (s) { return s.system === uniq[0].system; });
    var numeric = uniq[0].system === 'EU' || uniq[0].system === 'US';
    if (numeric && sameSystem && uniq.length >= 2) {
      var step = uniq[1].sort - uniq[0].sort;
      var consecutive = (step === 0.5 || step === 1) && uniq.every(function (s, i) {
        return i === 0 || Math.abs((s.sort - uniq[i - 1].sort) - step) < 0.001;
      });
      if (consecutive) return labels[0] + '-' + labels[labels.length - 1];
    }
    return labels.join('/');
  }

  // --------------------------------------------------------------------------
  // Nama ringkas model + warna dari teks kolom F setelah kode.
  // Contoh: "AIW GALVES (A/M) MONO BLACK, B" -> "GALVES MONO BLACK"
  //         "AIW HARLEEN (A/W) BEIGE, BEIGE" -> "HARLEEN BEIGE"
  // Warna terpotong di akhir (BLA, GRE, BEI) dilengkapi hanya bila
  // awalan itu cocok unik ke satu warna dikenal.
  // --------------------------------------------------------------------------
  function shortName(rawName, code) {
    var notes = [];
    var text = cleanText(rawName).toUpperCase();
    if (!text) return { name: code || '-', model: code || '-', color: '', notes: notes };
    // Bagian setelah koma adalah pengulangan warna/ukuran yang terpotong.
    var beforeComma = text.split(',')[0].trim();
    if (beforeComma) text = beforeComma;
    // Buang tag gender (A/M), (A/W), (K/M), (K/W), (A/U), (F), termasuk
    // yang terpotong di ujung nama seperti "(A" atau "(A/0".
    text = text.replace(/\([AK]\/?[MWU0]?\)?/g, ' ')
      .replace(/\([FM]\)/g, ' ')
      .replace(/\s+/g, ' ').trim()
      .replace(/\s+\([A-Z0-9]{0,2}$/, '').replace(/[\s(\/]+$/, '').trim();
    var words = text.split(' ').filter(Boolean);
    // Buang awalan brand (AIW/ASC/DIA/LOT/PMA/REE/SKE atau nama brand penuh).
    while (words.length > 1 && (BRAND_PREFIXES.indexOf(words[0]) !== -1 ||
        KNOWN_BRANDS.indexOf(words[0]) !== -1)) words.shift();
    if (!words.length) return { name: code || '-', model: code || '-', color: '', notes: notes };

    // Lengkapi warna terpotong di kata terakhir bila unik.
    var last = words[words.length - 1];
    if (COLORS.indexOf(last) === -1 && last.length >= 2 && last.length <= 4 && /^[A-Z]+$/.test(last)) {
      var matches = COLORS.filter(function (c) { return c.indexOf(last) === 0 && c !== last; });
      // BL bisa BLACK/BLUE -> ambigu, jangan dilengkapi.
      if (matches.length === 1) {
        words[words.length - 1] = matches[0];
        notes.push('warna dilengkapi dari potongan "' + last + '" menjadi ' + matches[0]);
      }
    }

    var colorIdx = -1;
    words.forEach(function (w, i) { if (COLORS.indexOf(w) !== -1) colorIdx = i; });
    var modelWords = words.filter(function (w, i) {
      return i !== colorIdx && CATEGORY_WORDS.indexOf(w) === -1;
    });
    // Kata kategori yang terpotong (mis. TSHIR) juga dibuang bila mirip unik.
    modelWords = modelWords.filter(function (w) {
      return !CATEGORY_WORDS.some(function (c) { return c.length > w.length && c.indexOf(w) === 0 && w.length >= 4; });
    });
    if (!modelWords.length) modelWords = words.slice(0, 1);
    var name = modelWords.join(' ');
    var model = name;
    var colorPhraseOut = '';
    if (colorIdx !== -1) {
      // Pertahankan frasa warna majemuk sederhana (MONO BLACK, DK GREY).
      var prev = words[colorIdx - 1];
      var colorPhrase = ((prev === 'MONO' || prev === 'DK' || prev === 'LT') &&
          modelWords[modelWords.length - 1] !== prev)
        ? prev + ' ' + words[colorIdx] : words[colorIdx];
      colorPhraseOut = colorPhrase;
      if (name.indexOf(colorPhrase) === -1) name = (name + ' ' + colorPhrase).trim();
    } else {
      notes.push('warna tidak terbaca dari nama terpotong');
    }
    return { name: name || code || '-', model: model || name || code || '-', color: colorPhraseOut, notes: notes };
  }

  // Ekstrak kode artikel + nama dari sel kolom F.
  function parseArticleCell(cell) {
    var text = cleanText(cell);
    if (!text) return { code: '', name: '', model: '', color: '', notes: ['kolom artikel kosong'] };
    if (text.indexOf(' / ') !== -1) {
      var parts = text.split(' / ');
      var code = cleanText(parts[0]).toUpperCase().replace(/\s/g, '');
      var rest = parts.slice(1).join(' / ');
      var sn = shortName(rest, code);
      return { code: code, name: sn.name, model: sn.model, color: sn.color, notes: sn.notes };
    }
    // Format gabungan tanpa pemisah: cari token kode alfanumerik panjang.
    var tokens = text.toUpperCase().split(/[\s,;]+/).filter(Boolean);
    var codeToken = '';
    tokens.forEach(function (t) {
      var clean = t.replace(/[^A-Z0-9-]/g, '');
      if (clean.length >= 8 && /[A-Z]/.test(clean) && /\d/.test(clean) &&
          clean.length > codeToken.length) codeToken = clean;
    });
    if (codeToken) {
      var restText = text.toUpperCase().replace(codeToken, ' ');
      var sn2 = shortName(restText, codeToken);
      return { code: codeToken, name: sn2.name, model: sn2.model, color: sn2.color, notes: sn2.notes.concat(['format kolom artikel tanpa pemisah " / "']) };
    }
    var sn3 = shortName(text, '');
    return { code: '', name: sn3.name, model: sn3.model, color: sn3.color, notes: sn3.notes.concat(['kode artikel tidak ditemukan di kolom F; pengelompokan memakai nama']) };
  }

  // --------------------------------------------------------------------------
  // Deteksi kolom dari header; fallback posisi spesifikasi A/F/G/I.
  // Header laporan MAP asli hanya mengisi A-D, jadi fallback yang bekerja.
  // --------------------------------------------------------------------------
  function detectColumns(rows) {
    var fallback = { brand: 0, article: 5, qty: 6, sales: 8, headerRow: -1, source: 'posisi A/F/G/I' };
    for (var r = 0; r < Math.min(rows.length, 30); r++) {
      var cells = (rows[r] || []).map(function (c) { return cleanText(c).toLowerCase(); });
      var find = function (re) {
        for (var i = 0; i < cells.length; i++) if (re.test(cells[i])) return i;
        return -1;
      };
      var brand = find(/brand/);
      var article = find(/artikel|article|item code|product code/);
      var qty = find(/^(qty|quantity|jumlah)/);
      var sales = find(/sales|amount|net sales|total rp|^rp$/);
      if (qty !== -1 && sales !== -1 && (brand !== -1 || article !== -1)) {
        return {
          brand: brand !== -1 ? brand : 0,
          article: article !== -1 ? article : 5,
          qty: qty, sales: sales, headerRow: r, source: 'header baris ' + (r + 1)
        };
      }
    }
    return fallback;
  }

  var MONTHS = {
    jan: 1, januari: 1, feb: 2, februari: 2, mar: 3, maret: 3, apr: 4, april: 4,
    mei: 5, may: 5, jun: 6, juni: 6, jul: 7, juli: 7, agu: 8, agustus: 8, aug: 8,
    sep: 9, september: 9, okt: 10, oktober: 10, oct: 10, nov: 11, november: 11,
    des: 12, desember: 12, dec: 12
  };

  function parseDateCell(text) {
    var m = String(text || '').match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!m) return null;
    return { d: +m[1], m: +m[2], y: +m[3] };
  }

  // --------------------------------------------------------------------------
  // Parser utama: rows (array of array) -> data terstruktur.
  // --------------------------------------------------------------------------
  function parseReport(rows) {
    var cols = detectColumns(rows);
    var items = [];
    var grandTotal = null;
    var currentBrand = '';
    var notes = [];
    var ambiguousSize = 0;
    var noCode = 0;
    var colorNotes = 0;
    var dates = [];
    var periodText = '';

    (rows || []).forEach(function (row, idx) {
      if (!row) return;
      var cells = row.map(function (c) { return c === null || c === undefined ? '' : c; });
      var joined = cells.map(cleanText).join(' ').trim();
      if (!joined) return;
      var firstText = cleanText(cells[cols.brand]) || cleanText(cells[0]);

      // Periode tertulis eksplisit di file (ditampilkan apa adanya).
      if (!periodText && /period|periode/i.test(joined) && joined.length < 120) {
        periodText = joined;
      }

      if (/^grand total/i.test(firstText) || /grand total/i.test(joined.slice(0, 30))) {
        var nums = cells.map(parseNumber).filter(function (n) { return n !== null; });
        // Format MAP: B=qty, C=nilai tengah, D=Rp. Generik: qty di kolom
        // qty & Rp di kolom sales bila terisi; selain itu angka pertama
        // = qty, angka terakhir = Rp.
        var gQty = parseNumber(cells[cols.qty]);
        var gRp = parseNumber(cells[cols.sales]);
        if (gQty === null || gRp === null) {
          if (nums.length >= 2) { gQty = nums[0]; gRp = nums[nums.length - 1]; }
        }
        if (gQty !== null && gRp !== null) grandTotal = { qty: gQty, rp: gRp };
        return;
      }
      if (/^total for/i.test(firstText) || /^sub ?total/i.test(firstText) ||
          /^page\s*:/i.test(firstText)) return;
      if (idx === cols.headerRow) return;
      if (/^brand( name)?$/i.test(firstText)) return;

      var articleCell = cleanText(cells[cols.article]);
      var qty = parseNumber(cells[cols.qty]);
      var rp = parseNumber(cells[cols.sales]);
      var brandCell = normalizeBrand(cells[cols.brand]);

      // Baris judul/header lain: tanpa artikel dan tanpa angka -> lewati,
      // tapi brand yang tertulis tetap diingat untuk carry-forward.
      if (!articleCell || (qty === null && rp === null)) {
        if (brandCell && KNOWN_BRANDS.indexOf(brandCell) !== -1) currentBrand = brandCell;
        return;
      }
      if (brandCell) currentBrand = brandCell;
      var brand = currentBrand || '(TANPA BRAND)';

      var parsed = parseArticleCell(articleCell);
      if (!parsed.code) noCode++;
      if (parsed.notes.some(function (n) { return /warna/.test(n); })) colorNotes++;
      var size = sizeFromCode(parsed.code);
      if (size.ambiguous) ambiguousSize++;

      // Tanggal transaksi kolom E (format MAP) untuk periode terbaca.
      var date = parseDateCell(cleanText(cells[4]));
      if (date) dates.push(date);

      items.push({
        brand: brand,
        code: parsed.code,
        name: parsed.name,
        model: parsed.model || parsed.name,
        color: parsed.color || '',
        date: date,
        groupKey: parsed.code && parsed.code.length > 3
          ? parsed.code.slice(0, -3)
          : 'NAMA:' + parsed.name,
        size: size,
        qty: qty || 0,
        rp: rp || 0
      });
    });

    if (!periodText && dates.length) {
      var sorted = dates.slice().sort(function (a, b) {
        return (a.y - b.y) || (a.m - b.m) || (a.d - b.d);
      });
      var f = sorted[0], l = sorted[sorted.length - 1];
      var fmt = function (x) {
        return String(x.d).padStart(2, '0') + '-' + String(x.m).padStart(2, '0') + '-' + x.y;
      };
      periodText = fmt(f) + ' s/d ' + fmt(l);
    }
    var monthYear = null;
    if (dates.length) {
      var counts = {};
      dates.forEach(function (d) {
        var k = d.y + '-' + d.m;
        counts[k] = (counts[k] || 0) + 1;
      });
      var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
      var p = top.split('-');
      monthYear = { y: +p[0], m: +p[1] };
    }

    if (noCode) notes.push(noCode + ' baris tanpa kode artikel terbaca; pengelompokan best seller memakai nama.');
    if (ambiguousSize) notes.push(ambiguousSize + ' baris dengan akhiran kode ukuran tidak dikenal; ukuran ditulis "-".');
    if (colorNotes) notes.push(colorNotes + ' nama artikel warnanya terpotong/tidak terbaca; nama ditampilkan apa adanya kecuali potongan warna yang unik.');
    if (!grandTotal) notes.push('Baris Grand Total tidak ditemukan di file; verifikasi total tidak bisa dilakukan.');

    return {
      items: items,
      grandTotal: grandTotal,
      periodText: periodText,
      monthYear: monthYear,
      columnsSource: cols.source,
      notes: notes
    };
  }

  // --------------------------------------------------------------------------
  // Tugas 1: total per brand + verifikasi Grand Total.
  // --------------------------------------------------------------------------
  function summarizeBrands(parsedOrItems, grandTotalArg) {
    var parsed = Array.isArray(parsedOrItems)
      ? { items: parsedOrItems, grandTotal: grandTotalArg || null }
      : parsedOrItems;
    var byBrand = {};
    KNOWN_BRANDS.forEach(function (b) { byBrand[b] = { brand: b, rp: 0, qty: 0 }; });
    var otherBrands = [];
    parsed.items.forEach(function (it) {
      if (!byBrand[it.brand]) {
        byBrand[it.brand] = { brand: it.brand, rp: 0, qty: 0 };
        otherBrands.push(it.brand);
      }
      byBrand[it.brand].rp += it.rp;
      byBrand[it.brand].qty += it.qty;
    });
    var table = KNOWN_BRANDS.map(function (b) { return byBrand[b]; })
      .concat(otherBrands.sort().map(function (b) { return byBrand[b]; }));
    var total = table.reduce(function (acc, r) {
      return { rp: acc.rp + r.rp, qty: acc.qty + r.qty };
    }, { rp: 0, qty: 0 });
    var verification = null;
    if (parsed.grandTotal) {
      verification = {
        grandQty: parsed.grandTotal.qty,
        grandRp: parsed.grandTotal.rp,
        diffQty: total.qty - parsed.grandTotal.qty,
        diffRp: total.rp - parsed.grandTotal.rp,
        match: total.qty === parsed.grandTotal.qty && total.rp === parsed.grandTotal.rp
      };
    }
    return {
      table: table,
      total: total,
      otherBrands: otherBrands,
      emptyBrands: KNOWN_BRANDS.filter(function (b) {
        return byBrand[b].qty === 0 && byBrand[b].rp === 0;
      }),
      verification: verification
    };
  }

  // --------------------------------------------------------------------------
  // Tugas 2: best seller 3 teratas per brand (grup model+warna).
  // --------------------------------------------------------------------------
  function bestSellers(parsedOrItems) {
    var parsed = Array.isArray(parsedOrItems) ? { items: parsedOrItems } : parsedOrItems;
    var brands = KNOWN_BRANDS.slice();
    parsed.items.forEach(function (it) {
      if (brands.indexOf(it.brand) === -1) brands.push(it.brand);
    });
    var result = {};
    var tieNotes = [];
    brands.forEach(function (brand) {
      var groups = {};
      parsed.items.filter(function (it) { return it.brand === brand; })
        .forEach(function (it) {
          var g = groups[it.groupKey];
          if (!g) {
            g = groups[it.groupKey] = {
              brand: brand, groupKey: it.groupKey, name: it.name,
              model: it.model || it.name, color: it.color || '',
              qty: 0, rp: 0, sizes: [], codes: {}
            };
          }
          g.qty += it.qty;
          g.rp += it.rp;
          g.sizes.push(it.size);
          if (it.code) g.codes[it.code] = true;
          // Nama terpanjang biasanya paling lengkap (tidak terpotong).
          if (it.name.length > g.name.length) {
            g.name = it.name; g.model = it.model || it.name; g.color = it.color || '';
          }
        });
      var sorted = Object.values(groups).sort(function (a, b) {
        return (b.qty - a.qty) || (b.rp - a.rp) || a.name.localeCompare(b.name);
      });
      var top = sorted.slice(0, 3).map(function (g, i) {
        return {
          rank: ['1ST', '2ND', '3RD'][i],
          article: g.name,
          model: g.model,
          color: g.color,
          qty: g.qty,
          rp: g.rp,
          size: combineSizes(g.sizes),
          groupKey: g.groupKey
        };
      });
      // Seri di dalam 3 besar: urutan ditentukan Rp (atau alfabet bila Rp sama).
      for (var i = 0; i + 1 < top.length; i++) {
        if (top[i].qty === top[i + 1].qty) {
          tieNotes.push(
            brand + ': ' + top[i].article + ' (' + top[i].rank + ') dan ' +
            top[i + 1].article + ' (' + top[i + 1].rank + ') sama-sama qty ' +
            top[i].qty + (top[i].rp === top[i + 1].rp
              ? '; Rp juga sama, urutan alfabet.'
              : '; urutan ditentukan total Rp (Rp ' + formatRp(top[i].rp) +
                ' vs Rp ' + formatRp(top[i + 1].rp) + ').')
          );
        }
      }
      // Tersingkir karena seri di batas rank 3.
      var eliminated = [];
      if (sorted.length > 3) {
        var cutoffQty = sorted[2].qty;
        eliminated = sorted.slice(3).filter(function (g) { return g.qty === cutoffQty; })
          .map(function (g) {
            return { article: g.name, qty: g.qty, rp: g.rp, size: combineSizes(g.sizes) };
          });
        eliminated.forEach(function (g) {
          tieNotes.push(
            brand + ': ' + g.article + ' qty ' + g.qty + ' (Rp ' + formatRp(g.rp) +
            ') tersingkir karena seri qty dengan rank 3RD; urutan ditentukan total Rp.'
          );
        });
      }
      result[brand] = {
        brand: brand,
        top: top,
        eliminated: eliminated,
        hasSales: sorted.length > 0 && sorted.some(function (g) { return g.qty !== 0 || g.rp !== 0; })
      };
    });
    return { byBrand: result, brands: brands, tieNotes: tieNotes };
  }

  var MONTH_NAMES_ID = ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI',
    'AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'];

  function lastDayOfMonth(y, m) { return new Date(y, m, 0).getDate(); }

  function itemsInRange(parsed, fromDay, toDay) {
    if (!parsed) return [];
    return parsed.items.filter(function (it) {
      if (!it.date) return false;
      if (parsed.monthYear && (it.date.y !== parsed.monthYear.y || it.date.m !== parsed.monthYear.m)) return false;
      return it.date.d >= fromDay && it.date.d <= toDay;
    });
  }

  // Blok-blok ala workbook Liam dari file bulan (tanggal per baris kolom E):
  // 10 Harian: 1-10, 11-20, 21-akhir, 1-akhir.
  // Best Seller kumulatif: 1-10, 1-20, 1-akhir.
  function buildBlocks(parsedMonth) {
    if (!parsedMonth || !parsedMonth.monthYear) return null;
    var y = parsedMonth.monthYear.y, m = parsedMonth.monthYear.m;
    var end = lastDayOfMonth(y, m);
    var monthLabel = MONTH_NAMES_ID[m - 1] + ' ' + y;
    var tenRanges = [[1, 10], [11, 20], [21, end], [1, end]];
    var bestRanges = [[1, 10], [1, 20], [1, end]];
    return {
      year: y, month: m, endDay: end, monthLabel: monthLabel,
      tenDay: tenRanges.map(function (r) {
        return {
          key: r[0] + '-' + r[1], from: r[0], to: r[1],
          label: 'Periode ' + r[0] + '-' + r[1] + ' ' + monthLabel.charAt(0) +
            monthLabel.slice(1).toLowerCase(),
          summary: summarizeBrands(itemsInRange(parsedMonth, r[0], r[1]))
        };
      }),
      best: bestRanges.map(function (r) {
        return {
          key: r[0] + '-' + r[1], from: r[0], to: r[1],
          label: 'PERIODE : ' + r[0] + '-' + r[1] + ' ' + monthLabel,
          best: bestSellers(itemsInRange(parsedMonth, r[0], r[1]))
        };
      })
    };
  }

  // Gabungkan dua file menjadi hasil akhir + catatan.
  function buildResult(parsed1, parsed2, options) {
    options = options || {};
    var notes = [];
    var table1 = parsed1 ? summarizeBrands(parsed1) : null;
    var best = parsed2 ? bestSellers(parsed2) : null;
    var verify2 = parsed2 ? summarizeBrands(parsed2).verification : null;
    // Blok periode dihitung dari file bulan; bila hanya file 10 harian,
    // blok dihitung dari file itu (sebagian periode bisa kosong).
    var monthSource = parsed2 || parsed1;
    var blocks = buildBlocks(monthSource);
    var crossCheck = null;

    if (parsed1) parsed1.notes.forEach(function (n) { notes.push('File 1: ' + n); });
    if (parsed2) parsed2.notes.forEach(function (n) { notes.push('File 2: ' + n); });
    if (!parsed1) notes.push('File 1 (10 harian) belum diproses; verifikasi silang tidak dilakukan.');
    if (!parsed2) notes.push('File 2 (bulan berjalan) belum diproses; blok periode dihitung dari File 1 saja.');
    if (monthSource && !blocks) {
      notes.push('Tanggal per baris tidak terbaca; blok periode 1-10/11-20/21-akhir tidak bisa dihitung.');
    }
    if (monthSource && blocks) {
      var noDate = monthSource.items.filter(function (it) { return !it.date; }).length;
      if (noDate) notes.push(noDate + ' baris tanpa tanggal terbaca tidak masuk blok periode mana pun.');
    }

    // Verifikasi silang: File 1 vs potongan tanggal yang sama dari File 2.
    if (parsed1 && parsed2 && parsed1.items.length && parsed2.monthYear) {
      var days = parsed1.items.filter(function (it) { return it.date; })
        .map(function (it) { return it.date.d; });
      if (days.length) {
        var from = Math.min.apply(null, days), to = Math.max.apply(null, days);
        var slice = summarizeBrands(itemsInRange(parsed2, from, to));
        crossCheck = {
          from: from, to: to,
          file1Qty: table1.total.qty, file1Rp: table1.total.rp,
          sliceQty: slice.total.qty, sliceRp: slice.total.rp,
          match: table1.total.qty === slice.total.qty && table1.total.rp === slice.total.rp
        };
        notes.push(crossCheck.match
          ? 'Verifikasi silang: File 1 cocok persis dengan potongan tanggal ' + from + '-' + to +
            ' dari File 2 (qty ' + formatRp(crossCheck.file1Qty) + ', Rp ' + formatRp(crossCheck.file1Rp) + ').'
          : 'SELISIH verifikasi silang: File 1 qty ' + formatRp(crossCheck.file1Qty) + '/Rp ' +
            formatRp(crossCheck.file1Rp) + ' vs potongan tanggal ' + from + '-' + to +
            ' File 2 qty ' + formatRp(crossCheck.sliceQty) + '/Rp ' + formatRp(crossCheck.sliceRp) + '.');
      }
    }

    if (table1) {
      if (table1.emptyBrands.length) {
        notes.push('Brand tanpa penjualan di File 1: ' + table1.emptyBrands.join(', ') + ' (ditulis 0).');
      }
      if (table1.otherBrands.length) {
        notes.push('Brand di luar 7 brand utama di File 1: ' + table1.otherBrands.join(', ') +
          ' — tetap ditampilkan agar total cocok Grand Total.');
      }
      if (table1.verification && !table1.verification.match) {
        notes.push('SELISIH File 1 terhadap Grand Total: qty ' +
          (table1.verification.diffQty > 0 ? '+' : '') + table1.verification.diffQty +
          ', Rp ' + (table1.verification.diffRp > 0 ? '+' : '') +
          formatRp(table1.verification.diffRp) + '. Periksa kembali file/format kolom.');
      }
    }
    if (blocks) {
      var lastBest = blocks.best[blocks.best.length - 1].best;
      var empty2 = lastBest.brands.filter(function (b) { return !lastBest.byBrand[b].hasSales; });
      if (empty2.length) notes.push('Brand tanpa penjualan sebulan penuh: ' + empty2.join(', ') + '.');
      // Catatan seri dari blok kumulatif terakhir (1-akhir) agar tidak berulang.
      lastBest.tieNotes.forEach(function (n) { notes.push('Seri (1-' + blocks.endDay + '): ' + n); });
      // Model sama beda warna dalam 3 besar brand yang sama -> export
      // menambahkan warna agar tidak ambigu.
      blocks.best.forEach(function (blk) {
        blk.best.brands.forEach(function (brand) {
          var seen = {};
          blk.best.byBrand[brand].top.forEach(function (r) {
            if (seen[r.model] && seen[r.model] !== r.article) {
              notes.push('Best seller ' + blk.key + ' ' + brand + ': model ' + r.model +
                ' muncul lebih dari satu warna di 3 besar; nama export ditambah warna.');
            }
            seen[r.model] = r.article;
          });
        });
      });
    }
    if (verify2) {
      notes.push(verify2.match
        ? 'Verifikasi File 2: total hitungan cocok persis dengan Grand Total (qty ' +
          formatRp(verify2.grandQty) + ', Rp ' + formatRp(verify2.grandRp) + ').'
        : 'SELISIH File 2 terhadap Grand Total: qty ' +
          (verify2.diffQty > 0 ? '+' : '') + verify2.diffQty + ', Rp ' +
          (verify2.diffRp > 0 ? '+' : '') + formatRp(verify2.diffRp) + '.');
    }
    if (parsed1 && parsed2 && parsed1.monthYear && parsed2.monthYear) {
      if (parsed1.monthYear.y !== parsed2.monthYear.y ||
          parsed1.monthYear.m !== parsed2.monthYear.m) {
        notes.push('Selisih periode: File 1 terbaca ' + (parsed1.periodText || '-') +
          ', File 2 terbaca ' + (parsed2.periodText || '-') +
          ' — bulan/tahunnya berbeda, pastikan file tidak tertukar.');
      }
    }

    return {
      table1: table1, best: best, verify2: verify2, blocks: blocks,
      crossCheck: crossCheck, notes: notes
    };
  }

  // Nama artikel untuk export best seller: model saja ala template,
  // kecuali model yang sama beda warna dalam 3 besar brand yang sama.
  function exportArticleName(topList, row) {
    var dup = topList.some(function (r) {
      return r !== row && r.model === row.model && r.article !== row.article;
    });
    return dup ? row.article : row.model;
  }

  // Teks laporan siap tempel (WhatsApp).
  function resultToText(result, meta) {
    meta = meta || {};
    var lines = [];
    lines.push('LAPORAN MERCHANDISE SALES');
    if (meta.period1) lines.push('File 1 (10 harian): ' + meta.period1);
    if (meta.period2) lines.push('File 2 (bulan berjalan): ' + meta.period2);
    lines.push('');
    if (result.blocks) {
      lines.push('10 HARIAN — ' + result.blocks.monthLabel);
      result.blocks.tenDay.forEach(function (blk) {
        lines.push('');
        lines.push(blk.label);
        lines.push('BRAND | RP | QTY');
        blk.summary.table.forEach(function (r) {
          lines.push(r.brand + ' | ' + formatRp(r.rp) + ' | ' + formatRp(r.qty));
        });
        lines.push('TOTAL | ' + formatRp(blk.summary.total.rp) + ' | ' +
          formatRp(blk.summary.total.qty));
      });
      lines.push('');
      result.blocks.best.forEach(function (blk) {
        lines.push('DATA BEST SELLER ITEMS "MAP"');
        lines.push(blk.label);
        blk.best.brands.forEach(function (brand, bi) {
          var b = blk.best.byBrand[brand];
          if (!b.top.length) {
            lines.push((bi + 1) + ' | ' + brand + ' | 1ST | - | - | -');
            lines.push('  |  | 2ND | - | - | -');
            lines.push('  |  | 3RD | - | - | -');
          } else {
            b.top.forEach(function (r, ri) {
              lines.push((ri === 0 ? (bi + 1) : ' ') + ' | ' + (ri === 0 ? brand : '') +
                ' | ' + r.rank + ' | ' + formatRp(r.qty) + ' | ' + r.size + ' | ' +
                exportArticleName(b.top, r));
            });
            for (var i = b.top.length; i < 3; i++) {
              lines.push('  |  | ' + ['1ST', '2ND', '3RD'][i] + ' | - | - | -');
            }
          }
        });
        lines.push('');
      });
    } else if (result.table1) {
      lines.push('TABEL 1 — SALES PER BRAND (10 HARIAN)');
      lines.push('BRAND | RP | QTY');
      result.table1.table.forEach(function (r) {
        lines.push(r.brand + ' | ' + formatRp(r.rp) + ' | ' + formatRp(r.qty));
      });
      lines.push('TOTAL | ' + formatRp(result.table1.total.rp) + ' | ' + formatRp(result.table1.total.qty));
      lines.push('');
    }
    if (result.notes.length) {
      lines.push('CATATAN');
      result.notes.forEach(function (n) { lines.push('- ' + n); });
    }
    return lines.join('\n');
  }

  var pure = {
    KNOWN_BRANDS: KNOWN_BRANDS,
    parseNumber: parseNumber,
    formatRp: formatRp,
    sizeFromCode: sizeFromCode,
    combineSizes: combineSizes,
    shortName: shortName,
    parseArticleCell: parseArticleCell,
    parseReport: parseReport,
    summarizeBrands: summarizeBrands,
    bestSellers: bestSellers,
    buildResult: buildResult,
    buildBlocks: buildBlocks,
    itemsInRange: itemsInRange,
    exportArticleName: exportArticleName,
    resultToText: resultToText
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = pure;
  }

  // ==========================================================================
  // UI (browser saja)
  // ==========================================================================
  if (typeof document === 'undefined') return;

  var esc = function (v) {
    return typeof global.liamEscapeHtml === 'function'
      ? global.liamEscapeHtml(v)
      : String(v === null || v === undefined ? '' : v)
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };

  var state = {
    files: { 1: null, 2: null }, parsed: { 1: null, 2: null },
    result: null, selTen: null, selBest: null
  };

  function statusEl(slot) { return document.getElementById('rsStatus' + slot); }

  function setStatus(slot, html) {
    var el = statusEl(slot);
    if (el) el.innerHTML = html;
  }

  function readFileRows(file) {
    return new Promise(function (resolve, reject) {
      if (typeof global.XLSX === 'undefined') {
        reject(new Error('Library Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang halaman.'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('File tidak bisa dibaca dari perangkat.')); };
      reader.onload = function (e) {
        try {
          var wb = global.XLSX.read(new Uint8Array(e.target.result), { type: 'array' });
          if (!wb.SheetNames.length) throw new Error('File Excel tidak punya sheet.');
          var sheet = wb.Sheets[wb.SheetNames[0]];
          var rows = global.XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
          if (!rows.length) throw new Error('Sheet pertama kosong.');
          resolve(rows);
        } catch (err) { reject(err); }
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function describeParsed(slot, fileName, parsed) {
    var summary = summarizeBrands(parsed);
    var v = summary.verification;
    var html = '<b>' + esc(fileName) + '</b><br/>' +
      parsed.items.length.toLocaleString('id-ID') + ' baris data · kolom: ' + esc(parsed.columnsSource) + '<br/>';
    if (parsed.periodText) html += 'Periode terbaca: ' + esc(parsed.periodText) + '<br/>';
    if (v) {
      html += 'Grand Total laporan: qty ' + formatRp(v.grandQty) + ' · Rp ' + formatRp(v.grandRp) +
        (v.match ? ' · <span class="rs-ok">' + LiamIcons.icon('check','ic-sm') + ' hitungan cocok persis</span>'
                 : ' · <span class="rs-bad">' + LiamIcons.icon('warn','ic-sm') + ' selisih qty ' + v.diffQty + ', Rp ' + formatRp(v.diffRp) + '</span>');
    } else {
      html += '<span class="rs-bad">Grand Total tidak ditemukan di file.</span>';
    }
    setStatus(slot, html);
  }

  function tenDayTableHtml(blk) {
    var html = '<div class="rs-table-wrap"><table class="rs-table"><thead><tr>' +
      '<th>BRAND</th><th class="num">RP</th><th class="num">QTY</th>' +
      '</tr></thead><tbody>';
    blk.summary.table.forEach(function (r) {
      html += '<tr><td>' + esc(r.brand) + '</td><td class="num">' + formatRp(r.rp) +
        '</td><td class="num">' + formatRp(r.qty) + '</td></tr>';
    });
    html += '<tr class="rs-total"><td>TOTAL</td><td class="num">' + formatRp(blk.summary.total.rp) +
      '</td><td class="num">' + formatRp(blk.summary.total.qty) + '</td></tr>';
    return html + '</tbody></table></div>';
  }

  function bestTableHtml(blk) {
    var html = '';
    blk.best.brands.forEach(function (brand, bi) {
      var b = blk.best.byBrand[brand];
      html += '<div class="rs-brand-block"><div class="rs-brand-name">' + (bi + 1) + '. ' + esc(brand) + '</div>';
      html += '<div class="rs-table-wrap"><table class="rs-table"><thead><tr>' +
        '<th>Rank</th><th>Artikel</th><th class="num">Qty Sales</th><th>Size</th></tr></thead><tbody>';
      if (!b.top.length) {
        html += '<tr><td>-</td><td class="rs-muted">(tidak ada penjualan)</td><td class="num">0</td><td>-</td></tr>';
      } else {
        b.top.forEach(function (r) {
          html += '<tr><td class="rs-rank">' + esc(r.rank) + '</td><td>' + esc(r.article) +
            '</td><td class="num">' + formatRp(r.qty) + '</td><td>' + esc(r.size) + '</td></tr>';
        });
      }
      html += '</tbody></table></div></div>';
    });
    return html;
  }

  function chipGroup(kind, blocks, selectedKey) {
    return '<div class="chips rs-chips">' + blocks.map(function (blk) {
      return '<button class="chip' + (blk.key === selectedKey ? ' on' : '') +
        '" onclick="LiamReportSales.selectBlock(\'' + kind + '\', \'' + blk.key + '\')">' +
        esc(blk.key) + '</button>';
    }).join('') + '</div>';
  }

  function renderResult() {
    var box = document.getElementById('rsResult');
    if (!box || !state.result) return;
    var result = state.result;
    var html = '';

    if (result.blocks) {
      if (!state.selTen) state.selTen = result.blocks.tenDay[2].key;
      if (!state.selBest) state.selBest = result.blocks.best[result.blocks.best.length - 1].key;
      var tenBlk = result.blocks.tenDay.filter(function (b) { return b.key === state.selTen; })[0] ||
        result.blocks.tenDay[0];
      var bestBlk = result.blocks.best.filter(function (b) { return b.key === state.selBest; })[0] ||
        result.blocks.best[0];
      html += '<h4 class="rs-h">10 Harian — ' + esc(result.blocks.monthLabel) + '</h4>';
      html += chipGroup('ten', result.blocks.tenDay, tenBlk.key);
      html += '<p class="rs-period-label">' + esc(tenBlk.label) + '</p>';
      html += tenDayTableHtml(tenBlk);
      if (result.table1 && result.table1.verification) {
        var v = result.table1.verification;
        html += v.match
          ? '<p class="rs-verify rs-ok">' + LiamIcons.icon('check','ic-sm') + ' File 1 cocok persis dengan Grand Total laporannya (qty ' +
            formatRp(v.grandQty) + ' · Rp ' + formatRp(v.grandRp) + ').</p>'
          : '<p class="rs-verify rs-bad">' + LiamIcons.icon('warn','ic-sm') + ' File 1 selisih dari Grand Total: qty ' + v.diffQty +
            ' · Rp ' + formatRp(v.diffRp) + '.</p>';
      }
      if (result.crossCheck) {
        html += result.crossCheck.match
          ? '<p class="rs-verify rs-ok">' + LiamIcons.icon('check','ic-sm') + ' Verifikasi silang: File 1 sama persis dengan potongan ' +
            'tanggal ' + result.crossCheck.from + '-' + result.crossCheck.to + ' dari File 2.</p>'
          : '<p class="rs-verify rs-bad">' + LiamIcons.icon('warn','ic-sm') + ' Verifikasi silang selisih: File 1 qty ' +
            formatRp(result.crossCheck.file1Qty) + '/Rp ' + formatRp(result.crossCheck.file1Rp) +
            ' vs File 2 qty ' + formatRp(result.crossCheck.sliceQty) + '/Rp ' +
            formatRp(result.crossCheck.sliceRp) + '.</p>';
      }
      html += '<h4 class="rs-h">Best Seller Kumulatif — ' + esc(result.blocks.monthLabel) + '</h4>';
      html += chipGroup('best', result.blocks.best, bestBlk.key);
      html += '<p class="rs-period-label">DATA BEST SELLER ITEMS "MAP" · ' + esc(bestBlk.label) + '</p>';
      html += bestTableHtml(bestBlk);
    } else if (result.table1) {
      html += '<h4 class="rs-h">Tabel 1 — Sales per Brand (10 Harian)</h4>';
      html += tenDayTableHtml({ summary: result.table1 });
    }

    if (result.notes.length) {
      html += '<h4 class="rs-h">Catatan</h4><ul class="rs-notes">';
      result.notes.forEach(function (n) { html += '<li>' + esc(n) + '</li>'; });
      html += '</ul>';
    }

    html += '<button class="btn btn-accent btn-full" onclick="LiamReportSales.exportExcel()">' + LiamIcons.icon('download') + ' Export Excel Hasil (10 HARIAN + BEST SELLER)</button>' +
      '<button class="btn btn-glass btn-full" onclick="LiamReportSales.copyText()">' + LiamIcons.icon('copy') + ' Salin Teks Laporan</button>' +
      '<div id="rsCopyBox" hidden></div>';
    box.innerHTML = html;
    box.hidden = false;
  }

  global.LiamReportSales = {
    selectBlock: function (kind, key) {
      if (kind === 'ten') state.selTen = key; else state.selBest = key;
      renderResult();
    },

    onFileChange: function (slot, event) {
      var file = event.target.files && event.target.files[0];
      state.files[slot] = file || null;
      state.parsed[slot] = null;
      if (file) {
        setStatus(slot, '<b>' + esc(file.name) + '</b><br/>Siap diproses. Ketuk tombol Proses Laporan.');
      } else {
        setStatus(slot, 'Belum ada file dipilih.');
      }
    },

    process: function () {
      var btn = document.getElementById('rsProcessBtn');
      if (!state.files[1] && !state.files[2]) {
        alert('Pilih minimal satu file laporan dulu (File 1 dan/atau File 2).');
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'Memproses…'; }
      var jobs = [1, 2].map(function (slot) {
        if (!state.files[slot]) { state.parsed[slot] = null; return Promise.resolve(); }
        setStatus(slot, 'Membaca ' + esc(state.files[slot].name) + '…');
        return readFileRows(state.files[slot]).then(function (rows) {
          state.parsed[slot] = parseReport(rows);
          describeParsed(slot, state.files[slot].name, state.parsed[slot]);
        }).catch(function (err) {
          state.parsed[slot] = null;
          setStatus(slot, '<span class="rs-bad">Gagal: ' + esc(err.message) + '</span>');
        });
      });
      Promise.all(jobs).then(function () {
        state.result = buildResult(state.parsed[1], state.parsed[2]);
        state.selTen = null;
        state.selBest = null;
        renderResult();
        if (btn) { btn.disabled = false; btn.innerHTML = LiamIcons.icon('gear') + ' Proses Laporan'; }
        var box = document.getElementById('rsResult');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },

    exportExcel: function () {
      if (!state.result) return alert('Proses laporan dulu sebelum export.');
      if (typeof global.XLSX === 'undefined') {
        return alert('Library Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
      }
      var result = state.result;
      var XLSX = global.XLSX;
      var wb = XLSX.utils.book_new();

      function setCell(ws, r, c, value, opts) {
        opts = opts || {};
        var addr = XLSX.utils.encode_cell({ r: r, c: c });
        if (value === null || value === undefined || value === '') return;
        ws[addr] = opts.text
          ? { t: 's', v: String(value) }
          : (typeof value === 'number' ? { t: 'n', v: value } : { t: 's', v: String(value) });
        if (opts.fmt) ws[addr].z = opts.fmt;
      }

      // ---- Sheet "10 HARIAN": blok 2x2 ala template Liam ----
      var ws1 = {};
      var merges1 = [];
      if (result.blocks) {
        // Urutan posisi template: kiri atas 1-10, kanan atas 21-akhir,
        // kiri bawah 11-20, kanan bawah 1-akhir.
        var order = [result.blocks.tenDay[0], result.blocks.tenDay[2],
                     result.blocks.tenDay[1], result.blocks.tenDay[3]];
        order.forEach(function (blk, bi) {
          var col0 = (bi % 2) * 4;         // A-C dan E-G (D = spacer)
          var row0 = Math.floor(bi / 2) * 13;
          setCell(ws1, row0, col0, blk.label, { text: true });
          merges1.push({ s: { r: row0, c: col0 }, e: { r: row0, c: col0 + 2 } });
          ['BRAND', 'RP', 'QTY'].forEach(function (h, i) {
            setCell(ws1, row0 + 1, col0 + i, h, { text: true });
          });
          blk.summary.table.forEach(function (r, i) {
            var rr = row0 + 2 + i;
            setCell(ws1, rr, col0, r.brand, { text: true });
            setCell(ws1, rr, col0 + 1, r.rp, { fmt: '#,##0' });
            setCell(ws1, rr, col0 + 2, r.qty, { fmt: '#,##0' });
          });
          var tr = row0 + 2 + blk.summary.table.length;
          setCell(ws1, tr, col0, 'TOTAL', { text: true });
          setCell(ws1, tr, col0 + 1, blk.summary.total.rp, { fmt: '#,##0' });
          setCell(ws1, tr, col0 + 2, blk.summary.total.qty, { fmt: '#,##0' });
        });
        ws1['!ref'] = 'A1:G26';
        ws1['!merges'] = merges1;
        ws1['!cols'] = [{ wch: 14 }, { wch: 16 }, { wch: 8 }, { wch: 3 },
                        { wch: 14 }, { wch: 16 }, { wch: 8 }];
      }
      XLSX.utils.book_append_sheet(wb, ws1, '10 HARIAN');

      // ---- Sheet "BEST SELLER <BULAN>": blok kumulatif bertumpuk ----
      var ws2 = {};
      var merges2 = [];
      var monthName = result.blocks
        ? result.blocks.monthLabel.split(' ')[0] : 'BULAN';
      if (result.blocks) {
        var row = 0;
        result.blocks.best.forEach(function (blk) {
          setCell(ws2, row, 0, 'DATA BEST SELLER ITEMS "MAP"', { text: true });
          setCell(ws2, row + 1, 0, blk.label, { text: true });
          ['NO', 'BRAND', 'RANK', 'QTY SALES', 'SIZE', 'ARTIKEL'].forEach(function (h, i) {
            setCell(ws2, row + 3, i, h, { text: true });
          });
          var r0 = row + 4;
          blk.best.brands.forEach(function (brand, bi) {
            var b = blk.best.byBrand[brand];
            var br = r0 + bi * 3;
            setCell(ws2, br, 0, bi + 1);
            setCell(ws2, br, 1, brand, { text: true });
            merges2.push({ s: { r: br, c: 0 }, e: { r: br + 2, c: 0 } });
            merges2.push({ s: { r: br, c: 1 }, e: { r: br + 2, c: 1 } });
            ['1ST', '2ND', '3RD'].forEach(function (rank, ri) {
              var item = b.top[ri];
              setCell(ws2, br + ri, 2, rank, { text: true });
              if (item) {
                setCell(ws2, br + ri, 3, item.qty, { fmt: '#,##0' });
                // Size WAJIB teks agar "8-9" tidak berubah jadi tanggal.
                setCell(ws2, br + ri, 4, item.size, { text: true });
                setCell(ws2, br + ri, 5, exportArticleName(b.top, item), { text: true });
              } else {
                setCell(ws2, br + ri, 3, '-', { text: true });
                setCell(ws2, br + ri, 4, '-', { text: true });
                setCell(ws2, br + ri, 5, '-', { text: true });
              }
            });
          });
          row = r0 + blk.best.brands.length * 3 + 2;
        });
        ws2['!ref'] = 'A1:F' + row;
        ws2['!merges'] = merges2;
        ws2['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 8 }, { wch: 11 }, { wch: 12 }, { wch: 28 }];
      }
      XLSX.utils.book_append_sheet(wb, ws2, 'BEST SELLER ' + monthName);

      var tgl = typeof global.liamTodayLocal === 'function'
        ? global.liamTodayLocal() : new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, 'Liamvscan_Report_Sales_' + tgl + '.xlsx');
    },

    copyText: function () {
      if (!state.result) return alert('Proses laporan dulu sebelum menyalin.');
      var text = resultToText(state.result, {
        period1: state.parsed[1] ? state.parsed[1].periodText : '',
        period2: state.parsed[2] ? state.parsed[2].periodText : ''
      });
      var done = function () { alert('Teks laporan tersalin — siap tempel ke WhatsApp.'); };
      var fallback = function () {
        var box = document.getElementById('rsCopyBox');
        if (!box) return;
        box.hidden = false;
        box.innerHTML = '<p class="muted-text">Salin manual teks di bawah ini:</p>' +
          '<textarea class="rs-copy-text" rows="14" readonly></textarea>';
        var ta = box.querySelector('textarea');
        ta.value = text;
        ta.focus();
        ta.select();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(fallback);
      } else {
        fallback();
      }
    },

    // Untuk pengujian headless: akses hasil terakhir.
    _state: state,
    _pure: pure
  };
})(typeof window !== 'undefined' ? window : globalThis);
