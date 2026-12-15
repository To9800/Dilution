/* Assistant de pipetage : plan de plaque / portoir, séquence LC/MS (blancs, gamme, QC), randomisation, modèles, pipetage guidé, liste d'injection CSV */
'use strict';
(function(){
const FORMATS={
  '96':{n:'Plaque 96 puits (8 × 12)', rows:8, cols:12, plate:true},
  '384':{n:'Plaque 384 puits (16 × 24)', rows:16, cols:24, plate:true},
  '48':{n:'Plaque 48 puits (6 × 8)', rows:6, cols:8, plate:true},
  'v54':{n:'Portoir vials 54 (6 × 9)', rows:6, cols:9, plate:false},
  'v40':{n:'Portoir vials 40 (5 × 8)', rows:5, cols:8, plate:false},
  't24':{n:'Portoir tubes 24 (4 × 6)', rows:4, cols:6, plate:false},
  'custom':{n:'Personnalisé', rows:8, cols:12, plate:true}
};
const TYPES={blank:'Blanc', qc:'QC', cal:'Gamme', sample:'Échantillon', sst:'Test système'};
let P=load('plates',null);
const DEF_SEQ={blanksStart:3, blanksEnd:1, blankAfterCal:1, calN:7, calNames:'', calWhere:'start', qcStart:2, qcEvery:10, qcEnd:1, sst:0, randomize:true, seed:0, perInj:true, qcName:'QC pool', blankName:'Blanc', sstName:'SST'};
const DEF_WL={sep:';', posFmt:'A1', prefix:'', cols:[{h:'N°',f:'n'},{h:'Nom',f:'name'},{h:'Type',f:'type'},{h:'Position',f:'pos'},{h:'Volume inj. (µL)',f:'vol'},{h:'Méthode',f:'method'},{h:'Fichier',f:'file'}], types:{blank:'Blank', qc:'QC', cal:'Standard', sample:'Unknown', sst:'QC'}, filePat:'{date}_{run}_{n}_{name}'};
if(!P){ P={runs:[], tpl:[{id:uid(), name:'Séquence métabo : 3 blancs + gamme 7 pts + QC tous les 10', format:'96', order:'row', seq:Object.assign({},DEF_SEQ)}], wl:clone(DEF_WL)}; }
const save=()=>store('plates',P);
let view={id:null, arch:false, sel:null, guided:false};
let wakeLock=null;

function fmtOf(r){ const f=FORMATS[r.format]||FORMATS['96']; return r.format==='custom'? {n:f.n, rows:Math.max(1,Math.min(32,+r.rows||8)), cols:Math.max(1,Math.min(48,+r.cols||12)), plate:true} : f; }
function posOf(r,i){ const f=fmtOf(r), per=f.rows*f.cols, pl=Math.floor(i/per), k=i%per; let row,col; if(r.order==='col'){ col=Math.floor(k/f.rows); row=k%f.rows; } else { row=Math.floor(k/f.cols); col=k%f.cols; } return {pl, row, col, lab:rowLetter(row)+(col+1), num:row*f.cols+col+1}; }
function posLabel(r,i,fmtName){ const p=posOf(r,i); const pre=p.pl>0||fileWide(r)? 'P'+(p.pl+1)+'-' : '';
  switch(fmtName||'A1'){ case 'num': return (p.pl>0?'P'+(p.pl+1)+'-':'')+p.num; case 'waters': return (p.pl+1)+':'+rowLetter(p.row)+','+(p.col+1); case 'A01': return pre+rowLetter(p.row)+pad(p.col+1); default: return pre+p.lab; } }
function fileWide(r){ return (r.items||[]).some(it=>it.pos>=fmtOf(r).rows*fmtOf(r).cols); }
function newRun(tpl){ const t=tpl||P.tpl[0]; return {id:uid(), name:'Séquence du '+frDate(todayISO()), date:todayISO(), format:t?t.format:'96', rows:8, cols:12, order:t?t.order:'row', seq:Object.assign({},DEF_SEQ, t?clone(t.seq):{}, {seed:Math.floor(Math.random()*1e6)}), samples:[], injVol:'5', method:'', runtime:'15', items:[], locked:false, done:[], cur:0, archived:false}; }

/* génération : positions physiques + ordre d'injection */
function generate(r){
  const s=r.seq, f=fmtOf(r);
  const perInj = s.perInj && f.plate;
  const calNames=(s.calNames||'').split(/\n|;/).map(x=>x.trim()).filter(Boolean);
  const cals = calNames.length? calNames : Array.from({length:Math.max(0,+s.calN||0)},(_,i)=>'Cal '+(i+1));
  let samples=r.samples.map((x,i)=>Object.assign({i},x)).filter(x=>x.name);
  if(s.randomize) samples=shuffleSeeded(samples, +s.seed||1);
  const phys=[]; const slot={};
  const place=(key,type,name)=>{ if(!perInj && slot[key]!=null) return slot[key]; const p=phys.length; phys.push({type,name}); if(!perInj) slot[key]=p; return p; };
  /* hors injection par injection, on réserve d'abord blanc, QC, gamme puis échantillons */
  const inj=[]; let nb=0, nq=0, ns=0;
  const B=()=>{ nb++; inj.push({type:'blank', name:s.blankName+(perInj?' '+pad(nb):''), pos:place('blank','blank',s.blankName+(perInj?' '+pad(nb):''))}); };
  const Q=()=>{ nq++; inj.push({type:'qc', name:s.qcName+' '+pad(nq), pos:place('qc','qc',s.qcName+(perInj?' '+pad(nq):''))}); };
  const C=()=>cals.forEach((c,ci)=>inj.push({type:'cal', name:c, pos:place('cal'+ci,'cal',c)}));
  if(!perInj){ place('blank','blank',s.blankName); if(+s.qcStart||+s.qcEvery||+s.qcEnd) place('qc','qc',s.qcName); cals.forEach((c,ci)=>place('cal'+ci,'cal',c)); }
  for(let k=0;k<(+s.sst||0);k++) inj.push({type:'sst', name:s.sstName+' '+pad(k+1), pos:place('sst','sst',s.sstName)});
  for(let k=0;k<(+s.blanksStart||0);k++) B();
  if(cals.length && s.calWhere!=='end'){ C(); for(let k=0;k<(+s.blankAfterCal||0);k++) B(); }
  for(let k=0;k<(+s.qcStart||0);k++) Q();
  samples.forEach((x,k)=>{ inj.push({type:'sample', name:x.name, role:x.role, pos:place('s'+x.i,'sample',x.name)}); ns++; if(+s.qcEvery>0 && (k+1)%(+s.qcEvery)===0 && k<samples.length-1) Q(); });
  for(let k=0;k<(+s.qcEnd||0);k++) Q();
  if(cals.length && (s.calWhere==='end'||s.calWhere==='both')){ for(let k=0;k<(+s.blankAfterCal||0);k++) B(); C(); }
  for(let k=0;k<(+s.blanksEnd||0);k++) B();
  inj.forEach((x,k)=>x.n=k+1);
  r.phys=phys; r.items=inj; r.locked=false; r.done=[]; r.cur=0;
}
function swapPos(r,a,b){ const pa=r.phys[a], pb=r.phys[b]; r.phys[a]=pb; r.phys[b]=pa; r.items.forEach(it=>{ if(it.pos===a) it.pos=b; else if(it.pos===b) it.pos=a; }); r.locked=true; }
function plateHTML(r,plIdx,opts){
  const f=fmtOf(r), per=f.rows*f.cols; const o=opts||{};
  const cell=Math.max(12,Math.min(40,Math.floor(((o.width||360)-22-3*f.cols)/f.cols)));
  let h='<div class="plate'+(f.plate?'':' sq')+'" style="grid-template-columns:18px repeat('+f.cols+','+cell+'px);font-size:'+Math.max(7,Math.min(10,cell/3.5))+'px"><div></div>';
  for(let c=0;c<f.cols;c++) h+='<div class="hd">'+(c+1)+'</div>';
  const byRC={}; (r.phys||[]).forEach((ph,i)=>{ const p=posOf(r,i); if(p.pl===plIdx) byRC[p.row+','+p.col]={ph,i}; });
  for(let rr=0;rr<f.rows;rr++){ h+='<div class="hd">'+rowLetter(rr)+'</div>';
    for(let c=0;c<f.cols;c++){ const x=byRC[rr+','+c];
      if(!x){ h+='<button class="well" disabled style="opacity:.5"></button>'; continue; }
      const cls='well t-'+x.ph.type+(o.cur===x.i?' cur':'')+(o.done&&o.done.has(x.i)?' done':'')+(view.sel===x.i?' sel':'');
      h+='<button class="'+cls+'" data-p="'+x.i+'" title="'+esc(posLabel(r,x.i)+' — '+x.ph.name)+'">'+esc(short(x.ph))+'</button>'; } }
  return h+'</div>';
}
function short(ph){ if(ph.type==='blank') return 'B'; if(ph.type==='qc') return 'QC'; if(ph.type==='sst') return 'S'; const m=String(ph.name).match(/(\d+)\s*$/); if(ph.type==='cal') return 'C'+(m?m[1]:''); const nm=String(ph.name); const d=nm.match(/(\d+)\s*$/); return d? d[1].slice(-4) : nm.slice(0,4); }
function legend(){ return '<div class="legend">'+Object.entries(TYPES).map(([k,l])=>'<span><i class="t-'+k+'"></i>'+l+'</span>').join('')+'</div>'; }
function nPlates(r){ const f=fmtOf(r); return Math.max(1,Math.ceil((r.phys||[]).length/(f.rows*f.cols))); }

function render(el, params){ el.innerHTML='<div id="pl-main"></div>'; handle(params); draw(); }
function handle(params){
  if(!params) return;
  if(params.gamme && typeof state!=='undefined' && state.gamme){
    let r=runs().find(x=>x.id===view.id && !x.archived); if(!r){ r=newRun(); P.runs.unshift(r); }
    r.seq.calNames=state.gamme.rows.map(x=>x.pt+' ('+fmt(x.C)+' '+state.gamme.unit+')').join('\n'); r.seq.calN=state.gamme.rows.length; generate(r); save(); view.id=r.id; toast('Gamme importée : '+state.gamme.rows.length+' points');
  }
  if(params.gamme||params.from) history.replaceState(null,'','#/plaque');
  if(params.from==='egaliseur'){ const h=load('handoff_plate',null); if(h){ const r=newRun(); r.name='Séquence — '+h.from; r.samples=h.samples; generate(r); P.runs.unshift(r); save(); view.id=r.id; localStorage.removeItem('dil_handoff_plate'); toast(h.samples.length+' échantillon(s) importé(s)'); } }
}
const runs=()=>P.runs;
function draw(){ const el=$('pl-main'); if(!el) return; const r=P.runs.find(x=>x.id===view.id); if(!r) return drawList(el); if(view.guided) return drawGuided(el,r); if(view.wl) return drawWL(el,r); drawRun(el,r); }
function drawList(el){
  const L=P.runs.filter(r=>!!r.archived===view.arch);
  el.innerHTML='<div class="card"><div class="flex"><h2 style="margin:0">🧫 Plans de plaque / séquences</h2></div>'+
    '<div class="row" style="margin-top:12px"><label class="f"><span>Partir du modèle</span><select id="pl-tpl">'+P.tpl.map(t=>'<option value="'+t.id+'">'+esc(t.name)+'</option>').join('')+'<option value="">— vierge —</option></select></label><label class="f" style="flex:0 0 auto;justify-content:flex-end"><button class="b p" id="pl-new">+ Nouveau plan</button></label></div>'+
    '<div class="chips"><button class="chip'+(!view.arch?' on':'')+'" data-a="0">En cours</button><button class="chip'+(view.arch?' on':'')+'" data-a="1">Archivés ('+P.runs.filter(r=>r.archived).length+')</button></div>'+
    (L.length? L.map(r=>'<div class="list-item" data-id="'+r.id+'"><span class="ic fam-labo" style="width:38px;height:38px;font-size:19px">🧫</span><div class="grow"><div class="t">'+esc(r.name)+'</div><div class="muted">'+frDate(r.date)+' · '+esc(fmtOf(r).n)+' · '+r.samples.length+' échantillon(s), '+(r.items||[]).length+' injection(s)'+(r.done&&r.done.length?' · pipeté '+r.done.length+'/'+(r.phys||[]).length:'')+'</div></div><span class="muted">›</span></div>').join('')
      : '<div class="empty">'+(view.arch?'Aucun plan archivé.':'Aucun plan. Crée-en un à partir d\'un modèle.')+'</div>')+
    '<details><summary>Gérer les modèles ('+P.tpl.length+')</summary>'+P.tpl.map(t=>'<div class="flex" style="margin-bottom:6px"><span class="grow" style="flex:1">'+esc(t.name)+'</span><button class="b s d" data-deltpl="'+t.id+'">✕</button></div>').join('')+'<div class="muted">Pour créer un modèle : ouvre un plan et clique « Enregistrer comme modèle ».</div></details></div>';
  $('pl-new').onclick=()=>{ const t=P.tpl.find(x=>x.id===$('pl-tpl').value); const r=newRun(t||{format:'96',order:'row',seq:Object.assign({},DEF_SEQ,{blanksStart:0,blanksEnd:0,blankAfterCal:0,calN:0,qcStart:0,qcEvery:0,qcEnd:0})}); generate(r); P.runs.unshift(r); save(); view.id=r.id; draw(); };
  el.querySelectorAll('[data-a]').forEach(c=>c.onclick=()=>{ view.arch=c.dataset.a==='1'; draw(); });
  el.querySelectorAll('.list-item').forEach(it=>it.onclick=()=>{ view.id=it.dataset.id; view.sel=null; draw(); window.scrollTo({top:0}); });
  el.querySelectorAll('[data-deltpl]').forEach(b=>b.onclick=()=>{ const t=P.tpl.find(x=>x.id===b.dataset.deltpl); if(t&&confirm('Supprimer le modèle « '+t.name+' » ?')){ trashPut('platetpl','Modèle de plaque : '+t.name,t); P.tpl=P.tpl.filter(x=>x!==t); save(); draw(); } });
}
function seqTable(r){
  return '<div class="tablewrap" style="max-height:420px;overflow-y:auto"><table><thead><tr><th class="n">N°</th><th>Nom</th><th>Type</th><th>Position</th></tr></thead><tbody>'+
    r.items.map(it=>'<tr><td class="n">'+it.n+'</td><td>'+esc(it.name)+'</td><td><span class="tag mut"><span class="dot t-'+it.type+'" style="width:9px;height:9px"></span> '+TYPES[it.type]+'</span></td><td>'+esc(posLabel(r,it.pos,P.wl.posFmt))+'</td></tr>').join('')+'</tbody></table></div>';
}
function drawRun(el,r){
  const s=r.seq, f=fmtOf(r); if(!r.phys) generate(r);
  const over=(r.phys.length>f.rows*f.cols);
  const rt=num(r.runtime), total=rt>0? rt*r.items.length : NaN;
  const N=(k,l,w)=>'<label class="f sm" style="flex:0 0 '+(w||100)+'px"><span>'+l+'</span><input data-s="'+k+'" inputmode="numeric" value="'+esc(s[k])+'"></label>';
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="pl-back">‹ Plans</button>'+(r.archived?'<span class="tag mut">archivé</span>':'')+'</div>'+
    '<div class="row" style="margin-top:12px"><label class="f" style="flex:2"><span>Nom</span><input data-r="name" value="'+esc(r.name)+'"></label><label class="f"><span>Date</span><input type="date" data-r="date" value="'+esc(r.date)+'"></label></div>'+
    '<div class="row"><label class="f"><span>Support</span><select data-r="format">'+Object.entries(FORMATS).map(([k,x])=>'<option value="'+k+'"'+(r.format===k?' selected':'')+'>'+esc(x.n)+'</option>').join('')+'</select></label>'+
    (r.format==='custom'?'<label class="f sm" style="flex:0 0 80px"><span>Lignes</span><input data-r="rows" inputmode="numeric" value="'+esc(r.rows)+'"></label><label class="f sm" style="flex:0 0 80px"><span>Colonnes</span><input data-r="cols" inputmode="numeric" value="'+esc(r.cols)+'"></label>':'')+
    '<label class="f"><span>Remplissage</span><select data-r="order"><option value="row"'+(r.order!=='col'?' selected':'')+'>Par ligne (A1, A2…)</option><option value="col"'+(r.order==='col'?' selected':'')+'>Par colonne (A1, B1…)</option></select></label></div>'+
    '<div class="row"><label class="f sm" style="flex:0 0 110px"><span>Vol. injecté (µL)</span><input data-r="injVol" inputmode="decimal" value="'+esc(r.injVol)+'"></label><label class="f sm" style="flex:0 0 120px"><span>Durée / inj. (min)</span><input data-r="runtime" inputmode="decimal" value="'+esc(r.runtime)+'"></label><label class="f"><span>Méthode (nom)</span><input data-r="method" value="'+esc(r.method)+'"></label></div></div>'+
    '<div class="grid"><div class="card"><h2>Échantillons ('+r.samples.filter(x=>x.name).length+')</h2><div class="muted">Un par ligne (copier-coller depuis Excel possible ; 2ᵉ colonne = rôle, optionnelle).</div>'+
      '<textarea id="pl-samples" rows="8" style="margin-top:6px">'+esc(r.samples.map(x=>x.name+(x.role&&x.role!=='Échantillon'?'\t'+x.role:'')).join('\n'))+'</textarea>'+
      '<div class="actions" style="margin-top:6px"><button class="b s" id="pl-gen-names">Générer « Ech_01… »</button>'+(load('handoff_plate',null)?'<button class="b s" id="pl-from-eg">Depuis l\'égaliseur</button>':'')+'</div>'+
      '<h3>Séquence</h3>'+
      '<div class="row">'+N('blanksStart','Blancs au début')+N('blanksEnd','Blancs à la fin')+N('sst','Tests système')+'</div>'+
      '<div class="row">'+N('calN','Points de gamme')+'<label class="f"><span>Gamme</span><select data-s="calWhere"><option value="start"'+(s.calWhere==='start'?' selected':'')+'>au début</option><option value="end"'+(s.calWhere==='end'?' selected':'')+'>à la fin</option><option value="both"'+(s.calWhere==='both'?' selected':'')+'>début et fin</option></select></label>'+N('blankAfterCal','Blancs après gamme',130)+'</div>'+
      '<details'+(s.calNames?' open':'')+'><summary>Noms des points de gamme (optionnel)</summary><textarea data-s="calNames" rows="4" placeholder="Cal 1&#10;Cal 2…">'+esc(s.calNames||'')+'</textarea>'+(typeof state!=='undefined'&&state.gamme?'<button class="b s" id="pl-from-g">Reprendre la dernière gamme calculée</button>':'')+'</details>'+
      '<div class="row">'+N('qcStart','QC au début (conditionnement)',150)+N('qcEvery','QC tous les n échantillons',150)+N('qcEnd','QC à la fin')+'</div>'+
      '<label class="flex" style="margin:6px 0"><input type="checkbox" data-s="randomize"'+(s.randomize?' checked':'')+'> Ordre des échantillons <b>randomisé</b></label>'+
      (s.randomize?'<div class="row"><label class="f sm" style="flex:0 0 150px"><span>Graine (reproductible)</span><input data-s="seed" inputmode="numeric" value="'+esc(s.seed)+'"></label><label class="f" style="flex:0 0 auto;justify-content:flex-end"><button class="b s" id="pl-reseed">🎲 Nouveau tirage</button></label></div>':'')+
      (f.plate?'<label class="flex" style="margin:6px 0"><input type="checkbox" data-s="perInj"'+(s.perInj?' checked':'')+'> Un puits par injection pour les blancs, QC et gamme</label>':'<div class="muted">Portoir : un seul vial de blanc / QC, injecté plusieurs fois.</div>')+
      '<div class="row"><label class="f"><span>Nom du QC</span><input data-s="qcName" value="'+esc(s.qcName)+'"></label><label class="f"><span>Nom du blanc</span><input data-s="blankName" value="'+esc(s.blankName)+'"></label></div>'+
    '</div><div class="card"><h2>Plan '+(nPlates(r)>1?'('+nPlates(r)+' supports)':'')+'</h2>'+
      (over?msg('warn','Plus de positions que le support n\'en contient : les positions continuent sur un support n° 2 (préfixe P2-).'):'')+
      (r.locked?msg('info','Plan modifié à la main. <button class="b s" id="pl-regen">↻ Régénérer</button>'):'')+
      '<div class="muted" style="margin-bottom:6px">Touche deux puits pour les échanger.</div>'+
      Array.from({length:nPlates(r)},(_,i)=>(nPlates(r)>1?'<h3>Support '+(i+1)+'</h3>':'')+'<div class="tablewrap" id="pl-plate-'+i+'">'+plateHTML(r,i,{width:Math.min(window.innerWidth-64,560), done:new Set(r.done)})+'</div>').join('')+legend()+
      '<dl class="kv"><dt>Positions utilisées</dt><dd>'+r.phys.length+' / '+f.rows*f.cols*nPlates(r)+'</dd><dt>Injections</dt><dd>'+r.items.length+' ('+r.items.filter(x=>x.type==='sample').length+' échantillons, '+r.items.filter(x=>x.type==='qc').length+' QC, '+r.items.filter(x=>x.type==='blank').length+' blancs, '+r.items.filter(x=>x.type==='cal').length+' gamme)</dd>'+
      (isFinite(total)?'<dt>Durée estimée</dt><dd>'+hm(total)+' · fin vers '+new Date(Date.now()+total*60000).toLocaleString('fr-FR',{weekday:'short',hour:'2-digit',minute:'2-digit'})+' si lancée maintenant</dd>':'')+
      (num(r.injVol)>0?'<dt>Volume prélevé par vial de QC</dt><dd>'+fmtVol(num(r.injVol)*(s.perInj&&f.plate?1:r.items.filter(x=>x.type==='qc').length))+' (+ volume mort)</dd>':'')+'</dl>'+
      '<div class="actions"><button class="b p" id="pl-guide">👉 Pipetage guidé</button><button class="b" id="pl-wl">⬇ Liste d\'injection (CSV)</button><button class="b" id="pl-print">🖨 Imprimer</button></div>'+
      '<h3>Ordre d\'injection</h3>'+seqTable(r)+
      '<div class="actions"><button class="b" id="pl-tplsave">💾 Enregistrer comme modèle</button><button class="b" id="pl-log">📝 Journal</button><button class="b" id="pl-dup">⧉ Dupliquer</button><button class="b" id="pl-arch">'+(r.archived?'↩ Désarchiver':'🗄 Archiver')+'</button><button class="b d" id="pl-del">🗑 Supprimer</button></div></div></div>';
  const regen=()=>{ if(r.locked && !confirm('Le plan a été modifié à la main : le régénérer ?')) return false; generate(r); save(); drawRun(el,r); return true; };
  el.querySelectorAll('[data-r]').forEach(i=>i.addEventListener('change',()=>{ r[i.dataset.r]=i.value; save(); if(['format','order','rows','cols'].includes(i.dataset.r)) regen(); else drawRun(el,r); }));
  el.querySelectorAll('[data-s]').forEach(i=>i.addEventListener('change',()=>{ s[i.dataset.s]= i.type==='checkbox'? i.checked : i.value; save(); if(!regen()) drawRun(el,r); }));
  $('pl-samples').addEventListener('change',e=>{ r.samples=parsePasted(e.target.value).map(row=>({name:(row[0]||'').trim(), role:(row[1]||'').trim()||'Échantillon'})).filter(x=>x.name); save(); regen(); });
  $('pl-gen-names').onclick=()=>{ const n=+prompt('Combien d\'échantillons ?','24'); if(n>0){ r.samples=Array.from({length:n},(_,i)=>({name:'Ech_'+pad(i+1), role:'Échantillon'})); save(); regen(); } };
  const fe=$('pl-from-eg'); if(fe) fe.onclick=()=>{ const h=load('handoff_plate',null); if(h){ r.samples=h.samples; localStorage.removeItem('dil_handoff_plate'); save(); regen(); } };
  const fg=$('pl-from-g'); if(fg) fg.onclick=()=>{ s.calNames=state.gamme.rows.map(x=>x.pt+' ('+fmt(x.C)+' '+state.gamme.unit+')').join('\n'); s.calN=state.gamme.rows.length; save(); regen(); };
  const rs=$('pl-reseed'); if(rs) rs.onclick=()=>{ s.seed=Math.floor(Math.random()*1e6); save(); regen(); };
  const rg=$('pl-regen'); if(rg) rg.onclick=()=>{ r.locked=false; generate(r); save(); drawRun(el,r); };
  el.querySelectorAll('.well[data-p]').forEach(w=>w.onclick=()=>{ const i=+w.dataset.p; if(view.sel==null){ view.sel=i; drawRun(el,r); } else { if(view.sel!==i){ swapPos(r,view.sel,i); save(); toast('Positions échangées'); } view.sel=null; drawRun(el,r); } });
  $('pl-back').onclick=()=>{ view.id=null; draw(); };
  $('pl-guide').onclick=()=>{ view.guided=true; draw(); window.scrollTo({top:0}); try{ if(navigator.wakeLock) navigator.wakeLock.request('screen').then(w=>wakeLock=w).catch(()=>{}); }catch(e){} };
  $('pl-wl').onclick=()=>{ view.wl=true; draw(); window.scrollTo({top:0}); };
  $('pl-print').onclick=()=>printDoc('Plan de plaque — '+r.name, '<p>'+esc(fmtOf(r).n)+' · '+r.items.length+' injections · volume injecté '+esc(r.injVol)+' µL'+(r.method?' · méthode '+esc(r.method):'')+'</p>'+
    Array.from({length:nPlates(r)},(_,i)=>(nPlates(r)>1?'<h2>Support '+(i+1)+'</h2>':'')+plateHTML(r,i,{width:640})).join('')+legend()+
    '<h2>Contenu des positions</h2><table><thead><tr><th>✓</th><th>Position</th><th>Contenu</th><th>Type</th></tr></thead><tbody>'+r.phys.map((ph,i)=>'<tr><td>☐</td><td>'+esc(posLabel(r,i,P.wl.posFmt))+'</td><td>'+esc(ph.name)+'</td><td>'+TYPES[ph.type]+'</td></tr>').join('')+'</tbody></table><h2>Ordre d\'injection</h2>'+seqTable(r).replace('max-height:420px;overflow-y:auto',''));
  $('pl-tplsave').onclick=()=>{ const n=prompt('Nom du modèle :', 'Modèle — '+r.name); if(n){ P.tpl.push({id:uid(), name:n, format:r.format, order:r.order, seq:clone(Object.assign({},s,{seed:0}))}); save(); toast('Modèle enregistré'); } };
  $('pl-log').onclick=()=>journalAdd('Plan de plaque', r.name, r.name+' : '+fmtOf(r).n+', '+r.items.length+' injections ('+r.samples.length+' échantillons'+(s.randomize?', randomisés graine '+s.seed:'')+')');
  $('pl-dup').onclick=()=>{ const d=clone(r); d.id=uid(); d.name=r.name+' (copie)'; d.archived=false; d.done=[]; d.cur=0; P.runs.unshift(d); save(); view.id=d.id; draw(); };
  $('pl-arch').onclick=()=>{ r.archived=!r.archived; save(); view.id=null; draw(); };
  $('pl-del').onclick=()=>{ if(confirm('Supprimer le plan « '+r.name+' » ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('plate','Plan de plaque : '+r.name,r); P.runs=P.runs.filter(x=>x!==r); save(); view.id=null; draw(); } };
}
function hm(min){ const h=Math.floor(min/60), m=Math.round(min%60); return (h?h+' h ':'')+m+' min'; }
function drawGuided(el,r){
  const tot=r.phys.length; if(r.cur>=tot) r.cur=tot-1; if(r.cur<0) r.cur=0;
  const done=new Set(r.done), ph=r.phys[r.cur]; const p=posOf(r,r.cur);
  const nInj=r.items.filter(it=>it.pos===r.cur).length;
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="gd-out">‹ Quitter le guidage</button><span class="right muted">'+done.size+' / '+tot+' fait(s)</span></div>'+
    '<div style="text-align:center;margin:14px 0"><div class="muted">Position</div><div class="big" style="font-size:44px">'+esc(posLabel(r,r.cur))+'</div>'+
    '<div style="font-size:20px;font-weight:650;margin-top:4px"><span class="dot t-'+ph.type+'"></span> '+esc(ph.name)+'</div><div class="muted">'+TYPES[ph.type]+(nInj>1?' · injecté '+nInj+' fois':'')+(done.has(r.cur)?' · ✓ déjà fait':'')+'</div></div>'+
    '<div class="flex" style="justify-content:center;gap:10px"><button class="b bigbtn" id="gd-prev" style="width:auto;padding:0 18px">◀</button><button class="b p" id="gd-ok" style="font-size:18px;padding:12px 26px">✓ Fait, suivant</button><button class="b bigbtn" id="gd-skip" style="width:auto;padding:0 18px">▶</button></div>'+
    '<div class="tablewrap" style="margin-top:16px">'+plateHTML(r,p.pl,{cur:r.cur, done, width:Math.min(window.innerWidth-64,600)})+'</div>'+legend()+
    '<div class="actions"><button class="b s" id="gd-reset">Tout remettre à « à faire »</button></div></div>';
  const go2=i=>{ r.cur=Math.max(0,Math.min(tot-1,i)); save(); drawGuided(el,r); };
  $('gd-ok').onclick=()=>{ if(!r.done.includes(r.cur)) r.done.push(r.cur); try{ if(navigator.vibrate) navigator.vibrate(30); }catch(e){} const next=[...Array(tot).keys()].find(i=>i>r.cur&&!r.done.includes(i)); if(next==null && r.done.length>=tot){ save(); toast('🎉 Plaque terminée'); drawGuided(el,r); return; } go2(next!=null?next:r.cur+1); };
  $('gd-prev').onclick=()=>go2(r.cur-1); $('gd-skip').onclick=()=>go2(r.cur+1);
  $('gd-out').onclick=()=>{ view.guided=false; try{ if(wakeLock) wakeLock.release(); }catch(e){} draw(); };
  $('gd-reset').onclick=()=>{ if(confirm('Remettre toutes les positions à « à faire » ?')){ r.done=[]; r.cur=0; save(); drawGuided(el,r); } };
  el.querySelectorAll('.well[data-p]').forEach(w=>w.onclick=()=>go2(+w.dataset.p));
}
/* liste d'injection */
const FIELDS={n:'N° d\'injection', name:'Nom', type:'Type (libellé ci-dessous)', pos:'Position', vol:'Volume injecté', method:'Méthode', file:'Nom de fichier', run:'Nom du plan', date:'Date', empty:'(vide)'};
function wlRows(r){
  const W=P.wl;
  return r.items.map(it=>{ const file=W.filePat.replace('{date}',r.date.replace(/-/g,'')).replace('{run}',fileSafe(r.name)).replace('{n}',pad(it.n).padStart(3,'0')).replace('{name}',fileSafe(it.name));
    const o={n:it.n, name:it.name, type:W.types[it.type]||it.type, pos:(W.prefix||'')+posLabel(r,it.pos,W.posFmt), vol:String(r.injVol).replace(',','.'), method:r.method, file, run:r.name, date:r.date, empty:''}; return o; });
}
function wlText(r){ const W=P.wl; const sep=W.sep==='tab'?'\t':W.sep; const e=v=>{ v=String(v??''); return (v.includes(sep)||v.includes('"')||v.includes('\n'))?'"'+v.replace(/"/g,'""')+'"':v; };
  return [W.cols.map(c=>e(c.h)).join(sep), ...wlRows(r).map(o=>W.cols.map(c=>e(o[c.f])).join(sep))].join('\r\n'); }
function drawWL(el,r){
  const W=P.wl;
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="wl-back">‹ Plan</button><h2 style="margin:0">Liste d\'injection (worklist)</h2></div>'+
    '<div class="msg info" style="margin-top:12px">Format générique modifiable : adapte les colonnes, les libellés de type et le format de position à ce qu\'attend le logiciel de l\'instrument (import CSV de séquence). Réglages mémorisés pour les prochains plans.</div>'+
    '<div class="row"><label class="f"><span>Séparateur</span><select id="wl-sep"><option value=";"'+(W.sep===';'?' selected':'')+'>; (Excel français)</option><option value=","'+(W.sep===','?' selected':'')+'>, (virgule)</option><option value="tab"'+(W.sep==='tab'?' selected':'')+'>tabulation</option></select></label>'+
    '<label class="f"><span>Format de position</span><select id="wl-pos">'+[['A1','A1, B12'],['A01','A01, B12'],['num','1…96 (numéro)'],['waters','1:A,1 (plaque:ligne,col)']].map(([k,l])=>'<option value="'+k+'"'+(W.posFmt===k?' selected':'')+'>'+l+'</option>').join('')+'</select></label><label class="f"><span>Préfixe de position</span><input id="wl-pre" value="'+esc(W.prefix||'')+'" placeholder="ex. P1-"></label></div>'+
    '<div class="row"><label class="f"><span>Nom de fichier ( {date} {run} {n} {name} )</span><input id="wl-file" value="'+esc(W.filePat)+'"></label></div>'+
    '<div class="row">'+Object.keys(TYPES).map(k=>'<label class="f"><span>Libellé « '+TYPES[k]+' »</span><input data-ty="'+k+'" value="'+esc(W.types[k]||'')+'"></label>').join('')+'</div>'+
    '<h3>Colonnes</h3><table class="edtab"><tbody>'+W.cols.map((c,i)=>'<tr><td><input data-ch="'+i+'" value="'+esc(c.h)+'"></td><td><select data-cf="'+i+'">'+Object.entries(FIELDS).map(([k,l])=>'<option value="'+k+'"'+(c.f===k?' selected':'')+'>'+l+'</option>').join('')+'</select></td><td class="nowrap"><button class="b s" data-up="'+i+'">▲</button> <button class="b s d" data-cdel="'+i+'">✕</button></td></tr>').join('')+'</tbody></table>'+
    '<div class="actions"><button class="b s" id="wl-add">+ Colonne</button><button class="b s" id="wl-reset">Format par défaut</button></div>'+
    '<h3>Aperçu</h3><pre style="overflow:auto;background:var(--card2);padding:10px;border-radius:8px;font-size:12px;max-height:240px;border:1px solid var(--line)">'+esc(wlText(r).split('\r\n').slice(0,12).join('\n'))+'</pre>'+
    '<div class="actions"><button class="b p" id="wl-dl">⬇ Télécharger le CSV</button><button class="b" id="wl-copy">📋 Copier</button></div></div>';
  const rd=()=>{ save(); drawWL(el,r); };
  $('wl-back').onclick=()=>{ view.wl=false; draw(); };
  $('wl-sep').onchange=e=>{ W.sep=e.target.value; rd(); }; $('wl-pos').onchange=e=>{ W.posFmt=e.target.value; rd(); };
  $('wl-pre').onchange=e=>{ W.prefix=e.target.value; rd(); }; $('wl-file').onchange=e=>{ W.filePat=e.target.value||DEF_WL.filePat; rd(); };
  el.querySelectorAll('[data-ty]').forEach(i=>i.onchange=()=>{ W.types[i.dataset.ty]=i.value; rd(); });
  el.querySelectorAll('[data-ch]').forEach(i=>i.onchange=()=>{ W.cols[+i.dataset.ch].h=i.value; rd(); });
  el.querySelectorAll('[data-cf]').forEach(i=>i.onchange=()=>{ W.cols[+i.dataset.cf].f=i.value; rd(); });
  el.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.up; if(i>0){ [W.cols[i-1],W.cols[i]]=[W.cols[i],W.cols[i-1]]; rd(); } });
  el.querySelectorAll('[data-cdel]').forEach(b=>b.onclick=()=>{ W.cols.splice(+b.dataset.cdel,1); rd(); });
  $('wl-add').onclick=()=>{ W.cols.push({h:'Colonne',f:'empty'}); rd(); };
  $('wl-reset').onclick=()=>{ if(confirm('Revenir au format générique par défaut ?')){ P.wl=clone(DEF_WL); save(); drawWL(el,r); } };
  $('wl-dl').onclick=()=>download('worklist_'+fileSafe(r.name)+'.csv', (W.sep===';'?'﻿':'')+wlText(r), 'text/csv;charset=utf-8');
  $('wl-copy').onclick=()=>{ if(navigator.clipboard) navigator.clipboard.writeText(wlText(r)).then(()=>toast('Copié'),()=>toast('Copie impossible')); };
}
TRASH_RESTORE.plate=d=>{ if(!P.runs.some(x=>x.id===d.id)) P.runs.unshift(d); save(); draw(); };
TRASH_RESTORE.platetpl=d=>{ if(!P.tpl.some(x=>x.id===d.id)) P.tpl.push(d); save(); draw(); };
registerTool({id:'plaque', name:'Assistant de pipetage', fam:'labo', icon:'🧫', desc:'Plan de plaque, séquence, worklist', kw:'plaque 96 384 puits portoir vials sequence worklist injection randomisation qc blanc pipetage guide plan',
  render, onShow:(el,p)=>{ handle(p); draw(); }, onHide:()=>{ view.guided=false; try{ if(wakeLock) wakeLock.release(); }catch(e){} }, study:true,
  help:'<p>1. Crée un plan (à partir d\'un <b>modèle</b>, ex. « 3 blancs + gamme 7 pts + QC tous les 10 »). 2. Choisis le support (plaque 96/384, portoir de vials, tubes, personnalisé) et colle la liste des échantillons. 3. Règle la séquence : blancs, gamme (début / fin), QC de conditionnement puis tous les n échantillons, randomisation reproductible (graine).</p><p>Le plan de plaque se remplit automatiquement (touche deux puits pour les échanger). <b>Pipetage guidé</b> : la position courante clignote, « ✓ Fait » passe à la suivante (l\'écran reste allumé). <b>Liste d\'injection</b> : CSV au format modifiable (colonnes, libellés, format de position) pour l\'import dans le logiciel de l\'instrument.</p><p>Liens : « → Plaque » depuis la gamme d\'étalonnage (points de gamme) et depuis l\'égaliseur (échantillons). Durée estimée de la séquence et heure de fin.</p>'});
addSearch(q=>P.runs.filter(r=>norm(r.name+' '+r.samples.map(s=>s.name).join(' ')).includes(q)).slice(0,5).map(r=>({kind:'Plan de plaque', title:r.name, sub:r.items.length+' injections', icon:'🧫', fam:'labo', open:()=>{ view.id=r.id; view.guided=false; view.wl=false; go('plaque'); draw(); }})));
window.Plate={generate, posLabel, wlText, P:()=>P};
})();
