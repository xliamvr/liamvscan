// LIAMVSCAN REPORT IL SSFE v3.9.2 — MSR 3 bulan + EOH, lokal di browser.
(function (global) {
  'use strict';
  var BRAND_ORDER = ['DIADORA','AIRWALK','LOTTO','SKECHERS','REEBOK','PUMA','ASTEC'];
  var DIV_ORDER = ['APPAREL','FOOTWEAR','ACCESSORIES','SPORTS EQUIPMENT','BAGS'];
  var SUMMARY_ORDER = ['ACCESSORIES','APPAREL','BAGS','FOOTWEAR','SPORTS EQUIPMENT'];
  var MONTHS_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

  function clean(v){return String(v===null||v===undefined?'':v).replace(/\s+/g,' ').trim();}
  function parseNumber(raw){
    if(raw===null||raw===undefined||raw==='')return null;
    if(typeof raw==='number')return isFinite(raw)?Math.round(raw):null;
    var s=String(raw).trim().replace(/^(rp|idr)\.?\s*/i,'').replace(/\s/g,'');
    if(!/^-?[\d.,]+$/.test(s))return null;
    var neg=s.charAt(0)==='-'; if(neg)s=s.slice(1);
    if(s.indexOf('.')!==-1&&s.indexOf(',')!==-1){
      if(s.lastIndexOf(',')>s.lastIndexOf('.'))s=s.replace(/\./g,'').replace(',','.');
      else s=s.replace(/,/g,'');
    }else if(s.indexOf(',')!==-1){
      s=/^\d{1,3}(,\d{3})+$/.test(s)?s.replace(/,/g,''):s.replace(',','.');
    }else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
    var n=parseFloat(s); return isNaN(n)?null:Math.round(neg?-n:n);
  }
  function fmt(n){n=Math.round(Number(n)||0);var s=String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');return n<0?'-'+s:s;}
  function fmt1(n){return (Number(n)||0).toFixed(1).replace('.',',');}
  function parseDateText(v){
    var m=clean(v).match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/); if(!m)return null;
    var d=+m[1],mo=+m[2],y=+m[3]; if(d<1||d>31||mo<1||mo>12)return null;
    return {d:d,m:mo,y:y,time:Date.UTC(y,mo-1,d),
      short:('0'+d).slice(-2)+'-'+('0'+mo).slice(-2)+'-'+y,
      label:d+' '+MONTHS_ID[mo-1]+' '+y};
  }
  function isGrand(row){return /grand\s*total/i.test((row||[]).map(clean).join(' '));}

  function parseMsr(rows){
    rows=rows||[]; var items=[],totalQty=0,totalValue=0,grandQty=null,grandValue=null,min=null,max=null;
    for(var i=1;i<rows.length;i++){
      var r=rows[i]||[], joined=r.map(clean).join(' ');
      if(isGrand(r)){grandQty=parseNumber(r[1]);grandValue=parseNumber(r[3]);continue;}
      if(/total\s*for/i.test(joined)||/^page\b/i.test(clean(r[0])))continue;
      var brand=clean(r[0]).toUpperCase(),div=clean(r[1]).toUpperCase();
      if(!brand&&!div)continue;
      var qty=parseNumber(r[6])||0,val=parseNumber(r[8])||0,dt=parseDateText(r[4]);
      if(dt){if(!min||dt.time<min.time)min=dt;if(!max||dt.time>max.time)max=dt;}
      totalQty+=qty;totalValue+=val;
      items.push({brand:brand,division:div,qty:qty,value:val,date:dt});
    }
    var period=(min&&max)?(min.short+' – '+max.short):null;
    var full3=false;
    if(min&&max){
      var diff=(max.y-min.y)*12+(max.m-min.m);
      var lastDay=new Date(Date.UTC(max.y,max.m,0)).getUTCDate();
      full3=(diff===2&&min.d===1&&max.d===lastDay);
    }
    return {raw:rows,items:items,dataRows:items.length,totalQty:totalQty,totalValue:totalValue,
      grandQty:grandQty,grandValue:grandValue,min:min,max:max,period:period,full3:full3};
  }

  function detectEohColumns(rows,end){
    var candidates=[
      {price:6,qty:7,value:8,label:'G harga · H qty · I nilai',qtyLetter:'H'},
      {price:5,qty:6,value:7,label:'F harga · G qty · H nilai',qtyLetter:'G'}
    ];
    candidates.forEach(function(c){
      c.match=0;c.checked=0;
      for(var i=2;i<end;i++){
        var r=rows[i]||[]; if(!clean(r[0]))continue;
        var p=parseNumber(r[c.price]),q=parseNumber(r[c.qty]),v=parseNumber(r[c.value]);
        if(p===null||q===null||v===null)continue;
        c.checked++; if(Math.abs(p*q-v)<=1)c.match++;
      }
      c.score=c.checked?c.match/c.checked:0;
    });
    candidates.sort(function(a,b){return b.score-a.score||b.match-a.match;});
    return candidates[0];
  }

  function parseEoh(rows){
    rows=rows||[]; var date=null;
    for(var r=0;r<Math.min(rows.length,6)&&!date;r++){
      var row=rows[r]||[];
      for(var c=0;c<row.length;c++){
        var m=clean(row[c]).match(/stock position report for\s+(\d{1,2})[-/](\d{1,2})[-/](\d{4})/i);
        if(m){date=parseDateText(m[1]+'-'+m[2]+'-'+m[3]);break;}
      }
    }
    var end=rows.length,grandQty=null;
    for(var i=0;i<rows.length;i++){
      if(isGrand(rows[i])){end=i;grandQty=parseNumber((rows[i]||[])[1]);break;}
    }
    var cols=detectEohColumns(rows,end);
    var items=[],totalQty=0;
    for(var j=2;j<end;j++){
      var cells=rows[j]||[],brand=clean(cells[0]).toUpperCase(),div=clean(cells[1]).toUpperCase();
      if(!brand&&!div)continue;
      var qty=parseNumber(cells[cols.qty])||0;
      totalQty+=qty;
      items.push({brand:brand,division:div,qty:qty});
    }
    return {raw:rows,items:items,dataRows:items.length,totalQty:totalQty,grandQty:grandQty,date:date,cols:cols};
  }

  function orderWithNew(values,order){
    var out=order.filter(function(v){return values.indexOf(v)!==-1;});
    values.filter(function(v){return order.indexOf(v)===-1;}).sort().forEach(function(v){out.push(v);});
    return out;
  }

  function summarize(msr,eoh){
    var map={},brands=[],divs=[];
    function ensure(b,d){
      var k=b+'\u0001'+d;
      if(!map[k])map[k]={brand:b,division:d,salesQty:0,salesValue:0,eohQty:0};
      if(brands.indexOf(b)===-1)brands.push(b);
      if(divs.indexOf(d)===-1)divs.push(d);
      return map[k];
    }
    msr.items.forEach(function(it){var x=ensure(it.brand,it.division);x.salesQty+=it.qty;x.salesValue+=it.value;});
    eoh.items.forEach(function(it){ensure(it.brand,it.division).eohQty+=it.qty;});
    var brandOrder=orderWithNew(brands,BRAND_ORDER),divOrder=orderWithNew(divs,DIV_ORDER);
    var rows=[];
    brandOrder.forEach(function(b){divOrder.forEach(function(d){
      var x=map[b+'\u0001'+d]; if(!x)return;
      x.avgQty=x.salesQty/3;x.avgValue=x.salesValue/3;
      x.il=x.avgQty===0?null:x.eohQty/x.avgQty; rows.push(x);
    });});
    var summaryOrder=orderWithNew(divs,SUMMARY_ORDER);
    var summary=summaryOrder.map(function(d){
      var list=rows.filter(function(r){return r.division===d;});
      var avgQty=list.reduce(function(s,r){return s+r.avgQty;},0);
      var avgValue=list.reduce(function(s,r){return s+r.avgValue;},0);
      var eohQty=list.reduce(function(s,r){return s+r.eohQty;},0);
      return {division:d,avgQty:avgQty,avgValue:avgValue,eohQty:eohQty,il:avgQty===0?null:eohQty/avgQty};
    });
    var totAvg=summary.reduce(function(s,r){return s+r.avgQty;},0);
    var totAvgV=summary.reduce(function(s,r){return s+r.avgValue;},0);
    var totEoh=summary.reduce(function(s,r){return s+r.eohQty;},0);
    var warnings=[];
    if(!msr.full3)warnings.push('Rentang tanggal MSR bukan 3 bulan penuh persis — Avg tetap dibagi 3 sesuai logika.');
    if(msr.max&&eoh.date){
      var gap=Math.round((eoh.date.time-msr.max.time)/86400000);
      if(gap>45)warnings.push('Tanggal EOH '+gap+' hari setelah akhir periode MSR — pastikan pasangan file-nya benar.');
      if(gap<0)warnings.push('Tanggal EOH sebelum akhir periode MSR — pastikan pasangan file-nya benar.');
    }
    var newBrands=brands.filter(function(b){return BRAND_ORDER.indexOf(b)===-1;});
    var newDivs=divs.filter(function(d){return DIV_ORDER.indexOf(d)===-1;});
    if(newBrands.length)warnings.push('Brand baru di luar daftar (ditaruh di akhir): '+newBrands.join(', ')+'.');
    if(newDivs.length)warnings.push('Division baru di luar daftar (ditaruh di akhir): '+newDivs.join(', ')+'.');
    if(!eoh.date)warnings.push('Tanggal EOH tidak terbaca dari header file.');
    if(eoh.cols.score<0.9)warnings.push('Deteksi kolom EOH kurang meyakinkan ('+eoh.cols.match+'/'+eoh.cols.checked+' baris harga×qty=nilai) — periksa kolom terdeteksi.');
    return {rows:rows,summary:summary,
      total:{avgQty:totAvg,avgValue:totAvgV,eohQty:totEoh,il:totAvg===0?null:totEoh/totAvg},
      warnings:warnings,newBrands:newBrands,newDivisions:newDivs,
      msrMatch:msr.grandQty!==null&&msr.totalQty===msr.grandQty&&msr.totalValue===msr.grandValue,
      eohMatch:eoh.grandQty!==null&&eoh.totalQty===eoh.grandQty};
  }

  function resultToText(msr,eoh,result){
    var lines=['IL SSFE SS YOGYA KUNINGAN / SSFE (EOH '+(eoh.date?eoh.date.short:'-')+')',
      'Sales '+(msr.period||'-')+' · Avg Monthly Sales · IL (bulan)',''];
    result.rows.forEach(function(r){
      lines.push(r.brand+' | '+r.division+' | Sales '+fmt(r.salesQty)+' / Rp '+fmt(r.salesValue)+
        ' | Avg '+fmt1(r.avgQty)+' | EOH '+fmt(r.eohQty)+' | IL '+(r.il===null?'':fmt1(r.il)));
    });
    lines.push('','RINGKASAN PER DIVISION');
    result.summary.forEach(function(r){
      lines.push(r.division+' | Avg '+fmt1(r.avgQty)+' | EOH '+fmt(r.eohQty)+' | IL '+(r.il===null?'':fmt1(r.il)));
    });
    lines.push('TOTAL | Avg '+fmt1(result.total.avgQty)+' | EOH '+fmt(result.total.eohQty)+
      ' | IL '+(result.total.il===null?'':fmt1(result.total.il)));
    if(result.warnings.length){lines.push('','Peringatan:');result.warnings.forEach(function(w){lines.push('- '+w);});}
    return lines.join('\n');
  }

  function rawCell(v){
    if(v===null||v===undefined||v==='')return null;
    var s=clean(v);
    // Barcode panjang tetap teks; angka lain jadi number agar SUMIFS hidup.
    if(/^\d{10,}$/.test(s))return {v:s};
    var n=parseNumber(s);
    if(n!==null&&/^-?[\d.,]+$/.test(s.replace(/^(rp|idr)\.?\s*/i,'')))return {v:n};
    return {v:s};
  }
  function rawSheet(name,raw){
    var rows=(raw||[]).map(function(r,ri){return (r||[]).map(function(v){
      var c=rawCell(v); if(ri===0){c=c||{v:''};c.s='rawHeader';} return c;});});
    var width=rows.reduce(function(m,r){return Math.max(m,r.length);},0);
    var lastCol=String.fromCharCode(64+Math.max(width,1));
    return {name:name,rows:rows,cols:[16,20,22,22,52,16,14,10,16,10],
      freezeRows:1,tabColor:'1F3864',
      autoFilter:rows.length?'A1:'+lastCol+rows.length:null};
  }

  function buildSheets(msr,eoh,result){
    var rows=[];
    var title='IL SSFE SS YOGYA KUNINGAN / SSFE ( EOH '+(eoh.date?eoh.date.short:'-')+' )';
    rows.push([{v:title,s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'},{s:'ilTitle'}]);
    rows.push([{s:'ilHeadBlue'},{s:'ilHeadBlue'},{s:'ilHeadBlue'},{s:'ilHeadBlue'},
      {v:'Sales '+(msr.period||'-'),s:'ilHeadGreen'},{s:'ilHeadGreen'},
      {v:'Avg Monthly Sales',s:'ilHeadPink'},{s:'ilHeadPink'},
      {v:'EOH '+(eoh.date?eoh.date.short:'-'),s:'ilHeadCyan'},
      {v:'IL',s:'ilHeadLight'}]);
    rows.push(['Store Code','Store Name','Brand','Product Division','Qty','Value','Qty','Value','Qty','IL (bulan)'].map(function(h,i){
      return {v:h,s:i<4?'ilSubBlue':(i<6?'ilSubGreen':(i<8?'ilSubPink':(i<9?'ilSubCyan':'ilSubLight')))};
    }));
    var brandBlock=-1,prevBrand=null;
    result.rows.forEach(function(r,idx){
      var rn=idx+4;
      if(r.brand!==prevBrand){brandBlock++;prevBrand=r.brand;}
      var alt=brandBlock%2===1;
      var base=alt?'ilCellAlt':'ilCell',left=alt?'ilLeftAlt':'ilLeft',brandStyle=alt?'ilBrandAlt':'ilBrand';
      var divStyle=r.division==='APPAREL'?'ilApparel':(r.division==='FOOTWEAR'?'ilFootwear':base);
      rows.push([
        {v:'SSFE',s:base},{v:'SSFE SS YOGYA KUNINGAN',s:left},{v:r.brand,s:brandStyle},{v:r.division,s:divStyle},
        {f:"SUMIFS('MSR 3 BLN'!$G:$G,'MSR 3 BLN'!$A:$A,$C"+rn+",'MSR 3 BLN'!$B:$B,$D"+rn+")",s:base,z:'#,##0'},
        {f:"SUMIFS('MSR 3 BLN'!$I:$I,'MSR 3 BLN'!$A:$A,$C"+rn+",'MSR 3 BLN'!$B:$B,$D"+rn+")",s:base,z:'#,##0'},
        {f:'IFERROR(E'+rn+'/3,0)',s:base,z:'#,##0.0'},
        {f:'IFERROR(F'+rn+'/3,0)',s:base,z:'#,##0'},
        {f:'SUMIFS(EOH!$'+eoh.cols.qtyLetter+':$'+eoh.cols.qtyLetter+',EOH!$A:$A,$C'+rn+',EOH!$B:$B,$D'+rn+')',s:base,z:'#,##0'},
        {f:'IF(G'+rn+'=0,"",IFERROR(I'+rn+'/G'+rn+',""))',s:'ilValue',z:'0.0'}
      ]);
    });
    var firstData=4,lastData=3+result.rows.length;
    var sumTitleRow=lastData+1;
    var titleRow=[];for(var tc=4;tc<10;tc++)titleRow[tc]={s:'ilSummaryTitle'};titleRow[4]={v:'RINGKASAN PER DIVISION',s:'ilSummaryTitle'};
    rows.push(titleRow);
    result.summary.forEach(function(r,idx){
      var rn=sumTitleRow+1+idx,row=[],sAlt=idx%2===1;
      var sBase=sAlt?'ilSummaryAlt':'ilSummary',sLabel=sAlt?'ilSummaryLabelAlt':'ilSummaryLabel';
      row[4]={v:r.division,s:sLabel};
      row[5]={s:sBase};
      row[6]={f:'SUMIF($D$'+firstData+':$D$'+lastData+',$E'+rn+',$G$'+firstData+':$G$'+lastData+')',s:sBase,z:'#,##0.0'};
      row[7]={f:'SUMIF($D$'+firstData+':$D$'+lastData+',$E'+rn+',$H$'+firstData+':$H$'+lastData+')',s:sBase,z:'#,##0'};
      row[8]={f:'SUMIF($D$'+firstData+':$D$'+lastData+',$E'+rn+',$I$'+firstData+':$I$'+lastData+')',s:sBase,z:'#,##0'};
      row[9]={f:'IF(G'+rn+'=0,"",IFERROR(I'+rn+'/G'+rn+',""))',s:sBase,z:'0.0'};
      rows.push(row);
    });
    var totRow=sumTitleRow+1+result.summary.length;
    var firstSum=sumTitleRow+1,lastSum=totRow-1,row=[];
    row[4]={v:'TOTAL',s:'ilTotal'};row[5]={s:'ilTotal'};
    row[6]={f:'SUM(G'+firstSum+':G'+lastSum+')',s:'ilTotal',z:'#,##0.0'};
    row[7]={f:'SUM(H'+firstSum+':H'+lastSum+')',s:'ilTotal',z:'#,##0'};
    row[8]={f:'SUM(I'+firstSum+':I'+lastSum+')',s:'ilTotal',z:'#,##0'};
    row[9]={f:'IF(G'+totRow+'=0,"",IFERROR(I'+totRow+'/G'+totRow+',""))',s:'ilTotal',z:'0.0'};
    rows.push(row);
    var merges=['A1:J1','E2:F2','G2:H2','E'+sumTitleRow+':J'+sumTitleRow];
    for(var i=0;i<=result.summary.length;i++)merges.push('E'+(firstSum+i)+':F'+(firstSum+i));
    var heights={0:24,1:20,2:28};
    return {fileName:'IL SSFE.xlsx',sheets:[
      {name:'IL SSFE',tabColor:'BF8F00',freezeRows:3,rows:rows,cols:[11,30,14,20,11,16,11,16,11,11],merges:merges,rowHeights:heights,
       print:{fitToPage:true,area:'$A$1:$J$'+totRow,orientation:'landscape',paperSize:9,
         fitToWidth:1,fitToHeight:1,horizontalCentered:true,
         margins:{left:0.25,right:0.25,top:0.4,bottom:0.4,header:0.2,footer:0.2}}},
      rawSheet('MSR 3 BLN',msr.raw),rawSheet('EOH',eoh.raw)
    ]};
  }

  var pure={parseMsr:parseMsr,parseEoh:parseEoh,summarize:summarize,buildSheets:buildSheets,
    resultToText:resultToText,detectEohColumns:detectEohColumns,fmt:fmt,fmt1:fmt1};
  global.LiamReportIlPure=pure;
  if(typeof module!=='undefined'&&module.exports)module.exports=pure;
  if(typeof document==='undefined')return;

  var esc=function(v){return typeof global.liamEscapeHtml==='function'?global.liamEscapeHtml(v):
    String(v===null||v===undefined?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');};
  var state={msrFile:null,eohFile:null,msr:null,eoh:null,result:null};

  function setStatus(id,html){var el=document.getElementById(id);if(el)el.innerHTML=html;}
  function readRows(file){
    return new Promise(function(resolve,reject){
      if(typeof global.XLSX==='undefined')return reject(new Error('Library Excel (SheetJS) belum termuat. Periksa koneksi lalu muat ulang.'));
      var reader=new FileReader();
      reader.onerror=function(){reject(new Error('File tidak bisa dibaca dari perangkat.'));};
      reader.onload=function(e){
        try{
          var wb=global.XLSX.read(new Uint8Array(e.target.result),{type:'array'});
          if(!wb.SheetNames.length)throw new Error('File Excel tidak punya sheet.');
          var rows=global.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
          if(!rows.length)throw new Error('Sheet pertama kosong.');
          resolve(rows);
        }catch(err){reject(err);}
      };
      reader.readAsArrayBuffer(file);
    });
  }
  function statusHtml(){
    var msr=state.msr,eoh=state.eoh,result=state.result;
    setStatus('ilMsrStatus','<b>'+esc(state.msrFile.name)+'</b><br/>'+fmt(msr.dataRows)+' baris data · Periode '+
      esc(msr.period||'tidak terbaca')+'<br/>'+
      'Grand Total: qty '+fmt(msr.grandQty)+' / Rp '+fmt(msr.grandValue)+' · hitungan qty '+fmt(msr.totalQty)+
      ' / Rp '+fmt(msr.totalValue)+' · '+(result.msrMatch?'<span class="rs-ok">cocok persis</span>':'<span class="rs-bad">selisih, periksa file</span>'));
    setStatus('ilEohStatus','<b>'+esc(state.eohFile.name)+'</b><br/>'+fmt(eoh.dataRows)+' baris data · Tanggal EOH '+
      esc(eoh.date?eoh.date.short:'tidak terbaca')+'<br/>Kolom terdeteksi: <b>'+esc(eoh.cols.label)+'</b> ('+
      fmt(eoh.cols.match)+'/'+fmt(eoh.cols.checked)+' baris harga×qty=nilai)<br/>'+
      'Grand Total qty '+fmt(eoh.grandQty)+' · hitungan qty '+fmt(eoh.totalQty)+' · '+
      (result.eohMatch?'<span class="rs-ok">cocok persis</span>':'<span class="rs-bad">selisih, periksa file</span>'));
  }
  function render(){
    var box=document.getElementById('ilResult');if(!box||!state.result)return;
    var result=state.result;
    var html='<p class="rs-period-label">IL SSFE · Sales '+esc(state.msr.period||'-')+
      ' · EOH '+esc(state.eoh.date?state.eoh.date.short:'-')+'</p>';
    if(result.warnings.length){
      html+='<div class="my-warn"><h4 class="rs-h">'+LiamIcons.icon('warn','ic-sm')+' Peringatan</h4><ul>'+
        result.warnings.map(function(w){return '<li>'+esc(w)+'</li>';}).join('')+'</ul></div>';
    }
    html+='<div class="rs-table-wrap"><table class="rs-table"><thead><tr><th>Brand</th><th>Division</th>'+
      '<th class="num">Sales Qty</th><th class="num">Sales Value</th><th class="num">Avg Qty</th>'+
      '<th class="num">Avg Value</th><th class="num">EOH Qty</th><th class="num">IL (bulan)</th></tr></thead><tbody>';
    result.rows.forEach(function(r){
      html+='<tr><td>'+esc(r.brand)+'</td><td>'+esc(r.division)+'</td><td class="num">'+fmt(r.salesQty)+
        '</td><td class="num">'+fmt(r.salesValue)+'</td><td class="num">'+fmt1(r.avgQty)+
        '</td><td class="num">'+fmt(r.avgValue)+'</td><td class="num">'+fmt(r.eohQty)+
        '</td><td class="num">'+(r.il===null?'':fmt1(r.il))+'</td></tr>';
    });
    html+='</tbody></table></div><h4 class="rs-h">Ringkasan per Division</h4>'+
      '<div class="rs-table-wrap"><table class="rs-table"><thead><tr><th>Division</th><th class="num">Avg Qty</th>'+
      '<th class="num">Avg Value</th><th class="num">EOH Qty</th><th class="num">IL (bulan)</th></tr></thead><tbody>';
    result.summary.forEach(function(r){
      html+='<tr><td>'+esc(r.division)+'</td><td class="num">'+fmt1(r.avgQty)+'</td><td class="num">'+
        fmt(r.avgValue)+'</td><td class="num">'+fmt(r.eohQty)+'</td><td class="num">'+
        (r.il===null?'':fmt1(r.il))+'</td></tr>';
    });
    html+='<tr class="rs-total"><td>TOTAL</td><td class="num">'+fmt1(result.total.avgQty)+'</td><td class="num">'+
      fmt(result.total.avgValue)+'</td><td class="num">'+fmt(result.total.eohQty)+'</td><td class="num">'+
      (result.total.il===null?'':fmt1(result.total.il))+'</td></tr></tbody></table></div>';
    html+='<button class="btn btn-accent btn-full" onclick="LiamReportIl.exportExcel()">'+
      LiamIcons.icon('download')+' Export Excel (IL SSFE)</button>'+
      '<button class="btn btn-glass btn-full" onclick="LiamReportIl.copyText()">'+
      LiamIcons.icon('copy')+' Salin Teks Ringkasan</button><div id="ilCopyBox" hidden></div>';
    box.innerHTML=html;box.hidden=false;
  }

  global.LiamReportIl={
    onFileChange:function(kind,event){
      var file=event.target.files&&event.target.files[0];
      if(kind==='msr'){state.msrFile=file||null;setStatus('ilMsrStatus',file?'<b>'+esc(file.name)+'</b><br/>Siap diproses.':'Belum ada file dipilih.');}
      else{state.eohFile=file||null;setStatus('ilEohStatus',file?'<b>'+esc(file.name)+'</b><br/>Siap diproses.':'Belum ada file dipilih.');}
      state.result=null;
    },
    process:function(){
      if(!state.msrFile||!state.eohFile)return alert('Pilih file MSR 3 bulan dan file EOH dulu.');
      var btn=document.getElementById('ilProcessBtn');
      if(btn){btn.disabled=true;btn.textContent='Memproses…';}
      Promise.all([readRows(state.msrFile),readRows(state.eohFile)]).then(function(all){
        state.msr=parseMsr(all[0]);state.eoh=parseEoh(all[1]);
        state.result=summarize(state.msr,state.eoh);
        statusHtml();render();
        var box=document.getElementById('ilResult');
        if(box)box.scrollIntoView({behavior:'smooth',block:'start'});
      }).catch(function(err){
        setStatus('ilMsrStatus','<span class="rs-bad">Gagal: '+esc(err.message)+'</span>');
      }).then(function(){
        if(btn){btn.disabled=false;btn.innerHTML=LiamIcons.icon('gear')+' Proses IL SSFE';}
      });
    },
    exportExcel:function(){
      if(!state.result)return alert('Proses IL SSFE dulu sebelum export.');
      if(!global.LiamXlsxWriter)return alert('Penulis Excel belum termuat. Muat ulang halaman lalu coba lagi.');
      var built=buildSheets(state.msr,state.eoh,state.result);
      global.LiamXlsxWriter.writeWorkbook(built.sheets).then(function(blob){
        var url=URL.createObjectURL(blob),a=document.createElement('a');
        a.href=url;a.download=built.fileName;document.body.appendChild(a);a.click();a.remove();
        setTimeout(function(){URL.revokeObjectURL(url);},4000);
      }).catch(function(err){alert('Export gagal: '+(err&&err.message?err.message:err));});
    },
    copyText:function(){
      if(!state.result)return alert('Proses IL SSFE dulu sebelum menyalin.');
      var text=resultToText(state.msr,state.eoh,state.result);
      var fallback=function(){
        var box=document.getElementById('ilCopyBox');if(!box)return;
        box.hidden=false;box.innerHTML='<p class="muted-text">Salin manual teks di bawah ini:</p>'+
          '<textarea class="rs-copy-text" rows="14" readonly></textarea>';
        var ta=box.querySelector('textarea');ta.value=text;ta.focus();ta.select();
      };
      if(navigator.clipboard&&navigator.clipboard.writeText)
        navigator.clipboard.writeText(text).then(function(){alert('Teks ringkasan tersalin — siap tempel ke WhatsApp.');}).catch(fallback);
      else fallback();
    },
    _state:state,_pure:pure
  };
})(typeof window!=='undefined'?window:globalThis);
