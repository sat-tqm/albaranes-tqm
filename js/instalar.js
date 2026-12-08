// Aviso para añadir la app a la pantalla de inicio del móvil.
// Android/Chrome/Edge: botón «Instalar» (evento beforeinstallprompt). iPhone/iPad: pasos con Compartir › Añadir a pantalla de inicio.
const CLAVE_CERRADO='tqm-instalar-cerrado',CLAVE_INSTALADA='tqm-instalada',DIAS_REPETIR=30;
let eventoInstalar=null;

// Decide qué aviso mostrar: 'android', 'ios' o '' (nada). Función pura para poder probarla.
export function tipoAvisoInstalar({instalada=false,hayEvento=false,esIOS=false,cerradoEn=0,ahora=Date.now(),forzar=false}={}){
  if(instalada)return '';
  if(!forzar&&cerradoEn&&ahora-cerradoEn<DIAS_REPETIR*864e5)return '';
  if(hayEvento)return 'android';
  if(esIOS)return 'ios';
  return '';
}
export function esIOS(nav=navigator){return /iphone|ipad|ipod/i.test(nav.userAgent||'')||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1);}
export function estaInstalada(){return !!(window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone||localStorage.getItem(CLAVE_INSTALADA)==='1');}

export function prepararInstalacion(){
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();eventoInstalar=e;});
  window.addEventListener('appinstalled',()=>{eventoInstalar=null;localStorage.setItem(CLAVE_INSTALADA,'1');quitar();});
}
function quitar(){document.querySelector('.aviso-instalar')?.remove();}
const ICONO_COMPARTIR='<svg class="icono" viewBox="0 0 24 24" aria-label="Compartir" role="img"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>';

// Muestra el aviso si procede. Con forzar=true (desde Ajustes) ignora que se cerrara antes.
export function ofrecerInstalacion({forzar=false}={}){
  const tipo=tipoAvisoInstalar({instalada:estaInstalada(),hayEvento:!!eventoInstalar,esIOS:esIOS(),cerradoEn:Number(localStorage.getItem(CLAVE_CERRADO)||0),forzar});
  if(!tipo){if(forzar)return estaInstalada()?'instalada':'no-disponible';return '';}
  quitar();
  const caja=document.createElement('div');caja.className='aviso-instalar';caja.setAttribute('role','dialog');caja.setAttribute('aria-label','Añadir a la pantalla de inicio');
  caja.innerHTML=`<img src="assets/img/icono-192.png" alt="" width="40" height="40"><div><strong>Añade Albaranes a tu pantalla de inicio</strong>${tipo==='ios'?`<p>Pulsa ${ICONO_COMPARTIR} <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>.</p>`:'<p>Ábrela con un toque, como cualquier app.</p>'}</div><div class="aviso-instalar-botones">${tipo==='android'?'<button type="button" class="btn primario pequeno" data-instalar>Instalar</button>':''}<button type="button" class="btn pequeno" data-cerrar aria-label="Cerrar aviso">Ahora no</button></div>`;
  caja.querySelector('[data-cerrar]').onclick=()=>{localStorage.setItem(CLAVE_CERRADO,String(Date.now()));quitar();};
  caja.querySelector('[data-instalar]')?.addEventListener('click',async()=>{const e=eventoInstalar;if(!e)return quitar();eventoInstalar=null;try{await e.prompt();const r=await e.userChoice;if(r?.outcome==='accepted')localStorage.setItem(CLAVE_INSTALADA,'1');else localStorage.setItem(CLAVE_CERRADO,String(Date.now()));}catch{}quitar();});
  document.body.append(caja);return tipo;
}
