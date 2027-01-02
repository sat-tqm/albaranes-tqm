import { escanearEtiqueta, cerrarLector } from '../escaner.js';
// 17/12/2026: importe propio del perfil externo, separado de los importes del cliente.
import { esExterno } from '../permisos.js';
import { recuadroTecnico, tarifasTecnico } from '../externo.js';
import { normalizarPerfil } from '../permisos.js';
import { articulosGestion } from '../m365.js';
import { pedirLineaAlbaran, pedirTexto } from '../dialogos.js';
import { AVISO_PERMISO } from '../permisos.js';
import { tecnicoCuenta, perfilCuenta, permisosCuenta, exigirPermisoCuenta, AVISO_SERIE } from '../cuentas.js';
import { estado } from '../estado.js';
import { config, idClienteReal, guardarTarifaGestion } from '../m365.js';
import { opcionesVariables, controlCliente, tarjetaHoras, saldoCliente, propuestaHoras, avisoHoras, saldoBono, calcularCobro, resumenCobro, tipoCobroVisible, precioTarifa, esPorKm } from '../horas.js';
import { listar, obtener, guardar, guardarAlbaran, leerTecnicos } from '../db.js';
import { escapar, campo, area, hoy, horas, htmlTotales, precioVisible, importeVisible, textoLinea, moneda, redondear, comprimirImagen, aviso, manejar, decimal } from '../utilidades.js';
import { clienteRapido } from './clientes.js';
import { usarCamaraPropia, hacerFotoCamara } from '../camara.js';
import { etiquetasCliente, chipServicio, desplazamientoDeZona, botonesServicio, colorServicio } from '../servicios.js';
const esVariable=v=>v==='manoobra'||String(v||'').startsWith('var-');
export async function editor(el,parametro){
  const permisos=await permisosCuenta(),externo=esExterno(await perfilCuenta()),tarifasPropias=externo?tarifasTecnico(await obtener('spMeta',1)):null;const [empresa,tarifas,agenda]=await Promise.all([obtener('empresa',1),listar('actuaciones'),Promise.all([listar('clientes'),(estado.modo==='gestion'?listar('spClientes'):Promise.resolve([]))]).then(([locales,sp])=>locales.concat(sp.map(c=>({id:'sp-'+c.id,nombre:c.Title||'',cif:c.NIF||'',telefono:c.Telefono||'',sp:true}))))]);
  const duplicado=parametro?.startsWith('duplicar-');const clienteInicial=parametro?.startsWith('cliente-');const spInicial=parametro?.startsWith('sp-');const id=parametro&&!clienteInicial&&!spInicial?Number(parametro.replace('duplicar-','')):null;
  let original=id?await obtener('albaranes',id):null;if(original?.eliminadoGestion&&!duplicado)throw new Error('Este albarán está eliminado en Gestión TQM. Puedes duplicarlo desde el detalle.');if(original?.soloLectura)throw new Error('Albarán de otro técnico: solo lectura.');if(id&&!original)throw new Error('No se encuentra el albarán.');
  if(original?.estado==='firmado'&&!duplicado&&!permisos.editarFirmados){aviso(AVISO_PERMISO,true);location.hash='albaranes';return;}
  const identidad=await tecnicoCuenta();if(estado.cuenta&&estado.modo==='gestion'&&(!original||duplicado)&&!identidad){el.innerHTML=`<h1>Nuevo albarán</h1><p class="nota">${AVISO_SERIE}</p><a class="btn" href="#albaranes">Ver mis albaranes</a>`;return;}
  if(original?.estado==='firmado'&&!duplicado&&!confirm('Este albarán está firmado. Si guardas cambios se borrará la firma y pasará a pendiente. ¿Continuar con la edición?')){location.hash=`detalle/${id}`;return;}
  const a=original?{...original}: {fecha:hoy(),horaInicio:'',horaFin:'',tecnico:empresa.tecnicoPorDefecto,trabajoRealizado:'',observaciones:'',clienteId:spInicial?parametro:clienteInicial?Number(parametro.replace('cliente-','')):''};
  if(duplicado){delete a.eliminadoGestion;delete a.id;delete a.uid;delete a.soloLectura;delete a.spAlbaranId;delete a.subidoEn;delete a.estadoSubida;delete a.pdfSharePointUrl;delete a.pdfOneDriveUrl;delete a.enviadoOficina;delete a.horasRestantesBono;delete a.manoObraCortesia;a.horasComputar=0;a.fecha=hoy();a.horaInicio='';a.horaFin='';a.firma=null;a.estado='pendiente';}
  if(estado.cuenta&&(!original||duplicado))a.tecnico=identidad?.nombre||estado.cuenta.nombre;
  const categorias=empresa.categoriasTarifa||[],uso=t=>categorias.find(c=>String(c.id)===String(t.categoriaId))?.uso,activas=tarifas.filter(t=>t.activa&&!t.variable),variables=opcionesVariables(tarifas,{administradas:empresa.tarifasVariables,guardada:a.manoObra});
  // 1.8.6: categorías «con contrato» separadas. Cliente con contrato → solo tarifas de esas categorías; sin contrato → solo las normales.
  const esContrato=t=>!!categorias.find(c=>String(c.id)===String(t?.categoriaId))?.contrato,enGrupo=t=>esContrato(t)===!!control.tarifaContrato,
    // 1.8.22: si el grupo (con o sin contrato) no tiene ninguna tarifa de ese uso, se ofrecen las del otro grupo: nunca un desplegable vacío.
    faltaGrupo=u=>!activas.some(x=>uso(x)===u&&enGrupo(x)),deGrupo=t=>enGrupo(t)||faltaGrupo(uso(t)),claveT=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const equivalente=(id,u)=>{const t=tarifas.find(x=>String(x.id)===String(id));if(!t||deGrupo(t))return t?t.id:id;const o=activas.find(x=>uso(x)===u&&enGrupo(x)&&claveT(x.nombre)===claveT(t.nombre))||(t.zona?activas.find(x=>uso(x)===u&&enGrupo(x)&&claveT(x.zona)===claveT(t.zona)):null);return o?o.id:'';};
  // 1.8.26: cada línea sabe si es actuación o material (las antiguas, por la categoría de su tarifa; sin tarifa, material).
  const tipoLinea=l=>l.tipo||(l.actuacionId&&uso(tarifas.find(t=>String(t.id)===String(l.actuacionId))||{})!=='otros'?'actuacion':'material');
  let lineas=structuredCloneSeguro(a.lineas||[]).filter(l=>!l.auto).map(l=>({...l,tipo:tipoLinea(l),precio:l.precioSinCargo??l.precio})),fotos=structuredCloneSeguro(a.fotos||[]),ocupado=false,cerrado=false,modificado=false,limpiarModal;
  const tecnicosElegibles=await listaTecnicos(empresa);
  el.innerHTML=`<a class="volver" href="${original&&!duplicado?`#detalle/${id}`:'#albaranes'}">← ${original&&!duplicado?'Detalle del albarán':'Albaranes'}</a><div class="encabezado"><div><h1>${duplicado?'Duplicar albarán':id?'Editar albarán':'Nuevo albarán'}</h1><p>${id&&!duplicado?escapar(a.numero||'Borrador · el número se asignará al firmar'):estado.modo==='gestion'&&estado.cuenta?'El número se asignará al firmar.':'El número se asignará al guardar.'}</p></div></div>${original?.estado==='firmado'&&!duplicado?'<p class="nota">Al guardar se eliminará la firma anterior y el albarán quedará pendiente.</p>':''}<form id="editor-albaran"><section class="panel" id="control-horas" aria-live="polite"></section><section class="panel"><h2>01 · Cliente y servicio</h2><div class="campos"><div class="campo ancho campo-cliente"><label for="abrir-clientes">Cliente *</label><select name="clienteId" id="clienteId" class="selector-oculto" required tabindex="-1" aria-hidden="true"></select><button type="button" class="selector-cliente" id="abrir-clientes" aria-haspopup="dialog"></button><dialog id="ventana-clientes" class="ventana-clientes" aria-label="Elegir cliente"><div class="ventana-clientes-cabecera"><button type="button" class="volver" id="cerrar-clientes" aria-label="Volver sin elegir cliente">← Volver</button><input id="buscar-cliente" type="search" placeholder="${externo?'Nombre o teléfono':'Nombre, CIF o teléfono'}" aria-label="Buscar cliente" autocomplete="off" enterkeyhint="search">${permisos.clientes?'<button type="button" class="btn icono-ventana" id="nuevo-cliente-ventana" aria-label="Nuevo cliente" title="Nuevo cliente">+</button>':''}</div><div class="filtro-servicios" id="filtro-clientes" role="group" aria-label="Filtrar clientes por servicio"></div><button type="button" class="btn crear-busqueda" id="crear-desde-busqueda" hidden></button><div class="lista-panel" id="lista-clientes-ventana" role="listbox" aria-label="Clientes"></div></dialog><div id="servicios-elegido" class="servicios-elegido" aria-live="polite"></div><div id="saldo-cliente" class="saldo-cliente" aria-live="polite"></div></div>${campo('fecha','Fecha *',a.fecha,'date','required min="2000-01-01" max="9999-12-31"')}${selectorTecnico(tecnicosElegibles,a.tecnico,Boolean(original&&!duplicado))}<div class="campo"><label for="horaInicio">Hora de inicio</label><div class="fila"><input type="time" id="horaInicio" name="horaInicio" value="${escapar(a.horaInicio)}"><button type="button" class="btn pequeno" data-ahora="horaInicio">Ahora</button></div></div><div class="campo"><label for="horaFin">Hora de fin</label><div class="fila"><input type="time" id="horaFin" name="horaFin" value="${escapar(a.horaFin)}"><button type="button" class="btn pequeno" data-ahora="horaFin">Ahora</button></div></div><p id="horas" class="nota campo ancho" aria-live="polite"></p>${area('trabajoRealizado','Trabajo realizado',a.trabajoRealizado)}</div></section><section class="panel"><h2>02 · ${permisos.articulos?'Actuaciones y materiales':'Actuaciones'}</h2><div class="anadir-lineas"><button type="button" class="btn pequeno" id="abrir-actuacion">+ Actuación</button>${permisos.articulos?'<button type="button" class="btn pequeno" id="abrir-material">+ Material</button>':''}${permisos.articulos&&estado.modo==='gestion'?'<button type="button" class="btn pequeno" id="escanear-etiqueta">🔎 Escanear etiqueta</button>':''}</div><div id="lineas"></div><div id="totales" aria-live="polite"></div></section><section class="panel"><h2>03 · Fotos del servicio</h2><div class="botones-foto"><label class="btn" for="archivos-foto">📷 Hacer foto<input id="archivos-foto" type="file" accept="image/*" capture="environment" class="solo-lector"></label><label class="btn" for="archivos-galeria">📎 Elegir archivo<input id="archivos-galeria" type="file" accept="image/*" multiple class="solo-lector"></label></div><p class="muted"><small>Se guardan en este dispositivo, ajustadas a un máximo de 1600 px.</small></p><div id="fotos" class="fotos"></div></section><section class="panel"><h2>04 · Observaciones</h2>${area('observaciones','Información adicional',a.observaciones)}</section><div id="importe-tecnico" aria-live="polite"></div><p id="aviso-apertura-anio" class="nota" aria-live="polite" hidden></p><div id="aviso-guardar" class="aviso-facturacion" aria-live="polite" hidden></div><div class="acciones guardar-fijo"><button class="btn" type="submit" name="accion" value="guardar">Guardar</button><button class="btn primario" type="submit" name="accion" value="firmar">Firmar y enviar</button></div></form>`;
  const form=el.querySelector('form'),selector=el.querySelector('#clienteId');let seleccionado=a.spClienteId?'sp-'+a.spClienteId:String(a.clienteId||'');let control={bono:null,contratos:[]},revisionSaldo=0,cargandoControl=false,recalcular=()=>{};
  // 17/12/2026 · 1.8.38: el redondeo sigue el cobro real; se conservan las horas guardadas o escritas a mano al cambiar de cobro.
  let horasManuales=!!(original&&!duplicado&&a.horasComputar!==undefined),ultimoBono;
  const cobraBono=()=>{const v=form.elements.actuacionId?.value;return calcularCobro({control,sinCargo:!!form.elements.sinCargo?.checked,manoObra:esVariable(v)?{}:undefined,preferencia:v==='bono'?'Bono':form.elements.preferencia?.value,servicioId:form.elements.servicioId?.value,tipoTrabajo:control.contratos.some(c=>c.actuaciones>0)?(v==='cctv'?'Actuacion':'Normal'):undefined}).tipoCobro==='Bono';};
  const proponerHoras=()=>propuestaHoras(form.elements.horaInicio.value,form.elements.horaFin.value,{bono:cobraBono()});
  const ajustarPasoHoras=()=>{const h=form.elements.horasComputar,bono=cobraBono(),serv=form.elements.actuacionId?.value==='cctv';if(h){h.step=serv?1:bono?0.5:0.25;if(!serv&&ultimoBono!==bono&&!horasManuales)h.value=proponerHoras();}ultimoBono=bono;};
  form.addEventListener('input',e=>{if(e.target.name==='horasComputar')horasManuales=true;});
  // El aviso usa la copia local de Gestión y no interviene en guardar ni firmar.
  let revisionApertura=0;
  const pintarAvisoAnio=async()=>{const revision=++revisionApertura,nodo=el.querySelector('#aviso-apertura-anio'),anio=Number(form.elements.fecha.value.slice(0,4)),meta=estado.modo==='gestion'?await obtener('spMeta',1):null;if(cerrado||revision!==revisionApertura)return;const mostrar=!externo&&estado.modo==='gestion'&&anio>=2027&&(meta?.aperturaAnio==null||meta.aperturaAnio<anio);nodo.hidden=!mostrar;nodo.textContent=mostrar?`La oficina aún no ha abierto el año ${anio} en Gestión TQM: los precios pueden ser los del año anterior. Pulsa Sincronizar cuando la oficina lo abra.`:'';};
  const actualizarAvisoAnio=()=>pintarAvisoAnio().catch(e=>aviso(e.message,true));
  form.elements.fecha.addEventListener('input',actualizarAvisoAnio);form.elements.fecha.addEventListener('change',actualizarAvisoAnio);
  window.addEventListener('gestion-actualizada',actualizarAvisoAnio);await pintarAvisoAnio();
  let elegirZona=!a.desplazamientoId&&!(original&&!duplicado);
  // 1.8.6: las líneas de tarifa con precio «con contrato» siguen siempre al cliente elegido (se define tras pintarLineas).
  // 1.8.23: también al reabrir un albarán sin firmar: solo los firmados conservan la tarifa con la que se hicieron.
  let ajustarPreciosCliente=()=>{},repreciar=!(original&&!duplicado)||original.estado!=='firmado',porDefecto=false,actuacionElegida=!!a.actuacionId||!!a.manoObra;
  form.addEventListener('change',e=>{if(e.target.name==='actuacionId')actuacionElegida=true;});
  const actualizarControl=async()=>{
    const turno=++revisionSaldo,cobro=el.querySelector('#control-horas');
    const prev={cortesiaObra:form.elements.manoObraCortesia?.checked,cortesia:form.elements.salidaCortesia?.checked,precioManoObra:form.elements.precioManoObra?.value,horas:form.elements.horasComputar?.value,actuacion:form.elements.actuacionId?.value,desplazamiento:form.elements.desplazamientoId?.value,sinCargo:form.elements.sinCargo?.checked,servicio:form.elements.servicioId?.value,preferencia:form.elements.preferencia?.value,km:form.elements.kmDesplazamiento?.value};
    cargandoControl=true;form.querySelectorAll('[type=submit]').forEach(b=>b.disabled=true);
    try{const nuevo=seleccionado?await controlCliente(seleccionado.replace(/^sp-/,''),duplicado?null:original?.id,new Date(form.elements.fecha.value+'T12:00:00')):{bono:null,contratos:[]};if(turno!==revisionSaldo||cerrado)return;control=nuevo;ajustarPreciosCliente();
      const opciones=(ts,valor)=>ts.map(t=>`<option value="${escapar(t.id)}" ${String(t.id)===String(valor)?'selected':''}>${escapar(t.nombre)} · ${permisos.importes?moneda(precioTarifa(t,control.tarifaContrato))+'/':''}${escapar(t.unidad)}</option>`).join('');
      // Al elegir el cliente (o en un albarán nuevo), el desplazamiento de su zona se pone solo.
      let porZona=null;if(elegirZona&&seleccionado.startsWith('sp-')){const cli=await obtener('spClientes',idClienteReal(seleccionado.slice(3)));porZona=desplazamientoDeZona(activas.filter(t=>uso(t)==='desplazamiento'&&deGrupo(t)),cli?.Zona);if(turno!==revisionSaldo||cerrado)return;}
      const sinEquivalente=[],fijar=(v,u)=>{if(!repreciar||v===undefined||v===null||v==='')return v;const eq=equivalente(v,u);if(eq===''){const t=tarifas.find(x=>String(x.id)===String(v));if(t&&(u!=='manoObra'||actuacionElegida))sinEquivalente.push(t.nombre);}return eq;};
      // En un albarán ya hecho (sin cambiar de cliente) se conserva lo guardado aunque sea de la otra categoría.
      const guardada=t=>!repreciar&&(String(t.id)===String(a.actuacionId)||String(t.id)===String(a.desplazamientoId));
      const listaAct=activas.filter(t=>uso(t)==='manoObra'&&(deGrupo(t)||guardada(t))),listaDesp=activas.filter(t=>uso(t)==='desplazamiento'&&(deGrupo(t)||guardada(t)));
      // 1.8.14: cliente con servicio CCTV: «Actuación» ofrece también CCTV (se computa en Nº de servicios). Por defecto, la normal.
      const cctv=control.contratos.find(c=>c.actuaciones>0),nombreCctv=cctv?(cctv.plan?.plan||cctv.Modalidad||'CCTV'):'';
      // 1.8.24: cliente con bono y horas libres: «Actuación» trae «Bono · quedan X h», elegida por defecto. Con el bono gastado, las tarifas con contrato.
      const bonoLibre=control.bono?.libres>0;
      let actElegida=esVariable(prev.actuacion)?prev.actuacion:prev.actuacion===undefined&&a.manoObra?(a.manoObra.tarifaId?'var-'+a.manoObra.tarifaId:'manoobra'):cctv&&(prev.actuacion==='cctv'||(prev.actuacion===undefined&&!!original&&!duplicado&&a.tipoTrabajo==='Actuacion'))?'cctv':bonoLibre&&(prev.actuacion==='bono'||porDefecto||prev.actuacion===undefined&&(!(original&&!duplicado)||a.tipoCobro==='Bono'))?'bono':fijar(prev.actuacion==='cctv'||prev.actuacion==='bono'?undefined:prev.actuacion??a.actuacionId,'manoObra');porDefecto=false;if(!esVariable(actElegida)&&actElegida!=='cctv'&&actElegida!=='bono'&&!listaAct.some(t=>String(t.id)===String(actElegida)))actElegida=listaAct[0]?.id;
      const desplElegido=elegirZona&&porZona?porZona.id:fijar(prev.desplazamiento??a.desplazamientoId,'desplazamiento');elegirZona=false;
      if(sinEquivalente.length)aviso(externo?'Elige otra actuación o desplazamiento disponible.':`No hay ${sinEquivalente.map(n=>'«'+n+'»').join(' ni ')} en las tarifas ${control.tarifaContrato?'con':'sin'} contrato: elige otra.`,true);
      const contratoTexto=control.tarifaContrato?`<p class="nota nota-contrato">Tarifa con contrato${control.servicioContratado?.length?' ('+escapar(control.servicioContratado.join(', '))+')':''}${porZona?' · desplazamiento de su zona: '+escapar(porZona.zona):''}</p>${faltaGrupo('manoObra')||faltaGrupo('desplazamiento')?'<p class="nota">No hay tarifas con contrato para '+[faltaGrupo('manoObra')?'actuaciones':'',faltaGrupo('desplazamiento')?'desplazamientos':''].filter(Boolean).join(' ni ')+': se muestran las normales. Revisa las tarifas con contrato en Gestión TQM.</p>':''}`:(porZona?`<p class="nota nota-contrato">Desplazamiento de su zona: ${escapar(porZona.zona)}</p>`:'');
      // El externo conserva los valores de contrato y preferencia ocultos para no alterar el cálculo.
      cobro.innerHTML=`${externo?'<h2>Actuación y salida</h2>':tarjetaHoras(control,permisos.importes)+'<h2>Cobro</h2>'+contratoTexto}<div class="campos"><div class="campo campo-actuacion"><div class="cabecera-desplazamiento"><label for="actuacionId">Actuación</label><label class="cortesia-salida cortesia-obra">Cortesía<input type="checkbox" name="manoObraCortesia" role="switch" aria-label="Mano de obra de cortesía" ${prev.cortesiaObra??a.manoObraCortesia?'checked':''}></label></div><select id="actuacionId" name="actuacionId" required><option value="">Selecciona una actuación</option>${bonoLibre?`<option value="bono" ${actElegida==='bono'?'selected':''}>${externo?'Actuación por horas':`Bono${control.bono.n?' '+escapar(control.bono.n):''} · quedan ${String(redondear(control.bono.libres)).replace('.',',')} h`}</option>`:''}${cctv?`<option value="cctv" ${actElegida==='cctv'?'selected':''}>${externo?'Actuación por servicio':`${escapar(nombreCctv)} · ${cctv.actuacionesUsadas<cctv.actuaciones?`usados ${cctv.actuacionesUsadas} de ${cctv.actuaciones}`:'agotados, se cobra'}`}</option>`:''}${opciones(listaAct,actElegida)}${permisos.importes||externo||a.manoObra?variables.map(t=>`<option value="${escapar(t.valor)}" ${actElegida===t.valor?'selected':''}>${escapar(t.nombre)} · precio variable</option>`).join(''):''}</select></div><div class="campo campo-precio-manoobra" ${esVariable(actElegida)&&permisos.importes?'':'hidden'}><label for="precioManoObra">Precio total sin IVA (€)</label><input id="precioManoObra" name="precioManoObra" type="number" min="0" step="0.01" value="${escapar(prev.precioManoObra??a.manoObra?.precio??'')}"></div>${(()=>{const servicios=actElegida==='cctv';return `<div class="campo campo-computar" ${esVariable(actElegida)&&!externo?'hidden':''}><label for="horasComputar" id="etiqueta-computar">${servicios?'Nº de servicios':'Nº de horas'}</label><input id="horasComputar" name="horasComputar" type="number" value="${escapar(servicios?(prev.actuacion==='cctv'?prev.horas:a.horasComputar)||1:prev.actuacion==='cctv'?propuestaHoras(a.horaInicio,a.horaFin,{bono:actElegida==='bono'})||'':prev.horas??a.horasComputar??propuestaHoras(a.horaInicio,a.horaFin,{bono:actElegida==='bono'}))}" min="${servicios?1:0}" max="100000" step="${servicios?1:actElegida==='bono'?0.5:0.25}" ${esVariable(actElegida)&&!externo?'':'required'}></div>`;})()}<div class="detalle-cobro" id="detalle-actuacion" aria-live="polite" hidden></div>${control.contratos.filter(c=>!(c.actuaciones>0)).length>1?`<label class="campo campo-contrato" ${externo||actElegida==='cctv'?'hidden':''}>Contrato<select name="servicioId">${control.contratos.filter(c=>!(c.actuaciones>0)).map(c=>`<option value="${escapar(c.id)}" ${String(c.id)===String(prev.servicio??a.servicioId)?'selected':''}>${escapar(c.Title)}</option>`).join('')}</select></label>`:''}${control.contratos.length&&control.bono?.libres>0?`<label class="campo" ${externo?'hidden':''}>Cargar las horas a<select name="preferencia"><option value="Contrato">${escapar(control.contratos.find(c=>String(c.id)===String(prev.servicio??a.servicioId))?.Title||control.contratos[0].Title)}</option><option value="Bono" ${(prev.preferencia??a.preferencia)==='Bono'?'selected':''}>Bono</option></select></label>`:''}<div class="campo campo-desplazamiento"><div class="cabecera-desplazamiento"><label for="desplazamientoId">Desplazamiento</label><label class="cortesia-salida" ${desplElegido?'':'hidden'}>Cortesía<input type="checkbox" name="salidaCortesia" role="switch" ${prev.cortesia??a.salidaCortesia?'checked':''}></label></div><select id="desplazamientoId" name="desplazamientoId"><option value="">Sin desplazamiento (remoto)</option>${opciones(listaDesp,desplElegido)}</select></div><div class="campo" id="campo-km" hidden><label for="kmDesplazamiento">Kilómetros (ida y vuelta)</label><input id="kmDesplazamiento" name="kmDesplazamiento" type="number" min="0" max="10000" step="1" value="${escapar(prev.km??a.kmDesplazamiento??'')}"></div><div class="detalle-cobro" id="detalle-desplazamiento" aria-live="polite" hidden></div></div><label class="check"><input type="checkbox" name="sinCargo" ${prev.sinCargo??(a.sinCargo||a.tipoCobro==='Sin cargo')?'checked':''}>No cobrar este albarán (garantía o cortesía)</label><p id="resumen-cobro"></p><div id="aviso-cobro" class="aviso-facturacion" aria-live="polite" hidden></div>`;
      el.querySelector('#saldo-cliente').innerHTML=!externo&&seleccionado?saldoCliente(control).map(e=>`<span class="saldo-etiqueta ${e.libre?'libre':'usado'}">${escapar(e.texto)}</span>`).join(''):'';
      ajustarPasoHoras();recalcular();
    }finally{if(turno===revisionSaldo){cargandoControl=false;form.querySelectorAll('[type=submit]').forEach(b=>b.disabled=ocupado);}}
  };
  await actualizarControl();
  // 1.8.10: elegir cliente sin desplegable gigante. Arriba el buscador (resultados al escribir); en «Cliente» un panel con
  // botones Todos · TPV · Balanza · Bono…, «+ Nuevo cliente» y la lista del grupo. El <select> oculto guarda el valor del formulario.
  if(!externo&&estado.modo==='gestion'){const [spS,spB,meta]=await Promise.all([listar('spServicios'),listar('spBonos'),obtener('spMeta',1)]);for(const c of agenda)if(c.sp)c.servicios=etiquetasCliente(String(c.id).slice(3),spS,spB,meta?.tiposServicio||{});}
  const grupos=!externo&&estado.modo==='gestion'?botonesServicio({},agenda.flatMap(c=>c.servicios||[])).filter(b=>agenda.some(c=>c.servicios?.includes(b))):[];
  let grupo='';const ordenados=()=>agenda.slice().sort((x,y)=>x.nombre.localeCompare(y.nombre,'es'));
  const fila=c=>`<button type="button" class="resultado-cliente" role="option" data-id="${escapar(c.id)}" aria-selected="${String(c.id)===seleccionado}"><strong>${escapar(c.nombre)}</strong>${!externo&&c.servicios?.length?`<small>${escapar(c.servicios.join(' · '))}</small>`:''}</button>`;
  // 1.8.27: elegir cliente en una ventana a pantalla completa: arriba ← · buscador · +, debajo los grupos y la lista.
  // Al tocar un cliente se elige y se cierra. ← y el botón Atrás del móvil la cierran sin elegir (estado propio en el historial).
  const ventana=el.querySelector('#ventana-clientes'),abrir=el.querySelector('#abrir-clientes'),buscar=el.querySelector('#buscar-cliente');
  let conHistorial=false;
  const cerrarVentana=()=>{if(!ventana.open)return;ventana.close();if(conHistorial){conHistorial=false;history.back();}};
  const alVolverClientes=()=>{if(ventana.open&&!history.state?.clientes){conHistorial=false;ventana.close();}};
  window.addEventListener('popstate',alVolverClientes);
  const coincideCon=q=>c=>`${c.nombre} ${externo?'':c.cif} ${c.telefono||''}`.toLocaleLowerCase('es').includes(q);
  const pintarLista=()=>{const texto=buscar.value.trim(),q=texto.toLocaleLowerCase('es'),coincide=coincideCon(q);
    el.querySelector('#filtro-clientes').innerHTML=(grupos.length?['Todos',...grupos]:[]).map(b=>{const [fondo,texto]=colorServicio(b),k=b==='Todos'?'':b;return `<button type="button" class="boton-servicio" data-grupo="${escapar(k)}" aria-pressed="${k===grupo}" style="--fondo:${fondo};--texto:${texto}">${escapar(b)} <small>${k?agenda.filter(c=>c.servicios?.includes(b)).length:agenda.length}</small></button>`;}).join('');
    const lista=ordenados().filter(c=>(!grupo||c.servicios?.includes(grupo))&&(!q||coincide(c)));
    el.querySelector('#lista-clientes-ventana').innerHTML=lista.map(fila).join('')||`<p class="muted">${q?'Ningún cliente coincide.':'Ningún cliente en este grupo.'}</p>`;
    // Sin resultados: ofrecer crear el cliente con lo escrito.
    const crear=el.querySelector('#crear-desde-busqueda');crear.hidden=!(q.length>=3&&permisos.clientes&&!agenda.some(coincide));crear.textContent=`+ Crear cliente «${texto}»`;};
  const abrirVentana=()=>{if(ventana.open||cerrado)return;buscar.value='';grupo='';pintarLista();ventana.showModal();history.pushState({...(history.state||{}),clientes:true},'');conHistorial=true;
    el.querySelector('#lista-clientes-ventana [aria-selected=true]')?.scrollIntoView({block:'center'});};
  const elegir=id=>{selector.value=id;cerrarVentana();Promise.resolve(selector.onchange()).catch(e=>aviso(e.message,true));pintarClientes();};
  abrir.onclick=abrirVentana;
  el.querySelector('#cerrar-clientes').onclick=cerrarVentana;
  ventana.addEventListener('cancel',e=>{e.preventDefault();cerrarVentana();});
  ventana.addEventListener('click',e=>{const g=e.target.closest('[data-grupo]');if(g){grupo=g.dataset.grupo;pintarLista();return;}const c=e.target.closest('#lista-clientes-ventana [data-id]');if(c)elegir(c.dataset.id);});
  // Lo que se escribe en el buscador no cuenta como cambio del albarán; Intro no guarda el formulario (con un solo resultado, lo elige).
  buscar.addEventListener('input',e=>{e.stopPropagation();pintarLista();});
  buscar.addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();const r=el.querySelectorAll('#lista-clientes-ventana [data-id]');if(r.length===1)elegir(r[0].dataset.id);});
  el.querySelector('#nuevo-cliente-ventana')?.addEventListener('click',()=>{cerrarVentana();altaCliente('');});
  const pintarClientes=()=>{
    selector.innerHTML='<option value="">Selecciona un cliente</option>'+ordenados().map(c=>`<option value="${escapar(c.id)}">${escapar(c.nombre)}</option>`).join('');selector.value=seleccionado;
    const elegido=agenda.find(c=>String(c.id)===seleccionado);abrir.innerHTML=elegido?`<strong>${escapar(elegido.nombre)}</strong>`:'<span class="muted">Selecciona un cliente</span>';
    if(ventana.open)pintarLista();};
  pintarClientes();const pintarServicios=async()=>{const caja=el.querySelector('#servicios-elegido');if(externo||!seleccionado.startsWith('sp-')){caja.innerHTML='';return;}
    const [servicios,bonos,meta]=await Promise.all([listar('spServicios'),listar('spBonos'),obtener('spMeta',1)]);const et=etiquetasCliente(seleccionado.slice(3),servicios,bonos,meta?.tiposServicio||{});
    caja.innerHTML=et.length?et.map(e=>chipServicio(e,escapar)).join(''):'<small class="muted">Sin servicios contratados</small>';};pintarServicios().catch(()=>{});
  selector.onchange=async()=>{seleccionado=selector.value;a.salidaCortesia=false;if(form.elements.salidaCortesia)form.elements.salidaCortesia.checked=false;a.manoObraCortesia=false;if(form.elements.manoObraCortesia)form.elements.manoObraCortesia.checked=false;delete a.tipoTrabajo;elegirZona=true;repreciar=true;porDefecto=true;pintarServicios().catch(()=>{});delete a.tipoCobro;delete a.servicioId;await actualizarControl();modificado=true;};form.elements.fecha.addEventListener('change',()=>actualizarControl().catch(e=>aviso(e.message,true)));
  const altaCliente=nombre=>{limpiarModal=clienteRapido(async c=>{agenda.push(c);seleccionado=String(c.id);a.salidaCortesia=false;if(form.elements.salidaCortesia)form.elements.salidaCortesia.checked=false;a.manoObraCortesia=false;if(form.elements.manoObraCortesia)form.elements.manoObraCortesia.checked=false;elegirZona=true;repreciar=true;porDefecto=true;el.querySelector('#buscar-cliente').value='';pintarClientes();pintarServicios().catch(()=>{});await actualizarControl();modificado=true;},nombre);};
  el.querySelector('#crear-desde-busqueda').onclick=()=>{const nombre=buscar.value.trim();cerrarVentana();altaCliente(nombre);};
  const pintarHoras=()=>{const hc=form.elements.horasComputar;horasManuales=false;if(hc)hc.value=proponerHoras();const h=horas(form.elements.horaInicio.value,form.elements.horaFin.value);el.querySelector('#horas').textContent=h?`Duración: ${h}${form.elements.horaFin.value<form.elements.horaInicio.value?' (finaliza al día siguiente)':''}`:'Indica las horas para calcular la duración.';recalcular();};
  el.querySelectorAll('[data-ahora]').forEach(b=>b.onclick=()=>{const f=new Date();form.elements[b.dataset.ahora].value=`${String(f.getHours()).padStart(2,'0')}:${String(f.getMinutes()).padStart(2,'0')}`;modificado=true;pintarHoras();});['horaInicio','horaFin'].forEach(n=>form.elements[n].addEventListener('input',pintarHoras));pintarHoras();if(a.horasComputar!==undefined){form.elements.horasComputar.value=a.horasComputar;horasManuales=!!(original&&!duplicado);}
  const actualizarTotales=()=>{const r=calcularActual();if(externo)el.querySelector('#importe-tecnico').innerHTML=recuadroTecnico({...r,horasComputar:Number(form.elements.horasComputar?.value)},tarifasPropias);el.querySelector('#totales').innerHTML=(permisos.importes?'<h3 class="titulo-totales">Total del albarán</h3>'+htmlTotales(r.lineas):'');for(const id of ['aviso-cobro','aviso-guardar']){const nodo=el.querySelector('#'+id);if(nodo){nodo.textContent=!externo&&r.avisoFacturacion?(permisos.importes?r.avisoFacturacion:'Se facturarán las horas, salidas y materiales que correspondan.'):'';nodo.hidden=externo||!r.avisoFacturacion;}}const resumen=el.querySelector('#resumen-cobro');if(resumen)resumen.textContent=externo?'':tipoCobroVisible(r)+' · '+resumenCobro(r,permisos.importes);};
  // 1.8.14: al elegir CCTV la caja pasa a «Nº de servicios» (1 por defecto, enteros); al volver, «Nº de horas» con las del horario.
  form.addEventListener('change',e=>{if(e.target.name!=='actuacionId')return;const h=form.elements.horasComputar,et=el.querySelector('#etiqueta-computar'),serv=e.target.value==='cctv',antes=et?.textContent==='Nº de servicios';if(!h||!et)return;const mano=esVariable(e.target.value);h.required=!mano||externo;h.closest('.campo-computar').hidden=mano&&!externo;el.querySelectorAll('.campo-precio-manoobra').forEach(n=>n.hidden=!mano||!permisos.importes);et.textContent=serv?'Nº de servicios':'Nº de horas';const lc=el.querySelector('.campo-contrato');if(lc)lc.hidden=externo||serv;h.step=serv?1:cobraBono()?0.5:0.25;h.min=serv?1:0;if(serv!==antes||!horasManuales&&(!mano||externo)&&!Number(h.value))h.value=serv?1:(proponerHoras()||'');actualizarTotales();});
  const tarifaCctv=()=>{const base=activas.filter(t=>uso(t)==='manoObra'&&enGrupo(t));return base.find(t=>/cctv|videovigil/i.test(t.nombre))||base[0];};
  const tarifaBono=()=>{const l=activas.filter(t=>uso(t)==='manoObra'&&deGrupo(t));return l.find(t=>String(t.unidad||'').trim().toLowerCase()==='h')||l[0];};
  const calcularActual=()=>{const v=form.elements.actuacionId?.value,conCctv=!!control?.contratos?.some(c=>c.actuaciones>0),desplazamiento=activas.find(t=>String(t.id)===form.elements.desplazamientoId?.value),ck=el.querySelector('#campo-km');if(ck)ck.hidden=!esPorKm(desplazamiento);const cs=el.querySelector('.campo-desplazamiento .cortesia-salida');if(cs)cs.hidden=!desplazamiento;const co=el.querySelector('.cortesia-obra');if(co)co.hidden=!v;return calcularCobro({control,cortesiaManoObra:!!v&&!!form.elements.manoObraCortesia?.checked,cortesia:!!form.elements.salidaCortesia?.checked,manoObra:esVariable(v)?{...variables.find(t=>t.valor===v),precio:permisos.importes?Number(form.elements.precioManoObra?.value):a.manoObra?.precio||0}:undefined,km:Number(form.elements.kmDesplazamiento?.value)||0,actuacion:v==='cctv'?tarifaCctv():v==='bono'?tarifaBono():activas.find(t=>String(t.id)===v),desplazamiento,horas:esVariable(v)&&!externo?0:Number(form.elements.horasComputar?.value),sinCargo:!!form.elements.sinCargo?.checked,servicioId:form.elements.servicioId?.value,preferencia:v==='bono'?'Bono':form.elements.preferencia?.value,tipoTrabajo:conCctv?(v==='cctv'?'Actuacion':'Normal'):undefined,lineas});};
  const tarifaDe=l=>l.actuacionId!=null?tarifas.find(t=>String(t.id)===String(l.actuacionId)):null,conPrecioContrato=l=>{const t=tarifaDe(l);return !!t&&uso(t)!=='otros';};
  // 1.8.29: las líneas automáticas (actuación y desplazamiento elegidos arriba) salen debajo de su desplegable;
  // en «Material y actuaciones» solo las añadidas a mano. Siguen todas en `lineas`: totales, PDF y Gestión no cambian.
  const importeLinea=l=>`${decimal(l.cantidad)}${permisos.importes?` × ${moneda(precioVisible(l))} · ${moneda(importeVisible(l))} sin IVA`:''}`;
  const pintarAutomaticas=()=>{const idDesplazamiento=form.elements.desplazamientoId?.value||'',esDesplazamiento=l=>!!idDesplazamiento&&String(l.actuacionId)===idDesplazamiento,autos=lineas.filter(l=>l.auto);
    for(const [id,lista] of [['detalle-actuacion',autos.filter(l=>!esDesplazamiento(l))],['detalle-desplazamiento',autos.filter(esDesplazamiento)]]){const n=el.querySelector('#'+id);if(!n)continue;const sel=form.elements[id==='detalle-actuacion'?'actuacionId':'desplazamientoId'],elegida=sel?.value?sel.selectedOptions[0]?.textContent:'';n.hidden=externo||(!lista.length&&!elegida);n.classList.toggle('con-cortesia',lista.some(l=>l.cortesia));n.innerHTML=externo?'':lista.length?lista.map(l=>`<p><span>${escapar(l.descripcion)}</span><small>${importeLinea(l)}</small></p>`).join(''):elegida?`<p><span>${escapar(elegida)}</span><small>${id==='detalle-actuacion'?(esVariable(form.elements.actuacionId?.value)?'Falta poner el precio':'Falta poner las horas'):'Falta poner los kilómetros'}</small></p>`:'';}};
  const pintarLineas=()=>{el.querySelector('#lineas').innerHTML=lineas.map((l,i)=>l.auto?'':`<div class="linea" data-linea="${i}"><div class="linea-contenido"><div class="linea-titulo"><span class="tipo-linea">${l.tipo==='material'?'Material':'Actuación'}</span><span>${escapar(l.descripcion)}</span>${l.sinPrecio?'<span class="tipo-linea">Sin precio</span>':''}</div><small>${importeLinea(l)}</small></div><div class="linea-acciones"><button type="button" class="btn pequeno icono-linea" data-editar-linea="${i}" aria-label="Editar línea ${i+1}">✎</button><button type="button" class="btn pequeno icono-linea peligro" data-quitar-linea="${i}" aria-label="Quitar línea ${i+1}">✕</button></div></div>`).join('');pintarAutomaticas();actualizarTotales();};
  ajustarPreciosCliente=()=>{if(!repreciar)return;let cambio=false;const faltan=[];for(const l of lineas){if(l.auto||!conPrecioContrato(l))continue;let t=tarifaDe(l);if(!deGrupo(t)){const eq=equivalente(t.id,uso(t));const n=eq!==''?tarifas.find(x=>String(x.id)===String(eq)):null;if(!n){faltan.push(t.nombre);continue;}if(l.descripcion===t.nombre)l.descripcion=n.nombre;l.actuacionId=n.id;l.referencia=n.referencia||'';t=n;cambio=true;}const p=precioTarifa(t,control.tarifaContrato);if(l.precioSinCargo!==undefined){if(l.precioSinCargo!==p){l.precioSinCargo=p;cambio=true;}}else if(l.precio!==p){l.precio=p;cambio=true;}}if(faltan.length)aviso(externo?'Revisa las actuaciones: alguna ya no está disponible.':`Revisa las líneas ${faltan.map(n=>'«'+n+'»').join(', ')}: no tienen tarifa ${control.tarifaContrato?'con':'sin'} contrato.`,true);if(cambio)pintarLineas();};
  el.querySelector('#lineas').onclick=e=>{const editar=e.target.closest('[data-editar-linea]');if(editar){const l=lineas[Number(editar.dataset.editarLinea)];if(l&&!l.auto)void abrirLinea(l.tipo,l);return;}const b=e.target.closest('[data-quitar-linea]');if(!b||ventanaLinea)return;lineas.splice(Number(b.dataset.quitarLinea),1);modificado=true;pintarLineas();};
  let ventanaLinea=false;
  const deGestion=estado.modo==='gestion'&&empresa.tarifasGestion;
  const esResponsable=async()=>{const t=await tecnicoCuenta();return t?normalizarPerfil(t).perfil==='responsable':!!(await config()).demo;};
  const abrirLinea=async (tipo,linea=null,articuloInicial=null)=>{
    if(ventanaLinea||!linea&&tipo==='material'&&!permisos.articulos)return;if(ventanaTexto||ocupado||cerrado)return;
    ventanaLinea=true;
    const botones=el.querySelectorAll('.anadir-lineas button');botones.forEach(b=>b.disabled=true);
    try{
      const puedeGuardar=!linea&&!!permisos.tarifas&&(!deGestion||await esResponsable());
      const articulos=linea?[]:await articulosGestion();if(cerrado)return;
      const resultado=await pedirLineaAlbaran({tipo,linea,articulos,articuloInicial,materiales:permisos.articulos,escanear:permisos.articulos&&estado.modo==='gestion'?()=>escanearEtiqueta(articulos,{importes:permisos.importes}):null,precioSoloLectura:!!linea&&conPrecioContrato(linea),importes:permisos.importes,puedeGuardar,
        obtenerTarifas:tipo=>activas.filter(t=>tipo==='actuacion'?uso(t)==='manoObra'&&deGrupo(t):uso(t)==='otros'),
        precio:t=>precioTarifa(t,control.tarifaContrato),
        guardarTarifa:async(tipo,datos)=>{
          await exigirPermisoCuenta('tarifas');
          if(deGestion&&!await esResponsable())throw new Error('Solo un responsable puede crear tarifas en Gestión TQM.');
          const categoria=tipo==='actuacion'?(categorias.find(c=>c.uso==='manoObra'&&!!c.contrato===!!control.tarifaContrato)||categorias.find(c=>c.uso==='manoObra')):categorias.find(c=>c.uso==='otros');
          if(!categoria)throw new Error('No hay categoría para este tipo de tarifa. Revisa las categorías.');
          const nueva={categoriaId:categoria.id,nombre:datos.descripcion,referencia:'',precio:datos.precio,iva:datos.iva,unidad:tipo==='actuacion'?'h':'ud',zona:'',activa:true};
          const id=deGestion?await guardarTarifaGestion(nueva):await guardar('actuaciones',nueva);
          // Gestión sincroniza antes de devolver el ID; se comprueba la copia de trabajo del móvil.
          const guardada=await obtener('actuaciones',id);
          if(!guardada)throw new Error('La tarifa no está disponible en este móvil. Sincroniza antes de volver a guardarla.');
          const i=tarifas.findIndex(t=>String(t.id)===String(id));if(i<0)tarifas.push(guardada);else tarifas[i]=guardada;
          const j=activas.findIndex(t=>String(t.id)===String(id));if(j<0)activas.push(guardada);else activas[j]=guardada;
          return guardada;
        }});
      if(resultado&&!cerrado){if(linea){const precioAnterior=linea.precio;Object.assign(linea,resultado);if(linea.precio>0)delete linea.sinPrecio;if(linea.precio!==precioAnterior)delete linea.precioSinCargo;}else lineas.push(resultado);modificado=true;pintarLineas();if(!linea)el.querySelector('#lineas [data-linea]:last-child')?.scrollIntoView({block:'nearest'});if(articuloInicial)aviso('Material añadido al albarán.');}
    }catch(e){aviso(e.message,true);}finally{ventanaLinea=false;botones.forEach(b=>b.disabled=false);}
  };
  el.querySelector('#abrir-actuacion').onclick=()=>abrirLinea('actuacion');
  const botonMaterial=el.querySelector('#abrir-material');if(botonMaterial)botonMaterial.onclick=()=>abrirLinea('material');
  const botonEscaner=el.querySelector('#escanear-etiqueta');if(botonEscaner)botonEscaner.onclick=async()=>{
    if(!permisos.articulos||ventanaLinea||ventanaTexto||ocupado||cerrado)return;ventanaLinea=true;let elegido=null;
    try{const articulos=await articulosGestion();if(cerrado)return;if(!articulos.length){aviso('Todavía no hay artículos de GoldenSoft: pulsa Sincronizar con cobertura.',true);return;}elegido=await escanearEtiqueta(articulos,{importes:permisos.importes});}
    catch(e){aviso(e.message,true);}finally{ventanaLinea=false;}
    if(elegido&&!cerrado&&!ocupado&&!ventanaTexto)await abrirLinea('material',null,elegido);
  };
  // Los campos originales conservan el valor para FormData, sin activar el teclado.
  let ventanaTexto=false;const limpiarTextos=[];
  for(const [nombre,titulo] of [['trabajoRealizado','Trabajo realizado'],['observaciones','Observaciones']]){
    const campo=form.elements[nombre],obligatorio=campo.required;
    campo.readOnly=true;campo.classList.add('texto-ampliable');campo.setAttribute('aria-haspopup','dialog');
    const ajustar=()=>{campo.style.height='auto';if(campo.getClientRects().length)campo.style.height=`${campo.scrollHeight}px`;};
    const abrir=async()=>{if(ventanaTexto||ventanaLinea||cerrado)return;ventanaTexto=true;
      try{const valor=await pedirTexto({titulo,valor:campo.value,maxlength:campo.maxLength>0?campo.maxLength:null,obligatorio});if(valor!==null&&!cerrado){campo.value=valor;campo.dispatchEvent(new Event('input',{bubbles:true}));campo.dispatchEvent(new Event('change',{bubbles:true}));}}
      catch(error){aviso(error.message,true);}finally{ventanaTexto=false;}};
    campo.addEventListener('click',abrir);campo.addEventListener('focus',abrir);campo.addEventListener('input',ajustar);
    form.addEventListener('toggle',ajustar,true);limpiarTextos.push(()=>form.removeEventListener('toggle',ajustar,true));
    window.addEventListener('resize',ajustar);limpiarTextos.push(()=>window.removeEventListener('resize',ajustar));ajustar();
    // readonly no participa en required: se comprueba explícitamente al guardar.
    campo.dataset.obligatorio=String(obligatorio);
  }
  recalcular=()=>{ajustarPasoHoras();const r=calcularActual();lineas=[...r.lineas.filter(l=>l.auto),...lineas.filter(l=>!l.auto)];pintarLineas();};recalcular();
  el.querySelector('#control-horas').addEventListener('input',()=>recalcular());
  el.querySelector('#control-horas').addEventListener('change',()=>recalcular());
  const pintarFotos=()=>{el.querySelector('#fotos').innerHTML=fotos.map((f,i)=>`<figure class="foto"><img src="${escapar(f.dataURL)}" alt="Foto del servicio ${i+1}"><label class="campo" for="foto-${i}">Descripción<input id="foto-${i}" data-descripcion-foto="${i}" value="${escapar(f.descripcion)}" maxlength="1000"></label><button class="btn pequeno peligro" type="button" data-quitar-foto="${i}">Quitar foto</button></figure>`).join('');};
  el.querySelector('#fotos').oninput=e=>{if(e.target.dataset.descripcionFoto!==undefined)fotos[Number(e.target.dataset.descripcionFoto)].descripcion=e.target.value;};
  el.querySelector('#fotos').onclick=e=>{const b=e.target.closest('[data-quitar-foto]');if(b){fotos.splice(Number(b.dataset.quitarFoto),1);modificado=true;pintarFotos();}};
  el.querySelector('#archivos-galeria').onchange=e=>anadirFotos([...e.target.files],e.target);
  const anadirFotos=async(archivos,entrada)=>{ocupado=true;if(entrada)entrada.disabled=true;form.querySelectorAll('[type=submit],.ventana-bloque-pie button').forEach(b=>b.disabled=true);try{for(const archivo of archivos){const dataURL=await comprimirImagen(archivo);if(cerrado)return;fotos.push({dataURL,descripcion:''});modificado=true;}pintarFotos();}catch(error){pintarFotos();aviso(error.message,true);}finally{ocupado=false;if(entrada){entrada.disabled=false;entrada.value='';}form.querySelectorAll('[type=submit],.ventana-bloque-pie button').forEach(b=>b.disabled=false);}};
  el.querySelector('#archivos-foto').onchange=e=>anadirFotos([...e.target.files],e.target);
  // En el ordenador «Hacer foto» abre la cámara web; en el móvil, la cámara del sistema (capture).
  el.querySelector('label[for="archivos-foto"]').addEventListener('click',async e=>{if(!usarCamaraPropia())return;e.preventDefault();const foto=await hacerFotoCamara();if(foto)await anadirFotos([foto],null);});
  pintarFotos();
  form.addEventListener('input',()=>modificado=true);
  const antesDeSalir=e=>{if(modificado){e.preventDefault();e.returnValue='';}};window.addEventListener('beforeunload',antesDeSalir);
  manejar(form,async e=>{if(original?.estado==='firmado'&&!duplicado)await exigirPermisoCuenta('editarFirmados');for(const nombre of ['trabajoRealizado','observaciones']){const campo=form.elements[nombre];if(campo.dataset.obligatorio==='true'&&!campo.value.trim())throw new Error('Completa '+(nombre==='trabajoRealizado'?'Trabajo realizado':'Observaciones')+'.');}if(ocupado)throw new Error('Espera a que terminen de prepararse las fotos.');if(lineas.some(l=>!l.descripcion.trim()||!Number.isFinite(l.cantidad*l.precio)||l.cantidad<=0||l.precio<0||l.iva<0||l.iva>100||l.cantidad*l.precio>1e12))throw new Error('Revisa las descripciones y los importes de las líneas.');if(cargandoControl)throw new Error('Espera a que termine el cálculo del cobro.');const datos=Object.fromEntries(new FormData(form)),instantanea=JSON.stringify(datos),lineasAntes=JSON.stringify(lineas);if(!datos.clienteId)throw new Error('Selecciona un cliente.');if(permisos.importes&&esVariable(datos.actuacionId)&&(!Number.isFinite(Number(datos.precioManoObra))||Number(datos.precioManoObra)<=0))throw new Error('Pon el precio de «'+(variables.find(t=>t.valor===datos.actuacionId)?.nombre||'Mano de obra')+'».');delete datos.precioManoObra;datos.horasComputar=esVariable(datos.actuacionId)&&!externo?0:Number(datos.horasComputar);if(!Number.isFinite(datos.horasComputar)||datos.horasComputar<0)throw new Error('Revisa el Nº de horas.');if(datos.actuacionId==='cctv'&&(!Number.isInteger(datos.horasComputar)||datos.horasComputar<1))throw new Error('El Nº de servicios tiene que ser un número entero (1, 2, 3…).');const configuracionM365=await config();datos.spEntorno=configuracionM365.demo?'demo':configuracionM365.siteId;datos.spClienteId=datos.clienteId.startsWith('sp-')?idClienteReal(datos.clienteId.slice(3)):null;if(a.spEntorno&&datos.spClienteId&&a.spEntorno!==datos.spEntorno)throw new Error('Este albarán pertenece a otro entorno Microsoft 365. Crea uno nuevo en el entorno actual.');const clienteGuardado=datos.clienteId,fechaGuardada=datos.fecha;const fresco=await controlCliente(datos.spClienteId||datos.clienteId,duplicado?null:original?.id,new Date(datos.fecha+'T12:00:00'));if(JSON.stringify(Object.fromEntries(new FormData(form)))!==instantanea||JSON.stringify(lineas)!==lineasAntes||selector.value!==clienteGuardado||form.elements.fecha.value!==fechaGuardada)throw new Error('El albarán ha cambiado durante el cálculo. Revisa el cobro y vuelve a guardar.');control=fresco;recalcular();const {lineas:lineasGuardar,avisoFacturacion,...cobro}=calcularActual();Object.assign(datos,cobro);if(!externo&&avisoFacturacion&&!confirm((permisos.importes?avisoFacturacion:'Se facturarán las horas, salidas y materiales que correspondan.')+'\n¿Guardar este albarán?'))return;const advertencia=datos.tipoCobro==='Bono'?avisoHoras(fresco,datos.tipoCobro,datos.horasComputar,datos.servicioId):'';if(!externo&&advertencia&&!confirm(advertencia+'\n¿Guardar este albarán?'))return;datos.horasRestantesBono=datos.tipoCobro==='Bono'&&fresco.bono?(estado.modo==='gestion'?saldoBono(fresco.bono,[...fresco.documentos,{BonoLookupId:fresco.bono.id,Horas:datos.horasComputar,Fecha:datos.fecha}]).libres:Math.max(0,redondear(fresco.bono.libres-datos.horasComputar))):null;const nuevo=await guardarAlbaran({...a,...datos,lineas:lineasGuardar,fotos,modificadoOriginal:original?.modificado});modificado=false;aviso('Albarán guardado.');location.hash=`${e.submitter?.value==='firmar'?'firma':'detalle'}/${nuevo}`;});
  // 1.8.30: ventanas de Material y Fotos. «tomar» guarda cómo estaba todo al abrir; «dejar» lo devuelve al cancelar.
  const soltarVentanas=albaranCompacto(el,{
    materiales:permisos.articulos,
    enEspera:()=>cargandoControl?'Espera a que termine el cálculo del cobro.':'',ocupado:()=>ocupado||ventanaLinea,
    material:{tomar:()=>({modificado,datos:structuredCloneSeguro(lineas.filter(l=>!l.auto))}),
      cambiado:c=>JSON.stringify(lineas.filter(l=>!l.auto))!==JSON.stringify(c.datos),
      dejar:c=>{lineas=[...lineas.filter(l=>l.auto),...c.datos];modificado=c.modificado;recalcular();}},
    fotos:{tomar:()=>({modificado,lineas:JSON.stringify(lineas),datos:fotos.map(f=>({...f}))}),
      cambiado:c=>fotos.length!==c.datos.length||fotos.some((f,i)=>f.dataURL!==c.datos[i].dataURL||f.descripcion!==c.datos[i].descripcion),
      dejar:c=>{fotos=c.datos;modificado=c.modificado||JSON.stringify(lineas)!==c.lineas;pintarFotos();}}
  });
  return ()=>{cerrado=true;void cerrarLector();window.removeEventListener('gestion-actualizada',actualizarAvisoAnio);window.removeEventListener('beforeunload',antesDeSalir);limpiarModal?.();limpiarTextos.forEach(limpiar=>limpiar());window.removeEventListener('popstate',alVolverClientes);if(conHistorial&&ventana.open){ventana.close();conHistorial=false;history.back();}soltarVentanas();};
}
function structuredCloneSeguro(valor){return JSON.parse(JSON.stringify(valor));}

// Albarán compacto: lo de cada día en una sola pantalla (cliente, fecha, horas, actuación, desplazamiento y trabajo realizado);
// material y fotos se trabajan en su propia ventana (Cancelar · Aceptar), observaciones abre su texto y «No cobrar» es un interruptor.
// Solo se recoloca lo que ya pinta el editor: los campos y su lógica no cambian, y siguen dentro del formulario.
function albaranCompacto(el,bloques){
  const form=el.querySelector('#editor-albaran');if(!form)return ()=>{};
  form.classList.add('albaran-compacto');
  el.classList.add('editor-compacto');
  const secciones=[...form.children].filter(n=>n.matches('section.panel'));
  const principal=secciones.find(n=>n.querySelector('[name=clienteId]')),cobro=form.querySelector('#control-horas');
  principal?.classList.add('albaran-principal');
  // El buscador sale siempre: si no encuentra el cliente, ofrece «+ Crear cliente …».

  el.querySelectorAll('[data-ahora]').forEach(b=>b.classList.add('ahora'));
  const trabajo=form.elements.trabajoRealizado;if(trabajo)trabajo.rows=3;
  // Los cuatro bloques, cada uno con su resumen.
  const mas=document.createElement('div');mas.className='mas-albaran';
  const contar=(n,uno,varios)=>n?`${n} ${n===1?uno:varios}`:'Ninguna';
  const cajas=[
    {seccion:secciones.find(n=>n.querySelector('#lineas')),titulo:bloques.materiales?'Material y actuaciones':'Actuaciones',datos:bloques.material,resumen:n=>contar(n.querySelectorAll('#lineas .linea').length,'línea','líneas')},
    {seccion:secciones.find(n=>n.querySelector('#fotos')),titulo:'Fotos',datos:bloques.fotos,resumen:n=>contar(n.querySelectorAll('#fotos img').length,'foto','fotos')},
    {seccion:secciones.find(n=>n.querySelector('[name=observaciones]')),titulo:'Observaciones',resumen:n=>n.querySelector('[name=observaciones]').value.trim()?'Con texto':'Vacías'}
  ].filter(x=>x.seccion);
  // Una ventana abierta como mucho: {x, copia}. El botón Atrás del móvil hace lo mismo que Cancelar (estado propio en el historial).
  let abierta=null;
  const apuntar=()=>history.pushState({...(history.state||{}),bloque:true},'');
  const cerrar=()=>{const x=abierta?.x;abierta=null;x?.ventana.querySelectorAll('.aviso').forEach(n=>n.remove());x?.ventana.close();x?.boton.focus({preventScroll:true});};
  // Devuelve false si no se cierra: hay algo a medias o se prefiere seguir.
  const cancelar=()=>{if(!abierta||bloques.ocupado())return false;const {x,copia}=abierta;
    if(x.datos.cambiado(copia)){if(!confirm('¿Descartar los cambios?'))return false;x.datos.dejar(copia);}
    cerrar();return true;};
  const salir=hecho=>{if(hecho&&history.state?.bloque)history.back();};
  const alVolver=()=>{if(!abierta||history.state?.bloque)return;
    // Con otra ventana encima (añadir línea o cámara), Atrás cierra solo esa.
    const encima=[...document.querySelectorAll('body>dialog[open]')].pop();
    if(encima){apuntar();encima.querySelector('[data-cancelar]')?.click();return;}
    if(!cancelar())apuntar();};
  window.addEventListener('popstate',alVolver);
  for(const x of cajas){
    const b=document.createElement('button');b.type='button';b.className='bloque-albaran';b.setAttribute('aria-haspopup','dialog');b.innerHTML='<span></span><small></small>';b.querySelector('span').textContent=x.titulo;x.boton=b;mas.append(b);
    if(!x.datos){x.seccion.classList.add('oculto-ajuste');b.onclick=()=>form.elements.observaciones.click();continue;}
    const d=document.createElement('dialog');d.className='ventana-bloque';d.setAttribute('aria-label',x.titulo);
    d.innerHTML='<h2 class="ventana-bloque-titulo"></h2><div class="ventana-bloque-cuerpo"></div><div class="ventana-bloque-pie"><button type="button" class="btn" data-bloque="cancelar">Cancelar</button><button type="button" class="btn primario" data-bloque="aceptar">Aceptar</button></div>';
    d.querySelector('h2').textContent=x.titulo;x.seccion.querySelector('h2')?.classList.add('oculto-ajuste');d.querySelector('.ventana-bloque-cuerpo').append(x.seccion);x.ventana=d;form.append(d);
    b.onclick=()=>{if(abierta)return;const espera=bloques.enEspera();if(espera){aviso(espera);return;}abierta={x,copia:x.datos.tomar()};d.showModal();d.querySelector('.ventana-bloque-cuerpo').scrollTop=0;apuntar();};
    d.querySelector('[data-bloque=cancelar]').onclick=()=>salir(cancelar());
    d.querySelector('[data-bloque=aceptar]').onclick=()=>{if(!abierta||bloques.ocupado())return;cerrar();salir(true);};
    d.addEventListener('cancel',e=>{if(e.target!==d)return;e.preventDefault();salir(cancelar());});
    // Android puede cerrarla a la fuerza con un segundo Atrás: si nadie la ha cerrado desde aquí, se vuelve a abrir.
    d.addEventListener('close',()=>{if(abierta?.x===x&&!d.open&&d.isConnected)d.showModal();});
    // Intro en la descripción de una foto no guarda el albarán.
    d.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input:not([type=file])'))e.preventDefault();});
  }
  // «No cobrar»: interruptor. El panel de cobro se vuelve a pintar solo, así que aquí hay una casilla espejo de la real.
  const noCobrar=document.createElement('label');noCobrar.className='bloque-albaran bloque-interruptor';noCobrar.innerHTML='<span>No cobrar</span><input type="checkbox" role="switch"><small></small>';
  // Con oninput (no onchange): «input» llega antes y, al subir al formulario, actualizar() devolvía la casilla a su valor anterior.
  const espejo=noCobrar.querySelector('input');espejo.oninput=()=>{const real=form.elements.sinCargo;if(real&&real.checked!==espejo.checked){real.checked=espejo.checked;real.dispatchEvent(new Event('change',{bubbles:true}));real.dispatchEvent(new Event('input',{bubbles:true}));}};
  mas.append(noCobrar);
  form.querySelector('.guardar-fijo')?.before(mas);
  // 1.8.30: el total del albarán, siempre a la vista, en su propio panel debajo de los cuatro bloques.
  const totales=form.querySelector('#totales');if(totales){const panel=document.createElement('section');panel.className='panel total-albaran';panel.append(totales);mas.after(panel);}
  // Línea de cobro encima de los botones de guardar.
  const linea=document.createElement('p');linea.className='cobro-linea';form.querySelector('.guardar-fijo')?.prepend(linea);
  const poner=(n,v)=>{if(n&&n.textContent!==v)n.textContent=v;};
  const actualizar=()=>{for(const x of cajas)poner(x.boton.querySelector('small'),x.resumen(x.seccion));
    const t=(cobro?.querySelector('#aviso-cobro')?.textContent||cobro?.querySelector('#resumen-cobro')?.textContent||'').replace(/\s+/g,' ').trim();poner(linea,t?'Cobro: '+t:'');
    cobro?.querySelector('h2')?.classList.add('oculto-ajuste');
    const real=form.elements.sinCargo;if(real){real.closest('.check')?.classList.add('oculto-ajuste');if(espejo.checked!==real.checked)espejo.checked=real.checked;}poner(noCobrar.querySelector('small'),real?.checked?'Activado · sin cargo':'Garantía o cortesía');
    const nota=el.querySelector('#horas');nota?.classList.toggle('oculto-ajuste',/^Indica/.test(nota.textContent.trim()));};
  form.addEventListener('input',actualizar);form.addEventListener('change',actualizar);
  let pendiente=false;const vigia=new MutationObserver(()=>{if(pendiente)return;pendiente=true;queueMicrotask(()=>{pendiente=false;actualizar();});});
  vigia.observe(form,{childList:true,subtree:true,characterData:true});
  actualizar();
  return ()=>{vigia.disconnect();window.removeEventListener('popstate',alVolver);if(abierta)cerrar();};
}

// Técnicos que se pueden elegir en el albarán: en carpeta compartida, los de Ajustes › Técnicos;
// en los demás modos, la lista «Nombre; SERIE» de Ajustes › Numeración, técnicos y firma (uno por línea) y el técnico por defecto.
async function listaTecnicos(empresa){
  // En carpeta compartida el albarán es siempre de quien ha iniciado sesión (numera con su serie): no se elige.
  if(estado.cuenta||estado.modo==='carpeta')return null;
  const nombres=leerTecnicos(empresa.listaTecnicos).map(t=>t.nombre);
  return [...new Set([empresa.tecnicoPorDefecto,...nombres].map(n=>String(n||'').trim()).filter(Boolean))].sort((x,y)=>x.localeCompare(y,'es'));
}
function selectorTecnico(nombres,actual,bloqueado=false){
  actual=String(actual||'').trim();
  // Un albarán ya numerado conserva su técnico: su número lleva la serie y su PDF la firma de ese técnico.
  if(bloqueado&&nombres!==null)return `<label class="campo">Técnico<select disabled aria-describedby="tecnico-fijo"><option>${escapar(actual||'Sin técnico')}</option></select><small id="tecnico-fijo" class="muted">No se cambia en un albarán ya numerado. Para otro técnico, usa «Duplicar».</small></label>`;
  if(nombres===null)return `<label class="campo">Técnico<input value="${escapar(actual||estado.tecnico?.nombre)}" readonly aria-readonly="true"></label>`;
  if(!nombres.length)return campo('tecnico','Técnico',actual);
  // Un albarán antiguo puede llevar un técnico que ya no está en la lista: se conserva.
  const todos=actual&&!nombres.includes(actual)?[actual,...nombres]:nombres;
  return `<label class="campo">Técnico<select name="tecnico" id="tecnico">${actual?'':'<option value="">Elige técnico</option>'}${todos.map(n=>`<option ${n===actual?'selected':''}>${escapar(n)}</option>`).join('')}</select></label>`;
}
