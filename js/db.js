import { leerArchivo } from './utilidades.js';
const TABLAS=['empresa','clientes','actuaciones','albaranes'];
let conexion;
export const EMPRESA = { id:1,nombre:'TQM Sistemas',cif:'',direccion:'C/ Bartolomé de Urdinso Nº13',cp:'20301',poblacion:'Irún',provincia:'Guipúzcoa',telefono:'+34 604 877 193',email:'info@tqmsistemas.com',web:'www.tqmsistemas.com',logo:'',clausulas:'Responsable: TQM Sistemas. Finalidad: gestión del servicio técnico y facturación. Legitimación: ejecución del contrato. Destinatarios: no se cederán datos a terceros salvo obligación legal. Derechos: acceso, rectificación, supresión y demás derechos en info@tqmsistemas.com.',tecnicoPorDefecto:'',serie:'A',siguienteNumero:1,mostrarImportes:true,mostrarHoras:true,mostrarReferencia:false };
function peticion(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function fin(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('Error al guardar los datos.'));tx.onabort=()=>reject(tx.error||new Error('La operación se ha cancelado.'));});}
export async function iniciarDB(){
  if(!indexedDB)throw new Error('Este navegador no permite utilizar IndexedDB.');
  const req=indexedDB.open('albaranes-tqm',1);
  req.onupgradeneeded=()=>{const db=req.result;db.createObjectStore('empresa',{keyPath:'id'});db.createObjectStore('clientes',{keyPath:'id',autoIncrement:true});db.createObjectStore('actuaciones',{keyPath:'id',autoIncrement:true});const a=db.createObjectStore('albaranes',{keyPath:'id',autoIncrement:true});a.createIndex('clienteId','clienteId');a.createIndex('numero','numero',{unique:true});};
  req.onblocked=()=>{document.getElementById('contenido').textContent='Cierra otras pestañas de Albaranes TQM para actualizar la base de datos.';};
  conexion=await peticion(req);conexion.onversionchange=()=>{conexion.close();location.reload();};
  if(!await obtener('empresa',1)){
    const respuesta=await fetch('assets/img/logo-tqm.png');if(!respuesta.ok)throw new Error('No se pudo preparar el logotipo.');const logo=await leerArchivo(await respuesta.blob());
    const tx=conexion.transaction(['empresa','actuaciones'],'readwrite');const terminado=fin(tx);
    // Otra pestaña puede haber inicializado la base mientras se cargaba el logo.
    const consulta=tx.objectStore('empresa').get(1);consulta.onsuccess=()=>{if(consulta.result)return;tx.objectStore('empresa').put({...EMPRESA,logo});['Mantenimiento informático','Instalación','Reparación','Desplazamiento','Configuración de red','Instalación CCTV','Revisión TPV'].forEach((nombre,i)=>tx.objectStore('actuaciones').add({nombre,referencia:'',precio:0,iva:21,unidad:[3,6].includes(i)?'ud':'h',activa:true}));};await terminado;
  }
}
export async function listar(tabla){const tx=conexion.transaction(tabla);return peticion(tx.objectStore(tabla).getAll());}
export async function obtener(tabla,id){return peticion(conexion.transaction(tabla).objectStore(tabla).get(Number(id)));}
export async function guardar(tabla,datos){const tx=conexion.transaction(tabla,'readwrite');const terminado=fin(tx);let id;const r=tx.objectStore(tabla).put(datos);r.onsuccess=()=>{id=r.result;};await terminado;return id;}
export async function eliminar(tabla,id){const tablas=tabla==='clientes'?['clientes','albaranes']:[tabla];const tx=conexion.transaction(tablas,'readwrite');const terminado=fin(tx);let bloqueado=false;if(tabla==='clientes'){const r=tx.objectStore('albaranes').index('clienteId').count(Number(id));r.onsuccess=()=>{if(r.result)bloqueado=true;else tx.objectStore(tabla).delete(Number(id));};}else tx.objectStore(tabla).delete(Number(id));await terminado;if(bloqueado)throw new Error('Este cliente tiene albaranes y no se puede eliminar.');}
export async function guardarAlbaran(datos){
  const tx=conexion.transaction(['empresa','clientes','albaranes'],'readwrite');const terminado=fin(tx);let id, fallo;
  const clientes=tx.objectStore('clientes').get(Number(datos.clienteId));
  clientes.onsuccess=()=>{if(!clientes.result){fallo=new Error('El cliente ya no existe. Selecciona otro cliente.');tx.abort();return;}
    const documento={...datos,clienteId:Number(datos.clienteId),clienteSnapshot:{...clientes.result},modificado:new Date().toISOString()};
    const escribir=()=>{const r=tx.objectStore('albaranes').put(documento);r.onsuccess=()=>{id=r.result;};};
    if(documento.id){const r=tx.objectStore('albaranes').get(documento.id);r.onsuccess=()=>{if(!r.result || r.result.modificado!==documento.modificadoOriginal){fallo=new Error('El albarán ha cambiado en otra pestaña. Vuelve a abrirlo antes de editar.');tx.abort();return;}delete documento.modificadoOriginal;documento.numero=r.result.numero;documento.creado=r.result.creado;documento.estado='pendiente';documento.firma=null;escribir();};}
    else {const r=tx.objectStore('empresa').get(1);r.onsuccess=()=>{const e=r.result;delete documento.modificadoOriginal;documento.numero=`${e.serie}-${documento.fecha.slice(0,4)}-${String(e.siguienteNumero).padStart(4,'0')}`;documento.creado=documento.modificado;documento.firma=null;documento.estado='pendiente';e.siguienteNumero++;tx.objectStore('empresa').put(e);escribir();};}
  };
  try{await terminado;}catch(error){throw fallo||new Error(error?.name==='ConstraintError'?'La numeración ya existe. Revisa la serie y el siguiente número en Ajustes.':error.message);}return id;
}
export async function firmarAlbaran(id,firma,version){const tx=conexion.transaction('albaranes','readwrite');const terminado=fin(tx);let fallo;const r=tx.objectStore('albaranes').get(Number(id));r.onsuccess=()=>{const a=r.result;if(!a||a.modificado!==version){fallo=new Error('El albarán ha cambiado. Ábrelo de nuevo antes de firmar.');tx.abort();return;}tx.objectStore('albaranes').put({...a,firma,estado:'firmado',modificado:new Date().toISOString()});};try{await terminado;}catch(e){throw fallo||e;}}
export async function copia(){const tx=conexion.transaction(TABLAS);const salida={formato:'albaranes-tqm',version:1,exportado:new Date().toISOString()};await Promise.all(TABLAS.map(async t=>salida[t]=await peticion(tx.objectStore(t).getAll())));return salida;}
const texto=v=>typeof v==='string';
const numero=v=>typeof v==='number'&&Number.isFinite(v);
const identificador=v=>Number.isSafeInteger(v)&&v>0;
const imagen=(v,tipo='(?:png|jpeg)')=>texto(v)&&new RegExp(`^data:image/${tipo};base64,[A-Za-z0-9+/=]+$`).test(v);
function validarTextos(obj,campos){return campos.every(c=>texto(obj[c]));}
export function validarCopia(d){
  const fallo=()=>{throw new Error('Copia no válida o incompatible. No se ha modificado ningún dato.');};
  if(!d||d.formato!=='albaranes-tqm'||d.version!==1||TABLAS.some(t=>!Array.isArray(d[t])))fallo();
  const e=d.empresa[0];if(d.empresa.length!==1||!e||e.id!==1||!validarTextos(e,['nombre','cif','direccion','cp','poblacion','provincia','telefono','email','web','clausulas','tecnicoPorDefecto','serie'])||!e.nombre.trim()||!/^[-A-Za-z0-9]{1,12}$/.test(e.serie)||!identificador(e.siguienteNumero)||e.siguienteNumero>99999999||typeof e.mostrarImportes!=='boolean'||typeof e.mostrarHoras!=='boolean'||(e.mostrarReferencia!==undefined&&typeof e.mostrarReferencia!=='boolean')||!imagen(e.logo))fallo();
  for(const t of TABLAS){const ids=new Set();for(const r of d[t]){if(!r||!identificador(r.id)||ids.has(r.id))fallo();ids.add(r.id);}}
  for(const c of d.clientes)if(!validarTextos(c,['nombre','cif','direccion','poblacion','telefono','email','contacto','notas','creado','modificado'])||!c.nombre.trim())fallo();
  for(const a of d.actuaciones)if(!validarTextos(a,['nombre','referencia','unidad'])||!a.nombre.trim()||!numero(a.precio)||a.precio<0||!numero(a.iva)||a.iva<0||a.iva>100||typeof a.activa!=='boolean')fallo();
  const clientes=new Set(d.clientes.map(c=>c.id)),numeros=new Set();
  for(const a of d.albaranes){if(!validarTextos(a,['numero','fecha','horaInicio','horaFin','tecnico','trabajoRealizado','observaciones','creado','modificado'])||!/^[-A-Za-z0-9]+-\d{4}-\d{4,}$/.test(a.numero)||numeros.has(a.numero)||!/^\d{4}-\d{2}-\d{2}$/.test(a.fecha)||!clientes.has(a.clienteId)||!a.clienteSnapshot||!validarTextos(a.clienteSnapshot,['nombre','cif','direccion','poblacion','telefono','email'])||!Array.isArray(a.lineas)||!Array.isArray(a.fotos)||!['pendiente','firmado'].includes(a.estado))fallo();numeros.add(a.numero);
    for(const l of a.lineas)if(!l||!texto(l.descripcion)||!numero(l.cantidad)||l.cantidad<=0||!numero(l.precio)||l.precio<0||!numero(l.iva)||l.iva<0||l.iva>100||!Number.isFinite(l.cantidad*l.precio)||l.cantidad*l.precio>1e12)fallo();
    for(const f of a.fotos)if(!f||!imagen(f.dataURL,'jpeg')||!texto(f.descripcion))fallo();
    if(a.estado==='firmado'){if(!a.firma||!imagen(a.firma.dataURL,'png')||!validarTextos(a.firma,['nombre','dni','fecha'])||!a.firma.nombre.trim()||!Number.isFinite(Date.parse(a.firma.fecha)))fallo();}else if(a.firma!==null)fallo();
    if(a.numero.startsWith(`${e.serie}-`)&&Number(a.numero.split('-').slice(-1)[0])>=e.siguienteNumero)fallo();
  }
  return d;
}
export async function restaurar(datos){validarCopia(datos);const tx=conexion.transaction(TABLAS,'readwrite');const terminado=fin(tx);for(const t of TABLAS){const s=tx.objectStore(t);s.clear();datos[t].forEach(r=>s.put(r));}await terminado;}
export async function importarClientes(clientes){const tx=conexion.transaction('clientes','readwrite');const terminado=fin(tx);clientes.forEach(c=>tx.objectStore('clientes').add(c));await terminado;}
export async function importarTarifas(tarifas){const tx=conexion.transaction('actuaciones','readwrite');const terminado=fin(tx);tarifas.forEach(t=>tx.objectStore('actuaciones').add(t));await terminado;}
export async function guardarEmpresa(datos){const tx=conexion.transaction(['empresa','albaranes'],'readwrite');const terminado=fin(tx);let fallo;const r=tx.objectStore('albaranes').getAll();r.onsuccess=()=>{const maximo=r.result.filter(a=>a.numero.startsWith(`${datos.serie}-`)).reduce((max,a)=>Math.max(max,Number(a.numero.split('-').slice(-1)[0])),0);if(datos.siguienteNumero<=maximo){fallo=new Error(`El siguiente número debe ser mayor que ${maximo} para esta serie.`);tx.abort();return;}tx.objectStore('empresa').put(datos);};try{await terminado;}catch(e){throw fallo||e;}}
