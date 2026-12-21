import { decimal, moneda } from './utilidades.js';

// 17/12/2026: liquidación del técnico independiente del precio y del contrato del cliente.
// «No cobrar este albarán» (Sin cargo) deja todo a 0, también la salida; la salida de cortesía deja a 0 solo la salida y la mano de obra de cortesía, solo las horas.
const positivo=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
const centimos=v=>Math.round((v+Number.EPSILON)*100)/100;
export function tarifasTecnico(meta={}){return {precioHora:meta?.precioHora??45,desplazamiento:meta?.desplazamientoTecnico??20};}
export function importeTecnico(albaran,{precioHora=45,desplazamiento=20}={}){
  const h=positivo(albaran.horasComputar),sinCargo=albaran.sinCargo||albaran.tipoCobro==='Sin cargo';
  const gratis=sinCargo||albaran.manoObraCortesia,horas=gratis?0:h,horasSinCargo=gratis?h:0;
  const salida=albaran.salida&&!albaran.salidaCortesia&&!sinCargo?centimos(positivo(desplazamiento)):0;
  return {horas,horasSinCargo,salida,total:centimos(centimos(horas*positivo(precioHora))+salida)};
}
export function recuadroTecnico(a,tarifas){const r=importeTecnico(a,tarifas);return `<section class="panel importe-tecnico"><h2>Tu importe a TQM</h2><p>${a.sinCargo||a.tipoCobro==='Sin cargo'?`Sin cargo · ${decimal(r.horasSinCargo)} h`:a.manoObraCortesia?`Mano de obra de cortesía · ${decimal(r.horasSinCargo)} h`:`${decimal(r.horas)} h × ${moneda(positivo(tarifas.precioHora))} = ${moneda(centimos(r.horas*positivo(tarifas.precioHora)))}`} · Salida ${moneda(r.salida)} · <strong>Total ${moneda(r.total)}</strong></p></section>`;}

// 17/12/2026: recibe registros locales y remotos ya deduplicados de la cuenta.
export function resumenMesTecnico(albaranes,mes,tarifas){return albaranes.filter(a=>a.estado==='firmado'&&!a.anulado&&!a.eliminado&&!a.eliminadoGestion&&String(a.fecha).slice(0,7)===mes).reduce((r,a)=>{const i=importeTecnico(a,tarifas);r.albaranes++;r.horas=centimos(r.horas+i.horas);r.horasSinCargo=centimos(r.horasSinCargo+i.horasSinCargo);r.salidas+=i.salida>0?1:0;r.total=centimos(r.total+i.total);return r;},{albaranes:0,horas:0,horasSinCargo:0,salidas:0,total:0});}
