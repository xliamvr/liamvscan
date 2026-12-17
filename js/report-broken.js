// ============================================================================
// LIAMVSCAN REPORT BROKEN SIZE v3.7 (com.xliamvr.scan)
// Menu ketiga di tab Report (hub kartu), logika asli Liam untuk SSFE
// (Sports Station Yogya Kuningan) dari file Stock Position Report.
//
// LOGIKA (persis spesifikasi Liam):
//   Data mulai baris 3. Kolom: A=Brand, B=Category, C=Sub Category 1,
//   D=Sub Category 2, E=Item Description ("KODE / nama, warna, size"),
//   F=Barcode, G=Price, H=Qty, I=Value. Baris "Grand Total For Stock
//   Quantity & Value" (qty total di kolom B) dan baris di bawahnya
//   bukan data. Tanggal periode diambil dari header di dalam file,
//   bukan nama file; bila tidak terbaca ditampilkan jujur.
//   Baris Qty=0 tidak dihitung sebagai size; ART yang total stoknya 0
//   tidak dihitung sebagai SKU.
//   ART = kode sebelum " / ", buang 6 karakter terakhir (warna+size)
//   bila panjang kode > 13 karakter, selain itu kode utuh.
//   SIZE COUNT = jumlah baris per ART dengan qty > 0. QTY = total ART.
//   Batas Broken (SIZE COUNT <= batas): FOOTWEAR 3, APPAREL 2,
//   ACCESSORIES 2, BAGS 3, SPORTS EQUIPMENT 4. Kategori di luar daftar
//   ditampilkan sebagai peringatan, tidak dibuang diam-diam dan
//   batasnya tidak ditebak.
//   Export .xlsx 3 sheet ("Broken Size Print" di depan, "Stock Mentah",
//   "Broken Generate") dengan semua angka berupa rumus Excel hidup
//   (ART/CEK, INDEX/MATCH + SUMIF, SUMPRODUCT + IFERROR), kolom IL
//   kosong berwarna kuning, siap print A4 portrait fit 1 halaman lebar.
//   File hanya diproses lokal di browser, tidak disimpan/diunggah.
// ============================================================================

(function (global) {
  'use strict';

  var CATEGORY_ORDER = ['FOOTWEAR', 'APPAREL', 'ACCESSORIES', 'BAGS', 'SPORTS EQUIPMENT'];
  var BROKEN_LIMIT = {
    'FOOTWEAR': 3, 'APPAREL': 2, 'ACCESSORIES': 2, 'BAGS': 3, 'SPORTS EQUIPMENT': 4
  };
  var MONTH_NAMES_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

  function cleanText(v) {
    return String(v === null || v === undefined ? '' : v).replace(/\s+/g, ' ').trim();
  }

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

  function formatNum(value) {
    var n = Math.round(Number(value) || 0);
    return String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') === '0'
      ? '0' : (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function formatPct(part, total) {
    if (!total) return '0,0%';
    return (part / total * 100).toFixed(1).replace('.', ',') + '%';
  }

  // ART dari Item Description: kode sebelum " / ", buang 6 karakter
  // terakhir bila panjang kode > 13.
  function artOf(itemDescription) {
    var text = cleanText(itemDescription);
    var code = text.split(' / ')[0].trim();
    if (code.length > 13) code = code.slice(0, code.length - 6);
    return code;
  }

  // Tanggal periode dari header laporan di dalam file (baris-baris awal),
  // mis. "Stock Position Report For 10-12-2026 ..." atau sel Date.
  function parsePeriod(rows) {
    var limit = Math.min(rows.length, 6);
    // Utamakan tanggal pada Report Title ("... For 10-12-2026 ...");
    // sel Date bisa terformat ambigu (mm/dd) oleh pembaca Excel.
    var patterns = [/for\s+(\d{1,2})[-/](\d{1,2})[-/](\d{4})/i,
      /(\d{1,2})[-/](\d{1,2})[-/](\d{4})/];
    for (var pi = 0; pi < patterns.length; pi++) {
    for (var r = 0; r < limit; r++) {
      var row = rows[r] || [];
      for (var c = 0; c < row.length; c++) {
        var text = cleanText(row[c]);
        var m = text.match(patterns[pi]);
        if (m) {
          var d = parseInt(m[1], 10), mo = parseInt(m[2], 10), y = parseInt(m[3], 10);
          if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
            return {
              day: d, month: mo, year: y,
              label: d + ' ' + MONTH_NAMES_ID[mo - 1] + ' ' + y,
              labelUpper: (d + ' ' + MONTH_NAMES_ID[mo - 1] + ' ' + y).toUpperCase(),
              short: ('0' + d).slice(-2) + '-' + ('0' + mo).slice(-2) + '-' + y
            };
          }
        }
      }
    }
    }
    return null;
  }

  function parseStock(rows) {
    rows = rows || [];
    var period = parsePeriod(rows);
    var grandQty = null;
    var end = rows.length;
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r] || [];
      var joined = row.map(cleanText).join(' ');
      if (/grand\s*total/i.test(joined)) {
        end = r;
        grandQty = parseNumber(row[1]);
        if (grandQty === null) {
          for (var c = 0; c < row.length; c++) {
            var n = parseNumber(row[c]);
            if (n !== null) { grandQty = n; break; }
          }
        }
        break;
      }
    }
    var items = [];
    var totalQty = 0;
    for (var i = 2; i < end; i++) {
      var cells = rows[i] || [];
      var brand = cleanText(cells[0]).toUpperCase();
      var category = cleanText(cells[1]).toUpperCase();
      var desc = cleanText(cells[4]);
      if (!brand && !category && !desc) continue;
      var qty = parseNumber(cells[7]);
      if (qty === null) qty = 0;
      totalQty += qty;
      items.push({
        brand: brand, category: category,
        sub1: cleanText(cells[2]), sub2: cleanText(cells[3]),
        desc: desc, barcode: cleanText(cells[5]),
        price: parseNumber(cells[6]), qty: qty, value: parseNumber(cells[8]),
        art: artOf(desc),
        raw: [cleanText(cells[0]), cleanText(cells[1]), cleanText(cells[2]),
          cleanText(cells[3]), desc, cleanText(cells[5]),
          parseNumber(cells[6]), qty, parseNumber(cells[8])]
      });
    }
    return {
      period: period, items: items, dataRows: items.length,
      totalQty: totalQty, grandQty: grandQty
    };
  }

  function summarize(parsed) {
    var byArt = {};
    var order = [];
    parsed.items.forEach(function (it) {
      if (!it.art) return;
      if (!byArt[it.art]) {
        byArt[it.art] = {
          art: it.art, brand: it.brand, category: it.category,
          sizeCount: 0, qty: 0
        };
        order.push(it.art);
      }
      if (it.qty > 0) byArt[it.art].sizeCount += 1;
      byArt[it.art].qty += it.qty;
    });
    var arts = order.map(function (a) { return byArt[a]; })
      .filter(function (a) { return a.qty > 0; })
      .sort(function (x, y) { return x.art < y.art ? -1 : (x.art > y.art ? 1 : 0); });

    var unknown = arts.filter(function (a) {
      return !Object.prototype.hasOwnProperty.call(BROKEN_LIMIT, a.category);
    });

    var blocks = CATEGORY_ORDER.map(function (cat) {
      var limit = BROKEN_LIMIT[cat];
      var catArts = arts.filter(function (a) { return a.category === cat; });
      var brands = [];
      catArts.forEach(function (a) {
        if (brands.indexOf(a.brand) === -1) brands.push(a.brand);
      });
      brands.sort();
      var rows = brands.map(function (brand) {
        var list = catArts.filter(function (a) { return a.brand === brand; });
        var broken = list.filter(function (a) { return a.sizeCount <= limit; });
        var sumQty = function (l) {
          return l.reduce(function (s, a) { return s + a.qty; }, 0);
        };
        return {
          brand: brand,
          skuBroken: broken.length,
          skuNot: list.length - broken.length,
          skuTotal: list.length,
          qtyBroken: sumQty(broken),
          qtyNot: sumQty(list) - sumQty(broken),
          qtyTotal: sumQty(list)
        };
      });
      var total = rows.reduce(function (t, r) {
        t.skuBroken += r.skuBroken; t.skuNot += r.skuNot; t.skuTotal += r.skuTotal;
        t.qtyBroken += r.qtyBroken; t.qtyNot += r.qtyNot; t.qtyTotal += r.qtyTotal;
        return t;
      }, { skuBroken: 0, skuNot: 0, skuTotal: 0, qtyBroken: 0, qtyNot: 0, qtyTotal: 0 });
      return { category: cat, limit: limit, rows: rows, total: total };
    });

    var blocksQty = blocks.reduce(function (s, b) { return s + b.total.qtyTotal; }, 0);
    return {
      period: parsed.period, dataRows: parsed.dataRows,
      totalQty: parsed.totalQty, grandQty: parsed.grandQty,
      match: parsed.grandQty !== null && parsed.totalQty === parsed.grandQty,
      diffQty: parsed.grandQty === null ? null : parsed.totalQty - parsed.grandQty,
      arts: arts, skuTotal: arts.length, blocks: blocks, blocksQty: blocksQty,
      unknown: unknown
    };
  }

  function resultToText(result) {
    var lines = [];
    lines.push('BROKEN SIZE SSFE' + (result.period
      ? ' PERIODE ' + result.period.labelUpper : ' (periode tidak terbaca)'));
    lines.push('SSFE - SPORT STATION YOGYA KUNINGAN | DATA BROKEN');
    result.blocks.forEach(function (b) {
      lines.push('');
      lines.push(b.category + ' (batas Broken: size count <= ' + b.limit + ')');
      b.rows.forEach(function (r) {
        lines.push(r.brand + ' | SKU ' + r.skuBroken + '/' + r.skuTotal +
          ' (' + formatPct(r.skuBroken, r.skuTotal) + ') | Qty ' + r.qtyBroken +
          '/' + r.qtyTotal + ' (' + formatPct(r.qtyBroken, r.qtyTotal) + ')' +
          ' | EOH ' + formatNum(r.qtyTotal));
      });
      lines.push('Grand Total | SKU ' + b.total.skuBroken + '/' + b.total.skuTotal +
        ' (' + formatPct(b.total.skuBroken, b.total.skuTotal) + ') | Qty ' +
        b.total.qtyBroken + '/' + b.total.qtyTotal +
        ' (' + formatPct(b.total.qtyBroken, b.total.qtyTotal) + ')' +
        ' | EOH ' + formatNum(b.total.qtyTotal));
    });
    if (result.unknown.length) {
      lines.push('');
      lines.push('Kategori di luar daftar (tidak masuk blok, batas tidak ditebak):');
      result.unknown.forEach(function (a) {
        lines.push('- ' + a.art + ' | ' + a.brand + ' | ' + (a.category || '(kosong)') +
          ' | qty ' + formatNum(a.qty));
      });
    }
    lines.push('');
    lines.push('Total qty semua blok: ' + formatNum(result.blocksQty) +
      ' · Total qty file: ' + formatNum(result.totalQty) +
      (result.grandQty !== null
        ? ' · Grand Total laporan: ' + formatNum(result.grandQty) +
          (result.match ? ' (cocok persis)' : ' (selisih ' + formatNum(result.diffQty) + ')')
        : ' · Grand Total tidak ditemukan di file'));
    return lines.join('\n');
  }

  // Susunan 3 sheet export. Sel: {v} nilai, {f} rumus, {z} format angka,
  // {s} gaya (diterapkan semaksimal yang didukung SheetJS).
  function buildSheets(parsed, result) {
    var periodLabel = result.period ? result.period.label : '(periode tidak terbaca)';
    var periodUpper = result.period ? result.period.labelUpper : '(PERIODE TIDAK TERBACA)';
    var periodShort = result.period ? result.period.short : '-';

    // --- Stock Mentah: data mentah + ART (J) + CEK (K) berumus ---
    var mentah = [['Brand', 'Category', 'Sub Category 1', 'Sub Category 2',
      'Item Description', 'Barcode', 'Price', 'Qty', 'Value', 'ART', 'CEK']
      .map(function (h) { return { v: h, s: 'header' }; })];
    parsed.items.forEach(function (it, i) {
      var r = i + 2;
      var row = it.raw.map(function (v, c) {
        if (v === null || v === undefined || v === '') return null;
        return (c === 6 || c === 7 || c === 8)
          ? { v: v, z: '#,##0' } : { v: String(v) };
      });
      row.push({ f: 'IF(LEN(TRIM(LEFT(E' + r + ',FIND(" / ",E' + r + ')-1)))>13,' +
        'LEFT(TRIM(LEFT(E' + r + ',FIND(" / ",E' + r + ')-1)),' +
        'LEN(TRIM(LEFT(E' + r + ',FIND(" / ",E' + r + ')-1)))-6),' +
        'TRIM(LEFT(E' + r + ',FIND(" / ",E' + r + ')-1)))' });
      row.push({ f: 'IF(H' + r + '>0,1,0)', z: '#,##0' });
      mentah.push(row);
    });
    var lastMentah = parsed.items.length + 1;

    // --- Broken Generate: daftar ART berstok, semua kolom rumus ---
    var gen = [['ART', 'BRAND', 'CATEGORY', 'SIZE COUNT', 'QTY']
      .map(function (h) { return { v: h, s: 'header' }; })];
    result.arts.forEach(function (a, i) {
      var r = i + 2;
      gen.push([
        { v: a.art },
        { f: "INDEX('Stock Mentah'!$A$2:$A$" + lastMentah +
          ",MATCH($A" + r + ",'Stock Mentah'!$J$2:$J$" + lastMentah + ',0))' },
        { f: "INDEX('Stock Mentah'!$B$2:$B$" + lastMentah +
          ",MATCH($A" + r + ",'Stock Mentah'!$J$2:$J$" + lastMentah + ',0))' },
        { f: "SUMIF('Stock Mentah'!$J$2:$J$" + lastMentah + ',$A' + r +
          ",'Stock Mentah'!$K$2:$K$" + lastMentah + ')', z: '#,##0' },
        { f: "SUMIF('Stock Mentah'!$J$2:$J$" + lastMentah + ',$A' + r +
          ",'Stock Mentah'!$H$2:$H$" + lastMentah + ')', z: '#,##0' }
      ]);
    });
    var lastGen = result.arts.length + 1;

    // --- Broken Size Print: blok per kategori, SUMPRODUCT + IFERROR ---
    var print = [];
    var breaks = [];
    print.push([{ v: 'BROKEN SIZE SSFE PERIODE ' + periodUpper, s: 'title' }]);
    print.push([{ v: 'SSFE - SPORT STATION YOGYA KUNINGAN | DATA BROKEN', s: 'subtitle' }]);
    print.push([]);
    result.blocks.forEach(function (b, bi) {
      if (bi > 0) breaks.push(print.length); // break sebelum baris kategori
      print.push([{ v: b.category, s: 'category' }]);
      print.push(['Prod Div', 'SKU Broken', 'SKU Not Broken', 'SKU Grand Total',
        'Broken SKU (%)', 'Qty Broken', 'Qty Not Broken', 'Qty Grand Total',
        'Broken Qty (%)', 'EOH as of ' + periodShort, 'IL (months)']
        .map(function (h) { return { v: h, s: 'header' }; }));
      var firstBrandRow = print.length + 1;
      b.rows.forEach(function (row) {
        var r = print.length + 1;
        var cond = "('Broken Generate'!$B$2:$B$" + lastGen + '=$A' + r + ')' +
          "*('Broken Generate'!$C$2:$C$" + lastGen + '="' + b.category + '")';
        var size = "'Broken Generate'!$D$2:$D$" + lastGen;
        var qty = "'Broken Generate'!$E$2:$E$" + lastGen;
        print.push([
          { v: row.brand },
          { f: 'SUMPRODUCT(' + cond + '*(' + size + '<=' + b.limit + '))', z: '#,##0' },
          { f: 'SUMPRODUCT(' + cond + '*(' + size + '>' + b.limit + '))', z: '#,##0' },
          { f: 'B' + r + '+C' + r, z: '#,##0' },
          { f: 'IFERROR(B' + r + '/D' + r + ',0)', z: '0.0%' },
          { f: 'SUMPRODUCT(' + cond + '*(' + size + '<=' + b.limit + ')*' + qty + ')', z: '#,##0' },
          { f: 'SUMPRODUCT(' + cond + '*(' + size + '>' + b.limit + ')*' + qty + ')', z: '#,##0' },
          { f: 'F' + r + '+G' + r, z: '#,##0' },
          { f: 'IFERROR(F' + r + '/H' + r + ',0)', z: '0.0%' },
          { f: 'H' + r, z: '#,##0' },
          { v: null, s: 'il' }
        ]);
      });
      var tr = print.length + 1;
      var lastBrandRow = tr - 1;
      var sumCol = function (col) {
        return b.rows.length
          ? { f: 'SUM(' + col + firstBrandRow + ':' + col + lastBrandRow + ')', z: '#,##0', s: 'total' }
          : { v: 0, z: '#,##0', s: 'total' };
      };
      print.push([
        { v: 'Grand Total', s: 'total' },
        sumCol('B'), sumCol('C'), sumCol('D'),
        { f: 'IFERROR(B' + tr + '/D' + tr + ',0)', z: '0.0%', s: 'total' },
        sumCol('F'), sumCol('G'), sumCol('H'),
        { f: 'IFERROR(F' + tr + '/H' + tr + ',0)', z: '0.0%', s: 'total' },
        { f: 'H' + tr, z: '#,##0', s: 'total' },
        { v: null, s: 'il' }
      ]);
      print.push([]);
    });

    return {
      fileName: 'Broken Size SSFE ' + periodLabel + '.xlsx',
      periodLabel: periodLabel,
      printRows: print.length,
      breaks: breaks,
      sheets: [
        { name: 'Broken Size Print', rows: print,
          cols: [24, 11, 11, 11, 13, 11, 11, 11, 13, 15, 11] },
        { name: 'Stock Mentah', rows: mentah,
          cols: [16, 18, 20, 20, 52, 16, 13, 9, 15, 18, 8] },
        { name: 'Broken Generate', rows: gen, cols: [20, 16, 20, 13, 11] }
      ]
    };
  }

  var pure = {
    CATEGORY_ORDER: CATEGORY_ORDER, BROKEN_LIMIT: BROKEN_LIMIT,
    artOf: artOf, parsePeriod: parsePeriod, parseStock: parseStock,
    summarize: summarize, resultToText: resultToText, buildSheets: buildSheets,
    formatNum: formatNum, formatPct: formatPct
  };
  global.LiamReportBrokenPure = pure;
  if (typeof module !== 'undefined' && module.exports) module.exports = pure;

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

  var state = { file: null, parsed: null, result: null };

  function setStatus(html) {
    var el = document.getElementById('bsStatus');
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

  function describeParsed(fileName, result) {
    var html = '<b>' + esc(fileName) + '</b><br/>' +
      formatNum(result.dataRows) + ' baris data · ' +
      formatNum(result.skuTotal) + ' SKU (ART) berstok<br/>';
    html += result.period
      ? 'Periode terbaca: ' + esc(result.period.label) + '<br/>'
      : '<span class="rs-bad">' + LiamIcons.icon('warn', 'ic-sm') +
        ' Periode tidak terbaca dari header file — tolong cek file-nya.</span><br/>';
    if (result.grandQty !== null) {
      html += 'Grand Total laporan: qty ' + formatNum(result.grandQty) +
        ' · hitungan file: qty ' + formatNum(result.totalQty);
      html += result.match
        ? ' · <span class="rs-ok">' + LiamIcons.icon('check', 'ic-sm') + ' cocok persis</span>'
        : ' · <span class="rs-bad">' + LiamIcons.icon('warn', 'ic-sm') +
          ' selisih qty ' + formatNum(result.diffQty) + '</span>';
    } else {
      html += '<span class="rs-bad">Grand Total tidak ditemukan di file — ' +
        'total qty hitungan ' + formatNum(result.totalQty) + ' belum terverifikasi.</span>';
    }
    setStatus(html);
  }

  function blockHtml(b, result) {
    var head = ['Prod Div', 'SKU Broken', 'SKU Not Broken', 'SKU Grand Total',
      'Broken SKU (%)', 'Qty Broken', 'Qty Not Broken', 'Qty Grand Total',
      'Broken Qty (%)', 'EOH' + (result.period ? ' as of ' + result.period.short : ''),
      'IL (months)'];
    var cellRow = function (label, r, isTotal) {
      return '<tr' + (isTotal ? ' class="rs-total"' : '') + '><td>' + esc(label) + '</td>' +
        '<td class="num">' + formatNum(r.skuBroken) + '</td>' +
        '<td class="num">' + formatNum(r.skuNot) + '</td>' +
        '<td class="num">' + formatNum(r.skuTotal) + '</td>' +
        '<td class="num">' + formatPct(r.skuBroken, r.skuTotal) + '</td>' +
        '<td class="num">' + formatNum(r.qtyBroken) + '</td>' +
        '<td class="num">' + formatNum(r.qtyNot) + '</td>' +
        '<td class="num">' + formatNum(r.qtyTotal) + '</td>' +
        '<td class="num">' + formatPct(r.qtyBroken, r.qtyTotal) + '</td>' +
        '<td class="num">' + formatNum(r.qtyTotal) + '</td>' +
        '<td class="num bs-il"></td></tr>';
    };
    var html = '<h4 class="rs-h">' + esc(b.category) +
      ' <span class="rs-muted">(Broken: size count &le; ' + b.limit + ')</span></h4>' +
      '<div class="rs-table-wrap"><table class="rs-table bs-table"><thead><tr>' +
      head.map(function (h, i) {
        return '<th' + (i > 0 ? ' class="num"' : '') + '>' + esc(h) + '</th>';
      }).join('') + '</tr></thead><tbody>';
    b.rows.forEach(function (r) { html += cellRow(r.brand, r, false); });
    html += cellRow('Grand Total', b.total, true);
    return html + '</tbody></table></div>';
  }

  function renderResult() {
    var box = document.getElementById('bsResult');
    if (!box || !state.result) return;
    var result = state.result;
    var html = '<p class="rs-period-label">BROKEN SIZE SSFE' +
      (result.period ? ' · PERIODE ' + esc(result.period.labelUpper) : '') + '</p>';
    result.blocks.forEach(function (b) { html += blockHtml(b, result); });
    html += '<p class="rs-verify ' + (result.match ? 'rs-ok' : 'rs-bad') + '">' +
      LiamIcons.icon(result.match ? 'check' : 'warn', 'ic-sm') +
      ' Total qty semua blok ' + formatNum(result.blocksQty) +
      ' · total qty file ' + formatNum(result.totalQty) +
      (result.grandQty !== null
        ? ' · Grand Total laporan ' + formatNum(result.grandQty) +
          (result.match ? ' — cocok persis.' : ' — selisih ' + formatNum(result.diffQty) + ', periksa file.')
        : ' · Grand Total tidak ditemukan di file.') + '</p>';
    if (result.unknown.length) {
      html += '<div class="my-warn"><h4 class="rs-h">' + LiamIcons.icon('warn', 'ic-sm') +
        ' Kategori di luar daftar</h4>' +
        '<p class="muted-text">ART berikut kategorinya tidak ada di daftar ' +
        '(FOOTWEAR/APPAREL/ACCESSORIES/BAGS/SPORTS EQUIPMENT), jadi tidak masuk ' +
        'blok mana pun dan batas Broken-nya tidak ditebak. Tolong cek kategorinya.</p>' +
        '<div class="rs-table-wrap"><table class="rs-table"><thead><tr>' +
        '<th>ART</th><th>Brand</th><th>Kategori</th><th class="num">QTY</th>' +
        '</tr></thead><tbody>';
      result.unknown.forEach(function (a) {
        html += '<tr><td>' + esc(a.art) + '</td><td>' + esc(a.brand) + '</td><td>' +
          esc(a.category || '(kosong)') + '</td><td class="num">' +
          formatNum(a.qty) + '</td></tr>';
      });
      html += '</tbody></table></div></div>';
    }
    html += '<button class="btn btn-accent btn-full" onclick="LiamReportBroken.exportExcel()">' +
      LiamIcons.icon('download') + ' Export Excel (Broken Size Print)</button>' +
      '<button class="btn btn-glass btn-full" onclick="LiamReportBroken.copyText()">' +
      LiamIcons.icon('copy') + ' Salin Teks Ringkasan</button>' +
      '<div id="bsCopyBox" hidden></div>';
    box.innerHTML = html;
    box.hidden = false;
  }

  var STYLE_MAP = {
    title: { font: { bold: true, sz: 14 }, alignment: { horizontal: 'left' } },
    subtitle: { font: { bold: true, sz: 11 } },
    category: { font: { bold: true, sz: 12, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '7A5A12' } } },
    header: { font: { bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: 'B8860B' } },
      alignment: { horizontal: 'center', wrapText: true },
      border: { top: { style: 'thin' }, bottom: { style: 'thin' },
        left: { style: 'thin' }, right: { style: 'thin' } } },
    total: { font: { bold: true },
      border: { top: { style: 'thin' }, bottom: { style: 'double' },
        left: { style: 'thin' }, right: { style: 'thin' } } },
    il: { fill: { fgColor: { rgb: 'FFFF00' } },
      border: { top: { style: 'thin' }, bottom: { style: 'thin' },
        left: { style: 'thin' }, right: { style: 'thin' } } }
  };

  global.LiamReportBroken = {
    onFileChange: function (event) {
      var file = event.target.files && event.target.files[0];
      state.file = file || null;
      state.parsed = null;
      state.result = null;
      setStatus(file
        ? '<b>' + esc(file.name) + '</b><br/>Siap diproses. Ketuk tombol Proses Broken Size.'
        : 'Belum ada file dipilih.');
    },

    process: function () {
      var btn = document.getElementById('bsProcessBtn');
      if (!state.file) {
        alert('Pilih file Stock Position Report dulu.');
        return;
      }
      if (btn) { btn.disabled = true; btn.textContent = 'Memproses…'; }
      setStatus('Membaca ' + esc(state.file.name) + '…');
      readFileRows(state.file).then(function (rows) {
        state.parsed = parseStock(rows);
        state.result = summarize(state.parsed);
        describeParsed(state.file.name, state.result);
        renderResult();
        var box = document.getElementById('bsResult');
        if (box) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }).catch(function (err) {
        state.parsed = null;
        state.result = null;
        setStatus('<span class="rs-bad">Gagal: ' + esc(err.message) + '</span>');
      }).then(function () {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = LiamIcons.icon('gear') + ' Proses Broken Size';
        }
      });
    },

    exportExcel: function () {
      if (!state.result || !state.parsed) {
        return alert('Proses Broken Size dulu sebelum export.');
      }
      if (typeof global.XLSX === 'undefined') {
        return alert('Library Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
      }
      var XLSX = global.XLSX;
      var built = buildSheets(state.parsed, state.result);
      var wb = XLSX.utils.book_new();
      built.sheets.forEach(function (sheet) {
        var ws = {};
        sheet.rows.forEach(function (row, r) {
          (row || []).forEach(function (cell, c) {
            if (!cell) return;
            var addr = XLSX.utils.encode_cell({ r: r, c: c });
            var out;
            if (cell.f) {
              out = { t: 'n', f: cell.f };
            } else if (typeof cell.v === 'number') {
              out = { t: 'n', v: cell.v };
            } else if (cell.v === null || cell.v === undefined) {
              out = { t: 's', v: '' };
            } else {
              out = { t: 's', v: String(cell.v) };
            }
            if (cell.z) out.z = cell.z;
            if (cell.s && STYLE_MAP[cell.s]) out.s = STYLE_MAP[cell.s];
            ws[addr] = out;
          });
        });
        ws['!ref'] = XLSX.utils.encode_range({
          s: { r: 0, c: 0 },
          e: { r: sheet.rows.length - 1, c: sheet.cols.length - 1 }
        });
        ws['!cols'] = sheet.cols.map(function (w) { return { wch: w }; });
        if (sheet.name === 'Broken Size Print') {
          ws['!merges'] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } }
          ];
          ws['!pageSetup'] = {
            orientation: 'portrait', paperSize: 9,
            fitToWidth: 1, fitToHeight: 0
          };
          ws['!sheetPr'] = { pageSetUpPr: { fitToPage: true } };
          ws['!margins'] = {
            left: 0.25, right: 0.25, top: 0.4, bottom: 0.4,
            header: 0.2, footer: 0.2
          };
          ws['!printOptions'] = { horizontalCentered: true };
          ws['!headerFooter'] = {
            oddFooter: '&C' + 'Broken Size SSFE - Periode ' + built.periodLabel +
              ' - Halaman &P dari &N'
          };
          ws['!rowBreaks'] = built.breaks.map(function (id) {
            return { id: id, man: true };
          });
          wb.Workbook = wb.Workbook || {};
          wb.Workbook.Names = [{
            Name: '_xlnm.Print_Area', Sheet: 0,
            Ref: "'Broken Size Print'!$A$1:$K$" + built.printRows
          }];
        }
        XLSX.utils.book_append_sheet(wb, ws, sheet.name);
      });
      XLSX.writeFile(wb, built.fileName);
    },

    copyText: function () {
      if (!state.result) return alert('Proses Broken Size dulu sebelum menyalin.');
      var text = resultToText(state.result);
      var done = function () { alert('Teks ringkasan tersalin — siap tempel ke WhatsApp.'); };
      var fallback = function () {
        var box = document.getElementById('bsCopyBox');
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
