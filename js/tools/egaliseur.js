/* Égaliseur de concentrations : ramener des échantillons à la même concentration / quantité, ou normaliser par masse de tissu */
'use strict';
(function(){
const ROLES=['Échantillon','Contrôle positif','Contrôle négatif','Normalisation','Blanc','QC'];
const XU={'ng/µL':1,'µg/µL':1000};
const UNITS=Object.keys(MASS_U).concat(Object.keys(XU), Object.keys(MOL_U), ['u.a.']);
let runs=load('runs',[]);
const saveRuns=()=>store('runs',runs);
let view={id:null, showArch:false, edit:null};
function cU(v,u,mw){ if(u in XU) return v*XU[u]; return toUg(v,u,mw); }
function ratio(ci,ui,ct,ut,mw){ if(ui===ut) return ci/ct; const a=cU(ci,ui,mw), b=cU(ct,ut,mw); return a/b; } /* Ci/Ct */
function newRun(){ return {id:uid(), name:'Run du '+frDate(todayISO()), date:todayISO(), mode:'conc', ct:'1', ut:'µg/mL', vf:'100', q:'1', qu:'µg', ratio:'20', basis:'mg', maxv:'1500', mw:'', minPip:String(settings.minPip), diluent:settings.solvent, samples:[], archived:false}; }
function compute(r){
  const minP=num(r.minPip)||settings.minPip, mw=num(r.mw), out=[];
  r.samples.forEach(s=>{
    const o={s}; const ci=num(s.c);
    if(r.mode==='norm'){
      const a=num(s.amt), k=num(r.ratio);
      if(!(a>0)||!(k>0)){ o.err='masse / volume ?'; }
      else { o.vsol=a*k; if(num(r.maxv)>0 && o.vsol>num(r.maxv)) o.warn='dépasse '+fmt(num(r.maxv))+' µL (tube)'; if(o.vsol<minP) o.warn='volume < '+fmt(minP)+' µL'; }
    } else if(!(ci>0)){ o.err='concentration ?'; }
    else if(r.mode==='conc'){
      const ct=num(r.ct), vf=num(r.vf); const R=ratio(ci,s.unit||r.ut,ct,r.ut,mw);
      if(!(R>0)) o.err= 'unités incompatibles'+((isMolar(s.unit)||isMolar(r.ut))&&!(mw>0)?' (M ?)':'');
      else if(R<1-1e-9){ o.err='trop dilué (×'+fmt(R,3)+' de la cible)'; o.vs=vf; o.vd=0; }
      else { o.vs=vf/R; o.vd=vf-o.vs; if(o.vs<minP-1e-9){ const f=Math.pow(10,Math.ceil(Math.log10(minP/o.vs))); o.warn='prélèvement < '+fmt(minP)+' µL → prédiluer au 1/'+fmt(f)+' (puis '+fmtVol(o.vs*f)+') ou viser '+fmtVol(minP*R)+' au total'; } }
    } else if(r.mode==='qty'){
      const q=num(r.q)*({ng:1e-3,'µg':1,mg:1000}[r.qu]||1); const c=cU(ci,s.unit||r.ut,mw); /* µg/mL */
      if(!(c>0)) o.err='unité ?'; else { o.vs=q/c*1000; const vf=num(r.vf); if(vf>0){ o.vd=vf-o.vs; if(o.vd<0) o.err='volume nécessaire '+fmtVol(o.vs)+' > volume final'; } if(o.vs<minP-1e-9) o.warn='prélèvement < '+fmt(minP)+' µL'; }
    }
    out.push(o);
  });
  return out;
}
function render(el){ el.innerHTML='<div id="eg-main"></div>'; draw(); }
function draw(){ const el=$('eg-main'); if(!el) return; const r=runs.find(x=>x.id===view.id); if(r) drawRun(el,r); else drawList(el); }
function drawList(el){
  const L=runs.filter(r=>!!r.archived===view.showArch);
  el.innerHTML='<div class="card"><div class="flex"><h2 style="margin:0">🧮 Runs d\'égalisation</h2><button class="b p right" id="eg-new">+ Nouveau run</button></div>'+
    '<div class="chips" style="margin-top:10px"><button class="chip'+(!view.showArch?' on':'')+'" data-a="0">En cours</button><button class="chip'+(view.showArch?' on':'')+'" data-a="1">Archivés ('+runs.filter(r=>r.archived).length+')</button></div>'+
    (L.length? L.map(r=>'<div class="list-item" data-id="'+r.id+'"><span class="ic fam-labo" style="width:38px;height:38px;font-size:19px">🧮</span><div class="grow"><div class="t">'+esc(r.name)+'</div><div class="muted">'+frDate(r.date)+' · '+r.samples.length+' échantillon(s) · '+({conc:'même concentration',qty:'même quantité',norm:'normalisation masse/volume'}[r.mode])+'</div></div><span class="muted">›</span></div>').join('')
      : '<div class="empty">'+(view.showArch?'Aucun run archivé.':'Aucun run. Crée un run, puis ajoute les échantillons avec leur concentration mesurée.')+'</div>')+'</div>';
  $('eg-new').onclick=()=>{ const r=newRun(); runs.unshift(r); saveRuns(); view.id=r.id; draw(); };
  el.querySelectorAll('[data-a]').forEach(c=>c.onclick=()=>{ view.showArch=c.dataset.a==='1'; draw(); });
  el.querySelectorAll('.list-item').forEach(it=>it.onclick=()=>{ view.id=it.dataset.id; view.edit=null; draw(); window.scrollTo({top:0}); });
}
function uOpts(cur){ return UNITS.map(u=>'<option'+(u===cur?' selected':'')+'>'+u+'</option>').join(''); }
function resultTable(r,res,print){
  const norm=r.mode==='norm';
  const stTag=o=>o.err?'<span class="tag bad">'+esc(o.err)+'</span>':o.warn?'<span class="tag warn" style="white-space:normal">'+esc(o.warn)+'</span>':'<span class="tag ok">OK</span>';
  return '<div class="tablewrap"><table><thead><tr>'+(print?'<th class="chk">✓</th>':'')+'<th>Échantillon</th>'+(print?'<th class="n">'+(norm?(r.basis==='mg'?'Masse (mg)':'Volume (µL)'):'Mesuré')+'</th>':'')+
    (norm?'<th class="n">Solvant à ajouter</th>':'<th class="n">Prélever</th><th class="n">+ '+esc(r.diluent||'diluant')+'</th>')+(print?'<th>Remarque</th>':'')+'</tr></thead><tbody>'+
    res.map((o,i)=>{ const s=o.s; return '<tr data-i="'+i+'"'+(print?'':' style="cursor:pointer"')+'>'+(print?'<td class="chk">☐</td>':'')+
      '<td><div class="flex" style="gap:6px;flex-wrap:nowrap"><span class="dot" style="background:'+esc(s.color||'#888')+'"></span><b>'+esc(s.name)+'</b></div>'+
      '<div class="muted">'+(print?'':(norm?fmt(num(s.amt))+' '+(r.basis==='mg'?'mg':'µL'):fmt(num(s.c))+' '+esc(s.unit||r.ut))+' · ')+esc(s.role||'Échantillon')+(s.comment?' · '+esc(s.comment):'')+'</div>'+(print?'':'<div>'+stTag(o)+'</div>')+'</td>'+
      (print?'<td class="n">'+(norm?fmt(num(s.amt)):fmt(num(s.c))+' '+esc(s.unit||r.ut))+'</td>':'')+
      (norm? '<td class="n"><b>'+(isFinite(o.vsol)?fmtVol(o.vsol):'—')+'</b><div class="muted">'+(isFinite(o.vsol)?esc(pip(o.vsol)):'')+'</div></td>'
           : '<td class="n"><b>'+(isFinite(o.vs)&&!o.err?fmtVol(o.vs):'—')+'</b><div class="muted">'+(isFinite(o.vs)&&!o.err?esc(pip(o.vs)):'')+'</div></td><td class="n">'+(isFinite(o.vd)&&!o.err?fmtVol(o.vd):'—')+'<div class="muted">'+(isFinite(o.vd)&&o.vd>0&&!o.err?esc(pip(o.vd)):'')+'</div></td>')+
      (print?'<td>'+esc(o.err||o.warn||'OK')+'</td>':'')+'</tr>'; }).join('')+'</tbody></table></div>';
}
function drawRun(el,r){
  const res=compute(r); const E=view.edit; const s0=E!=null? r.samples[E] : null;
  const nb=res.filter(o=>o.err).length, nw=res.filter(o=>!o.err&&o.warn).length;
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="eg-back">‹ Runs</button>'+(r.archived?'<span class="tag mut">archivé</span>':'')+'</div>'+
    '<div class="row" style="margin-top:12px"><label class="f" style="flex:2"><span>Nom du run</span><input data-r="name" value="'+esc(r.name)+'"></label><label class="f"><span>Date</span><input type="date" data-r="date" value="'+esc(r.date)+'"></label></div>'+
    '<div class="seg">'+[['conc','Même concentration'],['qty','Même quantité'],['norm','Normaliser (tissu / volume)']].map(([v,l])=>'<label><input type="radio" name="eg-mode" value="'+v+'"'+(r.mode===v?' checked':'')+'>'+l+'</label>').join('')+'</div>'+
    (r.mode==='conc'?'<div class="row"><label class="f"><span>Concentration finale visée</span><input data-r="ct" inputmode="decimal" value="'+esc(r.ct)+'"></label><label class="f unit"><span>&nbsp;</span><select data-r="ut">'+uOpts(r.ut)+'</select></label><label class="f"><span>Volume final par échantillon (µL)</span><input data-r="vf" inputmode="decimal" value="'+esc(r.vf)+'"></label></div>':'')+
    (r.mode==='qty'?'<div class="row"><label class="f"><span>Quantité visée par échantillon</span><input data-r="q" inputmode="decimal" value="'+esc(r.q)+'"></label><label class="f unit"><span>&nbsp;</span><select data-r="qu">'+['ng','µg','mg'].map(u=>'<option'+(u===r.qu?' selected':'')+'>'+u+'</option>').join('')+'</select></label><label class="f"><span>Compléter à (µL, optionnel)</span><input data-r="vf" inputmode="decimal" value="'+esc(r.vf)+'"></label><label class="f unit"><span>Unité des mesures</span><select data-r="ut">'+uOpts(r.ut)+'</select></label></div>':'')+
    (r.mode==='norm'?'<div class="row"><label class="f"><span>Base</span><select data-r="basis"><option value="mg"'+(r.basis==='mg'?' selected':'')+'>Masse de tissu (mg)</option><option value="µL"'+(r.basis==='µL'?' selected':'')+'>Volume de fluide (µL)</option></select></label><label class="f"><span>Solvant d\'extraction (µL par '+(r.basis==='mg'?'mg':'µL')+')</span><input data-r="ratio" inputmode="decimal" value="'+esc(r.ratio)+'"></label><label class="f"><span>Volume max du tube (µL)</span><input data-r="maxv" inputmode="decimal" value="'+esc(r.maxv)+'"></label></div>':'')+
    '<div class="row"><label class="f"><span>'+(r.mode==='norm'?'Solvant d\'extraction':'Diluant')+'</span><input data-r="diluent" value="'+esc(r.diluent)+'"></label><label class="f sm" style="flex:0 0 130px"><span>Vol. min pipeté (µL)</span><input data-r="minPip" inputmode="decimal" value="'+esc(r.minPip)+'"></label>'+(r.mode!=='norm'?'<label class="f sm" style="flex:0 0 120px"><span>M (g/mol, si molaire)</span><input data-r="mw" inputmode="decimal" value="'+esc(r.mw)+'"></label>':'')+'</div></div>'+
    '<div class="card"><h2>'+(s0?'✎ Modifier l\'échantillon':'＋ Ajouter un échantillon')+'</h2>'+
    '<div class="row"><label class="f" style="flex:2"><span>Nom</span><input id="es-name" value="'+esc(s0?s0.name:'')+'" placeholder="ex. Foie-03"></label>'+
    (r.mode==='norm'? '<label class="f"><span>'+(r.basis==='mg'?'Masse (mg)':'Volume (µL)')+'</span><input id="es-amt" inputmode="decimal" value="'+esc(s0?s0.amt:'')+'"></label>'
      : '<label class="f"><span>Concentration mesurée</span><input id="es-c" inputmode="decimal" value="'+esc(s0?s0.c:'')+'"></label><label class="f unit"><span>&nbsp;</span><select id="es-u">'+uOpts(s0?s0.unit:r.ut)+'</select></label>')+'</div>'+
    '<div class="row"><label class="f"><span>Rôle</span><input id="es-role" list="eg-roles" value="'+esc(s0?s0.role:'Échantillon')+'"></label><datalist id="eg-roles">'+ROLES.map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist>'+
    '<label class="f" style="flex:0 0 60px"><span>Couleur</span><input type="color" id="es-col" value="'+esc(s0?s0.color:PALETTE[r.samples.length%PALETTE.length])+'"></label><label class="f" style="flex:2"><span>Commentaire</span><input id="es-com" value="'+esc(s0?s0.comment||'':'')+'"></label></div>'+
    '<div class="actions" style="margin-top:4px">'+(s0?'<button class="b p" id="es-ok">✓ Enregistrer</button><button class="b" id="es-cancel">Annuler</button><button class="b d" id="es-rm">Retirer du run</button>':'<button class="b p" id="es-next">✓ Enregistrer et ajouter un autre</button><button class="b" id="es-paste">📋 Coller une liste (Excel / CSV)</button>')+'</div></div>'+
    '<div class="card"><h2>Plan de dilution ('+r.samples.length+')</h2>'+
    (r.samples.length? (nb?msg('bad',nb+' échantillon(s) impossible(s) à préparer tel(s) quel(s).'):'')+(nw?msg('warn',nw+' avertissement(s) : voir sous le nom de l\'échantillon.'):'')+resultTable(r,res,false)+'<div class="muted">Clique sur une ligne pour la modifier.</div>' : '<div class="empty">Ajoute des échantillons ci-dessus.</div>')+
    '<div class="actions"><button class="b" id="eg-print">🖨 Imprimer</button><button class="b" id="eg-csv">⬇ CSV</button><button class="b" id="eg-xlsx">⬇ Excel</button><button class="b" id="eg-log">📝 Journal</button>'+
    (toolById('plaque')?'<button class="b" id="eg-plate">→ Plaque</button>':'')+(toolById('echantillons')?'<button class="b" id="eg-store">→ Rangement</button>':'')+
    '<button class="b" id="eg-dup">⧉ Dupliquer</button><button class="b" id="eg-arch">'+(r.archived?'↩ Désarchiver':'🗄 Archiver')+'</button><button class="b d" id="eg-del">🗑 Supprimer</button></div></div>';
  const sv=()=>saveRuns();
  el.querySelectorAll('[data-r]').forEach(i=>i.addEventListener(i.tagName==='SELECT'?'change':'input',()=>{ r[i.dataset.r]=i.value; sv(); if(i.tagName==='SELECT'||i.type==='date') drawRun(el,r); else refresh(); }));
  el.querySelectorAll('input[name=eg-mode]').forEach(x=>x.onchange=()=>{ r.mode=x.value; sv(); drawRun(el,r); });
  function refresh(){ const card=el.querySelectorAll('.card')[2]; const res2=compute(r); const tw=card.querySelector('.tablewrap'); if(tw){ tw.outerHTML=resultTable(r,res2,false); bindRows(); } }
  function readForm(){ const name=$('es-name').value.trim(); if(!name){ toast('Indique un nom'); return null; }
    const s={id:s0?s0.id:uid(), name, role:$('es-role').value.trim()||'Échantillon', color:$('es-col').value, comment:$('es-com').value.trim()};
    if(r.mode==='norm') s.amt=$('es-amt').value, s.c=s0?s0.c:'', s.unit=s0?s0.unit:r.ut; else { s.c=$('es-c').value; s.unit=$('es-u').value; s.amt=s0?s0.amt:''; }
    return s; }
  if(s0){ $('es-ok').onclick=()=>{ const s=readForm(); if(!s) return; r.samples[E]=s; view.edit=null; sv(); drawRun(el,r); }; $('es-cancel').onclick=()=>{ view.edit=null; drawRun(el,r); }; $('es-rm').onclick=()=>{ r.samples.splice(E,1); view.edit=null; sv(); drawRun(el,r); toast('« '+s0.name+' » retiré'); }; }
  else { const nx=()=>{ const s=readForm(); if(!s) return; r.samples.push(s); sv(); drawRun(el,r); $('es-name').focus(); };
    $('es-next').onclick=nx; ['es-name','es-c','es-amt','es-com'].forEach(id=>{ const i=$(id); if(i) i.onkeydown=e=>{ if(e.key==='Enter') nx(); }; });
    $('es-paste').onclick=()=>pasteDialog(r); }
  function bindRows(){
    el.querySelectorAll('tr[data-i]').forEach(tr=>tr.onclick=e=>{ view.edit=+tr.dataset.i; drawRun(el,r); window.scrollTo({top:el.querySelectorAll('.card')[1].offsetTop-60,behavior:'smooth'}); });
  }
  bindRows();
  $('eg-back').onclick=()=>{ view.id=null; view.edit=null; draw(); };
  const desc=()=> r.mode==='conc'? 'Cible '+fmt(num(r.ct))+' '+r.ut+' dans '+fmtVol(num(r.vf)) : r.mode==='qty'? 'Quantité '+fmt(num(r.q))+' '+r.qu+(num(r.vf)>0?' complétée à '+fmtVol(num(r.vf)):'') : fmt(num(r.ratio))+' µL de '+r.diluent+' par '+r.basis;
  $('eg-print').onclick=()=>printDoc('Égalisation — '+r.name, '<p>'+esc(desc())+' · diluant : '+esc(r.diluent)+' · '+frDate(r.date)+'</p>'+resultTable(r,compute(r),true)+'<div class="sign"><div>Préparé par :</div><div>Vérifié par :</div></div>');
  $('eg-csv').onclick=()=>{ const rs=compute(r).map(o=>({name:o.s.name, role:o.s.role, c:o.s.c, unit:o.s.unit, amt:o.s.amt, vs:isFinite(o.vs)?fmtIn(o.vs,4):'', vd:isFinite(o.vd)?fmtIn(o.vd,4):'', vsol:isFinite(o.vsol)?fmtIn(o.vsol,4):'', rem:o.err||o.warn||'OK', com:o.s.comment}));
    download('egalisation_'+fileSafe(r.name)+'.csv', toCSV(rs,[{k:'name',h:'Échantillon'},{k:'role',h:'Rôle'},{k:'c',h:'Concentration'},{k:'unit',h:'Unité'},{k:'amt',h:'Masse/volume'},{k:'vs',h:'Vol. échantillon (µL)'},{k:'vd',h:'Vol. diluant (µL)'},{k:'vsol',h:'Vol. solvant (µL)'},{k:'rem',h:'Remarque'},{k:'com',h:'Commentaire'}]),'text/csv;charset=utf-8'); };
  $('eg-xlsx').onclick=()=>downloadXLSX('egalisation_'+fileSafe(r.name),'Égalisation',['Échantillon','Rôle','Concentration','Unité','Masse/volume','Vol. échantillon (µL)','Vol. diluant (µL)','Vol. solvant (µL)','Remarque','Commentaire'],compute(r).map(o=>[o.s.name,o.s.role,isFinite(num(o.s.c))?num(o.s.c):'',o.s.unit,isFinite(num(o.s.amt))?num(o.s.amt):'',isFinite(o.vs)?+o.vs.toPrecision(5):'',isFinite(o.vd)?+o.vd.toPrecision(5):'',isFinite(o.vsol)?+o.vsol.toPrecision(5):'',o.err||o.warn||'OK',o.s.comment||'']));
  $('eg-log').onclick=()=>journalAdd('Égalisation', r.name, r.name+' : '+desc()+' — '+r.samples.length+' échantillon(s)');
  const pl=$('eg-plate'); if(pl) pl.onclick=()=>{ store('handoff_plate',{from:r.name, samples:r.samples.map(s=>({name:s.name, role:s.role}))}); go('plaque',{from:'egaliseur'}); };
  const stb=$('eg-store'); if(stb) stb.onclick=()=>{ const q=load('storequeue',[]); r.samples.forEach(s=>q.push({name:s.name, project:studyInfo().name||r.name, comment:s.comment, color:s.color, date:r.date, from:r.name})); store('storequeue',q); toast(r.samples.length+' échantillon(s) envoyé(s) au rangement (à placer)'); go('echantillons'); };
  $('eg-dup').onclick=()=>{ const d=clone(r); d.id=uid(); d.name=r.name+' (copie)'; d.archived=false; runs.unshift(d); sv(); view.id=d.id; draw(); };
  $('eg-arch').onclick=()=>{ r.archived=!r.archived; sv(); view.id=null; draw(); toast(r.archived?'Run archivé':'Run désarchivé'); };
  $('eg-del').onclick=()=>{ if(confirm('Supprimer le run « '+r.name+' » ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('run','Run : '+r.name,r); runs=runs.filter(x=>x!==r); sv(); view.id=null; draw(); } };
}
function pasteDialog(r){
  modal('<h2>📋 Coller une liste</h2><div class="muted">Copie depuis Excel (ou CSV avec ; ) : une ligne par échantillon. Colonnes : <b>nom</b>, <b>'+(r.mode==='norm'?'masse/volume':'concentration')+'</b>, unité (optionnelle), rôle (optionnel), commentaire (optionnel). Une ligne d\'en-tête est ignorée si la 2ᵉ colonne n\'est pas un nombre.</div>'+
    '<textarea id="pa-t" rows="10" style="margin-top:10px" placeholder="Foie-01\t12,5\nFoie-02\t9,8"></textarea><div id="pa-prev" class="muted"></div>'+
    '<div class="actions"><button class="b p" id="pa-ok">Importer</button><button class="b" id="pa-file">Depuis un fichier CSV…</button><button class="b right" data-close>Annuler</button></div>', m=>{
    const parse=()=>parsePasted($('pa-t').value).filter(row=>row[0]&&row[0].trim()&&isFinite(num(row[1])));
    $('pa-t').oninput=()=>{ $('pa-prev').textContent=parse().length+' ligne(s) reconnue(s)'; };
    $('pa-file').onclick=()=>pickFile('.csv,.txt,text/csv',t=>{ $('pa-t').value=t; $('pa-t').oninput(); });
    $('pa-ok').onclick=()=>{ const rows=parse(); rows.forEach(row=>{ const u=(row[2]||'').trim().replace('ug','µg').replace('uM','µM').replace('uL','µL'); const s={id:uid(), name:row[0].trim(), role:(row[3]||'').trim()||'Échantillon', color:PALETTE[r.samples.length%PALETTE.length], comment:(row[4]||'').trim()};
        if(r.mode==='norm'){ s.amt=row[1].trim(); s.c=''; s.unit=r.ut; } else { s.c=row[1].trim(); s.unit=UNITS.includes(u)?u:r.ut; s.amt=''; } r.samples.push(s); });
      saveRuns(); closeModal(); draw(); toast(rows.length+' échantillon(s) importé(s)'); };
  });
}
TRASH_RESTORE.run=d=>{ if(!runs.some(x=>x.id===d.id)) runs.unshift(d); saveRuns(); draw(); };
registerTool({id:'egaliseur', name:'Égaliseur de concentrations', fam:'labo', icon:'🧮', desc:'Même concentration, quantité ou normalisation tissu', kw:'egaliseur egalisation normalisation concentration proteine tissu masse extraction dilution echantillons bca',
  render, onShow:()=>draw(), study:true,
  help:'<p>Un <b>run</b> = une série d\'échantillons à égaliser. Trois modes :</p><p>• <b>Même concentration</b> : pour chaque échantillon (concentration mesurée), volume d\'échantillon + volume de diluant pour atteindre la cible dans le volume final. Alerte si l\'échantillon est trop dilué ou si le prélèvement est sous le volume minimal (avec la prédilution conseillée).</p><p>• <b>Même quantité</b> : volume d\'échantillon contenant la quantité visée (ex. 10 µg de protéines), complété ou non à un volume final.</p><p>• <b>Normaliser</b> (métabolomique) : volume de solvant d\'extraction proportionnel à la masse de tissu (µL/mg) ou au volume de fluide.</p><p>Saisie en série (Entrée = enregistrer et ajouter un autre), import d\'une liste collée depuis Excel, rôles (contrôles, normalisation…), couleurs, impression, CSV, archive. « → Plaque » envoie les échantillons à l\'assistant de pipetage, « → Rangement » vers le rangement des échantillons.</p>'});
addSearch(q=>runs.filter(r=>norm(r.name+' '+r.samples.map(s=>s.name).join(' ')).includes(q)).slice(0,5).map(r=>({kind:'Run (égaliseur)', title:r.name, sub:r.samples.length+' échantillon(s)', icon:'🧮', fam:'labo', open:()=>{ view.id=r.id; go('egaliseur'); draw(); }})));
window.Egal={compute};
})();
