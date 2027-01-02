import { buscarArticulos } from './articulos.js';
import { escapar, moneda, redondear, campoCorreos, separarCorreos } from './utilidades.js';
// Los diálogos se montan en body para sobrevivir a una actualización de la vista.
function dialogoPropio(contenido, conectar){return new Promise((resolve,reject)=>{const d=document.createElement('dialog');d.setAttribute('aria-label','Confirmar acción');d.innerHTML=contenido;const foco=document.activeElement;let terminado=false;const terminar=valor=>{if(terminado)return;terminado=true;d.close();d.remove();foco?.focus();resolve(valor);};d.addEventListener('cancel',e=>{e.preventDefault();terminar(null);});d.addEventListener('close',()=>terminar(null));document.body.append(d);try{conectar(d,terminar);d.showModal();}catch(e){d.remove();reject(e);}});}
export function pedirCopiaCliente(email='',{para='',directo=false}={}){const correos=[...new Map(separarCorreos(email).map(v=>[v.toLowerCase(),v])).values()];return dialogoPropio(`<form class="correos-envio"><h2>Enviar parte por email</h2>${para?`<p class="para-correo"><b>Para:</b> ${escapar(para)}</p>`:''}<fieldset><legend>Correos del cliente</legend>${correos.map(v=>`<label class="check"><input type="checkbox" data-cliente value="${escapar(v)}" checked>${escapar(v)}</label>`).join('')}${campoCorreos('otros','Otros correos','',{max:Number.MAX_SAFE_INTEGER}).replace('+ Añadir correo','+ Añadir otro correo')}</fieldset>${directo?'<fieldset><legend>Cómo enviarlo</legend><label class="check"><input type="radio" name="modo" value="copia" checked>Un solo correo (cliente en copia)</label><label class="check"><input type="radio" name="modo" value="separado">Un correo a cada uno</label></fieldset>':''}<p class="nota error" data-error role="alert" hidden></p><p class="nota">${directo?'Se envía desde tu cuenta de Microsoft 365 con el PDF adjunto y queda en tus Enviados.':'Revisa las direcciones antes de enviar. El correo se prepara en la aplicación del móvil.'}</p><div class="acciones"><button class="btn" type="button" data-cancelar>Cancelar</button><button class="btn primario" type="submit">${directo?'Enviar':'Continuar'}</button></div></form>`,(d,terminar)=>{
  const f=d.querySelector('form'),error=d.querySelector('[data-error]');if(correos.length)d.querySelector('.correo-fila').remove();
  d.querySelector('[data-cancelar]').onclick=()=>terminar(null);f.oninput=()=>{error.hidden=true;};
  f.onsubmit=e=>{e.preventDefault();if(!f.reportValidity())return;const valores=[...f.querySelectorAll('[data-cliente]:checked')].map(i=>i.value).concat([...f.querySelectorAll('input[type=email]')].map(i=>i.value.trim()).filter(Boolean)),prueba=document.createElement('input');prueba.type='email';
    for(const valor of valores){prueba.value=valor;if(!prueba.checkValidity()){error.textContent='Revisa el correo del cliente: '+valor;error.hidden=false;return;}}
    terminar({direcciones:[...new Map(valores.map(v=>[v.toLowerCase(),v])).values()],modo:directo?f.elements.modo.value:'copia'});
  };
});}
export function textoColaSalida(n){return n?`Tienes ${n} albaranes sin subir. Se quedan guardados en este móvil y se subirán cuando vuelvas a entrar con esta cuenta.`:'Los datos de esta cuenta se quedan guardados en este móvil.';}
export function pedirSalida(n){return dialogoPropio(`<h2>Salir de la app</h2><p>${escapar(textoColaSalida(n))}</p><p>«Salir» mantiene la cuenta de Microsoft recordada. «Cerrar sesión» sale de la app y también cierra la cuenta de Microsoft en este móvil.</p><div class="acciones-linea"><button class="btn pequeno" data-salida="cancelar">Cancelar</button><button class="btn pequeno" data-salida="local">Salir</button><button class="btn pequeno primario" data-salida="microsoft">Cerrar sesión</button></div>`,(d,terminar)=>{d.classList.add('dialogo-linea');d.querySelectorAll('[data-salida]').forEach(b=>b.onclick=()=>terminar(b.dataset.salida==='cancelar'?null:b.dataset.salida));});}
// Pegar el enlace de configuración (sobre todo en iPhone, donde el icono no comparte datos con Safari).
// «aplicar» recibe el texto, lo valida y guarda; si lanza un error se muestra en el propio diálogo.
export function pedirEnlaceConfig(aplicar){return dialogoPropio(`<form><h2>Pegar enlace de configuración</h2><p>Copia el enlace que te envió tu administrador (por WhatsApp o email) y pégalo aquí.</p><label class="campo">Enlace<textarea name="enlace" rows="4" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://…#config=…"></textarea></label><p class="nota error" data-error role="alert" hidden></p><div class="acciones"><button class="btn" type="button" data-pegar>Pegar</button><button class="btn" type="button" data-cancelar>Cancelar</button><button class="btn primario" type="submit">Guardar</button></div></form>`,(d,terminar)=>{const f=d.querySelector('form'),campo=f.elements.enlace,error=d.querySelector('[data-error]'),pegar=d.querySelector('[data-pegar]');const mostrar=m=>{error.textContent=m;error.hidden=!m;};
  if(!navigator.clipboard?.readText)pegar.hidden=true;
  pegar.onclick=async()=>{try{campo.value=await navigator.clipboard.readText();mostrar('');}catch{mostrar('No se pudo leer el portapapeles. Mantén pulsado el campo y elige Pegar.');campo.focus();}};
  d.querySelector('[data-cancelar]').onclick=()=>terminar(null);campo.oninput=()=>mostrar('');
  f.onsubmit=async e=>{e.preventDefault();try{terminar(await aplicar(campo.value));}catch(err){mostrar(err.message);}};});}

// Se conserva el texto literalmente, incluidos saltos de línea y espacios.
export function pedirTexto({titulo,valor='',maxlength=null,obligatorio=false}){
  return dialogoPropio(`<form><h2>${escapar(titulo)}</h2><label class="campo">${escapar(titulo)}<textarea name="texto" ${maxlength>0?`maxlength="${Number(maxlength)}"`:''} ${obligatorio?'required':''}>${escapar(valor)}</textarea></label><div class="acciones-linea"><button class="btn pequeno" type="button" data-cancelar>Cancelar</button><button class="btn pequeno primario" type="submit">Aceptar</button></div></form>`,(d,terminar)=>{
    d.classList.add('dialogo-linea','dialogo-texto');d.setAttribute('aria-label',titulo);
    const f=d.querySelector('form');d.querySelector('[data-cancelar]').onclick=()=>terminar(null);
    f.onsubmit=e=>{e.preventDefault();if(f.reportValidity()&&(!obligatorio||f.elements.texto.value.trim()))terminar(f.elements.texto.value);};
  });
}

// Una ventana reutilizable; el editor conserva las reglas de categorías y persistencia.
export function pedirLineaAlbaran({tipo='actuacion',importes=false,puedeGuardar=false,obtenerTarifas,precio,guardarTarifa,linea=null,precioSoloLectura=false,articulos=[],escanear=null,articuloInicial=null,materiales=true}){
  if(linea)return dialogoPropio(`<form><h2>Editar línea</h2><label class="campo">Descripción<input name="descripcion" maxlength="2000" required></label><label class="campo">Cantidad<input name="cantidad" type="number" min="0.01" max="1000000" step="0.01" required></label><div class="precio-iva" ${importes?'':'hidden'}><label class="campo">Precio (€)<input name="precio" type="number" min="0" max="100000000" step="0.01" required ${precioSoloLectura?'readonly title="Precio de tarifa según el cliente (con o sin contrato)"':''}></label><label class="campo">IVA (%)<input name="iva" type="number" min="0" max="100" step="0.01" required></label></div><p class="nota error" role="alert" hidden></p><div class="acciones-linea"><button class="btn pequeno" type="button" data-cancelar>Cancelar</button><button class="btn pequeno primario" type="submit">Aceptar</button></div></form>`,(d,terminar)=>{
    d.classList.add('dialogo-linea');d.setAttribute('aria-label','Editar línea');
    const f=d.querySelector('form'),error=d.querySelector('[role=alert]');
    for(const n of ['descripcion','cantidad','precio','iva'])f.elements[n].value=linea[n];
    if(linea.articuloCodigo){f.elements.descripcion.readOnly=true;f.elements.iva.readOnly=true;}
    if(!importes){f.elements.precio.disabled=true;f.elements.iva.disabled=true;}
    d.querySelector('[data-cancelar]').onclick=()=>terminar(null);
    f.onsubmit=e=>{e.preventDefault();if(!f.reportValidity())return;
      const datos={descripcion:linea.articuloCodigo?linea.descripcion:f.elements.descripcion.value.trim(),cantidad:Number(f.elements.cantidad.value),precio:importes&&!precioSoloLectura?Number(f.elements.precio.value):linea.precio,iva:importes&&!linea.articuloCodigo?Number(f.elements.iva.value):linea.iva};
      if(!datos.descripcion){error.textContent='Escribe una descripción.';error.hidden=false;return;}
      terminar(datos);
    };
  });

  if(!materiales){tipo='actuacion';articulos=[];escanear=null;articuloInicial=null;}
  return dialogoPropio(`<form><h2>Añadir al albarán</h2><div class="pestanas-linea" role="group" aria-label="Tipo de línea"><button class="btn pequeno" type="button" data-tipo="actuacion">Actuación</button>${materiales?'<button class="btn pequeno" type="button" data-tipo="material">Material</button>':''}</div><label class="campo">Buscar<input name="buscar" type="search" maxlength="180" autocomplete="off" enterkeyhint="search" placeholder="Escribe para filtrar la lista"></label><button class="btn pequeno" type="button" data-escanear hidden>📷 Escanear etiqueta</button><label class="campo" data-campo-tarifa>Tarifa<select name="tarifa"></select></label><p class="nota" data-articulos hidden></p><label class="campo">Cantidad<input name="cantidad" type="number" value="1" min="0.01" max="1000000" step="0.01" required></label><div data-nueva><label class="campo">Descripción<input name="descripcion" maxlength="180" required autocomplete="off"></label><div class="precio-iva"><label class="campo" ${importes?'':'hidden'}>Precio (€)<input name="precio" type="number" value="0" min="0" max="100000000" step="0.01" required></label><label class="campo">IVA (%)<input name="iva" type="number" value="21" min="0" max="100" step="0.01" required></label></div></div><p class="nota error" role="alert" hidden></p><div class="acciones-linea"><button class="btn pequeno" type="button" data-cancelar>Cancelar</button><button class="btn pequeno" type="submit" value="aceptar">Aceptar</button><button class="btn pequeno primario" type="submit" value="guardar" data-guardar>Guardar</button></div></form>`,(d,terminar)=>{
    d.classList.add('dialogo-linea');d.setAttribute('aria-label','Añadir al albarán');
    const f=d.querySelector('form'),sel=f.elements.tarifa,error=d.querySelector('[role=alert]'),guardar=d.querySelector('[data-guardar]');let disponibles=[],ocupado=false,articuloAnterior=null,camposLibres=null,elegido='',seleccionEscaneada=null,escaneando=false,vigente=true;
    d.addEventListener('close',()=>{vigente=false;});
    const articulo=()=>tipo==='material'&&sel.value.startsWith('gs:')?articulos.find(a=>'gs:'+a.codigo===sel.value):null;
    // 1.8.35: Material vuelve a tener desplegable, igual que Actuación (lo de Gestión y «+ Nueva…» al final).
    // De 1.8.28 se queda «sin duplicados»: si en «Nueva» se escribe un material que ya existe, se usa ese y no se guarda otro.
    const descripcion=f.elements.descripcion,nuevoMaterial=()=>tipo==='material'&&sel.value==='nueva';
    const coincide=()=>{const texto=descripcion.value.trim().toLowerCase();return texto?disponibles.find(t=>String(t.nombre||'').trim().toLowerCase()===texto):null;};
    const actualizar=()=>{const gs=articulo(),nueva=sel.value==='nueva';
      if(gs&&gs!==articuloAnterior){if(!articuloAnterior)camposLibres=Object.fromEntries(['descripcion','precio','iva'].map(n=>[n,f.elements[n].value]));descripcion.value=gs.nombre;f.elements.precio.value=gs.precio??'';f.elements.iva.value=gs.iva??'';}
      if(!gs&&articuloAnterior){for(const n of ['descripcion','precio','iva'])f.elements[n].value=camposLibres[n];}
      const existe=nuevoMaterial()&&!!coincide();
      articuloAnterior=gs;descripcion.readOnly=!!gs;f.elements.iva.readOnly=!!gs&&gs.iva!==null;f.elements.precio.min=gs&&gs.precio===null?'0.01':'0';f.elements.precio.setCustomValidity?.('');
      d.querySelector('[data-nueva]').hidden=!nueva&&!gs;for(const nombre of ['descripcion','precio','iva'])f.elements[nombre].disabled=(!nueva&&!gs)||(nombre==='precio'&&(!importes||existe));f.elements.iva.disabled=f.elements.iva.disabled||existe;guardar.hidden=!nueva||!puedeGuardar||existe||!!gs;error.hidden=true;};
    descripcion.oninput=()=>{delete descripcion.dataset.auto;if(!nuevoMaterial())return;const t=coincide();if(t){f.elements.precio.value=redondear(precio(t));f.elements.iva.value=t.iva;}actualizar();};
    // 1.8.35: «Buscar» filtra el desplegable (sin acentos ni mayúsculas, también por referencia) para ver si ya existe antes de crear otro.
    // Si no encuentra nada, deja elegida «+ Nueva…» con lo buscado como descripción.
    const buscar=f.elements.buscar,normal=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
    const llenar=()=>{const q=normal(buscar.value.trim()),previo=sel.value,lista=q?disponibles.filter(t=>normal(t.nombre+' '+(t.referencia||'')).includes(q)):disponibles;
      const encontrados=tipo==='material'&&articulos.length?buscarArticulos(articulos,buscar.value):{resultados:[],total:0};
      if(tipo==='material'&&seleccionEscaneada&&buscar.value===seleccionEscaneada.codigo&&!encontrados.resultados.some(a=>a.codigo===seleccionEscaneada.codigo))encontrados.resultados.unshift(seleccionEscaneada);
      const nota=d.querySelector('[data-articulos]');if(nota){nota.hidden=encontrados.total<=30;nota.textContent=encontrados.total>30?`Hay ${encontrados.total} artículos: escribe más para afinar.`:'';}
      sel.innerHTML=lista.map(t=>`<option value="${escapar(t.id)}">${escapar(t.nombre)}${importes?' · '+escapar(moneda(precio(t)))+'/'+escapar(t.unidad):''}</option>`).join('')+(encontrados.resultados.length?'<optgroup label="Artículos de GoldenSoft">'+encontrados.resultados.map(a=>`<option value="${escapar('gs:'+a.codigo)}">${escapar(a.nombre)} · ${escapar(a.codigo)}${importes?' · '+(a.precio===null?'sin precio':escapar(moneda(a.precio))):''}</option>`).join('')+'</optgroup>':'')+'<option value="nueva">+ Nueva…</option>';
      sel.value=lista.some(t=>String(t.id)===previo)||previo===elegido&&encontrados.resultados.some(a=>'gs:'+a.codigo===previo)?previo:(lista[0]?String(lista[0].id):encontrados.resultados[0]?'gs:'+encontrados.resultados[0].codigo:'nueva');
      if(sel.value==='nueva'&&q&&(!descripcion.value.trim()||descripcion.dataset.auto)){descripcion.value=buscar.value.trim();descripcion.dataset.auto='1';}
      actualizar();};
    f.elements.precio.oninput=()=>f.elements.precio.setCustomValidity?.('');
    f.elements.precio.oninvalid=()=>{if(articulo()?.precio===null&&importes)f.elements.precio.setCustomValidity?.('Escribe el precio del artículo.');};
    buscar.oninput=llenar;buscar.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();buscar.blur();}};
    const pintar=()=>{const boton=d.querySelector('[data-escanear]');if(boton)boton.hidden=tipo!=='material'||!escanear||!articulos.length;disponibles=obtenerTarifas(tipo);buscar.value='';if(descripcion.dataset.auto){descripcion.value='';delete descripcion.dataset.auto;}llenar();d.querySelectorAll('[data-tipo]').forEach(b=>{b.classList.toggle('primario',b.dataset.tipo===tipo);b.setAttribute('aria-pressed',String(b.dataset.tipo===tipo));});actualizar();};
    d.querySelectorAll('[data-tipo]').forEach(b=>b.onclick=()=>{if(!ocupado&&(materiales||b.dataset.tipo==='actuacion')){tipo=b.dataset.tipo;pintar();}});sel.onchange=()=>{elegido=sel.value;actualizar();};
    d.querySelector('[data-cancelar]').onclick=()=>{if(!ocupado)terminar(null);};
    // No se cierra con Escape mientras se está confirmando una escritura remota.
    d.addEventListener('cancel',e=>{if(ocupado){e.preventDefault();e.stopImmediatePropagation();}},true);
    f.onsubmit=async e=>{
      e.preventDefault();const gs=articulo();
      if(gs&&importes&&gs.precio===null&&!(Number(f.elements.precio.value)>0)){error.textContent='Escribe el precio del artículo.';error.hidden=false;f.elements.precio.setCustomValidity?.('Escribe el precio del artículo.');return;}
      if(ocupado||!f.reportValidity())return;
      if(gs){terminar({tipo:'material',actuacionId:null,articuloCodigo:gs.codigo,referencia:gs.codigo,descripcion:gs.nombre,cantidad:Number(f.elements.cantidad.value),precio:importes?Number(f.elements.precio.value):gs.precio??0,iva:gs.iva??Number(f.elements.iva.value),...(!importes&&gs.precio===null?{sinPrecio:true}:{})});return;}
      const existente=nuevoMaterial()?coincide():null,nueva=sel.value==='nueva'&&!existente,datos={descripcion:f.elements.descripcion.value.trim(),cantidad:Number(f.elements.cantidad.value),precio:importes?Number(f.elements.precio.value):0,iva:Number(f.elements.iva.value)};
      if(nueva&&!datos.descripcion){error.textContent='Escribe una descripción.';error.hidden=false;return;}
      ocupado=true;const controles=[...f.querySelectorAll('button,input,select')],previos=controles.map(c=>c.disabled);controles.forEach(c=>c.disabled=true);
      try{
        let t=existente||disponibles.find(t=>String(t.id)===sel.value);
        if(nueva&&e.submitter?.value==='guardar'){
          if(!puedeGuardar)throw new Error('No tienes permiso para crear tarifas.');
          t=await guardarTarifa(tipo,datos);
        }
        if(!nueva&&!t)throw new Error('Elige una tarifa.');
        terminar(t?{tipo,actuacionId:t.id,referencia:t.referencia||'',descripcion:t.nombre,cantidad:datos.cantidad,precio:precio(t),iva:t.iva}:{tipo,actuacionId:null,referencia:'',...datos,...(!importes&&tipo==='material'?{sinPrecio:true}:{})});
      }catch(err){error.textContent=err.message;error.hidden=false;}
      finally{ocupado=false;controles.forEach((c,i)=>c.disabled=previos[i]);}
    };
    const elegirArticulo=a=>{const encontrado=articulos.find(x=>x.codigo===a?.codigo);if(!encontrado)return;tipo='material';pintar();seleccionEscaneada=encontrado;buscar.value=encontrado.codigo;elegido='gs:'+encontrado.codigo;llenar();sel.value=elegido;sel.onchange();};
    const botonEscaner=d.querySelector('[data-escanear]');if(botonEscaner)botonEscaner.onclick=async()=>{if(!materiales||ocupado||escaneando)return;escaneando=true;try{const a=await escanear();if(a&&vigente)elegirArticulo(a);}catch(e){if(vigente){error.textContent=e.message;error.hidden=false;}}finally{escaneando=false;}};
    pintar();if(articuloInicial)elegirArticulo(articuloInicial);
  });
}
