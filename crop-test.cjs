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
const ctx=vm.createContext({document,window,ScreenshotCore:core,UNITS:[{id:0,name:'測試兵種'}],atob:s=>Buffer.from(s,'base64').toString('binary'),setTimeout,clearTimeout,console,createImageBitmap:async()=>({width:3840,height:2160,close(){}})});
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
console.log('PASS: full-screen clipboard image, no automatic recognition, canvas selection, original-resolution crop, reverse drag, reselection and normal text paste');
})().catch(e=>{console.error(e);process.exit(1);});
