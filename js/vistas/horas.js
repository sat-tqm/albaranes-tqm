import { permisosCuenta } from '../cuentas.js';
import { estado } from '../estado.js';
import { listar } from '../db.js';
import { controlCliente, tarjetaHoras, tarjetaMini } from '../horas.js';
import { escapar, fecha, decimal } from '../utilidades.js';
import { colorServicio } from '../servicios.js';
export async function vistaHoras(el,id){const permisos=await permisosCuenta();const clientes=estado.modo==='gestion'?await listar('spClientes'):(await listar('clientes')).map(c=>({...c,Title:c.nombre}));const controles=await Promise.all(clientes.map(async c=>({c,control:await controlCliente(c.id)})));// 1.8.9: solo clientes con horas que vigilar: bono de horas o contrato con horas incluidas (Estándar…). Básico, TPV, Balanza o CCTV sin horas no salen.
  const conHoras=c=>c.contratos.filter(s=>s.horas>0);
  const filas=controles.filter(x=>x.control.bono||conHoras(x.control).length).sort((a,b)=>Math.min(a.control.bono?.libres??Infinity,...conHoras(a.control).map(s=>s.libres))-Math.min(b.control.bono?.libres??Infinity,...conHoras(b.control).map(s=>s.libres)));
  if(id){const x=filas.find(x=>String(x.c.id)===String(id));if(!x)throw new Error('Este cliente no tiene horas disponibles en la caché.');const b=x.control.bono;const inicio=b?Math.floor(b.consumido/b.total+1e-9)*b.total:0;let acumuladas=0;const actuales=b?b.ligados.filter(a=>{acumuladas+=Number(a.Horas)||0;return acumuladas>inicio;}):[];el.innerHTML=`<a class="volver" href="#horas">← Horas</a><h1>${escapar(x.c.Title)}</h1>${tarjetaHoras(x.control,permisos.importes)}<a class="btn primario" href="#editor/${estado.modo==='gestion'?'sp-':'cliente-'}${escapar(id)}">Crear albarán</a><h2>Albaranes del bono en curso</h2>${actuales.map(a=>`<article class="panel"><strong>${escapar(a.Title||a.id)}</strong><p>${fecha(a.Fecha)} · ${decimal(a.Horas)} h ${a.pendiente?'· Pendiente de subir':''}</p></article>`).join('')||'<p>No hay albaranes en este bono.</p>'}`;return;}
  // Filtros arriba: Todos · Bono · el plan con horas (normalmente «Estándar»). Cada caja enseña lo del filtro elegido.
  const planes=[...new Set(filas.flatMap(x=>conHoras(x.control).map(s=>String(s.plan?.plan||s.Modalidad||'Contrato').trim())))];
  const nombrePlan=planes.length===1?planes[0]:'Contrato con horas';
  const grupos=[['todos','Todos',filas],['bono','Bono',filas.filter(x=>x.control.bono)],['contrato',nombrePlan,filas.filter(x=>conHoras(x.control).length)]];
  let filtro=sessionStorage.getItem('tqm-filtro-horas')||'todos';if(!grupos.some(g=>g[0]===filtro))filtro='todos';
  const caja=x=>{const control=filtro==='bono'?{...x.control,contratos:[]}:filtro==='contrato'?{...x.control,bono:null,contratos:conHoras(x.control)}:{...x.control,contratos:conHoras(x.control)};return `<a class="tarjeta tarjeta-mini" href="#horas/${escapar(x.c.id)}"><h2>${escapar(x.c.Title)}</h2>${tarjetaMini(control)}</a>`;};
  const pintar=()=>{const lista=grupos.find(g=>g[0]===filtro)[2];
    el.innerHTML=`<h1>Control de horas</h1><p>Clientes con bono o con horas incluidas en su servicio. Ordenados por menos horas libres.</p>${filas.length?`<div class="filtro-servicios" role="group" aria-label="Filtrar clientes">${grupos.map(([k,t,l])=>{const [fondo,texto]=colorServicio(k==='todos'?'Todos':t);return `<button type="button" class="boton-servicio" data-filtro="${k}" aria-pressed="${k===filtro}" style="--fondo:${fondo};--texto:${texto}">${escapar(t)} <small>${l.length}</small></button>`;}).join('')}</div>`:''}<div class="rejilla rejilla-horas">${lista.map(caja).join('')||(filas.length?'<p class="nota">Ningún cliente en este grupo.</p>':'<p class="nota">Ningún cliente tiene bono ni horas incluidas. Actualiza los datos desde Gestión TQM o activa la demostración en Ajustes.</p>')}</div>`;
    el.querySelectorAll('[data-filtro]').forEach(b=>b.onclick=()=>{filtro=b.dataset.filtro;sessionStorage.setItem('tqm-filtro-horas',filtro);pintar();});};
  pintar();
}
