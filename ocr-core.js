/* Pure helpers for screenshot analysis. No network or DOM dependency. */
(function(root){
'use strict';
function runs(values,limit,min=1,gap=0){
 const out=[];let start=-1,last=-1;
 for(let i=0;i<values.length;i++){if(values[i]>=limit){if(start<0)start=i;last=i;}else if(start>=0&&i-last>gap){if(last-start+1>=min)out.push([start,last+1]);start=-1;}}
 if(start>=0&&last-start+1>=min)out.push([start,last+1]);return out;
}
function gold(r,g,b){return r>95&&g>60&&r>g*1.08&&g>b*1.25&&r-b>45;}
function detectLuma(image){
 const {data,width:w,height:h}=image;
 const light=(x,y)=>{const i=(y*w+x)*4;return .2126*data[i]+.7152*data[i+1]+.0722*data[i+2];};
 const quantile=a=>Array.from(a).sort((a,b)=>a-b)[Math.floor(a.length*.9)]||0;
 const horizontal=new Float64Array(h),left=Math.floor(w*.04),right=Math.floor(w*.90),quarter=(right-left)/4;
 for(let y=0;y<h;y++){
 const samples=[];
 for(let q=0;q<4;q++){let sum=0,n=0;for(let x=Math.floor(left+q*quarter);x<left+(q+1)*quarter;x+=2){sum+=light(x,y);n++;}samples.push(sum/Math.max(1,n));}
 samples.sort((a,b)=>b-a);horizontal[y]=(samples[0]+samples[1])/2;
 }
 const threshold=Math.max(23,Math.min(42,quantile(horizontal)*.34));
 let bands=[];
 for(const level of [threshold,40,45,50,60,70]){bands=runs(horizontal,level,Math.max(14,Math.floor(h*.08)),0);if(bands.length>=2)break;}
 let chosen=null,best=0;
 for(let i=0;i<bands.length;i++)for(let j=i+1;j<bands.length;j++){
 const a=bands[i],b=bands[j],ha=a[1]-a[0],hb=b[1]-b[0],pitch=b[0]-a[0];
 if(Math.min(ha,hb)/Math.max(ha,hb)<.5||pitch>Math.max(ha,hb)*1.8||pitch<Math.max(ha,hb)*.75)continue;
 const score=Math.min(ha,hb)*2-Math.abs(ha-hb);if(score>best){best=score;chosen=[a,b];}
 }
 if(!chosen)return null;
 const vertical=new Float64Array(w);
 for(let x=0;x<w;x++)for(const [a,b] of chosen){
 let sum=0,n=0;for(let y=a+3;y<b-3;y+=2){sum+=light(x,y);n++;}
 vertical[x]=Math.max(vertical[x],sum/Math.max(1,n));
 }
 const cut=Math.max(23,Math.min(44,quantile(vertical)*.35));
 let columns=runs(vertical,cut,Math.max(18,w*.07),0).filter(([a,b])=>b-a<w*.40);
 if(columns.length<2||columns.length>4)return null;
 const widths=columns.map(([a,b])=>b-a).sort((a,b)=>a-b),cw=widths[Math.floor(widths.length/2)];
 if(columns.some(([a,b])=>(b-a)<cw*.7||(b-a)>cw*1.3))return null;
 const pitch=chosen[1][0]-chosen[0][0],height=Math.min(pitch-3,Math.round(cw*.87));
 const rows=chosen.map(([a,b])=>[a,Math.min(h,Math.max(b,a+height))]);
 return {x:columns[0][0],y:rows[0][0],w:columns.at(-1)[1]-columns[0][0],h:rows[1][1]-rows[0][0],columns:columns.length,cols:columns,rows};
}
function detect(image){
 const byLuma=detectLuma(image);if(byLuma)return byLuma;
 const {data,width:w,height:h}=image,rows=new Float64Array(h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let k=(y*w+x)*4;if(gold(data[k],data[k+1],data[k+2]))rows[y]++;}
 const bands=runs(rows,Math.max(w*.13,Math.max(...rows)*.32),Math.max(10,h*.035),Math.max(2,Math.round(h*.012)));
 let pair=null;
 for(let i=0;i<bands.length-1;i++){const a=bands[i],b=bands[i+1],ha=a[1]-a[0],hb=b[1]-b[0];if(b[0]-a[1]<Math.max(ha,hb)*.8&&Math.min(ha,hb)/Math.max(ha,hb)>.45){pair=[a,b];break;}}
 if(!pair)return null;
 const y0=Math.max(0,pair[0][0]-2),y1=Math.min(h,pair[1][1]+2),cols=new Float64Array(w);
 for(let y=y0;y<y1;y++)for(let x=0;x<w;x++){let k=(y*w+x)*4;if(gold(data[k],data[k+1],data[k+2]))cols[x]++;}
 const segments=runs(cols,Math.max(6,(y1-y0)*.09),Math.max(8,w*.025),Math.max(1,Math.round(w*.005)));
 if(!segments.length)return null;
 const left=segments[0][0],right=segments.at(-1)[1],step=(y1-y0)/2;
 const count=Math.round((right-left)/(step*1.12));
 const n=segments.length>=2&&segments.length<=4?segments.length:Math.max(2,Math.min(4,count));
 return {x:Math.max(0,left-2),y:y0,w:Math.min(w-left+2,right-left+4),h:y1-y0,columns:n};
}
function cells(rect,columns){
 if(rect.cols?.length===columns&&rect.rows?.length===2){
 return rect.rows.flatMap(([y0,y1],r)=>rect.cols.map(([x0,x1],c)=>({slot:r===0?c+4:c,x:x0,y:y0,w:x1-x0,h:y1-y0})));
 }
 return Array.from({length:columns*2},(_,i)=>({slot:i<columns?i+4:i-columns,x:rect.x+(i%columns)*rect.w/columns,y:rect.y+Math.floor(i/columns)*rect.h/2,w:rect.w/columns,h:rect.h/2}));
}
function descriptor(image,box={x:0,y:0,w:1,h:1}){
 const {data,width:w,height:h}=image,channels=[[],[],[]];
 // Whole portrait coordinates: ignore outer frame and the lower central count badge.
 for(let y=1;y<19;y++)for(let x=1;x<23;x++){
 if(y>=12&&x>=4&&x<=19)continue;
 const ix=Math.max(0,Math.min(w-1,Math.floor((box.x+(x+.5)/24*box.w)*w)));
 const iy=Math.max(0,Math.min(h-1,Math.floor((box.y+(y+.5)/20*box.h)*h)));
 const k=(iy*w+ix)*4;
 for(let c=0;c<3;c++)channels[c].push(data[k+c]);
 }
 return channels.flatMap(values=>{
 const mean=values.reduce((a,b)=>a+b,0)/values.length;
 const norm=Math.sqrt(values.reduce((s,v)=>s+(v-mean)**2,0)/values.length)||1;
 return values.map(v=>(v-mean)/norm);
 });
}
function distance(a,b){
 if(a.length!==b.length||!a.length)return Infinity;
 let d=0;for(let i=0;i<a.length;i++)d+=(a[i]-b[i])**2;
 return d/(2*a.length);
}
function rank(vector,templates){return templates.map(t=>({id:t.id,distance:Math.min(...t.vectors.map(v=>distance(vector,v)))})).sort((a,b)=>a.distance-b.distance).slice(0,5);}
function matchImage(image,templates){
 const boxes=[{x:0,y:0,w:1,h:1}];
 for(const inset of [.025,.05])boxes.push({x:inset,y:inset,w:1-2*inset,h:1-2*inset});
 for(const x of [-.02,.02])for(const y of [-.02,.02])boxes.push({x,y,w:1,h:1});
 const vectors=boxes.map(box=>descriptor(image,box));
 return templates.map(t=>({id:t.id,distance:Math.min(...vectors.flatMap(v=>t.vectors.map(ref=>distance(v,ref))))})).sort((a,b)=>a.distance-b.distance).slice(0,5);
}
function fromRgb(raw,width=24,height=20){
 if(raw.length!==width*height*3)throw Error('頭像特徵資料尺寸錯誤');
 const data=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<raw.length/3;i++){data[i*4]=raw[i*3];data[i*4+1]=raw[i*3+1];data[i*4+2]=raw[i*3+2];data[i*4+3]=255;}
 return descriptor({data,width,height});
}
function parseCount(text,confidence=0){
 const raw=String(text).trim();
 if(!/^\d{1,5}$/.test(raw)||confidence<45)return null;
 const n=Number(raw);return n>=1&&n<=99999?n:null;
}
function toGrid(rows,units){
 const grid=Array(8).fill(null);
 for(const r of rows){
 if(r.id===''||r.id===null||r.empty)continue;
 const u=units.find(u=>u.id===Number(r.id)),n=Number(r.count),slot=Number(r.slot);
 if(!u||!Number.isInteger(n)||n<1||n>99999||!Number.isInteger(slot)||slot<0||slot>7||grid[slot])throw Error('請確認每格兵種、數量及站位');
 grid[slot]={unit:u,count:n};
 }
 if(!grid.some(Boolean))throw Error('請至少確認一隊敵軍');return grid;
}
const api={runs,gold,detect,cells,descriptor,distance,rank,matchImage,fromRgb,parseCount,toGrid};
if(typeof module!=='undefined')module.exports=api;else root.ScreenshotCore=api;
})(typeof window==='undefined'?globalThis:window);
