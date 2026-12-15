/* Convertisseur d'unités orienté LC/MS + centrifugation tr/min ↔ g */
'use strict';
(function(){
const CATS={
  conc:{n:'Concentration', ic:'🧪'}, amount:{n:'Quantité (mol ↔ masse)', ic:'⚛️'}, frac:{n:'Fractions (%, ppm…)', ic:'％'},
  vol:{n:'Volume', ic:'🥛', u:{'nL':1e-3,'µL':1,'mL':1e3,'cL':1e4,'dL':1e5,'L':1e6}, def:'mL'},
  mass:{n:'Masse', ic:'⚖️', u:{'pg':1e-9,'ng':1e-6,'µg':1e-3,'mg':1,'g':1e3,'kg':1e6}, def:'mg'},
  time:{n:'Temps', ic:'⏱️', u:{'ms':1e-3,'s':1,'min':60,'h':3600,'jour':86400,'semaine':604800}, def:'min'},
  temp:{n:'Température', ic:'🌡️'},
  len:{n:'Longueur', ic:'📏', u:{'nm':1e-9,'µm':1e-6,'mm':1e-3,'cm':1e-2,'m':1,'pouce':0.0254}, def:'mm'},
  press:{n:'Pression', ic:'🎚️', u:{'bar':1,'mbar':1e-3,'psi':0.0689475729,'MPa':10,'kPa':0.01,'Pa':1e-5,'atm':1.01325,'Torr':1.01325/760}, def:'bar'},
  flow:{n:'Débit', ic:'💧', u:{'nL/min':1e-3,'µL/min':1,'µL/s':60,'mL/min':1e3,'mL/h':1e3/60,'L/h':1e6/60}, def:'mL/min'},
  rcf:{n:'Centrifugation', ic:'🌀'}
};
const UNAMES={'nL':'nanolitres','µL':'microlitres','mL':'millilitres','cL':'centilitres','dL':'décilitres','L':'litres','pg':'picogrammes','ng':'nanogrammes','µg':'microgrammes','mg':'milligrammes','g':'grammes','kg':'kilogrammes',
  'ms':'millisecondes','s':'secondes','min':'minutes','h':'heures','jour':'jours','semaine':'semaines','nm':'nanomètres','µm':'micromètres','mm':'millimètres','cm':'centimètres','m':'mètres','pouce':'pouces (2,54 cm)',
  'bar':'bars','mbar':'millibars','psi':'livres par pouce carré','MPa':'mégapascals','kPa':'kilopascals','Pa':'pascals','atm':'atmosphères','Torr':'torrs (mmHg)',
  'nL/min':'nanolitres par minute','µL/min':'microlitres par minute','µL/s':'microlitres par seconde','mL/min':'millilitres par minute','mL/h':'millilitres par heure','L/h':'litres par heure',
  '°C':'degrés Celsius','K':'kelvins','°F':'degrés Fahrenheit','mol':'moles','mmol':'millimoles','µmol':'micromoles','nmol':'nanomoles','pmol':'picomoles','fmol':'femtomoles',
  '%':'pour cent','‰':'pour mille','ppm':'parties par million','ppb':'parties par milliard','ppt':'parties par billion (10⁻¹²)'};
const AMOUNT={'mol':1e6,'mmol':1e3,'µmol':1,'nmol':1e-3,'pmol':1e-6,'fmol':1e-9}; /* base µmol */
const AMASS={'kg':1e9,'g':1e6,'mg':1e3,'µg':1,'ng':1e-3,'pg':1e-6}; /* base µg */
const FRAC={'%':1e-2,'‰':1e-3,'ppm':1e-6,'ppb':1e-9,'ppt':1e-12};
/* concentrations supplémentaires (base µg/mL) : ppm m/v en solution aqueuse diluée ≈ mg/L */
const XCONC={'% m/v (g/100 mL)':1e4,'ppm (mg/L)':1,'ppb (µg/L)':1e-3,'ppt (ng/L)':1e-6,'ng/µL':1,'µg/µL':1e3};
let st=load('conv',{cat:'conc', v:'1', u:'mg/mL', mw:'', rotors:[{n:'Microcentrifugeuse (exemple)',r:8.4}], rotor:0, rpm:'13000', g:'', rcfMode:'rpm'});
const save=()=>store('conv',st);
function concUnits(){ return Object.keys(MASS_U).concat(Object.keys(XCONC), Object.keys(MOL_U)); }
function concToUg(v,u,mw){ if(u in XCONC) return v*XCONC[u]; return toUg(v,u,mw); }
function concFromUg(c,u,mw){ if(u in XCONC) return c/XCONC[u]; return fromUg(c,u,mw); }
function unitsOf(cat){
  if(cat==='conc') return concUnits(); if(cat==='amount') return Object.keys(AMOUNT).concat(Object.keys(AMASS)); if(cat==='frac') return Object.keys(FRAC); if(cat==='temp') return ['°C','K','°F'];
  return Object.keys(CATS[cat].u||{});
}
function convertAll(cat,v,u,mw){
  const out=[];
  if(cat==='conc'){ const b=concToUg(v,u,mw); concUnits().forEach(x=>out.push([x, concFromUg(b,x,mw)])); }
  else if(cat==='amount'){
    let mol= u in AMOUNT? v*AMOUNT[u] : (mw>0? v*AMASS[u]/mw : NaN), ug= u in AMASS? v*AMASS[u] : (mw>0? v*AMOUNT[u]*mw : NaN);
    Object.keys(AMOUNT).forEach(x=>out.push([x, mol/AMOUNT[x]])); Object.keys(AMASS).forEach(x=>out.push([x, ug/AMASS[x]]));
  }
  else if(cat==='frac'){ const b=v*FRAC[u]; Object.keys(FRAC).forEach(x=>out.push([x,b/FRAC[x]])); }
  else if(cat==='temp'){ const c= u==='°C'? v : u==='K'? v-273.15 : (v-32)*5/9; out.push(['°C',c],['K',c+273.15],['°F',c*9/5+32]); }
  else { const U=CATS[cat].u; const b=v*U[u]; Object.keys(U).forEach(x=>out.push([x,b/U[x]])); }
  return out;
}
function render(el){
  el.innerHTML='<div class="card"><div class="chips" id="cv-cats">'+Object.entries(CATS).map(([k,c])=>'<button class="chip" data-c="'+k+'">'+c.ic+' '+esc(c.n)+'</button>').join('')+'</div></div><div id="cv-body"></div>';
  el.querySelector('#cv-cats').onclick=e=>{ const b=e.target.closest('[data-c]'); if(!b) return; st.cat=b.dataset.c; const us=unitsOf(st.cat); if(us.length && !us.includes(st.u)) st.u=CATS[st.cat].def||us[0]; save(); draw(); };
  draw();
}
function draw(){
  document.querySelectorAll('#cv-cats .chip').forEach(c=>c.classList.toggle('on',c.dataset.c===st.cat));
  const el=$('cv-body'); if(!el) return;
  if(st.cat==='rcf') return drawRcf(el);
  const us=unitsOf(st.cat); if(!us.includes(st.u)) st.u=CATS[st.cat].def||us[0];
  const needM= st.cat==='conc'||st.cat==='amount';
  el.innerHTML='<div class="grid"><div class="card"><h2>'+CATS[st.cat].ic+' '+esc(CATS[st.cat].n)+'</h2>'+
    '<div class="row"><label class="f"><span>Valeur</span><input id="cv-v" inputmode="decimal" value="'+esc(st.v)+'" style="font-size:20px"></label><label class="f" style="flex:0 0 150px"><span>Unité</span><select id="cv-u">'+us.map(u=>'<option'+(u===st.u?' selected':'')+'>'+esc(u)+'</option>').join('')+'</select><div class="uh">'+esc(UNAMES[st.u]||'')+'</div></label></div>'+
    (needM?'<div class="row"><label class="f"><span>Composé (pour la masse molaire)</span><input id="cv-name" list="lib-list" autocomplete="off" placeholder="optionnel"></label><label class="f sm" style="flex:0 0 120px"><span>M (g/mol)</span><input id="cv-mw" inputmode="decimal" value="'+esc(st.mw)+'"></label></div><div class="muted">La masse molaire n\'est utile que pour passer du massique au molaire.</div>':'')+
    (st.cat==='conc'?'<div class="muted" style="margin-top:6px">ppm / ppb / ppt (m/v) : approximation valable en solution aqueuse diluée (1 ppm ≈ 1 mg/L). % m/v = g pour 100 mL.</div>':'')+
    (st.cat==='frac'?'<div class="muted">Rapports sans dimension (v/v ou m/m) : 0,1 % = 1 000 ppm.</div>':'')+
    (st.cat==='press'?'<div class="muted">Repères : UHPLC ≈ 600–1 300 bar ; 1 bar = 14,5 psi = 0,1 MPa.</div>':'')+
    '</div><div class="card"><h2>Équivalences</h2><div id="cv-res"></div></div></div>';
  $('cv-v').oninput=e=>{ st.v=e.target.value; save(); res(); };
  $('cv-u').onchange=e=>{ st.u=e.target.value; save(); draw(); };
  if(needM){ $('cv-mw').oninput=e=>{ st.mw=e.target.value; save(); res(); }; $('cv-name').onchange=()=>{ const mw=mwFromName($('cv-name').value); if(mw){ st.mw=fmtIn(mw,6); $('cv-mw').value=st.mw; save(); res(); } }; }
  res();
}
function res(){
  const v=num(st.v), mw=num(st.mw);
  if(!isFinite(v)){ $('cv-res').innerHTML=msg('info','Saisis une valeur.'); return; }
  const rows=convertAll(st.cat,v,st.u,mw);
  $('cv-res').innerHTML='<table><tbody>'+rows.map(([u,x])=>'<tr'+(u===st.u?' style="background:var(--acc-soft)"':'')+'><td class="n" style="font-size:16px"><b>'+(isFinite(x)?fmt(x,6):'<span class="muted">M ?</span>')+'</b></td><td>'+esc(u)+' <span class="muted">'+esc(UNAMES[u]||'')+'</span></td></tr>').join('')+'</tbody></table>';
}
function drawRcf(el){
  const r=st.rotors[st.rotor]||st.rotors[0]||{n:'',r:''};
  el.innerHTML='<div class="grid"><div class="card"><h2>🌀 Centrifugation : tr/min ↔ g</h2>'+
    '<div class="row"><label class="f"><span>Rotor enregistré</span><select id="rf-rot">'+st.rotors.map((x,i)=>'<option value="'+i+'"'+(i===st.rotor?' selected':'')+'>'+esc(x.n)+' — r = '+fmt(num(x.r))+' cm</option>').join('')+'</select></label></div>'+
    '<div class="row"><label class="f"><span>Nom du rotor</span><input id="rf-n" value="'+esc(r.n)+'"></label><label class="f sm" style="flex:0 0 120px"><span>Rayon (cm)</span><input id="rf-r" inputmode="decimal" value="'+esc(r.r)+'"></label></div>'+
    '<div class="actions" style="margin-top:0"><button class="b s" id="rf-add">+ Nouveau rotor</button><button class="b s d" id="rf-del">Supprimer ce rotor</button></div>'+
    '<div class="muted" style="margin:6px 0 10px">Rayon = distance de l\'axe au fond du tube (rayon maximal), indiqué par le fabricant.</div>'+
    '<div class="seg"><label><input type="radio" name="rcfm" value="rpm"'+(st.rcfMode==='rpm'?' checked':'')+'>Je connais les tr/min</label><label><input type="radio" name="rcfm" value="g"'+(st.rcfMode==='g'?' checked':'')+'>Je connais les g</label></div>'+
    '<div class="row"><label class="f"><span>'+(st.rcfMode==='rpm'?'Vitesse (tr/min)':'Accélération (× g)')+'</span><input id="rf-val" inputmode="decimal" value="'+esc(st.rcfMode==='rpm'?st.rpm:st.g)+'" style="font-size:20px"></label></div>'+
    '</div><div class="card"><h2>Résultat</h2><div id="rf-out"></div><div class="muted">FCR (g) = 1,118 × 10⁻⁵ × r (cm) × (tr/min)²</div></div></div>';
  $('rf-rot').onchange=e=>{ st.rotor=+e.target.value; save(); drawRcf(el); };
  $('rf-n').oninput=e=>{ r.n=e.target.value; save(); };
  $('rf-r').oninput=e=>{ r.r=e.target.value; save(); out(); };
  $('rf-add').onclick=()=>{ st.rotors.push({n:'Rotor '+(st.rotors.length+1), r:'10'}); st.rotor=st.rotors.length-1; save(); drawRcf(el); };
  $('rf-del').onclick=()=>{ if(st.rotors.length<2){ toast('Garde au moins un rotor'); return; } st.rotors.splice(st.rotor,1); st.rotor=0; save(); drawRcf(el); };
  el.querySelectorAll('input[name=rcfm]').forEach(x=>x.onchange=()=>{ st.rcfMode=x.value; save(); drawRcf(el); });
  $('rf-val').oninput=e=>{ if(st.rcfMode==='rpm') st.rpm=e.target.value; else st.g=e.target.value; save(); out(); };
  function out(){
    const rad=num(r.r), v=num(st.rcfMode==='rpm'?st.rpm:st.g);
    if(!(rad>0)||!(v>0)){ $('rf-out').innerHTML=msg('info','Indique le rayon et la valeur.'); return; }
    $('rf-out').innerHTML= st.rcfMode==='rpm'
      ? '<div class="big">'+fmt(1.118e-5*rad*v*v,4)+' × g</div><div class="muted">à '+fmt(v)+' tr/min, r = '+fmt(rad)+' cm</div>'
      : '<div class="big">'+fmt(Math.sqrt(v/(1.118e-5*rad)),4)+' tr/min</div><div class="muted">pour '+fmt(v)+' × g, r = '+fmt(rad)+' cm</div>';
  }
  out();
}
registerTool({id:'convert', name:'Convertisseur', fam:'calc', icon:'🔁', desc:'Unités, débit, pression, tr/min ↔ g', kw:'convertisseur unites conversion concentration molaire ppm volume masse temps temperature pression bar psi debit centrifugation rpm g rcf rotor',
  render, onShow:()=>draw(),
  help:'<p>Choisis une catégorie, saisis une valeur : toutes les équivalences s\'affichent. Concentration et quantité de matière : indique le composé (ou M) pour passer du massique au molaire.</p><p><b>Centrifugation</b> : enregistre tes rotors (rayon en cm) et convertis tr/min ↔ g.</p>'});
window.Conv={convertAll};
})();
