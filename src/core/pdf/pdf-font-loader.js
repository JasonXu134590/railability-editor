import {fontBlocks} from './pdf-font-index.js';
const caches=new Map();
const empty=[0,[]];
const missing=[1000,[['m',80,0],['l',80,800],['l',920,800],['l',920,0],['h'],['m',160,80],['l',840,80],['l',840,720],['l',160,720],['h']]];
const invisible=code=>code===0x200b||code===0x200c||code===0x200d||code===0xfeff||code>=0xfe00&&code<=0xfe0f||code>=0xe0100&&code<=0xe01ef;
async function readBlock(url){
 let reason;
 for(let attempt=0;attempt<2;attempt++){
  try{
   const response=await fetch(url,attempt?{cache:'reload'}:undefined);
   if(!response.ok)throw Error(`HTTP ${response.status}`);
   const bytes=new Uint8Array(await response.arrayBuffer());
   // Hosts may serve gzip bytes directly or decode Content-Encoding for us.
   const stream=new Blob([bytes]).stream();
   const value=await new Response(bytes[0]===31&&bytes[1]===139?stream.pipeThrough(new DecompressionStream('gzip')):stream).json();
   if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid font block');
   return value;
  }catch(error){reason=error.message;}
 }
 const error=Error(`${url.pathname.split('/').pop()}: ${reason}`);error.code='PDF_FONT_LOAD';throw error;
}
export async function loadGlyphs(text,fontBase){
 const base=new URL(fontBase).href;
 let cache=caches.get(base);if(!cache)caches.set(base,cache=new Map());
 const codes=[...new Set(Array.from(text,c=>c.codePointAt(0)))];
 const needed=[...new Set(codes.filter(c=>!invisible(c)).map(c=>c>>8))].filter(b=>fontBlocks.has(b));
 let cursor=0;
 await Promise.all(Array.from({length:Math.min(4,needed.length)},async()=>{
  while(cursor<needed.length){
   const block=needed[cursor++];let pending=cache.get(block);
   if(!pending){
    pending=readBlock(new URL(block.toString(16)+'.json.gz',base));cache.set(block,pending);
    pending.catch(()=>{if(cache.get(block)===pending)cache.delete(block);});
   }
   await pending;
  }
 }));
 const blocks=new Map(await Promise.all(needed.map(async b=>[b,await cache.get(b)])));
 const lookup=code=>invisible(code)?empty:blocks.get(code>>8)?.[code];
 const glyph=code=>lookup(code)||missing;
 glyph.missing=codes.filter(c=>!lookup(c)).map(c=>String.fromCodePoint(c));
 return glyph;
}
