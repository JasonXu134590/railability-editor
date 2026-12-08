// SVG path geometry to PDF cubic operators. Relative, smooth and elliptical commands included.
export const num=n=>{if(!Number.isFinite(n))throw Error('Invalid PDF coordinate');return String(Math.round(n*100000)/100000);};
export function pdfPath(data, transform=null){
 const a=data.match(/[a-z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/gi)||[];let i=0,cmd='',x=0,y=0,sx=0,sy=0,cx=0,cy=0,prev='',out=[];
 const emit=(op,...v)=>{if(transform){const [a,b,c,d,e,f]=transform;for(let i=0;i<v.length;i+=2){const x=v[i],y=v[i+1];v[i]=a*x+c*y+e;v[i+1]=b*x+d*y+f;}}out.push(`${v.map(num).join(' ')} ${op}`);},read=()=>{if(i>=a.length||/^[a-z]$/i.test(a[i]))throw Error('Invalid SVG path');const n=Number(a[i++]);if(!Number.isFinite(n))throw Error('Invalid SVG path');return n;},readFlag=()=>{if(i>=a.length)throw Error('Invalid SVG path');const t=a[i];if(t[0]!=='0'&&t[0]!=='1')throw Error('Invalid SVG path');if(t.length>1)a[i]=t.slice(1);else i++;return Number(t[0]);};
 while(i<a.length){if(/^[a-z]$/i.test(a[i]))cmd=a[i++];if(!cmd)throw Error('Invalid SVG path');const rel=cmd!==cmd.toUpperCase(),kind=cmd.toUpperCase(),ox=x,oy=y;
  const p=()=>[read()+(rel?ox:0),read()+(rel?oy:0)];
  if(kind==='Z'){emit('h');x=sx;y=sy;cmd='';}
  else if(kind==='M'){[x,y]=p();emit('m',x,y);sx=x;sy=y;cmd=rel?'l':'L';}
  else if(kind==='L'){[x,y]=p();emit('l',x,y);}
  else if(kind==='H'){x=read()+(rel?ox:0);emit('l',x,y);}
  else if(kind==='V'){y=read()+(rel?oy:0);emit('l',x,y);}
  else if(kind==='C'||kind==='S'){const first=kind==='C'?p():(prev==='C'||prev==='S'?[2*x-cx,2*y-cy]:[x,y]);const second=p(),end=p();emit('c',...first,...second,...end);[cx,cy]=second;[x,y]=end;}
  else if(kind==='Q'||kind==='T'){const q=kind==='Q'?p():(prev==='Q'||prev==='T'?[2*x-cx,2*y-cy]:[x,y]);const end=p();emit('c',x+2/3*(q[0]-x),y+2/3*(q[1]-y),end[0]+2/3*(q[0]-end[0]),end[1]+2/3*(q[1]-end[1]),...end);[cx,cy]=q;[x,y]=end;}
  else if(kind==='A'){
   let rx=Math.abs(read()),ry=Math.abs(read());const phi=read()*Math.PI/180,large=readFlag(),sweep=readFlag(),end=p(),cos=Math.cos(phi),sin=Math.sin(phi);
   if(!rx||!ry){emit('l',...end);}else if(x!==end[0]||y!==end[1]){
    const xp=cos*(x-end[0])/2+sin*(y-end[1])/2,yp=-sin*(x-end[0])/2+cos*(y-end[1])/2,ratio=xp*xp/(rx*rx)+yp*yp/(ry*ry);if(ratio>1){rx*=Math.sqrt(ratio);ry*=Math.sqrt(ratio);}
    const factor=(large===sweep?-1:1)*Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*yp*yp-ry*ry*xp*xp)/(rx*rx*yp*yp+ry*ry*xp*xp))),uc=factor*rx*yp/ry,vc=-factor*ry*xp/rx,center=[cos*uc-sin*vc+(x+end[0])/2,sin*uc+cos*vc+(y+end[1])/2];
    const angle=Math.atan2((yp-vc)/ry,(xp-uc)/rx);let delta=Math.atan2((-yp-vc)/ry,(-xp-uc)/rx)-angle;if(sweep&&delta<0)delta+=2*Math.PI;if(!sweep&&delta>0)delta-=2*Math.PI;
    const at=t=>[center[0]+rx*Math.cos(t)*cos-ry*Math.sin(t)*sin,center[1]+rx*Math.cos(t)*sin+ry*Math.sin(t)*cos],der=t=>[-rx*Math.sin(t)*cos-ry*Math.cos(t)*sin,-rx*Math.sin(t)*sin+ry*Math.cos(t)*cos],n=Math.ceil(Math.abs(delta)/(Math.PI/4));
    for(let j=0;j<n;j++){const lo=angle+delta*j/n,hi=angle+delta*(j+1)/n,k=4/3*Math.tan((hi-lo)/4),u=at(lo),v=at(hi),du=der(lo),dv=der(hi);emit('c',u[0]+k*du[0],u[1]+k*du[1],v[0]-k*dv[0],v[1]-k*dv[1],...v);}
   }[x,y]=end;
  }else throw Error(`Unsupported SVG path command ${cmd}`);
  prev=kind;
 }
 return out.join('\n');
}
