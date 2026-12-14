import { permisosCuenta } from '../cuentas.js';
import { estado } from '../estado.js';
import { listar, guardar } from '../db.js';
import { controlCliente, tarjetaHoras } from '../horas.js';
import { esBonoDe } from '../servicios.js';
import { campo, escapar, hoy, manejar, aviso } from '../utilidades.js';


// Servicios contratados (vienen de Gestión TQM): texto corto para la lista y detalle para la ficha.
const PERIODOS={Mensual:'mes',Trimestral:'trimestre',Anual:'año'};
export function textoServicio(s){const nombre=String(s.Title||'Servicio').trim(),modalidad=String(s.Modalidad||'').trim();return modalidad&&!nombre.toLocaleLowerCase('es').includes(modalidad.toLocaleLowerCase('es'))?`${nombre} ${modalidad}`:nombre;}
export function textoBono(b){const h=Number(b.HorasContratadas);return h?`Bono ${String(h).replace('.',',')} h`:String(b.Title||'Bono');}
export function serviciosDeCliente(clienteId,servicios=[],bonos=[]){const id=String(clienteId);return [...servicios.filter(s=>String(s.ClienteLookupId)===id&&(!s.Estado||s.Estado==='Activo')).map(textoServicio),...bonos.filter(b=>esBonoDe(b,id)&&(!b.Estado||b.Estado==='Activo')).map(textoBono)];}
function detalleServicio(s){const h=Number(s.HorasIncluidas),partes=[h?`${String(h).replace('.',',')} h incluidas${PERIODOS[s.PeriodoHoras]?' al '+PERIODOS[s.PeriodoHoras]:''}`:'',s.FechaVencimiento?'vence '+new Date(s.FechaVencimiento).toLocaleDateString('es-ES'):''].filter(Boolean);return `<li><b>${escapar(textoServicio(s))}</b>${partes.length?` <small class="muted">· ${escapar(partes.join(' · '))}</small>`:''}</li>`;}
export async function planCliente(el,c,form,sp=false){
  const permisos=await permisosCuenta();if(estado.modo==='gestion'){
    el.innerHTML='<section class="panel"><h2>Plan contratado y bonos</h2><p class="nota">Viene de Gestión TQM · Solo lectura</p></section>';
    if(sp){const servicios=(await listar('spServicios')).filter(s=>String(s.ClienteLookupId)===String(c.id)&&(!s.Estado||s.Estado==='Activo'));
      el.querySelector('section').insertAdjacentHTML('beforeend',`<h3>Servicios contratados</h3>${servicios.length?`<ul class="servicios-cliente">${servicios.map(detalleServicio).join('')}</ul>`:'<p class="muted">Sin servicios activos en Gestión TQM.</p>'}`+tarjetaHoras(await controlCliente(c.id),permisos.importes));}
    return;
  }
  const planes=(await listar('planes')).filter(p=>p.activo||p.id===c.planId);const panel=document.createElement('section');panel.className='panel';panel.innerHTML=`<h2>Plan contratado</h2><label class="campo">Plan contratado<select name="planId"><option value="">Sin plan</option>${planes.map(p=>`<option value="${escapar(p.id)}" ${p.id===c.planId?'selected':''}>${escapar(p.nombre)}</option>`).join('')}</select></label><div class="campos">${campo('horasIncluidas','Horas incluidas propias (opcional)',c.horasIncluidas??'','number','min="0" step="0.25"')}${campo('salidasIncluidas','Salidas incluidas propias (opcional)',c.salidasIncluidas??'','number','min="0" step="1"')}<label class="campo">Periodo propio<select name="periodo"><option value="">El del plan</option>${['Mensual','Trimestral','Anual'].map(p=>`<option ${c.periodo===p?'selected':''}>${p}</option>`).join('')}</select></label></div><p class="nota">Las condiciones propias prevalecen sobre el plan. Guarda el cliente para aplicarlas.</p>`;form.append(panel);
  if(!c.id){el.innerHTML='<p class="nota">Guarda el cliente para añadir sus bonos.</p>';return;}
  const bonos=(await listar('bonosLocales')).filter(b=>b.clienteId===c.id||b.clienteUid===c.uid),albaranes=(await listar('albaranes')).filter(a=>!a.eliminadoGestion);
  el.innerHTML=`<section class="panel"><h2>Bonos del cliente</h2>${tarjetaHoras(await controlCliente(c.id),permisos.importes)}${bonos.map(b=>{const consumidas=albaranes.filter(a=>a.tipoCobro==='Bono'&&a.bonoId===b.id).reduce((n,a)=>n+(Number(a.horasComputar)||0),0);return `<p>${escapar(b.nombre)} · ${b.horas} h compradas · ${Math.max(0,b.horas-consumidas)} h de saldo · ${escapar(b.fecha)} · ${escapar(b.estado)} <button class="btn pequeno" data-bono="${escapar(b.id)}">Editar</button></p>`;}).join('')}<form><input type="hidden" name="id">${campo('nombreBono','Nombre del bono *','','text','required maxlength="180"')}${campo('horasBono','Horas compradas *',1,'number','required min="0.25" step="0.25"')}${campo('fechaBono','Fecha de compra',hoy(),'date','required')}<label class="campo">Estado<select name="estado"><option value="activo">Activo</option><option value="cerrado">Cerrado</option></select></label><div class="acciones"><button class="btn primario" type="submit">Guardar bono</button><button class="btn" type="reset">Nuevo bono</button></div></form></section>`;
  const f=el.querySelector('form');el.querySelectorAll('[data-bono]').forEach(b=>b.onclick=()=>{const p=bonos.find(p=>p.id===b.dataset.bono);f.elements.id.value=p.id;f.elements.nombreBono.value=p.nombre;f.elements.horasBono.value=p.horas;f.elements.fechaBono.value=p.fecha;f.elements.estado.value=p.estado;});
  manejar(f,async()=>{const v=f.elements,previo=bonos.find(b=>b.id===v.id.value);await guardar('bonosLocales',{...previo,id:previo?.id||crypto.randomUUID(),clienteId:c.id,clienteUid:c.uid,nombre:v.nombreBono.value.trim(),horas:Number(v.horasBono.value),fecha:v.fechaBono.value,estado:v.estado.value});aviso('Bono guardado.');location.reload();});
}
