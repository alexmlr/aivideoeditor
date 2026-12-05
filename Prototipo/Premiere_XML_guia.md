# Como o Premiere lê arquivos XML (guia para projetos de áudio e vídeo)

Aprendido no projeto Podcasts_CT, em 11/11/2026. Só o **áudio** foi validado no Premiere do usuário.
As partes sobre **vídeo** ainda são hipóteses e precisam ser testadas antes de gerar em lote.

Código que funciona e serve de exemplo:
- `Podcasts_CT/_automacao/PremiereXml.ps1`: escreve o XML no formato que o Premiere aceita.
- `Podcasts_CT/_automacao/Sequence07_referencia.xml`: XML exportado pelo próprio Premiere e usado como gabarito. **Não apagar.**
- `Podcasts_CT/_automacao/gerar_sequencia.ps1`: monta a edição (cortes, volumes, transições) e chama o `PremiereXml.ps1`.

## Fluxo de trabalho
1. **Antes de gerar qualquer coisa, peça ao usuário um XML exportado do próprio Premiere** (*File › Export › Final Cut Pro XML*)
   de uma sequência parecida com a desejada. Copie o formato dele à risca.
2. Gere um episódio ou vídeo e peça ao usuário que importe (*File › Import*) para validar.
3. Só depois de aprovado, gere o resto em lote.

## Regras do formato (FCP XML, `xmeml version="4"`)
- **Formato inventado importa vazio.** As primeiras versões, escritas "pela especificação", entraram no Premiere como sequências vazias
  e sem nenhum erro. A importação só funcionou depois de copiar exatamente o que o Premiere exporta.
- **Cabeçalho:** `<?xml ...?>`, depois `<!DOCTYPE xmeml>`, depois `<xmeml version="4">`, com a `<sequence>` direto dentro dele.
  - A `<sequence>` tem `explodedTracks="true"`, além dos atributos `TL.*` e `MZ.*` copiados do export.
  - O XML que o próprio usuário exporta pode vir com a sequência dentro de um `<project>`. Para ler, use `//sequence`.
- **Tempo:**
  - `<rate><timebase>25</timebase><ntsc>FALSE</ntsc></rate>`, com tempos em quadros. Os projetos do usuário são 25 fps e 1920×1080.
  - Os ticks do Premiere são 254016000000 por segundo. `pproTicksIn` e `pproTicksOut` valem quadros × (254016000000 / fps).
- **Áudio estéreo "explodido":**
  - Cada arquivo estéreo ocupa **duas faixas** (L e R), com `currentExplodedTrackIndex` 0 e 1, `totalExplodedTrackCount="2"` e `premiereTrackType="Stereo"`.
  - Cada clipe aparece nas duas faixas, com `premiereChannelType="stereo"` e `<sourcetrack><trackindex>` 1 ou 2.
  - As duas metades se ligam por `<link>` (`linkclipref`, `trackindex`, `clipindex`, `groupindex`).
  - Todo clipe leva `<masterclipid>`.
- **Arquivo de mídia:**
  - O `<file id>` completo só aparece no primeiro uso. Depois, `<file id="file-N"/>`.
  - `pathurl` = `file://localhost/C%3a/Users/...`: cada parte do caminho é codificada, `%3a` vai em minúsculo e os parênteses ficam sem codificar.
  - **Confira se todo pathurl aponta para um arquivo que existe.** Já houve um bug em que as barras sumiam e a mídia ficava offline.
- **Transições:**
  - `<transitionitem>` com `alignment` igual a `start-black`, `end-black` ou `center`, mais `cutPointTicks`.
  - Efeitos de áudio: `KGAudioTransCrossFade3dB` (Constant Power) e `KGAudioTransCrossFade0dB` (Constant Gain).
  - **Clipe tocado por uma transição fica com `<start>` e/ou `<end>` = -1.** Nesse caso, `in` e `out` incluem a sobra de mídia usada pela transição.
  - Dentro da faixa, os itens ficam em ordem de tempo, com a transição antes do clipe quando os dois começam no mesmo ponto.
- **Volume:**
  - Filtro `Audio Levels` (`effectid audiolevels`) com `Level` linear: 10^(dB/20), máximo 3.98109 (+12 dB).
  - Dentro do .prproj a conta é outra: dB = 20·log10(v) + 15.
- **O que NÃO passa pelo XML:** efeitos do Essential Sound e VST (DeNoise, DeReverb, Dynamics, Enhance Speech).
  Eles têm que ser aplicados no Premiere depois da importação, com um preset salvo ou com *Paste Attributes* (Ctrl+Alt+V).
  Em vídeo, devem ficar de fora pelo mesmo motivo: Lumetri, efeitos de terceiros, Essential Graphics e textos de MOGRT.
  **Isso ainda não foi testado.**

## Lendo projetos do Premiere (.prproj)
- O `.prproj` é um XML compactado com gzip. Para ler, descompacte e carregue como XML.
  **Nunca** salve de volta no projeto original do usuário.
- Dali dá para extrair os clipes, os tempos (em ticks), os volumes e a cadeia de efeitos com seus GUIDs e parâmetros.

## Ambiente desta máquina
- Windows com **PowerShell 5.1**. **Não há** Python nem ffmpeg.
- MP3 e WAV são decodificados com o WinRT `MediaTranscoder`. A análise de áudio usa C# compilado na hora (`AudioTools.cs`).
- Em PowerShell, nomes de variáveis ignoram maiúsculas: `$vin` e `$VIN` são a mesma variável.

## Vídeo: o que a referência do projeto CT mostrou (12/11/2026)
Referência: `Videos_CT/video_01.xml` (export do Premiere), `Videos_CT/video_01/video_01.prproj` e o relatório
`Videos_CT/FCP Translation Results 2026-11-12 14-54.txt` (lista o que o Premiere **não** conseguiu pôr no XML).
**Ainda não foi testado reimportando.** Tudo abaixo descreve o export.

- **Sequência:** 1920×1080, `timebase 30` + `ntsc TRUE` (29,97 fps, timecode drop-frame `;`), e **não 24 fps**. Codec de preview ProRes 422.
- **Câmera (C6489.MP4):** 4K 3840×2160 a 29,97, com 2 canais **mono** em A1/A2. Cada faixa tem `totalExplodedTrackCount="1"` e
  `sourcetrack/trackindex` 1 ou 2. É diferente do estéreo explodido dos podcasts. Vídeo e áudio ficam ligados por 3 `<link>`.
  **Padrão final, 19/11/2026 (v4):** a voz vai **mono**, só com o canal 1 na A1.
  - O clipe leva Audio Levels 1.4125 (+3 dB), porque o Premiere põe o mono no centro com −3 dB.
  - A A2 vazia sai do XML. Os `<link>` das faixas de áudio seguintes descem 1.
  - O v3 (estéreo L/R), descrito abaixo, foi recusado pelo usuário: ele quer mono.
  **v3:** a câmera ia como par estéreo "explodido", igual à trilha.
  - Os clipes têm `premiereChannelType="stereo"` e as faixas A1/A2 têm `currentExplodedTrackIndex` 0/1 e `totalExplodedTrackCount` 2.
  - O Premiere junta isso numa faixa estéreo só, e o Hard Limiter de cada canal trava o master em −3 dB.
  - Um clipe mono numa faixa estéreo dava pico de −6 dB (pan central −3 dB).
  - Duas faixas mono iguais somavam +6 dB.
  - Altura e abertura das faixas passam pelo XML: atributos `TL.SQTrackExpanded` e `TL.SQTrackExpandedHeight`.
- **Basic Motion (`effectid basic`) passa pelo XML.** Escala em %, igual ao Premiere. O padrão do apresentador é scale 54
  e center (0.0174, -0.0176). Os "punch-ins" usam 67 e 79.
  - **Conversão do `center`:** `horiz = (X_px − 960) / largura_da_mídia` e `vert = (Y_px − 540) / altura_da_mídia`, em que X/Y é a
    posição em pixels na sequência e o divisor é o tamanho **original** do arquivo, sem a escala. Conferido no .prproj
    (Position normalizada 0–1): apresentador, ilustrações e letterings.
- **Lumetri:** sai como `<filter>` com um blob e **não** aparece no relatório de erros, então talvez volte na importação (testar).
- **Áudio:** `audiolevels` linear com keyframes (`<keyframe><when>quadro</when><value>`). A trilha (lose-51465.mp3) começa em 1.0,
  desce para 0.0313 (−30 dB) quando entra a fala e sobe para 0.42 no fim, com Cross Fade (+3dB) `end-black` no final.
  Lettering e caixa usam 0.2968 (−10.5 dB) e o swoosh 0.1984 (−14 dB). "Internal Channel Volume" não passa.
- **Transições de vídeo:** `Cross Dissolve` (`effectcategory Dissolve`, `wipecode 0`, `startratio 0`, `endratio 1`), alinhada
  com `start-black`/`end-black`. **Flip Motion e Travel Motion não passam** e viram Cross Dissolve.
- **Imagens (.jpg/.ai):** `rate 24 / FALSE`, `in` = 86400 e duração de arquivo 1036800. São valores que o Premiere usa para still,
  então devem ser copiados assim.
- **MOGRT (.aegraphic):** entra como `<file>` com o `pathurl` do .aegraphic em `Motion Graphics Template Media/<guid>/`.
  **O texto e as cores (Graphic Parameters) NÃO passam pelo XML:** o clipe volta com o texto padrão do template.
  No .prproj o texto fica em `ArbVideoComponentParam` (ControlType 23), num JSON UTF-16 em base64 (`textEditValue`, fonte e tamanho).
  MOGRTs do projeto: `Lettering-esquerda` (1168×682, parâmetros Texto/Cor/Posicao), `CaixaLateral-direita` (811×1057, Textao),
  `Titulo` (1920×1080, Titulo/Posição/Escala) e `Vinheta-sem_logo` (abertura de 150 quadros).
- **Textos nativos do Premiere (clipes "Graphic", `mediaSource GraphicAndType`):** saem com o filtro `GraphicGroup` (Vector Motion)
  e um filtro `GraphicAndType` por camada. O `Source Text` é um flatbuffer em base64 com a fonte (Barlow-Bold) e o texto em UTF-8.
  Não aparecem no relatório de erros, então podem ser o caminho para gerar texto pelo XML (testar).
- **Não passam:** Transform, Mirror, Tint, Alpha Adjust, Rounded Crop, as transições do Animation Composer (Mister Horse) e o
  Black Video (vira Slug). Os "zooms" feitos com Transform numa camada de ajuste se perdem.
- **Time Remap** (`timeremap`, com keyframes em `graphdict`) aparece no export.

### Teste de reimportação (12/11/2026, Premiere 2027 v27.0, projeto Testes_CT)
O usuário reimportou o próprio `video_01.xml`.
- ✅ **A sequência inteira volta.** Cortes, faixas, escala e posição, imagens, B-roll, trilha com keyframes e Cross Dissolve.
  O estéreo explodido (A3/A4) volta como **uma** faixa estéreo.
- ✅ **Lumetri Color volta**, com Basic Correction e Temperature. O Time Remapping também aparece.
- ❌ **MOGRT (.aegraphic) volta OFFLINE** ("Media offline", clipe vermelho): tanto a `Vinheta-sem_logo` quanto o `Lettering-esquerda`.
  O XML **não serve** para colocar MOGRT, nem com o caminho certo do .aegraphic.
- ❌ **Transições do Animation Composer** (camadas "Graphic" da Mister Horse na V6/V7/V10/V11) aparecem como uma tela branca com
  "If the transition isn't working, visit misterhorse.com/help/pcadj". Os efeitos delas não passam.
- ❓ Falta confirmar se os textos nativos (clipes "Graphic": Planejamento, Intensificação…) voltaram com o texto certo.
- **Decisão final do usuário (12/11/2026): as sequências do CT serão 29,97 fps** (`timebase 30` + `ntsc TRUE`, timecode DF),
  igual à referência `video_01` e à câmera. Antes ele tinha dito 24 fps, mas voltou atrás. O `in`/`out` de cada clipe fica em quadros
  do próprio arquivo, com o `<rate>` do arquivo (minivídeos em 24, still em 24/FALSE como no export).
  O Painel CT não depende do fps: trabalha em segundos/ticks.
- Um `.mogrt` é um zip com `definition.json` + `project.aegraphic` + `thumb.png/mp4`. O `.aegraphic` guardado no projeto
  não tem o `definition.json`, mas traz o .aep original. Os .aep foram extraídos para `Videos_CT/MOGRT_fontes/<nome>/` para o usuário
  reexportar os .mogrt pelo After Effects.
- **Os .mogrt reexportados estão em `Videos_CT/MOGRT/`:**
  - `Lettering-esquerda.mogrt`: campos Texto (tipo 6), Preenchimento Cor e Posicao.
  - `CaixaLateral-direita.mogrt`: campos Textao, posicao-textao e 3 cores.
  - `Vinheta.mogrt`: campos Titulo, Posição e Escala.
  - `Titulo.mogrt`: o campo de texto se chama **"Inovação Incremental"** (tipo 6), e há também Preenchimento Cor.
- **Plano para os MOGRTs:** um script ExtendScript (o Premiere 2027 ainda traz `extendscript.dll`) usando
  `seq.importMGT(path, ticks, vIdx, aIdx)`, depois `getMGTComponent().properties.getParamForDisplayName(campo)`, e
  `setValue(json, true)` trocando `textEditValue` e `fontTextRunLength`. Como o Premiere não tem menu de scripts, o .jsx é
  enviado pelo After Effects via BridgeTalk (`Videos_CT/scripts/rodar_no_premiere_via_AE.jsx`). O log fica em
  `Videos_CT/scripts/teste_mogrt_log.txt`.
  **Testado em 12/11/2026 no Premiere 27.0:** o BridgeTalk funciona e os 4 MOGRTs foram inseridos numa sequência de 24 fps nos tempos
  e faixas pedidos. Os parâmetros foram encontrados pelo nome (o `seq.timebase` é 10584000000 ticks/quadro em 24 fps). Durações nativas:
  Vinheta 11,21 s, Lettering 8,33 s, Caixa 10,33 s, Titulo 8,33 s. Os clipes MOGRT também trazem áudio (A1).
  ❌ **O texto não mudou** (os 4 continuaram com o texto padrão). Causa provável: ao passar o código no `bt.body` do BridgeTalk,
  as barras invertidas foram duplicadas (o `"\n"` saiu literal no log), o que quebrou as regex. **Correção:** o `bt.body` agora só faz
  `$.evalFile(...)` de `Videos_CT/scripts/premiere_atual.jsx`. O runner do AE é fixo, e só o arquivo `premiere_atual.jsx` é trocado.
  ✅ **Diagnóstico (12/11/2026): os 4 métodos trocaram o texto na tela.** O Premiere 27 tem `JSON` nativo no ExtendScript.
  **Método padrão:** `o = JSON.parse(p.getValue()); o.textEditValue = texto; o.fontTextRunLength = [texto.length]; p.setValue(JSON.stringify(o), true)`.
  A string simples também funciona, mas troca o JSON por texto puro e perde as informações de fonte, por isso deve ser evitada.
  Quebra de linha = `\r`.
  **Cuidado:** o `Titulo.mogrt` é de **uma linha só**. Com duas linhas, o texto se sobrepõe. Nos demais, a quebra funciona.
- **Painel CT (CEP), criado em 12/11/2026, substitui o caminho pelo AE.** Ainda não foi testado no Premiere.
  - **Código:** `Videos_CT/painel_CT/` (`CSXS/manifest.xml`, `index.html`, `js/painel.js`, `jsx/ct.jsx`).
  - **Instalação:** junction `%APPDATA%\Adobe\CEP\extensions\br.ct.painel` → `painel_CT` (`instalar_painel.ps1`). O PlayerDebugMode
    já estava ligado em todos os CSXS da máquina. Para abrir: *Window › Extensions › CT*.
  - O `ct.jsx` é recarregado com `$.evalFile` a cada clique, então mudanças nele valem sem reiniciar. Mudanças no HTML/JS pedem que o
    painel seja fechado e reaberto.
  - **Botão 1:** importa o XML e abre a sequência nova (`app.project.importFiles` + `openSequence`).
  - **Botão 2:** lê o `<video>_graficos.json` e aplica na sequência ativa. Formato:
    `{pastaMogrt, faixaAudioPadrao, graficos:[{mogrt, inicio(s), fim(s, opcional), faixaVideo(1..), faixaAudio(opcional), textos:{campo:texto}}]}`.
    O `\n` no texto vira `\r`. As faixas que faltam são criadas pelo QE DOM (`qe.project.getActiveSequence().addTracks`), o fim do clipe é
    ajustado com `item.end = Time`, e ambos ainda precisam ser testados.
  - Exemplo para teste: `Videos_CT/scripts/teste_graficos.json`.
  - ✅ **Testado em 12/11/2026:** os 4 MOGRTs entraram com texto (inclusive acentos), a V4 foi criada pelo QE DOM e o `item.end`
    encurtou o lettering para 13 s. O áudio dos MOGRTs foi para a `faixaAudioPadrao` (A4).
  - **Janela de arquivos:** o usuário prefere a do Windows (tema escuro), aberta pelo `File.openDlg` do ExtendScript, à do
    `cep.fs.showOpenDialogEx`, que é branca e antiga. Enquanto essa janela está aberta, o Premiere **trava a fila do evalScript**, e ela
    pode abrir atrás do Premiere. Por isso o painel desativa os botões e avisa sobre o Alt+Tab.
- **Projeto CAP_gr_01 (14/11/2026):** `Videos_CT/Projetos/CAP_gr_01/`, com o projeto `CT_CAP_gr_01.prproj` (sequências
  `video_0X decupado` 4K, mais a `template_ct` 1080p).
  - **Transcrições:** ficam DENTRO do .prproj, em `ExternallyProvidedTranscriptDocument/TranscriptData` (flatbuffer em base64,
    uma por vídeo original, com tempos da mídia de origem). Tabela de palavra = [offset do texto][confiança float][início int64
    ticks][duração int64 ticks]. Extrator: scratchpad `transcr.ps1`, que filtra lixo e tempos acima de 4 h.
  - **template_ct (lida do .prproj):** Vinheta-sem_logo de 0 a 5,005 s na V3; Transicao_cima em 3,904 s (V4 + áudio); trilha
    lose-51465 na A3, que abaixa de 0 dB para −30 dB entre 5,14 e 6,94 s (prproj 0.1778→0.00557; no XML, 1→0.0313), com Constant
    Power no fim; Transicao_cima em (fim − 1,101 s); vinheta_final (5 s) logo após o fim do conteúdo. Depois de 462 s há só
    exemplos (BG + transições, letterings). Os assets ficam em
    `C:\Users\gabri\Projetos\Projetos Premiere\Projetos CRD\CT\template_ct\`.
  - **Gerador:** `Videos_CT/scripts/gerar_video_ct.ps1 -Plano <video>_plano.json` clona os clipitems do `Videos_CT/video_01.xml`
    (referência validada) e grava o XML + `_relatorio.txt` em `CAP_gr_01/sequencias/`. Os MOGRTs vão no `<video>_graficos.json`
    (Painel CT). O painel agora aceita `movimento:{escala,posicao:[x,y]}` e `tamanhoFonte`, ainda não testados.
  - ⚠️ **No `<transitionitem>`, o Premiere usa `pproTicksIn/Out` (quando existem) e ignora `start/end`.** A transição da trilha clonada
    da referência caiu no lugar antigo. O gerador agora reescreve os ticks (`Transicao` em gerar_video_ct.ps1).
  - **Padrões que o usuário definiu no video_01_CT (14/11):** Cross Dissolve de 12 quadros na entrada e na saída de cada B-roll
    (`brollDissolveQuadros`); CaixaLateral-direita com Motion Position 0.822396:0.414815 (1579,448) e Scale 85 (desde 19/11/2026; antes 0.790625:0.5 e 102.176); texto da caixa com uma
    linha em branco entre as frases.
  - **Áudio da fala:** a cadeia DeNoise → DeReverb → Dynamics Processing → Vocal Enhancer → Hard Limiter ×2 (Essential Sound "dialog")
    não passa pelo XML. Ela foi extraída do .prproj para `Videos_CT/scripts/audio_fala_preset.json` (valores normalizados). O bloco 3
    do Painel aplica a cadeia com o QE DOM (`addAudioEffect`) e depois faz `setValue` nos parâmetros. **Ainda não foi testado**: conferir no
    log se o valor normalizado é aceito.
    ✅ **Teste (14/11):** o valor normalizado é aceito. O áudio ficou mudo porque **o .prproj omite os parâmetros que valem 1.0**:
    o `Location6` do Dynamics ficou no padrão de efeito novo (0.5), a curva dobrou e cortou o som. **Regra: parâmetro float sem
    `StartKeyframe`/`CurrentValue` no .prproj vale 1.0.** O preset foi corrigido (Location6 e Spline Curves = 1, entre outros), e o bloco 3
    agora reaplica os parâmetros em clipes que já têm a cadeia.
    ✅ **Validado em 14/11:** depois da correção, o áudio da video_01_v2 ficou igual ao tratado ("funcionou perfeito").
  - **Zooms nos cortes (video_01_v2, ajustados pelo usuário):** feitos com o efeito **Transform** (AE.ADBE Geometry2, que não passa
    pelo XML), com 2 keyframes de Scale Bezier no in/out do clipe (os tempos dos keyframes no .prproj são da mídia de origem).
    Ciclo: in 100→105, out 120→115, nenhum, in 100→110, out 120→115, e repete. No painel fica no bloco 2, via `zoomPadrao` no JSON
    de gráficos (QE `addVideoEffect` + `addKey`/`setValueAtKey`/`setInterpolationTypeAtKey(5)`).
    1º teste (14/11): o QE adicionou o Transform **legado** (`AE.ADBE Geometry`, e não o Geometry2 dos presets), mas sem keyframes,
    porque o parâmetro se chama **"Scale Height"** e não "Scale". Agora há um botão "Só os zooms".
    2º teste: animar só o Scale Height **esticou só a altura** (no Transform legado, Uniform Scale vem desligado). Agora o painel liga
    "Uniform Scale" quando ele existe e anima Scale Height **e** Scale Width com os mesmos valores.
    ❌ Na prática, só o 1º corte animou com o Transform **legado** inserido pelo QE. O usuário aplicou os presets à mão: eles usam o
    Transform **Geometry2** (parâmetro "Scale", InstanceName = nome do preset), e o QE não dá acesso a ele (`getVideoEffectByName("Transform")`
    devolve o legado). **Nova abordagem:** animar **Motion > Scale** do próprio clipe (escala = base 50 × valor/100), que dá o mesmo
    zoom pelo centro. Ainda não foi testado.
    **Ciclo confirmado pelo usuário:** Zoom In Lento (100→105), Zoom Out Lento (120→115), nada (respiro), Zoom In (100→110),
    Zoom Out Lento (120→115), e repete. Cada zoom ocupa a duração inteira do corte.
    **Presets do usuário** (OneDrive\Documents\Adobe\Premiere Pro\27.0\Profile-Gabriel\Effect Presets and Custom Items.prfpset, XML,
    Type 0 = keyframes esticados no clipe): Zoom In Lento 100→105, Zoom Out Lento 120→115, Zoom In 100→110, Zoom Out 120→110,
    todos Transform (Geometry2) com Shutter Angle 0.
  - **Enquadramento (14/11):** o usuário enquadrou as 6 `video_0X decupado` (sequências 4K) com Scale 113% e Position 0.5638:0.5.
    Na sequência 1080 isso vira Basic Motion scale **56.5**, center **(0.031901, 0)**. O zoom do painel parte da escala atual do clipe.
  - **Cor no Premiere 2027:** fica no novo **Color Mode**. No .prproj aparece como `CompoundComponent` → `CompoundComponent` →
    `AE.ADBE Color And Contrast` (Exposure, Saturation, Contrast, Pivot, Black, Temperature, Tint, faixas de luminância…). Também
    surgem `AE.ADBE Color Texture`, `Color Shift` e `Unsharp Mask2`. **Não temos como colocar isso pelo XML nem pelo script** (não
    passou em nenhum teste, e o QE não expõe o efeito). Por enquanto: Paste Attributes manual, só do efeito de cor, logo depois do bloco 1.
  - **Respiro inicial:** o usuário alongou o 1º corte da decupagem (in 23.824 → 22.489). Por isso todos os tempos depois dele
    andam +1,335 s.
  - **Edição final aprovada (video_01_v5, projeto `Videos_CT/Projeto final/CAP_gr_01_v4`, 14/11):** o usuário fez os zooms à mão
    (**zooms saem do fluxo automático**); moveu a ilustra_02 para casar com a fala ("o profissional de PCP" = pessoa com tablet);
    Lettering-esquerda com Motion escala 70, posição 0.199467:0.275907 e Cross Dissolve de saída (~11 quadros), com fade no áudio do MOGRT.
    O painel aplica `dissolveSaida` via QE `addTransition` (**ainda não foi testado**).
  - **Vídeos 02–06:** pacotes de dados (`sequencias/pacotes/video_XX_pacote.txt`, gerados por `scripts/montar_pacote.ps1`) e regras
    em `scripts/REGRAS_EDICAO_CT.md`. Transcrições: video_02=blob5, 03=blob4, 04=blob3, 05=blob2, 06=blob1 (na ordem dos
    TranscriptData do .prproj).
  - **Revisão do usuário no video_02_v1 (13:09, CAP_gr_01_v4):** o Cross Dissolve de saída nos letterings entrou (~10 quadros na
    V5), então o `addTransition` do QE funciona. O usuário tirou ~6 s dos cortes dentro da sequência, e as ilustras andaram junto (as
    posições relativas à fala ficaram como planejadas). No lettering de 1 linha ele baixou a fonte para ~36 e desceu o texto
    (Posicao Y 196). Nos de 2 linhas, usou Y ~146. Encurtou um lettering para ~2 s e pôs zoom numa ilustra (gosto pessoal, não é regra).
    A trilha que ele ajustou no fim deve ser ignorada: vale a emenda do gerador.
  - **Trilha emendada (14/11):** vídeos maiores que a música (193,5 s) usam trechos como na template_ct: o 1º vai de 0 a 143,977 s,
    e os seguintes começam em 11,979 s da música, com até 168,035 s cada (estica se o último trecho fosse menor que 20 s). Há crossfade
    `center` de 30 quadros (start/end = −1 e in/out com a sobra de 15 quadros, cutPointTicks = 15 quadros), e os keyframes de nível
    ficam em tempo da mídia (`when` = quadro da música, confirmado no export: clip com in=200 tem whens 0,200,…). **Ainda não foi
    testado no Premiere.**
  - **Log do painel** é gravado também em `Videos_CT/scripts/painel_log.txt` (cep.fs). Leia esse arquivo em vez de pedir print.
  - **Pico da fala ≤ −3 dB (14/11):** fica 1 só Hard Limiter (o do usuário: Input Boost 0.6865), com Maximum Amplitude **0.97**.
    Escala presumida de −100 a 0 dB, já que −0,1 dB (padrão) = 0.999. **Conferir no Effect Controls se aparece −3 dB.** O 2º Hard Limiter
    vai para Bypass (`desativarExtras`).
  - **DeReverb removido** do preset de áudio pelo usuário (14/11). O bloco 3 coloca Bypass nele (`desativar`) em clipes que ainda o têm.
  - **Lettering-esquerda:** o texto fica centralizado no círculo com `Posicao` = 491,151 (normalizado 0.420377,0.221408 no quadro de
    1168×682).
  - **Fluxo completo validado (video_01_v2):** bloco 1 (XML) → bloco 2 (gráficos) → bloco 3 (áudio da fala). Ficam manuais só a cor,
    as transições do Animation Composer e o volume do áudio dos MOGRTs.
  - O painel agora também encurta o áudio vinculado do MOGRT ao ajustar `fim` (antes, o áudio ficava com a duração cheia).
  - **Ilustras:** todas 1920×1080 (exceto video_05/ilustra_04, 1920×1010, e video_06/ilustra_09, 2048×1080). Duração e fps foram
    lidos pelo Shell (`System.Media.Duration`, `System.Video.FrameRate`).
- Os .mogrt do CT (Lettering-esquerda, CaixaLateral-direita, Titulo, Vinheta-sem_logo) **não estão** em
  `%APPDATA%\Adobe\Common\Motion Graphics Templates`. Lá só há `lettering.mogrt`, `Vinheta-titulo.mogrt` e `scTech_VinhetaAssunto.mogrt`.

## Pontos a validar em vídeo (primeiro teste)
- O formato de `<video><track><clipitem>`: `<file>` com `<media><video>` e `<audio>`, `<link>` entre o vídeo e o áudio do mesmo arquivo,
  `<sourcetrack>` e `pixelaspectratio`.
- Transições de vídeo (`Cross Dissolve`, `Dip to Black`) e seus `effectid`.
- Movimento, escala e opacidade (`Basic Motion`, `Opacity`): se o Premiere importa os parâmetros e os keyframes.
- Imagens paradas, como PNG e JPG, e sequências de imagem.
- Mídia com fps diferente do da sequência, como 29,97 e 30, e a flag `ntsc`.
- Textos e legendas: provavelmente **não** entram pelo XML. Uma alternativa a testar é um `.srt` importado à parte.

### Painel CT 1.2.0 (14/11/2026)
- O bloco 1 organiza o projeto depois de importar o XML (`ct_organizarPastas`). A sequência fica na raiz, as ilustras vão para `Ilustras`, mp3/wav para `Áudios`, Transicao_cima e vinheta_final para `Transições` e o vídeo da câmera para `Vídeos`. Pastas que já existem na raiz são reaproveitadas, e a pasta vazia criada pelo XML é apagada. Usa `moveBin`, `createBin` e `deleteBin`. Ainda não foi testado no Premiere.
- O bloco 4 troca a fonte do campo `Textao` em todas as sequências (`ct_trocarFonte`). Painel 1.4.0: a caixa lateral usa Barlow-Regular por padrão (`CT_FONTE_PADRAO`), e o bloco 4 tem um campo de fonte. A Barlow foi instalada para todos os usuários em 14/11. Antes disso, o Premiere mostrava [Barlow-Bold] nos textos nativos e desenhava com outra fonte.

### Caixa da referência e MOGRT feito no Premiere (14/11/2026)
- Na referência template_ct, a caixa de lista não é o texto do MOGRT. Ela é feita de uma caixa de fundo (`CAIXA DE TEXTO_LETTERING_branca.mov`, 811×1057, 10,34 s, qtrle com alfa, à esquerda em Motion 0.2073:0.4806) e de 4 clipes de texto nativo (`AE.ADBE Graphic Group` + `AE.ADBE Text`), um por faixa (V5–V8). Os textos ficam em Barlow-Bold, tamanho 70, cor #212121, com espaço vertical de 0,1318 entre eles, e terminam todos juntos.
- Um .mogrt exportado do Premiere (`authorApp: ppro`) traz um `project.prgraphic` (um zip com um mini .prproj). O `definition.json` expõe só o `TextLayer` (tipo 6), sem permitir editar a fonte, e grava a posição Vector Motion do clipe de origem. A cor fica nos últimos 3 bytes do flatbuffer do `Source Text` (`21 21 21`).
- No painel 1.5.0 o `ct_caixaTextos` montava essa estrutura e funcionou, mas o usuário pediu para remover (painel 1.6.0). Ele só queria a fonte correta, mantendo a CaixaLateral com o campo Textao.

### MOGRTs originais da biblioteca (14/11/2026)
- A biblioteca CC "Cursos-Tecnico-video" (`%APPDATA%\Adobe\Creative Cloud Libraries\LIBS\…\d1d982a1…\manifest`) traz os MOGRTs originais. Os arquivos dos componentes não ficam guardados no PC, só a lista. Os mesmos `.aegraphic` estão em `template_ct\Motion Graphics Template Media\<capsuleID>\`.
- Os `.mogrt` de `Videos_CT\MOGRT` foram remontados com esses originais. Cada um tem o `definition.json` (os IDs dos controles conferem com o .aep original) + o `project.aegraphic` original + os thumbs, e o `capsuleID` é o original. Esse capsuleID é o nome da pasta em Motion Graphics Template Media e o `MogrtIdentifier` do clipe: Caixa `b8f74fb4…`, Lettering `ad2b0dc5…` (o que o template usa), Titulo `f027f595…`, Vinheta `a5c10a20…`. As reexportações antigas do AE "(converted)" estão em `MOGRT\_reexportados_AE`. Ainda não foi testado no Premiere.
- Os itens de vídeo e áudio da biblioteca (Transicao_cima, lose-51465, CAIXA DE TEXTO_LETTERING_branca/cinza) também estão no manifest, mas só existem no PC quando foram usados num projeto (`Stock and CC Libraries Downloads`).

### Fonte errada no Premiere: causa e solução (14/11/2026)
- Sintoma: o menu de fonte do MOGRT mostrava "Abolition", que é a primeira fonte da lista, e os textos nativos apareciam como "[Barlow-Bold]", desenhados em fonte condensada só em maiúsculas. O render do MOGRT feito pelo motor do After Effects saía certo.
- Causa: a Barlow estava **ativada no Adobe Fonts** e também **instalada no Windows**. Por causa dessa duplicata, o Premiere escondia a Barlow Regular e a Bold.
- Solução: remover a família no Creative Cloud (Fontes adicionadas › Barlow › ⋮ › Remover), apagar `%LOCALAPPDATA%\Adobe\TypeSupport\AdobeFnt22.lst` e `CS6\AdobeFnt_OSFonts.lst` e reabrir o Premiere. Confirmado pelo usuário: o menu passou a mostrar Barlow / Regular.

### Transcrição de sequência e ilustras em imagem (17/11/2026, MCSGQ_GR01)
- Quando o usuário transcreve a **sequência decupada** no Premiere (Text › Transcript › Transcribe), a transcrição fica no MasterClip da sequência, já no tempo da decupagem. `scripts/extrair_transcricoes.ps1` gera `palavras_<nome>.tsv`. O `montar_pacote.ps1` aceita `-Raiz`, `-PastaOriginais` e `-TranscricaoDaSequencia`, e nesse caso usa t = 5,005 + t_seq.
- O gerador `gerar_video_ct.ps1` agora aceita imagem parada (jpg/png/psd/ai) no broll. Ele copia o `clipitem-24`/`file-12` do export de referência (rate 24/FALSE, in 86400, duração 1036800, pproTicks a 10584000000 por quadro). Basta `largura` e `altura`. As imagens .ai entram pelo ArtBox. Ainda não foi validado no Premiere.