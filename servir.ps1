#requires -Version 5.1
<#
.SYNOPSIS
Sirve Albaranes TQM en http://localhost:8080/ para pruebas locales.
.DESCRIPTION
Servidor local de archivos con System.Net.HttpListener. Solo expone los recursos
de la PWA; no expone copias, APK, documentación ni archivos ocultos.
.PARAMETER Puerto
Puerto local de escucha. Por defecto 8080.
.EXAMPLE
powershell -ExecutionPolicy Bypass -File .\servir.ps1
.NOTES
No cambia la directiva de ejecución ni instala componentes. Detener con Ctrl+C.
No es un servidor de producción. No requiere elevación si la URL está permitida.
#>
[CmdletBinding()]
param([ValidateRange(1024,65535)][int]$Puerto = 8080)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$raizApp = [IO.Path]::GetFullPath($PSScriptRoot)
$prefijoRaiz = $raizApp.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$mime = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.webmanifest'='application/manifest+json; charset=utf-8'; '.png'='image/png'; '.svg'='image/svg+xml' }
$escucha = $null
try {
    $escucha = New-Object System.Net.HttpListener
    $escucha.Prefixes.Add("http://localhost:$Puerto/")
    $escucha.Start()
    Write-Information "Albaranes TQM disponible en http://localhost:$Puerto/ (Ctrl+C para detener)." -InformationAction Continue
    while ($escucha.IsListening) {
        # La espera con tiempo limitado permite que PowerShell atienda Ctrl+C.
        $pendiente = $escucha.GetContextAsync()
        while (-not $pendiente.Wait(200)) { }
        $contexto = $pendiente.GetAwaiter().GetResult()
        try {
            $respuesta = $contexto.Response
            if ($contexto.Request.HttpMethod -notin @('GET','HEAD')) { $respuesta.StatusCode=405; continue }
            $rutaRelativa = [Uri]::UnescapeDataString($contexto.Request.Url.AbsolutePath).TrimStart('/')
            if ([string]::IsNullOrWhiteSpace($rutaRelativa)) { $rutaRelativa='index.html' }
            $permitido = $rutaRelativa -match '^(index\.html|MANUAL\.html|manifest\.webmanifest|sw\.js|css/app\.css|js/[a-zA-Z0-9/_-]+(\.min)?\.js|assets/img/(logo-tqm\.(png|svg)|icono-(192|512)\.png))$'
            $rutaCompleta = [IO.Path]::GetFullPath([IO.Path]::Combine($raizApp,$rutaRelativa.Replace('/',[IO.Path]::DirectorySeparatorChar)))
            if (-not $permitido -or -not $rutaCompleta.StartsWith($prefijoRaiz,[StringComparison]::OrdinalIgnoreCase)) { $respuesta.StatusCode=403; continue }
            if (-not [IO.File]::Exists($rutaCompleta)) { $respuesta.StatusCode=404; continue }
            $extension = [IO.Path]::GetExtension($rutaCompleta).ToLowerInvariant()
            $respuesta.ContentType = $mime[$extension]
            $respuesta.Headers['Cache-Control']='no-cache'
            $respuesta.Headers['X-Content-Type-Options']='nosniff'
            $respuesta.Headers['Referrer-Policy']='no-referrer'
            $datosArchivo = [IO.File]::ReadAllBytes($rutaCompleta)
            $respuesta.ContentLength64 = $datosArchivo.Length
            if ($contexto.Request.HttpMethod -eq 'GET') { $respuesta.OutputStream.Write($datosArchivo,0,$datosArchivo.Length) }
        } catch {
            Write-Warning "No se pudo atender la petición: $($_.Exception.Message)"
            try { $contexto.Response.StatusCode=500 } catch { Write-Verbose $_.Exception.Message }
        } finally { $contexto.Response.Close() }
    }
} catch {
    # 183 / 32: el puerto ya lo usa otro servidor (por ejemplo, otra ventana con servir.ps1 abierta).
    $interna = $_.Exception
    while ($null -ne $interna.InnerException) { $interna = $interna.InnerException }
    if ($interna -is [System.Net.HttpListenerException] -and $interna.ErrorCode -in @(183, 32)) {
        Write-Warning "El puerto $Puerto ya está en uso. Si tienes otra ventana con servir.ps1 abierta, la app ya está en http://localhost:$Puerto/. Si no, prueba con otro puerto: .\servir.ps1 -Puerto 8081"
        exit 1
    }
    throw "No se pudo iniciar o mantener el servidor local: $($_.Exception.Message). Comprueba que el puerto $Puerto no esté ocupado y que tu cuenta tenga permiso para escuchar en localhost."
} finally {
    if ($null -ne $escucha) {
        if ($escucha.IsListening) { $escucha.Stop() }
        $escucha.Close()
    }
}
