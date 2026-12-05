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
| `abrir_plataforma.ps1` | "Servidor" local em http://127.0.0.1:8765/ (PowerShell + .NET HttpListener). Rotas `GET /chaves` e `POST /exportar` |
| `Abrir Plataforma.bat` | Abre com dois cliques; há um atalho **"Plataforma de Decupagem"** na Área de Trabalho (OneDrive\Desktop) |
| `salvar_chaves.ps1` + `Salvar Chaves.bat` | Guardam as chaves criptografadas com DPAPI em `%APPDATA%\PlataformaDecupagem\chaves.json` |
| `LEIA-ME.md` | Passo a passo de uso |

- O esboço visual publicado (artifact) está em https://claude.ai/artifact/WD1zgX8QRkqpERCWikadBj. É só uma maquete, não é o app que funciona.
- Os `.ps1` precisam ser salvos em **UTF-8 com BOM**: o PowerShell 5.1 lê sem BOM como ANSI e estraga os acentos.

## 3. Fluxo do app: 3 etapas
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
   - **Respiro**: −/+ 3 quadros (Shift: 10) antes e depois de cada trecho, de −15 a +90 quadros. Ao ajustar, a emenda toca na hora.
   - Há um resumo dos cortes e o botão **Validar cortes e ir para a edição**.
3. **Edição**: aparece **só o texto mantido**. Falas e pausas cortadas, palavras cortadas e blocos vazios ficam escondidos.
   - Coluna Vídeo: Apresentador em tela, envio de imagem ou vídeo, busca no Pixabay e lettering (Lettering-esquerda ou CaixaLateral-direita), com campo de texto.
   - Biblioteca no estilo Canva, com abas Letterings, Trilhas e Vinhetas.
   - Interruptor "Tratar áudio", campo da pasta do vídeo e botão **Exportar XML**.

As etapas compartilham os mesmos dados. Voltar aos Cortes e devolver um trecho faz ele reaparecer na Edição, e as escolhas feitas na Edição são mantidas.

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
- A página monta `<video>_plataforma_plano.json` e `<video>_plataforma_graficos.json` no **formato do pipeline do CT que já funciona**.
- O `POST /exportar` grava os dois arquivos na pasta do vídeo e roda `Videos_CT/scripts/gerar_video_ct.ps1`.
  O gerador copia a estrutura de `Videos_CT/video_01.xml` (referência validada no Premiere).
- No Premiere, pelo Painel CT: bloco 1 importa o XML, bloco 2 aplica os gráficos (MOGRTs), bloco 3 aplica o tratamento de áudio.
- Detalhes do plano:
  - `inicioConteudo` 5,005 s;
  - camera com escala `56.5*3840/largura` e centroX `0.031901*3840/largura`;
  - cortes = os mesmos trechos que a prévia toca;
  - B-roll enviado pelo editor precisa estar **na mesma pasta do vídeo**;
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
- O **cache em `localStorage`** guarda a transcrição e a decupagem por nome + tamanho + idioma + número de falantes, para não pagar duas vezes.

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
