/* Minuteurs nommés en parallèle + compteurs nommés */
'use strict';
(function(){
let timers=load('timers',[]);   /* {id,name,dur(s),end(ms|null),left(s),ring:bool} */
let presets=load('timerpresets',[{n:'Vortex',s:30},{n:'Sonication',s:300},{n:'Centrifugation',s:600},{n:'Incubation',s:1800},{n:'Évaporation',s:3600},{n:'Dérivatisation',s:5400}]);
const saveT=()=>store('timers',timers), saveP=()=>store('timerpresets',presets);
let actx=null, beepIv=null;
function audio(){ try{ if(!actx) actx=new (window.AudioContext||window.webkitAudioContext)(); if(actx.state==='suspended') actx.resume(); }catch(e){} }
function beep(){ if(!actx) return; try{ [0,0.25,0.5].forEach(d=>{ const o=actx.createOscillator(), g=actx.createGain(); o.type='square'; o.frequency.value=880; g.gain.value=0.08; o.connect(g); g.connect(actx.destination); o.start(actx.currentTime+d); o.stop(actx.currentTime+d+0.15); }); }catch(e){} }
function leftOf(t){ return t.end? Math.max(0,(t.end-Date.now())/1000) : t.left; }
function hms(s){ s=Math.ceil(s); const h=Math.floor(s/3600), m=Math.floor(s%3600/60), x=s%60; return (h?h+':'+pad(m):m)+':'+pad(x); }
function parseDur(str){ str=String(str||'').trim(); if(!str) return NaN; if(str.includes(':')){ const p=str.split(':').map(Number); return p.reduce((a,b)=>a*60+b,0); } const m=str.match(/^([\d.,]+)\s*(s|sec|min|m|h)?$/i); if(!m) return NaN; const v=num(m[1]); const u=(m[2]||'min').toLowerCase(); return v*(u.startsWith('s')?1:u==='h'?3600:60); }
function ringCheck(){
  let any=false;
  timers.forEach(t=>{ if(t.end && Date.now()>=t.end && !t.ring){ t.ring=true; t.left=0; t.end=null; any=true; notify(t); } });
  if(any){ saveT(); }
  const ringing=timers.filter(t=>t.ring);
  const bar=$('timer-ring');
  if(ringing.length){
    if(!beepIv){ beep(); beepIv=setInterval(beep,1500); }
    if(bar){ bar.hidden=false; bar.innerHTML='⏰ <b>'+esc(ringing.map(t=>t.name).join(', '))+'</b> terminé'+(ringing.length>1?'s':'')+' <button class="b s" id="tr-ok">OK</button>'; $('tr-ok').onclick=()=>{ timers.forEach(t=>t.ring=false); saveT(); ringCheck(); draw(); }; }
  } else { if(beepIv){ clearInterval(beepIv); beepIv=null; } if(bar) bar.hidden=true; }
  if(curTool==='minuteur') tick();
}
function notify(t){
  try{ if(navigator.vibrate) navigator.vibrate([400,200,400,200,400]); }catch(e){}
  try{ if('Notification' in window && Notification.permission==='granted') new Notification('⏰ '+t.name+' terminé',{body:'Minuteur de '+hms(t.dur)}); }catch(e){}
}
function tick(){ timers.forEach(t=>{ const c=document.querySelector('[data-tid="'+t.id+'"] .clock'); if(c) c.textContent=hms(leftOf(t)); }); }
function start(t){ audio(); if(t.ring) t.ring=false; if(t.left<=0) t.left=t.dur; t.end=Date.now()+t.left*1000; saveT();
  try{ if('Notification' in window && Notification.permission==='default') Notification.requestPermission(); }catch(e){} }
function pause(t){ t.left=leftOf(t); t.end=null; saveT(); }
function reset(t){ t.end=null; t.left=t.dur; t.ring=false; saveT(); }
function add(name,s){ const t={id:uid(), name, dur:s, end:null, left:s, ring:false}; timers.push(t); saveT(); return t; }

function render(el){ el.innerHTML='<div id="tm-main"></div>'; draw(); }
function draw(){
  const el=$('tm-main'); if(!el) return;
  el.innerHTML='<div class="grid"><div><div class="card"><h2>⏱️ Nouveau minuteur</h2>'+
    '<div class="row"><label class="f"><span>Nom</span><input id="tm-name" placeholder="ex. Sonication standards"></label><label class="f sm" style="flex:0 0 120px"><span>Durée</span><input id="tm-dur" placeholder="5 min" ></label></div>'+
    '<div class="muted">Durée : « 90 s », « 5 min », « 1,5 h » ou « 1:30:00 ».</div>'+
    '<div class="actions"><button class="b p" id="tm-go">▶ Créer et lancer</button><button class="b" id="tm-add">+ Créer</button></div>'+
    '<h3>Préréglages (un clic = lancer)</h3><div class="chips">'+presets.map((p,i)=>'<button class="chip" data-p="'+i+'">'+esc(p.n)+' · '+hms(p.s)+'</button>').join('')+'</div>'+
    '<details><summary>Modifier les préréglages</summary><table class="edtab"><tbody>'+presets.map((p,i)=>'<tr><td><input data-pn="'+i+'" value="'+esc(p.n)+'"></td><td style="width:110px"><input data-ps="'+i+'" value="'+hms(p.s)+'"></td><td><button class="b s d" data-pdel="'+i+'">✕</button></td></tr>').join('')+'</tbody></table><button class="b s" id="tm-padd">+ Préréglage</button></details>'+
    '<div class="msg info" style="margin-top:10px">Alarme sonore + vibration. Garde l\'appli ouverte (écran allumé) : un téléphone en veille peut retarder l\'alarme. Les minuteurs continuent si tu changes d\'outil.</div></div></div>'+
    '<div class="card"><h2>Minuteurs</h2>'+(timers.length? timers.map(t=>{ const run=!!t.end;
      return '<div class="timer'+(run?' run':'')+(t.ring?' ring':'')+'" data-tid="'+t.id+'"><div class="grow" style="flex:1;min-width:0"><div class="t" style="font-weight:600">'+esc(t.name)+'</div><div class="clock">'+hms(leftOf(t))+'</div><div class="muted">durée '+hms(t.dur)+'</div></div>'+
        '<div class="flex" style="flex-direction:column;align-items:stretch">'+(run?'<button class="b" data-a="pause">⏸ Pause</button>':'<button class="b p" data-a="start">▶ '+(t.left<t.dur&&t.left>0?'Reprendre':'Lancer')+'</button>')+
        '<div class="flex"><button class="b s" data-a="reset" title="Remettre à zéro">↺</button><button class="b s" data-a="p1" title="+1 min">+1′</button><button class="b s d" data-a="del" title="Supprimer">✕</button></div></div></div>'; }).join('')
      : '<div class="empty">Aucun minuteur. Crée-en un ou clique sur un préréglage.</div>')+'</div></div>';
  const mk=launch=>{ const s=parseDur($('tm-dur').value); if(!(s>0)){ toast('Durée non reconnue'); return; } const t=add($('tm-name').value.trim()||'Minuteur '+(timers.length+1), Math.round(s)); if(launch) start(t); draw(); };
  $('tm-go').onclick=()=>mk(true); $('tm-add').onclick=()=>mk(false);
  el.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{ const p=presets[+b.dataset.p]; start(add(p.n,p.s)); draw(); });
  el.querySelectorAll('[data-pn]').forEach(i=>i.onchange=()=>{ presets[+i.dataset.pn].n=i.value; saveP(); draw(); });
  el.querySelectorAll('[data-ps]').forEach(i=>i.onchange=()=>{ const s=parseDur(i.value); if(s>0){ presets[+i.dataset.ps].s=Math.round(s); saveP(); draw(); } else toast('Durée non reconnue'); });
  el.querySelectorAll('[data-pdel]').forEach(b=>b.onclick=()=>{ presets.splice(+b.dataset.pdel,1); saveP(); draw(); });
  $('tm-padd').onclick=()=>{ presets.push({n:'Nouveau',s:60}); saveP(); draw(); el.querySelector('details').open=true; };
  el.querySelectorAll('.timer').forEach(div=>div.onclick=e=>{ const a=e.target.closest('[data-a]'); if(!a) return; const t=timers.find(x=>x.id===div.dataset.tid);
    if(a.dataset.a==='start') start(t); if(a.dataset.a==='pause') pause(t); if(a.dataset.a==='reset') reset(t);
    if(a.dataset.a==='p1'){ if(t.end) t.end+=60000; else t.left+=60; t.ring=false; saveT(); }
    if(a.dataset.a==='del'){ timers=timers.filter(x=>x!==t); saveT(); }
    ringCheck(); draw(); });
}
registerTool({id:'minuteur', name:'Minuteurs', fam:'prep', icon:'⏱️', desc:'Plusieurs minuteurs nommés', kw:'minuteur timer chrono sonication vortex alarme',
  render, onShow:()=>draw(), badge:()=>{ const n=timers.filter(t=>t.end||t.ring).length; return n? {n, cls:timers.some(t=>t.ring)?'':'warn'} : null; },
  help:'<p>Plusieurs minuteurs nommés en parallèle (sonication, vortex, évaporation…), avec préréglages modifiables. À la fin : alarme sonore répétée, vibration et bandeau en haut de l\'écran (quel que soit l\'outil ouvert) jusqu\'à « OK ».</p><p>Les minuteurs sont mémorisés : ils continuent même si l\'appli est rechargée. Sur téléphone, garde l\'écran allumé pour être sûr d\'entendre l\'alarme.</p>'});

/* ---------- Compteurs ---------- */
let counters=load('counters',[{id:uid(), name:'Échantillons', val:0, step:1, hist:[]}]);
const saveC=()=>store('counters',counters);
function bump(c,d){ c.val+=d; c.hist.unshift({ts:nowISO(), d, v:c.val}); c.hist=c.hist.slice(0,50); saveC(); try{ if(navigator.vibrate) navigator.vibrate(25); }catch(e){} }
function renderC(el){ el.innerHTML='<div id="ct-main"></div>'; drawC(); }
function drawC(){
  const el=$('ct-main'); if(!el) return;
  el.innerHTML='<div class="card"><div class="flex"><h2 style="margin:0">🔢 Compteurs</h2><button class="b p right" id="ct-add">+ Compteur</button></div></div>'+
    counters.map(c=>'<div class="card counter" data-cid="'+c.id+'"><div class="flex"><input data-k="name" value="'+esc(c.name)+'" style="font-weight:600;max-width:260px"><label class="muted flex" style="gap:4px">pas <input data-k="step" value="'+c.step+'" inputmode="numeric" style="width:60px"></label><button class="b s d right" data-a="del">✕</button></div>'+
      '<div class="flex" style="justify-content:center;gap:18px;margin:14px 0"><button class="b bigbtn" data-a="minus">−</button><div class="val">'+c.val+'</div><button class="b p bigbtn" data-a="plus">+</button></div>'+
      '<div class="flex" style="justify-content:center"><button class="b s" data-a="reset">↺ Remettre à zéro</button><button class="b s" data-a="log">📝 Noter au journal</button></div>'+
      (c.hist.length?'<details><summary>Historique ('+c.hist.length+')</summary><div class="muted">'+c.hist.slice(0,20).map(h=>frDateTime(h.ts)+' : '+(h.d>0?'+':'')+h.d+(h.reset?' (remise à zéro)':'')+' → '+h.v).join('<br>')+'</div></details>':'')+'</div>').join('');
  $('ct-add').onclick=()=>{ counters.push({id:uid(), name:'Compteur '+(counters.length+1), val:0, step:1, hist:[]}); saveC(); drawC(); };
  el.querySelectorAll('.counter').forEach(div=>{ const c=counters.find(x=>x.id===div.dataset.cid);
    div.querySelector('[data-k=name]').oninput=e=>{ c.name=e.target.value; saveC(); };
    div.querySelector('[data-k=step]').oninput=e=>{ const v=Math.round(num(e.target.value)); if(v>0){ c.step=v; saveC(); } };
    div.onclick=e=>{ const a=e.target.closest('[data-a]'); if(!a) return;
      if(a.dataset.a==='plus') bump(c,c.step); if(a.dataset.a==='minus') bump(c,-c.step);
      if(a.dataset.a==='reset'){ if(!c.val||confirm('Remettre « '+c.name+' » à zéro ?')){ c.hist.unshift({ts:nowISO(), d:-c.val, v:0, reset:true}); c.val=0; saveC(); } }
      if(a.dataset.a==='log') journalAdd('Compteur', c.name, c.name+' : '+c.val);
      if(a.dataset.a==='del'){ if(confirm('Supprimer le compteur « '+c.name+' » ?')){ trashPut('counter','Compteur : '+c.name,c); counters=counters.filter(x=>x!==c); saveC(); } }
      drawC(); };
  });
}
TRASH_RESTORE.counter=d=>{ if(!counters.some(x=>x.id===d.id)) counters.push(d); saveC(); drawC(); };
registerTool({id:'compteur', name:'Compteurs', fam:'prep', icon:'🔢', desc:'Compteurs nommés +1 / −1', kw:'compteur comptage tally', render:renderC, onShow:()=>drawC(),
  help:'<p>Compteurs nommés (+ / −, pas réglable), remise à zéro et historique des 50 dernières actions. Pratique pour compter des tubes, des aliquotes, des injections…</p>'});

/* bandeau d'alarme global + boucle */
document.addEventListener('DOMContentLoaded',()=>{});
const bar=document.createElement('div'); bar.id='timer-ring'; bar.hidden=true;
bar.style.cssText='position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:45;background:var(--bad);color:#fff;padding:10px 16px;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.3);display:flex;gap:10px;align-items:center;font-size:15px';
document.body.appendChild(bar);
setInterval(ringCheck,500);
document.addEventListener('pointerdown',()=>{ if(timers.some(t=>t.end)) audio(); },{passive:true});
})();
