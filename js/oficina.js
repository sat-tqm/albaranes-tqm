import { estado } from './estado.js';
import { pedirCopiaCliente } from './dialogos.js';
import { permisosCuenta } from './cuentas.js';
import { guardar, obtener, listar } from './db.js';
import { puedeEnviarCorreo, enviarCorreoM365, config } from './m365.js';
import { generarPDF, nombrePDF } from './pdf.js';
import { lineaAFacturar, tipoCobroVisible } from './horas.js';
import { aviso, descargar, fecha, decimal, moneda, totales, horas, filasTotales, importeVisible, separarCorreos } from './utilidades.js';
export async function prepararOficina(a,empresa){const blob=await generarPDF(a,empresa);return new File([blob],nombrePDF(a),{type:'application/pdf'});}
export function validarDestinatarios(texto){const correos=String(texto||'').trim();if(!correos)return '';if(correos.split(',').some(v=>!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v.trim())))throw new Error('Configura un email de la oficina válido en Ajustes o Gestión TQM.');return correos.split(',').map(v=>v.trim()).join(', ');}
export async function correoOficina(empresa){const correo=estado.modo==='gestion'?(await obtener('spMeta',1))?.tecnicosApp?.correo:null;return {oficina:correo?.oficina?.trim()||empresa.emailOficina||'',asunto:correo?.asunto?.trim()||empresa.asuntoOficina||'Albarán {numero} · {cliente}',copiaCliente:correo?.copiaCliente!==false};}
export function enlaceCorreo(oficina,cliente,asunto,cuerpo){return `mailto:${encodeURIComponent(oficina)}?${cliente?'cc='+encodeURIComponent(cliente)+'&':''}subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;}
export async function enviarOficina(a,empresa,file){
  const permisos=await permisosCuenta(),correo=await correoOficina(empresa),email=validarDestinatarios(correo.oficina);
  const ficha=a.clienteId?await obtener('clientes',a.clienteId):null;
  const directo=await puedeEnviarCorreo().catch(()=>false);
  const copia=correo.copiaCliente?await pedirCopiaCliente(ficha?.email||a.clienteSnapshot?.email||'',{para:email,directo}):{direcciones:[],modo:'copia'};if(!copia)return false;
  const oficina=separarCorreos(email),vistos=new Set(oficina.map(v=>v.toLowerCase())),clientes=copia.direcciones.filter(v=>{const clave=v.toLowerCase();if(vistos.has(clave))return false;vistos.add(clave);return true;}),cliente=clientes.join(', '),para=email||clientes[0]||'',cc=(email?clientes:clientes.slice(1)).join(', ');
  if(!email&&!cliente)throw new Error('Configura un email de la oficina válido en Ajustes o Gestión TQM.');
  const asunto=correo.asunto.replaceAll('{numero}',a.numero).replaceAll('{cliente}',a.clienteSnapshot.nombre);
  const direcciones=[email,cliente].filter(Boolean).join(', ');
  const opcionesTexto={importes:empresa.mostrarImportes&&permisos.importes,horario:empresa.mostrarHoras},pie=a.pdfSharePointUrl||a.pdfOneDriveUrl||'Adjunta el PDF de este albarán.';
  const cuerpo=`Para: ${direcciones}\n${textoAlbaran(a,opcionesTexto)}\n${pie}`;
  if(directo){
    // 1.8.14: envío directo con Microsoft 365. PDF de más de 3 MB: va el enlace de Gestión en lugar del adjunto.
    const texto=`Para: ${direcciones}\n${cuerpoDirecto(a,empresa,permisos)}`,pendiente=copia.modo==='separado'?[...(email?[{para:email,cc:'',asunto,cuerpo:texto}]:[]),...clientes.map(para=>({para,cc:'',asunto,cuerpo:texto}))]:[{para,cc,asunto,cuerpo:texto}];
    if(!navigator.onLine&&!(await config()).demo){await guardarPendientes(a,pendiente);aviso('Sin conexión: el correo se enviará solo cuando vuelva la cobertura.');return true;}
    try{await enviarPendiente(a,pendiente,file);}catch(e){if(e.sinPermiso)throw e;if(!navigator.onLine||e instanceof TypeError){aviso('Quedan correos pendientes: se enviarán cuando vuelva la conexión.');return true;}throw e;}
    aviso('Correo enviado a '+direcciones+'.');return true;
  }
  if(navigator.canShare?.({files:[file]})&&navigator.share){
    try{await navigator.clipboard.writeText(direcciones);aviso('Direcciones copiadas: pégalas en Para');}catch{aviso('Pon estas direcciones en Para: '+direcciones);}
    try{await navigator.share({files:[file],title:asunto,text:cuerpo});}catch(e){if(e.name==='AbortError')return false;throw e;}
  }else {descargar(file,nombrePDF(a));location.href=enlaceCorreo(para,cc,asunto,`Para: ${direcciones}\n${textoAlbaran(a,{...opcionesTexto,maximo:600})}\n${pie}`);}
  const actual=await obtener('albaranes',a.id);await guardar('albaranes',{...actual,enviadoOficina:new Date().toISOString()});aviso('Envío preparado para '+direcciones+' en la aplicación del teléfono.');return true;
}

function cuerpoDirecto(a,empresa,permisos){return textoAlbaran(a,{importes:empresa.mostrarImportes&&permisos.importes,horario:empresa.mostrarHoras})+'\n\nSe adjunta el albarán en PDF.';}
export function textoAlbaran(a,{importes=false,horario=false,maximo}={}){
  const recortar=v=>{const t=String(v||'').trim();return maximo&&t.length>maximo?t.slice(0,maximo-1)+'…':t;},cabecera=[],bloques=[];
  if(a.numero)cabecera.push('Albarán '+a.numero);
  if(a.clienteSnapshot?.nombre)cabecera.push('Cliente: '+a.clienteSnapshot.nombre);
  if(a.fecha)cabecera.push('Fecha: '+fecha(a.fecha));
  if(a.tecnico)cabecera.push('Técnico: '+a.tecnico);
  if(horario&&a.horaInicio&&a.horaFin)cabecera.push(`Horario: ${a.horaInicio} – ${a.horaFin} (${horas(a.horaInicio,a.horaFin)})`);
  if(cabecera.length)bloques.push(cabecera.join('\n'));
  const trabajo=recortar(a.trabajoRealizado);if(trabajo)bloques.push('TRABAJO REALIZADO\n'+trabajo);
  const lineas=a.lineas||[],precio=l=>importes?' · '+moneda(importeVisible(l)):'';
  // La cantidad solo se añade si la descripción no la dice ya (horas incluidas, kilómetros, una salida…).
  const cantidad=l=>l.auto&&(/ h incluidas en | · horas facturables$/.test(l.descripcion)||String(l.actuacionId)===String(a.desplazamientoId))?(/ · horas facturables$/.test(l.descripcion)?`: ${decimal(l.cantidad)} h`:''):l.cantidad===1?'':`: ${decimal(l.cantidad)}`;
  const actuaciones=lineas.filter(l=>l.auto||l.tipo==='actuacion'),material=lineas.filter(l=>!l.auto&&l.tipo!=='actuacion');
  if(actuaciones.length)bloques.push('ACTUACIONES Y DESPLAZAMIENTO\n'+actuaciones.map(l=>`- ${l.descripcion}${cantidad(l)}${precio(l)}`).join('\n'));
  if(material.length)bloques.push('MATERIAL\n'+material.map(l=>`- ${decimal(l.cantidad)} × ${l.descripcion}${precio(l)}`).join('\n'));
  const observaciones=recortar(a.observaciones);if(observaciones)bloques.push('OBSERVACIONES\n'+observaciones);
  const resumen=[];if(a.horasComputar!==undefined&&!a.manoObra)resumen.push('Horas: '+decimal(a.horasComputar)+(a.manoObraCortesia?' (de cortesía)':''));
  resumen.push('Desplazamiento: '+(!a.salida?'no':a.sinCargo||a.tipoCobro==='Sin cargo'?'sin cargo':a.salidaCortesia?'de cortesía':a.salidaIncluida?'incluido':'facturable'));
  if(a.tipoCobro)resumen.push('Tipo de cobro: '+tipoCobroVisible(a));
  const aFacturar=lineaAFacturar(a,importes);if(aFacturar)resumen.push(aFacturar);
  if(importes)resumen.push(...filasTotales(lineas).map(([n,v])=>n+': '+v));
  bloques.push(resumen.join('\n'));return bloques.join('\n\n');
}

async function guardarPendientes(a,pendientes){const {correoPendiente,enviadoOficina,...resto}=await obtener('albaranes',a.id)||a;await guardar('albaranes',pendientes.length?{...resto,correoPendiente:pendientes}:{...resto,enviadoOficina:new Date().toISOString()});}
const enviandoAlbaranes=new Set();
async function enviarPendiente(a,p,archivo){if(enviandoAlbaranes.has(a.id))throw new Error('Este albarán ya se está enviando.');const grande=archivo&&archivo.size>3e6,enlace=a.pdfSharePointUrl||a.pdfOneDriveUrl;
  if(grande&&!enlace)throw new Error('El PDF pesa demasiado para enviarlo adjunto. Espera a que se suba a Gestión y vuelve a enviarlo.');
  const pendientes=Array.isArray(p)?[...p]:[p];enviandoAlbaranes.add(a.id);
  try{await guardarPendientes(a,pendientes);while(pendientes.length){const correo=pendientes[0];await enviarCorreoM365({...correo,cuerpo:grande?correo.cuerpo.replace('Se adjunta el albarán en PDF.','El PDF está en: '+enlace):correo.cuerpo,archivo:grande?null:archivo});pendientes.shift();await guardarPendientes(a,pendientes);}}finally{enviandoAlbaranes.delete(a.id);}}
// Correos que no salieron por falta de cobertura: se envían solos al volver la conexión.
let enviando=false;
export async function enviarCorreosPendientes(){if(enviando||estado.modo!=='gestion'||!navigator.onLine)return;enviando=true;try{const empresa=await obtener('empresa',1);for(const a of (await listar('albaranes')).filter(x=>!x.eliminadoGestion&&x.correoPendiente)){try{const archivo=await prepararOficina(a,empresa),actual=await obtener('albaranes',a.id);if(!actual?.correoPendiente||enviandoAlbaranes.has(a.id))continue;const pendientes=Array.isArray(actual.correoPendiente)?actual.correoPendiente:[actual.correoPendiente];await enviarPendiente(actual,pendientes,archivo);aviso('Correo pendiente enviado a '+pendientes.flatMap(p=>[p.para,p.cc]).filter(Boolean).join(', ')+': albarán '+a.numero+'.');}catch{}}}finally{enviando=false;}}
