// Compatibilidad: un técnico antiguo conserva todas las funciones.
export const PERMISOS_APP=['horas','tarifas','clientes','articulos','importes','ajustes','editarFirmados'];
export const AVISO_PERMISO='Tu perfil no permite usar esta sección. Pídelo en Gestión TQM.';
export const AJUSTES_RESTRINGIDOS=['modo','planes','tecnicos','empresa','pdf','onedrive','excel'];
// 17/12/2026: los permisos explícitos de Gestión prevalecen sobre los valores del perfil.
export function normalizarPerfil(t={}){const perfil=['tecnico','externo'].includes(t.perfil)?t.perfil:'responsable',defectos=perfil==='externo'?['horas','clientes']:perfil==='tecnico'?['horas','articulos','importes']:PERMISOS_APP,permisos=Object.fromEntries(PERMISOS_APP.map(k=>[k,typeof t.permisos?.[k]==='boolean'?t.permisos[k]:defectos.includes(k)]));return {perfil,permisos};}
export function esExterno(perfil){return (typeof perfil==='string'?perfil:perfil?.perfil)==='externo';}
export function seccionPermitida(vista,id,p,perfil){if(esExterno(perfil)&&['horas','tarifas','tarifa'].includes(vista))return false;return !((['horas','tarifas'].includes(vista)&&!p[vista])||(vista==='tarifa'&&!p.tarifas)||(vista==='cliente'&&!id?.startsWith('sp-')&&!p.clientes)||(vista==='ajustes'&&!p.ajustes&&AJUSTES_RESTRINGIDOS.includes(id)));}
