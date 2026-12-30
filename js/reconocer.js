// 1.8.52: propone artículos de GoldenSoft a partir de lo leído en una etiqueta. Sin red y sin elegir nada por el técnico.
// 1.º código, referencia o código de barras exactos; 2.º parecido del nombre, dando más peso a las palabras poco comunes.
const limpiar=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
// El lector confunde letras y números parecidos (O/0, I/1…): se comparan como si fueran el mismo.
const plegar=v=>limpiar(v).replace(/[^A-Z0-9]/g,'').replace(/[OQ]/g,'0').replace(/[IL]/g,'1').replace(/S/g,'5').replace(/B/g,'8').replace(/Z/g,'2');
const palabras=v=>limpiar(v).split(/[^A-Z0-9]+/).filter(p=>p.length>1);
const barras=v=>/^\d{8,14}$/.test(String(v||'').trim())?String(v).trim().replace(/^0+/,''):'';
const conNumero=v=>/\d/.test(v);
// Como mucho una letra cambiada, de más o de menos.
function casiIgual(a,b){
  if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;
  let i=0;while(i<a.length&&i<b.length&&a[i]===b[i])i++;
  let j=0;while(j<a.length-i&&j<b.length-i&&a[a.length-1-j]===b[b.length-1-j])j++;
  return Math.max(a.length,b.length)-i-j<=1;
}
export function reconocerArticulos(articulos,{texto='',codigos=[]}={},limite=5){
  const lineas=String(texto).split(/\r?\n/).map(l=>l.trim()).filter(Boolean),leidos=codigos.map(c=>String(c||'').trim()).filter(Boolean);
  if(!lineas.length&&!leidos.length)return [];
  const ean=new Set([...leidos,...(String(texto).match(/\d{8,14}/g)||[]),...lineas.map(l=>l.replace(/\s+/g,''))].map(barras).filter(Boolean));
  // Trozos seguidos de una misma línea: «TN 2410», «TN-2410» y «TN2410» son lo mismo, pero nunca un trozo de otra palabra.
  const trozos=new Set(leidos.map(plegar));
  for(const l of lineas){const p=l.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0,60);for(let i=0;i<p.length;i++){let t='';for(let j=i;j<p.length&&j<i+6;j++){t+=plegar(p[j]);trozos.add(t);}}}
  const vistas=[...new Set([...lineas,...leidos].flatMap(palabras))],vistasPlegadas=new Set([...vistas.map(plegar),...trozos]);
  const nombres=articulos.map(a=>[...new Set(palabras(a.nombre))]),usos=new Map();
  for(const n of nombres)for(const p of n)usos.set(p,(usos.get(p)||0)+1);
  const peso=p=>Math.log(1+articulos.length/usos.get(p))*(conNumero(p)?1.3:1),hallada=new Map();
  const esta=p=>{if(!hallada.has(p))hallada.set(p,conNumero(p)?vistasPlegadas.has(plegar(p)):vistas.some(v=>v===p||p.length>=5&&!conNumero(v)&&casiIgual(v,p)));return hallada.get(p);};
  const salida=[];
  articulos.forEach((a,i)=>{
    const porBarras=!!barras(a.barras)&&ean.has(barras(a.barras));
    // Largo del código que coincide: entre «TN2320» y «TN2320-C» gana el más completo.
    const porCodigo=Math.max(...[a.codigo,a.referencia].map(c=>{const p=plegar(c);return p.length>=5&&conNumero(limpiar(c))&&trozos.has(p)?p.length:0;}));
    let total=0,suma=0,aciertos=0,mejor=0;
    for(const p of nombres[i]){const v=peso(p);total+=v;if(esta(p)){suma+=v;aciertos++;mejor=Math.max(mejor,conNumero(p)&&p.length>=4?v:0);}}
    const parte=total?suma/total:0,segura=porBarras||porCodigo>0;
    // Un nombre vale con la mitad de su peso y dos palabras, o con un modelo poco común (letras y números).
    const parecido=aciertos>=2&&parte>=.45||mejor>0&&parte>=.3;
    if(segura||parecido)salida.push({articulo:a,puntos:(porBarras?1000:porCodigo?200+porCodigo*10:0)+Math.round(parte*70+Math.min(29,suma)),segura});
  });
  return salida.sort((a,b)=>b.puntos-a.puntos||String(b.articulo.ultimaVenta||'').localeCompare(String(a.articulo.ultimaVenta||''))).slice(0,limite);
}
