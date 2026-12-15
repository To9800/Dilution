/* v2.1 — nouvel accueil, parcours guidé « Nouvelle dilution » (Contexte → Départ → Objectif → Plan), liste des préparations, barre du bas */
'use strict';
(function(){
const IC={
  help:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.4"/><path d="M12 17h.01"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  scale:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v3"/><path d="M5 21h14"/><path d="M7 21l2-9h6l2 9"/><path d="M4 9h16"/></svg>',
  flask:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6"/><path d="M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/></svg>',
  list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13"/><path d="M3 6h.01M3 12h.01M3 18h.01"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" width="20" height="20"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
};
const MATRICES=['Solvant pur','Plasma','Sérum','Urine','Tissu','Cellules','Autre'];
const IONS=['ESI+','ESI−','ESI+ et ESI−'];
const NICEV=[50,100,150,200,250,300,400,500,750,1000,1500,2000,2500,5000,10000,20000,50000];
let ctx=Object.assign({study:'', op:'', matrix:'Solvant pur', matrixOther:'', solvent:'', ion:'ESI+', lo:'', hi:'', rUnit:'ng/mL', injVol:'5', nInj:'3', dead:'50'}, load('ctx',{}));
let preps=load('preps',[]);
const saveCtx=()=>store('ctx',ctx), savePreps=()=>store('preps',preps);
let W=null;
function newW(from){ return {id:uid(), step:0, from:from||'pesee',
  s:{compound:'', formula:'', mw:'', mass:'', mu:'mg', purity:'100', mwSalt:'', stockC:'1', stockU:'mg/mL', stockSolv:'', invId:'', list:'', listMode:'conc', listUnit:'µg/mL'},
  g:{mode:'conc', c:'', u:'µg/mL', vf:'', nPts:'7', hi:'', lo:'', gU:'ng/mL', spacing:'log', ratio:'20'}, plan:0, done:[] }; }

/* ---------- calculs ---------- */
function volNeed(){ const n=num(ctx.nInj), v=num(ctx.injVol), d=num(ctx.dead); return (n>0&&v>0)? n*v+(d>0?d:0) : NaN; }
function volAuto(){ const need=volNeed(); if(!isFinite(need)) return 1000; return NICEV.find(x=>x>=need*1.1)||Math.ceil(need*1.1/1000)*1000; }
function vFinal(){ const v=num(W.g.vf); return v>0? v : volAuto(); }
function startInfo(){
  const s=W.s;
  if(W.from==='pesee'){
    const mw=num(s.mw), mass=num(s.mass), mass_mg=mass*(s.mu==='µg'?1e-3:s.mu==='g'?1000:1), pur=num(s.purity)>0?num(s.purity)/100:1;
    const mws=num(s.mwSalt); const salt=(mws>0&&mw>0)? mw/mws : 1; const meff=mass_mg*pur*salt;
    const C=toUg(num(s.stockC), s.stockU, mw);
    if(!(mass>0)||!(C>0)) return {ok:false, why: !(mass>0)?'Indique la masse pesée.':(isMolar(s.stockU)&&!(mw>0)?'Unité molaire : indique la masse molaire (choisis le composé).':'Indique la concentration de la solution mère.')};
    const V_uL=meff*1000/C*1000;
    return {ok:true, name:s.compound||'Composé', mw:mw>0?mw:null, C0:C, V_uL, meff, mass, mu:s.mu, solv:s.stockSolv||ctx.solvent||settings.solvent, salt, pur};
  }
  if(W.from==='inv'){ const it=inventory.find(x=>x.id===s.invId); if(!it) return {ok:false, why:'Choisis une solution dans la liste.'}; if(it.conc_ug==null) return {ok:false, why:'Cette solution n\'a pas de concentration enregistrée.'};
    return {ok:true, name:it.name, mw:it.mw||null, C0:it.conc_ug, item:it, expired:invStatus(it).cls==='bad'}; }
  const rows=parsePasted(s.list).map(r=>({name:(r[0]||'').trim(), v:num(r[1])})).filter(r=>r.name&&r.v>0);
  if(!rows.length) return {ok:false, why:'Colle ou saisis au moins un échantillon (nom + valeur).'};
  return {ok:true, rows};
}
function targetUg(si){ const mw=si.mw; return toUg(num(W.g.c), W.g.u, mw); }
function gammePoints(){ const n=Math.round(num(W.g.nPts)), hi=num(W.g.hi), lo=num(W.g.lo); if(!(n>=2)||!(hi>0)||!(lo>0)||lo>=hi) return [];
  const pts=[]; for(let i=0;i<n;i++) pts.push(W.g.spacing==='lin'? hi-(hi-lo)*i/(n-1) : hi*Math.pow(lo/hi,i/(n-1)));
  return pts.map(x=>Number(x.toPrecision(3))); }
function computePlan(){
  const si=startInfo(); if(!si.ok) return {ok:false, why:si.why};
  const Vf=vFinal(), minP=settings.minPip;
  if(W.from==='liste'){
    const out=si.rows.map(r=>{ if(W.s.listMode==='norm'){ const k=num(W.g.ratio); return {name:r.name, v:r.v, vsol:r.v*k}; }
      const lu=W.s.listUnit==='ng/µL'?'µg/mL':W.s.listUnit, Ci=toUg(r.v, lu), Ct=toUg(num(W.g.c), W.g.u);
      if(!(Ct>0)) return {name:r.name, v:r.v, err: isMolar(W.g.u)? 'cible en molaire : utilise une unité massique pour une liste' : 'cible ?'};
      if(!(Ci>0)) return {name:r.name, v:r.v, err:'unité molaire : utilise une unité massique pour une liste'};
      const R=Ci/Ct; if(R<1) return {name:r.name, v:r.v, err:'trop dilué ('+fmt(R*100,3)+' % de la cible)'};
      const vs=Vf/R; return {name:r.name, v:r.v, vs, vd:Vf-vs, warn: vs<minP? 'prélèvement < '+fmt(minP)+' µL : prédiluer au 1/'+fmt(Math.pow(10,Math.ceil(Math.log10(minP/vs)))) : ''}; });
    return {ok:true, kind:'liste', si, Vf, rows:out};
  }
  if(W.g.mode==='gamme'){
    const pts=gammePoints(); if(!pts.length) return {ok:false, why:'Indique le point le plus haut, le plus bas et le nombre de points.'};
    const ug=pts.map(p=>toUg(p,W.g.gU,si.mw)); if(ug.some(x=>!(x>0))) return {ok:false, why:'Points en unité molaire : il faut la masse molaire.'};
    const g=planGammeDirect(si.C0, ug, Vf, minP, settings.margin, settings.vint); if(g.err) return {ok:false, why:g.err};
    return {ok:true, kind:'gamme', si, Vf, pts, g};
  }
  const Ct=targetUg(si); if(!(Ct>0)) return {ok:false, why: isMolar(W.g.u)&&!si.mw? 'Unité molaire : il faut la masse molaire.' : 'Indique la concentration voulue.'};
  const F=si.C0/Ct; if(F<1) return {ok:false, why:'La concentration voulue est plus élevée que la solution de départ.'};
  const plans= F===1? [] : planDilution(F, Vf, settings.vint, minP);
  if(W.plan>=plans.length) W.plan=0;
  return {ok:true, kind:'conc', si, Vf, F, Ct, plans, p:plans[W.plan]};
}

/* ---------- accueil ---------- */
window.renderHome2=function(el){
  const st=studyInfo(); const box=$('home2'); if(!box) return;
  const recent=preps.slice(0,4);
  let alerts=[]; ALERTS.forEach(fn=>{ try{ alerts=alerts.concat(fn()||[]); }catch(e){} });
  box.innerHTML='<div class="h2-head"><span class="avatar">'+esc((ctx.op||st.op||'?').trim().charAt(0).toUpperCase()||'?')+'</span>'+
    '<button class="grow" id="h2-ctx" style="flex:1;min-width:0;text-align:left;background:none;border:0;font:inherit;color:inherit;cursor:pointer;padding:0"><div class="muted" style="font-size:13px">Étude en cours</div><div style="font-weight:800;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc((ctx.study||st.name||'Aucune étude')+' · '+matrixName())+'</div></button>'+
    '<button class="round" id="h2-theme" aria-label="Thème clair ou sombre">'+IC.moon+'</button><button class="round" id="h2-help" aria-label="Aide">'+IC.help+'</button></div>'+
    '<h1 class="h-title">Nouvelle dilution</h1><p class="h-sub">Tu pars de quoi ?</p>'+
    startBtn('pesee','c1',IC.scale,'Une pesée de poudre','Solution mère, puis dilution ou gamme')+
    startBtn('inv','c2',IC.flask,'Une solution existante','Choisie dans ton inventaire ('+inventory.length+')')+
    startBtn('liste','c3',IC.list,'Une liste d\'échantillons','Concentrations ou masses, collées d\'Excel')+
    '<div class="sec-h"><h2>Récemment</h2>'+(preps.length?'<a href="#/preps">Tout voir</a>':'')+'</div>'+
    (recent.length? '<div class="recents">'+recent.map((p,i)=>'<button class="rc'+(i===0?' first':'')+'" data-prep="'+p.id+'"><span class="w">'+esc(relDay(p.ts))+'</span><span class="n">'+esc(p.title)+'</span><span class="s">'+esc(p.sub||'')+'</span></button>').join('')+'</div>'
      : '<div class="wz-card muted" style="font-size:14.5px">Tes préparations apparaîtront ici : un toucher pour les reprendre ou les refaire.</div>')+
    alerts.slice(0,3).map(a=>'<div class="home2-alert '+a.cls+'" data-go="'+esc(a.go||'')+'">'+a.html+'</div>').join('')+
    '<div class="sec-h"><h2>Calculs rapides</h2><a href="#/outils">Tous les outils</a></div>'+
    '<div class="chips">'+[['c1v1','C1·V1'],['gamme','Gamme (avancé)'],['convert','Convertisseur'],['mix','Mélange'],['recettes','Recettes'],['minuteur','Minuteurs']].filter(([id])=>toolById(id)).map(([id,l])=>'<a class="chip" href="#/'+id+'" style="text-decoration:none">'+l+'</a>').join('')+'</div>';
  box.querySelectorAll('[data-from]').forEach(b=>b.onclick=()=>{ W=newW(b.dataset.from); go('dilution'); });
  box.querySelectorAll('[data-prep]').forEach(b=>b.onclick=()=>openPrep(b.dataset.prep));
  box.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>{ if(a.dataset.go) go(a.dataset.go); });
  $('h2-ctx').onclick=()=>{ W=newW(W?W.from:'pesee'); go('dilution'); };
  $('h2-theme').onclick=()=>{ const cur=document.documentElement.dataset.theme; setTheme(cur==='dark'?'light':'dark'); };
  $('h2-help').onclick=()=>modal('<h2>Comment ça marche ?</h2><div class="help"><p><b>1. Choisis ton point de départ</b> : une pesée de poudre, une solution déjà prête (inventaire) ou une liste d\'échantillons.</p><p><b>2. Laisse-toi guider</b> en 4 étapes : Contexte → Départ → Objectif → Plan. Le bouton ❓ de chaque étape explique quoi faire.</p><p><b>3. À la paillasse</b>, coche chaque étape du plan au fur et à mesure, puis imprime ou enregistre (inventaire + journal).</p><p>Les autres outils (pipettes, plaques, rangement, tables…) sont dans <b>Outils</b>, en bas à droite.</p></div><div class="actions"><button class="b p right" data-close>Compris</button></div>');
};
function matrixName(){ return ctx.matrix==='Autre'? (ctx.matrixOther||'autre matrice') : ctx.matrix; }
function startBtn(k,c,ic,t,d){ return '<button class="start" data-from="'+k+'"><span class="si '+c+'">'+ic+'</span><span style="flex:1;min-width:0"><div class="t">'+t+'</div><div class="d">'+d+'</div></span><span aria-hidden="true" style="font-size:22px;color:var(--acc)">›</span></button>'; }
function relDay(ts){ const d=Math.floor((new Date(todayISO()+'T00:00:00')-new Date(new Date(ts).toDateString()))/86400000); if(d<=0) return 'aujourd\'hui'; if(d===1) return 'hier'; if(d<7) return new Date(ts).toLocaleDateString('fr-FR',{weekday:'long'}); return new Date(ts).toLocaleDateString('fr-FR'); }

/* ---------- parcours guidé ---------- */
const STEPS=['Contexte','Départ','Objectif','Plan'];
const HELP=[
  ['Décris en deux secondes <b>dans quel cadre</b> tu prépares : ça règle le solvant par défaut et le <b>volume à préparer</b> d\'après tes injections.',
   '<p><b>Étude, opérateur</b> : repris sur la fiche imprimée et dans le journal.</p><p><b>Matrice</b> : la matrice de tes échantillons (ou « solvant pur » pour des étalons).</p><p><b>Diluant</b> : le solvant utilisé pour diluer (idéalement proche de la phase mobile initiale).</p><p><b>Zone de travail</b> (facultatif) : la plage de concentrations où ta méthode est linéaire (LOQ → haut de gamme). L\'appli s\'en sert pour te proposer des cibles et une gamme.</p><p><b>Injections</b> : nombre × volume injecté + volume mort du vial = volume minimal à préparer.</p>'],
  ['D\'où pars-tu ? Saisis la <b>masse réellement pesée</b> : l\'appli calcule le volume de solvant exact.',
   '<p><b>Pesée</b> : choisis le composé (la masse molaire se remplit toute seule), saisis la masse pesée et la concentration de la solution mère voulue. Pèse « à peu près », puis ajuste le volume à la masse réelle : c\'est plus juste.</p><p><b>Solution existante</b> : touche une solution de l\'inventaire.</p><p><b>Liste</b> : colle depuis Excel deux colonnes (nom, concentration mesurée ou masse de tissu).</p>'],
  ['Que veux-tu <b>dans le vial</b> ? Choisis une concentration (ou une gamme). Le volume est calculé depuis tes injections.',
   '<p><b>Une concentration</b> : celle que tu veux injecter. Les propositions viennent de ta zone de travail (contexte).</p><p><b>Une gamme</b> : plusieurs points entre un haut et un bas (espacement logarithmique par défaut).</p><p><b>Volume</b> : calculé automatiquement, modifiable.</p>'],
  ['Voici ton plan. <b>Touche chaque étape</b> quand elle est faite à la paillasse.',
   '<p>Le plan respecte le volume minimal pipetable (réglages : '+'5 µL par défaut) en passant par des dilutions intermédiaires si besoin. D\'autres plans possibles sont proposés en dessous.</p><p><b>Enregistrer</b> ajoute la préparation à tes préparations récentes, au journal et (pour une pesée) la solution mère à l\'inventaire.</p>']
];
function renderWizard(el){ if(!W) W=newW('pesee'); el.innerHTML='<div class="wz" id="wz"></div>'; drawW(); }
function drawW(){
  const el=$('wz'); if(!el) return;
  const st=W.step;
  const chips=[ctx.study||studyInfo().name, matrixName(), ctx.ion, (W.from==='inv'&&startInfo().ok)? startInfo().name : (W.s.compound||'')].filter(Boolean);
  let body='';
  if(st===0) body=stepCtx(); else if(st===1) body=stepStart(); else if(st===2) body=stepGoal(); else body=stepPlan();
  el.innerHTML='<div class="wz-top"><button class="round" id="wz-back" aria-label="Retour">'+IC.back+'</button><div class="wz-bar"><i style="width:'+((st+1)*25)+'%"></i></div><span class="wz-n">'+(st+1)+'/4</span></div>'+
    (st>0?'<div class="ctx-chips">'+chips.map(c=>'<span>'+esc(c)+'</span>').join('')+'</div>':'')+
    '<div class="muted" style="font-weight:800;font-size:13px;letter-spacing:.06em">ÉTAPE '+(st+1)+' · '+STEPS[st].toUpperCase()+'</div>'+body;
  $('wz-back').onclick=()=>{ if(W.step>0){ W.step--; drawW(); window.scrollTo({top:0}); } else go('accueil'); };
  el.querySelectorAll('.bubble .q').forEach(b=>b.onclick=()=>modal('<h2>❓ '+STEPS[st]+'</h2><div class="help">'+HELP[st][1]+'</div><div class="actions"><button class="b p right" data-close>Compris</button></div>'));
  bindStep(el,st);
}
function bubble(i){ return '<div class="bubble"><button class="q" aria-label="Aide détaillée">'+IC.help+'</button><p>'+HELP[i][0]+' <a href="#" onclick="return false" class="more">En savoir plus</a></p></div>'; }
function choice(name,opts,cur,cls){ return '<div class="choice'+(cls?' '+cls:'')+'">'+opts.map(o=>{ const [v,l,s]=Array.isArray(o)?o:[o,o]; return '<button data-ch="'+name+'" data-v="'+esc(v)+'" class="'+(String(cur)===String(v)?'on':'')+'">'+esc(l)+(s?'<small>'+esc(s)+'</small>':'')+'</button>'; }).join('')+'</div>'; }
function field(id,label,val,extra){ return '<label class="f"><span>'+label+'</span><input id="'+id+'" value="'+esc(val??'')+'" '+(extra||'')+'></label>'; }
function foot(label,dis){ return '<div class="wz-foot">'+(W.step>0?'<button class="back" id="wz-prev">Retour</button>':'')+'<button class="go" id="wz-next"'+(dis?' disabled':'')+'>'+label+'</button></div>'; }
function uopts(cur,extra){ return ['mg/mL','µg/mL','ng/mL','pg/mL','mM','µM','nM'].concat(extra||[]).map(u=>'<option'+(u===cur?' selected':'')+'>'+u+'</option>').join(''); }

function stepCtx(){
  const st=studyInfo();
  if(!ctx.study && st.name) ctx.study=st.name; if(!ctx.op && st.op) ctx.op=st.op; if(!ctx.solvent) ctx.solvent=settings.solvent;
  const need=volNeed();
  return '<h1>Dans quel contexte ?</h1>'+bubble(0)+
    '<div class="wz-card"><div class="row">'+field('c-study','Étude / projet',ctx.study,'placeholder="ex. MetaboNuc"')+field('c-op','Opérateur',ctx.op,'placeholder="Ton nom"')+'</div></div>'+
    '<div class="wz-card"><h3>MATRICE DES ÉCHANTILLONS</h3><div class="chips">'+MATRICES.map(m=>'<button class="chip'+(ctx.matrix===m?' on':'')+'" data-mx="'+esc(m)+'">'+esc(m)+'</button>').join('')+'</div>'+
      (ctx.matrix==='Autre'?field('c-mxo','Laquelle ?',ctx.matrixOther):'')+
      '<h3 style="margin-top:14px">IONISATION</h3>'+choice('ion',IONS,ctx.ion)+
      '<label class="f"><span>Diluant (solvant de dilution / de reprise)</span><input id="c-solv" list="v2-solv" value="'+esc(ctx.solvent)+'"></label><datalist id="v2-solv">'+['MeOH/H2O 50:50','H2O/ACN 95:5','Eau + 0,1 % acide formique','MeOH','ACN','H2O',settings.solvent].map(x=>'<option value="'+esc(x)+'">').join('')+'</datalist></div>'+
    '<div class="wz-card"><h3>INJECTIONS PRÉVUES</h3><div class="row">'+field('c-n','Nombre',ctx.nInj,'inputmode="numeric"')+field('c-v','Volume injecté (µL)',ctx.injVol,'inputmode="decimal"')+field('c-d','Volume mort (µL)',ctx.dead,'inputmode="decimal"')+'</div>'+
      '<div class="msg ok" id="c-need" style="margin:0">'+(isFinite(need)?'Volume minimal : <b>'+fmtVol(need)+'</b> → on préparera <b>'+fmtVol(volAuto())+'</b>':'Complète les injections')+'</div></div>'+
    '<details class="wz-card"'+(ctx.lo||ctx.hi?' open':'')+'><summary style="font-weight:800">Zone de travail de la méthode <span class="muted">(facultatif)</span></summary><div class="muted" style="margin:6px 0 10px">Plage linéaire / de quantification : sert à proposer des cibles et une gamme adaptées.</div><div class="row">'+field('c-lo','Bas (LOQ)',ctx.lo,'inputmode="decimal"')+field('c-hi','Haut',ctx.hi,'inputmode="decimal"')+'<label class="f unit"><span>Unité</span><select id="c-ru">'+uopts(ctx.rUnit)+'</select></label></div></details>'+
    foot('Continuer');
}
function stepStart(){
  const s=W.s; let h='<h1>'+({pesee:'Ta pesée',inv:'Quelle solution ?',liste:'Tes échantillons'}[W.from])+'</h1>'+bubble(1)+
    choice('from',[['pesee','Pesée'],['inv','Solution'],['liste','Liste']],W.from);
  if(W.from==='pesee'){
    const fi=formulaInfo(s.formula);
    h+='<div class="wz-card">'+'<label class="f"><span>Composé</span><input id="s-c" list="lib-list" autocomplete="off" value="'+esc(s.compound)+'" placeholder="ex. L-Phénylalanine"></label>'+
      '<div class="row" style="margin-top:10px">'+field('s-f','Formule brute',s.formula,'placeholder="ex. C9H11NO2"')+field('s-mw','Masse molaire (g/mol)',s.mw,'inputmode="decimal"')+'</div>'+
      (fi?'<div class="muted">Monoisotopique '+fi.mono.toFixed(4)+' · [M+H]⁺ '+fi.mh.toFixed(4)+' · [M−H]⁻ '+fi.mmh.toFixed(4)+'</div>':'')+'</div>'+
      '<div class="wz-card"><h3>MASSE RÉELLEMENT PESÉE</h3><div class="bignum"><input id="s-m" inputmode="decimal" value="'+esc(s.mass)+'" placeholder="0"><select id="s-mu">'+['mg','µg','g'].map(u=>'<option'+(u===s.mu?' selected':'')+'>'+u+'</option>').join('')+'</select></div>'+
      '<details style="margin-top:10px"><summary>Pureté, sel ou hydrate</summary><div class="row">'+field('s-p','Pureté (%)',s.purity,'inputmode="decimal"')+field('s-ms','M de la forme pesée (sel)',s.mwSalt,'inputmode="decimal" placeholder="vide = identique"')+'</div></details></div>'+
      '<div class="wz-card"><h3>SOLUTION MÈRE À PRÉPARER</h3><div class="chips">'+[['1','mg/mL'],['0.1','mg/mL'],['10','mM'],['1','mM']].map(([v,u])=>'<button class="chip'+(String(num(s.stockC))===String(num(v))&&s.stockU===u?' on':'')+'" data-stk="'+v+'|'+u+'">'+fmt(num(v))+' '+u+'</button>').join('')+'</div>'+
      '<div class="row" style="margin-top:8px">'+field('s-sc','Concentration',s.stockC,'inputmode="decimal"')+'<label class="f unit"><span>&nbsp;</span><select id="s-su">'+uopts(s.stockU)+'</select></label></div>'+
      '<label class="f"><span>Solvant de la mère</span><input id="s-ss" list="v2-solv" value="'+esc(s.stockSolv||ctx.solvent||settings.solvent)+'"></label>'+
      '<div id="s-res"></div></div>';
  } else if(W.from==='inv'){
    const q=norm(W.invQ||''); const L=[...inventory].sort((a,b)=>(invStatus(a).cls==='bad')-(invStatus(b).cls==='bad')||(a.name||'').localeCompare(b.name||'','fr')).filter(it=>!q||norm(it.name+' '+it.solvent+' '+it.study).includes(q));
    h+='<input id="s-iq" placeholder="🔎 Chercher une solution" value="'+esc(W.invQ||'')+'" style="margin-bottom:10px">'+
      (L.length? L.map(it=>{ const stt=invStatus(it); return '<button class="start" data-inv="'+it.id+'" style="'+(s.invId===it.id?'outline:2.5px solid var(--acc)':'')+'"><span class="si c2">'+IC.flask+'</span><span style="flex:1;min-width:0"><div class="t">'+esc(it.name)+'</div><div class="d">'+(it.conc_ug!=null?fmt(fromUg(it.conc_ug,it.unit,it.mw))+' '+esc(it.unit):'?')+' · '+esc(it.solvent||'')+' · '+frDate(it.datePrep)+'</div></span><span class="tag '+stt.cls+'">'+esc(stt.t)+'</span></button>'; }).join('')
        : '<div class="wz-card muted">'+(inventory.length?'Aucune solution pour cette recherche.':'Ton inventaire est vide : commence par une pesée, la solution mère y sera ajoutée.')+'</div>');
  } else {
    h+='<div class="wz-card">'+choice('lm',[['conc','Concentrations','à égaliser'],['norm','Masses / volumes','normaliser']],s.listMode,'two')+
      '<label class="f"><span>Une ligne par échantillon : nom + valeur (copier-coller depuis Excel)</span><textarea id="s-l" rows="8" placeholder="Foie-01\t12,5&#10;Foie-02\t9,8">'+esc(s.list)+'</textarea></label>'+
      (s.listMode==='conc'?'<div class="row" style="margin-top:8px"><label class="f unit" style="flex:0 0 140px"><span>Unité des valeurs</span><select id="s-lu">'+uopts(s.listUnit,['ng/µL'])+'</select></label></div>':'<div class="muted" style="margin-top:6px">Valeurs en mg de tissu (ou µL de fluide).</div>')+
      '<div id="s-res" class="muted"></div></div>';
  }
  return h+foot('Continuer');
}
function stepGoal(){
  const si=startInfo(); const g=W.g;
  let h='<h1>'+(W.from==='liste'&&W.s.listMode==='norm'?'Combien de solvant ?':'Que veux-tu obtenir ?')+'</h1>'+bubble(2);
  if(W.from!=='liste') h+=choice('gm',[['conc','Une concentration','à injecter'],['gamme','Une gamme','plusieurs points']],g.mode,'two');
  if(W.from==='liste' && W.s.listMode==='norm'){
    h+='<div class="wz-card"><h3>SOLVANT D\'EXTRACTION PAR MG</h3><div class="bignum"><input id="g-r" inputmode="decimal" value="'+esc(g.ratio)+'"><span style="font-weight:800">µL / mg</span></div><div class="chips" style="margin-top:10px">'+['10','20','25','50'].map(v=>'<button class="chip'+(g.ratio===v?' on':'')+'" data-rt="'+v+'">'+v+' µL/mg</button>').join('')+'</div></div>';
  } else if(g.mode==='gamme' && W.from!=='liste'){
    if(!g.hi && ctx.hi){ g.hi=ctx.hi; g.lo=ctx.lo; g.gU=ctx.rUnit; }
    h+='<div class="wz-card"><h3>POINTS DE LA GAMME</h3><div class="row">'+field('g-hi','Plus haut',g.hi,'inputmode="decimal"')+field('g-lo','Plus bas',g.lo,'inputmode="decimal"')+'<label class="f unit"><span>Unité</span><select id="g-gu">'+uopts(g.gU)+'</select></label></div>'+
      '<div class="row">'+field('g-n','Nombre de points',g.nPts,'inputmode="numeric"')+'<label class="f"><span>Espacement</span><select id="g-sp"><option value="log"'+(g.spacing==='log'?' selected':'')+'>Logarithmique</option><option value="lin"'+(g.spacing==='lin'?' selected':'')+'>Linéaire</option></select></label></div>'+
      '<div class="muted" id="g-pts">'+(gammePoints().length? 'Points : '+gammePoints().map(x=>fmt(x,3)).join(' · ')+' '+esc(g.gU) : (ctx.hi?'':'Astuce : renseigne ta zone de travail dans le contexte pour pré-remplir.'))+'</div></div>';
  } else {
    const sug=suggestions(si);
    if(!g.c && sug.length){ g.c=String(sug[0].v); g.u=sug[0].u; }
    h+='<div class="wz-card"><h3>'+(W.from==='liste'?'CONCENTRATION CIBLE COMMUNE':'CONCENTRATION DANS LE VIAL')+'</h3>'+
      (sug.length?'<div class="choice">'+sug.map(x=>'<button data-sg="'+x.v+'|'+x.u+'" class="'+(num(g.c)===x.v&&g.u===x.u?'on':'')+'">'+fmt(x.v,3)+' '+esc(x.u)+'<small>'+esc(x.why)+'</small></button>').join('')+'</div>':'')+
      '<div class="bignum"><input id="g-c" inputmode="decimal" value="'+esc(g.c)+'" placeholder="0"><select id="g-u">'+uopts(g.u)+'</select></div><div class="muted" id="g-info" style="margin-top:8px"></div></div>';
  }
  if(!(W.from==='liste'&&W.s.listMode==='norm')){
    const need=volNeed();
    h+='<div class="kpi"><div><b id="g-vf-b">'+fmtVol(vFinal())+'</b><span>'+(W.g.mode==='gamme'&&W.from!=='liste'?'par point':'à préparer')+'</span></div><div><b>'+(isFinite(need)?fmtVol(need):'—')+'</b><span>minimum ('+esc(ctx.nInj)+' × '+esc(ctx.injVol)+' µL + mort)</span></div></div>'+
      '<details class="wz-card"><summary style="font-weight:800">Changer le volume</summary><div class="row" style="margin-top:8px">'+field('g-vf','Volume final (µL)',g.vf,'inputmode="decimal" placeholder="'+volAuto()+' (auto)"')+'</div></details>';
  }
  return h+foot('Voir le plan');
}
function suggestions(si){
  const out=[]; const lo=num(ctx.lo), hi=num(ctx.hi), u=ctx.rUnit;
  if(lo>0&&hi>lo){ const nice=x=>{ const e=Math.pow(10,Math.floor(Math.log10(x))); const m=x/e; return (m<1.5?1:m<3.5?2:m<7.5?5:10)*e; };
    out.push({v:nice(Math.sqrt(lo*hi)), u, why:'milieu de zone'}); out.push({v:nice(hi/2), u, why:'haut de zone'}); out.push({v:nice(lo*5), u, why:'bas de zone'}); }
  else if(si&&si.ok&&si.C0){ [1000,10000,100000].forEach(F=>{ const c=si.C0/F; const unit=c>=1?'µg/mL':'ng/mL'; out.push({v:Number(fromUg(c,unit).toPrecision(3)), u:unit, why:'1/'+fmt(F)}); }); }
  return out.slice(0,3);
}
function stepPlan(){
  const P=computePlan();
  if(!P.ok) return '<h1>Ton plan</h1>'+msg('bad',esc(P.why))+foot('Corriger');
  const done=new Set(W.done); let h='<h1>Ton plan</h1>'+bubble(3); let n=0;
  const card=(vol,line,sub)=>{ const i=n++; return '<div class="stepc'+(done.has(i)?' done':'')+'" data-st="'+i+'"><span class="ck">'+(done.has(i)?'✓':(i+1))+'</span><div style="flex:1;min-width:0"><div class="vol">'+vol+'</div><div class="ln">'+line+'</div>'+(sub?'<div class="muted">'+sub+'</div>':'')+'</div></div>'; };
  const si=P.si, solv=esc(ctx.solvent||settings.solvent);
  if(P.kind==='liste'){
    const norm=W.s.listMode==='norm';
    h+='<div class="kpi"><div><b>'+P.rows.length+'</b><span>échantillons</span></div><div><b>'+(norm?fmt(num(W.g.ratio))+' µL/mg':fmtVol(P.Vf))+'</b><span>'+(norm?'solvant d\'extraction':'volume final chacun')+'</span></div></div>';
    P.rows.forEach(r=>{ h+= norm? card(fmtVol(r.vsol),'<b>'+esc(r.name)+'</b> ('+fmt(r.v)+' mg) : ajouter '+fmtVol(r.vsol)+' de '+solv, esc(pip(r.vsol)))
      : r.err? '<div class="stepc"><span class="ck">!</span><div><b>'+esc(r.name)+'</b><div class="ln" style="color:var(--bad)">'+esc(r.err)+'</div></div></div>'
      : card(fmtVol(r.vs)+' <span style="font-size:15px;color:var(--muted)">+ '+fmtVol(r.vd)+'</span>','<b>'+esc(r.name)+'</b> : prélever '+fmtVol(r.vs)+' ('+esc(pip(r.vs))+') + '+fmtVol(r.vd)+' de '+solv, r.warn?'<span style="color:var(--warn)">⚠ '+esc(r.warn)+'</span>':''); });
  } else {
    const nodes=[]; if(W.from==='pesee') nodes.push({lb:fmt(si.mass)+' '+si.mu, sub:'pesée', col:'var(--muted)'});
    if(P.kind==='conc'){
      nodes.push({lb:bestMass(si.C0), sub:W.from==='pesee'?'mère':'départ', col:'var(--acc)'});
      let C=si.C0; (P.p?P.p.steps:[]).forEach((s,i,arr)=>{ C=C/s.f; nodes.push({lb:bestMass(C), sub:i===arr.length-1?'finale':'inter.', col: i===arr.length-1?'final':'mid', ar:'1/'+fmt(s.f,3)}); });
    } else {
      nodes.push({lb:bestMass(si.C0), sub:'mère', col:'var(--acc)'}); P.g.inter.forEach(x=>nodes.push({lb:bestMass(x.C), sub:'S'+x.k, col:'mid', ar:'1/10'})); nodes.push({lb:P.pts.length+' pts', sub:'gamme', col:'final', ar:'→'});
    }
    h+='<div class="wz-card"><h3>TON CHEMIN</h3><div class="path">'+nodes.map((x,i)=>(x.ar?'<span class="ar">'+esc(x.ar)+'</span>':'')+'<div class="nd"><span class="dot2" style="'+(x.col==='final'?'background:var(--acc-soft);border:2.5px solid var(--acc)':x.col==='mid'?'background:color-mix(in srgb,var(--acc) 55%,var(--card))':'background:'+x.col)+'"></span><span class="lb">'+esc(x.lb)+'</span><span class="sub">'+esc(x.sub)+'</span></div>').join('')+'</div></div>';
    if(W.from==='pesee') h+=card(fmtVol(si.V_uL),'Ajouter <b>'+fmtVol(si.V_uL)+'</b> de '+esc(si.solv)+' à la pesée ('+fmt(si.mass)+' '+si.mu+'), vortexer jusqu\'à dissolution', 'solution mère '+concBoth(si.C0,si.mw)+' · '+esc(pip(si.V_uL)));
    if(P.kind==='conc'){
      if(si.expired) h+=msg('warn','⚠ La solution de départ est périmée.');
      if(!P.p) h+=msg('info','Aucune dilution nécessaire : la solution de départ est déjà à la bonne concentration.');
      else { const labels=[W.from==='pesee'?'la mère':'la solution de départ','l\'intermédiaire A','l\'intermédiaire B'];
        let C=si.C0; P.p.steps.forEach((s,i)=>{ const Cout=C/s.f; h+=card(fmtVol(s.a)+' <span style="font-size:15px;color:var(--muted)">+ '+fmtVol(s.solv)+'</span>','Prélever <b>'+fmtVol(s.a)+'</b> de '+labels[i]+' ('+esc(pip(s.a))+') + <b>'+fmtVol(s.solv)+'</b> de '+solv, '→ '+fmtVol(s.V)+' à '+concBoth(Cout,si.mw)+(i===P.p.steps.length-1?' · <b>vial final</b>':'')); C=Cout; });
        if(!P.p.ok) h+=msg('warn','Un prélèvement est sous le volume minimal pipetable ('+fmt(settings.minPip)+' µL) : augmente le volume.');
        if(P.plans.length>1) h+='<div class="alt">Autres plans possibles :<br>'+P.plans.map((p,i)=>'<button data-alt="'+i+'" class="'+(i===W.plan?'on':'')+'">'+(p.n===1?'direct 1/'+fmt(p.factors[0]):p.factors.map(f=>'1/'+fmt(f,3)).join(' + '))+(p.ok?'':' ⚠')+'</button>').join('')+'</div>';
      }
    } else {
      P.g.inter.forEach(x=>{ h+=card(fmtVol(x.a)+' <span style="font-size:15px;color:var(--muted)">+ '+fmtVol(x.solv)+'</span>','Intermédiaire <b>S'+x.k+'</b> : prélever '+fmtVol(x.a)+' de '+(x.k===1?'la mère':'S'+(x.k-1))+' + '+fmtVol(x.solv)+' de '+solv, '→ '+fmtVol(x.V)+' à '+concBoth(x.C,si.mw)); });
      P.g.rows.forEach(x=>{ h+=card(fmtVol(x.a)+' <span style="font-size:15px;color:var(--muted)">+ '+fmtVol(x.solv)+'</span>','<b>Cal '+x.i+'</b> ('+fmt(P.pts[x.i-1],3)+' '+esc(W.g.gU)+') : '+fmtVol(x.a)+' de '+(x.k===0?'la mère':'S'+x.k)+' + '+fmtVol(x.solv)+' de '+solv, esc(pip(x.a))); });
    }
  }
  W._n=n;
  h+='<div class="msg info" style="margin-top:4px">'+(done.size>=n&&n?'🎉 Tout est fait ! Pense à enregistrer.':'Touche une étape quand elle est faite ('+done.size+'/'+n+').')+'</div>'+
    '<div class="choice" style="margin-top:12px"><button id="p-save">💾<small>Enregistrer</small></button><button id="p-print">🖨<small>Imprimer</small></button><button id="p-lbl">🏷️<small>Étiquette</small></button>'+
    (P.kind!=='conc'&&toolById('plaque')?'<button id="p-plate">🧫<small>Plaque</small></button>':'')+'</div>'+
    '<div class="wz-foot"><button class="back" id="wz-prev">Modifier</button><button class="go" id="wz-next">Nouvelle dilution</button></div>';
  return h;
}

function bindStep(el,st){
  const nx=$('wz-next'), pv=$('wz-prev');
  if(pv) pv.onclick=()=>{ W.step--; drawW(); window.scrollTo({top:0}); };
  const redraw=(id)=>{ const a=document.activeElement, keep=a&&a.id, pos=a&&a.selectionStart; drawW(); if(keep&&$(keep)){ $(keep).focus(); try{ $(keep).setSelectionRange(pos,pos); }catch(e){} } };
  el.querySelectorAll('.more').forEach(a=>a.onclick=()=>{ el.querySelector('.bubble .q').click(); return false; });
  if(st===0){
    const bindC=(id,k,re)=>{ const i=$(id); if(i) i.oninput=()=>{ ctx[k]=i.value; saveCtx(); if(re) re(); }; };
    const upNeed=()=>{ const need=volNeed(); $('c-need').innerHTML=isFinite(need)?'Volume minimal : <b>'+fmtVol(need)+'</b> → on préparera <b>'+fmtVol(volAuto())+'</b>':'Complète les injections'; };
    bindC('c-study','study'); bindC('c-op','op'); bindC('c-solv','solvent'); bindC('c-mxo','matrixOther'); bindC('c-lo','lo'); bindC('c-hi','hi');
    bindC('c-n','nInj',upNeed); bindC('c-v','injVol',upNeed); bindC('c-d','dead',upNeed);
    $('c-ru').onchange=e=>{ ctx.rUnit=e.target.value; saveCtx(); };
    el.querySelectorAll('[data-mx]').forEach(b=>b.onclick=()=>{ ctx.matrix=b.dataset.mx; saveCtx(); drawW(); });
    el.querySelectorAll('[data-ch=ion]').forEach(b=>b.onclick=()=>{ ctx.ion=b.dataset.v; saveCtx(); drawW(); });
    nx.onclick=()=>{ $('st-name').value=ctx.study; $('st-op').value=ctx.op; store('study',{name:ctx.study, op:ctx.op}); ['st-name','st-op'].forEach(id=>$(id).dispatchEvent(new Event('input'))); W.step=1; drawW(); window.scrollTo({top:0}); };
    return;
  }
  if(st===1){
    const s=W.s;
    el.querySelectorAll('[data-ch=from]').forEach(b=>b.onclick=()=>{ W.from=b.dataset.v; drawW(); });
    const res=()=>{ const r=$('s-res'); if(!r) return; const si=startInfo();
      if(W.from==='pesee') r.innerHTML= si.ok? '<div class="msg ok" style="margin:10px 0 0">Ajouter <b style="font-size:18px">'+fmtVol(si.V_uL)+'</b> de solvant → '+concBoth(si.C0,si.mw)+'</div>'+(si.V_uL<200?msg('warn','Volume très faible : vise une mère moins concentrée.'):'')+(si.mass*(si.mu==='µg'?1e-3:si.mu==='g'?1000:1)<1?msg('warn','Pesée < 1 mg : incertitude de la balance importante.'):'') : '';
      if(W.from==='liste') r.textContent= si.ok? si.rows.length+' échantillon(s) reconnu(s)' : '';
      nx.disabled=!si.ok; };
    const b=(id,k,after)=>{ const i=$(id); if(!i) return; i.addEventListener(i.tagName==='SELECT'?'change':'input',()=>{ s[k]=i.value; if(after) after(); res(); }); };
    b('s-c','compound'); const sc=$('s-c'); if(sc) sc.addEventListener('change',()=>{ const l=libLookup(s.compound); if(l){ s.formula=l.formula; const fi=formulaInfo(l.formula); if(fi) s.mw=fmtIn(fi.avg,6); redraw(); } });
    b('s-f','formula',()=>{ const fi=formulaInfo(s.formula); if(fi){ s.mw=fmtIn(fi.avg,6); $('s-mw').value=s.mw; } });
    b('s-mw','mw'); b('s-m','mass'); b('s-mu','mu'); b('s-p','purity'); b('s-ms','mwSalt'); b('s-sc','stockC'); b('s-su','stockU'); b('s-ss','stockSolv'); b('s-l','list'); b('s-lu','listUnit');
    el.querySelectorAll('[data-stk]').forEach(c=>c.onclick=()=>{ const [v,u]=c.dataset.stk.split('|'); s.stockC=v; s.stockU=u; drawW(); });
    el.querySelectorAll('[data-ch=lm]').forEach(c=>c.onclick=()=>{ s.listMode=c.dataset.v; drawW(); });
    el.querySelectorAll('[data-inv]').forEach(c=>c.onclick=()=>{ s.invId=c.dataset.inv; drawW(); });
    const iq=$('s-iq'); if(iq) iq.oninput=()=>{ W.invQ=iq.value; redraw(); };
    res();
    nx.onclick=()=>{ if(!startInfo().ok){ toast(startInfo().why); return; } W.step=2; W.done=[]; drawW(); window.scrollTo({top:0}); };
    return;
  }
  if(st===2){
    const g=W.g;
    const info=()=>{ const i=$('g-info'); if(!i) return; const si=startInfo(); if(!si.ok||W.from==='liste'){ i.innerHTML=''; return; } const Ct=targetUg(si);
      i.innerHTML= Ct>0? (si.C0/Ct>=1? 'Dilution totale <b>1/'+fmt(si.C0/Ct,4)+'</b>'+(si.mw?' · '+bestMol(Ct,si.mw):'') : '<span style="color:var(--bad)">Plus concentré que la solution de départ</span>') : ''; };
    el.querySelectorAll('[data-ch=gm]').forEach(c=>c.onclick=()=>{ g.mode=c.dataset.v; drawW(); });
    el.querySelectorAll('[data-sg]').forEach(c=>c.onclick=()=>{ const [v,u]=c.dataset.sg.split('|'); g.c=v; g.u=u; drawW(); });
    el.querySelectorAll('[data-rt]').forEach(c=>c.onclick=()=>{ g.ratio=c.dataset.rt; drawW(); });
    const b=(id,k,re)=>{ const i=$(id); if(!i) return; i.addEventListener(i.tagName==='SELECT'?'change':'input',()=>{ g[k]=i.value; if(re) redraw(); else info(); const vb=$('g-vf-b'); if(vb) vb.textContent=fmtVol(vFinal()); }); };
    b('g-c','c'); b('g-u','u'); b('g-r','ratio'); b('g-vf','vf'); b('g-hi','hi',1); b('g-lo','lo',1); b('g-n','nPts',1); b('g-gu','gU',1); b('g-sp','spacing',1);
    info();
    nx.onclick=()=>{ const P=computePlan(); if(!P.ok){ toast(P.why); return; } W.step=3; W.done=[]; W.plan=0; drawW(); window.scrollTo({top:0}); };
    return;
  }
  // plan
  el.querySelectorAll('[data-st]').forEach(c=>c.onclick=()=>{ const i=+c.dataset.st; W.done=W.done.includes(i)? W.done.filter(x=>x!==i) : [...W.done,i]; try{ if(navigator.vibrate) navigator.vibrate(20); }catch(e){} drawW(); });
  el.querySelectorAll('[data-alt]').forEach(c=>c.onclick=()=>{ W.plan=+c.dataset.alt; W.done=[]; drawW(); });
  nx.onclick=()=>{ W=newW(W.from); W.step=0; go('accueil'); };
  if(pv) pv.onclick=()=>{ W.step=2; drawW(); };
  const P=computePlan(); if(!P.ok) return;
  const sv=$('p-save'); if(sv) sv.onclick=()=>savePrep(P);
  const pr=$('p-print'); if(pr) pr.onclick=()=>printPrep(P);
  const lb=$('p-lbl'); if(lb) lb.onclick=()=>{ const t=prepTitle(P); const L=Object.assign(load('labels',{}),{src:'free', free:t.title+' | '+t.sub+' | '+frDate(todayISO())+(ctx.op?' · '+ctx.op:'')}); store('labels',L); go('etiquettes'); };
  const pl=$('p-plate'); if(pl) pl.onclick=()=>{ if(P.kind==='gamme'){ state.gamme={rows:P.g.rows.map(x=>({pt:'Cal '+x.i, C:P.pts[x.i-1]})), unit:W.g.gU, name:P.si.name}; go('plaque',{gamme:'1'}); } else { store('handoff_plate',{from:ctx.study||'liste', samples:P.rows.map(r=>({name:r.name, role:'Échantillon'}))}); go('plaque',{from:'egaliseur'}); } };
}
function prepTitle(P){
  if(P.kind==='liste') return {title:P.rows.length+' échantillons '+(W.s.listMode==='norm'?'normalisés':'égalisés'), sub:W.s.listMode==='norm'? fmt(num(W.g.ratio))+' µL/mg' : 'cible '+fmt(num(W.g.c))+' '+W.g.u};
  if(P.kind==='gamme') return {title:'Gamme '+P.si.name+', '+P.pts.length+' pts', sub:fmt(Math.max(...P.pts),3)+' → '+fmt(Math.min(...P.pts),3)+' '+W.g.gU};
  return {title:P.si.name+' → '+fmt(num(W.g.c),3)+' '+W.g.u, sub:P.p? P.p.factors.map(f=>'1/'+fmt(f,3)).join(' puis ') : 'sans dilution'};
}
function savePrep(P){
  const t=prepTitle(P); const st={name:ctx.study, op:ctx.op};
  const rec={id:W.id, ts:nowISO(), title:t.title, sub:t.sub, study:ctx.study, W:clone(W), ctx:clone(ctx)};
  preps=preps.filter(x=>x.id!==W.id); preps.unshift(rec); preps=preps.slice(0,200); savePreps();
  let added='';
  if(W.from==='pesee' && !W.savedStock){ const si=P.si; const it=addInventory({name:si.name, formula:W.s.formula, mw:si.mw, conc_ug:si.C0, unit:W.s.stockU, solvent:si.solv, note:'Pesée '+fmt(si.mass)+' '+si.mu, study:st.name, operator:st.op}); W.savedStock=it.id; added=' + solution mère à l\'inventaire'; }
  journal.unshift({id:uid(), ts:nowISO(), type:'Dilution guidée', title:t.title, study:st.name||'', op:st.op||'', summary:t.title+' — '+t.sub+' ('+matrixName()+', '+ctx.ion+', '+fmtVol(P.Vf)+')'}); saveJournal(); renderJournal();
  toast('Enregistré : préparations + journal'+added);
}
function printPrep(P){
  const t=prepTitle(P); const rows=[...document.querySelectorAll('#wz .stepc')].map(c=>'<tr><td>☐</td><td>'+c.querySelector('.ln').innerHTML+(c.querySelector('.muted')?'<br><small>'+c.querySelector('.muted').innerHTML+'</small>':'')+'</td></tr>').join('');
  printDoc('Fiche de préparation — '+t.title, '<table><tr><th>Étude</th><td>'+esc(ctx.study||'—')+'</td><th>Opérateur</th><td>'+esc(ctx.op||'—')+'</td></tr><tr><th>Matrice</th><td>'+esc(matrixName())+'</td><th>Ionisation</th><td>'+esc(ctx.ion)+'</td></tr><tr><th>Diluant</th><td>'+esc(ctx.solvent)+'</td><th>Volume</th><td>'+fmtVol(P.Vf)+'</td></tr></table>'+
    '<h2>Mode opératoire</h2><table>'+rows+'</table><div class="sign"><div>Préparé par :</div><div>Vérifié par :</div><div>Étiquette posée ☐</div></div>');
}
function openPrep(id){ const p=preps.find(x=>x.id===id); if(!p) return; W=clone(p.W); W.step=3; W.done=[]; if(p.ctx) ctx=Object.assign(ctx,p.ctx); go('dilution'); setTimeout(drawW,0); }

registerTool({id:'dilution', name:'Nouvelle dilution', fam:'calc', icon:'🧪', desc:'Parcours guidé en 4 étapes', kw:'dilution guidee assistant nouvelle preparation contexte pesee', noTile:true,
  render:renderWizard, onShow:(el)=>{ if(!$('wz')) renderWizard(el); else drawW(); },
  help:'<p>Parcours guidé : <b>Contexte</b> (étude, matrice, ionisation, injections) → <b>Départ</b> (pesée, solution existante ou liste d\'échantillons) → <b>Objectif</b> (concentration ou gamme) → <b>Plan</b> (étapes à cocher, impression, enregistrement).</p>'});

/* ---------- liste des préparations ---------- */
function renderPreps(el){
  const q=norm(el._q||'');
  const L=preps.filter(p=>!q||norm(p.title+' '+p.sub+' '+(p.study||'')).includes(q));
  el.innerHTML='<div class="home-wrap"><h1 class="h-title" style="margin-top:4px">Préparations</h1><input id="pp-q" placeholder="🔎 Chercher" value="'+esc(el._q||'')+'" style="margin:6px 0 14px">'+
    (L.length? L.map(p=>'<div class="start" data-op="'+p.id+'"><span class="si c1">'+IC.flask+'</span><span style="flex:1;min-width:0"><div class="t">'+esc(p.title)+'</div><div class="d">'+esc(p.sub||'')+' · '+esc(p.study||'')+' · '+frDateTime(p.ts)+'</div></span><button class="b s d" data-del="'+p.id+'" aria-label="Supprimer">✕</button></div>').join('')
      : '<div class="wz-card muted">Aucune préparation enregistrée. Lance une <a href="#/accueil">nouvelle dilution</a> et touche « Enregistrer » à la fin.</div>')+
    '<p class="muted" style="margin-top:16px">Ancien journal détaillé : <a href="#/journal">Journal</a> · Inventaire : <a href="#/inv">Solutions</a></p></div>';
  $('pp-q').oninput=e=>{ el._q=e.target.value; const p=e.target.selectionStart; renderPreps(el); $('pp-q').focus(); $('pp-q').setSelectionRange(p,p); };
  el.querySelectorAll('[data-op]').forEach(c=>c.onclick=e=>{ if(e.target.closest('[data-del]')) return; openPrep(c.dataset.op); });
  el.querySelectorAll('[data-del]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const p=preps.find(x=>x.id===b.dataset.del); if(p&&confirm('Supprimer « '+p.title+' » ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('prep','Préparation : '+p.title,p); preps=preps.filter(x=>x!==p); savePreps(); renderPreps(el); } });
}
TRASH_RESTORE.prep=d=>{ if(!preps.some(x=>x.id===d.id)){ preps.unshift(d); preps.sort((a,b)=>b.ts.localeCompare(a.ts)); savePreps(); } };
registerTool({id:'preps', name:'Préparations', fam:'sys', icon:'📋', desc:'Tes dilutions enregistrées', noTile:true, render:renderPreps, onShow:renderPreps,
  help:'<p>Toutes les dilutions enregistrées depuis le parcours guidé. Touche une préparation pour la rouvrir (plan à refaire), ✕ pour la mettre à la corbeille.</p>'});
addSearch(q=>preps.filter(p=>norm(p.title+' '+p.sub).includes(q)).slice(0,5).map(p=>({kind:'Préparation', title:p.title, sub:p.sub, icon:'🧪', fam:'calc', open:()=>openPrep(p.id)})));

/* ---------- barre du bas ---------- */
window.V21={computePlan:()=>computePlan(), setW:o=>{ W=o; }, newW:f=>newW(f), ctx:()=>ctx, startInfo:()=>startInfo(), volAuto:()=>volAuto()};
window.updateNav=function(id){
  const map={accueil:'accueil', dilution:'accueil', preps:'preps', journal:'preps', inv:'inv'};
  const on=map[id]||'outils';
  document.querySelectorAll('#bottomnav a').forEach(a=>a.classList.toggle('on',a.dataset.nav===on));
};
})();
