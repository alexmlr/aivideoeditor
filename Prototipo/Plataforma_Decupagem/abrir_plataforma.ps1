# Abre o protótipo da plataforma de decupagem no navegador e faz o papel do "servidor" no teste local:
#  - serve a pasta prototipo em http://127.0.0.1:8765/
#  - POST /exportar recebe o plano e os gráficos montados na página, grava os JSON ao lado do vídeo
#    e roda o gerador do CT (Videos_CT/scripts/gerar_video_ct.ps1), que cria o XML para o Premiere.
# Uso: clique com o botão direito > Executar com o PowerShell (ou: powershell -ExecutionPolicy Bypass -File abrir_plataforma.ps1)
# Para encerrar, feche esta janela.
param([switch]$SemNavegador)
$ErrorActionPreference = 'Stop'
$raiz = Join-Path $PSScriptRoot 'prototipo'
$gerador = Join-Path (Split-Path $PSScriptRoot) 'Videos_CT\scripts\gerar_video_ct.ps1'
$porta = 8765
$tipos = @{ '.html'='text/html; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.css'='text/css'; '.jpg'='image/jpeg'; '.png'='image/png'; '.mp3'='audio/mpeg'; '.mp4'='video/mp4'; '.json'='application/json' }

$l = New-Object System.Net.HttpListener
$l.Prefixes.Add("http://127.0.0.1:$porta/")
try { $l.Start() } catch {
    # a porta já está em uso: provavelmente a plataforma já está aberta em outra janela -> só abre o navegador
    $jaAberta = $false
    try { $r = Invoke-WebRequest "http://127.0.0.1:$porta/" -UseBasicParsing -TimeoutSec 3; $jaAberta = ($r.StatusCode -eq 200) } catch {}
    if ($jaAberta) { Write-Host "A plataforma já estava aberta. Abrindo o navegador..."; if (-not $SemNavegador) { Start-Process "http://127.0.0.1:$porta/" }; exit 2 }
    Write-Host "Não deu para abrir a porta $porta : $($_.Exception.Message)"
    exit 1
}
Write-Host "Plataforma aberta em http://127.0.0.1:$porta/  (feche esta janela para encerrar)"
if (-not $SemNavegador) { Start-Process "http://127.0.0.1:$porta/" }

function Responder($ctx, [int]$status, [string]$tipo, [byte[]]$bytes) {
    $ctx.Response.StatusCode = $status
    $ctx.Response.ContentType = $tipo
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
}
function ResponderJson($ctx, [int]$status, $obj) {
    Responder $ctx $status 'application/json; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes(($obj | ConvertTo-Json -Depth 6)))
}

# Impressão digital do conteúdo, igual à da página (assinaturaArquivo no index.html): SHA-256 de 3 trechos de 64 KB
# a 25%, 50% e 75% do arquivo, 16 primeiros dígitos hex. Nome + tamanho não bastam: câmeras Sony gravam arquivos de mesmo
# nome e mesmo tamanho em projetos diferentes (video_06 do PPP_GR2 e do PP_GR4, 02/12).
function Assinatura-Arquivo([string]$caminho) {
    $fs = [IO.File]::OpenRead($caminho)
    try {
        [int64]$n = $fs.Length; [int64]$L = [math]::Min([int64]65536, $n); $ms = New-Object IO.MemoryStream
        foreach ($p in 0.25, 0.5, 0.75) {
            [int64]$o = [math]::Min([int64][math]::Floor([double]$n * $p), [math]::Max([int64]0, $n - $L))
            $fs.Position = $o; $b = New-Object byte[] $L; $lidos = 0
            while ($lidos -lt $L) { $r = $fs.Read($b, $lidos, $L - $lidos); if ($r -le 0) { break }; $lidos += $r }
            $ms.Write($b, 0, $lidos)
        }
        $h = [Security.Cryptography.SHA256]::Create().ComputeHash($ms.ToArray())
        return (($h[0..7] | ForEach-Object { $_.ToString('x2') }) -join '')
    } finally { $fs.Dispose() }
}
# confere se o arquivo achado (nome + tamanho já batendo) é mesmo o enviado, quando a página mandou a impressão digital
function Confere-Assinatura($m, [string]$caminho) {
    if (-not $m.assinatura) { return $true }
    try { return (Assinatura-Arquivo $caminho) -eq $m.assinatura } catch { return $false }
}
function Chave-Midia($m) { "$($m.nome)|$($m.tamanho)|$($m.assinatura)" }
# Procura arquivos pelo nome e tamanho (bytes) na pasta do usuário e nos outros discos, com limite de tempo.
# Devolve um hashtable "nome|tamanho|assinatura" -> caminho completo.
function Localizar-Midias($lista, [int]$limiteSeg = 25) {
    $res = @{}; $quero = @{}; $chaves = @{}
    foreach ($m in $lista) { if ($m.nome) { $quero["$($m.nome)".ToLower()] = $true; $chaves[(Chave-Midia $m)] = $true } }
    if (-not $quero.Count) { return $res }
    # o mesmo arquivo pode vir repetido (ex.: "camera" e "cameras[0]"): conta cada nome+tamanho uma vez só,
    # senão a busca nunca "acha todos" e vai até o limite de tempo
    $total = $chaves.Count
    $pular = @('appdata', 'node_modules', '$recycle.bin', 'windows', 'program files', 'program files (x86)', 'programdata', 'system volume information', '.git')
    $raizes = New-Object System.Collections.Generic.Queue[string]
    $raizes.Enqueue($env:USERPROFILE)
    foreach ($d in [IO.DriveInfo]::GetDrives()) { if ($d.DriveType -in 'Fixed', 'Removable' -and $d.IsReady -and $d.Name -ne "$($env:SystemDrive)\") { $raizes.Enqueue($d.Name) } }
    $relogio = [Diagnostics.Stopwatch]::StartNew()
    # primeiro olha as pastas onde já achou vídeos antes (lista guardada em %APPDATA%), que é o caso comum
    $arqPastas = Join-Path $env:APPDATA 'PlataformaDecupagem\pastas_recentes.txt'
    $recentes = @(); if (Test-Path -LiteralPath $arqPastas) { $recentes = @(Get-Content -LiteralPath $arqPastas -Encoding UTF8 | Where-Object { $_ }) }
    foreach ($p in $recentes) {
        foreach ($m in $lista) {
            $f = Join-Path $p $m.nome
            $k = Chave-Midia $m
            if (-not $res.ContainsKey($k) -and (Test-Path -LiteralPath $f -PathType Leaf) -and (Get-Item -LiteralPath $f).Length -eq [int64]$m.tamanho -and (Confere-Assinatura $m $f)) { $res[$k] = $f }
        }
    }
    while ($raizes.Count -and $relogio.Elapsed.TotalSeconds -lt $limiteSeg -and $res.Count -lt $total) {
        $dir = $raizes.Dequeue()
        try {
            foreach ($f in [IO.Directory]::EnumerateFiles($dir)) {
                $n = [IO.Path]::GetFileName($f)
                if ($quero.ContainsKey($n.ToLower())) {
                    $tam = (New-Object IO.FileInfo $f).Length
                    foreach ($m in $lista) { $k = Chave-Midia $m; if (-not $res.ContainsKey($k) -and $m.nome -ieq $n -and [int64]$m.tamanho -eq $tam -and (Confere-Assinatura $m $f)) { $res[$k] = $f } }
                }
            }
            foreach ($s in [IO.Directory]::EnumerateDirectories($dir)) {
                $nome = [IO.Path]::GetFileName($s).ToLower()
                if ($pular -contains $nome -or $nome.StartsWith('.')) { continue }
                if (([IO.File]::GetAttributes($s) -band [IO.FileAttributes]::ReparsePoint)) { continue }
                $raizes.Enqueue($s)
            }
        } catch {}
    }
    Write-Host ("Procura de mídia: {0} de {1} achado(s) em {2:0.0} s" -f $res.Count, $total, $relogio.Elapsed.TotalSeconds)
    if ($res.Count) {
        $novas = @($res.Values | ForEach-Object { Split-Path $_ }) + $recentes | Select-Object -Unique -First 30
        try { New-Item -ItemType Directory -Force (Split-Path $arqPastas) | Out-Null; [IO.File]::WriteAllLines($arqPastas, [string[]]$novas, (New-Object Text.UTF8Encoding($false))) } catch {}
    }
    return $res
}

while ($l.IsListening) {
    $ctx = $l.GetContext()
    try {
        $req = $ctx.Request
        if ($req.HttpMethod -eq 'GET' -and $req.Url.AbsolutePath -eq '/chaves') {
            # entrega as chaves salvas (salvar_chaves.ps1) só para a própria página, aberta em 127.0.0.1
            $origem = $req.Headers['Origin']; $hostH = $req.Headers['Host']
            if ($hostH -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ erro = 'origem não permitida' }; continue }
            $arqChaves = Join-Path $env:APPDATA 'PlataformaDecupagem\chaves.json'
            $saidaChaves = @{}
            if (Test-Path -LiteralPath $arqChaves) {
                $jc = Get-Content -LiteralPath $arqChaves -Raw -Encoding UTF8 | ConvertFrom-Json
                foreach ($p in $jc.PSObject.Properties) {
                    try {
                        $ss = ConvertTo-SecureString $p.Value
                        $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($ss)
                        try { $saidaChaves[$p.Name] = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
                    } catch {}
                }
            }
            $ctx.Response.AddHeader('Cache-Control', 'no-store')
            ResponderJson $ctx 200 $saidaChaves
            continue
        }
        if ($req.Url.AbsolutePath.StartsWith('/youtube/')) {
            # Inserts do YouTube (05/12/2026, pedido do usuário): SÓ vídeos Creative Commons (CC BY, reuso permitido com crédito).
            # A página busca pela API oficial (filtro videoLicense=creativeCommon) e mostra no player oficial; no export pede
            # aqui só o TRECHO usado. O yt-dlp confere de novo a licença (--match-filter) antes de baixar; sem CC, não baixa.
            $origem = $req.Headers['Origin']
            if ($req.Headers['Host'] -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ ok = $false; erro = 'origem não permitida' }; continue }
            $raizYt = Join-Path $env:TEMP 'PlataformaDecupagem\youtube'
            if ($req.HttpMethod -eq 'GET' -and $req.Url.AbsolutePath -eq '/youtube/arquivo') {
                $n = [string]$req.QueryString['n']
                $arqY = Join-Path $raizYt $n
                if ($n -notmatch '^yt_[A-Za-z0-9_-]{11}_\d+_\d+\.mp4$' -or -not (Test-Path -LiteralPath $arqY)) { ResponderJson $ctx 404 @{ ok = $false; erro = 'arquivo não encontrado' }; continue }
                Responder $ctx 200 'video/mp4' ([IO.File]::ReadAllBytes($arqY)); continue
            }
            if ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath -eq '/youtube/baixar') {
                $d = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json
                $idY = [string]$d.id; $ini = [Math]::Max(0, [double]$d.inicio); $dur = [Math]::Min(120, [Math]::Max(1, [double]$d.duracao))
                if ($idY -notmatch '^[A-Za-z0-9_-]{11}$') { ResponderJson $ctx 400 @{ ok = $false; erro = 'id inválido' }; continue }
                $yd = Get-Command yt-dlp -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
                if (-not $yd) { $c = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Links\yt-dlp.exe'; if (Test-Path -LiteralPath $c) { $yd = $c } }
                if (-not $yd) { $c = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages') -Filter 'yt-dlp.exe' -Recurse -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty FullName; if ($c) { $yd = $c } }
                if (-not $yd) { ResponderJson $ctx 200 @{ ok = $false; erro = 'o yt-dlp não está instalado neste computador (instale com: winget install yt-dlp)' }; continue }
                $ff = Get-Command ffmpeg -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
                if (-not $ff) { $ff = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe' }
                New-Item -ItemType Directory -Force $raizYt | Out-Null
                $s0 = [int][Math]::Floor($ini); $s1 = [int][Math]::Ceiling($ini + $dur)
                $nome = "yt_{0}_{1}_{2}.mp4" -f $idY, $s0, $s1; $saidaY = Join-Path $raizYt $nome
                if (-not (Test-Path -LiteralPath $saidaY)) {
                    $errY = Join-Path $raizYt ("erro_{0}.txt" -f $idY)
                    $argsY = @('--no-playlist', '--no-warnings', '--quiet', '--match-filter', '"license~=''(?i)creative commons''"',
                        '-f', '"bv*[vcodec^=avc1][height<=1080]/bv*[height<=1080]"', '--download-sections', ('"*{0}-{1}"' -f $s0, $s1), '--force-keyframes-at-cuts',
                        '--remux-video', 'mp4', '-o', ('"' + $saidaY + '"'), ('"https://www.youtube.com/watch?v=' + $idY + '"'))
                    if (Test-Path -LiteralPath $ff) { $argsY = @('--ffmpeg-location', ('"' + (Split-Path $ff) + '"')) + $argsY }
                    $p = Start-Process -FilePath $yd -ArgumentList $argsY -NoNewWindow -Wait -PassThru -RedirectStandardError $errY
                    if (-not (Test-Path -LiteralPath $saidaY)) {
                        $e = if (Test-Path -LiteralPath $errY) { (Get-Content -LiteralPath $errY -Raw) } else { '' }
                        if (-not $e) { $e = 'o vídeo não está marcado como Creative Commons no YouTube (ou não pôde ser baixado)' }
                        ResponderJson $ctx 200 @{ ok = $false; erro = ([string]$e).Trim() }; continue
                    }
                }
                # largura/altura reais do trecho
                $w = 1920; $h = 1080
                $fp = $ff -replace 'ffmpeg\.exe$', 'ffprobe.exe'
                if (Test-Path -LiteralPath $fp) { $wh = & $fp -v error -select_streams v:0 -show_entries stream=width,height -of csv=p=0 $saidaY; if ($wh -match '^(\d+),(\d+)') { $w = [int]$Matches[1]; $h = [int]$Matches[2] } }
                Write-Host ("YouTube (CC): {0} {1}-{2} s" -f $idY, $s0, $s1)
                ResponderJson $ctx 200 @{ ok = $true; url = "/youtube/arquivo?n=$nome"; tamanho = (Get-Item -LiteralPath $saidaY).Length; largura = $w; altura = $h; duracao = ($s1 - $s0) }; continue
            }
            ResponderJson $ctx 404 @{ ok = $false; erro = 'não encontrado' }; continue
        }
        if ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath -eq '/exportar') {
            # A página não sabe em que pasta o vídeo está (o navegador não informa). O servidor procura o vídeo e os inserts
            # enviados pelo nome + tamanho no PC; o que não achar entra offline no XML e o Premiere pede para localizar.
            # O XML é gerado numa pasta temporária e volta para a página, que faz o download.
            $corpo = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd()
            $dados = $corpo | ConvertFrom-Json
            $plano = $dados.plano; $graficos = $dados.graficos
            # vídeo em partes: "cameras" traz um arquivo por parte ("camera" é a primeira, mantida por compatibilidade)
            $procurar = @(@($plano.camera) + @($plano.cameras) + @($plano.broll) | Where-Object { $_ })
            $achados = Localizar-Midias $procurar
            $offline = @()
            foreach ($m in $procurar) {
                $k = Chave-Midia $m
                if ($achados.ContainsKey($k)) { $m.caminho = $achados[$k] -replace '\\', '/' }
                else { $m.caminho = "C:/MIDIA_OFFLINE/$($m.nome)"; $offline += $m.nome }
            }
            $plano | Add-Member -NotePropertyName permitirOffline -NotePropertyValue $true -Force
            $pasta = Join-Path $env:TEMP ('PlataformaDecupagem\' + (Get-Date -Format 'yyyyMMdd_HHmmss'))
            New-Item -ItemType Directory -Force $pasta | Out-Null
            $plano.saidaXml = (Join-Path $pasta ($plano.nome + '.xml')) -replace '\\', '/'
            $utf8 = New-Object Text.UTF8Encoding($false)
            $arqPlano = Join-Path $pasta ($plano.nome + '_plano.json')
            [IO.File]::WriteAllText($arqPlano, ($plano | ConvertTo-Json -Depth 10), $utf8)
            $saida = & powershell -NoProfile -ExecutionPolicy Bypass -File $gerador -Plano $arqPlano 2>&1 | Out-String
            $xml = $plano.saidaXml -replace '/', '\'
            $ok = Test-Path -LiteralPath $xml
            Write-Host ("Exportado: {0} ({1})" -f $xml, $(if ($ok) { 'ok' } else { 'falhou' }))
            $textoXml = if ($ok) { [IO.File]::ReadAllText($xml, [Text.Encoding]::UTF8) } else { '' }
            ResponderJson $ctx 200 @{ ok = $ok; xmlTexto = $textoXml; achados = @($procurar | Where-Object { $offline -notcontains $_.nome } | ForEach-Object { $_.caminho }); offline = $offline; relatorio = $saida.Trim() }
            continue
        }
        if ($req.Url.AbsolutePath.StartsWith('/teste/')) {
            # "Vídeo Teste" (05/12/2026, temporário, só para o desenvolvimento): guarda um vídeo já processado (transcrição +
            # decupagem da IA + roteiro) em Plataforma_Decupagem\teste_local\ para abrir de novo sem chamar as APIs.
            # O vídeo fica onde está (o servidor acha pelo nome + tamanho + assinatura e serve com Range); a cópia leve da
            # prévia (vídeos que o navegador não toca) é enviada pela página e fica guardada aqui.
            $origem = $req.Headers['Origin']
            if ($req.Headers['Host'] -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ ok = $false; erro = 'origem não permitida' }; continue }
            $dirT = Join-Path $PSScriptRoot 'teste_local'; $arqPack = Join-Path $dirT 'pacote.json'; $arqMid = Join-Path $dirT 'midias.json'
            $caminhoT = $req.Url.AbsolutePath
            if ($req.HttpMethod -eq 'GET' -and $caminhoT -eq '/teste/info') {
                if (Test-Path -LiteralPath $arqMid) { $mi = Get-Content -LiteralPath $arqMid -Raw -Encoding UTF8 | ConvertFrom-Json; ResponderJson $ctx 200 @{ ok = $true; nomes = @($mi.midias | ForEach-Object { $_.nome }); salvoEm = $mi.salvoEm } }
                else { ResponderJson $ctx 200 @{ ok = $false } }
                continue
            }
            if ($req.HttpMethod -eq 'GET' -and $caminhoT -eq '/teste/pacote') {
                if (-not (Test-Path -LiteralPath $arqPack)) { ResponderJson $ctx 404 @{ ok = $false; erro = 'nenhum vídeo teste salvo' }; continue }
                $ctx.Response.AddHeader('Cache-Control', 'no-store')
                Responder $ctx 200 'application/json; charset=utf-8' ([IO.File]::ReadAllBytes($arqPack)); continue
            }
            if ($req.HttpMethod -eq 'POST' -and $caminhoT -eq '/teste/proxy') {
                $n = 0; if (-not [int]::TryParse([string]$req.QueryString['i'], [ref]$n) -or $n -lt 0 -or $n -gt 50) { ResponderJson $ctx 400 @{ ok = $false; erro = 'índice inválido' }; continue }
                New-Item -ItemType Directory -Force $dirT | Out-Null
                $fs = [IO.File]::Create((Join-Path $dirT "proxy_$n.bin")); try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
                ResponderJson $ctx 200 @{ ok = $true }; continue
            }
            if ($req.HttpMethod -eq 'POST' -and $caminhoT -eq '/teste/salvar') {
                $corpoT = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd()
                $pk = $corpoT | ConvertFrom-Json
                $orig = @($pk.fontes | Where-Object { -not $_.proxy } | ForEach-Object { [pscustomobject]@{ nome = $_.name; tamanho = $_.size; assinatura = $_.assin } })
                $achT = if ($orig.Count) { Localizar-Midias $orig 90 } else { @{} }
                $mids = @(); $faltam = @(); $k = 0
                foreach ($f in $pk.fontes) {
                    if ($f.proxy) { $mids += [pscustomobject]@{ nome = $f.name; caminho = (Join-Path $dirT "proxy_$k.bin"); tipo = [string]$f.proxyTipo } }
                    else {
                        $ch = Chave-Midia ([pscustomobject]@{ nome = $f.name; tamanho = $f.size; assinatura = $f.assin })
                        if ($achT.ContainsKey($ch)) { $ext = [IO.Path]::GetExtension($achT[$ch]).ToLower(); $mids += [pscustomobject]@{ nome = $f.name; caminho = $achT[$ch]; tipo = $(if ($ext -eq '.mov') { 'video/quicktime' } elseif ($ext -eq '.webm') { 'video/webm' } else { 'video/mp4' }) } }
                        else { $faltam += $f.name }
                    }
                    $k++
                }
                if ($faltam.Count) { ResponderJson $ctx 200 @{ ok = $false; erro = ('não achei no computador: ' + ($faltam -join ', ')) }; continue }
                New-Item -ItemType Directory -Force $dirT | Out-Null
                $utf8T = New-Object Text.UTF8Encoding($false)
                [IO.File]::WriteAllText($arqPack, $corpoT, $utf8T)
                [IO.File]::WriteAllText($arqMid, (@{ salvoEm = $pk.salvoEm; midias = $mids } | ConvertTo-Json -Depth 4), $utf8T)
                Write-Host ("Vídeo Teste salvo: {0}" -f (($pk.fontes | ForEach-Object { $_.name }) -join ', '))
                ResponderJson $ctx 200 @{ ok = $true }; continue
            }
            if ($req.HttpMethod -eq 'GET' -and $caminhoT -eq '/teste/midia') {
                # vídeo com Range, em pedaços de até 8 MB por resposta (o servidor atende um pedido por vez)
                $n = 0; [void][int]::TryParse([string]$req.QueryString['i'], [ref]$n)
                $mi = Get-Content -LiteralPath $arqMid -Raw -Encoding UTF8 | ConvertFrom-Json; $m = @($mi.midias)[$n]
                if (-not $m -or -not (Test-Path -LiteralPath $m.caminho)) { Responder $ctx 404 'text/plain' ([Text.Encoding]::UTF8.GetBytes('não encontrado')); continue }
                $fsM = [IO.File]::Open($m.caminho, 'Open', 'Read', 'ReadWrite')
                try {
                    $len = $fsM.Length; $ini = [int64]0; $fim = $len - 1
                    $rg = [string]$req.Headers['Range']
                    if ($rg -match 'bytes=(\d*)-(\d*)') {
                        if ($matches[1]) { $ini = [int64]$matches[1]; if ($matches[2]) { $fim = [int64]$matches[2] } }
                        elseif ($matches[2]) { $ini = [Math]::Max([int64]0, $len - [int64]$matches[2]) }
                    }
                    if ($ini -ge $len) { $ctx.Response.StatusCode = 416; $ctx.Response.AddHeader('Content-Range', "bytes */$len"); $ctx.Response.Close(); continue }
                    # 05/12: pedaços de 2 MB e escrita com tempo-limite. O <video> para de ler a resposta quando já tem
                    # bastante vídeo guardado; com a escrita síncrona o servidor (um pedido por vez) ficava preso para sempre.
                    $fim = [Math]::Min([Math]::Min($fim, $ini + 2MB - 1), $len - 1)
                    $res = $ctx.Response
                    $res.StatusCode = 206; $res.ContentType = $(if ($m.tipo) { $m.tipo } else { 'video/mp4' })
                    $res.AddHeader('Accept-Ranges', 'bytes'); $res.AddHeader('Content-Range', "bytes $ini-$fim/$len")
                    $res.ContentLength64 = $fim - $ini + 1
                    [void]$fsM.Seek($ini, 'Begin'); $buf = New-Object byte[] 256KB; $falta = $fim - $ini + 1; $abortou = $false
                    try {
                        while ($falta -gt 0) {
                            $lido = $fsM.Read($buf, 0, [int][Math]::Min($buf.Length, $falta)); if ($lido -le 0) { break }
                            $tk = $res.OutputStream.WriteAsync($buf, 0, $lido)
                            if (-not $tk.Wait(3000)) { $abortou = $true; break }   # navegador parou de ler: larga este pedido
                            $falta -= $lido
                        }
                    } catch { $abortou = $true }
                    if ($abortou) { try { $res.Abort() } catch {} } else { try { $res.Close() } catch {} }
                } finally { $fsM.Close() }
                continue
            }
            ResponderJson $ctx 404 @{ ok = $false; erro = 'não encontrado' }; continue
        }
        if ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath.StartsWith('/motion/')) {
            # Etapa Motion (05/12/2026): a página desenha cada quadro do motion (canvas 1920x1080 com fundo transparente)
            # e manda o PNG aqui (/motion/quadro); no fim (/motion/fechar) o ffmpeg monta um .mov ProRes 4444 com alfa em
            # Documentos\Plataforma Decupagem\Motion\<vídeo>\. Quadros parados vêm como "copia=1" (duplica o anterior).
            $origem = $req.Headers['Origin']
            if ($req.Headers['Host'] -ne "127.0.0.1:$porta" -or ($origem -and $origem -ne "http://127.0.0.1:$porta")) { ResponderJson $ctx 403 @{ ok = $false; erro = 'origem não permitida' }; continue }
            $raizMo = Join-Path $env:TEMP 'PlataformaDecupagem\motion'
            if ($req.Url.AbsolutePath -eq '/motion/quadro') {
                $id = [string]$req.QueryString['id']; $n = 0
                if ($id -notmatch '^[A-Za-z0-9_-]{1,40}$' -or -not [int]::TryParse([string]$req.QueryString['n'], [ref]$n) -or $n -lt 0 -or $n -gt 99999) { ResponderJson $ctx 400 @{ ok = $false; erro = 'quadro inválido' }; continue }
                $dirQ = Join-Path $raizMo $id
                if ($n -eq 0) { if (Test-Path -LiteralPath $dirQ) { Remove-Item -LiteralPath $dirQ -Recurse -Force }; New-Item -ItemType Directory -Force $dirQ | Out-Null }
                # raw=1 (05/12/2026): o quadro vem como pixels RGBA 1920x1080 comprimidos em gzip (~35 KB). O PNG do navegador
                # chegava a levar 1 s por quadro; o gzip leva ~0,1 s. No fechar, os quadros descomprimidos vão direto para o ffmpeg.
                $extQ = if ($req.QueryString['raw']) { 'gz' } else { 'png' }
                $arqQ = Join-Path $dirQ ("f_{0:D5}.$extQ" -f $n)
                if ($req.QueryString['copia']) { [IO.File]::Copy((Join-Path $dirQ ("f_{0:D5}.$extQ" -f ($n - 1))), $arqQ, $true) }
                else { $fs = [IO.File]::Create($arqQ); try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() } }
                ResponderJson $ctx 200 @{ ok = $true }; continue
            }
            if ($req.Url.AbsolutePath -eq '/motion/som') {
                # efeito sonoro do motion (05/12/2026): a página sintetiza o WAV e manda aqui; fica ao lado do .mov
                $baseMo = (([string]$req.QueryString['base']) -replace '[\\/:*?"<>|]', '_').Trim(' .'); $nomeMo = (([string]$req.QueryString['nome']) -replace '[\\/:*?"<>|]', '_').Trim(' .')
                if (-not $baseMo -or -not $nomeMo -or $req.ContentLength64 -gt 50MB) { ResponderJson $ctx 400 @{ ok = $false; erro = 'som inválido' }; continue }
                $destMo = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ("Plataforma Decupagem\Motion\" + $baseMo)
                New-Item -ItemType Directory -Force $destMo | Out-Null
                $outS = Join-Path $destMo ($nomeMo + '.wav')
                $fs = [IO.File]::Create($outS); try { $req.InputStream.CopyTo($fs) } finally { $fs.Close() }
                ResponderJson $ctx 200 @{ ok = $true; caminho = ($outS -replace '\\', '/'); tamanho = (Get-Item -LiteralPath $outS).Length }; continue
            }
            if ($req.Url.AbsolutePath -eq '/motion/fechar') {
                $d = (New-Object IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)).ReadToEnd() | ConvertFrom-Json
                $baseMo = (([string]$d.base) -replace '[\\/:*?"<>|]', '_').Trim(' .'); $nomeMo = (([string]$d.nome) -replace '[\\/:*?"<>|]', '_').Trim(' .')
                if (-not $baseMo -or -not $nomeMo) { ResponderJson $ctx 400 @{ ok = $false; erro = 'nome inválido' }; continue }
                $destMo = Join-Path ([Environment]::GetFolderPath('MyDocuments')) ("Plataforma Decupagem\Motion\" + $baseMo)
                $outMo = Join-Path $destMo ($nomeMo + '.mov')
                if ($d.soConferir) {
                    if (Test-Path -LiteralPath $outMo) { ResponderJson $ctx 200 @{ ok = $true; caminho = ($outMo -replace '\\', '/'); tamanho = (Get-Item -LiteralPath $outMo).Length } }
                    else { ResponderJson $ctx 200 @{ ok = $false } }
                    continue
                }
                $id = [string]$d.id
                $rawMo = ($id -match '^[A-Za-z0-9_-]{1,40}$') -and (Test-Path -LiteralPath (Join-Path $raizMo "$id\f_00000.gz"))
                if ($id -notmatch '^[A-Za-z0-9_-]{1,40}$' -or (-not $rawMo -and -not (Test-Path -LiteralPath (Join-Path $raizMo "$id\f_00000.png")))) { ResponderJson $ctx 400 @{ ok = $false; erro = 'quadros não encontrados' }; continue }
                $dirQ = Join-Path $raizMo $id
                $ff = Get-Command ffmpeg -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source
                if (-not $ff) { $ff = Join-Path $env:LOCALAPPDATA 'Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe' }
                if (-not (Test-Path -LiteralPath $ff)) { ResponderJson $ctx 200 @{ ok = $false; erro = 'ffmpeg não encontrado neste computador' }; continue }
                New-Item -ItemType Directory -Force $destMo | Out-Null
                $tmpMo = Join-Path $dirQ 'saida.mov'; $errMo = Join-Path $dirQ 'ffmpeg_erro.txt'
                $argsMo = @('-y', '-hide_banner', '-loglevel', 'error', '-framerate', '30000/1001', '-i', ('"' + (Join-Path $dirQ 'f_%05d.png') + '"'),
                    '-c:v', 'prores_ks', '-profile:v', '4444', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0', ('"' + $tmpMo + '"'))
                if ($rawMo) {
                    # pixels crus pela entrada padrão do ffmpeg (via cmd, para o erro ir para o arquivo)
                    $argsRaw = '"' + $ff + '" -y -hide_banner -loglevel error -f rawvideo -pix_fmt rgba -s 1920x1080 -framerate 30000/1001 -i - -c:v prores_ks -profile:v 4444 -pix_fmt yuva444p10le -vendor apl0 "' + $tmpMo + '" 2> "' + $errMo + '"'
                    $psi = New-Object Diagnostics.ProcessStartInfo; $psi.FileName = 'cmd.exe'; $psi.Arguments = '/d /s /c "' + $argsRaw + '"'
                    $psi.UseShellExecute = $false; $psi.RedirectStandardInput = $true; $psi.CreateNoWindow = $true
                    $p = [Diagnostics.Process]::Start($psi)
                    try {
                        foreach ($fq in (Get-ChildItem -LiteralPath $dirQ -Filter 'f_*.gz' | Sort-Object Name)) {
                            $fs = [IO.File]::OpenRead($fq.FullName); $gz = New-Object IO.Compression.GZipStream($fs, [IO.Compression.CompressionMode]::Decompress)
                            try { $gz.CopyTo($p.StandardInput.BaseStream) } finally { $gz.Close(); $fs.Close() }
                        }
                    } catch {} finally { try { $p.StandardInput.Close() } catch {} }
                    $p.WaitForExit()
                } else {
                    $p = Start-Process -FilePath $ff -ArgumentList $argsMo -NoNewWindow -Wait -PassThru -RedirectStandardError $errMo
                }
                if ($p.ExitCode -ne 0 -or -not (Test-Path -LiteralPath $tmpMo)) {
                    $err = if (Test-Path -LiteralPath $errMo) { (Get-Content -LiteralPath $errMo -Raw) } else { '' }
                    ResponderJson $ctx 200 @{ ok = $false; erro = ('ffmpeg falhou: ' + $err).Trim() }; continue
                }
                Move-Item -LiteralPath $tmpMo -Destination $outMo -Force
                try { Remove-Item -LiteralPath $dirQ -Recurse -Force } catch {}
                Write-Host ("Motion: {0}" -f $outMo)
                ResponderJson $ctx 200 @{ ok = $true; caminho = ($outMo -replace '\\', '/'); tamanho = (Get-Item -LiteralPath $outMo).Length }; continue
            }
        }
        $rel = [Uri]::UnescapeDataString($req.Url.AbsolutePath.TrimStart('/'))
        if (-not $rel) { $rel = 'index.html' }
        $arq = [IO.Path]::GetFullPath((Join-Path $raiz $rel))
        if (-not $arq.StartsWith($raiz) -or -not (Test-Path -LiteralPath $arq -PathType Leaf)) { Responder $ctx 404 'text/plain' ([Text.Encoding]::UTF8.GetBytes('não encontrado')); continue }
        $tipo = $tipos[[IO.Path]::GetExtension($arq).ToLower()]; if (-not $tipo) { $tipo = 'application/octet-stream' }
        Responder $ctx 200 $tipo ([IO.File]::ReadAllBytes($arq))
    } catch {
        Write-Host "Erro: $($_.Exception.Message)"
        try { ResponderJson $ctx 500 @{ ok = $false; erro = $_.Exception.Message } } catch {}
    }
}
