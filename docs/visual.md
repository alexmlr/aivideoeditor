# Padrão visual (Aurora)

Lavanda, azul claro e rosa em tons pastéis, com degradês suaves, vidro com desfoque e sombras leves.
Tem modo claro e escuro: o usuário escolhe no menu da conta, e sem escolha o app segue o sistema.

## Onde está
- `src/styles/theme.css`: as variáveis de cor e de efeito, nos dois modos. O editor também usa essas variáveis.
- `src/styles/plataforma.css`: os componentes da plataforma (vidro, menu do usuário, menu lateral, painéis, perfil).
- `src/lib/tema.ts`: modo claro e escuro (`useTema`, `definirTema`), guardado no navegador em `edv-tema`.
- `src/components/`:
  - `Avatar`: foto ou iniciais;
  - `Medidor`: arco aberto de 0 a 100%;
  - `MenuUsuario`: menu da conta;
  - `Icone`: ícones de traço;
  - `PlataformaLayout`: menu lateral e topo;
  - `Layout` (`EditorLayout`): a barra do editor.
- `src/editor/`: um arquivo de estilo por bloco (a lista está em "Editor: os blocos"). O `editor.css` tem a casca das etapas, as variáveis do editor e o desenho comum dos blocos.

## Regras
- **Cores só por variável:** `var(--panel)`, `var(--ink)`, `var(--accent)`... Nunca uma cor fixa para fundo, texto ou borda.
  - Assim os dois modos funcionam sozinhos.
  - Cores fixas só para mídia: o fundo preto do vídeo e o texto sobre a imagem.
- **Texto e links em destaque:** `var(--accent-ink)`. O `var(--accent)` serve para fundos, porque no escuro ele não tem contraste suficiente como texto.
- **Ação principal:** `button.primary` ou o link `.btn-grad`, em degradê. No máximo uma por área.
- **Vidro (`.vidro`):** só em menus, barras e cartões da plataforma. Nunca por cima do vídeo em reprodução, porque o desfoque pesa no navegador.
- **Cantos:**
  - 12 px em campos e itens de menu;
  - 16 a 24 px em cartões;
  - 99 px (pílula) em botões e chips.
- **Fontes:** Plus Jakarta Sans (`var(--ui)`) e Geist Mono (`var(--mono)`) para números e tempos.
- **Processamento:** a cor da animação diz quem trabalha.
  - Azul claro da logo (`.pr-local`): o que roda no computador do usuário (ler o vídeo, analisar a voz, converter, exportar).
  - Roxo (`.pr-api`): chamadas de API (decupar, comparar, melhorar com IA). A carga inteira é roxa, do começo ao fim: também as partes locais dela (extrair o áudio) e a barra já concluída.
  - No Tratamento de Áudio, a onda e os botões seguem a mesma regra: azul claro (`--ok`) no tratamento local, um azul mais fechado (`--trecho`) quando vale só num trecho e roxo só com o "Melhorar com IA".
  - O movimento é o mesmo nas duas cores e anda de forma contínua, sem parar no meio do caminho.
  - Use `BarraViva` nas barras, `FaixaCarregando` na linha do tempo e `.anelvivo` em botões e cartões. As cores são `--pa` e `--pb`.
- **Editor:** todas as etapas usam o mesmo desenho de bloco (veja "Editor: os blocos").
- **Bloco com muitos controles:** o modelo é a coluna do meio do Tratamento de Áudio (`PainelAudio.tsx` e `painelVoz.css`).
  - Do geral para o detalhe: em cima o estado, depois no máximo duas ações principais, e os ajustes em abas. Uma bolinha azul na aba mostra que há ajuste ligado nela.
  - O cartão inteiro é o controle: arrastar muda o valor, clicar liga no valor sugerido e o ícone liga e desliga. A explicação fica no `title`, sem texto de instrução na tela.
  - O desenho do cartão mostra o que o controle faz (`desenhosVoz.ts`): a mesma voz com o defeito e sem ele, divididas no valor do controle. Arrastar limpa o desenho; com o controle desligado, passar o mouse mostra a prévia. O defeito fica âmbar ou vermelho quando a gravação tem ele.
  - Desenho em linha, com a tinta que some nas duas pontas (`Tinta`, em `DesenhoVoz.tsx`). Sem filtro, máscara nem imagem, que pesam a cada passo do arrasto.
  - Sem barra de rolagem: o bloco se ajusta pelo próprio tamanho (`@container vz`), não pelo da janela. Com pouco espaço ele compacta e, com muito, aumenta (`--z`).
  - Faltou espaço: sai primeiro o que o `title` já conta (descrição, seta, ícone). Cortar o texto com reticências é o último recurso.
  - Os limites do `@container` são da área de dentro do elemento, sem a margem interna (`padding`) nem a borda.
  - Opção de IA que ainda não funciona aparece com "em breve". Só o admin vê o que falta para ligar. Com a coluna baixa, elas somem e as que funcionam ficam numa fila só.
  - Procura no roteiro ("Corrigir palavra", `acharPalavra.ts`): tudo o que foi achado fica marcado em roxo claro, e a vez escolhida, no degradê roxo e rosa. A agulha e o roteiro vão até ela. As marcas somem ao sair da ferramenta.
  - Trilha e efeitos (`FaixaSons.tsx`): faixa roxa embaixo da onda, só quando há algum. A trilha é o desenho do volume dela ao longo do vídeo, e cada efeito, uma pílula no lugar em que toca. A pílula se arrasta, com o encaixe azul no início das falas, e o Delete tira. Clicar abre o cartão dela na coluna do meio. Em Mídias, a mesma faixa fica embaixo da fala, e clicar abre a janela do som (`JanelaSom.tsx`).
- **Sem piscar nem travar:**
  - Elemento que muda por `@container` não tem animação de entrada saindo de `opacity:0`: o Chrome pode deixar ele preso, invisível.
  - Bloco com `container-type:size` fica solto dentro da célula da grade (`position:absolute`). Preso nela, qualquer texto que muda na página, até o relógio, faz o navegador medir o bloco todo de novo.
  - O que roda a cada quadro (relógio, medidor) só escreve na página quando o valor muda.
  - Trocar de etapa não deixa a prévia vazia: o último quadro da etapa que saiu fica na frente até o vídeo novo ter imagem (`quadroPreso.ts`).

## Editor: os blocos
Todas as etapas usam o desenho que nasceu no Tratamento de Áudio: blocos com luz no alto, ícone em degradê, anel fino no lugar da borda e botões em pílula.

- **Cores:**
  - Azul claro da logo (`--ok`, `--grad-local`, `.pr-local`): o que está pronto, ligado ou roda no computador do usuário. Vale só dentro do editor (`:has(.shell)`): na plataforma, `--ok` continua o verde do tema. O texto em cima dele é `--ok-tx`.
  - Roxo (`--accent`, `.pr-api`): só IA, inclusive nas chaves e nas escolhas dentro de um painel de IA. A mídia selecionada também leva o anel roxo.
  - `--grad-btn` (roxo e azul): o botão principal que não é de IA nem de processamento, como o que leva à próxima etapa.
  - `--trecho`: só o trecho escolhido no áudio. Âmbar (`--warn`): só os pontos a revisar na comparação com o roteiro.
- **Bloco:** `.bloco`, com o cabeçalho `.blcab`: o ícone num quadradinho em degradê (`.blic`), o título e uma linha curta de apoio.
  - Por dentro, o contorno é o anel `--anel` (`--anel-forte` ao passar o mouse), e a divisória é a linha que some nas pontas (`--linha-x`, `--linha-y`).
  - O bloco vazio mostra um desenho de traço (`Ilustra`) ou a instrução como marca d'água, nunca um texto solto.
- **Peças prontas** (use antes de criar outra):
  - `PecasMeio.tsx`: `Escolha` (a pílula que desliza), `Chave` (liga e desliga), `Regua` (o cartão que se arrasta; com mínimo negativo, enche a partir do zero), `Cores` e `EmBreve`;
  - `ControleVoz.tsx`: `Traco` (ícone de traço, 24 × 24) e `CartaoControle`;
  - `BotaoIA.tsx`: `BotaoIA` (roxo) e `BotaoLocal` (azul), que se enchem com o andamento;
  - `CustoEstimado`: sempre logo embaixo do botão que gasta;
  - `BarraPrevia` (os botões embaixo da prévia), `CabecalhoRoteiro`, `ControlesLinha.tsx`, `BotaoProxima` e `BotaoFechar`: iguais em todas as etapas;
  - `IconeTocar`: o triângulo que vira as barras de pausa, em todo botão de tocar;
  - `IconeVidro` (`IconesVidro.tsx`): o ícone grande, de vidro em degradê, para as escolhas que dão a cara do vídeo; `OndaClima`: as barras que mostram o clima de uma música;
  - `Fila` (`FilaCartoes.tsx`): cartões lado a lado que rolam para o lado, com as setas nas pontas;
  - `SeletorMotorIA`: a escolha do motor de imagem ou de vídeo (a lista está em `motoresIA.ts`);
  - botões comuns: `.mebt`, com `.cheio` no principal e `.tira` no de remover.
- **Tocar:**
  - Na linha do tempo (`Tocador`), um disco grande com o anel do quanto do vídeo já passou. "Tocar do começo" é o botão menor, preso na beira do disco, e o tempo fica embaixo.
  - A velocidade (`VelocLinha`) é uma pílula com o número em %: "−" e "+" dão um degrau, e clicar no número volta a 100%. Vale em todas as etapas e nunca muda o vídeo exportado.
  - Em cada fala (`TocarFala`), um botão só: um clique toca só ela, e o anel mostra quanto já passou. Com o mouse em cima ele se abre e diz as opções por extenso ("Só esta fala" e "Daqui até o fim"). Nunca o símbolo de avançar rápido para "tocar até o fim".
  - A fala que se ouve fica acesa do começo ao fim, e o roteiro não anda sozinho enquanto ela estiver à vista.
- **Cortes finos** (`CortesFinos.tsx`): a fala é um clipe com as palavras no tempo delas.
  - Puxar uma ponta, ou usar as setas dela, corta ou devolve frames, sempre de 1 em 1. A seta aponta para onde a ponta vai, e o número é o que muda mesmo no vídeo.
  - Ao puxar, uma lupa mostra a onda de perto com uma marca por frame, como a régua de girar a imagem: a ponta para em cada marca.
  - Clicar no clipe quebra a fala ali, com o lugar mostrado antes no texto. "Juntar" fica na divisa entre as duas falas.
- **Palavra regravada** (`PalavrasNaLinha.tsx`): um pedaço roxo por cima da onda, no lugar exato dela, com a palavra na etiqueta. Clicar leva até ela e abre as versões.
- **Aberturas** (`IntroVinhetas.tsx`; no código, os nomes começam com `Intro`): a abertura e o encerramento. Azul para pôr no vídeo e ajustar; roxo só em "Com IA".
  - Primeiro um clique põe no vídeo, e a fala anda para depois dela; o botão diz em que segundo a fala começa. Os ajustes vêm depois, em três partes: Visual, Transição e Som.
  - Toda escolha aparece na hora: trocar o modelo, a transição ou o som já toca só aquele pedaço, e escrever leva a agulha até um instante em que o título está inteiro na tela.
  - Na linha do tempo (`VinhetaNaLinha.tsx`), ela é um bloco da altura toda das mídias. A alça muda os segundos, o símbolo na emenda é a transição, e a curva na faixa da trilha é a troca entre o som dela e a música. Sem abertura, um convite discreto ocupa a ponta do vídeo.
  - Modelo, transição, som e mídia também se arrastam para a abertura, na linha do tempo (`arrasteAbertura.ts`): o lugar que aceita acende e diz o que vai acontecer.
  - "Meus sons" (`meusSons.ts`) guarda o que a pessoa criou com IA ou enviou, para usar em qualquer projeto.
  - Os modelos são desenhados em código (`vinhetaDesenho.ts`), e os sons deles também (`vinhetaSintese.ts`): a prévia, a miniatura do cartão e a exportação usam o mesmo desenho. Mudou o desenho de um modelo: suba a `VERSAO` de `exportar/vinhetas.ts`, senão a pasta do projeto continua com o arquivo antigo.
  - Tudo abaixo das abas rola junto, com o botão de IA e o custo presos embaixo.
- **Motion graphics** (`KitsMotion.tsx`, `GaleriaTemplates.tsx` e `MotionComIA.tsx`): a pessoa escolhe um template (no código, `kit`), e todos os tipos aparecem já no visual dele. Os templates vêm em grupos, com busca, e a janela grande mostra cada um de perto.
  - Para criar à mão, a caixinha ao lado da fala pede as palavras, e a pessoa passa o marca-texto nelas: clicar e arrastar, com a tinta acompanhando o mouse (`marcarPalavras.ts`). Sem arrastar, o clique só leva a agulha até a fala.
  - Com o texto marcado, a coluna do meio mostra o visual e os tipos em cartões, já com as palavras da pessoa (`CriarMotion.tsx` e `EscolherMotion.tsx`): primeiro os que combinam com o texto, e o escolhido aparece no vídeo. Nunca um menu só com os nomes. No editor do motion (`EditorMotion.tsx`), o tipo se troca nos mesmos cartões.
  - As cores da marca ficam no motion (`tx.marca`): trocar o template não as perde. Elas entram no lugar dos destaques; num template de placa colorida, a primeira vai para a placa e a segunda vira o destaque (`coresNoPar`, em `src/core/kits.ts`).
  - Cada palavra ou item entra na hora em que é dito (`motionFala.ts`), e o lugar do que ainda não foi dito fica vazio, sem o desenho pular. No editor do motion, "Entrada" troca entre "Com a fala" e "De uma vez".
  - Sem um lugar escolhido pela pessoa, o motion desvia do rosto (`motionLugar.ts`), e a posição diz "Longe do rosto" (`PosicaoMotion.tsx`). O lugar que ela escolhe é sempre respeitado.
  - A capa e as miniaturas são o próprio desenho do motion (`MiniMotion.tsx`). Elas entram uma vez, quando aparecem na tela, e param; com o mouse em cima, rodam do começo ao fim.
  - Template novo é uma ficha em `src/core/kitsProntos.ts`. Se a placa ou a letra dele ainda não existe, ela é desenhada no arquivo da família (`motionEstilo*.ts`, `motionLetras*.ts`) e entra nas opções de `src/core/kits.ts`: a IA também passa a poder usá-la.
  - Tipo novo entra em `MO_TPL` e em `motionTipos.ts`, desenhado com as peças de `motionPecas.ts` e as cores e medidas do template, nunca com um valor fixo: assim ele funciona em todos os templates e nos dois formatos.
  - O texto fica legível sobre qualquer vídeo: na placa do template ou, sem placa, com contorno ou sombra.
  - Mudou o desenho: suba o `DESENHO` de `exportar/motionMov.ts`, senão a pasta do projeto continua com o arquivo antigo.
- **Editar o vídeo todo com IA** (`ChatEdicao.tsx`): primeiro o estilo, depois a conversa de um lado e o plano do outro.
  - O estilo (`EstiloEdicao.tsx` e `EscolhasEdicao.tsx`) são cinco abas de cartões: estilo, trilha, motions, legendas e imagens. Cada cartão mostra ou toca o que ele é. Nada é obrigatório: o que ficar vazio a IA decide, e a aba diz isso.
  - Ao lado, a demonstração (`PreviaEstilo.tsx`) mostra o quadro do vídeo da pessoa com essas escolhas, em movimento, e o cartão com o mouse em cima aparece nela na hora. É desenhada no computador com as funções da prévia do editor: não custa nada e fica como no vídeo.
  - "Com base num vídeo já editado" tem outro primeiro passo (`ModeloEdicao.tsx`): o modelo de um lado, o vídeo da pessoa do outro e, no meio, o que passa de um para o outro. O botão de avançar está sempre à vista: enquanto falta algo, ele diz o que é, e clicar nele mostra onde.
  - Ali, Cores, Legendas, Motions e Música têm o botão "Escolher" (`PainelEscolha.tsx`): a galeria da parte cresce do botão e fica no lugar do passo, com a demonstração e as outras partes ao lado. Dois cliques num cartão escolhem e voltam.
  - Roxo é o que a IA copia ou escolhe; azul, o que a pessoa definiu: a parte mostra a miniatura e o nome da escolha, com "Trocar" e um × que a devolve ao modelo.
  - Com o plano na tela (`PlanoEdicao.tsx`), os mesmos cartões trocam uma parte dele, sem outra resposta da IA.
  - Cada linha do plano diz o que vai ser feito e quanto custa, com a chave para tirar. Azul é o que roda no computador; roxo, o que usa a IA.
  - A pergunta do valor é do app, dentro da conversa. O botão de editar só acende com um valor escolhido, e o plano mostra o que não coube.
  - Editando, a janela vira um painel pequeno no canto (`PainelEdicao.tsx`): o editor fica à vista por trás, com o andamento e o gasto. No fim, o painel conta o que cada etapa fez.
  - Depois de editado, a conversa e as chaves mudam o vídeo: só o que mudou é refeito, com o custo embaixo do botão.
- **Legenda e motion juntos na tela:** a legenda fica logo acima ou logo abaixo do motion, sem cobrir o rosto (o achado no vídeo, em `rostos.ts`), e volta ao lugar dela quando ele sai (`alturaLivre`, em `legendas.ts`).
- **Campo novo:** o `theme.css` dá margem interna e borda a todo `input`. Caixa de marcar e régua precisam zerar as duas (`padding:0;border:0`), senão saem tortas.
- **Janelas flutuantes:** `.trfoco` com `.trjan`, sobre um véu só (`--veu`). A janela do trecho usa `--desfoca` e `--apaga`, que deixam a linha do tempo e as falas do trecho à vista.
- **Onde fica o estilo de cada bloco:**
  - em todas as etapas: `previa.css` (prévia), `roteiro.css` (roteiro), `linha.css` (linha do tempo), `menu.css` (menus), `ilustra.css` (desenhos);
  - Upload: `upload.css`. Editar o vídeo todo: `chatEdicao.css` (a janela, a conversa e o plano), `escolhasEdicao.css` (os cartões do estilo e a demonstração) e `modeloEdicao.css` (o passo do modelo e o painel das escolhas dele). Decupagem: `decupagem.css`;
  - Áudio: `painelVoz.css` (coluna do meio), `audio.css` (onda e equalizador), `janelaTrecho.css`;
  - Mídias: `pool.css` (abas e Minhas mídias), `gerarMidias.css`, `regenerar.css`, `abasMeio.css` (peças das abas, templates de motion e Legendas), `criarMotion.css` (criar e editar um motion), `midiasMotion.css` (motions no roteiro e na linha do tempo), `transicoes.css`, `editarMidia.css`, `janelaSom.css` (a janela de um som);
  - Abertura: `introVinhetas.css` (a aba), `introSom.css`, `introIA.css` e `vinheta.css` (na prévia e na linha do tempo);
  - Finalização: `finalizacao.css`, `miniatura.css`, `paraPublicar.css`.
- **Telas menos altas:** um Full HD dentro do Chrome tem cerca de 1920×945; um notebook, 1536×730 ou 1366×768. Confira também nesses tamanhos, com vídeo horizontal e vertical.
  - Até 1000 px de altura, o Upload mostra um botão principal por vez.
  - Até 900 px, somem as dicas do cabeçalho do roteiro.
  - Até 850 px, o Upload fica compacto.
  - Até 820 px, os blocos ficam mais juntos e a coluna do meio de Mídias rola inteira, com o pé preso embaixo. Bloco novo nela entra nessa regra, no fim do `pool.css`.
  - Abaixo do mínimo (600 px nas etapas e 690 px no Upload), a página rola em vez de cortar os blocos.
  - Até 1100 px de largura, fica um bloco por linha.

## Estrutura das telas
- **Plataforma** (`/`, `/conta`, `/admin/*`): menu lateral em vidro, topo com o menu da conta e conteúdo em cartões.
- **Editor** (`/editor`, `/cortes`, `/audio`, `/inserts`, `/exportacao`): a barra do topo com o menu da conta à direita e, na lateral, a logo em cima das etapas (sem luz nem degradê atrás, como na página inicial).
  - O layout é pensado para Full HD (1920×1080): toda tela nova é conferida primeiro nesse tamanho.
  - O editor usa a largura toda até 2560 px. Numa tela mais larga (4K sem ampliação, ultrawide) ele para de crescer e
    fica no centro, com bordas dos lados (`.shell` com `max-width:2560px`).
- **Início:**
  - para o usuário, o painel dele;
  - para o administrador, o painel de admin (números de usuários, chaves das APIs e ações rápidas).
