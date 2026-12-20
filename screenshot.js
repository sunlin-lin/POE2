/* Browser-only enemy screenshot import. Images never leave this browser. */
(()=>{
'use strict';
const C=ScreenshotCore,dialog=document.querySelector('#import-dialog'),canvas=document.querySelector('#crop-canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
const el=id=>document.getElementById(id);
let source=null,rect=null,drag=null,rows=[],busy=false,version=0,templatesPromise=null,workerPromise=null;
function status(t){el('import-status').textContent=t;}
function open(){if(!dialog.open)dialog.showModal();}
function paint(){
 if(!source)return;ctx.drawImage(source,0,0,canvas.width,canvas.height);
 if(rect){ctx.save();ctx.strokeStyle='#ef9078';ctx.lineWidth=Math.max(2,canvas.width/300);ctx.strokeRect(rect.x,rect.y,rect.w,rect.h);ctx.setLineDash([6,4]);ctx.lineWidth=1;const n=+el('crop-columns').value;for(let i=1;i<n;i++){const x=rect.x+rect.w*i/n;ctx.beginPath();ctx.moveTo(x,rect.y);ctx.lineTo(x,rect.y+rect.h);ctx.stroke();}ctx.beginPath();ctx.moveTo(rect.x,rect.y+rect.h/2);ctx.lineTo(rect.x+rect.w,rect.y+rect.h/2);ctx.stroke();ctx.restore();}
}
function crop(r){
 const c=document.createElement('canvas');c.width=Math.max(1,Math.round(r.w));c.height=Math.max(1,Math.round(r.h));
 c.getContext('2d').drawImage(source,r.x,r.y,r.w,r.h,0,0,c.width,c.height);return c;
}
function resetReview(){rows=[];el('recognition-review').replaceChildren();el('apply-enemy').disabled=true;}
function detect(){
 if(!source)return;
 const c=crop({x:0,y:0,w:canvas.width,h:canvas.height}),guess=C.detect(c.getContext('2d').getImageData(0,0,c.width,c.height));
 rect=guess||{x:canvas.width*.06,y:canvas.height*.14,w:canvas.width*.8,h:canvas.height*.5};
 if(guess)el('crop-columns').value=guess.columns;
 resetReview();paint();status(guess?'已初步框選；請確認紅框剛好包含兩排兵種。':'請在圖片上拖曳框選兩排兵種，再選擇每排格數。');
}
function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(canvas.width,(e.clientX-r.left)*canvas.width/r.width)),y:Math.max(0,Math.min(canvas.height,(e.clientY-r.top)*canvas.height/r.height))};}
canvas.addEventListener('pointerdown',e=>{if(busy||!source)return;drag=point(e);canvas.setPointerCapture(e.pointerId);resetReview();});
canvas.addEventListener('pointermove',e=>{if(!drag)return;const p=point(e);rect={x:Math.min(p.x,drag.x),y:Math.min(p.y,drag.y),w:Math.abs(p.x-drag.x),h:Math.abs(p.y-drag.y)};paint();});
canvas.addEventListener('pointerup',()=>{if(!drag)return;drag=null;if(rect.w<20||rect.h<20){rect=null;paint();status('框選範圍太小，請重畫兩排兵種區。');}});
canvas.addEventListener('pointercancel',()=>{drag=null;});
el('crop-columns').addEventListener('change',()=>{resetReview();paint();});
el('detect-crop').addEventListener('click',detect);
el('open-import').addEventListener('click',open);
el('close-import').addEventListener('click',()=>dialog.close());
async function accept(file){
 if(busy){status('正在辨識，請等本次完成。');return;}
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)){open();status('請使用 PNG、JPG 或 WebP 圖片');return;}
 if(file.size>15*1024*1024){open();status('圖片請小於 15 MB');return;}
 const token=++version;open();status('讀取截圖…');
 try{
 const bitmap=await createImageBitmap(file);
 if(token!==version){bitmap.close();return;}
 const scale=Math.min(1,1800/bitmap.width,1400/bitmap.height);
 canvas.width=Math.round(bitmap.width*scale);canvas.height=Math.round(bitmap.height*scale);
 const off=document.createElement('canvas');off.width=canvas.width;off.height=canvas.height;off.getContext('2d').drawImage(bitmap,0,0,off.width,off.height);bitmap.close();source=off;
 el('crop-panel').hidden=false;detect();
 }catch{status('無法讀取圖片，請重新上傳 PNG、JPG 或 WebP。');}
}
el('enemy-upload').addEventListener('change',e=>{const f=e.target.files[0];e.target.value='';if(f)accept(f);});
document.addEventListener('paste',e=>{
 const tag=document.activeElement?.tagName;
 if(['INPUT','TEXTAREA'].includes(tag)&&document.activeElement?.type!=='file')return;
 const item=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&i.type.startsWith('image/'));
 if(item){e.preventDefault();const f=item.getAsFile();if(f)accept(f);}
});
function timeout(p,ms,label){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms);})]).finally(()=>clearTimeout(timer));}
async function loadImage(url){
 return timeout(new Promise((resolve,reject)=>{const img=new Image();img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';img.onload=()=>resolve(img);img.onerror=()=>reject(Error('template'));img.src=url;}),12000,'template');
}
async function templates(){
 if(!templatesPromise)templatesPromise=(async()=>{
 const list=[];let index=0,loaded=0;
 async function job(){
 while(index<UNITS.length){
 const u=UNITS[index++];
 try{
 const img=await loadImage(u.image),vectors=[];
 for(const zoom of [1,1.10]){
 const c=document.createElement('canvas');c.width=c.height=72;const x=c.getContext('2d',{willReadFrequently:true});
 x.fillStyle='#211b10';x.fillRect(0,0,72,72);
 const sw=img.naturalWidth/zoom,sh=img.naturalHeight/zoom;x.drawImage(img,(img.naturalWidth-sw)/2,(img.naturalHeight-sh)/2,sw,sh,0,0,72,72);
 vectors.push(C.descriptor(x.getImageData(0,0,72,72)));
 }
 list.push({id:u.id,vectors});
 }catch{/* Missing/CORS-blocked references remain manual choices. */}
 loaded++;status('下載兵種模板 '+loaded+' / '+UNITS.length+'…');
 }
 }
 await Promise.all(Array.from({length:6},job));return list;
 })().catch(err=>{templatesPromise=null;throw err;});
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
 x.drawImage(c,c.width*.25,c.height*.70,c.width*.5,c.height*.26,25,15,210,70);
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
 for(const row of rows){
 const card=document.createElement('div');card.className='review-card'+(row.uncertain?' uncertain':'');
 const title=document.createElement('strong');title.textContent=(row.slot<4?'前排 I':'後排 II')+'－'+(row.slot%4+1);card.append(title);
 const img=document.createElement('img');img.src=row.preview;img.alt=title.textContent+'原始截圖';card.append(img);
 const note=document.createElement('span');note.className='review-state';note.textContent=row.uncertain?'待確認':'請核對';card.append(note);
 const label=document.createElement('label');label.textContent='兵種';
 const select=document.createElement('select');select.setAttribute('aria-label',title.textContent+'兵種');
 const options=[{id:'__unknown',name:'請選擇兵種'},{id:'',name:'空位'},...UNITS];
 for(const o of options){const option=document.createElement('option');option.value=o.id;option.textContent=o.name;select.append(option);}
 select.value=row.id;select.addEventListener('change',()=>{row.id=select.value;input.disabled=row.id==='';if(row.id==='')row.count='';check();});label.append(select);card.append(label);
 const nl=document.createElement('label');nl.textContent='數量';const input=document.createElement('input');input.type='number';input.min=1;input.max=99999;input.step=1;input.value=row.count??'';input.placeholder='請確認數量';input.disabled=row.id==='';input.setAttribute('aria-label',title.textContent+'數量');
 input.addEventListener('input',()=>{row.count=input.value;check();});nl.append(input);card.append(nl);
 box.append(card);
 }
 const label=document.createElement('label');label.className='confirm-import';const confirm=document.createElement('input');confirm.type='checkbox';confirm.id='confirm-import';confirm.addEventListener('change',check);label.append(confirm,document.createTextNode(' 我已核對各格兵種與數量'));box.append(label);check();
}
function check(){
 const valid=rows.length&&rows.every(r=>r.id!=='__unknown'&&(r.id===''||Number.isInteger(Number(r.count))&&Number(r.count)>=1&&Number(r.count)<=99999))&&rows.some(r=>r.id!==''&&r.id!=='__unknown')&&el('confirm-import')?.checked;
 el('apply-enemy').disabled=!valid||busy;
}
el('recognize-enemy').addEventListener('click',async()=>{
 if(busy||!source||!rect||rect.w<30||rect.h<30){status('請先框選兩排兵種');return;}
 busy=true;resetReview();el('recognize-enemy').disabled=true;el('crop-columns').disabled=true;el('detect-crop').disabled=true;
 try{
 status('準備辨識…');
 const [t,wResult]=await Promise.all([templates(),ocrWorker().then(w=>({worker:w})).catch(error=>({error}))]);
 let worker=wResult.worker;
 const grid=C.cells(rect,+el('crop-columns').value);
 for(let i=0;i<grid.length;i++){
 const cell=grid[i],c=crop(cell),p=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height);
 const isEmpty=emptyCell(p),matches=isEmpty?[]:C.rank(C.descriptor(p),t);
 let count=null;
 status('辨識第 '+(i+1)+' / '+grid.length+' 格…');
 if(!isEmpty&&worker){try{const {data}=await timeout(worker.recognize(numberImage(c)),12000,'數字辨識逾時');count=C.parseCount(data.text,data.confidence);}catch{worker.terminate();worker=null;workerPromise=null;}}
 const best=matches[0],certain=best&&best.distance<.65&&(matches[1]?.distance-best.distance>.06);
 rows.push({slot:cell.slot,id:isEmpty?'':best&&best.distance<1.8?String(best.id):'__unknown',count:isEmpty?'':count??'',preview:c.toDataURL('image/png'),uncertain:!isEmpty&&(!certain||count===null)});
 }
 review();
 status('辨識完成，請核對後套用。'+(t.length<UNITS.length?'部分頭像模板無法載入，請手動確認兵種。':'')+(wResult.error?'數字元件無法載入，請手動填數量。':''));
 }catch(err){status('辨識未完成：'+err.message+'。可重新框選再試。');}
 finally{busy=false;el('recognize-enemy').disabled=false;el('crop-columns').disabled=false;el('detect-crop').disabled=false;check();}
});
el('apply-enemy').addEventListener('click',()=>{
 check();if(el('apply-enemy').disabled)return;
 try{C.toGrid(rows,UNITS);window.dispatchEvent(new CustomEvent('enemy-import',{detail:rows.map(r=>({id:r.id,count:r.count,slot:r.slot}))}));dialog.close();}
 catch(err){status(err.message);}
});
})();
