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
 return {grid,overlap,totals};
})();
if(typeof module!=='undefined')module.exports=AllyScan;
