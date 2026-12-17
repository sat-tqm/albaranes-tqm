export const VERSION='1.8.41';
export const moneda = valor => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(valor) || 0);
export const decimal = valor => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(Number(valor) || 0);
export const hoy = () => { const f = new Date(); return `${f.getFullYear()}-${String(f.getMonth()+1).padStart(2,'0')}-${String(f.getDate()).padStart(2,'0')}`; };
export const fecha = valor => valor ? new Intl.DateTimeFormat('es-ES').format(new Date(`${valor.slice(0,10)}T12:00:00`)) : '—';
export const fechaHora = valor => valor ? new Date(valor).toLocaleString('es-ES') : '—';
export const escapar = valor => String(valor ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const redondear = numero => Math.round((Number(numero) + Number.EPSILON) * 100) / 100;
export function totales(lineas = []) {
  let base = 0; const tipos = {};
  for (const l of lineas) { const importe = redondear(l.cantidad * l.precio); const impuesto = redondear(importe * l.iva / 100); base += Math.round(importe*100); tipos[l.iva] = (tipos[l.iva] || 0) + Math.round(impuesto*100); }
  return { base: base/100, tipos: Object.fromEntries(Object.entries(tipos).map(([k,v])=>[k,v/100])), total:(base+Object.values(tipos).reduce((a,b)=>a+b,0))/100 };
}
export function horas(inicio, fin) { if (!inicio || !fin) return ''; const minutos = t => t.split(':').reduce((h,m)=>Number(h)*60+Number(m)); let n = minutos(fin)-minutos(inicio); if(n<0)n+=1440; return `${Math.floor(n/60)} h ${String(n%60).padStart(2,'0')} min`; }
export function aviso(mensaje, error = false) { const contenedor=document.getElementById('avisos');const el = document.createElement('div'); el.className = `aviso${error?' error':''}`; el.setAttribute('role',error?'alert':'status'); el.textContent = mensaje;const ventana=document.querySelector?.('dialog.ventana-bloque[open]');if(ventana){ventana.querySelectorAll('.aviso').forEach(n=>n.remove());el.classList.add('aviso-en-ventana');ventana.append(el);}else contenedor.replaceChildren(el);setTimeout(()=>el.remove(),error?12000:5500); }
export function descargar(blob, nombre) { const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=nombre; a.click(); setTimeout(()=>URL.revokeObjectURL(url),60000); }
export function leerArchivo(archivo) { return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('No se pudo leer el archivo.'));r.readAsDataURL(archivo);}); }
export function cargarImagen(src) { return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('No se pudo cargar una imagen.'));img.src=src;}); }
export async function comprimirImagen(archivo, maximo=1600, calidad=.8) { if(!archivo.type.startsWith('image/'))throw new Error('Selecciona una imagen válida.'); const img=await cargarImagen(await leerArchivo(archivo)); const escala=Math.min(1,maximo/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*escala));c.height=Math.max(1,Math.round(img.height*escala));const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',calidad); }
export function campo(nombre, etiqueta, valor='', tipo='text', extra='') { return `<div class="campo"><label for="${nombre}">${etiqueta}</label><input id="${nombre}" name="${nombre}" type="${tipo}" value="${escapar(valor)}" ${extra}></div>`; }
export const separarCorreos=valor=>String(valor||'').split(/[,;]/).map(v=>v.trim()).filter(Boolean);
function filaCorreo(valor,etiqueta,soloLectura=false){return `<div class="correo-fila"><input type="email" aria-label="${escapar(etiqueta)}" value="${escapar(valor)}" autocomplete="email" ${soloLectura?'readonly':''}>${soloLectura?'':'<button type="button" class="btn pequeno" data-quitar-correo aria-label="Quitar correo">✕</button>'}</div>`;}
export function campoCorreos(nombre,etiqueta,valor='',{soloLectura=false,max=255}={}){const correos=separarCorreos(valor);return `<div class="campo campo-correos" data-max="${Number(max)}" data-etiqueta="${escapar(etiqueta)}"><label>${escapar(etiqueta)}</label><div data-correos>${(correos.length?correos:['']).map(v=>filaCorreo(v,etiqueta,soloLectura)).join('')}</div><input type="hidden" name="${escapar(nombre)}" value="${escapar(correos.join(', '))}">${soloLectura?'':'<button type="button" class="btn pequeno" data-anadir-correo>+ Añadir correo</button>'}</div>`;}
function sincronizarCorreos(c){const inputs=[...c.querySelectorAll('input[type=email]')],valor=inputs.map(i=>i.value.trim()).filter(Boolean).join(', ');c.querySelector('input[type=hidden]').value=valor;inputs.forEach(i=>i.setCustomValidity(''));if(valor.length>Number(c.dataset.max))inputs[0].setCustomValidity(`Los correos no pueden superar ${c.dataset.max} caracteres en total.`);}
// Delegación: también funciona en las fichas y los diálogos creados después.
if(typeof document!=='undefined'){
  document.addEventListener('input',e=>{const c=e.target.closest('.campo-correos');if(c)sincronizarCorreos(c);});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-anadir-correo],[data-quitar-correo]'),c=b?.closest('.campo-correos');if(!c)return;if(b.hasAttribute('data-anadir-correo')){c.querySelector('[data-correos]').insertAdjacentHTML('beforeend',filaCorreo('',c.dataset.etiqueta));c.querySelector('[data-correos]').lastElementChild.querySelector('input').focus();}else {const fila=b.closest('.correo-fila');if(c.querySelectorAll('.correo-fila').length>1)fila.remove();else fila.querySelector('input').value='';}sincronizarCorreos(c);c.dispatchEvent(new Event('input',{bubbles:true}));});
  if(typeof MutationObserver!=='undefined')new MutationObserver(cambios=>{for(const cambio of cambios)for(const n of cambio.addedNodes)if(n.nodeType===1){if(n.matches('.campo-correos'))sincronizarCorreos(n);n.querySelectorAll('.campo-correos').forEach(sincronizarCorreos);}}).observe(document,{childList:true,subtree:true});
}
export function area(nombre, etiqueta, valor='', extra='') { return `<div class="campo ancho"><label for="${nombre}">${etiqueta}</label><textarea id="${nombre}" name="${nombre}" ${extra}>${escapar(valor)}</textarea></div>`; }
export function formularioDatos(form) { return Object.fromEntries(new FormData(form)); }
// 1.8.14: Pendiente · Firmado sin enviar · Envío pendiente · Enviado (acepta el albarán o solo su estado)
export function insignia(x) { const a=typeof x==='object'&&x?x:{estado:x}; if(a.estado!=='firmado')return '<span class="insignia pendiente">Pendiente</span>'; const [clase,texto]=a.soloLectura||typeof x!=='object'?['firmado','Firmado']:a.enviadoOficina?['firmado','Enviado']:a.correoPendiente?['sin-enviar','Envío pendiente']:['sin-enviar','Firmado sin enviar']; return `<span class="insignia ${clase}">${texto}</span>`; }
// 1.8.31: en un albarán sin cargo cada línea guarda precio 0 (lo que se cobra) y en precioSinCargo el normal, que es el que se enseña.
export const precioVisible=l=>l.precioSinCargo??l.precio;
export const importeVisible=l=>redondear(l.cantidad*(l.cortesia?l.precio:precioVisible(l)));
// Filas del total para la pantalla y el PDF: sin cargo, la base normal y un descuento del 100 %.
export function filasTotales(lineas) {const t=totales(lineas),bruto=redondear(lineas.reduce((n,l)=>n+importeVisible(l),0)),descuento=redondear(bruto-t.base);
  return descuento>0&&t.base===0?[['Base imponible',moneda(bruto)],['Descuento 100 % (sin cargo)',moneda(-descuento)],['Total',moneda(0)]]
    :[['Base imponible',moneda(t.base)],...Object.entries(t.tipos).map(([iva,v])=>[`IVA ${decimal(iva)} %`,moneda(v)]),['Total',moneda(t.total)]];}
export function htmlTotales(lineas) {return `<div class="totales">${filasTotales(lineas).map(([n,v],i,f)=>`<div class="total-fila${i===f.length-1?' gran-total':''}"><span>${escapar(n)}</span><span>${escapar(v)}</span></div>`).join('')}</div>`;}
export function csvFilas(texto) {
  const filas=[];let fila=[],valor='',comillas=false;
  texto=texto.replace(/^\uFEFF/,'');
  for(let i=0;i<texto.length;i++){const c=texto[i];if(c==='"'){if(comillas&&texto[i+1]==='"'){valor+='"';i++;}else if(comillas || valor===''){comillas=!comillas;}else throw new Error('CSV no válido: comillas inesperadas.');}else if(c===';'&&!comillas){fila.push(valor);valor='';}else if((c==='\n'||c==='\r')&&!comillas){if(c==='\r'&&texto[i+1]==='\n')i++;fila.push(valor);if(fila.some(v=>v.trim()))filas.push(fila);fila=[];valor='';}else valor+=c;}
  if(comillas)throw new Error('CSV no válido: faltan comillas de cierre.');fila.push(valor);if(fila.some(v=>v.trim()))filas.push(fila);return filas;
}
export const celdaCSV = v => `"${String(v??'').replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')}"`;
export function manejar(form, accion) {form.addEventListener('submit',async e=>{e.preventDefault();const botones=[...form.querySelectorAll('button[type=submit]')];botones.forEach(b=>b.disabled=true);try{await accion(e);}catch(error){if(!error.sesion)aviso(error.message||'No se pudo completar la operación.',true);}finally{botones.forEach(b=>b.disabled=false);}});}

export function estadoNube(a){return `${a.enviadoOficina?'<span class="insignia firmado">Enviado</span>':''}${a.estadoSubida?`<span class="insignia ${a.estadoSubida==='Subido a Gestión TQM'?'firmado':'pendiente'}">${escapar(a.estadoSubida)}</span>`:''}`;}

// 1.8.26: en el detalle y el PDF, las líneas de material llevan «Material:» delante.
export function textoLinea(l){const d=String(l?.descripcion??'');if(l?.auto||l?.tipo!=='material'||/^material\s*:/i.test(d.trim()))return d;return d.trim().toLowerCase()==='material'?'Material':'Material: '+d;}
