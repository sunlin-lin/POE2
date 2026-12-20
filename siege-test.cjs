'use strict';
const assert=require('node:assert/strict'),P=require('./engine.js'),U=require('./troops.js'),fs=require('node:fs'),vm=require('node:vm'),C=require('./ocr-core.js');
const pool=U.slice(0,12).map(unit=>({unit,count:10}));
const enemy=P.autoEnemy([{unit:U[26],count:12},{unit:U[65],count:8}]);
for(let reserved=4;reserved<=7;reserved++){
 const result=P.plan(pool,enemy,[reserved]);
 assert.equal(result.grid[reserved],null);
 assert.equal(result.grid.filter(Boolean).length,7);
 assert.equal(result.reserve.length,5);
 assert.deepEqual(result.blockedSlots,[reserved]);
 assert.equal(new Set(result.grid.filter(Boolean)).size,7);
 assert.ok(Number.isFinite(result.score));
 assert.ok(result.grid.filter(Boolean).every(s=>pool.includes(s)&&s.count===10));
 assert.ok(result.notes.some(n=>n.slot===reserved-4&&n.reasons.includes('保護後方投石機')));
}
assert.equal(P.plan(pool,enemy).grid.filter(Boolean).length,8);
assert.equal(P.plan([pool[0]],enemy,[4]).grid.filter(Boolean).length,1);
assert.throws(()=>P.plan(pool,enemy,[0]));assert.throws(()=>P.plan(pool,enemy,[4,4]));assert.throws(()=>P.plan(pool,enemy,[4,5]));
let stored=null;
function harness(){
 const nodes=new Map(),windowHandlers={},events={};
 function node(){return {value:'4',checked:false,disabled:false,innerHTML:'',textContent:'',hidden:false,handlers:{},addEventListener(k,fn){this.handlers[k]=fn;},scrollIntoView(){}};}
 const document={querySelector(s){if(!nodes.has(s))nodes.set(s,node());return nodes.get(s);},addEventListener(k,fn){events[k]=fn;}};
 const context=vm.createContext({UNITS:U,ScreenshotCore:C,document,window:{addEventListener(k,fn){windowHandlers[k]=fn;}},localStorage:{getItem(){return stored;},setItem(k,v){stored=v;}},HTMLImageElement:class{},console});
 vm.runInContext(fs.readFileSync('app.js','utf8'),context);
 return {context,nodes,windowHandlers};
}
let h=harness();
h.nodes.get('#siege-enabled').checked=true;h.nodes.get('#siege-position').value='6';h.nodes.get('#siege-enabled').handlers.change();
assert.equal(vm.runInContext('state.allySiegeSlot',h.context),6);
h.windowHandlers['enemy-import']({detail:[{slot:0,id:1,count:10}]});
assert.equal(vm.runInContext('state.allySiegeSlot',h.context),6);
h=harness();assert.equal(h.nodes.get('#siege-enabled').checked,true);assert.equal(h.nodes.get('#siege-position').value,'6');
h.nodes.get('#siege-enabled').checked=false;h.nodes.get('#siege-enabled').handlers.change();
assert.equal(vm.runInContext('state.allySiegeSlot',h.context),null);
assert.equal(h.nodes.get('#siege-position').disabled,true);
console.log('PASS: all four rear reservations, seven-team limit, reserve/quantity conservation, guard notes, disable, persistence and enemy-import isolation');
