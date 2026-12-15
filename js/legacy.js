/* Outils de calcul d'origine (v1), branchés sur la nouvelle coquille */
'use strict';
/* ================= État persistant ================= */
const DEFAULT_PIPS=[{n:'P2',min:0.2,max:2,on:true},{n:'P10',min:1,max:10,on:true},{n:'P20',min:2,max:20,on:true},{n:'P100',min:10,max:100,on:false},{n:'P200',min:20,max:200,on:true},{n:'P1000',min:100,max:1000,on:true},{n:'P5000',min:500,max:5000,on:true},{n:'P10 mL',min:1000,max:10000,on:false}];
const DEFAULT_LOCS=['-20 °C','-80 °C','4 °C','Ambiante'];
const DEFAULT_SETTINGS={minPip:5, margin:10, vint:1000, shelf:6, solvent:'MeOH/H2O 50:50', pipettes:DEFAULT_PIPS, locations:DEFAULT_LOCS};
const DEFAULT_LIB=[
 ['L-Phénylalanine','C9H11NO2'],['L-Phénylalanine-d5','C9H6D5NO2'],['L-Tryptophane','C11H12N2O2'],['L-Tyrosine','C9H11NO3'],
 ['L-Leucine','C6H13NO2'],['L-Isoleucine','C6H13NO2'],['L-Valine','C5H11NO2'],['L-Alanine','C3H7NO2'],['Glycine','C2H5NO2'],
 ['L-Sérine','C3H7NO3'],['L-Thréonine','C4H9NO3'],['L-Proline','C5H9NO2'],['L-Méthionine','C5H11NO2S'],['L-Histidine','C6H9N3O2'],
 ['L-Arginine','C6H14N4O2'],['L-Lysine','C6H14N2O2'],['Acide L-glutamique','C5H9NO4'],['L-Glutamine','C5H10N2O3'],
 ['Acide L-aspartique','C4H7NO4'],['L-Asparagine','C4H8N2O3'],['L-Cystéine','C3H7NO2S'],['L-Citrulline','C6H13N3O3'],
 ['L-Ornithine','C5H12N2O2'],['Créatinine','C4H7N3O'],['Créatine','C4H9N3O2'],['Bétaïne','C5H11NO2'],['Caféine','C8H10N4O2'],
 ['D-Glucose','C6H12O6'],['Acide hippurique','C9H9NO3'],['Acide urique','C5H4N4O3'],['Taurine','C2H7NO3S'],['L-Carnitine','C7H15NO3'],
 ['L-Kynurénine','C10H12N2O3'],['Sérotonine','C10H12N2O'],['Acide indole-3-acétique','C10H9NO2'],['Hypoxanthine','C5H4N4O'],
 ['Xanthine','C5H4N4O2'],['Inosine','C10H12N4O5'],['Adénosine','C10H13N5O4'],['Uridine','C9H12N2O6']
].map(([name,formula])=>({name,formula}));

let settings = Object.assign({}, DEFAULT_SETTINGS, load('settings',{}));
if(!Array.isArray(settings.pipettes)||!settings.pipettes.length) settings.pipettes=DEFAULT_PIPS.map(p=>({...p}));
if(!Array.isArray(settings.locations)||!settings.locations.length) settings.locations=[...DEFAULT_LOCS];
let library = load('library', null) || DEFAULT_LIB.map(x=>({...x}));
let inventory = load('inventory', []);
let journal = load('journal', []);
const sheets = {};
const state = {injSel:0, injKey:'', lastStockId:null};
const saveSettings=()=>store('settings',settings), saveLib=()=>store('library',library), saveInv=()=>store('inventory',inventory), saveJournal=()=>store('journal',journal);

/* ================= Pipettes ================= */
function pip(v){
  if(!(v>0)) return '';
  const ps=settings.pipettes.filter(p=>p.on).sort((a,b)=>a.max-b.max);
  if(!ps.length) return '';
  const p=ps.find(p=>v>=p.min-1e-9 && v<=p.max+1e-9); if(p) return p.n;
  const big=ps[ps.length-1];
  if(v>big.max){ if(v>big.max*6) return 'éprouvette / fiole'; const k=Math.ceil(v/big.max-1e-9); const per=v/k; const q=ps.find(p=>per>=p.min&&per<=p.max)||big; return k+' × '+fmtVol(per)+' ('+q.n+')'; }
  return '⚠ hors plage';
}

/* ================= Planificateur de dilution ================= */
const NICE=[2,2.5,4,5,10,20,25,40,50,100,200,250,500,1000,2000,2500,5000,10000];
const isPow10 = f => Math.abs(Math.log10(f)-Math.round(Math.log10(f)))<1e-9;
const isNice = f => NICE.some(x=>Math.abs(x-f)/x<1e-9);
function buildPlan(factors, Vf, Vint, minPip, vols){
  const steps=factors.map((f,i)=>{ const V = (vols&&vols[i]>0)? vols[i] : (i===factors.length-1? Vf : Vint); const a=V/f; return {f,V,a,solv:V-a}; });
  const enough = steps.every((s,i)=> i===steps.length-1 || s.V>=steps[i+1].a*1.1);
  const minA=Math.min(...steps.map(s=>s.a));
  const ok = enough && minA>=minPip-1e-9;
  return {factors, steps, ok, enough, minA, n:factors.length, nice:factors.every(isNice), pow10:factors.filter(isPow10).length/factors.length, comfort:minA>=Math.max(minPip,10)-1e-9};
}
function planDilution(F, Vf, Vint, minPip, maxSteps=3){
  if(!(F>1)) return [];
  const raw=[[F]];
  (function rec(rem,start,arr){
    if(arr.length>=maxSteps) return;
    for(let j=start;j<NICE.length;j++){
      const f=NICE[j]; if(f>rem*(1+1e-9)) break;
      const r=rem/f;
      if(Math.abs(r-1)<1e-9){ if(arr.length+1>=2) raw.push([...arr,f]); }
      else if(r>1) rec(r,j,[...arr,f]);
    }
  })(F,0,[]);
  for(const f of NICE){ if(f<F && !isNice(F/f) && F/f>1.5) raw.push([f,F/f]); }
  for(let n=2;n<=maxSteps;n++) raw.push(Array(n).fill(Math.pow(F,1/n)));
  const seen=new Set(), plans=[];
  for(const fs of raw){ const s=[...fs].sort((a,b)=>b-a); const key=s.map(x=>x.toPrecision(6)).join('|'); if(seen.has(key)) continue; seen.add(key); plans.push(buildPlan(s,Vf,Vint,minPip)); }
  plans.sort((a,b)=> (b.ok-a.ok) || (a.n-b.n) || (b.comfort-a.comfort) || (b.nice-a.nice) || (b.pow10-a.pow10) || (b.minA-a.minA));
  // sélection : meilleur, directe, meilleur à 2 et 3 étapes, puis suivants
  const pick=[]; const add=p=>{ if(p && !pick.includes(p)) pick.push(p); };
  add(plans[0]); add(plans.find(p=>p.n===1)); add(plans.find(p=>p.n===2&&p.ok)); add(plans.find(p=>p.n===3&&p.ok));
  for(const p of plans){ if(pick.length>=4) break; if(p.ok) add(p); }
  return pick;
}

/* ================= Planificateur de gamme ================= */
function roundUpVol(V){ return V>200? Math.ceil(V/50-1e-9)*50 : Math.ceil(V/10-1e-9)*10; }
function planGammeDirect(Cs, pts, Vf, minPip, margin, Vint){
  const rows=[], draws={}; let maxK=0, err=null;
  pts.forEach((Cp,idx)=>{
    if(Cp>Cs*(1+1e-9)){ err='Le point '+(idx+1)+' est plus concentré que la solution de départ.'; return; }
    let k=0; while(k<8 && Vf*Cp/(Cs/Math.pow(10,k)) < minPip-1e-9) k++;
    const a=Vf*Cp/(Cs/Math.pow(10,k));
    rows.push({i:idx+1,Cp,k,a,solv:Vf-a}); draws[k]=(draws[k]||0)+a; maxK=Math.max(maxK,k);
  });
  const inter=[]; let needNext=0;
  for(let k=maxK;k>=1;k--){
    const need=(draws[k]||0)+needNext;
    let V=Math.max(Vint, need*(1+margin/100), minPip*10); V=roundUpVol(V);
    const a=V/10; inter.unshift({k,C:Cs/Math.pow(10,k),V,a,solv:V-a,need}); needNext=a;
  }
  return {rows, inter, stockNeed:(draws[0]||0)+needNext, err};
}
function planGammeCascade(Cs, pts, Vf){
  const s=[...pts].sort((a,b)=>b-a); const n=s.length; const rows=new Array(n);
  if(s[0]>Cs*(1+1e-9)) return {err:'Le point le plus haut est plus concentré que la solution de départ.'};
  let P=Vf;
  for(let i=n-1;i>=0;i--){ const from=i===0?Cs:s[i-1]; const a=P*s[i]/from; rows[i]={i:i+1,Cp:s[i],from,P,a,solv:P-a,keep:Vf}; P=Vf+a; }
  return {rows, stockNeed:rows[0].a};
}

/* ================= Inventaire : helpers ================= */
function invStatus(it){
  if(!it.expiry) return {cls:'acc',t:'—',d:Infinity};
  const [y,m,d]=it.expiry.split('-').map(Number); const t=new Date(); t.setHours(0,0,0,0);
  const days=Math.round((new Date(y,m-1,d)-t)/86400000);
  if(days<0) return {cls:'bad',t:'Périmée',d:days};
  if(days<=30) return {cls:'warn',t:'J-'+days,d:days};
  return {cls:'ok',t:'OK',d:days};
}
function srcOptions(sel){
  const opts=['<option value="">— saisie manuelle —</option>'];
  [...inventory].sort((a,b)=>(a.name||'').localeCompare(b.name||'','fr')).forEach(it=>{
    const st=invStatus(it); const c=it.conc_ug==null?NaN:fromUg(it.conc_ug,it.unit,it.mw);
    opts.push('<option value="'+esc(it.id)+'"'+(it.id===sel?' selected':'')+'>'+esc(it.name)+' — '+fmt(c)+' '+esc(it.unit)+(it.datePrep?' ('+frDate(it.datePrep)+')':'')+(st.cls==='bad'?' ⚠ périmée':'')+'</option>');
  });
  return opts.join('');
}
function refreshSources(){ document.querySelectorAll('select.src').forEach(s=>{ const v=s.value; s.innerHTML=srcOptions(v); }); renderMixTable(); }
function fillFromInv(prefix,id){
  const it=inventory.find(x=>x.id===id); if(!it) return;
  if(it.conc_ug==null){ toast('Cette solution n\'a pas de concentration enregistrée'); return; }
  $(prefix+'-name').value=it.name||''; $(prefix+'-mw').value=it.mw?fmtIn(it.mw,6):'';
  $(prefix+'-conc-unit').value=it.unit; $(prefix+'-conc').value=fmtIn(fromUg(it.conc_ug,it.unit,it.mw),6);
  const st=invStatus(it); if(st.cls==='bad') toast('⚠ Attention : cette solution est périmée');
}
function libLookup(name){ const n=String(name||'').trim().toLowerCase(); return library.find(x=>x.name.toLowerCase()===n); }
function mwFromName(name){ const l=libLookup(name); if(!l) return null; const fi=formulaInfo(l.formula); return fi? fi.avg : null; }
function bindNameMw(nameId,mwId){
  $(nameId).addEventListener('change',()=>{ const mw=mwFromName($(nameId).value); if(mw){ $(mwId).value=fmtIn(mw,6); $(mwId).dispatchEvent(new Event('input',{bubbles:true})); } });
}

/* ================= Fiches & journal ================= */
function studyInfo(){ return {name:$('st-name').value.trim(), op:$('st-op').value.trim(), date:$('st-date').value}; }
function printSheet(key){
  const s=sheets[key]; if(!s){ toast('Rien à imprimer : complète d\'abord le calcul'); return; }
  const st=studyInfo(); const now=new Date();
  $('print-area').innerHTML =
    '<h1>Fiche de préparation — '+esc(s.title)+'</h1>'+
    '<table><tr><th>Étude</th><td>'+esc(st.name||'—')+'</td><th>Opérateur</th><td>'+esc(st.op||'—')+'</td><th>Date</th><td>'+esc(frDate(st.date)||'—')+'</td></tr></table>'+
    '<h2>Paramètres</h2><table>'+s.params.map(([k,v])=>'<tr><th style="width:38%">'+esc(k)+'</th><td>'+v+'</td></tr>').join('')+'</table>'+
    '<h2>Mode opératoire</h2>'+s.html+
    '<div class="sign"><div>Préparé par :</div><div>Vérifié par :</div><div>Étiquette posée ☐</div></div>'+
    '<p class="muted" style="margin-top:18px;font-size:9pt">Imprimé le '+now.toLocaleString('fr-FR')+' — Dilutions LC/MS</p>';
  window.print();
}
function logSheet(key){
  const s=sheets[key]; if(!s){ toast('Rien à noter : complète d\'abord le calcul'); return; }
  const st=studyInfo();
  journal.unshift({id:uid(), ts:new Date().toISOString(), type:s.type, title:s.title, study:st.name, op:st.op, summary:s.summary});
  saveJournal(); renderJournal(); toast('Ajouté au journal');
}
function addInventory(item){
  const st=studyInfo();
  const it=Object.assign({id:uid(), datePrep:st.date||todayISO(), operator:st.op, study:st.name, location:'-20 °C', lot:'', note:''}, item);
  if(!it.expiry) it.expiry=addMonths(it.datePrep, settings.shelf);
  inventory.push(it); saveInv(); refreshSources(); renderInventory(); return it;
}

/* ================= ① Solution mère ================= */
function updateFormula(prefix){
  const fi=formulaInfo($(prefix+'-formula').value); const out=$(prefix+'-mono');
  if(fi){ $(prefix+'-mw').value=fmtIn(fi.avg,6); if(out) out.innerHTML='Monoisotopique '+fi.mono.toFixed(4)+' · [M+H]⁺ '+fi.mh.toFixed(4)+' · [M−H]⁻ '+fi.mmh.toFixed(4)+' · [M+Na]⁺ '+fi.mna.toFixed(4); }
  else if(out) out.innerHTML = $(prefix+'-formula').value.trim()? '<span style="color:var(--bad)">Formule non reconnue</span>' : '';
}
function calcStock(){
  const r=$('s-result'); sheets.stock=null; state.stock=null;
  const mode=radio('s-mode');
  $('s-target-row').hidden = mode!=='target'; $('s-volume-row').hidden = mode!=='volume';
  const name=$('s-name').value.trim()||'Composé', formula=$('s-formula').value.trim();
  const mw=num($('s-mw').value), mass=num($('s-mass').value), mu=$('s-mass-unit').value;
  const purIn=num($('s-purity').value), mws=num($('s-mw-salt').value), solvent=$('s-solvent').value.trim()||'solvant';
  if(!(mass>0)){ r.innerHTML=msg('info','Saisis la <b>masse pesée</b> pour lancer le calcul.'); return; }
  const out=[];
  const mass_mg=mass*(mu==='µg'?1e-3:mu==='g'?1000:1);
  const pur=(purIn>0)?purIn/100:1;
  if(purIn>100) out.push(msg('warn','Pureté supérieure à 100 % : vérifie la valeur.'));
  let salt=1;
  if(mws>0){ if(mw>0){ salt=mw/mws; if(salt>1) out.push(msg('warn','La forme pesée est plus légère que la forme libre : vérifie les deux masses molaires.')); } else out.push(msg('warn','Indique la masse molaire de la forme libre pour corriger le sel/hydrate.')); }
  const meff=mass_mg*pur*salt;
  let V_mL, C_ug, dispUnit;
  if(mode==='target'){
    const t=num($('s-target').value), u=$('s-target-unit').value; dispUnit=u;
    if(!(t>0)){ r.innerHTML=msg('info','Saisis la concentration visée.'); return; }
    C_ug=toUg(t,u,mw);
    if(!isFinite(C_ug)){ r.innerHTML=msg('bad','Une unité molaire demande la <b>masse molaire</b> (choisis le composé ou saisis la formule).'); return; }
    V_mL=meff*1000/C_ug;
  } else {
    const v=num($('s-volume').value); if(!(v>0)){ r.innerHTML=msg('info','Saisis le volume final.'); return; }
    V_mL=v*($('s-volume-unit').value==='µL'?1e-3:1); C_ug=meff*1000/V_mL; dispUnit='mg/mL';
  }
  const V_uL=V_mL*1000;
  if(mass_mg<1) out.push(msg('warn','Pesée &lt; 1 mg : l\'incertitude de la balance devient importante (vérifie la pesée minimale de ta balance).'));
  if(V_uL<200) out.push(msg('warn','Volume très faible : vise une concentration plus basse ou pèse davantage.'));
  if(V_mL>50) out.push(msg('warn','Volume important : vise une concentration plus élevée ou pèse moins.'));
  const dispC=fromUg(C_ug,dispUnit,mw);
  const head = mode==='target'
    ? '<div class="muted">Volume final de '+esc(solvent)+'</div><div class="big">'+fmtVol(V_uL)+'</div><div class="muted">pour '+fmt(dispC)+' '+esc(dispUnit)+' · pipette : '+esc(pip(V_uL))+'</div>'
    : '<div class="muted">Concentration obtenue</div><div class="big">'+fmt(fromUg(C_ug,'mg/mL'))+' mg/mL</div><div class="muted">'+concBoth(C_ug,mw)+'</div>';
  const kv='<dl class="kv">'+
    '<dt>Masse pesée</dt><dd>'+fmt(mass)+' '+mu+'</dd>'+
    ((pur!==1||salt!==1)?'<dt>Masse effective</dt><dd>'+fmt(meff)+' mg <span class="muted">(pureté '+fmt(pur*100,4)+' %'+(salt!==1?', facteur sel '+fmt(salt,4):'')+')</span></dd>':'')+
    '<dt>Volume final</dt><dd>'+fmtVol(V_uL)+'</dd>'+
    '<dt>Concentration</dt><dd>'+fmt(fromUg(C_ug,'mg/mL'))+' mg/mL · '+fmt(C_ug)+' µg/mL</dd>'+
    (mw>0?'<dt>Molaire</dt><dd>'+fmt(fromUg(C_ug,'mM',mw))+' mM · '+fmt(fromUg(C_ug,'µM',mw))+' µM</dd>':'')+
    '</dl>';
  const mo='<ol class="mo">'+
    '<li>Peser environ la masse voulue de <b>'+esc(name)+'</b> dans un tube taré, noter la masse exacte ('+fmt(mass)+' '+mu+').</li>'+
    (mode==='target'
      ? '<li>Ajouter <b>'+fmtVol(V_uL)+'</b> de '+esc(solvent)+' ('+esc(pip(V_uL))+').</li>'
      : '<li>Transférer en fiole jaugée de <b>'+fmtVol(V_uL)+'</b> et compléter au trait avec '+esc(solvent)+'.</li>')+
    '<li>Vortexer / soniquer jusqu\'à dissolution complète.</li>'+
    '<li>Étiqueter : '+esc(name)+' · '+fmt(dispC)+' '+esc(dispUnit)+' · '+esc(solvent)+' · date · opérateur. Conserver à '+esc($('s-loc').value)+'.</li></ol>';
  r.innerHTML=head+kv+out.join('')+'<h3>Mode opératoire</h3>'+mo+
    '<div class="msg info noprint">💡 Pèse « à peu près » puis ajuste le volume à la masse réelle : plus juste que de viser une masse exacte.</div>';
  state.stock={name, formula, mw:mw>0?mw:null, C_ug, unit:dispUnit, solvent, V_uL};
  sheets.stock={type:'Solution mère', title:'Solution mère — '+name,
    params:[['Composé',esc(name)+(formula?' ('+esc(formula)+')':'')],['Masse molaire',mw>0?fmt(mw,6)+' g/mol':'—'],['Masse pesée',fmt(mass)+' '+mu],['Pureté',fmt(pur*100,4)+' %'],['Solvant',esc(solvent)],['Lot',esc($('s-lot').value||'—')]],
    html:head+kv+mo,
    summary:name+' : '+fmt(mass)+' '+mu+' dans '+fmtVol(V_uL)+' '+solvent+' → '+concBothTxt(C_ug,mw)};
}
function saveStock(){
  if(!state.stock){ toast('Complète d\'abord le calcul'); return null; }
  const s=state.stock; const st=studyInfo();
  const prep=st.date||todayISO(); const shelf=num($('s-shelf').value);
  const it=addInventory({name:s.name, formula:s.formula, mw:s.mw, conc_ug:s.C_ug, unit:s.unit, solvent:s.solvent, datePrep:prep,
    expiry:addMonths(prep, shelf>0?shelf:settings.shelf), lot:$('s-lot').value.trim(), location:$('s-loc').value, note:$('s-note').value.trim()});
  state.lastStockId=it.id; toast('Ajoutée à l\'inventaire'); return it;
}
function stockToInj(){
  if(!state.stock){ toast('Complète d\'abord le calcul'); return; }
  const s=state.stock;
  $('i-name').value=s.name; $('i-mw').value=s.mw?fmtIn(s.mw,6):''; $('i-conc-unit').value=s.unit; $('i-conc').value=fmtIn(fromUg(s.C_ug,s.unit,s.mw),6);
  $('i-src').value = (state.lastStockId && inventory.some(x=>x.id===state.lastStockId))? state.lastStockId : '';
  showTab('inj'); calcInj();
}

/* ================= ② Dilution injection ================= */
function calcInj(){
  const r=$('i-result'); sheets.inj=null; state.inj=null;
  const mode=radio('i-mode');
  $('i-factor-row').hidden = mode!=='factor'; $('i-target-row').hidden = mode!=='target';
  const name=$('i-name').value.trim()||'Composé', mw=num($('i-mw').value);
  const C0=toUg(num($('i-conc').value),$('i-conc-unit').value,mw);
  const Vf=num($('i-vf').value), Vint=num($('i-vint').value)>0?num($('i-vint').value):settings.vint, solvent=$('i-solvent').value.trim()||'solvant';
  // volume nécessaire
  const ninj=num($('i-ninj').value), vinj=num($('i-vinj').value), dead=num($('i-dead').value);
  const vneed=(ninj>0&&vinj>0)? ninj*vinj+(dead>0?dead:0) : NaN;
  $('i-vneed').innerHTML = isFinite(vneed)? 'Volume minimal : <b>'+fmtVol(vneed)+'</b> ('+fmt(ninj)+' × '+fmt(vinj)+' µL + '+fmt(dead||0)+' µL de volume mort)' : '';
  if(!(C0>0)){ r.innerHTML=msg(isMolar($('i-conc-unit').value)&&!(mw>0)?'bad':'info', isMolar($('i-conc-unit').value)&&!(mw>0)?'Unité molaire : indique la masse molaire.':'Indique la concentration de départ.'); return; }
  if(!(Vf>0)){ r.innerHTML=msg('info','Indique le volume final.'); return; }
  let F;
  if(mode==='factor'){ F=num($('i-factor').value); }
  else { const Ct=toUg(num($('i-target').value),$('i-target-unit').value,mw); if(!(Ct>0)){ r.innerHTML=msg('bad','Concentration finale invalide (unité molaire : M requise).'); return; } F=C0/Ct; }
  if(!(F>=1)){ r.innerHTML=msg('bad','La concentration finale est supérieure à la concentration de départ.'); return; }
  const Cf=C0/F;
  const out=[];
  out.push('<div class="muted">Concentration finale (dilution 1/'+fmt(F)+')</div><div class="big">'+bestMass(Cf)+'</div><div class="muted">'+fmt(fromUg(Cf,'ng/mL'))+' ng/mL'+(mw>0?' · '+fmt(fromUg(Cf,'nM',mw))+' nM':'')+'</div>');
  if(vinj>0){ const ng=Cf*vinj; out.push('<div class="muted" style="margin-top:4px">Quantité injectée ('+fmt(vinj)+' µL) : <b>'+(ng>=1?fmt(ng)+' ng':fmt(ng*1000)+' pg')+'</b>'+(mw>0?' · '+fmt(ng/mw*1000)+' pmol':'')+'</div>'); }
  if(isFinite(vneed) && Vf<vneed) out.push(msg('warn','Le volume final ('+fmtVol(Vf)+') est inférieur au volume nécessaire pour la série ('+fmtVol(vneed)+').'));
  if(F===1){ r.innerHTML=out.join('')+msg('info','Aucune dilution nécessaire.'); return; }
  const plans=planDilution(F,Vf,Vint,settings.minPip);
  const cf=String($('i-cf').value).split(/[×x*;\s]+/i).map(num).filter(x=>x>1);
  const cv=String($('i-cv').value).split(/[;\s]+/).map(num);
  let customIdx=-1;
  if(cf.length){ const cp=buildPlan(cf,Vf,Vint,settings.minPip,cv); cp.custom=true; const prod=cf.reduce((a,b)=>a*b,1); cp.prodOk=Math.abs(prod-F)/F<0.005; cp.prod=prod; plans.unshift(cp); customIdx=0; }
  const key=[F,Vf,Vint,settings.minPip,cf.join('x'),cv.join(';')].join('|'); if(key!==state.injKey){ state.injSel=0; state.injKey=key; }
  if(state.injSel>=plans.length) state.injSel=0;
  if(!plans.some(p=>p.ok)) out.push(msg('warn','Aucun plan ne respecte le volume minimal pipeté ('+fmt(settings.minPip)+' µL). Augmente le volume final ou des intermédiaires.'));
  out.push('<h3>Plans possibles — clique pour choisir</h3>');
  plans.forEach((p,pi)=>{
    const title = (p.custom?'✎ Personnalisé — ':'')+(p.n===1? 'Dilution directe 1/'+fmt(p.factors[0]) : p.n+' étapes : '+p.factors.map(f=>'1/'+fmt(f,3)).join(' puis '));
    const tags=(p.custom&&!p.prodOk?'<span class="tag bad">total 1/'+fmt(p.prod)+' ≠ 1/'+fmt(F)+'</span>':'')+(!p.custom&&pi===(customIdx+1)&&p.ok?'<span class="tag ok">⭐ recommandé</span>':'')+(p.ok?'':'<span class="tag bad">prélèvement &lt; '+fmt(settings.minPip)+' µL</span>')+(!p.nice?'<span class="tag warn">facteurs non ronds</span>':'');
    const sel=pi===state.injSel;
    out.push('<div class="plan'+(sel?' sel':'')+'" data-plan="'+pi+'"><div class="t">'+(sel?'◉':'○')+' '+title+' '+tags+'</div>'+
      (sel? stepsTable(p,C0,mw,solvent,name) : '<div class="muted">Prélèvements : '+p.steps.map(s=>fmtVol(s.a)).join(' → ')+'</div>')+'</div>');
  });
  r.innerHTML=out.join('');
  r.querySelectorAll('.plan').forEach(el=>el.addEventListener('click',()=>{ state.injSel=+el.dataset.plan; calcInj(); }));
  const p=plans[state.injSel];
  if(p.custom&&!p.prodOk) r.insertAdjacentHTML('afterbegin',msg('warn','Le plan personnalisé donne une dilution totale de 1/'+fmt(p.prod)+' (au lieu de 1/'+fmt(F)+') : concentration finale = '+concBoth(C0/p.prod,mw)+'.'));
  state.inj={name, mw:mw>0?mw:null, Cf:C0/p.factors.reduce((a,b)=>a*b,1), F:p.factors.reduce((a,b)=>a*b,1), Vf:p.steps[p.steps.length-1].V, solvent, plan:p};
  sheets.inj={type:'Dilution injection', title:'Dilution 1/'+fmt(F)+' — '+name,
    params:[['Composé',esc(name)],['Solution de départ',concBoth(C0,mw)],['Facteur de dilution','1/'+fmt(state.inj.F)],['Volume final',fmtVol(state.inj.Vf)],['Solvant',esc(solvent)],['Concentration finale',concBoth(state.inj.Cf,mw)]],
    html:stepsTable(p,C0,mw,solvent,name),
    summary:name+' : '+concBothTxt(C0,mw)+' → 1/'+fmt(state.inj.F)+' = '+concBothTxt(state.inj.Cf,mw)+' ('+fmtVol(state.inj.Vf)+', '+p.factors.map(f=>'1/'+fmt(f,3)).join(' + ')+')'};
}
function stepsTable(p,C0,mw,solvent,name){
  let C=C0; const labels=['Mère','Inter. A','Inter. B','Inter. C'];
  const rows=p.steps.map((s,i)=>{
    const from=labels[i]; const to= i===p.steps.length-1? 'Finale' : labels[i+1];
    const Cout=C/s.f; const lowA=s.a<settings.minPip-1e-9;
    const row='<tr><td class="chk">☐</td><td><b>'+(i+1)+'</b></td><td>'+from+'<div class="muted">'+bestMass(C)+'</div></td>'+
      '<td class="n"'+(lowA?' style="color:var(--bad)"':'')+'><b>'+fmtVol(s.a)+'</b><div class="muted">'+esc(pip(s.a))+'</div></td>'+
      '<td class="n">'+fmtVol(s.solv)+'<div class="muted">'+esc(pip(s.solv))+'</div></td>'+
      '<td>'+to+' · '+fmtVol(s.V)+'<div class="muted">1/'+fmt(s.f,4)+' → '+concBoth(Cout,mw)+'</div></td></tr>';
    C=Cout; return row;
  }).join('');
  return '<div class="tablewrap"><table><thead><tr><th class="chk">✓</th><th>#</th><th>Partir de</th><th class="n">Prélever</th><th class="n">+ '+esc(solvent)+'</th><th>Obtenir</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
}
function saveInjFinal(){
  if(!state.inj){ toast('Complète d\'abord le calcul'); return; }
  const s=state.inj; const disp = s.Cf>=1?'µg/mL':'ng/mL';
  addInventory({name:s.name+' (1/'+fmt(s.F)+')', mw:s.mw, conc_ug:s.Cf, unit:disp, solvent:s.solvent, expiry:addMonths(studyInfo().date||todayISO(),1), note:'Solution d\'injection'});
  toast('Solution finale ajoutée à l\'inventaire (validité 1 mois)');
}

/* ================= ③ Gamme ================= */
function parsePoints(t){ return String(t||'').split(/[\n;\s]+/).map(num).filter(x=>x>0); }
function genPoints(){
  const n=Math.round(num($('g-n').value)), max=num($('g-max').value), min=num($('g-min').value), sp=$('g-spacing').value;
  if(!(n>=2)||!(max>0)||!(min>0)||min>=max){ toast('Vérifie nb de points, plus haut et plus bas'); return; }
  let pts=[];
  if(sp==='log') for(let i=0;i<n;i++) pts.push(max*Math.pow(min/max,i/(n-1)));
  else if(sp==='lin') for(let i=0;i<n;i++) pts.push(max-(max-min)*i/(n-1));
  else { // 1-2-5
    const all=[]; for(let e=Math.floor(Math.log10(min))-1;e<=Math.ceil(Math.log10(max))+1;e++) for(const m of [1,2,5]) all.push(m*Math.pow(10,e));
    pts=all.filter(x=>x>=min*(1-1e-9)&&x<=max*(1+1e-9)).sort((a,b)=>b-a);
  }
  $('g-points').value=pts.map(x=>fmtIn(x,3)).join('\n'); calcGamme();
}
function calcGamme(){
  const r=$('g-result'); sheets.gamme=null; state.gamme=null;
  const name=$('g-name').value.trim()||'Composé', mw=num($('g-mw').value);
  const Cs=toUg(num($('g-conc').value),$('g-conc-unit').value,mw), unit=$('g-unit').value;
  const pts=parsePoints($('g-points').value), Vf=num($('g-vf').value), mode=radio('g-mode'), solvent=$('g-solvent').value.trim()||'solvant';
  if(!(Cs>0)){ r.innerHTML=msg('info','Indique la concentration de départ'+(isMolar($('g-conc-unit').value)?' et la masse molaire':'')+'.'); return; }
  if(!pts.length){ r.innerHTML=msg('info','Ajoute des points (ou clique « Générer les points »).'); return; }
  if(!(Vf>0)){ r.innerHTML=msg('info','Indique le volume par point.'); return; }
  const ptsUg=pts.map(p=>toUg(p,unit,mw));
  if(ptsUg.some(x=>!isFinite(x))){ r.innerHTML=msg('bad','Points en unité molaire : indique la masse molaire.'); return; }
  const out=[]; let html='';
  const ptLabel=c=>fmt(fromUg(c,unit,mw))+' '+unit;
  if(mode==='direct'){
    const g=planGammeDirect(Cs,ptsUg,Vf,settings.minPip,settings.margin,settings.vint);
    if(g.err){ r.innerHTML=msg('bad',g.err); return; }
    if(g.inter.length){
      html+='<h3>1. Solutions intermédiaires (dilutions successives au 1/10)</h3><div class="tablewrap"><table><thead><tr><th class="chk">✓</th><th>Solution</th><th>Partir de</th><th class="n">Prélever</th><th class="n">+ solvant</th><th class="n">Volume</th><th>Concentration</th></tr></thead><tbody>'+
        g.inter.map(x=>'<tr><td class="chk">☐</td><td><b>S'+x.k+'</b></td><td>'+(x.k===1?'Mère':'S'+(x.k-1))+'</td><td class="n"><b>'+fmtVol(x.a)+'</b><div class="muted">'+esc(pip(x.a))+'</div></td><td class="n">'+fmtVol(x.solv)+'<div class="muted">'+esc(pip(x.solv))+'</div></td><td class="n">'+fmtVol(x.V)+'</td><td>'+concBoth(x.C,mw)+'</td></tr>').join('')+'</tbody></table></div>';
    }
    html+='<h3>'+(g.inter.length?'2. ':'')+'Points de gamme ('+fmtVol(Vf)+' chacun)</h3><div class="tablewrap"><table><thead><tr><th class="chk">✓</th><th>Point</th><th>Concentration</th><th>Partir de</th><th class="n">Prélever</th><th class="n">+ solvant</th></tr></thead><tbody>'+
      g.rows.map(x=>'<tr><td class="chk">☐</td><td><b>Cal '+x.i+'</b></td><td>'+ptLabel(x.Cp)+(mw>0&&!isMolar(unit)?'<div class="muted">'+bestMol(x.Cp,mw)+'</div>':'')+'</td><td>'+(x.k===0?'Mère':'S'+x.k)+'</td><td class="n"><b>'+fmtVol(x.a)+'</b><div class="muted">'+esc(pip(x.a))+'</div></td><td class="n">'+fmtVol(x.solv)+'<div class="muted">'+esc(pip(x.solv))+'</div></td></tr>').join('')+'</tbody></table></div>';
    out.push(msg('info','Solution mère consommée : <b>'+fmtVol(g.stockNeed)+'</b>'+(g.inter.length?' · '+g.inter.length+' intermédiaire(s) au 1/10, volumes avec '+fmt(settings.margin)+' % de marge':'')));
    state.gamme={rows:g.rows.map(x=>({pt:'Cal '+x.i, C:fromUg(x.Cp,unit,mw), src:x.k===0?'Mère':'S'+x.k, a:x.a, solv:x.solv}))};
  } else {
    const g=planGammeCascade(Cs,ptsUg,Vf);
    if(g.err){ r.innerHTML=msg('bad',g.err); return; }
    const low=g.rows.filter(x=>x.a<settings.minPip-1e-9);
    if(low.length) out.push(msg('warn',low.length+' prélèvement(s) sous '+fmt(settings.minPip)+' µL : passe en mode « directe + intermédiaires » ou augmente le volume.'));
    out.push(msg('warn','Cascade : chaque point est préparé à partir du précédent, les erreurs se cumulent. Préparer du plus concentré au moins concentré.'));
    html+='<h3>Points de gamme en cascade</h3><div class="tablewrap"><table><thead><tr><th class="chk">✓</th><th>Point</th><th>Concentration</th><th>Partir de</th><th class="n">Prélever</th><th class="n">+ solvant</th><th class="n">Volume préparé</th></tr></thead><tbody>'+
      g.rows.map(x=>'<tr><td class="chk">☐</td><td><b>Cal '+x.i+'</b></td><td>'+ptLabel(x.Cp)+'</td><td>'+(x.i===1?'Mère':'Cal '+(x.i-1))+' <span class="muted">(1/'+fmt(x.from/x.Cp,3)+')</span></td><td class="n"'+(x.a<settings.minPip-1e-9?' style="color:var(--bad)"':'')+'><b>'+fmtVol(x.a)+'</b><div class="muted">'+esc(pip(x.a))+'</div></td><td class="n">'+fmtVol(x.solv)+'<div class="muted">'+esc(pip(x.solv))+'</div></td><td class="n">'+fmtVol(x.P)+'</td></tr>').join('')+'</tbody></table></div>'+
      '<div class="muted">Le volume préparé inclut la part prélevée pour le point suivant ; il reste '+fmtVol(Vf)+' par point.</div>';
    out.push(msg('info','Solution mère consommée : <b>'+fmtVol(g.stockNeed)+'</b>'));
    state.gamme={rows:g.rows.map(x=>({pt:'Cal '+x.i, C:fromUg(x.Cp,unit,mw), src:x.i===1?'Mère':'Cal '+(x.i-1), a:x.a, solv:x.solv}))};
  }
  state.gamme.unit=unit; state.gamme.name=name;
  r.innerHTML=out.join('')+html;
  sheets.gamme={type:'Gamme', title:'Gamme '+pts.length+' points — '+name,
    params:[['Composé',esc(name)],['Solution de départ',concBoth(Cs,mw)],['Points',pts.map(p=>fmt(p)).join(' ; ')+' '+esc(unit)],['Volume par point',fmtVol(Vf)],['Mode',mode==='direct'?'Directe + intermédiaires':'Cascade'],['Solvant / matrice',esc(solvent)]],
    html:out.join('')+html,
    summary:name+' : gamme '+pts.length+' pts '+fmt(Math.max(...pts))+'→'+fmt(Math.min(...pts))+' '+unit+' ('+(mode==='direct'?'directe':'cascade')+', '+fmtVol(Vf)+'/pt) depuis '+concBothTxt(Cs,mw)};
}
function exportGamme(){
  if(!state.gamme){ toast('Complète d\'abord la gamme'); return; }
  const g=state.gamme;
  const csv=toCSV(g.rows.map(x=>({pt:x.pt, C:fmtIn(x.C,4), unit:g.unit, src:x.src, a:fmtIn(x.a,4), solv:fmtIn(x.solv,4)})),
    [{k:'pt',h:'Point'},{k:'C',h:'Concentration'},{k:'unit',h:'Unité'},{k:'src',h:'Partir de'},{k:'a',h:'Prélever (µL)'},{k:'solv',h:'Solvant (µL)'}]);
  download('gamme_'+(g.name||'composé').replace(/[^\w-]+/g,'_')+'.csv', csv, 'text/csv;charset=utf-8');
}

/* ================= ④ Mélange ================= */
let mixRows = load('mixrows', null) || [newMixRow(), newMixRow()];
function newMixRow(){ return {src:'', name:'', mw:'', cs:'1', us:'mg/mL', ct:'10', ut:'µg/mL'}; }
function renderMixTable(){
  const tb=$('m-rows'); if(!tb) return;
  tb.innerHTML=mixRows.map((r,i)=>'<tr data-i="'+i+'">'+
    '<td style="min-width:150px"><select data-k="src">'+srcOptions(r.src)+'</select></td>'+
    '<td style="min-width:140px"><input data-k="name" list="lib-list" value="'+esc(r.name)+'" autocomplete="off"></td>'+
    '<td style="width:80px"><input data-k="mw" value="'+esc(r.mw)+'" inputmode="decimal"></td>'+
    '<td style="width:80px"><input data-k="cs" value="'+esc(r.cs)+'" inputmode="decimal"></td>'+
    '<td style="width:95px"><select data-k="us">'+unitOptions()+'</select></td>'+
    '<td style="width:80px"><input data-k="ct" value="'+esc(r.ct)+'" inputmode="decimal"></td>'+
    '<td style="width:95px"><select data-k="ut">'+unitOptions()+'</select></td>'+
    '<td class="n" id="m-a-'+i+'"></td><td id="m-p-'+i+'"></td>'+
    '<td><button class="b s d" data-del="'+i+'" title="Retirer">✕</button></td></tr>').join('');
  tb.querySelectorAll('tr').forEach(tr=>{ const r=mixRows[+tr.dataset.i]; tr.querySelector('[data-k=us]').value=r.us; tr.querySelector('[data-k=ut]').value=r.ut; });
  calcMix();
}
function calcMix(){
  const r=$('m-result'); sheets.mix=null; state.mix=null;
  const Vf=num($('m-vf').value), solvent=$('m-solvent').value.trim()||'solvant', mname=$('m-name').value.trim()||'Mélange';
  store('mixrows',mixRows);
  if(!(Vf>0)){ r.innerHTML=msg('info','Indique le volume final.'); return; }
  let sum=0, okRows=[]; const warns=[];
  mixRows.forEach((row,i)=>{
    const mw=num(row.mw); const cs=toUg(num(row.cs),row.us,mw), ct=toUg(num(row.ct),row.ut,mw);
    const ca=$('m-a-'+i), cp=$('m-p-'+i); if(!ca) return;
    if(!(cs>0)||!(ct>0)){ ca.innerHTML=(isMolar(row.us)||isMolar(row.ut))&&!(mw>0)?'<span style="color:var(--bad)">M ?</span>':'—'; cp.textContent=''; return; }
    const a=Vf*ct/cs; sum+=a;
    const low=a<settings.minPip-1e-9, high=ct>cs;
    ca.innerHTML='<b'+(low||high?' style="color:var(--bad)"':'')+'>'+fmtVol(a)+'</b>'; cp.textContent=pip(a);
    if(high) warns.push(msg('bad',esc(row.name||'Ligne '+(i+1))+' : la concentration visée dépasse celle du stock.'));
    else if(low){ const f=Math.pow(10,Math.ceil(Math.log10(settings.minPip/a))); warns.push(msg('warn',esc(row.name||'Ligne '+(i+1))+' : prélèvement de '+fmtVol(a)+' trop faible → prédiluer le stock au 1/'+fmt(f)+' (prélever alors '+fmtVol(a*f)+').')); }
    okRows.push({name:row.name||'Ligne '+(i+1), mw:mw>0?mw:null, cs, ct, a, row});
  });
  const solv=Vf-sum;
  const out=[];
  if(!okRows.length){ r.innerHTML=msg('info','Complète au moins une ligne (concentration du stock et concentration visée).'); return; }
  if(solv<0) out.push(msg('bad','Le total des prélèvements ('+fmtVol(sum)+') dépasse le volume final : stocks trop dilués ou concentrations visées trop hautes.'));
  out.push('<dl class="kv"><dt>Total prélevé</dt><dd>'+fmtVol(sum)+'</dd><dt>Compléter avec '+esc(solvent)+'</dt><dd>'+(solv>=0?fmtVol(solv)+' <span class="muted">('+esc(pip(solv))+')</span>':'—')+'</dd><dt>Volume final</dt><dd>'+fmtVol(Vf)+'</dd></dl>');
  const tbl='<div class="tablewrap"><table><thead><tr><th class="chk">✓</th><th>Composé</th><th>Stock</th><th>Concentration dans le mélange</th><th class="n">Prélever</th><th>Pipette</th></tr></thead><tbody>'+
    okRows.map(x=>'<tr><td class="chk">☐</td><td>'+esc(x.name)+'</td><td>'+fmt(num(x.row.cs))+' '+esc(x.row.us)+'</td><td>'+fmt(num(x.row.ct))+' '+esc(x.row.ut)+'</td><td class="n"><b>'+fmtVol(x.a)+'</b></td><td>'+esc(pip(x.a))+'</td></tr>').join('')+
    (solv>=0?'<tr><td class="chk">☐</td><td><b>'+esc(solvent)+'</b></td><td></td><td>compléter</td><td class="n"><b>'+fmtVol(solv)+'</b></td><td>'+esc(pip(solv))+'</td></tr>':'')+'</tbody></table></div>';
  r.innerHTML=out.join('')+warns.join('')+tbl;
  state.mix={name:mname, Vf, solvent, rows:okRows};
  sheets.mix={type:'Mélange', title:mname,
    params:[['Volume final',fmtVol(Vf)],['Solvant',esc(solvent)],['Nb de composés',String(okRows.length)]],
    html:out.join('')+warns.join('')+tbl,
    summary:mname+' ('+fmtVol(Vf)+') : '+okRows.map(x=>x.name+' '+fmt(num(x.row.ct))+' '+x.row.ut).join(', ')};
}
function saveMix(){
  if(!state.mix){ toast('Complète d\'abord le mélange'); return; }
  const m=state.mix;
  addInventory({name:m.name, conc_ug:m.rows[0].ct, unit:m.rows[0].row.ut, mw:m.rows[0].mw, solvent:m.solvent, note:'Mélange : '+m.rows.map(x=>x.name+' '+fmt(num(x.row.ct))+' '+x.row.ut).join(', ')});
  toast('Mélange ajouté à l\'inventaire');
}

/* ================= ⑤ C1V1 ================= */
function calcC1V1(){
  const r=$('c-result'); const which=radio('c-calc');
  const ids={c1:'c-c1',v1:'c-v1',c2:'c-c2',v2:'c-v2'};
  for(const k in ids){ const el=$(ids[k]); el.readOnly = k===which; }
  const mw=num($('c-mw').value), u1=$('c-u1').value, u2=$('c-u2').value;
  const c1=toUg(num($('c-c1').value),u1,mw), c2=toUg(num($('c-c2').value),u2,mw), v1=num($('c-v1').value), v2=num($('c-v2').value);
  let res, txt;
  const need=(k,v)=> k===which || (v>0);
  if(!need('c1',c1)||!need('c2',c2)||!need('v1',v1)||!need('v2',v2)){ r.innerHTML=msg('info','Complète les trois autres valeurs'+((isMolar(u1)!==isMolar(u2))?' (et M, car unités massique et molaire)':'')+'.'); $(ids[which]).value=''; return; }
  if(which==='v1'){ res=c2*v2/c1; $('c-v1').value=fmtIn(res,4); txt='Prélever <b>'+fmtVol(res)+'</b> ('+esc(pip(res))+') et compléter à '+fmtVol(v2)+' (soit +'+fmtVol(v2-res)+').'; if(res>v2) txt=msg('bad','C2 &gt; C1 : impossible par dilution.'); }
  if(which==='v2'){ res=c1*v1/c2; $('c-v2').value=fmtIn(res,4); txt='Volume final : <b>'+fmtVol(res)+'</b> (ajouter '+fmtVol(res-v1)+' de solvant).'; if(res<v1) txt=msg('bad','C2 &gt; C1 : impossible par dilution.'); }
  if(which==='c2'){ res=c1*v1/v2; $('c-c2').value=fmtIn(fromUg(res,u2,mw),4); txt='Concentration finale : <b>'+fmt(fromUg(res,u2,mw))+' '+u2+'</b> — '+concBoth(res,mw)+' (dilution 1/'+fmt(v2/v1)+').'; }
  if(which==='c1'){ res=c2*v2/v1; $('c-c1').value=fmtIn(fromUg(res,u1,mw),4); txt='Concentration de départ nécessaire : <b>'+fmt(fromUg(res,u1,mw))+' '+u1+'</b> — '+concBoth(res,mw)+'.'; }
  r.innerHTML='<div style="font-size:16px">'+txt+'</div>';
}

/* ================= Inventaire (onglet) ================= */
function renderInventory(){
  const q=$('inv-filter').value.trim().toLowerCase(), hide=$('inv-hide-exp').checked;
  const list=[...inventory].sort((a,b)=>(a.name||'').localeCompare(b.name||'','fr')||(b.datePrep||'').localeCompare(a.datePrep||''))
    .filter(it=>!q || [it.name,it.solvent,it.study,it.lot,it.note,it.location].join(' ').toLowerCase().includes(q))
    .filter(it=>!hide || invStatus(it).cls!=='bad');
  const nExp=inventory.filter(it=>invStatus(it).cls==='bad').length, nSoon=inventory.filter(it=>invStatus(it).cls==='warn').length;
  if(typeof updateBadges==='function') updateBadges();
  $('inv-body').innerHTML = list.length? list.map(it=>{ const st=invStatus(it); const c=it.conc_ug==null?NaN:fromUg(it.conc_ug,it.unit,it.mw);
    return '<tr><td><b>'+esc(it.name)+'</b>'+(it.lot?'<div class="muted">lot '+esc(it.lot)+'</div>':'')+(it.note?'<div class="muted">'+esc(it.note)+'</div>':'')+'</td><td class="n">'+fmt(c)+' '+esc(it.unit)+(it.mw&&it.conc_ug!=null?'<div class="muted">'+(isMolar(it.unit)?bestMass(it.conc_ug):bestMol(it.conc_ug,it.mw))+'</div>':'')+'</td><td>'+esc(it.solvent)+'</td><td>'+frDate(it.datePrep)+'<div class="muted">'+esc(it.operator||'')+'</div></td><td>'+frDate(it.expiry)+'</td><td><span class="tag '+st.cls+'">'+st.t+'</span></td><td>'+esc(it.location||'')+'</td><td>'+esc(it.study||'')+'</td>'+
      '<td style="white-space:nowrap"><button class="b s" data-use="inj" data-id="'+esc(it.id)+'">→ Injection</button> <button class="b s" data-use="gamme" data-id="'+esc(it.id)+'">→ Gamme</button> <button class="b s" data-edit="'+esc(it.id)+'">✎</button> <button class="b s d" data-delinv="'+esc(it.id)+'">✕</button></td></tr>'; }).join('')
    : '<tr><td colspan="9" class="muted">Aucune solution'+(inventory.length?' pour ce filtre':' — prépare une solution mère puis « Ajouter à l\'inventaire »')+'.</td></tr>';
}
function openInvForm(it){
  $('inv-form').hidden=false; const st=studyInfo();
  $('v-id').value=it?it.id:''; $('v-name').value=it?it.name:''; $('v-formula').value=it?(it.formula||''):''; $('v-mw').value=it&&it.mw?fmtIn(it.mw,6):'';
  $('v-unit').value=it?it.unit:'mg/mL'; $('v-conc').value=it&&it.conc_ug!=null?fmtIn(fromUg(it.conc_ug,it.unit,it.mw),6):'';
  $('v-solvent').value=it?(it.solvent||''):settings.solvent; $('v-date').value=it?(it.datePrep||''):(st.date||todayISO());
  $('v-exp').value=it?(it.expiry||''):addMonths(st.date||todayISO(),settings.shelf); $('v-loc').value=it?(it.location||'-20 °C'):'-20 °C';
  $('v-lot').value=it?(it.lot||''):''; $('v-op').value=it?(it.operator||''):st.op; $('v-study').value=it?(it.study||''):st.name; $('v-note').value=it?(it.note||''):'';
  $('v-name').focus();
}
function saveInvForm(){
  const mw=num($('v-mw').value), unit=$('v-unit').value, c=toUg(num($('v-conc').value),unit,mw);
  if(!$('v-name').value.trim()){ toast('Indique un nom'); return; }
  const cEmpty=String($('v-conc').value).trim()==='';
  if(!cEmpty && !(c>0)){ toast(isMolar(unit)&&!(mw>0)?'Unité molaire : indique M':'Concentration invalide'); return; }
  const data={name:$('v-name').value.trim(), formula:$('v-formula').value.trim(), mw:mw>0?mw:null, conc_ug:cEmpty?null:c, unit, solvent:$('v-solvent').value.trim(), datePrep:$('v-date').value, expiry:$('v-exp').value, location:$('v-loc').value, lot:$('v-lot').value.trim(), operator:$('v-op').value.trim(), study:$('v-study').value.trim(), note:$('v-note').value.trim()};
  const id=$('v-id').value;
  if(id){ const it=inventory.find(x=>x.id===id); Object.assign(it,data); saveInv(); refreshSources(); renderInventory(); }
  else addInventory(data);
  $('inv-form').hidden=true; toast('Enregistré');
}
const INV_COLS=[{k:'name',h:'Nom'},{k:'formula',h:'Formule'},{k:'mw',h:'M (g/mol)'},{k:'conc',h:'Concentration'},{k:'unit',h:'Unité'},{k:'solvent',h:'Solvant'},{k:'datePrep',h:'Préparée le'},{k:'expiry',h:'Péremption'},{k:'location',h:'Conservation'},{k:'lot',h:'Lot'},{k:'operator',h:'Opérateur'},{k:'study',h:'Étude'},{k:'note',h:'Remarque'},{k:'id',h:'ID'}];
function toCSV(rows,cols){ const e=v=>{ v=v==null?'':String(v); return /[;"\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v; }; return '﻿'+[cols.map(c=>e(c.h)).join(';'),...rows.map(r=>cols.map(c=>e(r[c.k])).join(';'))].join('\r\n'); }
function parseCSV(text){
  text=text.replace(/^﻿/,''); const first=text.split(/\r?\n/)[0]||''; const sep=(first.split(';').length>=first.split(',').length)?';':',';
  const rows=[]; let row=[], f='', q=false;
  for(let i=0;i<text.length;i++){ const c=text[i];
    if(q){ if(c==='"'){ if(text[i+1]==='"'){ f+='"'; i++; } else q=false; } else f+=c; }
    else if(c==='"') q=true; else if(c===sep){ row.push(f); f=''; } else if(c==='\n'){ row.push(f.replace(/\r$/,'')); rows.push(row); row=[]; f=''; } else f+=c; }
  if(f!==''||row.length){ row.push(f.replace(/\r$/,'')); rows.push(row); }
  return rows.filter(r=>r.some(x=>x.trim()!==''));
}
function exportInv(){
  const rows=inventory.map(it=>({...it, mw:it.mw?fmtIn(it.mw,6):'', conc:fmtIn(fromUg(it.conc_ug,it.unit,it.mw),6)}));
  download('inventaire_solutions_'+todayISO()+'.csv', toCSV(rows,INV_COLS), 'text/csv;charset=utf-8');
}
function importInv(text){
  const rows=parseCSV(text); if(rows.length<2){ toast('Fichier vide ou non reconnu'); return; }
  const head=rows[0].map(h=>h.trim().toLowerCase()); const idx={};
  INV_COLS.forEach(c=>{ const i=head.findIndex(h=>h===c.h.toLowerCase()||h===c.k.toLowerCase()); if(i>=0) idx[c.k]=i; });
  if(idx.name==null||idx.conc==null||idx.unit==null){ toast('Colonnes Nom / Concentration / Unité introuvables'); return; }
  let added=0, updated=0, skipped=0;
  rows.slice(1).forEach(r=>{ const g=k=>idx[k]!=null?(r[idx[k]]||'').trim():'';
    let unit=g('unit').replace('ug','µg').replace('uM','µM').replace('uL','µL'); const mw=num(g('mw')); const c=toUg(num(g('conc')),unit,mw);
    if(!g('name')||!(c>0)){ skipped++; return; }
    const data={name:g('name'), formula:g('formula'), mw:mw>0?mw:null, conc_ug:c, unit, solvent:g('solvent'), datePrep:normDate(g('datePrep')), expiry:normDate(g('expiry')), location:g('location'), lot:g('lot'), operator:g('operator'), study:g('study'), note:g('note')};
    const id=g('id'); const ex=id&&inventory.find(x=>x.id===id);
    if(ex){ Object.assign(ex,data); updated++; } else { inventory.push(Object.assign({id:id||uid()},data)); added++; }
  });
  saveInv(); refreshSources(); renderInventory(); toast(added+' ajoutée(s), '+updated+' mise(s) à jour'+(skipped?', '+skipped+' ignorée(s)':''));
}
function normDate(s){ if(!s) return ''; let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/); if(m) return m[0]; m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if(m) return m[3]+'-'+pad(m[2])+'-'+pad(m[1]); return ''; }

/* ================= Journal ================= */
function renderJournal(){
  $('j-body').innerHTML = journal.length? journal.map(j=>'<tr><td style="white-space:nowrap">'+new Date(j.ts).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'})+'</td><td>'+esc(j.type)+'</td><td>'+esc(j.study)+'</td><td>'+esc(j.op)+'</td><td><textarea data-jid="'+esc(j.id)+'" rows="2" style="min-width:320px;font-size:13.5px">'+esc(j.summary)+'</textarea></td><td><button class="b s d" data-delj="'+esc(j.id)+'">✕</button></td></tr>').join('')
    : '<tr><td colspan="6" class="muted">Journal vide.</td></tr>';
}
function exportJournal(){
  download('journal_preparations_'+todayISO()+'.csv', toCSV(journal.map(j=>({...j, date:new Date(j.ts).toLocaleString('fr-FR')})),[{k:'date',h:'Date'},{k:'type',h:'Type'},{k:'title',h:'Titre'},{k:'study',h:'Étude'},{k:'op',h:'Opérateur'},{k:'summary',h:'Détail'}]), 'text/csv;charset=utf-8');
}

/* ================= Réglages & bibliothèque ================= */
function renderSettings(){
  $('set-minpip').value=fmtIn(settings.minPip,4); $('set-margin').value=fmtIn(settings.margin,4); $('set-vint').value=fmtIn(settings.vint,6); $('set-shelf').value=settings.shelf; $('set-solvent').value=settings.solvent;
  $('set-pips').innerHTML=settings.pipettes.map((p,i)=>'<tr data-i="'+i+'"><td><input type="checkbox" data-pk="on"'+(p.on?' checked':'')+'></td><td><input data-pk="n" value="'+esc(p.n)+'"></td><td class="n"><input data-pk="min" value="'+fmtIn(p.min,6)+'" inputmode="decimal" style="width:80px"></td><td class="n"><input data-pk="max" value="'+fmtIn(p.max,6)+'" inputmode="decimal" style="width:90px"></td><td><button class="b s d" data-pdel="'+i+'">✕</button></td></tr>').join('');
  $('set-locs').value=settings.locations.join('\n'); fillLocs();
}
function renderLib(){
  const sorted=[...library].sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  $('lib-list').innerHTML=sorted.map(x=>'<option value="'+esc(x.name)+'">').join('');
  $('lib-body').innerHTML=sorted.map(x=>{ const fi=formulaInfo(x.formula); const i=library.indexOf(x); return '<tr data-i="'+i+'"><td><input data-lk="name" value="'+esc(x.name)+'"></td><td><input data-lk="formula" value="'+esc(x.formula)+'"'+(fi?'':' style="border-color:var(--bad)"')+'></td><td class="n">'+(fi?fi.avg.toFixed(2):'?')+'</td><td class="n">'+(fi?fi.mh.toFixed(4):'')+'</td><td class="n">'+(fi?fi.mmh.toFixed(4):'')+'</td><td><button class="b s d" data-dellib="'+esc(x.name)+'">✕</button></td></tr>'; }).join('');
}
function fillLocs(){ document.querySelectorAll('select.loc').forEach(sel=>{ const v=sel.value; sel.innerHTML=settings.locations.map(l=>'<option>'+esc(l)+'</option>').join(''); if(settings.locations.includes(v)) sel.value=v; }); }
function applyDefaults(){
  document.querySelectorAll('.def-solvent').forEach(el=>{ if(!el.value) el.value=settings.solvent; });
  if(!$('s-shelf').value) $('s-shelf').value=settings.shelf;
  $('i-vint').placeholder=fmtIn(settings.vint,6)+' (réglages)';
}
function recalcAll(){ calcStock(); calcInj(); calcGamme(); calcMix(); calcC1V1(); }

/* ================= Navigation ================= */
function showTab(t){ go(t); }

/* ================= Initialisation ================= */
function legacyInit(){
  document.querySelectorAll('select.cu').forEach(s=>{ s.innerHTML=unitOptions(); s.value=s.dataset.def||'mg/mL'; });
  const st=load('study',{}); $('st-name').value=st.name||''; $('st-op').value=st.op||''; $('st-date').value=todayISO();
  ['st-name','st-op'].forEach(id=>$(id).addEventListener('input',()=>store('study',{name:$('st-name').value,op:$('st-op').value})));
  renderLib(); renderSettings(); applyDefaults(); refreshSources(); renderInventory(); renderJournal();
  if(!$('g-points').value) $('g-points').value=['1000','500','100','50','10','5','1'].join('\n');

  // ① stock
  $('s-formula').addEventListener('input',()=>updateFormula('s'));
  $('s-name').addEventListener('change',()=>{ const l=libLookup($('s-name').value); if(l){ $('s-formula').value=l.formula; updateFormula('s'); calcStock(); } });
  $('tab-stock').addEventListener('input',calcStock); $('tab-stock').addEventListener('change',calcStock);
  $('s-save').onclick=saveStock; $('s-to-inj').onclick=stockToInj; $('s-print').onclick=()=>printSheet('stock'); $('s-log').onclick=()=>logSheet('stock');
  // ② injection
  bindNameMw('i-name','i-mw');
  $('i-src').addEventListener('change',()=>{ if($('i-src').value) fillFromInv('i',$('i-src').value); calcInj(); });
  $('tab-inj').addEventListener('input',e=>{ if(e.target.id!=='i-src') calcInj(); }); $('tab-inj').addEventListener('change',e=>{ if(e.target.id!=='i-src') calcInj(); });
  $('i-vapply').onclick=()=>{ const v=num($('i-ninj').value)*num($('i-vinj').value)+(num($('i-dead').value)||0); if(v>0){ $('i-vf').value=fmtIn(Math.ceil(v/10)*10,6); calcInj(); } };
  $('i-save').onclick=saveInjFinal; $('i-print').onclick=()=>printSheet('inj'); $('i-log').onclick=()=>logSheet('inj');
  // ③ gamme
  bindNameMw('g-name','g-mw');
  $('g-src').addEventListener('change',()=>{ if($('g-src').value) fillFromInv('g',$('g-src').value); calcGamme(); });
  $('tab-gamme').addEventListener('input',e=>{ if(e.target.id!=='g-src') calcGamme(); }); $('tab-gamme').addEventListener('change',e=>{ if(e.target.id!=='g-src') calcGamme(); });
  $('g-gen').onclick=genPoints; $('g-print').onclick=()=>printSheet('gamme'); $('g-log').onclick=()=>logSheet('gamme'); $('g-csv').onclick=exportGamme;
  // ④ mélange
  $('m-rows').addEventListener('input',e=>{ const tr=e.target.closest('tr'); const k=e.target.dataset.k; if(!tr||!k||k==='src') return; mixRows[+tr.dataset.i][k]=e.target.value; calcMix(); });
  $('m-rows').addEventListener('change',e=>{ const tr=e.target.closest('tr'); const k=e.target.dataset.k; if(!tr||!k) return; const row=mixRows[+tr.dataset.i];
    row[k]=e.target.value;
    if(k==='src' && row.src){ const it=inventory.find(x=>x.id===row.src); if(it){ row.name=it.name; row.mw=it.mw?fmtIn(it.mw,6):''; row.us=it.unit; row.cs=fmtIn(fromUg(it.conc_ug,it.unit,it.mw),6); } renderMixTable(); return; }
    if(k==='name'){ const mw=mwFromName(row.name); if(mw){ row.mw=fmtIn(mw,6); renderMixTable(); return; } }
    calcMix(); });
  $('m-rows').addEventListener('click',e=>{ const d=e.target.closest('[data-del]'); if(d){ mixRows.splice(+d.dataset.del,1); if(!mixRows.length) mixRows.push(newMixRow()); renderMixTable(); } });
  $('m-add').onclick=()=>{ mixRows.push(newMixRow()); renderMixTable(); };
  ['m-vf','m-solvent','m-name'].forEach(id=>$(id).addEventListener('input',calcMix));
  $('m-save').onclick=saveMix; $('m-print').onclick=()=>printSheet('mix'); $('m-log').onclick=()=>logSheet('mix');
  // ⑤ C1V1
  $('tab-c1v1').addEventListener('input',e=>{ if(!e.target.readOnly) calcC1V1(); }); $('tab-c1v1').addEventListener('change',calcC1V1);
  // inventaire
  $('inv-new').onclick=()=>openInvForm(null); $('v-cancel').onclick=()=>{ $('inv-form').hidden=true; }; $('v-save').onclick=saveInvForm;
  $('v-formula').addEventListener('input',()=>{ const fi=formulaInfo($('v-formula').value); if(fi) $('v-mw').value=fmtIn(fi.avg,6); });
  $('v-name').addEventListener('change',()=>{ const l=libLookup($('v-name').value); if(l){ $('v-formula').value=l.formula; const fi=formulaInfo(l.formula); if(fi) $('v-mw').value=fmtIn(fi.avg,6); } });
  $('inv-filter').addEventListener('input',renderInventory); $('inv-hide-exp').addEventListener('change',renderInventory);
  $('inv-export').onclick=exportInv; $('inv-import-btn').onclick=()=>$('inv-import').click();
  $('inv-import').addEventListener('change',e=>{ const f=e.target.files[0]; if(!f) return; const rd=new FileReader(); rd.onload=()=>importInv(String(rd.result)); rd.readAsText(f,'utf-8'); e.target.value=''; });
  $('inv-body').addEventListener('click',e=>{
    const u=e.target.closest('[data-use]'), ed=e.target.closest('[data-edit]'), dl=e.target.closest('[data-delinv]');
    if(u){ const p=u.dataset.use==='inj'?'i':'g'; $(p+'-src').value=u.dataset.id; fillFromInv(p,u.dataset.id); showTab(u.dataset.use); p==='i'?calcInj():calcGamme(); }
    if(ed){ openInvForm(inventory.find(x=>x.id===ed.dataset.edit)); window.scrollTo({top:0,behavior:'smooth'}); }
    if(dl){ const it=inventory.find(x=>x.id===dl.dataset.delinv); if(it && confirm('Supprimer « '+it.name+' » de l\'inventaire ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('inventory','Solution : '+it.name,it); inventory=inventory.filter(x=>x!==it); saveInv(); refreshSources(); renderInventory(); } }
  });
  // journal
  $('j-export').onclick=exportJournal;
  $('j-clear').onclick=()=>{ if(journal.length && confirm('Vider tout le journal ?\n(récupérable 30 jours dans la corbeille)')){ trashPut('journalAll','Journal complet ('+journal.length+' lignes)',journal); journal=[]; saveJournal(); renderJournal(); } };
  $('j-body').addEventListener('input',e=>{ const id=e.target.dataset.jid; if(!id) return; const j=journal.find(x=>x.id===id); if(j){ j.summary=e.target.value; saveJournal(); } });
  $('j-body').addEventListener('click',e=>{ const d=e.target.closest('[data-delj]'); if(d){ const j=journal.find(j=>j.id===d.dataset.delj); if(j) trashPut('journal','Journal : '+(j.title||j.type),j); journal=journal.filter(j=>j.id!==d.dataset.delj); saveJournal(); renderJournal(); } });
  // réglages
  const setNum=(id,k)=>$(id).addEventListener('input',()=>{ const v=num($(id).value); if(v>0){ settings[k]=v; saveSettings(); applyDefaults(); recalcAll(); } });
  setNum('set-minpip','minPip'); setNum('set-margin','margin'); setNum('set-vint','vint'); setNum('set-shelf','shelf');
  $('set-solvent').addEventListener('input',()=>{ settings.solvent=$('set-solvent').value; saveSettings(); });
  $('set-pips').addEventListener('input',e=>{ const tr=e.target.closest('tr'), k=e.target.dataset.pk; if(!tr||!k) return; const p=settings.pipettes[+tr.dataset.i];
    if(k==='on') p.on=e.target.checked; else if(k==='n') p.n=e.target.value; else { const v=num(e.target.value); if(!(v>0)) return; p[k]=v; }
    saveSettings(); recalcAll(); });
  $('set-pips').addEventListener('change',e=>{ if(e.target.dataset.pk==='on'){ settings.pipettes[+e.target.closest('tr').dataset.i].on=e.target.checked; saveSettings(); recalcAll(); } });
  $('set-pips').addEventListener('click',e=>{ const d=e.target.closest('[data-pdel]'); if(d){ settings.pipettes.splice(+d.dataset.pdel,1); saveSettings(); renderSettings(); recalcAll(); } });
  $('pip-add').onclick=()=>{ settings.pipettes.push({n:'Nouvelle',min:1,max:10,on:true}); saveSettings(); renderSettings(); };
  $('pip-reset').onclick=()=>{ if(confirm('Remettre les pipettes par défaut ?')){ settings.pipettes=DEFAULT_PIPS.map(p=>({...p})); saveSettings(); renderSettings(); recalcAll(); } };
  $('set-locs').addEventListener('input',()=>{ const l=$('set-locs').value.split('\n').map(x=>x.trim()).filter(Boolean); if(l.length){ settings.locations=l; saveSettings(); fillLocs(); } });
  $('lib-add').onclick=()=>{ const n=$('lib-name').value.trim(), f=$('lib-formula').value.trim(); if(!n||!formulaInfo(f)){ toast('Nom et formule valide requis'); return; } library=library.filter(x=>x.name.toLowerCase()!==n.toLowerCase()); library.push({name:n,formula:f}); saveLib(); renderLib(); $('lib-name').value=''; $('lib-formula').value=''; toast('Ajouté à la bibliothèque'); };
  $('lib-body').addEventListener('change',e=>{ const tr=e.target.closest('tr'), k=e.target.dataset.lk; if(!tr||!k) return; const v=e.target.value.trim(); if(!v) return; if(k==='formula'&&!formulaInfo(v)){ toast('Formule non reconnue'); return; } library[+tr.dataset.i][k]=v; saveLib(); renderLib(); toast('Bibliothèque mise à jour'); });
  $('lib-body').addEventListener('click',e=>{ const d=e.target.closest('[data-dellib]'); if(d){ const x=library.find(x=>x.name===d.dataset.dellib); if(x) trashPut('library','Composé : '+x.name,x); library=library.filter(x=>x.name!==d.dataset.dellib); saveLib(); renderLib(); } });
  $('lib-reset').onclick=()=>{ if(confirm('Restaurer la bibliothèque par défaut ? Les composés ajoutés seront perdus.')){ library=DEFAULT_LIB.map(x=>({...x})); saveLib(); renderLib(); } };
  recalcAll();
}
