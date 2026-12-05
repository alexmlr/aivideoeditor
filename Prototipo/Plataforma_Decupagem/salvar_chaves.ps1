# Guarda as chaves da plataforma neste computador, criptografadas para o seu usuário do Windows (DPAPI).
# Só o seu usuário, neste PC, consegue abrir o arquivo. A plataforma (abrir_plataforma.ps1) lê e preenche os campos.
$ErrorActionPreference = 'Stop'
$pasta = Join-Path $env:APPDATA 'PlataformaDecupagem'
$arq = Join-Path $pasta 'chaves.json'
New-Item -ItemType Directory -Force $pasta | Out-Null

$atuais = @{}
if (Test-Path -LiteralPath $arq) {
    $j = Get-Content -LiteralPath $arq -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach ($p in $j.PSObject.Properties) { $atuais[$p.Name] = $p.Value }
}

$campos = @(
    @{ id = 'elevenlabs'; nome = 'ElevenLabs (transcrição)' },
    @{ id = 'anthropic';  nome = 'Anthropic ou OpenRouter (decupagem com IA)' },
    @{ id = 'pixabay';    nome = 'Pixabay (vídeos de banco, opcional)' },
    @{ id = 'youtube';    nome = 'YouTube Data API (busca de vídeos Creative Commons, opcional)' }
)

Write-Host ''
Write-Host 'Salvar chaves da plataforma de decupagem' -ForegroundColor Cyan
Write-Host 'Cole cada chave e aperte Enter. O que você digita não aparece na tela.'
Write-Host 'Deixe em branco para manter a chave já salva (ou para pular).'
Write-Host 'Digite um - (hífen) para apagar uma chave salva.'
Write-Host ''

foreach ($c in $campos) {
    $tem = $atuais.ContainsKey($c.id)
    $rotulo = $c.nome + $(if ($tem) { ' [já salva]' } else { '' })
    $seg = Read-Host -AsSecureString $rotulo
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seg)
    try { $txt = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
    $txt = $txt.Trim()
    if ($txt -eq '-') { $atuais.Remove($c.id); Write-Host '   apagada' -ForegroundColor Yellow; continue }
    if ($txt) { $atuais[$c.id] = ConvertFrom-SecureString (ConvertTo-SecureString $txt -AsPlainText -Force); Write-Host '   salva' -ForegroundColor Green }
    elseif ($tem) { Write-Host '   mantida' }
    else { Write-Host '   pulada' }
    $txt = $null
}

[IO.File]::WriteAllText($arq, ($atuais | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
Write-Host ''
Write-Host "Pronto. Chaves guardadas em $arq (criptografadas)." -ForegroundColor Cyan
Write-Host 'Abra (ou recarregue) a plataforma: os campos de chave serão preenchidos sozinhos.'
