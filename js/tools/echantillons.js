/* Rangement des échantillons : congélateur / frigo → rack → boîte → position */
'use strict';
(function(){
let S=load('storage',null);
const FIRST = !S;
if(!S) S={units:[], racks:[], boxes:[], samples:[], demoSeen:false};
const save=()=>store('storage',S);
let view={box:null, q:'', tab:'tree', multi:false, sel:new Set(), place:null};
const BOXF={'9x9':[9,9],'10x10':[10,10],'8x12':[8,12],'5x5':[5,5],'4x6':[4,6]};
function unitOf(b){ const r=S.racks.find(x=>x.id===b.rackId); return {rack:r, unit:r&&S.units.find(u=>u.id===r.unitId)}; }
function pathOf(s){ if(s.status==='retiré') return 'retiré'; const b=S.boxes.find(x=>x.id===s.boxId); if(!b) return 'à placer'; const {rack,unit}=unitOf(b); return (unit?unit.name:'?')+' › '+(rack?rack.name:'?')+' › '+b.name+' › '+rowLetter(s.row)+(s.col+1); }
function inBox(b){ return S.samples.filter(s=>s.boxId===b.id && s.status!=='retiré'); }
function at(b,r,c){ return S.samples.find(s=>s.boxId===b.id && s.status!=='retiré' && s.row===r && s.col===c); }
function freePos(b){ const out=[]; for(let r=0;r<b.rows;r++) for(let c=0;c<b.cols;c++) if(!at(b,r,c)) out.push([r,c]); return out; }
function hist(s,a){ (s.hist=s.hist||[]).unshift({ts:nowISO(), a}); }
function newSample(o){ const st=studyInfo(); return Object.assign({id:uid(), name:'', project:st.name||'', matrix:'', date:todayISO(), volume:'', aliquots:'1', by:st.op||'', comment:'', color:'#3cc79a', fav:false, boxId:null, row:0, col:0, status:'stocké', hist:[]}, o||{}); }
function loadDemo(){
  const u={id:uid(), name:'Congélateur −80 °C n°1 (démo)', kind:'Congélateur', temp:'−80 °C', demo:true};
  const r1={id:uid(), unitId:u.id, name:'Rack A', demo:true}, r2={id:uid(), unitId:u.id, name:'Rack B', demo:true};
  const b1={id:uid(), rackId:r1.id, name:'Boîte Plasma projet X', rows:9, cols:9, color:'#1f6feb', demo:true}, b2={id:uid(), rackId:r1.id, name:'Boîte Étalons', rows:9, cols:9, color:'#c25a10', demo:true}, b3={id:uid(), rackId:r2.id, name:'Boîte Foie', rows:10, cols:10, color:'#0f8a68', demo:true};
  S.units.push(u); S.racks.push(r1,r2); S.boxes.push(b1,b2,b3);
  for(let i=0;i<14;i++) S.samples.push(newSample({name:'PL-'+pad(i+1), project:'Projet X', matrix:'Plasma', volume:'100 µL', boxId:b1.id, row:Math.floor(i/9), col:i%9, color:'#1f6feb', demo:true, by:'Démo'}));
  ['Phe 1 mg/mL','Trp 1 mg/mL','Mix AA 10 µg/mL','EI d5'].forEach((n,i)=>S.samples.push(newSample({name:n, project:'Étalons', matrix:'MeOH/H2O', volume:'1 mL', boxId:b2.id, row:0, col:i, color:'#c25a10', demo:true, by:'Démo', fav:i===2})));
  for(let i=0;i<8;i++) S.samples.push(newSample({name:'FO-'+pad(i+1), project:'Projet Y', matrix:'Foie', volume:'25 mg', boxId:b3.id, row:0, col:i, color:'#0f8a68', demo:true, by:'Démo'}));
  S.demoSeen=true; save();
}
function removeDemo(){ S.samples=S.samples.filter(s=>!s.demo); S.boxes=S.boxes.filter(b=>!b.demo); S.racks=S.racks.filter(r=>!r.demo); S.units=S.units.filter(u=>!u.demo); save(); }
const hasDemo=()=>S.units.some(u=>u.demo);

function render(el){ if(FIRST && !S.demoSeen && !S.units.length){ loadDemo(); } el.innerHTML='<div id="st-main"></div>'; draw(); }
function draw(){ const el=$('st-main'); if(!el) return; const b=S.boxes.find(x=>x.id===view.box); if(b) return drawBox(el,b); drawHome(el); }
function queue(){ return load('storequeue',[]); }
function drawHome(el){
  const q=norm(view.q); const Q=queue();
  let body='';
  if(q){ const hits=S.samples.filter(s=>norm([s.name,s.project,s.matrix,s.comment,s.by].join(' ')).includes(q));
    body='<div class="muted">'+hits.length+' résultat(s)</div>'+hits.slice(0,100).map(sampleLine).join(''); }
  else if(view.tab==='fav'){ const L=S.samples.filter(s=>s.fav); body=L.length?L.map(sampleLine).join(''):'<div class="empty">Aucun favori (⭐ dans la fiche d\'un échantillon).</div>'; }
  else if(view.tab==='out'){ const L=S.samples.filter(s=>s.status==='retiré'); body=L.length?L.map(sampleLine).join(''):'<div class="empty">Aucun échantillon retiré.</div>'; }
  else if(view.tab==='queue'){ body=Q.length? '<div class="muted" style="margin-bottom:8px">Échantillons envoyés depuis l\'égaliseur. Ouvre une boîte puis touche « Placer la file d\'attente ».</div>'+Q.map((x,i)=>'<div class="list-item" style="cursor:default"><span class="dot" style="background:'+esc(x.color||'#888')+'"></span><div class="grow"><div class="t">'+esc(x.name)+'</div><div class="muted">'+esc(x.project||'')+' · '+esc(x.from||'')+'</div></div><button class="b s d" data-qdel="'+i+'">✕</button></div>').join('')+'<button class="b s d" id="q-clear">Vider la file</button>' : '<div class="empty">Rien à placer.</div>'; }
  else {
    body= S.units.length? S.units.map(u=>{ const racks=S.racks.filter(r=>r.unitId===u.id);
      return '<div class="card sub"><div class="flex"><span class="ic fam-stock" style="width:36px;height:36px;font-size:18px">'+(u.kind==='Réfrigérateur'?'🧊':u.kind==='Azote liquide'?'💨':'❄️')+'</span><div class="grow" style="flex:1"><div class="t" style="font-weight:650">'+esc(u.name)+'</div><div class="muted">'+esc(u.kind||'')+(u.temp?' · '+esc(u.temp):'')+' · '+racks.length+' rack(s)</div></div><button class="b s" data-eu="'+u.id+'">✎</button></div>'+
        racks.map(r=>{ const bx=S.boxes.filter(b=>b.rackId===r.id); return '<div style="margin:10px 0 0 8px"><div class="flex"><b>'+esc(r.name)+'</b><button class="b s" data-er="'+r.id+'">✎</button><button class="b s" data-nb="'+r.id+'">+ Boîte</button></div><div class="chips">'+
          bx.map(b=>{ const n=inBox(b).length; return '<button class="chip" data-box="'+b.id+'"><span class="dot" style="background:'+esc(b.color||'#888')+'"></span> '+esc(b.name)+' <span class="muted">'+n+'/'+(b.rows*b.cols)+'</span></button>'; }).join('')+'</div></div>'; }).join('')+
        '<div class="actions" style="margin-top:8px"><button class="b s" data-nr="'+u.id+'">+ Rack / étagère</button></div></div>'; }).join('')
      : '<div class="empty">Aucun congélateur ou frigo. Commence par en créer un (ou charge la démo).</div>';
  }
  el.innerHTML='<div class="card"><input id="st-q" type="search" placeholder="🔎 Chercher un échantillon (nom, projet, matrice…)" value="'+esc(view.q)+'">'+
    '<div class="chips" style="margin-top:10px">'+[['tree','🗄 Rangement'],['fav','⭐ Favoris ('+S.samples.filter(s=>s.fav).length+')'],['queue','📥 À placer ('+Q.length+')'],['out','📤 Retirés ('+S.samples.filter(s=>s.status==='retiré').length+')']].map(([k,l])=>'<button class="chip'+(view.tab===k&&!q?' on':'')+'" data-tab="'+k+'">'+l+'</button>').join('')+'</div>'+
    (hasDemo()?'<div class="msg warn">Données de <b>démonstration</b> affichées pour découvrir l\'outil. <button class="b s" id="st-nodemo">Supprimer la démo</button></div>':'')+
    '</div><div class="card">'+body+
    (view.tab==='tree'&&!q?'<div class="actions"><button class="b p" id="st-nu">+ Congélateur / frigo</button><button class="b" id="st-csv">⬇ Export CSV</button><button class="b" id="st-xlsx">⬇ Excel</button>'+(hasDemo()?'':'<button class="b" id="st-demo">Charger la démo</button>')+'</div>':'')+'</div>';
  $('st-q').oninput=e=>{ view.q=e.target.value; const p=e.target.selectionStart; drawHome(el); $('st-q').focus(); $('st-q').setSelectionRange(p,p); };
  el.querySelectorAll('[data-tab]').forEach(c=>c.onclick=()=>{ view.tab=c.dataset.tab; view.q=''; drawHome(el); });
  el.querySelectorAll('[data-box]').forEach(c=>c.onclick=()=>{ view.box=c.dataset.box; view.sel.clear(); view.multi=false; draw(); window.scrollTo({top:0}); });
  el.querySelectorAll('[data-sid]').forEach(c=>c.onclick=()=>sheet(S.samples.find(s=>s.id===c.dataset.sid)));
  el.querySelectorAll('[data-eu]').forEach(b=>b.onclick=()=>editUnit(S.units.find(u=>u.id===b.dataset.eu)));
  el.querySelectorAll('[data-er]').forEach(b=>b.onclick=()=>editRack(S.racks.find(r=>r.id===b.dataset.er)));
  el.querySelectorAll('[data-nr]').forEach(b=>b.onclick=()=>{ const r={id:uid(), unitId:b.dataset.nr, name:'Rack '+(S.racks.filter(x=>x.unitId===b.dataset.nr).length+1)}; S.racks.push(r); save(); editRack(r); });
  el.querySelectorAll('[data-nb]').forEach(b=>b.onclick=()=>{ const x={id:uid(), rackId:b.dataset.nb, name:'Boîte '+(S.boxes.filter(y=>y.rackId===b.dataset.nb).length+1), rows:9, cols:9, color:PALETTE[S.boxes.length%PALETTE.length]}; S.boxes.push(x); save(); editBox(x,true); });
  el.querySelectorAll('[data-qdel]').forEach(b=>b.onclick=()=>{ const Q2=queue(); Q2.splice(+b.dataset.qdel,1); store('storequeue',Q2); drawHome(el); });
  const qc=$('q-clear'); if(qc) qc.onclick=()=>{ if(confirm('Vider la file « à placer » ?')){ store('storequeue',[]); drawHome(el); } };
  const nu=$('st-nu'); if(nu) nu.onclick=()=>{ const u={id:uid(), name:'Congélateur '+(S.units.length+1), kind:'Congélateur', temp:'−80 °C'}; S.units.push(u); const r={id:uid(), unitId:u.id, name:'Rack 1'}; S.racks.push(r); save(); editUnit(u); };
  const nd=$('st-nodemo'); if(nd) nd.onclick=()=>{ if(confirm('Supprimer toutes les données de démonstration ?')){ removeDemo(); drawHome(el); } };
  const dm=$('st-demo'); if(dm) dm.onclick=()=>{ loadDemo(); drawHome(el); };
  const cs=$('st-csv'); if(cs) cs.onclick=exportCSV;
  const cx=$('st-xlsx'); if(cx) cx.onclick=()=>exportCSV(null,true);
}
function sampleLine(s){ return '<div class="list-item" data-sid="'+s.id+'"><span class="dot" style="background:'+esc(s.color||'#888')+'"></span><div class="grow"><div class="t">'+(s.fav?'⭐ ':'')+esc(s.name)+'</div><div class="muted">'+esc([s.project,s.matrix,s.volume].filter(Boolean).join(' · '))+'</div><div class="muted">📍 '+esc(pathOf(s))+'</div></div></div>'; }
function editUnit(u){
  modal('<h2>❄️ Congélateur / frigo</h2><div class="row"><label class="f"><span>Nom</span><input id="eu-n" value="'+esc(u.name)+'"></label></div><div class="row"><label class="f"><span>Type</span><select id="eu-k">'+['Congélateur','Réfrigérateur','Azote liquide','Armoire','Autre'].map(k=>'<option'+(u.kind===k?' selected':'')+'>'+k+'</option>').join('')+'</select></label><label class="f"><span>Température</span><input id="eu-t" value="'+esc(u.temp||'')+'"></label></div>'+
    '<div class="actions"><button class="b p" id="eu-ok">Enregistrer</button><button class="b d" id="eu-del">Supprimer</button><button class="b right" data-close>Annuler</button></div>', ()=>{
    $('eu-ok').onclick=()=>{ u.name=$('eu-n').value.trim()||u.name; u.kind=$('eu-k').value; u.temp=$('eu-t').value; save(); closeModal(); draw(); };
    $('eu-del').onclick=()=>{ const racks=S.racks.filter(r=>r.unitId===u.id); const boxes=S.boxes.filter(b=>racks.some(r=>r.id===b.rackId)); const n=S.samples.filter(s=>boxes.some(b=>b.id===s.boxId)&&s.status!=='retiré').length;
      if(n){ toast('Vide d\'abord ce congélateur ('+n+' échantillon(s))'); return; } if(confirm('Supprimer « '+u.name+' » ?')){ S.boxes=S.boxes.filter(b=>!boxes.includes(b)); S.racks=S.racks.filter(r=>!racks.includes(r)); S.units=S.units.filter(x=>x!==u); save(); closeModal(); draw(); } };
  });
}
function editRack(r){
  modal('<h2>Rack / étagère</h2><div class="row"><label class="f"><span>Nom</span><input id="er-n" value="'+esc(r.name)+'"></label><label class="f"><span>Dans</span><select id="er-u">'+S.units.map(u=>'<option value="'+u.id+'"'+(u.id===r.unitId?' selected':'')+'>'+esc(u.name)+'</option>').join('')+'</select></label></div>'+
    '<div class="actions"><button class="b p" id="er-ok">Enregistrer</button><button class="b d" id="er-del">Supprimer</button><button class="b right" data-close>Annuler</button></div>', ()=>{
    $('er-ok').onclick=()=>{ r.name=$('er-n').value.trim()||r.name; r.unitId=$('er-u').value; save(); closeModal(); draw(); };
    $('er-del').onclick=()=>{ const boxes=S.boxes.filter(b=>b.rackId===r.id); if(boxes.some(b=>inBox(b).length)){ toast('Vide d\'abord les boîtes de ce rack'); return; } if(confirm('Supprimer « '+r.name+' » et ses boîtes vides ?')){ S.boxes=S.boxes.filter(b=>!boxes.includes(b)); S.racks=S.racks.filter(x=>x!==r); save(); closeModal(); draw(); } };
  });
}
function editBox(b,isNew){
  const n=inBox(b).length;
  modal('<h2>📦 Boîte</h2><div class="row"><label class="f"><span>Nom</span><input id="eb-n" value="'+esc(b.name)+'"></label><label class="f" style="flex:0 0 60px"><span>Couleur</span><input type="color" id="eb-c" value="'+esc(b.color||'#1f6feb')+'"></label></div>'+
    '<div class="row"><label class="f"><span>Format</span><select id="eb-f">'+Object.keys(BOXF).map(k=>'<option'+(BOXF[k][0]===b.rows&&BOXF[k][1]===b.cols?' selected':'')+'>'+k+'</option>').join('')+'<option value="custom"'+(!Object.values(BOXF).some(([r,c])=>r===b.rows&&c===b.cols)?' selected':'')+'>personnalisé</option></select></label><label class="f sm"><span>Lignes</span><input id="eb-r" inputmode="numeric" value="'+b.rows+'"></label><label class="f sm"><span>Colonnes</span><input id="eb-co" inputmode="numeric" value="'+b.cols+'"></label></div>'+
    '<div class="row"><label class="f"><span>Rack</span><select id="eb-rk">'+S.racks.map(r=>{ const u=S.units.find(x=>x.id===r.unitId); return '<option value="'+r.id+'"'+(r.id===b.rackId?' selected':'')+'>'+esc((u?u.name+' › ':'')+r.name)+'</option>'; }).join('')+'</select></label></div>'+
    (n?'<div class="muted">'+n+' échantillon(s) dans la boîte : on ne peut pas la réduire en dessous des positions occupées.</div>':'')+
    '<div class="actions"><button class="b p" id="eb-ok">Enregistrer</button>'+(isNew?'':'<button class="b d" id="eb-del">Supprimer</button>')+'<button class="b right" data-close>'+(isNew?'Plus tard':'Annuler')+'</button></div>', ()=>{
    $('eb-f').onchange=e=>{ const f=BOXF[e.target.value]; if(f){ $('eb-r').value=f[0]; $('eb-co').value=f[1]; } };
    $('eb-ok').onclick=()=>{ const R=Math.round(num($('eb-r').value)), C=Math.round(num($('eb-co').value)); if(!(R>0&&R<=26&&C>0&&C<=30)){ toast('Format invalide'); return; }
      if(inBox(b).some(s=>s.row>=R||s.col>=C)){ toast('Des échantillons sont hors de ce format'); return; }
      b.name=$('eb-n').value.trim()||b.name; b.color=$('eb-c').value; b.rows=R; b.cols=C; b.rackId=$('eb-rk').value; save(); closeModal(); draw(); };
    const d=$('eb-del'); if(d) d.onclick=()=>{ if(inBox(b).length){ toast('Vide d\'abord la boîte'); return; } if(confirm('Supprimer la boîte « '+b.name+' » ?')){ S.boxes=S.boxes.filter(x=>x!==b); save(); closeModal(); view.box=null; draw(); } };
  });
}
function drawBox(el,b){
  const {rack,unit}=unitOf(b); const n=inBox(b).length; const Q=queue();
  const cw=Math.max(26,Math.min(62,Math.floor((Math.min(window.innerWidth-60,700)-22-3*b.cols)/b.cols)));
  const hits=view.q? new Set(inBox(b).filter(s=>norm(s.name+' '+s.project).includes(norm(view.q))).map(s=>s.id)) : null;
  let g='<div class="box-grid" style="grid-template-columns:18px repeat('+b.cols+','+cw+'px);font-size:'+Math.max(8,Math.min(11,cw/4.2))+'px"><div></div>';
  for(let c=0;c<b.cols;c++) g+='<div class="hd">'+(c+1)+'</div>';
  for(let r=0;r<b.rows;r++){ g+='<div class="hd">'+rowLetter(r)+'</div>'; for(let c=0;c<b.cols;c++){ const s=at(b,r,c); const k=r+','+c;
    g+='<button class="pos'+(s?' full':'')+(view.sel.has(k)?' sel':'')+(s&&hits&&hits.has(s.id)?' hit':'')+'" data-rc="'+k+'" style="'+(s?'background:'+esc(s.color||'#3cc79a'):'')+'" title="'+esc(rowLetter(r)+(c+1)+(s?' — '+s.name:''))+'">'+(s?(s.fav?'⭐':'')+esc(s.name):'<span class="muted">'+(r*b.cols+c+1)+'</span>')+'</button>'; } }
  g+='</div>';
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="bx-back">‹ Rangement</button><span class="muted">'+esc((unit?unit.name:'')+' › '+(rack?rack.name:''))+'</span></div>'+
    '<div class="flex" style="margin-top:10px"><h2 style="margin:0"><span class="dot" style="background:'+esc(b.color)+'"></span> '+esc(b.name)+'</h2><span class="tag mut">'+n+' / '+(b.rows*b.cols)+'</span><button class="b s right" id="bx-edit">✎ Boîte</button></div>'+
    '<div class="row" style="margin-top:10px"><input id="bx-q" type="search" placeholder="Surligner…" value="'+esc(view.q)+'" style="max-width:220px"><label class="flex" style="align-items:center"><input type="checkbox" id="bx-multi"'+(view.multi?' checked':'')+' style="margin:0"> Sélection multiple</label></div>'+
    (view.multi&&view.sel.size? '<div class="msg info">'+view.sel.size+' position(s) sélectionnée(s) <button class="b s" id="bx-move">Déplacer vers…</button> <button class="b s" id="bx-out">Retirer</button> <button class="b s" id="bx-fav">⭐</button> <button class="b s" id="bx-none">Désélectionner</button></div>':'')+
    (Q.length?'<div class="msg warn">📥 '+Q.length+' échantillon(s) à placer. <button class="b s" id="bx-placeq">Placer dans les positions libres de cette boîte</button></div>':'')+
    '<div class="tablewrap">'+g+'</div><div class="muted" style="margin-top:8px">'+(view.multi?'Touche les positions à sélectionner.':'Touche une position vide pour ajouter un échantillon, une position occupée pour ouvrir sa fiche.')+'</div>'+
    '<div class="actions"><button class="b" id="bx-print">🖨 Imprimer le plan de boîte</button><button class="b" id="bx-csv">⬇ CSV de la boîte</button></div></div>';
  $('bx-back').onclick=()=>{ view.box=null; view.sel.clear(); draw(); };
  $('bx-edit').onclick=()=>editBox(b,false);
  $('bx-q').oninput=e=>{ view.q=e.target.value; const p=e.target.selectionStart; drawBox(el,b); $('bx-q').focus(); $('bx-q').setSelectionRange(p,p); };
  $('bx-multi').onchange=e=>{ view.multi=e.target.checked; view.sel.clear(); drawBox(el,b); };
  el.querySelectorAll('[data-rc]').forEach(p=>p.onclick=()=>{ const [r,c]=p.dataset.rc.split(',').map(Number); const s=at(b,r,c);
    if(view.multi){ if(!s) return; const k=p.dataset.rc; view.sel.has(k)? view.sel.delete(k) : view.sel.add(k); drawBox(el,b); return; }
    if(s) sheet(s); else sheet(newSample({boxId:b.id, row:r, col:c, color:b.color||'#3cc79a'}), true); });
  const selS=()=>[...view.sel].map(k=>{ const [r,c]=k.split(',').map(Number); return at(b,r,c); }).filter(Boolean);
  const mv=$('bx-move'); if(mv) mv.onclick=()=>moveDialog(selS());
  const ot=$('bx-out'); if(ot) ot.onclick=()=>{ const L=selS(); const why=prompt('Retirer '+L.length+' échantillon(s). Motif (utilisé, envoyé, détruit…) :','utilisé'); if(why==null) return; L.forEach(s=>{ s.status='retiré'; hist(s,'retiré de '+pathOf(Object.assign({},s,{status:''}))+' — '+why); }); save(); view.sel.clear(); drawBox(el,b); toast(L.length+' échantillon(s) retiré(s)'); };
  const fv=$('bx-fav'); if(fv) fv.onclick=()=>{ selS().forEach(s=>s.fav=!s.fav); save(); drawBox(el,b); };
  const nn=$('bx-none'); if(nn) nn.onclick=()=>{ view.sel.clear(); drawBox(el,b); };
  const pq=$('bx-placeq'); if(pq) pq.onclick=()=>{ const Q2=queue(), free=freePos(b); let k=0; while(Q2.length && k<free.length){ const x=Q2.shift(); const [r,c]=free[k++]; const s=newSample({name:x.name, project:x.project||'', comment:x.comment||'', color:x.color||b.color, date:x.date||todayISO(), boxId:b.id, row:r, col:c}); hist(s,'placé (depuis '+(x.from||'file')+')'); S.samples.push(s); } store('storequeue',Q2); save(); drawBox(el,b); toast(k+' échantillon(s) placé(s)'+(Q2.length?' — '+Q2.length+' restant(s) (boîte pleine)':'')); };
  $('bx-print').onclick=()=>printDoc('Plan de boîte — '+b.name, '<p>'+esc((unit?unit.name:'')+' › '+(rack?rack.name:''))+' · '+n+' / '+(b.rows*b.cols)+' positions</p>'+g.replace(/<button/g,'<div').replace(/<\/button>/g,'</div>')+'<h2>Contenu</h2><table><thead><tr><th>Position</th><th>Échantillon</th><th>Projet</th><th>Matrice</th><th>Volume</th><th>Date</th></tr></thead><tbody>'+inBox(b).sort((x,y)=>x.row-y.row||x.col-y.col).map(s=>'<tr><td>'+rowLetter(s.row)+(s.col+1)+'</td><td>'+esc(s.name)+'</td><td>'+esc(s.project)+'</td><td>'+esc(s.matrix)+'</td><td>'+esc(s.volume)+'</td><td>'+frDate(s.date)+'</td></tr>').join('')+'</tbody></table>');
  $('bx-csv').onclick=()=>exportCSV(inBox(b));
}
function sheet(s,isNew){
  const F=(k,l,t)=>'<label class="f"><span>'+l+'</span><input id="sm-'+k+'" '+(t==='date'?'type="date" ':'')+'value="'+esc(s[k]??'')+'"></label>';
  modal('<h2>'+(isNew?'＋ Nouvel échantillon':'🧊 '+esc(s.name))+'</h2><div class="muted" style="margin-bottom:8px">📍 '+esc(isNew?pathOf(Object.assign({},s,{status:''})):pathOf(s))+'</div>'+
    '<div class="row">'+F('name','Nom / code')+'<label class="f" style="flex:0 0 60px"><span>Couleur</span><input type="color" id="sm-color" value="'+esc(s.color||'#3cc79a')+'"></label></div>'+
    '<div class="row">'+F('project','Projet / étude')+F('matrix','Matrice')+'</div>'+
    '<div class="row">'+F('date','Date','date')+F('volume','Volume / quantité')+F('aliquots','Nb d\'aliquotes')+'</div>'+
    '<div class="row">'+F('by','Préparé par')+'</div><label class="f"><span>Commentaire</span><textarea id="sm-comment" rows="2">'+esc(s.comment||'')+'</textarea></label>'+
    (isNew?'<label class="flex" style="margin-top:8px"><input type="checkbox" id="sm-multi"> Créer aussi <input id="sm-n" inputmode="numeric" value="2" style="width:60px;padding:3px 6px"> aliquotes (positions libres suivantes, suffixe -1, -2…)</label>':'')+
    (!isNew&&s.hist&&s.hist.length?'<details><summary>Historique ('+s.hist.length+')</summary><div class="muted">'+s.hist.map(h=>frDateTime(h.ts)+' : '+esc(h.a)).join('<br>')+'</div></details>':'')+
    '<div class="actions"><button class="b p" id="sm-ok">Enregistrer</button>'+(isNew?'':'<button class="b" id="sm-fav">'+(s.fav?'⭐ Favori':'☆ Favori')+'</button>'+(s.status==='retiré'?'<button class="b" id="sm-back">↩ Remettre en stock</button>':'<button class="b" id="sm-move">Déplacer</button><button class="b" id="sm-out">📤 Retirer</button>')+'<button class="b d" id="sm-del">🗑</button>')+'<button class="b right" data-close>Annuler</button></div>', ()=>{
    const read=()=>{ ['name','project','matrix','date','volume','aliquots','by'].forEach(k=>s[k]=$('sm-'+k).value.trim()); s.comment=$('sm-comment').value.trim(); s.color=$('sm-color').value; };
    $('sm-ok').onclick=()=>{ read(); if(!s.name){ toast('Indique un nom'); return; }
      if(isNew){ hist(s,'créé en '+rowLetter(s.row)+(s.col+1)); S.samples.push(s);
        if($('sm-multi').checked){ const n=Math.round(num($('sm-n').value)); const b=S.boxes.find(x=>x.id===s.boxId); const free=freePos(b); const base=s.name; s.name=base+'-1';
          for(let i=2;i<=n && free.length;i++){ const [r,c]=free.shift(); const a=Object.assign(clone(s),{id:uid(), name:base+'-'+i, row:r, col:c, hist:[]}); hist(a,'créé (aliquote)'); S.samples.push(a); } } }
      else hist(s,'fiche modifiée');
      save(); closeModal(); draw(); };
    if(isNew) return;
    $('sm-fav').onclick=()=>{ s.fav=!s.fav; save(); closeModal(); draw(); };
    const bk=$('sm-back'); if(bk) bk.onclick=()=>{ const b=S.boxes.find(x=>x.id===s.boxId); if(b && !at(b,s.row,s.col)){ s.status='stocké'; hist(s,'remis en stock'); save(); closeModal(); draw(); } else { closeModal(); moveDialog([s],true); } };
    const mv=$('sm-move'); if(mv) mv.onclick=()=>{ closeModal(); moveDialog([s]); };
    const ot=$('sm-out'); if(ot) ot.onclick=()=>{ const why=prompt('Motif du retrait (utilisé, envoyé, détruit…) :','utilisé'); if(why==null) return; hist(s,'retiré de '+pathOf(s)+' — '+why); s.status='retiré'; save(); closeModal(); draw(); };
    $('sm-del').onclick=()=>{ if(confirm('Supprimer « '+s.name+' » ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('sample','Échantillon : '+s.name,s); S.samples=S.samples.filter(x=>x!==s); save(); closeModal(); draw(); } };
  });
}
function moveDialog(L,restock){
  if(!L.length) return;
  modal('<h2>Déplacer '+L.length+' échantillon(s)</h2><div class="row"><label class="f"><span>Vers la boîte</span><select id="mv-b">'+S.boxes.map(b=>{ const {rack,unit}=unitOf(b); return '<option value="'+b.id+'">'+esc((unit?unit.name+' › ':'')+(rack?rack.name+' › ':'')+b.name)+' ('+freePos(b).length+' libres)</option>'; }).join('')+'</select></label></div>'+
    (L.length===1?'<div class="row"><label class="f"><span>Position (ex. B4, vide = première libre)</span><input id="mv-p" placeholder="première libre"></label></div>':'<div class="muted">Les échantillons sont placés dans les premières positions libres.</div>')+
    '<div class="actions"><button class="b p" id="mv-ok">Déplacer</button><button class="b right" data-close>Annuler</button></div>', ()=>{
    $('mv-ok').onclick=()=>{ const b=S.boxes.find(x=>x.id===$('mv-b').value); let free=freePos(b).filter(([r,c])=>!L.some(s=>s.boxId===b.id&&s.row===r&&s.col===c));
      const pi=$('mv-p'); if(pi && pi.value.trim()){ const m=pi.value.trim().toUpperCase().match(/^([A-Z])(\d+)$/); if(!m){ toast('Position non reconnue'); return; } const r=m[1].charCodeAt(0)-65, c=+m[2]-1; if(r>=b.rows||c>=b.cols||at(b,r,c)){ toast('Position occupée ou hors boîte'); return; } free=[[r,c]]; }
      if(free.length<L.length){ toast('Pas assez de positions libres ('+free.length+')'); return; }
      L.forEach((s,i)=>{ const from=s.status==='retiré'?'retiré':pathOf(s); const [r,c]=free[i]; s.boxId=b.id; s.row=r; s.col=c; s.status='stocké'; hist(s,'déplacé : '+from+' → '+pathOf(s)); });
      save(); closeModal(); view.sel.clear(); draw(); toast('Déplacé(s)'); };
  });
}
function exportCSV(list,xl){
  const L=Array.isArray(list)? list : S.samples;
  const COLS=[{k:'name',h:'Échantillon'},{k:'project',h:'Projet'},{k:'matrix',h:'Matrice'},{k:'date',h:'Date'},{k:'volume',h:'Volume'},{k:'aliquots',h:'Aliquotes'},{k:'by',h:'Préparé par'},{k:'unit',h:'Congélateur'},{k:'rack',h:'Rack'},{k:'box',h:'Boîte'},{k:'pos',h:'Position'},{k:'status',h:'Statut'},{k:'comment',h:'Commentaire'}];
  const R=L.map(s=>{ const b=S.boxes.find(x=>x.id===s.boxId); const u=b?unitOf(b):{}; return {name:s.name, project:s.project, matrix:s.matrix, date:s.date, volume:s.volume, aliquots:s.aliquots, by:s.by, unit:u.unit?u.unit.name:'', rack:u.rack?u.rack.name:'', box:b?b.name:'', pos:b?rowLetter(s.row)+(s.col+1):'', status:s.status, comment:s.comment}; });
  if(xl){ downloadXLSX('echantillons_'+todayISO(),'Échantillons',COLS.map(c=>c.h),R.map(o=>COLS.map(c=>o[c.k]??''))); return; }
  download('echantillons_'+todayISO()+'.csv', toCSV(L.map(s=>{ const b=S.boxes.find(x=>x.id===s.boxId); const u=b?unitOf(b):{}; return {name:s.name, project:s.project, matrix:s.matrix, date:s.date, volume:s.volume, aliquots:s.aliquots, by:s.by, unit:u.unit?u.unit.name:'', rack:u.rack?u.rack.name:'', box:b?b.name:'', pos:b?rowLetter(s.row)+(s.col+1):'', status:s.status, comment:s.comment}; }),
    [{k:'name',h:'Échantillon'},{k:'project',h:'Projet'},{k:'matrix',h:'Matrice'},{k:'date',h:'Date'},{k:'volume',h:'Volume'},{k:'aliquots',h:'Aliquotes'},{k:'by',h:'Préparé par'},{k:'unit',h:'Congélateur'},{k:'rack',h:'Rack'},{k:'box',h:'Boîte'},{k:'pos',h:'Position'},{k:'status',h:'Statut'},{k:'comment',h:'Commentaire'}]), 'text/csv;charset=utf-8');
}
TRASH_RESTORE.sample=d=>{ if(S.samples.some(x=>x.id===d.id)) return; const b=S.boxes.find(x=>x.id===d.boxId); if(b && d.status!=='retiré' && at(b,d.row,d.col)){ d.status='retiré'; hist(d,'restauré depuis la corbeille (position occupée : mis dans « retirés »)'); } S.samples.push(d); save(); draw(); };
registerTool({id:'echantillons', name:'Rangement des échantillons', fam:'stock', icon:'🧊', desc:'Congélateurs, racks, boîtes, positions', kw:'rangement echantillons congelateur frigo rack boite position stockage aliquote -80 biobanque',
  render, onShow:()=>draw(), study:true,
  badge:()=>{ const n=queue().length; return n?{n, cls:'warn'}:null; },
  help:'<p>Arborescence <b>congélateur / frigo → rack → boîte → position</b>. Touche une position vide pour créer un échantillon (avec option « aliquotes » qui remplit les positions libres suivantes), une position occupée pour ouvrir sa fiche (projet, matrice, date, volume, aliquotes, préparé par, commentaire, couleur, historique).</p><p>Sélection multiple pour déplacer, retirer ou mettre en favori plusieurs échantillons. Les échantillons retirés gardent leur historique (onglet « Retirés »). Recherche, favoris, impression du plan de boîte, export CSV.</p><p>Des données de <b>démonstration</b> sont chargées au premier lancement : supprime-les quand tu as compris le principe. Les échantillons envoyés depuis l\'égaliseur arrivent dans « À placer ».</p>'});
addSearch(q=>S.samples.filter(s=>norm([s.name,s.project,s.matrix].join(' ')).includes(q)).slice(0,8).map(s=>({kind:'Échantillon', title:s.name, sub:pathOf(s), icon:'🧊', fam:'stock', open:()=>{ go('echantillons'); view.box=s.status!=='retiré'&&s.boxId?s.boxId:null; view.q=s.name; draw(); }})));
window.Storage2={S:()=>S, freePos, pathOf};
})();
