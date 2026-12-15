/* Générateur de QR code autonome (mode octets, correction M, versions 1 à 15), d'après la norme ISO/IEC 18004.
   Écrit pour l'appli (aucune dépendance). qrMatrix(texte) -> tableau de lignes de booléens ; qrSVG(texte, tailleMm) -> SVG. */
'use strict';
(function(){
const ECC_M=[-1,10,16,26,18,24,16,18,22,22,26,30,22,22,24,24];
const BLK_M=[-1,1,1,1,2,2,4,4,4,5,5,5,8,9,9,10];
function rawModules(v){ let r=(16*v+128)*v+64; if(v>=2){ const n=Math.floor(v/7)+2; r-=(25*n-10)*n-55; if(v>=7) r-=36; } return r; }
function dataCodewords(v){ return Math.floor(rawModules(v)/8)-ECC_M[v]*BLK_M[v]; }
function gmul(x,y){ let z=0; for(let i=7;i>=0;i--){ z=(z<<1)^((z>>>7)*0x11D); z^=((y>>>i)&1)*x; } return z&255; }
function rsDivisor(n){ const r=new Array(n).fill(0); r[n-1]=1; let root=1; for(let i=0;i<n;i++){ for(let j=0;j<n;j++){ r[j]=gmul(r[j],root); if(j+1<n) r[j]^=r[j+1]; } root=gmul(root,2); } return r; }
function rsRemainder(data,div){ const r=div.map(()=>0); for(const b of data){ const f=b^r.shift(); r.push(0); div.forEach((c,i)=>r[i]^=gmul(c,f)); } return r; }
function alignPos(v){ if(v===1) return []; const n=Math.floor(v/7)+2, size=v*4+17; const step=Math.ceil((v*4+4)/(n*2-2))*2; const res=[6]; for(let p=size-7;res.length<n;p-=step) res.splice(1,0,p); return res; }
function qrMatrix(text){
  const bytes=Array.from(new TextEncoder().encode(String(text)));
  let v=1; for(;v<=15;v++){ const cc=v<10?8:16; if(4+cc+bytes.length*8<=dataCodewords(v)*8) break; }
  if(v>15) throw new Error('Texte trop long pour le QR code');
  const cc=v<10?8:16; const bits=[]; const put=(val,n)=>{ for(let i=n-1;i>=0;i--) bits.push((val>>>i)&1); };
  put(4,4); put(bytes.length,cc); bytes.forEach(b=>put(b,8));
  const cap=dataCodewords(v)*8; put(0,Math.min(4,cap-bits.length)); while(bits.length%8) bits.push(0);
  const data=[]; for(let i=0;i<bits.length;i+=8){ let b=0; for(let j=0;j<8;j++) b=(b<<1)|bits[i+j]; data.push(b); }
  for(let p=0xEC;data.length<dataCodewords(v);p^=0xEC^0x11) data.push(p);
  /* blocs + correction d'erreurs, entrelacement */
  const nb=BLK_M[v], el=ECC_M[v], raw=Math.floor(rawModules(v)/8), nShort=nb-raw%nb, shortLen=Math.floor(raw/nb); const div=rsDivisor(el); const blocks=[];
  for(let i=0,k=0;i<nb;i++){ const d=data.slice(k,k+shortLen-el+(i<nShort?0:1)); k+=d.length; const e=rsRemainder(d,div); if(i<nShort) d.push(0); blocks.push(d.concat(e)); }
  const cw=[]; for(let i=0;i<blocks[0].length;i++) for(let j=0;j<nb;j++) if(i!==shortLen-el || j>=nShort) cw.push(blocks[j][i]);
  /* matrice */
  const size=v*4+17; const M=[...Array(size)].map(()=>Array(size).fill(false)), F=[...Array(size)].map(()=>Array(size).fill(false));
  const set=(x,y,d)=>{ M[y][x]=d; F[y][x]=true; };
  for(let i=0;i<size;i++){ set(6,i,i%2===0); set(i,6,i%2===0); }
  [[3,3],[size-4,3],[3,size-4]].forEach(([cx,cy])=>{ for(let dy=-4;dy<=4;dy++) for(let dx=-4;dx<=4;dx++){ const x=cx+dx,y=cy+dy; if(x<0||y<0||x>=size||y>=size) continue; const d=Math.max(Math.abs(dx),Math.abs(dy)); set(x,y,d!==2&&d!==4); } });
  const ap=alignPos(v), na=ap.length;
  for(let i=0;i<na;i++) for(let j=0;j<na;j++){ if((i===0&&j===0)||(i===0&&j===na-1)||(i===na-1&&j===0)) continue; for(let dy=-2;dy<=2;dy++) for(let dx=-2;dx<=2;dx++) set(ap[i]+dx,ap[j]+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1); }
  const drawFormat=mask=>{ const d=(0<<3)|mask; let r=d; for(let i=0;i<10;i++) r=(r<<1)^((r>>>9)*0x537); const b=((d<<10)|r)^0x5412; const g=i=>((b>>>i)&1)===1;
    for(let i=0;i<=5;i++) set(8,i,g(i)); set(8,7,g(6)); set(8,8,g(7)); set(7,8,g(8)); for(let i=9;i<15;i++) set(14-i,8,g(i));
    for(let i=0;i<8;i++) set(size-1-i,8,g(i)); for(let i=8;i<15;i++) set(8,size-15+i,g(i)); set(8,size-8,true); };
  drawFormat(0);
  if(v>=7){ let r=v; for(let i=0;i<12;i++) r=(r<<1)^((r>>>11)*0x1F25); const b=(v<<12)|r; for(let i=0;i<18;i++){ const bit=((b>>>i)&1)===1, a=size-11+i%3, c=Math.floor(i/3); set(a,c,bit); set(c,a,bit); } }
  let i=0; for(let right=size-1;right>=1;right-=2){ if(right===6) right=5; for(let vert=0;vert<size;vert++) for(let j=0;j<2;j++){ const x=right-j, up=((right+1)&2)===0, y=up?size-1-vert:vert; if(!F[y][x] && i<cw.length*8){ M[y][x]=((cw[i>>>3]>>>(7-(i&7)))&1)===1; i++; } } }
  const maskFn=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,(x,y)=>(Math.floor(x/3)+Math.floor(y/2))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
  const apply=m=>{ for(let y=0;y<size;y++) for(let x=0;x<size;x++) if(!F[y][x] && maskFn[m](x,y)) M[y][x]=!M[y][x]; };
  const penalty=()=>{ let p=0; for(let k=0;k<2;k++) for(let a=0;a<size;a++){ let run=1; for(let b=1;b<size;b++){ const c=k?M[b][a]:M[a][b], pr=k?M[b-1][a]:M[a][b-1]; if(c===pr){ run++; if(run===5) p+=3; else if(run>5) p++; } else run=1; } }
    for(let y=0;y<size-1;y++) for(let x=0;x<size-1;x++){ const c=M[y][x]; if(c===M[y][x+1]&&c===M[y+1][x]&&c===M[y+1][x+1]) p+=3; }
    let dark=0; M.forEach(r=>r.forEach(c=>{ if(c) dark++; })); p+=Math.floor(Math.abs(dark*20-size*size*10)/(size*size))*10; return p; };
  let best=0, bp=Infinity;
  for(let m=0;m<8;m++){ apply(m); drawFormat(m); const p=penalty(); if(p<bp){ bp=p; best=m; } apply(m); }
  apply(best); drawFormat(best);
  return M;
}
function qrSVG(text, sizeMm, opts){
  const M=qrMatrix(text), n=M.length, q=(opts&&opts.quiet!=null)?opts.quiet:2; let d='';
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) if(M[y][x]) d+='M'+(x+q)+' '+(y+q)+'h1v1h-1z';
  const w=n+2*q;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+w+'" '+(sizeMm?'width="'+sizeMm+'mm" height="'+sizeMm+'mm"':'')+' shape-rendering="crispEdges"><rect width="'+w+'" height="'+w+'" fill="#fff"/><path d="'+d+'" fill="#000"/></svg>';
}
window.qrMatrix=qrMatrix; window.qrSVG=qrSVG;
})();
