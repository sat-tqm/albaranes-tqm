import { estado } from './estado.js';
import { listar, obtener } from './db.js';
import { decimal, escapar, fecha, redondear, moneda } from './utilidades.js';
import { etiquetasCliente, tieneServicio, esBonoDe } from './servicios.js';

export function saldoBono(b, documentos) {
  const total=Number(b.HorasContratadas)||0;
  const ligados=documentos.filter(a=>String(a.BonoLookupId)===String(b.id)).sort((a,b)=>String(a.Fecha).localeCompare(String(b.Fecha))||Number(a.id)-Number(b.id));
  const consumido=redondear(ligados.reduce((n,a)=>n+(Number(a.Horas)||0),0));
  if(!total)return {total,consumido,libres:0,usadas:0,pct:100,n:1,ligados};
  const terminados=Math.floor(consumido/total+1e-9),usadas=redondear(consumido-terminados*total);
  return {total,consumido,usadas,libres:redondear(total-usadas),pct:Math.round(usadas/total*100),n:terminados+1,ligados};
}
export function periodoHoras(tipo,fecha=new Date()) {
  const y=fecha.getFullYear(),m=fecha.getMonth(),inicio=new Date(y,tipo==='Anual'?0:tipo==='Trimestral'?Math.floor(m/3)*3:m,1),fin=new Date(y,inicio.getMonth()+(tipo==='Anual'?12:tipo==='Trimestral'?3:1),1);
  const iso=f=>`${f.getFullYear()}-${String(f.getMonth()+1).padStart(2,'0')}-01`;
  return {inicio:iso(inicio),fin:iso(fin),etiqueta:tipo==='Anual'?'año':tipo==='Trimestral'?'trimestre':'mes'};
}
// Año de contrato (1.8.7, Videovigilancia): de la fecha de alta del servicio a la misma fecha del año siguiente. Sin fecha: año natural.
export function periodoContrato(inicioServicio,fecha=new Date()){
  const f=String(inicioServicio||'').slice(0,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(f))return {...periodoHoras('Anual',fecha),etiqueta:'año'};
  const [,m0,d0]=f.split('-').map(Number),dia=yy=>new Date(yy,m0-1,d0),iso=x=>`${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
  const hoyIso=iso(fecha);let y=fecha.getFullYear();if(iso(dia(y))>hoyIso)y--;
  return {inicio:iso(dia(y)),fin:iso(dia(y+1)),etiqueta:'año de contrato'};
}
export const normalizar=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toLowerCase();
export function opcionesVariables(tarifas,{administradas=false,guardada}={}){
  const lista=[],nombres=new Set(),base={valor:'manoobra',nombre:'Mano de obra',referencia:'',iva:21,tarifaId:null};
  for(const t of tarifas.filter(t=>t.variable===true&&t.activa).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'))){const n=normalizar(t.nombre);if(nombres.has(n))continue;nombres.add(n);lista.push({valor:'var-'+t.id,nombre:t.nombre,referencia:t.referencia||'',iva:t.iva??21,tarifaId:t.id});}
  if(!administradas&&!nombres.has(normalizar(base.nombre)))lista.push(base);
  if(guardada){const valor=guardada.tarifaId?'var-'+guardada.tarifaId:'manoobra',op=guardada.tarifaId?{valor,nombre:guardada.nombre||base.nombre,referencia:guardada.referencia||'',iva:guardada.iva??21,tarifaId:guardada.tarifaId}:base;for(let i=lista.length-1;i>=0;i--)if(lista[i].valor!==valor&&normalizar(lista[i].nombre)===normalizar(op.nombre))lista.splice(i,1);const i=lista.findIndex(t=>t.valor===valor);if(i<0)lista.push(op);else if(guardada.tarifaId)lista[i]=op;}
  return lista.sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
}
const positivo=v=>Math.max(0,Number(v)||0);
const tieneValor=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
export const verdadero=v=>v===true||v===1||['si','true','1'].includes(normalizar(v));
export function contratosCliente(servicios,documentos,reglas,clienteId,fecha=new Date()){
  const planes=Object.values(reglas?.planes||{});
  return servicios.filter(s=>String(s.ClienteLookupId)===String(clienteId)&&s.Estado==='Activo'&&![false,0].includes(s.Mantenimiento)&&!['no','false'].includes(normalizar(s.Mantenimiento))).map(s=>{
    const plan=planes.find(p=>!p.bono&&tieneValor(p.tipoId)&&tieneValor(s.TipoServicioLookupId)&&tieneValor(s.Modalidad)&&String(p.tipoId)===String(s.TipoServicioLookupId)&&normalizar(p.plan)===normalizar(s.Modalidad));
    const horas=tieneValor(s.HorasIncluidas)?positivo(s.HorasIncluidas):positivo(plan?.horas),salidas=tieneValor(s.SalidasIncluidas)?positivo(s.SalidasIncluidas):positivo(plan?.salidas),actuaciones=Math.floor(positivo(plan?.actuaciones))||(!plan&&/cctv|videovigilancia/i.test(String(s.Modalidad||''))?10:0);
    // Plan por actuaciones (Videovigilancia): N actuaciones por año de contrato, cada albarán cuenta 1; si no, horas por mes/trimestre/año.
    const periodo=actuaciones>0?periodoContrato(s.FechaInicio,fecha):periodoHoras(s.PeriodoHoras||plan?.periodo||'Mensual',fecha);
    const ligados=documentos.filter(a=>String(a.ServicioLookupId)===String(s.id)&&a.Fecha?.slice(0,10)>=periodo.inicio&&a.Fecha.slice(0,10)<periodo.fin);
    const usadas=redondear(ligados.reduce((n,a)=>n+positivo(a.Horas),0)),salidasUsadas=ligados.filter(a=>verdadero(a.Salida)).length;
    // 1.8.14: cada albarán CCTV cuenta sus «Nº de servicios» (mínimo 1)
    const actuacionesUsadas=actuaciones>0?ligados.reduce((n,a)=>n+Math.max(1,Math.round(positivo(a.Horas))),0):0;
    return {...s,plan,horas,salidas,HorasIncluidas:horas,SalidasIncluidas:salidas,usadas,horasUsadas:usadas,salidasUsadas,actuaciones,actuacionesUsadas,actuacionesLibres:Math.max(0,actuaciones-actuacionesUsadas),libres:actuaciones>0?Math.max(0,actuaciones-actuacionesUsadas):redondear(horas-usadas),periodo,esContrato:!!plan||horas>0||salidas>0||actuaciones>0};
  }).filter(s=>s.esContrato);
}
// 1.8.32: Estándar y Bono son planes alternativos, nunca van juntos. Con horas o salidas incluidas manda el contrato y no hay bono.
// Solo un albarán que ya se cargó al bono lo conserva al reabrirlo (y entonces no usa el contrato), para no cambiarle el cobro.
const conIncluido=s=>!(s.actuaciones>0)&&(s.horas>0||s.salidas>0);
export function planUnico(bono,contratos,eraBono=false){
  if(!bono||!contratos.some(conIncluido))return {bono,contratos};
  return eraBono?{bono,contratos:contratos.filter(s=>!conIncluido(s))}:{bono:null,contratos};
}
export async function controlCliente(clienteId,excluirId=null,fecha=new Date()) {
  if(estado.modo!=='gestion')return controlLocal(clienteId,excluirId,fecha);
  const [bonos,servicios,remotos,locales,meta]=await Promise.all(['spBonos','spServicios','spAlbaranes','albaranes'].map(listar).concat(obtener('spMeta',1)));
  // Todos los del móvil, no solo los de este cliente: un bono compartido gasta horas desde varios. Cada saldo filtra por su bono o servicio.
  const local=locales.filter(a=>!a.eliminadoGestion&&a.id!==excluirId&&a.spClienteId);
  const sustituidos=new Set(local.filter(a=>a.spAlbaranId).map(a=>String(a.spAlbaranId)));
  const excluido=locales.find(a=>a.id===excluirId);if(excluido?.spAlbaranId&&!excluido.eliminadoGestion)sustituidos.add(String(excluido.spAlbaranId));
  // 1.8.48: los anulados en Gestión no gastan bono ni contrato, tampoco la copia del móvil que los creó.
  const anulados=new Set(remotos.filter(a=>String(a.Anulacion||'').trim()).map(a=>String(a.id)));
  const documentos=remotos.filter(a=>!sustituidos.has(String(a.id))&&!anulados.has(String(a.id))).concat(local.filter(a=>!anulados.has(String(a.spAlbaranId))).map(a=>({id:'local-'+a.id,Title:a.numero||'Borrador',Fecha:a.fecha,Horas:a.manoObraCortesia?0:a.horasComputar||0,Salida:!!a.salida&&!a.salidaCortesia,BonoLookupId:a.tipoCobro==='Bono'?a.bonoId:null,ServicioLookupId:a.tipoCobro==='Contrato'?a.servicioId:null,pendiente:a.estadoSubida!=='Subido a Gestión TQM'})));
  const propio=b=>Number(String(b.ClienteLookupId)===String(clienteId));
  const b=bonos.filter(b=>esBonoDe(b,clienteId)&&normalizar(b.Estado)!=='cerrado').sort((a,b)=>propio(b)-propio(a)||String(b.FechaCompra).localeCompare(String(a.FechaCompra))||Number(b.id)-Number(a.id))[0];
  // Tarifa con contrato (1.8.3): cualquier servicio contratado (TPV, Balanza, Básico, Estándar o Bono) da el precio «con contrato» en lo que no esté incluido.
  const tipos=meta?.tiposServicio||{},conColumna=!meta?.columnas?.Servicios||meta.columnas.Servicios.includes('Mantenimiento'),contratados=servicios.filter(s=>tieneServicio(s,tipos,conColumna));
  const servicioContratado=etiquetasCliente(clienteId,contratados,bonos,tipos);
  const {bono,contratos}=planUnico(b?{...b,...saldoBono(b,documentos)}:null,contratosCliente(contratados,documentos,meta?.reglasCobro,clienteId,fecha),excluido?.tipoCobro==='Bono'&&String(excluido.spClienteId)===String(clienteId));
  return {bono,contratos,reglaBono:Object.values(meta?.reglasCobro?.planes||{}).find(p=>p.bono===true)||null,documentos,servicioContratado,tarifaContrato:servicioContratado.length>0||contratos.length>0||!!b};
}
// Cálculo puro: las líneas del técnico se conservan aparte de las automáticas.
// Precio de una tarifa: el «con contrato» si el cliente tiene servicio contratado y la tarifa lo tiene; si no, el normal.
export const precioTarifa=(t,conContrato)=>conContrato&&tieneValor(t?.precioContrato)?positivo(t.precioContrato):positivo(t?.precio);
export const esPorKm=t=>normalizar(t?.unidad)==='km';
export function calcularCobro({control,actuacion,desplazamiento,horas=0,sinCargo=false,servicioId,preferencia,tipoTrabajo,lineas=[],km=0,cortesia=false,cortesiaManoObra=false,manoObra}){
  // 1.8.43: mano de obra de cortesía: las horas salen a 0 € y no gastan bono ni contrato; la salida y el material siguen su cobro normal.
  const obraCortesia=!!cortesiaManoObra&&!sinCargo,sinHoras=!!manoObra||obraCortesia;
  // 1.8.12: cliente con contrato por actuaciones (CCTV): «Actuacion» gasta una de las del año; «Normal» = trabajo de otra cosa (sus otros contratos, bono o facturable).
  const candidatos=tipoTrabajo==='Normal'?control.contratos.filter(s=>!(s.actuaciones>0)):tipoTrabajo==='Actuacion'?control.contratos.filter(s=>s.actuaciones>0):control.contratos;
  const contrato=(sinHoras?candidatos.find(s=>!(s.actuaciones>0)&&s.salidasUsadas<s.salidas):null)||candidatos.find(s=>String(s.id)===String(servicioId))||candidatos[0],bono=control.bono;
  const tipoCobro=sinCargo?'Sin cargo':sinHoras?(desplazamiento&&!cortesia&&contrato&&!(contrato.actuaciones>0)&&contrato.salidasUsadas<contrato.salidas?'Contrato':'Facturable'):contrato&&(tipoTrabajo==='Actuacion'||!(preferencia==='Bono'&&bono?.libres>0))?'Contrato':bono?'Bono':'Facturable';
  const h=positivo(horas),s=tipoCobro==='Contrato'?contrato:null,plan=s?.plan;
  const porActuacion=!!(s&&s.actuaciones>0),servicios=porActuacion?Math.max(1,Math.round(h)):0,serviciosIncluidos=porActuacion?Math.min(servicios,Math.max(0,s.actuaciones-s.actuacionesUsadas)):0,actuacionIncluida=serviciosIncluidos>0;
  const horasIncluidas=sinHoras?0:tipoCobro==='Contrato'?(porActuacion?serviciosIncluidos:Math.min(h,Math.max(0,s.libres))):tipoCobro==='Bono'?(estado.modo==='gestion'?h:Math.min(h,bono.libres)):0;
  const horasFacturables=sinCargo||sinHoras?0:redondear((porActuacion?servicios:h)-horasIncluidas),salida=!!desplazamiento;
  const salidaCortesia=salida&&!!cortesia&&!sinCargo,salidaIncluida=!!(s&&salida&&!salidaCortesia&&s.salidasUsadas<s.salidas),salidaFacturable=salida&&!sinCargo&&!salidaCortesia&&!salidaIncluida;
  const conContrato=!!control.tarifaContrato,porKm=esPorKm(desplazamiento),kms=porKm?positivo(km):0;
  // Las reglas de Gestión (ReglasCobro) mandan; si no fijan precio, la tarifa con o sin contrato. Por km: precio del km × km.
  const planSalida=sinHoras?contrato?.plan:plan;
  const precioHora=positivo((obraCortesia?contrato?.plan:plan)?.precioHora??precioTarifa(actuacion,conContrato)),precioSalida=porKm?precioTarifa(desplazamiento,conContrato):positivo((tipoCobro==='Bono'||sinHoras&&bono?control.reglaBono?.precioSalida:planSalida?.precioSalida)??precioTarifa(desplazamiento,conContrato));
  const salidaContrato=sinHoras?contrato:s;
  const automaticas=[],nombrePlan=plan?[plan.tipo,plan.plan].filter(Boolean).join(' '):s?.Title;
  const agregar=(t,descripcion,cantidad,precio,valor)=>{if(cantidad>0)automaticas.push({auto:true,actuacionId:t.id,referencia:t.referencia||'',descripcion,cantidad,precio,iva:t.iva,...(sinCargo?{precioSinCargo:valor}:{})});};
  const rango=n=>n>1?`${s.actuacionesUsadas+1}-${s.actuacionesUsadas+n}`:`${s.actuacionesUsadas+1}`;
  // 1.8.14: servicios CCTV por unidades: incluidos hasta agotar los del año de contrato; el resto, al precio de la tarifa con contrato.
  if(obraCortesia){
    const servicio=tipoTrabajo==='Actuacion',porHoras=!servicio&&normalizar(actuacion?.unidad)==='h';
    const linea=manoObra?{t:{id:null,referencia:manoObra.referencia,iva:manoObra.iva??21},nombre:manoObra.nombre||'Mano de obra',cantidad:positivo(manoObra.precio)>0?1:0,valor:positivo(manoObra.precio)}
      :actuacion?{t:actuacion,nombre:actuacion.nombre,cantidad:servicio?Math.max(1,Math.round(h)):porHoras?h:1,valor:porHoras||servicio?precioHora:precioTarifa(actuacion,conContrato)}:null;
    if(linea?.cantidad>0){agregar(linea.t,`${linea.nombre} · cortesía (descuento 100 %)`,linea.cantidad,0);Object.assign(automaticas[automaticas.length-1],{precioSinCargo:linea.valor,cortesia:true});}
  }else if(manoObra){if(positivo(manoObra.precio)>0)automaticas.push({auto:true,actuacionId:null,referencia:manoObra.referencia||'',descripcion:manoObra.nombre||'Mano de obra',cantidad:1,precio:sinCargo?0:positivo(manoObra.precio),iva:manoObra.iva??21,...(sinCargo?{precioSinCargo:positivo(manoObra.precio)}:{})});
  }else if(actuacion&&porActuacion){if(horasIncluidas)agregar(actuacion,`Servicio ${nombrePlan} · ${horasIncluidas>1?horasIncluidas+' servicios incluidos':'servicio incluido'} (${rango(horasIncluidas)} de ${s.actuaciones}, ${s.periodo.etiqueta})`,horasIncluidas,0);
    if(horasFacturables)agregar(actuacion,`Servicio ${nombrePlan} · ${horasFacturables>1?horasFacturables+' servicios facturables':'servicio facturable'} (agotados los ${s.actuaciones} del ${s.periodo.etiqueta})`,horasFacturables,precioHora);
    if(sinCargo)agregar(actuacion,`Servicio ${nombrePlan} · sin cargo`,servicios,0,precioHora);
  }else if(actuacion){if(normalizar(actuacion.unidad)==='h'){
    if(horasIncluidas)agregar(actuacion,porActuacion?`${actuacion.nombre} · actuación ${s.actuacionesUsadas+1} de ${s.actuaciones} incluida en ${nombrePlan} (${s.periodo.etiqueta})`:`${actuacion.nombre} · ${decimal(horasIncluidas)} h incluidas en ${tipoCobro==='Bono'?'bono':nombrePlan}`,horasIncluidas,0);
    if(horasFacturables)agregar(actuacion,`${actuacion.nombre} · horas facturables`,horasFacturables,precioHora);
    if(sinCargo)agregar(actuacion,`${actuacion.nombre} · sin cargo`,h,0,precioHora);
  }else agregar(actuacion,actuacionIncluida?`${actuacion.nombre} · actuación ${s.actuacionesUsadas+1} de ${s.actuaciones} incluida`:actuacion.nombre,1,sinCargo||tipoCobro==='Bono'||actuacionIncluida?0:precioTarifa(actuacion,conContrato),precioTarifa(actuacion,conContrato));}
  if(desplazamiento)agregar(desplazamiento,`${desplazamiento.nombre}${porKm?` · ${decimal(kms)} km`:''} · ${sinCargo?'sin cargo':salidaCortesia?'cortesía (descuento 100 %)':salidaIncluida?`salida incluida (${s.salidasUsadas+1} de ${s.salidas} este ${s.periodo.etiqueta})`:`salida facturable${salidaContrato?.salidas>0?` (${salidaContrato.salidas>1?'las '+salidaContrato.salidas+' incluidas ya están usadas':'la incluida ya está usada'} este ${salidaContrato.periodo.etiqueta})`:''}`}`,porKm?kms:1,salidaFacturable?precioSalida:0,precioSalida);
  if(salidaCortesia){const l=automaticas[automaticas.length-1];if(l&&l.actuacionId===desplazamiento.id)Object.assign(l,{precioSinCargo:precioSalida,cortesia:true});}
  const manuales=lineas.filter(l=>!l.auto).map(l=>{const precio=l.precioSinCargo??l.precio;return {...l,precio:sinCargo?0:precio,...(sinCargo?{precioSinCargo:precio}:{})};});
  const todas=[...automaticas,...manuales],importeFacturable=sinCargo?0:redondear(todas.reduce((n,l)=>n+redondear(l.cantidad*l.precio),0));
  const conceptos=[];if(manoObra&&!sinCargo&&!obraCortesia&&positivo(manoObra.precio)>0)conceptos.push(`${manoObra.nombre||'mano de obra'} por ${moneda(manoObra.precio)}`);if(porActuacion&&horasFacturables&&precioHora>0)conceptos.push(`${decimal(horasFacturables)} ${horasFacturables>1?'servicios':'servicio'} a ${moneda(precioHora)}`);if(!porActuacion&&actuacion&&normalizar(actuacion.unidad)==='h'&&horasFacturables&&precioHora>0)conceptos.push(`${decimal(horasFacturables)} h a ${moneda(precioHora)}/h`);
  if(!sinHoras&&!porActuacion&&actuacion&&normalizar(actuacion.unidad)!=='h'&&!sinCargo&&tipoCobro!=='Bono'&&!actuacionIncluida&&precioTarifa(actuacion,conContrato)>0)conceptos.push(`${actuacion.nombre} a ${moneda(precioTarifa(actuacion,conContrato))}`);
  if(salidaFacturable&&precioSalida>0)conceptos.push(porKm?`${decimal(kms)} km a ${moneda(precioSalida)}/km`:`la salida a ${moneda(precioSalida)}`);
  const material=redondear(manuales.reduce((n,l)=>n+redondear(l.cantidad*l.precio),0));if(material>0)conceptos.push(`material y actuaciones por ${moneda(material)}`);
  const avisoFacturacion=importeFacturable>0?`Se facturarán ${conceptos.join(' y ')} (total ${moneda(importeFacturable)} sin IVA)`:'';
  return {tipoCobro,...(tipoTrabajo?{tipoTrabajo}:{}),manoObraCortesia:obraCortesia,...(sinHoras?{actuacionContrato:null,servicios:0}:porActuacion?{actuacionContrato:actuacionIncluida?'incluida':'facturable',servicios}:{}),servicioId:s?.id||null,bonoId:tipoCobro==='Bono'?bono.id:null,manoObra:manoObra?{precio:positivo(manoObra.precio),...(manoObra.tarifaId?{nombre:manoObra.nombre||'Mano de obra',referencia:manoObra.referencia||'',iva:manoObra.iva??21,tarifaId:manoObra.tarifaId}:{})}:null,actuacionId:manoObra?null:actuacion?.id||null,actuacionNombre:manoObra?(manoObra.nombre||'Mano de obra'):actuacion?.nombre||'',desplazamientoId:desplazamiento?.id||null,salida,kmDesplazamiento:porKm?kms:null,tarifaContrato:conContrato,horasIncluidas:redondear(horasIncluidas),horasFacturables,salidaIncluida,salidaFacturable,salidaCortesia,importeFacturable,sinCargo,lineas:todas,avisoFacturacion};
}
export function resumenCobro(a,importes=true){if(a.horasIncluidas===undefined)return '';return `${a.manoObraCortesia?'mano de obra de cortesía':a.manoObra?(a.manoObra.nombre||'mano de obra'):a.actuacionContrato?`${decimal(a.horasIncluidas)} serv. incluidos · ${decimal(a.horasFacturables)} serv. facturables`:`${decimal(a.horasIncluidas)} h incluidas · ${decimal(a.horasFacturables)} h facturables`} · ${a.salida?(a.sinCargo?'salida sin cargo':a.salidaCortesia?'salida de cortesía':a.salidaIncluida?'salida incluida':'salida facturable'):'sin desplazamiento'}${importes&&a.importeFacturable!==undefined?` · ${moneda(a.importeFacturable)} sin IVA`:''}`;}
// Con todo de cortesía no hay nada facturable: se enseña «Cortesía» en vez de «Facturable» (1.8.43).
export const tipoCobroVisible=a=>a.manoObraCortesia&&(a.tipoCobro||'Facturable')==='Facturable'&&!(Number(a.importeFacturable)>0)&&!a.salidaFacturable?'Cortesía':a.tipoCobro||'Facturable';
// Línea «A facturar» para el correo y el PDF (1.8.42): lo que se cobra al cliente o «Todo incluido…» si no hay nada.
export function lineaAFacturar(a,importes=true){if(a.horasIncluidas===undefined)return '';
  if(a.sinCargo||a.tipoCobro==='Sin cargo')return 'A facturar: nada (sin cargo)';
  const partes=[],hf=Number(a.horasFacturables)||0,material=(a.lineas||[]).some(l=>!l.auto&&Number(l.cantidad)*Number(l.precio)>0);
  if(a.manoObra&&!a.manoObraCortesia&&positivo(a.manoObra.precio)>0)partes.push(a.manoObra.nombre||'mano de obra');
  else if(hf>0)partes.push(a.actuacionContrato?`${decimal(hf)} ${hf>1?'servicios':'servicio'}`:`${decimal(hf)} h`);
  if(a.salidaFacturable)partes.push(Number(a.kmDesplazamiento)>0?`salida (${decimal(a.kmDesplazamiento)} km)`:'salida');
  if(material)partes.push('material');
  const importe=Number(a.importeFacturable)||0;
  if(!partes.length&&!(importe>0)&&a.manoObraCortesia)return `A facturar: nada (mano de obra de cortesía${a.salidaIncluida?' y salida incluida':a.salidaCortesia?' y salida de cortesía':''})`;
  if(!partes.length&&!(importe>0))return a.tipoCobro==='Bono'?'A facturar: nada, todo incluido en el bono':a.tipoCobro==='Contrato'?'A facturar: nada, todo incluido en el contrato':'';
  return `A facturar: ${partes.join(' + ')||'según el albarán'}${importes&&importe>0?` · ${moneda(importe)} sin IVA`:''}`;}
export function barra(pct){return `<progress class="${pct<75?'verde':pct<100?'ambar':'rojo'}" max="100" value="${Math.min(100,Math.max(0,pct))}" aria-label="Horas consumidas">${Math.round(pct)} %</progress>`;}
export function tarjetaHoras(control,importes=true){const b=control.bono;return (b?`<article class="saldo"><h3>Bono ${b.n}: quedan ${decimal(b.libres)} h de ${decimal(b.total)} h</h3>${barra(b.pct)}<p>Compra: ${escapar(fecha(b.FechaCompra))}</p><small>${b.ligados.filter(a=>a.pendiente).length} albaranes pendientes de subir</small></article>`:'')+control.contratos.map(s=>{const nombre=s.plan?[s.plan.tipo,s.plan.plan].filter(Boolean).join(' '):s.Title;if(s.actuaciones>0)return `<article class="saldo"><h3>${escapar(nombre)}: ${decimal(s.actuacionesUsadas)} de ${decimal(s.actuaciones)} actuaciones este ${escapar(s.periodo.etiqueta)}</h3>${barra(s.actuacionesUsadas/s.actuaciones*100)}<small>Se renueva el ${escapar(fecha(s.periodo.fin))}. Las que no se usan no pasan al año siguiente.</small></article>`;return `<article class="saldo"><h3>${escapar(nombre)}: ${s.horas||s.salidas?`${decimal(s.usadas)} de ${decimal(s.horas)} h · ${decimal(s.salidasUsadas)} de ${decimal(s.salidas)} salidas este ${escapar(s.periodo.etiqueta)}`:`sin horas incluidas${importes&&s.plan?.precioHora!=null?' · hora a '+moneda(s.plan.precioHora):''}${importes&&s.plan?.precioSalida!=null?' · salida a '+moneda(s.plan.precioSalida):''}`}</h3>${s.horas||s.salidas?barra(Math.max(s.horas?s.usadas/s.horas*100:0,s.salidas?s.salidasUsadas/s.salidas*100:0)):''}</article>`;}).join('');}
// Caja pequeña del control de horas (1.8.4): horas libres en grande, barra y «usadas X de Y h». El detalle, al abrirla.
export function tarjetaMini(control){const b=control.bono,s=control.contratos.find(s=>s.horas>0)||control.contratos.find(s=>s.actuaciones>0)||control.contratos[0];
  const d=b?{libres:b.libres,usadas:b.total-b.libres,total:b.total,etiqueta:'bono',u:'h'}:s?.actuaciones>0?{libres:s.actuacionesLibres,usadas:s.actuacionesUsadas,total:s.actuaciones,etiqueta:'este '+s.periodo.etiqueta,u:'act.'}:s?{libres:s.libres,usadas:s.usadas,total:s.horas,etiqueta:'este '+s.periodo.etiqueta,u:'h'}:null;
  if(!d||!d.total)return '<p class="mini-libres">Sin horas incluidas</p>'+(!b&&s?.salidas>0?`<small>${escapar(s.salidas>1?`quedan ${Math.max(0,s.salidas-s.salidasUsadas)} de ${s.salidas} salidas`:s.salidasUsadas<s.salidas?'Salida libre':'Salida usada')}</small>`:'');
  const pct=d.usadas/d.total*100,color=pct<75?'verde':pct<100?'ambar':'rojo';
  return `<p class="mini-libres ${color}"><strong>${decimal(Math.max(0,d.libres))} ${d.u}</strong> libres</p>${barra(pct)}<small>usadas ${decimal(d.usadas)} de ${decimal(d.total)} ${d.u} · ${escapar(d.etiqueta)}</small>${!b&&s?.salidas>0?`<small class="mini-salida">${escapar(s.salidas>1?`quedan ${Math.max(0,s.salidas-s.salidasUsadas)} de ${s.salidas} salidas`:s.salidasUsadas<s.salidas?'Salida libre':'Salida usada')}</small>`:''}`;}
export function propuestaHoras(inicio,fin,{bono=false}={}){if(!inicio||!fin)return 0;const minutos=t=>Number(t.slice(0,2))*60+Number(t.slice(3));let n=minutos(fin)-minutos(inicio);if(n<0)n+=1440;if(!n)return 0;
  // 1.8.37: la primera media hora se cobra entera; después, por cuartos de hora y siempre hacia arriba (35 min = 0,75 h).
  // 17/12/2026 · 1.8.38: con bono, medias horas hacia arriba; sin bono se mantiene el mínimo de media hora y los cuartos.
  return bono?Math.ceil(n/30)/2:Math.max(0.5,Math.ceil(n/15)/4);}
export function avisoHoras(control,tipo,h,servicioId){if(tipo==='Bono'&&estado.modo!=='gestion'&&control.bono&&h>=control.bono.libres)return 'Este trabajo agota el bono. Las horas que superen el saldo se facturarán aparte.';if(tipo==='Bono'&&control.bono&&h>=control.bono.libres)return `Este trabajo agota el bono. ${decimal(Math.max(0,h-control.bono.libres))} h pasan al bono siguiente; avisa a la oficina para renovarlo`;const s=control.contratos.find(s=>String(s.id)===String(servicioId))||(tipo==='Contrato'?control.contratos[0]:null);if(tipo==='Contrato'&&s?.actuaciones>0){if(s.actuacionesUsadas>=s.actuaciones)return `Ya ha usado los ${s.actuaciones} servicios de su año de contrato: se cobra a precio de contrato. Avisa al cliente para que lo renueve`;if(s.actuacionesUsadas===s.actuaciones-1)return `Es el último de sus ${s.actuaciones} servicios del año de contrato: avisa al cliente para que lo renueve`;return '';}if(tipo==='Contrato'&&s&&h>s.libres)return `Se superan las horas del contrato en ${decimal(h-s.libres)} h: se facturarán aparte`;return '';}

async function controlLocal(clienteId,excluirId,fecha){
  const [cliente,planes,bonos,albaranes]=await Promise.all([obtener('clientes',clienteId),listar('planes'),listar('bonosLocales'),listar('albaranes')]);
  if(!cliente)return {bono:null,contratos:[],documentos:[]};
  const documentos=albaranes.filter(a=>!a.eliminadoGestion&&a.id!==excluirId&&!a.spClienteId&&a.clienteId===cliente.id&&(!a.espacio||estado.modo!=='carpeta'||a.espacio===estado.espacio)).map(a=>({id:a.uid,Title:a.numero||'Borrador',Fecha:a.fecha,Horas:a.tipoCobro==='Sin cargo'||a.manoObraCortesia?0:a.horasComputar||0,Salida:a.tipoCobro!=='Sin cargo'&&!!a.salida&&!a.salidaCortesia,ServicioLookupId:cliente.uid,BonoLookupId:a.tipoCobro==='Bono'?a.bonoId:null}));
  const plan=planes.find(p=>p.id===cliente.planId&&p.activo),periodo=periodoHoras(cliente.periodo||plan?.periodo||'Mensual',fecha),ligados=documentos.filter(a=>a.Fecha>=periodo.inicio&&a.Fecha<periodo.fin);
  const horas=tieneValor(cliente.horasIncluidas)?positivo(cliente.horasIncluidas):positivo(plan?.horas),salidas=tieneValor(cliente.salidasIncluidas)?positivo(cliente.salidasIncluidas):positivo(plan?.salidas),usadas=ligados.reduce((n,a)=>n+positivo(a.Horas),0),salidasUsadas=ligados.filter(a=>a.Salida).length;
  const contratos=plan&&!plan.bono||horas||salidas?[{id:cliente.uid,Title:plan?.nombre||'Condiciones propias',plan:plan?{...plan,plan:plan.nombre}:null,horas,salidas,usadas,salidasUsadas,libres:redondear(horas-usadas),periodo}]:[];
  const disponibles=bonos.filter(b=>(b.clienteUid===cliente.uid||b.clienteId===cliente.id)&&b.estado!=='cerrado').sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
  let bono=null;for(const b of disponibles){const total=positivo(b.horas),ligados=documentos.filter(a=>a.BonoLookupId===b.id),consumido=ligados.reduce((n,a)=>n+positivo(a.Horas),0),libres=Math.max(0,redondear(total-consumido));if(libres>0){bono={...b,Title:b.nombre,HorasContratadas:total,FechaCompra:b.fecha,total,consumido,libres,pct:total?consumido/total*100:100,n:1,ligados};break;}}
  const previo=albaranes.find(a=>a.id===excluirId);
  return {...planUnico(bono?.libres>0?bono:null,contratos,previo?.tipoCobro==='Bono'&&previo.clienteId===cliente.id),reglaBono:planes.find(p=>p.bono&&p.activo)||null,documentos,servicioContratado:plan?[plan.nombre]:[],tarifaContrato:!!plan||contratos.length>0||disponibles.length>0};
}

// Lo que le queda incluido al cliente elegido, para verlo al empezar el albarán (1.8.32).
export function saldoCliente(control){
  const contratos=(control.contratos||[]).filter(s=>s.horas>0||s.salidas>0||s.actuaciones>0),lista=[];
  for(const s of contratos){
    const nombre=s.plan?[s.plan.tipo,s.plan.plan].filter(Boolean).join(' '):s.Title||'',prefijo=contratos.length>1?nombre+': ':'';
    if(s.actuaciones>0){const libres=Math.max(0,s.actuaciones-s.actuacionesUsadas);lista.push({texto:libres?`✓ ${nombre||'CCTV'}: quedan ${libres} de ${s.actuaciones}`:`${nombre||'CCTV'}: agotados los ${s.actuaciones}`,libre:libres>0});continue;}
    const mensual=s.periodo.etiqueta==='mes',mes=mensual?new Intl.DateTimeFormat('es-ES',{month:'long'}).format(new Date(s.periodo.inicio+'T12:00:00')):'',cuando=mensual?'en '+mes:'este '+s.periodo.etiqueta,de=mensual?'de '+mes:'del '+s.periodo.etiqueta;
    if(s.horas>0){const libres=Math.max(0,s.libres);lista.push({texto:libres?`✓ ${prefijo}${decimal(libres)} h ${libres===1?'libre':'libres'}${libres<s.horas?' de '+decimal(s.horas):''} ${cuando}`:prefijo+(s.horas===1?`Hora ${de} usada`:`Horas ${de} usadas`),libre:libres>0});}
    if(s.salidas>0){const libres=Math.max(0,s.salidas-s.salidasUsadas);lista.push({texto:libres?`✓ ${prefijo}${s.salidas===1?'Salida libre':`${libres} de ${s.salidas} salidas libres`}`:prefijo+(s.salidas===1?'Salida usada':`${s.salidas} salidas usadas`),libre:libres>0});}
  }
  if(control.bono)lista.push({texto:control.bono.libres>0?`✓ Bono: quedan ${decimal(control.bono.libres)} h`:'Bono: agotado',libre:control.bono.libres>0});
  return lista;
}
