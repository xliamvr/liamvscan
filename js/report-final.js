// Liamvscan — Final Stock Opname: PLU per brand dari export stok Crystal,
// FLOOR bisa diisi dari hasil scan yang sama. Logika Liam 2026-12-19.
(function(global){
'use strict';
function num(v){if(typeof v==='number')return isFinite(v)?v:0;var s=String(v==null?'':v).trim().replace(/\s/g,'');if(!s)return 0;
 if(/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s))s=s.replace(/\./g,'').replace(',','.');
 else if(/^-?\d+,\d+$/.test(s))s=s.replace(',','.');
 var n=parseFloat(s);return isFinite(n)?n:0;}
function fmt(n){return Math.round(Number(n)||0).toLocaleString('id-ID');}
function cleanDesc(raw){
 var d=String(raw||'');var i=d.indexOf('/');if(i>=0)d=d.slice(i+1);
 d=d.replace(/\s+/g,' ').trim();
 var m=d.match(/\([^)]*\)/);
 if(m)return{text:d.slice(0,m.index+m[0].length).trim(),truncated:false};
 if(d.indexOf('(')>=0)return{text:d.slice(0,d.indexOf('(')).trim(),truncated:true};
 return{text:d.split(',')[0].trim(),truncated:false};
}
function discOf(price){var p=Math.round(Math.abs(num(price)));return (p%1000)/1000;} // 559200 -> 0.20
function parseStock(rows){
 var date=null,grandQty=null,items={},order=[],truncatedRows=0,dataRows=0;
 var head=(rows[0]||[]).join(' ');
 var dm=head.match(/Stock Position Report For\s+(\d{2}-\d{2}-\d{4})/i);
 if(dm)date=dm[1];
 for(var r=2;r<rows.length;r++){
  var row=rows[r]||[];var brand=String(row[0]==null?'':row[0]).trim();
  if(!brand)continue;
  if(/^grand total/i.test(brand)){grandQty=num(row[1]);break;}
  var e=String(row[4]==null?'':row[4]).trim();if(!e)continue;
  var code=e.split('/')[0].trim().toUpperCase();if(!code)continue;
  var price=num(row[6]),qty=num(row[7]);
  dataRows++;
  var desc=cleanDesc(e);if(desc.truncated)truncatedRows++;
  if(price===0&&qty===0)continue; // duplikat kosong diabaikan
  var art=code.length>3?code.slice(0,-3):code;
  var category=String(row[1]==null?'':row[1]).trim().toUpperCase();var key=brand+'|'+category+'|'+art;
  if(!items[key]){items[key]={brand:brand,category:category,artikel:art,description:desc.text,price:price,qty:0};order.push(key);}
  var it=items[key];it.qty+=qty;
  if(!it.price&&price)it.price=price;
  // Utamakan deskripsi lengkap berkurung tutup bila ada.
  if(desc.text.length>it.description.length&&/\([^)]*\)$/.test(desc.text))it.description=desc.text;
 }
 var list=order.map(function(k){var it=items[k];it.disc=discOf(it.price);return it;});
 list.sort(function(a,b){return a.brand.localeCompare(b.brand)||a.category.localeCompare(b.category)||a.artikel.localeCompare(b.artikel);});
 var brands={};list.forEach(function(it){if(!brands[it.brand])brands[it.brand]={brand:it.brand,items:0,qty:0,categories:{}};brands[it.brand].items++;brands[it.brand].qty+=it.qty;var bc=brands[it.brand].categories;if(!bc[it.category])bc[it.category]={category:it.category,items:0,qty:0};bc[it.category].items++;bc[it.category].qty+=it.qty;});
 var totalQty=list.reduce(function(s,it){return s+it.qty;},0);
 return{date:date,grandQty:grandQty,dataRows:dataRows,truncatedRows:truncatedRows,items:list,
  brands:Object.keys(brands).sort().map(function(b){var x=brands[b];x.categories=Object.keys(x.categories).sort().map(function(c){return x.categories[c];});return x;}),totalQty:totalQty,
  match:grandQty!==null&&Math.abs(totalQty-grandQty)<0.001};
}
function autoSide(name){var n=String(name||'').trim().toUpperCase();
 if(/^(FLOOR|DISPLAY)-/.test(n))return 'floor';
 if(/^(STORAGE|GUDANG)-/.test(n))return 'storage';
 return 'floor';} // tanpa awalan zona: default FLOOR, ditandai di UI
function scanFloorMap(locations,mapping){
 var map={floor:{},storage:{}};
 Object.entries(locations||{}).forEach(function(entry){
  var loc=entry[1];var side=mapping&&mapping[entry[0]]?mapping[entry[0]]:autoSide(loc&&loc.noLokasi);
  if(side!=='floor'&&side!=='storage')return;
  Object.entries((loc&&loc.scans)||{}).forEach(function(en){
   var code=String(en[0]).toUpperCase();var art=code.length>3?code.slice(0,-3):code;
   map[side][art]=(map[side][art]||0)+(Number(en[1])||0);
  });
 });
 return map;
}
function selisih(qty,floor,storage){
 if((floor===null||floor===undefined||floor==='')&&(storage===null||storage===undefined||storage===''))return null;
 return (Number(floor)||0)+(Number(storage)||0)-(Number(qty)||0);
}
function scanOnlyResult(locations,articles,mapping){
 var map=scanFloorMap(locations,mapping);var arts={};
 Object.keys(map.floor).concat(Object.keys(map.storage)).forEach(function(a){arts[a]=true;});
 var master={};
 Object.values(articles||{}).forEach(function(a){var code=String(a.kodeArtikel||'').toUpperCase();var art=code.length>3?code.slice(0,-3):code;
  if(!master[art])master[art]={brand:String(a.brand||'').toUpperCase(),category:String(a.subCategory||'').toUpperCase(),description:String(a.namaArtikel||art),price:Number(a.harga)||0,qty:0};
  master[art].qty+=Number(a.systemQty)||0; if(!master[art].price&&a.harga)master[art].price=Number(a.harga)||0;});
 var items=Object.keys(arts).sort().map(function(art){var m=master[art];
  return{brand:(m&&m.brand)||'SCAN',category:(m&&m.category)||'',artikel:art,description:m?m.description:art,
   price:m?m.price:0,disc:discOf(m?m.price:0),qty:m?m.qty:0,scanOnly:!m};});
 var brands={};items.forEach(function(it){if(!brands[it.brand])brands[it.brand]={brand:it.brand,items:0,qty:0,categories:{}};
  brands[it.brand].items++;brands[it.brand].qty+=it.qty;var c=brands[it.brand].categories;
  if(!c[it.category])c[it.category]={category:it.category,items:0,qty:0};c[it.category].items++;c[it.category].qty+=it.qty;});
 return{date:null,grandQty:null,dataRows:0,truncatedRows:0,items:items,scanOnly:true,
  brands:Object.keys(brands).sort().map(function(b){var x=brands[b];x.categories=Object.keys(x.categories).sort().map(function(c){return x.categories[c];});return x;}),
  totalQty:items.reduce(function(a,it){return a+it.qty;},0),match:false};
}
function unknownScanned(result,locations,mapping){
 if(!result||result.scanOnly)return[];
 var known={};result.items.forEach(function(it){known[it.artikel]=true;});
 var map=scanFloorMap(locations,mapping);var out=[];
 Object.keys(map.floor).concat(Object.keys(map.storage)).forEach(function(a){
  if(known[a]||out.some(function(x){return x.artikel===a;}))return;
  out.push({artikel:a,floor:map.floor[a]||0,storage:map.storage[a]||0});});
 return out.sort(function(a,b){return a.artikel.localeCompare(b.artikel);});
}
function brandSheet(brand,items,values,date,category){
 var rows=[];var heights={0:26,1:30};
 var title=[{v:'PLU '+brand+(category?' - '+category:''),s:'fsoTitle'}];for(var i=1;i<8;i++)title.push({s:'fsoTitle'});rows.push(title);
 rows.push(['ARTIKEL','DESCRIPTION','PRICE','DISC','QTY','FLOOR','STORAGE','SELISIH'].map(function(h){return{v:h,s:'fsoHead'};}));
 items.forEach(function(it,idx){
  var alt=idx%2===1;var r=rows.length+1;var val=values[brand+'|'+it.category+'|'+it.artikel]||{};
  var floor=(val.floor===undefined||val.floor===null||val.floor==='')?null:Number(val.floor);
  var storage=(val.storage===undefined||val.storage===null||val.storage==='')?null:Number(val.storage);
  rows.push([
   {v:it.artikel,s:alt?'fsoCellAlt':'fsoCell'},
   {v:it.description,s:alt?'fsoLeftAlt':'fsoLeft'},
   {v:it.price,s:alt?'fsoCellAlt':'fsoCell',z:'#,##0'},
   {v:it.disc,s:alt?'fsoCellAlt':'fsoCell',z:'0%'},
   {v:it.qty,s:alt?'fsoCellAlt':'fsoCell',z:'#,##0'},
   floor===null?{s:alt?'fsoInputAlt':'fsoInput'}:{v:floor,s:alt?'fsoInputAlt':'fsoInput',z:'#,##0'},
   storage===null?{s:alt?'fsoInputAlt':'fsoInput'}:{v:storage,s:alt?'fsoInputAlt':'fsoInput',z:'#,##0'},
   {f:'IF(AND(F'+r+'="",G'+r+'=""),"",(F'+r+'+G'+r+')-E'+r+')',s:alt?'fsoSelisihAlt':'fsoSelisih',z:'#,##0'}
  ]);
  heights[rows.length-1]=22; // tinggi untuk tulis tangan
 });
 var first=3,last=rows.length,tot=last+1;
 rows.push([{s:'fsoTotal'},{v:'TOTAL',s:'fsoTotalLeft'},
  {f:'SUM(C'+first+':C'+last+')',s:'fsoTotal',z:'#,##0'},{s:'fsoTotal'},
  {f:'SUM(E'+first+':E'+last+')',s:'fsoTotal',z:'#,##0'},
  {f:'SUM(F'+first+':F'+last+')',s:'fsoTotal',z:'#,##0'},
  {f:'SUM(G'+first+':G'+last+')',s:'fsoTotal',z:'#,##0'},
  {f:'SUM(H'+first+':H'+last+')',s:'fsoTotal',z:'#,##0'}]);
 heights[rows.length-1]=26;
 return{name:(brand+(category?' - '+category:'')).slice(0,31),tabColor:'BF8F00',freezeRows:2,rows:rows,
  cols:[20,34,14,9,8,16,22,10],merges:['A1:H1'],rowHeights:heights,
  condFmt:[{ref:'H'+first+':H'+last,rules:[
    {op:'lessThan',formula:'0',style:'fsoNeg'},
    {op:'greaterThan',formula:'0',style:'fsoPos'}]}],
  print:{fitToPage:true,area:'$A$1:$H$'+tot,titles:'$1:$2',orientation:'portrait',paperSize:9,
   fitToWidth:1,fitToHeight:0,horizontalCentered:true,
   margins:{left:0.25,right:0.25,top:0.4,bottom:0.4,header:0.2,footer:0.2},
   footer:'Final Stock Opname '+brand+(category?' - '+category:'')+(date?' - '+date:'')+' - Halaman &P dari &N'}};
}
function buildSheets(result,values,onlyBrand,onlyCategory){
 var sheets=[];
 result.brands.filter(function(b){return !onlyBrand||b.brand===onlyBrand;}).forEach(function(b){
  if(onlyBrand&&!onlyCategory){
   sheets.push(brandSheet(b.brand,result.items.filter(function(it){return it.brand===b.brand;}),values,result.date,null));
  }else{
   b.categories.filter(function(c){return !onlyCategory||c.category===onlyCategory;}).forEach(function(c){
    sheets.push(brandSheet(b.brand,result.items.filter(function(it){return it.brand===b.brand&&it.category===c.category;}),values,result.date,c.category));
   });
  }
 });
 var name=onlyBrand?('Final Stock Opname '+onlyBrand+(onlyCategory?' - '+onlyCategory:'')+'.xlsx'):'Final Stock Opname.xlsx';
 return{fileName:name,sheets:sheets};
}
var pure={parseStock:parseStock,cleanDesc:cleanDesc,discOf:discOf,scanFloorMap:scanFloorMap,autoSide:autoSide,selisih:selisih,buildSheets:buildSheets,scanOnlyResult:scanOnlyResult,unknownScanned:unknownScanned,fmt:fmt};
global.LiamReportFinalPure=pure;
if(typeof module!=='undefined'&&module.exports)module.exports=pure;
if(typeof document==='undefined')return;
var esc=function(v){return typeof global.liamEscapeHtml==='function'?global.liamEscapeHtml(v):
 String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');};
var state={file:null,result:null,values:{},brand:null,category:null,scanFill:true,mapping:{},origin:{},manual:{}};
function setStatus(html){var el=document.getElementById('fsoStatus');if(el)el.innerHTML=html;}
function readRows(file){return new Promise(function(resolve,reject){
 if(typeof global.XLSX==='undefined')return reject(new Error('Library Excel (SheetJS) belum termuat. Periksa koneksi lalu muat ulang.'));
 var reader=new FileReader();reader.onerror=function(){reject(new Error('File tidak bisa dibaca dari perangkat.'));};
 reader.onload=function(e){try{
  var wb=global.XLSX.read(new Uint8Array(e.target.result),{type:'array'});
  var rows=global.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''});
  if(!rows.length)throw new Error('Sheet pertama kosong.');resolve(rows);
 }catch(err){reject(err);}};
 reader.readAsArrayBuffer(file);});}
function db(){return typeof LiamDB!=='undefined'?LiamDB:(global.LiamDB||{locations:{}});}
function sessionList(){return Object.entries(db().locations).map(function(en){
 var loc=en[1]||{};var total=Object.values(loc.scans||{}).reduce(function(a,b){return a+(Number(b)||0);},0);
 return{id:en[0],name:loc.noLokasi||en[0],total:total,side:state.mapping[en[0]]||autoSide(loc.noLokasi)};});}
function applyScanFill(){
 var map=scanFloorMap(db().locations,state.mapping);
 var sessions=sessionList();var filled=0;state.origin={};
 state.result.items.forEach(function(it){
  var key=it.brand+'|'+it.category+'|'+it.artikel;if(!state.values[key])state.values[key]={};
  if(!state.manual[key+'|floor'])delete state.values[key].floor;
  if(!state.manual[key+'|storage'])delete state.values[key].storage;
  if(!state.manual[key+'|floor']&&map.floor[it.artikel]!==undefined){state.values[key].floor=map.floor[it.artikel];filled++;}
  if(!state.manual[key+'|storage']&&map.storage[it.artikel]!==undefined){state.values[key].storage=map.storage[it.artikel];filled++;}
  var parts=[];
  sessions.forEach(function(sess){
   if(sess.side==='none')return;var loc=db().locations[sess.id];var sum=0;
   Object.entries(loc.scans||{}).forEach(function(en){var code=String(en[0]).toUpperCase();var art=code.length>3?code.slice(0,-3):code;if(art===it.artikel)sum+=Number(en[1])||0;});
   if(sum)parts.push(sess.name+' → '+sess.side.toUpperCase()+' '+sum);
  });
  if(parts.length)state.origin[key]=parts.join(' · ');
 });
 return filled;
}
function render(){
 var box=document.getElementById('fsoResult');if(!box||!state.result)return;
 var r=state.result;if(!state.brand&&r.brands.length)state.brand=(r.brands.find(function(b){return b.brand!=='SCAN';})||r.brands[0]).brand;
 var html='<p class="rs-period-label">Final Stock Opname · '+(r.date?esc(r.date):'tanggal tidak terbaca')+
  ' · '+fmt(r.items.length)+' item · qty '+fmt(r.totalQty)+'</p>';
 if(r.scanOnly)html+='<div class="my-warn"><h4 class="rs-h">'+LiamIcons.icon('warn','ic-sm')+' Mode scan otomatis</h4><ul><li>File stok belum di-upload: tabel ini dari hasil scan terkini, QTY sistem diambil dari master bila artikelnya ada. Upload file stok untuk QTY sistem resmi.</li></ul></div>';
 var flowMap=scanFloorMap(db().locations,state.mapping);
 var flowFloor=Object.values(flowMap.floor).reduce(function(a,b){return a+b;},0);
 var flowStorage=Object.values(flowMap.storage).reduce(function(a,b){return a+b;},0);
 html+='<div class="rs-slot"><b>Aliran otomatis Scan → Final + Lokasi</b><p class="rs-slot-sub">Sesi scan yang sama dipakai menu Scan, Final Stock Opname, dan blok rak Lokasi (nama rak = kunci bersama). Total terpetakan: <b>FLOOR '+fmt(flowFloor)+' pcs</b> · <b>STORAGE '+fmt(flowStorage)+' pcs</b>. Berubah mengikuti scan baru, tanpa upload ulang.</p></div>';
 var unknown=unknownScanned(r,db().locations,state.mapping);
 if(unknown.length){html+='<div class="my-warn"><h4 class="rs-h">'+LiamIcons.icon('warn','ic-sm')+' Artikel scan tidak ada di file stok ('+fmt(unknown.length)+')</h4><ul>'+
  unknown.map(function(u){return '<li>'+esc(u.artikel)+' — FLOOR '+fmt(u.floor)+' · STORAGE '+fmt(u.storage)+'</li>';}).join('')+'</ul></div>';}
 if(r.truncatedRows)html+='<div class="my-warn"><h4 class="rs-h">'+LiamIcons.icon('warn','ic-sm')+' Catatan</h4><ul><li>'+
  fmt(r.truncatedRows)+' baris sumber deskripsinya terpotong di kurung musim; nama dipotong sebelum tanda kurung.</li></ul></div>';
 html+='<label class="fso-toggle"><input type="checkbox" id="fsoScanToggle" '+(state.scanFill?'checked':'')+
  ' onchange="LiamReportFinal.toggleScan(this.checked)"/> <span><b>Isi FLOOR/STORAGE dari hasil scan</b><br/>'+
  '<small>Sesi scan dipetakan ke FLOOR/STORAGE di bawah, digabung per artikel, tetap bisa dikoreksi manual per baris. Saklar ini bawaan menyala; matikan hanya bila mau kosong untuk tulis tangan.</small></span></label>';
 html+='<div class="rs-slot"><b>Pemetaan sesi scan → FLOOR / STORAGE</b><p class="rs-slot-sub">Nama sesi dianjurkan zona-brand-nomor, contoh <b>FLOOR-SKE-01</b>, <b>FLOOR-REE-01</b>, <b>STORAGE-01</b>, <b>DISPLAY-01</b>. Awalan FLOOR-/DISPLAY- otomatis masuk FLOOR, STORAGE-/GUDANG- masuk STORAGE; sesi tanpa awalan zona otomatis masuk FLOOR (ditandai). Pemetaan bisa diubah bila perlu, tidak wajib.</p>';
 var sessions=sessionList();
 if(!sessions.length)html+='<p class="muted-text">Belum ada sesi scan. Buat sesi di menu Scan dengan nama seperti FLOOR-SKE-01 atau STORAGE-01.</p>';
 sessions.forEach(function(sess){html+='<div class="fso-map-row"><span><b>'+esc(sess.name)+'</b> · '+fmt(sess.total)+' pcs scan'+(autoSide(sess.name)==='floor'&&!/^(FLOOR|DISPLAY)-/i.test(sess.name)?' · <small>tanpa awalan zona → FLOOR</small>':'')+'</span><select class="fso-select" onchange="LiamReportFinal.setMapping(\''+esc(sess.id)+'\',this.value)">'+['floor','storage','none'].map(function(side){return '<option value="'+side+'"'+(sess.side===side?' selected':'')+'>'+(side==='floor'?'FLOOR':side==='storage'?'STORAGE':'Tidak dipakai')+'</option>';}).join('')+'</select></div>';});
 html+='</div>';
 html+='<div class="rs-table-wrap"><table class="rs-table"><thead><tr><th>Brand</th><th class="num">Item</th><th class="num">Qty</th><th>Export</th></tr></thead><tbody>';
 r.brands.forEach(function(b){
  html+='<tr><td><button class="btn btn-glass" onclick="LiamReportFinal.selectBrand(\''+esc(b.brand)+'\')">'+esc(b.brand)+'</button></td>'+
   '<td class="num">'+fmt(b.items)+'</td><td class="num">'+fmt(b.qty)+'</td>'+
   '<td><button class="btn btn-glass" onclick="LiamReportFinal.exportExcel(\''+esc(b.brand)+'\')">'+LiamIcons.icon('download')+' Semua kategori</button></td></tr>';
  b.categories.forEach(function(c){
   html+='<tr><td style="padding-left:22px"><button class="btn btn-glass" onclick="LiamReportFinal.selectBrand(\''+esc(b.brand)+'\',\''+esc(c.category)+'\')">'+esc(b.brand)+' - '+esc(c.category)+'</button></td>'+
    '<td class="num">'+fmt(c.items)+'</td><td class="num">'+fmt(c.qty)+'</td>'+
    '<td><button class="btn btn-glass" onclick="LiamReportFinal.exportExcel(\''+esc(b.brand)+'\',\''+esc(c.category)+'\')">'+LiamIcons.icon('download')+' '+esc(c.category)+'</button></td></tr>';
  });
 });
 html+='</tbody></table></div>';
 html+='<button class="btn btn-accent btn-full" onclick="LiamReportFinal.exportExcel()">'+LiamIcons.icon('download')+
  ' Export Semua (1 workbook, sheet per brand-kategori)</button>'+
  '<p class="muted-text">Export per brand mengunduh file terpisah. Bila browser membatasi unduhan ganda, pakai Export Semua Brand.</p>';
 // Tabel brand terpilih, FLOOR/STORAGE bisa diubah.
 var items=r.items.filter(function(it){return it.brand===state.brand&&(!state.category||it.category===state.category);});
 html+='<h4 class="rs-h">PLU '+esc(state.brand)+(state.category?' - '+esc(state.category):'')+'</h4><div class="rs-table-wrap"><table class="rs-table"><thead><tr>'+
  '<th>ARTIKEL</th><th>DESCRIPTION</th><th class="num">PRICE</th><th class="num">DISC</th><th class="num">QTY</th><th>FLOOR</th><th>STORAGE</th><th class="num">SELISIH</th></tr></thead><tbody>';
 items.forEach(function(it){
  var key=it.brand+'|'+it.category+'|'+it.artikel;var val=state.values[key]||{};
  var sel=selisih(it.qty,val.floor,val.storage);
  var selStyle=sel===null?'':(sel<0?'color:#c00000;font-weight:700':(sel>0?'color:#0563c1;font-weight:700':''));
  html+='<tr><td>'+esc(it.artikel)+'</td><td>'+esc(it.description)+'</td><td class="num">'+fmt(it.price)+
   '</td><td class="num">'+Math.round(it.disc*100)+'%</td><td class="num">'+fmt(it.qty)+'</td>'+
   '<td><input class="fso-input" type="number" inputmode="numeric" value="'+(val.floor==null?'':val.floor)+
   '" onchange="LiamReportFinal.setValue(\''+esc(key)+'\',\'floor\',this.value)"/></td>'+
   '<td><input class="fso-input" type="number" inputmode="numeric" value="'+(val.storage==null?'':val.storage)+
   '" onchange="LiamReportFinal.setValue(\''+esc(key)+'\',\'storage\',this.value)"/></td>'+
   '<td class="num" style="'+selStyle+'">'+(sel===null?'':fmt(sel))+'</td></tr>'+(state.origin[key]?'<tr><td colspan="8" class="muted-text">Asal scan: '+esc(state.origin[key])+'</td></tr>':'');
 });
 html+='</tbody></table></div>';
 box.innerHTML=html;box.hidden=false;
}
global.LiamReportFinal={
 onFileChange:function(event){state.file=event.target.files&&event.target.files[0]||null;
  setStatus(state.file?'<b>'+esc(state.file.name)+'</b><br/>Siap diproses.':'Belum ada file dipilih.');},
 process:function(){
  if(!state.file)return alert('Pilih file export stok dulu.');
  var btn=document.getElementById('fsoProcessBtn');if(btn){btn.disabled=true;btn.textContent='Memproses…';}
  readRows(state.file).then(function(rows){
   state.result=parseStock(rows);state.values={};state.manual={};state.brand=null;state.category=null;
   var filled=state.scanFill?applyScanFill():0;
   setStatus('<b>'+esc(state.file.name)+'</b><br/>'+fmt(state.result.dataRows)+' baris data · tanggal '+
    esc(state.result.date||'tidak terbaca')+' · '+fmt(state.result.items.length)+' item · qty '+fmt(state.result.totalQty)+
    '<br/>Grand Total qty '+fmt(state.result.grandQty)+' · '+(state.result.match?'<span class="rs-ok">cocok persis</span>':'<span class="rs-bad">selisih, periksa file</span>')+
    (state.scanFill?'<br/>FLOOR/STORAGE terisi dari scan untuk '+fmt(filled)+' isian.':''));
   render();
   var box=document.getElementById('fsoResult');if(box)box.scrollIntoView({behavior:'smooth',block:'start'});
  }).catch(function(err){setStatus('<span class="rs-bad">Gagal: '+esc(err.message)+'</span>');})
  .then(function(){if(btn){btn.disabled=false;btn.innerHTML=LiamIcons.icon('gear')+' Proses Final Stock Opname';}});
 },
 toggleScan:function(on){
  state.scanFill=!!on;if(!state.result)return;
  if(on){var filled=applyScanFill();setStatus('FLOOR/STORAGE terisi dari hasil scan untuk <b>'+fmt(filled)+' isian</b>. Masih bisa dikoreksi manual per baris.');}
  else{Object.values(state.values).forEach(function(v){delete v.floor;delete v.storage;});state.origin={};setStatus('Isi dari scan dimatikan; FLOOR/STORAGE dikosongkan untuk tulis tangan/manual.');}
  render();
 },
 selectBrand:function(brand,category){state.brand=brand;state.category=category||null;render();},
 setMapping:function(id,side){state.mapping[id]=side;if(state.scanFill&&state.result)applyScanFill();render();},
 setValue:function(key,field,value){
  if(!state.values[key])state.values[key]={};
  state.manual[key+'|'+field]=true;
  if(value===''||value===null)delete state.values[key][field];else state.values[key][field]=Number(value);
  render();
 },
 exportExcel:function(brand,category){
  if(!state.result)return alert('Proses Final Stock Opname dulu sebelum export.');
  if(!global.LiamXlsxWriter)return alert('Penulis Excel belum termuat. Muat ulang halaman lalu coba lagi.');
  var built=buildSheets(state.result,state.values,brand||null,category||null);
  global.LiamXlsxWriter.writeWorkbook(built.sheets).then(function(blob){
   var url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=built.fileName;document.body.appendChild(a);a.click();a.remove();
   setTimeout(function(){URL.revokeObjectURL(url);},4000);
  }).catch(function(err){alert('Export gagal: '+(err&&err.message?err.message:err));});
 },
 refresh:function(){
  if(!state.result||state.result.scanOnly){state.result=scanOnlyResult(db().locations,db().articles,state.mapping);}
  if(state.scanFill)applyScanFill();
  if(state.result.items.length||sessionList().length)render();
 },
 _state:state,_pure:pure
};
})(typeof window!=='undefined'?window:globalThis);
