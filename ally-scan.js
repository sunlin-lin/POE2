/* A page is one rectangular selection, in screen order. */
const AllyScan=(()=>{
 function grid(w,h,cols,lines){
  const dx=w/cols,dy=h/lines;
  return Array.from({length:cols*lines},(_,i)=>({
   x:i%cols*dx,y:Math.floor(i/cols)*dy,w:dx,h:dy,slot:i
  }));
 }
 function overlap(prev,page){
  if(!prev||prev.cols!==page.cols)return 0;
  const cols=page.cols;
  for(let n=Math.min(prev.lines,page.lines);n>0;n--){
   const tail=prev.rows.slice(-n*cols);
   if(tail.some(r=>r.id!==''&&r.count)&&tail.every((r,i)=>{
    const b=page.rows[i];
    return r.id!=='__unknown'&&r.id===b.id&&(r.id===''||r.count&&+r.count===+b.count);
   }))return n;
  }
  return 0;
 }
 function totals(pages){
  const result={};
  for(const page of pages)for(const r of page.rows.slice(page.skip*page.cols)){
   if(r.id==='')continue;
   const n=Number(r.count);
   if(!/^\d+$/.test(r.id)||!Number.isInteger(n)||n<1)throw Error('請補齊兵種與數量，或將不需要的格子設為空位。');
   result[r.id]=(result[r.id]||0)+n;
   if(result[r.id]>99999)throw Error('單一兵種合計不可超過 99999。');
  }
  return result;
 }
 // Estimate the number of cards from dark gutters and the portrait aspect ratio.
 function layout({width:w,height:h,data}){
  const x=new Float32Array(w),y=new Float32Array(h);
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
   if(data[k]+data[k+1]+data[k+2]<98){x[i]++;y[j]++;}
  }
  function evidence(profile,length,n){
   const pitch=profile.length/n;
   let score=0;
   for(let i=1;i<n;i++){
    let peak=0;
    for(let j=Math.floor((i-.075)*pitch);j<=(i+.075)*pitch;j++)
     peak=Math.max(peak,(profile[j-1]+profile[j]+profile[j+1])/(3*length));
    score+=peak>.62?peak-.58:-.85;
   }
   return score;
  }
  let best=null;
  for(let cols=1;cols<=8&&w/cols>=28;cols++)for(let lines=1;lines<=12&&h/lines>=24;lines++){
   const error=Math.abs(Math.log(w*lines/(h*cols*1.155)));
   if(error>.23)continue;
   const score=evidence(x,h,cols)+evidence(y,w,lines)-error*3;
   if(score>=-.62&&(!best||score>best.score))best={cols,lines,score};
  }
  return best;
 }
 function inventory(pages){
  const groups=new Map();let missing=0,skipped=0;
  for(const page of pages){
   skipped+=page.rows.slice(0,page.skip*page.cols).filter(r=>r.id!=='').length;
   for(const r of page.rows.slice(page.skip*page.cols)){
    if(r.id==='')continue;
    if(!/^\d+$/.test(r.id)){missing++;continue;}
    const group=groups.get(r.id)||{id:r.id,field:0,reserve:0,unknown:0};
    groups.set(r.id,group);
    if(!Number.isInteger(+r.count)||+r.count<1||+r.count>99999){group.unknown++;missing++;}
    else group[page.area]+=+r.count;
   }
  }
  const entries=Array.from(groups.values()).map(g=>({...g,total:g.field+g.reserve})).sort((a,b)=>b.total-a.total);
  return {entries,missing,skipped,count:entries.reduce((s,g)=>s+g.total,0)};
 }
 return {grid,overlap,totals,layout,inventory};
})();
if(typeof module!=='undefined')module.exports=AllyScan;
