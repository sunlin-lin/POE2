/* Pure helpers for screenshot analysis. No network or DOM dependency. */
(function(root){
'use strict';
function runs(values,limit,min=1,gap=0){
 const out=[];let start=-1,last=-1;
 for(let i=0;i<values.length;i++){if(values[i]>=limit){if(start<0)start=i;last=i;}else if(start>=0&&i-last>gap){if(last-start+1>=min)out.push([start,last+1]);start=-1;}}
 if(start>=0&&last-start+1>=min)out.push([start,last+1]);return out;
}
function gold(r,g,b){return r>95&&g>60&&r>g*1.08&&g>b*1.25&&r-b>45;}
function detect(image){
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
 return Array.from({length:columns*2},(_,i)=>({slot:i<columns?i+4:i-columns,x:rect.x+(i%columns)*rect.w/columns,y:rect.y+Math.floor(i/columns)*rect.h/2,w:rect.w/columns,h:rect.h/2}));
}
function descriptor(image){
 const {data,width:w,height:h}=image,vector=[];
 // Spatial RGB + luminance gradients, cropped above the quantity badge.
 for(let y=0;y<12;y++)for(let x=0;x<12;x++){
 const ix=Math.min(w-1,Math.floor((.08+.84*(x+.5)/12)*w)),iy=Math.min(h-1,Math.floor((.04+.69*(y+.5)/12)*h)),k=(iy*w+ix)*4;
 vector.push(data[k]/255,data[k+1]/255,data[k+2]/255);
 }
 const mean=vector.reduce((a,b)=>a+b,0)/vector.length;
 const sd=Math.sqrt(vector.reduce((a,b)=>a+(b-mean)**2,0)/vector.length)||1;
 return vector.map(x=>(x-mean)/sd);
}
function distance(a,b){let sum=0;for(let i=0;i<a.length;i++)sum+=(a[i]-b[i])**2;return sum/a.length;}
function rank(vector,templates){return templates.map(t=>({id:t.id,distance:Math.min(...t.vectors.map(v=>distance(vector,v)))})).sort((a,b)=>a.distance-b.distance).slice(0,5);}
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
const api={runs,gold,detect,cells,descriptor,distance,rank,parseCount,toGrid};
if(typeof module!=='undefined')module.exports=api;else root.ScreenshotCore=api;
})(typeof window==='undefined'?globalThis:window);
