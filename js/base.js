/* Utilitaires, masses, unités (repris de la v1) */
'use strict';
/* ================= Utilitaires ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function num(v){ if(v==null) return NaN; v=String(v).trim().replace(/[\s  ]/g,'').replace(',','.'); if(v==='') return NaN; const n=Number(v); return n; }
function fmt(x,d=4){ if(x==null||!isFinite(x)) return '—'; if(x===0) return '0'; return Number(x.toPrecision(d)).toLocaleString('fr-FR',{maximumFractionDigits:12}); }
function fmtIn(x,d=4){ return (x==null||!isFinite(x)) ? '' : String(Number(x.toPrecision(d))).replace('.',','); }
function fmtVol(uL){ if(!isFinite(uL)) return '—'; if(Math.abs(uL)>=1000) return fmt(uL/1000,4)+' mL'; return fmt(uL,3)+' µL'; }
function pad(n){ return String(n).padStart(2,'0'); }
function todayISO(){ const d=new Date(); return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
function addMonths(iso,m){ if(!iso) return ''; const [y,mo,d]=iso.split('-').map(Number); const dt=new Date(y,mo-1+(+m||0),d); return dt.getFullYear()+'-'+pad(dt.getMonth()+1)+'-'+pad(dt.getDate()); }
function frDate(iso){ if(!iso) return ''; const p=iso.split('-'); return p.length===3? p[2]+'/'+p[1]+'/'+p[0] : iso; }
function radio(name){ const r=document.querySelector('input[name="'+name+'"]:checked'); return r?r.value:null; }
function msg(type,html){ return '<div class="msg '+type+'">'+html+'</div>'; }
function store(k,v){ try{ localStorage.setItem('dil_'+k, JSON.stringify(v)); }catch(e){} }
function load(k,def){ try{ const v=localStorage.getItem('dil_'+k); return v? JSON.parse(v) : def; }catch(e){ return def; } }
function toast(t){ const el=$('toast'); el.textContent=t; el.classList.add('show'); clearTimeout(toast._t); toast._t=setTimeout(()=>el.classList.remove('show'),2200); }
function uid(){ return Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function download(name, content, mime){ const blob=new Blob([content],{type:mime}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=name; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},500); }

/* ================= Masses atomiques & formules ================= */
const AVG={H:1.008,D:2.014,C:12.011,N:14.007,O:15.999,S:32.06,P:30.974,F:18.998,Cl:35.45,Br:79.904,I:126.904,Na:22.990,K:39.098,Ca:40.078,Mg:24.305,Si:28.085,Li:6.94};
const MONO={H:1.00782503,D:2.01410178,C:12,N:14.00307401,O:15.99491462,S:31.97207117,P:30.97376199,F:18.99840316,Cl:34.96885268,Br:78.9183371,I:126.904473,Na:22.98976928,K:38.96370649,Ca:39.96259086,Mg:23.9850417,Si:27.97692653,Li:7.01600344};
const PROTON=1.00727646688;
function parseGroup(s){
  const stack=[{}]; let i=0;
  while(i<s.length){
    const c=s[i];
    if(c==='('||c==='['){ stack.push({}); i++; }
    else if(c===')'||c===']'){ i++; let n=''; while(i<s.length&&/\d/.test(s[i])) n+=s[i++]; const g=stack.pop(); if(!stack.length) return null; const k=n?+n:1; const top=stack[stack.length-1]; for(const e in g) top[e]=(top[e]||0)+g[e]*k; }
    else if(/[A-Z]/.test(c)){ let e=c; i++; if(i<s.length&&/[a-z]/.test(s[i])) e+=s[i++]; let n=''; while(i<s.length&&/\d/.test(s[i])) n+=s[i++]; if(!(e in AVG)) return null; const top=stack[stack.length-1]; top[e]=(top[e]||0)+(n?+n:1); }
    else return null;
  }
  return stack.length===1? stack[0] : null;
}
function parseFormula(f){
  f=String(f||'').replace(/\s/g,''); if(!f) return null;
  const tot={};
  for(let part of f.split(/[·•*]/)){
    if(!part) continue;
    let mult=1; const m=part.match(/^(\d+(?:[.,]\d+)?)(?=[A-Z(\[])/);
    if(m){ mult=num(m[1]); part=part.slice(m[1].length); }
    const g=parseGroup(part); if(!g) return null;
    for(const e in g) tot[e]=(tot[e]||0)+g[e]*mult;
  }
  return Object.keys(tot).length? tot : null;
}
function massOf(comp,table){ let m=0; for(const e in comp) m+=table[e]*comp[e]; return m; }
function formulaInfo(f){ const c=parseFormula(f); if(!c) return null; const mono=massOf(c,MONO); return {avg:massOf(c,AVG), mono, mh:mono+PROTON, mmh:mono-PROTON, mna:mono+22.98922070}; }

/* ================= Unités ================= */
const MASS_U={'mg/mL':1000,'µg/mL':1,'ng/mL':1e-3,'pg/mL':1e-6,'g/L':1000,'mg/L':1,'µg/L':1e-3,'ng/L':1e-6};
const MOL_U={'M':1e6,'mM':1e3,'µM':1,'nM':1e-3,'pM':1e-6};
const isMolar = u => u in MOL_U;
/* interne : µg/mL */
function toUg(v,u,mw){ if(!isFinite(v)) return NaN; if(u in MASS_U) return v*MASS_U[u]; if(u in MOL_U){ if(!(mw>0)) return NaN; return v*MOL_U[u]*mw/1000; } return NaN; }
function fromUg(c,u,mw){ if(!isFinite(c)) return NaN; if(u in MASS_U) return c/MASS_U[u]; if(u in MOL_U){ if(!(mw>0)) return NaN; return c*1000/mw/MOL_U[u]; } return NaN; }
function unitOptions(){ return '<optgroup label="Massique">'+['mg/mL','µg/mL','ng/mL','pg/mL','g/L','mg/L','µg/L'].map(u=>'<option>'+u+'</option>').join('')+'</optgroup><optgroup label="Molaire">'+['M','mM','µM','nM','pM'].map(u=>'<option>'+u+'</option>').join('')+'</optgroup>'; }
function bestMass(c){ const u = c>=1000?'mg/mL': c>=1?'µg/mL': c>=1e-3?'ng/mL':'pg/mL'; return fmt(fromUg(c,u))+' '+u; }
function bestMol(c,mw){ if(!(mw>0)) return ''; const uM=c*1000/mw; const u= uM>=1000?'mM': uM>=1?'µM': uM>=1e-3?'nM':'pM'; return fmt(fromUg(c,u,mw))+' '+u; }
function concBoth(c,mw){ const m=bestMol(c,mw); return bestMass(c)+(m?' <span class="muted">('+m+')</span>':''); }
function concBothTxt(c,mw){ const m=bestMol(c,mw); return bestMass(c)+(m?' ('+m+')':''); }
