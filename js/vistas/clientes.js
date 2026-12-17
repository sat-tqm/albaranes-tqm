import { permisosCuenta, exigirPermisoCuenta } from '../cuentas.js';
import { AVISO_PERMISO } from '../permisos.js';
import { ventanasEnPagina } from '../ventanas.js';
import { estado } from '../estado.js';
import { planCliente } from './cliente-plan.js';
import { etiquetasCliente, botonesServicio, colorServicio, chipServicio, tieneServicio, ZONAS } from '../servicios.js';
import { sincronizar, guardarClienteGestion, idClienteReal } from '../m365.js';
import { listar, obtener, guardar, eliminar } from '../db.js';
import { escapar, campo, campoCorreos, area, formularioDatos, manejar, aviso } from '../utilidades.js';
import { tarjeta } from './albaranes.js';
export function camposCliente(c={}){return `<div class="campos">${campo('nombre','Nombre o razón social *',c.nombre,'text','required maxlength="180" autocomplete="organization"')}${campo('cif','CIF / NIF',c.cif)}${campo('direccion','Dirección',c.direccion)}${campo('poblacion','Población',c.poblacion)}${campo('telefono','Teléfono',c.telefono,'tel')}${campoCorreos('email','Correo electrónico',c.email)}${campo('contacto','Persona de contacto',c.contacto)}${area('notas','Notas',c.notas)}</div>`;}
export async function guardarCliente(form,original={}){await exigirPermisoCuenta('clientes');const datos=formularioDatos(form);datos.nombre=datos.nombre.trim();if(!datos.nombre)throw new Error('El nombre del cliente es obligatorio.');const ahora=new Date().toISOString();for(const k of ['horasIncluidas','salidasIncluidas'])if(datos[k]!==undefined)datos[k]=datos[k]===''?null:Number(datos[k]);return guardar('clientes',{...original,...datos,creado:original.creado||ahora,modificado:ahora});}
// Letra del separador: inicial sin acentos; «#» si empieza por número o símbolo.
export function letraCliente(nombre){const l=String(nombre||'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').charAt(0).toLocaleUpperCase('es');return /[A-ZÑ]/.test(l)?l:'#';}
export function telefonoLimpio(t){const n=String(t||'').replace(/[^\d+]/g,'').replace(/(?!^)\+/g,'');return n.replace(/\D/g,'').length>=6?n:'';}
// Fila de cliente en dos líneas (1.8.4): nombre grande arriba y, debajo y más pequeñas, las etiquetas de servicio; 📞 y ›.
// opcionales (1.8.41): etiquetas que algún cliente tiene sin servicio; en esas se marca «✓ Servicio» a quien sí lo tiene.
function filaCliente(c,opcionales=new Set()){const tel=telefonoLimpio(c.telefono),et=c.servicios||[],con=c.conServicio||[];
  return `<li class="fila-item fila-cliente"><a class="fila-enlace" href="#cliente/${escapar(c.id)}" title="${escapar([c.nombre,...et].join(' · '))}"><span class="fila-texto"><span class="fila-nombre">${escapar(c.nombre)}</span>${et.length?`<span class="fila-chips">${et.map(e=>chipServicio(e,escapar,opcionales.has(e)&&con.includes(e))).join('')}</span>`:''}</span>${c.pendiente?'<span class="fila-aviso" title="Pendiente de subir a Gestión TQM" aria-label="Pendiente de subir a Gestión TQM">⏳</span>':''}<span class="fila-flecha" aria-hidden="true">›</span></a>${tel?`<a class="fila-llamar" href="tel:${escapar(tel)}" aria-label="Llamar a ${escapar(c.nombre)}">📞</a>`:''}</li>`;}
export async function clientes(el){const permisos=await permisosCuenta();const gestion=estado.modo==='gestion';
  const [spServicios,spBonos,planes,meta]=await Promise.all(gestion?[listar('spServicios'),listar('spBonos'),[],obtener('spMeta',1)]:[[],[],listar('planes'),null]);const tipos=meta?.tiposServicio||{};
  // «Solo con servicio contratado» (1.8.40): cuenta solo los servicios con «Servicio: Sí» en Gestión (un TPV o una balanza sin mantenimiento no cuenta).
  const conColumna=!meta?.columnas?.Servicios||meta.columnas.Servicios.includes('Mantenimiento'),contratados=spServicios.filter(s=>tieneServicio(s,tipos,conColumna));
  const nombrePlan=id=>planes.find(p=>p.id===id)?.nombre;
  const datos=(await Promise.all([listar('clientes'),(gestion?listar('spClientes'):Promise.resolve([]))])).flatMap((filas,i)=>i?filas.map(c=>({id:'sp-'+c.id,nombre:c.Title||'',cif:c.NIF||'',telefono:c.Telefono||'',poblacion:c.Localidad||'',sp:true,pendiente:Boolean(c.pendiente),servicios:etiquetasCliente(c.id,spServicios,spBonos,tipos),conServicio:etiquetasCliente(c.id,contratados,spBonos,tipos)})):filas.map(c=>({...c,servicios:c.planId&&nombrePlan(c.planId)?[nombrePlan(c.planId)]:[]}))).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es',{sensitivity:'base'}));
  const botones=gestion?botonesServicio(tipos,datos.flatMap(c=>c.servicios)):[...new Set(datos.flatMap(c=>c.servicios))].sort((a,b)=>a.localeCompare(b,'es'));
  const activos=new Set();let soloServicio=gestion&&localStorage.getItem('clientesSoloServicio')==='1';const etiquetas=c=>soloServicio?(c.conServicio||[]):c.servicios;
  const opcionales=new Set(gestion?datos.flatMap(c=>c.servicios.filter(e=>!(c.conServicio||[]).includes(e))):[]);
  el.innerHTML=`<div class="barra-fija"><label class="campo" for="buscar-clientes"><span class="solo-lector">Buscar clientes</span><input class="buscador" id="buscar-clientes" type="search" placeholder="Buscar cliente, CIF, teléfono o servicio"></label>${botones.length?`<div class="filtro-servicios" role="group" aria-label="Filtrar por servicio">${botones.map(b=>{const [fondo,texto]=colorServicio(b);return `<button type="button" class="boton-servicio" data-servicio="${escapar(b)}" aria-pressed="false" style="--fondo:${fondo};--texto:${texto}">${escapar(b)} <small></small></button>`;}).join('')}</div>${gestion?`<label class="solo-servicio"><input type="checkbox" id="solo-servicio"${soloServicio?' checked':''}> Solo con servicio contratado</label>`:''}`:''}</div>
  <div class="encabezado encabezado-compacto"><div><h1>Clientes</h1><p id="cuenta-clientes">${datos.length} clientes</p></div><a class="btn primario pequeno boton-nuevo" id="nuevo-cliente" href="${gestion?'#cliente/sp-nuevo':'#cliente'}">+ Nuevo</a><div class="acciones"><button class="btn pequeno" id="actualizar-gestion">↻ Actualizar de Gestión</button><a class="btn pequeno" href="#horas">Control de horas</a></div></div><div id="lista-clientes"></div>`;
  el.querySelector('#nuevo-cliente').classList.toggle('oculto-ajuste',!permisos.clientes);el.querySelector('a[href="#horas"]').classList.toggle('oculto-ajuste',!permisos.horas);
  const pintar=()=>{const q=el.querySelector('input').value.toLocaleLowerCase('es');let letra=null;
    // Varios botones a la vez: clientes con cualquiera de los servicios marcados.
    el.querySelectorAll('[data-servicio]').forEach(b=>{b.querySelector('small').textContent=datos.filter(c=>etiquetas(c).includes(b.dataset.servicio)).length;});
    // Sin categoría marcada y con la casilla: todos los clientes que tienen algún servicio contratado (1.8.41).
    const filas=datos.filter(c=>(activos.size?etiquetas(c).some(e=>activos.has(e)):(!soloServicio||(c.conServicio||[]).length>0))&&`${c.nombre} ${c.cif} ${c.telefono} ${(c.servicios||[]).join(' ')}`.toLocaleLowerCase('es').includes(q));
    el.querySelector('#cuenta-clientes').textContent=filas.length===datos.length?`${datos.length} clientes`:`${filas.length} de ${datos.length} clientes`;
    const html=filas.map(c=>{const l=letraCliente(c.nombre),cab=l!==letra?`<li class="fila-grupo" role="presentation">${l}</li>`:'';letra=l;return cab+filaCliente(c,opcionales);}).join('');
    el.querySelector('#lista-clientes').innerHTML=html?'<ul class="filas">'+html+'</ul>':'<div class="vacio">'+(datos.length?'No hay clientes con estos criterios.':permisos.clientes?'No hay clientes. Pulsa + para añadir uno.':'No hay clientes.')+'</div>';
    if(!permisos.clientes)el.querySelectorAll('#lista-clientes a.fila-enlace').forEach(a=>{if(!a.getAttribute('href')?.startsWith('#cliente/sp-'))a.removeAttribute('href');});};
  el.querySelectorAll('[data-servicio]').forEach(b=>b.onclick=()=>{const v=b.dataset.servicio;if(activos.has(v))activos.delete(v);else activos.add(v);b.setAttribute('aria-pressed',String(activos.has(v)));pintar();});
  const casilla=el.querySelector('#solo-servicio');if(casilla)casilla.onchange=()=>{soloServicio=casilla.checked;localStorage.setItem('clientesSoloServicio',soloServicio?'1':'0');pintar();};
  el.querySelector('#actualizar-gestion').hidden=!gestion;el.querySelector('#actualizar-gestion').onclick=async()=>{try{await sincronizar();await clientes(el);}catch(e){aviso(e.message,true);}};el.querySelector('input').oninput=pintar;pintar();}
export async function cliente(el,id){const permisos=await permisosCuenta();if(!id?.startsWith('sp-')&&!permisos.clientes){aviso(AVISO_PERMISO,true);location.hash='albaranes';return;}if(id?.startsWith('sp-')){await fichaGestion(el,id.slice(3),permisos);return;}const c=id?await obtener('clientes',id):{};if(!c)throw new Error('No se encuentra el cliente.');const documentos=id?(await listar('albaranes')).filter(a=>!a.eliminadoGestion&&a.clienteId===Number(id)).sort((a,b)=>b.id-a.id):[];el.innerHTML=`<a class="volver" href="#clientes">← Clientes</a><div class="encabezado"><h1>${id?'Ficha del cliente':'Nuevo cliente'}</h1></div><form><section class="panel">${camposCliente(c)}<div class="acciones"><button class="btn primario" type="submit">Guardar cliente</button>${id?'<button class="btn peligro" type="button" id="borrar-cliente">Eliminar</button>':''}</div></section></form>${id?`<div id="albaranes-cliente"><h2>Sus albaranes · ${documentos.length}</h2><div class="rejilla">${documentos.map(a=>tarjeta(a,permisos.importes)).join('')||'<p class="vacio">Este cliente todavía no tiene albaranes.</p>'}</div><div class="acciones"><a class="btn" href="#editor/cliente-${c.id}">Crear albarán para este cliente</a></div></div>`:''}`;const plan=document.createElement('div');el.append(plan);await planCliente(plan,c,el.querySelector('form'));manejar(el.querySelector('form'),async()=>{const nuevo=await guardarCliente(el.querySelector('form'),c);aviso('Cliente guardado.');if(id)location.hash='clientes';else location.hash=`cliente/${nuevo}`;});const borrar=el.querySelector('#borrar-cliente');if(borrar)borrar.onclick=async()=>{if(!confirm('¿Eliminar este cliente? Esta acción no se puede deshacer.'))return;try{await exigirPermisoCuenta('clientes');await eliminar('clientes',id);aviso('Cliente eliminado.');location.hash='clientes';}catch(e){aviso(e.message,true);}};return fichaEnVentanas(el,c,documentos);}

// ---------- Clientes de Gestión TQM (1.8.1): crear y corregir desde el móvil ----------
// Mismas columnas que la lista Clientes de Gestión. El nombre comercial de un cliente que ya existe solo se cambia en Gestión.
// Número para WhatsApp (wa.me): solo dígitos, con 34 delante si es un móvil o fijo español de 9 cifras.
export const whatsapp=t=>{let d=String(t||'').split(/[\/,;]| y /)[0].replace(/[^\d+]/g,'');if(d.startsWith('+'))d=d.slice(1);else if(d.startsWith('00'))d=d.slice(2);else if(/^[6-9]\d{8}$/.test(d))d='34'+d;return /^\d{10,15}$/.test(d)?d:'';};
export function camposClienteSp(c={},{nuevo=false,editable=true}={}){const ro=editable?'':' readonly';
  return `<div class="campos">${campo('Title','Nombre comercial *',c.Title,'text',nuevo?'required maxlength="255" autocomplete="organization"':'readonly')}${nuevo||!editable?'':'<p class="nota ancho">El nombre comercial se cambia en Gestión TQM.</p>'}${campo('NIF','NIF / CIF',c.NIF,'text','maxlength="40"'+ro)}${campo('Telefono','Teléfono',c.Telefono,'tel','maxlength="60"'+ro)}${campoCorreos('Email','Correo electrónico',c.Email,{soloLectura:!editable})}${campo('Contacto','Persona de contacto',c.Contacto,'text','maxlength="255"'+ro)}${campo('Direccion','Dirección',c.Direccion,'text','maxlength="255"'+ro)}${campo('Localidad','Localidad',c.Localidad,'text','maxlength="255"'+ro)}<label class="campo">Zona (desplazamiento)<select name="Zona"${editable?'':' disabled'}><option value="">Sin zona</option>${ZONAS.map(z=>`<option ${z===c.Zona?'selected':''}>${z}</option>`).join('')}</select></label>${editable?area('Notas','Notas',c.Notas):(c.Notas?`<div class="campo ancho"><span>Notas</span><p class="nota">${escapar(c.Notas)}</p></div>`:'')}</div>`;}
const normal=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/\b(s\.?l\.?u?|s\.?a\.?|sociedad limitada|bar|restaurante|cafeteria)\b/g,' ').replace(/[^a-z0-9ñ]+/g,' ').trim();
// Clientes que ya existen y se parecen al que se va a crear: mismo NIF, mismo teléfono o nombre que contiene al otro.
export function clientesParecidos(datos,lista){const n=normal(datos.Title),nif=String(datos.NIF||'').replace(/[^a-z0-9]/gi,'').toUpperCase(),tel=String(datos.Telefono||'').replace(/\D/g,'').slice(-9);
  return lista.filter(c=>{const cn=normal(c.Title),cnif=String(c.NIF||'').replace(/[^a-z0-9]/gi,'').toUpperCase(),ctel=String(c.Telefono||'').replace(/\D/g,'').slice(-9);
    return (nif.length>=8&&cnif===nif)||(tel.length>=9&&ctel===tel)||(n.length>=4&&cn.length>=4&&(cn.includes(n)||n.includes(cn)));}).slice(0,5);}
// Crear: si hay parecidos, los enseña la primera vez y crea al volver a pulsar. Devuelve el id nuevo o null si se ha parado.
async function crearClienteSp(form){const datos=formularioDatos(form);const lista=await listar('spClientes');const parecidos=clientesParecidos(datos,lista);const caja=form.querySelector('.parecidos');
  if(parecidos.length&&form.dataset.confirmado!=='1'){form.dataset.confirmado='1';caja.innerHTML=`<p><b>¿Es alguno de estos?</b> Ya están en Gestión TQM:</p><ul>${parecidos.map(c=>`<li><a href="#cliente/sp-${escapar(c.id)}">${escapar(c.Title)}</a>${c.NIF?' · '+escapar(c.NIF):''}${c.Telefono?' · '+escapar(c.Telefono):''}</li>`).join('')}</ul><p>Si es otro cliente, pulsa «Crear cliente» otra vez.</p>`;caja.hidden=false;caja.scrollIntoView({block:'nearest'});return null;}
  const {id}=await guardarClienteGestion(null,datos);aviso(navigator.onLine?'Cliente creado en Gestión TQM.':'Cliente creado. Se subirá a Gestión TQM cuando haya cobertura.');return id;}
async function fichaGestion(el,id,permisos){const nuevo=id==='nuevo';if(nuevo&&!permisos.clientes){aviso(AVISO_PERMISO,true);location.hash='clientes';return;}
  if(!nuevo&&idClienteReal(id)!==id&&!(await obtener('spClientes',id))){location.replace('#cliente/sp-'+idClienteReal(id));return;}
  const c=nuevo?{}:await obtener('spClientes',id);if(!c)throw new Error('No se encuentra el cliente.');
  const [spServicios,spBonos,meta]=await Promise.all([listar('spServicios'),listar('spBonos'),obtener('spMeta',1)]);const et=nuevo?[]:etiquetasCliente(c.id,spServicios,spBonos,meta?.tiposServicio||{});
  const tel=telefonoLimpio(c.Telefono),dir=[c.Direccion,c.Localidad].filter(Boolean).join(', '),editable=permisos.clientes;
  el.innerHTML=`<a class="volver" href="#clientes">← Clientes</a><div class="encabezado encabezado-compacto"><div><h1>${nuevo?'Nuevo cliente':escapar(c.Title)}</h1><p>${nuevo?'Se crea en Gestión TQM':c.pendiente?'⏳ Cambios pendientes de subir a Gestión TQM':'Ficha de Gestión TQM'}</p></div></div>
  ${et.length?`<div class="ficha-chips">${et.map(e=>chipServicio(e,escapar)).join('')}</div>`:''}
  ${nuevo?'':`<div class="acciones-rapidas">${tel?`<a class="btn" href="tel:${escapar(tel)}">📞 Llamar</a>`:''}${whatsapp(tel)?`<a class="btn whatsapp" target="_blank" rel="noopener" href="https://wa.me/${whatsapp(tel)}">💬 WhatsApp</a>`:''}${c.Email?`<a class="btn" href="mailto:${escapar(c.Email)}">✉ Email</a>`:''}${dir?`<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(dir)}">📍 Cómo llegar</a>`:''}<a class="btn primario" href="#editor/sp-${escapar(c.id)}">+ Albarán</a></div>`}
  <form id="form-cliente-sp"><section class="panel"><h2>Datos del cliente</h2><div class="parecidos aviso-parecidos" hidden></div>${camposClienteSp(c,{nuevo,editable})}${editable?`<div class="acciones"><button class="btn primario" type="submit">${nuevo?'Crear cliente':'Guardar cambios'}</button></div>`:''}</section></form>${nuevo?'':'<div id="plan-cliente"></div>'}`;
  const form=el.querySelector('form');form.oninput=()=>{delete form.dataset.confirmado;};
  if(editable)manejar(form,async()=>{await exigirPermisoCuenta('clientes');
    if(nuevo){const nid=await crearClienteSp(form);if(nid)location.hash='cliente/sp-'+nid;return;}
    const {cambios}=await guardarClienteGestion(c.id,formularioDatos(form));if(!Object.keys(cambios).length){aviso('No hay cambios que guardar.');return;}
    aviso(navigator.onLine?'Cambios guardados en Gestión TQM.':'Cambios guardados. Se subirán a Gestión TQM cuando haya cobertura.');await fichaGestion(el,c.id,permisos);});
  if(!nuevo)await planCliente(el.querySelector('#plan-cliente'),c,null,true);}
// Alta rápida desde Nuevo albarán. Devuelve al albarán la entrada de agenda {id,nombre,cif,sp}.
export function clienteRapido(alGuardar,nombreInicial=''){const gestion=estado.modo==='gestion';const dialogo=document.createElement('dialog');dialogo.className='dialogo-cliente';
  dialogo.innerHTML=`<h2>Nuevo cliente</h2><form>${gestion?'<div class="parecidos aviso-parecidos" hidden></div>'+camposClienteSp({Title:nombreInicial},{nuevo:true}):camposCliente({nombre:nombreInicial})}<div class="acciones"><button class="btn" type="button" id="cancelar-cliente">Cancelar</button><button class="btn primario" type="submit">${gestion?'Crear cliente':'Guardar cliente'}</button></div></form>`;
  document.body.append(dialogo);const form=dialogo.querySelector('form');form.oninput=()=>{delete form.dataset.confirmado;};dialogo.querySelector('#cancelar-cliente').onclick=()=>dialogo.close();dialogo.addEventListener('close',()=>dialogo.remove());
  manejar(form,async()=>{await exigirPermisoCuenta('clientes');
    if(gestion){const nid=await crearClienteSp(form);if(!nid)return;const x=await obtener('spClientes',nid);await alGuardar({id:'sp-'+nid,nombre:x.Title||'',cif:x.NIF||'',sp:true});dialogo.close();return;}
    const id=await guardarCliente(form);await alGuardar(await obtener('clientes',id));dialogo.close();aviso('Cliente creado.');});
  dialogo.showModal();setTimeout(()=>form.querySelector(nombreInicial?'[name=NIF],[name=cif]':'input')?.focus(),50);return ()=>{if(dialogo.isConnected){dialogo.close();dialogo.remove();}};}

// Ficha del cliente en ventanas: datos, plan, bonos y albaranes, cada uno en su pantalla.
function fichaEnVentanas(el,c,documentos){
  const form=el.querySelector('form'),datos=form?.querySelector('section.panel');if(!form||!datos||!c.id)return; // Un cliente nuevo es corto: sin ventanas.
  // Los botones de guardar salen del panel de datos para servir también al plan (es el mismo formulario).
  const acciones=datos.querySelector('.acciones');if(acciones)form.append(acciones);
  if(!datos.querySelector('h2'))datos.insertAdjacentHTML('afterbegin','<h2>Datos del cliente</h2>');
  const conTitulo=(raiz,re)=>[...raiz.querySelectorAll('section.panel')].find(p=>re.test(p.querySelector('h2')?.textContent||''))||null;
  const valor=n=>form.elements[n]?.value?.trim()||'';
  const apartados=[
    {clave:'datos',titulo:'Datos del cliente',fijos:true,nodo:()=>datos,resumen:()=>[valor('nombre')||'Sin nombre',valor('poblacion'),valor('telefono')].filter(Boolean).join(' · ')},
    {clave:'plan',titulo:'Plan contratado',fijos:true,nodo:()=>conTitulo(el,/^Plan contratado/),resumen:()=>{const s=form.elements.planId;if(!s)return 'Viene de Gestión TQM';const plan=s.value?s.selectedOptions[0].textContent:'Sin plan';const h=valor('horasIncluidas');return plan+(h?` · ${h} h propias`:'');}},
    {clave:'bonos',titulo:'Bonos del cliente',nodo:()=>conTitulo(el,/^Bonos/),resumen:()=>{const n=conTitulo(el,/^Bonos/)?.querySelectorAll('[data-bono]').length||0;return n?`${n} ${n===1?'bono':'bonos'}`:'Sin bonos';}},
    {clave:'albaranes',titulo:'Sus albaranes',nodo:()=>el.querySelector('#albaranes-cliente'),resumen:()=>{const n=documentos.length,p=documentos.filter(a=>a.estado!=='firmado').length;return n?`${n} ${n===1?'albarán':'albaranes'}${p?` · ${p} sin firmar`:''}`:'Sin albaranes';}}
  ];
  return ventanasEnPagina(el,{apartados,antesDe:form,fijos:acciones?[acciones]:[],volverTexto:'‹ Ficha del cliente'});
}
