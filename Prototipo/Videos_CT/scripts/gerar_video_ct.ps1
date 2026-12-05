# Gera a sequencia de um video CT (FCP XML) a partir de um "plano" JSON, clonando os elementos
# do XML de referencia exportado pelo Premiere (Videos_CT/video_01.xml), que ja foi validado na reimportacao.
# Uso: powershell -File gerar_video_ct.ps1 -Plano <plano.json>
param([Parameter(Mandatory)] [string]$Plano)
$ErrorActionPreference = 'Stop'
$cfg = Get-Content $Plano -Raw -Encoding UTF8 | ConvertFrom-Json
$FPS = 30000.0 / 1001.0
$TPF = 8475667200   # ticks por quadro em 29,97
function Q([double]$seg) { [int][Math]::Round($seg * $FPS) }   # segundos -> quadros da sequencia

function UrlArq([string]$p) {
    $partes = $p.Replace('\', '/').Split('/')
    $drive = $partes[0].Replace(':', '%3a')
    $resto = $partes[1..($partes.Count - 1)] | % { [Uri]::EscapeDataString($_).Replace('%28', '(').Replace('%29', ')') }
    "file://localhost/$drive/" + ($resto -join '/')
}

[xml]$ref = Get-Content $cfg.referenciaXml -Raw -Encoding UTF8
$seq = $ref.SelectSingleNode('/xmeml/sequence')
function Modelo($id) { $n = $ref.SelectSingleNode("//clipitem[@id='$id']").Clone(); foreach ($f in @($n.SelectNodes("filter[effect/effectid='Lumetri']"))) { [void]$n.RemoveChild($f) }; foreach ($t in @($n.SelectNodes('marker|labels|logginginfo|colorinfo'))) { [void]$n.RemoveChild($t) }; $n }
$MOD = @{
    videoCam = Modelo 'clipitem-2'; audioCam = Modelo 'clipitem-117'
    transV = Modelo 'clipitem-19'; transA = Modelo 'clipitem-137'
    vinFinal = Modelo 'clipitem-14'; musica = Modelo 'clipitem-135'
    broll = Modelo 'clipitem-21'; imagem = Modelo 'clipitem-24'
}
$arqModeloImagem = $ref.SelectSingleNode("//file[@id='file-12'][pathurl]").Clone()   # imagem parada (Ilustra_01.jpeg)
$transMusica = $ref.SelectSingleNode("//sequence/media/audio/track[3]/transitionitem").Clone()
$transVideo = $ref.SelectSingleNode("//sequence/media/video/track/transitionitem[effect/effectid='Cross Dissolve']").Clone()
function Transicao($modelo, [int]$st, [int]$en, [string]$alin, [int64]$cut) { $t = $modelo.Clone(); SetT $t 'start' $st; SetT $t 'end' $en; SetT $t 'alignment' $alin; SetT $t 'cutPointTicks' $cut; if ($t.SelectSingleNode('pproTicksIn')) { SetT $t 'pproTicksIn' ([int64]$st * $TPF); SetT $t 'pproTicksOut' ([int64]$en * $TPF) }; $t }
$arqModeloVideo = $ref.SelectSingleNode("//file[@id='file-9']").Clone()   # minivideo (so video)
$arqModeloCam = $ref.SelectSingleNode("//file[@id='file-1'][pathurl]").Clone()   # camera (video + audio)

function SetT($n, $tag, $v) { $e = $n.SelectSingleNode($tag); if (-not $e) { $e = $n.OwnerDocument.CreateElement($tag); [void]$n.AppendChild($e) }; $e.InnerText = [string]$v }

# ---------- arquivos ----------
$arquivos = @{}; $nArq = 0
function Arquivo([string]$caminho, [hashtable]$info, $modeloFile) {
    if ($arquivos.ContainsKey($caminho)) { return @{ id = $arquivos[$caminho]; novo = $false } }
    # "permitirOffline" (plataforma de decupagem): a midia que nao foi achada no PC entra offline e o Premiere pede para localizar
    if (-not (Test-Path -LiteralPath $caminho) -and -not $cfg.permitirOffline) { throw "Arquivo nao existe: $caminho" }
    $script:nArq++; $id = "file-$script:nArq"; $arquivos[$caminho] = $id
    return @{ id = $id; novo = $true; modelo = $modeloFile; info = $info; caminho = $caminho }
}
function PreencheFile($clip, $a) {
    $old = $clip.SelectSingleNode('file')
    if (-not $a.novo) { $nf = $ref.CreateElement('file'); $nf.SetAttribute('id', $a.id); [void]$clip.ReplaceChild($nf, $old); return }
    $f = if ($a.modelo) { $a.modelo.Clone() } else { $old.Clone() }
    $f.SetAttribute('id', $a.id)
    SetT $f 'name' ([IO.Path]::GetFileName($a.caminho))
    SetT $f 'pathurl' (UrlArq $a.caminho)
    if ($a.info) {
        $i = $a.info
        foreach ($r in @($f.SelectNodes('.//rate'))) { SetT $r 'timebase' $i.tb; SetT $r 'ntsc' $i.ntsc }
        SetT $f 'duration' $i.durQ
        $tc = $f.SelectSingleNode('timecode'); if ($tc) { SetT $tc 'string' $(if ($i.ntsc -eq 'TRUE') { '00;00;00;00' } else { '00:00:00:00' }); SetT $tc 'frame' 0; SetT $tc 'displayformat' $(if ($i.ntsc -eq 'TRUE') { 'DF' } else { 'NDF' }) }
        $sc = $f.SelectSingleNode('media/video/samplecharacteristics'); if ($sc) { SetT $sc 'width' $i.w; SetT $sc 'height' $i.h }
    }
    [void]$clip.ReplaceChild($f, $old)
}
function InfoVideo([double]$durSeg, [double]$fps, [int]$w, [int]$h) {
    $tb = [int][Math]::Round($fps); $ntsc = if ([Math]::Abs($fps - $tb) -gt 0.01) { 'TRUE' } else { 'FALSE' }
    @{ tb = $tb; ntsc = $ntsc; durQ = [int][Math]::Floor($durSeg * $fps); w = $w; h = $h }
}

# ---------- limpa faixas da referencia ----------
$vTracks = @($seq.SelectNodes('media/video/track')); $aTracks = @($seq.SelectNodes('media/audio/track'))
foreach ($t in $vTracks + $aTracks) { foreach ($c in @($t.SelectNodes('clipitem|transitionitem|generatoritem'))) { [void]$t.RemoveChild($c) } }
# usa V1..V4 e A1..A6 da referencia (mesmos atributos); remove o resto
for ($i = $vTracks.Count - 1; $i -ge 4; $i--) { [void]$vTracks[$i].ParentNode.RemoveChild($vTracks[$i]) }
foreach ($mk in @($seq.SelectNodes('marker'))) { [void]$seq.RemoveChild($mk) }
$VT = @($seq.SelectNodes('media/video/track')); $AT = @($seq.SelectNodes('media/audio/track'))
function Insere($track, $node) { $en = $track.SelectSingleNode('enabled'); if ($en) { [void]$track.InsertBefore($node, $en) } else { [void]$track.AppendChild($node) } }

$cid = 0
function NovoId { $script:cid++; "clipitem-$script:cid" }
function Link($clip, $ref, $mt, $ti, $ci, $grp) {
    $l = $clip.OwnerDocument.CreateElement('link')
    foreach ($kv in @(@('linkclipref', $ref), @('mediatype', $mt), @('trackindex', $ti), @('clipindex', $ci))) { $e = $clip.OwnerDocument.CreateElement($kv[0]); $e.InnerText = [string]$kv[1]; [void]$l.AppendChild($e) }
    if ($grp) { $e = $clip.OwnerDocument.CreateElement('groupindex'); $e.InnerText = '1'; [void]$l.AppendChild($e) }
    [void]$clip.AppendChild($l)
}
function Base($n, $id, $nome, $durQ, $st, $en, $in, $out) {
    $n.SetAttribute('id', $id); SetT $n 'name' $nome; SetT $n 'duration' $durQ
    SetT $n 'start' $st; SetT $n 'end' $en; SetT $n 'in' $in; SetT $n 'out' $out
    SetT $n 'pproTicksIn' ([int64]$in * $TPF); SetT $n 'pproTicksOut' ([int64]$out * $TPF)
    foreach ($l in @($n.SelectNodes('link'))) { [void]$n.RemoveChild($l) }
    $mc = $n.SelectSingleNode('masterclipid'); if ($mc) { $mc.InnerText = "masterclip-$nome" }
}
function Movimento($n, $escala, $cx, $cy) {
    $e = $n.SelectSingleNode("filter/effect[effectid='basic']"); if (-not $e) { return }
    $e.SelectSingleNode("parameter[parameterid='scale']/value").InnerText = [string]$escala
    $c = $e.SelectSingleNode("parameter[parameterid='center']/value"); $c.SelectSingleNode('horiz').InnerText = [string]$cx; $c.SelectSingleNode('vert').InnerText = [string]$cy
}
function Nivel($n, [double]$v, $kfs) {
    $p = $n.SelectSingleNode("filter/effect[effectid='audiolevels']/parameter[parameterid='level']")
    foreach ($k in @($p.SelectNodes('keyframe'))) { [void]$p.RemoveChild($k) }
    $p.SelectSingleNode('value').InnerText = [string]$v
    foreach ($k in $kfs) { $kf = $n.OwnerDocument.CreateElement('keyframe'); $w = $n.OwnerDocument.CreateElement('when'); $w.InnerText = [string]$k[0]; $vv = $n.OwnerDocument.CreateElement('value'); $vv.InnerText = [string]$k[1]; [void]$kf.AppendChild($w); [void]$kf.AppendChild($vv); [void]$p.AppendChild($kf) }
}
$relatorio = New-Object System.Collections.ArrayList
function Rel($s) { [void]$relatorio.Add($s) }
function TC([double]$seg) { $t = [TimeSpan]::FromSeconds($seg); '{0:00}:{1:00}.{2:000}' -f [int][Math]::Floor($t.TotalMinutes), $t.Seconds, $t.Milliseconds }

$LUMETRI = $null
$arqLum = if ($cfg.lumetri) { $cfg.lumetri } else { Join-Path $PSScriptRoot 'lumetri_padrao.xml' }
if (-not $cfg.semLumetri -and (Test-Path -LiteralPath $arqLum)) { [xml]$lx = Get-Content -LiteralPath $arqLum -Raw -Encoding UTF8; $LUMETRI = $lx.DocumentElement }

# enquadramento da decupagem ("decupagemXml" no plano; se nao vier, procura sequencias/video_NN.xml ao lado do XML de saida).
# "enquadramentoPadrao": true no plano ignora a decupagem e usa escala/centro do bloco camera.
$MOVDEC = $null
$arqDec = $cfg.decupagemXml
if (-not $arqDec) { $nn = [regex]::Match([IO.Path]::GetFileName($cfg.saidaXml), '^(video_\d+)').Groups[1].Value; if ($nn) { $cand = Join-Path (Split-Path $cfg.saidaXml) ($nn + '.xml'); if (Test-Path -LiteralPath $cand) { $arqDec = $cand } } }
if ($arqDec -and -not $cfg.enquadramentoPadrao -and (Test-Path -LiteralPath $arqDec)) {
    [xml]$dx = Get-Content -LiteralPath $arqDec -Raw -Encoding UTF8
    $MOVDEC = @(foreach ($dc in $dx.SelectNodes('//sequence/media/video/track[1]/clipitem')) {
        $be = $dc.SelectSingleNode("filter/effect[effectid='basic']"); if (-not $be) { continue }
        $cv = $be.SelectSingleNode("parameter[parameterid='center']/value")
        [pscustomobject]@{ escala = $be.SelectSingleNode("parameter[parameterid='scale']/value").InnerText; cx = $cv.SelectSingleNode('horiz').InnerText; cy = $cv.SelectSingleNode('vert').InnerText } })
    if ($MOVDEC.Count) { Rel ("Enquadramento da decupagem ({0}): {1} cortes, escala {2}, centro {3},{4}" -f [IO.Path]::GetFileName($arqDec), $MOVDEC.Count, $MOVDEC[0].escala, $MOVDEC[0].cx, $MOVDEC[0].cy) } else { $MOVDEC = $null }
}

# ---------- 1) apresentador (V1 + A1/A2) ----------
$off = [double]$cfg.inicioConteudo
$cam = $cfg.camera
$camInfo = InfoVideo $cam.duracao 29.97 $cam.largura $cam.altura
$camDurQ = [int][Math]::Floor($cam.duracao * $FPS)
$ci = 0; $fimConteudoQ = 0
foreach ($c in $cfg.cortes) {
    $ci++
    # video gravado em partes (plataforma de decupagem, 02/12/2026): cada corte diz de qual arquivo ("camera" = indice em "cameras")
    $camC = $cam; $camInfoC = $camInfo; $camDurQC = $camDurQ
    if ($cfg.cameras -and $c.PSObject.Properties['camera'] -and $null -ne $c.camera) {
        $camC = @($cfg.cameras)[[int]$c.camera]
        $camInfoC = InfoVideo $camC.duracao 29.97 $camC.largura $camC.altura
        $camDurQC = [int][Math]::Floor($camC.duracao * $FPS)
    }
    $st = Q ($off + $c.seqInicio); $en = Q ($off + $c.seqFim)
    $in = Q $c.origemInicio; $out = $in + ($en - $st)
    $idV = NovoId; $idA1 = NovoId; $idA2 = NovoId
    $v = $MOD.videoCam.Clone(); Base $v $idV $camC.nome $camDurQC $st $en $in $out
    $a = Arquivo $camC.caminho $camInfoC $arqModeloCam; PreencheFile $v $a
    # audio da camera (02/12/2026, pedido do usuario): igual ao arquivo original arrastado no Premiere = UM clipe estereo (L+R).
    # O arquivo e descrito como a trilha (channelcount 2, sem <layout>/<audiochannel> "left"): com o "left" o Premiere mostrava "Ch. L (1)".
    $modoAudio = if ($cam.audioDuasFaixas) { 'duas' } elseif ($cam.audioMono) { 'mono' } else { 'estereo' }
    if ($a.novo) { $f = $v.SelectSingleNode('file'); $au = $f.SelectSingleNode('media/audio'); if ($au) { SetT $au 'channelcount' 2; if ($modoAudio -eq 'estereo') { foreach ($x in @($au.SelectNodes('layout|audiochannel'))) { [void]$au.RemoveChild($x) } } } }
    Movimento $v $camC.escala $camC.centroX $camC.centroY
    # 02/12/2026: o enquadramento vem pronto da decupagem -> copia escala/posicao do corte correspondente do XML da decupagem
    if ($MOVDEC) { $md = if ($ci -le $MOVDEC.Count) { $MOVDEC[$ci - 1] } else { $MOVDEC[0] }; Movimento $v $md.escala $md.cx $md.cy }
    # Lumetri padrao do usuario (01/12/2026, PPP_GR2 video_01_v9) em todos os cortes da camera. "semLumetri": true no plano desliga.
    if ($LUMETRI) { $fl = $ref.ImportNode($LUMETRI, $true); $ult = @($v.SelectNodes('filter'))[-1]; if ($ult) { [void]$v.InsertAfter($fl, $ult) } else { [void]$v.AppendChild($fl) } }
    $a1 = $MOD.audioCam.Clone(); Base $a1 $idA1 $camC.nome $camDurQC $st $en $in $out; PreencheFile $a1 (Arquivo $camC.caminho $camInfoC $null); $a1.SelectSingleNode('sourcetrack/trackindex').InnerText = '1'
    # Padrao (19/11/2026): os 2 canais do arquivo sao iguais (narracao mono). Vao como UM clipe estereo numa faixa so (A1):
    # par "explodido" igual ao da trilha (totalExplodedTrackCount 2), que o Premiere junta numa faixa estereo.
    #  - 2 faixas mono (modo antigo) somavam +6 dB e passavam do Hard Limiter de -3 dB;
    #  - 1 clipe mono na faixa estereo ficava com pico em -6 dB (pan central -3 dB).
    # Com L=canal 1 e R=canal 2 o limiter de cada canal trava o master em -3 dB. "audioDuasFaixas": true volta ao modo antigo.
    # v4 (19/11/2026, pedido do usuario): a voz segue MONO como no arquivo -> so o canal 1, na A1 (1 clipe "Ch. L (1)").
    # O Premiere poe o mono no centro com -3 dB, entao o clipe leva Volume +3 dB (o Volume fixo vem depois dos efeitos,
    # inclusive do Hard Limiter de -3 dB): o pico no master fica em -3 dB. Modos antigos: "audioEstereo" (v3) e "audioDuasFaixas" (v1).
    # (modo definido acima: estereo e o padrao desde 02/12/2026; "audioMono": true volta ao canal 1 + 3 dB)
    if ($modoAudio -eq 'mono') {
        $ganho = if ($cam.PSObject.Properties['ganhoMonoDb']) { [double]$cam.ganhoMonoDb } else { 3.0 }
        Nivel $a1 ([Math]::Pow(10, $ganho / 20)) $null
        foreach ($n in @($v, $a1)) { Link $n $idV 'video' 1 $ci $false; Link $n $idA1 'audio' 1 $ci $true }
        Insere $VT[0] $v; Insere $AT[0] $a1
    } else {
        $a2 = $MOD.audioCam.Clone(); Base $a2 $idA2 $camC.nome $camDurQC $st $en $in $out; PreencheFile $a2 (Arquivo $camC.caminho $camInfoC $null); $a2.SelectSingleNode('sourcetrack/trackindex').InnerText = '2'
        if ($modoAudio -eq 'estereo') { foreach ($n in @($a1, $a2)) { $n.SetAttribute('premiereChannelType', 'stereo') } }
        foreach ($n in @($v, $a1, $a2)) { Link $n $idV 'video' 1 $ci $false; Link $n $idA1 'audio' 1 $ci $true; Link $n $idA2 'audio' 2 $ci $true }
        Insere $VT[0] $v; Insere $AT[0] $a1; Insere $AT[1] $a2
    }
    $fimConteudoQ = $en
}
if ($modoAudio -eq 'estereo') {
    # A1/A2 viram o par L/R de uma faixa estereo (como a trilha em A3/A4): no Premiere fica voz em A1, trilha em A2, transicao em A3
    for ($k = 0; $k -lt 2; $k++) { $AT[$k].SetAttribute('currentExplodedTrackIndex', [string]$k); $AT[$k].SetAttribute('totalExplodedTrackCount', '2') }
}
# Visualizacao da timeline como o usuario usa (print de 19/11/2026): V1 um pouco aberta; voz (A1) e trilha (A2) abertas e altas,
# com a forma de onda e os keyframes da trilha visiveis; o resto fechado.
# 01/12/2026: o usuario prefere todas as faixas estreitas (fechadas), para ver de uma vez se tudo entrou
# faixas de video vazias ate V10 (caixa + textos do painel), ja estreitas: as que o painel criaria pelo QE vinham altas
# 02/12/2026: so as faixas necessarias (o usuario pediu para nao sobrar faixa vazia). Le o _graficos.json de mesmo nome:
# maior faixaVideo + 1 texto por frase de cada caixa com "revelar". Sem graficos: ate a V5.
$nV = 5
if ($cfg.faixasVideo) { $nV = [int]$cfg.faixasVideo } else {
    $arqG = $cfg.saidaXml -replace '\.xml$', '_graficos.json'
    if (Test-Path -LiteralPath $arqG) {
        $gj = Get-Content -LiteralPath $arqG -Raw -Encoding UTF8 | ConvertFrom-Json
        foreach ($gx in $gj.graficos) {
            $fv = [int]$gx.faixaVideo; if ($fv -gt $nV) { $nV = $fv }
            if ($gx.revelar) {
                $nf = 0; $antL = ''
                foreach ($ln in (([string]$gx.textos.Textao) -split "`n")) { $ln = $ln.Trim(); if (-not $ln) { continue }; if ($nf -eq 0 -or $ln -cmatch '^[A-Z0-9\u00C0-\u00DE]' -or $antL -match '[.!?;]$') { $nf++ }; $antL = $ln }
                if ($fv + $nf -gt $nV) { $nV = $fv + $nf }
            }
        }
    }
}
for ($k = $VT.Count; $k -lt $nV; $k++) { $nt = $VT[3].Clone(); foreach ($c in @($nt.SelectNodes('clipitem|transitionitem|generatoritem'))) { [void]$nt.RemoveChild($c) }; [void]$VT[3].ParentNode.InsertAfter($nt, @($VT[3].ParentNode.SelectNodes('track'))[-1]) }
$VTall = @($seq.SelectNodes('media/video/track'))
foreach ($tr in @($VTall) + @($AT)) { $tr.SetAttribute('TL.SQTrackExpanded', '0'); $tr.SetAttribute('TL.SQTrackExpandedHeight', '25') }

$fimConteudo = $fimConteudoQ / $FPS
Rel ("Apresentador: {0} cortes, de {1} a {2}" -f $ci, (TC $off), (TC $fimConteudo))

# ---------- 2) B-roll (V2) ----------
# "caixaDestaque": true (ilustra marcada no roteiro como "caixa destaque"; padrao do usuario na PPP_GR2 video_04, 01/12/2026):
#   V2 = fundo (template_ct/fundo_caixa_destaque.ai, Scale 126; o Horizontal Flip e posto pelo painel)
#   V3 = a ilustra inteira, sem cortar: Scale = min(1764/largura, 900/altura) (ilustra_01 1176x557 -> 150); a posicao
#        (y 0.4324) e o zoom suave (In 100->105 alem do fim) sao postos pelo painel. Fica o calculo inteiro (o plano define o fim).
$FUNDO_CD = if ($cfg.fundoCaixaDestaque) { $cfg.fundoCaixaDestaque } else { 'C:/Users/gabri/Claude Cowork/Videos_CT/template_ct/fundo_caixa_destaque.ai' }
function NovoBroll($b, $trk, $escala) {
    $st = Q $b.inicio; $en = Q $b.fim
    $durQ = if ($b.duracao) { [int][Math]::Floor($b.duracao * $FPS) } else { 999999 }
    if ($en - $st -gt $durQ) { $en = $st + $durQ; Rel ("  AVISO {0}: arquivo mais curto que o trecho, termina em {1}" -f $b.nome, (TC ($en / $FPS))) }
    $ehImagem = ([IO.Path]::GetExtension($b.caminho) -match '^\.(jpe?g|png|psd|ai|tiff?|bmp)$')
    if ($ehImagem) {
        # imagem parada: copia o clipe de imagem do export (clipitem-24): rate 24/FALSE, in 86400, duracao 1036800
        $en = $st + (Q ($b.fim - $b.inicio))
        $n = $MOD.imagem.Clone(); Base $n (NovoId) $b.nome 1036800 $st $en 86400 (86400 + [int][Math]::Round(($en - $st) / $FPS * 24))
        SetT $n 'pproTicksIn' ([int64]86400 * 10584000000); SetT $n 'pproTicksOut' ([int64]$n.SelectSingleNode('out').InnerText * 10584000000)
        $a = Arquivo $b.caminho $null $arqModeloImagem; PreencheFile $n $a
        if ($a.novo) { $sc = $n.SelectSingleNode('file/media/video/samplecharacteristics'); SetT $sc 'width' $b.largura; SetT $sc 'height' $b.altura }
    } else {
        $n = $MOD.broll.Clone(); Base $n (NovoId) $b.nome $durQ $st $en 0 ($en - $st)
        PreencheFile $n (Arquivo $b.caminho (InfoVideo $b.duracao $b.fps $b.largura $b.altura) $arqModeloVideo)
    }
    if ($null -eq $escala) { $escala = [Math]::Round(100.0 * [Math]::Max(1920.0 / $b.largura, 1080.0 / $b.altura), 2) }   # preenche o quadro (sem faixa preta)
    Movimento $n $escala 0 0
    $dq = [int]$cfg.brollDissolveQuadros
    if ($dq -gt 0) {
        # Cross Dissolve na entrada e na saida: clipe fica com start/end = -1
        Insere $trk (Transicao $transVideo $st ($st + $dq) 'start-black' 0)
        SetT $n 'start' -1; SetT $n 'end' -1
        Insere $trk $n
        Insere $trk (Transicao $transVideo ($en - $dq) $en 'end-black' ([int64]$dq * $TPF))
    } else { Insere $trk $n }
    return @($st, $en)
}
foreach ($b in $cfg.broll) {
    if ($b.caixaDestaque) {
        $fundo = [pscustomobject]@{ nome = 'fundo_caixa_destaque.ai'; caminho = $FUNDO_CD; largura = 1927; altura = 1097; inicio = $b.inicio; fim = $b.fim }
        [void](NovoBroll $fundo $VT[1] 126)
        $esc = if ($b.escala) { $b.escala } else { [Math]::Round(100.0 * [Math]::Min(1764.0 / $b.largura, 900.0 / $b.altura), 1) }
        $r = NovoBroll $b $VT[2] $esc
        Rel ("Caixa destaque {0}: {1} -> {2}  escala {3}, fundo na V2  ({4})" -f $b.nome, (TC ($r[0] / $FPS)), (TC ($r[1] / $FPS)), $esc, $b.nota)
    } else {
        $r = NovoBroll $b $VT[1] $null
        Rel ("B-roll {0}: {1} -> {2}  ({3})" -f $b.nome, (TC ($r[0] / $FPS)), (TC ($r[1] / $FPS)), $b.nota)
    }
}
# motions da plataforma de decupagem (05/12/2026): .mov ProRes 4444 com alfa (1920x1080), na V3, sem dissolve, escala 100
if ($cfg.motions) {
    $dqB = $cfg.brollDissolveQuadros; $cfg.brollDissolveQuadros = 0
    foreach ($m in $cfg.motions) { $r = NovoBroll $m $VT[2] 100; Rel ("Motion {0}: {1} -> {2}  ({3})" -f $m.nome, (TC ($r[0] / $FPS)), (TC ($r[1] / $FPS)), $m.nota) }
    $cfg.brollDissolveQuadros = $dqB
    # efeitos sonoros dos motions (plataforma, 05/12/2026): "som" = WAV estereo 48 kHz que comeca junto com o motion.
    # Vao em faixas estereo proprias depois da ultima (par L/R clonado da A5/A6, modelo de clipe da trilha); se dois sons
    # se sobrepoem, o segundo vai para outro par. Sem "som" nos motions nada muda.
    $pares = @(); $paiA = $AT[0].ParentNode; $si = 0
    foreach ($m in @($cfg.motions | Where-Object { $_.PSObject.Properties['som'] -and $_.som })) {
        $s = $m.som; $st = Q $m.inicio; $durQ = [Math]::Max(1, (Q $s.duracao)); $en = $st + $durQ
        $par = $pares | Where-Object { $_.fim -le $st } | Select-Object -First 1
        if (-not $par) {
            $tr2 = @(); foreach ($k in 4, 5) { $nt = $AT[$k].Clone(); foreach ($c in @($nt.SelectNodes('clipitem|transitionitem|generatoritem'))) { [void]$nt.RemoveChild($c) }; [void]$paiA.InsertAfter($nt, @($paiA.SelectNodes('track'))[-1]); $tr2 += $nt }
            $par = [pscustomobject]@{ L = $tr2[0]; R = $tr2[1]; idx = @($paiA.SelectNodes('track')).Count - 1; fim = 0; n = 0 }; $pares += $par
        }
        $par.n++; $par.fim = $en; $idL = NovoId; $idR = NovoId
        foreach ($lado in 1, 2) {
            $n = $MOD.musica.Clone(); Base $n $(if ($lado -eq 1) { $idL } else { $idR }) $s.nome $durQ $st $en 0 $durQ
            $a = Arquivo $s.caminho @{ tb = 24; ntsc = 'FALSE'; durQ = [int][Math]::Floor($s.duracao * 24) } $null; PreencheFile $n $a
            if ($a.novo) { $sr = $n.SelectSingleNode('file/media/audio/samplecharacteristics/samplerate'); if ($sr) { $sr.InnerText = '48000' } }
            $n.SelectSingleNode('sourcetrack/trackindex').InnerText = [string]$lado
            Nivel $n 1 $null
            Link $n $idL 'audio' $par.idx $par.n $true; Link $n $idR 'audio' ($par.idx + 1) $par.n $true
            Insere $(if ($lado -eq 1) { $par.L } else { $par.R }) $n
        }
        $si++
    }
    if ($si) { Rel ("Efeitos sonoros dos motions: {0} som(ns) em {1} faixa(s) estereo a partir da A{2}" -f $si, $pares.Count, $pares[0].idx) }
}
# "somenteVideo" (plataforma de decupagem, 02/12/2026): so o apresentador cortado e os inserts (B-roll);
# sem transicoes, vinheta final e trilha. O resto do script segue igual para os outros usos.
$somenteVideo = [bool]$cfg.somenteVideo
if ($somenteVideo) { $fimTotalQ = $fimConteudoQ; Rel "Somente video: sem transicoes, vinheta final e trilha" }
else {
# ---------- 3) Transicao_cima (V4 + A5/A6) no inicio e no fim; vinheta_final (V3) ----------
$tr = $cfg.template
$trInfo = @{ tb = 25; ntsc = 'FALSE'; durQ = 79; w = 1920; h = 1080 }
$ti = 0
foreach ($ini in @([double]$tr.transicaoInicio, ($fimConteudo + [double]$tr.transicaoFimOffset))) {
    $ti++
    $st = Q $ini; $en = $st + 94
    $idV = NovoId; $idL = NovoId; $idR = NovoId
    $v = $MOD.transV.Clone(); Base $v $idV 'Transicao_cima' 94 $st $en 0 94; PreencheFile $v (Arquivo $tr.transicaoArquivo $trInfo $null)
    $l = $MOD.transA.Clone(); Base $l $idL 'Transicao_cima' 94 $st $en 0 94; PreencheFile $l (Arquivo $tr.transicaoArquivo $trInfo $null); $l.SelectSingleNode('sourcetrack/trackindex').InnerText = '1'
    $r = $MOD.transA.Clone(); Base $r $idR 'Transicao_cima' 94 $st $en 0 94; PreencheFile $r (Arquivo $tr.transicaoArquivo $trInfo $null); $r.SelectSingleNode('sourcetrack/trackindex').InnerText = '2'
    foreach ($n in @($v, $l, $r)) { Link $n $idV 'video' 4 $ti $false; Link $n $idL 'audio' 5 $ti $true; Link $n $idR 'audio' 6 $ti $true }
    Insere $VT[3] $v; Insere $AT[4] $l; Insere $AT[5] $r
    Rel ("Transicao_cima: {0}" -f (TC ($st / $FPS)))
}
$vfSt = $fimConteudoQ; $vfEn = $vfSt + 150
$n = $MOD.vinFinal.Clone(); Base $n (NovoId) 'vinheta_final.mp4' 150 $vfSt $vfEn 0 150
PreencheFile $n (Arquivo $tr.vinhetaFinalArquivo @{ tb = 30; ntsc = 'TRUE'; durQ = 150; w = 1920; h = 1080 } $null)
Insere $VT[2] $n
Rel ("vinheta_final: {0} -> {1}" -f (TC ($vfSt / $FPS)), (TC ($vfEn / $FPS)))

# ---------- 4) trilha (A3/A4) ----------
$fimTotalQ = $vfEn
$mus = $tr.musica
$musDurQ = [int][Math]::Floor($mus.duracao * $FPS)
# Emenda da trilha como na template_ct: 1o trecho do inicio da musica ate 143,977 s; os seguintes recomecam em 11,979 s da
# musica, com 168,035 s cada; crossfade Constant Power de 30 quadros (centralizado) em cada emenda; fade de saida no fim.
$fadeQ = 65; $xfQ = 30; $meio = 15
$loopIn = Q 11.979; $j1 = Q 143.977; $segLen = Q 168.035
$trechos = @(); $s0 = 0; $i0 = 0
while ($true) {
    $lim = if ($trechos.Count -eq 0) { $j1 } else { $s0 + $segLen }
    if ($fimTotalQ -le $lim) { $trechos += ,@($s0, $fimTotalQ, $i0); break }
    # evita um ultimo trecho curtinho (< 20 s): estica o atual se a musica tiver material suficiente
    $maxLen = $musDurQ - $i0 - $meio - (Q 1)
    if (($fimTotalQ - $lim) -lt (Q 20) -and ($fimTotalQ - $s0) -le $maxLen) { $trechos += ,@($s0, $fimTotalQ, $i0); break }
    $trechos += ,@($s0, $lim, $i0); $s0 = $lim; $i0 = $loopIn
}
foreach ($tq in $trechos) { if ($tq[2] + ($tq[1] - $tq[0]) + $meio -gt $musDurQ) { throw "Trecho da trilha passa do fim do arquivo" } }
$nT = $trechos.Count
for ($k = 0; $k -lt $nT; $k++) {
    $S = $trechos[$k][0]; $E = $trechos[$k][1]; $I = $trechos[$k][2]
    $primeiro = ($k -eq 0); $ultimo = ($k -eq $nT - 1)
    $inQ = if ($primeiro) { $I } else { $I - $meio }
    $outQ = $I + ($E - $S) + $(if ($ultimo) { 0 } else { $meio })
    $stQ = if ($primeiro) { $S } else { -1 }
    # keyframes em tempo da midia (when = quadro da musica, como no export do Premiere)
    $kfs = @()
    if ($primeiro) { $kfs += ,@((Q $mus.abaixaInicio), 1); $kfs += ,@((Q $mus.abaixaFim), $mus.nivelFala) }
    if ($ultimo) { $kfs += ,@(($I + ($vfSt - 22 - $S)), $mus.nivelFala); $kfs += ,@(($I + ($vfSt - 9 - $S)), $mus.nivelFinal) }
    $v0 = if ($primeiro) { 1 } else { $mus.nivelFala }
    $idL = NovoId; $idR = NovoId
    foreach ($lado in 1, 2) {
        $n = $MOD.musica.Clone(); Base $n $(if ($lado -eq 1) { $idL } else { $idR }) ([IO.Path]::GetFileName($mus.arquivo)) $musDurQ $stQ -1 $inQ $outQ
        PreencheFile $n (Arquivo $mus.arquivo @{ tb = 24; ntsc = 'FALSE'; durQ = [int][Math]::Floor($mus.duracao * 24) } $null)
        $n.SelectSingleNode('sourcetrack/trackindex').InnerText = [string]$lado
        Nivel $n $v0 $kfs
        Link $n $idL 'audio' 3 ($k + 1) $true; Link $n $idR 'audio' 4 ($k + 1) $true
        if (-not $primeiro) { Insere $AT[1 + $lado] (Transicao $transMusica ($S - $meio) ($S + $meio) 'center' ([int64]$meio * $TPF)) }
        Insere $AT[1 + $lado] $n
        if ($ultimo) { Insere $AT[1 + $lado] (Transicao $transMusica ($fimTotalQ - $fadeQ) $fimTotalQ 'end-black' ([int64]$fadeQ * $TPF)) }
    }
}
if ($nT -gt 1) { Rel ("Trilha emendada em {0} trechos (emendas em {1})" -f $nT, (($trechos | select -Skip 1 | % { TC ($_[0] / $FPS) }) -join ', ')) }Rel ("Trilha: 0 -> {0}, abaixa em {1}-{2}, sobe no fim, fade de saida" -f (TC ($fimTotalQ / $FPS)), (TC $mus.abaixaInicio), (TC $mus.abaixaFim))
}

# voz mono: a A2 da referencia fica vazia -> sai do XML, para a trilha subir para a A2 e a transicao para a A3 (como o usuario arrumou).
# Os <link> apontam para o numero da faixa, entao as faixas de audio depois dela descem 1.
if ($modoAudio -eq 'mono' -and $AT[1].SelectNodes('clipitem').Count -eq 0) {
    [void]$AT[1].ParentNode.RemoveChild($AT[1])
    foreach ($l in $ref.SelectNodes("//sequence//link[mediatype='audio']")) { $t = $l.SelectSingleNode('trackindex'); if ([int]$t.InnerText -gt 2) { $t.InnerText = [string]([int]$t.InnerText - 1) } }
    Rel "Voz mono na A1 com Volume +$ganho dB (pico no master = limiter); trilha na A2, transicao na A3"
}

# ---------- cabecalho da sequencia ----------
SetT $seq 'name' $cfg.nome
SetT $seq 'uuid' ([guid]::NewGuid().ToString())
SetT $seq 'duration' $fimTotalQ
$seq.SetAttribute('MZ.EditLine', '0')
# 02/12/2026: divisoria video/audio mais alta (o usuario quer a timeline 'mais pra cima'; a referencia vinha com 0.74)
$seq.SetAttribute('TL.SQAVDividerPosition', $(if ($cfg.divisoriaTimeline) { [string]$cfg.divisoriaTimeline } else { '0.5' }))

# ---------- grava ----------
$saida = $cfg.saidaXml
New-Item -ItemType Directory -Force (Split-Path $saida) | Out-Null
$st = New-Object Xml.XmlWriterSettings; $st.Indent = $true; $st.IndentChars = "`t"; $st.Encoding = New-Object Text.UTF8Encoding($false)
$w = [Xml.XmlWriter]::Create($saida, $st); $ref.Save($w); $w.Close()
# cabecalho igual ao export do Premiere
$txt = [IO.File]::ReadAllText($saida).Replace('<!DOCTYPE xmeml []>', '<!DOCTYPE xmeml>').Replace('<?xml version="1.0" encoding="utf-8"?>', '<?xml version="1.0" encoding="UTF-8"?>')
[IO.File]::WriteAllText($saida, $txt, (New-Object Text.UTF8Encoding($false)))
# confere caminhos
[xml]$chk = Get-Content $saida -Raw -Encoding UTF8
$falta = @($chk.SelectNodes('//pathurl') | % { [Uri]::UnescapeDataString(($_.InnerText -replace '^file://localhost/', '')) } | ? { -not (Test-Path -LiteralPath $_) })
Rel ("XML: {0}  ({1} clipes, {2} arquivos; caminhos faltando: {3})" -f $saida, $chk.SelectNodes('//clipitem').Count, $arquivos.Count, $falta.Count)
foreach ($x in $falta) { Rel "  FALTA: $x" }
$relatorio | Out-File ($saida -replace '\.xml$', '_relatorio.txt') -Encoding utf8
$relatorio


