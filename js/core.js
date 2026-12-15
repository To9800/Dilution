/* Noyau commun : registre des outils, corbeille, fenêtre modale, impression, petits utilitaires */
'use strict';

const FAMS=[
  {id:'calc', name:'Calculs'},
  {id:'prep', name:'Préparations'},
  {id:'labo', name:'Outils labo'},
  {id:'stock',name:'Stockage'},
  {id:'ref',  name:'Références'},
  {id:'sys',  name:'Suivi & réglages'}
];
const TOOLS=[];
/* t = {id, name, fam, icon, desc, kw, study, help, render(el), onShow(), onHide(), badge() -> {n, cls}} */
function registerTool(t){ TOOLS.push(t); return t; }
function toolById(id){ return TOOLS.find(t=>t.id===id); }

/* ---- préférences d'interface (thème, accueil…) : clé dil_ui ---- */
let ui = Object.assign({theme:'auto', home:{order:[],hidden:[],fav:[],size:{}}, alertsOff:false, lastBackup:null}, load('ui',{}));
ui.home=Object.assign({order:[],hidden:[],fav:[],size:{}}, ui.home||{});
function saveUI(){ store('ui',ui); }

/* ---- recherche globale : fournisseurs ---- */
const SEARCH=[]; /* fn(q) -> [{title, sub, icon, fam, kind, open()}] */
function addSearch(fn){ SEARCH.push(fn); }
const norm = s => String(s??'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

/* ---- alertes de l'accueil : fournisseurs ---- */
const ALERTS=[]; /* fn() -> [{cls:'bad'|'warn'|'info', html, go:'outil'}] */
function addAlerts(fn){ ALERTS.push(fn); }

/* ---- corbeille 30 jours ---- */
const TRASH_RESTORE={};
let trash = load('trash', []);
function trashPut(kind,label,data){ trash.unshift({id:uid(), kind, label, ts:new Date().toISOString(), data:JSON.parse(JSON.stringify(data))}); store('trash',trash); }
function trashPurge(){ const lim=Date.now()-30*86400000; const n=trash.length; trash=trash.filter(t=>new Date(t.ts).getTime()>=lim); if(trash.length!==n) store('trash',trash); }
function trashRestore(id){
  const t=trash.find(x=>x.id===id); if(!t) return;
  const fn=TRASH_RESTORE[t.kind]; if(!fn){ toast('Restauration impossible pour ce type'); return; }
  fn(t.data); trash=trash.filter(x=>x!==t); store('trash',trash); toast('Restauré : '+t.label);
}
TRASH_RESTORE.inventory = d=>{ if(!inventory.some(x=>x.id===d.id)) inventory.push(d); saveInv(); refreshSources(); renderInventory(); };
TRASH_RESTORE.journal = d=>{ if(!journal.some(x=>x.id===d.id)){ journal.push(d); journal.sort((a,b)=>(b.ts||'').localeCompare(a.ts||'')); } saveJournal(); renderJournal(); };
TRASH_RESTORE.journalAll = d=>{ const ids=new Set(journal.map(j=>j.id)); d.forEach(j=>{ if(!ids.has(j.id)) journal.push(j); }); journal.sort((a,b)=>(b.ts||'').localeCompare(a.ts||'')); saveJournal(); renderJournal(); };
TRASH_RESTORE.library = d=>{ if(!library.some(x=>x.name.toLowerCase()===d.name.toLowerCase())) library.push(d); saveLib(); renderLib(); };

/* ---- fenêtre modale ---- */
function modal(html, onReady){
  $('modal').innerHTML=html+'';
  $('modal-bg').hidden=false;
  $('modal').querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',closeModal));
  if(onReady) onReady($('modal'));
  const f=$('modal').querySelector('input:not([type=hidden]),select,textarea'); if(f && !('ontouchstart' in window)) setTimeout(()=>f.focus(),30);
}
function closeModal(){ $('modal-bg').hidden=true; $('modal').innerHTML=''; }

/* ---- impression d'un document libre (fond blanc garanti par la feuille de style) ---- */
function printHTML(html){ $('print-area').innerHTML=html; window.print(); }
function printDoc(title, html){
  const st=(typeof studyInfo==='function')? studyInfo() : {};
  printHTML('<h1>'+esc(title)+'</h1>'+((st.name||st.op)?'<p class="muted">Étude : '+esc(st.name||'—')+' · Opérateur : '+esc(st.op||'—')+' · '+esc(frDate(st.date))+'</p>':'')+html+
    '<p class="muted" style="margin-top:18px;font-size:9pt">Imprimé le '+new Date().toLocaleString('fr-FR')+' — Dilutions LC/MS</p>');
}
/* ---- ajout au journal depuis un nouvel outil ---- */
function journalAdd(type,title,summary){
  const st=(typeof studyInfo==='function')? studyInfo() : {};
  journal.unshift({id:uid(), ts:new Date().toISOString(), type, title, study:st.name||'', op:st.op||'', summary});
  saveJournal(); renderJournal(); toast('Ajouté au journal');
}

/* ---- divers ---- */
function clone(o){ return JSON.parse(JSON.stringify(o)); }
function nowISO(){ return new Date().toISOString(); }
function frDateTime(iso){ if(!iso) return ''; return new Date(iso).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}); }
function daysBetween(isoA, isoB){ const a=new Date(isoA+'T00:00:00'), b=new Date(isoB+'T00:00:00'); return Math.round((b-a)/86400000); }
function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function shuffleSeeded(arr, seed){ const r=mulberry32(seed); const a=[...arr]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function rowLetter(i){ let s=''; i++; while(i>0){ const m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; }
function fileSafe(s){ return String(s||'export').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^\w-]+/g,'_').replace(/^_+|_+$/g,'')||'export'; }
const PALETTE=['#1f6feb','#0f8a68','#7c4dce','#c25a10','#b3206a','#0e7490','#8a5a00','#cf222e','#57606a','#2da44e'];
/* lecture de fichier texte */
function pickFile(accept, cb){ const i=document.createElement('input'); i.type='file'; i.accept=accept; i.onchange=()=>{ const f=i.files[0]; if(!f) return; const rd=new FileReader(); rd.onload=()=>cb(String(rd.result), f.name); rd.readAsText(f,'utf-8'); }; i.click(); }
/* tableau collé depuis Excel (tabulations) ou CSV ; renvoie des lignes de cellules */
function parsePasted(text){
  text=String(text||'').replace(/^﻿/,'');
  if(text.includes('\t')) return text.split(/\r?\n/).map(l=>l.split('\t')).filter(r=>r.some(x=>x.trim()));
  return parseCSV(text);
}
