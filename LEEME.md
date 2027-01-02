# Albaranes TQM · v1.8.55

## Novedades 1.8.55

- Permiso «Añadir material y artículos» en Gestión TQM: activado para responsables y técnicos; sin él, solo actuaciones (sin catálogo ni escáner, y el catálogo no se guarda en el móvil).
- El material escrito a mano por alguien sin permiso de importes queda marcado «Sin precio».

## Novedades 1.8.54

- El botón «Escanear etiqueta» pasa de Fotos a Material y actuaciones.

## Novedades 1.8.53

- Misma versión que Gestión TQM. Sin cambios en la app.

## Novedades 1.8.52

Escanear etiqueta desde Material o Fotos propone hasta cinco artículos para elegir y confirmar. La foto se procesa en el dispositivo y no se guarda ni se envía. El lector local se descarga al primer uso y conserva su caché para trabajar sin cobertura, también al actualizar la app.

## Novedades 1.8.51

Los artículos de GoldenSoft se actualizan en segundo plano desde `GoldenSoft/goldensoft-articulos.json` de Gestión y quedan disponibles sin cobertura al buscar en Añadir al albarán › Material. Una descarga fallida conserva la lista anterior. Los materiales sin precio se identifican en la app y en las Notas de Gestión; el catálogo se descarga aparte y no forma parte de las copias de seguridad. IndexedDB pasa a versión 5 y conserva los datos existentes.

## Novedades 1.8.34

- Tarifas de precio variable desde Gestión, para todos los clientes. Conservan el nombre y el IVA de los albaranes guardados.
- Botón Actualizar en la lista. Sincronización automática al volver a la app y mientras está abierta, nunca con un albarán a medias.
- Recuperación de la sesión de Microsoft. Si hace falta entrar de nuevo, puedes seguir trabajando y reconectar desde el aviso.
- Los borrados confirmados en Gestión se apartan sin borrar su copia local. Se pueden consultar, recuperar o borrar desde «Eliminados en Gestión».
- IndexedDB conserva su versión y sus tablas. La app nunca escribe Importe ni Desplazamiento en Gestión.

PWA en HTML, CSS y JavaScript con módulos ES, sin frameworks ni instalación de dependencias. MSAL Browser 4.30 está incluida localmente. IndexedDB es siempre la base de trabajo, también sin cobertura. Se puede trabajar solo en el dispositivo, compartir archivos en OneDrive o conectar con Gestión TQM. Los planes y bonos locales permiten el cobro automático sin Gestión.


## Entrada y datos por cuenta (1.5.0)

Al entrar con Microsoft en modo «Solo este dispositivo», si la cuenta está dada de alta en Gestión TQM › Técnicos de la app, la app pasa sola a «Conectada a Gestión TQM»; si no, se queda como estaba.

Al abrir por primera vez aparece la entrada con el logotipo TQM y dos opciones: **Entrar con Microsoft** o **Usar sin cuenta**. La elección se recuerda en el móvil. Si faltan los identificadores de Microsoft, la entrada explica cómo recibir el enlace del administrador; también puedes entrar sin cuenta y configurarlos en Ajustes › Microsoft 365. No se guardan contraseñas ni tokens fuera de la caché que gestiona MSAL.

En **Ajustes › Tu cuenta** puedes cerrar sesión y volver a la entrada. Los albaranes y firmas permanecen en el móvil: volver a entrar con esa cuenta los recupera. Cada cuenta tiene su propia base IndexedDB; la primera elección (con o sin cuenta) hereda `albaranes-tqm` y conserva los datos anteriores. Las siguientes usan `albaranes-tqm-c-<hash>`; el espacio sin cuenta usa `albaranes-tqm-sin-cuenta` si la base principal pertenece a otra cuenta. No se borran ni se mezclan bases. La separación es local a este navegador; no transfiere automáticamente datos a otro móvil.

El registro `tqm-cuentas` de localStorage contiene únicamente la identidad, el nombre de la base y la elección actual. `tqm-conexion` contiene una copia de la configuración compartida de Microsoft (identificadores y modo demostración, sin nombre del técnico, carpeta personal ni credenciales) para iniciar MSAL antes de abrir la base de la cuenta. Las bases nuevas heredan empresa, opciones PDF, planes y tarifas, además del modo (un espacio nuevo sin cuenta empieza en Solo este dispositivo); no heredan clientes, albaranes, firmas ni contadores.

En **Conectada a Gestión TQM**, la oficina da de alta cada cuenta desde **Configurar › Técnicos de la app**: nombre, email, serie única y estado. Se guarda como `TecnicosApp` en Ajustes, sin listas ni columnas nuevas. Al sincronizar la app recibe su nombre y serie; el técnico del albarán queda fijo y Ajustes solo muestra su firma. Una cuenta sin alta activa puede ver, corregir y enviar sus documentos anteriores, pero no crear nuevos. Sin cobertura se conserva la última asignación sincronizada. En **Solo este dispositivo**, una cuenta usa su nombre y la serie de Numeración; sin cuenta continúa el desplegable manual. En carpeta compartida se identifica la cuenta por el email del archivo común.

La numeración de Gestión toma el máximo local y sincronizado de su serie y año y conserva un contador para no reutilizar números aunque se elimine un documento local. El índice local `numero` sigue siendo único. **Usa una serie en un solo móvil a la vez:** dos móviles de la misma cuenta creando documentos sin conexión no pueden coordinarse ni garantizar una numeración global única con esta arquitectura. Sincroniza antes de trasladar el trabajo a otro dispositivo.

Para probar sin datos reales, activa la demostración, vuelve a la entrada y pulsa Entrar con Microsoft: cuenta `demo@ejemplo.invalid`, nombre **Técnico de demostración**, serie **DM** en Gestión. El primer documento de 2026 será `DM-2026-0001` si no hay documentos previos de esa serie.

Pruebas de lógica sin red: `node --test tmp/pruebas/cuentas.test.cjs` (registro, separación, copia inicial, serie, firma, bajas y campos de subida). Los escenarios visuales y el login Microsoft real requieren comprobación en navegador.

## Tres modos de trabajo (versión 1.4.0)

Después de elegir cómo entrar, el primer uso de la base principal muestra un asistente en **Ajustes › Modo de trabajo**. El modo inicial es **Solo este dispositivo**. Cambiar de modo o de carpeta pide confirmación y conserva los datos locales. La cabecera indica el modo y el estado de conexión, cambios pendientes o minutos desde la sincronización. Esta versión se ha preparado y probado localmente; este encargo no publica la web.

| Modo | Origen de clientes y cobro | Destino de los albaranes |
| --- | --- | --- |
| Solo este dispositivo | Clientes, tarifas, planes y bonos creados en la app | IndexedDB; copia JSON manual |
| Carpeta compartida en OneDrive | Archivo común y planes de la ficha del cliente | IndexedDB y archivo de su técnico; PDF opcional |
| Conectada a Gestión TQM | Clientes, contratos, bonos y ReglasCobro de SharePoint | IndexedDB y subida de firmados a Gestión según la configuración existente |

**Ningún modo exige conexión para redactar, calcular, guardar y firmar con los datos ya descargados.** El inicio de sesión inicial, las altas de acceso a una carpeta y la primera descarga sí necesitan conexión. Google Drive aparece como **Próximamente**; `js/archivos.js` define el contrato de proveedor (`leer`, `escribir`, `listar`, `carpeta`, eTag), pero no implementa acceso a Google.

### Solo este dispositivo: preparar el cobro

1. Revisa empresa, numeración y tarifas. Las categorías de mano de obra y desplazamiento determinan los desplegables del editor.
2. En **Ajustes › Planes de cobro**, crea planes con nombre, horas, salidas, periodo, precios y estado activo. También puedes crear el registro **Bono de horas**, con precio de salida.
3. En **Clientes › Ficha**, selecciona **Plan contratado** o **Sin plan**. Las horas y salidas propias opcionales y el periodo propio prevalecen sobre el plan. Guarda el cliente para aplicar las condiciones.
4. Después de guardar el cliente, registra sus bonos: nombre, horas compradas, fecha y estado. Se muestra el saldo calculado a partir de sus albaranes. Se utiliza el bono activo más reciente que tenga saldo; cierra los bonos que ya no deban utilizarse.
5. En el editor se aplica el mismo reparto de líneas automáticas del modo Gestión. Un valor vacío en horas/salidas del plan equivale a cero incluidas; un precio vacío utiliza la tarifa. Los bonos locales representan compras finitas: las horas que superen su saldo se facturan; no se inventa una renovación. La compra siguiente se registra desde la ficha.

### Compartir una carpeta con varios técnicos

1. El administrador registra una aplicación en Microsoft Entra y configura **clientId** y **tenantId** en **Ajustes › Microsoft 365 › Avanzado**. No se utilizan secretos de cliente ni contraseñas en la PWA.
2. Elige la autoridad en `tenantId`: ID/dominio de una organización, **common** para organizaciones y cuentas personales admitidas, o **consumers** para cuentas personales de Microsoft. El registro de Entra debe estar configurado para admitir los tipos de cuenta elegidos; cambiar el texto de autoridad no amplía por sí solo las cuentas admitidas.
3. Configura los permisos delegados de Graph **Files.ReadWrite** y **Files.ReadWrite.All** para carpetas compartidas por otros. El consentimiento depende de las políticas de la organización. Los scopes de SharePoint se solicitan únicamente en el modo **Gestión TQM**. Conecta con Microsoft 365 mediante MSAL.
4. En **OneDrive › Elegir carpeta**, navega por tu unidad o por las entradas **Compartida:** (accesos directos añadidos a Mi OneDrive). Para una carpeta de **Compartidas conmigo** sin acceso directo, pulsa **Compartidas conmigo · Abrir por enlace** y pega su enlace HTTPS de OneDrive/SharePoint; después pulsa **Usar esta carpeta**. El enlace se resuelve con Microsoft y no se almacena. La app conserva el **driveId** y el **itemId** de la carpeta; las rutas visibles solo orientan al usuario. Si una selección antigua carece de driveId, selecciónala de nuevo.
5. Elige **Carpeta compartida en OneDrive** y pulsa **Usar este modo**. Al pasar desde el dispositivo se ofrece subir los clientes, tarifas, planes y bonos al común y los albaranes locales al archivo del técnico. Si rechazas la oferta, los datos privados se conservan locales. La primera sincronización crea el común si no existe; esa cuenta se convierte en administradora.
6. En **Ajustes › Técnicos**, el administrador da de alta nombre, email de Microsoft, rol y una **serie única**, por ejemplo JM. Los emails y series no se repiten. Para conservar el histórico, se desactivan técnicos; una serie con albaranes no se cambia desde el formulario.
7. **El administrador debe compartir la carpeta desde OneDrive con cada email, con permiso de edición.** Dar de alta un técnico en la app no comparte automáticamente la carpeta. Una cuenta que puede abrir la carpeta pero no figura activa en Técnicos recibe «Pide al administrador que te dé de alta».
8. Cada técnico entra con su propia cuenta de Microsoft y selecciona exactamente la misma carpeta. Si cambia la carpeta elegida, debe confirmar de nuevo el modo antes de sincronizar.

El administrador cambia empresa, técnicos, tarifas, categorías y planes. Cualquier técnico crea y edita clientes y bonos. Las pantallas restringidas se muestran en solo lectura y las operaciones normales de escritura comprueban el rol. **Es un control de la app, no una barrera de seguridad de OneDrive:** un usuario con permiso de edición de la carpeta puede modificar los JSON directamente. Usa únicamente cuentas de confianza y conserva copias/versiones de OneDrive.

Microsoft retiró la enumeración Graph `sharedWithMe` después de noviembre de 2026. Por eso el selector utiliza accesos directos y resolución del enlace compartido; no promete enumerar automáticamente todas las carpetas de «Compartidas conmigo». Véase [aviso oficial de Microsoft](https://learn.microsoft.com/en-us/graph/api/drive-sharedwithme?view=graph-rest-1.0).

### Archivos y sincronización

```text
carpeta elegida/
  albaranes-comun.json
  tecnicos/<idTecnico>.json
  pdf/<idTecnico>/<año>/<nombre>.pdf   (opcional)
```

El común tiene formato `albaranes-tqm-comun`, versión 1, con empresa (logo omitido si supera 1 MB), técnicos, clientes, categorías, tarifas, planes, bonos y marcas de borrado. Los registros llevan identificador estable, fecha ISO y autor. El archivo de técnico tiene formato `albaranes-tqm-tecnico`, versión 1, con sus albaranes, imágenes y firmas en base64, numeración, firma personal y configuración de correo a la oficina. **La app escribe exclusivamente el archivo del técnico conectado**; descarga los demás para consulta y cálculo de consumo.

Se sincroniza al abrir, recuperar la conexión, tres segundos después del último cambio y con **Sincronizar**. El común se actualiza con **If-Match** y el eTag leído. Un 412 provoca descarga, fusión por identificador y fecha de modificación, aplicación de borrados posteriores y reintento, con un máximo de tres intentos. El alta inicial utiliza conflicto `fail` para impedir sobrescribir otra creación simultánea. Referencia técnica: [driveItem y comportamiento de conflictos de Microsoft Graph](https://learn.microsoft.com/en-us/graph/api/resources/driveitem). Una operación fallida conserva los datos y el estado pendiente para volver a sincronizar.

La serie y el contador pertenecen al técnico: JM produce `JM2612001` (serie + año en dos cifras + mes + número; el contador vuelve a 001 cada mes y es propio de cada serie). El correo a la oficina y la firma del técnico también son personales. La firma personal puede cargarse en **Ajustes › Numeración y servicio**, como PNG/JPEG de hasta 1 MB; se conserva con los nuevos documentos y se representa en el PDF. El listado muestra sus albaranes por defecto; **Todos los técnicos** permite consultar el resto, sin editar, firmar, eliminar ni duplicar desde sus fichas. El consumo del periodo incorpora los documentos descargados de todos los técnicos y los locales del mismo cliente, identificados por UID.

**Límites de la carpeta compartida:**

- Los cambios de un dispositivo sin conexión son desconocidos para los demás hasta sincronizar. Dos técnicos que consumen simultáneamente un saldo sin cobertura pueden exceder el cupo. Revisa el cobro y sincroniza antes de emitir si necesitas un saldo actualizado.
- Los conflictos del común dependen del reloj ISO de los dispositivos: mantén su hora correcta. No hay servidor que arbitre reservas de horas ni transacciones entre todos los archivos.
- Un archivo propio modificado simultáneamente por el mismo técnico en otro dispositivo se protege con eTag; el conflicto deja la subida pendiente. Evita editar la misma serie desde varios dispositivos a la vez. La fusión automática de 412 se aplica al común.
- Cada archivo de técnico incluye fotos y firmas, por lo que puede crecer. No se implementan subidas fragmentadas ni archivos históricos divididos. La cuota y los límites de OneDrive siguen aplicándose.
- El borrado de un cliente con albaranes locales o descargados se rechaza. Los documentos todavía no sincronizados por otros técnicos no pueden comprobarse. Conserva los clientes con histórico.
- Los PDF firmados se suben si marcas la casilla de Ajustes; un error mantiene la sincronización pendiente. No se borran PDF históricos al borrar un albarán.
- La configuración del registro, el consentimiento, las cuentas personales y las carpetas reales compartidas requieren validación en el tenant de destino. Las pruebas de esta entrega utilizan el proveedor simulado, sin autenticar cuentas reales.

### Gestión TQM

Selecciona **Conectada a Gestión TQM** antes de actualizar sus listas. Se conserva el flujo de MSAL, SharePoint y cola de firmados. Los planes y bonos de las fichas y la lista de planes de Ajustes muestran **Viene de Gestión TQM** y son de solo lectura. El editor utiliza `spServicios`, `spBonos` y las reglas de `spMeta`, conservando las excepciones, precios especiales y campos de subida de la versión anterior.

### Demostración sin Microsoft

Pulsa **Ajustes › Probar carpeta compartida (demo)**. Los archivos viven en la tabla IndexedDB `archivosDemo`, separada del simulador de Gestión. Se crean Ana (administradora, AN) y Luis (técnico, LU). Crea con Ana un cliente con plan Estándar de una hora y una salida, y tarifas con sus categorías. **Cambiar de técnico (demo)** permite entrar como Luis, comprobar sus permisos y hacer un albarán de tres horas con salida: una hora y salida incluidas, dos horas facturables. Al volver con Ana y crear otro albarán del mismo mes, las inclusiones ya están consumidas. **Simular choque 412** añade un cliente concurrente y verifica la fusión. La demo existente de Gestión continúa disponible en su apartado Microsoft 365.

### Migración y copias

IndexedDB `albaranes-tqm` pasa a versión 3, con tablas de planes, bonos, técnicos, modo, archivos simulados y borrados. Se conservan las claves numéricas y sus referencias. La migración idempotente añade `uid`, `modificado` y `modificadoPor`; los archivos usan UID y, al descargarlos, remapean las referencias a las claves locales del dispositivo.

La copia JSON sigue con formato `albaranes-tqm` versión 2 y añade las tablas nuevas, incluyendo configuración personal y modo. No exporta el almacenamiento de MSAL ni tokens. Se aceptan copias v1 y v2 anteriores que no tengan estas tablas; se crean vacías y se migran las identidades. Restaurar reemplaza los datos locales, como antes, y la interfaz pide confirmación; exporta tu copia antes. Cierra las demás pestañas al actualizar el esquema o restaurar.

## Dirección publicada

**<https://sat-tqm.github.io/albaranes-tqm/>** (GitHub Pages, repositorio `sat-tqm/albaranes-tqm`).

Solo se publica el programa. Los datos se guardan en cada dispositivo y nunca se suben a GitHub. Microsoft 365 recibe los datos correspondientes al modo de trabajo elegido y los PDF cuando se activa su subida.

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

En Ajustes → Exportar copia JSON se obtiene `albaranes-tqm-copia-AAAA-MM-DD.json` con toda la base, imágenes y firmas incluidas. Copia el archivo fuera del dispositivo. Restaurar valida la estructura y las referencias, pide confirmación y reemplaza todas las tablas en una transacción. La base se actualiza de v1 a v2 añadiendo almacenes; conserva clientes, albaranes, empresa, tarifas y numeración. Se aceptan copias v1 y v2. La copia incluye ajustes Microsoft 365, cachés de SharePoint, cola de subida y simulador, pero excluye tokens y caché MSAL de localStorage. Si falla, la transacción conserva los datos anteriores. Una copia dañada o incompatible se rechaza antes de modificar la base. No se fusionan copias.

Los datos pertenecen al origen (protocolo, dominio y puerto) del navegador. Cambiar de URL, de navegador o de perfil abre otro almacenamiento. Borrar los datos del sitio elimina la información. El navegador puede liberar espacio; solicita almacenamiento persistente desde Ajustes y mantén copias externas. No uses navegación privada para trabajo real. Si falta espacio, se muestra un error: no des por guardado el documento sin el aviso de confirmación.

El JSON incluye datos de clientes y firmas sin cifrar. Custódialo con los controles de acceso habituales de la empresa. La conformidad dibujada es una imagen con fecha del dispositivo, sin certificado criptográfico ni sello de tiempo externo.

La exportación de albaranes a CSV usa `;`, BOM UTF-8 e importes con coma decimal. Protege las celdas que Excel podría interpretar como fórmulas. Para importar clientes utiliza UTF-8 y esta cabecera exacta:

```csv
nombre;cif;direccion;poblacion;telefono;email
Cliente de ejemplo;B00000000;Calle Ejemplo 1;Irún;600000000;cliente@example.com
```

Para importar tarifas (Ajustes → Intercambio con Excel → Importar tarifas desde CSV) usa esta cabecera. El precio va sin IVA y admite coma decimal; si el IVA está vacío se aplica el 21 %. Tienes un ejemplo listo en `plantilla-tarifas.csv`:

```csv
nombre;referencia;precio;iva;unidad;categoria
Mantenimiento informático (h);MANT-H;45,00;21;h;Actuaciones
```

Para que la referencia aparezca en el PDF, activa **Ajustes → Opciones del PDF → Mostrar la referencia del producto**. Solo la llevan las líneas añadidas desde una tarifa que tenga referencia.

Se admiten campos entre comillas, punto y coma y saltos de línea dentro de ellos, y comillas escapadas como `""`. La importación añade registros; repetirla puede duplicarlos. No se permite eliminar clientes vinculados a albaranes.

## PDF y cálculos

Cada página se dibuja en canvas A4 de 1240 × 1754 px. El escritor propio crea un PDF 1.4 con una imagen JPEG `/DCTDecode` por página, tabla xref y offsets en bytes. Texto, líneas extensas, cláusulas y fotos se paginan; se repiten cabecera y pie con número de página. Las fotografías van en páginas adicionales. El contenido es rasterizado: no es texto seleccionable ni un PDF accesible etiquetado. Muchas fotos producen archivos grandes y consumen memoria al generarse.

Cada base de línea y su IVA se redondean a céntimos antes de sumar. Las cantidades admiten dos decimales; las horas que terminan antes del inicio se interpretan como un servicio que acaba al día siguiente. Mostrar importes y Mostrar horas afectan al PDF. Los importes del PDF se muestran para todos los tipos de cobro cuando está activa la opción Mostrar importes. Se muestra el reparto de horas y salida; Bono incluye el saldo tras el servicio.

## Validación manual de aceptación

- Crear cliente → tarifa con precio → albarán con dos líneas e imagen → firmar → abrir PDF y compartir/descargar.
- Editar el firmado, aceptar aviso y guardar: debe quedar pendiente sin firma. Duplicar y verificar que avanza el número.
- Introducir numerosas líneas, párrafos largos y varias fotos: revisar todas las páginas y los totales del PDF.
- Exportar JSON, guardar el archivo fuera del sitio, borrar datos del sitio, recargar e importar: deben volver firmas, fotos y numeración.
- Tras la primera carga, cerrar y reabrir sin red; comprobar que abre la app y permite crear y consultar documentos.
- Probar en anchura 375 px y escritorio. Dibujar con dedo y girar el móvil: debe conservar la firma.
- Revisar consola y comprobar los JS con `node --check` si está disponible. Node solo se usa para comprobar; no se necesita para ejecutar la app.

El APK, el análisis y los recursos de marca originales se han conservado sin modificaciones.

## Microsoft 365: preparación en Microsoft Entra ID

Estos pasos los realiza el administrador en **Microsoft Entra admin center**, dentro del tenant de TQM. No se incluyen identificadores reales en el repositorio y no se modifica la web Gestión TQM.

1. Abre **Identidad → Aplicaciones → Registros de aplicaciones → Nuevo registro**. Nombre sugerido: Albaranes TQM. Selecciona cuentas de este directorio organizativo.
2. En **Autenticación → Agregar una plataforma → Aplicación de página única (SPA)** registra exactamente ambas direcciones:
   - https://sat-tqm.github.io/albaranes-tqm/
   - https://sat-tqm.github.io/albaranes-tqm/index.html
3. Guarda los cambios. No crees un secreto de cliente y no actives el flujo implícito. MSAL utiliza autorización con PKCE. La app calcula redirect URI como origin + pathname, sin hash.
4. En **Permisos de API → Agregar un permiso → Microsoft Graph → Permisos delegados**, añade **Sites.Manage.All** y **Files.ReadWrite**. Concede el consentimiento de administrador para la organización cuando lo requiera Entra. Scopes solicitados: https://graph.microsoft.com/Sites.Manage.All y https://graph.microsoft.com/Files.ReadWrite.
5. En **Información general**, copia el ID de aplicación (clientId) y el ID del directorio (tenantId). Introdúcelos en **Ajustes → Microsoft 365 → Avanzado** de la PWA. Nunca los pegues en archivos JS.
6. Obtén siteId mediante Microsoft Graph, con una herramienta autorizada por el administrador: GET /sites/tqmsistemas.sharepoint.com:/sites/GestionTQM. Consulta después GET /sites/{siteId}/lists y copia los ID de Clientes, Bonos, Albaranes, Servicios y Ajustes. La app necesita los ID, no las URL de las listas. Introduce los cinco ID y siteId en Avanzado y guarda.
7. Concede al usuario acceso al sitio y a sus listas y biblioteca. El consentimiento de API no sustituye los permisos del usuario en SharePoint. Pulsa **Conectar con Microsoft 365**, elige cuenta y luego **Actualizar desde Gestión TQM**. **Cambiar de cuenta** vuelve a abrir la selección de cuenta; **Desconectar** abre el diálogo de salida; elige **Salir y cerrar la sesión de Microsoft** para el logout por redirect.
8. Revisa el nombre del técnico que se escribirá en Tecnico y configura una **serie propia por técnico** en Numeración. Configura email(s) de oficina y asunto en Gestión TQM › Configurar › Técnicos de la app.
9. Solo cuando se quiera habilitar la escritura, activa **Subir mis albaranes firmados a Gestión TQM** (desactivado por defecto). Elige por separado PDF en SharePoint y/o carpeta de OneDrive. Los documentos que ya estaban firmados antes de activar la subida deben editarse y volver a firmarse para entrar en la cola.

Para probar login real en localhost registra también la URI exacta del servidor local como SPA. No hacen falta credenciales ni Entra para probar el modo demostración. Si falla el login, la aplicación sigue permitiendo usar los datos locales y la caché existente.

Referencias oficiales: [inicialización y redirect de MSAL](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/initialization), [subida de archivos](https://learn.microsoft.com/en-us/graph/api/driveitem-put-content), [creación de carpetas](https://learn.microsoft.com/en-us/graph/api/driveitem-post-children).

## Enlace de configuración

En Ajustes pulsa **Copiar enlace de configuración**. Se genera la URL de esta instalación con el fragmento #config= seguido de JSON UTF-8 codificado en base64url. Al abrirlo, la PWA muestra el sitio, los ID de las listas y si es demostración, y pide confirmar antes de guardar. Después limpia el hash y abre Ajustes. No incluye técnico ni carpeta de OneDrive; cada técnico los elige en su dispositivo. La codificación no cifra el contenido. No contiene contraseñas ni tokens.

La configuración solo se guarda en IndexedDB, en ajustesM365. La sesión MSAL permanece en localStorage y nunca entra en las copias JSON. Una copia restaurada requiere iniciar sesión de nuevo si no existe una sesión en ese navegador.

## Demostración sin SharePoint

Abre **Ajustes → Microsoft 365 → Avanzado → Probar con datos de ejemplo**, o abre la aplicación con **#config=eyJkZW1vIjp0cnVlfQ** y confirma. La cabecera indica **MODO DEMOSTRACIÓN**. No se hace login ni se envían datos a Microsoft.

El simulador guarda sus datos en demoGraph, separado de los datos reales: tres clientes, un bono de 12 h para Taller, Sistemas Estándar para Taller (1 h y 1 salida), Sistemas Básico para Comercio (sin inclusiones) y Oficina sin plan. Las columnas de cobro están presentes. Los clientes y albaranes locales anteriores se conservan. Activar otro entorno reemplaza las cachés remotas, y se impide cambiar mientras haya subidas pendientes. Los documentos nuevos identifican el entorno para evitar subir una prueba al sitio real.

Para probar la subida, activa la casilla de subida después de entrar en demo; sigue desactivada por defecto. Opcionalmente activa PDF en SharePoint y elige una carpeta del OneDrive simulado. Crea un trabajo de 3 h para Taller Ejemplo con Mantenimiento informático y Desplazamiento Irún: asigna Contrato, incluye 1 h y la salida, y avisa de 2 h × 35 €. Para probar el aviso del bono, selecciona Bono en «Cargar las horas a» e indica horas suficientes para agotarlo. Firmar crea el elemento simulado; los enlaces example.invalid son ficticios. El simulador conserva los cambios al recargar.

## Horas, clientes y sincronización

**Actualizar desde Gestión TQM** aparece en Clientes y Ajustes. Al arrancar y al volver la conexión se actualiza la caché si han pasado más de 30 minutos. Se conserva la última sincronización completa si una descarga falla; se usan todas las páginas de Graph. Los clientes locales siguen siendo editables; los de SharePoint llevan la marca Gestión TQM y se seleccionan para crear documentos, sin edición de su ficha.

El bono vivo es el más reciente por FechaCompra cuyo Estado no sea Cerrado. Se calcula con la misma regla de ciclos de Gestión TQM: consumido redondeado a dos decimales, terminados = floor(consumido / total + 1e-9), usadas = consumido − terminados × total, libres = total − usadas y n = terminados + 1. Un ciclo exacto abre el bono siguiente; total cero deja cero libres. Los albaranes locales se suman sin duplicar la versión remota de un documento subido o editado.

Las horas propuestas se redondean al cuarto de hora superior a partir de inicio y fin; se pueden editar. Guardar pide confirmación si hay importe facturable o se agota el bono. El saldo mostrado incluye documentos locales guardados aún sin subir o sin firmar. La vista **Horas** ordena por menos horas libres y permite ver el bono en curso.

Los contratos se reconocen por ReglasCobro, HorasIncluidas o SalidasIncluidas, sin exigir columnas opcionales. Sus periodos son meses, trimestres y años naturales de la fecha del albarán. No se crean ni cambian columnas desde esta app. Origen, TipoCobro y EnlacePDF se envían únicamente cuando existen.

Los saldos sin red corresponden a la última sincronización más los trabajos de este dispositivo. Otros técnicos pueden consumir horas a la vez: esta PWA no impone un bloqueo global en SharePoint. Actualiza antes de una intervención y coordina las renovaciones con oficina.

## Cola de subida y PDF

La firma y la entrada en cola se guardan en una misma transacción. Al firmar, arrancar, recuperar la conexión o pulsar **Reintentar**, se procesan los pendientes. Si la subida está desactivada o no hay cuenta, la cola se conserva. Los errores quedan visibles en detalle y Ajustes. Se usa un bloqueo entre pestañas cuando el navegador ofrece Web Locks para impedir que una subida y una edición se pisen.

Orden: PDF a la biblioteca predeterminada del sitio, PDF a OneDrive si se eligió carpeta, y elemento Albaranes. Se crean las carpetas necesarias. SharePoint utiliza carpeta configurada/año/nombrePDF; OneDrive utiliza carpeta elegida/año/nombrePDF. Los reintentos reemplazan el mismo archivo. Las URL se conservan antes de escribir la lista.

Antes de crear se busca Title por número. Un documento identificado como de esta app se recupera para actualizarlo; una colisión con otro origen o sin la marca Albaranes TQM en notas se rechaza. Si aparece ese error, usa una serie propia y duplica el documento para obtener un número nuevo. Editar y volver a firmar conserva spAlbaranId y actualiza el mismo elemento mediante PATCH. Borrar localmente un documento ya subido **no lo borra en Gestión TQM**.

**Advertencia del saldo de Support:** Gestión TQM suma Importe como deuda con el técnico externo. La app **nunca escribe Importe ni Desplazamiento** en la lista Albaranes. Envía Title, Fecha, ClienteLookupId, Tecnico, Horas, Notas y BonoLookupId solo para Bono; al cambiar un documento existente a otro tipo limpia el vínculo anterior. ServicioLookupId, TipoCobro, Origen y EnlacePDF dependen de las columnas detectadas. Los precios del PDF no se transfieren al saldo de Support.

La subida directa de archivos de Graph admite hasta 250 MB por archivo. Mantén pocas fotos por albarán y guarda copias externas. La app no modifica Gestión TQM ni configura permisos del sitio.

## OneDrive y copia de seguridad

En Ajustes, OneDrive muestra la cuenta conectada y permite navegar por carpetas, retroceder, crear una carpeta y pulsar **Usar esta carpeta**, incluida la raíz. **No guardar en OneDrive** quita el destino. **Guardar copia en OneDrive** sube el mismo JSON completo que la exportación local. No incluye tokens; sí datos de clientes y firmas sin cifrar. Elegir otra cuenta cambia también la cuenta con la que se accede a SharePoint: debe tener permisos sobre GestionTQM.

## Enviar a la oficina

Configura un email válido y el asunto (por defecto Albarán {numero} · {cliente}). En detalle las acciones aparecen en este orden: Firmar si procede, Enviar a la oficina, Ver PDF, Compartir, Llamar, Cómo llegar, Editar, Duplicar y Eliminar separado en rojo.

Con Web Share de archivos se prepara el PDF, se intenta copiar el email y se abre el selector del móvil. El cuerpo contiene Para, cliente, fecha, horas, tipo, total si está activado y enlace al PDF cuando exista. El usuario elige la app de correo y pega el destinatario si hace falta. Sin soporte para compartir archivos se descarga el PDF y se abre mailto con destinatario, asunto y cuerpo; el usuario lo adjunta manualmente.

**Enviado** registra que se entregó el contenido al selector o se abrió el correo. No acredita que el usuario haya pulsado Enviar ni que el servidor haya entregado el mensaje. Cancelar Web Share no marca el documento como enviado.

## Evidencias de la versión 1.2.0

Consulta tmp/pruebas-v12/INFORME.md, resultados.json, complementarias.json, offline-edicion.json y las ocho capturas 360/412 de inicio, editor, firma y detalle. Las pruebas usan Chrome aislado con perfil temporal fuera del proyecto, un servidor local y datos ficticios. La migración se comprueba creando antes una base v1 real. MSAL y las operaciones Graph se comprueban además con respuestas simuladas.

Queda por probar con vuestra cuenta real: consentimiento de Entra, políticas de acceso, esquemas y permisos efectivos del sitio, biblioteca y OneDrive, y login/compartir/correo en la APK TWA y móviles físicos. No se ha compilado ni publicado la APK, ni se ha hecho commit o push.


## Cobro automático y categorías (1.3.0)

Tarifas agrupa los precios por categorías guardadas en empresa.categoriasTarifa. Actuaciones y Desplazamientos son permanentes; pueden renombrarse y cambiar su uso. «Gestionar categorías» permite crear, ordenar (número menor primero), renombrar y borrar categorías sin tarifas, incluidas las inactivas. El uso determina si aparecen como actuación, salida u otros materiales. La migración de tarifas existentes es automática e idempotente: nombres con «desplaz» van a Desplazamientos, el resto a Actuaciones. No cambia la versión de IndexedDB. Las copias antiguas se migran también al restaurarlas.

La importación CSV admite `nombre;referencia;precio;iva;unidad` y una sexta columna opcional `categoria`, por nombre (comparación sin acentos ni mayúsculas). Sin categoría se usa Actuaciones, también para nombres de desplazamiento importados. Una categoría desconocida debe crearse antes; se rechaza la importación completa sin añadir filas. Consulta plantilla-tarifas.csv.

Gestión TQM aporta el ajuste Title=ReglasCobro, JSON version=1 con planes indexados por id de Productos. Se lee ValorLargo si contiene texto, si no Valor. Si no existe o es inválido, spMeta.reglasCobro queda null. Los servicios activos con Mantenimiento=No/false se excluyen. Se emparejan por TipoServicioLookupId y Modalidad, ignorando acentos, mayúsculas y espacios sobrantes. HorasIncluidas y SalidasIncluidas explícitos (incluido cero) prevalecen sobre el plan. PeriodoHoras prevalece sobre el periodo del plan; por defecto Mensual. Un plan, horas positivas o salidas positivas bastan para reconocer contrato, aunque falten columnas opcionales.

Se usan periodos naturales mensuales, trimestrales o anuales correspondientes a la fecha del albarán (la fecha actual en nuevos albaranes). Se suman todas las Horas y se cuentan las Salida verdaderas del mismo ServicioLookupId. Los pendientes locales sustituyen a su remoto cuando ya tienen id de Gestión; al editar se excluye el propio albarán. Entre dispositivos desconectados no se reserva saldo: sincroniza antes de trabajar; dos técnicos sin conexión pueden consumir simultáneamente la misma inclusión.

El editor decide: Sin cargo al marcar garantía/cortesía; en otro caso contrato primero, después bono no cerrado y finalmente Facturable. Solo ofrece contrato/bono si ambos existen y el bono tiene horas; con varios contratos permite elegir uno. Los contratos reparten horas libres incluidas y excedentes facturables; cada desplazamiento cuenta una salida, incluida hasta agotar las del periodo. Los precios especiales del plan (incluido cero) prevalecen sobre la tarifa; null usa la tarifa. El bono cubre mano de obra, mantiene el aviso de renovación y factura la salida con el primer plan bono o la tarifa. Una actuación con unidad distinta de h se cobra como una unidad a su tarifa, salvo bono/cortesía; sus horas siguen consumiendo contrato/bono. Remoto no cuenta salida.

Las líneas automáticas no se editan: se cambian desde Cobro y se recalculan sin modificar las líneas manuales. Estas se añaden desde tarifas o Línea libre. «No cobrar» pone todas las líneas a cero, incluidos materiales; conserva su precio manual previo en precioSinCargo para poder recuperarlo al desmarcar o editar. El aviso en Cobro y antes de Guardar incluye el total de todas las líneas sin IVA y requiere confirmación si es positivo. Las líneas antiguas manuales se conservan al editar; revisa las antiguas líneas de mano de obra para evitar repetirlas junto a la actuación automática.

Se guardan el tipo, contrato/bono, actuación, desplazamiento, reparto e importeFacturable sin IVA. Detalle y PDF muestran el reparto y las líneas. El PDF muestra precios también con contrato o bono cuando la opción Mostrar importes está activada. Los albaranes antiguos se siguen mostrando, firmando y subiendo sin requerir los campos nuevos; al editarlos se recalculan.

La subida utiliza una lista explícita. Actuacion, Salida, HorasFacturables, SalidaFacturable e ImporteFacturable solo se envían si existen las columnas. Nunca se escriben Importe, Desplazamiento ni Facturado. Las notas conservan el prefijo reconocido por Gestión y terminan en PDF: url. Los vínculos de contrato y bono son excluyentes.

La demo incorpora Sistemas Estándar (1 h y 1 salida, 35 €/h y 10 €/salida), Sistemas Básico (0 incluidos, 40 €/h y 12 €/salida) y Bono de horas (10 €/salida). Taller tiene Estándar y bono; Comercio tiene Básico; Oficina usa tarifas. Un simulador previo sin ReglasCobro se completa conservando documentos, compras y datos; sus dos contratos iniciales antiguos se marcan sin mantenimiento para no interferir en estos ejemplos. La demo no altera precios del catálogo existente: ajusta las tarifas o importa la plantilla para probar precios normales.

## Perfiles y permisos

El administrador los asigna en Gestión TQM › Configurar › Técnicos de la app. Llegan al móvil al sincronizar. Responsable permite todo; Técnico permite Horas e Importes por defecto. Se pueden personalizar las casillas. Los técnicos antiguos sin perfil conservan todos los permisos.

- Horas: consultar la sección de control de horas.
- Tarifas: consultar y cambiar las tarifas.
- Clientes: crear, editar y borrar clientes y sus planes; sin permiso se pueden consultar y elegir en albaranes.
- Importes: mostrar euros en pantallas y PDF; sin permiso el PDF conserva conceptos y horas, sin precios ni totales. No altera cálculos ni datos guardados.
- Ajustes: configurar modo, planes, empresa, PDF, Microsoft 365 avanzado y Excel. Sin permiso quedan numeración y firma propia, cola, copia, acerca de, cuenta y conexión/actualización de Microsoft 365.
- Editar firmados: reabrir o editar un albarán firmado. Sin permiso se puede consultar, compartir, descargar el PDF y duplicar para crear otro.

Los perfiles son una ordenación de la app, no una barrera de seguridad. Lo que protege los datos son los permisos de SharePoint.

Comprobación local sin red: `node --test pruebas/perfiles.test.cjs tmp/pruebas/cuentas.test.cjs` (política, rutas, firmados, compatibilidad y PDF simulado). Las pruebas quedan fuera de publicación, conforme a `.gitignore`.


## Novedades 1.7.0: alta, correo y salida

Se conserva la conexión automática con Gestión tras entrar de la 1.6.1 pendiente de publicación.

En **Gestión TQM › Configurar › Técnicos de la app**, el administrador dispone de **QR móvil** por técnico. El móvil escanea el QR, acepta conectar con GestionTQM y pulsa **Entrar con Microsoft** con la cuenta indicada. El QR contiene la conexión común al sitio y las cinco listas, sin contraseñas ni tokens; el email mostrado sirve para indicar qué cuenta debe entrar. En modo prueba se muestra el aviso correspondiente. **Copiar enlace** permite distribuir el mismo enlace sin escanear.

En esa misma pantalla, **Envío de partes por email** guarda uno o varios emails de oficina separados por comas, el asunto y **Ofrecer enviar copia al cliente** (activado inicialmente). El asunto admite `{numero}` y `{cliente}`. La app recibe estos ajustes al sincronizar; en modo Gestión tienen prioridad sobre los valores del móvil. Si la oficina o el asunto están vacíos en Gestión, se conserva el valor local como alternativa. Los dos campos de Datos de la empresa aparecen deshabilitados y remiten a Gestión. Sin conexión se usa la última configuración sincronizada.

Al pulsar **Enviar a la oficina**, si está habilitada la copia se abre un diálogo con **Enviar copia al cliente**, marcada cuando hay email, y el email editable. Continuar valida la dirección; Cancelar no prepara el envío. El correo coloca las oficinas en Para y el cliente en CC. Sin oficina puede enviarse solo al cliente. Si se comparte el PDF con el menú del móvil, se copian todas las direcciones separadas por comas y aparece **«Direcciones copiadas: pégalas en Para»**; si el portapapeles no está disponible, se muestran para copiarlas. El usuario elige la aplicación, revisa y envía el mensaje. El cuerpo sigue ocultando el total cuando no existe permiso de Importes.

La cabecera tiene **Salir** (solo icono en móviles estrechos). **Ajustes › Tu cuenta › Cerrar sesión** abre el mismo diálogo. Se avisa del número de albaranes pendientes de subir:

- **Salir** vuelve a la entrada y mantiene la cuenta de Microsoft recordada.
- **Salir y cerrar la sesión de Microsoft** cierra también la sesión de esa cuenta mediante Microsoft y vuelve a la entrada; la siguiente entrada solicita credenciales con `prompt: login`. En demostración o sin MSAL se realiza solo la salida local.
- **Cancelar** mantiene la sesión abierta.

Los datos de cada cuenta y su cola se conservan en este móvil; para subirlos hay que volver a entrar con esa misma cuenta. La solicitud de contraseña y MFA en Microsoft depende también de las políticas de la organización y de la sesión del dispositivo; la app no configura esas políticas.

Gestión incluye **Contraseña** por técnico y las guías **Contraseña olvidada** y **Verificación en dos pasos (MFA)**. Solo abren los portales oficiales y explican los pasos: no cambian cuentas ni contraseñas, no añaden permisos Graph ni guardan contraseñas.

**Compartir el enlace (Gestión).** La ventana QR móvil tiene **Compartir…**, que abre el menú del dispositivo (`navigator.share`: WhatsApp, Telegram, correo…). Si el navegador no lo tiene, aparecen **Enviar por WhatsApp** (`wa.me` sin número) y **Enviar por email** (`mailto` al técnico; si supera 1900 caracteres se copia el texto). El mensaje incluye el enlace y los pasos de instalación.

**Icono en la pantalla de inicio.** `js/instalar.js` guarda `beforeinstallprompt` y, al abrir Albaranes con cuenta, muestra un aviso cerrable: **Instalar** en Android/Chrome/Edge, pasos de Compartir › Añadir a pantalla de inicio en iPhone/iPad, nada en el resto o si ya está instalada. Si se cierra, no vuelve hasta pasados 30 días. Ajustes › Acerca de › **Añadir a la pantalla de inicio** lo muestra a demanda.

**Pegar enlace de configuración.** La entrada tiene este botón (destacado cuando no hay conexión Microsoft, el caso del icono en iPhone, que no comparte datos con Safari). Acepta la URL completa, `#config=…`, solo el código o el mensaje entero de WhatsApp; `leerEnlaceConfig` (m365.js) reutiliza el mismo descifrado y `validarConfig` que el enlace normal.

**Listas en filas.** Clientes: una fila por cliente, separadores por letra sin acentos («#» para números), botón 📞 (`tel:`) y ›; buscador y «Actualizar desde Gestión TQM» fijos arriba. Albaranes: una fila por albarán (número, cliente, fecha, técnico, estado, importe si hay permiso, enviado o error de subida), separadores Hoy / Ayer / fecha; buscador y filtros fijos arriba. Sin rejilla, tampoco en escritorio.

Pruebas: `node --test pruebas/*.cjs tmp/pruebas/cuentas.test.cjs`. Los nuevos `js/dialogos.js` y `js/instalar.js` se incluyen en la caché 1.7.0 del service worker. Antes de usar en producción queda la comprobación en un móvil real del menú Compartir, el correo y el cierre Microsoft.

## Novedades 1.8.0: listas de una línea y servicios de color

- **Clientes:** arriba el buscador y, debajo, un botón por servicio (TPV, Balanza, Básico, Estándar, Bono y los demás tipos de Gestión, menos Microsoft 365, Backup y Sophos). Se pueden marcar varios a la vez: salen los clientes que tengan cualquiera de ellos.
- Cada cliente ocupa una línea: nombre grande y sus servicios como etiquetas de color (dos y «+N»). Los colores son los mismos en Gestión TQM.
- **Albaranes y Tarifas:** también en una línea, con el nombre grande; el número, la referencia y el IVA se ven al mantener pulsado.
- Los tipos de servicio se leen de la lista TiposServicio de Gestión al actualizar (`js/servicios.js`). Pruebas: `pruebas/servicios-1.8.test.cjs`.

## Novedades 1.8.1: clientes de Gestión desde el móvil y fotos

- **Clientes:** botón **+ Nuevo** a la derecha del título. Conectada a Gestión TQM, el cliente se crea directamente en la lista Clientes de Gestión (activo, con «Alta desde la app · técnico · fecha» en Notas). Antes de crearlo avisa de clientes parecidos (mismo NIF, mismo teléfono o nombre parecido).
- **Ficha:** al pulsar un cliente se abre su ficha de Gestión con 📞 Llamar, ✉ Email, 📍 Cómo llegar y + Albarán. Quien tenga el permiso «Clientes» en Técnicos de la app puede corregir NIF, teléfono, email, contacto, dirección, localidad y notas. El nombre comercial solo se cambia en Gestión. Desde la app no se borran clientes.
- Solo se envían los campos cambiados, para no pisar lo que la oficina haya cambiado. Sin cobertura, los cambios esperan en el móvil (⏳) y se suben solos; un albarán con un cliente nuevo espera a que el cliente esté en Gestión.
- **Nuevo albarán:** el buscador sale siempre; si no encuentra el cliente ofrece «+ Crear cliente «…»» con el nombre escrito. «+ Nuevo» va a la derecha de «Cliente *» y, al elegir el cliente, salen sus servicios con las etiquetas de color.
- **Fotos:** dos botones: «📷 Hacer foto» abre la cámara y «📎 Elegir archivo» la galería o los archivos.
- Sin conexión a Gestión (app sola o carpeta compartida) la ficha de clientes sigue como antes.
- Base de datos del móvil versión 4 (nuevo almacén `colaClientes`). Pruebas: `pruebas/clientes-1.8.1.test.cjs`.

## Novedades 1.8.33

- Bono compartido entre clientes (Gestión › Excepciones): los dos lo ven, los dos gastan horas de él y el saldo es común.

## Novedades 1.8.32

- Al elegir el cliente se ve si le quedan libres la hora y la salida incluidas del mes (o el saldo del bono o de CCTV).
- Estándar y Bono no se mezclan nunca: si el cliente tiene Estándar, solo cuentan su hora y su salida.
- Control de presencia, y TPV o Balanza sin servicio, son solo licencia: tarifa normal.
- Desplazamiento de cortesía: interruptor junto a «Desplazamiento»; sale el precio normal, descuento del 100 % y 0 €, y no gasta la salida incluida.
- Actuación «Mano de obra»: precio total puesto en el momento, sin horas.
- El correo lleva en el texto el resumen del albarán: trabajo realizado, horas, desplazamiento y material.

## Novedades 1.8.31

- Con «No cobrar», la pantalla y el PDF enseñan el precio normal de cada línea, la base y un «Descuento 100 % (sin cargo)», con total 0 €. A Gestión sigue llegando «Sin cargo» e importe 0.
- La flecha de volver se queda siempre a la vista al desplazarse.

## Novedades 1.8.30

- «Total del albarán» sale siempre a la vista, en su propio recuadro debajo de Material, Fotos, Observaciones y No cobrar.
- «Material y actuaciones» y «Fotos» se abren en una ventana a pantalla completa con Cancelar y Aceptar. Cancelar (o Atrás en el móvil) deja todo como estaba; si hay cambios, pregunta antes. «Observaciones» abre directamente su texto y «No cobrar» es un interruptor.
- «Actuación» ocupa todo el ancho y «Nº de horas» va en la línea de debajo. El detalle sale en cuanto se elige, aunque falten las horas o los kilómetros.
- Corregido: «No cobrar» no se quedaba marcado al tocarlo y el albarán seguía con importe.

## Novedades 1.8.29

- En el albarán, «Actuación» y «Nº de horas» van en la misma línea, y «Desplazamiento» debajo, a todo el ancho.
- El detalle y el precio de la actuación y del desplazamiento salen debajo de su desplegable. En «Material y actuaciones» solo queda lo añadido a mano.
- Los totales se titulan «Total del albarán». Los importes, el PDF y lo que llega a Gestión no cambian.

## Novedades 1.8.28

- La flecha para volver de «Elegir cliente» es igual que la del resto de ventanas.
- En «Añadir al albarán › Material» ya no hay desplegable de tarifa: se escribe la descripción. Si coincide con un material ya guardado, se rellenan su precio e IVA y no se vuelve a guardar en Gestión.

## Novedades 1.8.27

- Elegir cliente en el albarán: al tocar «Cliente» se abre una ventana a pantalla completa con ← · buscador · + arriba, los grupos (Todos · TPV · Balanza · Bono…) y la lista con scroll. Al tocar un cliente se elige y se cierra. ← y el botón Atrás del móvil la cierran sin cambiar el cliente. Desaparecen el buscador suelto y el «+» flotante del editor.

## Novedades 1.8.26

- En el detalle y el PDF del albarán, las líneas de material llevan «Material:» delante.

## Novedades 1.8.25

- Ventana móvil compacta para añadir actuaciones y materiales.
- Nuevas tarifas desde el albarán, con errores dentro de la ventana.
- Actualización automática al dejar de editar y aviso de versión instalada.

## Novedades 1.8.24

- Cliente con bono y horas libres: «Actuación» trae «Bono · quedan X h», elegida por defecto; las horas se descuentan del bono. Con el bono gastado, salen las tarifas con contrato.

## Novedades 1.8.23

- Al reabrir un albarán sin firmar de un cliente con contrato, «Actuación» solo ofrece las tarifas con contrato (la guardada pasa a su equivalente con contrato). Solo los firmados conservan la tarifa con la que se hicieron.

## Novedades 1.8.22

- Cliente con contrato (Bono…) sin tarifas «con contrato»: «Actuación» y «Desplazamiento» ofrecen las normales, con la primera actuación ya elegida, y avisan de revisar las tarifas en Gestión TQM. Nunca un desplegable vacío.

## Novedades 1.8.21

- Ajustes › Microsoft 365: «Nombre de este dispositivo» (se propone el del teléfono y se puede cambiar por un apodo). Viaja en las Notas del albarán subido a Gestión.
- La ficha de los albaranes de otro dispositivo (📱) muestra «Hecho en: …»; los antiguos, «no consta».

## Novedades 1.8.20

- Conectada a Gestión con cuenta: los albaranes guardados son «Borrador» sin número; el número se asigna al firmar, consultando antes Gestión, para que dos móviles con la misma cuenta no repitan números.
- La lista muestra también los albaranes enviados desde otro dispositivo de la misma cuenta (📱, solo lectura, con enlace al PDF).
- Icono ☁ cuando el albarán se ha subido bien a Gestión; ⚠ solo si falta subirlo o hay error.

## Novedades 1.8.19

- Correo directo: ya no sale el error «Unexpected end of JSON input» tras enviar; el albarán queda marcado como Enviado.

## Novedades 1.8.18

- Firma del cliente opcional: firma y nombre van juntos (con firma hay que poner el nombre y con nombre o DNI hay que firmar). Sin ninguno, la app pide confirmación y el albarán y el PDF indican «Sin firma del cliente».

## Novedades 1.8.17

- Ajustes › Microsoft 365: interruptor «Enviar el correo directamente desde Microsoft 365». Apagado, al enviar se elige la aplicación de correo; se guarda en cada dispositivo y el permiso de Microsoft no se toca.

## Novedades 1.8.16

- Ajustes › Microsoft 365: el estado del correo sale en verde («Activado») o en rojo («Sin activar»).

## Novedades 1.8.15

- Ajustes › Microsoft 365 › «Permitir enviar correo»: el botón responde al momento («Abriendo Microsoft…») y muestra el motivo si falla.
- Nuevo enlace «Abrir aprobación» / «Copiar enlace» para que la cuenta de administrador global apruebe Mail.Send para todos los técnicos.

## Novedades 1.8.14

- **CCTV en «Actuación».** En clientes con servicio de Videovigilancia, el desplegable «Actuación» trae, además de las tarifas normales, **«CCTV · usados X de 10»**. Por defecto sale la tarifa normal y la caja dice **«Nº de horas»**. Al elegir CCTV la caja pasa a **«Nº de servicios»** (1 por defecto, enteros): cada servicio descuenta uno de los 10 del año de contrato y los que pasen se cobran a precio de contrato, con aviso de renovar. Los demás clientes solo funcionan por horas.
- Un servicio CCTV sin regla guardada en Gestión cuenta como 10 servicios al año, en la app y en Gestión, y cada albarán CCTV cuenta su Nº de servicios.
- **Guardar o Firmar y enviar.** «Guardar» deja el albarán pendiente para seguir con él más tarde; «Firmar y enviar» lleva a la firma y, al confirmarla, abre directamente el envío. Un albarán pendiente ya no muestra «Enviar a la oficina».
- **Etiquetas en la lista:** Pendiente · Firmado sin enviar · Envío pendiente · Enviado.
- **Correo directo con Microsoft 365.** Con el permiso activado (Ajustes › Microsoft 365 › «Permitir enviar correo», una vez), el albarán se envía desde tu cuenta con la oficina en Para, el cliente en CC y el PDF adjunto, y queda en tus Enviados, sin abrir otras aplicaciones. Antes de enviar sale una ventanita para revisar las direcciones. Sin cobertura queda como «Envío pendiente» y sale solo al volver la conexión. Sin el permiso, todo funciona como antes.

## Novedades 1.8.12

- **Clientes con CCTV: ¿horas o actuación?** En el albarán de un cliente con contrato por actuaciones (Videovigilancia), arriba del cobro sale «¿Qué trabajo es?» y hay que elegir. **Horas: trabajo normal** se cobra como cualquier trabajo, con sus otros contratos, su bono o facturable a precio de contrato, y no gasta actuaciones. **Actuación de CCTV** gasta una de las 10 del año. La opción enseña cuántas lleva usadas.
- **Tarifas: abrir la ficha.** Al tocar una tarifa se abre su detalle. Una cuenta con perfil **Responsable** y permiso de Tarifas puede cambiarla o crear una nueva desde el móvil: se guarda en Gestión TQM (lo último que haya allí, sin pisar otros cambios) y llega a todos los móviles. Los técnicos la ven en solo lectura. Hace falta conexión.

## Novedades 1.8.11

- **Nuevo cliente con «+» flotante.** Con el panel de clientes abierto en Nuevo albarán aparece un «+» flotante, que sigue visible aunque te desplaces, para dar de alta un cliente. Al cerrar el panel o elegir un cliente desaparece.

## Novedades 1.8.10

- **Elegir cliente en Nuevo albarán.** Al tocar «Cliente» se abre un panel con los botones **Todos · TPV · Balanza · Bono…**, la fila **«+ Nuevo cliente»** y la lista del grupo elegido. El buscador de arriba sigue sacando los resultados al escribir.
- La sección «Material y otras líneas» pasa a llamarse **«Material y actuaciones»**, y el resumen del cobro también.

## Novedades 1.8.9

- **Control de horas, solo lo que hay que vigilar.** Salen solo los clientes con **bono de horas** o con un servicio que **incluye horas** (Estándar). Básico, TPV, Balanza o Videovigilancia sin horas ya no salen. Arriba hay tres botones: **Todos · Bono · Estándar**, con el número de clientes de cada uno, y cada caja enseña lo del botón elegido.
- **Nuevo albarán: buscar cliente de verdad.** Al escribir salen debajo los clientes que coinciden (nombre y sus servicios) y se elige tocando uno. Hay botones **Todos · TPV · Balanza · Bono…** para ver solo un grupo. El desplegable enseña solo el nombre y sus servicios, sin CIF. «+ Crear cliente» solo sale si lo escrito no coincide con ningún cliente.
- **Gestión › Albaranes de la app:** el tipo de cada plan puede ser **Plan con horas**, **Por actuaciones** (Videovigilancia: 10 al año de contrato, sin horas ni periodo) o **Bono de horas**.

## Novedades 1.8.8

- **Tarifas con menos scroll.** Conectada a Gestión, el aviso grande de arriba pasa a una sola línea bajo el título («Precios sin IVA · se cambian en Gestión TQM»). La explicación completa va al pie, en letra pequeña, así las categorías empiezan más arriba.

## Novedades 1.8.7

- **Tarifas desde Gestión TQM.** Las tarifas y sus categorías se crean y cambian solo en Gestión TQM › Configurar › **Tarifas** (administrador). Esta pestaña está a la derecha de «Servicios y licencias». Al sincronizar, el móvil recibe las mismas categorías y tarifas. Conectada a Gestión, la pantalla Tarifas del móvil es de solo lectura. Si Gestión todavía no tiene tarifas, el móvil sigue con las suyas y muestra el botón **«Enviar mis tarifas a Gestión»**: sube una sola vez todas las categorías y tarifas del móvil. Si Gestión ya tiene tarifas, no deja enviarlas.
- **Videovigilancia: actuaciones por año de contrato.** En Configurar › Albaranes de la app, la columna «Actuaciones al año» (por ejemplo, 10 para CCTV y CCTV + SIM) se cuenta desde la fecha de inicio del servicio y no se acumula. Cada albarán, en remoto o con visita, gasta 1 y no cobra mano de obra. La visita cobra la salida a precio de contrato. Gastadas las 10, se cobra a precio de contrato y la app avisa de que hay que pedir al cliente que renueve. Control de horas muestra «X act. libres».

## Novedades 1.8.6

- **Tarifas con contrato en categorías propias:** «Actuaciones con contrato» y «Desplazamientos con contrato», junto a las normales. Cada tarifa tiene un solo precio. Al actualizar, cada tarifa que tenía «precio con contrato» se parte sola en dos (una en cada categoría); los albaranes ya hechos no cambian.
- **Sin cruces en el albarán:** con un cliente con servicio contratado solo se pueden elegir tarifas de las categorías con contrato; sin contrato, solo las normales. Al cambiar de cliente, la actuación, el desplazamiento y las líneas pasan a la tarifa del mismo nombre (o de la misma zona) del otro grupo; si no existe, avisa. El precio de esas líneas no se cambia a mano.
- **Tarifas en dos líneas:** el concepto arriba y el precio debajo, en verde las de contrato y en azul las normales. En Gestionar categorías, la casilla «Precios para clientes con contrato».
- **Cargar precios de la web** rellena las dos categorías de cada tipo.

## Novedades 1.8.5

- **Desplazamientos de la web cargados solos:** al abrir la app, una sola vez por dispositivo, se añaden a «Desplazamientos» los de Bidasoa, Donostialdea, Goierri, Eibar y otras zonas (por km), con su precio con contrato. No cambia los que ya existan con el mismo nombre ni vuelve a crear los que se borren.
- **Aviso de versión nueva con la app abierta:** además de al abrirla, la app busca actualizaciones al volver a ella, al recuperar la conexión y cada 5 minutos. Si hay una, sale el aviso «Hay una versión nueva de la app» con el botón «Actualizar».

## Novedades 1.8.4

- **Clientes en dos líneas:** el nombre arriba, con su tamaño de siempre, y debajo, más pequeñas, las etiquetas de los servicios.
- **Control de horas compacto:** cajas pequeñas de dos en dos (cuatro por fila en el ordenador) con el nombre, las horas libres en grande (verde, ámbar o rojo), la barra y «usadas X de Y h». El detalle, al tocar la caja.
- **Estándar con 1 h y 1 salida al mes (sin cambios de cálculo, ahora con pruebas):** lo incluido se descuenta por orden en el mes; lo que pasa de la hora o de la salida se factura al precio con contrato.

## Novedades 1.8.3

- Tarifas con contrato: cada tarifa puede tener «Precio con contrato». Si el cliente tiene cualquier servicio contratado (TPV, Balanza, Básico, Estándar o Bono), el albarán usa ese precio en lo que no esté incluido y lo indica («Tarifa con contrato»). Las reglas de cobro de Gestión siguen mandando cuando fijan precio.
- Botón «Cargar precios de la web» en Tarifas: Asistencia técnica 52 € / 42 € con contrato y desplazamientos Bidasoa 25/20, Donostialdea 50/40, Goierri 70/60, Eibar 70/60 y otras zonas 0,60/0,45 €/km.
- Zona del cliente (Bidasoa, Donostialdea, Goierri, Eibar, Otras zonas) en la ficha de la app y de Gestión; al elegir el cliente, el albarán pone solo el desplazamiento de su zona.
- Desplazamiento por km: con unidad «km» se piden los kilómetros y se cobra precio del km × km.
- Categoría «Materiales» en Tarifas, la misma lista que la fila Material de Nuevo albarán; el material se cobra siempre a su precio, sin descuento.
- Botón 💬 WhatsApp en la ficha del cliente.
- Albaranes: fuera el botón «Crear albarán» repetido del centro (queda «+» y, en el ordenador, «Nuevo albarán»).
- Icono nuevo: blanco con cantos redondeados y «TQM app».

## Novedades 1.8.2

- **Fotos:** en el ordenador, «📷 Hacer foto» abre la cámara web en una ventana propia (`js/camara.js`); en el móvil sigue abriendo la cámara del sistema.
- **Material:** dos filas, «Actuación» y «Material», cada una con su desplegable y su botón «+ Añadir». Material lista las tarifas de categorías de uso «otros»; si no hay, añade una línea libre «Material».
- **Nuevo albarán:** se quita «+ Nuevo» junto a «Cliente *»; el cliente se crea con «+ Crear cliente …» al buscar uno que no existe.
