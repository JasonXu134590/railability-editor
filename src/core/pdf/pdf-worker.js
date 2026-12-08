import {vectorPdf} from './vector-pdf.js';
let scene;
self.onmessage=async({data})=>{
 try{
  // Messages from one sender are ordered; only the final plan starts encoding.
  if(data.begin){scene={...data.begin,ops:[]};return;}
  if(data.ops){
   if(!scene)throw Error('PDF scene unavailable');
   scene.ops.push(...data.ops);return;
  }
  if(data.scene)scene=data.scene;
  if(!scene)throw Error('PDF scene unavailable');
  let warning;
  const blob=await vectorPdf(scene,data.plan,new URL(data.fontBase),progress=>self.postMessage({progress}),value=>{warning=value;});
  self.postMessage({blob,warning});
 }catch(error){self.postMessage({error:error.message,fontError:error.code==='PDF_FONT_LOAD'});}
};
