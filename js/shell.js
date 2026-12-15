/* Coquille de l'appli : outils d'origine, navigation, accueil modulable, recherche, thème, sauvegarde, corbeille, historique */
'use strict';
const APP_VERSION='2.0';

/* ================= Outils d'origine (panneaux déjà dans la page) ================= */
registerTool({id:'stock', name:'Solution mère', fam:'calc', icon:'⚖️', desc:'Pesée → volume de solvant, pureté, sel', kw:'pesee masse molaire formule mz stock purete sel hydrate', study:true, hist:'stock',
  help:'<p>Choisis le composé (la masse molaire se remplit toute seule depuis la bibliothèque), saisis la masse <b>réellement</b> pesée et la concentration visée : l\'appli donne le volume exact de solvant à ajouter.</p><p>Pureté et forme sel/hydrate sont corrigées : masse effective = masse pesée × pureté × M(forme libre) / M(forme pesée).</p><p>💡 Pèse « à peu près » la masse voulue, puis ajuste le volume à la masse réelle : c\'est plus juste que de viser une masse exacte.</p><p>Ensuite : 💾 Ajouter à l\'inventaire, puis → Diluer pour injection.</p>'});
registerTool({id:'inj', name:'Dilution injection', fam:'calc', icon:'💉', desc:'Plans de dilution en 1 à 3 étapes', kw:'dilution facteur 1000 injection plan intermediaire', study:true, hist:'inj',
  help:'<p>Facteur 1/1000 par défaut. Si le prélèvement direct est sous le volume minimal pipetable (réglages, 5 µL par défaut), l\'appli propose des plans en 2 ou 3 étapes (ex. 1/100 puis 1/10). Clique sur un plan pour le choisir.</p><p>« ✎ Plan personnalisé » : tes propres facteurs (ex. « 20 50 ») et volumes. « Volume nécessaire » calcule le volume pour n injections + volume mort du vial.</p>'});
registerTool({id:'gamme', name:'Gamme d\'étalonnage', fam:'calc', icon:'📈', desc:'Points, intermédiaires ou cascade', kw:'gamme etalonnage calibration points cascade courbe', study:true, hist:'gamme',
  help:'<p>Génère les points (log, linéaire, 1-2-5) ou saisis-les. Mode « directe + intermédiaires » : chaque point est préparé depuis la mère ou une solution intermédiaire au 1/10 (limite la propagation d\'erreur). Mode « cascade » : chaque point depuis le précédent (moins de mère consommée, erreurs cumulées).</p><p>Le bouton « → Plaque » envoie les points de gamme vers l\'assistant de pipetage.</p>'});
registerTool({id:'mix', name:'Mélange', fam:'calc', icon:'🧬', desc:'Mix d\'étalons, EI, QC', kw:'melange mix etalons internes qc multi', study:true, hist:'mix',
  help:'<p>Une ligne par composé : concentration du stock et concentration visée dans le mélange. L\'appli calcule le volume à prélever et le solvant pour compléter, et signale les prélèvements trop petits (avec la prédilution conseillée).</p>'});
registerTool({id:'c1v1', name:'C1·V1 = C2·V2', fam:'calc', icon:'🟰', desc:'Calcul libre', kw:'c1v1 c2v2 dilution simple', study:true, hist:'c1v1',
  help:'<p>Choisis la grandeur à calculer, complète les trois autres. Si les unités mélangent massique et molaire, indique M.</p>'});
registerTool({id:'inv', name:'Inventaire des solutions', fam:'stock', icon:'📦', desc:'Solutions préparées, péremptions', kw:'inventaire solutions peremption stock flacons', study:true,
  help:'<p>Toutes les solutions préparées (ou saisies à la main), avec statut de péremption (J-30 en orange, périmée en rouge). → Injection / → Gamme reprennent la solution comme point de départ. Export/import CSV pour Excel.</p><p>Une solution supprimée reste 30 jours dans la corbeille.</p>',
  badge:()=>{ const nExp=inventory.filter(it=>invStatus(it).cls==='bad').length, nSoon=inventory.filter(it=>invStatus(it).cls==='warn').length; return nExp? {n:nExp+nSoon,cls:''} : nSoon? {n:nSoon,cls:'warn'} : null; }});
registerTool({id:'journal', name:'Journal', fam:'sys', icon:'📝', desc:'Traçabilité des préparations', kw:'journal tracabilite historique preparations', study:true,
  help:'<p>Chaque « 📝 Noter au journal » ajoute une ligne, modifiable directement. Export CSV pour la traçabilité.</p>'});
registerTool({id:'lib', name:'Bibliothèque de composés', fam:'ref', icon:'🧪', desc:'Formules, masses, m/z', kw:'bibliotheque composes formule masse molaire mz',
  help:'<p>Sert à l\'autocomplétion et au calcul automatique de la masse molaire et des m/z. Formules : C, H, N, O, S, P, halogènes, Na, K, Ca, Mg, Li, Si, D ; parenthèses et hydrates (·H2O) acceptés. Tout est modifiable.</p>'});
registerTool({id:'settings', name:'Réglages', fam:'sys', icon:'⚙️', desc:'Thème, pipettes, sauvegarde', kw:'reglages parametres theme sombre pipettes sauvegarde restauration',
  help:'<p>Réglages du labo (volume minimal, pipettes, lieux de conservation), thème, sauvegarde complète (fichier JSON) et restauration, corbeille.</p>'});
registerTool({id:'outils', name:'Tous les outils', fam:'sys', icon:'🧰', noTile:true, kw:'outils boite a outils tuiles',
  help:'<p>Tous les outils de l\'appli, rangés par familles. <b>✎ Personnaliser</b> (en bas) : masquer, épingler en favori, déplacer, changer la taille des tuiles. La recherche trouve outils, composés, solutions, recettes, échantillons et lignes des tables.</p>'});
registerTool({id:'corbeille', name:'Corbeille', fam:'sys', icon:'🗑️', desc:'Supprimés récemment (30 j)', kw:'corbeille supprime restaurer', render:renderTrashPanel, onShow:renderTrashPanel,
  help:'<p>Tout ce qui est supprimé (solutions, lignes du journal, composés, recettes, échantillons, runs…) est gardé 30 jours ici et peut être restauré.</p>'});
registerTool({id:'aide', name:'Aide & nouveautés', fam:'sys', icon:'❓', desc:'Mode d\'emploi', kw:'aide mode emploi nouveautes', render:renderHelpPanel});

/* ================= Thème ================= */
const mqDark=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
function applyTheme(){
  let t=ui.theme||'auto'; if(t==='auto') t=mqDark&&mqDark.matches?'dark':'light';
  document.documentElement.dataset.theme=t;
  const mc=document.querySelector('meta[name=theme-color]'); if(mc) mc.content= t==='dark'?'#0a0f18':'#14213d';
  if(typeof onThemeChange==='function') onThemeChange();
}
function setTheme(t){ ui.theme=t; saveUI(); applyTheme(); renderSettingsExtra(); }
if(mqDark) mqDark.addEventListener('change',()=>{ if((ui.theme||'auto')==='auto') applyTheme(); });

/* ================= Navigation ================= */
let curTool='accueil';
const rendered=new Set();
function panelOf(id){
  let p=$('tab-'+id);
  if(!p){ p=document.createElement('section'); p.className='panel'; p.id='tab-'+id; $('tool-panels').appendChild(p); }
  return p;
}
function go(id, params){
  const h='#/'+id+(params?'?'+new URLSearchParams(params).toString():'');
  if(location.hash===h) route(); else location.hash=h;
}
function parseHash(){
  const h=location.hash.replace(/^#\/?/,''); const [id,q]=h.split('?');
  return {id:id||'accueil', params:Object.fromEntries(new URLSearchParams(q||''))};
}
function route(){
  let {id, params}=parseHash();
  if(id!=='accueil' && !toolById(id)) id='accueil';
  const prev=curTool;
  if(prev!==id){ histCapture(prev); const pt=toolById(prev); if(pt&&pt.onHide) try{ pt.onHide(); }catch(e){ console.error(e); } }
  curTool=id;
  const t=toolById(id);
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('active',p.id==='tab-'+id));
  const p=panelOf(id); p.classList.add('active');
  if(t && t.render && !rendered.has(id)){ rendered.add(id); try{ t.render(p, params); }catch(e){ console.error(e); p.innerHTML=msg('bad','Erreur dans cet outil : '+esc(e.message)); } }
  else if(t && t.onShow) try{ t.onShow(p, params); }catch(e){ console.error(e); }
  if(id==='accueil' && typeof renderHome2==='function') try{ renderHome2(p); }catch(e){ console.error(e); }
  if(id==='outils') renderHome();
  document.body.classList.toggle('on-home', id==='accueil'||id==='dilution');
  if(typeof updateNav==='function') updateNav(id);
  $('tb-title').innerHTML = t? esc(t.name) : 'Dilutions LC/MS <small>labo de poche</small>';
  $('tb-back').hidden = id==='accueil'; $('tb-menu').hidden = id!=='accueil' && window.innerWidth<520;
  $('tb-help').hidden = !(t && t.help); $('tb-hist').hidden = !(t && t.hist);
  $('studybar').hidden = !(t && t.study);
  document.title = t? t.name+' — Dilutions LC/MS' : 'Dilutions LC/MS';
  try{ localStorage.setItem('dil_route', id); }catch(e){}
  renderDrawer(); closeDrawer();
  if(prev!==id) window.scrollTo({top:0});
}

/* ================= Menu latéral ================= */
function renderDrawer(){
  const vis=TOOLS;
  $('drawer').innerHTML='<div class="dh">'+'<span class="ic fam-calc" style="width:34px;height:34px;font-size:18px">🧪</span>Dilutions LC/MS</div>'+
    '<a href="#/accueil" class="'+(curTool==='accueil'?'cur':'')+'"><span class="ic fam-sys">🏠</span>Accueil</a>'+
    FAMS.map(f=>{ const ts=orderedTools().filter(t=>t.fam===f.id); if(!ts.length) return '';
      return '<div class="fam">'+esc(f.name)+'</div>'+ts.map(t=>'<a href="#/'+t.id+'" class="'+(curTool===t.id?'cur':'')+'"><span class="ic fam-'+t.fam+'">'+t.icon+'</span>'+esc(t.name)+(ui.home.hidden.includes(t.id)?' <span class="muted">(masqué)</span>':'')+'</a>').join(''); }).join('');
}
function openDrawer(){ document.body.classList.add('drawer-open'); }
function closeDrawer(){ document.body.classList.remove('drawer-open'); }

/* ================= Accueil modulable ================= */
let homeEdit=false;
const DEFAULT_ORDER=['stock','inj','gamme','mix','c1v1','convert','phases','recettes','minuteur','compteur','pipcheck','egaliseur','plaque','etiquettes','inv','echantillons','tables','adduits','masse','lib','journal','settings','corbeille','aide'];
function orderedTools(){
  const ord=ui.home.order||[];
  const pos=id=>{ const i=ord.indexOf(id); if(i>=0) return i; const d=DEFAULT_ORDER.indexOf(id); return 1000+(d>=0?d:500+TOOLS.findIndex(t=>t.id===id)); };
  return TOOLS.filter(t=>!t.noTile).sort((a,b)=>pos(a.id)-pos(b.id));
}
function badgeOf(t){ try{ return t.badge? t.badge() : null; }catch(e){ return null; } }
function tileHTML(t, inFav){
  const hid=ui.home.hidden.includes(t.id), fav=ui.home.fav.includes(t.id), size=ui.home.size[t.id]||'';
  const b=badgeOf(t);
  return '<div class="tile fam-'+t.fam+(size?' '+size:'')+(hid?' off':'')+'" data-tool="'+t.id+'" draggable="'+(homeEdit&&!inFav)+'" tabindex="0" role="button">'+
    (b&&b.n?'<span class="badge '+(b.cls||'')+'">'+b.n+'</span>':'')+(fav&&!inFav&&!homeEdit?'<span class="pin">⭐</span>':'')+
    '<span class="ic">'+t.icon+'</span><span><div class="nm">'+esc(t.name)+'</div><div class="ds">'+esc(t.desc||'')+'</div></span>'+
    '<div class="ed">'+
      '<button data-act="vis" class="'+(hid?'':'on')+'" title="Afficher / masquer">'+(hid?'🚫':'👁')+'</button>'+
      '<button data-act="fav" class="'+(fav?'on':'')+'" title="Favori">'+(fav?'⭐':'☆')+'</button>'+
      (inFav?'':'<button data-act="left" title="Avancer">◀</button><button data-act="right" title="Reculer">▶</button>')+
      '<button data-act="size" title="Taille : '+(size==='small'?'petite':size==='large'?'grande':'normale')+'">'+(size==='small'?'▫':size==='large'?'⬛':'▢')+'</button>'+
    '</div></div>';
}
function renderHome(){
  const ord=orderedTools();
  let h='';
  const favs=ui.home.fav.map(toolById).filter(t=>t && (!ui.home.hidden.includes(t.id)));
  if(favs.length && !homeEdit) h+='<div class="fam-h fam-fav">⭐ Favoris</div><div class="tiles">'+favs.map(t=>tileHTML(t,true)).join('')+'</div>';
  FAMS.forEach(f=>{
    const ts=ord.filter(t=>t.fam===f.id && (homeEdit || !ui.home.hidden.includes(t.id)) && (homeEdit || !ui.home.fav.includes(t.id)));
    if(!ts.length) return;
    h+='<div class="fam-h fam-'+f.id+'">'+esc(f.name)+'</div><div class="tiles" data-fam="'+f.id+'">'+ts.map(t=>tileHTML(t,false)).join('')+'</div>';
  });
  if(homeEdit) h+='<div class="card sub" style="margin-top:16px"><label class="flex"><input type="checkbox" id="he-alerts"'+(ui.alertsOff?'':' checked')+'> Afficher le bloc d\'alertes en haut de l\'accueil (péremptions, contrôles de pipettes, sauvegarde)</label></div>';
  $('home-tiles').innerHTML=h;
  if(homeEdit) $('he-alerts').onchange=e=>{ ui.alertsOff=!e.target.checked; saveUI(); renderAlerts(); };
  document.body.classList.toggle('home-edit',homeEdit);
  $('home-edit').hidden=homeEdit; $('home-edit-done').hidden=!homeEdit; $('home-reset').hidden=!homeEdit; $('home-edit-hint').hidden=!homeEdit;
  renderAlerts();
}
function renderAlerts(){
  const el=$('home-alerts'); if(!el) return;
  if(ui.alertsOff || homeEdit){ el.innerHTML=''; return; }
  let al=[]; ALERTS.forEach(fn=>{ try{ al=al.concat(fn()||[]); }catch(e){ console.error(e); } });
  el.innerHTML=al.slice(0,6).map((a,i)=>'<div class="al '+a.cls+'" data-go="'+esc(a.go||'')+'">'+a.html+'</div>').join('');
}
function moveTool(id, dir){
  const t=toolById(id); const ord=orderedTools().map(x=>x.id);
  const same=ord.filter(x=>toolById(x).fam===t.fam); const i=same.indexOf(id), j=i+dir;
  if(j<0||j>=same.length) return;
  const a=ord.indexOf(id), b=ord.indexOf(same[j]); [ord[a],ord[b]]=[ord[b],ord[a]];
  ui.home.order=ord; saveUI(); renderHome();
}
function dropTool(id, targetId){
  if(id===targetId) return; const t=toolById(id), tt=toolById(targetId); if(!t||!tt||t.fam!==tt.fam) return;
  const ord=orderedTools().map(x=>x.id).filter(x=>x!==id); ord.splice(ord.indexOf(targetId),0,id);
  ui.home.order=ord; saveUI(); renderHome();
}
function bindHome(){
  const tiles=$('home-tiles');
  tiles.addEventListener('click',e=>{
    const tile=e.target.closest('.tile'); if(!tile) return; const id=tile.dataset.tool;
    const act=e.target.closest('[data-act]');
    if(act){ e.stopPropagation(); const a=act.dataset.act;
      if(a==='vis'){ const h=ui.home.hidden; ui.home.hidden=h.includes(id)? h.filter(x=>x!==id) : [...h,id]; }
      if(a==='fav'){ const f=ui.home.fav; ui.home.fav=f.includes(id)? f.filter(x=>x!==id) : [...f,id]; }
      if(a==='left') return moveTool(id,-1);
      if(a==='right') return moveTool(id,1);
      if(a==='size'){ const s=ui.home.size[id]||''; ui.home.size[id]= s===''?'small': s==='small'?'large':''; if(!ui.home.size[id]) delete ui.home.size[id]; }
      saveUI(); renderHome(); return; }
    if(!homeEdit) go(id);
  });
  tiles.addEventListener('keydown',e=>{ if(e.key==='Enter'){ const tile=e.target.closest('.tile'); if(tile&&!homeEdit) go(tile.dataset.tool); } });
  let dragId=null;
  tiles.addEventListener('dragstart',e=>{ const t=e.target.closest('.tile'); if(!t||!homeEdit) return; dragId=t.dataset.tool; t.classList.add('dragging'); e.dataTransfer.effectAllowed='move'; try{ e.dataTransfer.setData('text/plain',dragId); }catch(_){} });
  tiles.addEventListener('dragend',e=>{ document.querySelectorAll('.tile.dragging,.tile.dropt').forEach(x=>x.classList.remove('dragging','dropt')); });
  tiles.addEventListener('dragover',e=>{ const t=e.target.closest('.tile'); if(!t||!dragId) return; e.preventDefault(); document.querySelectorAll('.tile.dropt').forEach(x=>x.classList.remove('dropt')); t.classList.add('dropt'); });
  tiles.addEventListener('drop',e=>{ const t=e.target.closest('.tile'); if(!t||!dragId) return; e.preventDefault(); dropTool(dragId,t.dataset.tool); dragId=null; });
  $('home-edit').onclick=()=>{ homeEdit=true; renderHome(); };
  $('home-edit-done').onclick=()=>{ homeEdit=false; renderHome(); renderDrawer(); toast('Accueil enregistré'); };
  $('home-reset').onclick=()=>{ if(confirm('Revenir à la disposition par défaut de l\'accueil (ordre, tuiles masquées, favoris, tailles) ?')){ ui.home={order:[],hidden:[],fav:[],size:{}}; saveUI(); renderHome(); } };
  $('home-alerts').addEventListener('click',e=>{ const a=e.target.closest('[data-go]'); if(a&&a.dataset.go) go(a.dataset.go); });
  // recherche
  $('home-q').addEventListener('input',renderSearch);
  $('home-q').addEventListener('keydown',e=>{ if(e.key==='Escape'){ $('home-q').value=''; renderSearch(); } if(e.key==='Enter'){ const f=$('search-res').querySelector('.sr'); if(f) f.click(); } });
}
function updateBadges(){ if(curTool==='outils' && !homeEdit && $('home-tiles').children.length) renderHome(); }

/* ================= Recherche globale ================= */
let searchHits=[];
function renderSearch(){
  const q=norm($('home-q').value.trim()); const box=$('search-res');
  if(!q){ box.hidden=true; box.innerHTML=''; return; }
  let hits=[];
  TOOLS.forEach(t=>{ if(norm(t.name+' '+(t.desc||'')+' '+(t.kw||'')).includes(q)) hits.push({kind:'Outil', title:t.name, sub:t.desc, icon:t.icon, fam:t.fam, open:()=>go(t.id)}); });
  SEARCH.forEach(fn=>{ try{ hits=hits.concat(fn(q)||[]); }catch(e){ console.error(e); } });
  searchHits=hits.slice(0,40);
  box.hidden=false;
  box.innerHTML= searchHits.length? searchHits.map((h,i)=>'<div class="sr" data-i="'+i+'"><span class="ic fam-'+(h.fam||'sys')+'">'+(h.icon||'•')+'</span><div class="grow" style="min-width:0"><div class="k">'+esc(h.kind)+'</div><div><b>'+esc(h.title)+'</b>'+(h.sub?' <span class="muted">'+esc(h.sub)+'</span>':'')+'</div></div></div>').join('')
    : '<div class="empty">Rien trouvé pour « '+esc($('home-q').value)+' ».</div>';
  box.querySelectorAll('.sr').forEach(el=>el.onclick=()=>{ const h=searchHits[+el.dataset.i]; $('home-q').value=''; renderSearch(); h.open(); });
}
addSearch(q=>library.filter(x=>norm(x.name+' '+x.formula).includes(q)).slice(0,8).map(x=>({kind:'Composé', title:x.name, sub:x.formula, icon:'🧪', fam:'ref', open:()=>{ go('stock'); $('s-name').value=x.name; $('s-formula').value=x.formula; updateFormula('s'); calcStock(); }})));
addSearch(q=>inventory.filter(it=>norm([it.name,it.solvent,it.study,it.lot,it.location].join(' ')).includes(q)).slice(0,8).map(it=>({kind:'Solution (inventaire)', title:it.name, sub:(it.conc_ug!=null?fmt(fromUg(it.conc_ug,it.unit,it.mw))+' '+it.unit:'')+' · '+(it.location||''), icon:'📦', fam:'stock', open:()=>{ go('inv'); $('inv-filter').value=it.name; renderInventory(); }})));
addSearch(q=>journal.filter(j=>norm((j.title||'')+' '+(j.summary||'')).includes(q)).slice(0,4).map(j=>({kind:'Journal', title:j.title||j.type, sub:frDateTime(j.ts), icon:'📝', fam:'sys', open:()=>go('journal')})));

/* ================= Alertes de l'accueil ================= */
addAlerts(()=>{
  const exp=inventory.filter(it=>invStatus(it).cls==='bad'), soon=inventory.filter(it=>invStatus(it).cls==='warn');
  const out=[];
  if(exp.length) out.push({cls:'bad', go:'inv', html:'⛔ <span><b>'+exp.length+' solution'+(exp.length>1?'s périmées':' périmée')+'</b> dans l\'inventaire : '+esc(exp.slice(0,3).map(x=>x.name).join(', '))+(exp.length>3?'…':'')+'</span>'});
  if(soon.length) out.push({cls:'warn', go:'inv', html:'⏳ <span><b>'+soon.length+' solution'+(soon.length>1?'s':'')+'</b> à renouveler sous 30 jours : '+esc(soon.slice(0,3).map(x=>x.name+' ('+invStatus(x).t+')').join(', '))+(soon.length>3?'…':'')+'</span>'});
  return out;
});
addAlerts(()=>{
  const hasData = inventory.length || journal.length || (load('recipes',null)||[]).length>8;
  if(!hasData) return [];
  const last=ui.lastBackup; const d= last? Math.floor((Date.now()-new Date(last))/86400000) : null;
  if(d===null) return [{cls:'info', go:'settings', html:'💾 <span>Aucune sauvegarde complète faite depuis cet appareil : pense à <b>exporter tes données</b> (Réglages).</span>'}];
  if(d>30) return [{cls:'info', go:'settings', html:'💾 <span>Dernière sauvegarde il y a <b>'+d+' jours</b> : pense à exporter tes données (Réglages).</span>'}];
  return [];
});

/* ================= Historique des derniers calculs (⟲) ================= */
let hist=load('hist',{});
function histFields(panel){ return [...panel.querySelectorAll('input[id],select[id],textarea[id]')].filter(el=>el.type!=='file' && !el.classList.contains('src') && !el.readOnly); }
function histCapture(id){
  const t=toolById(id); if(!t||!t.hist) return;
  let label='';
  if(id==='c1v1') label=$('c-result').textContent.trim(); else if(sheets[t.hist]) label=sheets[t.hist].summary;
  if(!label || label.startsWith('Complète')) return;
  const panel=$('tab-'+id); const vals={}, radios={};
  histFields(panel).forEach(el=>{ vals[el.id]=el.value; });
  panel.querySelectorAll('input[type=radio]:checked').forEach(r=>radios[r.name]=r.value);
  const entry={ts:nowISO(), label, vals, radios};
  if(id==='mix') entry.mixRows=clone(mixRows);
  const L=hist[id]||[]; if(L[0] && L[0].label===label) L[0]=entry; else L.unshift(entry);
  hist[id]=L.slice(0,12); store('hist',hist);
}
function histRestore(id, i){
  const e=(hist[id]||[])[i]; if(!e) return; const panel=$('tab-'+id);
  Object.entries(e.radios||{}).forEach(([n,v])=>{ const r=panel.querySelector('input[name="'+n+'"][value="'+v+'"]'); if(r) r.checked=true; });
  if(e.mixRows){ mixRows=clone(e.mixRows); }
  Object.entries(e.vals).forEach(([k,v])=>{ const el=$(k); if(el && !el.readOnly) el.value=v; });
  if(id==='stock'){ updateFormula('s'); calcStock(); }
  if(id==='inj') calcInj(); if(id==='gamme') calcGamme(); if(id==='mix') renderMixTable(); if(id==='c1v1') calcC1V1();
  closeModal(); toast('Calcul rechargé');
}
function openHist(){
  histCapture(curTool);
  const L=hist[curTool]||[];
  modal('<h2>⟲ Derniers calculs — '+esc(toolById(curTool).name)+'</h2>'+
    (L.length? L.map((e,i)=>'<div class="list-item" data-h="'+i+'"><div class="grow"><div class="muted">'+frDateTime(e.ts)+'</div><div>'+esc(e.label)+'</div></div><span class="tag acc">Recharger</span></div>').join('')
      : '<div class="empty">Aucun calcul mémorisé pour l\'instant. Les calculs sont mémorisés automatiquement quand tu quittes l\'outil.</div>')+
    '<div class="actions">'+(L.length?'<button class="b d" id="h-clear">Effacer cet historique</button>':'')+'<button class="b right" data-close>Fermer</button></div>',
    m=>{ m.querySelectorAll('[data-h]').forEach(el=>el.onclick=()=>histRestore(curTool,+el.dataset.h)); const c=m.querySelector('#h-clear'); if(c) c.onclick=()=>{ hist[curTool]=[]; store('hist',hist); closeModal(); }; });
}

/* ================= Rappels d'unités sous les champs ================= */
const UNIT_NAMES={'mg/mL':'milligrammes par millilitre','µg/mL':'microgrammes par millilitre','ng/mL':'nanogrammes par millilitre','pg/mL':'picogrammes par millilitre','g/L':'grammes par litre','mg/L':'milligrammes par litre','µg/L':'microgrammes par litre','ng/L':'nanogrammes par litre',
  'M':'molaire (moles par litre)','mM':'millimolaire','µM':'micromolaire','nM':'nanomolaire','pM':'picomolaire','mg':'milligrammes','µg':'microgrammes','g':'grammes','mL':'millilitres','µL':'microlitres','L':'litres'};
function unitHints(root){
  (root||document).querySelectorAll('select.cu, #s-mass-unit, #s-volume-unit').forEach(sel=>{
    let h=sel.nextElementSibling; if(!h||!h.classList.contains('uh')){ h=document.createElement('div'); h.className='uh'; sel.after(h); sel.addEventListener('change',()=>{ h.textContent=UNIT_NAMES[sel.value]||''; }); }
    h.textContent=UNIT_NAMES[sel.value]||'';
  });
  (root||document).querySelectorAll('label.f>span').forEach(sp=>{
    const m=sp.textContent.match(/\((µL|g\/mol|mL|%|mois)\)/); if(!m) return;
    const inp=sp.nextElementSibling; if(!inp || (inp.nextElementSibling&&inp.nextElementSibling.classList.contains('uh'))) return;
    const names={'µL':'microlitres','g/mol':'grammes par mole','mL':'millilitres','%':'pour cent','mois':'mois'};
    const h=document.createElement('div'); h.className='uh'; h.textContent=names[m[1]]; inp.after(h);
  });
}

/* ================= Sauvegarde / restauration ================= */
function allKeys(){ const o={}; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k.startsWith('dil_') && !k.startsWith('dil_snapshot')) o[k]=localStorage.getItem(k); } return o; }
function exportBackup(){
  ui.lastBackup=nowISO(); saveUI();
  const data={app:'dilutions-lcms', version:2, appVersion:APP_VERSION, date:nowISO(), keys:allKeys(), settings, library, inventory, journal};
  download('dilutions_sauvegarde_'+todayISO()+'.json', JSON.stringify(data,null,1), 'application/json');
  renderSettingsExtra(); renderAlerts();
}
function importBackup(text){
  let d; try{ d=JSON.parse(text); }catch(e){ toast('Fichier de sauvegarde non reconnu'); return; }
  if(!d || d.app!=='dilutions-lcms'){ toast('Fichier de sauvegarde non reconnu'); return; }
  const nInv=(d.inventory||[]).length, nJ=(d.journal||[]).length;
  if(!confirm('Remplacer les données de cet appareil par celles du fichier du '+(d.date?new Date(d.date).toLocaleDateString('fr-FR'):'?')+' ?\n(inventaire : '+nInv+' solutions, journal : '+nJ+' lignes)\n\nUne copie de sécurité des données actuelles est gardée et pourra être restaurée.')) return;
  try{ localStorage.setItem('dil_snapshot_avant_import', JSON.stringify({date:nowISO(), keys:allKeys()})); }catch(e){ if(!confirm('Impossible de garder une copie de sécurité (mémoire pleine). Continuer quand même ?')) return; }
  if(d.keys){ Object.entries(d.keys).forEach(([k,v])=>{ if(k.startsWith('dil_')) localStorage.setItem(k,v); }); }
  else { store('settings',d.settings||{}); if(d.library) store('library',d.library); store('inventory',d.inventory||[]); store('journal',d.journal||[]); }
  toast('Sauvegarde importée — rechargement…'); setTimeout(()=>location.reload(),600);
}
function restoreSnapshot(key){
  let s; try{ s=JSON.parse(localStorage.getItem(key)); }catch(e){}
  if(!s||!s.keys){ toast('Aucune copie de sécurité'); return; }
  if(!confirm('Revenir aux données de la copie de sécurité du '+new Date(s.date).toLocaleString('fr-FR')+' ?')) return;
  const cur=allKeys(); Object.keys(cur).forEach(k=>localStorage.removeItem(k));
  Object.entries(s.keys).forEach(([k,v])=>localStorage.setItem(k,v));
  toast('Copie restaurée — rechargement…'); setTimeout(()=>location.reload(),600);
}
function storageUsage(){ let n=0; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k.startsWith('dil_')) n+=(k.length+(localStorage.getItem(k)||'').length)*2; } return n; }
function renderSettingsExtra(){
  const el=$('settings-extra'); if(!el) return;
  const t=ui.theme||'auto';
  const snaps=['dil_snapshot_avant_import','dil_snapshot_v1'].filter(k=>localStorage.getItem(k));
  el.innerHTML='<div class="card"><h2>🎨 Apparence</h2><div class="muted" style="margin-bottom:6px">Thème appliqué à tous les écrans (les fiches imprimées restent sur fond blanc).</div>'+
    '<div class="seg" id="theme-seg">'+[['auto','Automatique'],['light','Clair'],['dark','Sombre']].map(([v,l])=>'<label><input type="radio" name="theme" value="'+v+'"'+(t===v?' checked':'')+'>'+l+'</label>').join('')+'</div>'+
    '<div class="actions" style="margin-top:4px"><button class="b s" id="set-home-reset">Réinitialiser l\'accueil</button></div></div>'+
    '<div class="card"><h2>💾 Sauvegarde complète</h2><div class="muted">Toutes les données de l\'appli (inventaire, journal, recettes, pipettes, runs, échantillons, réglages…) dans un seul fichier JSON, pour changer d\'appareil ou par sécurité. Compatible avec les sauvegardes de l\'ancienne version.</div>'+
    '<p>Dernière sauvegarde depuis cet appareil : <b>'+(ui.lastBackup? frDateTime(ui.lastBackup) : 'jamais')+'</b></p>'+
    '<div class="actions"><button class="b p" id="bk-export">⬇ Exporter (JSON)</button><button class="b" id="bk-import-btn">⬆ Restaurer depuis un fichier</button></div>'+
    (snaps.length?'<h3>Copies de sécurité automatiques</h3>'+snaps.map(k=>{ let s={}; try{ s=JSON.parse(localStorage.getItem(k)); }catch(e){} return '<div class="flex" style="margin-bottom:6px"><span class="grow">'+(k==='dil_snapshot_v1'?'Données d\'origine (avant la nouvelle version)':'Avant la dernière restauration')+' — '+frDateTime(s.date)+'</span><button class="b s" data-snap="'+k+'">Revenir à cette copie</button></div>'; }).join(''):'')+
    '<p class="muted">Espace utilisé : '+fmt(storageUsage()/1024,3)+' Ko (limite du navigateur ≈ 5 000 Ko). Les données restent sur cet appareil, rien n\'est envoyé sur internet.</p></div>'+
    '<div class="card"><h2>🗑️ Corbeille</h2><p class="muted">'+trash.length+' élément(s) supprimé(s) récemment, gardés 30 jours.</p><button class="b" onclick="go(\'corbeille\')">Ouvrir la corbeille</button></div>'+
    '<div class="card"><h2>ℹ️ À propos</h2><p class="muted">Dilutions LC/MS — labo de poche, version '+APP_VERSION+'. Hors ligne, sans compte, sans pub. <a href="v1/">Ancienne version (v1)</a></p></div>';
  el.querySelectorAll('input[name=theme]').forEach(r=>r.onchange=()=>setTheme(r.value));
  $('bk-export').onclick=exportBackup;
  $('bk-import-btn').onclick=()=>pickFile('.json,application/json',importBackup);
  $('set-home-reset').onclick=()=>{ if(confirm('Revenir à la disposition par défaut de l\'accueil ?')){ ui.home={order:[],hidden:[],fav:[],size:{}}; saveUI(); toast('Accueil réinitialisé'); } };
  el.querySelectorAll('[data-snap]').forEach(b=>b.onclick=()=>restoreSnapshot(b.dataset.snap));
}

/* ================= Corbeille ================= */
function renderTrashPanel(p){
  p=p||$('tab-corbeille'); trashPurge();
  p.innerHTML='<div class="card"><h2>🗑️ Supprimés récemment</h2><div class="muted">Gardés 30 jours, puis effacés définitivement.</div><div style="margin-top:12px">'+
    (trash.length? trash.map(t=>{ const left=30-Math.floor((Date.now()-new Date(t.ts))/86400000); return '<div class="list-item" style="cursor:default"><div class="grow"><div class="t">'+esc(t.label)+'</div><div class="muted">supprimé le '+frDateTime(t.ts)+' · encore '+left+' j</div></div><button class="b s" data-rs="'+t.id+'">↩ Restaurer</button><button class="b s d" data-rm="'+t.id+'" title="Supprimer définitivement">✕</button></div>'; }).join('')
      : '<div class="empty">La corbeille est vide.</div>')+
    '</div>'+(trash.length?'<div class="actions"><button class="b d" id="tr-empty">Vider la corbeille</button></div>':'')+'</div>';
  p.querySelectorAll('[data-rs]').forEach(b=>b.onclick=()=>{ trashRestore(b.dataset.rs); renderTrashPanel(p); });
  p.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{ if(confirm('Supprimer définitivement ?')){ trash=trash.filter(x=>x.id!==b.dataset.rm); store('trash',trash); renderTrashPanel(p); } });
  const e=$('tr-empty'); if(e) e.onclick=()=>{ if(confirm('Vider définitivement la corbeille ?')){ trash=[]; store('trash',trash); renderTrashPanel(p); } };
}

/* ================= Aide générale ================= */
function renderHelpPanel(p){
  p.innerHTML='<div class="card help"><h2>Mode d\'emploi rapide</h2>'+
  '<h4>Nouvelle dilution (l\'essentiel)</h4><p>Sur l\'accueil, choisis ton point de départ (pesée, solution existante, liste d\'échantillons) puis laisse-toi guider : <b>Contexte → Départ → Objectif → Plan</b>. Chaque étape a sa bulle d\'aide ❓. Au plan, touche chaque étape quand elle est faite, puis Enregistrer / Imprimer / Étiquette.</p><h4>Tous les outils</h4><p>Barre du bas → <b>Outils</b>. Les outils sont rangés par familles (Calculs, Préparations, Outils labo, Stockage, Références, Suivi). <b>✎ Personnaliser l\'accueil</b> (en bas) : masquer/afficher une tuile 👁, l\'épingler en favori ⭐ (elle passe tout en haut), la déplacer ◀ ▶ (ou glisser-déposer sur PC), changer sa taille ▢. Le menu ☰ donne accès à tous les outils, même masqués. La recherche 🔎 trouve outils, composés, solutions, recettes, échantillons et lignes des tables.</p>'+
  '<h4>Cas courant : quelques mg → solution au 1/1000 pour la MS</h4><p>1. <b>Solution mère</b> : choisis le composé, saisis la masse réellement pesée et la concentration visée. 2. 💾 Ajouter à l\'inventaire puis → Diluer pour injection. 3. <b>Dilution injection</b> : 1/1000 par défaut, plans en 2-3 étapes si le prélèvement direct est trop petit. Imprime la fiche.</p>'+
  '<h4>Sur chaque outil</h4><p>❓ en haut à droite : l\'aide de l\'outil. ⟲ : les derniers calculs, à recharger en un clic. Sous les champs, l\'unité est rappelée en toutes lettres.</p>'+
  '<h4>Thème</h4><p>Bouton 🌙 en haut, ou Réglages → Apparence : Automatique (suit le téléphone), Clair ou Sombre.</p>'+
  '<h4>Où sont mes données ?</h4><p>Tout reste sur cet appareil (rien n\'est envoyé sur internet). Exporte régulièrement la <b>sauvegarde complète</b> (Réglages). Ce qui est supprimé reste 30 jours dans la corbeille. Si tu vides les données de navigation de Chrome, tout est effacé.</p>'+
  '<h4>Mise à jour sur le téléphone</h4><p>La nouvelle version arrive à la prochaine ouverture avec du réseau (au besoin, fermer et rouvrir l\'appli).</p>'+
  '<h4>Nouveautés de la version 2</h4><p>Recettes, convertisseur, minuteurs, compteurs, tables de référence, adduits, erreur de masse, vérification des pipettes, égaliseur, assistant de pipetage, rangement des échantillons, étiquettes avec QR code, phases mobiles d\'une séquence, exports Excel, alertes sur l\'accueil. L\'ancienne version reste disponible : <a href="v1/">version 1</a>.</p>'+
  '<h4>Avertissement</h4><p>Outil d\'aide au calcul : vérifie toujours les valeurs critiques avant préparation.</p></div>';
}

/* ================= Migration & démarrage ================= */
function migrate(){
  const schema=load('schema',0);
  if(schema<2){
    // copie de sécurité des données de la v1 (jamais effacées, format conservé : la v1 reste utilisable dans /v1/)
    try{ const keys=allKeys(); if(Object.keys(keys).length && !localStorage.getItem('dil_snapshot_v1')) localStorage.setItem('dil_snapshot_v1', JSON.stringify({date:nowISO(), keys})); }catch(e){}
    const oldTab=load('tab',null); if(oldTab && !localStorage.getItem('dil_route')) try{ localStorage.setItem('dil_route', oldTab==='help'?'aide':oldTab); }catch(e){}
    store('schema',2);
  }
  /* nouveau look (v2.1) : thème sombre par défaut une seule fois, modifiable ensuite */
  if(!ui.v21){ ui.v21=true; ui.theme='dark'; saveUI(); }
}
function boot(){
  migrate(); trashPurge(); applyTheme();
  legacyInit();
  // boutons ajoutés aux outils d'origine
  if(toolById('plaque')){ $('g-csv').insertAdjacentHTML('afterend',' <button class="b" id="g-plate">→ Plaque (assistant de pipetage)</button>');
    $('g-plate').onclick=()=>{ if(!state.gamme){ toast('Complète d\'abord la gamme'); return; } go('plaque',{gamme:'1'}); }; }
  /* exports Excel (nouveauté) */
  $('inv-export').insertAdjacentHTML('afterend',' <button class="b" id="inv-xlsx">⬇ Excel</button>');
  $('inv-xlsx').onclick=()=>downloadXLSX('inventaire_solutions_'+todayISO(),'Inventaire',INV_COLS.map(c=>c.h),inventory.map(it=>INV_COLS.map(c=>c.k==='conc'? (it.conc_ug==null?'':Number(fromUg(it.conc_ug,it.unit,it.mw).toPrecision(6))) : c.k==='mw'? (it.mw?Number(it.mw.toPrecision(6)):'') : (it[c.k]??''))));
  $('j-export').insertAdjacentHTML('afterend',' <button class="b" id="j-xlsx">⬇ Excel</button>');
  $('j-xlsx').onclick=()=>downloadXLSX('journal_preparations_'+todayISO(),'Journal',['Date','Type','Titre','Étude','Opérateur','Détail'],journal.map(j=>[new Date(j.ts).toLocaleString('fr-FR'),j.type,j.title,j.study,j.op,j.summary]));
  unitHints(document);
  bindHome();
  $('tb-menu').onclick=openDrawer; $('drawer-bg').onclick=closeDrawer;
  $('tb-back').onclick=()=>go('accueil'); $('tb-title').onclick=()=>go('accueil');
  $('tb-help').onclick=()=>{ const t=toolById(curTool); if(t&&t.help) modal('<h2>❓ '+esc(t.name)+'</h2><div class="help">'+t.help+'</div><div class="actions"><button class="b right" data-close>Fermer</button></div>'); };
  $('tb-hist').onclick=openHist;
  $('tb-search').onclick=()=>{ go('outils'); setTimeout(()=>$('home-q').focus(),50); };
  $('tb-theme').onclick=()=>{ const cur=document.documentElement.dataset.theme; setTheme(cur==='dark'?'light':'dark'); toast(cur==='dark'?'Thème clair':'Thème sombre'); };
  $('modal-bg').addEventListener('click',e=>{ if(e.target.id==='modal-bg') closeModal(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ if(!$('modal-bg').hidden) closeModal(); else closeDrawer(); } });
  const sumUpd=()=>{ const st=studyInfo(); $('study-sum').innerHTML='📁 '+esc(st.name||'Étude ?')+' · 👤 '+esc(st.op||'opérateur ?')+' · '+esc(frDate(st.date))+' <span style="color:var(--acc)">✎</span>'; };
  const sb=$('studybar'); if(!ui.studyOpen) sb.classList.add('collapsed'); sumUpd();
  $('study-sum').onclick=()=>{ sb.classList.remove('collapsed'); ui.studyOpen=true; saveUI(); $('st-name').focus(); };
  ['st-name','st-op','st-date'].forEach(id=>$(id).addEventListener('input',sumUpd));
  ['st-name','st-op','st-date'].forEach(id=>$(id).addEventListener('blur',()=>setTimeout(()=>{ if(!sb.contains(document.activeElement)){ sb.classList.add('collapsed'); ui.studyOpen=false; saveUI(); } },150)));
  renderSettingsExtra();
  window.addEventListener('hashchange',route);
  window.addEventListener('beforeunload',()=>histCapture(curTool));
  if(!location.hash) history.replaceState(null,'','#/accueil');
  route();
}
boot();
if('serviceWorker' in navigator && location.protocol==='https:') navigator.serviceWorker.register('sw.js').catch(()=>{});
