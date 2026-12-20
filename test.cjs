'use strict';
const assert=require('node:assert/strict'), U=require('./troops.js'), P=require('./engine.js');
const find=n=>U.find(u=>u.name===n), stack=(n,count=10)=>({unit:find(n),count});
assert.equal(U.length,77);assert.equal(new Set(U.map(u=>u.name)).size,77);
for(const u of U){assert.ok(u.image.startsWith('https://cdn.poe2db.tw/'));assert.ok(u.power>0&&u.life>0&&u.damage>0);assert.ok(Array.isArray(u.weak));}
assert.equal(P.multiplier(find('皇家騎士'),find('鮮血部眾')),2);
assert.equal(P.multiplier(find('法里登折磨者'),find('皇家騎士')),0);
assert.equal(P.multiplier(find('邪教射手'),find('象龜')),2);
assert.equal(P.multiplier(find('艾茲麥神射手'),find('艾茲麥士兵')),.25);
assert.equal(P.multiplier(find('鐵之大奇術師'),find('石像惡魔')),.5);
assert.equal(P.multiplier(find('法里登穿刺者'),find('翠玉戰士')),.5);
assert.equal(P.adjacent(3,4),false);assert.equal(P.adjacent(0,4),true);
let enemy=P.autoEnemy([stack('鮮血部眾'),stack('幽懼之翼'),stack('法里登折磨者'),stack('象龜',3)]);
assert.equal(enemy.filter(Boolean).length,4);assert.equal(enemy[4].unit.name,'幽懼之翼');
let pool=U.slice(0,16).map(unit=>({unit,count:10}));
let result=P.plan(pool,enemy);
assert.equal(result.grid.length,8);assert.equal(new Set(result.grid.filter(Boolean)).size,8);
assert.equal(result.reserve.length,8);assert.ok(Number.isFinite(result.score));
assert.ok(result.score>=P.evaluate(P.autoEnemy(pool.slice(0,8)),enemy));
for(const s of result.grid.filter(Boolean)){assert.ok(pool.includes(s));assert.equal(s.count,10);}
let small=P.plan([stack('皇家騎士')],enemy);
assert.equal(small.grid.filter(Boolean).length,1);
assert.deepEqual(P.plan(pool,enemy).grid,result.grid);
assert.throws(()=>P.plan([],enemy));
assert.throws(()=>P.plan([stack('皇家騎士',0)],enemy));
assert.throws(()=>P.plan([stack('皇家騎士',1.5)],enemy));
let massive=P.plan(U.map(unit=>({unit,count:99999})),enemy);
assert.ok(Number.isFinite(massive.score));
console.log('PASS: dataset, counters, immunity, elements, shield, adjacency, lineup constraints, reserves, determinism and input validation');
