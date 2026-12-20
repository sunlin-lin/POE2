'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),C=require('./ocr-core.js');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('portrait-templates.js','utf8'),ctx);
const refs=ctx.window.PORTRAIT_REFERENCES;
const templates=refs.templates.map(t=>({id:t.id,vectors:[C.fromRgb(Buffer.from(t.rgb,'base64'),24,20)]}));
function image(raw,scale=1,delta=0){
 const width=24*scale,height=20*scale,data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const k=(y*width+x)*4,p=(Math.floor(y/scale)*24+Math.floor(x/scale))*3;for(let c=0;c<3;c++)data[k+c]=Math.min(255,raw[p+c]+delta);data[k+3]=255;}
 return {data,width,height};
}
let perfect=0,bright=0;
for(const ref of refs.templates){
 const raw=Buffer.from(ref.rgb,'base64'),p=image(raw,3);
 const actual=C.matchImage(p,templates);
 const own=C.distance(C.descriptor(p),templates.find(t=>t.id===ref.id).vectors[0]);
 assert.ok(own<1e-10);assert.ok(actual[0].distance<1e-10);perfect++;
 const lit=C.matchImage(image(raw,3,12),templates);
 const ownLit=lit.find(t=>t.id===ref.id);
 if(ownLit&&Math.abs(ownLit.distance-lit[0].distance)<1e-7)bright++;
 // Numbers anywhere inside the lower central badge must not affect portrait identity.
 for(let y=36;y<57;y++)for(let x=12;x<60;x++){const k=(y*p.width+x)*4;p.data[k]=255;p.data[k+1]=255;p.data[k+2]=255;}
 assert.ok(C.distance(C.descriptor(p),templates.find(t=>t.id===ref.id).vectors[0])<1e-10);
}
assert.ok(bright>=refs.templates.length*.95);
console.log('PASS:',perfect,'original-image templates at 3x scale, count-badge masking;',bright,'brightness-shift identity matches');
