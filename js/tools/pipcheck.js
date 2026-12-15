/* Vérification gravimétrique des pipettes (inspirée de l'ISO 8655-6), historique, certificat interne */
'use strict';
(function(){
/* Erreurs maximales tolérées (pipettes à piston, déplacement d'air) au volume nominal, en % : ISO 8655-2:2002.
   Modifiables dans l'appli : à vérifier avec la version de la norme ou la procédure interne appliquée au labo. */
const ISO=[[2,4,2],[5,2.5,1.5],[10,1.2,0.8],[20,1,0.5],[50,1,0.4],[100,0.8,0.3],[200,0.8,0.3],[500,0.8,0.3],[1000,0.8,0.3],[2000,0.8,0.3],[5000,0.8,0.3],[10000,0.6,0.3]];
let D=load('pipcheck',null);
if(!D){ D={pips:[], checks:[], tol:ISO.map(([v,s,r])=>({v,s,r})), factor:1, n:10, interval:12}; }
const save=()=>store('pipcheck',D);
let view={mode:'list', id:null, sess:null};

/* masse volumique de l'eau (Tanaka et al. 2001, kg/m³) et de l'air (formule CIPM simplifiée) → facteur Z (µL/mg) */
function rhoWater(t){ const a1=-3.983035,a2=301.797,a3=522528.9,a4=69.34881,a5=999.974950; return a5*(1-(t+a1)*(t+a1)*(t+a2)/(a3*(t+a4))); }
function rhoAir(t,p,h){ return (0.34848*p-0.009*h*Math.exp(0.061*t))/(273.15+t); }
function zFactor(t,p,h){ const w=rhoWater(t), a=rhoAir(t,p??1013.25,h??50); return 1000*(1/(w-a))*(1-a/8000); }
window.zFactor=zFactor;
function tolFor(vn){ const T=[...D.tol].sort((a,b)=>a.v-b.v); let row=T[0]; T.forEach(r=>{ if(r.v<=vn*(1+1e-9)) row=r; }); return {sys:row.s*vn/100*D.factor, rand:row.r*vn/100*D.factor, row}; }
function stats(masses,Z){ const m=masses.map(num).filter(x=>x>0); const n=m.length; if(n<2) return null; const V=m.map(x=>x*Z); const mean=V.reduce((a,b)=>a+b,0)/n; const s=Math.sqrt(V.reduce((a,b)=>a+(b-mean)*(b-mean),0)/(n-1)); return {n,V,mean,s}; }
function evalVol(pip, tv, env){
  const Z=zFactor(num(env.temp),num(env.press)||1013.25,num(env.hum)>=0?num(env.hum):50);
  const st=stats(tv.masses.map(x=>num(x)*(env.munit==='g'?1000:1)),Z); if(!st) return null;
  const V0=num(tv.vol); const es=st.mean-V0; const tol=tolFor(num(pip.vmax));
  return Object.assign(st,{Z, V0, es, esPct:es/V0*100, cv:st.s/st.mean*100, tolSys:tol.sys, tolRand:tol.rand, okSys:Math.abs(es)<=tol.sys+1e-12, okRand:st.s<=tol.rand+1e-12, ok:Math.abs(es)<=tol.sys+1e-12 && st.s<=tol.rand+1e-12});
}
function lastCheck(p){ return D.checks.filter(c=>c.pipId===p.id).sort((a,b)=>b.date.localeCompare(a.date))[0]; }
function dueOf(p){ const c=lastCheck(p); if(!c) return {t:'jamais contrôlée', cls:'warn', d:null}; const due=addMonths(c.date, num(p.interval)||D.interval); const d=daysBetween(todayISO(),due); return {due, d, cls:d<0?'bad':d<=30?'warn':'ok', t:d<0?'en retard ('+frDate(due)+')':'prochain : '+frDate(due)}; }

function render(el){ el.innerHTML='<div id="pc-main"></div>'; draw(); }
function draw(){ const el=$('pc-main'); if(!el) return; if(view.mode==='sess') return drawSess(el); if(view.mode==='pip') return drawPip(el); if(view.mode==='tol') return drawTol(el); drawList(el); }
function drawList(el){
  el.innerHTML='<div class="card"><div class="flex"><h2 style="margin:0">🎯 Pipettes du labo</h2><button class="b p right" id="pc-add">+ Pipette</button></div>'+
    '<div class="actions" style="margin-top:8px"><button class="b s" id="pc-import">Importer les pipettes des Réglages</button><button class="b s" id="pc-tol">Tolérances (ISO 8655)</button><button class="b s" id="pc-csv">⬇ Export CSV des contrôles</button><button class="b s" id="pc-xlsx">⬇ Excel</button></div><div style="margin-top:12px">'+
    (D.pips.length? D.pips.map(p=>{ const c=lastCheck(p), du=dueOf(p); return '<div class="list-item" data-id="'+p.id+'"><span class="ic fam-labo" style="width:38px;height:38px;font-size:19px">🎯</span><div class="grow"><div class="t">'+esc(p.name)+(p.serial?' <span class="muted">n° '+esc(p.serial)+'</span>':'')+'</div><div class="muted">'+fmt(num(p.vmin))+'–'+fmt(num(p.vmax))+' µL'+(p.brand?' · '+esc(p.brand):'')+(p.location?' · '+esc(p.location):'')+'</div></div>'+
      (c?'<span class="tag '+(c.ok?'ok':'bad')+'">'+(c.ok?'conforme':'non conforme')+'</span>':'')+' <span class="tag '+du.cls+'">'+esc(du.t)+'</span></div>'; }).join('')
      : '<div class="empty">Aucune pipette enregistrée. Ajoute-les une par une ou importe celles des Réglages.</div>')+'</div></div>';
  $('pc-add').onclick=()=>{ const p={id:uid(), name:'Nouvelle pipette', serial:'', brand:'', vmin:'10', vmax:'100', type:'variable', location:'', interval:'', notes:''}; D.pips.push(p); save(); view={mode:'pip',id:p.id,edit:true}; draw(); };
  $('pc-import').onclick=()=>{ let n=0; settings.pipettes.forEach(sp=>{ if(!D.pips.some(p=>p.name===sp.n)){ D.pips.push({id:uid(), name:sp.n, serial:'', brand:'', vmin:String(sp.min), vmax:String(sp.max), type:'variable', location:'', interval:'', notes:''}); n++; } }); save(); draw(); toast(n+' pipette(s) importée(s)'); };
  $('pc-tol').onclick=()=>{ view.mode='tol'; draw(); };
  $('pc-csv').onclick=exportCSV;
  $('pc-xlsx').onclick=()=>{ const rows=[]; D.checks.forEach(c=>{ const p=D.pips.find(x=>x.id===c.pipId)||{}; c.res.forEach(r=>rows.push([p.name,p.serial||'',c.date,c.op||'',num(c.temp),r.V0,r.masses.length,+r.mean.toPrecision(7),+r.es.toPrecision(4),+r.esPct.toPrecision(4),+r.s.toPrecision(4),+r.cv.toPrecision(4),r.ok?'conforme':'non conforme'])); }); downloadXLSX('controles_pipettes_'+todayISO(),'Contrôles pipettes',['Pipette','N° série','Date','Opérateur','T eau (°C)','Volume testé (µL)','n','Moyenne (µL)','Erreur syst. (µL)','Erreur syst. (%)','Écart-type (µL)','CV (%)','Résultat'],rows); };
  el.querySelectorAll('.list-item').forEach(it=>it.onclick=()=>{ view={mode:'pip', id:it.dataset.id}; draw(); window.scrollTo({top:0}); });
}
function chartSVG(cs,p){
  if(cs.length<1) return '';
  const pts=[]; cs.slice().reverse().forEach(c=>c.res.forEach(r=>{ if(num(r.vol)===num(p.vmax)||c.res.length===1) pts.push({d:c.date, es:r.esPct, cv:r.cv, ts:r.tolSys/r.V0*100, tr:r.tolRand/r.V0*100}); }));
  if(!pts.length) return '';
  const W=600,H=200,L=40,B=26; const maxY=Math.max(...pts.map(x=>Math.max(Math.abs(x.es),x.cv,x.ts)))*1.25||1;
  const X=i=>L+(pts.length===1?(W-L)/2:(i*(W-L-20)/(pts.length-1)))+10, Y=v=>(H-B)/2-v/maxY*((H-B)/2-8);
  const line=(k,col)=>'<polyline fill="none" stroke="'+col+'" stroke-width="2" points="'+pts.map((x,i)=>X(i)+','+Y(x[k])).join(' ')+'"/>'+pts.map((x,i)=>'<circle cx="'+X(i)+'" cy="'+Y(x[k])+'" r="3.5" fill="'+col+'"/>').join('');
  const lim=pts[pts.length-1].ts, limr=pts[pts.length-1].tr;
  return '<h3>Évolution au volume nominal (%)</h3><svg class="chart" viewBox="0 0 '+W+' '+H+'"><line class="ax" x1="'+L+'" x2="'+W+'" y1="'+Y(0)+'" y2="'+Y(0)+'"/>'+
    '<line class="lim" x1="'+L+'" x2="'+W+'" y1="'+Y(lim)+'" y2="'+Y(lim)+'"/><line class="lim" x1="'+L+'" x2="'+W+'" y1="'+Y(-lim)+'" y2="'+Y(-lim)+'"/>'+
    '<text x="0" y="'+(Y(lim)+5)+'">+'+fmt(lim,2)+'</text><text x="2" y="'+(Y(-lim)+4)+'">−'+fmt(lim,2)+'</text><text x="2" y="'+(Y(0)+4)+'">0</text>'+
    line('es','#1f6feb')+line('cv','#c25a10')+pts.map((x,i)=>(i===0||i===pts.length-1||pts.length<6)?'<text x="'+(X(i)-22)+'" y="'+(H-4)+'">'+frDate(x.d).slice(0,5)+'</text>':'').join('')+'</svg>'+
    '<div class="legend"><span><i style="background:#1f6feb"></i>erreur systématique (%)</span><span><i style="background:#c25a10"></i>CV (%)</span><span><i style="background:var(--bad)"></i>limite systématique ±</span></div>';
}
function drawPip(el){
  const p=D.pips.find(x=>x.id===view.id); if(!p){ view.mode='list'; return draw(); }
  const cs=D.checks.filter(c=>c.pipId===p.id).sort((a,b)=>b.date.localeCompare(a.date)); const du=dueOf(p); const tol=tolFor(num(p.vmax));
  const F=(k,l,extra)=>'<label class="f"'+(extra||'')+'><span>'+l+'</span><input data-k="'+k+'" value="'+esc(p[k]??'')+'"></label>';
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="pp-back">‹ Pipettes</button><span class="tag '+du.cls+'">'+esc(du.t)+'</span></div>'+
    '<div class="row" style="margin-top:12px">'+F('name','Nom / repère')+F('serial','N° de série')+F('brand','Marque / modèle')+'</div>'+
    '<div class="row">'+F('vmin','Volume min (µL)')+F('vmax','Volume nominal / max (µL)')+'<label class="f"><span>Type</span><select data-k="type"><option value="variable"'+(p.type!=='fixe'?' selected':'')+'>Volume variable</option><option value="fixe"'+(p.type==='fixe'?' selected':'')+'>Volume fixe</option></select></label></div>'+
    '<div class="row">'+F('location','Emplacement')+'<label class="f"><span>Contrôle tous les (mois)</span><input data-k="interval" inputmode="numeric" placeholder="'+D.interval+' (défaut)" value="'+esc(p.interval||'')+'"></label></div>'+
    '<div class="muted">Tolérances appliquées (volume nominal '+fmt(num(p.vmax))+' µL'+(D.factor!==1?', × '+fmt(D.factor):'')+') : erreur systématique ± '+fmt(tol.sys,3)+' µL · erreur aléatoire (écart-type) ≤ '+fmt(tol.rand,3)+' µL.</div>'+
    '<div class="actions"><button class="b p" id="pp-new">⚖️ Nouveau contrôle</button><button class="b d" id="pp-del">🗑 Supprimer la pipette</button></div></div>'+
    '<div class="card"><h2>Historique des contrôles</h2>'+(cs.length? '<div class="tablewrap"><table><thead><tr><th>Date</th><th>Opérateur</th><th class="n">Volume</th><th class="n">Moyenne</th><th class="n">Syst. %</th><th class="n">CV %</th><th>Résultat</th><th></th></tr></thead><tbody>'+
      cs.map(c=>c.res.map((r,i)=>'<tr>'+(i===0?'<td rowspan="'+c.res.length+'">'+frDate(c.date)+'</td><td rowspan="'+c.res.length+'">'+esc(c.op||'')+'</td>':'')+'<td class="n">'+fmt(r.V0)+' µL</td><td class="n">'+fmt(r.mean,5)+'</td><td class="n">'+fmt(r.esPct,3)+'</td><td class="n">'+fmt(r.cv,3)+'</td><td><span class="tag '+(r.ok?'ok':'bad')+'">'+(r.ok?'conforme':'non conforme')+'</span></td>'+(i===0?'<td rowspan="'+c.res.length+'" class="nowrap"><button class="b s" data-cert="'+c.id+'">🖨</button> <button class="b s d" data-delc="'+c.id+'">✕</button></td>':'')+'</tr>').join('')).join('')+'</tbody></table></div>'+chartSVG(cs,p)
      : '<div class="empty">Aucun contrôle enregistré.</div>')+'</div>';
  el.querySelectorAll('[data-k]').forEach(i=>i.addEventListener(i.tagName==='SELECT'?'change':'input',()=>{ p[i.dataset.k]=i.value; save(); }));
  $('pp-back').onclick=()=>{ view.mode='list'; draw(); };
  $('pp-new').onclick=()=>newSession(p);
  $('pp-del').onclick=()=>{ if(confirm('Supprimer « '+p.name+' » et son historique ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('pipette','Pipette : '+p.name,{p, checks:D.checks.filter(c=>c.pipId===p.id)}); D.pips=D.pips.filter(x=>x!==p); D.checks=D.checks.filter(c=>c.pipId!==p.id); save(); view.mode='list'; draw(); } };
  el.querySelectorAll('[data-cert]').forEach(b=>b.onclick=()=>printCert(p,D.checks.find(c=>c.id===b.dataset.cert)));
  el.querySelectorAll('[data-delc]').forEach(b=>b.onclick=()=>{ const c=D.checks.find(x=>x.id===b.dataset.delc); if(c&&confirm('Supprimer ce contrôle du '+frDate(c.date)+' ?')){ trashPut('pipcheck','Contrôle '+p.name+' du '+frDate(c.date),c); D.checks=D.checks.filter(x=>x!==c); save(); drawPip(el); } });
}
function newSession(p){
  const vn=num(p.vmax), vmin=num(p.vmin);
  const vols= p.type==='fixe'? [vn] : [Math.max(vmin, vn/10), vn/2, vn];
  const st=studyInfo();
  view={mode:'sess', id:p.id, sess:{date:todayISO(), op:st.op||'', temp:'21', press:'1013', hum:'50', balance:'', munit:'mg', notes:'', tv:vols.map(v=>({vol:fmtIn(v,4), masses:Array(D.n).fill('')})), cur:0}};
  draw(); window.scrollTo({top:0});
}
function drawSess(el){
  const p=D.pips.find(x=>x.id===view.id), S=view.sess; const Z=zFactor(num(S.temp),num(S.press)||1013.25,num(S.hum)>=0?num(S.hum):50);
  const tv=S.tv[S.cur];
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="ps-back">‹ Annuler</button><h2 style="margin:0">⚖️ Contrôle — '+esc(p.name)+'</h2></div>'+
    '<div class="row" style="margin-top:12px"><label class="f"><span>Date</span><input type="date" data-s="date" value="'+S.date+'"></label><label class="f"><span>Opérateur</span><input data-s="op" value="'+esc(S.op)+'"></label><label class="f"><span>Balance</span><input data-s="balance" value="'+esc(S.balance)+'" placeholder="repère / n°"></label></div>'+
    '<div class="row"><label class="f sm"><span>Eau (°C)</span><input data-s="temp" inputmode="decimal" value="'+esc(S.temp)+'"></label><label class="f sm"><span>Pression (hPa)</span><input data-s="press" inputmode="decimal" value="'+esc(S.press)+'"></label><label class="f sm"><span>Humidité (%)</span><input data-s="hum" inputmode="decimal" value="'+esc(S.hum)+'"></label><label class="f sm"><span>Pesées en</span><select data-s="munit"><option'+(S.munit==='mg'?' selected':'')+'>mg</option><option'+(S.munit==='g'?' selected':'')+'>g</option></select></label></div>'+
    '<div class="msg info">Facteur Z = <b>'+Z.toFixed(4)+' µL/mg</b> (eau à '+fmt(num(S.temp))+' °C, '+fmt(num(S.press)||1013.25)+' hPa) — volume = masse × Z.</div>'+
    '<div class="chips">'+S.tv.map((t,i)=>{ const r=evalVol(p,t,S); return '<button class="chip'+(i===S.cur?' on':'')+'" data-tv="'+i+'">'+fmt(num(t.vol))+' µL'+(r?(r.ok?' ✓':' ✗'):'')+'</button>'; }).join('')+'<button class="chip" id="ps-addv">＋ volume</button></div>'+
    '<div class="row"><label class="f sm" style="flex:0 0 150px"><span>Volume testé (µL)</span><input id="ps-vol" inputmode="decimal" value="'+esc(tv.vol)+'"></label><label class="f sm" style="flex:0 0 120px"><span>Nb de pesées</span><input id="ps-n" inputmode="numeric" value="'+tv.masses.length+'"></label>'+(S.tv.length>1?'<label class="f" style="flex:0 0 auto;justify-content:flex-end"><button class="b s d" id="ps-rmv">Retirer ce volume</button></label>':'')+'</div>'+
    '<div class="row" id="ps-m">'+tv.masses.map((m,i)=>'<label class="f sm" style="flex:0 0 96px"><span>Pesée '+(i+1)+'</span><input data-m="'+i+'" inputmode="decimal" value="'+esc(m)+'"></label>').join('')+'</div>'+
    '<div id="ps-res"></div>'+
    '<h3>Remarques</h3><textarea data-s="notes" rows="2">'+esc(S.notes)+'</textarea>'+
    '<div class="actions"><button class="b p" id="ps-save">💾 Enregistrer le contrôle</button></div></div>';
  el.querySelectorAll('[data-s]').forEach(i=>i.addEventListener(i.tagName==='SELECT'?'change':'input',()=>{ S[i.dataset.s]=i.value; if(['temp','press','hum','munit'].includes(i.dataset.s)){ const k=i.dataset.s, pos=i.selectionStart; drawSess(el); const n=el.querySelector('[data-s='+k+']'); n.focus(); try{ n.setSelectionRange(pos,pos); }catch(e){} } }));
  el.querySelectorAll('[data-tv]').forEach(b=>b.onclick=()=>{ S.cur=+b.dataset.tv; drawSess(el); });
  $('ps-addv').onclick=()=>{ S.tv.push({vol:p.vmax, masses:Array(D.n).fill('')}); S.cur=S.tv.length-1; drawSess(el); };
  const rm=$('ps-rmv'); if(rm) rm.onclick=()=>{ S.tv.splice(S.cur,1); S.cur=0; drawSess(el); };
  $('ps-vol').oninput=e=>{ tv.vol=e.target.value; res(); };
  $('ps-n').onchange=e=>{ const n=Math.max(2,Math.min(30,Math.round(num(e.target.value))||10)); while(tv.masses.length<n) tv.masses.push(''); tv.masses.length=n; drawSess(el); };
  el.querySelectorAll('[data-m]').forEach(i=>{ i.oninput=()=>{ tv.masses[+i.dataset.m]=i.value; res(); }; i.onkeydown=e=>{ if(e.key==='Enter'){ const nx=el.querySelector('[data-m="'+(+i.dataset.m+1)+'"]'); if(nx) nx.focus(); } }; });
  $('ps-back').onclick=()=>{ if(confirm('Abandonner ce contrôle ?')){ view={mode:'pip', id:p.id}; draw(); } };
  $('ps-save').onclick=()=>{
    const res=S.tv.map(t=>evalVol(p,t,S)); if(res.some(r=>!r)){ toast('Au moins 2 pesées par volume'); return; }
    const c={id:uid(), pipId:p.id, date:S.date, op:S.op, temp:S.temp, press:S.press, hum:S.hum, balance:S.balance, munit:S.munit, notes:S.notes, factor:D.factor,
      res:res.map((r,i)=>({V0:r.V0, vol:S.tv[i].vol, masses:S.tv[i].masses.filter(x=>String(x).trim()!==''), Z:r.Z, mean:r.mean, s:r.s, es:r.es, esPct:r.esPct, cv:r.cv, tolSys:r.tolSys, tolRand:r.tolRand, ok:r.ok})), ok:res.every(r=>r.ok)};
    D.checks.push(c); save(); view={mode:'pip', id:p.id}; draw(); toast(c.ok?'Contrôle enregistré : conforme':'Contrôle enregistré : NON conforme');
  };
  function res(){
    const r=evalVol(p,tv,S); const box=$('ps-res');
    if(!r){ box.innerHTML=msg('info','Saisis au moins 2 pesées.'); return; }
    box.innerHTML='<dl class="kv"><dt>Pesées valides</dt><dd>'+r.n+'</dd><dt>Volume moyen</dt><dd>'+fmt(r.mean,5)+' µL</dd>'+
      '<dt>Erreur systématique</dt><dd style="color:'+(r.okSys?'var(--ok)':'var(--bad)')+'">'+(r.es>=0?'+':'')+fmt(r.es,3)+' µL ('+(r.esPct>=0?'+':'')+fmt(r.esPct,3)+' %) — limite ± '+fmt(r.tolSys,3)+' µL ('+fmt(r.tolSys/r.V0*100,3)+' %)</dd>'+
      '<dt>Écart-type / CV</dt><dd style="color:'+(r.okRand?'var(--ok)':'var(--bad)')+'">'+fmt(r.s,3)+' µL / '+fmt(r.cv,3)+' % — limite '+fmt(r.tolRand,3)+' µL ('+fmt(r.tolRand/r.V0*100,3)+' %)</dd></dl>'+
      (r.ok?msg('ok','✓ <b>Conforme</b> à '+fmt(r.V0)+' µL'):msg('bad','✗ <b>Non conforme</b> à '+fmt(r.V0)+' µL'));
  }
  res();
}
function drawTol(el){
  el.innerHTML='<div class="card"><div class="flex"><button class="b s" id="pt-back">‹ Pipettes</button><h2 style="margin:0">Tolérances</h2></div>'+
    '<div class="msg warn" style="margin-top:12px">Valeurs par défaut : erreurs maximales tolérées de l\'<b>ISO 8655-2:2002</b> (pipettes à piston, déplacement d\'air), au volume nominal. <b>À vérifier</b> avec la version de la norme ou la procédure qualité du labo. Pour une pipette à volume variable, la tolérance en µL du volume nominal s\'applique à tous les volumes testés.</div>'+
    '<div class="row"><label class="f sm" style="flex:0 0 200px"><span>Facteur appliqué (règle interne)</span><input id="pt-f" inputmode="decimal" value="'+fmtIn(D.factor,4)+'"></label><label class="f sm" style="flex:0 0 140px"><span>Pesées par défaut</span><input id="pt-n" inputmode="numeric" value="'+D.n+'"></label><label class="f sm" style="flex:0 0 160px"><span>Périodicité (mois)</span><input id="pt-i" inputmode="numeric" value="'+D.interval+'"></label></div>'+
    '<div class="muted" style="margin-bottom:8px">Facteur 1 = limites ISO ; 2 = limites internes deux fois plus larges, etc.</div>'+
    '<table class="edtab"><thead><tr><th>Volume nominal (µL)</th><th>Erreur systématique max (± %)</th><th>Erreur aléatoire max (CV %)</th><th></th></tr></thead><tbody>'+
    D.tol.map((t,i)=>'<tr><td><input data-t="v" data-i="'+i+'" value="'+fmtIn(t.v,6)+'"></td><td><input data-t="s" data-i="'+i+'" value="'+fmtIn(t.s,4)+'"></td><td><input data-t="r" data-i="'+i+'" value="'+fmtIn(t.r,4)+'"></td><td><button class="b s d" data-del="'+i+'">✕</button></td></tr>').join('')+
    '</tbody></table><div class="actions"><button class="b s" id="pt-add">+ Ligne</button><button class="b s" id="pt-reset">Valeurs ISO par défaut</button></div></div>';
  $('pt-back').onclick=()=>{ D.tol.sort((a,b)=>a.v-b.v); save(); view.mode='list'; draw(); };
  $('pt-f').oninput=e=>{ const v=num(e.target.value); if(v>0){ D.factor=v; save(); } };
  $('pt-n').oninput=e=>{ const v=Math.round(num(e.target.value)); if(v>=2&&v<=30){ D.n=v; save(); } };
  $('pt-i').oninput=e=>{ const v=Math.round(num(e.target.value)); if(v>0){ D.interval=v; save(); } };
  el.querySelectorAll('[data-t]').forEach(i=>i.oninput=()=>{ const v=num(i.value); if(v>0){ D.tol[+i.dataset.i][i.dataset.t]=v; save(); } });
  el.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{ D.tol.splice(+b.dataset.del,1); save(); drawTol(el); });
  $('pt-add').onclick=()=>{ D.tol.push({v:250,s:0.8,r:0.3}); save(); drawTol(el); };
  $('pt-reset').onclick=()=>{ if(confirm('Revenir aux valeurs ISO par défaut ?')){ D.tol=ISO.map(([v,s,r])=>({v,s,r})); D.factor=1; save(); drawTol(el); } };
}
function printCert(p,c){
  printDoc('Certificat interne de vérification — '+p.name,
    '<table><tr><th>Pipette</th><td>'+esc(p.name)+'</td><th>N° de série</th><td>'+esc(p.serial||'—')+'</td></tr><tr><th>Marque / modèle</th><td>'+esc(p.brand||'—')+'</td><th>Plage</th><td>'+fmt(num(p.vmin))+'–'+fmt(num(p.vmax))+' µL</td></tr>'+
    '<tr><th>Date</th><td>'+frDate(c.date)+'</td><th>Opérateur</th><td>'+esc(c.op||'—')+'</td></tr><tr><th>Eau</th><td>'+esc(c.temp)+' °C · '+esc(c.press)+' hPa · HR '+esc(c.hum)+' %</td><th>Balance</th><td>'+esc(c.balance||'—')+'</td></tr></table>'+
    '<h2>Résultats (méthode gravimétrique, volume = masse × Z)</h2><table><thead><tr><th>Volume testé</th><th>n</th><th>Z (µL/mg)</th><th>Moyenne (µL)</th><th>Erreur syst.</th><th>Écart-type / CV</th><th>Limites (syst. / aléat.)</th><th>Résultat</th></tr></thead><tbody>'+
    c.res.map(r=>'<tr><td>'+fmt(r.V0)+' µL</td><td>'+r.masses.length+'</td><td>'+r.Z.toFixed(4)+'</td><td>'+fmt(r.mean,5)+'</td><td>'+fmt(r.es,3)+' µL ('+fmt(r.esPct,3)+' %)</td><td>'+fmt(r.s,3)+' µL ('+fmt(r.cv,3)+' %)</td><td>± '+fmt(r.tolSys,3)+' / '+fmt(r.tolRand,3)+' µL</td><td><b>'+(r.ok?'CONFORME':'NON CONFORME')+'</b></td></tr>').join('')+'</tbody></table>'+
    '<h2>Pesées ('+esc(c.munit||'mg')+')</h2><table>'+c.res.map(r=>'<tr><th>'+fmt(r.V0)+' µL</th><td>'+r.masses.map(m=>esc(m)).join(' ; ')+'</td></tr>').join('')+'</table>'+
    '<p><b>Conclusion : '+(c.ok?'pipette conforme':'pipette NON conforme — à ajuster / envoyer en maintenance')+'</b>'+(c.factor&&c.factor!==1?' (tolérances ISO × '+fmt(c.factor)+')':' (tolérances ISO 8655-2)')+'. Prochain contrôle : '+frDate(addMonths(c.date,num(p.interval)||D.interval))+'.</p>'+(c.notes?'<p>Remarques : '+esc(c.notes)+'</p>':'')+
    '<div class="sign"><div>Contrôlé par :</div><div>Visa responsable :</div></div>');
}
function exportCSV(){
  const rows=[]; D.checks.forEach(c=>{ const p=D.pips.find(x=>x.id===c.pipId)||{}; c.res.forEach(r=>rows.push({pip:p.name, serial:p.serial, date:c.date, op:c.op, temp:c.temp, vol:fmtIn(r.V0,6), n:r.masses.length, mean:fmtIn(r.mean,6), es:fmtIn(r.es,4), esPct:fmtIn(r.esPct,4), s:fmtIn(r.s,4), cv:fmtIn(r.cv,4), ok:r.ok?'conforme':'non conforme'})); });
  download('controles_pipettes_'+todayISO()+'.csv', toCSV(rows,[{k:'pip',h:'Pipette'},{k:'serial',h:'N° série'},{k:'date',h:'Date'},{k:'op',h:'Opérateur'},{k:'temp',h:'T eau (°C)'},{k:'vol',h:'Volume testé (µL)'},{k:'n',h:'n'},{k:'mean',h:'Moyenne (µL)'},{k:'es',h:'Erreur syst. (µL)'},{k:'esPct',h:'Erreur syst. (%)'},{k:'s',h:'Écart-type (µL)'},{k:'cv',h:'CV (%)'},{k:'ok',h:'Résultat'}]), 'text/csv;charset=utf-8');
}
TRASH_RESTORE.pipette=d=>{ if(!D.pips.some(x=>x.id===d.p.id)){ D.pips.push(d.p); d.checks.forEach(c=>{ if(!D.checks.some(x=>x.id===c.id)) D.checks.push(c); }); } save(); draw(); };
TRASH_RESTORE.pipcheck=d=>{ if(!D.checks.some(x=>x.id===d.id)) D.checks.push(d); save(); draw(); };
registerTool({id:'pipcheck', name:'Vérification des pipettes', fam:'labo', icon:'🎯', desc:'Gravimétrie, justesse, CV, ISO 8655', kw:'pipette verification controle gravimetrie etalonnage iso 8655 justesse fidelite cv facteur z balance',
  render, onShow:()=>draw(), study:false,
  badge:()=>{ const n=D.pips.filter(p=>{ const d=dueOf(p); return d.cls==='bad'; }).length; return n?{n}:null; },
  help:'<p>1. Enregistre les pipettes du labo (ou importe celles des Réglages). 2. « Nouveau contrôle » : température de l\'eau (→ facteur Z), puis les pesées (10 par défaut) pour chaque volume testé (10 %, 50 %, 100 % du nominal par défaut). 3. L\'appli calcule le volume moyen, l\'<b>erreur systématique</b>, l\'écart-type et le <b>CV</b>, et conclut conforme / non conforme.</p><p>Facteur Z calculé à partir de la masse volumique de l\'eau (Tanaka 2001), de l\'air (pression, humidité) et des masses de la balance (8,0 g/cm³) ; ≈ 1,0029 µL/mg à 20 °C.</p><p>Tolérances : ISO 8655-2 par défaut, modifiables (ou multipliées par un facteur interne). Historique, graphique, certificat imprimable, rappel du prochain contrôle sur l\'accueil.</p>'});
addAlerts(()=>{ const late=D.pips.filter(p=>{ const c=lastCheck(p); return c && dueOf(p).cls==='bad'; }); return late.length? [{cls:'warn', go:'pipcheck', html:'🎯 <span><b>'+late.length+' pipette'+(late.length>1?'s':'')+'</b> à contrôler (date dépassée) : '+esc(late.slice(0,4).map(p=>p.name).join(', '))+'</span>'}] : []; });
addSearch(q=>D.pips.filter(p=>norm(p.name+' '+p.serial+' '+p.brand).includes(q)).slice(0,5).map(p=>({kind:'Pipette', title:p.name, sub:(p.serial?'n° '+p.serial:''), icon:'🎯', fam:'labo', open:()=>{ view={mode:'pip',id:p.id}; go('pipcheck'); draw(); }})));
window.PipCheck={evalVol, tolFor};
})();
