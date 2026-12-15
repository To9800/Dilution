/* Nouveautés : étiquettes avec QR code, erreur de masse (ppm), consommation de phases mobiles */
'use strict';
(function(){
/* ======================= Étiquettes imprimables ======================= */
const LPRESETS=[
  {id:'micro', n:'Microtube / cryotube (25 × 12 mm)', w:25, h:12},
  {id:'vial', n:'Vial 2 mL (30 × 15 mm)', w:30, h:15},
  {id:'a4_65', n:'Planche A4 38,1 × 21,2 mm (5 × 13)', w:38.1, h:21.2, cols:5, top:10.7, left:4.7, gx:2.5, gy:0},
  {id:'a4_21', n:'Planche A4 63,5 × 38,1 mm (3 × 7)', w:63.5, h:38.1, cols:3, top:15.1, left:7.2, gx:2.5, gy:0},
  {id:'custom', n:'Personnalisé', w:40, h:20}
];
let L=Object.assign({src:'inv', preset:'micro', w:25, h:12, cols:0, top:10, left:10, gx:2, gy:2, qr:true, copies:1, skip:0, free:'', box:'', plan:'', sel:[]}, load('labels',{}));
const saveL=()=>store('labels',L);
function labelsFromSource(){
  const out=[];
  if(L.src==='inv'){ inventory.filter(it=>L.sel.includes(it.id)).forEach(it=>{ const c=it.conc_ug!=null?fmt(fromUg(it.conc_ug,it.unit,it.mw))+' '+it.unit:''; out.push({t:it.name, l:[c+(it.solvent?' · '+it.solvent:''), 'Prép. '+frDate(it.datePrep)+(it.operator?' · '+it.operator:''), it.expiry?'Pér. '+frDate(it.expiry):''].filter(Boolean), q:it.name+'\n'+c+' '+(it.solvent||'')+'\nPrép. '+frDate(it.datePrep)+' Pér. '+frDate(it.expiry)+'\nID '+it.id}); }); }
  if(L.src==='samples' && window.Storage2){ const S=Storage2.S(); S.samples.filter(s=>s.status!=='retiré' && (L.box==='__fav'? s.fav : s.boxId===L.box)).sort((a,b)=>a.row-b.row||a.col-b.col).forEach(s=>{ const b=S.boxes.find(x=>x.id===s.boxId); out.push({t:s.name, l:[[s.project,s.matrix].filter(Boolean).join(' · '), frDate(s.date)+(s.volume?' · '+s.volume:''), b?b.name+' '+rowLetter(s.row)+(s.col+1):''].filter(Boolean), q:s.name+'\n'+[s.project,s.matrix,s.volume].filter(Boolean).join(' | ')+'\n'+frDate(s.date)+'\n'+Storage2.pathOf(s)+'\nID '+s.id}); }); }
  if(L.src==='plate' && window.Plate){ const r=Plate.P().runs.find(x=>x.id===L.plan); if(r&&r.phys) r.phys.forEach((ph,i)=>out.push({t:ph.name, l:[Plate.posLabel(r,i)+' · '+r.name, frDate(r.date)], q:ph.name+'\n'+r.name+' '+Plate.posLabel(r,i)})); }
  if(L.src==='free') String(L.free).split('\n').map(x=>x.trim()).filter(Boolean).forEach(line=>{ const p=line.split('|').map(x=>x.trim()); out.push({t:p[0], l:p.slice(1), q:p.join('\n')}); });
  const res=[]; out.forEach(o=>{ for(let k=0;k<Math.max(1,+L.copies||1);k++) res.push(o); }); return res;
}
function geo(){ const p=LPRESETS.find(x=>x.id===L.preset)||LPRESETS[0]; const g= L.preset==='custom'? {w:+num(L.w)||40, h:+num(L.h)||20, cols:+L.cols||0, top:+num(L.top)||10, left:+num(L.left)||10, gx:+num(L.gx)||0, gy:+num(L.gy)||0} : {w:p.w, h:p.h, cols:p.cols||0, top:p.top??10, left:p.left??10, gx:p.gx??2, gy:p.gy??2};
  if(!g.cols) g.cols=Math.max(1,Math.floor((210-2*g.left+g.gx)/(g.w+g.gx))); return g; }
function labelHTML(o,g){
  const qs=L.qr? Math.min(g.h-2, g.w*0.45) : 0; const fs=Math.max(5,Math.min(9,g.h/3.2));
  return '<div class="lbl" style="width:'+g.w+'mm;height:'+g.h+'mm">'+(L.qr&&o.q?qrSVG(o.q,qs.toFixed(1),{quiet:1}):'')+'<div style="font-size:'+fs+'pt;min-width:0;overflow:hidden"><b>'+esc(o.t)+'</b>'+o.l.map(x=>'<br>'+esc(x)).join('')+'</div></div>';
}
function sheetHTML(list,g){ const cells=Array(Math.max(0,+L.skip||0)).fill(null).concat(list);
  return '<style>@page{size:A4;margin:0}</style><div class="labels" style="padding:'+g.top+'mm 0 0 '+g.left+'mm;grid-template-columns:repeat('+g.cols+','+g.w+'mm);column-gap:'+g.gx+'mm;row-gap:'+g.gy+'mm">'+cells.map(o=>o?labelHTML(o,g):'<div style="width:'+g.w+'mm;height:'+g.h+'mm"></div>').join('')+'</div>'; }
function renderLabels(el){ el.innerHTML='<div id="lb-main"></div>'; drawLabels(); }
function drawLabels(){
  const el=$('lb-main'); if(!el) return; const g=geo(); let list=[]; let err=''; try{ list=labelsFromSource(); }catch(e){ err=e.message; }
  let src='';
  if(L.src==='inv') src='<div class="tablewrap" style="max-height:260px;overflow-y:auto">'+(inventory.length? inventory.slice().sort((a,b)=>(a.name||'').localeCompare(b.name||'','fr')).map(it=>'<label class="flex" style="padding:4px 0"><input type="checkbox" data-iv="'+it.id+'"'+(L.sel.includes(it.id)?' checked':'')+'> '+esc(it.name)+' <span class="muted">'+(it.conc_ug!=null?fmt(fromUg(it.conc_ug,it.unit,it.mw))+' '+esc(it.unit):'')+' · '+frDate(it.datePrep)+'</span></label>').join('') : '<div class="empty">Inventaire vide.</div>')+'</div><div class="actions" style="margin-top:4px"><button class="b s" id="lb-all">Tout cocher</button><button class="b s" id="lb-none">Tout décocher</button></div>';
  if(L.src==='samples'){ const S=window.Storage2?Storage2.S():{boxes:[]}; src='<label class="f"><span>Boîte</span><select id="lb-box"><option value="">— choisir —</option><option value="__fav"'+(L.box==='__fav'?' selected':'')+'>⭐ Échantillons favoris</option>'+S.boxes.map(b=>'<option value="'+b.id+'"'+(L.box===b.id?' selected':'')+'>'+esc(b.name)+'</option>').join('')+'</select></label>'; }
  if(L.src==='plate'){ const R=window.Plate?Plate.P().runs:[]; src='<label class="f"><span>Plan de plaque</span><select id="lb-plan"><option value="">— choisir —</option>'+R.map(r=>'<option value="'+r.id+'"'+(L.plan===r.id?' selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></label>'; }
  if(L.src==='free') src='<label class="f"><span>Une étiquette par ligne ; « | » pour aller à la ligne</span><textarea id="lb-free" rows="6" placeholder="Mix EI 1 µg/mL | MeOH/H2O 50:50 | 15/12/2026">'+esc(L.free)+'</textarea></label>';
  el.innerHTML='<div class="grid"><div class="card"><h2>🏷️ Étiquettes</h2>'+
    '<div class="seg">'+[['inv','Inventaire'],['samples','Échantillons'],['plate','Plaque'],['free','Texte libre']].map(([k,l])=>'<label><input type="radio" name="lb-src" value="'+k+'"'+(L.src===k?' checked':'')+'>'+l+'</label>').join('')+'</div>'+src+
    '<h3>Format</h3><div class="row"><label class="f"><span>Modèle</span><select id="lb-preset">'+LPRESETS.map(p=>'<option value="'+p.id+'"'+(L.preset===p.id?' selected':'')+'>'+esc(p.n)+'</option>').join('')+'</select></label></div>'+
    (L.preset==='custom'?'<div class="row">'+[['w','Largeur (mm)'],['h','Hauteur (mm)'],['cols','Colonnes (0 = auto)'],['top','Marge haut (mm)'],['left','Marge gauche (mm)'],['gx','Espace horiz. (mm)'],['gy','Espace vert. (mm)']].map(([k,l])=>'<label class="f sm" style="flex:0 0 100px"><span>'+l+'</span><input data-g="'+k+'" inputmode="decimal" value="'+esc(L[k])+'"></label>').join('')+'</div>':'')+
    '<div class="row"><label class="f sm" style="flex:0 0 110px"><span>Copies chacune</span><input id="lb-copies" inputmode="numeric" value="'+esc(L.copies)+'"></label><label class="f sm" style="flex:0 0 150px"><span>Sauter (planche entamée)</span><input id="lb-skip" inputmode="numeric" value="'+esc(L.skip)+'"></label><label class="flex" style="align-items:center;margin-top:16px"><input type="checkbox" id="lb-qr"'+(L.qr?' checked':'')+' style="margin:0"> QR code</label></div>'+
    '<div class="muted">Le QR code contient le nom, les informations principales et l\'identifiant : lisible par l\'appareil photo de n\'importe quel téléphone. Imprime d\'abord sur papier pour vérifier l\'alignement avec tes planches.</div>'+
    '<div class="actions"><button class="b p" id="lb-print"'+(list.length?'':' disabled')+'>🖨 Imprimer '+list.length+' étiquette(s)</button></div></div>'+
    '<div class="card"><h2>Aperçu</h2>'+(err?msg('bad',esc(err)):'')+(list.length?'<div class="muted">'+g.cols+' colonne(s) · '+fmt(g.w)+' × '+fmt(g.h)+' mm</div><div style="background:#fff;color:#000;padding:8px;border-radius:8px;overflow:auto;margin-top:8px"><div class="labels-prev" style="display:flex;flex-wrap:wrap;gap:6px">'+list.slice(0,12).map(o=>labelHTML(o,g)).join('')+'</div>'+(list.length>12?'<div style="color:#555;font-size:12px;margin-top:6px">… et '+(list.length-12)+' autre(s)</div>':'')+'</div>':'<div class="empty">Choisis ce qu\'il faut étiqueter.</div>')+'</div></div>';
  el.querySelectorAll('input[name=lb-src]').forEach(r=>r.onchange=()=>{ L.src=r.value; saveL(); drawLabels(); });
  el.querySelectorAll('[data-iv]').forEach(c=>c.onchange=()=>{ const id=c.dataset.iv; L.sel=c.checked? [...new Set([...L.sel,id])] : L.sel.filter(x=>x!==id); saveL(); drawLabels(); });
  const a=$('lb-all'); if(a){ a.onclick=()=>{ L.sel=inventory.map(x=>x.id); saveL(); drawLabels(); }; $('lb-none').onclick=()=>{ L.sel=[]; saveL(); drawLabels(); }; }
  const bx=$('lb-box'); if(bx) bx.onchange=()=>{ L.box=bx.value; saveL(); drawLabels(); };
  const pl=$('lb-plan'); if(pl) pl.onchange=()=>{ L.plan=pl.value; saveL(); drawLabels(); };
  const fr=$('lb-free'); if(fr) fr.onchange=()=>{ L.free=fr.value; saveL(); drawLabels(); };
  $('lb-preset').onchange=e=>{ L.preset=e.target.value; saveL(); drawLabels(); };
  el.querySelectorAll('[data-g]').forEach(i=>i.onchange=()=>{ L[i.dataset.g]=i.value; saveL(); drawLabels(); });
  $('lb-copies').onchange=e=>{ L.copies=Math.max(1,Math.round(num(e.target.value))||1); saveL(); drawLabels(); };
  $('lb-skip').onchange=e=>{ L.skip=Math.max(0,Math.round(num(e.target.value))||0); saveL(); drawLabels(); };
  $('lb-qr').onchange=e=>{ L.qr=e.target.checked; saveL(); drawLabels(); };
  $('lb-print').onclick=()=>{ if(list.length) printHTML(sheetHTML(list,geo())); };
}
registerTool({id:'etiquettes', name:'Étiquettes & QR codes', fam:'stock', icon:'🏷️', desc:'Tubes, vials, planches A4', kw:'etiquette etiquettes qr code imprimer tube vial cryotube planche avery',
  render:renderLabels, onShow:()=>drawLabels(),
  help:'<p>Imprime des étiquettes pour les solutions de l\'inventaire, les échantillons d\'une boîte (ou les favoris), les positions d\'un plan de plaque, ou une liste libre.</p><p>Formats : microtube, vial, planches A4 (38,1 × 21,2 mm et 63,5 × 38,1 mm) ou personnalisé (dimensions, marges, espacements). « Sauter » permet de réutiliser une planche déjà entamée. Le <b>QR code</b> (généré dans l\'appli, hors ligne) contient le nom, les infos principales et l\'identifiant.</p>'});

/* ======================= Erreur de masse (ppm) ======================= */
let Mz=Object.assign({theo:'', meas:'', tol:'5', formula:'', ad:'[M+H]+', batch:''}, load('masserr',{}));
function renderMz(el){
  el.innerHTML='<div class="grid"><div class="card"><h2>📐 Erreur de masse</h2>'+
    '<div class="row"><label class="f"><span>Formule (optionnel)</span><input id="mz-f" value="'+esc(Mz.formula)+'" placeholder="ex. C9H11NO2" list="mz-lib"></label><label class="f"><span>Adduit</span><select id="mz-ad">'+REF.adducts.map(a=>'<option'+(a.n===Mz.ad?' selected':'')+'>'+esc(a.n)+'</option>').join('')+'</select></label></div><datalist id="mz-lib">'+library.map(x=>'<option value="'+esc(x.formula)+'">'+esc(x.name)+'</option>').join('')+'</datalist>'+
    '<div class="row"><label class="f"><span>m/z théorique</span><input id="mz-t" inputmode="decimal" value="'+esc(Mz.theo)+'"></label><label class="f"><span>m/z mesuré</span><input id="mz-m" inputmode="decimal" value="'+esc(Mz.meas)+'"></label><label class="f sm" style="flex:0 0 100px"><span>Tolérance (ppm)</span><input id="mz-tol" inputmode="decimal" value="'+esc(Mz.tol)+'"></label></div>'+
    '<div id="mz-res"></div></div>'+
    '<div class="card"><h2>Série de masses</h2><div class="muted">Une ligne par ion : « théorique ; mesuré » (copier-coller depuis Excel possible).</div><textarea id="mz-b" rows="7" style="margin-top:6px" placeholder="166,0863 ; 166,0859">'+esc(Mz.batch)+'</textarea><div id="mz-bres"></div></div></div>';
  const calc=()=>{
    const f=$('mz-f').value.trim(); if(f){ const fi=formulaInfo(f); const ad=REF.adducts.find(a=>a.n===$('mz-ad').value); if(fi&&ad) $('mz-t').value=adductMz(fi.mono,ad).toFixed(5); }
    Mz={theo:$('mz-t').value, meas:$('mz-m').value, tol:$('mz-tol').value, formula:f, ad:$('mz-ad').value, batch:$('mz-b').value}; store('masserr',Mz);
    const t=num(Mz.theo), m=num(Mz.meas), tol=num(Mz.tol);
    let h='';
    if(t>0 && tol>0) h+='<dl class="kv"><dt>Fenêtre ±'+fmt(tol)+' ppm</dt><dd>'+(t*(1-tol*1e-6)).toFixed(5)+' – '+(t*(1+tol*1e-6)).toFixed(5)+' <span class="muted">(± '+fmt(t*tol*1e-6*1000,3)+' mDa)</span></dd></dl>';
    if(t>0 && m>0){ const ppm=(m-t)/t*1e6; h='<div class="big" style="color:'+(Math.abs(ppm)<=tol?'var(--ok)':'var(--bad)')+'">'+(ppm>=0?'+':'')+fmt(ppm,3)+' ppm</div><div class="muted">'+(m-t>=0?'+':'')+fmt((m-t)*1000,4)+' mDa · '+(Math.abs(ppm)<=tol?'dans':'hors de')+' la tolérance de ±'+fmt(tol)+' ppm</div>'+h; }
    $('mz-res').innerHTML=h||msg('info','Saisis un m/z théorique (ou une formule) et un m/z mesuré.');
    const rows=parsePasted(Mz.batch).map(r=>[num(r[0]),num(r[1])]).filter(([a,b])=>a>0&&b>0);
    $('mz-bres').innerHTML=rows.length? '<table><thead><tr><th class="n">Théorique</th><th class="n">Mesuré</th><th class="n">Δ ppm</th><th class="n">Δ mDa</th></tr></thead><tbody>'+rows.map(([a,b])=>{ const p=(b-a)/a*1e6; return '<tr><td class="n">'+a.toFixed(4)+'</td><td class="n">'+b.toFixed(4)+'</td><td class="n" style="color:'+(Math.abs(p)<=tol?'var(--ok)':'var(--bad)')+'"><b>'+(p>=0?'+':'')+fmt(p,3)+'</b></td><td class="n">'+fmt((b-a)*1000,3)+'</td></tr>'; }).join('')+'</tbody></table><div class="muted">Moyenne : '+fmt(rows.reduce((s,[a,b])=>s+(b-a)/a*1e6,0)/rows.length,3)+' ppm</div>' : '';
  };
  ['mz-f','mz-t','mz-m','mz-tol','mz-b'].forEach(id=>$(id).addEventListener('input',e=>{ if(id==='mz-t') $('mz-f').value=''; calc(); }));
  $('mz-ad').onchange=calc; calc();
}
registerTool({id:'masse', name:'Erreur de masse (ppm)', fam:'ref', icon:'📐', desc:'Δ ppm, fenêtre d\'extraction', kw:'erreur masse ppm mda precision exacte fenetre extraction xic tolerance', render:renderMz,
  help:'<p>Erreur de masse entre m/z mesuré et théorique, en ppm et en mDa, et fenêtre d\'extraction (XIC) pour une tolérance donnée. Le m/z théorique peut être calculé depuis une formule et un adduit. Mode « série » pour vérifier une calibration (liste copiée depuis Excel).</p>'});

/* ======================= Consommation de phases mobiles ======================= */
let Ph=Object.assign({flow:'0.4', run:'15', grad:'0 ; 5\n1 ; 5\n10 ; 95\n12 ; 95\n12,1 ; 5\n15 ; 5', n:'50', purge:'20', margin:'20', plan:''}, load('phases',{}));
function integrate(grad, run){
  const pts=parsePasted(grad).map(r=>[num(r[0]),num(r[1])]).filter(([t,b])=>t>=0&&b>=0&&b<=100).sort((a,b)=>a[0]-b[0]);
  if(!pts.length || !(run>0)) return null;
  if(pts[0][0]>0) pts.unshift([0,pts[0][1]]);
  if(pts[pts.length-1][0]<run) pts.push([run,pts[pts.length-1][1]]);
  let area=0; for(let i=0;i<pts.length-1;i++){ const [t1,b1]=pts[i], [t2,b2]=pts[i+1]; if(t1>=run) break; const te=Math.min(t2,run); const be=t2>run? b1+(b2-b1)*(run-t1)/(t2-t1) : b2; area+=(te-t1)*(b1+be)/2; }
  return {pts, meanB:area/run};
}
function renderPh(el){
  const plans=window.Plate? Plate.P().runs.filter(r=>!r.archived) : [];
  el.innerHTML='<div class="grid"><div class="card"><h2>🧴 Phases mobiles pour une séquence</h2>'+
    (plans.length?'<div class="row"><label class="f"><span>Reprendre une séquence (assistant de pipetage)</span><select id="ph-plan"><option value="">— saisie manuelle —</option>'+plans.map(r=>'<option value="'+r.id+'"'+(Ph.plan===r.id?' selected':'')+'>'+esc(r.name)+' ('+(r.items||[]).length+' inj.)</option>').join('')+'</select></label></div>':'')+
    '<div class="row"><label class="f"><span>Débit (mL/min)</span><input data-p="flow" inputmode="decimal" value="'+esc(Ph.flow)+'"></label><label class="f"><span>Durée d\'une injection (min)</span><input data-p="run" inputmode="decimal" value="'+esc(Ph.run)+'"></label><label class="f"><span>Nb d\'injections</span><input data-p="n" inputmode="numeric" value="'+esc(Ph.n)+'"></label></div>'+
    '<label class="f"><span>Gradient : « temps (min) ; %B », une ligne par point</span><textarea data-p="grad" rows="7">'+esc(Ph.grad)+'</textarea></label>'+
    '<div class="row" style="margin-top:10px"><label class="f"><span>Purge / équilibrage initial (mL par voie)</span><input data-p="purge" inputmode="decimal" value="'+esc(Ph.purge)+'"></label><label class="f"><span>Marge (%)</span><input data-p="margin" inputmode="decimal" value="'+esc(Ph.margin)+'"></label></div></div>'+
    '<div class="card"><h2>Volumes à préparer</h2><div id="ph-res"></div></div></div>';
  const calc=()=>{
    el.querySelectorAll('[data-p]').forEach(i=>Ph[i.dataset.p]=i.value); store('phases',Ph);
    const flow=num(Ph.flow), run=num(Ph.run), n=Math.round(num(Ph.n)), purge=num(Ph.purge)||0, mg=num(Ph.margin)||0;
    const g=integrate(Ph.grad,run);
    if(!(flow>0)||!(run>0)||!(n>0)||!g){ $('ph-res').innerHTML=msg('info','Complète le débit, la durée, le nombre d\'injections et le gradient.'); return; }
    const perInj=flow*run, B1=perInj*g.meanB/100, A1=perInj-B1;
    const A=(A1*n+purge)*(1+mg/100), B=(B1*n+purge)*(1+mg/100);
    const bottle=v=>[250,500,1000,2000,2500,4000].find(x=>x>=v)||'> 4 L';
    const W=300,H=110; const X=t=>10+t/run*(W-20), Y=b=>H-10-b/100*(H-20);
    $('ph-res').innerHTML='<dl class="kv"><dt>Par injection</dt><dd>'+fmt(perInj,4)+' mL (A '+fmt(A1,3)+' · B '+fmt(B1,3)+' mL, %B moyen '+fmt(g.meanB,3)+' %)</dd><dt>Durée totale</dt><dd>'+Math.floor(n*run/60)+' h '+Math.round(n*run%60)+' min</dd></dl>'+
      '<div class="flex" style="gap:24px"><div><div class="muted">Phase A</div><div class="big">'+fmt(A,4)+' mL</div><div class="muted">flacon conseillé : '+bottle(A)+(typeof bottle(A)==='number'?' mL':'')+'</div></div><div><div class="muted">Phase B</div><div class="big">'+fmt(B,4)+' mL</div><div class="muted">flacon conseillé : '+bottle(B)+(typeof bottle(B)==='number'?' mL':'')+'</div></div></div>'+
      '<div class="muted" style="margin-top:6px">Inclut '+fmt(purge)+' mL de purge par voie et '+fmt(mg)+' % de marge. Les volumes morts des flacons et des lignes ne sont pas comptés.</div>'+
      '<svg class="chart" viewBox="0 0 '+W+' '+H+'" style="margin-top:10px"><line class="ax" x1="10" x2="'+(W-10)+'" y1="'+(H-10)+'" y2="'+(H-10)+'"/><polyline fill="none" stroke="#7c4dce" stroke-width="2" points="'+g.pts.map(([t,b])=>X(Math.min(t,run))+','+Y(b)).join(' ')+'"/><text x="12" y="14" style="font-size:11px">%B</text><text x="'+(W-50)+'" y="'+(H-1)+'" style="font-size:11px">'+fmt(run)+' min</text></svg>'+
      '<div class="actions"><button class="b" id="ph-rc">📋 Ouvrir les recettes de phases</button></div>';
    $('ph-rc').onclick=()=>go('recettes');
  };
  el.querySelectorAll('[data-p]').forEach(i=>i.addEventListener('input',calc));
  const sp=$('ph-plan'); if(sp) sp.onchange=()=>{ Ph.plan=sp.value; const r=plans.find(x=>x.id===sp.value); if(r){ Ph.n=String((r.items||[]).length); if(num(r.runtime)>0) Ph.run=String(r.runtime); el.querySelector('[data-p=n]').value=Ph.n; el.querySelector('[data-p=run]').value=Ph.run; } calc(); };
  calc();
}
registerTool({id:'phases', name:'Phases mobiles d\'une séquence', fam:'prep', icon:'🧴', desc:'Volumes A et B à préparer', kw:'phase mobile volume consommation sequence gradient debit solvant flacon', render:renderPh, onShow:(el)=>renderPh(el),
  help:'<p>Calcule les volumes de phase A et B nécessaires pour une séquence : débit × durée × nombre d\'injections, réparti selon le gradient (intégration du %B au cours du temps), + purge et marge. Peut reprendre le nombre d\'injections et la durée d\'un plan de l\'assistant de pipetage. Les recettes donnent ensuite les quantités d\'additifs pour le volume choisi.</p>'});
window.PhaseCalc={integrate};
})();
