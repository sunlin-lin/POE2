/* Independent heuristic planner; positions 0..3 front, 4..7 back. */
(function(root){
'use strict';
function multiplier(a,b,element=a.element){
 if(a.unholy&&b.immune)return 0;
 let m=a.counter&&b.tags.includes(a.counter)?2:1;
 if(element){if(b.weak.includes(element))m*=2;if(b.resist.includes(element))m*=.5;}
 else m*=b.physical;
 if(a.ranged&&b.shield)m*=.25;
 return m;
}
const adjacent=(i,j)=>Math.abs(i%4-j%4)+Math.abs(Math.floor(i/4)-Math.floor(j/4))===1;
function target(i,a,enemy){
 let pool=enemy.map((s,k)=>s? k:-1).filter(k=>k>=0);
 if(!pool.length)return -1;
 const row=a.backline?1:0;
 return pool.sort((x,y)=>(Math.floor(x/4)===row?0:6)+Math.abs(x%4-i%4)-(Math.floor(y/4)===row?0:6)-Math.abs(y%4-i%4))[0];
}
function effective(stack,grid,i){
 const u=stack.unit;
 let f=u.vamp?1+.2*(grid.filter(s=>s&&s.unit.vamp).length-1):1;
 if(u.solo&&!grid.some((s,j)=>s&&adjacent(i,j)))f*=2;
 return f;
}
function evaluate(grid,enemy,detail=false,blockedSlots=[]){
 let total=0, notes=[];
 const enemyWeight=enemy.reduce((s,x)=>s+(x?x.unit.power*x.count:0),0)||1;
 grid.forEach((s,i)=>{
 if(!s)return;
 const u=s.unit,k=target(i,u,enemy),t=enemy[k];if(!t)return;
 const v=t.unit,uf=effective(s,grid,i),vf=effective(t,enemy,k);
 let element=u.element,help=[];
 grid.forEach((p,j)=>{
 if(!p||j===i)return;
 const z=p.unit;
 if(adjacent(i,j)&&(z.support==='fire'||z.support==='lightning')&&!u.ranged){
 const el=z.support==='fire'?'火焰':'閃電';
 if(multiplier(u,v,el)>multiplier(u,v,element)){element=el;help.push(z.name+'元素支援');}
 }
 });
 const out=multiplier(u,v,element),incoming=multiplier(v,u);
 const health=u.life*s.count*uf,attack=u.damage*s.count*uf*(u.double?2:1);
 const threat=v.damage*t.count*vf*(v.double?2:1)*incoming;
 const exposure=i<4?1:grid[i-4]?.unit? .2:1;
 let value=Math.sqrt(attack*Math.max(1,health))*Math.sqrt(out)*(.7+.3*v.power*t.count/enemyWeight);
 value/=1+threat*exposure/Math.max(health,1);
 if(i>=4&&!u.ranged)value*=.55;
 if(i<4&&u.ranged)value*=.65;
 if(i>=4&&u.ranged&&grid[i-4])value*=1.18;
 if(u.expires)value*=.8;
 if(i<4&&blockedSlots.includes(i+4))value*=1.12;
 grid.forEach((p,j)=>{
 if(!p||i===j)return;
 const z=p.unit;
 let linked=(z.support==='inspired'&&i%4===j%4)||(z.support==='front'&&j===i+4)||(adjacent(i,j)&&['heal','endurance'].includes(z.support));
 if(linked){value*=1.12;help.push(z.name+'輔助');}
 });
 total+=value;
 if(detail){
 let why=[i<4?'前排承傷':'後排配置'];
 if(i<4&&blockedSlots.includes(i+4))why.push('保護後方投石機');
 if(i>=4&&u.ranged&&grid[i-4])why.push('由前排保護');
 if(out>1)why.push('對'+v.name+'有傷害優勢');
 if(out<1)why.push('對'+v.name+'傷害受限');
 if(u.shield&&v.ranged)why.push('遠程減傷 75%');
 if(v.unholy&&u.immune)why.push('免疫對方不潔魔法');
 if(u.solo&&uf>=2)why.push('保留獨立站位加成');
 if(u.expires)why.push('戰鬥結束後死亡');
 notes.push({slot:i,target:k,multiplier:out,reasons:[...new Set(why.concat(help))]});
 }
 });
 return detail?{score:total,notes}:total;
}
function autoEnemy(stacks,blockedSlots=[]){
 let grid=Array(8).fill(null);
 for(let s of stacks){let preferred=s.unit.ranged?[4,5,6,7,0,1,2,3]:[0,1,2,3,4,5,6,7];let i=preferred.find(i=>!grid[i]&&!blockedSlots.includes(i));if(i!==undefined)grid[i]=s;}
 return grid;
}
function plan(pool,enemy,blockedSlots=[]){
 if(!Array.isArray(blockedSlots)||blockedSlots.some(i=>!Number.isInteger(i)||i<4||i>7)||new Set(blockedSlots).size!==blockedSlots.length||blockedSlots.length>1)throw Error('投石機只能保留一個後排位置');
 if(!pool.length||!enemy.some(Boolean))throw Error('請先選擇雙方兵種');
 if(pool.some(s=>!Number.isInteger(s.count)||s.count<1||s.count>99999))throw Error('數量必須是 1–99999 的整數');
 let ranked=pool.slice().sort((a,b)=>b.unit.power*b.count-a.unit.power*a.count);
 let best=null,bestScore=-Infinity;
 // Multiple deterministic starts, then best-improvement swaps and reserve replacements.
 for(let seed=0;seed<5;seed++){
 let ordered=ranked.slice();if(seed)ordered.sort((a,b)=>((a.unit.id*17+seed*31)%79)-((b.unit.id*17+seed*31)%79));
 let grid=autoEnemy(ordered.slice(0,8-blockedSlots.length),blockedSlots),score=evaluate(grid,enemy,false,blockedSlots);
 for(let pass=0;pass<12;pass++){
 let next=null,nextScore=score;
 for(let i=0;i<8;i++){
 if(blockedSlots.includes(i))continue;
 for(let j=i+1;j<8;j++){
 if(blockedSlots.includes(j))continue;
 let g=grid.slice();[g[i],g[j]]=[g[j],g[i]];let n=evaluate(g,enemy,false,blockedSlots);if(n>nextScore+1e-7){next=g;nextScore=n;}
 }
 for(let s of pool){if(grid.includes(s))continue;let g=grid.slice();g[i]=s;let n=evaluate(g,enemy,false,blockedSlots);if(n>nextScore+1e-7){next=g;nextScore=n;}}
 }
 if(!next)break;grid=next;score=nextScore;
 }
 if(score>bestScore){best=grid;bestScore=score;}
 }
 return {grid:best,blockedSlots:blockedSlots.slice(),...evaluate(best,enemy,true,blockedSlots),reserve:pool.filter(s=>!best.includes(s))};
}
const api={multiplier,adjacent,evaluate,autoEnemy,plan};
if(typeof module!=='undefined')module.exports=api;else root.Planner=api;
})(typeof window==='undefined'?globalThis:window);
