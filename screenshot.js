/* Browser-only screenshot import. Images never leave this browser. */
(()=>{
'use strict';
const C=ScreenshotCore,dialog=document.querySelector('#import-dialog'),canvas=document.querySelector('#crop-canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
const el=id=>document.getElementById(id);
let source=null,rect=null,drag=null,rows=[],busy=false,version=0,templatesPromise=null,workerPromise=null;
let replacing=null,pending=null;
function previousOverlap(page,prior){
 const same=prior.filter(p=>p.area===page.area);
 if(same.some(p=>p.lines===page.lines&&AllyScan.overlap(p,page)===page.lines))return page.lines;
 return AllyScan.overlap(same.at(-1),page);
}
function refreshOverlap(){
 for(const [i,p] of pages.entries())if(!p.manual)p.skip=previousOverlap(p,pages.slice(0,i));
}
function target(page){
 replacing=page;
 el('recognize-enemy').textContent=page?'重新辨識並取代':'辨識框選範圍';
 if(el('next-paste'))el('next-paste').textContent=page?'取消取代，貼下一張':ally?'貼下一張':'清空畫布重貼';
}
function prepare(page){
 if(busy)return;
 version++;target(page);source=rect=drag=null;
 if(page)el('ally-area').value=page.area;
 canvas.width=960;canvas.height=540;
 resetReview();paint();setSelectionReady();open();
 status(page?'按 Ctrl+V 重貼，辨識成功後才會取代原圖結果。':'按 Ctrl+V 貼上新截圖。');
 el('import-status').scrollIntoView?.({block:'start'});
}
el('next-paste')?.addEventListener('click',()=>prepare(null));
let ally=false,pages=[],lastBox=null;
const area=()=>el('ally-area').value;
const lines=()=>ally?Number(el('ally-height').value):2;
function manual(show){
 el('height-wrap').hidden=!show;el('width-wrap').hidden=ally&&!show;
 el('adjust-grid').textContent=show?'收起校正':'手動校正格線';
}
el('adjust-grid')?.addEventListener('click',()=>manual(el('height-wrap').hidden));
function infer(){
 const c=crop(rect),guess=AllyScan.layout(c.getContext('2d').getImageData(0,0,c.width,c.height));
 if(!guess){manual(true);status('未能判斷頭像間距。請只框完整頭像與下方數字，或手動校正格線。');return;}
 el('crop-columns').value=String(guess.cols);el('ally-height').value=String(guess.lines);
 paint();status('請核對格線與兵種頭像是否對齊，再按辨識。');
}
function showInventory(){
 const summary=el('ally-summary'),{entries,missing,skipped,count}=AllyScan.inventory(pages);
 const title=entries.length+' 種 · '+count.toLocaleString()+' 兵'+(missing?'（另有 '+missing+' 筆待補）':'');
 el('batch-count').textContent=pages.length?title:'';
 summary.hidden=!pages.length;
 summary.replaceChildren();
 const heading=document.createElement('h3');heading.textContent='我方兵力　'+title;summary.append(heading);
 const table=document.createElement('table');
 function line(cells,unit,tag='td'){
  const tr=document.createElement('tr');
  for(const [i,value] of cells.entries()){
   const td=document.createElement(tag);
   if(i===0&&unit){const img=document.createElement('img');img.src=unit.image;img.alt='';img.referrerPolicy='no-referrer';td.append(img);}
   td.append(document.createTextNode(String(value)));tr.append(td);
  }
  table.append(tr);
 }
 line(['兵種','上陣','預備','合計'],null,'th');
 for(const g of entries){
  const u=UNITS[g.id];
  line([u.name,g.field||'–',g.reserve||'–',g.total+(g.unknown?' ＋ ?':'')],u);
 }
 summary.append(table);
 if(skipped)summary.append(document.createTextNode('已排除 '+skipped+' 筆重疊資料，可展開原圖核對。'));
 if(missing)summary.append(document.createTextNode('請在下方補齊兵種或數量。'));
}
const enemyHelp=el('crop-help').textContent;
function preset(reuse=false){
 if(!source||busy||!ally)return;
 if(reuse&&lastBox&&lastBox.width===source.width&&lastBox.height===source.height&&lastBox.area===area()){
  rect={...lastBox.rect};el('crop-columns').value=lastBox.cols;el('ally-height').value=lastBox.lines;
 }else{
  const [x,y,w,h]=area()==='field'?[744,690,404,175]:[1237,589,403,350];
  el('crop-columns').value='4';el('ally-height').value=area()==='field'?'2':'4';
  rect={x:x*canvas.width/1920,y:y*canvas.height/1080,w:w*canvas.width/1920,h:h*canvas.height/1080};
  const c=crop(rect),guess=AllyScan.layout(c.getContext('2d').getImageData(0,0,c.width,c.height));
  if(guess&&guess.score>0){el('crop-columns').value=guess.cols;el('ally-height').value=guess.lines;}
 }
 paint();setSelectionReady();status('確認格線對齊完整兵種與數量，位置不同可直接拖曳重框。');
}
function mode(on){
 if(busy)return;
 ally=on;target(null);manual(false);
 for(const opt of document.querySelectorAll?.('.extra-col')||[])opt.hidden=!ally;
 el('ally-summary').hidden=true;el('ally-confirm').replaceChildren();
 el('corrections').open=!ally;el('correction-title').hidden=true;
 el('recognition-review').className=ally?'recognition-review inventory-cards':'recognition-review';rect=null;drag=null;rows=[];
 el('ally-controls').hidden=!ally;el('detect-crop').hidden=ally;
 el('import-title').textContent=ally?'我方兵種庫':'敵方陣容 · 截圖辨識';
 el('crop-help').textContent=ally?'框住兵種頭像和下方數字，可只框一個兵種。繼續貼圖會合併同兵種的數量。':enemyHelp;
 el('apply-info').textContent=ally?'同兵種合計後更新數量，保留未掃描的兵種':'確認後取代敵方陣容';
 el('apply-enemy').textContent=ally?'更新我方兵種庫':'套用敵方陣容';
 el('crop-columns').value='4';
 el('ally-area').value=pages.length?'reserve':'field';el('ally-height').value=pages.length?'4':'2';
 resetReview();if(ally&&pages.length)review();
 open();paint();setSelectionReady();status('按 Ctrl+V 貼上截圖，再框選'+(ally?'我方部隊。':'敵方兩排兵種。'));
 if(ally)preset(true);
}
el('open-ally').addEventListener('click',()=>mode(true));
el('preset').addEventListener('click',()=>preset());
el('ally-area').addEventListener('change',()=>{
 el('ally-height').value=area()==='field'?'2':'4';preset();
});
el('ally-height').addEventListener('change',paint);
function pageHeader(box,page,index){
 const bar=document.createElement('div');bar.className='crop-controls';bar.style.gridColumn='1/-1';
 const label=document.createElement('strong');label.textContent=(page.area==='field'?'上陣':'預備');
 const skip=document.createElement('select');skip.setAttribute('aria-label','略過重疊排數');
 for(let n=0;n<=page.lines;n++){
  const option=document.createElement('option');option.value=n;option.textContent=n?'略過前 '+n+' 排':'全部計入';skip.append(option);
 }
 skip.value=page.skip;skip.addEventListener('change',()=>{page.skip=+skip.value;page.manual=true;review();});
 const remove=document.createElement('button');remove.textContent='移除此圖';
 remove.addEventListener('click',()=>{
  if(busy)return;
  if(replacing===page)target(null);
  pages.splice(index,1);refreshOverlap();target(replacing);
  review();
 });
 const replace=document.createElement('button');replace.textContent='重貼取代';
 replace.addEventListener('click',()=>prepare(page));
 bar.append(label,skip,replace,remove);
 if(page.skip)bar.append(document.createTextNode('已排除 '+page.skip+' 排，請核對'));
 box.append(bar);
}
function focusCanvas(){canvas.focus({preventScroll:true});}
function setSelectionReady(){el('recognize-enemy').disabled=busy||!rect||rect.w<30||rect.h<30;}
function status(t){el('import-status').textContent=t;}
function open(){if(!dialog.open)dialog.showModal();focusCanvas();if(!source)paint();}
function paint(){
 ctx.clearRect(0,0,canvas.width,canvas.height);
 if(!source){ctx.fillStyle='#101710';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#b2cf8e';ctx.textAlign='center';ctx.font='24px system-ui';ctx.fillText('Print Screen → 回到此處按 Ctrl+V',canvas.width/2,canvas.height/2);return;}
 ctx.drawImage(source,0,0,canvas.width,canvas.height);
 if(rect){
 ctx.save();ctx.fillStyle='rgba(0,0,0,.60)';
 ctx.fillRect(0,0,canvas.width,rect.y);ctx.fillRect(0,rect.y+rect.h,canvas.width,canvas.height-rect.y-rect.h);
 ctx.fillRect(0,rect.y,rect.x,rect.h);ctx.fillRect(rect.x+rect.w,rect.y,canvas.width-rect.x-rect.w,rect.h);
 ctx.strokeStyle='#ef9078';ctx.lineWidth=Math.max(2,canvas.width/450);ctx.strokeRect(rect.x,rect.y,rect.w,rect.h);
 ctx.setLineDash([6,4]);ctx.lineWidth=1;const n=+el('crop-columns').value;
 for(let i=1;i<n;i++){const x=rect.x+rect.w*i/n;ctx.beginPath();ctx.moveTo(x,rect.y);ctx.lineTo(x,rect.y+rect.h);ctx.stroke();}
 for(let i=1;i<lines();i++){const y=rect.y+rect.h*i/lines();ctx.beginPath();ctx.moveTo(rect.x,y);ctx.lineTo(rect.x+rect.w,y);ctx.stroke();}ctx.restore();
 }
}
function crop(r){
 // Selection is in preview coordinates. Read pixels from the unscaled original.
 const sx=source.width/canvas.width,sy=source.height/canvas.height;
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(r.w*sx));c.height=Math.max(1,Math.round(r.h*sy));
 c.getContext('2d').drawImage(source,r.x*sx,r.y*sy,r.w*sx,r.h*sy,0,0,c.width,c.height);return c;
}
function sliceImage(image,r){
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(r.w));c.height=Math.max(1,Math.round(r.h));
 c.getContext('2d').drawImage(image,r.x,r.y,r.w,r.h,0,0,c.width,c.height);return c;
}
function resetReview(){rows=[];if(ally&&pages.length){const cb=el('confirm-import');if(cb)cb.checked=false;check();return;}el('batch-count').textContent='';el('recognition-review').replaceChildren();el('apply-enemy').disabled=true;}
function detect(){
 if(!source||busy)return;
 const selection=rect||{x:0,y:0,w:canvas.width,h:canvas.height};
 const c=crop(selection),guess=C.detect(c.getContext('2d').getImageData(0,0,c.width,c.height));
 if(!guess){status('無法自動微調；請直接在畫布框選敵方兩排兵種。');return;}
 const sx=selection.w/c.width,sy=selection.h/c.height;
 rect={x:selection.x+guess.x*sx,y:selection.y+guess.y*sy,w:guess.w*sx,h:guess.h*sy};
 el('crop-columns').value=guess.columns;
 resetReview();paint();setSelectionReady();status('已微調框選；確認紅框只包含敵方兩排兵種，再按「辨識框選範圍」。');
}
function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),y:Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))};}
canvas.addEventListener('pointerdown',e=>{if(busy||!source)return;if(e.button!==undefined&&e.button!==0)return;focusCanvas();drag=point(e);canvas.setPointerCapture(e.pointerId);resetReview();});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const p=point(e);rect={x:Math.min(p.x,drag.x),y:Math.min(p.y,drag.y),w:Math.abs(p.x-drag.x),h:Math.abs(p.y-drag.y)};paint();});
canvas.addEventListener('pointerup',()=>{if(!drag)return;drag=null;if(!rect||rect.w<20||rect.h<20){rect=null;paint();status('框選範圍太小，請重新框選。');}else if(ally)infer();else status('已框選。確認每排格數後，按「辨識框選範圍」。');setSelectionReady();});
canvas.addEventListener('pointercancel',()=>{drag=null;setSelectionReady();});
el('clear-crop').addEventListener('click',()=>{if(busy)return;rect=null;drag=null;resetReview();paint();setSelectionReady();focusCanvas();status('請在完整截圖上重新拖曳框選兵種。');});
el('crop-columns').addEventListener('change',()=>{resetReview();paint();});
el('detect-crop').addEventListener('click',detect);
el('open-import').addEventListener('click',()=>mode(false));
el('close-import').addEventListener('click',()=>dialog.close());
async function accept(file){

 if(!/^image\/(png|jpeg|webp)$/.test(file.type)){open();status('請使用 PNG、JPG 或 WebP 圖片');return;}
 if(file.size>25*1024*1024){open();status('圖片請小於 25 MB');return;}
 if(busy){pending=file;status('已收到新截圖，本次辨識完成後顯示最後貼上的圖片。');return;}
 const token=++version;open();status('讀取截圖…');
 try{
 const bitmap=await createImageBitmap(file);
 if(token!==version){bitmap.close();return;}
 if(bitmap.width*bitmap.height>40000000){bitmap.close();status('截圖尺寸過大，請使用 4000 萬像素以內的圖片。');return;}
 const scale=Math.min(1,1500/bitmap.width,1000/bitmap.height);
 canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
 const off=document.createElement('canvas');off.width=bitmap.width;off.height=bitmap.height;
 off.getContext('2d').drawImage(bitmap,0,0);bitmap.close();source=off;
 rect=null;drag=null;resetReview();el('crop-panel').hidden=false;paint();setSelectionReady();focusCanvas();
 el('import-status').scrollIntoView?.({block:'start'});
 if(ally){
  if(replacing)lastBox=replacing.box;
  if(!replacing&&source.width<=850&&source.height<=850){
   const full={x:0,y:0,w:canvas.width,h:canvas.height};
   const guess=AllyScan.layout(source.getContext('2d').getImageData(0,0,source.width,source.height));
   if(guess){rect=full;infer();setSelectionReady();return;}
  }
  preset(true);
  if(replacing){el('crop-columns').value=replacing.cols;el('ally-height').value=replacing.lines;paint();}
  return;
 }
 status('已貼上完整截圖。請在畫布拖曳框選敵方兩排兵種，然後辨識框選範圍。');
 }catch{status('無法讀取圖片，請重新上傳 PNG、JPG 或 WebP。');}
}
el('enemy-upload').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)accept(f);});
document.addEventListener('paste',e=>{
 const item=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&i.type.startsWith('image/'));
 const file=item?.getAsFile()||[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith('image/'));
 if(file){e.preventDefault();if(!dialog.open&&ally&&!pages.length)mode(false);accept(file);}
});
function timeout(p,ms,label){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms);})]).finally(()=>clearTimeout(timer));}
async function loadImage(url){
 return timeout(new Promise((resolve,reject)=>{const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.onload=()=>resolve(img);img.onerror=()=>reject(Error('template'));img.src=url;}),12000,'template');
}
async function templates(){
 if(!templatesPromise)templatesPromise=(async()=>{
 const refs=window.PORTRAIT_REFERENCES;
 if(!refs||!Array.isArray(refs.templates))throw Error('頭像特徵資料未載入，請重新整理網頁');
 const result=[];
 for(const r of refs.templates){
 const decoded=atob(r.rgb),rgb=Uint8Array.from(decoded,x=>x.charCodeAt(0));
 result.push({id:r.id,vectors:[C.fromRgb(rgb,refs.width,refs.height)]});
 }
 if(!result.length)throw Error('沒有可用的頭像特徵');
 return result;
 })().catch(e=>{templatesPromise=null;throw e;});
 return templatesPromise;
}
async function ocrWorker(){
 if(!workerPromise)workerPromise=(async()=>{
 if(!window.Tesseract){
 await timeout(new Promise((resolve,reject)=>{
 const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=resolve;s.onerror=()=>reject(Error('OCR 下載失敗'));document.head.appendChild(s);
 }),20000,'OCR 下載逾時');
 }
 const w=await window.Tesseract.createWorker('eng',1,{
 workerPath:'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js',
 corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
 logger:m=>{if(m.status!=='recognizing text')status('準備數字辨識元件…');}
 });
 await w.setParameters({tessedit_char_whitelist:'0123456789',tessedit_pageseg_mode:'7'});
 return w;
 })().catch(e=>{workerPromise=null;throw e;});
 return timeout(workerPromise,60000,'OCR 初始化逾時，可先手動填數量');
}
function numberImage(c){
 const out=document.createElement('canvas');out.width=260;out.height=100;
 const x=out.getContext('2d',{willReadFrequently:true});x.fillStyle='white';x.fillRect(0,0,260,100);
 if(ally)x.drawImage(c,c.width*.296,c.height*.731,c.width*.408,c.height*.207,25,15,210,70);
 else x.drawImage(c,c.width*.25,c.height*.70,c.width*.5,c.height*.26,25,15,210,70);
 const p=x.getImageData(25,15,210,70);
 for(let i=0;i<p.data.length;i+=4){const a=p.data[i],b=p.data[i+1],d=p.data[i+2];const white=Math.min(a,b,d)>135&&Math.max(a,b,d)-Math.min(a,b,d)<65;const v=white?0:255;p.data[i]=p.data[i+1]=p.data[i+2]=v;}
 x.putImageData(p,25,15);return out;
}
function emptyCell(p){
 let lum=0,gold=0,n=0;
 for(let y=3;y<p.height*.70;y+=2)for(let x=3;x<p.width-3;x+=2){const k=(y*p.width+x)*4;lum+=(p.data[k]+p.data[k+1]+p.data[k+2])/3;if(C.gold(p.data[k],p.data[k+1],p.data[k+2]))gold++;n++;}
 return n>0&&lum/n<40&&gold/n<.025;
}
function review(){
 const box=el('recognition-review');box.replaceChildren();
 if(ally){
  el('correction-title').hidden=!pages.length;
  el('corrections').open=AllyScan.inventory(pages).missing>0;
 }
 for(const [index,page] of (ally?pages:[{rows}]).entries()){
 if(ally)pageHeader(box,page,index);
 for(const row of page.rows){
 const skipped=ally&&row.slot<page.skip*page.cols;
 const card=document.createElement('div');card.className='review-card'+(row.uncertain?' uncertain':'');
 const title=document.createElement('strong');title.textContent=ally?(skipped?'已略過':row.id===''?'空位':UNITS[row.id]?.name||'待確認'):(row.slot<4?'前排 I':'後排 II')+'－'+(row.slot%4+1);card.append(title);
 const img=document.createElement('img');img.src=row.preview;img.alt=title.textContent+'原始截圖';card.append(img);
 const note=document.createElement('span');note.className='review-state';note.textContent=(row.similarity!==undefined?'相似度 '+Math.round(row.similarity*100)+'% · ':'')+(row.uncertain?'待確認':'已辨識，請核對');card.append(note);
 const label=document.createElement('label');label.textContent='兵種';
 const select=document.createElement('select');select.setAttribute('aria-label',title.textContent+'兵種');
 const options=[{id:'__unknown',name:'請選擇兵種'},{id:'',name:'空位'},...UNITS];
 for(const o of options){const option=document.createElement('option');option.value=o.id;option.textContent=o.name;select.append(option);}
 select.value=row.id;select.addEventListener('change',()=>{row.id=select.value;if(ally)title.textContent=row.id===''?'空位':UNITS[row.id]?.name||'待確認';input.disabled=row.id==='';if(row.id===''){row.count='';input.value='';}check();});label.append(select);card.append(label);
 const nl=document.createElement('label');nl.textContent='數量';const input=document.createElement('input');input.type='number';input.min=1;input.max=99999;input.step=1;input.value=row.count??'';input.placeholder='請確認數量';input.disabled=row.id==='';input.setAttribute('aria-label',title.textContent+'數量');
 input.addEventListener('input',()=>{row.count=input.value;check();});nl.append(input);card.append(nl);
 if(skipped){card.style.opacity='.5';select.disabled=input.disabled=true;}
 box.append(card);
 }
 }

 const label=document.createElement('label');label.className='confirm-import';const confirm=document.createElement('input');confirm.type='checkbox';confirm.id='confirm-import';confirm.checked=false;confirm.addEventListener('change',check);label.append(confirm,document.createTextNode(' 我已核對兵種與數量'));if(ally){el('ally-confirm').replaceChildren();if(pages.length)el('ally-confirm').append(label);}else box.append(label);check();
}
function check(){
 if(ally){
  let ok=false;
  showInventory();
  try{
   const totals=AllyScan.totals(pages),entries=Object.entries(totals);

   ok=entries.length>0;
  }catch(err){if(err.message.includes('99999'))el('ally-summary').append(document.createTextNode(err.message));}
  el('apply-enemy').disabled=busy||!!replacing||!ok||!el('confirm-import')?.checked;
  return;
 }
 const valid=rows.length&&rows.every(r=>r.id!=='__unknown'&&(r.id===''||Number.isInteger(Number(r.count))&&Number(r.count)>=1&&Number(r.count)<=99999))&&rows.some(r=>r.id!==''&&r.id!=='__unknown')&&el('confirm-import')?.checked;
 el('apply-enemy').disabled=!valid||busy;
}
el('recognize-enemy').addEventListener('click',async()=>{
 if(busy||!source||!rect||rect.w<30||rect.h<30){status('請先框選兩排兵種');return;}
 busy=true;resetReview();check();
 for(const id of ['ally-area','ally-height','preset','open-import','open-ally'])el(id).disabled=true;el('recognize-enemy').disabled=true;el('crop-columns').disabled=true;el('detect-crop').disabled=true;el('clear-crop').disabled=true;
 try{
 status('準備辨識…');
 const [t,wResult]=await Promise.all([templates(),ocrWorker().then(w=>({worker:w})).catch(error=>({error}))]);
 let worker=wResult.worker;
 const selected=crop(rect),pixels=selected.getContext('2d',{willReadFrequently:true}).getImageData(0,0,selected.width,selected.height);
 const columns=+el('crop-columns').value,guess=ally?null:C.detect(pixels);
 const grid=ally?AllyScan.grid(selected.width,selected.height,columns,lines()):C.cells(guess?.columns===columns?guess:{x:0,y:0,w:selected.width,h:selected.height},columns);
 for(let i=0;i<grid.length;i++){
 const cell=grid[i],c=sliceImage(selected,cell),p=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height);
 const isEmpty=emptyCell(p),matches=isEmpty?[]:C.matchImage(p,t);
 let count=null;
 status('辨識第 '+(i+1)+' / '+grid.length+' 格…');
 if(!isEmpty&&worker){try{const {data}=await timeout(worker.recognize(numberImage(c)),12000,'數字辨識逾時');count=C.parseCount(data.text,data.confidence);}catch{worker.terminate();worker=null;workerPromise=null;}}
 const best=matches[0],certain=best&&best.distance<.40&&(matches[1]?.distance-best.distance>.025);
 rows.push({slot:cell.slot,id:isEmpty?'':best&&best.distance<.75?String(best.id):'__unknown',count:isEmpty?'':count??'',preview:c.toDataURL('image/png'),similarity:best?Math.max(0,1-best.distance):undefined,uncertain:!isEmpty&&(!certain||count===null)});
 }
 if(ally){
  const page={rows,area:area(),cols:columns,lines:lines()};
  page.box=lastBox={cols:columns,lines:page.lines,width:source.width,height:source.height,rect:{...rect},area:area()};
  if(replacing){
   const index=pages.indexOf(replacing);
   if(index<0)throw Error('請重新選擇要取代的截圖');
   pages[index]=page;target(null);
  }else pages.push(page);
  refreshOverlap();
 }
 review();
 if(ally)el('ally-summary').scrollIntoView?.({block:'start'});
 status((ally?'已更新我方兵力，可繼續貼圖。'+(pages.find(p=>p.rows===rows)?.skip?'偵測到重疊，已略過前 '+pages.find(p=>p.rows===rows)?.skip+' 排。':''):'辨識完成，請核對後套用。')+(t.length<UNITS.length?'部分頭像模板無法載入，請手動確認兵種。':'')+(wResult.error?'數字元件無法載入，請手動填數量。':''));
 }catch(err){status('辨識未完成：'+err.message+'。可重新框選再試。');}
 finally{busy=false;for(const id of ['ally-area','ally-height','preset','open-import','open-ally'])el(id).disabled=false;el('recognize-enemy').disabled=false;el('crop-columns').disabled=false;el('detect-crop').disabled=false;el('clear-crop').disabled=false;setSelectionReady();check();
 if(pending){const next=pending;pending=null;await accept(next);}
 }
});
el('apply-enemy').addEventListener('click',()=>{
 check();if(el('apply-enemy').disabled)return;
 if(ally){
  window.dispatchEvent(new CustomEvent('ally-import',{detail:AllyScan.totals(pages)}));
  pages=[];lastBox=null;resetReview();dialog.close();return;
 }
 try{C.toGrid(rows,UNITS);window.dispatchEvent(new CustomEvent('enemy-import',{detail:rows.map(r=>({id:r.id,count:r.count,slot:r.slot}))}));dialog.close();}
 catch(err){status(err.message);}
});
})();
