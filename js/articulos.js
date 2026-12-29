// Catálogo local de GoldenSoft: validación y búsqueda sin acceso a red.
export function leerArticulos(datos){
  if(![1,2].includes(datos?.version)||!Array.isArray(datos.articulos))return null;
  const codigos=new Set(),texto=v=>typeof v==='string'?v.trim():'',numero=v=>typeof v==='number'&&Number.isFinite(v);
  const articulos=[];
  for(const a of datos.articulos){const codigo=texto(a?.codigo),nombre=texto(a?.nombre);if(!codigo||!nombre||codigos.has(codigo))continue;codigos.add(codigo);
    articulos.push({codigo,nombre,referencia:texto(a.referencia),barras:texto(a.barras),familia:texto(a.familia),precio:numero(a.precio)&&a.precio>0?a.precio:null,iva:numero(a.iva)&&a.iva>=0&&a.iva<=100?a.iva:null,ultimaVenta:texto(a.ultimaVenta)});}
  return articulos.length?articulos:null;
}
const normalizar=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function buscarArticulos(lista,texto,limite=30){
  const q=normalizar(texto);if(q.length<2)return {resultados:[],total:0};
  const palabras=q.split(/\s+/),exacto=a=>[a.codigo,a.referencia,a.barras].some(v=>normalizar(v)===q);
  const encontrados=lista.filter(a=>{const t=normalizar([a.nombre,a.codigo,a.referencia,a.barras].join(' '));return palabras.every(p=>t.includes(p));});
  encontrados.sort((a,b)=>Number(exacto(b))-Number(exacto(a))||String(b.ultimaVenta).localeCompare(String(a.ultimaVenta))||a.nombre.localeCompare(b.nombre,'es'));
  return {resultados:encontrados.slice(0,Math.max(0,limite)),total:encontrados.length};
}
