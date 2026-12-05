# Plataforma de Decupagem do CT ("Protótipo Assistente Edição") — guia completo para um chat novo

> **Para o Claude que está lendo isto:** este arquivo reúne tudo o que foi construído, decidido e aprendido até
> **05/12/2026**. Leia inteiro antes de mexer em qualquer coisa. Ele substitui a conversa original. Os detalhes
> históricos (com datas e o porquê de cada mudança) estão em `APRENDIZADOS.md`, na mesma pasta. O código completo está
> em `CODIGO_COMPLETO.md`, e a explicação de cada etapa para leigos está no documento "Plataforma de Decupagem do CT —
> como funciona cada etapa".
>
> **Para o usuário:** para começar um chat novo, abra o Claude Code na pasta `C:\Users\gabri\Claude Cowork` e escreva:
> *"Leia o `Plataforma_Decupagem\GUIA_COMPLETO_NOVO_CHAT.md` e o `APRENDIZADOS.md`. Quero continuar a plataforma: …"*

---

## 0. Como trabalhar com este usuário (regras que valem sempre)

1. **Responda sempre em português do Brasil**, direto e sem enrolação.
2. **Quem decide o visual e o comportamento é o usuário.** Ele manda prints marcando o que quer. Faça exatamente o que
   foi pedido. Quando houver mais de um jeito bom, mostre opções (mockups) e deixe que ele escolha.
3. **Teste no navegador antes de dizer que está pronto.** O padrão é abrir a página no Chrome (servidor local),
   recarregar com um parâmetro novo (`?v=algo`) para fugir do cache, simular o fluxo com o botão **Vídeo Teste**,
   medir e tirar print. Diga com honestidade o que foi testado e o que não foi.
4. **Depois de mudar o `index.html` ou um `.js`, a página precisa ser recarregada (F5).** Uma aba antiga continua com o
   código anterior (isso já causou um "bug" que era só a aba velha).
5. **Atualize o `APRENDIZADOS.md`** a cada mudança relevante: o que mudou, por quê, como foi testado e o que ficou
   pendente.
6. **Peça permissão antes de:**
   - gastar créditos de API (chamada real à Anthropic, à ElevenLabs ou ao YouTube);
   - instalar programas (ex.: `winget install yt-dlp`);
   - baixar arquivos da internet.
7. **Chaves de API:** ficam criptografadas (DPAPI) no PC do usuário. Nunca leia, mostre ou mande para outro lugar que não
   seja o serviço dono da chave.
8. **Arquivos de outro chat:** `Videos_CT/scripts/gerar_video_ct.ps1` e `Videos_CT/scripts/REGRAS_EDICAO_CT.md`
   pertencem a outra conversa (a dos vídeos do CT). Só faça edições **mínimas e aditivas** e **avise o usuário** quando
   fizer.
9. **Intocáveis (regra geral do `CLAUDE.md`):** não modificar `Podcasts_CT/Projeto_premiere/template_podcast_ct.prproj`
   nem apagar `Podcasts_CT/_automacao/Sequence07_referencia.xml`. Nunca salve nada dentro dos `.prproj` do usuário: só
   leia.
10. **Arquivos `.ps1` devem ser salvos em UTF-8 COM BOM.** O PowerShell 5.1 lê sem BOM como ANSI e estraga os acentos.
11. **Ambiente:** Windows 11, PowerShell 5.1, Chrome. **Sem Python.** O ffmpeg existe via WinGet
    (`%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_…\ffmpeg-9.0.2-full_build\bin\ffmpeg.exe`). O yt-dlp ainda
    **não** está instalado.
12. **YouTube: só Creative Commons (CC BY).** Nunca ampliar para vídeos comuns (Termos do YouTube e direito autoral).

---

## 1. O que é o projeto

- **Objetivo:** uma plataforma no navegador para a equipe de vídeo dos **Cursos Técnicos (CT) do SENAI**:
  1. o editor envia o vídeo bruto;
  2. a ferramenta transcreve e **decupa pela transcrição** (sugere cortes e blocos);
  3. o editor revisa: cortes, validação contra o roteiro, inserts (imagens e vídeos) e motions (grafismos animados);
  4. sai um **XML (FCP XML) para o Premiere**, mais os arquivos de mídia gerados.
- **Premissas do usuário:**
  - nada é instalado nos PCs do SENAI (só navegador; no protótipo há um "servidor" PowerShell local);
  - **o vídeo nunca sai do PC do editor**: só o áudio vai para a transcrição e só o texto vai para a IA;
  - no produto final, a parte pesada (chaves, IA, modelos) fica num servidor da equipe e a parte leve (vídeo, prévia,
    edição) no navegador.
- **Nome na tela:** "Protótipo Assistente Edição" (logo + "Studio" na barra do topo). Sem logo do SENAI.
- **Visual:** inspirado no "CineLab Studio" do usuário. Fonte Poppins, destaque violeta (`#6b5cf6` no claro e `#7b6dfa` no
  escuro), fundo azul-marinho escuro com brilho violeta (claro: cinza-claro com cartões brancos), botão Escuro | Claro, menu
  lateral de etapas e barra de progresso em segmentos. A página ocupa a largura toda (o monitor do usuário tem 2560 px).

---

## 2. Como rodar

1. Dois cliques em **`Abrir Plataforma.bat`**, que roda `abrir_plataforma.ps1`. Abre uma janela preta (deixe aberta) e o
   navegador em **http://127.0.0.1:8765/**.
   - Há um atalho "Plataforma de Decupagem" na Área de Trabalho (OneDrive\Desktop).
2. Chaves: **`Salvar Chaves.bat`** (roda `salvar_chaves.ps1`) pede ElevenLabs, Anthropic ou OpenRouter, Pixabay e YouTube
   Data API. As chaves são guardadas com DPAPI em `%APPDATA%\PlataformaDecupagem\chaves.json`. A página as lê pela rota
   `GET /chaves`, que só responde para o Host e o Origin `127.0.0.1:8765`. A engrenagem no topo também permite ver e editar
   as chaves.
3. Para testar sem gastar API, use **"Vídeo Teste"**, na tela de upload (ver seção 9).
4. Se mudar o `abrir_plataforma.ps1`, **reinicie o servidor**: feche a janela e abra o `.bat` de novo. Quando o Claude
   roda o servidor, ele fica num terminal; para reiniciar, pare e rode `abrir_plataforma.ps1` de novo.

---

## 3. Arquivos (pasta `C:\Users\gabri\Claude Cowork\Plataforma_Decupagem\`)

| Arquivo | Linhas | O que é |
|---|---|---|
| `prototipo/index.html` | ~3160 | O app inteiro: HTML + CSS + JavaScript puro, sem framework e sem build. Upload, Cortes, Validação, Inserts, prévia, linha do tempo, exportação. |
| `prototipo/motion.js` | ~915 | Etapa Motion: 17 templates em Canvas, estilos, categorias, gizmo, posições padrão, IA dos motions, legenda do preview, export `.mov` com alfa. |
| `prototipo/motion_som.js` | ~125 | Efeitos sonoros dos motions, sintetizados com Web Audio (preview e WAV no export). |
| `prototipo/youtube.js` | ~100 | Inserts do YouTube **só Creative Commons**: busca, célula, prévia sincronizada (IFrame API), download do trecho no export, créditos. |
| `prototipo/teste.js` | ~75 | **Temporário (desenvolvimento):** "Vídeo Teste", que salva e reabre um vídeo já processado sem gastar API. |
| `prototipo/lib/mediabunny-1.66.5.min.js` | — | Biblioteca Mediabunny (terceiros): lê o vídeo, extrai o áudio e faz a cópia leve da prévia. |
| `prototipo/letterings/*.jpg`, `prototipo/trilhas/ct-trilha.mp3` | — | Miniaturas dos MOGRTs do CT e 45 s da trilha (recursos escondidos por enquanto). |
| `prototipo/mockups/motion.html` | — | Mockup aprovado da etapa Motion. |
| `abrir_plataforma.ps1` | ~380 | "Servidor" local (PowerShell + .NET HttpListener): serve a página, chaves, exportação (roda o gerador), motion (ffmpeg), YouTube (yt-dlp), Vídeo Teste. |
| `salvar_chaves.ps1` + `Salvar Chaves.bat` | — | Guardam as chaves com DPAPI. |
| `Abrir Plataforma.bat` | — | Abre o servidor e o navegador. |
| `LEIA-ME.md` | — | Passo a passo de uso (curto). |
| `APRENDIZADOS.md` | ~630 | Histórico detalhado de decisões, testes e pendências (fonte da verdade com datas). |
| `teste_local/pacote.json` | — | Dados do Vídeo Teste (transcrição, decupagem, roteiro). |
| **Fora da pasta:** `Videos_CT/scripts/gerar_video_ct.ps1` | ~370 | **Gerador do XML** (do outro chat). Lê o `_plano.json` e escreve o XML copiando a estrutura de `Videos_CT/video_01.xml`, que foi validado no Premiere. |

---

## 4. Arquitetura e dados (o essencial para mexer no código)

### 4.1 Tempos
- **Tempo T (original/virtual):** cada fala, palavra, corte e insert é guardado no tempo do vídeo original. Com várias
  partes (arquivos), todas vivem numa **linha virtual única**: a parte k começa em
  `off = soma das anteriores + 2 s` (`GAP_PARTES=2`).
- **Tempo editado:** o tempo da versão cortada.
  - `calcRanges()` monta `ranges` (trechos mantidos `{s,e,acc}`) e `edDur`.
  - `src2ed(t)` e `ed2src(x)` convertem entre os dois.
  - Folgas: −0,05/+0,12 s (junto a palavra cortada: −0,02/+0,04).
  - Trechos com menos de 0,35 s entre si se juntam, mas **nunca** através de palavra cortada nem de quebra manual.
- `keptGroups(it)`: trechos mantidos de uma fala, com o **respiro padrão CT de 3 quadros** antes da 1ª palavra
  (`RESPIRO_BASE_INI_F=3`) mais o respiro do usuário (`padIniF`/`padFimF`), limitado ao arquivo da fala
  (`limitesParte`).

### 4.2 Estruturas
- `items[]`: o roteiro.
  - `type:'band'` = bloco (nome, `_k`).
  - `type:'row'` = fala, com:
    - texto e tempos: `t`, `start`, `end`, `words[{t,s,e,cut}]`;
    - estado de corte: `cut`, `silencio`, `padIniF`, `padFimF`, `quebra`;
    - ligações: `parte`, `sid` (nº do trecho da transcrição);
    - inserts: `sel` (palavras selecionadas nos Inserts), `v` (o insert), `sug`/`kw` (sugestão da IA, guardada mas
      **não exibida**);
    - elementos da tela: `el`, `vcEl`.
- Insert `it.v`:
  - `{kind:'ap'}` = apresentador (sem insert);
  - `'up'` = enviado do computador (`name`, `size`, `url`, `isVideo`, `dur`, `w`, `h`);
  - `'stock'` = Pixabay (`q`, `hits`, `idx`, `arquivo` após baixar);
  - `'yt'` = YouTube CC (`q`, `hits`, `idx`, `ini0[id]` = início no vídeo do YouTube).
  - Todos guardam **`ini`/`fim`** (tempo T do trecho coberto). `insRange(it)` devolve esse trecho, ou 3–4 s do início
    da fala se não houver.
- `fontes[]`: os arquivos de vídeo (`file`, `name`, `size`, `url`, `dur`, `w`, `h`, `off`, `enq{z,ox,oy}`, `tr` (a
  transcrição), `assin`, `thumb`, `quadros`). `vid = fontes[0]`.
- `moList[]`: os motions `{id, tpl, campos, srcT, dur, xf?, som?, ia?}`.
  - `moPeds`: falas marcadas para motion (item → `{sel, dur, tpl}`).
- `modo`: `'cut'`, `'val'`, `'ed'` (Inserts) ou `'mo'` (Motion). `#view-ed` ganha as classes `modo-cortes`,
  `modo-validacao`, `modo-edicao` ou `modo-motion`.
- Liberação das etapas: `ready` (Cortes) → `validado` (Validação) → `conferido` (Inserts e Motion) → `moVisto`.

### 4.3 Prévia (player)
- `PV = criarPV(els)`: um `<video>` por parte. Só o atual aparece; os outros ficam com `hidden`.
  - `PV.currentTime` lê e escreve o tempo T e troca de arquivo sozinho (`fonteDe(T)`).
  - `PV.tocando` = a pessoa mandou tocar.
  - `videoPrincipal()` devolve o PV.
- `playerStep()` roda em `requestAnimationFrame` **e** em `setInterval(100)`, porque a aba em segundo plano congela o rAF.
  Ele:
  - pula os cortes e segue entre partes;
  - para no fim do último trecho;
  - pinta agulha, fala e palavra atuais (o roteiro rola para deixar a fala a 15% da altura: `seguirRoteiro`);
  - chama `pintaInsert` e `pintaMotion`.
- **Troca fluida entre partes:** cada vídeo escondido fica parado no começo do 1º trecho dele
  (`preposicionarPartes`).
- **Troca fluida dentro da mesma parte (05/12):** um 2º `<video>` "sombra" (`PV.sombra`) fica parado no começo do
  próximo trecho (`sombraPreparar`). Na passagem, `sombraTrocar` troca os papéis, sem busca.
  - Antes, cada salto (o silêncio entre falas) congelava ~0,9 s.
- `vigiaQuadros`: se o tempo anda e não chega quadro novo por 1,2 s, reposiciona o vídeo (decodificador 4K travado).
- **Camadas no preview:** vídeo → insert (`.insov`/`.ytov`, z 2) → legenda (`.prevleg`) e motions (`canvas.moov`, z 3)
  → gizmo (z 4).
- **Câmera Sony XAVC** (4K H.264 57 Mb/s com áudio PCM big-endian) não toca no navegador. O app gera uma **cópia leve
  540p** pela Mediabunny só para a prévia; o XML aponta para o original.

### 4.4 Linha do tempo
- Régua, faixa dos trechos (lilás) e marcas onde algo foi removido (passar o mouse mostra o quê). Agulha com etiqueta
  de tempo. Zoom até ~5 s na tela (Ctrl + roda).
- Teclado: ← → 1 quadro, Shift 5 s, Home e End.
- **Inserts:** faixa própria `.inslane` (48 px) com um bloco por insert. O vídeo fica numa barra fina (16 px).
  - Arrastar o bloco move o insert. Clicar seleciona e mostra as alças, que mudam começo e fim (mínimo 0,5 s).
  - O insert não passa por cima do vizinho. O tempo é gravado em `it.v.ini/fim`.
- **Motion:** três faixas — motions em cima, em evidência (`.molane`, 48 px); inserts no meio (32 px, cor apagada,
  editável); vídeo embaixo.
  - O motion selecionado tem alças: direita = duração (0,5–30 s); esquerda = começo, mantendo o fim.

---

## 5. As etapas (comportamento atual — detalhe para reproduzir)

### 5.1 Upload do vídeo
- **Vídeos:** um ou vários arquivos (gravação em partes). A ordem inicial segue o nome com números naturais. Aparecem
  como quadrinhos compactos (← → ou arrastar para reordenar), que **nunca podem ficar cortados embaixo**.
- **Opções:**
  - idioma (pt/en/es) e pessoas falando;
  - **Roteiro (opcional):** colar ou arrastar `.txt`/`.md`/`.docx`/`.srt`/`.vtt`. O `.docx` é lido sem biblioteca:
    zip → `word/document.xml` com `DecompressionStream('deflate-raw')`;
  - switch **"Sugerir separação em blocos"** (`ct-blocos`): desligado, fica um bloco só ("Início");
  - **Motor da transcrição:** Scribe v3 · novo / v2 · padrão / v1 (`ct-motor`). Erro 422 de modelo cai para o
    anterior.
- **Editor de enquadramento:** clicar num quadrinho abre o editor.
  - Quadro no formato final (16:9, ou 9:16 se o vídeo for vertical); arrastar = posição; zoom 100–300%.
  - Botões Centralizar, Voltar ao padrão e Aplicar a todas as partes.
  - Timeline com agulha para escolher o quadro de base; o vídeo do editor fica sempre pausado.
  - Padrão = **100% e centralizado**. Guardado em `f.enq`.
  - Também abre nas etapas 2–5 pelo botão no canto do preview (✕, Esc ou clique fora desfazem).
- **"Enviar":** soltar o vídeo só lê o arquivo. O processamento começa no Enviar, que vira "Enviado". "Ir para os
  cortes" fica roxo quando termina. Uma barra grande mostra "Processando…" e fica verde no fim.
- **Processamento:**
  1. **Lendo:** `<video>` + Canvas, com a Mediabunny de reserva. Se não tocar, gera a cópia leve.
  2. **Áudio:** Mediabunny → WAV pcm-s16 mono 16 kHz.
  3. **Transcrição:** ElevenLabs `POST /v1/speech-to-text`, com `model_id` (motor), `language_code`, `diarize`,
     `timestamps_granularity=word` e `tag_audio_events`.
  4. **Segmentação por frase** (`segmentar`, `SEG_VERSAO=2`):
     - a fala fecha em `.` `:` `?` `!` `…`;
     - exceções: troca de falante, pausa > 1,5 s, ≥ 45 palavras quebra na próxima vírgula, ≥ 80 palavras quebra de
       qualquer jeito.
  5. **Decupagem com IA:** Claude Opus 5.5, saída JSON com `SCHEMA` (`titulo`, `blocos`, `cortes`, `avisos`,
     `sugestoes`, `comparacao`) e prompt `SYS`.
     - **Regras do prompt:**
       - **a última tomada é a correta** (as anteriores são cortadas como "tomada descartada"/"repetição"), salvo se a
         última estiver abandonada ("começo falso");
       - "fora do conteúdo" para conversas com a equipe;
       - "vício" só para trecho inteiro de hesitação;
       - nunca cortar conteúdo técnico único;
       - **avisos só no formato `Cortar "assim," do início.`** (na tela só aparecem avisos que começam com
         "Cortar"/"Corte");
       - de 3 a 7 blocos.
     - Se houver roteiro, ele vai na mesma chamada e volta a lista `comparacao`.
     - Com várias partes: uma chamada só, com o cabeçalho "--- Parte N (arquivo) ---" e tempos locais.
     - `DEC_VERSAO` versiona as instruções.
- **Sem reaproveitamento (decisão do usuário):** nada de transcrição ou decupagem vai para o `localStorage`. Todo envio
  refaz tudo. Só dentro do mesmo envio a transcrição fica em memória para "Tentar de novo".
  - **Por quê:** dois `video_06.MP4` de pastas diferentes tinham o mesmo nome e o mesmo tamanho, e um recebeu a
    transcrição do outro.
- **Sem chaves:** abre um roteiro de exemplo.

### 5.2 Cortes
- **Mostra:** só a prévia e o texto. Cortes da IA aplicados; falas cortadas em cinza apagado (vermelho só para erros).
- **Cortar:**
  - clicar numa palavra corta só ela; arrastar corta várias;
  - clicar no espaço vazio da fala corta a fala inteira;
  - tesoura por fala.
  - Ao soltar, toca a versão cortada da fala.
- **Respiro:** "Respiro antes [+] n [−]" e "[−] n [+] Respiro depois". Anda de 3 em 3 quadros (Shift = 15), de −15 a
  +90. É somado ao respiro base de 3 quadros.
- **Lápis da fala:** quebra manual da fala na palavra clicada. A 2ª metade vira fala nova (`quebra:true`), sem separador
  de bloco, e vira um ponto de corte no XML. "Juntar com a fala de cima" desfaz.
- **"Editar blocos":** mostra o "+" entre as falas (novo bloco) e o "−" dos blocos.
- **Resumo** compacto ao lado do título: falas · pausas · palavras · duração final.
- **"Ordem das partes":** quadrinhos reordenáveis; recalcula os offsets e reordena o roteiro.
- **Avisos da IA** aparecem na fala (ex.: `Cortar "Sim," do início.`).
- **Botão:** "Concluir cortes e ir para a validação".

### 5.3 Validação
- **Mostra:** o texto já cortado, em uma coluna, sem edição. As diferenças com o roteiro aparecem na fala (caixa âmbar,
  palavras divergentes destacadas) e "Faltou gravar" entre as falas.
- **Responsiva:** o apontamento some se a fala ou as palavras divergentes foram cortadas.
- **Cartão embaixo da linha do tempo:** estado, "Trocar roteiro" ou colar e **"Comparar com a IA"**, que refaz a
  chamada só para a comparação, com barra de progresso.
- **Legendas:** o switch aparece a partir daqui.
- **Botão:** "Ir para os inserts".

### 5.4 Inserts
- **Mostra:** só o texto mantido. Coluna VÍDEO | ÁUDIO. Cada fala tem "+ Inserir imagem ou vídeo".
- **Origens:**
  - "do computador";
  - "banco de vídeos (Pixabay)";
  - "YouTube (só Creative Commons)".
- **Selecionar palavras** (clicar ou arrastar) mostra "Palavras selecionadas", **Buscar vídeo**, **▶ YouTube CC** e
  **Limpar**. O insert cobre exatamente as palavras selecionadas.
- **Busca no Pixabay:**
  - antes da busca, `termoComIA` (Claude, effort low) gera 2–3 substantivos visuais em inglês e alternativas;
  - filtro: as tags precisam bater com ≥ 2 palavras da busca.
- **YouTube CC:**
  - busca: YouTube Data API `search?type=video&videoLicense=creativeCommon&videoEmbeddable=true&safeSearch=strict`
    (100 unidades da cota de 10 mil por dia) + `videos?part=status` para confirmar `creativeCommon`;
  - célula: selo "CC BY", "↻ Outro", "Começa em mm:ss", "usar ponto do preview" e o link para o YouTube;
  - prévia com o player oficial `youtube-nocookie`, sincronizado com a agulha.
- **Preview:** o insert aparece por cima do apresentador só no trecho dele, mudo, com o áudio do apresentador.
- **Faixa de inserts** na linha do tempo (arrastar e redimensionar; ver 4.4).
- **Sugestões da IA ("✦ Sugestão…") NÃO aparecem (pedido do usuário). Não reintroduzir.**
- **Resumo:** inserts · enviados · do banco.
- **Botão:** "Ir para Motion".

### 5.5 Motion (última etapa)
- **Categorias** na lateral, embaixo de "Motion" (`MO_CATS`, `ct-mocat`): Todos (17) · Nome e cargo · Títulos ·
  Frases · Explicações · Listas e etapas · Números · Alertas. Clicar filtra a grade de templates.
- **17 templates** (Canvas 2D 1920×1080, função pura do tempo; a mesma função desenha miniatura, preview e quadro do
  export):
  - `let` Lettering — **UMA palavra só** (`moUmaPalavra`; o editor não aceita espaço);
  - `cx` Caixa lateral; `tt` Título de bloco; `nb` Número em destaque; `ls` Lista; `nc` Nome e cargo;
    `en` Encerramento;
  - `hl` Marca-texto; `co` Callout (vivo, segue animando); `pb` Barra de progresso; `vs` Comparação; `et` Etapas;
    `qt` Citação; `ck` Checklist;
  - `al` Atenção (amarelo e preto fixos);
  - `qz` Você sabia?; `tw` Máquina de escrever.
- **Estilos:** CT padrão (`#343c42` / branco / `#2b86bd` / `#8fc6e8`), Minimal e Destaque (`ct-moestilo`).
- **Posições padrão** (`MO_ANC` + `moXfAuto`):
  - margens: laterais 96 px, topo 108 px; base acima da área da legenda (~218 px de baixo);
  - **todos entram EM CIMA**, alinhados ao topo, **menos o Nome e cargo**, que fica embaixo à esquerda;
  - **nenhum no centro**, por padrão (rosto da apresentadora): só esquerda ou direita;
  - largura máxima de 720 px (`MO_LARG_MAX`): o motion encolhe para caber;
  - Caixa lateral encostada na borda direita; Callout à direita, no meio da altura; Encerramento em tela cheia.
- **Ajustes de posição:**
  - **gizmo:** clicar no motion no preview → arrastar move, os cantos redimensionam (25–300%), "Restaurar" volta ao
    padrão;
  - ajuste de um template vira o padrão dele (`ct-moxf4`).
- **Marcar e gerar:**
  - clicar na área vazia da fala marca a fala inteira; arrastar marca só as palavras;
  - o rascunho aparece na hora (regras locais `moTplAuto`: % → `pb`; cuidado/atenção → `al`; número → `nb`; lista →
    `ls`; até 2 palavras → `let`; até 8 → `hl`; senão `cx`);
  - painel da fala: duração (vazia = tempo exato das palavras), template (Automático ou fixo), Ver, Criar agora,
    Desmarcar.
- **"✦ Gerar motions com a IA":**
  - com falas marcadas: gera só elas (`MO_SYS`, `MO_SCHEMA`);
  - sem nada marcado: manda o roteiro inteiro e a IA escolhe onde pôr (`MO_SYS_AUTO`: um motion a cada 15–25 s, variar
    os templates);
  - sem chave: regras locais.
- **Editor do motion** (etiqueta ✦ na fala): campos, duração, template (agrupado por categoria), posição,
  "Efeito sonoro", ±0,5 s, ver, remover.
- **Sons** (`motion_som.js`, Web Audio, sem arquivos): whoosh, swish, pop, tick, tecla, ding, brilho, hit, bipe, sobe,
  check, marcador. Uma trilha por template. O botão "🔊 Sons" (`ct-mosom`) liga e desliga. Também vão para o export
  como WAV.
- **Legendas** no preview (switch, `ct-moleg`), no padrão do YouTube: branca em fundo preto 75%, 2 linhas. Não vão para
  o XML.
- **O preview do Motion mostra os inserts** das etapas anteriores, com os motions por cima.
- **Botão "Exportar XML e Inserts"** (`exportarComMotions`):
  1. se houver vídeos do banco ou do YouTube não baixados, pede a pasta do projeto do Premiere
     (`showDirectoryPicker`), baixa para `<projeto>\inserts` e grava `creditos_youtube.txt`;
  2. renderiza cada motion: quadros RGBA em gzip → `/motion/quadro?raw=1` → `/motion/fechar` → ffmpeg ProRes 4444
     com alfa (`yuva444p`), 29,97 fps, em `Documentos\Plataforma Decupagem\Motion\<vídeo>\<template>_<hash>.mov`
     (o hash evita renderizar de novo);
  3. renderiza os sons (WAV 48 kHz) em `/motion/som`;
  4. `POST /exportar` → XML.

---

## 6. Exportação (plano JSON → gerador → XML)

- **Plano:** a página monta o `_plano.json` no formato do pipeline do CT.
  - `cameras[]` (uma por parte): nome, tamanho, assinatura, escala = z × max(1920/w, 1080/h) × 100, centroX/Y.
  - `cortes[]`: `seqInicio`, `seqFim`, `origemInicio`, `camera` — os mesmos trechos que a prévia toca.
  - `broll[]`: inserts enviados ou baixados, nos tempos de `it.v.ini/fim`.
  - `motions[]`: o `.mov` (vai para a V3) e o `som` (pares estéreo novos depois da última faixa, A7/A8).
  - `plataforma`: pendentes do Pixabay e do YouTube, `creditosYoutube`, `tratarAudio:null`.
- **`SOMENTE_VIDEO=true`:** só o vídeo decupado (V1 + A1) + inserts (V2) + motions (V3) + sons. Sem vinheta, trilha,
  transições nem letterings MOGRT. Eles voltam numa etapa própria.
- **Sem campo de pasta:** o navegador não sabe o caminho do arquivo, então manda nome + tamanho (+ `assinatura`).
  - `assinatura` = SHA-256 de 3 pedaços de 64 KB a 25/50/75% do arquivo; ficam os 16 primeiros dígitos hex.
  - O servidor procura no PC: pastas recentes (`pastas_recentes.txt`), depois o perfil do usuário e os outros discos,
    por até 25 s.
  - Se não achar, vai como `C:/MIDIA_OFFLINE/<nome>` com `permitirOffline`, e o Premiere pede para localizar.
- O servidor grava em `%TEMP%\PlataformaDecupagem\<data_hora>\`, roda `gerar_video_ct.ps1` e devolve o texto do XML
  para a página baixar.
- **Nome do XML** = nome do arquivo original sem extensão (`video_01.MP4` → `video_01.xml`). Com várias partes,
  `videoexported.xml`.
- **Voz:** o gerador põe a voz **igual ao original** — estéreo L+R num par A1/A2. `camera.audioMono:true` volta ao modo
  antigo.
- **No Premiere:** Painel CT — bloco 1 importa o XML, bloco 2 aplica os gráficos (MOGRTs), bloco 3 aplica o tratamento
  de áudio.
- **XML para o Premiere:**
  - XML escrito "pela especificação" importa vazio: é preciso copiar o formato que o Premiere exporta
    (`Videos_CT/video_01.xml`). Ver `Premiere_XML_guia.md`.
  - Não passam pelo XML: textos de MOGRT, Essential Sound, VST, Transform.

---

## 7. Servidor local (`abrir_plataforma.ps1`) — rotas

| Rota | O que faz |
|---|---|
| `GET /` e arquivos | Serve `prototipo/`. |
| `GET /chaves` | Devolve as chaves descriptografadas (só para Host e Origin `127.0.0.1:8765`). |
| `POST /exportar` | Recebe o plano, acha as mídias no PC, roda `gerar_video_ct.ps1` e devolve `xmlTexto`. |
| `POST /motion/quadro` | Quadro do motion (`raw=1`: RGBA em gzip; `copia=1`: repete o anterior; ou PNG). |
| `POST /motion/fechar` | Monta o `.mov` ProRes 4444 com alfa via ffmpeg (o stdin recebe os quadros descomprimidos). |
| `POST /motion/som` | Grava o WAV do motion ao lado do `.mov`. |
| `POST /youtube/baixar` | yt-dlp com `--match-filter "license~='(?i)creative commons'"`, `--download-sections` (só o trecho), avc1 ≤1080p, mp4. Sem yt-dlp: "instale com: winget install yt-dlp". |
| `GET /youtube/arquivo` | Entrega o mp4 baixado (de `%TEMP%\PlataformaDecupagem\youtube\`). |
| `/teste/info`, `/teste/pacote`, `/teste/salvar`, `/teste/proxy`, `/teste/midia` | Vídeo Teste. Serve o vídeo achado pelo nome + tamanho + assinatura, com Range em pedaços de 2 MB, `WriteAsync` com limite de 3 s e `Abort` quando o navegador para de ler (sem isso, o servidor travava). |

O servidor atende **um pedido por vez**. Nada pode ficar preso numa escrita síncrona.

---

## 8. APIs

- **CORS:** ElevenLabs, Anthropic, OpenRouter, Pixabay e YouTube Data API aceitam chamadas direto do navegador.
- **Anthropic direto:**
  - cabeçalhos `x-api-key`, `anthropic-version: 2026-10-21` e `anthropic-dangerous-direct-browser-access: true`;
  - `fallbacks:"default"` com o beta `server-side-fallback-2026-07-01` (repete sem fallback se der 400);
  - streaming SSE;
  - tokens `sk-ant-oat…` vão como Bearer + beta `oauth-2025-04-20`;
  - modelo **Claude Opus 5.5**.
- **OpenRouter** (`sk-or-`): `https://openrouter.ai/api/v1/chat/completions`, modelo `anthropic/claude-opus-5.5`,
  `response_format` json_schema strict.
- `claudeJSON()`: chamada curta sem streaming (termos de busca, motions).
- **Pexels: desativado** (a API deles estava com problemas).
- **No produto final:** as chaves ficam no servidor, e a ElevenLabs usa token de uso único
  (`/v1/single-use-token/batch_scribe`).

---

## 9. Testar sem gastar API — "Vídeo Teste" (temporário)

- Depois de processar um vídeo de verdade, o link "Salvar este vídeo como Vídeo Teste" grava em
  `teste_local/pacote.json` a transcrição, a decupagem, o roteiro e as opções. O vídeo **não** é copiado: o servidor acha
  pelo nome + tamanho + assinatura.
- O botão **"Vídeo Teste"** (tela de upload) abre direto nos Cortes.
- No console do navegador:
  - `await vtAbrir()` abre o Vídeo Teste;
  - `validado=true; conferido=true; go('ed')` vai aos Inserts; `go('mo')` vai ao Motion;
  - stubs úteis: `keyVals.youtube='teste'`; sobrescrever `ytBuscar` para não gastar cota.
- **Para remover depois:** `teste.js`, o `<script>` e o bloco `#vteste` do `index.html`, e o trecho `/teste/` do
  servidor.
- **Medir a fluidez da prévia:** `requestVideoFrameCallback` em cada `<video>`, para registrar intervalos entre quadros.

---

## 10. `localStorage` (só preferências)

| Chave | Guarda |
|---|---|
| `ct-tema` | Tema claro ou escuro |
| `ct-blocos` | Switch "Sugerir separação em blocos" |
| `ct-motor` | Motor da transcrição |
| `ct-expandido` | Layout expandido |
| `ct-moestilo` | Estilo dos motions |
| `ct-mosom` | Sons ligados ou desligados |
| `ct-moleg` | Legendas no preview |
| `ct-mocat` | Categoria de motion escolhida |
| `ct-moxf4` | Posição e tamanho ajustados por template |

As chaves antigas `ct-tr:*` e `ct-dec:*` são apagadas ao abrir. **Não reintroduzir cache de transcrição ou decupagem.**

---

## 11. Layout (regras do usuário)

- **Menu lateral fino:** Upload do vídeo · Cortes · Validação · Inserts · Motion (as categorias do Motion ficam embaixo,
  só nessa etapa).
- **Coluna da esquerda:**
  - não rola: o preview se ajusta (`ajustaPrev`) e os botões ficam sempre visíveis;
  - mesma disposição em todas as etapas: preview; Tocar (grande) e Do começo, com o tempo; zoom; linha do tempo;
    legenda; cartão de ações embaixo.
- **Roteiro** à direita, na altura toda. A fala que toca fica a 15% do topo.
- **Expandido = layout A** (lado a lado).
- **Vídeo vertical** (`vid.h > vid.w`): vídeo 9:16 à esquerda e faixa de controles na largura toda (`.vstrip`).
- **Preview do Motion** do mesmo tamanho das outras etapas (809 px a 2560×1215).

---

## 12. Armadilhas já conhecidas

- Arquivo `.ps1` sem BOM estraga os acentos.
- O evento `close` do `<dialog>` não disparou no teste. Use uma função direta (`fecharEnq(aplicar)`).
- `toBlob`/`convertToBlob` de PNG levavam de 1 a 6 s por quadro: use RGBA + gzip (`CompressionStream`).
- A tag `<video>` para de ler a resposta quando já tem bastante buffer: o servidor não pode bloquear (ver 7).
- Mesmo nome + mesmo tamanho não identificam um arquivo: use a `assinatura`.
- Medir tamanho de um elemento escondido dá errado. Calcule só quando ele estiver na tela; o editor de enquadramento
  usa `visibility:hidden` e tenta de novo a cada 25 ms.
- Salto dentro do mesmo arquivo trava a imagem: use o vídeo sombra.

---

## 13. Pendências e próximos passos

- **Validar no Premiere:**
  - o `.mov` com alfa entra direto?
  - as faixas dos sons;
  - a voz estéreo A1/A2.
- **Sequência vertical no XML:** hoje sai 1920×1080; decidir 24 ou 29,97 fps.
- **YouTube CC:** criar a chave da YouTube Data API e instalar o yt-dlp (com permissão do usuário) para o teste real.
- **Testes reais pendentes:**
  - chamada real da Anthropic para os motions e para a comparação com roteiro (pedir permissão antes);
  - ouvir os sons dos motions e ajustar volume e timbre (`MO_SONS`).
- **Ajustes em aberto:**
  - Etapas (`et`) encolhe para ~46% na lateral; se o usuário reclamar, fazer uma versão vertical;
  - altura da Caixa lateral ajustada ao texto;
  - padding da prévia 0,12 → 0,10 s (dúvida em aberto).
- **Voltam numa etapa própria:** trilha, vinhetas, letterings MOGRT, tratamento de áudio ("Tratar áudio").
- **Futuro:**
  - servidor online (Vercel ou similar);
  - levar o gerador de XML para JavaScript;
  - chaves no servidor;
  - testar nos PCs do SENAI (liberar os domínios das APIs);
  - MP4 de revisão no navegador (WebCodecs).
- **Remover o "Vídeo Teste"** quando o desenvolvimento terminar.
