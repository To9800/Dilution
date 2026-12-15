/* Recettes enregistrées : phases mobiles, tampons, solvants d'extraction, mélanges / mastermix */
'use strict';
(function(){
const KINDS={phase:'Phase mobile', tampon:'Tampon / additif', extraction:'Solvant d\'extraction', mix:'Mélange / mastermix', autre:'Autre'};
const MODES={vol:'Volume', mass:'Masse', pctvv:'% v/v', pctmv:'% m/v (g/100 mL)', conc:'Concentration finale', qsp:'Compléter à (q.s.p.)'};
const VOL_U={'µL':1,'mL':1000,'L':1e6};
const MASS_UN={'µg':1e-3,'mg':1,'g':1000};
let R_ID=0; const rid=()=>'i'+(++R_ID);
function ing(name,mode,value,unit,extra){ return Object.assign({name,mode,value,unit:unit||''},extra||{}); }
const DEFAULTS=[
  {name:'Eau + 0,1 % acide formique', kind:'phase', tags:['phase A','positif'], base:1000, baseUnit:'mL', shelf:30, ings:[ing('Acide formique (≥ 98 %, qualité LC/MS)','pctvv',0.1),ing('Eau qualité LC/MS','qsp')], notes:'Ajouter l\'acide dans l\'eau. Ne pas filtrer les solvants LC/MS (risque de contamination), dégazer si besoin.'},
  {name:'Acétonitrile + 0,1 % acide formique', kind:'phase', tags:['phase B','positif'], base:1000, baseUnit:'mL', shelf:30, ings:[ing('Acide formique (≥ 98 %, qualité LC/MS)','pctvv',0.1),ing('Acétonitrile qualité LC/MS','qsp')], notes:''},
  {name:'Méthanol + 0,1 % acide formique', kind:'phase', tags:['phase B','positif'], base:1000, baseUnit:'mL', shelf:30, ings:[ing('Acide formique (≥ 98 %, qualité LC/MS)','pctvv',0.1),ing('Méthanol qualité LC/MS','qsp')], notes:''},
  {name:'Acétate d\'ammonium 10 mM', kind:'tampon', tags:['phase A','négatif','HILIC'], base:1000, baseUnit:'mL', shelf:14, ings:[ing('Acétate d\'ammonium (CH3COONH4)','conc',10,'mM',{mw:77.08}),ing('Eau qualité LC/MS','qsp')], notes:'Dissoudre le sel dans environ 80 % du volume, puis compléter. Contrôler le pH si nécessaire.'},
  {name:'Acétate d\'ammonium 10 mM + 0,1 % acide acétique', kind:'tampon', tags:['phase A'], base:1000, baseUnit:'mL', shelf:14, ings:[ing('Acétate d\'ammonium (CH3COONH4)','conc',10,'mM',{mw:77.08}),ing('Acide acétique (≥ 99 %)','pctvv',0.1),ing('Eau qualité LC/MS','qsp')], notes:''},
  {name:'Formiate d\'ammonium 10 mM', kind:'tampon', tags:['phase A','HILIC'], base:1000, baseUnit:'mL', shelf:14, ings:[ing('Formiate d\'ammonium (HCOONH4)','conc',10,'mM',{mw:63.06}),ing('Eau qualité LC/MS','qsp')], notes:'Souvent combiné à 0,1 % d\'acide formique.'},
  {name:'Bicarbonate d\'ammonium 10 mM', kind:'tampon', tags:['phase A','pH basique'], base:1000, baseUnit:'mL', shelf:7, ings:[ing('Bicarbonate d\'ammonium (NH4HCO3)','conc',10,'mM',{mw:79.06}),ing('Eau qualité LC/MS','qsp')], notes:'Solution peu stable (dégagement de CO2) : préparer fréquemment.'},
  {name:'Extraction MeOH/H2O 80:20 (v/v)', kind:'extraction', tags:['extraction','polaires'], base:100, baseUnit:'mL', shelf:30, ings:[ing('Méthanol qualité LC/MS','vol',80,'mL'),ing('Eau qualité LC/MS','vol',20,'mL')], notes:'Mesurer les volumes séparément (les volumes ne s\'additionnent pas exactement). Utiliser froid (−20 °C) pour l\'extraction des métabolites.'},
  {name:'Extraction MeOH/ACN/H2O 40:40:20 (v/v/v)', kind:'extraction', tags:['extraction'], base:100, baseUnit:'mL', shelf:30, ings:[ing('Méthanol qualité LC/MS','vol',40,'mL'),ing('Acétonitrile qualité LC/MS','vol',40,'mL'),ing('Eau qualité LC/MS','vol',20,'mL')], notes:'Utiliser froid. Mesurer les volumes séparément.'},
  {name:'Solution d\'étalons internes (exemple)', kind:'mix', tags:['EI'], base:10, baseUnit:'mL', shelf:30, ings:[ing('L-Phénylalanine-d5 (stock 1 mg/mL)','conc',1,'µg/mL',{stock:1,stockUnit:'mg/mL'}),ing('MeOH/H2O 50:50','qsp')], notes:'Exemple à adapter : une ligne par étalon interne (concentration du stock et concentration voulue).'},
  {name:'Reprise des extraits (par échantillon)', kind:'mix', tags:['mastermix','reprise'], perSample:true, base:100, baseUnit:'µL', shelf:1, ings:[ing('H2O/ACN 95:5','vol',95,'µL'),ing('Solution d\'étalons internes','vol',5,'µL')], notes:'Mastermix : n échantillons + marge. Vortexer le mix avant distribution.'}
];
let recipes = load('recipes', null);
if(!Array.isArray(recipes)){ recipes=DEFAULTS.map(r=>Object.assign({id:uid()},clone(r))); store('recipes',recipes); }
const saveR=()=>store('recipes',recipes);
let view={mode:'list', id:null, kind:'', q:'', scale:{}};
function fmtMass(mg){ if(!isFinite(mg)) return '—'; if(Math.abs(mg)>=1000) return fmt(mg/1000,4)+' g'; if(Math.abs(mg)<1) return fmt(mg*1000,3)+' µg'; return fmt(mg,4)+' mg'; }

/* calcul des quantités : renvoie {V_uL, rows:[{ing, vol_uL?, mass_mg?, warn?}]} */
function computeRecipe(r, sc){
  let V_uL, factor;
  if(r.perSample){ const n=num(sc.n), m=num(sc.margin); const k=(n>0?n:1)*(1+(m>0?m:0)/100); factor=k; V_uL=k*num(r.base)*(VOL_U[r.baseUnit]||1); }
  else { const v=num(sc.vol), u=sc.unit||r.baseUnit; V_uL=(v>0?v:num(r.base))*(VOL_U[u]||1000); factor=V_uL/(num(r.base)*(VOL_U[r.baseUnit]||1000)); }
  const rows=r.ings.map(g=>{
    const val=num(g.value); const o={ing:g};
    if(g.mode==='vol') o.vol_uL=val*(VOL_U[g.unit]||1)*factor;
    else if(g.mode==='mass') o.mass_mg=val*(MASS_UN[g.unit]||1)*factor;
    else if(g.mode==='pctvv') o.vol_uL=val/100*V_uL;
    else if(g.mode==='pctmv') o.mass_mg=val*10*V_uL/1000;
    else if(g.mode==='conc'){
      const mw=num(g.mw); const C=toUg(val,g.unit,mw);
      if(!(C>0)) o.warn= isMolar(g.unit)&&!(mw>0)? 'M (g/mol) manquante' : 'concentration ?';
      else if(num(g.stock)>0){ const S=toUg(num(g.stock),g.stockUnit||g.unit,mw); if(!(S>0)) o.warn='unité du stock : M requise'; else if(S<C) o.warn='stock moins concentré que la cible'; else o.vol_uL=C/S*V_uL; }
      else o.mass_mg=C*V_uL/1000/1000;
    }
    return o;
  });
  const liq=rows.filter(o=>o.ing.mode!=='qsp' && isFinite(o.vol_uL)).reduce((a,o)=>a+o.vol_uL,0);
  rows.forEach(o=>{ if(o.ing.mode==='qsp'){ o.vol_uL=V_uL-liq; if(o.vol_uL<0) o.warn='les autres volumes dépassent le total'; } });
  return {V_uL, factor, rows};
}
function qtyCell(o){
  if(o.warn) return '<span style="color:var(--bad)">⚠ '+esc(o.warn)+'</span>';
  if(isFinite(o.vol_uL)) return '<b>'+fmtVol(o.vol_uL)+'</b>'+(o.ing.mode==='qsp'?' <span class="muted">(compléter à '+'</span>':'');
  if(isFinite(o.mass_mg)) return '<b>'+fmtMass(o.mass_mg)+'</b>';
  return '—';
}
function describeIng(g){
  const v=fmt(num(g.value));
  switch(g.mode){
    case 'vol': return v+' '+g.unit; case 'mass': return v+' '+g.unit;
    case 'pctvv': return v+' % v/v'; case 'pctmv': return v+' % m/v';
    case 'conc': return v+' '+g.unit+(num(g.stock)>0?' depuis stock '+fmt(num(g.stock))+' '+(g.stockUnit||g.unit):'')+(num(g.mw)>0?' (M '+fmt(num(g.mw),5)+')':'');
    case 'qsp': return 'q.s.p.';
  }
  return '';
}

function render(el){ el.innerHTML='<div id="rc-main"></div>'; draw(); }
function draw(){
  const el=$('rc-main'); if(!el) return;
  if(view.mode==='list') return drawList(el);
  const r=recipes.find(x=>x.id===view.id); if(!r){ view.mode='list'; return drawList(el); }
  if(view.mode==='edit') return drawEdit(el,r);
  drawDetail(el,r);
}
function drawList(el){
  const q=norm(view.q);
  const list=recipes.filter(r=>(!view.kind||r.kind===view.kind) && (!q || norm(r.name+' '+(r.tags||[]).join(' ')+' '+r.ings.map(i=>i.name).join(' ')).includes(q)));
  el.innerHTML='<div class="card"><div class="flex"><h2 style="margin:0">📋 Recettes</h2><button class="b p right" id="rc-new">+ Nouvelle recette</button></div>'+
    '<div class="chips" style="margin-top:12px">'+[['','Toutes']].concat(Object.entries(KINDS)).map(([k,l])=>'<button class="chip'+(view.kind===k?' on':'')+'" data-k="'+k+'">'+esc(l)+'</button>').join('')+'</div>'+
    '<input id="rc-q" placeholder="🔎 Filtrer (nom, étiquette, ingrédient…)" value="'+esc(view.q)+'" style="margin:6px 0 12px">'+
    (list.length? list.map(r=>'<div class="list-item" data-id="'+r.id+'"><span class="ic fam-prep" style="width:38px;height:38px;font-size:19px">'+({phase:'🧴',tampon:'⚗️',extraction:'❄️',mix:'🥣',autre:'📄'}[r.kind]||'📄')+'</span><div class="grow"><div class="t">'+esc(r.name)+'</div><div class="muted">'+esc(KINDS[r.kind]||'')+' · '+(r.perSample?'par échantillon ('+fmt(num(r.base))+' '+esc(r.baseUnit)+')':fmt(num(r.base))+' '+esc(r.baseUnit))+' · '+r.ings.length+' ingrédient(s)</div>'+((r.tags||[]).length?'<div class="chips" style="margin:4px 0 0">'+r.tags.map(t=>'<span class="tag mut">'+esc(t)+'</span>').join(' ')+'</div>':'')+'</div><span class="muted">›</span></div>').join('')
      : '<div class="empty">Aucune recette'+(recipes.length?' pour ce filtre':'')+'.</div>')+
    '</div>';
  el.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{ view.kind=c.dataset.k; draw(); });
  $('rc-q').oninput=e=>{ view.q=e.target.value; const pos=e.target.selectionStart; draw(); const i=$('rc-q'); i.focus(); i.setSelectionRange(pos,pos); };
  el.querySelectorAll('.list-item').forEach(it=>it.onclick=()=>{ view.mode='detail'; view.id=it.dataset.id; draw(); window.scrollTo({top:0}); });
  $('rc-new').onclick=()=>{ const r={id:uid(), name:'Nouvelle recette', kind:'phase', tags:[], base:1000, baseUnit:'mL', shelf:30, ings:[ing('','pctvv',0.1),ing('Eau qualité LC/MS','qsp')], notes:''}; recipes.unshift(r); saveR(); view.mode='edit'; view.id=r.id; draw(); };
}
function scaleOf(r){ if(!view.scale[r.id]) view.scale[r.id]= r.perSample? {n:'24', margin:String(settings.margin||10)} : {vol:String(r.base), unit:r.baseUnit}; return view.scale[r.id]; }
function detailTable(r,c){
  return '<div class="tablewrap"><table><thead><tr><th class="chk">✓</th><th>Ingrédient</th><th>Recette</th><th class="n">Quantité</th><th>Matériel</th></tr></thead><tbody>'+
    c.rows.map(o=>'<tr><td class="chk">☐</td><td>'+esc(o.ing.name||'—')+'</td><td class="muted">'+esc(describeIng(o.ing))+'</td><td class="n">'+(o.ing.mode==='qsp'&&!o.warn?'<b>'+fmtVol(o.vol_uL)+'</b><div class="muted">compléter à '+fmtVol(c.V_uL)+'</div>':qtyCell(o))+'</td><td class="muted">'+(isFinite(o.vol_uL)&&!o.warn&&o.ing.mode!=='qsp'?esc(pip(o.vol_uL)):isFinite(o.mass_mg)?'balance':o.ing.mode==='qsp'?'éprouvette / fiole':'')+'</td></tr>').join('')+
    '</tbody></table></div>';
}
function drawDetail(el,r){
  const sc=scaleOf(r); const c=computeRecipe(r,sc);
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="rc-back">‹ Recettes</button><span class="tag acc">'+esc(KINDS[r.kind]||'')+'</span></div>'+
    '<h2 style="margin-top:12px">'+esc(r.name)+'</h2>'+
    (r.perSample? '<div class="row"><label class="f"><span>Nombre d\'échantillons</span><input id="rc-n" inputmode="numeric" value="'+esc(sc.n)+'"></label><label class="f"><span>Marge (%)</span><input id="rc-m" inputmode="decimal" value="'+esc(sc.margin)+'"></label></div><div class="msg info">Mix pour <b>'+fmt(c.factor,4)+'</b> échantillons équivalents → volume total <b>'+fmtVol(c.V_uL)+'</b> ('+fmt(num(r.base))+' '+esc(r.baseUnit)+' par échantillon).</div>'
      : '<div class="row"><label class="f"><span>Volume à préparer</span><input id="rc-v" inputmode="decimal" value="'+esc(sc.vol)+'"></label><label class="f unit"><span>&nbsp;</span><select id="rc-u">'+Object.keys(VOL_U).map(u=>'<option'+(u===sc.unit?' selected':'')+'>'+u+'</option>').join('')+'</select></label></div>'+
        '<div class="chips">'+[100,250,500,1000,2000].map(v=>'<button class="chip" data-v="'+v+'">'+(v>=1000?v/1000+' L':v+' mL')+'</button>').join('')+'</div>')+
    detailTable(r,c)+
    (r.notes?'<div class="msg info">'+esc(r.notes)+'</div>':'')+
    '<div class="actions"><button class="b" id="rc-edit">✎ Modifier</button><button class="b" id="rc-dup">⧉ Dupliquer</button><button class="b" id="rc-print">🖨 Imprimer la fiche</button><button class="b" id="rc-log">📝 Noter au journal</button><button class="b" id="rc-inv">📦 Ajouter à l\'inventaire</button><button class="b d" id="rc-del">🗑 Supprimer</button></div></div>';
  const upd=()=>{ const keep=document.activeElement&&document.activeElement.id; const pos=document.activeElement&&document.activeElement.selectionStart; drawDetail(el,r); if(keep&&$(keep)){ $(keep).focus(); try{ $(keep).setSelectionRange(pos,pos); }catch(e){} } };
  if(r.perSample){ $('rc-n').oninput=e=>{ sc.n=e.target.value; upd(); }; $('rc-m').oninput=e=>{ sc.margin=e.target.value; upd(); }; }
  else { $('rc-v').oninput=e=>{ sc.vol=e.target.value; upd(); }; $('rc-u').onchange=e=>{ sc.unit=e.target.value; upd(); };
    el.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{ sc.vol=String(+b.dataset.v>=1000?+b.dataset.v/1000:b.dataset.v); sc.unit=+b.dataset.v>=1000?'L':'mL'; upd(); }); }
  $('rc-back').onclick=()=>{ view.mode='list'; draw(); };
  $('rc-edit').onclick=()=>{ view.mode='edit'; draw(); };
  $('rc-dup').onclick=()=>{ const d=clone(r); d.id=uid(); d.name=r.name+' (copie)'; recipes.splice(recipes.indexOf(r)+1,0,d); saveR(); view.id=d.id; view.mode='edit'; draw(); toast('Recette dupliquée'); };
  const summary=()=>r.name+' — '+fmtVol(c.V_uL)+' : '+c.rows.map(o=>(o.ing.name||'?')+' '+(isFinite(o.vol_uL)?fmtVol(o.vol_uL):isFinite(o.mass_mg)?fmtMass(o.mass_mg):'?')).join(', ');
  $('rc-print').onclick=()=>printDoc('Fiche de préparation — '+r.name, '<p><b>'+esc(KINDS[r.kind]||'')+'</b> · volume préparé : <b>'+fmtVol(c.V_uL)+'</b>'+(r.perSample?' ('+fmt(c.factor,4)+' échantillons équivalents)':'')+'</p>'+detailTable(r,c)+(r.notes?'<p>'+esc(r.notes)+'</p>':'')+'<div class="sign"><div>Préparé par :</div><div>Date / heure :</div><div>Étiquette posée ☐</div></div>');
  $('rc-log').onclick=()=>journalAdd('Recette', r.name, summary());
  $('rc-inv').onclick=()=>{
    const conc=c.rows.find(o=>o.ing.mode==='conc' && !o.warn);
    const solv=r.ings.find(g=>g.mode==='qsp');
    const days=num(r.shelf)>0?num(r.shelf):30; const d=new Date(); d.setDate(d.getDate()+days);
    addInventory({name:r.name, mw:conc&&num(conc.ing.mw)>0?num(conc.ing.mw):null, conc_ug:conc?toUg(num(conc.ing.value),conc.ing.unit,num(conc.ing.mw)):null, unit:conc?conc.ing.unit:'mg/mL', solvent:solv?solv.name:'', expiry:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()), note:'Recette · '+fmtVol(c.V_uL)});
    toast('Ajoutée à l\'inventaire (validité '+days+' j)');
  };
  $('rc-del').onclick=()=>{ if(confirm('Supprimer la recette « '+r.name+' » ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('recipe','Recette : '+r.name,r); recipes=recipes.filter(x=>x!==r); saveR(); view.mode='list'; draw(); } };
}
function unitOpts(mode,cur){
  let us=[]; if(mode==='vol') us=Object.keys(VOL_U); else if(mode==='mass') us=Object.keys(MASS_UN); else if(mode==='conc') return '<optgroup label="Massique">'+Object.keys(MASS_U).map(u=>'<option'+(u===cur?' selected':'')+'>'+u+'</option>').join('')+'</optgroup><optgroup label="Molaire">'+Object.keys(MOL_U).map(u=>'<option'+(u===cur?' selected':'')+'>'+u+'</option>').join('')+'</optgroup>';
  return us.map(u=>'<option'+(u===cur?' selected':'')+'>'+u+'</option>').join('');
}
function drawEdit(el,r){
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="re-back">‹ Retour</button><h2 style="margin:0">✎ Modifier la recette</h2></div>'+
    '<div class="row" style="margin-top:12px"><label class="f" style="flex:2"><span>Nom</span><input id="re-name" value="'+esc(r.name)+'"></label><label class="f"><span>Type</span><select id="re-kind">'+Object.entries(KINDS).map(([k,l])=>'<option value="'+k+'"'+(r.kind===k?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label></div>'+
    '<div class="row"><label class="f"><span>Étiquettes (séparées par des virgules)</span><input id="re-tags" value="'+esc((r.tags||[]).join(', '))+'"></label><label class="f sm"><span>Validité (jours)</span><input id="re-shelf" inputmode="numeric" value="'+esc(r.shelf||'')+'"></label></div>'+
    '<label class="flex" style="margin:4px 0 10px"><input type="checkbox" id="re-ps"'+(r.perSample?' checked':'')+'> Mélange <b>par échantillon</b> (mastermix : n échantillons + marge)</label>'+
    '<div class="row"><label class="f"><span>'+(r.perSample?'Volume par échantillon':'Volume de référence de la recette')+'</span><input id="re-base" inputmode="decimal" value="'+esc(r.base)+'"></label><label class="f unit"><span>&nbsp;</span><select id="re-bu">'+unitOpts('vol',r.baseUnit)+'</select></label></div>'+
    '<h3>Ingrédients</h3><div class="tablewrap"><table class="edtab"><thead><tr><th>Ingrédient</th><th>Mode</th><th>Valeur</th><th>Unité</th><th>M (g/mol)</th><th>Stock (option.)</th><th></th></tr></thead><tbody id="re-ings">'+
    r.ings.map((g,i)=>'<tr data-i="'+i+'"><td style="min-width:170px"><input data-g="name" value="'+esc(g.name)+'" list="lib-list"></td>'+
      '<td style="min-width:130px"><select data-g="mode">'+Object.entries(MODES).map(([k,l])=>'<option value="'+k+'"'+(g.mode===k?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select></td>'+
      '<td style="width:80px">'+(g.mode==='qsp'?'':'<input data-g="value" inputmode="decimal" value="'+esc(g.value??'')+'">')+'</td>'+
      '<td style="width:95px">'+(['vol','mass','conc'].includes(g.mode)?'<select data-g="unit">'+unitOpts(g.mode,g.unit)+'</select>':'')+'</td>'+
      '<td style="width:85px">'+(g.mode==='conc'?'<input data-g="mw" inputmode="decimal" value="'+esc(g.mw??'')+'">':'')+'</td>'+
      '<td style="min-width:150px">'+(g.mode==='conc'?'<div class="flex" style="flex-wrap:nowrap"><input data-g="stock" inputmode="decimal" placeholder="vide = solide" value="'+esc(g.stock??'')+'" style="width:80px"><select data-g="stockUnit" style="width:90px">'+unitOpts('conc',g.stockUnit||g.unit)+'</select></div>':'')+'</td>'+
      '<td><button class="b s d" data-del="'+i+'">✕</button></td></tr>').join('')+
    '</tbody></table></div><div class="actions" style="margin-top:6px"><button class="b s" id="re-add">+ Ingrédient</button></div>'+
    '<div class="muted" style="margin-top:6px">Modes : <b>Volume / Masse</b> = quantité pour le volume de référence (mise à l\'échelle) ; <b>% v/v</b> et <b>% m/v</b> = proportion du volume final ; <b>Concentration finale</b> = masse de solide à peser (M nécessaire si molaire) ou volume d\'une solution stock ; <b>q.s.p.</b> = compléter au volume final.</div>'+
    '<h3>Notes</h3><textarea id="re-notes" rows="3">'+esc(r.notes||'')+'</textarea>'+
    '<div class="actions"><button class="b p" id="re-ok">✓ Enregistrer</button></div></div>';
  const save=()=>{ saveR(); };
  $('re-name').oninput=e=>{ r.name=e.target.value; save(); };
  $('re-kind').onchange=e=>{ r.kind=e.target.value; save(); };
  $('re-tags').oninput=e=>{ r.tags=e.target.value.split(',').map(x=>x.trim()).filter(Boolean); save(); };
  $('re-shelf').oninput=e=>{ r.shelf=num(e.target.value)||''; save(); };
  $('re-ps').onchange=e=>{ r.perSample=e.target.checked; if(r.perSample){ r.base=100; r.baseUnit='µL'; } else { r.base=1000; r.baseUnit='mL'; } save(); drawEdit(el,r); };
  $('re-base').oninput=e=>{ r.base=e.target.value; save(); };
  $('re-bu').onchange=e=>{ r.baseUnit=e.target.value; save(); };
  $('re-notes').oninput=e=>{ r.notes=e.target.value; save(); };
  const tb=$('re-ings');
  tb.addEventListener('input',e=>{ const tr=e.target.closest('tr'), k=e.target.dataset.g; if(!tr||!k||e.target.tagName==='SELECT') return; r.ings[+tr.dataset.i][k]=e.target.value; save(); });
  tb.addEventListener('change',e=>{ const tr=e.target.closest('tr'), k=e.target.dataset.g; if(!tr||!k) return; const g=r.ings[+tr.dataset.i]; g[k]=e.target.value;
    if(k==='mode'){ g.unit= g.mode==='vol'?'mL': g.mode==='mass'?'g': g.mode==='conc'?'mM':''; drawEdit(el,r); }
    if(k==='name' && g.mode==='conc' && !num(g.mw)){ const mw=mwFromName(g.name); if(mw){ g.mw=fmtIn(mw,6); drawEdit(el,r); } }
    save(); });
  tb.addEventListener('click',e=>{ const d=e.target.closest('[data-del]'); if(d){ r.ings.splice(+d.dataset.del,1); save(); drawEdit(el,r); } });
  $('re-add').onclick=()=>{ r.ings.push(ing('','vol',1,'mL')); save(); drawEdit(el,r); };
  const done=()=>{ if(!r.name.trim()){ toast('Donne un nom à la recette'); return; } view.mode='detail'; draw(); toast('Recette enregistrée'); };
  $('re-ok').onclick=done; $('re-back').onclick=done;
}

registerTool({id:'recettes', name:'Recettes', fam:'prep', icon:'📋', desc:'Phases mobiles, tampons, mix', kw:'recette phase mobile tampon buffer mastermix mix extraction solvant acide formique acetate formiate',
  render, onShow:()=>draw(), study:true,
  help:'<p>Recettes enregistrées et modifiables : phases mobiles, tampons volatils, solvants d\'extraction, mélanges.</p><p><b>Mise à l\'échelle</b> : saisis le volume voulu, toutes les quantités sont recalculées. Pour un <b>mastermix</b> (recette « par échantillon ») : nombre d\'échantillons + marge (%).</p><p>Modes d\'ingrédient : volume, masse, % v/v, % m/v, concentration finale (masse à peser ou volume de stock), q.s.p. (compléter au volume).</p><p>Chaque recette peut être imprimée, notée au journal, ajoutée à l\'inventaire (avec péremption), dupliquée ou supprimée (corbeille 30 jours). Les recettes fournies sont des exemples à adapter aux pratiques du labo.</p>'});
addSearch(q=>recipes.filter(r=>norm(r.name+' '+(r.tags||[]).join(' ')).includes(q)).slice(0,6).map(r=>({kind:'Recette', title:r.name, sub:KINDS[r.kind], icon:'📋', fam:'prep', open:()=>{ view.mode='detail'; view.id=r.id; go('recettes'); draw(); }})));
TRASH_RESTORE.recipe=d=>{ if(!recipes.some(x=>x.id===d.id)) recipes.push(d); saveR(); draw(); };
window.Recipes={compute:computeRecipe, list:()=>recipes};
})();
