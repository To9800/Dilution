/* Tables de référence (LC/MS) + tables personnelles + calculateur d'adduits */
'use strict';
(function(){
const ME=0.000548579909;
function monoOf(f){ if(!f) return 0; const c=parseFormula(f); return c? massOf(c,MONO) : NaN; }
function adductMz(M, ad){ const z=ad.z; return ((ad.m||1)*M + monoOf(ad.add) - monoOf(ad.rem) - z*ME)/Math.abs(z); }
window.adductMz=adductMz;
const f4=x=>isFinite(x)? x.toFixed(4) : '—';
const fr=x=>x==null?'—':String(x).replace('.',',');

function builtinTables(){
  const T=[];
  T.push({id:'aa', name:'Acides aminés', icon:'🔤', note:'Masses calculées depuis les formules (forme neutre). pKa et pI à 25 °C : valeurs classiques des manuels (type Lehninger), elles varient légèrement selon les sources.',
    cols:['Nom','3 l.','1 l.','Formule','M moy.','Mono.','[M+H]+','[M−H]−','pKa COOH','pKa NH3+','pKa chaîne','pI'],
    rows:REF.aa.map(([n,t,o,f,p1,p2,pr,pi])=>{ const fi=formulaInfo(f); return [n,t,o,f,fi.avg.toFixed(2),f4(fi.mono),f4(fi.mh),f4(fi.mmh),fr(p1),fr(p2),fr(pr),fr(pi)]; }), num:[4,5,6,7,8,9,10,11]});
  T.push({id:'adducts', name:'Adduits ESI', icon:'⚡', note:'Décalage de masse par rapport à la masse monoisotopique neutre M (z = 1) ; pour z > 1, m/z = (M + Δ)/z. Calculé avec les masses exactes des éléments et de l\'électron. Calculateur pour un composé : outil « Adduits d\'un composé ».',
    cols:['Adduit','Polarité','Charge','Ajout','Retrait','Δ masse (pour 1 M, z=1)'],
    rows:REF.adducts.map(a=>[a.n, a.z>0?'+':'−', String(Math.abs(a.z)), a.add||'', a.rem||'', a.m>1||Math.abs(a.z)>1? '—' : (adductMz(0,a)>=0?'+':'')+adductMz(0,a).toFixed(5)]), num:[5]});
  const crow=[]; REF.contam.forEach(c=>{ const M=monoOf(c.f); c.a.forEach(an=>{ const ad=REF.adducts.find(x=>x.n.replace('−','-')===an.replace('−','-')); crow.push([c.n,c.f,an,f4(adductMz(M,ad)),c.src]); }); });
  REF.repeat.forEach(r=>crow.push([r.n+' — motif répété',r.f,'Δ entre pics',f4(monoOf(r.f)),r.src]));
  T.push({id:'contam', name:'Contaminants MS fréquents', icon:'🚫', note:'m/z calculés depuis les formules. Les polymères donnent des séries de pics espacés du motif répété.', cols:['Contaminant','Formule','Ion','m/z','Origine fréquente'], rows:crow, num:[3]});
  T.push({id:'solv', name:'Solvants LC/MS', icon:'🧴', note:'Densité à 20 °C, température d\'ébullition à pression normale, coupure UV (absorbance 1, cuve 1 cm). Viscosité volontairement absente (valeurs trop variables selon la température et les mélanges).',
    cols:['Solvant','Formule','M (g/mol)','Densité (g/mL)','Ébullition (°C)','Coupure UV (nm)','Miscible à l\'eau'],
    rows:REF.solv.map(([n,f,d,b,uv,m])=>[n,f,formulaInfo(f).avg.toFixed(2),fr(d),fr(b),uv==null?'—':String(uv),m]), num:[2,3,4,5]});
  T.push({id:'buffers', name:'Tampons / additifs volatils', icon:'⚗️', note:REF.avoid, cols:['Additif','Formule','pKa (25 °C)','Zone tampon (pH)','Concentration usuelle','Usage'], rows:REF.buffers});
  T.push({id:'prefix', name:'Préfixes SI', icon:'🔢', cols:['Préfixe','Symbole','Facteur'], rows:REF.prefix});
  T.push({id:'const', name:'Constantes', icon:'🔬', cols:['Constante','Symbole','Valeur','Remarque'], rows:REF.const});
  T.push({id:'ghs', name:'Pictogrammes SGH', icon:'⚠️', note:'Les pictogrammes officiels sont des losanges à bord rouge ; les émojis ne servent qu\'à repérer la ligne. Mentions de danger exactes : voir la FDS du fournisseur.', cols:['Code','','Signification','Exemples'], rows:REF.ghs});
  T.push({id:'hphr', name:'Mentions de danger (H)', icon:'📕', note:'Sélection des mentions les plus courantes au labo LC/MS. Les mentions applicables à un produit sont celles de sa FDS (elles dépendent du fournisseur et de la concentration).', cols:['Code','Mention'], rows:REF.hphr});
  return T;
}
let BUILTIN=null;
let mine=load('mytables',[]);
const saveMine=()=>store('mytables',mine);
let sel='aa', q='';
function allTables(){ if(!BUILTIN) BUILTIN=builtinTables(); return BUILTIN.concat(mine.map(t=>Object.assign({mine:true, icon:'🗂️'},t))); }

function render(el, params){ if(params&&params.t) sel=params.t; if(params&&params.q) q=params.q; el.innerHTML='<div id="tb-main"></div>'; draw(); }
function draw(){
  const el=$('tb-main'); if(!el) return;
  const T=allTables(); let t=T.find(x=>x.id===sel)||T[0]; sel=t.id;
  const nq=norm(q);
  let body='';
  if(nq){
    const hits=[]; T.forEach(tt=>tt.rows.forEach(r=>{ if(norm(r.join(' ')).includes(nq)) hits.push([tt,r]); }));
    body='<div class="muted" style="margin-bottom:8px">'+hits.length+' ligne(s) trouvée(s) dans toutes les tables</div>'+
      [...new Set(hits.map(h=>h[0]))].map(tt=>'<h3>'+tt.icon+' '+esc(tt.name)+'</h3>'+tableHTML(tt, hits.filter(h=>h[0]===tt).map(h=>h[1]))).join('');
  } else {
    body=(t.note?'<div class="msg info">'+esc(t.note)+'</div>':'')+(t.mine? editHTML(t) : tableHTML(t,t.rows));
  }
  el.innerHTML='<div class="card"><input id="tb-q" type="search" placeholder="🔎 Chercher dans toutes les tables (ex. 371, Na, acétonitrile, H225…)" value="'+esc(q)+'">'+
    '<div class="chips" style="margin-top:10px">'+T.map(x=>'<button class="chip'+(x.id===sel&&!nq?' on':'')+'" data-t="'+x.id+'">'+x.icon+' '+esc(x.name)+'</button>').join('')+'<button class="chip" id="tb-new">＋ Ma table</button></div></div>'+
    '<div class="card">'+(nq?'':'<h2>'+t.icon+' '+esc(t.name)+'</h2>')+body+'</div>';
  $('tb-q').oninput=e=>{ q=e.target.value; const p=e.target.selectionStart; draw(); $('tb-q').focus(); $('tb-q').setSelectionRange(p,p); };
  el.querySelectorAll('[data-t]').forEach(c=>c.onclick=()=>{ sel=c.dataset.t; q=''; draw(); });
  $('tb-new').onclick=()=>{ const nt={id:'my'+uid(), name:'Ma table', cols:['Colonne 1','Colonne 2'], rows:[['','']]}; mine.push(nt); saveMine(); sel=nt.id; q=''; draw(); };
  if(t.mine && !nq) bindEdit(t);
}
function tableHTML(t, rows){
  return '<div class="tablewrap"><table><thead><tr>'+t.cols.map((c,i)=>'<th'+((t.num||[]).includes(i)?' class="n"':'')+'>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(r=>'<tr>'+r.map((c,i)=>'<td'+((t.num||[]).includes(i)?' class="n"':'')+'>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function editHTML(t){
  return '<div class="row"><label class="f"><span>Nom de la table</span><input id="mt-name" value="'+esc(t.name)+'"></label></div>'+
    '<div class="tablewrap"><table class="edtab"><thead><tr>'+t.cols.map((c,i)=>'<th><input data-col="'+i+'" value="'+esc(c)+'" style="font-weight:600"></th>').join('')+'<th></th></tr></thead><tbody>'+
    t.rows.map((r,ri)=>'<tr>'+t.cols.map((c,ci)=>'<td><input data-r="'+ri+'" data-c="'+ci+'" value="'+esc(r[ci]??'')+'"></td>').join('')+'<td><button class="b s d" data-delrow="'+ri+'">✕</button></td></tr>').join('')+
    '</tbody></table></div><div class="actions"><button class="b s" id="mt-addrow">+ Ligne</button><button class="b s" id="mt-addcol">+ Colonne</button><button class="b s" id="mt-delcol">− Dernière colonne</button><button class="b s" id="mt-csv">⬇ CSV</button><button class="b s d" id="mt-del">🗑 Supprimer la table</button></div>';
}
function bindEdit(t){
  const real=mine.find(x=>x.id===t.id);
  $('mt-name').oninput=e=>{ real.name=e.target.value; saveMine(); };
  document.querySelectorAll('#tb-main [data-col]').forEach(i=>i.oninput=()=>{ real.cols[+i.dataset.col]=i.value; saveMine(); });
  document.querySelectorAll('#tb-main [data-r]').forEach(i=>i.oninput=()=>{ real.rows[+i.dataset.r][+i.dataset.c]=i.value; saveMine(); });
  document.querySelectorAll('#tb-main [data-delrow]').forEach(b=>b.onclick=()=>{ real.rows.splice(+b.dataset.delrow,1); saveMine(); draw(); });
  $('mt-addrow').onclick=()=>{ real.rows.push(real.cols.map(()=>'')); saveMine(); draw(); };
  $('mt-addcol').onclick=()=>{ real.cols.push('Colonne '+(real.cols.length+1)); real.rows.forEach(r=>r.push('')); saveMine(); draw(); };
  $('mt-delcol').onclick=()=>{ if(real.cols.length<2) return; real.cols.pop(); real.rows.forEach(r=>r.pop()); saveMine(); draw(); };
  $('mt-csv').onclick=()=>download(fileSafe(real.name)+'.csv', toCSV(real.rows.map(r=>Object.fromEntries(r.map((v,i)=>[i,v]))), real.cols.map((h,i)=>({k:i,h}))), 'text/csv;charset=utf-8');
  $('mt-del').onclick=()=>{ if(confirm('Supprimer la table « '+real.name+' » ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('mytable','Table : '+real.name,real); mine=mine.filter(x=>x!==real); saveMine(); sel='aa'; draw(); } };
}
registerTool({id:'tables', name:'Tables de référence', fam:'ref', icon:'📚', desc:'Acides aminés, solvants, contaminants…', kw:'tables reference acides amines pka solvants densite contaminants siloxane phtalate tampons volatils prefixes constantes sgh pictogrammes danger',
  render, onShow:(el,p)=>{ if(p&&p.t){ sel=p.t; q=p.q||''; } draw(); },
  help:'<p>Tables orientées LC/MS : acides aminés (masses, pKa, pI), adduits ESI, contaminants fréquents (siloxanes, phtalates, PEG…), solvants (densité, ébullition, coupure UV), tampons volatils, préfixes, constantes, pictogrammes SGH, mentions H.</p><p>Toutes les masses et m/z sont <b>calculées</b> à partir des formules (pas de saisie manuelle). La recherche en haut parcourt toutes les tables (ex. tape « 371 » pour retrouver un siloxane).</p><p>« ＋ Ma table » crée une table personnelle modifiable (export CSV).</p>'});
addSearch(q=>{ const out=[]; allTables().forEach(t=>t.rows.forEach(r=>{ if(out.length<8 && norm(r.join(' ')).includes(q)) out.push({kind:'Table — '+t.name, title:r[0], sub:r.slice(1,4).filter(Boolean).join(' · '), icon:t.icon, fam:'ref', open:()=>go('tables',{t:t.id,q:r[0]})}); })); return out; });
TRASH_RESTORE.mytable=d=>{ if(!mine.some(x=>x.id===d.id)) mine.push(d); saveMine(); draw(); };

/* ---------- Adduits d'un composé ---------- */
let ad={src:'', formula:'', mass:'', pol:'both', charge:''};
function renderAd(el){
  el.innerHTML='<div class="grid"><div class="card"><h2>⚡ m/z des adduits d\'un composé</h2>'+
    '<div class="row"><label class="f"><span>Composé (bibliothèque ou inventaire)</span><input id="ad-name" list="ad-list" autocomplete="off" placeholder="ex. L-Tryptophane"></label></div><datalist id="ad-list"></datalist>'+
    '<div class="row"><label class="f"><span>Formule brute</span><input id="ad-f" placeholder="ex. C11H12N2O2"></label><label class="f"><span>ou masse monoisotopique (neutre)</span><input id="ad-m" inputmode="decimal"></label></div>'+
    '<div class="seg"><label><input type="radio" name="ad-pol" value="both" checked>Les deux</label><label><input type="radio" name="ad-pol" value="pos">ESI +</label><label><input type="radio" name="ad-pol" value="neg">ESI −</label></div>'+
    '<div id="ad-info" class="muted"></div></div><div class="card"><h2>Résultat</h2><div id="ad-res"></div><div class="actions"><button class="b" id="ad-copy">📋 Copier la liste</button><button class="b" id="ad-print">🖨 Imprimer</button></div></div></div>';
  const names=[...new Set(library.map(x=>x.name).concat(inventory.filter(i=>i.formula).map(i=>i.name)))].sort((a,b)=>a.localeCompare(b,'fr'));
  $('ad-list').innerHTML=names.map(n=>'<option value="'+esc(n)+'">').join('');
  $('ad-name').onchange=()=>{ const n=$('ad-name').value.trim(); const l=libLookup(n)||inventory.find(i=>i.name===n&&i.formula); if(l){ $('ad-f').value=l.formula; $('ad-m').value=''; } calcAd(); };
  $('ad-f').oninput=()=>{ $('ad-m').value=''; calcAd(); }; $('ad-m').oninput=()=>calcAd();
  el.querySelectorAll('input[name=ad-pol]').forEach(r=>r.onchange=calcAd);
  $('ad-copy').onclick=()=>{ const t=(ad.rows||[]).map(r=>r[0]+'\t'+r[1].toFixed(4)).join('\n'); if(navigator.clipboard) navigator.clipboard.writeText(t).then(()=>toast('Copié'),()=>toast('Copie impossible')); };
  $('ad-print').onclick=()=>{ if(ad.rows) printDoc('Adduits — '+($('ad-name').value||$('ad-f').value||'composé'), $('ad-res').innerHTML); };
  calcAd();
}
function calcAd(){
  const f=$('ad-f').value.trim(); let M=NaN, info='';
  if(f){ const fi=formulaInfo(f); if(fi){ M=fi.mono; info='M monoisotopique = <b>'+fi.mono.toFixed(5)+'</b> · M moyenne = '+fi.avg.toFixed(3)+' g/mol'; } else info='<span style="color:var(--bad)">Formule non reconnue</span>'; }
  else { M=num($('ad-m').value); if(M>0) info='M monoisotopique = <b>'+M+'</b>'; }
  $('ad-info').innerHTML=info;
  if(!(M>0)){ $('ad-res').innerHTML=msg('info','Choisis un composé, saisis une formule ou une masse.'); ad.rows=null; return; }
  const pol=radio('ad-pol');
  const list=REF.adducts.filter(a=>pol==='both'||(pol==='pos'?a.z>0:a.z<0)).filter(a=>!(a.n.startsWith('[M]+')&&!f));
  ad.rows=list.map(a=>[a.n, adductMz(M,a)]);
  $('ad-res').innerHTML='<div class="tablewrap"><table><thead><tr><th>Adduit</th><th class="n">m/z</th><th class="n">±5 ppm</th></tr></thead><tbody>'+
    ad.rows.map(([n,mz])=>'<tr><td>'+esc(n)+'</td><td class="n"><b>'+mz.toFixed(4)+'</b></td><td class="n muted">'+(mz*(1-5e-6)).toFixed(4)+' – '+(mz*(1+5e-6)).toFixed(4)+'</td></tr>').join('')+'</tbody></table></div>';
}
registerTool({id:'adduits', name:'Adduits d\'un composé', fam:'ref', icon:'⚡', desc:'m/z [M+H]+, [M+Na]+, [M−H]−…', kw:'adduit mz masse exacte esi positif negatif sodium ammonium formiate', render:renderAd,
  help:'<p>Choisis un composé de la bibliothèque ou de l\'inventaire (ou saisis une formule / une masse monoisotopique) : l\'appli calcule le m/z de ~30 adduits ESI positifs et négatifs, avec la fenêtre ±5 ppm.</p><p>Calcul : m/z = (n·M + Δ(ajout) − Δ(retrait) − z·mₑ) / |z|, avec les masses exactes des éléments et de l\'électron.</p>'});
})();
