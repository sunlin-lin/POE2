'use strict';
const assert=require('node:assert/strict'),C=require('./ocr-core.js'),U=require('./troops.js'),fs=require('node:fs'),vm=require('node:vm');
function fixture(width,height,cols,left,top,cw,ch){
 const data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){let k=(y*width+x)*4;data[k]=data[k+1]=data[k+2]=15;data[k+3]=255;}
 for(let r=0;r<2;r++)for(let c=0;c<cols;c++)for(let y=top+r*ch+3;y<top+(r+1)*ch-3;y++)for(let x=left+c*cw+3;x<left+(c+1)*cw-3;x++){let k=(y*width+x)*4;data[k]=215;data[k+1]=165;data[k+2]=75;}
 return {data,width,height};
}
for(const args of [[449,318,3,60,52,100,84],[483,379,4,8,54,100,84]]){
 const detected=C.detect(fixture(...args));assert.ok(detected);assert.equal(detected.columns,args[2]);assert.ok(Math.abs(detected.x-args[3])<8);assert.ok(Math.abs(detected.y-args[4])<8);
}
assert.equal(C.detect({data:new Uint8ClampedArray(100*100*4),width:100,height:100}),null);
assert.deepEqual(C.cells({x:0,y:0,w:300,h:200},3).map(c=>c.slot),[4,5,6,0,1,2]);
assert.equal(C.parseCount(' 19\n',85),19);assert.equal(C.parseCount('14',10),null);assert.equal(C.parseCount('1O',99),null);assert.equal(C.parseCount('0',99),null);assert.equal(C.parseCount('123456',99),null);
const id=U.find(u=>u.name==='鮮血部眾').id;
const grid=C.toGrid([{slot:4,id,count:2},{slot:5,id,count:6},{slot:0,id,count:14}],U);
assert.equal(grid[4].count,2);assert.equal(grid[5].count,6);assert.equal(grid[0].count,14);assert.equal(grid.filter(Boolean).length,3);
assert.throws(()=>C.toGrid([{slot:0,id,count:0}],U));assert.throws(()=>C.toGrid([{slot:0,id,count:2},{slot:0,id,count:3}],U));
const pixels=fixture(72,72,1,0,0,72,36),d=C.descriptor(pixels);
assert.equal(C.distance(d,d),0);assert.equal(C.rank(d,[{id:7,vectors:[d]}])[0].id,7);
// Run real app state handlers in a minimal DOM harness to verify enemy-slot persistence
// and preservation of manual allies, without needing browser/network access.
let persisted=null;
function harness(){
 const nodes=new Map(),events={};
 function element(){return {value:'',innerHTML:'',textContent:'',hidden:false,disabled:false,addEventListener(){},scrollIntoView(){}};}
 const doc={querySelector(s){if(!nodes.has(s))nodes.set(s,element());return nodes.get(s);},addEventListener(k,fn){events[k]=fn;}};
 const handlers={};const context=vm.createContext({document:doc,window:{addEventListener(k,fn){handlers[k]=fn;}},UNITS:U,ScreenshotCore:C,localStorage:{getItem(){return persisted;},setItem(k,v){persisted=v;}},HTMLImageElement:class{},console});
 vm.runInContext(fs.readFileSync('app.js','utf8'),context);
 return {context,handlers,events,nodes};
}
let h=harness();vm.runInContext('state.ally[26]=18',h.context);
h.handlers['enemy-import']({detail:[{slot:4,id,count:2},{slot:5,id,count:6},{slot:0,id,count:14}]});
assert.equal(vm.runInContext('stacks("enemy").length',h.context),3);
assert.equal(vm.runInContext('state.ally[26]',h.context),18);
assert.equal(JSON.parse(persisted).enemySlots[5].count,6);
h.events.change({target:{dataset:{enemyCount:'5'},value:'7'}});
assert.equal(vm.runInContext('enemyGrid[5].count',h.context),7);
assert.equal(vm.runInContext('enemyGrid[4].count',h.context),2);
h=harness();assert.equal(vm.runInContext('stacks("enemy").length',h.context),3);assert.equal(vm.runInContext('enemyGrid[5].count',h.context),7);assert.equal(vm.runInContext('state.ally[26]',h.context),18);
console.log('PASS: synthetic 3/4-column detection, row mapping, OCR count validation, duplicate stacks, imported quantities, ally preservation and reload persistence');
