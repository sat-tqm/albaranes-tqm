import { conectar, config, importarTextoConfig } from '../m365.js';
import { pedirEnlaceConfig } from '../dialogos.js';
import { elegirSesion } from '../cuentas.js';
import { VERSION, aviso } from '../utilidades.js';
export async function entrada(el){
  el.innerHTML=`<section class="entrada"><img class="entrada-logo" src="assets/img/logo-tqm.png" alt="TQM Sistemas"><h1>Albaranes TQM</h1><p>Tu trabajo, bien documentado.</p><div class="entrada-acciones"><button class="btn primario" id="entrar-microsoft"><svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a7 7 0 0 0-14 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8"/></svg>Entrar con Microsoft</button><button class="btn" id="entrar-sin-cuenta">Usar sin cuenta</button><button class="btn enlace-texto" id="pegar-config">Pegar enlace de configuración</button></div><p id="entrada-sin-config" class="nota" hidden>¿Te han enviado un enlace para configurar la app? Ábrelo en este móvil o pulsa «Pegar enlace de configuración».</p><p id="entrada-mensaje" class="nota" role="status" hidden></p><footer><a href="MANUAL.html" target="_blank" rel="noopener">Manual de uso</a><span>Versión ${VERSION}</span></footer></section>`;
  el.querySelector('#entrar-microsoft').onclick=async()=>{const b=el.querySelector('#entrar-microsoft');b.disabled=true;try{await conectar();}catch(e){const mensaje=el.querySelector('#entrada-mensaje');mensaje.textContent=e.message;mensaje.hidden=false;}finally{b.disabled=false;}};
  el.querySelector('#entrar-sin-cuenta').onclick=async()=>{await elegirSesion(null);location.hash='albaranes';location.reload();};
  el.querySelector('#pegar-config').onclick=async()=>{const c=await pedirEnlaceConfig(importarTextoConfig);if(c){el.querySelector('#entrada-sin-config').hidden=true;aviso('Configuración guardada. Ahora pulsa «Entrar con Microsoft».');el.querySelector('#entrar-microsoft').focus();}};
  // Sin conexión con Microsoft (p. ej. el icono recién instalado en iPhone) se destaca la opción de pegar el enlace.
  try{const c=await config();if(!c.demo&&!(c.clientId&&c.tenantId))el.querySelector('#entrada-sin-config').hidden=false;}catch{}
}
