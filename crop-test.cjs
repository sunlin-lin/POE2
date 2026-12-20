'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),RealCore=require('./ocr-core.js');
(async()=>{
const nodes=new Map(),events={},draws=[];let detects=0,ocrCalls=0;
class Element{
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.handlers={};this.value='4';this.disabled=false;this.children=[];this.width=960;this.height=540;this.style={};this.files=[];}
 addEventListener(k,fn){this.handlers[k]=fn;}
 append(...children){this.children.push(...children);}
 appendChild(child){this.append(child);}
 replaceChildren(){this.children=[];}
 setAttribute(){}
 focus(){document.activeElement=this;}
 showModal(){this.open=true;}
 close(){this.open=false;}
 setPointerCapture(){}
 getBoundingClientRect(){return {left:0,top:0,width:this.width/2,height:this.height/2};}
 toDataURL(){return 'data:image/png;base64,AA==';}
 getContext(){const owner=this;return {drawImage(...args){draws.push({owner,args});},getImageData(x,y,w,h){const data=new Uint8ClampedArray(w*h*4);for(let i=0;i<data.length;i+=4){data[i]=210;data[i+1]=160;data[i+2]=75;data[i+3]=255;}return {data,width:w,height:h};},clearRect(){},fillRect(){},fillText(){},save(){},restore(){},strokeRect(){},setLineDash(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},putImageData(){}};}
}
const document={activeElement:null,querySelector(s){return this.getElementById(s.slice(1));},getElementById(id){if(!nodes.has(id))nodes.set(id,new Element(id==='crop-canvas'?'canvas':'div'));return nodes.get(id);},createElement(tag){return new Element(tag);},createTextNode(text){return text;},addEventListener(k,fn){events[k]=fn;},head:new Element()};
const core={...RealCore,detect(){detects++;return null;},fromRgb(){return [];},matchImage(){return [{id:0,distance:.1},{id:1,distance:.4}];}};
const window={PORTRAIT_REFERENCES:{width:24,height:20,templates:[{id:0,rgb:'AA=='}]},Tesseract:{async createWorker(){return {async setParameters(){},async recognize(){ocrCalls++;return {data:{text:'10',confidence:99}};},terminate(){}};}}};
let imported;
window.dispatchEvent=e=>{imported=e.detail;};
const AllyScan=require('./ally-scan.js');
const ctx=vm.createContext({AllyScan,CustomEvent:class{constructor(type,options){this.detail=options.detail;}},document,window,ScreenshotCore:core,UNITS:[{id:0,name:'測試兵種'}],atob:s=>Buffer.from(s,'base64').toString('binary'),setTimeout,clearTimeout,console,createImageBitmap:async()=>({width:3840,height:2160,close(){}})});
vm.runInContext(fs.readFileSync('screenshot.js','utf8'),ctx);
let prevented=false;
document.activeElement=new Element('input');
events.paste({clipboardData:{items:[{kind:'file',type:'image/png',getAsFile(){return {type:'image/png',size:1024};}}]},preventDefault(){prevented=true;}});
await new Promise(resolve=>setImmediate(resolve));
const canvas=nodes.get('crop-canvas');
assert.ok(prevented);assert.equal(nodes.get('import-dialog').open,true);
assert.equal(canvas.width,1500);assert.equal(canvas.height,844);
assert.equal(detects,0);assert.equal(ocrCalls,0);assert.equal(nodes.get('recognize-enemy').disabled,true);
canvas.handlers.pointerdown({clientX:100,clientY:100,pointerId:1,button:0});
canvas.handlers.pointermove({clientX:500,clientY:300});
canvas.handlers.pointerup({});
assert.equal(nodes.get('recognize-enemy').disabled,false);
await nodes.get('recognize-enemy').handlers.click();
assert.equal(ocrCalls,8);
const selected=draws.find(x=>x.args.length===9&&x.args[0].width===3840&&x.args[3]>2000);
assert.ok(selected,'selected pixels must come from the original full-resolution image');
assert.equal(selected.args[1],512);assert.equal(selected.args[3],2048);
assert.ok(Math.abs(selected.args[2]-200*2160/844)<.001);
nodes.get('clear-crop').handlers.click();assert.equal(nodes.get('recognize-enemy').disabled,true);
canvas.handlers.pointerdown({clientX:500,clientY:300,pointerId:2,button:0});
canvas.handlers.pointermove({clientX:100,clientY:100});canvas.handlers.pointerup({});
assert.equal(nodes.get('recognize-enemy').disabled,false);
let textPrevented=false;events.paste({clipboardData:{items:[],files:[]},preventDefault(){textPrevented=true;}});
assert.equal(textPrevented,false);
const node=id=>document.getElementById(id);
node('open-ally').handlers.click();
await node('recognize-enemy').handlers.click();
assert.equal(ocrCalls,16);
node('ally-area').value='reserve';node('ally-area').handlers.change();
await node('recognize-enemy').handlers.click();
assert.equal(ocrCalls,32);
events.paste({clipboardData:{files:[{type:'image/png',size:2000}]},preventDefault(){}});
await new Promise(resolve=>setImmediate(resolve));
await node('recognize-enemy').handlers.click();
assert.equal(ocrCalls,48);
assert.equal(node('apply-enemy').disabled,true);
const paste=()=>events.paste({clipboardData:{files:[{type:'image/png',size:2000}]},preventDefault(){}});
const replace=node('recognition-review').children[0].children.find(c=>c.textContent==='重貼取代');
replace.handlers.click();
assert.equal(node('recognize-enemy').disabled,true);
paste();paste();
await new Promise(resolve=>setImmediate(resolve));
assert.equal(node('ally-area').value,'field');
node('ally-height').value='1';
const scan=node('recognize-enemy').handlers.click();
paste();
await scan;
assert.equal(ocrCalls,52);
assert.equal(node('batch-count').textContent,'1 種 · 200 兵');
assert.equal(node('recognize-enemy').disabled,false);
node('next-paste').handlers.click();
assert.equal(node('recognize-enemy').disabled,true);
assert.equal(node('batch-count').textContent,'1 種 · 200 兵');
node('confirm-import').checked=true;
node('apply-enemy').handlers.click();
assert.equal(imported[0],200);
for(const [cols,lines] of [[1,1],[3,1],[2,3],[4,4],[5,2],[4,2],[3,3]]){
 const width=cols*101,height=lines*87,data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4;
  data.fill(x%101<6||y%87<5?12:95,i,i+3);
 }
 const got=AllyScan.layout({width,height,data});
 assert.equal(got?.cols,cols);assert.equal(got?.lines,lines);
}
const group=AllyScan.inventory([
 {area:'field',skip:0,cols:2,rows:[{id:'1',count:34},{id:'2',count:74}]},
 {area:'reserve',skip:1,cols:1,rows:[{id:'2',count:74},{id:'1',count:19},{id:'3',count:''},{id:'',count:''}]}
]);
assert.equal(group.entries.length,3);assert.equal(group.count,127);
assert.equal(group.entries.find(u=>u.id==='1').total,53);
assert.equal(group.missing,1);assert.equal(group.skipped,1);
console.log('PASS: variable portrait layouts and per-unit inventory with unread counts');
const make=counts=>({cols:2,lines:2,skip:0,rows:counts.map(count=>({id:'0',count}))});
const a=make([34,74,70,94]),b=make([70,94,72,57]);
b.skip=AllyScan.overlap(a,b);assert.equal(b.skip,1);
assert.equal(AllyScan.totals([a,b])[0],401);
assert.throws(()=>AllyScan.totals([make([1,2,3,''])]));
assert.throws(()=>AllyScan.totals([make([99999,2,3,4])]));
console.log('PASS: allied field, two reserve captures, duplicate and partial overlap, validation and aggregate import');
console.log('PASS: full-screen clipboard image, no automatic recognition, canvas selection, original-resolution crop, reverse drag, reselection and normal text paste');
})().catch(e=>{console.error(e);process.exit(1);});
