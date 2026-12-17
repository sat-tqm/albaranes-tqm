// Etiquetas de servicio de los clientes, con la misma paleta de colores que Gestión TQM.
// Sistemas se divide en Básico, Estándar y Bono; Microsoft 365, Backup y Sophos son licencias o copias: no salen.
export const EXCLUIDOS=/microsoft|\b365\b|backup|copia|jumbo|sophos/i;
export const ORDEN=['TPV','Balanza','Básico','Estándar','Bono'];
const PALETA={tpv:['#E6F1FB','#1E539F'],balanza:['#E6F4EA','#1E5E25'],basico:['#EEF1F5','#4A5568'],estandar:['#EFE7FB','#5B2A9E'],bono:['#FFF0DC','#8A4B00'],'control de presencia':['#E0F5F3','#0F5F57'],videovigilancia:['#FCE8EF','#8E1B4A']};
const OTROS=[['#FFF7D6','#6B5200'],['#E8EEF9','#2B4C7E'],['#F3E8E0','#6E3B1F'],['#E9F7EF','#2F6B45']];
export const clave=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
export function colorServicio(etiqueta){const k=clave(etiqueta);if(PALETA[k])return PALETA[k];let h=0;for(const c of k)h=(h*31+c.charCodeAt(0))>>>0;return OTROS[h%OTROS.length];}

// Etiqueta de un servicio de Gestión: el nombre de su tipo (TPV, Balanza…) o, en Sistemas, su modalidad.
// «tipos» = {id: nombre} de la lista TiposServicio; si no se pudo leer, se deduce del nombre del servicio.
export function etiquetaServicio(s,tipos={}){
  const tipo=String(tipos[String(s.TipoServicioLookupId)]||'').trim(),texto=clave((s.Modalidad||'')+' '+(s.Title||''));
  if(EXCLUIDOS.test(tipo)||(!tipo&&EXCLUIDOS.test(texto)))return '';
  if(!tipo||clave(tipo)==='sistemas'){
    if(/estandar/.test(texto))return 'Estándar';if(/basico/.test(texto))return 'Básico';if(/bono/.test(texto))return 'Bono';
    if(tipo)return 'Sistemas';
    if(/\btpv\b/.test(texto))return 'TPV';if(/balanza/.test(texto))return 'Balanza';return '';
  }
  return tipo;
}
const ordenar=(a,b)=>{const ia=ORDEN.indexOf(a),ib=ORDEN.indexOf(b);return (ia<0?99:ia)-(ib<0?99:ib)||a.localeCompare(b,'es');};
// Bono de un cliente: el suyo o uno que otro cliente comparte con él (Gestión › Excepciones, «CompartidoCon»: ids separados por «;»).
export const esBonoDe=(b,clienteId)=>String(b.ClienteLookupId)===String(clienteId)||String(b.CompartidoCon||'').split(/[;,\s]+/).filter(Boolean).includes(String(clienteId));
// Al sincronizar: el ajuste antiguo «BonosCompartidos» ({bono:[clientes]}) se une a la columna, solo en la copia del móvil.
export function unirBonosCompartidos(bonos,ajustes=[]){
  let mapa={};try{mapa=JSON.parse(ajustes.find(a=>a.Title==='BonosCompartidos')?.Valor||'{}')||{};}catch{mapa={};}
  return bonos.map(b=>Array.isArray(mapa[b.id])&&mapa[b.id].length?{...b,CompartidoCon:[b.CompartidoCon,...mapa[b.id]].filter(Boolean).join(';')}:b);
}
// Etiquetas de un cliente, sin repetir y en el orden de los botones. Los bonos activos de la lista Bonos cuentan como «Bono».
export function etiquetasCliente(clienteId,servicios=[],bonos=[],tipos={}){
  const id=String(clienteId),set=new Set();let estandar=false;
  for(const s of servicios)if(String(s.ClienteLookupId)===id&&(!s.Estado||s.Estado==='Activo')){const e=etiquetaServicio(s,tipos);if(e)set.add(e);if(e==='Estándar'&&tieneServicio(s,tipos))estandar=true;}
  if(bonos.some(b=>esBonoDe(b,id)&&(!b.Estado||b.Estado==='Activo')))set.add('Bono');
  if(estandar)set.delete('Bono'); // planes alternativos: nunca los dos
  return [...set].sort(ordenar);
}
// Botones de filtro: los cinco fijos y el resto de tipos de Gestión (menos Sistemas y los excluidos), más los que aparezcan en los datos.
export function botonesServicio(tipos={},encontradas=[]){
  const set=new Set(ORDEN);
  for(const t of Object.values(tipos)){const n=String(t||'').trim();if(n&&!EXCLUIDOS.test(n)&&clave(n)!=='sistemas')set.add(n);}
  for(const e of encontradas)if(e)set.add(e);
  return [...set].sort(ordenar);
}
// contratado (1.8.41): marca «✓ Servicio» en las etiquetas que pueden ir con o sin servicio (TPV, Balanza…).
export function chipServicio(etiqueta,escapar,contratado=false){const [fondo,texto]=colorServicio(etiqueta);return `<span class="chip-servicio${contratado?' chip-con-servicio':''}" style="background:${fondo};color:${texto}"${contratado?' title="Con servicio contratado"':''}>${escapar(etiqueta)}${contratado?' ✓ Servicio':''}</span>`;}

// Zonas de desplazamiento (1.8.3), las mismas que el campo «Zona» de la ficha del cliente en Gestión.
export const ZONAS=['Bidasoa','Donostialdea','Goierri','Eibar','Otras zonas'];
// Tarifas de la web de servicios (https://webserviciostqm.pages.dev/, 09/12/2026), sin IVA: precio sin contrato y con contrato.
export const TARIFAS_WEB=[
  {categoriaId:'actuaciones',nombre:'Asistencia técnica',unidad:'h',precio:52,precioContrato:42},
  {categoriaId:'desplazamientos',nombre:'Desplazamiento Bidasoa',unidad:'ud',precio:25,precioContrato:20,zona:'Bidasoa'},
  {categoriaId:'desplazamientos',nombre:'Desplazamiento Donostialdea',unidad:'ud',precio:50,precioContrato:40,zona:'Donostialdea'},
  {categoriaId:'desplazamientos',nombre:'Desplazamiento Goierri',unidad:'ud',precio:70,precioContrato:60,zona:'Goierri'},
  {categoriaId:'desplazamientos',nombre:'Desplazamiento Eibar',unidad:'ud',precio:70,precioContrato:60,zona:'Eibar'},
  {categoriaId:'desplazamientos',nombre:'Desplazamiento otras zonas',unidad:'km',precio:0.6,precioContrato:0.45,zona:'Otras zonas'}];
// 1.8.6: categorías separadas. Cada precio de la web va a su categoría: la normal y la «-contrato» (Actuaciones con contrato, Desplazamientos con contrato).
export const tarifasWebSeparadas=()=>TARIFAS_WEB.flatMap(({precioContrato,...t})=>[{...t},{...t,categoriaId:t.categoriaId+'-contrato',precio:precioContrato}]);
// Desplazamiento que corresponde a la zona del cliente (o ninguno).
export const desplazamientoDeZona=(tarifas,zona)=>zona?tarifas.find(t=>t.activa!==false&&clave(t.zona)===clave(zona))||null:null;

// La licencia sola conserva su etiqueta, pero no da tarifa de mantenimiento.
export function tieneServicio(s,tipos={},conColumna=true){
  const tipo=String(tipos[String(s.TipoServicioLookupId)]||s.Title||'');
  if(/presencia/i.test(tipo))return false;
  if(!conColumna)return true;
  const v=s.Mantenimiento,k=clave(v);
  if(v===false||v===0||['no','false','0'].includes(k))return false;
  if(v===undefined||v===null||k==='')return !/tpv|balanza/i.test(tipo);
  return true;
}
