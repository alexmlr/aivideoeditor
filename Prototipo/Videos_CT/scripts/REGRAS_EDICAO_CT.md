# Regras de edição dos vídeos CT (padrão aprovado em 14/11/2026, video_01_v5)

Cada vídeo usa 3 arquivos em `Videos_CT/Projetos/CAP_gr_01/sequencias/`:
- `video_XX_vN_plano.json`: entrada do gerador `Videos_CT/scripts/gerar_video_ct.ps1 -Plano <arquivo>`, que gera `video_XX_vN.xml`
  (bloco 1 do Painel CT).
- `video_XX_vN_graficos.json`: MOGRTs (bloco 2 do Painel CT).
- O áudio da fala usa o preset fixo `Videos_CT/scripts/audio_fala_preset.json` (bloco 3).

Exemplo completo e aprovado: `video_01_v5_plano.json` + `video_01_v5_graficos.json` (copie a estrutura).
Dados de cada vídeo (cortes, transcrição no tempo final, roteiro, ilustras): `sequencias/pacotes/video_XX_pacote.txt`.

## Tempos
- A sequência final começa com a vinheta de 0 a 5,005 s. A apresentadora começa em `inicioConteudo` = 5,005.
- Os tempos da transcrição no pacote **já estão no tempo da sequência final** (com os 5,005 s). Use esses tempos direto em
  `broll.inicio/fim` e em `graficos.inicio/fim`.
- `cortes`: copie do pacote, sem alterar (são os tempos da decupagem, sem a vinheta).

## Plano (XML)
- `camera`: nome/caminho do vídeo original do pacote, `duracao` do pacote, 3840×2160, **escala 56.5, centroX 0.031901, centroY 0**
  (enquadramento do usuário).
- `template`: igual ao do video_01_v5 (Transicao_cima em 3,904 s e no fim −1,101 s, vinheta_final, trilha lose-51465 com o
  abaixamento). Não mexer.
- `brollDissolveQuadros`: 12 (Cross Dissolve na entrada e na saída de cada ilustra).
- **B-roll (ilustras):**
  - Cada ilustra marcada no roteiro entra **uma vez**, **dentro do bloco do roteiro onde está marcada**. A duração acompanha a fala, com mínimo de ~3 s (regra de 03/12/2026, ver seção "Posição e duração dos inserts").
  - Entra **exatamente quando a fala menciona algo que a imagem mostra de forma concreta**. A imagem tem que "bater" com a
    palavra dita. Use o link do roteiro (o slug descreve a imagem: ex. `funcionario-armazem-conferindo-estoque-tablet`).
  - Exemplo aprovado: o usuário moveu uma ilustra de "funcionário conferindo estoque com tablet" para a frase "o profissional de
    planejamento e controle da produção…". A pessoa na imagem = o profissional citado.
  - Comece cerca de 0,2 s antes da palavra-chave.
  - Duas ilustras não podem se sobrepor. Deixe pelo menos 1 s de apresentadora entre elas.
  - Uma ilustra não pode passar do fim do conteúdo nem começar antes de 5,005 s.
  - Footage fora de 16:9 ou com pixel não quadrado é tratado automaticamente. O gerador põe a escala para **preencher** o quadro
    (máx(1920/largura, 1080/altura)), e o bloco 1 do painel conforma o pixel para quadrado (Interpret Footage), como no caso
    1920×1010 com PAR 676:675.
  - Preencha `duracao`, `fps`, `largura`, `altura` com os dados do pacote. `nota` = trecho da fala + o que a imagem mostra.

## Gráficos (MOGRTs) — `graficos.json`
- `pastaMogrt`: `C:/Users/gabri/Claude Cowork/Videos_CT/MOGRT`; `faixaAudioPadrao`: 7. Todos os letterings/caixas na `faixaVideo` 5.
- **Vinheta** (sempre o 1º item): `mogrt "Vinheta"`, inicio 0, fim 5.005, faixaVideo 3, `textos.Titulo` = TÍTULO DO RECURSO do
  roteiro, quebrado em 2 linhas equilibradas com `\n`, `tamanhoFonte` **100** (desde 02/12/2026, o painel força 100; antes 120), `pontos {"Posição":[0.071875,0.230556]}`.
- **Marcação "Lettering" ou "caixa" no roteiro:**
  - **Lettering: tamanho e posição do texto conforme o número de linhas** (medido na edição do usuário, vídeo 02; quadro 1168×682):
    1 linha → `tamanhoFonte` 36 e `pontos.Posicao` [0.420377, 196/682]; 2 linhas → 46 e [0.420377, 146/682]; 3 linhas → 42 e
    [0.420377, 100/682]. Termo único (ex.: "Matérias-primas") fica em **1 linha**, sem quebrar no hífen. Esses valores substituem o
    `tamanhoFonte`/`Posicao` fixos do item abaixo.
  - Texto com **até 4–5 palavras** → `Lettering-esquerda`: `textos.Texto` em até 3 linhas curtas (`\n`), `tamanhoFonte` 46,
    `movimento {"escala":70,"posicao":[0.199467,0.275907]}`, `pontos {"Posicao":[0.420377,0.221408]}` (texto centralizado no
    círculo), `dissolveSaida` 11, `volumeAudioDb` 4 (ganho de +4 dB no som do lettering), duração ~4 s.
  - Texto com **mais de 4–5 palavras**, lista de itens, ou marcação "caixa" → `CaixaLateral-direita`: `textos.Textao` com **uma
    linha em branco entre as frases/itens** (`\n\n`), `movimento {"escala":85,"posicao":[0.822396,0.414815]}` (Position 1579,448 e Scale 85: ajuste do usuário no
    MCSGQ video_01 em 19/11/2026; antes era Scale 102.176 em 1518,540). Duração ~5 s para frase e
    ~9 s para lista (até o fim da explicação).
  - **Padrão da edição final do usuário (CAP_gr_01_v4, 14/11/2026):**
    - Fonte da caixa: **Barlow-Medium** desde 01/12/2026, a pedido do usuário. Antes era a **Barlow-Regular**, a original do template. Em 14/11 o usuário instalou a Barlow para todos os usuários e
      recusou tanto a Barlow-Bold (grossa) quanto a Bebas Neue. O painel aplica a fonte sozinho (`CT_FONTE_PADRAO`).
      Se precisar de outra, use `"fonte": "<nome PostScript>"` no gráfico.
    - **Toda linha separada por uma linha em branco**, inclusive conta e resultado (`100 × R$ 8,00\n\n= R$ 800,00`). **Entre blocos**
      (itens com mais de uma linha, ou comparações tipo PEPS/UEPS/MPM) use **2 a 3 linhas em branco** (`\n\n\n` ou `\n\n\n\n`).
      Ex.: `Ponto de pedido:\n\nquando solicitar\n\n\n\nEstoque mínimo:\n\nlimite de controle`.
    - Tamanho: 53 é o padrão. Com poucas linhas curtas pode subir até 60. Com 15 linhas ou mais, baixe para ~48.
    - Caixa que termina antes do fim natural do MOGRT (~10,3 s) e cortaria a animação de saída: Cross Dissolve de ~12 quadros no fim
      (`dissolveSaida` 12).
    - **Caixa longa (mais de ~10 s): o usuário divide em 3 pedaços:** (1) a entrada, os primeiros ~4,9 s do MOGRT; (2) um **Frame Hold**
      do quadro em 4,872 s (texto parado) até ~4–7 s antes do fim; (3) a saída, o resto da animação. O som da caixa fica só nos pedaços
      1 e 3. O painel ainda **não** faz o Frame Hold (a API não expõe). Por enquanto, marque `"estender": true` no gráfico e avise o usuário.
  - **Texto da caixa centralizado na vertical:** `pontos {"posicao-textao":[0.591012, Y/1057]}` com Y = 1185,5 − 33,5 × linhas
    (linhas = número de linhas do Textao, incluindo as em branco). Medido nos ajustes do usuário: 5 linhas → Y 1018; 9 linhas → Y 884.
  - Começa no instante em que a fala diz o termo (as palavras destacadas em amarelo no roteiro, `[HL:yellow]`). Uma lista começa no
    primeiro item.
  - Dois gráficos na V5 não podem se sobrepor.
  - Se várias marcações "Lettering" estiverem na mesma linha do roteiro, com termos ditos em sequência rápida (< 2 s entre eles),
    junte tudo numa `CaixaLateral-direita` em forma de lista.
- **Lettering que precisa ficar mais tempo** (a fala continua no assunto do lettering além dos ~4 s): use a mesma técnica da caixa
  longa, com entrada, **Frame Hold** do quadro com o texto parado e saída. Isso foi pedido pelo usuário em 14/11/2026. Marque
  `"estender": true` com o `fim` desejado. O quadro do hold no Lettering-esquerda ainda não foi medido (na caixa é 4,872 s).
- Lettering: no texto, escreva símbolos por extenso (o usuário trocou `100 → 60` por `100 para 60`).
- **Zooms automáticos (desde 01/12/2026, painel 2.0.0).** Foram copiados dos presets Transform do usuário na PPP_GR2 video_01_v9. Use sempre no graficos.json:
  `"zoomPadrao": [ {"faixaVideo":1,"ciclo":[{"de":100,"para":105},{"de":120,"para":110},null],"interp":0},
                   {"faixaVideo":2,"so":"imagens","ciclo":[{"de":120,"para":110},{"de":100,"para":105}],"interp":0} ]`
  - **Câmera:** o ciclo é Zoom In (100 → 105), Zoom Out (120 → 110) e sem zoom.
  - **Inserções em imagem:** alternam Zoom Out e Zoom In. As inserções em vídeo ficam sem zoom.
  - O zoom vai do 1º ao último quadro de **cada** clipe e estica com a duração. A curva é linear, como no preset, e o Shutter Angle é 0.
  - Vai no Motion > Scale (escala = base × valor/100). É equivalente ao Transform, que não passa por script nem por XML.
  - **Regras de 01/12/2026 (painel 2.0.1):**
    - na câmera, um corte de **até 2 s fica sem zoom** e não conta no ciclo (`"semZoomAte": 2`);
    - um corte de **mais de 5 s sempre leva zoom** (`"sempreZoomAcima": 5`);
    - nas imagens, o último keyframe fica **15 quadros depois do fim** (`"alemDoFimQuadros": 15`), para a imagem sair ainda em movimento, sem congelar.
  - Os keyframes ficam no tempo da mídia. Em imagem parada, que anda a 24 q/s, o painel converte pela razão mídia/sequência; antes o zoom parava em ~80%.

## Conferido na edição final do usuário (CAP_gr_01_v4, 6 vídeos)
- Os cortes da decupagem (V1) ficaram iguais nos vídeos 03 a 06. B-roll: tempos e dissolves de 12 quadros aceitos quase sem mudança.
  Ele só alongou uma ilustra quando a fala sobre ela continuava (até ~4,4–5,9 s, ex.: a última ilustra indo até o fim do corte).
- Lettering pequeno: ~4 s, Cross Dissolve de saída de ~11 quadros e +4 dB, todos mantidos. Trilha em loop com crossfade e
  abaixamento (−30 dB no 2º trecho) mantida.
- Ilustra 1920×1010 (PAR 676:675, video_05 ilustra_04): o usuário deixou Motion Scale 112 (altura) com Scale Width 100 (uniforme
  desligado).
- Grafia: use o texto do roteiro (com acentos), e não o da transcrição.

## Conferência roteiro × fala (sempre)
O usuário quer saber, sempre, onde a fala (já com os cortes) difere do roteiro. Rode
`comparar_roteiro.ps1 -Pacote <video_XX_pacote.txt> -Saida <pacotes/video_XX_roteiro_x_fala.md>` e repasse as diferenças relevantes
(palavras que faltam, trocadas ou a mais). Lembre que a transcrição automática costuma omitir números/valores e errar termos como
"almoxarifado" ou siglas (PEPS/UEPS). Esses casos são para conferir no áudio, não necessariamente erros de corte.

## Áudio da fala: mono, uma faixa só (19/11/2026, decidido pelo usuário)
- A voz segue **mono, como vem do arquivo**: só o canal 1, na A1. O clipe aparece como "Ch. L (1)".
- O clipe leva **Volume +3 dB**:
  - o Premiere toca o mono no centro com −3 dB, e o Volume fixo vem depois do Hard Limiter de −3 dB;
  - com isso o pico no master deve ficar em −3 dB. Ainda falta confirmar no medidor.
  - `"ganhoMonoDb"` no bloco `camera` muda esse ganho.
- A faixa vazia sai do XML. No Premiere fica: **voz na A1, trilha na A2, transição na A3**.
- O `audio_fala_preset.json` trata só a faixa 1.
- **Não usar:**
  - 2 faixas mono iguais (v1): somam +6 dB e passam do limiter;
  - clipe estéreo L/R (v3): o usuário recusou, quer mono. Ainda dá para voltar com `"audioEstereo": true` ou `"audioDuasFaixas": true`.
- **Visualização da timeline (desde 01/12/2026):** **todas as faixas estreitas** (`TL.SQTrackExpanded` 0, altura 25), para ver de uma vez se tudo entrou. Desde 02/12/2026 o XML traz **só as faixas de vídeo necessárias**: até a V5, ou mais uma por frase de caixa com revelar. O gerador lê o `_graficos.json` de mesmo nome. Nada de faixa vazia sobrando. A divisória entre vídeo e áudio fica a 50% da timeline (`TL.SQAVDividerPosition` 0.5, desde 02/12/2026), para as faixas aparecerem mais em cima. Antes: V1 aberta, voz e trilha abertas. Vai pelos atributos `TL.SQTrackExpanded`/`TL.SQTrackExpandedHeight` das faixas.

## Caixa que entra vazia e textos separados (pedido em 01/12/2026, em validação no PPP_GR2 video_01_v3)
- Na CaixaLateral-direita, use `"revelar": [t1, t2, …]`: o instante em que **cada linha não vazia** do Textao é falada, na ordem.
  Use também `"fadeQuadros": 8`. A caixa começa ~0,7 s antes da 1ª linha.
- O painel (`ct_caixaRevelar`, 1.8.1) monta assim:
  - **V5:** a caixa inteira, do início ao fim, com o Textao vazio.
  - **V6, V7…:** uma linha por camada, com o `Texto-caixa-branco.mogrt` (Barlow-Medium 44, branco). Cada linha entra no seu tempo
    com fade de 8 quadros e sai junto com a caixa.
  - A posição de cada linha é a mesma em que a caixa desenharia o Textao: x 1485 e linha de base 331,4 + (i − (N−1)/2) × 37,4,
    com N = linhas do Textao, contando as vazias. Os valores foram medidos no print do usuário de 01/12.
- O `Texto-caixa-branco.mogrt` foi feito a partir do `Texto-caixa.mogrt` do usuário:
  - cor #212121 trocada por branco e tamanho 70 por 44, direto no flatbuffer;
  - fonte e tamanho liberados no `definition.json`.
  - O MOGRT feito no Premiere **não tem campo de texto de MOGRT**: o `getMGTComponent()` vem vazio. O texto fica no "Source Text" do
    componente Text, que é um flatbuffer binário (o `getValue()` devolve os bytes empacotados em UTF-16).
  - O painel 1.8.3 (`ct_textoBinario`) reescreve esse binário: troca o texto e a fonte (Barlow-Bold → Barlow-Medium) e corrige os
    ponteiros que cruzam o trecho alterado. A estrutura foi conferida offline, e as posições estão em `CT_FB`.
  - **Falta confirmar no Premiere** (video_01_v5).
- A 1ª tentativa (v2) cortava a caixa em trechos, com uma linha a mais em cada trecho. O usuário recusou: a caixa deve ser uma camada
  só, e os textos devem ficar em recursos separados por cima.
- **Recurso das linhas, desde 01/12/2026: `Lettering-texto.mogrt`** (painel 1.9.0). Foi montado pelo Claude a partir do `template_ct/Lettering.aep` do usuário:
  - a cópia de trabalho é `Lettering_MOGRT.aep`, e o original não foi alterado;
  - a entrada letra a letra do preset AC IN [B17] foi recriada sem o Animation Composer (Start de 0 a 100 em "Duração" s);
  - parâmetros: **Texto** (com troca de fonte e tamanho liberada no definition.json), **Cor**, **Espaçamento** (tracking),
    **Entrelinhas** e **Duração** da entrada (padrão 1,77 s);
  - o texto nasce na linha de base (100, 540) do quadro;
  - a entrada é do próprio MOGRT, então não há fade na timeline.
- Para refazer o MOGRT: abra `Lettering_MOGRT.aep` e exporte pelo Essential Graphics, ou rode `comp.exportAsMotionGraphicsTemplate`.
  O After salva dentro de uma pasta com o nome do arquivo: mova o `.mogrt` para fora e marque `capPropFontEdit` e `capPropFontSizeEdit` como true.
- **Uma frase por arquivo (01/12/2026, painel 1.9.1):** o texto da caixa é dividido em frases.
  - Uma frase nova começa numa linha com **maiúscula** (ou número), ou depois de uma linha que termina em ponto.
  - **Frase única:** um `Lettering-texto` só (V6), com todas as linhas. **Várias frases:** um arquivo por frase (V6, V7…).
  - `"revelar"` passa a ter **um tempo por frase**, o instante em que ela começa a ser falada.
  - O painel mantém as linhas vazias e ajusta "Entrelinhas" = 37,4 − 1,2 × tamanho (−15,4 com 44) para casar com o espaçamento da caixa.
  - `"duracaoTexto"` (opcional) muda a duração da entrada letra a letra.
- **Ajuste do usuário no video_01_v8 (01/12/2026), padrão desde o painel 1.9.2:**
  - dentro da frase, as linhas vão **sem linha em branco** entre elas;
  - **tamanho 48**, **Entrelinhas 1** e **Duração 2**;
  - parâmetro novo **Posição**: um ponto no quadro 1920×1080. O painel põe ali a linha de base da 1ª linha da frase (x 1485,
    y pela fórmula da caixa), e o usuário ajusta à mão se precisar.
  - Faixas dos controles: Entrelinhas de −100 a 100, Duração de 0,1 a 10, Espaçamento de −200 a 500.
## Ajustes do usuário no PPP_GR2 video_01_v9 (01/12/2026)
- **Lumetri padrão** em todos os cortes da câmera (V1):
  - fica em `Videos_CT/scripts/lumetri_padrao.xml` e foi tirado do projeto do usuário (Exposição −0,05, Contraste −10,9, Realces −10,5, Sombras +0,6, mais curvas);
  - o gerador aplica sozinho. `"semLumetri": true` desliga, e `"lumetri": "<arquivo>"` usa outro.
  - **Para atualizar:** o usuário ajusta num vídeo e salva o projeto. O Claude extrai o Lumetri do `.prproj` (pega o que se repete na maioria dos clipes) e regrava o arquivo.
- **Som dos MOGRTs na A4** (`faixaAudioPadrao` 4). Antes ia para a A7, longe demais.
- **Caixa com textos:**
  - a caixa começa **0,27 s antes** da 1ª frase;
  - o texto sai **0,4 s antes** do fim da caixa (`textoAntesDoFim`);
  - o bloco de texto fica **centralizado na caixa**: centro das linhas de base em y 342, passo entre linhas = 1,2 × tamanho + Entrelinhas,
    entre frases, **+50 px no Y** além da entrelinha normal (padrão do usuário de 01/12/2026, `espacoFrases`);
  - o painel grava Duração 2 e Entrelinhas 1 em cada texto, porque o padrão do MOGRT não vale no Premiere.
## Ilustra "caixa destaque" (padrão do usuário na PPP_GR2 video_04, ilustra_01, 01/12/2026; gerador + painel 2.1.0)
- **Quando:** a ilustra marcada no roteiro como "caixa destaque" ou "colocar dentro de uma caixa destaque" (em geral, quadros de
  cálculo em .ai).
- **No plano:** `"caixaDestaque": true` no item do broll.
  - **V2 (fundo):** `template_ct/fundo_caixa_destaque.ai` (o "Arte 2.ai" do usuário), com Scale 126 e **Horizontal Flip**, posto pelo painel.
  - **V3 (ilustra inteira, sem cortar):** Scale = min(1764/largura, 900/altura) × 100 (ilustra_01, de 1176x557, fica em 150).
    Position y 0,4324 (467 px), posta pelo painel.
- **Duração:** a ilustra fica **durante o cálculo inteiro** (ex.: 13,25 a 25,46 s), não só 4 s.
- **Zoom:** a ilustra leva só um **Zoom In suave (100 → 105)**, que continua 24 quadros depois do fim. O fundo fica sem zoom.
  - No graficos.json: `caixaDestaque` {faixaFundo 2, nomeFundo "fundo_caixa_destaque", efeitoFundo "Horizontal Flip", faixaIlustra 3,
    posicaoIlustra [0.5, 0.4324]};
  - no zoomPadrao: a V2 com `excluirNome` "fundo_caixa_destaque" e a V3 `so:"imagens"` com ciclo [In] e `alemDoFimQuadros` 24.
- **Texto da caixa lateral:**
  - o bloco fica centralizado em y 365 (`centroTextoY`): o usuário deixou 342 no video_01 e 389 no video_04;
  - cada frase fica +50 px abaixo da anterior.
- **Bug corrigido (painel 2.1.1):** `item.end` num MOGRT muda a **velocidade** do clipe, que fica acelerado e sem material para esticar. Agora o corte é pelo outPoint, com velocidade 100%. Antes: ("Trim media limit reached"), porque o fim do clipe era gravado como ponto de saída do item do MOGRT. Agora o painel limpa In/Out do item.
## Animação do texto no ritmo da fala (01/12/2026, painel 2.2.0)
- A "Duração" da entrada letra a letra de cada frase é igual ao tempo que a fala leva para dizer aquela frase.
- **Como calcular:** depois de escrever o graficos.json, rode
  `scripts/duracao_revelar.ps1 -Graficos <video_XX_vN_graficos.json> -Palavras <pacotes/video_XX_cortes_ajustados_palavras.txt>`.
  - O script grava `revelarDur` (1 valor por frase, no mínimo 0,5 s), e o painel põe esse valor no parâmetro Duração de cada texto.
  - O fim da frase é a última palavra dela na transcrição. Se ela não for achada, o script usa até 2 s e avisa.
## Áudio da voz igual ao original (02/12/2026; substitui o "mono, canal 1")
- O usuário quer a voz **como o arquivo original arrastado no Premiere**: um clipe estéreo (L+R) numa faixa só, a A1, **sem a etiqueta "Ch. L (1)"**.
- **No XML:**
  - par explodido A1/A2 com `premiereChannelType="stereo"`, igual à trilha;
  - o `<file>` da câmera descrito como a trilha: `channelcount` 2, **sem** `<layout>` e sem `<audiochannel>left`.
  - Era o `<audiochannel>left` que gerava a etiqueta, inclusive na tentativa v3 de 19/11.
- **Sem o +3 dB:** cada canal passa pelo limiter de −3 dB, e o pico no master fica em −3 dB.
- No Premiere fica: voz na A1, trilha na A2, transição na A3 e sons dos MOGRTs na A4.
- `"audioMono": true` no bloco camera do plano volta ao modo antigo (canal 1 + 3 dB).
## Enquadramento da câmera vem da decupagem (02/12/2026)
- Os vídeos já chegam com o enquadramento certo da decupagem (Motion Scale/Position de cada corte, ex.: PP_GR4 com escala 61,5).
- O gerador **copia o enquadramento de cada corte** do XML da decupagem (`sequencias/video_NN.xml`, ou `"decupagemXml"` no plano). Os valores fixos de escala 56,5 e centroX 0,031901 do bloco camera não valem mais.
- `"enquadramentoPadrao": true` no plano volta aos valores fixos.
- Os zooms partem desse enquadramento: escala da decupagem × valor/100.
## Posição e duração dos inserts (ilustras) — regra do usuário de 03/12/2026
- **Cada insert só pode entrar dentro do BLOCO do roteiro em que está marcado.** O bloco é a linha da tabela onde aparece `<<ilustra_XX>>`, com o texto de áudio dessa linha. O insert não pode ir para o bloco de antes nem para o de depois.
- **Dentro do bloco, escolha o melhor momento pela fala:** a frase ou palavra que mais combina com o que a imagem mostra. Use a transcrição com tempo (`*_cortes_ajustados_palavras.txt`) para achar o início e o fim do texto daquele bloco na sequência final.
- **A duração acompanha a fala:** o insert fica enquanto a fala trata do que ele mostra, dentro do bloco. Não é mais um tamanho fixo de 3–4 s.
  - Mínimo de ~3 s.
  - Nunca passa do fim do bloco.
  - Nunca se sobrepõe a outro insert.
  - Caixa destaque continua cobrindo o cálculo inteiro.
- Sempre faça essa análise e informe, para cada insert, o bloco (o início do texto da linha) e o trecho escolhido.
## Decupagem feita na plataforma (PPP_GR2, 01/12/2026)
- O `.prproj` do usuário tem as sequências `video_XX_plataforma`, só com V1/A1 e com os cortes a partir de 0. A transcrição fica no clipe de origem.
- Monte o pacote assim (os cortes já vêm sem a vinheta, então **não** use `-CortesComVinheta`):
  `montar_pacote.ps1 ... -Raiz <projeto> -PastaOriginais originais -NomeSeq "video_{0:00}_plataforma"`
  - `palavras_video_XX.MP4.tsv` sai do `extrair_transcricoes.ps1`.
- **Os cortes da plataforma às vezes começam ou terminam dentro de uma palavra.** Na transcrição do Premiere, a palavra começa
  0,03–0,16 s antes do corte (ex.: "Você", "Ao", "Dominar", "ferramentais").
  - Antes de gerar, estenda o início até 0,05 s antes da palavra e o fim até 0,06 s depois dela, sem encostar na palavra vizinha.
  - Grave em `pacotes/video_XX_cortes_ajustados.json` e avise o usuário.
- As siglas soletradas (MRP) somem do TSV, porque o extrator filtra letras maiúsculas soltas. Não são erro de corte.

## Depois de escrever os JSON
Rode o gerador e confira o relatório (avisos, caminhos faltando: 0):
`powershell -ExecutionPolicy Bypass -File "C:\Users\gabri\Claude Cowork\Videos_CT\scripts\gerar_video_ct.ps1" -Plano <plano.json>`
