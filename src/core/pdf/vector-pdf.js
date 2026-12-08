import {loadGlyphs} from './pdf-font-loader.js';
import {pdfPath,num} from './pdf-path.js';
const enc=new TextEncoder();
const matrix=m=>m.map(num).join(' ')+' cm\n';
const color=(c,stroke=false)=>c?c.slice(0,3).map(num).join(' ')+(stroke?' RG\n':' rg\n'):'';
async function compress(bytes){return new Uint8Array(await new Response(new Blob(Array.isArray(bytes)?bytes:[bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());}
class Writer {
 constructor(){this.objects=[null];}
 reserve(){this.objects.push(null);return this.objects.length-1;}
 set(id,text){this.objects[id]=typeof text==='string'?enc.encode(text):text;return id;}
 add(text){return this.set(this.reserve(),text);}
 async stream(header,content){return this.binaryStream(header+' /Filter /FlateDecode',await compress(typeof content==='string'?enc.encode(content):content));}
 binaryStream(header,data){const head=enc.encode(`<< ${header} /Length ${data.length} >>\nstream\n`),tail=enc.encode('\nendstream');const all=new Uint8Array(head.length+data.length+tail.length);all.set(head);all.set(data,head.length);all.set(tail,head.length+data.length);return this.add(all);}
 finish(root){const parts=['%PDF-1.7\n'],offsets=[0];let size=9;for(let i=1;i<this.objects.length;i++){if(!this.objects[i])throw Error('Missing PDF object');offsets.push(size);const h=`${i} 0 obj\n`,t='\nendobj\n';parts.push(h,this.objects[i],t);size+=h.length+this.objects[i].length+t.length;}
 const xref=size;parts.push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`,...offsets.slice(1).map(o=>`${String(o).padStart(10,'0')} 00000 n \n`),`trailer\n<< /Size ${offsets.length} /Root ${root} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);return new Blob(parts,{type:'application/pdf'});}
}
export async function vectorPdf(scene,plan,fontBase,progress=()=>{},warn=()=>{}){
 const glyph=await loadGlyphs(scene.ops.filter(o=>o.type==='text').map(o=>o.text).join('')+plan.title+'0123456789 /',fontBase);
 if(glyph.missing.length)warn({missingGlyphs:glyph.missing});
 const w=new Writer(),root=w.reserve(),pages=w.reserve(),resources=w.reserve(),forms={},states={},glyphIds=new Map(),stateIds=new Map();
 const state=o=>{const fill=o.alpha*(o.fillAlpha??1)*(o.fill?.[3]??1),stroke=o.type==='text'&&!o.stroke&&o.weight>=600?fill:o.alpha*(o.strokeAlpha??1)*(o.stroke?.[3]??1),key=`${fill}:${stroke}`;if(!stateIds.has(key)){const name='A'+stateIds.size,id=w.add(`<< /Type /ExtGState /ca ${num(fill)} /CA ${num(stroke)} >>`);states[name]=id;stateIds.set(key,name);}return `/${stateIds.get(key)} gs\n`;};
 async function textOps(o){
  const chars=Array.from(o.text),width=chars.reduce((sum,c)=>sum+glyph(c.codePointAt(0))[0],0)*o.size/1000,scale=width>0?(o.length??width)/width:1;let x=o.x-(o.anchor==='middle'?(o.length??width)/2:o.anchor==='end'?(o.length??width):0),out='';
  for(const c of chars){const code=c.codePointAt(0),[advance,ops]=glyph(code),mode=o.stroke?'S':o.weight>=600?'B':'f',key=code+mode;let name=glyphIds.get(key);
   if(!name){name='G'+glyphIds.size;const commands=ops.map(([op,...a])=>`${a.map(num).join(' ')} ${op}`).join('\n');forms[name]=await w.stream('/Type /XObject /Subtype /Form /BBox [-2000 -2000 4000 4000]',commands+'\n'+mode);glyphIds.set(key,name);}
   out+='q\n'+matrix([o.size/1000*scale,0,o.italic?0.2*o.size/1000:0,-o.size/1000,x,o.y]);if(o.stroke)out+=`${num(o.width*1000/o.size)} w\n`;else if(o.weight>=600)out+=color(o.fill,true)+'[] 0 d\n0 J\n0 j\n20 w\n';out+=`/${name} Do\nQ\n`;x+=advance*o.size/1000*scale;
  }return out;
 }
 for(let i=0;i<scene.images.length;i++){const {width,height,pixels,jpeg}=scene.images[i];if(jpeg){forms['I'+i]=w.binaryStream(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`,jpeg);continue;}const rgb=new Uint8Array(width*height*3),alpha=new Uint8Array(width*height);let transparent=false;for(let n=0;n<alpha.length;n++){rgb.set(pixels.subarray(n*4,n*4+3),n*3);alpha[n]=pixels[n*4+3];transparent ||= alpha[n]!==255;}const mask=transparent?await w.stream(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceGray /BitsPerComponent 8`,alpha):null;forms['I'+i]=await w.stream(`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 ${mask?`/SMask ${mask} 0 R`:''}`,rgb);}
 const commands=[];
 for(let i=0;i<scene.ops.length;i++){
  const o=scene.ops[i];let out='q\n';
  // Transform clip coordinates before writing the path. Changing CTM before W
  // makes PDF viewers apply the wrong coordinate system to the pending clip.
  for(const clip of o.clips||[]){for(const c of clip)out+=pdfPath(c.d,c.matrix)+'\n';out+=(clip.some(c=>c.evenodd)?'W* n\n':'W n\n');}
  out+=matrix(o.matrix)+state(o);
  if(o.type==='image')out+='1 0 0 -1 0 1 cm\n/I'+o.id+' Do\n';
  else {out+=color(o.fill)+color(o.stroke,true)+`${num(o.width)} w\n${({round:1,square:2}[o.cap]||0)} J\n${({round:1,bevel:2}[o.join]||0)} j\n${num(o.miter)} M\n[${o.dash.map(num).join(' ')}] ${num(o.dashOffset)} d\n`;
   if(o.type==='text')out+=await textOps(o);
   else out+=pdfPath(o.d)+'\n'+(o.fill&&o.stroke?(o.evenodd?'B*':'B'):o.fill?(o.evenodd?'f*':'f'):o.stroke?'S':'n')+'\n';
  }commands.push(out+'Q\n');if(i%200===0)progress({phase:'map',done:i,total:scene.ops.length});
 }
 // One shared map Form XObject: multipage PDF reuses all geometry and glyphs.
 const map=await w.stream(`/Type /XObject /Subtype /Form /BBox [0 0 ${num(scene.width)} ${num(scene.height)}] /Resources ${resources} 0 R`,commands);forms.Map=map;
 const kids=[],k=72/25.4,pw=plan.w*k,ph=plan.h*k;
 for(let i=0;i<plan.count;i++){
  const x=i%plan.columns*plan.contentW,y=Math.floor(i/plan.columns)*plan.contentH;
  let out='q\n'+matrix([k,0,0,-k,0,ph])+`${num(plan.margin)} ${num(plan.margin+plan.heading)} ${num(plan.contentW)} ${num(plan.contentH)} re W n\n`+matrix([plan.scale,0,0,plan.scale,plan.margin-x,plan.margin+plan.heading-y])+'/Map Do\nQ\n';
  out+='q\n'+matrix([k,0,0,-k,0,ph])+'0.125 0.153 0.208 rg\n';
  if(plan.title)out+=await textOps({text:plan.title,size:4,x:plan.margin,y:plan.margin+4,weight:400,length:Math.min(plan.contentW,Array.from(plan.title,c=>glyph(c.codePointAt(0))[0]).reduce((a,b)=>a+b,0)*.004)});
  out+=await textOps({text:`${i+1} / ${plan.count}`,size:3,x:plan.margin,y:plan.h-plan.margin,weight:400});out+='Q\n';
  const stream=await w.stream('',out);kids.push(w.add(`<< /Type /Page /Parent ${pages} 0 R /MediaBox [0 0 ${num(pw)} ${num(ph)}] /Resources ${resources} 0 R /Contents ${stream} 0 R >>`));progress({phase:'pages',done:i+1,total:plan.count});
 }
 w.set(resources,`<< /XObject << ${Object.entries(forms).map(([n,id])=>`/${n} ${id} 0 R`).join(' ')} >> /ExtGState << ${Object.entries(states).map(([n,id])=>`/${n} ${id} 0 R`).join(' ')} >> >>`);
 w.set(pages,`<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(id=>id+' 0 R').join(' ')}] >>`);w.set(root,`<< /Type /Catalog /Pages ${pages} 0 R >>`);return w.finish(root);
}
