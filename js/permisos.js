// Compatibilidad: un técnico antiguo conserva todas las funciones.
export const PERMISOS_APP=['horas','tarifas','clientes','importes','ajustes','editarFirmados'];
export const AVISO_PERMISO='Tu perfil no permite usar esta sección. Pídelo en Gestión TQM.';
export const AJUSTES_RESTRINGIDOS=['modo','planes','tecnicos','empresa','pdf','onedrive','excel'];
export function normalizarPerfil(t={}){const perfil=t.perfil==='tecnico'?'tecnico':'responsable',permisos=Object.fromEntries(PERMISOS_APP.map(k=>[k,typeof t.permisos?.[k]==='boolean'?t.permisos[k]:perfil==='responsable'||['horas','importes'].includes(k)]));return {perfil,permisos};}
export function seccionPermitida(vista,id,p){return !((['horas','tarifas'].includes(vista)&&!p[vista])||(vista==='tarifa'&&!p.tarifas)||(vista==='cliente'&&!id?.startsWith('sp-')&&!p.clientes)||(vista==='ajustes'&&!p.ajustes&&AJUSTES_RESTRINGIDOS.includes(id)));}
