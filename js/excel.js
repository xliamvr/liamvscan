// ============================================================================
// LIAMVSCAN EXCEL & CSV ENGINE v2.2 (com.xliamvr.scan)
// Perbaikan Akurasi Desimal (.00), Gabung Multi-File, & Export Per-Lokasi
// ============================================================================

const LiamExcel = {
  // Terima format Indonesia (1.299.000 / 1.234,56), internasional
  // (1,299,000 / 1,234.56), dan awalan mata uang seperti "Rp 1.299.000".
  parseCleanNumber(rawVal) {
    if (rawVal === null || rawVal === undefined || rawVal === '') return 0;
    if (typeof rawVal === 'number') return Math.round(rawVal);
    let str = String(rawVal).trim().replace(/^(rp|idr)\.?\s*/i, '').replace(/\s/g, '');
    if (!str) return 0;
    const hasDot = str.includes('.');
    const hasComma = str.includes(',');
    if (hasDot && hasComma) {
      // Pemisah terakhir adalah pemisah desimal.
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
    const num = parseFloat(str);
    return isNaN(num) ? 0 : Math.round(num);
  },

  ensureXlsx() {
    if (typeof XLSX === 'undefined') {
      throw new Error('Library Excel (SheetJS) belum termuat. Periksa koneksi internet lalu muat ulang halaman.');
    }
  },

  readFirstSheetRows(file, callback) {
    this.ensureXlsx();
    const reader = new FileReader();
    reader.onerror = () => callback(new Error('File tidak bisa dibaca dari perangkat.'));
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const wb = XLSX.read(data, { type: 'array' });
        if (!wb.SheetNames.length) throw new Error('File Excel tidak punya sheet.');
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
        if (!rows.length) throw new Error('Sheet pertama kosong.');
        callback(null, rows);
      } catch (err) {
        callback(err);
      }
    };
    reader.readAsArrayBuffer(file);
  },

  importMasterFile(file, callback) {
    try {
      this.readFirstSheetRows(file, (readErr, rows) => {
        if (readErr) return callback(readErr);
        try {

        let importedArticles = 0;
        let importedBarcodes = 0;
        const fileArticles = {};

        const isRawMap = rows.some(
          (r) => String(r[0]).includes('MITRA ADIPERKASA') || String(r[4]).includes(' / ')
        );

        if (isRawMap) {
          rows.forEach((r) => {
            const descCol = String(r[4] || '').trim();
            const bcCol = String(r[5] || '').trim();
            if (!descCol.includes(' / ') || !bcCol) return;

            const parts = descCol.split(' / ');
            const kodeArtikel = parts[0].trim().toUpperCase();
            const namaArtikel = parts.slice(1).join(' / ').trim();
            const brand = String(r[0] || '').trim();
            const subCategory = String(r[3] || '').trim();
            const price = this.parseCleanNumber(r[6]);
            const qty = this.parseCleanNumber(r[7]);

            if (!fileArticles[kodeArtikel]) {
              fileArticles[kodeArtikel] = {
                kodeArtikel,
                namaArtikel,
                brand,
                subCategory,
                harga: price,
                systemQty: qty
              };
              importedArticles++;
            } else {
              if (price > fileArticles[kodeArtikel].harga) {
                fileArticles[kodeArtikel].harga = price;
              }
              fileArticles[kodeArtikel].systemQty += qty;
            }

            const tipe = bcCol.startsWith('100') ? 'Internal MAP (100...)' : 'UPC Pabrik / Box';
            LiamDB.kamus[bcCol] = {
              barcode: bcCol,
              kodeArtikel,
              tipe,
              updatedAt: new Date().toISOString()
            };
            importedBarcodes++;
          });
        } else {
          const headerIdx = rows.findIndex((r) =>
            r.some((cell) => /kode_artikel|artikel/i.test(String(cell)))
          );
          if (headerIdx === -1) throw new Error('Kolom Kode_Artikel tidak ditemukan di file.');

          const headers = rows[headerIdx].map((h) => String(h).trim().toLowerCase());
          const idxCode = headers.findIndex((h) => h.includes('kode_artikel') || h === 'artikel');
          const idxName = headers.findIndex((h) => h.includes('nama'));
          const idxBrand = headers.findIndex((h) => h.includes('brand'));
          const idxSub = headers.findIndex((h) => h.includes('subcat'));
          const idxPrice = headers.findIndex((h) => h.includes('harga'));
          const idxQty = headers.findIndex((h) => h.includes('stok'));
          if (idxCode === -1) throw new Error('Kolom Kode_Artikel tidak ditemukan di file.');

          for (let i = headerIdx + 1; i < rows.length; i++) {
            const r = rows[i];
            const kodeArtikel = String(r[idxCode] || '').trim().toUpperCase();
            if (!kodeArtikel || kodeArtikel.includes('TOTAL')) continue;

            if (!fileArticles[kodeArtikel]) importedArticles++;
            fileArticles[kodeArtikel] = {
              kodeArtikel,
              namaArtikel: idxName !== -1 ? String(r[idxName] || '').trim() : kodeArtikel,
              brand: idxBrand !== -1 ? String(r[idxBrand] || '').trim() : '',
              subCategory: idxSub !== -1 ? String(r[idxSub] || '').trim() : '',
              harga: idxPrice !== -1 ? this.parseCleanNumber(r[idxPrice]) : 0,
              systemQty: idxQty !== -1 ? this.parseCleanNumber(r[idxQty]) : 0
            };
          }
        }

        Object.assign(LiamDB.articles, fileArticles);
        LiamDB.normalize();
        LiamDB.saveAll();
        callback(null, { importedArticles, importedBarcodes });
        } catch (err) {
          callback(err);
        }
      });
    } catch (err) {
      callback(err);
    }
  },

  importKamusFile(file, callback) {
    try {
      this.readFirstSheetRows(file, (readErr, rows) => {
        if (readErr) return callback(readErr);
        try {

        const headerIdx = rows.findIndex((r) =>
          r.some((cell) => /barcode/i.test(String(cell)))
        );
        if (headerIdx === -1) throw new Error('Kolom Barcode tidak ditemukan.');

        const headers = rows[headerIdx].map((h) => String(h).trim().toLowerCase());
        const idxBc = headers.findIndex((h) => h.includes('barcode'));
        const idxArt = headers.findIndex((h) => h.includes('kode_artikel') || h.includes('artikel'));
        const idxTipe = headers.findIndex((h) => h.includes('tipe'));
        if (idxBc === -1 || idxArt === -1) {
          throw new Error('Kolom Barcode dan Kode_Artikel wajib ada di file kamus.');
        }

        let count = 0;
        for (let i = headerIdx + 1; i < rows.length; i++) {
          const r = rows[i];
          const bc = String(r[idxBc] || '').trim();
          const art = String(r[idxArt] || '').trim().toUpperCase();
          if (!bc || !art) continue;

          LiamDB.kamus[bc] = {
            barcode: bc,
            kodeArtikel: art,
            tipe: idxTipe !== -1 && r[idxTipe] ? String(r[idxTipe]).trim() : 'Import Kamus',
            updatedAt: new Date().toISOString()
          };
          count++;
        }

        LiamDB.saveAll();
        callback(null, count);
        } catch (err) {
          callback(err);
        }
      });
    } catch (err) {
      callback(err);
    }
  },

  exportCsvIcc(mode = 'ALL') {
    const store = (LiamDB.config.storeCode || 'SSFE').trim().toUpperCase();
    let scanMap = {};
    let suffixName = 'ALL_LOKASI';

    if (mode === 'ACTIVE') {
      const loc = LiamDB.getActiveLocation();
      if (!loc) return alert('Pilih atau buat sesi lokasi terlebih dahulu.');
      scanMap = loc.scans || {};
      suffixName = loc.noLokasi.replace(/[^A-Z0-9_-]/gi, '_');
    } else {
      scanMap = LiamDB.getCombinedScansMap();
    }

    const entries = Object.entries(scanMap).filter(([, qty]) => qty > 0);
    if (entries.length === 0) {
      alert('Belum ada barang yang terscan (Qty > 0) pada pilihan ini.');
      return;
    }

    const csvField = (value) => {
      let text = String(value);
      if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
      return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
    };
    const csvLines = entries.map(
      ([kodeArtikel, qty]) => `${csvField(store)},${csvField(kodeArtikel)},${qty}`
    );
    const blob = new Blob([csvLines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8;' });
    const stamp = new Date().toTimeString().slice(0, 8).replace(/:/g, '');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ICC_${store}_${suffixName}_${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  exportAuditExcel() {
    try { this.ensureXlsx(); } catch (err) { return alert(err.message); }
    const all = Object.values(LiamDB.articles);
    if (all.length === 0) return alert('Data master artikel masih kosong.');

    const combined = LiamDB.getCombinedScansMap();

    const mapRow = (a) => {
      const totalScan = combined[a.kodeArtikel] || 0;
      const selisih = totalScan - a.systemQty;
      let status = 'KLOP';
      if (totalScan === 0 && a.systemQty > 0) status = 'TIDAK ADA (0 SCAN)';
      else if (selisih !== 0) status = selisih > 0 ? 'LEBIH (+)' : 'KURANG (-)';

      return {
        Kode_Toko: LiamDB.config.storeCode,
        Kode_Artikel: a.kodeArtikel,
        Nama_Artikel: a.namaArtikel,
        SubCategory: a.subCategory,
        Stok_Sistem: a.systemQty,
        Total_Scan_Semua_Lokasi: totalScan,
        Selisih: selisih,
        Status: status
      };
    };

    const locRows = [];
    Object.values(LiamDB.locations).forEach((loc) => {
      Object.entries(loc.scans || {}).forEach(([artCode, qty]) => {
        if (qty <= 0) return;
        const art = LiamDB.articles[artCode];
        locRows.push({
          No_Lokasi: loc.noLokasi,
          No_Document: loc.noDocument,
          Tanggal: loc.tanggal,
          Pemeriksa: loc.pemeriksa,
          Kode_Artikel: artCode,
          Nama_Artikel: art ? art.namaArtikel : artCode,
          Qty_Scan: qty
        });
      });
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(all.map(mapRow)), 'Rekap_Semua_Artikel');
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(locRows.length ? locRows : [{ Info: 'Belum ada data scan lokasi' }]),
      'Rincian_Per_Lokasi'
    );
    const tidakAda = all.filter((a) => (combined[a.kodeArtikel] || 0) === 0).map(mapRow);
    const selisih = all.filter((a) => (combined[a.kodeArtikel] || 0) !== a.systemQty).map(mapRow);
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(tidakAda.length ? tidakAda : [{ Info: 'Semua artikel sudah ter-scan' }]),
      'Tidak_Ada'
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(selisih.length ? selisih : [{ Info: 'Tidak ada selisih' }]),
      'Selisih_SO'
    );

    const tgl = typeof liamTodayLocal === 'function' ? liamTodayLocal() : new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Liamvscan_Audit_${LiamDB.config.storeCode}_${tgl}.xlsx`);
  },

  exportKamusExcel() {
    try { this.ensureXlsx(); } catch (err) { return alert(err.message); }
    const entries = Object.values(LiamDB.kamus);
    if (entries.length === 0) return alert('Kamus barcode masih kosong.');

    const rows = entries.map((k, idx) => ({
      No: idx + 1,
      Barcode: k.barcode,
      Kode_Artikel: k.kodeArtikel,
      Nama_Artikel_Size: LiamDB.articles[k.kodeArtikel]?.namaArtikel || '',
      Tipe_Barcode: k.tipe,
      Status: 'AKTIF'
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Kamus_Barcode');
    const tgl = typeof liamTodayLocal === 'function' ? liamTodayLocal() : new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Liamvscan_Kamus_Barcode_${tgl}.xlsx`);
  }
};
