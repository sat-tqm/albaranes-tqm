# Albaranes TQM · Fase 1

PWA independiente, versión 1.1.0. HTML, CSS y JavaScript ES2020 sin frameworks ni dependencias. IndexedDB guarda los datos en el navegador; firma y PDF se generan en el dispositivo. No hay servidor de datos ni sincronización entre técnicos.

## Dirección publicada

**<https://sat-tqm.github.io/albaranes-tqm/>** (GitHub Pages, repositorio `sat-tqm/albaranes-tqm`).

Solo se publica el programa. Los clientes, albaranes, fotos y firmas se guardan en cada dispositivo y nunca se suben a GitHub.

### Instalar en el móvil

- **Android (Chrome):** abre la dirección, pulsa el menú ⋮ → **Añadir a pantalla de inicio** → **Instalar**.
- **iPhone (Safari):** abre la dirección, pulsa **Compartir** → **Añadir a pantalla de inicio**.

La primera vez hay que abrirla con conexión. Después funciona sin cobertura.

### Publicar una nueva versión

1. Haz los cambios y sube `VERSION_CACHE` en `sw.js` (y `VERSION` en `js/utilidades.js`).
2. Ejecuta `git add -A`, `git commit -m "..."` y `git push`. GitHub Pages actualiza la web en uno o dos minutos.
3. Los móviles reciben la versión nueva al cerrar y volver a abrir la app.

## Probar en Windows

Abre **Windows PowerShell 5.1** en esta carpeta y ejecuta:

```powershell
powershell -ExecutionPolicy Bypass -File .\servir.ps1
```

Abre <http://localhost:8080/>. Mantén la consola abierta; Ctrl+C detiene el servidor. El parámetro opcional `-Puerto 8081` permite otro puerto. El script no modifica ExecutionPolicy, no instala módulos y no exige elevación por defecto. Si Windows deniega la escucha, revisa la reserva de URL con el administrador; no se cambia automáticamente la configuración del equipo.

No abras index.html mediante `file://`: los módulos y el service worker necesitan HTTP local o HTTPS. El servidor de pruebas solo escucha en localhost y solo sirve los recursos de la app; el APK y el análisis no se exponen.

## Primer uso

1. En Ajustes revisa los datos de empresa, el CIF (inicialmente vacío), el técnico, la serie y las cláusulas proporcionadas. Guarda los cambios.
2. Crea un cliente y configura los precios de Tarifas. Las siete actuaciones iniciales tienen precio cero.
3. Pulsa + en Albaranes, selecciona el cliente, describe el servicio, añade líneas y fotos. Guarda o pulsa Guardar y firmar.
4. El cliente introduce su nombre y dibuja su firma. El DNI es opcional. Confirmar registra la fecha y hora del dispositivo.
5. En el detalle puedes ver el PDF, compartirlo o descargarlo. Si el navegador no comparte archivos, descarga y ofrece un enlace al correo del cliente. El PDF debe adjuntarse manualmente al correo.

La numeración se asigna al guardar un documento nuevo dentro de la misma transacción que incrementa el contador. El año procede de la fecha del albarán. El contador de la serie continúa al cambiar el año; no se reutilizan números eliminados. Duplicar crea un nuevo albarán pendiente, con las mismas líneas y fotos, fecha actual y sin firma ni horas.

Editar un firmado pide confirmación al entrar y, al guardar, borra la firma y pasa a pendiente. Cancelar sin guardar conserva el original. Si otra pestaña ha cambiado el documento, se impide guardar una edición o firma desactualizada. Los datos del cliente se copian al guardar y se conservan en el documento; editar la ficha de cliente no cambia albaranes anteriores. Empresa y opciones de PDF se consultan al generar cada PDF.

## Instalar en el móvil y publicar

Publica **solo** `index.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/` y `assets/img/` en un alojamiento estático con **HTTPS** y tipos MIME correctos. Funciona en raíz o subcarpeta; todas las rutas son relativas. No subas APK, análisis, copias, pruebas ni documentación privada. Esta entrega no publica nada.

Abre la dirección HTTPS desde el móvil, espera a la primera carga completa y al registro del service worker. En Chrome para Android usa el menú de instalación o Añadir a pantalla de inicio. En Safari para iPhone usa Compartir → Añadir a pantalla de inicio. Las opciones dependen del navegador. `localhost` en el teléfono se refiere al propio teléfono: el servidor del PC no permite instalarla allí por sí solo.

La app precarga sus recursos locales y los sirve con estrategia cache-first. La fuente Krub puede cargarse desde Google Fonts con conexión; sin ella se utiliza sans-serif. El resto de funciones esenciales no requiere red. Llamadas, mapas, correo y compartir dependen del dispositivo y pueden necesitar conexión. Para una actualización incrementa `VERSION_CACHE` en sw.js y `VERSION` en utilidades.js, y cierra todas las pestañas de la versión anterior.

## Copias y datos

En Ajustes → Exportar copia JSON se obtiene `albaranes-tqm-copia-AAAA-MM-DD.json` con toda la base, imágenes y firmas incluidas. Copia el archivo fuera del dispositivo. Restaurar valida la estructura y las referencias, pide confirmación y reemplaza las cuatro tablas en una transacción. Si falla, la transacción conserva los datos anteriores. Una copia dañada o incompatible se rechaza antes de modificar la base. No se fusionan copias.

Los datos pertenecen al origen (protocolo, dominio y puerto) del navegador. Cambiar de URL, de navegador o de perfil abre otro almacenamiento. Borrar los datos del sitio elimina la información. El navegador puede liberar espacio; solicita almacenamiento persistente desde Ajustes y mantén copias externas. No uses navegación privada para trabajo real. Si falta espacio, se muestra un error: no des por guardado el documento sin el aviso de confirmación.

El JSON incluye datos de clientes y firmas sin cifrar. Custódialo con los controles de acceso habituales de la empresa. La conformidad dibujada es una imagen con fecha del dispositivo, sin certificado criptográfico ni sello de tiempo externo.

La exportación de albaranes a CSV usa `;`, BOM UTF-8 e importes con coma decimal. Protege las celdas que Excel podría interpretar como fórmulas. Para importar clientes utiliza UTF-8 y esta cabecera exacta:

```csv
nombre;cif;direccion;poblacion;telefono;email
Cliente de ejemplo;B00000000;Calle Ejemplo 1;Irún;600000000;cliente@example.com
```

Para importar tarifas (Ajustes → Intercambio con Excel → Importar tarifas desde CSV) usa esta cabecera. El precio va sin IVA y admite coma decimal; si el IVA está vacío se aplica el 21 %. Tienes un ejemplo listo en `plantilla-tarifas.csv`:

```csv
nombre;referencia;precio;iva;unidad
Mantenimiento informático (hora);MANT-H;45,00;21;h
```

Para que la referencia aparezca en el PDF, activa **Ajustes → Opciones del PDF → Mostrar la referencia del producto**. Solo la llevan las líneas añadidas desde una tarifa que tenga referencia.

Se admiten campos entre comillas, punto y coma y saltos de línea dentro de ellos, y comillas escapadas como `""`. La importación añade registros; repetirla puede duplicarlos. No se permite eliminar clientes vinculados a albaranes.

## PDF y cálculos

Cada página se dibuja en canvas A4 de 1240 × 1754 px. El escritor propio crea un PDF 1.4 con una imagen JPEG `/DCTDecode` por página, tabla xref y offsets en bytes. Texto, líneas extensas, cláusulas y fotos se paginan; se repiten cabecera y pie con número de página. Las fotografías van en páginas adicionales. El contenido es rasterizado: no es texto seleccionable ni un PDF accesible etiquetado. Muchas fotos producen archivos grandes y consumen memoria al generarse.

Cada base de línea y su IVA se redondean a céntimos antes de sumar. Las cantidades admiten dos decimales; las horas que terminan antes del inicio se interpretan como un servicio que acaba al día siguiente. Mostrar importes y Mostrar horas afectan al PDF.

## Validación manual de aceptación

- Crear cliente → tarifa con precio → albarán con dos líneas e imagen → firmar → abrir PDF y compartir/descargar.
- Editar el firmado, aceptar aviso y guardar: debe quedar pendiente sin firma. Duplicar y verificar que avanza el número.
- Introducir numerosas líneas, párrafos largos y varias fotos: revisar todas las páginas y los totales del PDF.
- Exportar JSON, guardar el archivo fuera del sitio, borrar datos del sitio, recargar e importar: deben volver firmas, fotos y numeración.
- Tras la primera carga, cerrar y reabrir sin red; comprobar que abre la app y permite crear y consultar documentos.
- Probar en anchura 375 px y escritorio. Dibujar con dedo y girar el móvil: debe conservar la firma.
- Revisar consola y comprobar los JS con `node --check` si está disponible. Node solo se usa para comprobar; no se necesita para ejecutar la app.

El APK, el análisis y los recursos de marca originales se han conservado sin modificaciones.
