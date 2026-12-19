// Liamvscan — penulis .xlsx (OOXML) kecil buatan sendiri.
// SheetJS Community Edition mengabaikan styling sel, page setup, footer,
// dan page break saat menulis; penulis ini menulis XML-nya langsung
// (inlineStr + rumus hidup + styles + print setup) lalu membungkusnya
// sebagai ZIP (deflate bila CompressionStream tersedia, selain itu store).
// Tanpa library tambahan. Dipakai export Broken Size; export lain tetap
// memakai SheetJS seperti sebelumnya.
(function (global) {
  'use strict';

  // Gaya sel bernama yang dipakai buildSheets Broken Size.
  var THIN = { style: 'thin', color: '999999' };
  var BORDER_THIN = { left: THIN, right: THIN, top: THIN, bottom: THIN };
  var STYLES = {
    title: { font: { size: 16, bold: true, color: '1F3864' },
      alignment: { horizontal: 'center' } },
    subtitle: { font: { size: 11, bold: true, color: '595959' },
      alignment: { horizontal: 'center' } },
    category: { font: { size: 12, bold: true, color: 'FFFFFF' },
      fill: '1F3864', alignment: { horizontal: 'left', vertical: 'center' } },
    header: { font: { size: 10, bold: true, color: 'FFFFFF' },
      fill: '2E75B6', border: BORDER_THIN,
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    cell: { font: { size: 10 }, border: BORDER_THIN,
      alignment: { horizontal: 'center' } },
    cellLeft: { font: { size: 10 }, border: BORDER_THIN,
      alignment: { horizontal: 'left' } },
    total: { font: { size: 10, bold: true }, fill: 'D9D9D9',
      border: BORDER_THIN, alignment: { horizontal: 'center' } },
    totalLeft: { font: { size: 10, bold: true }, fill: 'D9D9D9',
      border: BORDER_THIN, alignment: { horizontal: 'left' } },
    il: { fill: 'FFF200', border: BORDER_THIN,
      alignment: { horizontal: 'center' } },
    ilYellowTotal: { font: { size: 10, bold: true }, fill: 'FFF200',
      border: BORDER_THIN, alignment: { horizontal: 'center' } },
    // --- IL SSFE profesional (v3.9.2) ---
    ilTitle: { font: { size: 15, bold: true, color: 'FFFFFF' }, fill: '1F3864',
      alignment: { horizontal: 'center', vertical: 'center' } },
    ilHeadBlue: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: '2E75B6',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilHeadGreen: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: '548235',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilHeadPink: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: 'BF4D8F',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilHeadCyan: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: '0E7C86',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilHeadLight: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: '7A9A01',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilSubBlue: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'D9E2F3',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilSubGreen: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'E2EFDA',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilSubPink: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'FCE4F0',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilSubCyan: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'D5F0F2',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilSubLight: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'EEF5D6',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    ilCell: { font: { size: 11 }, fill: 'FFFFFF', border: BORDER_THIN,
      alignment: { horizontal: 'center', vertical: 'center' } },
    ilCellAlt: { font: { size: 11 }, fill: 'EDF2FA', border: BORDER_THIN,
      alignment: { horizontal: 'center', vertical: 'center' } },
    ilLeft: { font: { size: 11 }, fill: 'FFFFFF', border: BORDER_THIN,
      alignment: { horizontal: 'left', vertical: 'center' } },
    ilLeftAlt: { font: { size: 11 }, fill: 'EDF2FA', border: BORDER_THIN,
      alignment: { horizontal: 'left', vertical: 'center' } },
    ilBrand: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'FFFFFF',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilBrandAlt: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'EDF2FA',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilValue: { font: { size: 11, bold: true, color: '375623' }, fill: 'F4F9E3',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilApparel: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: 'FF0000',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilFootwear: { font: { size: 11, bold: true, color: '1F3864' }, fill: '00D5E8',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilSummaryTitle: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: '1F3864',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilSummary: { font: { size: 11 }, fill: 'FFF4DE', border: BORDER_THIN,
      alignment: { horizontal: 'center', vertical: 'center' } },
    ilSummaryAlt: { font: { size: 11 }, fill: 'FFFFFF', border: BORDER_THIN,
      alignment: { horizontal: 'center', vertical: 'center' } },
    ilSummaryLabel: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'FFF4DE',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilSummaryLabelAlt: { font: { size: 11, bold: true, color: '1F3864' }, fill: 'FFFFFF',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    ilTotal: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: 'BF8F00',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    // --- Final Stock Opname (v3.10.0) Arial 10 ---
    fsoTitle: { font: { name: 'Arial', size: 14, bold: true, color: 'FFFFFF' }, fill: '404040',
      alignment: { horizontal: 'center', vertical: 'center' } },
    fsoHead: { font: { name: 'Arial', size: 10, bold: true, color: 'FFFFFF' }, fill: '404040', border: BORDER_THIN,
      alignment: { horizontal: 'center', vertical: 'center', wrapText: true } },
    fsoCell: { font: { name: 'Arial', size: 10 }, fill: 'FFFFFF', border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    fsoCellAlt: { font: { name: 'Arial', size: 10 }, fill: 'F2F2F2', border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    fsoLeft: { font: { name: 'Arial', size: 10 }, fill: 'FFFFFF', border: BORDER_THIN, alignment: { horizontal: 'left', vertical: 'center', wrapText: true } },
    fsoLeftAlt: { font: { name: 'Arial', size: 10 }, fill: 'F2F2F2', border: BORDER_THIN, alignment: { horizontal: 'left', vertical: 'center', wrapText: true } },
    fsoInput: { font: { name: 'Arial', size: 10 }, fill: 'FFF8E1', border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    fsoInputAlt: { font: { name: 'Arial', size: 10 }, fill: 'F2E8C9', border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    fsoSelisih: { font: { name: 'Arial', size: 10, bold: true }, fill: 'FFFFFF', border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    fsoSelisihAlt: { font: { name: 'Arial', size: 10, bold: true }, fill: 'F2F2F2', border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    fsoTotal: { font: { name: 'Arial', size: 10, bold: true, color: 'FFFFFF' }, fill: 'BF8F00', border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center' } },
    fsoTotalLeft: { font: { name: 'Arial', size: 10, bold: true, color: 'FFFFFF' }, fill: 'BF8F00', border: BORDER_THIN, alignment: { horizontal: 'left', vertical: 'center' } },
    fsoNeg: { font: { name: 'Arial', size: 10, bold: true, color: 'C00000' } },
    fsoPos: { font: { name: 'Arial', size: 10, bold: true, color: '0563C1' } },
    rawHeader: { font: { size: 11, bold: true, color: 'FFFFFF' }, fill: '1F3864',
      border: BORDER_THIN, alignment: { horizontal: 'center', vertical: 'center', wrapText: true } }
  };

  function escXml(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      // Buang karakter kontrol yang tidak sah di XML 1.0.
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  }

  function colName(c) {
    var s = '';
    c += 1;
    while (c > 0) {
      var m = (c - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      c = Math.floor((c - 1) / 26);
    }
    return s;
  }

  // --- Registry styles.xml: fonts/fills/borders/numFmts/cellXfs unik ---
  function StyleRegistry() {
    this.fonts = []; this.fills = []; this.borders = [];
    this.numFmts = []; this.xfs = [];
    this.fontIds = {}; this.fillIds = {}; this.borderIds = {};
    this.numFmtIds = {}; this.xfIds = {}; this.dxfs = []; this.dxfIds = {};
    // Indeks 0..1 fills wajib ada menurut spesifikasi OOXML.
    this.addFill(null); this.addFill('gray125');
    this.xfFor(null, null); // xf 0 = default
  }
  StyleRegistry.prototype.addFont = function (font) {
    var f = font || {};
    var key = JSON.stringify([f.name || 'Calibri', f.size || 11, !!f.bold, f.color || '']);
    if (this.fontIds[key] === undefined) {
      this.fontIds[key] = this.fonts.length;
      this.fonts.push({ name: f.name || 'Calibri', size: f.size || 11, bold: !!f.bold, color: f.color || null });
    }
    return this.fontIds[key];
  };
  StyleRegistry.prototype.addFill = function (fill) {
    var key = fill || '';
    if (this.fillIds[key] === undefined) {
      this.fillIds[key] = this.fills.length;
      this.fills.push(fill || null);
    }
    return this.fillIds[key];
  };
  StyleRegistry.prototype.addBorder = function (border) {
    var key = JSON.stringify(border || null);
    if (this.borderIds[key] === undefined) {
      this.borderIds[key] = this.borders.length;
      this.borders.push(border || null);
    }
    return this.borderIds[key];
  };
  StyleRegistry.prototype.numFmtId = function (fmt) {
    if (!fmt) return 0;
    var builtin = { '#,##0': 3, '0.00%': 10, '0.0%': 9 };
    if (builtin[fmt] !== undefined) return builtin[fmt];
    if (this.numFmtIds[fmt] === undefined) {
      var id = 164 + this.numFmts.length;
      this.numFmtIds[fmt] = id;
      this.numFmts.push({ id: id, code: fmt });
    }
    return this.numFmtIds[fmt];
  };
  StyleRegistry.prototype.xfFor = function (styleName, numFmt) {
    var def = (styleName && STYLES[styleName]) || {};
    var key = JSON.stringify([styleName || '', numFmt || '']);
    if (this.xfIds[key] === undefined) {
      this.xfIds[key] = this.xfs.length;
      this.xfs.push({
        numFmtId: this.numFmtId(numFmt),
        fontId: this.addFont(def.font),
        fillId: def.fill ? this.addFill(def.fill) : 0,
        borderId: this.addBorder(def.border),
        alignment: def.alignment || null
      });
    }
    return this.xfIds[key];
  };
  StyleRegistry.prototype.dxfFor = function (styleName) {
    if (this.dxfIds[styleName] === undefined) {
      this.dxfIds[styleName] = this.dxfs.length;
      this.dxfs.push(STYLES[styleName] || {});
    }
    return this.dxfIds[styleName];
  };
  StyleRegistry.prototype.toXml = function () {
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';
    out += '<numFmts count="' + this.numFmts.length + '">' + this.numFmts.map(function (n) {
      return '<numFmt numFmtId="' + n.id + '" formatCode="' + escXml(n.code) + '"/>';
    }).join('') + '</numFmts>';
    out += '<fonts count="' + this.fonts.length + '">' + this.fonts.map(function (f) {
      return '<font>' + (f.bold ? '<b/>' : '') +
        '<sz val="' + f.size + '"/>' +
        (f.color ? '<color rgb="FF' + f.color + '"/>' : '<color theme="1"/>') +
        '<name val="' + escXml(f.name || 'Calibri') + '"/><family val="2"/></font>';
    }).join('') + '</fonts>';
    out += '<fills count="' + this.fills.length + '">' + this.fills.map(function (fill) {
      if (!fill) return '<fill><patternFill patternType="none"/></fill>';
      if (fill === 'gray125') return '<fill><patternFill patternType="gray125"/></fill>';
      return '<fill><patternFill patternType="solid"><fgColor rgb="FF' + fill +
        '"/><bgColor rgb="FF' + fill + '"/></patternFill></fill>';
    }).join('') + '</fills>';
    out += '<borders count="' + this.borders.length + '">' + this.borders.map(function (b) {
      var side = function (name) {
        var s = b && b[name];
        return s ? '<' + name + ' style="' + s.style + '"><color rgb="FF' +
          (s.color || '999999') + '"/></' + name + '>' : '<' + name + '/>';
      };
      return '<border>' + side('left') + side('right') + side('top') +
        side('bottom') + '<diagonal/></border>';
    }).join('') + '</borders>';
    out += '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>';
    out += '<cellXfs count="' + this.xfs.length + '">' + this.xfs.map(function (x) {
      var attrs = ' numFmtId="' + x.numFmtId + '" fontId="' + x.fontId +
        '" fillId="' + x.fillId + '" borderId="' + x.borderId + '" xfId="0"' +
        (x.numFmtId ? ' applyNumberFormat="1"' : '') +
        (x.fontId ? ' applyFont="1"' : '') +
        (x.fillId ? ' applyFill="1"' : '') +
        (x.borderId ? ' applyBorder="1"' : '') +
        (x.alignment ? ' applyAlignment="1"' : '');
      if (!x.alignment) return '<xf' + attrs + '/>';
      var a = x.alignment;
      return '<xf' + attrs + '><alignment' +
        (a.horizontal ? ' horizontal="' + a.horizontal + '"' : '') +
        (a.vertical ? ' vertical="' + a.vertical + '"' : '') +
        (a.wrapText ? ' wrapText="1"' : '') + '/></xf>';
    }).join('') + '</cellXfs>';
    out += '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>';
    if (this.dxfs.length) {
      out += '<dxfs count="' + this.dxfs.length + '">' + this.dxfs.map(function (d) {
        var f = d.font || {};
        return '<dxf><font>' + (f.bold ? '<b/>' : '') +
          (f.color ? '<color rgb="FF' + f.color + '"/>' : '') +
          '<sz val="' + (f.size || 10) + '"/><name val="' + escXml(f.name || 'Calibri') + '"/></font></dxf>';
      }).join('') + '</dxfs>';
    }
    out += '</styleSheet>';
    return out;
  };

  function sheetXml(sheet, registry) {
    var rows = sheet.rows || [];
    var colCount = (sheet.cols || []).length;
    var lastRow = rows.length;
    var dim = 'A1:' + colName(Math.max(colCount - 1, 0)) + Math.max(lastRow, 1);
    var out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetPr>' +
      (sheet.tabColor ? '<tabColor rgb="FF' + sheet.tabColor + '"/>' : '') +
      (sheet.print && sheet.print.fitToPage
        ? '<pageSetUpPr fitToPage="1"/>' : '<pageSetUpPr/>') +
      '</sheetPr><dimension ref="' + dim + '"/>';
    out += '<sheetViews><sheetView workbookViewId="0">';
    if (sheet.freezeRows) {
      out += '<pane ySplit="' + sheet.freezeRows + '" topLeftCell="A' +
        (sheet.freezeRows + 1) + '" activePane="bottomLeft" state="frozen"/>' +
        '<selection pane="bottomLeft" activeCell="A' + (sheet.freezeRows + 1) +
        '" sqref="A' + (sheet.freezeRows + 1) + '"/>';
    } else {
      out += '<selection activeCell="A1" sqref="A1"/>';
    }
    out += '</sheetView></sheetViews>';
    out += '<sheetFormatPr baseColWidth="8" defaultRowHeight="15"/>';
    if (sheet.cols && sheet.cols.length) {
      out += '<cols>' + sheet.cols.map(function (w, i) {
        return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w +
          '" customWidth="1"/>';
      }).join('') + '</cols>';
    }
    out += '<sheetData>';
    rows.forEach(function (row, r) {
      var height = sheet.rowHeights && sheet.rowHeights[r];
      var cells = '';
      (row || []).forEach(function (cell, c) {
        if (!cell) return;
        var hasValue = cell.v !== null && cell.v !== undefined && cell.v !== '';
        if (!cell.f && !hasValue && !cell.s && !cell.z) return;
        var xf = registry.xfFor(cell.s, cell.z);
        var ref = colName(c) + (r + 1);
        var attrs = ' r="' + ref + '"' + (xf ? ' s="' + xf + '"' : '');
        if (cell.f) {
          cells += '<c' + attrs + '><f>' + escXml(cell.f) + '</f></c>';
        } else if (typeof cell.v === 'number' && isFinite(cell.v)) {
          cells += '<c' + attrs + '><v>' + cell.v + '</v></c>';
        } else if (hasValue) {
          cells += '<c' + attrs + ' t="inlineStr"><is><t xml:space="preserve">' +
            escXml(cell.v) + '</t></is></c>';
        } else {
          cells += '<c' + attrs + '/>';
        }
      });
      if (cells || height) {
        out += '<row r="' + (r + 1) + '"' +
          (height ? ' ht="' + height + '" customHeight="1"' : '') + '>' +
          cells + '</row>';
      }
    });
    out += '</sheetData>';
    if (sheet.autoFilter) {
      out += '<autoFilter ref="' + escXml(sheet.autoFilter) + '"/>';
    }
    if (sheet.merges && sheet.merges.length) {
      out += '<mergeCells count="' + sheet.merges.length + '">' +
        sheet.merges.map(function (m) {
          return '<mergeCell ref="' + escXml(m) + '"/>';
        }).join('') + '</mergeCells>';
    }
    if (sheet.condFmt && sheet.condFmt.length) {
      sheet.condFmt.forEach(function (cf) {
        out += '<conditionalFormatting sqref="' + escXml(cf.ref) + '">';
        cf.rules.forEach(function (rule, i) {
          out += '<cfRule type="cellIs" operator="' + rule.op + '" priority="' + (i + 1) +
            '" dxfId="' + registry.dxfFor(rule.style) + '"><formula>' + escXml(rule.formula) + '</formula></cfRule>';
        });
        out += '</conditionalFormatting>';
      });
    }
    var p = sheet.print;
    if (p) {
      if (p.horizontalCentered) {
        out += '<printOptions horizontalCentered="1"/>';
      }
      var mg = p.margins || {};
      out += '<pageMargins left="' + (mg.left != null ? mg.left : 0.7) +
        '" right="' + (mg.right != null ? mg.right : 0.7) +
        '" top="' + (mg.top != null ? mg.top : 0.75) +
        '" bottom="' + (mg.bottom != null ? mg.bottom : 0.75) +
        '" header="' + (mg.header != null ? mg.header : 0.3) +
        '" footer="' + (mg.footer != null ? mg.footer : 0.3) + '"/>';
      out += '<pageSetup paperSize="' + (p.paperSize || 9) +
        '" orientation="' + (p.orientation || 'portrait') + '"' +
        (p.fitToWidth != null ? ' fitToWidth="' + p.fitToWidth + '"' : '') +
        (p.fitToHeight != null ? ' fitToHeight="' + p.fitToHeight + '"' : '') + '/>';
      if (p.footer) {
        out += '<headerFooter><oddFooter>' + escXml(p.footer) +
          '</oddFooter></headerFooter>';
      }
      if (p.breaks && p.breaks.length) {
        out += '<rowBreaks count="' + p.breaks.length + '" manualBreakCount="' +
          p.breaks.length + '">' + p.breaks.map(function (id) {
            return '<brk id="' + id + '" min="0" max="16383" man="1"/>';
          }).join('') + '</rowBreaks>';
      }
    }
    out += '</worksheet>';
    return out;
  }

  function workbookXml(sheets) {
    var defined = '';
    sheets.forEach(function (sheet, i) {
      if (sheet.print && sheet.print.area) {
        defined += '<definedName name="_xlnm.Print_Area" localSheetId="' + i +
          '">' + escXml("'" + sheet.name.replace(/'/g, "''") + "'!" +
          sheet.print.area) + '</definedName>';
      }
      if (sheet.print && sheet.print.titles) {
        defined += '<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">' +
          escXml("'" + sheet.name.replace(/'/g, "''") + "'!" + sheet.print.titles) + '</definedName>';
      }
      if (sheet.autoFilter) {
        defined += '<definedName name="_xlnm._FilterDatabase" localSheetId="' + i +
          '" hidden="1">' + escXml("'" + sheet.name.replace(/'/g, "''") + "'!" +
          sheet.autoFilter.replace(/([A-Z]+)([0-9]+)/g, '$$$1$$$2')) + '</definedName>';
      }
    });
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<workbookPr/><bookViews><workbookView xWindow="0" yWindow="0" ' +
      'windowWidth="12000" windowHeight="8000"/></bookViews><sheets>' +
      sheets.map(function (sheet, i) {
        return '<sheet name="' + escXml(sheet.name) + '" sheetId="' + (i + 1) +
          '" r:id="rId' + (i + 1) + '"/>';
      }).join('') + '</sheets>' +
      (defined ? '<definedNames>' + defined + '</definedNames>' : '') +
      '<calcPr calcId="124519" fullCalcOnLoad="1"/></workbook>';
  }

  function contentTypesXml(sheets) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheets.map(function (_, i) {
        return '<Override PartName="/xl/worksheets/sheet' + (i + 1) +
          '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      }).join('') +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>';
  }

  function relsXml(sheets) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (_, i) {
        return '<Relationship Id="rId' + (i + 1) + '" ' +
          'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
          'Target="worksheets/sheet' + (i + 1) + '.xml"/>';
      }).join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" ' +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" ' +
      'Target="styles.xml"/></Relationships>';
  }

  var ROOT_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" ' +
    'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" ' +
    'Target="xl/workbook.xml"/></Relationships>';

  // --- ZIP (store / deflate-raw) ---
  var CRC_TABLE = null;
  function crc32(bytes) {
    if (!CRC_TABLE) {
      CRC_TABLE = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        CRC_TABLE.push(c >>> 0);
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function deflateRaw(bytes) {
    if (typeof CompressionStream === 'undefined') return Promise.resolve(null);
    try {
      var stream = new CompressionStream('deflate-raw');
      var writer = stream.writable.getWriter();
      writer.write(bytes);
      writer.close();
      return new Response(stream.readable).arrayBuffer()
        .then(function (buf) { return new Uint8Array(buf); })
        .catch(function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  function zipBlob(files) {
    // files: [{name, data:Uint8Array}]
    return Promise.all(files.map(function (f) {
      return deflateRaw(f.data).then(function (deflated) {
        var useDeflate = deflated && deflated.length < f.data.length;
        return {
          name: f.name, crc: crc32(f.data), size: f.data.length,
          method: useDeflate ? 8 : 0,
          payload: useDeflate ? deflated : f.data
        };
      });
    })).then(function (entries) {
      var encoder = new TextEncoder();
      var chunks = [];
      var central = [];
      var offset = 0;
      var push = function (bytes) { chunks.push(bytes); offset += bytes.length; };
      entries.forEach(function (e) {
        var nameBytes = encoder.encode(e.name);
        var local = new DataView(new ArrayBuffer(30));
        local.setUint32(0, 0x04034b50, true);
        local.setUint16(4, 20, true);
        local.setUint16(6, 0x0800, true); // UTF-8
        local.setUint16(8, e.method, true);
        local.setUint16(10, 0, true); local.setUint16(12, 0x21, true); // 1980-01-01
        local.setUint32(14, e.crc, true);
        local.setUint32(18, e.payload.length, true);
        local.setUint32(22, e.size, true);
        local.setUint16(26, nameBytes.length, true);
        local.setUint16(28, 0, true);
        var localOffset = offset;
        push(new Uint8Array(local.buffer)); push(nameBytes); push(e.payload);

        var cen = new DataView(new ArrayBuffer(46));
        cen.setUint32(0, 0x02014b50, true);
        cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
        cen.setUint16(8, 0x0800, true);
        cen.setUint16(10, e.method, true);
        cen.setUint16(12, 0, true); cen.setUint16(14, 0x21, true);
        cen.setUint32(16, e.crc, true);
        cen.setUint32(20, e.payload.length, true);
        cen.setUint32(24, e.size, true);
        cen.setUint16(28, nameBytes.length, true);
        cen.setUint32(42, localOffset, true);
        central.push(new Uint8Array(cen.buffer)); central.push(nameBytes);
      });
      var centralStart = offset;
      central.forEach(push);
      var end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true);
      end.setUint16(8, entries.length, true);
      end.setUint16(10, entries.length, true);
      end.setUint32(12, offset - centralStart, true);
      end.setUint32(16, centralStart, true);
      push(new Uint8Array(end.buffer));
      return new Blob(chunks, {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
    });
  }

  // sheets: [{name, rows, cols, merges, rowHeights, freezeRows, autoFilter,
  //           print:{fitToPage, area, orientation, paperSize, fitToWidth,
  //                  fitToHeight, horizontalCentered, margins, footer, breaks}}]
  function writeWorkbook(sheets) {
    var registry = new StyleRegistry();
    var encoder = new TextEncoder();
    var sheetXmls = sheets.map(function (sheet) { return sheetXml(sheet, registry); });
    var files = [
      { name: '[Content_Types].xml', data: encoder.encode(contentTypesXml(sheets)) },
      { name: '_rels/.rels', data: encoder.encode(ROOT_RELS) },
      { name: 'xl/workbook.xml', data: encoder.encode(workbookXml(sheets)) },
      { name: 'xl/_rels/workbook.xml.rels', data: encoder.encode(relsXml(sheets)) },
      { name: 'xl/styles.xml', data: encoder.encode(registry.toXml()) }
    ];
    sheetXmls.forEach(function (xml, i) {
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: encoder.encode(xml) });
    });
    return zipBlob(files);
  }

  var api = { writeWorkbook: writeWorkbook, STYLES: STYLES };
  global.LiamXlsxWriter = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
