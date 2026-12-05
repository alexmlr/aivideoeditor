# Plataforma de decupagem do CT: aprendizados e estado atual

Este arquivo resume tudo o que foi decidido e aprendido na construção do protótipo **"Protótipo Assistente Edição"**
até 29/11/2026. Leia antes de continuar o projeto numa conversa nova.

## 1. Objetivo
- A plataforma roda no navegador e tem **duas partes**:
  - uma parte pesada e estratégica, num servidor nosso (chaves, IA, modelos de letterings, trilhas e vinhetas);
  - uma parte leve, no PC do editor (vídeo, prévia, cortes e edição).
- O editor envia o vídeo bruto e a ferramenta **decupa pela transcrição**: sugere cortes, blocos, letterings e inserts.
  O editor revisa e o resultado sai para o **Premiere**.
- Premissas:
  - nada é instalado nos PCs do SENAI;
  - o mínimo de processamento fica no servidor;
  - **o vídeo nunca sai do PC do editor**: só o áudio vai para a transcrição e só o texto vai para a IA.

## 2. Arquivos
Tudo fica em `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\`.

| Arquivo | Para que serve |
|---|---|
| `prototipo/index.html` | O app inteiro: HTML, CSS e JavaScript puro, sem framework e sem etapa de build |
| `prototipo/lib/mediabunny-1.66.5.min.js` | Cópia local da Mediabunny (lê o vídeo, extrai o áudio, faz a cópia leve da prévia) |
| `prototipo/letterings/*.jpg` | Frames tirados dos MOGRTs do CT, usados como miniatura |
| `prototipo/trilhas/ct-trilha.mp3` | 45 s da trilha CT (lose-51465), usada na prévia |
| `prototipo/motion.js` + `prototipo/motion_som.js` | Etapa Motion (templates em Canvas, gizmo, IA, export .mov) e os efeitos sonoros (Web Audio → WAV) |
| `prototipo/youtube.js` | Inserts do YouTube **só Creative Commons** (busca, prévia sincronizada, download do trecho no export); ver seção 6 |
| `abrir_plataforma.ps1` | "Servidor" local em http://127.0.0.1:8765/ (PowerShell + .NET HttpListener). Rotas `GET /chaves` e `POST /exportar` |
| `Abrir Plataforma.bat` | Abre com dois cliques; há um atalho **"Plataforma de Decupagem"** na Área de Trabalho (OneDrive\Desktop) |
| `salvar_chaves.ps1` + `Salvar Chaves.bat` | Guardam as chaves criptografadas com DPAPI em `%APPDATA%\PlataformaDecupagem\chaves.json` |
| `LEIA-ME.md` | Passo a passo de uso |

- O esboço visual publicado (artifact) está em https://claude.ai/artifact/WD1zgX8QRkqpERCWikadBj. É só uma maquete, não é o app que funciona.
- Os `.ps1` precisam ser salvos em **UTF-8 com BOM**: o PowerShell 5.1 lê sem BOM como ANSI e estraga os acentos.

## 3. Fluxo do app: 4 etapas (Upload, Cortes, Validação, Inserts; a Validação está descrita no fim desta seção)
1. **Upload do vídeo** (tela inicial)
   - Escolha do idioma da fala, de quantas pessoas falam e campo **Chaves**: ElevenLabs, Anthropic/OpenRouter, Pexels (desativado) e Pixabay.
   - As etapas de processamento aparecem com barra de progresso:
     1. **Lendo o vídeo**: duração, resolução, fps e um frame, pela tag `<video>` + Canvas, com a Mediabunny de reserva.
     2. **Extraindo o áudio**: a Mediabunny gera um WAV pcm-s16 mono de 16 kHz (6:40 vira 13 MB em cerca de 3 s).
     3. **Transcrevendo**: ElevenLabs `POST /v1/speech-to-text`, `model_id=scribe_v2` (com `scribe_v1` de reserva), `language_code` pt/en/es,
        `diarize`, `timestamps_granularity=word` e `tag_audio_events`.
     4. **Decupando com IA**: Claude Opus 5.5 com saída estruturada em JSON (titulo, blocos, cortes, avisos, sugestoes).
   - Se a pessoa não insere chaves, a edição abre com o roteiro de exemplo (CNC).
   - Os botões "Tentar de novo" e "Continuar sem a IA" retomam o processo sem refazer a transcrição.
2. **Cortes**: só a prévia e o texto.
   - Clicar numa palavra corta só ela; arrastar corta várias; clicar no espaço vazio da fala corta a fala inteira.
   - **Respiro**: −/+ 3 quadros (Shift: 15) antes e depois de cada trecho, de −15 a +90 quadros. Layout (01/12): "Respiro antes [+] n [−]" à esquerda e "[−] n [+] Respiro depois" na lateral direita (o + fica do lado para onde a fala cresce). Ao ajustar, toca a versão cortada do início da fala e segue tocando.
   - **Respiro padrão CT** (01/12): toda fala já começa 3 quadros antes da primeira palavra mantida (`RESPIRO_BASE_INI_F` em `keptGroups`), para o corte não ficar seco. É regra fixa do código, não pedido à IA; o "Respiro antes" mostrado ao usuário começa em 0 e soma a partir disso.
   - **Layout expandido (01/12, opção A escolhida pelo usuário entre 4)**: botão ⤢ no canto inferior direito do preview (`#bExp`, só acima de 1100px; um MutationObserver o recoloca quando o conteúdo do `#prev` é trocado). No expandido a linha do tempo é mais baixa (faixa 28 px, etiqueta do tempo ao lado da cabeça da agulha) e o preview usa `100vh - 690px`.
     Classe `expandido` no `#view-ed` (+ `ct-exp` no body): preview à esquerda e, numa coluna de 330 px à direita dele, tempo,
     Tocar/Do começo, zoom, resumo e Validar/Exportar (os cartões `.cutcard`/`.inscard` são movidos para `.expslot` dentro do
     cartão do preview e voltam ao lugar ao reduzir); linha do tempo na largura toda (faixa 40 px); roteiro embaixo (sem
     cabeçalho ÁUDIO e rodapé). Some o hero e o título. Vale nas duas etapas; a escolha fica em `localStorage` `ct-expandido`.
     Em 1920×1190: preview 836×470, linha do tempo 120 px, roteiro ~363 px.
   - **Play da fala (▶ tempo)**: toca a versão cortada (pula palavras removidas) e segue para as falas seguintes; numa fala cortada inteira, toca o trecho original e para. Tocar/Pausar é um botão só que alterna.
   - Há um resumo dos cortes e o botão **Validar cortes e ir para a edição**.
3. **Edição**: aparece **só o texto mantido**. Falas e pausas cortadas, palavras cortadas e blocos vazios ficam escondidos.
   - Coluna Vídeo: Apresentador em tela, envio de imagem ou vídeo, busca no Pixabay e lettering (Lettering-esquerda ou CaixaLateral-direita), com campo de texto.
   - Biblioteca no estilo Canva, com abas Letterings, Trilhas e Vinhetas.
   - Interruptor "Tratar áudio" e botão **Exportar XML** (baixa o XML; sem campo de pasta).

**Atualização de 01/12/2026:**
- A etapa 3 passou a se chamar **Inserts**, e a coluna esquerda tem o mesmo layout e a mesma proporção dos Cortes:
  prévia, linha do tempo com zoom e um cartão de resumo (inserts, enviados, do banco, Tratar áudio e Exportar XML).
- Na coluna Vídeo, cada fala tem só um **+ Inserir imagem ou vídeo**, com as opções "do computador" ou "banco de vídeos (Pixabay)".
  **05/12 noite — Faixa dos inserts na linha do tempo (pedido do usuário: "como a timeline do Motion").**
  - **Função e dados:** `pintaInsLane`, chamada em `times()`, desenha `.inslane` com um bloco por insert. Grava
    `it.v.ini/fim` (tempo original, dentro do mantido, via `ed2src`), que a prévia (`pintaInsert`) e o XML (`seqDe` no
    `exportar`) já usavam.
  - **Arrastar e redimensionar:** arrastar o bloco move o insert. Clicar seleciona, mostra as alças, leva a agulha e
    rola o roteiro; as alças mudam começo e fim (mínimo 0,5 s).
  - **Limites:** um insert não passa por cima do vizinho (testado: para no fim do anterior).
  - **Nos Inserts:** a faixa de inserts é a alta (48 px) e a do vídeo fica fina (16 px), como no Motion. O verde que
    pintava o insert na barra do vídeo saiu nos Inserts e no Motion (continua nas outras etapas).
  - **No Motion:** são três faixas — motions em cima, em evidência (48 px); inserts no meio (32 px, cor apagada,
    também editável); vídeo embaixo.
  - **Cores:** YouTube aparece em vermelho claro nos Inserts.
  - **05/12 noite — O preview respeita o que veio das etapas anteriores (pedido do usuário):** no Motion, os inserts
    (enviados, banco e YouTube) aparecem no play.
    - `pintaInsert` vale para `ed` e `mo`; o CSS que escondia `.insov` e `.ytov` no Motion saiu.
    - Ordem das camadas: vídeo → insert (z 2) → legenda e motions (z 3) → gizmo (z 4).
    - No Motion os inserts não pegam o clique (`pointer-events:none`).
  ~~Quando há sugestão da IA, aparece o botão "buscar".~~ **05/12 noite: as sugestões ("✦ Sugestão: … buscar") saíram da
  tela a pedido do usuário.** O dado `it.sug` / `it.kw` continua sendo gerado, mas não é mostrado; não reintroduzir. Um insert escolhido mostra a miniatura e os botões Trocar e Remover.
- Os seletores de lettering e a biblioteca (Letterings, Trilhas, Vinhetas) estão **escondidos**, não apagados, à espera de uma etapa própria.
- Visual da etapa Cortes:
  - falas cortadas em "cinza apagado" (tokens `--cortado-*`); o vermelho fica só para erros;
  - tesoura por fala;
  - linha do tempo de 46 px igual nas duas etapas, em lilás, com marcas cinza nos cortes;
  - agulha fina e controle de Zoom (até cerca de 5 s na tela, Ctrl + roda do mouse);
  - botões retangulares Tocar/Pausar/Do começo.

As etapas compartilham os mesmos dados. Voltar aos Cortes e devolver um trecho faz ele reaparecer na Edição, e as escolhas feitas na Edição são mantidas.

**Atualização de 01/12/2026 (tarde): 4 etapas — Upload → Cortes → Validação → Inserts**
- **Roteiro (opcional) no upload**: campo para colar o texto ou enviar arquivo (`.txt`, `.md`, `.docx`, `.srt`, `.vtt`), na coluna de
  opções. O `.docx` é lido no navegador sem biblioteca (`lerDocx`: zip → `word/document.xml` com `DecompressionStream('deflate-raw')`).
- **Botão Enviar** (01/12): soltar o vídeo só lê o arquivo (miniatura, duração, resolução). Áudio, transcrição e IA começam
  quando a pessoa clica em **Enviar** (`startUpload(file,true)`), para dar tempo de colar o roteiro.
- A caixa do roteiro (02/12) fica na coluna da direita, entre "Pessoas falando" e "Blocos", e aceita arrastar o arquivo;
  os botões (Enviar / Ir para os cortes / Tentar de novo) ficam no fim dessa coluna e só aparecem depois de escolher o vídeo.
  Na coluna da esquerda: painel de enquadramento em cima e quadrinhos dos vídeos embaixo.
- **Inserts: selecionar palavras para buscar no banco** (01/12): clicar/arrastar sobre as palavras (como nos Cortes) marca `.wsel`
  (`it.sel`, um Set de índices). Na coluna Vídeo aparece "Palavras selecionadas" + **Buscar vídeo** e **Limpar**. A busca usa
  `termoBusca()` (tira palavras de ligação, até 6 palavras) com `lang=pt` no Pixabay; se não achar, tenta as 2 palavras mais
  longas e depois a mais longa (`v.pt`, `v.qUsada`).
  - **Atualização (01/12): IA antes da busca.** "Buscar vídeo" chama `termoComIA()` → `claudeJSON()` (chamada curta sem
    streaming, Claude Opus 5.5 com effort `low` e saída JSON; OpenRouter `anthropic/claude-opus-5.5`), com a fala inteira, o
    bloco, o título e a seleção. Volta `termo_en` (2-3 substantivos visuais em inglês), `alternativas` (mais amplas) e
    `cena_pt`. Cerca de 3 s; resultado em cache por seleção. Sem chave/erro → busca em português (como antes).
  - **Insert só sobre as palavras selecionadas (01/12)**: o insert guarda `ini`/`fim` (tempo original da 1ª e da última
    palavra selecionada; `selRange`). `insRange(it)` = esse trecho, ou 3-4 s do início da fala para inserts sem seleção.
    Linha do tempo: a fala fica lilás e o verde (`.tseg.ins`) cobre só o trecho. Prévia: `pintaInsert()` (no `playerStep`)
    põe o vídeo/imagem do insert (`.insov`) por cima do apresentador só enquanto a agulha está no trecho, sincronizado
    (insert mudo, áudio do apresentador); fora dele volta o vídeo normal. Clicar na miniatura leva a agulha ao início do
    trecho (`verInsert`). Exportação usa o mesmo trecho. Vídeos enviados guardam `v.url` (object URL) para tocar na prévia.
  - `pixHits` só fica com vídeos cujas tags têm ≥2 palavras da busca (ou todas, se 1-2), ordenados pela nota; senão tenta
    a próxima alternativa. Motivo: o Pixabay devolvia vídeos que batiam com uma palavra só (ex.: "running").
- **Switch "Sugerir separação em blocos"** (upload, coluna de opções; `#blocosAuto`, salvo em `localStorage` `ct-blocos`):
  desligado, `montar()` ignora os blocos da IA e fica um bloco só ("Início"). A IA continua devolvendo os blocos.
- **Áudio da voz no XML (02/12):** a plataforma não escolhe o formato do áudio, quem decide é o gerador
  (`gerar_video_ct.ps1`). Desde 02/12, 13:26, o padrão do gerador é a voz **igual ao original**: clipe estéreo L+R, sem a
  etiqueta "Ch. L (1)", num par explodido A1/A2 que o Premiere junta numa faixa só. Ver `Videos_CT/scripts/REGRAS_EDICAO_CT.md`.
  - Conferido regenerando o `video_06` exportado pela plataforma: 24 clipes `stereo` em A1 (canal 1) e A2 (canal 2), nível 1
    (sem o +3 dB).
  - A plataforma não manda `audioMono`. Para voltar ao modo antigo (canal 1 mono + 3 dB), mandar `camera.audioMono: true`.
  - Ainda falta o usuário validar no Premiere.
- **Seletor "Motor da transcrição" (02/12, etapa 1, abaixo de Blocos)**: `#motorTr` com Scribe v3 · novo, Scribe v2 · padrão e
  Scribe v1, salvo em `localStorage` `ct-motor` (`motorAtual()`, padrão `scribe_v2`).
  - Os três responderam 200 com a chave do usuário em 02/12.
  - O motor entra na chave do cache da transcrição, então trocar de motor transcreve de novo.
  - Trocar depois de já transcrito limpa `f.tr` e mostra o botão "Transcrever de novo com o …".
  - Se o motor escolhido der 422 de modelo, cai para o anterior: v3 → v2 → v1.
- **Campo "alvo" dos blocos removido (02/12)**: o cabeçalho do bloco mostra só a duração ("217 s"). O total também não
  mostra mais alvo. O campo `it.alvo` ainda existe nos dados, sem uso.
- **"Tratar áudio" saiu dos Inserts** (01/12, volta depois): o interruptor está escondido (`hidden`), o resumo tem 3 números
  e o plano exporta `plataforma.tratarAudio: null`.
- **Exportação só com o vídeo decupado (02/12)**: `SOMENTE_VIDEO=true` no `index.html` → plano com `somenteVideo: true`
  e `inicioConteudo: 0`; sem gráficos (vinheta de abertura, letterings), sem `_graficos.json`. O gerador
  (`gerar_video_ct.ps1`) com `somenteVideo` pula transições, vinheta final e trilha (o uso normal do CT não muda).
  Sai só o apresentador cortado (V1 + A1) e os inserts enviados (V2). Trilha, vinhetas e áudio voltam numa etapa própria.
- **Baixar vídeos do banco (02/12, lugar provisório: cartão dos Inserts, abaixo do Exportar XML)**: o usuário escolhe a pasta do
  projeto do Premiere (`showDirectoryPicker`, Chrome/Edge) e a página cria `inserts/` dentro dela e grava
  `pixabay_<id>_<termo>.mp4` (variante ≥1920 px; o CDN do Pixabay aceita fetch do navegador). Sem a API de pastas, baixa
  para Downloads e pede para mover. `v.arquivo` guarda id/nome/tamanho; na exportação, esses inserts entram no XML como
  B-roll (o servidor local acha pelo nome + tamanho); os não baixados ficam fora com aviso. Testado ponta a ponta.
- **Layout para vídeo vertical (02/12; usuário escolheu P2 com o vídeo à esquerda + G1)**: se `vid.h > vid.w`
  (`ehVertical`), `#view-ed` ganha a classe `vertical` e `arrumarLayout()` move peças (com marcadores para voltar):
  Tocar/Do começo, zoom e linha do tempo vão para uma faixa na largura toda embaixo (`.vstrip`, botões redondos à
  esquerda da linha do tempo). Normal: vídeo 9:16 à esquerda com o resumo + Validar/Exportar embaixo dele, texto à direita.
  Expandido: vídeo na altura toda à esquerda, texto à direita e o resumo numa barra embaixo do texto (`.vside`).
  `arrumarLayout` também faz o posicionamento do expandido horizontal (`.expslot`). Conferido em 1920×1190 nas 3 etapas.
  **Falta:** o XML ainda sai numa sequência horizontal 1920×1080 com a escala da câmera calculada para 4K horizontal;
  decidir 24 fps (padrão dos verticais) ou 29,97.
- **Vídeo gravado em partes (02/12)**: o upload aceita um ou mais vídeos (`escolherVideos`, ordem inicial pelo nome com
  números naturais; dá para subir/descer antes de Enviar). Cada arquivo é uma "fonte" (`fontes[]`, `vid = fontes[0]`).
  Todas vivem numa **linha de tempo virtual única T**: a parte k começa em `off` = soma das anteriores + 2 s de intervalo
  (`GAP_PARTES`). Falas, palavras, cortes, respiro e inserts continuam em T; só a prévia e a exportação traduzem.
  - Áudio e transcrição por parte (cache de transcrição por arquivo); a decupagem é **uma chamada só** com todos os
    trechos, com cabeçalho "--- Parte N (arquivo) ---" e tempos locais; o cache da decupagem usa o hash das chaves das partes.
    Itens guardam `parte`. Pausas nunca atravessam de um arquivo para outro.
  - Prévia: `PV` (`criarPV`) = um `<video>` por parte, só o atual visível; `currentTime` lê/escreve T e troca de arquivo
    sozinho; no fim de um arquivo segue para o próximo trecho (`fimDaParte`). `videoPrincipal()` devolve o PV.
  - Cortes: cartão "Ordem das partes" (↑↓) → `aplicarOrdem()` recalcula os offsets, desloca os tempos dos itens de cada
    parte e reordena o roteiro (os blocos acompanham a fala seguinte). Vale para Validação e Inserts. Etiqueta "Parte N"
    na primeira fala de cada parte. Marcas de corte descontam o intervalo entre partes (`gapsEntre`).
  - XML: `plano.cameras` (um por parte) e cada corte com `camera` (índice) e `origemInicio` local; o gerador
    (`gerar_video_ct.ps1`) usa o arquivo do corte; o servidor procura todas as câmeras. Testado: 2 partes, ordem trocada,
    XML com os 2 arquivos certos.
  - A prévia agora **para no fim** do último trecho (não volta sozinha ao começo).
  - **Play contínuo entre partes (02/12)**: `PV.tocando` fica true do Tocar até a pessoa pausar; se o arquivo atual parar
    sozinho (fim da parte, próxima parte que não começou), o `playerStep` segue para o próximo trecho em qualquer parte e
    só para no fim da última. Testado com 5 partes.
  - **Correção (02/12): parada no fim da 1ª parte.** Quando a 1ª fala de uma parte começa no 0 do arquivo, o respiro
    recuava o trecho para o intervalo entre as partes e `fonteDe` o mandava para o FIM da parte anterior (laço preso).
    Agora `fonteDe(T)` = 1ª parte (na ordem) que ainda não terminou em T, e `keptGroups` limita o respiro ao arquivo da
    fala (`limitesParte`). Para a troca ser imediata, cada `<video>` escondido já fica parado no começo do 1º trecho
    dele (`preposicionarPartes`, chamado em `calcRanges`, ao carregar cada arquivo e, em `PV.trocar`, para a parte que
    acabou de sair de cena — sem este último, em Validação/Inserts, onde nada recalcula os trechos, a 2ª passada tinha
    atraso). Troca medida em ~80 ms nas 3 etapas, 1ª e 2ª passada, com os arquivos reais de "Posicionamento Digital".
  - **05/12 noite — Passagem fluida entre trechos da mesma parte (pedido do usuário: "delay nos intervalos entre os
    blocos").**
    - **Causa (medida com `requestVideoFrameCallback`):** a troca de arquivo já era imediata. O problema era o salto
      dentro do mesmo arquivo (silêncio entre falas, palavra cortada): o vídeo buscava o novo ponto e a imagem
      congelava ~0,9 s, em toda passagem.
    - **Correção:** um 2º `<video>` "sombra" (`PV.sombra`, criado em `prevDefault`) fica parado e escondido já no
      começo do PRÓXIMO trecho da parte atual (`sombraPreparar`, chamado no `playerStep` enquanto toca).
    - **Na passagem:** se a sombra está pronta (`sombraPronta`: readyState ≥ 2 e sem busca), `sombraTrocar` troca os
      papéis — a sombra vira `PV.els[a]` (copia mudo, volume, velocidade, estilo do enquadramento e os handlers via
      `ligarVideo`) e o vídeo antigo vira a sombra. Se a sombra não estiver pronta, cai na busca antiga.
    - **Medido:** 5 arquivos com 20 trechos, 19,2 s de vídeo em 20 s, 10 trocas e nenhuma pausa de quadro entre trechos
      (antes, ~865 ms por salto). O arquivo único (Vídeo Teste) também ficou fluido. Sobra só o atraso do 1º play
      (~0,8 s).
  - **Layout que não corta (02/12)**: `ajustaPrev()` mede a coluna da esquerda no layout normal e diminui o vídeo se o
    conteúdo não couber (no vertical, o vídeo cresce até ocupar a altura); se ainda faltar, a lista de partes ganha rolagem
    e, por último, a coluna rola. No vertical, resumo + ordem das partes + Validar/Exportar ficam sempre na barra embaixo
    do texto (`.vside`), nos dois modos, e o vídeo fica sozinho à esquerda.
- **Processos no topo (02/12)**: a lista das 4 etapas do upload (`#proc`) e o aviso (`#upnote`) ficam escondidos.
  **Atualizado (02/12, pedido do usuário):** em vez de barrinhas pequenas no cabeçalho (`#tarefas`, agora sempre
  escondido), há uma **barra grande** logo abaixo das 4 etapas (`#procbar`, `pintaProcbar`): média das 4 etapas do upload,
  texto só "Processando…" enquanto roda (sem dizer a etapa; a cópia leve da prévia também conta), verde e 100% no fim ("✓ Pronto: pode ir para os cortes"),
  vermelha com erro (a lista detalhada aparece com Tentar de novo / Continuar sem a IA). Sempre visível na tela de upload;
  nas outras etapas só enquanto algo roda.
  Botões (coluna da direita): **Enviar** fica cinza e vira "Enviado" depois do clique; embaixo, **Ir para os cortes**
  começa cinza e fica roxo quando o processamento termina.
- **Chaves numa engrenagem (02/12)**: o campo Chaves saiu da tela de upload. A engrenagem no topo (ao lado do tema)
  abre uma janela (`<dialog id="dlgChaves">`) com os mesmos campos; bolinha verde = todas as chaves, amarela = falta
  alguma. A linha "chaves: N de M" da lateral foi escondida (`#keyline` hidden): a situação das chaves fica só na engrenagem.
- **Editor maior na etapa 1 (02/12)**: com vídeo horizontal, o quadro ocupa a largura da coluna e os controles ficam numa
  faixa embaixo (classe `.enq.empilha`), com os quadrinhos abaixo de tudo. A altura é limitada a
  `innerHeight − topo do editor − 520 px` (mínimo 260), para a timeline, os controles e os quadrinhos caberem na tela.
  O botão **Trocar vídeos** (`#trocar`) fica dentro do editor, embaixo da explicação (coluna 1, linha 4 do grid
  `.empilha`, classe `.enqtrocar`). Quando o editor vai para a janela das etapas 2–4, ele volta para `#upfile .fltools`
  e não aparece na janela.
  O tamanho é calculado em `tamEnq()`, separado da montagem, e só quando o editor já está na tela. Até lá o editor fica
  com `visibility:hidden`, e o cálculo é tentado de novo a cada 25 ms. A chave de montagem (`box.dataset.f`) não inclui o
  tamanho.
  Antes o tamanho fazia parte da chave e era calculado com o editor ainda escondido: o editor aparecia num tamanho e,
  logo depois, era remontado em outro, recarregando o vídeo. Esse era o "pulo" com atraso (corrigido em 02/12). Em
  1815×1198 o quadro fica ~581×327, centralizado. Com vídeo vertical,
  o quadro fica alto (380–560 px) com os controles ao lado. O editor é redesenhado quando a janela muda de tamanho.
  **O editor não toca vídeo.** Embaixo do quadro grande fica uma **linha do tempo com agulha**, no mesmo visual das outras
  etapas (`.tline .truler .tl .tneedle .ttip`, classe extra `.enqtl`). O usuário arrasta a agulha (ou usa ← → por quadro,
  Shift = 5 s) e escolhe o quadro de base para o enquadramento.
  - `montaTimelineEnq` controla a timeline. O `<video>` do editor fica sempre pausado e só pula de quadro em quadro, com
    um seek de cada vez para o 4K não engasgar.
  - `f.enqT` guarda o tempo escolhido; o padrão é a metade do vídeo.
  - A faixa mostra uma tira de 5 quadros (`quadrosDe`, tirados uma vez com um `<video>` temporário, guardados em
    `f.quadros`).
  - Abrir a janela nas etapas 2–4 pausa a prévia.
  - Histórico (02/12): primeiro o editor tocava o 4K em loop, escondido, e a prévia dos Cortes congelava a imagem enquanto a
    agulha andava (vídeo 4K de 3,8 GB). Depois virou um quadro parado, depois rodou só quando visível, depois 5 quadros
    para clicar. A escolha final do usuário foi a timeline, para manter o padrão das outras etapas.
  Medição no Chrome do usuário depois da correção (02/12, `video_06.MP4`: 4K H.264 High a 57 Mbps, áudio PCM s16be
  48 kHz, quadro-chave a cada 0,5 s):
  - 30 quadros/s sem perda;
  - áudio decodificando em tempo real (~192 kB/s);
  - salto entre trechos ~66 ms;
  - agulha, texto e vídeo juntos.
  O descompasso que continuou depois da correção era a aba antiga, ainda com o código anterior: **depois de mudar o
  `index.html`, a página precisa ser recarregada (F5)**.
  Proteção extra na prévia, `vigiaQuadros` no `playerStep`: se o tempo anda e não chega quadro novo
  (`getVideoPlaybackQuality`) por 1,2 s, reposiciona o vídeo no tempo atual para o navegador voltar a desenhar.
  Só roda com a aba visível.
  Botão **Aplicar enquadramento** também aqui. Na etapa 1 o ajuste já vale ao mexer: o botão só confirma. Ele guarda
  `f.enqOk`, fica verde ("✓ Enquadramento aplicado") e pisca o quadrinho. Ao mexer de novo, volta a "Aplicar".
- **Upload em quadrinhos + enquadramento (02/12)**: os vídeos aparecem numa grade de quadrinhos (← → trocam a ordem
  antes de Enviar). Clicar num quadrinho abre o **editor de enquadramento** logo abaixo: quadro no formato final
  (16:9, ou 9:16 se o 1º vídeo for vertical), arrastar = posição, zoom 100–300% (slider ou roda do mouse), Centralizar,
  Voltar ao padrão, Aplicar a todas as partes. Guardado em `f.enq = {z, ox, oy}` (z sobre "preencher o quadro"; ox/oy em
  frações do quadro, limitados para não aparecer borda). A prévia das etapas usa o mesmo cálculo (`object-fit:cover` +
  `translate/scale`). No XML: Escala = z × max(1920/w, 1080/h) × 100 e Posição centro = (ox, oy). Padrão = **sempre
  100% e centralizado** (`enqPadrao`), em qualquer resolução: pedido do usuário em 02/12. Antes o 4K horizontal vinha em
  113% com ox 0,031901, que eram os 56,5% e o deslocamento do CT de antes.
  **Pendente:** sequência vertical no XML (hoje sai 1920×1080; um vídeo vertical exporta com escala alta). Decidir fps.
- **05/12 — Largura toda**: `.wrap` não tem mais `max-width:1760px` (agora `none`): a página ocupa a tela inteira em
  monitores largos (o do usuário tem 2560 px), como no mockup do Motion, que ele aprovou por "aproveitar melhor a
  horizontal". Barra do topo única (05/12): o logo "Protótipo Assistente Edição / Studio" entrou no `.top` e a faixa
  `.hero` saiu. Validação (05/12, pedido do usuário): a caixa "colar o roteiro / Comparar com a IA" (`.valtop`) saiu do
  topo do roteiro e fica no cartão embaixo da linha do tempo (`.valcard`), **ao lado** do resumo + "Ir para os inserts"
  (grid de 2 colunas, textarea baixa): com o cartão baixo o `ajustaPrev` não encolhe o preview, que fica do mesmo
  tamanho das outras etapas. Com a caixa de colar aberta, o cartão estica até o fim da coluna e a textarea cresce junto
  (`flex:1`); o `ajustaPrev` mede os cartões sem esticar (classe `.medindo`), para o vídeo não encolher por isso.
  Upload (05/12, pedido do usuário): `.upgrid` meio a meio como as outras etapas e o quadro do enquadramento
  (`tamEnq`) com a mesma conta do preview das etapas 2–5 (809 px em 2560×1215). A barra de progresso do topo também
  aparece no topo do box da transcrição (`#procbar2`, espelhada em `pintaProcbar`).
  Inserts → Motion (05/12, pedido do usuário): o cartão dos Inserts termina em **"Ir para Motion"** (`#irMotion`); o
  "Exportar XML" (`#exp`, que chama `exportarComMotions`), o "Baixar vídeos do banco" e as mensagens (`#expmsg`) foram
  para o cartão do Motion (`.mocard`), a última etapa. O antigo `#moExp`/`#moMsg` saiu.
- **05/12 — "Vídeo Teste" (TEMPORÁRIO, só no desenvolvimento)**, pedido do usuário: botão na tela de upload, embaixo do
  motor da transcrição (`#vteste`, código em `prototipo/teste.js`). Depois de processar um vídeo normalmente aparece o link
  "Salvar este vídeo como Vídeo Teste": guarda transcrição (`f.tr`), decupagem da IA (`montar` é embrulhado para pegar o
  `res`), roteiro, idioma, falantes e o switch de blocos em `Plataforma_Decupagem\teste_local\pacote.json`. O vídeo não é
  copiado: o servidor acha pelo nome + tamanho + assinatura (busca de até 90 s) e serve em `/teste/midia?i=N` com Range
  (pedaços de 8 MB, ~50 MB/s, 4K de 1,8 GB tocou e buscou bem); a cópia leve da prévia, quando existe, é enviada e fica em
  `teste_local\proxy_N.bin`. O botão "Vídeo Teste" abre tudo direto nos Cortes, sem ElevenLabs nem Claude.
  Para tirar: `teste.js`, o `<script>` e o bloco `#vteste` do index.html, e o trecho `/teste/` do `abrir_plataforma.ps1`.
- **05/12 — Etapa Motion (implementada)**, 5ª etapa (`modo='mo'`, `#st-mo`, classe `modo-motion`; libera junto com
  Inserts, depois de conferir). Mockup aprovado: `prototipo/mockups/motion.html`. Código todo em **`prototipo/motion.js`**
  (carregado com `defer`; o index.html só chama os ganchos se existirem: `motionEntrar`, `pintaMotion`,
  `pintaMotionLane` no fim de `times()`, `motionDecorar` no fim de `render()`, `motionsParaPlano`, `exportarComMotions`).
  - Templates em **Canvas 2D** em coordenadas 1920×1080, função pura do tempo (`draw(c,t,dur,campos,P)`): a mesma função
    desenha miniaturas, preview (canvas `.moov` sobre o `#prev`) e os quadros do export. 7 templates: Lettering (molécula
    + pílula), Caixa lateral (direita, canto inferior esquerdo arredondado, 3 pontinhos azuis), Título de bloco, Número em
    destaque (conta até o valor), Lista de tópicos, Nome e cargo, Encerramento. Entrada ~0,9 s, saída 0,45 s (fade).
  - Estilos: CT padrão (#343c42 / branco / #2b86bd / #8fc6e8), Minimal, Destaque; escolha salva em `ct-moestilo`.
  - Inserir: clicar numa palavra (ou no texto da fala, se não houver tempos por palavra) com o template selecionado, ou
    arrastar o template até a fala. Etiqueta ✦ na fala abre o editor (campos, duração, template, posição, ±0,5 s, ver,
    remover). Faixa dos motions acima da linha do tempo (sugestões tracejadas). Sugestões por regras (não IA): nome e cargo
    na 1ª fala, título no começo de cada bloco a partir do 2º, número quando a fala tem número, encerramento na despedida.
  - Export: cada motion → PNG por quadro (`POST /motion/quadro`, quadros parados vão como `copia=1`) → `POST /motion/fechar`
    → ffmpeg `prores_ks -profile:v 4444 -pix_fmt yuva444p10le` a 30000/1001 → `Documentos\Plataforma Decupagem\Motion\<vídeo>\
    <template>_<hash>.mov` (o hash do conteúdo + estilo evita renderizar de novo; `soConferir` reaproveita entre sessões).
    Caixa lateral de 6 s ≈ 12 s para gerar, ~24 MB. No plano: `motions[]`; o gerador põe na **V3**, sem dissolve, escala 100
    (bloco aditivo depois do B-roll em `gerar_video_ct.ps1`). Testado: .mov com alfa ok e XML com o clipe na V3.
    **Pendente:** conferir no Premiere se o alfa entra direto (sem precisar "Interpretar material").
  - **05/12 — Marcar e gerar com a IA (pedido do usuário; substitui o "clicar para inserir")**: no roteiro do Motion o
    usuário **marca** onde quer motion: clicar numa área vazia do bloco marca a fala inteira; arrastar sobre as palavras
    marca só elas (`.wmo`). Cada fala marcada (`moPeds`: item → `{sel,dur,tpl}`, uma seleção por fala) ganha o painel
    `.mped`: texto marcado, **Duração** (vazio = o tempo exato das palavras no vídeo editado, `src2ed(fim)−src2ed(início)`,
    mín. 0,3 s; ou segundos digitados), template (Automático ou fixo) e Desmarcar. Na faixa aparecem como `.mo.ped`
    (tracejado). Arrastar um template até a fala fixa o template dela. O botão **"✦ Gerar motions com a IA (n)"**
    (`#moGerar`, à esquerda do Exportar XML) manda todos os pedidos de uma vez para `claudeJSON` (Anthropic, schema
    `MO_SCHEMA`, prompt `MO_SYS`): a IA escolhe o template (se Automático) e escreve os textos curtos; o motion nasce no
    início das palavras marcadas com a duração pedida. Sem chave ou com erro, preenche por regras (`moCamposDeTexto`).
  - **Layout do Motion (05/12)**: mesma proporção de preview/roteiro das outras etapas (preview 809 px a 2560×1215).
    O cartão de baixo da esquerda virou o dos **templates** (compacto, estilos na mesma linha); Gerar com a IA, Exportar
    XML e Baixar vídeos do banco foram para a **direita**, embaixo do roteiro (`.mocard.modir`), que ficou um pouco menor.
  - Ao entrar no Motion, o menu lateral marca **Inserts** como feito (`moVisto`).
  - **05/12 — Linha do tempo invertida no Motion (pedido do usuário):** a faixa dos motions fica alta (48 px) e a do vídeo
    fina (16 px), porque o foco da etapa são os motions.
  - **05/12 — Gizmo no preview (pedido do usuário):** clicar num template embaixo mostra o motion no preview (anima a
    entrada e fica parado). Clicar em cima do motion no preview abre a caixa: arrastar move, os 4 cantos redimensionam
    (proporcional, 25–300%), "Restaurar" volta ao original; clicar fora fecha (sem dar play). Guardado como
    `m.xf={x,y,s}` (px de 1920×1080, escala a partir do canto superior esquerdo), aplicado em `moDesenha` — vale no
    preview e no .mov (entra em `moChave`, então renderiza de novo). Ajustar o **template** grava o padrão dele
    (`localStorage` `ct-moxf`), que os próximos motions daquele template herdam (IA, sugestões, troca de template).
    A caixa vem dos pixels de um quadro parado (`moBBox`, canvas 960×540, guardada por conteúdo).
  - **05/12 — Sem sugestões no roteiro; "Gerar com a IA" aplica tudo (pedido do usuário):** as sugestões por regras
    (Aceitar/Ignorar/Ver e os tracejados da faixa) saíram. O botão fica sempre ativo: com falas marcadas, gera só elas
    (como antes); **sem nada marcado**, `moGerarIAAuto` manda o roteiro inteiro (falas numeradas, tempo, bloco, quais já
    têm motion) para a Anthropic (`MO_SYS_AUTO`, `MO_SCHEMA_AUTO`: fala, trecho exato, template, campos) e os motions já
    entram aplicados. Duração = tempo do trecho com mínimo de leitura (`MO_DUR_MIN`: let 2,5; cx 5; ls 5; nc 4; nb 3,5;
    tt 3; en 3 s), sem invadir o próximo motion. Sem chave/erro: aplica as regras antigas (`moCalcSugs`). Testado só com
    a resposta da IA simulada (sem gastar API).
  - **05/12 — Tempo total** do roteiro em "X minutos e X segundos"; "X horas, " só aparece a partir de 1 hora.
  - **05/12 tarde — 10 templates novos + efeitos sonoros (pedido do usuário: "os motions mais usados no YouTube").**
    Pesquisa: os grafismos mais comuns em vídeos explicativos são lower thirds, callouts (ponto + linha + rótulo),
    títulos animados, tipografia cinética, infográficos (barras, contadores, etapas) e checklists. O kit de som segue o
    que os editores usam: whoosh no movimento (um pouco antes da mudança), pop/hit no contato, tick/clique em ênfases
    pequenas, ding/brilho para fechar, sempre com moderação.
    - Templates (chave · nome · entrada · posição padrão em `MO_ANC`):
      `hl` Marca-texto (palavras sobem uma a uma; faixa varre atrás do `destaque`) · embaixo centro;
      `co` Callout (ponto com pulso contínuo, linha desenhada, caixa abre; `pos` = lado do texto) · meio;
      `pb` Barra de progresso (número conta junto com a barra) · embaixo direita;
      `vs` Comparação (cartões entram dos lados, "VS" com passada; campos `rotulo2`/`texto2`) · topo centro;
      `et` Etapas (linha desenhada, círculos numerados com passada) · topo centro;
      `qt` Citação (Georgia itálico, aspas grandes) · topo esquerda;
      `ck` Checklist (check desenhado item a item) · topo direita;
      `al` Atenção (quadrado amarelo treme; **cores fixas amarelo/preto em qualquer estilo**) · topo centro;
      `qz` Você sabia? (cartão "estoura" do selo "?") · embaixo direita;
      `tw` Máquina de escrever (Consolas, letra por letra, cursor) · embaixo esquerda.
      `MO_ANC` ganhou `h:'centro'` e `v:'meio'` (meio = centro da área entre o topo e a legenda). Ajudantes novos:
      `moBack`/`moInB` (passada), `moInOut`, `moAlfa`, `moTraco` (linha desenhada aos poucos), `moItens`, `moMemo`
      (layout guardado; limpo no `document.fonts` `loadingdone`, junto com `moBBoxCache`). `vivo:true` (só o Callout)
      = segue animando depois da entrada → o export não copia quadros parados dele (`moEstatico`).
      Campos padrão: `moCamposNovos`. IA: `MO_CAMPOS_IA` ganhou `destaque`, `rotulo2`, `texto2`; `MO_SYS` descreve os 17
      e `MO_SYS_AUTO` pede variedade. `moTplAuto`: porcentagem → `pb`, "cuidado/atenção/perigo/nunca" → `al`.
      Poppins 700 entrou no link do Google Fonts.
    - **Sons** (`prototipo/motion_som.js`): sintetizados com Web Audio, sem arquivos nem licença. Geradores em
      `MO_SONS_GER` (whoosh, swish, pop, tick, tecla, ding, brilho, hit, bipe, sobe, check, marcador); trilha de cada
      template em `MO_SONS[tpl](campos,dur)` → `[t, som, volume, opções]` (os 17 têm). Preview: toca ao clicar no
      template e quando um motion/rascunho entra durante o play (`moSomPreview`, chamado no `moPintaPrev`; pausa ou pulo
      da agulha cortam). Botão **"🔊 Sons"** ao lado dos estilos (`ct-mosom`) liga/desliga preview e export; cada motion
      tem "Efeito sonoro" no editor (`m.som=false` desliga).
    - Export do som: `OfflineAudioContext` → WAV estéreo 48 kHz 16 bits (pico típico −12 a −21 dBFS, teto −3 dBFS)
      → `POST /motion/som?base=&nome=` → `<tpl>_<hash>_som1.wav` ao lado do .mov. `motionsParaPlano` põe `som:{nome,
      caminho,tamanho,duracao}` no motion. **Gerador (`gerar_video_ct.ps1`, edição mínima, aditiva):** cada `som` vira um
      par L/R (modelo de clipe da trilha, faixas clonadas da A5/A6) em faixas estéreo novas depois da última (A7/A8 no
      somenteVideo), no início do motion; sons sobrepostos vão para outro par. Testado: XML com 3 sons na A7/A8.
    - **Export dos quadros mais rápido:** o PNG do navegador (`toBlob`/`convertToBlob`) levava de 1 a 6 s por quadro
      (pior com o editor de um motion aberto no roteiro — causa exata não achada). Agora cada quadro vai como pixels RGBA
      comprimidos em gzip (`CompressionStream`, ~0,1 s, ~35 KB) para `/motion/quadro?raw=1` (`f_NNNNN.gz`); no
      `/motion/fechar` o servidor descomprime e manda direto para o ffmpeg (`-f rawvideo -pix_fmt rgba`, via cmd para o
      erro ir para o arquivo). PNG continua aceito. Durante o export as miniaturas param e o editor aberto é fechado
      (reabre no fim). 3 motions de 3 s: ~60 s. Conferido: ProRes 4444 com alfa, 90 quadros, cores certas.
    - Não deu para ouvir os sons daqui: o volume/timbre precisa do ouvido do usuário (ajuste em `MO_SONS`).
  - **05/12 — Categorias de motion na lateral (pedido do usuário):** embaixo de "Motion", na barra da esquerda
    (`#moCats`, só aparece na etapa Motion), a lista `MO_CATS`: Todos (17) · Nome e cargo (nc) · Títulos (tt, en) ·
    Frases (let, hl, qt) · Explicações (cx, tw, qz) · Listas e etapas (ls, ck, et) · Números (nb, pb, vs) ·
    Alertas (al, co). Clicar filtra a grade de templates (na ordem da categoria), mostra o nome ao lado de
    "Templates" e dá um brilho no painel. Escolha guardada em `localStorage` `ct-mocat`. Os selects de template (editor
    e painel da fala marcada) ficaram agrupados por categoria (`moOpcoesTpl`). As miniaturas agora têm largura fixa
    (96–104 px) para não crescerem quando a categoria tem poucos templates.
  - **05/12 — "Exportar XML e Inserts" (pedido do usuário):** o botão "Baixar vídeos do banco" saiu. O `#exp` agora se
    chama "Exportar XML e Inserts": se houver vídeos do banco escolhidos e ainda não baixados, pede a pasta do projeto do
    Premiere logo no clique (precisa do gesto do usuário), baixa para `<projeto>\inserts` (`baixarDoBanco`) e só então
    gera os motions e o XML. Cancelar a pasta cancela a exportação. Mensagens em `#expmsg`.
  - **05/12 — Alças de duração na faixa (pedido do usuário):** clicar num motion da faixa seleciona e mostra alças nas
    pontas: a direita muda a duração (0,5–30 s), a esquerda muda o começo mantendo o fim (`moArrastaDur`, converte com
    `ed2src`); o campo Duração do editor e a agulha acompanham. Clicar num motion no preview abre o gizmo **e** a caixa
    de edição dele no roteiro (rola até ela).
  - **05/12 — Rascunho na hora (pedido do usuário):** ao marcar palavras (arrasto, fala inteira, soltar template ou
    trocar o template do painel) o motion já aparece no preview, sem API: template automático local (`moTplAuto`:
    número → Número em destaque; 2+ vírgulas e 6+ palavras → Lista; até 6 palavras → Lettering; senão Caixa lateral — regra antiga; ver "Lettering de UMA palavra" abaixo),
    textos por regras (`moCamposDeTexto`) e a agulha vai até ele. Os rascunhos também aparecem ao tocar o vídeo. No
    painel: "▶ Ver", "✓ Criar agora" (cria o motion com o rascunho, sem IA) e Desmarcar. "Gerar com a IA" continua
    refinando o texto/template de todos os marcados de uma vez.
  - **05/12 — Quadrinhos dos vídeos no Upload (regra do usuário: nunca podem ficar cortados embaixo):** cartões
    compactos (miniatura de 84 px ao lado do nome, ~61 px de altura). E `tamEnq` mede: se o fim do `#flist` passar da
    tela, o quadro do enquadramento encolhe o que faltar (mínimo 160 px de altura).
  - **05/12 — Servidor travando com o Vídeo Teste (corrigido):** o `<video>` para de ler a resposta quando já tem
    bastante vídeo guardado; a escrita síncrona do `/teste/midia` ficava presa e o servidor (um pedido por vez) parava
    de responder ("não está carregando"). Agora: pedaços de 2 MB, `WriteAsync` com tempo-limite de 3 s e `Abort()` da
    resposta quando o navegador para de ler. Testado com 10 saltos + play: o servidor responde em ms.
  - **05/12 — Trechos por frase (pedido do usuário):** `segmentar` (versão `SEG_VERSAO=2`) só fecha uma fala em
    ponto final ou dois-pontos (e ? ! …), para os blocos e as legendas ficarem por frase. Exceções: troca de falante,
    pausa > 1,5 s (tomada abandonada), frase ≥ 45 palavras quebra na próxima vírgula, ≥ 80 quebra de qualquer jeito.
    No vídeo teste: de 6 falas cortadas no meio da frase (v1) para 1 (frase de 45+ palavras). `DEC_VERSAO` foi para v4
    (decupagens guardadas com os trechos antigos não são reaproveitadas). O Vídeo Teste salvo antes abre com a versão 1
    (`segVer` no pacote), porque a decupagem dele aponta para os trechos antigos; salvar um novo grava `segVer:2`.
  - **05/12 — Legendas da Validação em diante:** o switch (`#moLeg`, classe `leg-only`) aparece em Validação, Inserts e
    Motion (não nos Cortes); a legenda tem laço próprio em motion.js (`moPintaLeg`, a cada 60 ms).
  - **05/12 — Switch "Legendas" (pedido do usuário):** acima do Tocar (no lugar dos contadores, que saíram). Liga/desliga
    uma legenda no preview do Motion com o texto do roteiro (palavras mantidas + tempos da transcrição), no padrão do
    YouTube: centralizada, 6% acima da base, branca em fundo preto 75%, até 2 linhas de ~42 caracteres, fonte ≈ 4,6% da
    altura do preview. Quebra em pontuação e no fim de cada fala. Só preview (não vai para o XML). Estado em `ct-moleg`.
    O cabeçalho do Motion é uma linha: "Insira os motions | Selecione as palavras…".
  - **05/12 — Posições padrão (definidas pelo usuário por prints) e margens padronizadas:** `MO_ANC` no motion.js guarda
    o tamanho e o canto de cada template, e `MO_MARGEM` = laterais 96 px (5%), topo 108 px (10%) em 1920×1080; a base
    é **acima da área da legenda** (pedido do usuário: nenhum template por padrão em cima dela): `MO_LEG` (6% da base,
    fonte 4,6%, 2 linhas, entrelinha 1,3) → a legenda ocupa até ~194 px de baixo e a base dos motions fica em 218 px
    (Lettering e Nome e cargo terminam em y≈862; a legenda de 2 linhas começa em y≈883). A posição é calculada pelo conteúdo real de cada motion (`moXfAuto`), então o texto pode mudar e ele
    continua encostado na margem: Título de bloco e Lista em cima à esquerda; Número em cima à direita; Caixa lateral
    encostada na borda direita (desenho dela) com o topo alinhado aos outros; Lettering e Nome e cargo embaixo à
    esquerda, na mesma base; Encerramento tela cheia. Escalas: let 76%, nc 84%, tt 61%, ls 80%, nb 82%, cx 78%.
    Lettering/Nome com Posição "Direita" encostam na margem direita. O gizmo só grava `m.xf` quando o usuário ajusta
    (Restaurar volta ao padrão). Ajuste por template no navegador: `ct-moxf4` (os antigos `ct-moxf`, `ct-moxf2` e
    `ct-moxf3` são migrados ou apagados).
  - **05/12 noite — NENHUM motion fica por padrão no centro (pedido do usuário: nunca em cima do rosto da apresentadora).**
    - Só esquerda ou direita, nas margens padrão.
    - Mudaram de lugar: Marca-texto, Comparação e Etapas foram para a esquerda; Atenção foi para a direita; o Callout
      foi para a direita, no meio da altura. A Citação ficou com 60%, perto dos 59% que o usuário ajustou.
    - `MO_LARG_MAX = 720` px: em `moXfAuto`, um motion de esquerda ou direita com largura maior que isso encolhe até
      caber, ou seja, da margem de 96 px até ~816 px, a 130 px do centro. Vale para qualquer texto, não só o demo.
    - A migração para `ct-moxf4` apaga os ajustes salvos de hl, co, vs, et e al, e manteve o ajuste da Citação.
    - **Ressalva:** a Etapas, com 4 passos lado a lado, encolhe para ~46%, e os rótulos dos passos ficam pequenos.
      Se o usuário reclamar, fazer uma versão vertical da Etapas para a lateral.
  - **05/12 noite — Todos os motions entram EM CIMA (pedido do usuário, com prints), menos o Nome e cargo.**
    - Lettering, Marca-texto, Barra de progresso, Você sabia? e Máquina de escrever passaram de `v:'base'` para
      `v:'topo'` em `MO_ANC`, no mesmo lado de antes.
    - O Nome e cargo (`nc`) é o **único** que fica embaixo. O Callout continua no meio, porque aponta um detalhe da imagem.
    - Ao abrir, a migração `ct-moxf2` → `ct-moxf3` apaga os ajustes salvos desses 5 templates, que eram para baixo.
    - Conferido: todos encostam na linha do topo (108 px).
  - **05/12 noite — Lettering (`let`) é de UMA palavra só (pedido do usuário).**
    - O campo se chama "Palavra" e o demo é "Segurança".
    - `moUmaPalavra` fica com a palavra mais longa com mais de 3 letras, sem pontuação. É aplicada no desenho (garantia),
      nos campos padrão, na resposta da IA (os dois modos) e no editor, que não deixa digitar espaço e, ao colar várias
      palavras, fica a palavra-chave.
    - Prompts: `let` = uma única palavra-chave; frase curta → `hl`.
    - `moTplAuto`: até 2 palavras → `let`, até 8 → `hl`, senão `cx`.
- **03/12 — Expandido = layout A (lado a lado)**, escolhido pelo usuário entre 3 mockups (A lado a lado, B teleprompter
  sob o vídeo, C coluna central): `.main` em 2 colunas (`1.65fr` | `minmax(360px,1fr)`). Esquerda: preview, play/tempo +
  zoom na mesma linha, linha do tempo e Concluir/Validar/Exportar (`.expslot`) embaixo; direita: roteiro na altura toda.
  **Rolagem do roteiro (03/12, pedido do usuário):** em todas as etapas e layouts, `seguirRoteiro` deixa a fala que está
  tocando sempre na mesma altura da lista (topo a 15% = `ALTURA_FALA`), para ler enquanto assiste. Substitui a "opção 7" (preview em cima, roteiro embaixo). Vertical não mudou.
  **Regra (03/12, pedido do usuário):** a coluna do vídeo tem a **mesma disposição** no normal e no expandido (play e
  Do começo à esquerda com o tempo à direita, zoom, linha do tempo, legenda e o cartão do Concluir/Validar/Exportar
  separado embaixo), em todas as etapas; o expandido só muda o tamanho. Por isso `arrumarLayout` não usa mais o
  `.expslot` no horizontal, e `ajustaPrev` também roda no expandido horizontal.
  Disposição atual (03/12): o 1º cartão da esquerda é uma grade `[controles | zoom + linha do tempo]`: Tocar (70 px)
  à esquerda da linha do tempo e, ao lado dele, o tempo em cima do Do começo (menor, 38 px); zoom em cima da linha do
  tempo; legenda embaixo. Vale no normal e no expandido, em todas as etapas (o vertical usa a `.vstrip`).
- **03/12 — Layout**: menu lateral mais fino em todas as etapas (`.shell` `clamp(150px,10vw,180px)`, antes
  `clamp(180px,13vw,230px)`; etapas em uma linha só, `nowrap`). Na etapa Cortes o roteiro perdeu ~1/6 da largura e o
  preview ganhou (`.modo-cortes .main` = `minmax(360px,1fr) minmax(0,1fr)`; altura do preview `clamp(160px,100vh−760px,56vh)`). A mesma proporção foi aplicada depois (a pedido) na Validação e nos
  Inserts (no expandido e no vertical continuam as regras próprias). O topo diz "Protótipo" (antes "Cursos Técnicos").
  Números do respiro: verde (`--ok`) no escuro e roxo forte `#4a3fb8` no claro (`--resp-n`).
- **03/12 — Editar blocos e respiro**: o "+" entre as falas (novo bloco) e o "−" dos blocos só aparecem no modo
  **"Editar blocos"** (botão no 1º bloco, ao lado do tempo; vira "Concluir edição"). Nesse modo o grid ganha um tom do
  acento (`.rot.editando`), o + fica maior (24 px) e a tesoura some para não se sobrepor. O respiro **voltou a andar de
  3 em 3 quadros** (Shift = 15), e os controles dele ficaram mais visíveis (opacidade .7, moldura em volta de cada grupo).
- **Cortes (02/12, ajustes)**: respiro anda de 1 em 1 quadro (Shift = 10; trocado para 3/15 em 03/12). Cortar/devolver palavras toca a versão cortada
  da fala desde o começo ao soltar o mouse (como no respiro). O resumo (falas · pausas · palavras · final) fica compacto ao
  lado do título "Revise os cortes" (`#hstats`); o do cartão (`#cutsum`) ficou escondido sempre (no expandido também,
  a pedido). "Ordem das partes" virou quadrinhos compactos na horizontal (miniatura à esquerda, nome e ← → à direita;
  5 por linha no vertical, até 2 linhas, depois rolagem; `.ptile`), reordenáveis arrastando (`arrastavel()`, também nos quadrinhos do upload) ou com ← →; no
  vertical, o "Concluir cortes" fica à direita dos quadrinhos. Ao reordenar, o 1º bloco continua no topo (sem 2º "Início").
- **Exportar XML (02/12, correção)**: demorava ~26 s porque o servidor procurava "camera" e "cameras[0]" como dois
  arquivos e só parava no limite de tempo (agora conta nome+tamanho únicos: ~1 s). A mensagem da exportação estava
  escondida (`.cutcard .sub{display:none}` pegava o `#expmsg` do cartão dos inserts). Depois de gerar, a mensagem traz
  também um link "⬇ Baixar o XML de novo", caso o navegador bloqueie o download automático.
- **Enquadramento nas etapas 2–4 (02/12)**: botão no canto do preview (ao lado do expandir, `#bEnq`) abre uma janela
  (`#dlgEnq`) com o mesmo editor da etapa 1 (o `#enq` é movido para lá e volta ao fechar) e botões Parte 1, Parte 2…
  Vale para todas as etapas, a prévia e o XML (mesmo `f.enq`).
  Janela grande (palco ~1140×641 horizontal / ~532×945 vertical, `.dlg.dlgenq` com `fit-content`) e botão
  **Aplicar enquadramento** (mantém). ✕, Esc e clique fora **desfazem** (volta ao `enqAntes`, foto tirada ao abrir).
  Tudo passa por `fecharEnq(aplicar)`, chamada direto: o evento `close` do `<dialog>` não disparou no teste, não dependa dele.
- **Quebra manual de bloco (02/12, Cortes)**: lápis no canto superior direito de cada fala (`.lapis`) liga o modo de quebra
  (`quebraRow`, fala em âmbar com "Clique na palavra que vai começar a nova fala · Cancelar"; Esc também cancela). Clicar
  numa palavra (`quebrarFala`) divide a fala ali: a 2ª metade vira uma fala nova logo abaixo (`quebra: true`, mesmo
  `sid`), **sem separador de bloco** (pedido do usuário). Em `calcRanges` a 2ª metade nunca se junta à anterior →
  ponto de corte no XML (clipe separado) sem tirar tempo. Para desfazer: lápis da 2ª metade → "Juntar com a fala de
  cima" (`juntarFalas`). Testado: 1 fala → 2 cortes contíguos no XML; juntar desfaz.
- **Regra da última tomada (02/12, regra da equipe)**: quando a mesma frase aparece mais de uma vez na transcrição, a
  correta é SEMPRE a última; as anteriores são cortadas ("tomada descartada"/"repetição"), mesmo que pareçam melhores.
  Exceção: se a última estiver abandonada no meio, é "começo falso" e vale a anterior. Em partes, "última" segue a ordem
  das partes. Está nas instruções da IA (`SYS`); `DEC_VERSAO` passou para `v3` (a decupagem é refeita no próximo envio).
- **Avisos da IA só para cortar (02/12)**: o prompt pede avisos só como sugestão de corte de palavras, no formato
  `Cortar "assim," do início.`, sem comentários de qualidade/adequação; na tela só aparecem avisos que começam com
  "Cortar/Corte". A versão das instruções entra na chave do cache da decupagem (`DEC_VERSAO`, hoje `v2`): mudou a
  versão, a decupagem é refeita na próxima vez (a transcrição continua reaproveitada).
- **Mesma chamada da IA**: se há roteiro, ele vai no fim da mensagem do usuário e o schema ganhou `comparacao`
  (`tipo` faltou | diverge | a_mais, `trecho`, `roteiro`, `gravado`, `explicacao`); sem roteiro a lista vem vazia.
  O cache da decupagem inclui o hash do roteiro (`ct-dec:<trKey>:r<hash>`) e a resposta guarda `_roteiro`.
- **Etapa Validação** (`modo='val'`, classe `modo-validacao`): texto já cortado em uma coluna, sem edição. Diferenças aparecem
  na fala (caixa âmbar + palavras divergentes destacadas `.wdiv`) e "Faltou gravar" entre as falas (`.cmpmiss`).
  **Responsiva**: `avaliarComparacao()` recalcula ao entrar; some o apontamento cuja fala foi cortada ou cujas palavras
  divergentes (achadas por `acharTrecho`, exato ou janela ≥60% parecida) foram todas cortadas. "Faltou" sempre aparece.
  Topo do roteiro (`.valtop`): estado da comparação, "Trocar roteiro", ou campo para colar e **Comparar com a IA** depois
  (`compararAgora`, refaz a mesma chamada com os trechos guardados em `lastSegs` e só aproveita a `comparacao`, sem mexer nos cortes).
  A caixa aceita **arrastar o arquivo** do roteiro (borda tracejada, `carregarRoteiro`). Durante a comparação aparece uma
  **barra de progresso** no topo da caixa (`.vbar`; anda até 15% sozinha e depois segue o texto recebido da IA) e os botões ficam
  bloqueados. Se der erro, a barra some e os botões voltam.
- Botões: Cortes → "Concluir cortes e ir para a validação" (`validado`); Validação → "Ir para os inserts" (`conferido`).
  Progresso em 4 partes. Itens das falas guardam `sid` (número do trecho da transcrição) para ligar a comparação.
- Ainda não testado com uma chamada real da IA com roteiro (testado com comparação simulada e com um .docx de teste).

## 4. Prévia e linha do tempo
- A **prévia editada** toca só os trechos mantidos. Um laço com `requestAnimationFrame` + `setInterval` pula os cortes.
  O `setInterval` existe porque a aba em segundo plano congela o `requestAnimationFrame`.
- O tempo da prévia é o tempo da versão cortada. Funções `calcRanges`, `src2ed` e `ed2src` convertem entre tempo do original e tempo editado.
  - Os trechos ganham folga de −0,05/+0,12 s. Nas bordas vizinhas a uma palavra cortada, −0,02/+0,04 s.
  - Trechos vizinhos se juntam se o espaço entre eles for menor que 0,35 s, mas **nunca** através de uma palavra cortada.
- **Linha do tempo com agulha**: régua em segundos, faixa dos trechos mantidos (posicionada pelo tempo editado),
  marcas vermelhas onde algo foi removido (passando o mouse aparece o texto e a duração) e etiqueta com o tempo.
  - Clicar ou arrastar posiciona o vídeo.
  - Teclado: ← → andam 1 quadro, Shift + ← → andam 5 s, Home e End vão ao início e ao fim.
- Botões grandes **Tocar / Pausar / Do começo** embaixo do vídeo. O ▶ de cada fala toca aquele trecho isolado, mesmo que esteja cortado.
- **Câmera Sony XAVC** (H.264 4K, 57 Mb/s, áudio PCM big-endian): a `<video>` do navegador não toca esse arquivo.
  O app gera sozinho uma **cópia leve** em 540p (H.264 + AAC em MP4, ou VP9 + Opus em WebM) pela Mediabunny e usa essa cópia na prévia.
  O XML continua apontando para o original.

## 5. Exportação: plano JSON → gerador do CT → XML
- A página monta `<nome>_plano.json` e `<nome>_graficos.json` no **formato do pipeline do CT que já funciona**.
- **Sem campo de pasta (01/12, pedido do usuário):** o navegador não informa o caminho do arquivo, então a página manda
  `nome` + `tamanho` (bytes) do vídeo e dos inserts enviados, e para o vídeo também a `assinatura` (impressão digital, ver
  cache abaixo). O `POST /exportar` acha cada arquivo no PC (`Localizar-Midias`:
  primeiro as pastas de `%APPDATA%\PlataformaDecupagem\pastas_recentes.txt`, depois busca em largura no perfil do usuário e
  nos outros discos, até 25 s; 1ª vez ~15 s, depois ~1 s). O que não achar vai como `C:/MIDIA_OFFLINE/<nome>` com
  `permitirOffline: true` no plano (o gerador não dá erro) e o Premiere pede para localizar.
- O servidor grava plano/XML em `%TEMP%\PlataformaDecupagem\<data_hora>\`, roda `Videos_CT/scripts/gerar_video_ct.ps1` e devolve
  o texto do XML (`xmlTexto`); a página baixa o XML (+ `_graficos.json` se houver gráficos).
  **Nome (regra do usuário, 02/12):** o XML e a sequência têm exatamente o nome do arquivo original, sem extensão
  (`video_01.MP4` → `video_01.xml`); com várias partes juntas, `videoexported.xml`. (Antes era `<video>_plataforma`.)
  No produto final (servidor online) só o caminho "offline + Localizar no Premiere" existe.
  O gerador copia a estrutura de `Videos_CT/video_01.xml` (referência validada no Premiere).
- No Premiere, pelo Painel CT: bloco 1 importa o XML, bloco 2 aplica os gráficos (MOGRTs), bloco 3 aplica o tratamento de áudio.
- Detalhes do plano:
  - `inicioConteudo` 5,005 s;
  - camera com escala `56.5*3840/largura` e centroX `0.031901*3840/largura`;
  - cortes = os mesmos trechos que a prévia toca;
  - B-roll enviado pelo editor é achado no PC como o vídeo (nome + tamanho);
  - Pixabay fica em `plataforma.brollPixabayPendentes` (não entra no XML);
  - template (Transicao_cima, vinheta_final, trilha) com os caminhos de `C:/Users/gabri/Projetos/Projetos Premiere/Projetos CRD/CT/template_ct/`;
  - `nivelFala` = 10^(dB/20), com padrão −30 dB.
- Detalhes dos gráficos:
  - Vinheta (inicio 0, fim 5,005, faixaVideo 3, Titulo, fonte 120, Posição 0,071875/0,230556);
  - Lettering-esquerda (escala 70, posição 0,199467/0,275907, fonte 36 para 1 linha e 46 para 2, Posicao Y 0,28739 ou 0,214076, dissolveSaida 11, +4 dB);
  - CaixaLateral-direita (escala 85, posição 0,822396/0,414815, fonte 58/53/48 conforme o número de linhas, posicao-textao Y = (1185,5 − 33,5 × linhas)/1057).
- **Limitações**: o gerador sempre coloca a vinheta final, as transições e a trilha, mesmo com "Não". Os MOGRTs não passam pelo XML (por isso existe o Painel CT).
- Testado de ponta a ponta com um vídeo sintético: XML com 13 clipes e nenhum caminho faltando.

## 6. Chaves e APIs
- **CORS conferido**: ElevenLabs, Anthropic, OpenRouter e Pixabay aceitam chamadas direto do navegador.
- Anthropic direto:
  - cabeçalhos `x-api-key`, `anthropic-version: 2026-10-21` e `anthropic-dangerous-direct-browser-access: true`;
  - `fallbacks: "default"` com o beta `server-side-fallback-2026-07-01` (repete sem fallback se der 400);
  - streaming por SSE;
  - aceita também tokens `sk-ant-oat…` (Bearer + beta `oauth-2025-04-20`).
- **OpenRouter** (chaves `sk-or-`): `POST https://openrouter.ai/api/v1/chat/completions`, modelo `anthropic/claude-opus-5.5`,
  `response_format` json_schema strict, `reasoning_effort: medium`, streaming no formato OpenAI. Era a chave que o usuário estava testando.
- **Pexels desativado**: a API deles está com problemas.
- As chaves ficam salvas criptografadas (DPAPI). A rota `/chaves` só responde para Host `127.0.0.1:8765` e Origin igual.
  **No produto final, as chaves ficam no servidor**, e a ElevenLabs tem token de uso único (`/v1/single-use-token/batch_scribe`) para o navegador enviar o áudio direto.
- **SEM reaproveitamento de transcrição ou decupagem (decisão do usuário, 02/12).** Todo arquivo enviado passa pelo fluxo
  inteiro, como se fosse a primeira vez: extração, transcrição e IA. Nada de transcrição ou decupagem vai para o
  `localStorage`.
  - Ao abrir a página, as chaves antigas `ct-tr:*` e `ct-dec:*` são apagadas.
  - Só dentro do mesmo envio a transcrição fica em memória (`f.tr`): "Tentar de novo", depois de uma falha na IA, não
    transcreve outra vez. Trocar o motor limpa `f.tr`.
  - No `localStorage` ficam só preferências: `ct-tema`, `ct-blocos`, `ct-motor` e `ct-expandido`.
  - **Não reintroduzir cache.**
  - **Por que:** antes havia um cache por nome + tamanho. `PPP_GR2\originais\video_06.MP4` e
    `PP_GR4\originais\video_06.MP4` têm o mesmo nome e exatamente o mesmo tamanho, 2.953.174.007 bytes (a câmera Sony grava
    com taxa fixa, então vídeos de mesma duração dão o mesmo tamanho). O vídeo do GR4 recebeu a transcrição do GR2, e a
    agulha e o texto pareciam "descompassados" do vídeo. Na verdade era outro texto: "aqui você vai aprender…" no lugar de
    "O ritmo de um chão de fábrica…".
  - **Como foi achado:**
    - o quadro mostrado no Chrome batia com `currentTime` (comparado com os quadros do ffmpeg);
    - a extração do áudio estava certa;
    - mandar 40 s do áudio de novo para a ElevenLabs (v2) devolveu o texto certo, com os tempos certos.
    Não era erro do motor.
- **Impressão digital do arquivo (`assinaturaArquivo`):** SHA-256 de 3 trechos de 64 KB, a 25%, 50% e 75% do arquivo; ficam
  os 16 primeiros dígitos hex.
  - É usada na exportação: o servidor confere a mesma impressão (`Assinatura-Arquivo` / `Confere-Assinatura` no
    `abrir_plataforma.ps1`) para achar o arquivo certo no PC.
  - Vai em `plano.cameras[].assinatura`; a chave de busca é `nome|tamanho|assinatura`.
  - Testado: com os dois `video_06`, cada um foi achado na pasta certa.

- **YouTube Creative Commons (05/12, `prototipo/youtube.js`).** O usuário queria buscar e baixar vídeos do YouTube como
  insert. Expliquei que os Termos do YouTube e o direito autoral não permitem isso com qualquer vídeo, e ele decidiu
  **usar só vídeos Creative Commons (CC BY)**. **Não ampliar para vídeos comuns.**
  - Na caixa de palavras selecionadas há o botão **"▶ YouTube CC"** (e a opção `yt` no menu do insert).
  - **Busca:** YouTube Data API v3, chave `youtube` (Salvar Chaves; projeto grátis no Google Cloud).
    - `search?type=video&videoLicense=creativeCommon&videoEmbeddable=true&safeSearch=strict` custa 100 unidades da cota
      diária de 10.000, ou seja, ~100 buscas por dia.
    - Tenta primeiro com `relevanceLanguage=pt` e depois sem.
    - Em seguida, `videos?part=snippet,contentDetails,status` confere `status.license==='creativeCommon'`.
  - **Célula do insert:** miniatura com o selo "CC BY", campo de busca, "↻ Outro", "Começa em mm:ss" (por vídeo, em
    `v.ini0[id]`), "usar ponto do preview" e o link "abrir no YouTube".
  - **Prévia:** player oficial (IFrame API, `youtube-nocookie`) em `div.ytov` sobre a prévia, sincronizado com a
    agulha (seek, play e pause).
    - Testado: começou em 30 s, andou junto com o vídeo principal e pausou e sumiu fora do insert.
  - **Exportação:** só os inserts que ficaram baixam.
    - O servidor (`POST /youtube/baixar`, `GET /youtube/arquivo`) roda o **yt-dlp** com
      `--match-filter "license~='(?i)creative commons'"`, que recusa vídeo que não seja CC.
    - Usa `--download-sections` para baixar só o trecho (duração do insert + 1 s, máx. 60 s), avc1 ≤1080p, mp4.
    - O arquivo vai para `<projeto>\inserts` como `youtube_<id>_<início>s_<busca>.mp4`.
    - Junto vai `creditos_youtube.txt` (a CC BY exige crédito), e o plano leva `plataforma.creditosYoutube`.
  - **yt-dlp ainda não está instalado** (`winget install yt-dlp`). Sem ele, o export segue e avisa "Não deu para
    baixar: … instale com: winget install yt-dlp" (testado).
  - **Falta testar:** busca real (precisa da chave) e download real (precisa do yt-dlp). Esses testes usaram uma busca
    simulada com Big Buck Bunny (`aqz-KE-bpKQ`, Blender, CC BY).

## 7. Decisões de design (pedidas pelo usuário)
- Visual inspirado no "CineLab Studio" do usuário:
  - fonte Poppins e destaque violeta (#6b5cf6 no claro, #7b6dfa no escuro);
  - fundo escuro azul-marinho com brilho violeta; no claro, cinza bem claro com cartões brancos;
  - botão Escuro | Claro;
  - menu lateral de etapas e barra de progresso em segmentos.
- Nome: **"Protótipo Assistente Edição"**. Não tem logo do SENAI nem título, arquivo ou "Modelo de roteiro" embaixo da prévia.
- Roteiro em duas colunas, **VÍDEO | ÁUDIO**, com blocos separados por faixas. O "−" remove um bloco (em cinza discreto) e o "+" cria um bloco novo.
- A coluna da esquerda não rola: a prévia se ajusta à altura da tela e o botão de exportar fica sempre visível.
- Letterings por enquanto: **só Lettering-esquerda e CaixaLateral-direita do CT**.
  A prévia mostra o lettering sobre um frame do vídeo, na posição do CT.
- Vinhetas: abertura e fechamento com Sim/Não, templates do servidor (por enquanto exemplos) e envio de vinheta do editor.
- Trilha: CT por padrão, com volume do fundo.

## 8. Arquitetura futura e dúvidas já respondidas
- Na Vercel ou no GitHub Pages, a página seria só servida; o vídeo continua no PC.
  Para isso funcionar, o gerador de XML precisa virar JavaScript e as chaves precisam ir para o servidor.
  Não vale passar o áudio pelas funções da Vercel, que têm limite de tamanho.
- **MP4 pronto**: exige renderizar, ou seja, decodificar, compor letterings e inserts, mixar o áudio e codificar.
  - Opção A: no navegador, com WebCodecs + Canvas, no PC do editor, sem infraestrutura nova.
  - Opção B: num servidor, com upload do original, armazenamento, fila e máquinas de renderização.
  - Os letterings e o tratamento de áudio teriam de ser recriados fora do Premiere.
  - Recomendação: manter o XML como saída principal e testar um MP4 1080p no navegador para revisão.
- Próximos passos sugeridos:
  - o Claude sugerir cortes de palavras soltas (engasgos);
  - opção de mostrar a largura real dos cortes na etapa Cortes;
  - testar nos PCs do SENAI e pedir à TI a liberação de `api.elevenlabs.io`, `api.anthropic.com`/`openrouter.ai` e `pixabay.com`;
  - levar o gerador para JavaScript;
  - implementar as opções Sim/Não da vinheta final e da trilha no gerador.
