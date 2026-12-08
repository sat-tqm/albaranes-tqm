import { conectar } from '../m365.js';
import { elegirSesion } from '../cuentas.js';
import { VERSION } from '../utilidades.js';
export async function entrada(el){
  el.innerHTML=`<section class="entrada"><img class="entrada-logo" src="assets/img/logo-tqm.png" alt="TQM Sistemas"><h1>Albaranes TQM</h1><p>Tu trabajo, bien documentado.</p><div class="entrada-acciones"><button class="btn primario" id="entrar-microsoft"><svg class="icono" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 21v-2a7 7 0 0 0-14 0v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8"/></svg>Entrar con Microsoft</button><button class="btn" id="entrar-sin-cuenta">Usar sin cuenta</button></div><p id="entrada-mensaje" class="nota" role="status" hidden></p><footer><a href="MANUAL.html" target="_blank" rel="noopener">Manual de uso</a><span>Versión ${VERSION}</span></footer></section>`;
  el.querySelector('#entrar-microsoft').onclick=async()=>{const b=el.querySelector('#entrar-microsoft');b.disabled=true;try{await conectar();}catch(e){const mensaje=el.querySelector('#entrada-mensaje');mensaje.textContent=e.message;mensaje.hidden=false;}finally{b.disabled=false;}};
  el.querySelector('#entrar-sin-cuenta').onclick=async()=>{await elegirSesion(null);location.hash='albaranes';location.reload();};
}
