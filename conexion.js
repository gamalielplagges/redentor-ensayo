// Clave, contenido cifrado y datos del grupo.
// El contenido de c/ va cifrado con AES-GCM y una llave al azar que no está en este repositorio:
// la entrega el script del grupo solo a quien escribe la clave correcta, con límite de intentos.
const GRUPO=(()=>{
  const $=i=>document.getElementById(i),URL_API=window.REDENTOR?.datos||'';
  const lee=k=>{try{return localStorage.getItem('rd.'+k)}catch{return null}},pon=(k,x)=>{try{localStorage.setItem('rd.'+k,x)}catch{}},quita=k=>{try{localStorage.removeItem('rd.'+k)}catch{}};
  const de64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  let llave=null,indice=null,v=-1,docs={},oyen=[],escr=0,gen=0,inst=null;

  /* ---------- contenido cifrado ---------- */
  const abre=(b,n)=>crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(0,12),additionalData:new TextEncoder().encode(n)},llave,b.slice(12));
  const ruta=f=>'c/'+(indice.f[f]||'no-esta');
  const saca=async(f,b)=>abre(b,indice.f[f]);
  const urls=new Map();
  const urlDe=f=>{if(!urls.has(f))urls.set(f,fetch(ruta(f)).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()}).then(b=>saca(f,b)).then(b=>URL.createObjectURL(new Blob([b],{type:'image/webp'}))).catch(e=>{urls.delete(f);throw e}));return urls.get(f)};
  async function prueba(k){llave=await crypto.subtle.importKey('raw',de64(k),'AES-GCM',false,['decrypt']);
    const r=await fetch('c/indice');if(!r.ok)throw Error('red');indice=JSON.parse(new TextDecoder().decode(await abre(await r.arrayBuffer(),'indice')))}
  // hojas de música: se descifran cuando aparecen en pantalla
  const cerca=new IntersectionObserver(L=>L.forEach(async x=>{if(!x.isIntersecting)return;cerca.unobserve(x.target);try{x.target.src=await urlDe(x.target.dataset.hoja)}catch{x.target.alt='No se pudo cargar la partitura. Revisa la conexión.'}}),{rootMargin:'600px'});
  const hojas=el=>el.querySelectorAll('img[data-hoja]').forEach(i=>cerca.observe(i));

  /* ---------- datos del grupo ---------- */
  async function api(d){if(!URL_API)throw Error('sinurl');
    const c=new AbortController(),t=setTimeout(()=>c.abort(),25000);
    try{const r=await fetch(URL_API,{method:'POST',headers:{'content-type':'text/plain;charset=utf-8'},body:JSON.stringify({...d,t:d.op==='entrar'||d.op==='activar'?undefined:lee('sesion')}),signal:c.signal,credentials:'omit'});
      const j=await r.json();if(j.error==='sesion'){fuera();throw Error('sesion')}if(j.error)throw Object.assign(Error(j.error),j);return j}finally{clearTimeout(t)}}
  async function fuera(){['sesion','llave','copia','uid'].forEach(quita);
    try{await caches.delete('redentor-media')}catch{}location.replace(location.pathname);return new Promise(()=>{})}
  const lista=c=>Object.keys(docs).filter(k=>k.startsWith(c+'/')&&!k.slice(c.length+1).includes('/')).map(k=>({id:k.slice(c.length+1),data:()=>docs[k]}));
  const avisa=()=>oyen.forEach(o=>o.f({docs:lista(o.c)}));
  let trayendo=null;
  const trae=()=>trayendo||(trayendo=(async()=>{const g=gen,d=await api({op:'datos',v});if(escr||g!==gen)return;if(d.docs){v=d.v;docs=d.docs;pon('copia',JSON.stringify(docs));avisa()}})().finally(()=>trayendo=null));
  async function envia(op,ruta,data){escr++;gen++;try{const r=await api({op,ruta,data});if(op==='borra')delete docs[ruta];return r}finally{escr--;if(!escr)setTimeout(()=>trae().catch(()=>{}),300)}}
  const doc=r=>({id:r.split('/').pop(),get:async()=>({exists:true}),set:d=>envia('pon',r,d),update:d=>envia('pon',r,d),delete:()=>envia('borra',r)});
  const db={doc,collection:c=>({doc:()=>doc(c+'/'+[...crypto.getRandomValues(new Uint8Array(10))].map(x=>x.toString(16).padStart(2,'0')).join('')),onSnapshot(f){oyen.push({c,f});f({docs:lista(c)})}})};
  const late=()=>{if(document.visibilityState==='visible')trae().catch(()=>{})};
  async function conecta(){try{docs=JSON.parse(lee('copia'))||{}}catch{}
    trae().catch(()=>{});setInterval(late,20000);document.addEventListener('visibilitychange',late);addEventListener('online',late);return{db,uid:lee('uid')}}

  /* ---------- entrada ---------- */
  const espera=m=>m>90?Math.ceil(m/60)+' horas':m+' min';
  async function lista_(){document.body.classList.remove('cerrada');$('entrada').remove();
    urlDe('img/grupo.webp').then(u=>document.documentElement.style.setProperty('--foto',`url(${u})`)).catch(()=>{});
    const s=document.createElement('script');s.src='app.js';document.body.append(s);
    if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}
  async function empieza(){
    const k=lee('llave');if(location.hash!=='#activar'&&k&&lee('sesion'))try{await prueba(k);return lista_()}catch(e){if(e.message==='red'||e instanceof TypeError){$('m').textContent='No hay conexión. Revisa internet y vuelve a abrir la app.'}}
    $('elogo').setAttribute('viewBox',LOGO.b);$('elogo').innerHTML=`<path fill="#fff" fill-rule="evenodd" d="${LOGO.d}"/>`;$('entrada').hidden=false;
    const act=location.hash==='#activar';if(act){$('et').textContent='Activar la app';$('ed').textContent='Pega el código de activación y escribe la clave que usará el grupo, de 8 caracteres o más.';$('codigo').hidden=false;$('cod').required=true;$('c').minLength=8;$('ver').checked=true;$('c').type='text'}
    $('ver').onchange=e=>$('c').type=e.target.checked?'text':'password';
    $('ef').onsubmit=async e=>{e.preventDefault();const b=$('eb');b.disabled=true;b.textContent='Entrando…';$('m').textContent='';
      try{const r=await api(act?{op:'activar',codigo:$('cod').value,clave:$('c').value}:{op:'entrar',clave:$('c').value});await prueba(r.llave);pon('llave',r.llave);pon('sesion',r.t);pon('uid',r.uid);if(act)history.replaceState(null,'',location.pathname);return lista_()}
      catch(x){$('m').textContent=x.message==='clave'?'Esa no es la clave. Revísala e intenta otra vez.':x.message==='espera'?`Hubo muchos intentos. Prueba de nuevo en ${espera(x.min)}.`:x.message==='codigo'?'Ese código no es. Cópialo completo e intenta otra vez.':x.message==='corta'?'La clave debe tener entre 8 y 64 caracteres.':x.message==='sinclave'?'La app todavía no está activada.':x.message==='sinurl'?'Falta conectar la app con los datos del grupo.':'No se pudo entrar. Revisa internet e intenta otra vez.'}
      b.disabled=false;b.textContent='Entrar';if(!act)$('c').select()}}

  /* ---------- instalar, cambiar clave, salir ---------- */
  const solo=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const bi=()=>document.querySelector('[data-g=instala]');
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();inst=e;bi()?.removeAttribute('hidden')});
  addEventListener('appinstalled',()=>{inst=null;bi()?.setAttribute('hidden','')});
  const pie=()=>`<div class="pieapp"><button data-g="instala" ${!solo&&(ios||inst)?'':'hidden'}>Instalar en este teléfono</button><button data-g="clave">Cambiar la clave</button><button data-g="salir">Salir</button></div>`;
  const dlg=document.createElement('dialog');dlg.id='gdlg';document.body.append(dlg);
  const hoja=h=>{dlg.innerHTML=h;dlg.showModal()};
  document.addEventListener('click',async e=>{const b=e.target.closest('[data-g]');if(!b)return;const g=b.dataset.g;
    if(g==='no')dlg.close();
    else if(g==='instala'){if(inst){inst.prompt();inst=null}else hoja('<h2>Instalar en iPhone</h2><p style="margin:14px 0">Abre esta página en Safari, toca el botón Compartir y elige «Agregar a inicio». La primera vez que abras la app desde el ícono te pedirá la clave.</p><div class="acc"><button class="pri" data-g="no">Entendido</button></div>')}
    else if(g==='salir')hoja('<h2>¿Salir de la app?</h2><p style="margin:14px 0">Para volver a entrar en este teléfono habrá que escribir la clave. También se borran los audios guardados aquí.</p><div class="acc"><button data-g="no">Cancelar</button><button class="pri" data-g="sale">Salir</button></div>');
    else if(g==='sale')fuera();
    else if(g==='clave'){hoja('<form id="gf" style="display:grid;gap:14px"><h2>Cambiar la clave</h2><p>Cambia para todo el grupo. Los demás tendrán que entrar con la nueva.</p><label>Clave actual<input id="ga" type="password" autocomplete="current-password" required></label><label>Clave nueva<input id="gn" autocapitalize="none" autocomplete="new-password" minlength="8" maxlength="64" required></label><p id="clmsg" role="alert"></p><div class="acc"><button type="button" data-g="no">Cancelar</button><button class="pri" type="submit">Cambiar</button></div></form>');
      const f=$('gf'),m=$('clmsg');f.onsubmit=async e=>{e.preventDefault();m.textContent='';const s=f.querySelector('[type=submit]');s.disabled=true;try{const r=await api({op:'cambiar',actual:f.ga.value,nueva:f.gn.value});pon('sesion',r.t);dlg.close();aviso('Clave cambiada')}catch(x){s.disabled=false;m.textContent=x.message==='espera'?`Hubo muchos intentos. Prueba en ${espera(x.min)}.`:x.message==='clave'?'La clave actual no es correcta.':x.message==='corta'?'La clave nueva debe tener entre 8 y 64 caracteres.':'No se pudo cambiar. Revisa la conexión.'}}}});
  addEventListener('DOMContentLoaded',empieza);
  addEventListener('hashchange',()=>{if(location.hash==='#activar')location.reload()});
  return{conecta,pie,ruta,saca,hojas,cantos:()=>indice.cantos}})();
