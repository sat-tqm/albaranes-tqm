import { normalizarPerfil, AVISO_PERMISO } from './permisos.js';
import { estado } from './estado.js';
import { iniciarDB, obtener, listar, reemplazarTablas } from './db.js';
export const CUENTA_DEMO={homeAccountId:'demo@ejemplo.invalid',username:'demo@ejemplo.invalid',name:'Técnico de demostración'};
export const AVISO_SERIE='Tu cuenta no tiene serie asignada en Gestión TQM. Pide que te den de alta en Configurar › Técnicos de la app.';
export function registroCuentas(){
  const texto=localStorage.getItem('tqm-cuentas');if(!texto)return {propietarioBase:null,cuentas:{},actual:null};
  let r;try{r=JSON.parse(texto);}catch{throw new Error('No se puede leer el registro de cuentas del móvil. Los datos se conservan; pide ayuda al administrador.');}
  if(!r||!r.cuentas||typeof r.cuentas!=='object'||Array.isArray(r.cuentas)||(r.actual&&!r.cuentas[r.actual]?.base))throw new Error('El registro de cuentas del móvil no es válido. Los datos se conservan; pide ayuda al administrador.');return r;
}
export function cuentaElegida(){const r=registroCuentas();return r.actual&&r.actual!=='sin-cuenta'?{homeAccountId:r.actual,...r.cuentas[r.actual]}:null;}
export function conexionCompartida(c){const salida={};for(const k of ['clientId','tenantId','siteId','listas','demo'])if(c[k]!==undefined)salida[k]=c[k];localStorage.setItem('tqm-conexion',JSON.stringify(salida));return salida;}
export async function elegirSesion(cuenta){
  const tarea=async()=>{const r=registroCuentas(),id=cuenta?.homeAccountId||'sin-cuenta';
    if(!r.cuentas[id]){let base;
      if(!r.propietarioBase){base='albaranes-tqm';r.propietarioBase=id;}
      else if(id==='sin-cuenta')base='albaranes-tqm-sin-cuenta';
      else {const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id));const hash=Array.from(new Uint8Array(bytes)).map(x=>x.toString(16).padStart(2,'0')).join('');base='albaranes-tqm-c-'+hash.slice(0,24);if(Object.values(r.cuentas).some(c=>c.base===base))throw new Error('No se pudo asignar una base independiente a esta cuenta.');}
      r.cuentas[id]={base};
    }
    if(cuenta)Object.assign(r.cuentas[id],{email:cuenta.username,nombre:cuenta.name||cuenta.username});
    r.actual=id;localStorage.setItem('tqm-cuentas',JSON.stringify(r));
  };
  if(navigator.locks)await navigator.locks.request('tqm-registro-cuentas',tarea);else await tarea();
}
export function cerrarSesionLocal({recargar=true}={}){const r=registroCuentas();r.actual=null;localStorage.setItem('tqm-cuentas',JSON.stringify(r));location.hash='entrada';if(recargar)location.reload();}
export async function abrirSesion(){
  const r=registroCuentas();estado.cuenta=cuentaElegida();if(!r.actual)return;
  const base=r.cuentas[r.actual].base;if(base==='albaranes-tqm')return;
  const empresa=await obtener('empresa',1),m=await obtener('modoTrabajo','actual'),c={...await obtener('ajustesM365',1),...JSON.parse(localStorage.getItem('tqm-conexion')||'null')},actuaciones=await listar('actuaciones'),planes=await listar('planes');
  await iniciarDB(base);
  if(await obtener('modoTrabajo','cuenta-inicializada'))return;
  delete c.tecnico;delete c.carpetaOneDrive;
  const limpia={...empresa,tecnicoPorDefecto:'',listaTecnicos:'',firmaTecnico:'',firmasTecnicos:{},contadores:{},siguienteNumero:1};
  delete limpia.uid;delete limpia.modificadoPor;
  await reemplazarTablas({empresa:[limpia],actuaciones,planes,ajustesM365:c?[{...c,id:1}]:[],modoTrabajo:[{id:'actual',modo:r.actual==='sin-cuenta'?'dispositivo':m?.modo||'dispositivo',asistente:true},{id:'cuenta-inicializada'}]});
}
export async function tecnicoCuenta(){
  const c=estado.cuenta;if(!c)return null;
  if(estado.modo==='carpeta')return estado.tecnico;
  if(estado.modo==='gestion'){const m=await obtener('spMeta',1);return m?.tecnicosApp?.tecnicos?.find(t=>t.email.toLowerCase()===c.email.toLowerCase()&&t.activo)||null;}
  return {nombre:c.nombre||c.email,serie:(await obtener('empresa',1)).serie};
}

// 17/12/2026: el perfil externo solo se aplica con cuenta en Gestión.
export async function perfilCuenta(){return normalizarPerfil(estado.cuenta&&estado.modo==='gestion'?await tecnicoCuenta()||{}:{});}
export async function permisosCuenta(){return (await perfilCuenta()).permisos;}
export async function exigirPermisoCuenta(clave){if(!(await permisosCuenta())[clave])throw new Error(AVISO_PERMISO);}
