import { iniciarDB } from './db.js';
import { aviso } from './utilidades.js';
import { albaranes } from './vistas/albaranes.js';
import { editor } from './vistas/editor.js';
import { detalle } from './vistas/detalle.js';
import { clientes, cliente } from './vistas/clientes.js';
import { tarifas, tarifa } from './vistas/tarifas.js';
import { ajustes } from './vistas/ajustes.js';
import { pantallaFirma } from './firma.js';
const trazos={albaranes:'M7 3h10v18H5V3h2m2 5h6M9 12h6M9 16h4',clientes:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.87M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8-7a4 4 0 0 1 0 7.75',tarifas:'M20 13l-7 7L3 10V3h7l10 10ZM7 7h.01',ajustes:'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6'};
const nombres={albaranes:'Albaranes',clientes:'Clientes',tarifas:'Tarifas',ajustes:'Ajustes'};
let limpiar, revision=0;
async function ruta(){const turno=++revision;if(limpiar){limpiar();limpiar=null;}const [vista='albaranes',id]=location.hash.slice(1).split('/');const seccion=['editor','detalle','firma'].includes(vista)?'albaranes':vista==='cliente'?'clientes':vista==='tarifa'?'tarifas':vista;document.getElementById('navegacion').innerHTML=Object.entries(nombres).map(([v,n])=>`<a href="#${v}" ${seccion===v?'aria-current="page"':''}><svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="${trazos[v]}"></path></svg>${n}</a>`).join('');
  const contenedor=document.getElementById('contenido');contenedor.innerHTML='<p class="muted">Cargando…</p>';
  // Cada ruta prepara su vista fuera del DOM para no pisar una navegación posterior.
  const espacio=document.createElement('div');
  try{const acciones={albaranes,editor,detalle,clientes,cliente,tarifas,tarifa,ajustes,firma:pantallaFirma};const resultado=await (acciones[vista]||albaranes)(espacio,id);if(turno!==revision){if(typeof resultado==='function')resultado();return;}contenedor.replaceChildren(espacio);limpiar=resultado;window.scrollTo(0,0);contenedor.focus({preventScroll:true});if(espacio.querySelector('[data-firma]'))espacio.querySelector('[data-firma]').dispatchEvent(new Event('montado'));}catch(e){if(turno!==revision)return;contenedor.innerHTML='<div class="vacio"><h1>No se pudo abrir esta pantalla</h1><p>Vuelve a intentarlo o recupera tu copia desde Ajustes.</p><a class="btn" href="#albaranes">Ir al inicio</a></div>';aviso(e.message,true);}}
function red(){const el=document.getElementById('conexion');el.textContent=navigator.onLine?'● En el dispositivo':'● Sin conexión';el.classList.toggle('sin-red',!navigator.onLine);}
window.addEventListener('error',e=>aviso(e.message||'Se ha producido un error.',true));window.addEventListener('unhandledrejection',e=>{aviso(e.reason?.message||'No se pudo completar la operación.',true);e.preventDefault();});
async function arrancar(){try{await iniciarDB();window.addEventListener('hashchange',ruta);window.addEventListener('online',red);window.addEventListener('offline',red);red();await ruta();if('serviceWorker'in navigator){try{await navigator.serviceWorker.register('./sw.js');await navigator.serviceWorker.ready;}catch(e){/* Algunos navegadores (modo privado, vistas integradas) no permiten el modo sin conexión: la app sigue funcionando. */console.warn('Modo sin conexión no disponible:',e);}}}catch(e){document.getElementById('contenido').innerHTML='<div class="vacio"><h1>No se pudo abrir el almacenamiento</h1><p>Comprueba que el navegador permite guardar datos y que hay espacio disponible.</p><button class="btn" onclick="location.reload()">Reintentar</button></div>';aviso(e.message,true);}}
arrancar();
