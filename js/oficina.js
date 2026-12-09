import { estado } from './estado.js';
import { pedirCopiaCliente } from './dialogos.js';
import { permisosCuenta } from './cuentas.js';
import { guardar, obtener, listar } from './db.js';
import { puedeEnviarCorreo, enviarCorreoM365, config } from './m365.js';
import { generarPDF, nombrePDF } from './pdf.js';
import { aviso, descargar, fecha, decimal, moneda, totales } from './utilidades.js';
export async function prepararOficina(a,empresa){const blob=await generarPDF(a,empresa);return new File([blob],nombrePDF(a),{type:'application/pdf'});}
export function validarDestinatarios(texto){const correos=String(texto||'').trim();if(!correos)return '';if(correos.split(',').some(v=>!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v.trim())))throw new Error('Configura un email de la oficina válido en Ajustes o Gestión TQM.');return correos.split(',').map(v=>v.trim()).join(', ');}
export async function correoOficina(empresa){const correo=estado.modo==='gestion'?(await obtener('spMeta',1))?.tecnicosApp?.correo:null;return {oficina:correo?.oficina?.trim()||empresa.emailOficina||'',asunto:correo?.asunto?.trim()||empresa.asuntoOficina||'Albarán {numero} · {cliente}',copiaCliente:correo?.copiaCliente!==false};}
export function enlaceCorreo(oficina,cliente,asunto,cuerpo){return `mailto:${encodeURIComponent(oficina)}?${cliente?'cc='+encodeURIComponent(cliente)+'&':''}subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;}
export async function enviarOficina(a,empresa,file){
  const permisos=await permisosCuenta(),correo=await correoOficina(empresa),email=validarDestinatarios(correo.oficina);
  const ficha=a.clienteId?await obtener('clientes',a.clienteId):null;
  const directo=await puedeEnviarCorreo().catch(()=>false);
  const copia=correo.copiaCliente?await pedirCopiaCliente(ficha?.email||a.clienteSnapshot?.email||'',{para:email,directo}):{copia:false,email:''};if(!copia)return false;
  const cliente=copia.copia?validarDestinatarios(copia.email):'';if(copia.copia&&(!cliente||cliente.includes(',')))throw new Error('Escribe un email válido para el cliente.');
  if(!email&&!cliente)throw new Error('Configura un email de la oficina válido en Ajustes o Gestión TQM.');
  const asunto=correo.asunto.replaceAll('{numero}',a.numero).replaceAll('{cliente}',a.clienteSnapshot.nombre);
  const direcciones=[email,cliente].filter(Boolean).join(', ');
  const cuerpo=`Para: ${direcciones}\nCliente: ${a.clienteSnapshot.nombre}\nFecha: ${fecha(a.fecha)}\nHoras: ${decimal(a.horasComputar)}\nTipo de cobro: ${a.tipoCobro||'Facturable'}${empresa.mostrarImportes&&permisos.importes?'\nTotal: '+moneda(totales(a.lineas).total):''}\n${a.pdfSharePointUrl||a.pdfOneDriveUrl||'Adjunta el PDF de este albarán.'}`;
  if(directo){
    // 1.8.14: envío directo con Microsoft 365. PDF de más de 3 MB: va el enlace de Gestión en lugar del adjunto.
    const pendiente={para:email||cliente,cc:email?cliente:'',asunto,cuerpo:cuerpoDirecto(a,empresa,permisos)};
    if(!navigator.onLine&&!(await config()).demo){await guardar('albaranes',{...(await obtener('albaranes',a.id)),correoPendiente:pendiente});aviso('Sin conexión: el correo se enviará solo cuando vuelva la cobertura.');return true;}
    try{await enviarPendiente(a,pendiente,file);}catch(e){if(e.sinPermiso)throw e;if(!navigator.onLine||e instanceof TypeError){await guardar('albaranes',{...(await obtener('albaranes',a.id)),correoPendiente:pendiente});aviso('No hay conexión: el correo se enviará solo más tarde.');return true;}throw e;}
    aviso('Correo enviado a '+[pendiente.para,pendiente.cc].filter(Boolean).join(', ')+'.');return true;
  }
  if(navigator.canShare?.({files:[file]})&&navigator.share){
    try{await navigator.clipboard.writeText(direcciones);aviso('Direcciones copiadas: pégalas en Para');}catch{aviso('Pon estas direcciones en Para: '+direcciones);}
    try{await navigator.share({files:[file],title:asunto,text:cuerpo});}catch(e){if(e.name==='AbortError')return false;throw e;}
  }else {descargar(file,nombrePDF(a));location.href=enlaceCorreo(email||cliente,email?cliente:'',asunto,cuerpo);}
  const actual=await obtener('albaranes',a.id);await guardar('albaranes',{...actual,enviadoOficina:new Date().toISOString()});aviso('Envío preparado en la aplicación del teléfono.');return true;
}

function cuerpoDirecto(a,empresa,permisos){return `Albarán ${a.numero}\nCliente: ${a.clienteSnapshot.nombre}\nFecha: ${fecha(a.fecha)}\nHoras / servicios: ${decimal(a.horasComputar)}\nTipo de cobro: ${a.tipoCobro||'Facturable'}${empresa.mostrarImportes&&permisos.importes?'\nTotal: '+moneda(totales(a.lineas).total):''}\n\nSe adjunta el albarán en PDF.`;}
async function enviarPendiente(a,p,archivo){const grande=archivo&&archivo.size>3e6,enlace=a.pdfSharePointUrl||a.pdfOneDriveUrl;
  if(grande&&!enlace)throw new Error('El PDF pesa demasiado para enviarlo adjunto. Espera a que se suba a Gestión y vuelve a enviarlo.');
  await enviarCorreoM365({...p,cuerpo:grande?p.cuerpo.replace('Se adjunta el albarán en PDF.','El PDF está en: '+enlace):p.cuerpo,archivo:grande?null:archivo});
  const actual=await obtener('albaranes',a.id);const {correoPendiente,...resto}=actual||a;await guardar('albaranes',{...resto,enviadoOficina:new Date().toISOString()});}
// Correos que no salieron por falta de cobertura: se envían solos al volver la conexión.
let enviando=false;
export async function enviarCorreosPendientes(){if(enviando||estado.modo!=='gestion'||!navigator.onLine)return;enviando=true;try{const empresa=await obtener('empresa',1);for(const a of (await listar('albaranes')).filter(x=>x.correoPendiente)){try{await enviarPendiente(a,a.correoPendiente,await prepararOficina(a,empresa));aviso('Correo pendiente enviado: albarán '+a.numero+'.');}catch{}}}finally{enviando=false;}}
