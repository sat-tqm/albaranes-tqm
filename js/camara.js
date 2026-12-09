// Cámara para las fotos del albarán (1.8.2).
// En el móvil, <input capture> ya abre la cámara del sistema. En el ordenador (ratón) ese campo abre el
// explorador de archivos, así que se abre la cámara web en una ventana propia con getUserMedia.
export const usarCamaraPropia=(w=globalThis)=>Boolean(w.navigator?.mediaDevices?.getUserMedia)&&Boolean(w.matchMedia?.('(pointer: fine)').matches)&&!w.matchMedia?.('(pointer: coarse)').matches;

// Abre la cámara y devuelve un File JPEG con la foto, o null si se cancela.
export function hacerFotoCamara(){return new Promise(resolver=>{
  const d=document.createElement('dialog');d.className='dialogo-camara';
  d.innerHTML=`<h2>Hacer foto</h2><video autoplay playsinline muted aria-label="Vista de la cámara"></video><p class="nota" hidden></p><div class="acciones"><button type="button" class="btn" data-cancelar>Cancelar</button><button type="button" class="btn" data-cambiar style="display:none">Cambiar cámara</button><button type="button" class="btn primario" data-disparar disabled>📷 Hacer foto</button></div>`;
  document.body.append(d);const video=d.querySelector('video'),nota=d.querySelector('.nota'),disparar=d.querySelector('[data-disparar]'),cambiar=d.querySelector('[data-cambiar]');
  let flujo=null,frontal=false,resultado=null;
  const parar=()=>{flujo?.getTracks().forEach(t=>t.stop());flujo=null;};
  const abrir=async()=>{parar();disparar.disabled=true;try{flujo=await navigator.mediaDevices.getUserMedia({video:{facingMode:frontal?'user':'environment',width:{ideal:1600},height:{ideal:1200}},audio:false});video.srcObject=flujo;await video.play().catch(()=>{});disparar.disabled=false;nota.hidden=true;
      const camaras=(await navigator.mediaDevices.enumerateDevices()).filter(x=>x.kind==='videoinput');cambiar.style.display=camaras.length<2?'none':'';}
    catch(e){nota.hidden=false;nota.textContent=e?.name==='NotAllowedError'?'No hay permiso para usar la cámara. Permítelo en el navegador o usa «Elegir archivo».':'No se encuentra ninguna cámara. Usa «Elegir archivo».';}};
  d.querySelector('[data-cancelar]').onclick=()=>d.close();
  cambiar.onclick=()=>{frontal=!frontal;void abrir();};
  disparar.onclick=()=>{const c=document.createElement('canvas');c.width=video.videoWidth||1280;c.height=video.videoHeight||720;c.getContext('2d').drawImage(video,0,0,c.width,c.height);
    c.toBlob(b=>{if(b)resultado=new File([b],`foto-${Date.now()}.jpg`,{type:'image/jpeg'});d.close();},'image/jpeg',0.9);};
  d.addEventListener('close',()=>{parar();d.remove();resolver(resultado);});
  d.showModal();void abrir();});}
