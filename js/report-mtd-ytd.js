// ============================================================================
// LIAMVSCAN REPORT ANALISA MTD YTD v3.5 (com.xliamvr.scan)
// Menu kedua di tab Report, berdampingan dengan Sales YKN.
//
// LOGIKA SEMENTARA (test awal dari Liam, 2026-12-17 — logika lebih dalam
// menyusul dari toko; modul ini sengaja dipisah agar mudah diubah):
//   File MTD = merchandise bulan ini; File TY = merchandise Jan–bulan
//   berjalan. Kolom laporan: A=Brand, B=Division, E=Tanggal,
//   F="KODEARTIKEL / NAMA", G=Qty, I=Sales (Rp).
//   Hanya baris transaksi yang dijumlahkan; baris "Total For",
//   "Grand Total", "Page", dan header diabaikan. Grand Total laporan MAP
//   ada di kolom B (qty) dan D (Rp) — ditangkap untuk verifikasi.
//   Hasil per file: tabel Brand (QTY + Sales) urutan template BPA dan
//   tabel Kategori dari Division (QTY + Amount).
//
// ASUMSI TERCATAT (keputusan sementara Liam untuk test):
//   - Brand kosong/"0" DIHITUNG masuk brand dari awalan kode artikel
//     kolom F (SKE=SKECHERS, REE=REEBOK, AIW=AIRWALK, DIA=DIADORA,
//     PMA=PUMA, ASC=ASTEC, LOT=LOTTO) dan ditampilkan di panel
//     peringatan sebagai "brand dikenali dari kode" agar transparan.
//     Awalan kode tak dikenal -> tetap dikeluarkan + peringatan.
//   - Division kosong/"0" TIDAK masuk tabel kategori (tidak bisa
//     ditebak); selisih kategori vs Grand Total dijelaskan persis
//     sebesar baris itu. Baris di luar daftar resmi lainnya juga
//     dikeluarkan dari tabel terkait + peringatan, tidak diam-diam.
//   - Brand kosong diisi carry-forward dari baris di atasnya (format MAP
//     kadang mengosongkan brand berulang); nilai "0" TIDAK di-carry.
//   - Urutan brand mengikuti template: MTD DIADORA..LOTTO,
//     YTD SKECHERS..LOTTO. Brand resmi tanpa penjualan ditulis 0.
//   - File hanya diproses lokal di browser, tidak disimpan/diunggah.
// ============================================================================

(function (global) {
  'use strict';

  var BRAND_ORDER = {
    mtd: ['DIADORA', 'SKECHERS', 'REEBOK', 'PUMA', 'AIRWALK', 'ASTEC', 'LOTTO'],
    ytd: ['SKECHERS', 'DIADORA', 'AIRWALK', 'REEBOK', 'PUMA', 'ASTEC', 'LOTTO']
  };
  var CATEGORIES = ['APPAREL', 'FOOTWEAR', 'ACCESSORIES', 'SPORTS EQUIPMENT', 'BAGS'];
  var CODE_PREFIX_BRAND = {
    SKE: 'SKECHERS', REE: 'REEBOK', AIW: 'AIRWALK', DIA: 'DIADORA',
    PMA: 'PUMA', ASC: 'ASTEC', LOT: 'LOTTO'
  };
  var MONTH_NAMES_ID = ['JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
    'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];

  function cleanText(v) {
    return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  }

  // Angka format Indonesia/internasional, kurung negatif, awalan Rp.
  // (Sama dengan parser Sales YKN agar perilaku konsisten.)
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

  function normalizeBrand(raw) {
    var b = cleanText(raw).toUpperCase();
    var aliases = { 'SKECHER': 'SKECHERS', 'AIR WALK': 'AIRWALK' };
    return aliases[b] || b;
  }

  function normalizeDivision(raw) {
    var d = cleanText(raw).toUpperCase();
    var aliases = {
      'SPORT EQUIPMENT': 'SPORTS EQUIPMENT',
      'SPORTING EQUIPMENT': 'SPORTS EQUIPMENT',
      'ACCESSORY': 'ACCESSORIES', 'BAG': 'BAGS'
    };
    return aliases[d] || d;
  }

  function parseDateCell(text) {
    var m = String(text || '').match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!m) return null;
    return { d: +m[1], m: +m[2], y: +m[3] };
  }

  function fmtDate(x) {
    return String(x.d).padStart(2, '0') + '-' + String(x.m).padStart(2, '0') + '-' + x.y;
  }

  // Deteksi kolom dari header bila ada; fallback posisi MAP A/B/E/F/G/I.
  function detectColumns(rows) {
    var fallback = { brand: 0, division: 1, date: 4, article: 5, qty: 6, sales: 8, headerRow: -1, source: 'posisi A/B/G/I' };
    for (var r = 0; r < Math.min(rows.length, 30); r++) {
      var cells = (rows[r] || []).map(function (c) { return cleanText(c).toLowerCase(); });
      var find = function (re) {
        for (var i = 0; i < cells.length; i++) if (re.test(cells[i])) return i;
        return -1;
      };
      var brand = find(/brand/);
      var division = find(/division|kategori|category/);
      var qty = find(/^(qty|quantity|jumlah)/);
      var sales = find(/sales|amount|net sales|total rp|^rp$/);
      if (qty !== -1 && sales !== -1 && (brand !== -1 || division !== -1)) {
        return {
          brand: brand !== -1 ? brand : 0,
          division: division !== -1 ? division : 1,
          date: 4, article: 5,
          qty: qty, sales: sales, headerRow: r, source: 'header baris ' + (r + 1)
        };
      }
    }
    return fallback;
  }

  // --------------------------------------------------------------------------
  // Parser: rows -> { items, unmatched, grandTotal, period, notes }
  // items hanya baris yang brand DAN division-nya cocok daftar resmi.
  // --------------------------------------------------------------------------
  function parseMtdYtd(rows) {
    var cols = detectColumns(rows);
    var items = [];
    var unmatched = [];
    var grandTotal = null;
    var currentBrand = '';
    var currentDivision = '';
    var dates = [];
    var dataRows = 0;

    (rows || []).forEach(function (row, idx) {
      if (!row) return;
      var cells = row.map(function (c) { return c === null || c === undefined ? '' : c; });
      var joined = cells.map(cleanText).join(' ').trim();
      if (!joined) return;
      var firstText = cleanText(cells[cols.brand]) || cleanText(cells[0]);

      if (/^grand total/i.test(firstText) || /grand total/i.test(joined.slice(0, 30))) {
        // Format MAP: B=qty, C=nilai tengah, D=Rp.
        var gQty = parseNumber(cells[1]);
        var gRp = parseNumber(cells[3]);
        if (gQty === null || gRp === null) {
          var nums = cells.map(parseNumber).filter(function (n) { return n !== null; });
          if (nums.length >= 2) { gQty = nums[0]; gRp = nums[nums.length - 1]; }
        }
        if (gQty !== null && gRp !== null) grandTotal = { qty: gQty, rp: gRp };
        return;
      }
      if (/^total for/i.test(firstText) || /^sub ?total/i.test(firstText) ||
          /^page\s*:/i.test(firstText)) return;
      if (idx === cols.headerRow) return;
      if (/^brand( name)?$/i.test(firstText)) return;

      var qty = parseNumber(cells[cols.qty]);
      var rp = parseNumber(cells[cols.sales]);
      var articleCell = cleanText(cells[cols.article]);
      var brandRaw = cleanText(cells[cols.brand]);
      var divisionRaw = cleanText(cells[cols.division]);

      // Baris judul/header lain: tanpa angka -> lewati (brand resmi yang
      // tertulis tetap diingat untuk carry-forward).
      if (qty === null && rp === null) {
        var b0 = normalizeBrand(brandRaw);
        if (BRAND_ORDER.mtd.indexOf(b0) !== -1) currentBrand = b0;
        var d0 = normalizeDivision(divisionRaw);
        if (CATEGORIES.indexOf(d0) !== -1) currentDivision = d0;
        return;
      }
      dataRows++;

      var brand = normalizeBrand(brandRaw);
      if (!brand && currentBrand) brand = currentBrand; // carry-forward kosong saja
      if (BRAND_ORDER.mtd.indexOf(brand) !== -1) currentBrand = brand;
      var division = normalizeDivision(divisionRaw);
      if (!division && currentDivision) division = currentDivision;
      if (CATEGORIES.indexOf(division) !== -1) currentDivision = division;

      var date = parseDateCell(cleanText(cells[cols.date]));
      if (date) dates.push(date);
      var code = articleCell.split('/')[0].trim();

      var rec = {
        brand: brand, division: division, code: code,
        article: articleCell, date: date,
        qty: qty || 0, rp: rp || 0, row: idx + 1,
        brandInferred: false
      };
      // Brand kosong/"0": kenali dari awalan kode artikel (keputusan Liam).
      if (!brand || brand === '0') {
        var prefix = code.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
        if (CODE_PREFIX_BRAND[prefix]) {
          rec.brand = CODE_PREFIX_BRAND[prefix];
          rec.brandInferred = true;
        }
      }
      rec.brandOk = BRAND_ORDER.mtd.indexOf(rec.brand) !== -1;
      rec.divisionOk = CATEGORIES.indexOf(division) !== -1;
      items.push(rec);
      if (rec.brandInferred || !rec.brandOk || !rec.divisionOk) {
        var parts = [];
        if (rec.brandInferred) {
          parts.push('brand "' + (brandRaw || '(kosong)') + '" dikenali dari kode -> ' + rec.brand);
        } else if (!rec.brandOk) {
          parts.push('brand "' + (brandRaw || '(kosong)') + '" tidak cocok, dikeluarkan dari tabel brand');
        }
        if (!rec.divisionOk) {
          parts.push('division "' + (divisionRaw || '(kosong)') + '" tidak cocok, dikeluarkan dari tabel kategori');
        }
        rec.reason = parts.join('; ');
        unmatched.push(rec);
      }
    });

    var period = null;
    if (dates.length) {
      var sorted = dates.slice().sort(function (a, b) {
        return (a.y - b.y) || (a.m - b.m) || (a.d - b.d);
      });
      period = { from: sorted[0], to: sorted[sorted.length - 1] };
    }

    var notes = [];
    if (!grandTotal) notes.push('Baris Grand Total tidak ditemukan di file; verifikasi total tidak bisa dilakukan.');
    if (unmatched.length) {
      notes.push(unmatched.length + ' baris perlu perhatian (brand dikenali dari kode dan/atau division tidak cocok) dicatat di panel peringatan.');
    }

    return {
      items: items, unmatched: unmatched, grandTotal: grandTotal,
      period: period, dataRows: dataRows,
      columnsSource: cols.source, notes: notes
    };
  }

  function periodLabel(period, kind) {
    if (!period) return '';
    var f = period.from, l = period.to;
    if (f.y === l.y && f.m === l.m) {
      return f.d + ' - ' + l.d + ' ' + MONTH_NAMES_ID[l.m - 1] + ' ' + l.y;
    }
    if (f.y === l.y) {
      return MONTH_NAMES_ID[f.m - 1] + ' - ' + MONTH_NAMES_ID[l.m - 1] + ' ' + l.y;
    }
    return fmtDate(f) + ' s/d ' + fmtDate(l);
  }

  // --------------------------------------------------------------------------
  // Ringkasan satu file: tabel brand (urutan template) + kategori + verifikasi.
  // --------------------------------------------------------------------------
  function summarize(parsed, kind) {
    var order = BRAND_ORDER[kind] || BRAND_ORDER.mtd;
    var byBrand = {};
    order.forEach(function (b) { byBrand[b] = { brand: b, qty: 0, rp: 0 }; });
    var byCat = {};
    CATEGORIES.forEach(function (c) { byCat[c] = { category: c, qty: 0, rp: 0 }; });
    parsed.items.forEach(function (it) {
      if (it.brandOk) {
        byBrand[it.brand].qty += it.qty;
        byBrand[it.brand].rp += it.rp;
      }
      if (it.divisionOk) {
        byCat[it.division].qty += it.qty;
        byCat[it.division].rp += it.rp;
      }
    });
    var brandTable = order.map(function (b) { return byBrand[b]; });
    var catTable = CATEGORIES.map(function (c) { return byCat[c]; });
    var sum = function (t) {
      return t.reduce(function (a, r) { return { qty: a.qty + r.qty, rp: a.rp + r.rp }; },
        { qty: 0, rp: 0 });
    };
    var brandTotal = sum(brandTable);
    var catTotal = sum(catTable);
    // Selisih kategori vs Grand Total = baris division tak cocok saja;
    // selisih brand vs Grand Total = baris brand tak cocok saja.
    var unmatchedTotal = sum(parsed.unmatched.filter(function (u) { return !u.divisionOk; }));
    var brandExcludedTotal = sum(parsed.unmatched.filter(function (u) { return !u.brandOk; }));
    var verification = {
      brandCatEqual: brandTotal.qty === catTotal.qty && brandTotal.rp === catTotal.rp,
      grandTotal: parsed.grandTotal,
      diffQty: parsed.grandTotal ? brandTotal.qty - parsed.grandTotal.qty : null,
      diffRp: parsed.grandTotal ? brandTotal.rp - parsed.grandTotal.rp : null,
      unmatchedTotal: unmatchedTotal,
      brandExcludedTotal: brandExcludedTotal,
      catDiffQty: parsed.grandTotal ? catTotal.qty - parsed.grandTotal.qty : null,
      catDiffRp: parsed.grandTotal ? catTotal.rp - parsed.grandTotal.rp : null,
      // Selisih brand & kategori vs Grand Total terjelaskan persis?
      diffExplained: parsed.grandTotal
        ? (brandTotal.qty + brandExcludedTotal.qty === parsed.grandTotal.qty &&
           brandTotal.rp + brandExcludedTotal.rp === parsed.grandTotal.rp &&
           catTotal.qty + unmatchedTotal.qty === parsed.grandTotal.qty &&
           catTotal.rp + unmatchedTotal.rp === parsed.grandTotal.rp)
        : false,
      match: parsed.grandTotal
        ? (brandTotal.qty === parsed.grandTotal.qty && brandTotal.rp === parsed.grandTotal.rp)
        : false
    };
    return {
      kind: kind, brandTable: brandTable, catTable: catTable,
      brandTotal: brandTotal, catTotal: catTotal,
      unmatched: parsed.unmatched, verification: verification,
      period: parsed.period, periodLabel: periodLabel(parsed.period, kind),
      notes: parsed.notes
    };
  }

  function buildResult(parsedMtd, parsedYtd) {
    return {
      mtd: parsedMtd ? summarize(parsedMtd, 'mtd') : null,
      ytd: parsedYtd ? summarize(parsedYtd, 'ytd') : null
    };
  }

  // Baris-baris sheet export (array of array) — murni agar bisa dites.
  function sheetRows(summary, kind) {
    var title = kind === 'ytd'
      ? 'Brand Performance Analysis YTD' : 'Brand Performance Analysis MTD';
    var rows = [
      [title],
      ['SSFE SPORTS STATION YOGYA KUNINGAN'],
      [summary && summary.periodLabel ? summary.periodLabel : ''],
      []
    ];
    if (!summary) {
      rows.push(['(file ' + kind.toUpperCase() + ' belum diproses)']);
      return rows;
    }
    rows.push(['NO', 'Brand', 'QTY', 'SALES']);
    summary.brandTable.forEach(function (r, i) {
      rows.push([i + 1, r.brand, r.qty, r.rp]);
    });
    rows.push(['', 'TOTAL', summary.brandTotal.qty, summary.brandTotal.rp]);
    rows.push([]);
    rows.push([kind === 'ytd' ? 'YTD SALES Product Division' : 'MTD SALES Product Division']);
    rows.push(['NO', 'CATEGORY', 'QTY', 'AMOUNT']);
    summary.catTable.forEach(function (r, i) {
      rows.push([i + 1, r.category, r.qty, r.rp]);
    });
    rows.push(['', 'TOTAL', summary.catTotal.qty, summary.catTotal.rp]);
    if (summary.unmatched.length) {
      rows.push([]);
      rows.push(['CATATAN BARIS PERLU PERHATIAN (brand dikenali dari kode / division tidak cocok)']);
      rows.push(['Tanggal', 'Kode Artikel', 'QTY', 'SALES', 'Alasan']);
      summary.unmatched.forEach(function (u) {
        rows.push([u.date ? fmtDate(u.date) : '-', u.code || '-', u.qty, u.rp, u.reason]);
      });
      var v = summary.verification;
      if (v.grandTotal) {
        rows.push(['Total brand cocok Grand Total bila brand dikenali dari kode dihitung; ' +
          'selisih kategori terhadap Grand Total persis sebesar baris division tidak cocok: qty ' +
          formatRp(v.unmatchedTotal.qty) + ' · Rp ' + formatRp(v.unmatchedTotal.rp) + '.']);
      }
    }
    return rows;
  }

  function resultToText(result) {
    var lines = ['ANALISA MTD YTD — SSFE SPORTS STATION YOGYA KUNINGAN'];
    [['mtd', 'MTD'], ['ytd', 'YTD']].forEach(function (pair) {
      var s = result[pair[0]];
      if (!s) return;
      lines.push('');
      lines.push(pair[1] + (s.periodLabel ? ' · ' + s.periodLabel : ''));
      lines.push('BRAND | QTY | SALES');
      s.brandTable.forEach(function (r) {
        lines.push(r.brand + ' | ' + formatRp(r.qty) + ' | ' + formatRp(r.rp));
      });
      lines.push('TOTAL | ' + formatRp(s.brandTotal.qty) + ' | ' + formatRp(s.brandTotal.rp));
      lines.push('KATEGORI | QTY | AMOUNT');
      s.catTable.forEach(function (r) {
        lines.push(r.category + ' | ' + formatRp(r.qty) + ' | ' + formatRp(r.rp));
      });
      lines.push('TOTAL | ' + formatRp(s.catTotal.qty) + ' | ' + formatRp(s.catTotal.rp));
      var v = s.verification;
      if (v.grandTotal) {
        lines.push(v.match
          ? 'Verifikasi brand: cocok persis Grand Total (qty ' + formatRp(v.grandTotal.qty) +
            ' · Rp ' + formatRp(v.grandTotal.rp) + ').'
          : 'Verifikasi brand: selisih dari Grand Total qty ' + formatRp(v.diffQty) +
            ' · Rp ' + formatRp(v.diffRp) +
            (v.diffExplained ? ' — terjelaskan baris di bawah.' : ' — TIDAK terjelaskan, periksa file.'));
        if (v.catDiffQty !== 0 || v.catDiffRp !== 0) {
          lines.push('Verifikasi kategori: selisih dari Grand Total qty ' +
            formatRp(v.catDiffQty) + ' · Rp ' + formatRp(v.catDiffRp) +
            (v.diffExplained ? ' — persis baris division tidak cocok di bawah.' : ' — TIDAK terjelaskan, periksa file.'));
        }
      }
      if (s.unmatched.length) {
        lines.push('Baris perlu perhatian:');
        s.unmatched.forEach(function (u) {
          lines.push('- ' + (u.date ? fmtDate(u.date) : '-') + ' · ' + (u.code || '-') +
            ' · qty ' + formatRp(u.qty) + ' · Rp ' + formatRp(u.rp) + ' · ' + u.reason);
        });
      }
    });
    return lines.join('\n');
  }

  var pure = {
    BRAND_ORDER: BRAND_ORDER, CATEGORIES: CATEGORIES,
    parseNumber: parseNumber, formatRp: formatRp,
    parseMtdYtd: parseMtdYtd, summarize: summarize,
    buildResult: buildResult, sheetRows: sheetRows,
    resultToText: resultToText, periodLabel: periodLabel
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
    files: { mtd: null, ytd: null },
    parsed: { mtd: null, ytd: null },
    result: null, sel: 'mtd'
  };

  function setStatus(kind, html) {
    var el = document.getElementById(kind === 'mtd' ? 'myStatusMtd' : 'myStatusYtd');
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
          var rows = global.XLSX.utils.sheet_to_json(
            wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
          if (!rows.length) throw new Error('Sheet pertama kosong.');
          resolve(rows);
        } catch (err) { reject(err); }
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function describeParsed(kind, fileName, parsed) {
    var s = summarize(parsed, kind);
    var v = s.verification;
    var html = '<b>' + esc(fileName) + '</b><br/>' +
      parsed.dataRows.toLocaleString('id-ID') + ' baris data · kolom: ' +
      esc(parsed.columnsSource) + '<br/>';
    if (s.periodLabel) html += 'Periode terbaca: ' + esc(s.periodLabel) + '<br/>';
    if (v.grandTotal) {
      html += 'Grand Total laporan: qty ' + formatRp(v.grandTotal.qty) +
        ' · Rp ' + formatRp(v.grandTotal.rp);
      if (v.match && v.catDiffQty === 0 && v.catDiffRp === 0) {
        html += ' · <span class="rs-ok">' + LiamIcons.icon('check', 'ic-sm') +
          ' hitungan cocok persis</span>';
      } else if (v.diffExplained) {
        html += ' · <span class="rs-bad">' + LiamIcons.icon('warn', 'ic-sm') +
          ' brand cocok; kategori selisih qty ' + formatRp(v.catDiffQty) +
          ', Rp ' + formatRp(v.catDiffRp) + ' (division tidak cocok)</span>';
      } else {
        html += ' · <span class="rs-bad">' + LiamIcons.icon('warn', 'ic-sm') +
          ' selisih qty ' + formatRp(v.diffQty) + ', Rp ' + formatRp(v.diffRp) +
          ' — tidak terjelaskan</span>';
      }
    } else {
      html += '<span class="rs-bad">Grand Total tidak ditemukan di file.</span>';
    }
    setStatus(kind, html);
  }

  function tableHtml(head, rows, total) {
    var html = '<div class="rs-table-wrap"><table class="rs-table"><thead><tr>' +
      head.map(function (h, i) {
        return '<th' + (i > 0 ? ' class="num"' : '') + '>' + esc(h) + '</th>';
      }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr><td>' + esc(r[0]) + '</td><td class="num">' + formatRp(r[1]) +
        '</td><td class="num">' + formatRp(r[2]) + '</td></tr>';
    });
    html += '<tr class="rs-total"><td>TOTAL</td><td class="num">' + formatRp(total.qty) +
      '</td><td class="num">' + formatRp(total.rp) + '</td></tr>';
    return html + '</tbody></table></div>';
  }

  function summaryHtml(s, kind) {
    var v = s.verification;
    var html = '<p class="rs-period-label">' + (kind === 'ytd' ? 'YTD' : 'MTD') +
      (s.periodLabel ? ' · ' + esc(s.periodLabel) : '') + '</p>';
    html += '<h4 class="rs-h">Brand</h4>' + tableHtml(['BRAND', 'QTY', 'SALES'],
      s.brandTable.map(function (r) { return [r.brand, r.qty, r.rp]; }), s.brandTotal);
    html += '<h4 class="rs-h">Kategori (Division)</h4>' + tableHtml(['CATEGORY', 'QTY', 'AMOUNT'],
      s.catTable.map(function (r) { return [r.category, r.qty, r.rp]; }), s.catTotal);
    html += v.brandCatEqual
      ? '<p class="rs-verify rs-ok">' + LiamIcons.icon('check', 'ic-sm') +
        ' Total brand = total kategori (qty ' + formatRp(s.brandTotal.qty) +
        ' · Rp ' + formatRp(s.brandTotal.rp) + ').</p>'
      : '<p class="rs-verify rs-bad">' + LiamIcons.icon('warn', 'ic-sm') +
        ' Total brand (qty ' + formatRp(s.brandTotal.qty) + ' · Rp ' +
        formatRp(s.brandTotal.rp) + ') beda dari total kategori (qty ' +
        formatRp(s.catTotal.qty) + ' · Rp ' + formatRp(s.catTotal.rp) +
        ') — selisihnya baris division tidak cocok di bawah.</p>';
    if (v.grandTotal) {
      if (v.match && v.catDiffQty === 0 && v.catDiffRp === 0) {
        html += '<p class="rs-verify rs-ok">' + LiamIcons.icon('check', 'ic-sm') +
          ' Brand dan kategori cocok persis Grand Total laporan.</p>';
      } else if (v.diffExplained) {
        html += '<p class="rs-verify rs-ok">' + LiamIcons.icon('check', 'ic-sm') +
          ' Total brand cocok persis Grand Total laporan.</p>' +
          '<p class="rs-verify rs-bad">' + LiamIcons.icon('warn', 'ic-sm') +
          ' Kategori selisih dari Grand Total qty ' + formatRp(v.catDiffQty) +
          ' · Rp ' + formatRp(v.catDiffRp) +
          ' — persis baris division tidak cocok di bawah.</p>';
      } else {
        html += '<p class="rs-verify rs-bad">' + LiamIcons.icon('warn', 'ic-sm') +
          ' Selisih dari Grand Total (brand qty ' + formatRp(v.diffQty) +
          ' · Rp ' + formatRp(v.diffRp) + '; kategori qty ' +
          formatRp(v.catDiffQty) + ' · Rp ' + formatRp(v.catDiffRp) +
          ') — tidak terjelaskan, periksa file.</p>';
      }
    }
    if (s.unmatched.length) {
      html += '<div class="my-warn"><h4 class="rs-h">' + LiamIcons.icon('warn', 'ic-sm') +
        ' Baris perlu perhatian</h4>' +
        '<div class="rs-table-wrap"><table class="rs-table"><thead><tr>' +
        '<th>Tanggal</th><th>Kode Artikel</th><th class="num">QTY</th>' +
        '<th class="num">SALES</th></tr></thead><tbody>';
      s.unmatched.forEach(function (u) {
        html += '<tr><td>' + esc(u.date ? fmtDate(u.date) : '-') + '</td><td>' +
          esc(u.code || '-') + '<br/><span class="rs-muted">' + esc(u.reason) +
          '</span></td><td class="num">' + formatRp(u.qty) + '</td><td class="num">' +
          formatRp(u.rp) + '</td></tr>';
      });
      html += '</tbody></table></div></div>';
    }
    return html;
  }

  function renderResult() {
    var box = document.getElementById('myResult');
    if (!box || !state.result) return;
    var kinds = ['mtd', 'ytd'].filter(function (k) { return state.result[k]; });
    if (kinds.indexOf(state.sel) === -1) state.sel = kinds[0];
    var html = '<div class="chips rs-chips">' + kinds.map(function (k) {
      return '<button class="chip' + (k === state.sel ? ' on' : '') +
        '" onclick="LiamReportMtdYtd.select(\'' + k + '\')">' +
        (k === 'ytd' ? 'YTD' : 'MTD') + '</button>';
    }).join('') + '</div>';
    html += summaryHtml(state.result[state.sel], state.sel);
    html += '<button class="btn btn-accent btn-full" onclick="LiamReportMtdYtd.exportExcel()">' +
      LiamIcons.icon('download') + ' Export Excel (Analisa Mtd Ytd)</button>' +
      '<button class="btn btn-glass btn-full" onclick="LiamReportMtdYtd.copyText()">' +
      LiamIcons.icon('copy') + ' Salin Teks Ringkasan</button>' +
      '<div id="myCopyBox" hidden></div>';
    box.innerHTML = html;
    box.hidden = false;
  }

  global.LiamReportMtdYtd = {
    select: function (kind) { state.sel = kind; renderResult(); },

    onFileChange: function (kind, event) {
      var file = event.target.files && event.target.files[0];
      state.files[kind] = file || null;
      state.parsed[kind] = null;
      setStatus(kind, file
        ? '<b>' + esc(file.name) + '</b><br/>Siap diproses. Ketuk tombol Proses Analisa.'
        : 'Belum ada file dipilih.');
    },

    process: function () {
      var btn = document.getElementById('myProcessBtn');
      if (!state.files.mtd && !state.files.ytd) {
        alert('Pilih minimal satu file dulu (MTD dan/atau TY).');
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'Memproses…'; }
      var jobs = ['mtd', 'ytd'].map(function (kind) {
        if (!state.files[kind]) { state.parsed[kind] = null; return Promise.resolve(); }
        setStatus(kind, 'Membaca ' + esc(state.files[kind].name) + '…');
        return readFileRows(state.files[kind]).then(function (rows) {
          state.parsed[kind] = parseMtdYtd(rows);
          describeParsed(kind, state.files[kind].name, state.parsed[kind]);
        }).catch(function (err) {
          state.parsed[kind] = null;
          setStatus(kind, '<span class="rs-bad">Gagal: ' + esc(err.message) + '</span>');
        });
      });
      Promise.all(jobs).then(function () {
        state.result = buildResult(state.parsed.mtd, state.parsed.ytd);
        state.sel = state.result.mtd ? 'mtd' : 'ytd';
        renderResult();
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = LiamIcons.icon('gear') + ' Proses Analisa';
        }
        var box = document.getElementById('myResult');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },

    exportExcel: function () {
      if (!state.result) return alert('Proses analisa dulu sebelum export.');
      if (typeof global.XLSX === 'undefined') {
        return alert('Library Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
      }
      var XLSX = global.XLSX;
      var wb = XLSX.utils.book_new();
      [['mtd', 'BPA MTD SS Non LC'], ['ytd', 'BPA YTD SS Non LC']].forEach(function (pair) {
        var rows = sheetRows(state.result[pair[0]], pair[0]);
        var ws = {};
        rows.forEach(function (row, r) {
          row.forEach(function (value, c) {
            if (value === null || value === undefined || value === '') return;
            var addr = XLSX.utils.encode_cell({ r: r, c: c });
            ws[addr] = typeof value === 'number'
              ? { t: 'n', v: value, z: '#,##0' }
              : { t: 's', v: String(value) };
          });
        });
        ws['!ref'] = 'A1:E' + rows.length;
        ws['!cols'] = [{ wch: 8 }, { wch: 24 }, { wch: 12 }, { wch: 18 }, { wch: 44 }];
        ws['!merges'] = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
          { s: { r: 2, c: 0 }, e: { r: 2, c: 3 } }
        ];
        XLSX.utils.book_append_sheet(wb, ws, pair[1]);
      });
      XLSX.writeFile(wb, 'Analisa Mtd Ytd.xlsx');
    },

    copyText: function () {
      if (!state.result) return alert('Proses analisa dulu sebelum menyalin.');
      var text = resultToText(state.result);
      var done = function () { alert('Teks ringkasan tersalin — siap tempel ke WhatsApp.'); };
      var fallback = function () {
        var box = document.getElementById('myCopyBox');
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

    _state: state,
    _pure: pure
  };
})(typeof window !== 'undefined' ? window : globalThis);
