const VERSION_CACHE='albaranes-tqm-v1.8.52';
const CACHE_LECTOR='tqm-lector-7.0.0';
const ARCHIVOS=['./js/reconocer.js','./js/escaner.js','./js/articulos.js','./js/externo.js','./js/dialogos.js','./js/instalar.js','./js/servicios.js','./js/camara.js','./js/cuentas.js','./js/permisos.js','./js/vistas/entrada.js','./js/vistas/cliente-plan.js','./js/estado.js','./js/ventanas.js','./js/archivos.js','./js/modos.js','./js/vistas/modo-ajustes.js','./','./index.html','./MANUAL.html','./manifest.webmanifest','./css/app.css','./js/app.js','./js/m365.js','./js/horas.js','./js/oficina.js','./js/vistas/m365-ajustes.js','./js/vistas/horas.js','./js/vendor/msal-browser.min.js','./js/db.js','./js/utilidades.js','./js/firma.js','./js/pdf.js','./js/vistas/albaranes.js','./js/vistas/editor.js','./js/vistas/detalle.js','./js/vistas/clientes.js','./js/vistas/tarifas.js','./js/vistas/ajustes.js','./assets/img/logo-tqm.png','./assets/img/logo-tqm.svg','./assets/img/icono-192.png?v=2','./assets/img/icono-512.png?v=2'];
// Al instalar una versión se descarga todo del servidor (cache:'reload'), sin copias del navegador: así no se mezclan archivos de versiones distintas.
self.addEventListener('install',evento=>{evento.waitUntil(caches.open(VERSION_CACHE).then(cache=>cache.addAll(ARCHIVOS.map(a=>new Request(a,{cache:'reload'})))));});
// La nueva versión toma el control cuando se cierran las pestañas de la anterior.
self.addEventListener('activate',evento=>{evento.waitUntil((async()=>{await Promise.all((await caches.keys()).filter(k=>(k.startsWith('albaranes-tqm-')&&k!==VERSION_CACHE)||(k.startsWith('tqm-lector-')&&k!==CACHE_LECTOR)).map(k=>caches.delete(k)));await self.clients.claim();})());});
self.addEventListener('fetch',evento=>{const url=new URL(evento.request.url);if(evento.request.method!=='GET'||url.origin!==self.location.origin)return;evento.respondWith((async()=>{
  const carpetaLector=new URL('./js/vendor/ocr/',self.location.href);
  if(url.pathname.startsWith(carpetaLector.pathname)){
    let lector;try{lector=await caches.open(CACHE_LECTOR);const guardado=await lector.match(evento.request);if(guardado)return guardado;}catch{}
    const respuesta=await fetch(evento.request);if(respuesta.ok&&lector){try{await lector.put(evento.request,respuesta.clone());}catch{}}return respuesta;
  }
  const cache=await caches.open(VERSION_CACHE);const guardado=await cache.match(evento.request,{ignoreSearch:true});if(guardado)return guardado;try{return await fetch(evento.request);}catch(error){if(evento.request.mode==='navigate')return cache.match('./index.html');throw error;}})());});
// La app pide aplicar la versión nueva (al abrirla o con el botón «Actualizar»).
self.addEventListener('message',evento=>{if(evento.data==='actualizar')self.skipWaiting();});
