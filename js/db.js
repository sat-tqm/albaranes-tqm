import { permisosCuenta, exigirPermisoCuenta, tecnicoCuenta, AVISO_SERIE } from './cuentas.js';
import { estado, exigirPermiso, marcarCambio, metadatos } from './estado.js';
import { leerArchivo } from './utilidades.js';
import { tarifasWebSeparadas } from './servicios.js';
export const TABLAS=['empresa','clientes','actuaciones','albaranes','ajustesM365','spClientes','spBonos','spAlbaranes','spServicios','spMeta','colaSubida','demoGraph','planes','bonosLocales','tecnicos','modoTrabajo','archivosDemo','borrados','colaClientes'];
const LOCALES=TABLAS.slice(0,4);
let conexion;
// Numeración SERIE + AA + MM + NNN, sin guiones (SAT2612001 = serie SAT, año 26, diciembre, nº 1).
// El contador vuelve a 001 cada mes y es propio de cada serie. Toma el mayor entre los números existentes
// (en el móvil y, en Gestión, los ya subidos) y el contador guardado.
export function numeroMensual(serie,fecha,numeros=[],contadores={}){const prefijo=`${serie}${String(fecha).slice(2,4)}${String(fecha).slice(5,7)}`;const maximo=numeros.reduce((m,n)=>{const t=String(n||'');if(!t.startsWith(prefijo))return m;const resto=t.slice(prefijo.length);return /^\d{3,}$/.test(resto)?Math.max(m,Number(resto)):m;},0);const n=Math.max(maximo+1,Number(contadores?.[prefijo])||1);return {prefijo,n,numero:prefijo+String(n).padStart(3,'0')};}
export const EMPRESA = { id:1,nombre:'TQM Sistemas',cif:'',direccion:'C/ Bartolomé de Urdinso Nº13',cp:'20301',poblacion:'Irún',provincia:'Guipúzcoa',telefono:'+34 604 877 193',email:'info@tqmsistemas.com',web:'www.tqmsistemas.com',logo:'',clausulas:'Responsable: TQM Sistemas. Finalidad: gestión del servicio técnico y facturación. Legitimación: ejecución del contrato. Destinatarios: no se cederán datos a terceros salvo obligación legal. Derechos: acceso, rectificación, supresión y demás derechos en info@tqmsistemas.com.',tecnicoPorDefecto:'',serie:'A',siguienteNumero:1,mostrarImportes:true,mostrarHoras:true,mostrarReferencia:false };
function peticion(req){return new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
function fin(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||new Error('Error al guardar los datos.'));tx.onabort=()=>reject(tx.error||new Error('La operación se ha cancelado.'));});}
export async function iniciarDB(nombre='albaranes-tqm'){
  if(conexion)conexion.close();
  if(!indexedDB)throw new Error('Este navegador no permite utilizar IndexedDB.');
  const req=indexedDB.open(nombre,5);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('spArticulos'))db.createObjectStore('spArticulos',{keyPath:'id'});for(const t of TABLAS.slice(4))if(!db.objectStoreNames.contains(t))db.createObjectStore(t,{keyPath:'id'});if(db.objectStoreNames.contains('empresa'))return;db.createObjectStore('empresa',{keyPath:'id'});db.createObjectStore('clientes',{keyPath:'id',autoIncrement:true});db.createObjectStore('actuaciones',{keyPath:'id',autoIncrement:true});const a=db.createObjectStore('albaranes',{keyPath:'id',autoIncrement:true});a.createIndex('clienteId','clienteId');a.createIndex('numero','numero',{unique:true});};
  req.onblocked=()=>{document.getElementById('contenido').textContent='Cierra otras pestañas de Albaranes TQM para actualizar la base de datos.';};
  conexion=await peticion(req);conexion.onversionchange=()=>{conexion.close();location.reload();};
  if(!await obtener('empresa',1)){
    const respuesta=await fetch('assets/img/logo-tqm.png');if(!respuesta.ok)throw new Error('No se pudo preparar el logotipo.');const logo=await leerArchivo(await respuesta.blob());
    const tx=conexion.transaction(['empresa','actuaciones'],'readwrite');const terminado=fin(tx);
    // Otra pestaña puede haber inicializado la base mientras se cargaba el logo.
    const consulta=tx.objectStore('empresa').get(1);consulta.onsuccess=()=>{if(consulta.result)return;tx.objectStore('empresa').put({...EMPRESA,logo});['Mantenimiento informático','Instalación','Reparación','Desplazamiento','Configuración de red','Instalación CCTV','Revisión TPV'].forEach((nombre,i)=>tx.objectStore('actuaciones').add({nombre,referencia:'',precio:0,iva:21,unidad:[3,6].includes(i)?'ud':'h',activa:true}));};await terminado;
  }
  await migrarCategorias();await migrarIdentidades();await migrarDesplazamientosWeb();await migrarTarifasContrato();
}
export const CATEGORIAS_BASE=[{id:'actuaciones',nombre:'Actuaciones',uso:'manoObra',orden:0},{id:'actuaciones-contrato',nombre:'Actuaciones con contrato',uso:'manoObra',contrato:true,orden:1},{id:'desplazamientos',nombre:'Desplazamientos',uso:'desplazamiento',orden:2},{id:'desplazamientos-contrato',nombre:'Desplazamientos con contrato',uso:'desplazamiento',contrato:true,orden:3},{id:'materiales',nombre:'Materiales',uso:'otros',orden:4}];
// La migración comparte transacción para que otra pestaña no vea tarifas sin categoría.
export async function migrarCategorias(){const tx=conexion.transaction(['empresa','actuaciones'],'readwrite'),terminado=fin(tx);const r=tx.objectStore('empresa').get(1);r.onsuccess=()=>{const e=r.result;if(!e)return;let categorias=e.categoriasTarifa;if(!Array.isArray(categorias))categorias=[];const nom=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();for(const c of CATEGORIAS_BASE)if(!categorias.some(x=>String(x.id)===c.id||nom(x.nombre)===nom(c.nombre)))categorias.push({...c});e.categoriasTarifa=categorias;tx.objectStore('empresa').put(e);const tarifas=tx.objectStore('actuaciones').getAll();tarifas.onsuccess=()=>{for(const t of tarifas.result)if(t.categoriaId===undefined||t.categoriaId===null||t.categoriaId===''){t.categoriaId=/desplaz/i.test(t.nombre)?'desplazamientos':'actuaciones';tx.objectStore('actuaciones').put(t);}};};await terminado;}
export async function guardarCategorias(categorias){return bloqueoDatos(()=>guardarCategoriasDatos(categorias));}
async function guardarCategoriasDatos(categorias){exigirPermiso('categoriasTarifa');const anterior=(await obtener('empresa',1)).categoriasTarifa;categorias=categorias.map(c=>JSON.stringify(c)===JSON.stringify(anterior.find(x=>x.id===c.id))?c:metadatos(c));marcarCambio();const tx=conexion.transaction(['empresa','actuaciones'],'readwrite'),terminado=fin(tx);let fallo;const r=tx.objectStore('actuaciones').getAll();r.onsuccess=()=>{if(CATEGORIAS_BASE.some(c=>!categorias.some(x=>String(x.id)===c.id||(c.id==='materiales'&&String(x.nombre||'').trim().toLowerCase()==='materiales')))||r.result.some(t=>!categorias.some(c=>String(c.id)===String(t.categoriaId)))){fallo=new Error('No se puede borrar una categoría con tarifas ni una categoría predeterminada.');tx.abort();return;}const e=tx.objectStore('empresa').get(1);e.onsuccess=()=>tx.objectStore('empresa').put({...e.result,categoriasTarifa:categorias});};try{await terminado;}catch(e){throw fallo||e;}for(const c of anterior)if(!categorias.some(x=>x.id===c.id))await registrarBorrado('categoriasTarifa',c);}
export async function listar(tabla){const tx=conexion.transaction(tabla);return peticion(tx.objectStore(tabla).getAll());}
export async function obtener(tabla,id){return peticion(conexion.transaction(tabla).objectStore(tabla).get(['empresa','clientes','actuaciones','albaranes','colaSubida','ajustesM365','spMeta'].includes(tabla)?Number(id):String(id)));}
export async function guardar(tabla,datos,{conservarModificado=false}={}){if(tabla==='clientes')await exigirPermisoCuenta('clientes');if(tabla==='albaranes'&&estado.modo==='gestion')return guardarDatos(tabla,datos,conservarModificado);return ['empresa','clientes','actuaciones','albaranes','planes','bonosLocales','tecnicos'].includes(tabla)?bloqueoDatos(()=>guardarDatos(tabla,datos,conservarModificado)):guardarDatos(tabla,datos,conservarModificado);}
async function guardarDatos(tabla,datos,conservarModificado=false){if(['empresa','clientes','actuaciones','albaranes','planes','bonosLocales','tecnicos'].includes(tabla)){exigirPermiso(tabla,datos);if(!conservarModificado){datos=metadatos(datos);marcarCambio();}}const tx=conexion.transaction(tabla,'readwrite');const terminado=fin(tx);let id;const r=tx.objectStore(tabla).put(datos);r.onsuccess=()=>{id=r.result;};await terminado;if(tabla==='ajustesM365'){const { conexionCompartida }=await import('./cuentas.js');conexionCompartida(datos);}return id;}
export async function eliminar(tabla,id){if(tabla==='albaranes'&&(await obtener(tabla,id))?.estado==='firmado')await exigirPermisoCuenta('editarFirmados');if(tabla==='clientes')await exigirPermisoCuenta('clientes');if(tabla==='colaSubida')return eliminarInterno(tabla,id);return bloqueoDatos(()=>tabla==='albaranes'?bloqueoSubida(()=>eliminarInterno(tabla,id)):eliminarInterno(tabla,id));}
async function eliminarInterno(tabla,id){const previo=await obtener(tabla,id);exigirPermiso(tabla,previo);const tablas=tabla==='clientes'?['clientes','albaranes']:[tabla];const tx=conexion.transaction(tablas,'readwrite');const terminado=fin(tx);let bloqueado=false;if(tabla==='clientes'){const r=tx.objectStore('albaranes').index('clienteId').count(Number(id));r.onsuccess=()=>{if(r.result)bloqueado=true;else tx.objectStore(tabla).delete(['planes','bonosLocales','tecnicos','borrados','colaClientes','spClientes'].includes(tabla)?String(id):Number(id));};}else tx.objectStore(tabla).delete(['planes','bonosLocales','tecnicos','borrados','colaClientes','spClientes'].includes(tabla)?String(id):Number(id));await terminado;if(bloqueado)throw new Error('Este cliente tiene albaranes y no se puede eliminar.');if(previo&&['clientes','actuaciones','planes','bonosLocales','tecnicos','albaranes'].includes(tabla))await registrarBorrado(tabla,previo);}
export async function guardarAlbaran(datos){if(datos.id&&(await obtener('albaranes',datos.id))?.estado==='firmado'&&!(await permisosCuenta()).editarFirmados)throw new Error('Tu perfil no permite usar esta sección. Pídelo en Gestión TQM.');const tecnico=await tecnicoCuenta();if(estado.cuenta&&!datos.id&&estado.modo==='gestion'&&!tecnico)throw new Error(AVISO_SERIE);if(estado.cuenta&&!datos.id)datos={...datos,tecnico:tecnico?.nombre||estado.cuenta.nombre};exigirPermiso('albaranes',datos);if(datos.id)exigirPermiso('albaranes',await obtener('albaranes',datos.id));return bloqueoDatos(()=>bloqueoSubida(async()=>{const id=await guardarAlbaranInterno(metadatos({...datos,...(estado.modo==='carpeta'?{tecnicoId:estado.tecnico.id,tecnico:estado.tecnico.nombre}: {})}));marcarCambio();return id;}));}
async function guardarAlbaranInterno(datos){
  const tx=conexion.transaction(['empresa','clientes','spClientes','albaranes','spAlbaranes','spMeta','colaSubida','modoTrabajo'],'readwrite');const terminado=fin(tx);let id, fallo;
  const clientes=tx.objectStore(datos.spClienteId?'spClientes':'clientes').get(datos.spClienteId?String(datos.spClienteId):Number(datos.clienteId));
  clientes.onsuccess=()=>{if(!clientes.result){fallo=new Error('El cliente ya no existe. Selecciona otro cliente.');tx.abort();return;}
    const documento={...datos,clienteId:datos.spClienteId?null:Number(datos.clienteId),clienteSnapshot:datos.spClienteId?{nombre:clientes.result.Title||'',cif:clientes.result.NIF||'',direccion:clientes.result.Direccion||'',poblacion:clientes.result.Localidad||'',telefono:clientes.result.Telefono||'',email:clientes.result.Email||'',contacto:clientes.result.Contacto||''}:{...clientes.result},modificado:new Date().toISOString()};
    const escribir=()=>{const r=tx.objectStore('albaranes').put(documento);r.onsuccess=()=>{id=r.result;};};
    if(documento.id){const r=tx.objectStore('albaranes').get(documento.id);r.onsuccess=()=>{if(!r.result || r.result.modificado!==documento.modificadoOriginal){fallo=new Error('El albarán ha cambiado en otra pestaña. Vuelve a abrirlo antes de editar.');tx.abort();return;}delete documento.modificadoOriginal;if(r.result.numero)documento.numero=r.result.numero;else delete documento.numero;documento.creado=r.result.creado;documento.estado='pendiente';documento.firma=null;documento.estadoSubida=documento.spAlbaranId?'Pendiente de firma':undefined;tx.objectStore('colaSubida').delete(documento.id);escribir();};}
    else {const r=tx.objectStore('empresa').get(1);r.onsuccess=()=>{const e=r.result;documento.firmaTecnico=firmaDeTecnico(e,documento.tecnico);delete documento.modificadoOriginal;if(estado.cuenta&&estado.modo==='gestion'){
        const meta=tx.objectStore('spMeta').get(1);meta.onsuccess=()=>{const tecnico=meta.result?.tecnicosApp?.tecnicos?.find(t=>t.email.toLowerCase()===estado.cuenta.email.toLowerCase()&&t.activo);
          if(!tecnico||!/^[A-Z0-9]{1,12}$/.test(tecnico.serie)){fallo=new Error(AVISO_SERIE);tx.abort();return;}
          documento.tecnico=tecnico.nombre;documento.firmaTecnico=e.firmaTecnico||'';
          delete documento.numero;documento.creado=documento.modificado;documento.firma=null;documento.estado='pendiente';escribir();};return;
      }
      const propia=estado.modo==='carpeta'||estado.cuenta?null:serieDeTecnico(e,documento.tecnico);
      if(propia&&propia!==e.serie){
        // Técnico con serie propia (Ajustes › Numeración, técnicos y firma): contador propio de esa serie, sin mezclarse con los demás.
        const todos=tx.objectStore('albaranes').getAll();todos.onsuccess=()=>{const {prefijo,n,numero}=numeroMensual(propia,documento.fecha,todos.result.map(a=>a.numero),e.contadores);
          e.contadores={...(e.contadores||{}),[prefijo]:n+1};documento.numero=numero;
          documento.creado=documento.modificado;documento.firma=null;documento.estado='pendiente';tx.objectStore('empresa').put(e);escribir();};return;}
      const serie=estado.modo==='carpeta'?estado.tecnico.serie:e.serie;const todos=tx.objectStore('albaranes').getAll();todos.onsuccess=()=>{const {prefijo,n,numero}=numeroMensual(serie,documento.fecha,todos.result.map(a=>a.numero),e.contadores);e.contadores={...(e.contadores||{}),[prefijo]:n+1};documento.numero=numero;documento.creado=documento.modificado;documento.firma=null;documento.estado='pendiente';e.siguienteNumero++;tx.objectStore('empresa').put(e);if(estado.modo==='carpeta'){const perfilId='perfil-'+estado.espacio+'-'+estado.tecnico.id,perfil=tx.objectStore('modoTrabajo').get(perfilId);perfil.onsuccess=()=>tx.objectStore('modoTrabajo').put({...perfil.result,id:perfilId,numeracion:{serie:estado.tecnico.serie,siguienteNumero:e.siguienteNumero}});}escribir();};};}
  };
  try{await terminado;}catch(error){throw fallo||new Error(error?.name==='ConstraintError'?'La numeración ya existe. Revisa la serie y el siguiente número en Ajustes.':error.message);}return id;
}
export async function firmarAlbaran(id,firma,version,opciones={}){exigirPermiso('albaranes',await obtener('albaranes',id));return bloqueoDatos(()=>bloqueoSubida(async()=>{await firmarAlbaranInterno(id,firma,version,opciones);marcarCambio();}));}
async function firmarAlbaranInterno(id,firma,version,{numerosExtra=[]}={}){
  const tx=conexion.transaction(['albaranes','ajustesM365','colaSubida','empresa','spMeta','spAlbaranes'],'readwrite'),terminado=fin(tx);let fallo;
  const r=tx.objectStore('albaranes').get(Number(id));
  r.onsuccess=()=>{const a=r.result;if(!a||a.modificado!==version){fallo=new Error('El albarán ha cambiado. Ábrelo de nuevo antes de firmar.');tx.abort();return;}
    const firmar=()=>{const c=tx.objectStore('ajustesM365').get(1);c.onsuccess=()=>{const configuracion=c.result,modificado=new Date().toISOString(),subir=estado.modo==='gestion'&&configuracion?.subirAGestion&&a.spClienteId;
      tx.objectStore('albaranes').put({...a,firma,estado:'firmado',modificado,...(subir?{estadoSubida:'Pendiente de subir',errorSubida:''}:{})});
      if(subir)tx.objectStore('colaSubida').put({id:a.id,version:modificado,entorno:configuracion.demo?'demo':configuracion.siteId,intentos:0});
    };};
    if(a.numero){firmar();return;}
    const meta=tx.objectStore('spMeta').get(1);meta.onsuccess=()=>{const tecnico=estado.modo==='gestion'&&estado.cuenta&&meta.result?.tecnicosApp?.tecnicos?.find(t=>t.email.toLowerCase()===estado.cuenta.email.toLowerCase()&&t.activo);
      if(!tecnico||!/^[A-Z0-9]{1,12}$/.test(tecnico.serie)){fallo=new Error(AVISO_SERIE);tx.abort();return;}
      const empresa=tx.objectStore('empresa').get(1);empresa.onsuccess=()=>{const e=empresa.result,locales=tx.objectStore('albaranes').getAll();locales.onsuccess=()=>{const remotos=tx.objectStore('spAlbaranes').getAll();remotos.onsuccess=()=>{
        const {prefijo,n,numero}=numeroMensual(tecnico.serie,a.fecha,[...locales.result.map(x=>x.numero),...remotos.result.map(x=>x.Title),...numerosExtra],e.contadores);
        e.contadores={...(e.contadores||{}),[prefijo]:n+1};if(e.serie===tecnico.serie)e.siguienteNumero=Math.max(e.siguienteNumero,n+1);tx.objectStore('empresa').put(e);a.numero=numero;firmar();
      };};};};
  };try{await terminado;}catch(e){throw fallo||e;}
}
export async function copia(){const tx=conexion.transaction(TABLAS);const salida={formato:'albaranes-tqm',version:2,exportado:new Date().toISOString()};await Promise.all(TABLAS.map(async t=>salida[t]=await peticion(tx.objectStore(t).getAll())));return salida;}
const texto=v=>typeof v==='string';
const numero=v=>typeof v==='number'&&Number.isFinite(v);
const identificador=v=>Number.isSafeInteger(v)&&v>0;
const imagen=(v,tipo='(?:png|jpeg)')=>texto(v)&&new RegExp(`^data:image/${tipo};base64,[A-Za-z0-9+/=]+$`).test(v);
function validarTextos(obj,campos){return campos.every(c=>texto(obj[c]));}
export function validarCopia(d){
  const fallo=()=>{throw new Error('Copia no válida o incompatible. No se ha modificado ningún dato.');};
  if(!d||d.formato!=='albaranes-tqm'||![1,2].includes(d.version)||LOCALES.some(t=>!Array.isArray(d[t])))fallo();
  const e=d.empresa[0];if(d.empresa.length!==1||!e||e.id!==1||!validarTextos(e,['nombre','cif','direccion','cp','poblacion','provincia','telefono','email','web','clausulas','tecnicoPorDefecto','serie'])||!e.nombre.trim()||!/^[-A-Za-z0-9]{1,12}$/.test(e.serie)||!identificador(e.siguienteNumero)||e.siguienteNumero>99999999||typeof e.mostrarImportes!=='boolean'||typeof e.mostrarHoras!=='boolean'||(e.mostrarReferencia!==undefined&&typeof e.mostrarReferencia!=='boolean')||(e.logo!==''&&!imagen(e.logo)))fallo();
  if(e.categoriasTarifa!==undefined){if(!Array.isArray(e.categoriasTarifa))fallo();const ids=new Set();for(const c of e.categoriasTarifa){if(!c||!['string','number'].includes(typeof c.id)||!String(c.id).trim()||(typeof c.id==='number'&&!numero(c.id))||ids.has(String(c.id))||!texto(c.nombre)||!c.nombre.trim()||!['manoObra','desplazamiento','otros'].includes(c.uso)||!numero(c.orden))fallo();ids.add(String(c.id));}}
  for(const t of LOCALES){const ids=new Set();for(const r of d[t]){if(!r||!identificador(r.id)||ids.has(r.id))fallo();ids.add(r.id);}}
  for(const c of d.clientes)if(!validarTextos(c,['nombre','cif','direccion','poblacion','telefono','email','contacto','notas','creado','modificado'])||!c.nombre.trim())fallo();
  for(const a of d.actuaciones)if(!validarTextos(a,['nombre','referencia','unidad'])||!a.nombre.trim()||!numero(a.precio)||a.precio<0||!numero(a.iva)||a.iva<0||a.iva>100||typeof a.activa!=='boolean'||(a.categoriaId!==undefined&&(!['string','number'].includes(typeof a.categoriaId)||(typeof a.categoriaId==='number'&&!numero(a.categoriaId)))))fallo();
  const clientes=new Set(d.clientes.map(c=>c.id)),numeros=new Set();
  for(const a of d.albaranes){if(!validarTextos(a,['fecha','horaInicio','horaFin','tecnico','trabajoRealizado','observaciones','creado','modificado'])||(a.numero!==undefined&&(!texto(a.numero)||!(/^(?:[-A-Za-z0-9]+-\d{4}-\d{4,}|[-A-Za-z0-9]{1,12}\d{7,})$/.test(a.numero))||numeros.has(a.numero)))||(a.estado==='firmado'&&!a.numero)||!/^\d{4}-\d{2}-\d{2}$/.test(a.fecha)||(!a.spClienteId&&!clientes.has(a.clienteId))||!a.clienteSnapshot||!validarTextos(a.clienteSnapshot,['nombre','cif','direccion','poblacion','telefono','email'])||!Array.isArray(a.lineas)||!Array.isArray(a.fotos)||!['pendiente','firmado'].includes(a.estado))fallo();if(a.numero)numeros.add(a.numero);
    for(const l of a.lineas)if(!l||!texto(l.descripcion)||!numero(l.cantidad)||l.cantidad<=0||!numero(l.precio)||l.precio<0||!numero(l.iva)||l.iva<0||l.iva>100||!Number.isFinite(l.cantidad*l.precio)||l.cantidad*l.precio>1e12)fallo();
    for(const f of a.fotos)if(!f||!imagen(f.dataURL,'jpeg')||!texto(f.descripcion))fallo();
    if(a.estado==='firmado'){if(!a.firma||(a.firma.sinFirma?a.firma.dataURL:!imagen(a.firma.dataURL,'png'))||!validarTextos(a.firma,['nombre','dni','fecha'])||(!a.firma.sinFirma&&!a.firma.nombre.trim())||!Number.isFinite(Date.parse(a.firma.fecha)))fallo();}else if(a.firma!==null)fallo();
    if(a.numero?.startsWith(`${e.serie}-`)&&Number(a.numero.split('-').slice(-1)[0])>=e.siguienteNumero)fallo();
  }
  for(const t of TABLAS.slice(4)){if(d[t]===undefined&&(d.version===1||TABLAS.indexOf(t)>=12))d[t]=[];if(!Array.isArray(d[t]))fallo();const ids=new Set();for(const r of d[t]){if(!r||!['string','number'].includes(typeof r.id)||ids.has(r.id))fallo();ids.add(r.id);}}
  return d;
}
export async function restaurar(datos){return bloqueoDatos(()=>restaurarDatos(datos));}
async function restaurarDatos(datos){validarCopia(datos);const tx=conexion.transaction(TABLAS,'readwrite');const terminado=fin(tx);for(const t of TABLAS){const s=tx.objectStore(t);s.clear();(datos[t]||[]).forEach(r=>s.put(r));}await terminado;await migrarCategorias();await migrarIdentidades();await migrarTarifasContrato();const c=await obtener('ajustesM365',1);if(c){const { conexionCompartida }=await import('./cuentas.js');conexionCompartida(c);}}
export async function importarClientes(clientes){return bloqueoDatos(()=>importarClientesDatos(clientes));}
async function importarClientesDatos(clientes){exigirPermiso('clientes');clientes=clientes.map(metadatos);marcarCambio();const tx=conexion.transaction('clientes','readwrite');const terminado=fin(tx);clientes.forEach(c=>tx.objectStore('clientes').add(c));await terminado;}
export async function importarTarifas(tarifas){return bloqueoDatos(()=>importarTarifasDatos(tarifas));}
async function importarTarifasDatos(tarifas){exigirPermiso('actuaciones');tarifas=tarifas.map(metadatos);marcarCambio();const e=await obtener('empresa',1),categorias=e.categoriasTarifa;const normalizar=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();const nuevas=tarifas.map(t=>{const c=t.categoria?categorias.find(c=>normalizar(c.nombre)===normalizar(t.categoria)):categorias.find(c=>c.id==='actuaciones');if(!c)throw new Error('Crea primero la categoría «'+t.categoria+'» en Tarifas.');const {categoria,...datos}=t;return {...datos,categoriaId:c.id};});const tx=conexion.transaction('actuaciones','readwrite');const terminado=fin(tx);nuevas.forEach(t=>tx.objectStore('actuaciones').add(t));await terminado;}
export async function guardarEmpresa(datos){return bloqueoDatos(()=>guardarEmpresaDatos(datos));}
async function guardarEmpresaDatos(datos){exigirPermiso('empresa');datos=metadatos(datos);marcarCambio();const tx=conexion.transaction(['empresa','albaranes'],'readwrite');const terminado=fin(tx);let fallo;const r=tx.objectStore('albaranes').getAll();r.onsuccess=()=>{const maximo=r.result.filter(a=>a.numero?.startsWith(`${datos.serie}-`)).reduce((max,a)=>Math.max(max,Number(a.numero.split('-').slice(-1)[0])),0);if(datos.siguienteNumero<=maximo){fallo=new Error(`El siguiente número debe ser mayor que ${maximo} para esta serie.`);tx.abort();return;}const actual=tx.objectStore('empresa').get(1);actual.onsuccess=()=>tx.objectStore('empresa').put({...datos,categoriasTarifa:actual.result.categoriasTarifa});};try{await terminado;}catch(e){throw fallo||e;}}

export async function reemplazarTablas(datos){const tx=conexion.transaction(Object.keys(datos),"readwrite");const terminado=fin(tx);for(const [t,filas] of Object.entries(datos)){const store=tx.objectStore(t);store.clear();filas.forEach(r=>store.put(r));}await terminado;}

export async function bloqueoSubida(accion){return navigator.locks?navigator.locks.request('tqm-cola-subida',accion):accion();}

// Conserva las claves numéricas y todas sus referencias existentes.
// 1.8.5: una sola vez por dispositivo, añade a «Desplazamientos» los de la web de servicios (por zona y por km).
// No toca los que ya existan con el mismo nombre ni vuelve a crear los que se borren después.
export async function migrarDesplazamientosWeb(){const tx=conexion.transaction(['empresa','actuaciones'],'readwrite'),terminado=fin(tx);const nom=v=>String(v||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();
  const r=tx.objectStore('empresa').get(1);r.onsuccess=()=>{const e=r.result;if(!e||e.desplazamientosWeb)return;const todas=tx.objectStore('actuaciones').getAll();todas.onsuccess=()=>{
    const cats=Array.isArray(e.categoriasTarifa)?e.categoriasTarifa:[];
    for(const t of tarifasWebSeparadas().filter(t=>String(t.categoriaId).startsWith('desplazamientos')))if(cats.some(c=>c.id===t.categoriaId)&&!todas.result.some(x=>String(x.categoriaId)===t.categoriaId&&nom(x.nombre)===nom(t.nombre)))tx.objectStore('actuaciones').add({referencia:'',iva:21,activa:true,...t});
    tx.objectStore('empresa').put({...e,desplazamientosWeb:true});};};
  await terminado;}
// 1.8.6: una vez por dispositivo, cada tarifa con «precio con contrato» se parte en dos: la normal se queda en su categoría
// y se crea otra igual, con ese precio, en «Actuaciones con contrato» o «Desplazamientos con contrato». Los albaranes ya hechos no cambian.
// 1.8.7: en modo Gestión, las tarifas y sus categorías vienen de Gestión TQM › Configurar › Tarifas (Ajustes «TarifasApp»).
// Se sustituyen las del móvil; sin «TarifasApp» en Gestión, el móvil conserva las suyas y se pueden editar como antes.
export async function aplicarTarifasGestion(datos){const tx=conexion.transaction(['empresa','actuaciones'],'readwrite'),terminado=fin(tx);
  const r=tx.objectStore('empresa').get(1);r.onsuccess=()=>{const e=r.result;if(!e)return;
    if(!datos){if(e.tarifasGestion)tx.objectStore('empresa').put({...e,tarifasGestion:false,tarifasVariables:false});return;}
    const s=tx.objectStore('actuaciones');s.clear();for(const t of datos.tarifas)s.put({referencia:'',zona:'',...t});
    tx.objectStore('empresa').put({...e,categoriasTarifa:datos.categorias.map(c=>({...c})),tarifasGestion:true,tarifasVariables:!!datos.conVariables});};
  await terminado;}
export async function migrarTarifasContrato(){const tx=conexion.transaction(['empresa','actuaciones'],'readwrite'),terminado=fin(tx);const nom=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const r=tx.objectStore('empresa').get(1);r.onsuccess=()=>{const e=r.result;if(!e||e.tarifasContrato)return;const cats=Array.isArray(e.categoriasTarifa)?e.categoriasTarifa:[];
    const orden={actuaciones:0,'actuaciones-contrato':1,desplazamientos:2,'desplazamientos-contrato':3,materiales:4};e.categoriasTarifa=cats.map(c=>orden[c.id]!==undefined?{...c,orden:orden[c.id],...(String(c.id).endsWith('-contrato')?{contrato:true}:{})}:c.orden<5?{...c,orden:c.orden+5}:c);
    const todas=tx.objectStore('actuaciones').getAll();todas.onsuccess=()=>{const lista=todas.result;
      for(const t of lista){const pc=t.precioContrato;if(pc===undefined)continue;const tiene=pc!==null&&String(pc).trim()!=='';const u=cats.find(c=>String(c.id)===String(t.categoriaId))?.uso;
        const destino=u==='manoObra'?'actuaciones-contrato':u==='desplazamiento'?'desplazamientos-contrato':null;
        if(tiene&&destino&&!lista.some(x=>String(x.categoriaId)===destino&&nom(x.nombre)===nom(t.nombre))){const {id,precioContrato,...resto}=t;tx.objectStore('actuaciones').add({...resto,categoriaId:destino,precio:Math.max(0,Number(pc)||0)});}
        const {precioContrato,...limpia}=t;tx.objectStore('actuaciones').put(limpia);}
      tx.objectStore('empresa').put({...e,tarifasContrato:true});};};
  await terminado;}
export async function migrarIdentidades(){
  const tablas=['empresa','clientes','actuaciones','albaranes','planes','bonosLocales','tecnicos'];
  const tx=conexion.transaction(tablas,'readwrite'),terminado=fin(tx);
  for(const t of tablas){const store=tx.objectStore(t),r=store.openCursor();r.onsuccess=()=>{const c=r.result;if(!c)return;const d=c.value;if(!d.uid||!d.modificado)c.update({...d,uid:d.uid||crypto.randomUUID(),modificado:d.modificado||d.creado||new Date().toISOString(),modificadoPor:d.modificadoPor||'dispositivo'});c.continue();};}await terminado;
}
async function registrarBorrado(tabla,r){await guardar('borrados',{id:crypto.randomUUID(),tabla,idRegistro:r.uid||r.id,fecha:new Date().toISOString(),espacio:estado.espacio});marcarCambio();}

export async function bloqueoDatos(accion){return navigator.locks?navigator.locks.request('tqm-datos',accion):accion();}

export async function guardarDatosPersonales(datos){return bloqueoDatos(async()=>{
  if(estado.modo!=='carpeta'||!estado.tecnico)throw new Error('Selecciona tu técnico en la carpeta compartida.');
  const empresa=await obtener('empresa',1),correo={emailOficina:datos.emailOficina||'',asuntoOficina:datos.asuntoOficina||''},id='perfil-'+estado.espacio+'-'+estado.tecnico.id;
  const tx=conexion.transaction(['empresa','modoTrabajo'],'readwrite'),terminado=fin(tx);
  tx.objectStore('empresa').put({...empresa,...correo,firmaTecnico:datos.firmaTecnico||''});
  tx.objectStore('modoTrabajo').put({id,correo,firmaTecnico:datos.firmaTecnico||'',numeracion:{siguienteNumero:empresa.siguienteNumero}});
  await terminado;marcarCambio();
});}

// Lista de técnicos del modo «solo este dispositivo»: una línea por técnico, «Nombre; SERIE».
export function leerTecnicos(texto){return String(texto||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean).map(l=>{const [nombre,serie='']=l.split(';').map(x=>x.trim());return {nombre,serie:serie.toUpperCase()};}).filter(t=>t.nombre);}
export function serieDeTecnico(empresa,nombre){nombre=String(nombre||'').trim();return leerTecnicos(empresa.listaTecnicos).find(t=>t.nombre===nombre&&t.serie)?.serie||null;}
// Firma del técnico para un albarán nuevo. En carpeta compartida, la de quien ha iniciado sesión.
// En los demás modos, la guardada con su nombre; la firma única antigua solo vale para el técnico por defecto
// mientras no se hayan guardado firmas por nombre.
export function firmaDeTecnico(e,tecnico){if(estado.cuenta||estado.modo==='carpeta')return e.firmaTecnico||'';const nombre=String(tecnico||'').trim(),firmas=e.firmasTecnicos||{};if(Object.keys(firmas).length)return firmas[nombre]||'';return nombre&&nombre===String(e.tecnicoPorDefecto||'').trim()?(e.firmaTecnico||''):'';}
