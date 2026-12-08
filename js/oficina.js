import { estado } from './estado.js';
import { pedirCopiaCliente } from './dialogos.js';
import { permisosCuenta } from './cuentas.js';
import { guardar, obtener } from './db.js';
import { generarPDF, nombrePDF } from './pdf.js';
import { aviso, descargar, fecha, decimal, moneda, totales } from './utilidades.js';
export async function prepararOficina(a,empresa){const blob=await generarPDF(a,empresa);return new File([blob],nombrePDF(a),{type:'application/pdf'});}
export function validarDestinatarios(texto){const correos=String(texto||'').trim();if(!correos)return '';if(correos.split(',').some(v=>!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v.trim())))throw new Error('Configura un email de la oficina válido en Ajustes o Gestión TQM.');return correos.split(',').map(v=>v.trim()).join(', ');}
export async function correoOficina(empresa){const correo=estado.modo==='gestion'?(await obtener('spMeta',1))?.tecnicosApp?.correo:null;return {oficina:correo?.oficina?.trim()||empresa.emailOficina||'',asunto:correo?.asunto?.trim()||empresa.asuntoOficina||'Albarán {numero} · {cliente}',copiaCliente:correo?.copiaCliente!==false};}
export function enlaceCorreo(oficina,cliente,asunto,cuerpo){return `mailto:${encodeURIComponent(oficina)}?${cliente?'cc='+encodeURIComponent(cliente)+'&':''}subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;}
export async function enviarOficina(a,empresa,file){
  const permisos=await permisosCuenta(),correo=await correoOficina(empresa),email=validarDestinatarios(correo.oficina);
  const ficha=a.clienteId?await obtener('clientes',a.clienteId):null;
  const copia=correo.copiaCliente?await pedirCopiaCliente(ficha?.email||a.clienteSnapshot?.email||''):{copia:false,email:''};if(!copia)return false;
  const cliente=copia.copia?validarDestinatarios(copia.email):'';if(copia.copia&&(!cliente||cliente.includes(',')))throw new Error('Escribe un email válido para el cliente.');
  if(!email&&!cliente)throw new Error('Configura un email de la oficina válido en Ajustes o Gestión TQM.');
  const asunto=correo.asunto.replaceAll('{numero}',a.numero).replaceAll('{cliente}',a.clienteSnapshot.nombre);
  const direcciones=[email,cliente].filter(Boolean).join(', ');
  const cuerpo=`Para: ${direcciones}\nCliente: ${a.clienteSnapshot.nombre}\nFecha: ${fecha(a.fecha)}\nHoras: ${decimal(a.horasComputar)}\nTipo de cobro: ${a.tipoCobro||'Facturable'}${empresa.mostrarImportes&&permisos.importes?'\nTotal: '+moneda(totales(a.lineas).total):''}\n${a.pdfSharePointUrl||a.pdfOneDriveUrl||'Adjunta el PDF de este albarán.'}`;
  if(navigator.canShare?.({files:[file]})&&navigator.share){
    try{await navigator.clipboard.writeText(direcciones);aviso('Direcciones copiadas: pégalas en Para');}catch{aviso('Pon estas direcciones en Para: '+direcciones);}
    try{await navigator.share({files:[file],title:asunto,text:cuerpo});}catch(e){if(e.name==='AbortError')return false;throw e;}
  }else {descargar(file,nombrePDF(a));location.href=enlaceCorreo(email||cliente,email?cliente:'',asunto,cuerpo);}
  const actual=await obtener('albaranes',a.id);await guardar('albaranes',{...actual,enviadoOficina:new Date().toISOString()});aviso('Envío preparado en la aplicación del teléfono.');return true;
}
