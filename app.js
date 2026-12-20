'use strict';
const $=s=>document.querySelector(s);
const state={enemy:{},ally:{},allySiegeSlot:null};
let enemyGrid=null,result=null;
const KEY='poe2-army-planner-v1';
const SUPPORT={fire:'鄰近近戰火焰支援',lightning:'鄰近近戰閃電支援',endurance:'相鄰友軍耐力',inspired:'同列友軍鼓舞',front:'前方友軍支援',heal:'相鄰友軍治療'};
function features(u){return [u.counter?'對'+u.counter+' ×2':'',u.element?u.element+'攻擊':'',u.shield?'遠程減傷 75%':'',u.immune?'免疫不潔魔法':'',u.physical<1?'物理減傷 '+Math.round((1-u.physical)*100)+'%':'',SUPPORT[u.support]||'',u.vamp?'吸血配置加成':'',u.expires?'戰後死亡':''].filter(Boolean).join(' · ');}
function image(u){return '<img class="portrait" src="'+u.image+'" alt="'+u.name+'" loading="lazy" referrerpolicy="no-referrer">';}
document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement){e.target.removeAttribute('src');e.target.alt='⚔ '+e.target.alt;e.target.style.fontSize='10px';}},true);
function stacks(side){if(side==='enemy'&&enemyGrid)return enemyGrid.filter(Boolean);return Object.entries(state[side]).map(([id,count])=>({unit:UNITS[+id],count}));}
function save(){try{localStorage.setItem(KEY,JSON.stringify({...state,enemySlots:enemyGrid?enemyGrid.map(s=>s?{id:s.unit.id,count:s.count}:null):null}));}catch{$('#status').textContent='瀏覽器無法儲存設定；本次仍可正常使用';}}
function load(){try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(Number.isInteger(s?.allySiegeSlot)&&s.allySiegeSlot>=4&&s.allySiegeSlot<=7)state.allySiegeSlot=s.allySiegeSlot;for(const side of ['enemy','ally']){for(const [id,n] of Object.entries(s?.[side]||{})){if(UNITS[+id]&&String(+id)===id&&Number.isInteger(n)&&n>=1&&n<=99999&&(side!=='enemy'||Object.keys(state.enemy).length<8))state[side][id]=n;}}if(Array.isArray(s?.enemySlots)&&s.enemySlots.length===8){const g=s.enemySlots.map(x=>x&&UNITS[x.id]&&Number.isInteger(x.count)&&x.count>=1&&x.count<=99999?{unit:UNITS[x.id],count:x.count}:null);if(g.some(Boolean))enemyGrid=g;}}catch{/* Ignore corrupt browser storage. */}}
function invalidate(enemyChanged=false){result=null;$('#result').hidden=true;if(enemyChanged)enemyGrid=null;$('#status').textContent='已更新選擇，按「自動佈陣」取得結果';save();}
function catalog(side){
 const q=$('#'+side+'-search').value.trim(),f=$('#'+side+'-faction').value;
 const list=UNITS.filter(u=>(!f||u.faction===f)&&(!q||(u.name+' '+u.tags.join(' ')+' '+features(u)).includes(q)));
 $('#'+side+'-catalog').innerHTML=list.length?list.map(u=>'<button class="troop '+(state[side][u.id]?'chosen':'')+'" data-side="'+side+'" data-unit="'+u.id+'" aria-pressed="'+!!state[side][u.id]+'" title="'+features(u)+'">'+image(u)+'<strong>'+u.name+'</strong><small>'+u.faction+' · '+(u.ranged?'遠程':'近戰')+'</small></button>').join(''):'<div class="empty">找不到符合的兵種</div>';
}
function selected(side){
 if(side==='enemy'&&enemyGrid){
 const list=enemyGrid.map((s,i)=>s?{...s,slot:i}:null).filter(Boolean);
 $('#enemy-total').textContent=list.length+' / 8 隊';
 $('#enemy-selected').innerHTML=list.map(s=>'<div class="selected-row">'+image(s.unit)+'<strong><small>'+(s.slot<4?'前排':'後排')+' '+(s.slot%4+1)+'</small>'+s.unit.name+'</strong><input type="number" min="1" max="99999" step="1" value="'+s.count+'" aria-label="'+s.unit.name+' '+(s.slot<4?'前排':'後排')+(s.slot%4+1)+'數量" data-enemy-count="'+s.slot+'"><button data-remove-slot="'+s.slot+'" aria-label="移除此格敵軍">×</button></div>').join('');return;
 }
 const list=stacks(side);
 $('#'+side+'-total').textContent=list.length+(side==='enemy'?' / 8 隊':' 種 · '+list.reduce((s,r)=>s+r.count,0).toLocaleString()+' 兵');
 $('#'+side+'-selected').innerHTML=list.length?list.map(s=>'<div class="selected-row">'+image(s.unit)+'<strong>'+s.unit.name+'</strong><input type="number" min="1" max="99999" step="1" value="'+s.count+'" aria-label="'+(side==='enemy'?'敵方':'我方')+s.unit.name+'數量" data-count="'+s.unit.id+'" data-side="'+side+'"><button data-remove="'+s.unit.id+'" data-side="'+side+'" aria-label="移除'+s.unit.name+'">×</button></div>').join(''):'<div class="empty">點擊上方圖卡加入兵種</div>';
}
function render(){for(const side of ['enemy','ally']){catalog(side);selected(side);}}
for(const side of ['enemy','ally']){
 $('#'+side+'-faction').innerHTML='<option value="">全部勢力</option>'+['中立','艾茲麥','馬拉克斯','卡魯','桑古爾'].map(x=>'<option>'+x+'</option>').join('');
 $('#'+side+'-search').addEventListener('input',()=>catalog(side));
 $('#'+side+'-faction').addEventListener('change',()=>catalog(side));
}
document.addEventListener('click',e=>{
 const remove=e.target.closest('[data-remove-slot]');if(remove){enemyGrid[+remove.dataset.removeSlot]=null;syncEnemy();invalidate(false);catalog('enemy');selected('enemy');return;}
 const b=e.target.closest('[data-unit],[data-remove]');if(!b)return;
 const side=b.dataset.side,id=b.dataset.unit??b.dataset.remove;
 if(side==='enemy'&&enemyGrid){
 if(state.enemy[id])enemyGrid=enemyGrid.map(s=>s?.unit.id===+id?null:s);
 else{const pos=enemyGrid.findIndex(s=>!s);if(pos<0){$('#status').textContent='敵方最多 8 隊';return;}enemyGrid[pos]={unit:UNITS[+id],count:1};}
 syncEnemy();invalidate(false);catalog(side);selected(side);return;
 }
 if(b.dataset.remove!==undefined||state[side][id])delete state[side][id];
 else{
 if(side==='enemy'&&Object.keys(state.enemy).length>=8){$('#status').textContent='敵方最多 8 隊，請先取消一個兵種';return;}
 state[side][id]=1;
 }
 invalidate(side==='enemy');catalog(side);selected(side);
});
document.addEventListener('change',e=>{
 const el=e.target;
 if(el.dataset.enemyCount!==undefined){const s=enemyGrid[+el.dataset.enemyCount],n=Number(el.value);if(!Number.isInteger(n)||n<1||n>99999){el.value=s.count;$('#status').textContent='數量請填 1–99999 的整數';return;}s.count=n;syncEnemy();invalidate(false);return;}
 if(el.dataset.count===undefined)return;
 const n=Number(el.value),side=el.dataset.side;
 if(!Number.isInteger(n)||n<1||n>99999){el.value=state[side][el.dataset.count];$('#status').textContent='數量請填 1–99999 的整數';return;}
 state[side][el.dataset.count]=n;invalidate(side==='enemy');if(side==='ally')selected(side);
});
function power(grid){return grid.reduce((n,s)=>n+(s?s.unit.power*s.count:0),0).toLocaleString();}
function slot(s,i,enemy=false){
 if(!enemy&&result?.blockedSlots?.includes(i))return '<div class="slot siege-slot"><img class="portrait" src="siege.svg" alt="投石機"><div><strong>投石機</strong><small>固定占位 · 不計兵力</small></div><span class="position">後'+(i%4+1)+'</span></div>';
 if(!s)return '<div class="slot"><span class="position">'+(i<4?'前':'後')+(i%4+1)+'</span><small>空位</small></div>';
 let note=result?.notes.find(n=>n.slot===i);
 let reasons=enemy?'':note?.reasons.join(' · ')||'';
 return '<div class="slot">'+image(s.unit)+'<div><strong>'+s.unit.name+'</strong><small>× '+s.count.toLocaleString()+'</small>'+(enemy?'<select aria-label="'+s.unit.name+'敵方站位" data-position="'+i+'">'+Array.from({length:8},(_,k)=>'<option value="'+k+'" '+(k===i?'selected':'')+'>'+(k<4?'前排 I':'後排 II')+'－'+(k%4+1)+'</option>').join('')+'</select>':'<small>'+reasons+'</small>')+'</div><span class="position">'+(i<4?'前':'後')+(i%4+1)+'</span></div>';
}
function board(){
 $('#result').hidden=false;
 const row=(g,ids,enemy)=>'<div class="grid">'+ids.map(i=>slot(g[i],i,enemy)).join('')+'</div>';
 $('#battle').innerHTML='<div class="board-title"><b>敵方 · 後排 II</b><span>戰力 '+power(enemyGrid)+'</span></div>'+row(enemyGrid,[4,5,6,7],true)+'<div class="board-title">敵方 · 前排 I</div>'+row(enemyGrid,[0,1,2,3],true)+'<div class="battle-divider">交 戰 線</div>'+(result?'<div class="board-title"><b>我方 · 前排 I</b><span>上場戰力 '+power(result.grid)+'</span></div>'+row(result.grid,[0,1,2,3],false)+'<div class="board-title">我方 · 後排 II</div>'+row(result.grid,[4,5,6,7],false):'<div class="empty">敵方站位已更新，請按「自動佈陣」重新計算</div>');
 $('#reserve').innerHTML=result?.reserve.length?'<div class="reserve">本次候補：<br>'+result.reserve.map(s=>'<span>'+image(s.unit)+s.unit.name+' × '+s.count+'</span>').join('')+'</div>':'';
 $('#copy').disabled=!result;
}
$('#battle').addEventListener('change',e=>{
 if(e.target.dataset.position===undefined)return;
 const from=+e.target.dataset.position,to=+e.target.value;
 [enemyGrid[from],enemyGrid[to]]=[enemyGrid[to],enemyGrid[from]];
 result=null;save();selected('enemy');board();$('#status').textContent='敵方站位已調整，請重新佈陣';
});
$('#plan').addEventListener('click',async()=>{
 if(!stacks('enemy').length||!stacks('ally').length){$('#status').textContent='請先選擇敵我雙方兵種';return;}
 const button=$('#plan');button.disabled=true;$('#status').textContent='正在安排陣型…';
 await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
 try{
 if(!enemyGrid)enemyGrid=Planner.autoEnemy(stacks('enemy'));
 result=Planner.plan(stacks('ally'),enemyGrid,state.allySiegeSlot===null?[]:[state.allySiegeSlot]);board();
 $('#status').textContent='已完成 · 上場 '+result.grid.filter(Boolean).length+' 隊'+(result.blockedSlots.length?'，已保留投石機位置':'')+(result.reserve.length?'，候補 '+result.reserve.length+' 種':'');
 $('#result').scrollIntoView({behavior:'smooth',block:'start'});
 }catch(err){$('#status').textContent=err.message;}finally{button.disabled=false;}
});
$('#copy').addEventListener('click',async()=>{
 if(!result)return;
 let text='POE2 推薦陣型\n';
 for(let r=0;r<2;r++)text+=(r?'後排 II':'前排 I')+'：'+result.grid.slice(r*4,r*4+4).map((s,j)=>result.blockedSlots.includes(r*4+j)?'投石機（固定占位）':s?s.unit.name+' × '+s.count:'空位').join(' | ')+'\n';
 try{await navigator.clipboard.writeText(text);$('#status').textContent='陣型已複製';}catch{$('#status').textContent='無法存取剪貼簿，請直接參照下方陣型';}
});
$('#reset').addEventListener('click',()=>{state.enemy={};state.ally={};state.allySiegeSlot=null;syncSiegeControls();enemyGrid=null;invalidate(true);render();$('#status').textContent='已清空';});
$('#demo').addEventListener('click',()=>{
 state.enemy={};state.ally={};
 for(let [name,n] of [['鮮血部眾',12],['幽懼之翼',8],['法里登折磨者',10],['象龜',3]])state.enemy[UNITS.find(u=>u.name===name).id]=n;
 for(let [name,n] of [['皇家騎士',10],['艾茲麥士兵',18],['阿札克長矛鬥士',15],['鐵之大奇術師',12],['邪教射手',10],['阿札克薩滿',5]])state.ally[UNITS.find(u=>u.name===name).id]=n;
 invalidate(true);render();$('#status').textContent='範例已載入，按「自動佈陣」查看結果';
});
function syncEnemy(){state.enemy={};for(const s of enemyGrid||[])if(s)state.enemy[s.unit.id]=(state.enemy[s.unit.id]||0)+s.count;}
window.addEventListener('enemy-import',e=>{
 const grid=ScreenshotCore.toGrid(e.detail,UNITS);
 enemyGrid=grid;syncEnemy();invalidate(false);catalog('enemy');selected('enemy');
 $('#status').textContent='已匯入 '+grid.filter(Boolean).length+' 隊敵軍；我方兵種庫已保留';
});
function syncSiegeControls(){
 $('#siege-enabled').checked=state.allySiegeSlot!==null;
 $('#siege-position').disabled=state.allySiegeSlot===null;
 $('#siege-position').value=String(state.allySiegeSlot??4);
}
$('#siege-enabled').addEventListener('change',()=>{
 state.allySiegeSlot=$('#siege-enabled').checked?Number($('#siege-position').value):null;
 syncSiegeControls();invalidate(false);
});
$('#siege-position').addEventListener('change',()=>{
 const position=Number($('#siege-position').value);
 if($('#siege-enabled').checked&&Number.isInteger(position)&&position>=4&&position<=7){state.allySiegeSlot=position;invalidate(false);}
});
load();if(enemyGrid)syncEnemy();syncSiegeControls();render();

window.addEventListener('ally-import',e=>{
 const entries=Object.entries(e.detail);
 if(!entries.length||entries.some(([id,n])=>!UNITS[+id]||String(+id)!==id||!Number.isInteger(n)||n<1||n>99999))return;
 Object.assign(state.ally,e.detail);
 invalidate(false);catalog('ally');selected('ally');
 $('#status').textContent='已更新我方 '+entries.length+' 種兵力，未掃描的兵種已保留。可按「自動佈陣」。';
});
