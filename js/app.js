window.addEventListener('storage',e=>{if(e.key==='tqm-cuentas')location.reload();});
import { seccionPermitida, AVISO_PERMISO } from './permisos.js';
import { abrirSesion, registroCuentas, permisosCuenta } from './cuentas.js';
import { entrada } from './vistas/entrada.js';
import { iniciarModos, pintarEstado, sincronizarModo, conectarGestionTrasEntrar } from './modos.js';
import { estado, esAdmin } from './estado.js';
import { iniciarM365, mantenimiento, recargarConfig, desconectar } from './m365.js';
import { vistaHoras } from './vistas/horas.js';
import { iniciarDB } from './db.js';
import { aviso, VERSION } from './utilidades.js';
// Versión visible en la cabecera para compararla con la que indica Gestión TQM.
{const v=document.getElementById('version-app');if(v)v.textContent='Versión '+VERSION;}
import { albaranes, remoto } from './vistas/albaranes.js';
import { editor } from './vistas/editor.js';
import { detalle } from './vistas/detalle.js';
import { clientes, cliente } from './vistas/clientes.js';
import { tarifas, tarifa } from './vistas/tarifas.js';
import { ajustes } from './vistas/ajustes.js';
import { pantallaFirma } from './firma.js';
import { prepararInstalacion, ofrecerInstalacion } from './instalar.js';
prepararInstalacion();
const trazos={horas:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18m0 4v5l3 2',albaranes:'M7 3h10v18H5V3h2m2 5h6M9 12h6M9 16h4',clientes:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.87M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8-7a4 4 0 0 1 0 7.75',tarifas:'M20 13l-7 7L3 10V3h7l10 10ZM7 7h.01',ajustes:'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6'};
const nombres={horas:'Horas',albaranes:'Albaranes',clientes:'Clientes',tarifas:'Tarifas',ajustes:'Ajustes'};
let limpiar, revision=0;
async function ruta(){const turno=++revision;if(limpiar){limpiar();limpiar=null;}let [vista='albaranes',id]=location.hash.slice(1).split('/');if(!registroCuentas().actual)vista='entrada';else if(vista==='entrada')vista='albaranes';document.body.classList.toggle('en-entrada',vista==='entrada');if(vista==='entrada'&&location.hash!=='#entrada')history.replaceState(null,'','#entrada');const permisos=await permisosCuenta();if(!seccionPermitida(vista,id,permisos)){aviso(AVISO_PERMISO,true);location.hash='albaranes';return;}if(turno!==revision)return;const seccion=['editor','detalle','firma','remoto'].includes(vista)?'albaranes':vista==='cliente'?'clientes':vista==='tarifa'?'tarifas':vista;document.getElementById('navegacion').innerHTML=Object.entries(nombres).filter(([v])=>!['horas','tarifas'].includes(v)||permisos[v]).map(([v,n])=>`<a href="#${v}" ${seccion===v?'aria-current="page"':''}><svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="${trazos[v]}"></path></svg>${n}</a>`).join('');
  document.body.classList.toggle('editando',vista==='editor');const contenedor=document.getElementById('contenido');contenedor.innerHTML='<p class="muted">Cargando…</p>';
  // Cada ruta prepara su vista fuera del DOM para no pisar una navegación posterior.
  const espacio=document.createElement('div');
  try{const acciones={entrada,horas:vistaHoras,albaranes,editor,detalle,remoto,clientes,cliente,tarifas,tarifa,ajustes,firma:pantallaFirma};const resultado=await (acciones[vista]||albaranes)(espacio,id);if(vista==='albaranes'&&registroCuentas().actual&&!sessionStorage.getItem('tqm-instalar-visto'))setTimeout(()=>{if(ofrecerInstalacion())sessionStorage.setItem('tqm-instalar-visto','1');},2500);if(turno!==revision){if(typeof resultado==='function')resultado();return;}if(estado.modo==='carpeta'&&!esAdmin()&&['tarifas','tarifa'].includes(vista)){espacio.querySelectorAll('button,input,select,textarea').forEach(e=>e.disabled=true);espacio.querySelectorAll('a[href^="#tarifa/categoria-"]').forEach(a=>a.remove());espacio.querySelectorAll('a[href^="#tarifa/"]').forEach(a=>a.removeAttribute('href'));espacio.insertAdjacentHTML('afterbegin','<p class="nota">Solo lectura · Solo el administrador puede cambiar las tarifas.</p>');}contenedor.replaceChildren(espacio);limpiar=resultado;window.scrollTo(0,0);contenedor.focus({preventScroll:true});if(espacio.querySelector('[data-firma]'))espacio.querySelector('[data-firma]').dispatchEvent(new Event('montado'));}catch(e){if(turno!==revision)return;contenedor.innerHTML='<div class="vacio"><h1>No se pudo abrir esta pantalla</h1><p>Vuelve a intentarlo o recupera tu copia desde Ajustes.</p><a class="btn" href="#albaranes">Ir al inicio</a></div>';aviso(e.message,true);}}
function red(){const el=document.getElementById('conexion');pintarEstado();el.classList.toggle('sin-red',!navigator.onLine);}
window.addEventListener('error',e=>aviso(e.message||'Se ha producido un error.',true));window.addEventListener('unhandledrejection',e=>{aviso(e.reason?.message||'No se pudo completar la operación.',true);e.preventDefault();});
async function arrancar(){try{document.getElementById('salir-app').onclick=()=>desconectar().catch(e=>aviso(e.message,true));await iniciarDB();try{await iniciarM365();}catch(e){aviso('No se pudo conectar con Microsoft 365: '+e.message,true);}await abrirSesion();await recargarConfig();if(registroCuentas().actual)await iniciarModos();window.addEventListener('hashchange',async()=>{if(location.hash.startsWith('#config=')){try{await iniciarM365();}catch(e){aviso(e.message,true);}}await ruta();});window.addEventListener('online',()=>{red();if(registroCuentas().actual)void mantenimiento();});window.addEventListener('offline',red);red();await ruta();try{if(sessionStorage.getItem('tqm-app-actualizada')){sessionStorage.removeItem('tqm-app-actualizada');aviso('App actualizada a la versión '+VERSION);}}catch{/* El almacenamiento de sesión puede estar deshabilitado. */}if(registroCuentas().actual){void conectarGestionTrasEntrar().catch(e=>aviso(e.message,true)).finally(()=>{void sincronizarModo().catch(e=>aviso(e.message,true));void mantenimiento();});}window.addEventListener('gestion-actualizada',()=>{if(!document.body.classList.contains('editando'))void ruta();});window.addEventListener('clientes-actualizados',()=>{if(/^#clientes?(\/|$)/.test(location.hash))void ruta();});window.addEventListener('subidas-actualizadas',()=>{if(location.hash.startsWith('#detalle/')||!location.hash||location.hash==='#albaranes')void ruta();});if('serviceWorker'in navigator){try{const registro=await navigator.serviceWorker.register('./sw.js');prepararActualizaciones(registro);await navigator.serviceWorker.ready;}catch(e){/* Algunos navegadores (modo privado, vistas integradas) no permiten el modo sin conexión: la app sigue funcionando. */console.warn('Modo sin conexión no disponible:',e);}}}catch(e){document.getElementById('contenido').innerHTML='<div class="vacio"><h1>No se pudo abrir el almacenamiento</h1><p>Comprueba que el navegador permite guardar datos y que hay espacio disponible.</p><button class="btn" onclick="location.reload()">Reintentar</button></div>';aviso(e.message,true);}}
// Versiones nuevas: la app trabaja desde su copia guardada (para ir sin cobertura). Cuando hay una versión nueva
// se aplica sola cuando no hay un albarán en edición; al salir del editor se retoma la actualización pendiente.
function prepararActualizaciones(registro){
  if(!navigator.serviceWorker.controller)return; // Primera instalación: ya es la última versión.
  const editando=()=>document.body.classList.contains('editando');
  const avisar=accion=>{document.querySelector('.aviso-version')?.remove();
    const caja=document.createElement('div');caja.className='aviso-version';caja.setAttribute('role','status');caja.innerHTML='<span>Hay una versión nueva de la app.</span><button type="button" class="btn pequeno">Actualizar</button>';
    caja.querySelector('button').onclick=()=>{if(editando()&&!confirm('Se recargará la app. Guarda antes el albarán si no quieres perder los cambios. ¿Actualizar ahora?'))return;accion();};
    document.body.append(caja);};
  let recargando=false,pendiente=null;
  const recargar=()=>{if(recargando)return;recargando=true;try{sessionStorage.setItem('tqm-app-actualizada','1');}catch{/* La actualización también funciona sin almacenamiento de sesión. */}location.reload();};
  const aplicar=trabajador=>{document.querySelector('.aviso-version')?.remove();trabajador.postMessage('actualizar');};
  const continuar=()=>{if(!editando()&&pendiente)pendiente();};
  // También conserva la recarga pendiente si otra pestaña activa la versión mientras se edita.
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(recargando)return;pendiente=recargar;if(editando())avisar(recargar);else continuar();});
  const ofrecer=trabajador=>{if(!trabajador)return;pendiente=()=>aplicar(trabajador);if(!editando()){continuar();return;}avisar(pendiente);};
  new MutationObserver(continuar).observe(document.body,{attributes:true,attributeFilter:['class']});
  if(registro.waiting)ofrecer(registro.waiting);
  registro.addEventListener('updatefound',()=>{const nuevo=registro.installing;nuevo?.addEventListener('statechange',()=>{if(nuevo.state==='installed'&&navigator.serviceWorker.controller)ofrecer(nuevo);});});
  // Busca versiones nuevas al abrir, al volver a la app, al recuperar la conexión y cada 5 minutos con la app abierta (1.8.5).
  let ultima=0;const buscar=()=>{if(Date.now()-ultima<20000)return;ultima=Date.now();registro.update().catch(()=>{});};buscar();
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')buscar();});
  for(const ev of ['focus','pageshow','online'])window.addEventListener(ev,buscar);
  // 1.8.14: correos de albaranes que no salieron por falta de cobertura
  window.addEventListener('online',()=>import('./oficina.js').then(m=>m.enviarCorreosPendientes()).catch(()=>{}));setTimeout(()=>import('./oficina.js').then(m=>m.enviarCorreosPendientes()).catch(()=>{}),8000);
  setInterval(()=>{if(document.visibilityState==='visible')buscar();},5*60*1000);
}
arrancar();
