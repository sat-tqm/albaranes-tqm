import { reconocerArticulos } from './reconocer.js';
import { usarCamaraPropia, hacerFotoCamara } from './camara.js';
import { escapar, moneda } from './utilidades.js';

let motor=null,lectura=null,cierre=Promise.resolve();
const ruta=nombre=>new URL('./vendor/ocr/'+nombre,import.meta.url).href;
const cancelado=()=>new DOMException('Lectura cancelada.','AbortError');
// Se retira primero la referencia: un arranque fallido o tardío nunca se reutiliza.
function terminarMotor(){
  const anterior=motor;motor=null;
  if(anterior){anterior.cerrado=true;const fin=(async()=>{try{const w=await anterior.promesa;await w.terminate();}catch{}})();cierre=Promise.all([cierre,fin]).then(()=>{});}
  return cierre;
}
export async function cerrarLector(){lectura?.abort();await terminarMotor();}
async function obtenerMotor(progreso){
  if(!motor){
    const nuevo={cerrado:false,progreso},cierreAnterior=cierre;motor=nuevo;
    nuevo.promesa=Promise.resolve().then(async()=>{
      try{
        await cierreAnterior;
        progreso?.({status:'cargando',progress:0});
        if(nuevo.cerrado)throw cancelado();
        const {default:Tesseract}=await import('./vendor/ocr/tesseract.esm.min.js');
        if(nuevo.cerrado)throw cancelado();
        const w=await Tesseract.createWorker('eng',1,{workerPath:ruta('worker.min.js'),corePath:ruta('').replace(/\/$/,''),langPath:ruta('').replace(/\/$/,''),workerBlobURL:false,cacheMethod:'none',gzip:true,logger:m=>{if(!nuevo.cerrado)nuevo.progreso?.(m);}});
        try{await w.setParameters({tessedit_pageseg_mode:'11'});}catch(e){await w.terminate();throw e;}
        return w;
      }catch(e){if(motor===nuevo)motor=null;throw new Error('La primera vez hace falta conexión para descargar el lector de etiquetas.',{cause:e});}
    });
  }
  motor.progreso=progreso;return motor.promesa;
}
export async function leerEtiqueta(archivo,articulos,{progreso,senal}={}){
  lectura?.abort();const control=new AbortController();lectura=control;
  const abortar=()=>{control.abort();void terminarMotor();};
  senal?.addEventListener('abort',abortar,{once:true});if(senal?.aborted)abortar();
  const comprobar=()=>{if(control.signal.aborted)throw cancelado();};
  let rechazar;const interrupcion=new Promise((_,reject)=>{rechazar=()=>reject(cancelado());});
  const interrumpir=()=>{rechazar();void terminarMotor();};
  control.signal.addEventListener('abort',interrumpir,{once:true});
  // Toda operación pendiente puede interrumpirse aunque el navegador o el worker no respondan.
  const esperar=p=>Promise.race([p,control.signal.aborted?Promise.reject(cancelado()):interrupcion]);
  let bitmap;
  try{
    comprobar();const decodificar=createImageBitmap(archivo,{imageOrientation:'from-image'});
    decodificar.then(b=>{if(control.signal.aborted)b.close();},()=>{});
    bitmap=await esperar(decodificar);comprobar();
    const factor=Math.min(1,2000/Math.max(bitmap.width,bitmap.height)),imagen=document.createElement('canvas');
    imagen.width=Math.max(1,Math.round(bitmap.width*factor));imagen.height=Math.max(1,Math.round(bitmap.height*factor));
    const ctx=imagen.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0,imagen.width,imagen.height);
    let codigos=[];
    try{if(globalThis.BarcodeDetector)codigos=[...new Set((await esperar(new BarcodeDetector().detect(imagen))).map(c=>c.rawValue).filter(Boolean))];}catch{comprobar();}
    let texto='',candidatos=reconocerArticulos(articulos,{texto,codigos},5);
    if(candidatos.some(c=>c.segura))return {texto,codigos,candidatos};
    const pixels=ctx.getImageData(0,0,imagen.width,imagen.height),datos=pixels.data;let min=255,max=0;
    for(let i=0;i<datos.length;i+=4){const gris=Math.round(.299*datos[i]+.587*datos[i+1]+.114*datos[i+2]);datos[i]=gris;min=Math.min(min,gris);max=Math.max(max,gris);}
    for(let i=0;i<datos.length;i+=4){const gris=max>min?Math.round((datos[i]-min)*255/(max-min)):datos[i];datos[i]=datos[i+1]=datos[i+2]=gris;}
    ctx.putImageData(pixels,0,0);
    const w=await esperar(obtenerMotor(m=>{if(!control.signal.aborted)progreso?.(m);}));
    for(const grados of [0,90,270,180]){
      comprobar();let entrada=imagen;
      if(grados){entrada=document.createElement('canvas');const lateral=grados!==180;entrada.width=lateral?imagen.height:imagen.width;entrada.height=lateral?imagen.width:imagen.height;const giro=entrada.getContext('2d');giro.translate(entrada.width/2,entrada.height/2);giro.rotate(grados*Math.PI/180);giro.drawImage(imagen,-imagen.width/2,-imagen.height/2);}
      const resultado=await esperar(w.recognize(entrada));comprobar();texto=[texto,resultado.data.text].filter(Boolean).join('\n');
      candidatos=reconocerArticulos(articulos,{texto,codigos},5);if(candidatos.length)break;
    }
    return {texto,codigos,candidatos};
  }finally{bitmap?.close();senal?.removeEventListener('abort',abortar);control.signal.removeEventListener('abort',interrumpir);if(lectura===control)lectura=null;}
}

export function escanearEtiqueta(articulos,{importes=false}={}){return new Promise((resolve,reject)=>{
  const d=document.createElement('dialog'),foco=document.activeElement;d.className='dialogo-escaner';d.setAttribute('aria-label','Escanear etiqueta');
  d.innerHTML='<h2>Escanear etiqueta</h2><p>Enfoca de cerca la referencia o el nombre, con buena luz. La foto no se guarda.</p><div class="botones-foto"><label class="btn" data-camara>📷 Hacer foto<input type="file" accept="image/*" capture="environment" class="solo-lector" data-foto></label><label class="btn">📎 Elegir imagen<input type="file" accept="image/*" class="solo-lector" data-imagen></label></div><p data-progreso role="status" aria-live="polite"></p><div data-resultados></div><div class="acciones"><button type="button" class="btn" data-cancelar>Cancelar</button></div>';
  let cerrado=false,turno=0,control=null,historial=false;
  const escuchas=[],escuchar=(n,t,fn)=>{n.addEventListener(t,fn);escuchas.push(()=>n.removeEventListener(t,fn));};
  const terminar=valor=>{if(cerrado)return;cerrado=true;turno++;control?.abort();void cerrarLector();escuchas.forEach(f=>f());d.close();d.remove();foco?.focus();if(historial&&history.state?.escanerEtiqueta){historial=false;history.back();}resolve(valor);};
  const leer=async archivo=>{
    if(!archivo||cerrado)return;control?.abort();control=new AbortController();const actual=++turno,estado=d.querySelector('[data-progreso]'),resultados=d.querySelector('[data-resultados]');resultados.innerHTML='';estado.textContent='Leyendo la etiqueta…';
    try{
      const r=await leerEtiqueta(archivo,articulos,{senal:control.signal,progreso:m=>{if(cerrado||actual!==turno)return;const carga=m.status==='cargando'||/loading|initializing/i.test(m.status);estado.textContent=(carga?'Descargando el lector (solo la primera vez)…':'Leyendo la etiqueta…')+' '+Math.round((m.progress||0)*100)+' %';}});
      if(cerrado||actual!==turno)return;estado.textContent=r.candidatos.length?'Elige el artículo para continuar.':'No reconozco ningún artículo. Acércate más a la referencia o búscalo a mano.';
      resultados.innerHTML=r.candidatos.slice(0,5).map((c,i)=>`<button type="button" class="btn candidato ${i===0&&c.segura?'primario':''}" data-candidato="${i}"><b>${escapar(c.articulo.nombre)}</b><span>${escapar(c.articulo.codigo)}${importes?' · '+escapar(c.articulo.precio==null?'sin precio':moneda(c.articulo.precio)):''}</span>${i===0&&c.segura?'<small>Coincide el código</small>':''}</button>`).join('')+`<details><summary>Texto leído</summary><pre>${escapar(r.texto)}${r.codigos.length?'\nCódigos: '+r.codigos.map(escapar).join(', '):''}</pre></details>`;
      resultados.querySelectorAll('[data-candidato]').forEach(b=>b.onclick=()=>terminar(r.candidatos[Number(b.dataset.candidato)].articulo));
    }catch(e){if(!cerrado&&actual===turno&&e.name!=='AbortError')estado.textContent=e.message;}
  };
  for(const s of ['[data-foto]','[data-imagen]']){const input=d.querySelector(s);escuchar(input,'change',()=>{const archivo=input.files?.[0];input.value='';void leer(archivo);});}
  escuchar(d.querySelector('[data-camara]'),'click',async e=>{if(!usarCamaraPropia())return;e.preventDefault();const actual=turno;try{const foto=await hacerFotoCamara();if(!cerrado&&actual===turno)void leer(foto);}catch(err){if(!cerrado)d.querySelector('[data-progreso]').textContent=err.message;}});
  escuchar(d.querySelector('[data-cancelar]'),'click',()=>terminar(null));escuchar(d,'cancel',e=>{e.preventDefault();terminar(null);});escuchar(d,'close',()=>terminar(null));
  escuchar(window,'popstate',()=>{historial=false;terminar(null);});
  document.body.append(d);try{d.showModal();history.pushState({...history.state,escanerEtiqueta:true},'');historial=true;}catch(e){terminar(null);reject(e);}
});}
