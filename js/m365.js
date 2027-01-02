import { leerArticulos } from './articulos.js';
import { pedirSalida } from './dialogos.js';
import { normalizarPerfil } from './permisos.js';
import { permisosCuenta, CUENTA_DEMO, cuentaElegida, elegirSesion, cerrarSesionLocal, conexionCompartida } from './cuentas.js';
import { estado } from './estado.js';
import { obtener, listar, guardar, eliminar, reemplazarTablas, copia, aplicarTarifasGestion } from './db.js';
import { generarPDF, nombrePDF } from './pdf.js';
import { hoy, aviso } from './utilidades.js';
import { unirBonosCompartidos } from './servicios.js';

const scopes=()=>estado.modo==='gestion'?['https://graph.microsoft.com/Sites.Manage.All','https://graph.microsoft.com/Files.ReadWrite']:['https://graph.microsoft.com/Files.ReadWrite','https://graph.microsoft.com/Files.ReadWrite.All'];
const BASE='https://graph.microsoft.com/v1.0';
// Dirección de la app sin «index.html»: es la registrada en Microsoft Entra como dirección de retorno.
// El icono instalado abre …/index.html y, sin esto, Microsoft rechaza el inicio de sesión (AADSTS50011).
export const direccionApp=(l=location)=>l.origin+l.pathname.replace(/index\.html$/i,'');
export const predeterminada={id:1,clientId:'',tenantId:'',siteId:'',listas:{Clientes:'',Bonos:'',Albaranes:'',Servicios:'',Ajustes:''},tecnico:'',subirAGestion:false,carpetaOneDrive:null,subirPdfSharePoint:false,carpetaSharePoint:'Albaranes app',demo:false};
let configuracion,msalApp,procesando=false;
export async function config(){return configuracion||(configuracion={...predeterminada,listas:{...predeterminada.listas},...await obtener('ajustesM365',1)});}
export function validarConfig(c){
  if(!c||typeof c!=='object'||Array.isArray(c))throw new Error('Configuración Microsoft 365 no válida.');
  const salida={...predeterminada};
  for(const k of ['clientId','tenantId','siteId','tecnico','carpetaSharePoint'])if(c[k]!==undefined){if(typeof c[k]!=='string'||c[k].length>500)throw new Error('Revisa el campo '+k);salida[k]=c[k].trim();}
  for(const k of ['demo','subirAGestion','subirPdfSharePoint'])if(c[k]!==undefined){if(typeof c[k]!=='boolean')throw new Error('Revisa '+k);salida[k]=c[k];}
  salida.listas={...predeterminada.listas};for(const k of Object.keys(salida.listas))if(c.listas?.[k]!==undefined){if(typeof c.listas[k]!=='string'||c.listas[k].length>200)throw new Error('Lista no válida');salida.listas[k]=c.listas[k].trim();}
  if(c.carpetaOneDrive){if(typeof c.carpetaOneDrive.id!=='string')throw new Error('Carpeta no válida');salida.carpetaOneDrive={id:c.carpetaOneDrive.id,nombre:String(c.carpetaOneDrive.nombre||''),ruta:String(c.carpetaOneDrive.ruta||''),driveId:String(c.carpetaOneDrive.driveId||'')};}
  if(salida.tenantId&&!/^[a-zA-Z0-9.-]+$/.test(salida.tenantId))throw new Error('Tenant no válido.');
  if(salida.carpetaSharePoint.split('/').some(s=>s==='..'||s==='.'||/[\\:*?"<>|]/.test(s)))throw new Error('Ruta de SharePoint no válida.');
  return salida;
}
export async function guardarConfig(c){if(estado.sincronizando)throw new Error('Espera a que termine la sincronización de la carpeta.');const nueva=validarConfig(c),anterior=await config();if(procesando)throw new Error('Espera a que termine la subida.');if(anterior.demo!==nueva.demo||anterior.siteId!==nueva.siteId||JSON.stringify(anterior.listas)!==JSON.stringify(nueva.listas)){if((await listar('colaSubida')).length)throw new Error('Hay subidas pendientes. Resuélvelas antes de cambiar de entorno.');await reemplazarTablas({spClientes:[],spBonos:[],spAlbaranes:[],spServicios:[],spMeta:[]});}await guardar('ajustesM365',nueva);conexionCompartida(nueva);configuracion=nueva;if(anterior.demo!==nueva.demo||anterior.clientId!==nueva.clientId||anterior.tenantId!==nueva.tenantId)msalApp=null;marcarDemo();}
function marcarDemo(){document.getElementById('modo-demo')?.remove();if(configuracion?.demo){const d=document.createElement('div');d.id='modo-demo';d.textContent='MODO DEMOSTRACIÓN';document.querySelector('header').after(d);}}
function leerEnlaceConfigCrudo(texto){return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(texto.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));}
// Lee un enlace de configuración: URL completa, «#config=…», «config=…» o solo el código. Lanza un error claro si no vale.
export function leerEnlaceConfig(entrada){
  let texto=String(entrada||'').trim();const i=texto.indexOf('config=');if(i>=0)texto=texto.slice(i+7);
  texto=texto.split(/[\s&#]/)[0];
  if(!texto)throw new Error('Pega el enlace de configuración que te envió tu administrador.');
  if(!/^[A-Za-z0-9_+/=-]+$/.test(texto))throw new Error('El texto pegado no es un enlace de configuración de Albaranes TQM.');
  let datos;try{datos=leerEnlaceConfigCrudo(texto);}catch{throw new Error('El enlace está incompleto o dañado. Cópialo entero otra vez.');}
  const c=validarConfig(datos);if(!c.demo&&!(c.clientId&&c.tenantId))throw new Error('El enlace no incluye la conexión con Microsoft 365. Pide a tu administrador uno nuevo desde Gestión TQM.');
  return c;
}
export async function importarTextoConfig(entrada){const c=leerEnlaceConfig(entrada);await guardarConfig(c);return c;}
export async function importarEnlace(){if(!location.hash.startsWith('#config='))return;try{const c=validarConfig(leerEnlaceConfigCrudo(location.hash.slice(8)));if(confirm(`Conectar con: ${c.demo?'MODO DEMOSTRACIÓN':'sitio GestionTQM'}\nSitio: ${c.siteId||'sin configurar'}\nListas: ${Object.entries(c.listas).map(([k,v])=>k+': '+(v||'sin configurar')).join('\n')}\n¿Guardar esta configuración?`))await guardarConfig(c);}catch(e){aviso(e.message,true);}finally{history.replaceState(null,'',location.pathname+location.search+'#ajustes');}}
export async function enlaceConfig(){const c={...await config()};delete c.tecnico;delete c.carpetaOneDrive;delete c.id;const bytes=new TextEncoder().encode(JSON.stringify(c));return direccionApp()+'#config='+btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
export async function recargarConfig(){configuracion=null;const c=await config(),comun=JSON.parse(localStorage.getItem('tqm-conexion')||'null');if(comun){configuracion={...c,...conexionCompartida(comun),id:1};await guardar('ajustesM365',configuracion);}marcarDemo();}
export async function iniciarM365(){
  configuracion={...predeterminada,...(JSON.parse(localStorage.getItem('tqm-conexion')||'null')||await obtener('ajustesM365',1))};
  await importarEnlace();const c=await config();conexionCompartida(c);marcarDemo();
  if(!c.demo&&c.clientId&&c.tenantId){
    msalApp=new window.msal.PublicClientApplication({auth:{clientId:c.clientId,authority:'https://login.microsoftonline.com/'+c.tenantId,redirectUri:direccionApp(),navigateToLoginRequestUrl:false},cache:{cacheLocation:'localStorage'}});
    await msalApp.initialize();let r;const esperada=sessionStorage.getItem('tqm-sesion-cuenta'),rutaSesion=sessionStorage.getItem('tqm-sesion-ruta');sessionStorage.removeItem('tqm-sesion-cuenta');sessionStorage.removeItem('tqm-sesion-ruta');try{r=await msalApp.handleRedirectPromise();}catch{history.replaceState(null,'',location.pathname+location.search+(rutaSesion?.startsWith('#')?rutaSesion:'#albaranes'));}
    if(esperada&&r?.account){if(r.account.homeAccountId!==esperada){try{await msalApp.clearCache({account:r.account});}catch{}aviso('Has entrado con otra cuenta. Tus datos siguen en la de '+(cuentaElegida()?.email||'tu cuenta')+'.');r=null;}else{msalApp.setActiveAccount(r.account);limpiarSesion();history.replaceState(null,'',location.pathname+location.search+(rutaSesion||'#albaranes'));return;}}
    if(esperada&&!r){history.replaceState(null,'',location.pathname+location.search+(rutaSesion||'#albaranes'));}
    if(r?.account){limpiarSesion();sessionStorage.removeItem('tqm-pedir-credenciales');msalApp.setActiveAccount(r.account);await elegirSesion(r.account);sessionStorage.setItem('tqm-recien-entrado','1');history.replaceState(null,'',location.pathname+location.search+(r.state?.startsWith('#')&&!r.state.startsWith('#config=')?r.state:'#albaranes'));}
    else {const elegida=cuentaElegida();msalApp.setActiveAccount(msalApp.getAllAccounts().find(a=>a.homeAccountId===elegida?.homeAccountId)||null);}
  }
}
export function cuenta(){const c=cuentaElegida();return c?{homeAccountId:c.homeAccountId,username:c.email,name:c.nombre}:null;}
export async function conectar(){
  const c=await config();
  if(c.demo){await elegirSesion(CUENTA_DEMO);sessionStorage.setItem('tqm-recien-entrado','1');location.hash='albaranes';location.reload();return;}
  if(!msalApp){await iniciarM365();if(!msalApp)throw new Error('Esta app aún no está conectada con Microsoft 365. Abre el enlace de configuración que te envíe tu administrador (o configúralo en Ajustes › Microsoft 365) o usa la app sin cuenta.');}
  sessionStorage.removeItem('tqm-sesion-cuenta');sessionStorage.removeItem('tqm-sesion-intento');sessionStorage.setItem('tqm-sesion-ruta',location.hash);
  await msalApp.loginRedirect({scopes:scopes(),prompt:sessionStorage.getItem('tqm-pedir-credenciales')==='1'?'login':'select_account',state:'#albaranes'});
}
export async function desconectar(){
  const accion=await pedirSalida((await listar('colaSubida')).length);if(!accion)return false;
  const c=await config(),account=msalApp?.getAllAccounts().find(a=>a.homeAccountId===cuenta()?.homeAccountId);
  sessionStorage.removeItem('tqm-recien-entrado');
  if(accion==='microsoft'&&!c.demo&&msalApp&&account){sessionStorage.setItem('tqm-pedir-credenciales','1');cerrarSesionLocal({recargar:false});try{await msalApp.logoutRedirect({account,postLogoutRedirectUri:direccionApp()});}catch(e){location.reload();throw e;}}
  else cerrarSesionLocal();return true;
}
let intentoSesion=false,promesaSesion,ambitosPendientes;
const cuentaMSAL=()=>msalApp?.getAllAccounts().find(a=>a.homeAccountId===cuentaElegida()?.homeAccountId);
const ocupadaSesion=()=>document.body.classList.contains('editando')||!!document.querySelector('dialog[open]')||/^#(?:editor|firma|cliente|tarifa)(?:\/|$)/.test(location.hash);
const falloRed=e=>!navigator.onLine||['no_network_connectivity','network_error','post_request_failed','get_request_failed'].includes(e?.errorCode)||e instanceof TypeError;
function limpiarSesion(){for(const k of ['tqm-sesion-intento','tqm-sesion-cuenta','tqm-sesion-ruta'])sessionStorage.removeItem(k);document.querySelector('.aviso-sesion')?.remove();ambitosPendientes=null;}
function errorSesion(ambitos,silencioso=false){ambitosPendientes=ambitos||scopes();if(!silencioso)mostrarSesion();const e=new Error('Microsoft ha cerrado tu sesión. Puedes seguir trabajando.');e.sesion=true;return e;}
// Cerrado con la ✕, no vuelve a salir solo hasta abrir de nuevo la app; sí al pulsar Actualizar.
let sesionCerrada=false;
export function mostrarSesion({forzar=false}={}){if(document.querySelector('.aviso-sesion')||sesionCerrada&&!forzar)return;const caja=document.createElement('div');caja.className='aviso-sesion';caja.setAttribute('role','status');caja.innerHTML='<span>Microsoft ha cerrado tu sesión. Puedes seguir trabajando.</span><button type="button" class="btn pequeno">Volver a conectar</button><button type="button" aria-label="Cerrar">✕</button>';const botones=caja.querySelectorAll('button');botones[0].onclick=()=>reconectar().catch(e=>{if(!e.sesion)aviso(e.message,true);});botones[1].onclick=()=>{sesionCerrada=true;caja.remove();};document.body.append(caja);}
function prepararReconexion(){const c=cuentaElegida();sessionStorage.setItem('tqm-sesion-cuenta',c.homeAccountId);sessionStorage.setItem('tqm-sesion-ruta',location.hash);return c;}
export async function reconectar(){if(!navigator.onLine)throw new Error('Sin conexión. Vuelve a conectar con Microsoft cuando haya cobertura.');if(!msalApp||!cuentaElegida())return;const c=prepararReconexion();await msalApp.loginRedirect({scopes:ambitosPendientes||scopes(),loginHint:c.email,state:location.hash});}
export async function recuperarSesion({redirigir=false}={}){
  if(cuentaMSAL())return true;
  if(!navigator.onLine||!msalApp||!cuentaElegida()||(await config()).demo)return false;
  if(!promesaSesion&&!intentoSesion){intentoSesion=true;promesaSesion=(async()=>{try{const elegida=cuentaElegida(),r=await msalApp.ssoSilent({scopes:scopes(),loginHint:elegida.email});if(r?.account?.homeAccountId!==elegida.homeAccountId){if(r?.account)try{await msalApp.clearCache({account:r.account});}catch{}return false;}msalApp.setActiveAccount(r.account);limpiarSesion();return true;}catch(e){if(falloRed(e))intentoSesion=false;return false;}finally{promesaSesion=null;}})();}
  const ok=promesaSesion?await promesaSesion:false;if(ok)return true;
  if(redirigir&&intentoSesion&&!sessionStorage.getItem('tqm-sesion-intento')&&!ocupadaSesion()){sessionStorage.setItem('tqm-sesion-intento','1');const c=prepararReconexion();try{await msalApp.loginRedirect({scopes:scopes(),loginHint:c.email,prompt:'none',state:location.hash});}catch{} }
  return false;
}
async function token(ambitos,silencioso=false){if(!msalApp||!cuenta())throw new Error('Conecta con Microsoft 365 para continuar.');if(!cuentaMSAL())await recuperarSesion();const activa=cuentaMSAL();if(!activa)throw errorSesion(undefined,silencioso);try{const r=await msalApp.acquireTokenSilent({scopes:ambitos||scopes(),account:activa});limpiarSesion();return r.accessToken;}catch(e){if(ambitos&&e instanceof window.msal.InteractionRequiredAuthError){const x=new Error('Falta el permiso para enviar correo desde la app (Ajustes › Microsoft 365).');x.sinPermiso=true;throw x;}if(e instanceof window.msal.InteractionRequiredAuthError)throw errorSesion(ambitos,silencioso);throw e;}}
export async function graph(ruta,{method='GET',body,headers={},ambitos,silencioso=false}={}){
  if((await config()).demo)return graphDemo(ruta,{method,body});
  const url=ruta.startsWith('https://')?new URL(ruta):new URL(BASE+ruta);
  if(url.origin!=='https://graph.microsoft.com'||!url.pathname.startsWith('/v1.0/'))throw new Error('Dirección Graph no permitida.');
  const acceso=await token(ambitos,silencioso);
  for(let intento=0;intento<5;intento++){
    const r=await fetch(url,{method,headers:{Authorization:'Bearer '+acceso,...(body instanceof Blob?{'Content-Type':body.type||'application/octet-stream'}:body?{'Content-Type':'application/json'}:{}),...headers},body:body===undefined?undefined:body instanceof Blob?body:JSON.stringify(body)});
    if([429,503].includes(r.status)&&intento<4){const retry=r.headers.get('Retry-After');const espera=retry?(Number.isFinite(Number(retry))?Number(retry)*1000:Math.max(0,Date.parse(retry)-Date.now())):1000*2**intento;await new Promise(ok=>setTimeout(ok,espera));continue;}
    if(!r.ok){const datos=await r.json().catch(()=>({}));const e=new Error([401,403].includes(r.status)?'Tu cuenta no tiene acceso al sitio GestionTQM':`Microsoft 365 (${r.status}): ${datos.error?.message||'No se pudo completar la operación.'}`);e.status=r.status;throw e;}
    // 1.8.19: /me/sendMail responde 202 sin contenido; antes daba «Unexpected end of JSON input» aunque el correo salía.
    if(r.status===204||r.status===202)return null;const texto=await r.text();return texto?JSON.parse(texto):null;
  }
}
// Una descarga a la vez; cualquier fallo conserva la última lista válida.
let descargaArticulos=null;
export let ultimoErrorArticulos='';
const entornoArticulos=c=>c.demo?'demo':c.siteId;
// Sin permiso se vacía solo el catálogo; las líneas de los albaranes se conservan.
async function permitirArticulosGestion(){if(estado.modo!=='gestion'||!estado.cuenta||(await permisosCuenta()).articulos)return true;ultimoErrorArticulos='';if(await obtener('spArticulos','lista'))await reemplazarTablas({spArticulos:[]});return false;}
export async function articulosGestion(){try{if(estado.modo!=='gestion'||!await permitirArticulosGestion())return [];const c=await config(),lista=await obtener('spArticulos','lista');return lista?.entorno===entornoArticulos(c)&&Array.isArray(lista.articulos)?lista.articulos:[];}catch{return [];}}
export function actualizarArticulos(){
  if(!descargaArticulos)descargaArticulos=descargarArticulos().finally(()=>{descargaArticulos=null;});
  return descargaArticulos;
}
async function descargarArticulos(){
  try{
    if(estado.modo!=='gestion'||!await permitirArticulosGestion())return;
    const c=await config(),entorno=entornoArticulos(c),anterior=await obtener('spArticulos','lista');let marca,generado,articulos;
    if(c.demo){
      marca='demo-1.8.51';generado='2026-12-29T12:00:00';
      articulos=leerArticulos({version:2,articulos:Array.from({length:5},(_,i)=>({codigo:'DEMO-'+(i+1),nombre:['Cable ficticio','Adaptador ficticio','Conector ficticio','Soporte ficticio','Material ficticio sin precio'][i],precio:i===4?null:(i+1)*5,iva:21}))});
    }else{
      const meta=await graph(`/sites/${enc(c.siteId)}/drive/root:/GoldenSoft/goldensoft-articulos.json`,{silencioso:true});marca=meta.cTag||meta.eTag||'';
      if(marca&&anterior?.entorno===entorno&&anterior.marca===marca){ultimoErrorArticulos='';return;}
      const url=new URL(meta['@microsoft.graph.downloadUrl']);
      if(url.protocol!=='https:'||!url.hostname.endsWith('.sharepoint.com')||url.username||url.password)throw new Error('Dirección de descarga no permitida.');
      const controlador=new AbortController(),tiempo=setTimeout(()=>controlador.abort(),30000);
      try{const r=await fetch(url.href,{cache:'no-store',signal:controlador.signal,credentials:'omit'});if(!r.ok)throw new Error('Descarga de artículos ('+r.status+').');const datos=JSON.parse((await r.text()).replace(/^\uFEFF/,''));articulos=leerArticulos(datos);generado=typeof datos.generado==='string'?datos.generado:'';}finally{clearTimeout(tiempo);}
      if(!articulos)throw new Error('El archivo de artículos no contiene una lista válida.');
    }
    if(await config()!==c||estado.modo!=='gestion'||!await permitirArticulosGestion())return;
    await guardar('spArticulos',{id:'lista',entorno,marca,generado,actualizado:new Date().toISOString(),articulos});ultimoErrorArticulos='';
  }catch(e){ultimoErrorArticulos=e?.message||'No se pudieron actualizar los artículos.';}
}
export async function paginas(ruta,opciones){const filas=[];while(ruta){const r=await graph(ruta,opciones);filas.push(...r.value);ruta=r['@odata.nextLink'];}return filas;}
const enc=encodeURIComponent;
// Consulta previa a la firma; sin conexión se numera con la copia local de Gestión.
export async function numerosGestion(serie,fecha){try{if(!navigator.onLine||!/^[A-Z0-9]{1,12}$/.test(serie)||!/^\d{4}-\d{2}-\d{2}$/.test(fecha))return [];const c=await config();if(c.demo)return [];const prefijo=serie+fecha.slice(2,4)+fecha.slice(5,7);return (await paginas(lista(c,'Albaranes')+"/items?expand=fields&$filter="+enc("startswith(fields/Title,'"+prefijo+"')"),{headers:{Prefer:'HonorNonIndexedQueriesWarningMayFailRandomly'}})).map(a=>a.fields.Title);}catch{return [];}}
function lista(c,n){if(!c.siteId||!c.listas[n])throw new Error('Configura el sitio y la lista '+n+' en Ajustes.');return `/sites/${enc(c.siteId)}/lists/${enc(c.listas[n])}`;}
export function leerReglasCobro(ajustes){try{const a=ajustes.find(a=>a.Title==='ReglasCobro');const texto=typeof a?.ValorLargo==='string'&&a.ValorLargo.trim()?a.ValorLargo:a?.Valor;const reglas=JSON.parse(texto);if(reglas?.version!==1||!reglas.planes||typeof reglas.planes!=='object'||Array.isArray(reglas.planes)||Object.values(reglas.planes).some(p=>!p||typeof p!=='object'||Array.isArray(p)||['horas','salidas','actuaciones','precioHora','precioSalida'].some(k=>p[k]!=null&&(typeof p[k]!=='number'||!Number.isFinite(p[k])||p[k]<0))))return null;return reglas;}catch{return null;}}
// Tarifas de Gestión (1.8.7): {version:1, categorias:[{id,nombre,uso,contrato,orden}], tarifas:[{id,categoriaId,nombre,referencia,precio,iva,unidad,zona,activa}]}.
// Si algo no cuadra, null: el móvil sigue con sus tarifas.
export function leerTarifasApp(ajustes){try{const a=ajustes.find(a=>a.Title==='TarifasApp');if(!a)return null;const d=JSON.parse(a.ValorLargo?.trim()?a.ValorLargo:a.Valor);
  const num=v=>typeof v==='number'&&Number.isFinite(v),txt=v=>typeof v==='string';
  if(d?.version!==1||!Array.isArray(d.categorias)||!Array.isArray(d.tarifas)||!d.categorias.length)return null;
  const ids=new Set();for(const c of d.categorias){if(!c||!txt(c.id)||!c.id.trim()||ids.has(c.id)||!txt(c.nombre)||!c.nombre.trim()||!['manoObra','desplazamiento','otros'].includes(c.uso)||!num(c.orden))return null;ids.add(c.id);}
  const tids=new Set();for(const t of d.tarifas){if(!t||!Number.isInteger(t.id)||t.id<=0||tids.has(t.id)||!ids.has(t.categoriaId)||!txt(t.nombre)||!t.nombre.trim()||!num(t.precio)||t.precio<0||!num(t.iva)||t.iva<0||t.iva>100||!txt(t.unidad)||!t.unidad.trim())return null;tids.add(t.id);}
  return {categorias:d.categorias.map(c=>({id:c.id,nombre:c.nombre.trim(),uso:c.uso,contrato:c.contrato===true,orden:c.orden})),tarifas:d.tarifas.map(t=>({id:t.id,categoriaId:t.categoriaId,nombre:t.nombre.trim(),referencia:txt(t.referencia)?t.referencia:'',precio:t.precio,iva:t.iva,unidad:t.unidad.trim(),zona:txt(t.zona)?t.zona:'',activa:t.variable===true?t.variableActiva!==false:t.activa!==false,...(t.variable===true?{variable:true}:{})})),...(d.conVariables===true?{conVariables:true}:{})};}catch{return null;}}
// Arranque (1.8.7): el móvil sube UNA vez sus categorías y tarifas a Gestión (Ajustes «TarifasApp»), solo si Gestión aún no tiene.
// Después se cambian solo en Gestión TQM › Configurar › Tarifas (administrador).
function tarifaGuardada(t){const {variable,variableActiva,...r}=t;return variable===true?{...r,precio:0,unidad:'ud',zona:'',activa:false,variable:true,variableActiva:t.activa!==false}:r;}
export function tarifasParaGestion(categorias,tarifas,{conVariables=false}={}){
  const cats=categorias.map((c,i)=>({id:String(c.id),nombre:String(c.nombre||'').trim(),uso:['manoObra','desplazamiento','otros'].includes(c.uso)?c.uso:'otros',contrato:c.contrato===true,orden:Number.isFinite(Number(c.orden))?Number(c.orden):i}));
  const ids=new Set(cats.map(c=>c.id)),n=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
  const lista=tarifas.filter(t=>ids.has(String(t.categoriaId))&&String(t.nombre||'').trim()).map(t=>({id:Number(t.id),categoriaId:String(t.categoriaId),nombre:String(t.nombre).trim(),referencia:String(t.referencia||''),precio:n(t.precio),iva:Math.min(100,n(t.iva??21)),unidad:String(t.unidad||'').trim()||'ud',zona:String(t.zona||''),activa:t.activa!==false,...(t.variable===true?{variable:true}:{})})).map(tarifaGuardada);
  const datos={version:1,categorias:cats,tarifas:lista,...(conVariables?{conVariables:true}:{})};
  if(!leerTarifasApp([{Title:'TarifasApp',Valor:JSON.stringify(datos)}]))throw new Error('Las tarifas del móvil tienen datos que no se pueden enviar (revisa nombres, precios y unidades).');
  return datos;}
export async function enviarTarifasGestion(){if(estado.modo!=='gestion')throw new Error('Selecciona el modo Conectada a Gestión TQM.');const c=await config();if(c.demo)await prepararDemo();
  const base=lista(c,'Ajustes'),ajustes=(await paginas(base+'/items?expand=fields')).map(x=>({...x.fields,id:String(x.id)}));
  if(ajustes.some(a=>a.Title==='TarifasApp'&&String(a.ValorLargo||a.Valor||'').trim()))throw new Error('Gestión TQM ya tiene tarifas: no se envían las del móvil. Sincroniza para recibirlas.');
  const empresa=await obtener('empresa',1),datos=tarifasParaGestion(empresa?.categoriasTarifa||[],await listar('actuaciones'),{conVariables:empresa?.tarifasVariables}),texto=JSON.stringify(datos);
  const columnas=(await paginas(base+'/columns')).map(x=>x.name),largo=columnas.includes('ValorLargo');
  if(!largo&&texto.length>255)throw new Error('Falta la columna ValorLargo en la lista Ajustes de Gestión TQM.');
  const vacia=ajustes.find(a=>a.Title==='TarifasApp'),campos=largo?{Valor:'',ValorLargo:texto}:{Valor:texto};
  if(vacia)await graph(base+'/items/'+enc(vacia.id)+'/fields',{method:'PATCH',body:campos});else await graph(base+'/items',{method:'POST',body:{fields:{Title:'TarifasApp',...campos}}});
  await sincronizarDespues();return {categorias:datos.categorias.length,tarifas:datos.tarifas.length};}
// 1.8.12: un responsable con permiso de tarifas cambia una tarifa desde el móvil; se guarda en Gestión (Ajustes «TarifasApp»)
// leyendo antes lo último que hay allí, para no pisar cambios de otros, y luego se sincroniza.
export async function guardarTarifaGestion(t){if(estado.modo!=='gestion')throw new Error('Selecciona el modo Conectada a Gestión TQM.');const c=await config();if(c.demo)await prepararDemo();
  if(!c.demo&&!navigator.onLine)throw new Error('Sin conexión: las tarifas se guardan en Gestión TQM, prueba cuando haya cobertura.');
  const base=lista(c,'Ajustes'),ajustes=(await paginas(base+'/items?expand=fields')).map(x=>({...x.fields,id:String(x.id)})),item=ajustes.find(a=>a.Title==='TarifasApp'),d=leerTarifasApp(ajustes);
  if(!item||!d)throw new Error('Gestión TQM todavía no tiene tarifas.');
  if(!d.categorias.some(x=>x.id===String(t.categoriaId)))throw new Error('Esa categoría ya no existe en Gestión TQM. Sincroniza y vuelve a intentarlo.');
  const previa=d.tarifas.find(x=>x.id===Number(t.id)),id=previa?previa.id:Math.max(1000,...d.tarifas.map(x=>x.id))+1;
  const nueva={id,categoriaId:String(t.categoriaId),nombre:String(t.nombre||'').trim(),referencia:String(t.referencia||''),precio:Math.max(0,Number(t.precio)||0),iva:Math.min(100,Math.max(0,Number(t.iva)||0)),unidad:String(t.unidad||'').trim(),zona:String(t.zona||''),activa:t.activa!==false,...(t.variable===true?{variable:true}:{})};
  if(d.tarifas.some(x=>x.id!==id&&x.categoriaId===nueva.categoriaId&&x.nombre.toLocaleLowerCase('es')===nueva.nombre.toLocaleLowerCase('es')))throw new Error('Ya hay una tarifa con ese nombre en esa categoría.');
  const datos=tarifasParaGestion(d.categorias,previa?d.tarifas.map(x=>x.id===id?nueva:x):[...d.tarifas,nueva],d),texto=JSON.stringify(datos);
  if(!leerTarifasApp([{Title:'TarifasApp',Valor:texto}]))throw new Error('Revisa el nombre, el precio y la unidad.');
  const largo=(await paginas(base+'/columns')).some(x=>x.name==='ValorLargo');if(!largo&&texto.length>255)throw new Error('Falta la columna ValorLargo en la lista Ajustes de Gestión TQM.');
  await graph(base+'/items/'+enc(item.id)+'/fields',{method:'PATCH',body:largo?{Valor:'',ValorLargo:texto}:{Valor:texto}});
  await sincronizarDespues();return id;}
// 1.8.14: enviar el albarán por correo directamente desde la cuenta de Microsoft 365 (Mail.Send), sin abrir otra aplicación.
const AMBITO_CORREO=['https://graph.microsoft.com/Mail.Send'];
// 1.8.17: interruptor de cada dispositivo. Apagado, el correo se prepara en la aplicación que elija el técnico aunque el permiso siga concedido.
export function correoDirectoElegido(){try{return localStorage.getItem('tqm-correo-directo')!=='0';}catch{return true;}}
export function elegirCorreoDirecto(si){try{localStorage.setItem('tqm-correo-directo',si?'1':'0');}catch{}}
// 1.8.21: nombre de este dispositivo. Se propone el que da el propio teléfono, se puede cambiar por un apodo y viaja en las Notas del albarán.
export function limpiarNombreDispositivo(t){return String(t||'').replace(/[·\r\n\t]+/g,' ').replace(/\s+/g,' ').trim().slice(0,40);}
export async function nombreDetectado(){let modelo='',sistema='';try{const d=await navigator.userAgentData?.getHighEntropyValues?.(['model','platform']);modelo=d?.model||'';sistema=d?.platform||'';}catch{/* Sin datos del navegador: se usa el userAgent. */}const ua=navigator.userAgent||'';if(!sistema)sistema=/iPhone/.test(ua)?'iPhone':/iPad/.test(ua)?'iPad':/Android/.test(ua)?'Android':/Windows/.test(ua)?'Windows':/Mac/.test(ua)?'Mac':'Dispositivo';if(!modelo){const m=ua.match(/Android[^;)]*;\s*([^;)]+?)(?:\sBuild[^;)]*)?\)/);if(m&&m[1]&&m[1].trim()!=='K')modelo=m[1].trim();}return limpiarNombreDispositivo(modelo&&modelo!==sistema?sistema+' - '+modelo:sistema);}
export function nombreDispositivo(){try{return limpiarNombreDispositivo(localStorage.getItem('tqm-nombre-dispositivo'));}catch{return '';}}
export function elegirNombreDispositivo(t){try{localStorage.setItem('tqm-nombre-dispositivo',limpiarNombreDispositivo(t));}catch{}}
export async function asegurarNombreDispositivo(){let n=nombreDispositivo();if(!n){n=await nombreDetectado();elegirNombreDispositivo(n);}return n;}
export async function puedeEnviarCorreo({soloPermiso=false}={}){if(estado.modo!=='gestion')return false;if(!soloPermiso&&!correoDirectoElegido())return false;const c=await config();if(c.demo)return true;if(!cuenta())return false;try{await token(AMBITO_CORREO);return true;}catch{return false;}}
export async function permitirCorreo(){const c=await config();if(c.demo){aviso('En la demostración el correo ya está permitido.');return;}if(!msalApp||!cuenta())throw new Error('Conecta con Microsoft 365 para continuar.');if(!cuentaMSAL())await recuperarSesion();const activa=cuentaMSAL();if(!activa)throw errorSesion(AMBITO_CORREO);sessionStorage.setItem('tqm-sesion-ruta',location.hash);await msalApp.acquireTokenRedirect({scopes:AMBITO_CORREO,account:activa,state:location.hash});}
const base64=archivo=>new Promise((ok,mal)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>mal(r.error);r.readAsDataURL(archivo);});
export async function enviarCorreoM365({para,cc,asunto,cuerpo,archivo}){const direcciones=t=>String(t||'').split(',').map(x=>x.trim()).filter(Boolean).map(address=>({emailAddress:{address}}));
  const mensaje={subject:asunto,body:{contentType:'Text',content:cuerpo},toRecipients:direcciones(para),ccRecipients:direcciones(cc),attachments:archivo?[{'@odata.type':'#microsoft.graph.fileAttachment',name:archivo.name,contentType:'application/pdf',contentBytes:await base64(archivo)}]:[]};
  if((await config()).demo){await prepararDemo();const d=await obtener('demoGraph','datos');d.correos=[...(d.correos||[]),{asunto,para,cc,adjunto:archivo?.name||'',fecha:new Date().toISOString()}];await guardar('demoGraph',d);return;}
  await graph('/me/sendMail',{method:'POST',body:{message:mensaje,saveToSentItems:true},ambitos:AMBITO_CORREO});}
export function leerTecnicosApp(ajustes){
  try{const a=ajustes.find(a=>a.Title==='TecnicosApp'),d=JSON.parse(a?.ValorLargo?.trim()?a.ValorLargo:a?.Valor),emails=new Set(),series=new Set();
    if(d?.version!==1||!Array.isArray(d.tecnicos))return null;
    for(const t of d.tecnicos){if(!t||typeof t.email!=='string'||!t.nombre?.trim()||!/^\S+@\S+\.\S+$/.test(t.email)||!/^[A-Z0-9]{1,12}$/.test(t.serie)||typeof t.activo!=='boolean'||emails.has(t.email.toLowerCase())||series.has(t.serie))return null;emails.add(t.email.toLowerCase());series.add(t.serie);Object.assign(t,normalizarPerfil(t));}
    const correo=d.correo===undefined?{oficina:'',asunto:'',copiaCliente:true}:d.correo;
    if(!correo||typeof correo!=='object'||Array.isArray(correo)||typeof correo.oficina!=='string'||typeof correo.asunto!=='string'||typeof correo.copiaCliente!=='boolean'||correo.oficina.length>2000||correo.asunto.length>300||/[\r\n]/.test(correo.asunto)||correo.oficina.trim()&&correo.oficina.split(',').some(v=>!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v.trim())))return null;
    return {...d,correo:{oficina:correo.oficina.trim(),asunto:correo.asunto.trim(),copiaCliente:correo.copiaCliente}};
  }catch{return null;}
}
// 17/12/2026 · 1.8.38: un ajuste ausente o inválido no interrumpe la sincronización.
export function leerAperturaAnio(ajustes){try{const a=ajustes.find(a=>a.Title==='AperturaAnio'),texto=typeof a?.ValorLargo==='string'&&a.ValorLargo.trim()?a.ValorLargo:a?.Valor,d=JSON.parse(texto);return Number.isInteger(d?.anio)&&d.anio>=2000&&d.anio<=9999?d.anio:null;}catch{return null;}}
// 17/12/2026: los precios del técnico admiten cero y descartan valores inválidos.
export function leerPrecioTecnico(ajustes,nombre,defecto){const v=ajustes.find(a=>a.Title===nombre)?.Valor,n=Number(v);return v!=null&&String(v).trim()!==''&&Number.isFinite(n)&&n>=0?n:defecto;}
let sincronizacion;
export function sincronizar(opciones={}){if(!sincronizacion)sincronizacion=sincronizarDatos(opciones).finally(()=>{sincronizacion=null;});return sincronizacion;}
async function sincronizarDespues(){if(sincronizacion)await sincronizacion.catch(()=>{});return sincronizar();}
async function sincronizarDatos({avisar=true}={}){const inicio=new Date().toISOString();if(estado.modo!=='gestion')throw new Error('Selecciona el modo Conectada a Gestión TQM.');const c=await config();if(c.demo)await prepararDemo();const columnas={};for(const n of ['Clientes','Bonos','Albaranes','Servicios','Ajustes']){columnas[n]=(await paginas(lista(c,n)+'/columns')).flatMap(x=>x.lookup?[x.name,x.name+'LookupId']:[x.name]) /* Graph llama «Servicio» a la columna de búsqueda; su valor se escribe como «ServicioLookupId». */;}
  await procesarClientes().catch(()=>{});
  const datos={};for(const n of ['Clientes','Bonos','Albaranes','Servicios','Ajustes'])datos[n]=(await paginas(lista(c,n)+'/items?expand=fields')).map(x=>({...x.fields,id:String(x.id)}));
  // Clientes que aún no han llegado a Gestión: se mantienen en el móvil con sus cambios.
  for(const t of await listar('colaClientes')){if(t.entorno!==(c.demo?'demo':c.siteId))continue;if(t.alta)datos.Clientes.push({...t.campos,id:t.id,Activo:true,pendiente:true});else{const x=datos.Clientes.find(y=>y.id===t.id);if(x)Object.assign(x,t.campos,{pendiente:true});}}
  // Tipos de servicio (TPV, Balanza…) para las etiquetas de color: la lista se lee por su nombre; si falla, la app los deduce.
  let tiposServicio={},lecturasCompletas=true;try{tiposServicio=Object.fromEntries((await paginas(`/sites/${enc(c.siteId)}/lists/TiposServicio/items?expand=fields`)).filter(x=>x.fields?.Activo!==false).map(x=>[String(x.id),String(x.fields?.Title||'')]));}catch{tiposServicio={};lecturasCompletas=false;}
  const precio=leerPrecioTecnico(datos.Ajustes,'PrecioHora',45);
  if(await config()!==c)throw new Error('La configuración cambió durante la actualización. Vuelve a actualizar.');
  await reemplazarTablas({spClientes:datos.Clientes.filter(c=>![false,0,'No','false'].includes(c.Activo)),spBonos:unirBonosCompartidos(datos.Bonos,datos.Ajustes),spAlbaranes:datos.Albaranes,spServicios:datos.Servicios.filter(s=>s.Estado==='Activo'),spMeta:[{id:1,ultimaSincronizacion:new Date().toISOString(),columnas,precioHora:precio,desplazamientoTecnico:leerPrecioTecnico(datos.Ajustes,'DesplazamientoTecnico',20),reglasCobro:leerReglasCobro(datos.Ajustes),aperturaAnio:leerAperturaAnio(datos.Ajustes),tecnicosApp:leerTecnicosApp(datos.Ajustes),tiposServicio}]});
  if(lecturasCompletas)await apartarEliminados(datos.Albaranes,{entorno:c.demo?'demo':c.siteId,inicio,confirmar:id=>graph(lista(c,'Albaranes')+'/items/'+enc(id))});
  await aplicarTarifasGestion(leerTarifasApp(datos.Ajustes));
  if(await permitirArticulosGestion())void actualizarArticulos();
  window.dispatchEvent(new Event('gestion-actualizada'));if(avisar)aviso('Datos de Gestión TQM actualizados.');
}
// Solo un 404 confirmado permite apartar un documento local.
export async function apartarEliminados(remotos,{entorno,inicio,confirmar}={}){
  if(!remotos.length)return;
  try{const presentes=new Set(remotos.map(a=>String(a.id))),cola=new Set((await listar('colaSubida')).map(a=>String(a.id)));
    const candidato=a=>a&&a.estado==='firmado'&&a.spAlbaranId&&a.spEntorno===entorno&&a.estadoSubida==='Subido a Gestión TQM'&&!cola.has(String(a.id))&&(!a.subidoEn||a.subidoEn<inicio)&&!a.eliminadoGestion&&!presentes.has(String(a.spAlbaranId));
    for(const a of await listar('albaranes')){try{
      if(a.eliminadoGestion&&a.spEntorno===entorno&&presentes.has(String(a.spAlbaranId))){const actual=await obtener('albaranes',a.id);if(actual?.eliminadoGestion&&actual.spEntorno===entorno&&presentes.has(String(actual.spAlbaranId))){delete actual.eliminadoGestion;await guardar('albaranes',actual,{conservarModificado:true});}continue;}
      if(!candidato(a))continue;let borrado=false;try{await confirmar(a.spAlbaranId);}catch(e){borrado=e.status===404;}if(!borrado)continue;
      const actual=await obtener('albaranes',a.id);if(candidato(actual)&&String(actual.spAlbaranId)===String(a.spAlbaranId)&&!(await obtener('colaSubida',a.id)))await guardar('albaranes',{...actual,eliminadoGestion:new Date().toISOString()},{conservarModificado:true});
    }catch{}}
  }catch{}
}
// forzar: lo pide el técnico con el botón Sincronizar; trae siempre los datos de Gestión (serie, clientes…) y muestra el error en vez de solo avisar.
export async function mantenimiento({forzar=false,antiguedad=1800000,silencioso=false}={}){if(estado.modo!=='gestion')return;if(!cuenta()){if(forzar)throw new Error('Entra con tu cuenta de Microsoft para sincronizar con Gestión TQM.');return;}if(forzar&&!navigator.onLine)throw new Error('Sin conexión. Tus albaranes se subirán cuando vuelva la cobertura.');try{await permitirArticulosGestion();const m=await obtener('spMeta',1);if(navigator.onLine&&(forzar||!m||Date.now()-Date.parse(m.ultimaSincronizacion)>antiguedad))await sincronizar({avisar:!silencioso&&forzar});await procesarClientes();await procesarCola();}catch(e){if(forzar)throw e;if(!silencioso&&!e.sesion)aviso(e.message,true);}}

export async function encolar(id){const c=await config(),a=await obtener('albaranes',id);if(!c.subirAGestion||a?.eliminadoGestion||!a?.spClienteId||a.estado!=='firmado')return;await guardar('colaSubida',{id:a.id,version:a.modificado,entorno:c.demo?'demo':c.siteId,intentos:0});await guardar('albaranes',{...a,estadoSubida:'Pendiente de subir',errorSubida:''},{conservarModificado:true});}
export function camposSubida(a,c,columnas){
  // Lista explícita: nunca enviar Importe ni Desplazamiento (saldo de Support).
  const url=a.pdfSharePointUrl||a.pdfOneDriveUrl||'';
  const f={Title:a.numero,Fecha:new Date(a.fecha+'T12:00:00').toISOString(),ClienteLookupId:String(a.spClienteId),Tecnico:a.tecnico||c.tecnico,Horas:a.manoObraCortesia?0:Number(a.horasComputar)||0,Notas:`Albarán de la app Albaranes TQM · ${a.tipoCobro||'Facturable'} · ${(a.trabajoRealizado||'').slice(0,400)}${a.lineas?.some(l=>l.sinPrecio)?' · Material sin precio: '+a.lineas.filter(l=>l.sinPrecio).length:''}${a.salidaCortesia?' · Desplazamiento de cortesía':''}${a.manoObra?(a.manoObra.tarifaId?' · Precio variable':' · Mano de obra'):''}${a.manoObraCortesia?` · Mano de obra de cortesía (${Number(a.horasComputar)||0} h)`:''} · PDF: ${url}${a.dispositivo?' · Dispositivo: '+limpiarNombreDispositivo(a.dispositivo):''}${a.uid?' · Referencia app: '+a.uid:''}`};
  if(a.tipoCobro==='Bono')f.BonoLookupId=String(a.bonoId);else if(a.spAlbaranId)f.BonoLookupId=null;
  if(columnas.includes('ServicioLookupId'))f.ServicioLookupId=a.tipoCobro==='Contrato'?String(a.servicioId):null;
  for(const [k,v] of Object.entries({TipoCobro:a.manoObraCortesia&&a.tipoCobro!=='Contrato'&&!(a.importeFacturable>0)&&!a.salidaFacturable?'Sin cargo':a.tipoCobro||'Facturable',Origen:'App Albaranes',EnlacePDF:url,Actuacion:a.actuacionNombre||'',Salida:!!a.salida&&!a.salidaCortesia,HorasFacturables:Number(a.horasFacturables)||0,SalidaFacturable:!!a.salidaFacturable,ImporteFacturable:Number(a.importeFacturable)||0}))if(columnas.includes(k))f[k]=v;
  return f;
}
async function subirDocumento(a){const c=await config();if(a.spEntorno&&a.spEntorno!==(c.demo?'demo':c.siteId))throw new Error('Este albarán pertenece a otro entorno Microsoft 365.');if(!(a.tecnico||c.tecnico).trim())throw new Error('Configura el nombre del técnico en Microsoft 365.');let meta=await obtener('spMeta',1);if(!meta){await sincronizar();meta=await obtener('spMeta',1);}const base=lista(c,'Albaranes');
  const encontrados=await paginas(base+"/items?expand=fields&$filter="+enc("fields/Title eq '"+a.numero.replace(/'/g,"''")+"'"),{headers:{Prefer:'HonorNonIndexedQueriesWarningMayFailRandomly'}});
  if(encontrados.length>1)throw new Error('Ese número aparece duplicado en Gestión TQM. Revisa la lista en oficina.');
  const encontrado=encontrados[0];
  // Un número coincidente solo permite reintentar el mismo documento, nunca sobrescribir el de otro móvil.
  const mismaReferencia=a.uid&&String(encontrado?.fields.Notas||'').endsWith(' · Referencia app: '+a.uid);
  if(encontrado&&String(encontrado.id)!==String(a.spAlbaranId)&&!mismaReferencia)throw new Error('Ese número ya existe en Gestión TQM y pertenece a otro documento. No se ha modificado. Pide a la oficina que revise la serie antes de volver a enviarlo.');
  if(!a.spAlbaranId&&encontrado)a.spAlbaranId=String(encontrado.id);
  const pdf=await generarPDF(a,await obtener('empresa',1)),nombre=nombrePDF(a),year=a.fecha.slice(0,4);
  if(c.subirPdfSharePoint){const r=await subirArchivo(`/sites/${enc(c.siteId)}/drive`,null,[...c.carpetaSharePoint.split('/').filter(Boolean),year],nombre,pdf);a.pdfSharePointUrl=r.webUrl;await guardar('albaranes',a);}
  if(c.carpetaOneDrive){const r=await subirArchivo(c.carpetaOneDrive.driveId?'/drives/'+enc(c.carpetaOneDrive.driveId):'/me/drive',c.carpetaOneDrive.id,[year],nombre,pdf);a.pdfOneDriveUrl=r.webUrl;await guardar('albaranes',a);}
  const fields=camposSubida({...a,dispositivo:await asegurarNombreDispositivo()},c,meta.columnas.Albaranes||[]);
  if(a.spAlbaranId)await graph(base+'/items/'+enc(a.spAlbaranId)+'/fields',{method:'PATCH',body:fields});else {const r=await graph(base+'/items',{method:'POST',body:{fields}});a.spAlbaranId=String(r.id);}
  const anulacion=(await obtener('spAlbaranes',a.spAlbaranId))?.Anulacion;await guardar('spAlbaranes',{id:a.spAlbaranId,...fields,...(anulacion?{Anulacion:anulacion}:{})});
  await guardar('albaranes',{...a,subidoEn:new Date().toISOString(),estadoSubida:'Subido a Gestión TQM',errorSubida:''});
}
export async function procesarCola(){if(navigator.locks)return navigator.locks.request('tqm-cola-subida',{ifAvailable:true},lock=>lock?procesarColaInterna():undefined);return procesarColaInterna();}
async function procesarColaInterna(){if(estado.modo!=='gestion')return;if(procesando||(!navigator.onLine&&!(await config()).demo)||!cuenta()||!(await config()).subirAGestion)return;procesando=true;let hubo=false;try{await procesarClientes().catch(()=>{});for(const tarea of await listar('colaSubida')){hubo=true;let a=await obtener('albaranes',tarea.id);if(a?.spClienteId?.startsWith('tmp-')){const real=idClienteReal(a.spClienteId);if(real===a.spClienteId)continue;a={...a,spClienteId:real,clienteId:'sp-'+real};await guardar('albaranes',a);}if(!a||a.eliminadoGestion||a.estado!=='firmado'||a.modificado!==tarea.version){await eliminar('colaSubida',tarea.id);continue;}try{const c=await config();if(tarea.entorno!==(c.demo?'demo':c.siteId))throw new Error('La subida pertenece a otra configuración.');await subirDocumento(a);await eliminar('colaSubida',tarea.id);}catch(e){const actual=await obtener('albaranes',a.id);await guardar('albaranes',{...actual,estadoSubida:'Error al subir (ver)',errorSubida:e.message});await guardar('colaSubida',{...tarea,intentos:tarea.intentos+1,error:e.message});}}}finally{procesando=false;if(hubo)window.dispatchEvent(new Event('subidas-actualizadas'));}}
export async function subirArchivo(base,parentId,carpetas,nombre,blob){let id=parentId;for(const nombreCarpeta of carpetas){const padre=id?base+'/items/'+enc(id):base+'/root';let r;try{r=await graph(padre+':/'+enc(nombreCarpeta));}catch(e){if(e.status!==404)throw e;try{r=await graph(padre+'/children',{method:'POST',body:{name:nombreCarpeta,folder:{},'@microsoft.graph.conflictBehavior':'fail'}});}catch(error){if(error.status!==409)throw error;r=await graph(padre+':/'+enc(nombreCarpeta));}}if(!r.folder)throw new Error('La ruta contiene un archivo en lugar de una carpeta.');id=r.id;}
  return graph((id?base+'/items/'+enc(id):base+'/root')+':/'+enc(nombre)+':/content',{method:'PUT',body:blob});}
export async function copiaOneDrive(){const c=await config();if(!c.carpetaOneDrive)throw new Error('Elige primero una carpeta de OneDrive.');return subirArchivo(c.carpetaOneDrive.driveId?'/drives/'+enc(c.carpetaOneDrive.driveId):'/me/drive',c.carpetaOneDrive.id,[],'albaranes-tqm-copia-'+hoy()+'.json',new Blob([JSON.stringify(await copia())],{type:'application/json'}));}

// El simulador persiste separado de las listas reales y jamás hace solicitudes de red.
// ---------- Clientes creados o corregidos desde la app (1.8.1) ----------
// Se guardan al momento en el móvil y se suben a la lista Clientes de Gestión. Sin cobertura esperan en «colaClientes».
// Un cliente nuevo tiene id «tmp-…» hasta que Gestión le da el suyo; sus albaranes esperan a ese id para subirse.
// Solo se envían los campos que ha cambiado el técnico, para no pisar lo que la oficina haya cambiado en Gestión.
// El nombre comercial de un cliente que ya existe solo se cambia en Gestión. Desde la app no se borran clientes.
export const CAMPOS_CLIENTE_SP=['Title','NIF','Contacto','Telefono','Email','Localidad','Zona','Direccion','Notas'];
const RENOMBRADOS='tqm-clientes-renombrados';
const renombrados=()=>{try{return JSON.parse(localStorage.getItem(RENOMBRADOS)||'{}')||{};}catch{return {};}};
export const idClienteReal=id=>renombrados()[id]||id;
// (Un alta que ya llegó a Gestión no se vuelve a enviar aunque falle algo después: así no se duplican clientes.)
export function cambiosCliente(actual,datos,nuevo){const r={};for(const k of CAMPOS_CLIENTE_SP){if(datos[k]===undefined||(!nuevo&&k==='Title'))continue;const v=String(datos[k]??'').trim();if(nuevo?v:v!==String(actual?.[k]??'').trim())r[k]=v;}return r;}
export async function guardarClienteGestion(id,datos){if(estado.modo!=='gestion')throw new Error('Selecciona el modo Conectada a Gestión TQM.');
  const c=await config(),entorno=c.demo?'demo':c.siteId,nuevo=!id;let actual=nuevo?null:await obtener('spClientes',id);if(!nuevo&&!actual)throw new Error('No se encuentra el cliente.');
  const cambios=cambiosCliente(actual,datos,nuevo);
  if(nuevo){if(!cambios.Title)throw new Error('El nombre del cliente es obligatorio.');id='tmp-'+crypto.randomUUID();const quien=cuenta()?.name||cuenta()?.username||'la app';cambios.Notas=[cambios.Notas,`Alta desde la app · ${quien} · ${new Date().toLocaleDateString('es-ES')}`].filter(Boolean).join('\n');actual={id,Activo:true};}
  else if(!Object.keys(cambios).length)return {id,cambios};
  const previa=await obtener('colaClientes',id);
  await guardar('colaClientes',{id,alta:previa?previa.alta:nuevo,entorno,campos:{...(previa?.campos||{}),...cambios},error:''});
  await guardar('spClientes',{...actual,...cambios,pendiente:true});
  procesarClientes().catch(()=>{});return {id,cambios};}
let procesandoClientes=false;
export async function procesarClientes(){if(estado.modo!=='gestion'||procesandoClientes||!cuenta())return;const c=await config();if(!navigator.onLine&&!c.demo)return;
  procesandoClientes=true;let hubo=false;try{if(c.demo)await prepararDemo();const base=lista(c,'Clientes'),cols=(await obtener('spMeta',1))?.columnas?.Clientes||[],entorno=c.demo?'demo':c.siteId;
    const columnas=f=>Object.fromEntries(Object.entries(f).filter(([k])=>k==='Title'||!cols.length||cols.includes(k)));
    for(const t of await listar('colaClientes')){if(t.entorno!==entorno)continue;hubo=true;
      try{if(t.alta&&idClienteReal(t.id)!==t.id){await cambiarIdCliente(t,idClienteReal(t.id));}else if(t.alta){const r=await graph(base+'/items',{method:'POST',body:{fields:{...columnas(t.campos),...(!cols.length||cols.includes('Activo')?{Activo:true}:{})}}});await cambiarIdCliente(t,String(r.id));}
        else{const f=columnas(t.campos);if(Object.keys(f).length)await graph(base+'/items/'+enc(t.id)+'/fields',{method:'PATCH',body:f});
          const ahora=await obtener('colaClientes',t.id);if(ahora&&JSON.stringify(ahora.campos)!==JSON.stringify(t.campos))continue; // lo cambiaron mientras subía: va en la próxima vuelta
          await eliminar('colaClientes',t.id);const x=await obtener('spClientes',t.id);if(x){delete x.pendiente;await guardar('spClientes',x);}}}
      catch(e){const ahora=await obtener('colaClientes',t.id);if(ahora)await guardar('colaClientes',{...ahora,error:e.message});}}}
  finally{procesandoClientes=false;if(hubo)window.dispatchEvent(new Event('clientes-actualizados'));}}
// Gestión ya ha dado su id al cliente nuevo: se cambia en el móvil, en sus albaranes y en lo que quede por subir.
async function cambiarIdCliente(tarea,real){const tmp=tarea.id;localStorage.setItem(RENOMBRADOS,JSON.stringify({...renombrados(),[tmp]:real}));
  const x=await obtener('spClientes',tmp),ahora=await obtener('colaClientes',tmp);await eliminar('colaClientes',tmp);
  const resto=ahora?Object.fromEntries(Object.entries(ahora.campos).filter(([k,v])=>tarea.campos[k]!==v)):{};
  if(Object.keys(resto).length)await guardar('colaClientes',{id:real,alta:false,entorno:tarea.entorno,campos:resto,error:''});
  if(x){await eliminar('spClientes',tmp);const y={...x,id:real};if(!Object.keys(resto).length)delete y.pendiente;await guardar('spClientes',y);}
  // Sin tocar «modificado»: la cola de subida reconoce el albarán por esa marca.
  for(const a of await listar('albaranes'))if(a.spClienteId===tmp)await guardar('albaranes',{...a,spClienteId:real,clienteId:a.clienteId==='sp-'+tmp?'sp-'+real:a.clienteId});}

export async function prepararDemo(){
  const c=await config();if(!c.demo)return;for(const n of Object.keys(c.listas))c.listas[n]=n;c.siteId='demo';const fecha=hoy();let d=await obtener('demoGraph','datos');
  if(!d)d={id:'datos',Clientes:[{id:'1',Title:'Taller Ejemplo',NIF:'DEMO-1',Activo:true},{id:'2',Title:'Comercio Ejemplo',Activo:true},{id:'3',Title:'Oficina Ejemplo',Activo:true}],Bonos:[{id:'1',Title:'Bono 12 horas',ClienteLookupId:'3',HorasContratadas:12,FechaCompra:fecha,Estado:'Activo'}],Servicios:[],Albaranes:[],Ajustes:[{id:'1',Title:'PrecioHora',Valor:'45'}],carpetas:[{id:'root',name:'OneDrive de ejemplo',folder:{}}]};
  if(!d.Ajustes.some(a=>a.Title==='TecnicosApp')){d.Ajustes.push({id:String(Math.max(0,...d.Ajustes.map(a=>Number(a.id)||0))+1),Title:'TecnicosApp',Valor:JSON.stringify({version:1,tecnicos:[{email:CUENTA_DEMO.username,nombre:CUENTA_DEMO.name,serie:'DM',activo:true}]})});await guardar('demoGraph',d);}
  // Demostración: tipos de servicio y algún TPV / Balanza para ver las etiquetas de color.
  if(!d.TiposServicio){d.TiposServicio=[{id:'10',Title:'Sistemas'},{id:'11',Title:'TPV'},{id:'12',Title:'Balanza'},{id:'13',Title:'Microsoft 365'},{id:'14',Title:'Control de presencia'}];
    for(const [cliente,tipo,titulo] of [['2','11','TPV mostrador'],['3','12','Balanza Dibal'],['3','13','Microsoft 365 Business']]){const id=String(Math.max(0,...d.Servicios.map(s=>Number(s.id)||0))+1);d.Servicios.push({id,Title:titulo,ClienteLookupId:cliente,Estado:'Activo',TipoServicioLookupId:tipo});}
    await guardar('demoGraph',d);}
  if(d.Ajustes.some(a=>a.Title==='ReglasCobro'))return;
  const planes={'101':{tipoId:'10',tipo:'Sistemas',plan:'Estándar',bono:false,horas:1,salidas:1,periodo:'Mensual',precioHora:35,precioSalida:10},'102':{tipoId:'10',tipo:'Sistemas',plan:'Básico',bono:false,horas:0,salidas:0,periodo:'Mensual',precioHora:40,precioSalida:12},'103':{tipoId:'10',tipo:'Sistemas',plan:'Bono de horas',bono:true,horas:null,salidas:null,periodo:'Mensual',precioHora:null,precioSalida:10}};
  d.Ajustes.push({id:String(Math.max(0,...d.Ajustes.map(a=>Number(a.id)||0))+1),Title:'ReglasCobro',Valor:JSON.stringify({version:1,planes})});
  // Conserva los albaranes y compras del simulador anterior. Retira solo sus contratos de ejemplo del cálculo.
  for(const s of d.Servicios)if((s.Title==='Mantenimiento mensual'&&s.ClienteLookupId==='1'&&s.HorasIncluidas===10)||(s.Title==='Soporte anual'&&s.ClienteLookupId==='3'&&s.HorasIncluidas===30))s.Mantenimiento='No';
  for(const [cliente,modalidad] of [['1','Estándar'],['2','Básico']])if(!d.Servicios.some(s=>s.ClienteLookupId===cliente&&s.TipoServicioLookupId==='10'&&s.Modalidad===modalidad)){const id=String(Math.max(0,...d.Servicios.map(s=>Number(s.id)||0))+1);d.Servicios.push({id,Title:'Sistemas '+modalidad,ClienteLookupId:cliente,Estado:'Activo',Modalidad:modalidad,TipoServicioLookupId:'10',Mantenimiento:true});}
  await guardar('demoGraph',d);
}
async function graphDemo(ruta,{method,body}){if(ruta.startsWith('/drives/demo-drive/'))ruta=ruta.replace('/drives/demo-drive/','/me/drive/');await prepararDemo();const d=await obtener('demoGraph','datos');const nombre=ruta.match(/\/lists\/([^/]+)/)?.[1];if(nombre){if(ruta.endsWith('/columns'))return {value:(nombre==='Servicios'?['HorasIncluidas','SalidasIncluidas','PeriodoHoras','Modalidad','TipoServicioLookupId','Mantenimiento']:nombre==='Albaranes'?['Servicio','TipoCobro','Origen','EnlacePDF','Actuacion','Salida','HorasFacturables','SalidaFacturable','ImporteFacturable']:nombre==='Ajustes'?['Valor','ValorLargo']:[]).map(name=>name==='Servicio'?{name,lookup:{listId:'servicios'}}:{name})};if(method==='GET'){const id=ruta.match(/\/items\/([^/?]+)/)?.[1];if(id){const a=d[nombre].find(a=>String(a.id)===decodeURIComponent(id));if(!a){const e=new Error('No encontrado');e.status=404;throw e;}return {id:a.id,fields:a};}let items=d[nombre];const filtro=new URL(BASE+ruta).searchParams.get('$filter');if(filtro){const title=filtro.match(/fields\/Title eq '((?:''|[^'])*)'/)?.[1]?.replace(/''/g,"'");items=items.filter(a=>a.Title===title);}return {value:items.map(a=>({id:a.id,fields:a}))};}if(method==='POST'){const id=String(Math.max(0,...d[nombre].map(a=>Number(a.id)))+1);d[nombre].push({id,...body.fields});await guardar('demoGraph',d);return {id};}if(method==='PATCH'){const id=ruta.match(/\/items\/([^/]+)/)[1];Object.assign(d[nombre].find(a=>a.id===id),body);await guardar('demoGraph',d);return null;}}
  if(ruta==='/me/drive')return {id:'demo-drive'};if(ruta.startsWith('/shares/'))return {id:'root',name:'Carpeta compartida de ejemplo',folder:{},parentReference:{driveId:'demo-drive'}};if(ruta==='/me/drive/root')return {...d.carpetas[0],parentReference:{driveId:'demo-drive'}};
  if(method==='PUT')return {id:'pdf',webUrl:'https://example.invalid/albaranes/'+enc(ruta.split('/').at(-2)||'demo.pdf')};
  if(ruta.endsWith('/children')){if(method==='POST'){const r={id:'folder-'+d.carpetas.length,name:body.name,folder:{},parent: ruta.match(/items\/([^/]+)/)?.[1]||'root'};d.carpetas.push(r);await guardar('demoGraph',d);return r;}const id=ruta.match(/items\/([^/]+)/)?.[1]||'root';return {value:d.carpetas.filter(f=>f.parent===id)};}
  const parent=ruta.match(/items\/([^/:]+)/)?.[1]||'root',nom=decodeURIComponent(ruta.split(':/')[1]||'');const folder=d.carpetas.find(f=>f.parent===parent&&f.name===nom);if(folder)return folder;const e=new Error('Carpeta no encontrada');e.status=404;throw e;
}
