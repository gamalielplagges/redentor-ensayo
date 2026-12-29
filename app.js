{
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const V={tenor1:'1er tenor',tenor2:'2º tenor',baritono:'Barítono',bajo:'Bajo',bajo1:'Bajo 1 (arriba)',bajo2:'Bajo 2 (abajo)',solo:'Solo',todas:'Todas las voces',mezcla:'Mezcla',pista:'Pista',original:'Versión original',asaf:'Versión Asaf',soprano:'Soprano',contralto:'Contralto',tenor:'Tenor'};
const CORTA={tenor1:'Tenor 1',tenor2:'Tenor 2',baritono:'Barít.',bajo:'Bajo',bajo1:'Bajo 1',bajo2:'Bajo 2',soprano:'Sopr.',contralto:'Contr.',tenor:'Tenor'};
// voces de un canto: el cuarteto, con dos bajos si los hay, o las propias de un arreglo de coro
const voces=s=>s.voces||(s.notas.bajo1||s.pistas?.some(p=>p.v==='bajo1')?['tenor1','tenor2','baritono','bajo1','bajo2']:VOZ);
const VOZ=['tenor1','tenor2','baritono','bajo'];
const fam=v=>v.startsWith('bajo')?'bajo':v;
const IC={play:'<path d="M7 4l13 8-13 8z"/>',pause:'<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>',back:'<path d="M15 5l-7 7 7 7"/>',casa:'<path d="M4 11l8-7 8 7v9H4z"/>',nota:'<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',cal:'<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',mas:'<path d="M12 5v14M5 12h14"/>',bas:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',ed:'<path d="M4 20l4-1L19 8l-3-3L5 16z"/>',aud:'<path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4"/>',rw:'<path d="M11 6l-7 6 7 6zM20 6l-7 6 7 6z"/>',fw:'<path d="M13 6l7 6-7 6zM4 6l7 6-7 6z"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const mmss=t=>{t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ls={get(k,d){try{return JSON.parse(localStorage.getItem('rd.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('rd.'+k,JSON.stringify(v))}catch{}}};

let BASE=[], over={}, shows={}, mine=ls.get('mine',{}), db=null, uid=null, puede=true, dbListo=false;
let vista={}, tab='letra', marcando=false, q='', filtro=ls.get('filtro','todos');
const main=$('#main'), au=$('#au');

/* ---------- datos ---------- */
// Letra en texto: [Sección] y líneas; "bajo> frase" marca quién canta.
function parse(txt){
  const S=[];for(let l of String(txt||'').split('\n')){l=l.trim();if(!l)continue;
    const h=l.match(/^\[(.+)\]$/);if(h){S.push({n:h[1],l:[]});continue}
    if(!S.length)S.push({n:'Letra',l:[]});
    const m=l.match(/^((?:soprano|contralto|tenor1|tenor2|tenor|baritono|bajo1|bajo2|bajo|solo)(?:,(?:soprano|contralto|tenor1|tenor2|tenor|baritono|bajo1|bajo2|bajo|solo))*)>\s*(.*)$/);
    S.at(-1).l.push(m?{t:m[2],v:m[1].split(',')}:{t:l,v:[]})}
  return S}
function canto(id){
  const b=BASE.find(s=>s.id===id),o=over[id]||{};if(!b&&!o.titulo)return null;
  const s={id,titulo:id,anio:'Otros',tono:'',notas:{},letra:'',pistas:[],hojas:[],sync:{},general:'',...(b||{})};
  for(const k of['titulo','anio','tono','letra','general'])if(typeof o[k]==='string')s[k]=o[k];
  s.notas={...s.notas,...(o.notas||{})};s.sync={...s.sync,...(o.sync||{})};s.marks=o.marks||{};s.sec=parse(s.letra);
  s.sec.forEach((c,i)=>c.l.forEach((l,j)=>{const m=s.marks[i+'_'+j];if(m){if(m.v)l.v=m.v;l.c=m.c||'';l.d=m.d||''}}));
  s.oculto=o.oculto===true;return s}
const cantos=()=>[...new Set([...BASE.map(b=>b.id),...Object.keys(over)])].map(canto).filter(s=>s&&!s.oculto).sort((a,b)=>a.titulo.localeCompare(b.titulo,'es'));
const escribe=()=>{if(db&&puede)return true;aviso(db?'Tu acceso es solo de lectura. Pide permiso de Editor.':'No hay conexión con los datos del grupo. Revisa internet.');return false};
const cola={};
function guarda(path,cambio){ // mezcla en el documento; lo crea si no existe
  const r=db.doc(path);
  return cola[path]=(cola[path]||Promise.resolve()).catch(()=>{}).then(async()=>{
    try{const s=await r.get();if(s.exists)await r.update(cambio);else await r.set(cambio);return true}
    catch(e){if(e.code==='invalid_argument')aviso('No se pudo guardar: tu acceso es solo de lectura.');else aviso('No se pudo guardar. Revisa la conexión e intenta otra vez.');throw e}})}
const guardaCanto=(id,c)=>guarda('songs/'+id,c);
function guardaMio(id,nota){mine={...mine,[id]:nota};ls.set('mine',mine);if(db&&uid)guarda('data/users/'+uid+'/'+id,{nota}).catch(()=>{})}
let tt;function aviso(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3400)}

/* ---------- notas que suenan ---------- */
const SEM={do:0,re:2,mi:4,fa:5,sol:7,la:9,si:11};let ctx;
function suena(n){const m=norm(n).match(/^(do|re|mi|fa|sol|la|si)([#b♯♭]?)(\d)?/);if(!m)return;
  const midi=SEM[m[1]]+(/[#♯]/.test(m[2])?1:m[2]?-1:0)+12*((m[3]?+m[3]:3)+1);
  ctx=ctx||new(window.AudioContext||window.webkitAudioContext)();ctx.resume();
  const t=ctx.currentTime,f=440*2**((midi-69)/12),g=ctx.createGain();g.connect(ctx.destination);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.3,t+.03);g.gain.setValueAtTime(.3,t+1.4);g.gain.exponentialRampToValueAtTime(.001,t+2.2);
  [[1,.7],[2,.35],[3,.16],[4,.08]].forEach(([k,a])=>{const o=ctx.createOscillator(),h=ctx.createGain();o.frequency.value=f*k;h.gain.value=a;o.connect(h).connect(g);o.start(t);o.stop(t+2.3)})}

/* ---------- reproductor ---------- */
const P={id:null,pista:null,vel:1,loop:null,seq:[],i:-1,urls:new Map()};
const miVoz=()=>$('#mivoz').value;
const pistaDe=(s,v)=>s.pistas.find(p=>p.v===v);
function secuencia(s,p){const y=s.sync[p.g||'voces']||[];return y.map(a=>({t:a[0]+(s.sync===undefined?0:(p.off||0)),i:a[1],j:a[2]})).filter(x=>s.sec[x.i]?.l[x.j])}
// al cambiar a una pista con otros tiempos, sigue en la misma línea
function misma(s,p){const x=P.seq[P.i],n=P.seq.slice(0,P.i+1).filter(y=>y.i===x.i&&y.j===x.j).length,L=secuencia(s,p).filter(y=>y.i===x.i&&y.j===x.j);return(L[n-1]||L.at(-1))?.t||0}
async function pone(s,p,toca){
  const mismo=P.id===s.id,antes=P.pista,t=mismo&&antes&&(antes.g||'voces')===(p.g||'voces')?au.currentTime-(antes.off||0)+(p.off||0):mismo&&antes&&P.i>=0?misma(s,p):0,seguia=toca??(mismo&&!au.paused);
  if(!mismo){P.loop=null}
  if(P.loop&&antes!==p)P.loop=null;P.id=s.id;P.pista=p;P.seq=secuencia(s,p);P.i=-1;P.carga=0;ls.set('pista.'+s.id,p.v);pintaPlayer();
  let u=P.urls.get(p.f);
  if(!u){au.pause();try{const r=await fetch(GRUPO.ruta(p.f));if(!r.ok)throw 0;const tot=p.b||0,rd=r.body.getReader(),ch=[];let n=0;
      for(;;){const{done,value}=await rd.read();if(done)break;ch.push(value);n+=value.length;if(P.pista===p&&tot){P.carga=Math.min(99,Math.round(n/tot*100));const c=$('#carga');if(c)c.textContent=P.carga+'%'}}
      u=URL.createObjectURL(new Blob([await GRUPO.saca(p.f,await new Blob(ch).arrayBuffer())],{type:'audio/mpeg'}));P.urls.set(p.f,u);
      if(P.urls.size>8){const[k,o]=P.urls.entries().next().value;URL.revokeObjectURL(o);P.urls.delete(k)}
    }catch{if(P.pista===p){P.carga=null;pintaPlayer();aviso('No se pudo cargar el audio. Revisa la conexión.')}return}}
  if(P.pista!==p)return;
  P.carga=null;au.src=u;au.onloadedmetadata=()=>{au.currentTime=Math.max(0,Math.min(t,au.duration-1));au.playbackRate=P.vel;au.preservesPitch=true;au.webkitPreservesPitch=true};
  pintaPlayer();if(seguia)au.play().catch(()=>pintaPlayer());if(tab==='karaoke')pintaTab()}
function abrePlayer(s){
  if(P.id===s.id){P.seq=secuencia(s,P.pista=pistaDe(s,P.pista.v)||P.pista);pintaPlayer();return}
  if(!s.pistas.length){if(!P.id||au.paused){au.pause();P.id=null;pintaPlayer()}return}
  if(P.id&&!au.paused)au.pause();
  const mv=miVoz(),g=ls.get('pista.'+s.id),p=pistaDe(s,g)||(mv&&s.pistas.find(p=>fam(p.v)===mv))||pistaDe(s,'todas')||pistaDe(s,'mezcla')||s.pistas[0];
  au.removeAttribute('src');au.load();P.id=s.id;P.pista=p;P.loop=null;P.seq=secuencia(s,p);P.i=-1;P.carga=null;pintaPlayer()}
function orden(s){const mv=miVoz(),pos=p=>{const sin=p.v.startsWith('sin-'),b=fam(p.v.replace('sin-',''));
  if(mv&&b===mv)return sin?1:0;return{todas:2,mezcla:3}[p.v]??(sin?20+voces(s).indexOf(p.v.slice(4)):voces(s).includes(p.v)?5+voces(s).indexOf(p.v):12)};return[...s.pistas].sort((a,b)=>pos(a)-pos(b))}
const nomPista=v=>v.startsWith('sin-')?'Sin '+V[v.slice(4)].toLowerCase():V[v]||v;
function pintaPlayer(){
  const el=$('#player'),s=P.id&&canto(P.id),en=vista.v==='canto';
  el.hidden=!s||!P.pista||(en&&vista.id!==P.id)||(!en&&au.paused);document.body.classList.toggle('conaudio',!el.hidden);if(el.hidden)return;
  const mv=miVoz();
  el.innerHTML=`${en?`<div class="pist" role="group" aria-label="Qué escuchar">${orden(s).map(p=>`<button data-a="pista" data-v="${esc(p.v)}" class="${p.v===P.pista.v?'on':''}" aria-pressed="${p.v===P.pista.v}">${esc(nomPista(p.v))}</button>`).join('')}</div>`:`<a href="#canto-${esc(s.id)}" class="sm">${esc(s.titulo)}: ${esc(nomPista(P.pista.v))}</a>`}
  <div class="ctl"><button data-a="salta" data-n="-5" aria-label="Retroceder 5 segundos">${ic('rw')}</button>
  <button class="play" data-a="play" aria-label="${au.paused?'Reproducir':'Pausar'}">${P.carga!=null?`<span id="carga" class="sm">${P.carga}%</span>`:ic(au.paused?'play':'pause')}</button>
  <button data-a="salta" data-n="5" aria-label="Avanzar 5 segundos">${ic('fw')}</button><span class="grow"></span>
  <button class="w ${P.loop?'on':''}" data-a="loop" ${P.seq.length?'':'disabled'} aria-pressed="${!!P.loop}">${P.loop?'Repitiendo':'Repetir parte'}</button>
  <button class="w ${P.vel!==1?'on':''}" data-a="vel" aria-label="Velocidad">${String(P.vel).replace('.',',')}×</button></div>
  <div class="seek"><span id="t0">${mmss(au.currentTime)}</span><input type="range" id="pos" aria-label="Posición" min="0" max="${au.duration||P.pista.d||1}" step="0.1" value="${au.currentTime||0}"><span>${mmss(au.duration||P.pista.d)}</span></div>`}
async function alterna(){const s=canto(P.id);if(!au.src){await pone(s,P.pista,true);return}au.paused?au.play().catch(()=>{}):au.pause()}
async function irA(t,toca){if(!au.src){await pone(canto(P.id),P.pista,false);await new Promise(r=>au.readyState?r():au.addEventListener('loadedmetadata',r,{once:true}))}au.currentTime=Math.max(0,t);if(toca)au.play().catch(()=>{});tic()}
au.onplay=au.onpause=au.onended=()=>pintaPlayer();
au.ontimeupdate=tic;let raf;
function tic(){
  const t=au.currentTime,p=$('#pos');if(p&&document.activeElement!==p)p.value=t;const c=$('#t0');if(c)c.textContent=mmss(t);
  if(P.loop&&(t>=P.loop[1]||t<P.loop[0]-1.5)&&!au.paused)au.currentTime=P.loop[0];
  let i=-1;for(let k=0;k<P.seq.length;k++)if(P.seq[k].t<=t+.15)i=k;else break;
  if(i!==P.i){P.i=i;marca()}}
function marca(){
  if(vista.v!=='canto'||vista.id!==P.id)return;const x=P.seq[P.i];
  $$('.lin.act').forEach(e=>e.classList.remove('act'));
  if(x&&tab==='letra')$(`.lin[data-k="${x.i}_${x.j}"]`)?.classList.add('act');
  const k=$('#kar');if(k){$$('.act,.prox1',k).forEach(e=>e.classList.remove('act','prox1'));const b=$(`[data-n="${P.i}"]`,k)||$('[data-n="0"]',k);
    if(P.i>=0)b?.classList.add('act');$(`[data-n="${P.i+1}"]`,k)?.classList.add('prox1');
    if(b)k.scrollTo({top:b.offsetTop-k.clientHeight/2+b.offsetHeight/2,behavior:'smooth'})}}
setInterval(()=>{if(!au.paused)tic()},120);
function parteActual(){let i=Math.max(0,P.i),a=i,b=i;const S=P.seq,sec=S[i].i;
  while(a>0&&S[a-1].i===sec&&S[a-1].j<S[a].j)a--;while(b<S.length-1&&S[b+1].i===sec&&S[b+1].j>S[b].j)b++;
  return[Math.max(0,S[a].t-.6),S[b+1]?S[b+1].t-.1:(au.duration||P.pista.d)]}

/* ---------- vistas ---------- */
const hoy=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fch=f=>{if(!/^\d{4}-\d\d-\d\d$/.test(f||''))return null;const[a,m,d]=f.split('-').map(Number);return new Date(a,m-1,d)};
const fecha=(f,o={weekday:'long',day:'numeric',month:'long'})=>{const d=fch(f);return d?d.toLocaleDateString('es-CL',o):'Sin fecha'};
const pres=()=>Object.entries(shows).map(([id,s])=>({id,items:[],...s}));
const futuras=()=>pres().filter(p=>p.fecha>=hoy()).sort((a,b)=>a.fecha+(a.hora||'')<b.fecha+(b.hora||'')?-1:1);
const falta=f=>{const n=Math.round((fch(f)-fch(hoy()))/864e5);return n===0?'Hoy':n===1?'Mañana':`En ${n} días`};
const mayus=t=>t[0].toUpperCase()+t.slice(1);
function ruta(){const h=location.hash.slice(1);
  vista=h.startsWith('canto-')?{v:'canto',id:h.slice(6)}:h.startsWith('pres-')?{v:'pres',id:h.slice(5)}:h==='presentaciones'||h==='eventos'?{v:'press'}:h==='cantos'?{v:'cantos'}:{v:'inicio'};
  marcando=false;SY=null;if(vista.v==='canto'){const s=canto(vista.id);tab='letra';if(s){abrePlayer(s);ls.set('recientes',[s.id,...ls.get('recientes',[]).filter(x=>x!==s.id)].slice(0,8))}}pinta();scrollTo(0,0)}
function pinta(){
  document.body.dataset.v=vista.v;main.classList.remove('kar');$$('#nav a').forEach((a,i)=>a.classList.toggle('on',i===({inicio:0,cantos:1,canto:1}[vista.v]??2)));
  ({inicio:vInicio,cantos:vCantos,canto:vCanto,press:vPress,pres:vPres})[vista.v]();pintaPlayer()}
const filaCanto=s=>`<li><a class="fila" href="#canto-${esc(s.id)}"><span class="tono ${s.tono?'':'no'}">${esc((s.tono||'–').split(/[ ,]/)[0])}</span><span class="grow"><b>${esc(s.titulo)}</b><span class="mu sm">${esc([s.anio==='Otros'?'':'Repertorio '+s.anio,s.sec.length?'':'falta la letra',s.drive&&!s.pistas.length?'audio en Drive':''].filter(Boolean).join(', '))||'Solo letra'}</span></span>${s.pistas.length?ic('aud'):''}</a></li>`;
function vInicio(){vuelta=null;
  const p=futuras()[0],T=cantos(),rec=ls.get('recientes',[]).map(canto).filter(Boolean),ev=p?p.items.map(x=>canto(x.s)).filter(Boolean):[];
  const L=ev.length?ev:rec.length?rec.slice(0,6):T.filter(s=>s.pistas.length&&s.anio==='2026').slice(0,6);
  const u=rec.find(s=>s.pistas.length)||T.find(s=>s.pistas.length);
  main.innerHTML=`<div class="foto" role="img" aria-label="Los cuatro integrantes del Grupo Redentor"></div><div class="inicio">
  <section class="v panel">${p?`<p>${esc(falta(p.fecha))}</p><h1>${esc(p.nombre)}</h1><p class="mu">${esc([mayus(fecha(p.fecha)),p.hora,p.lugar].filter(Boolean).join(', '))}</p><div class="barra"><a class="btn pri" href="#pres-${esc(p.id)}">Ver evento</a><button data-a="npres">Crear otro</button></div>`:`<h1>Sin eventos próximos</h1><p class="mu">Crea uno y arma el orden de los cantos.</p><div class="barra"><button class="pri" data-a="npres">${ic('mas')}Crear evento</button></div>`}</section>
  ${u?`<button class="v sigue" data-a="sigue" data-id="${esc(u.id)}"><span class="redondo">${ic('play')}</span><span class="grow"><span class="mu sm">${rec.length?'Sigue ensayando':'Empieza a ensayar'}</span><b>${esc(u.titulo)}</b></span></button>`:''}
  <div class="tit"><h2 class="grow">${ev.length?'Cantos del evento':rec.length?'Últimos que abriste':'Para ensayar'}</h2><a class="btn" href="#cantos">Ver todos</a></div>
  <ul class="v lista">${L.map(filaCanto).join('')}</ul>${GRUPO.pie()}</div>`}
function vCantos(){vuelta=null;
  main.innerHTML=`<div class="top"><h1 class="grow">Cantos</h1><button data-a="nuevo">${ic('mas')}Agregar</button></div>
  <input type="search" id="buscar" placeholder="Buscar por título o por letra" aria-label="Buscar canto" value="${esc(q)}">
  <div class="filtros">${[['todos','Todos'],['audio','Con audio'],['2027','2027'],['2026','2026'],['2025','2025'],['Otros','Otros']].map(([k,n])=>`<button class="chip ${filtro===k?'on':''}" data-a="filtro" data-v="${k}" aria-pressed="${filtro===k}">${n}</button>`).join('')}</div>
  <ul class="v lista" id="lista"></ul>`;lista()}
function lista(){const n=norm(q.trim()),L=cantos().filter(s=>(filtro==='todos'||(filtro==='audio'?s.pistas.length:s.anio===filtro))&&(!n||norm(s.titulo+' '+s.letra).includes(n)));
  $('#lista').innerHTML=L.map(filaCanto).join('')||'<li class="vacio"><p>Ningún canto coincide con la búsqueda.</p></li>'}
function vCanto(){
  const s=canto(vista.id);if(!s){main.innerHTML=`<div class="vacio"><p>${dbListo?'Este canto no existe.':'Cargando…'}</p><a class="btn" href="#cantos">Ver los cantos</a></div>`;return}
  const ks=voces(s);
  main.innerHTML=`<button class="txt back" data-a="volver">${ic('back')}${vuelta&&shows[vuelta]?esc(shows[vuelta].nombre):'Cantos'}</button>
  <div class="cab"><h1 class="grow">${esc(s.titulo)}</h1><button data-a="editar" aria-label="Editar canto">${ic('ed')}</button></div>
  <div class="datos"><button class="nota k" data-a="suena" data-n="${esc(s.tono)}"><small>Tono</small><b>${esc(s.tono||'–')}</b></button>
  ${ks.map(v=>`<button class="nota v-${fam(v)}" data-a="suena" data-n="${esc(s.notas[v]||'')}"><small>${esc(CORTA[v])}</small><b>${esc(s.notas[v]||'–')}</b></button>`).join('')}</div>
  ${s.est&&!over[s.id]?.tono?`<p class="mu sm" style="margin-top:8px">${esc(s.est)}</p>`:''}
  ${s.general?`<p class="aviso">${esc(s.general)}</p>`:''}
  <div class="v tabs" role="tablist">${[['letra','Letra'],...(s.pistas.length?[['karaoke','Karaoke']]:[]),...(s.hojas.length?[['hoja','Partitura']]:[])].map(([k,n])=>`<button role="tab" data-a="tab" data-v="${k}" class="${tab===k?'on':''}" aria-selected="${tab===k}">${n}</button>`).join('')}</div>
  <div id="tab"></div>`;pintaTab()}
const quien=v=>v.map(x=>`<span class="q v-${fam(x)}">${esc(V[x]||x)}</span>`).join('');
const linea=(l,k,b)=>`<${b?'button':'div'} class="lin" data-k="${k}" ${b?'data-a="linea"':''}>${quien(l.v)}<span class="${l.v[0]?'v-'+fam(l.v[0]):''}">${esc(l.t)}</span>${l.d||l.c?`<em>${esc([l.d,l.c].filter(Boolean).join('. '))}</em>`:''}</${b?'button':'div'}>`;
function pintaTab(){
  const el=$('#tab'),s=canto(vista.id);if(!el||!s)return;
  el.classList.toggle('marcando',marcando);main.classList.toggle('kar',tab==='karaoke'&&!SY);
  if(SY)return pintaSync(el,s);
  if(tab==='karaoke')return pintaKar(el,s);
  if(tab==='hoja'){el.innerHTML=`<div class="hojas">${s.hojas.map((h,i)=>`<img data-hoja="${esc(h)}" alt="Partitura de ${esc(s.titulo)}, página ${i+1}" loading="lazy">`).join('')}</div>`;GRUPO.hojas(el);return}
  el.style.setProperty('--fs',ls.get('fs',20)+'px');
  el.innerHTML=`<div class="barra"><button data-a="marcar" class="${marcando?'pri':''}" ${s.sec.length?'':'disabled'}>${marcando?'Listo':'Marcar solos y notas'}</button><span class="grow"></span><button data-a="fs" data-n="-2" aria-label="Letra más chica">A−</button><button data-a="fs" data-n="2" aria-label="Letra más grande">A+</button></div>
  ${marcando?'<p class="aviso">Toca una línea para indicar quién la canta o dejar una nota para el grupo.</p>':''}
  ${s.revisar?`<p class="aviso">${esc(s.revisar)}</p>`:''}
  ${s.sec.length?`<div class="v letra">${s.sec.map((c,i)=>`<section class="sec"><header>${esc(c.n)}</header>${c.l.map((l,j)=>linea(l,i+'_'+j,true)).join('')}</section>`).join('')}</div>`:`<div class="vacio"><p>Este canto todavía no tiene letra.</p><button data-a="editar">Escribir la letra</button></div>`}
  ${s.drive?`<div class="barra"><a class="btn" href="${esc(s.drive)}">Abrir la carpeta en Drive</a></div>`:''}
  <label class="priv"><span class="mu sm">Mis notas (solo las ves tú)</span><textarea id="mia" placeholder="Respiraciones, entradas, lo que te cuesta…">${esc(mine[s.id]||'')}</textarea></label>`;P.i=-1;if(P.id===s.id)tic()}
function pintaKar(el,s){
  if(!P.seq.length){el.innerHTML=`<div class="vacio"><p>${s.sec.length?'Esta pista aún no está sincronizada con la letra.':'Primero agrega la letra de este canto.'}</p>${s.sec.length?'<button class="pri" data-a="sync">Sincronizar</button>':''}</div>`;return}
  let u=-1,uj=99;
  el.innerHTML=`<div id="kar" class="v">${P.seq.map((x,n)=>{const l=s.sec[x.i].l[x.j],h=x.i!==u||x.j<=uj?`<h3>${esc(s.sec[x.i].n.replace(/ \(.*/,''))}</h3>`:'';u=x.i;uj=x.j;return`${h}<button data-a="kar" data-n="${n}" class="${l.v[0]?'v-'+fam(l.v[0]):''}">${l.v.length?`<small>${esc(l.v.map(v=>V[v]).join(' y '))}</small>`:''}${esc(l.t)}</button>`}).join('')}</div><div class="barra" style="justify-content:center"><button class="txt" data-a="sync">Corregir la sincronización</button></div>`;
  P.i=-2;if(au.src)tic();else{P.i=-1;marca()}}

/* ---------- sincronizar a mano ---------- */
let SY=null;
function pintaSync(el,s){const x=SY.sig&&s.sec[SY.sig[0]].l[SY.sig[1]];
  el.innerHTML=`<p class="aviso">Dale play y toca Marcar justo cuando empieza cada línea. Si se repite el coro, elige la parte antes de marcar.</p>
  <h2 style="margin:20px 0 14px;text-align:center;font-size:30px">${x?esc(x.t):'Fin de la letra'}</h2>
  <div class="barra"><button class="pri grow" data-a="symarca" style="min-height:72px;font-size:20px" ${x?'':'disabled'}>Marcar</button><button data-a="sydes" ${SY.m.length?'':'disabled'}>Deshacer</button></div>
  <div class="barra"><span class="mu sm">Sigue:</span>${s.sec.map((c,i)=>`<button class="chip ${SY.sig&&SY.sig[0]===i?'on':''}" data-a="sysec" data-n="${i}">${esc(c.n.replace(/ \(.*/,''))}</button>`).join('')}</div>
  <p class="mu sm" style="margin-top:14px">${SY.m.length} líneas marcadas${SY.m.length?', la última en '+mmss(SY.m.at(-1)[0]):''}.</p>
  <div class="barra"><button data-a="syno">Cancelar</button><span class="grow"></span><button class="pri" data-a="sysi" ${SY.m.length?'':'disabled'}>Guardar para todos</button></div>`}
const sigue=(s,i,j)=>s.sec[i].l[j+1]?[i,j+1]:s.sec[i+1]?.l.length?[i+1,0]:null;

/* ---------- presentaciones ---------- */
let vuelta=null;
const dur=p=>p.items.reduce((a,x)=>{const s=canto(x.s);return a+(s?.pistas[0]?.d||0)},0);
function vPress(){vuelta=null;
  const F=futuras(),A=pres().filter(p=>p.fecha<hoy()).sort((a,b)=>a.fecha<b.fecha?1:-1);
  const f=p=>{const d=fch(p.fecha);return`<li class="ev"><a href="#pres-${esc(p.id)}"><span class="fecha">${d?`<strong>${d.getDate()}</strong>${esc(d.toLocaleDateString('es-CL',{month:'short'}))}`:'Sin fecha'}</span><span class="grow"><b>${esc(p.nombre)}</b><span class="mu sm">${esc([p.hora,p.lugar,p.items.length+(p.items.length===1?' canto':' cantos')].filter(Boolean).join(', '))}</span></span></a><div class="barra"><button data-a="epres" data-id="${esc(p.id)}">${ic('ed')}Editar</button><button class="mal" data-a="borrap" data-id="${esc(p.id)}">${ic('bas')}Eliminar</button></div></li>`};
  main.innerHTML=`<div class="top"><h1 class="grow">Eventos</h1><button class="pri" data-a="npres">${ic('mas')}Crear evento</button></div>
  ${!db?`<div class="vacio"><p>${dbListo?'No hay conexión. Los eventos aparecen cuando vuelva internet.':'Cargando…'}</p></div>`:`${F.length?`<ul class="v lista">${F.map(f).join('')}</ul>`:'<div class="v vacio"><p>No hay eventos próximos.</p></div>'}${A.length?`<h2 style="margin-top:32px">Anteriores</h2><ul class="v lista ant" style="margin-top:12px">${A.map(f).join('')}</ul>`:''}`}`}
function vPres(){
  const p=pres().find(p=>p.id===vista.id);if(!p){main.innerHTML=`<div class="vacio"><p>${dbListo?'Este evento no está disponible.':'Cargando…'}</p><a class="btn" href="#presentaciones">Ver eventos</a></div>`;return}
  vuelta=p.id;const d=dur(p);
  main.innerHTML=`<button class="txt back" data-a="ir" data-v="eventos">${ic('back')}Eventos</button>
  <div class="cab"><h1 class="grow">${esc(p.nombre)}</h1></div>
  <p class="mu" style="margin-top:6px">${esc([p.fecha?fecha(p.fecha,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):'Sin fecha',p.hora,p.lugar].filter(Boolean).join(', '))}</p>
  ${p.notas?`<p class="aviso" style="white-space:pre-line">${esc(p.notas)}</p>`:''}
  <div class="barra"><button class="pri" data-a="escena" data-n="0" ${p.items.length?'':'disabled'}>Modo escenario</button><button data-a="agrega">${ic('mas')}Agregar cantos</button><button data-a="epres" data-id="${esc(p.id)}">${ic('ed')}Editar</button><button class="mal" data-a="borrap" data-id="${esc(p.id)}">${ic('bas')}Eliminar</button></div>
  ${p.items.length?`<ol class="v orden">${p.items.map((x,i)=>{const s=canto(x.s);return`<li data-n="${i}"><button class="asa" aria-label="Arrastrar para ordenar"></button><a href="#canto-${esc(x.s)}"><b>${esc(s?.titulo||x.s)}</b><small>${esc([x.tono||s?.tono,x.nota].filter(Boolean).join('. '))}</small></a><button class="ic" data-a="sube" data-n="${i}" aria-label="Subir" ${i?'':'disabled'}>${ic('up')}</button><button class="ic" data-a="baja" data-n="${i}" aria-label="Bajar" ${i<p.items.length-1?'':'disabled'}>${ic('down')}</button><button class="ic" data-a="item" data-n="${i}" aria-label="Nota o quitar">${ic('ed')}</button></li>`}).join('')}</ol>`:''}
  ${p.items.length?`<p class="mu sm" style="margin-top:14px">${p.items.length} ${p.items.length===1?'canto':'cantos'}${d?`, cerca de ${Math.round(d/60)} minutos según los audios`:''}.</p>`:'<div class="v vacio" style="margin-top:16px"><p>Todavía no hay cantos en este evento.</p></div>'}`}
function guardaItems(id,items){shows={...shows,[id]:{...shows[id],items}};pinta();guarda('shows/'+id,{items}).catch(()=>{})}
function mueve(id,a,b){if(!escribe())return;const L=[...shows[id].items];L.splice(b,0,L.splice(a,1)[0]);guardaItems(id,L)}
main.addEventListener('pointerdown',e=>{const h=e.target.closest('.asa');if(!h||!e.isPrimary)return;e.preventDefault();
  const li=h.closest('li'),ol=li.parentNode,de=+li.dataset.n,id=vista.id;let y=e.clientY;li.classList.add('drag');h.setPointerCapture(e.pointerId);
  const mv=e=>{li.style.transform=`translateY(${e.clientY-y}px)`;const r=li.getBoundingClientRect(),m=r.top+r.height/2,pr=li.previousElementSibling,nx=li.nextElementSibling;
    const sw=(ref,dir)=>{const a=li.offsetTop;dir<0?ol.insertBefore(li,ref):ol.insertBefore(ref,li);y+=li.offsetTop-a;li.style.transform=`translateY(${e.clientY-y}px)`};
    if(pr){const q=pr.getBoundingClientRect();if(m<q.top+q.height/2)return sw(pr,-1)}if(nx){const q=nx.getBoundingClientRect();if(m>q.top+q.height/2)sw(nx,1)}};
  const fin=()=>{h.removeEventListener('pointermove',mv);li.classList.remove('drag');li.style.transform='';const a=[...ol.children].indexOf(li);if(a!==de){if(escribe())mueve(id,de,a);else pinta()}};
  h.addEventListener('pointermove',mv);h.addEventListener('pointerup',fin,{once:true});h.addEventListener('pointercancel',fin,{once:true})});

/* ---------- escenario ---------- */
let E0=null,wl;
function escena(){const st=$('#stage');if(!E0){st.hidden=true;document.body.style.overflow='';wl?.release?.().catch(()=>{});wl=null;return}
  const p=shows[E0.id],x=p.items[E0.n],s=canto(x.s)||{titulo:x.s,sec:[],notas:{}},sg=p.items[E0.n+1];
  st.hidden=false;document.body.style.overflow='hidden';st.style.setProperty('--z',ls.get('z',1));
  st.innerHTML=`<div class="bar"><button data-a="cierra" aria-label="Salir">${ic('x')}</button><span class="grow mu">${E0.n+1} de ${p.items.length}</span><button data-a="z" data-n="-0.1" aria-label="Letra más chica">A−</button><button data-a="z" data-n="0.1" aria-label="Letra más grande">A+</button></div>
  <h1>${esc(s.titulo)}</h1>${x.nota?`<p class="aviso">${esc(x.nota)}</p>`:''}
  <div class="datos"><button class="nota k" data-a="suena" data-n="${esc(x.tono||s.tono)}"><small>Tono</small><b>${esc(x.tono||s.tono||'–')}</b></button>${(s.id?voces(s):[]).filter(v=>s.notas[v]).map(v=>`<button class="nota v-${fam(v)}" data-a="suena" data-n="${esc(s.notas[v])}"><small>${esc(CORTA[v])}</small><b>${esc(s.notas[v])}</b></button>`).join('')}</div>
  ${s.sec.map((c,i)=>`<section class="sec"><header>${esc(c.n)}</header>${c.l.map((l,j)=>linea(l,i+'_'+j)).join('')}</section>`).join('')||'<p class="vacio">Sin letra.</p>'}
  <div class="pie"><button data-a="eprev" ${E0.n?'':'disabled'}>Anterior</button><button class="pri" data-a="enext" ${sg?'':'disabled'}>${sg?'Sigue: '+esc(canto(sg.s)?.titulo||sg.s):'Último canto'}</button></div>`;st.scrollTop=0;
  if(!wl)try{navigator.wakeLock?.request('screen').then(w=>wl=w).catch(()=>{})}catch{}}

/* ---------- hojas ---------- */
const sh=$('#sheet'),fo=$('#form');let H=null;
const campo=(id,n,v='',x='')=>`<label>${n}<input id="${id}" value="${esc(v)}" ${x}></label>`;
const acc=(b,x='')=>`<div class="acc">${x}<button type="button" data-a="no">Cancelar</button><button type="submit" class="pri">${b}</button></div>`;
$('#nav').innerHTML=[['inicio','casa','Inicio'],['cantos','nota','Cantos'],['eventos','cal','Eventos']].map(([h,i,n])=>`<a href="#${h}">${ic(i)}${n}</a>`).join('');
const HOJAS={
  linea:{h:({id,k})=>{const s=canto(id),[i,j]=k.split('_'),l=s.sec[i].l[j];return`<h2>${esc(l.t)}</h2><div><p class="mu sm" style="margin-bottom:8px">¿Quién la canta? Sin marcar es todo el grupo.</p><div class="vs">${[...voces(s),'solo'].map(v=>`<label><input type="checkbox" id="q-${v}" ${l.v.includes(v)?'checked':''}>${V[v]}</label>`).join('')}</div></div>${campo('ldin','Intensidad',l.d,'list="dins" placeholder="Suave, fuerte, crescendo…"')}<datalist id="dins"><option>Suave<option>Fuerte<option>Crescendo<option>Muy ligado<option>Sin música</datalist>${campo('lcom','Nota para el grupo',l.c,'placeholder="Ej.: 1er tenor sube, 2º hace la melodía"')}${acc('Guardar')}`},
    ok({id,k}){const m={v:[...voces(canto(id)),'solo'].filter(v=>$('#q-'+v)?.checked),d:$('#ldin').value.trim(),c:$('#lcom').value.trim()};over={...over,[id]:{...over[id],marks:{...over[id]?.marks,[k]:m}}};pintaTab();return guardaCanto(id,{marks:{[k]:m}})}},
  canto:{h:({id})=>{const s=id?canto(id):{notas:{},anio:String(new Date().getFullYear())},vs=voces(s),al=[...new Set(['2025','2026','2027','Otros',s.anio])].sort();
    return`<h2>${id?'Editar canto':'Agregar canto'}</h2>${campo('ctit','Título',s.titulo,'required')}<div class="dos">${campo('cton','Tono',s.tono,'placeholder="Ej.: Fa, Mib, Lam"')}<label>Repertorio<select id="can">${al.map(a=>`<option ${a===s.anio?'selected':''}>${esc(a)}</option>`).join('')}</select></label></div><p class="mu sm">Nota inicial de cada voz (Do3, Mib3, Fa#4…)</p><div class="dos">${vs.map(v=>campo('cn-'+v,V[v],s.notas[v])).join('')}</div>${campo('cgen','Indicación general',s.general)}<label>Letra<textarea id="clet" style="min-height:240px" placeholder="[Estrofa 1]&#10;Primera línea&#10;bajo> Línea que canta el bajo">${esc(s.letra)}</textarea></label><p class="mu sm">Pon cada parte entre corchetes, como [Coro]. Para un solo, empieza la línea con tenor1&gt;, tenor2&gt;, baritono&gt; o bajo&gt;.</p>${acc('Guardar',id&&!BASE.some(b=>b.id===id)?'<button type="button" class="txt" data-a="borrac">Eliminar</button>':'')}`},
    async ok({id}){const s=id&&canto(id),c={titulo:$('#ctit').value.trim(),tono:$('#cton').value.trim(),anio:$('#can').value,general:$('#cgen').value.trim(),notas:{},letra:$('#clet').value};if(!c.titulo)return;
      $$('[id^=cn-]').forEach(e=>c.notas[e.id.slice(3)]=e.value.trim());
      if(!id)id=norm(c.titulo).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)+'-'+Date.now().toString(36);
      else if(c.letra!==s.letra){// las marcas siguen a su línea aunque cambie de lugar
        const a=parse(s.letra),n=parse(c.letra),lib={};a.forEach((x,i)=>x.l.forEach((l,j)=>{const m=s.marks[i+'_'+j];if(m)(lib[norm(l.t)]??=[]).push(m)}));c.marks={};for(const k in s.marks)c.marks[k]=null;
        n.forEach((x,i)=>x.l.forEach((l,j)=>{const m=lib[norm(l.t)]?.shift();if(m)c.marks[i+'_'+j]=m}));
        const donde={};n.forEach((x,i)=>x.l.forEach((l,j)=>(donde[norm(l.t)]??=[]).push([i,j])));c.sync={};
        for(const g in s.sync)c.sync[g]=(s.sync[g]||[]).map(([t,i,j])=>{const L=a[i]?.l[j]&&donde[norm(a[i].l[j].t)];if(!L){return n[i]?.l[j]?[t,i,j]:null}const b=L.find(x=>x[0]===i)||L[0];return[t,...b]}).filter(Boolean)}
      if(c.sync)for(const g in c.sync)c.sync[g]=c.sync[g].map(x=>x);
      over={...over,[id]:{...over[id],...c,sync:{...over[id]?.sync,...plano(c.sync)}}};await guardaCanto(id,{...c,...(c.sync?{sync:env(c.sync)}:{})});if(vista.id===id){const z=canto(id);if(P.id===id)P.seq=secuencia(z,P.pista);pinta()}else location.hash='canto-'+id}},
  pres:{h:({id})=>{const p=id?shows[id]:{};return`<h2>${id?'Editar evento':'Crear evento'}</h2>${campo('pnom','Nombre',p.nombre,'required placeholder="Ej.: Aniversario Iglesia de Coronel"')}<div class="dos">${campo('pfec','Fecha',p.fecha,'type="date" required')}${campo('phor','Hora',p.hora,'type="time"')}</div>${campo('plug','Lugar',p.lugar)}<label>Notas para el grupo<textarea id="pnot" placeholder="Tenida, hora de prueba de sonido, quién presenta…">${esc(p.notas)}</textarea></label>${acc('Guardar')}`},
    async ok({id}){const c={nombre:$('#pnom').value.trim(),fecha:$('#pfec').value,hora:$('#phor').value,lugar:$('#plug').value.trim(),notas:$('#pnot').value.trim()};if(!c.nombre)return;const n=!id;if(n){id=db.collection('shows').doc().id;c.items=[]}shows={...shows,[id]:{...shows[id],...c}};await guarda('shows/'+id,c);n?location.hash='pres-'+id:pinta()}},
  agrega:{h:({id})=>`<h2>Agregar cantos</h2><div class="pick">${cantos().map(s=>`<label><input type="checkbox" id="ag-${esc(s.id)}" value="${esc(s.id)}">${esc(s.titulo)}<span class="grow"></span><span class="mu">${esc(s.tono)}</span></label>`).join('')}</div>${acc('Agregar')}`,
    ok({id}){const n=$$('.pick input:checked').map(e=>({s:e.value}));if(n.length)guardaItems(id,[...shows[id].items,...n])}},
  item:{h:({id,n})=>{const x=shows[id].items[n];return`<h2>${esc(canto(x.s)?.titulo||x.s)}</h2>${campo('iton','Tono para este evento',x.tono,'placeholder="Déjalo vacío para usar el de siempre"')}${campo('inot','Nota',x.nota,'placeholder="Ej.: con pista, solo primera estrofa"')}${acc('Guardar','<button type="button" class="txt" data-a="quita">Quitar canto</button>')}`},
    ok({id,n}){guardaItems(id,shows[id].items.map((x,i)=>i===+n?{s:x.s,tono:$('#iton').value.trim(),nota:$('#inot').value.trim()}:x))}},
  borrar:{h:({que})=>`<h2>¿Eliminar ${esc(que)}?</h2><p class="mu">Se elimina para todo el grupo y no se puede recuperar.</p>${acc('Eliminar')}`,
    async ok({path,a}){try{await db.doc(path).delete()}catch(e){aviso('No se pudo eliminar. Revisa la conexión e intenta otra vez.');throw e}if(path.startsWith('shows/')){shows={...shows};delete shows[path.slice(6)]}if(location.hash==='#'+a)pinta();else location.hash=a}}};
function abre(n,a={},vals){if(!escribe())return;H={n,a};fo.innerHTML=HOJAS[n].h(a);if(vals)for(const k in vals){const e=document.getElementById(k);if(e)e.type==='checkbox'?e.checked=vals[k]:e.value=vals[k]}if(!sh.open)sh.showModal()}
fo.addEventListener('submit',async e=>{e.preventDefault();const h=H,b=$('[type=submit]',fo);if(!h)return;b.disabled=true;try{await HOJAS[h.n].ok(h.a);if(H===h){sh.close();aviso(h.n==='borrar'?'Eliminado':'Guardado')}}catch{}finally{b.disabled=false}});
sh.addEventListener('close',()=>H=null);
// la base no guarda listas dentro de listas con seguridad: se envían como objetos
const env=o=>Object.fromEntries(Object.entries(o).map(([g,L])=>[g,L.map(x=>({t:x[0],i:x[1],j:x[2]}))]));
const plano=o=>Object.fromEntries(Object.entries(o||{}).filter(([,L])=>Array.isArray(L)).map(([g,L])=>[g,L.map(x=>Array.isArray(x)?x:[x.t,x.i,x.j])]));

/* ---------- acciones ---------- */
const A={
  filtro:d=>{filtro=d.v;ls.set('filtro',filtro);$$('.filtros .chip').forEach(b=>{b.classList.toggle('on',b.dataset.v===filtro);b.setAttribute('aria-pressed',b.dataset.v===filtro)});lista()},
  nuevo:()=>abre('canto'),editar:()=>abre('canto',{id:vista.id}),volver:()=>location.hash=vuelta&&shows[vuelta]?'pres-'+vuelta:'cantos',ir:d=>location.hash=d.v,
  sigue:async d=>{location.hash='canto-'+d.id;await new Promise(r=>setTimeout(r,60));if(P.id===d.id){A.tab({v:'karaoke'});alterna()}},
  suena:d=>d.n?suena(d.n):aviso('Falta anotar esta nota. Tócale al lápiz para agregarla.'),
  tab:d=>{tab=d.v;SY=null;marcando=false;$$('.tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.v===tab);b.setAttribute('aria-selected',b.dataset.v===tab)});pintaTab()},
  marcar:()=>{if(!marcando&&!escribe())return;marcando=!marcando;pintaTab()},
  fs:d=>{ls.set('fs',Math.max(16,Math.min(34,ls.get('fs',20)+ +d.n)));$('#tab').style.setProperty('--fs',ls.get('fs',20)+'px')},
  linea:d=>{if(marcando)return abre('linea',{id:vista.id,k:d.k});const[i,j]=d.k.split('_').map(Number),L=P.id===vista.id?P.seq.filter(x=>x.i===i&&x.j===j):[];if(!L.length)return;const x=L.find(x=>x.t>au.currentTime+.3)||L[0];P.loop=null;irA(x.t,true)},
  kar:d=>{P.loop=null;irA(P.seq[d.n].t,true)},
  pista:d=>pone(canto(P.id),pistaDe(canto(P.id),d.v)),play:alterna,salta:d=>irA(au.currentTime+ +d.n),
  loop:()=>{P.loop=P.loop?null:parteActual();if(P.loop)aviso('Se repite esta parte hasta que la sueltes');pintaPlayer()},
  vel:()=>{const L=[1,.9,.8,.7];P.vel=L[(L.indexOf(P.vel)+1)%4];au.playbackRate=P.vel;pintaPlayer()},
  sync:()=>{if(!escribe())return;const s=canto(vista.id);SY={m:[],sig:[0,0]};P.loop=null;pintaTab();irA(0)},
  symarca:()=>{const s=canto(vista.id);SY.m.push([Math.round((au.currentTime-(P.pista.off||0)-.12)*100)/100,...SY.sig]);SY.sig=sigue(s,...SY.sig);pintaTab()},
  sydes:()=>{const u=SY.m.pop();SY.sig=[u[1],u[2]];pintaTab()},sysec:d=>{SY.sig=[+d.n,0];pintaTab()},syno:()=>{SY=null;pintaTab()},
  sysi:async()=>{const id=vista.id,g=P.pista.g||'voces',c={[g]:SY.m.sort((a,b)=>a[0]-b[0])};try{await guardaCanto(id,{sync:env(c)});over={...over,[id]:{...over[id],sync:{...over[id]?.sync,...c}}};SY=null;P.seq=secuencia(canto(id),P.pista);pintaTab();pintaPlayer();aviso('Sincronización guardada')}catch{}},
  npres:()=>abre('pres'),epres:d=>abre('pres',{id:d.id}),agrega:()=>abre('agrega',{id:vista.id}),item:d=>abre('item',{id:vista.id,n:+d.n}),
  sube:d=>mueve(vista.id,+d.n,+d.n-1),baja:d=>mueve(vista.id,+d.n,+d.n+1),
  quita:()=>{const{id,n}=H.a;sh.close();guardaItems(id,shows[id].items.filter((x,i)=>i!==+n))},
  borrap:d=>abre('borrar',{que:'“'+shows[d.id].nombre+'”',path:'shows/'+d.id,a:'eventos'}),
  borrac:()=>abre('borrar',{que:'“'+canto(H.a.id).titulo+'”',path:'songs/'+H.a.id,a:'cantos'}),
  no:()=>sh.close(),
  escena:d=>{au.pause();E0={id:vista.id,n:+d.n};escena()},cierra:()=>{E0=null;escena()},eprev:()=>{E0.n--;escena()},enext:()=>{E0.n++;escena()},
  z:d=>{ls.set('z',Math.max(.7,Math.min(2,ls.get('z',1)+ +d.n)));$('#stage').style.setProperty('--z',ls.get('z',1))}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&A[b.dataset.a]&&!b.disabled)A[b.dataset.a](b.dataset)});
let mt;document.addEventListener('input',e=>{
  if(e.target.id==='buscar'){q=e.target.value;lista()}
  if(e.target.id==='pos'){P.loop=null;irA(+e.target.value)}
  if(e.target.id==='mia'){const id=vista.id,v=e.target.value;clearTimeout(mt);mine={...mine,[id]:v};ls.set('mine',mine);mt=setTimeout(()=>guardaMio(id,v),900)}});
document.addEventListener('keydown',e=>{if(E0){if(e.key==='ArrowRight'||e.key==='PageDown'){const p=shows[E0.id];if(E0.n<p.items.length-1)A.enext()}if((e.key==='ArrowLeft'||e.key==='PageUp')&&E0.n)A.eprev();if(e.key==='Escape')A.cierra();return}
  if(e.key===' '&&P.id&&!sh.open&&!/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(e.target.tagName)){e.preventDefault();SY?A.symarca():alterna()}});
$('#mivoz').value=ls.get('voz','');$('#mivoz').onchange=e=>{ls.set('voz',e.target.value);if(vista.v==='canto'&&P.id===vista.id){const s=canto(P.id),p=s.pistas.find(p=>fam(p.v)===e.target.value);if(p)pone(s,p);else pintaPlayer()}};
addEventListener('hashchange',()=>{if(E0){E0=null;escena()}ruta()});
document.documentElement.lang='es';$('#logo').setAttribute('viewBox',LOGO.b);$('#logo').innerHTML=`<path fill="#fff" fill-rule="evenodd" d="${LOGO.d}"/>`;

/* ---------- arranque ---------- */
const refresca=()=>{// no pisa lo que se está escribiendo
  if(document.activeElement?.id==='mia'||document.activeElement?.id==='buscar'||SY||$('.drag'))return;if(P.id&&P.pista){const s=canto(P.id);if(s)P.seq=secuencia(s,P.pista)}
  if(E0)return;const y=scrollY;pinta();scrollTo(0,y)};
async function conecta(){
  ({db,uid}=await GRUPO.conecta());
  if(!db){dbListo=true;refresca();return}
  let n=0;const listo=()=>{if(++n===2){dbListo=true;clearTimeout(tm);refresca()}},tm=setTimeout(()=>{dbListo=true;aviso('Sin conexión con los datos del grupo. Se ve lo guardado en la app.');refresca()},10000);
  const oye=(c,f)=>{let p=true;db.collection(c).onSnapshot(s=>{f(s.docs);if(p){p=false;listo()}else refresca()},()=>{if(p){p=false;listo()}})};
  oye('songs',D=>{over={};D.forEach(x=>{const o={...x.data()};o.sync=plano(o.sync);over[x.id]=o})});
  oye('shows',D=>{shows={};D.forEach(x=>{const o={...x.data()};if(!Array.isArray(o.items))o.items=[];shows[x.id]=o})});
  if(uid)db.collection('data/users/'+uid).onSnapshot(s=>{if(document.activeElement?.id==='mia')return;s.docs.forEach(x=>{const v=x.data()?.nota;if(typeof v==='string')mine[x.id]=v});ls.set('mine',mine);const m=$('#mia');if(m&&vista.id in mine)m.value=mine[vista.id]},()=>{})}
async function inicia(d){
  try{BASE=GRUPO.cantos()}catch{main.innerHTML='<div class="vacio"><p>No se pudieron cargar los cantos. Revisa la conexión y vuelve a abrir la app.</p></div>';return}
  ruta();await conecta();
  if(d?.tab&&vista.v==='canto'){tab=d.tab;pinta()}if(d?.h&&HOJAS[d.h.n]&&db)abre(d.h.n,d.h.a,d.vals)}
const hot=null;
hot?.snapshot?.(()=>({tab,h:H,vals:H?Object.fromEntries($$('input,textarea,select',fo).filter(e=>e.id).map(e=>[e.id,e.type==='checkbox'?e.checked:e.value])):null}));
hot?.ready?hot.ready(inicia):inicia(hot?.data);
}
