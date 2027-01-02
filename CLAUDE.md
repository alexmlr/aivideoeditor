# Assistente Edição (aivideoeditor): instruções para o Claude

SaaS de edição de vídeo com IA: transcrição → decupagem → inserts → motion → exportação.
Duas saídas: **XML** (Premiere e DaVinci) e **MP4 final** renderizado na máquina do usuário. O vídeo bruto nunca é enviado
para servidor.

## Estrutura
- Raiz: app novo. React 19, Vite 8, TypeScript, Zustand e Supabase (`@supabase/supabase-js`). O deploy é na Vercel.
- `supabase/migrations/`: SQL versionado, aplicado pelo MCP do Supabase. O projeto é `yfwzdfrisdunmrcfakvu`.
- `supabase/functions/`: Edge Functions, publicadas pelo MCP. Hoje existe a `admin-usuarios`.
- `src/core/`: a lógica pura do protótipo portada para TypeScript (sem DOM, sem estado global).
  - Os testes (`npm test`) comparam o resultado com **gabaritos gerados pelas funções originais do protótipo**.
    O `scripts/prototipo.mjs` extrai as funções do `index.html` e o `scripts/gerar-gabaritos.mjs` gera os gabaritos.
  - Ao portar mais lógica, siga o mesmo caminho: extraia a função original, gere o gabarito e exija resultado idêntico.
- `Prototipo/`: o protótipo antigo (HTML/JS puro com servidor PowerShell), que é a **referência de comportamento**.
  - Antes de migrar uma etapa, leia `Prototipo/Plataforma_Decupagem/GUIA_COMPLETO_NOVO_CHAT.md` e `APRENDIZADOS.md`.
  - Não edite o protótipo, a não ser que o usuário peça.
- `docs/visual.md`: o padrão visual (Aurora, modo claro e escuro). Telas novas e ajustes de estilo seguem esse padrão.
- `Documentos/`: documentos de apoio. `Contas e acessos.txt` é privado: nunca leia, mostre ou envie esse arquivo.

## Equipe e branches
Dois desenvolvedores, cada um com o Claude no VS Code, em partes diferentes do app:
- **Plataforma SaaS** (branch `saas`): contas, login, painel admin, cobrança e assinaturas, projetos salvos, Supabase
  (tabelas, migrations, Edge Functions, secrets) e deploy.
- **Editor** (branch `editor`): as etapas de edição: upload, cortes, validação, inserts, motion e exportação
  (`src/core/`, `src/editor/`, `src/exportar/`, `src/xml/`, `src/media/`).

Fluxo:
- Ninguém faz commit direto na `main`: ela é a versão oficial, e a Vercel publica cada push nela.
- Trabalhe sempre no seu branch. Commit e push só quando o desenvolvedor pedir.
- **Ao começar o dia:** atualize o branch com a `main` (`git checkout <branch>` e `git pull origin main`).
  Faça o mesmo antes de abrir um Pull Request.
- **Quando algo estiver pronto e testado:** abra um Pull Request do branch para a `main`. O merge é feito pelo desenvolvedor no GitHub.
  A Vercel gera um link de prévia de cada branch para testar antes do merge.
- **Arquivos que os dois mexem** (conflitos possíveis): `package.json`, `package-lock.json`, `src/App.tsx`,
  `src/editor/store.ts`, `src/editor/EditorShell.tsx`, `vercel.json` e este `CLAUDE.md`. Ao resolver um conflito,
  preserve o trabalho dos dois lados.
- Não mexa na área do outro sem o desenvolvedor confirmar.
- **Supabase é um só, e é o de produção.** Migrations, Edge Functions e secrets aplicados pelo MCP valem na hora para todos,
  sem passar por branch nem merge.
  - Banco e funções são da plataforma.
  - Quem cuida do editor e precisar de algo no banco pede antes ao responsável pela plataforma.
- Cada desenvolvedor tem o próprio `.env.local` (fora do git), com a URL e a chave pública do Supabase.

## Decisões já tomadas (valem para os dois)
- **Prioridade:** chegar ao mesmo comportamento do protótipo antes de criar conteúdo novo.
- **Acesso fechado:** só contas criadas pelo admin, sem cadastro público.
  - Admin tem 2 fatores (TOTP) obrigatório, exigido também no banco (`is_admin()` com aal2).
- **XML:** sai sem nenhuma correção de cor (sem Lumetri). O ajuste do protótipo era do equipamento de um cliente.
  - Filtros de cor para o usuário escolher são uma feature futura. `gerarXml` aceita `lumetri` opcional, e o app não passa nenhum.
- **Zivo IA:** é o nome da IA em todos os botões e textos da tela. O motor (modelo ou serviço) só o administrador vê e escolhe; o público vê só os créditos.
- **Modelo do Claude:** todas as funções do editor e a `decupar` usam o Claude Opus 5.6. O modelo está num lugar só (`supabase/functions/_shared/claude.ts`), com o
  5.5 de reserva para quando a conta não puder usar o 5.6. Função nova que fale com o Claude chama `perguntarClaude`.
- **Serviços de IA:** Anthropic (textos e planos), ElevenLabs (transcrição, voz e sons) e Google (imagens, com o Nano Banana 3), sempre direto na API de
  cada um. Vídeo com IA ainda não tem motor: onde ele seria pedido, a tela diz "Motor de vídeo em Breve" (`VideoEmBreve.tsx` e `motoresIA.ts`).
  - Higgsfield, Pixabay e YouTube saíram do editor. A função `higgsfield` foi apagada do Supabase (gerava custo sem o limite de pedidos); a
    `miniatura` (desligada), a `inserts` e as chaves continuam lá, sem uso.
  - **"Melhorar áudio"** (`isolar-voz`): a duração cobrada é medida no servidor, pelas amostras (`_shared/wav.ts`). Por isso ele só aceita **WAV mono de
    16 bits, até 48 kHz**, que é o que o editor manda. Mudou o formato no editor: avise quem cuida da plataforma. A transcrição ainda confia na duração
    que o navegador informa (pendente).
- **Exportação** (tudo no navegador):
  - Pasta do projeto pela File System Access API (Chrome/Edge). O usuário cola o caminho da pasta uma vez para o XML montar os links.
  - O MP4 pode sair sem pasta: vai para os Downloads. O projeto para o Premiere e o DaVinci precisa dela.
  - Tudo o que é entregue passa por `src/editor/downloads.ts`, que mostra o download na bandeja do alto.
  - O vídeo original é achado na pasta por nome + tamanho.
  - Motions em `.mov` ProRes 4444 com alfa pelo ffmpeg.wasm (`prores_aw`), em `motion/`, com os sons em WAV.
  - **Legendas:** as sem animação (`semAnimacao`, em `legendas.ts`) saem num `.srt` e num `.vtt`, na pasta do projeto. As animadas saem num
    `.mov` transparente do vídeo inteiro, em `legendas/`, numa faixa por cima dos motions e por baixo da abertura; no MP4, já na imagem.
    A pessoa pode trocar uma forma pela outra no cartão de exportar (`modoLegenda.ts`).
    - Não vão como gráfico editável: o XML não descreve um texto animado que o Premiere e o DaVinci abram igual.
    - O `.mov` é desenhado em canvas (`legendaDesenho.ts`), igual ao `legendas.css` da prévia. Mudou um estilo: mude nos dois e suba `VERSAO_LEG`.
    - Todo projeto novo começa com as legendas desligadas e no estilo simples: ligar e escolher o estilo é da pessoa.
  - **Idiomas:** com o vídeo dublado, sai um MP4 e um projeto (XML) completo para cada voz, com o idioma no nome (`_es`). No projeto do outro idioma já
    vêm a voz, a legenda, os motions e a abertura dele. O que é igual em todos (o vídeo, as mídias) é gravado uma vez só.
  - As mídias, enviadas ou criadas com IA, vão em `inserts/`.
  - O MP4 final usa o mesmo plano do XML (Mediabunny/WebCodecs).
  - **Velocidade e efeitos no XML:** a velocidade sai como Time Remap e os efeitos de câmera, como quadros-chave. Os de luz e estilo saem num clipe
    já tratado, na pasta `efeitos/`, por cima do original. As mídias com efeitos seguem a mesma regra (`src/exportar/midiasXml.ts`): a que tem partes
    transparentes sai em `.mov`, que é um arquivo grande.
- **O vídeo gravado na linha do tempo** (da etapa Edição em diante): cada fala pode mudar de lugar (`ordem`), deixar um espaço vazio (`vao`), mudar de
  velocidade (`vel`) e ganhar efeitos (`fx`). A conta é uma só, na prévia, no MP4 e no XML (`src/core/montagem.ts` e `trechos.ts`).
  - Efeito novo entra em `src/core/efeitosVideo.ts` e em `src/editor/efeitosDesenho.ts`. Mudou um desenho: suba `VERSAO_FX`.
  - Os mesmos efeitos valem nas mídias inseridas: a conta está em `src/editor/efeitosMidia.ts`, e o desenho, em `pintorMidia.ts`.
- **Linha do tempo da etapa Edição:** quatro camadas da mesma altura, cada uma com a sua cor: motions (rosa), abertura (azul) e mídias (roxo), o vídeo
  gravado e a trilha (verde). O "+" de Camadas, na linha da régua, acrescenta outra de mídias. As etapas de antes ficam com uma camada só, sem expandir.
- **Controle de Efeitos** (aba da etapa Edição): clicar em qualquer item da linha do tempo abre ali os controles dele: mídia, transição, vídeo gravado,
  motion, som, abertura e encerramento. Sem nada escolhido, a aba fica vazia. Controle novo entra nela (`AbaEfeitos.tsx`), e não num menu ou numa
  janela à parte; quem abre a aba no lugar certo é o `controle.ts`.
- **Telas que se explicam:** ao lado do título de cada etapa há "Como funciona", com o que ela faz e uma cena animada de três passos; nas telas de
  escolha, a pergunta é o centro, com um exemplo grande (`exemplos.ts`), e as opções são menores. Os textos e as cenas ficam num lugar só
  (`src/editor/cenas.ts`): mudou o nome de um botão ou um caminho, mude ali também.
  - O padrão é sem o mascote: um objeto de verdade faz a ação, como o vídeo que vira avião de papel (`AcoesSem.tsx` e `ImagensSem.tsx`). O Zivo (`Zivo.tsx`, `MundosZivo.tsx`) é uma escolha
    em Configurações, "Animações das explicações" (`guia`).
  - Passar o mouse numa etapa, numa aba ou num botão abre um cartão com a cena daquilo (`DicaZivo.tsx`). O botão leva `data-zivo`, e os textos ficam em
    `src/editor/dicas.ts`: botão ou aba nova ganha a dela, com duas cenas só dela: sem o mascote (`AcoesSem.tsx`) e com ele
    (`AcoesZivo.tsx`). O cartão é só a cena e uma frase, que é sempre a ação ("Arraste o seu vídeo pra cá!"). A chave "Dicas", ao lado de
    "Como funciona", desliga os cartões.
  - **No Upload, as imagens que ficam à vista são paradas, com uma linha curta de texto:** os dois cartões da Zivo IA (`ImagensPorta.tsx`, sem nenhuma palavra
    no desenho e só em tons de roxo), a área de enviar o vídeo e "Meus projetos" vazio (`cenasSem.ts`). Ali, animação só no que a pessoa abre: o cartão ao
    passar o mouse e o "Como funciona".
- **O caminho da pessoa:** o botão que leva à próxima etapa é o único verde do editor (`--grad-avanca`, `BotaoProxima.tsx`) e diz "Ir para …". No Upload, o
  próximo passo pulsa devagar, um por vez: enquadrar, decupar e avançar (`passoUpload.ts`).
- **Créditos no botão:** todo botão que usa a IA leva dentro a moeda e quantos créditos a ação deve custar (`Creditos.tsx`), sem texto de custo embaixo. Vale
  para todos; o administrador vê os reais ao parar o mouse na moeda. O `BotaoIA` pede a estimativa (`est`), e a conversão é a dos Planos (`creditosIA.ts`).
- **O roteiro da pessoa** (Upload e Decupagem, `CaixaRoteiro.tsx`): vem em qualquer formato, até só os tópicos, e a resposta é um parecer do que foi falado e
  do que faltou (`ParecerRoteiro.tsx`).
  - Quem reconhece o jeito dele e escreve o pedido é o `src/core/roteiroTopicos.ts` (`guiaRoteiro`), sem republicar a função `decupar`.
  - O arquivo é lido no navegador (`arquivoRoteiro.ts`; o PDF, em `pdfRoteiro.ts`), também o da Inserção com IA. Formato novo entra ali e em `FORMATOS`.
- **Pesquisar no roteiro:** a lupa do alto dele ou Ctrl + F (`LupaRoteiro.tsx`). A conta é a mesma do "Corrigir palavra" (`procura.ts`).
- **Três cores em todo esquema:** primária, secundária e terciária, nas paletas, nos templates, nos motions, nas aberturas, na marca e na IA
  (`src/core/kits.ts`). Desenho novo usa as três.
- **Motions:** são templates gráficos (no código, `kit`). Cada template é uma ficha (cores, fontes, placa, letra, movimento e sons)
  que veste todos os tipos de `MO_TPL` (`src/core/motion.ts`). O desenho é um só (`src/editor/motion*.ts`), para os 63 prontos
  (`src/core/kitsProntos.ts`) e para os criados com IA a partir de um arquivo. As opções da ficha estão em `src/core/kits.ts`.
  - Saem no formato do vídeo: 1920×1080 ou 1080×1920.
  - **Crie o template:** a pessoa envia até 6 imagens ou vídeos do projeto dela e escolhe o que quiser (estilo, animação, letras, cores…). A IA
    devolve de 1 a 3 templates, que ela guarda em "Meus templates", tira ou usa para pedir variações. Do vídeo vão só alguns quadros pequenos.
    Opção nova entra em `src/core/direcaoKit.ts`, sem republicar a função: ela vai por escrito no pedido e vale por cima da resposta (`comDirecao`).
  - **Momentos de impacto:** cenas de tela cheia (`src/core/motionCena.ts`) em que a imagem de quem fala entra numa moldura, num celular, numa
    página de jornal, com o fundo e os enfeites do template. A IA acha os pontos altos da fala e escolhe a cena; quantos e quais entram vão no
    pedido (`guiaImpacto`). A imagem é o próprio vídeo, levado até o lugar dele pela mesma conta na prévia, no MP4 e no XML (`poseCena`): no
    projeto editável, o clipe da câmera sai com quadros-chave de Escala e Posição (`src/exportar/cenasXml.ts`). A cena que a IA cria é curta: se a
    pessoa leva tempo demais para dizer tudo o que ela mostra, ela entra só no fim, já com o que foi dito (`CENA_MAX`).
  - Tipo ou opção nova entra no pedido (`src/core/motionIA.ts`), sem republicar a função `motion-kit`.
  - **Na hora da fala:** cada palavra, item ou número entra quando a pessoa o diz, nunca antes, também no motion criado à mão. O pedido manda a IA escolher o trecho assim e
    marcar em que ponto da fala cada texto é dito (`guiaFala`); a hora exata quem acha é o editor, pela transcrição (`src/core/motionFala.ts`).
  - **Nunca em cima do rosto:** o editor acha o rosto no próprio vídeo (`src/media/rosto.ts`) e procura outra posição para o motion ou o encolhe
    (`src/editor/motionLugar.ts`); a legenda também desvia. Tudo roda no computador da pessoa: a rede é a YuNet (licença MIT), em
    `src/media/rosto.bin`, feita pelo `scripts/pesos-rosto.mjs`.
  - **Criar do zero** (o estúdio, `Estudio.tsx`): a pessoa monta o motion dela com textos, formas e imagens (o tipo `lv`; os dados estão em
    `src/core/motionLivre.ts`). Ele vai para o vídeo, vira um template que veste também os outros tipos (`fichaDoDesenho`) ou serve de base para a IA
    criar um completo. Feito no estúdio, nada vai para a IA.
  - "Salvar como padrão dos próximos" guarda a cara de um motion, e os motions seguintes já nascem com ela.
  - Palavras marcadas no roteiro não viram motion sozinhas: antes, a pessoa escolhe o template.
  - Os templates e os sons da pessoa ("Meus templates", "Meus sons") ficam no navegador dela.
- **Editar na prévia:** um clique num motion, na abertura ou no encerramento abre os controles dele. Os textos se trocam ali mesmo (`textoNaTela.ts`):
  dois cliques no motion, um na abertura. Vale também para as palavras que o desenho escreve ("Seguir", "PLAY").
  - O desenho não conta onde pôs cada texto nem que cor pinta o quê: o editor descobre refazendo o desenho à parte (`escrito.ts` e `mapaCores.ts`).
  - Palavra que um desenho escreve por conta própria passa por `fixa(…)` (`motionEscrita.ts` nos motions, `vinhetaBase.ts` nas aberturas): sem isso, a
    pessoa não consegue trocá-la.
  - Todo editor de template tem "Resetar", que volta ao que veio com ele.
- **Editar o vídeo todo com Zivo IA** (Upload): a pessoa escolhe o estilo em cartões e conta o que mais quiser, a IA monta o plano e a pessoa
  escolhe quanto ela pode gastar. O editor faz as etapas chamando as mesmas funções dos botões (`src/editor/editarTudo.ts`).
  - O que ela marca nos cartões (`src/editor/escolhasIA.ts`) vai por escrito no recado e também entra no plano por cima da resposta da IA
    (`comEscolhas`, em `src/core/edicaoIA.ts`).
  - O plano é só dados (`src/core/edicaoIA.ts`). O que a IA pode escolher vai no pedido (`src/editor/catalogoIA.ts`): opção nova do editor
    entra ali, sem republicar a função `editar-video`.
  - Nenhuma chamada paga sai sem caber no valor autorizado (`custoEdicao.ts` e `gastoEdicao.ts`).
  - Se o motor de imagem recusa a cena ou falha, o passo diz por quê e se houve cobrança, e a edição segue com o resto. Não há motor reserva.
  - As mídias podem ser as da pessoa, marcadas uma a uma ou por pasta, sozinhas ou com as da IA. A conta de como elas cobrem o vídeo é local
    (`src/core/cobrir.ts`). Elas entram sem o som, e gravações longas seguem a ordem delas, sem sincronia com a fala.
  - Um vídeo já editado pode servir de modelo: "Editar no estilo de outro vídeo" começa pela escolha dele (`ModeloEdicao.tsx`). Ele não sai do
    computador: para a IA vão 12 quadros pequenos e as medidas de ritmo e cor. O que ela copia dele (ritmo, cores, legendas, motions e música)
    a pessoa liga e desliga ou já define numa galeria (`PainelEscolha.tsx`): o que ela define vale mais que o modelo. Vai tudo por escrito no
    recado (`seguirModelo.ts`), sem republicar a função.
- **Textos com IA** (função `textos-ia`): revisar nomes, traduzir, quebra de linha e destaques das legendas; títulos e capítulos; e os momentos dos Cortes para Reels e Shorts.
  Só sobe o texto das falas. O que a pessoa escolhe vai por escrito no pedido: opção nova não pede para republicar a função.
- **Dublagem** (função `dublar`): com as nossas peças (a `textos-ia` escreve cada fala do tamanho do tempo dela, e uma cópia temporária da voz, com
  autorização, diz o texto). A dublagem pronta da ElevenLabs custaria cerca de 25 vezes mais. A cópia da voz é apagada no fim.
- **Outros idiomas** (Finalização): a legenda, a voz e também o que está escrito na tela (motions, letterings, abertura e encerramento).
  - Quem traduz os textos da tela é a função `textos-ia`, na ação de traduzir: o pedido explica que são textos soltos e leva o que é dito enquanto cada um
    aparece (`src/editor/telaIA.ts`). Não pede outra versão da função.
  - A tradução fica presa ao texto original, e não ao motion (`src/editor/telaTraduzida.ts`): mudar o lugar ou o template não pede outra, e só texto novo falta.
  - As palavras que o próprio desenho escreve ("Seguir", "Fonte") estão prontas em `src/core/palavrasFixas.ts`, sem IA.
  - Os motions saem em qualquer escrita, com a fonte parecida (`fonteNo`), e viram para o outro lado em árabe e hebraico (`src/core/escritas.ts`).
  - O som da abertura é o mesmo em todos os idiomas.
- **Cortes para Reels e Shorts:** a IA escolhe os trechos, e o recorte em pé, que segue o rosto, é feito no navegador (`src/exportar/clipe.ts`).
  - A pessoa diz quantos quer, até o que cabe no vídeo. A `textos-ia` devolve no máximo 20 por chamada: acima disso, o editor pede de novo (`clipes.ts`).
  - A frase, a legenda e os motions se ajustam na prévia de cada corte (`graficosClipe.ts`). O ajuste vale só nele (`ajustes`, em `src/core/clipes.ts`).
- **Miniatura (thumbnail):** sem o texto da capa, nada vai para a IA: uma janela avisa e já traz o campo (`TextoDaMiniatura.tsx`).
- **Trilha e efeitos sonoros:** ficam numa aba da etapa Edição, e clicar num som da linha do tempo abre os controles dele no Controle de Efeitos. A
  etapa "Tratamento da Voz" cuida só da voz. "Tirar um som específico" e "Voz de estúdio" saíram: a API da ElevenLabs só separa a voz do resto.
  - **Subir a trilha com a mídia** (parte Som dos controles dela; `sobe`, no item): a música cresce enquanto a mídia aparece e volta ao normal no fim. A
    conta é uma só na prévia e na exportação (`subidaEm`, em `src/core/audio/sons.ts`).
- **Trilha com IA:** clima novo entra em `CLIMAS` (`src/editor/sonsIA.ts`), com a descrição em inglês, sem republicar a função `gerar-som`.
- **Aberturas e encerramentos:** os modelos são desenhados em código. Modelo novo = o desenho (no arquivo da família dele, `vinheta*.ts`), a partitura
  do som (`vinhetaPartituras.ts`) e a linha dele em `SERVE` (`modelosServe.ts`), que conta para a IA quando usar. Um logo que sumiria no fundo ganha
  uma placa atrás.
  - **Feitas da arte da pessoa** ("Criar com Zivo IA", na aba Aberturas): ela envia uma arte, e a IA devolve de 1 a 3 aberturas com as cores, as letras e
    os elementos dela, redesenhados. É a mesma chamada de "Crie o template" (função `motion-kit`), com as partes da abertura por escrito no pedido
    (`src/core/arteAbertura.ts`): opção nova entra ali, sem republicar a função. O desenho está em `vinhetaArte.ts`, e o som, em `vinhetaArteSom.ts`.
  - O movimento, o cenário e o ritmo se trocam depois, sem IA. As criadas ficam no navegador dela (`artes.ts`), e o projeto leva uma cópia da que usa.
  - **Com a logo da pessoa:** se a arte é (ou tem) a logo dela, a logo é a estrela da abertura e entra como é, com os pontos da própria arte. Ninguém a
    redesenha. O editor a acha e recorta sozinho, no computador dela (`src/core/logo.ts`), e mostra o que achou antes de gastar; ela confirma, ajusta o
    recorte ou faz sem a logo (`LogoDaArte.tsx`, `JanelaLogo.tsx`). Só quando ele não acha, a IA diz onde ela está. Os oito jeitos de ela aparecer estão em
    `vinhetaLogo.ts`. A logo também entra, troca ou sai de uma abertura já criada, sem gastar.
  - Nada entra no vídeo sem a pessoa escolher: "+ Abertura" e "+ Encerramento", na linha do tempo, só abrem a aba Aberturas (Vinhetas).
  - O que a pessoa muda fica no modelo (`ModeloVinheta`): as cores, o lugar e o tamanho da logo (`lugar`) e as palavras do desenho (`trocas`). A mesma
    abertura pode se repetir no encerramento (`repetirNoEncerramento`), e depois cada um muda sozinho.
  - Mudou um desenho de abertura: suba `VERSAO` em `src/exportar/vinhetas.ts`.
- **Sons da abertura:** os prontos são feitos pelo nosso código (`src/editor/vinhetaSintese.ts`). Som gerado na ElevenLabs não
  pode virar biblioteca para todos os clientes (termos deles): só quem gerou o reutiliza.
- **Projetos salvos:** ficam no navegador da pessoa (IndexedDB, `src/editor/projetos.ts`), sem nada no servidor.
  - Salvamento automático a partir da transcrição, com nome editável. Reabre na etapa em que ela parou.
  - Atualizar a página não zera o editor: o projeto volta sozinho, na mesma etapa (`Reabrindo.tsx`). Para começar do zero, "Novo projeto", na lateral.
  - Sair com algo em andamento que se perderia (IA, exportação) pergunta antes. Processo novo que gasta entra em `emAndamento.ts`.
  - O vídeo não sobe nem é copiado: fica guardado o acesso ao arquivo. Se ele não servir mais, a pessoa mostra o vídeo, que é conferido por nome +
    tamanho + assinatura.
  - Não é cache: enviar o mesmo vídeo de novo começa do zero.
  - Campo novo da edição que precise voltar ao reabrir entra em `projetosDados.ts`.
  - No desenvolvimento, mudar um arquivo que guarda dados do projeto recarrega a página, e o projeto reabre sozinho (sem isso, o estado vazio do
    arquivo novo era salvo por cima).
  - Abrir o projeto em outro computador pediria dados na conta: não existe hoje (seria da plataforma).
- **Configurações** (no pé da lateral): tema de cores, ímã, avisos, Minha marca, atalhos e espaço usado. Ficam no navegador (`preferencias.ts` e
  `marca.ts`). A marca (logo e cores) já aparece pronta nas aberturas, legendas, motions e na edição com IA.
- **Conexões** (no pé da lateral): a pessoa edita o projeto aberto conversando com a IA que ela já usa (Claude, Cursor, VS Code…), por MCP. Quem liga
  os dois é a ponte (`scripts/conexao/ponte.mjs`), um programa pequeno no computador dela, que fala com a IA e, por `127.0.0.1`, com esta página.
  Nada passa pelo nosso servidor nem gasta créditos do Zivo; a IA não exporta nem apaga projetos.
  - Ferramenta nova: entra em `src/core/ponte.ts` e em `src/editor/ferramentasIA.ts` (o que ela faz fica em `ferramentasVer.ts` ou
    `ferramentasMudar.ts`). Depois, `npm run conexao`, que refaz os pacotes de `public/conexao/`: um teste confere se estão em dia.
  - **Endereço novo do site:** ponha em `PONTE.sites` e publique **antes** de mudar. A ponte já instalada só aceita os sites da versão dela.
  - O ChatGPT só aceita conexões que estão na internet: pediria um servidor (seria da plataforma).
- **Pendência do editor:** validar o XML exportado no Premiere e no DaVinci.

## Regras
- Responda em português do Brasil, de forma direta.
- O app é genérico: não use nenhuma referência ao SENAI nem a "CT" no app novo.
- O usuário decide o visual e o comportamento. Quando houver mais de um caminho bom, mostre as opções.
- Teste no navegador antes de dizer que algo está pronto.
- Peça permissão antes de gastar créditos de API (Anthropic, ElevenLabs, Google) e antes de instalar programas no sistema.
- Chaves de API secretas:
  - Nunca vão para o navegador nem para o git. Ficam nos secrets das Edge Functions do Supabase.
  - O `.env.local` só guarda a URL e a chave pública (publishable).
- Toda tabela nova do Supabase tem RLS ligada **e GRANT explícito** para `authenticated`. O projeto não concede
  privilégios automáticos: sem GRANT, a API devolve erro de permissão mesmo com a política certa. Os papéis são `admin` e `user` (`public.profiles`). Use `public.is_admin()` nas políticas.
- Ao migrar uma etapa do protótipo, mantenha o mesmo comportamento: é a mesma lógica reorganizada em módulos TS e componentes React.
- Não reintroduza o cache de transcrição/decupagem, as sugestões de insert ("✦ Sugestão"), a busca no Pixabay e no YouTube nem o Higgsfield: foram
  removidos de propósito.
- O PowerShell deste PC é o 5.1. Ele lê arquivos UTF-8 sem BOM como ANSI e corrompe os acentos.
  - Para ler ou gravar arquivos do projeto, use as ferramentas de arquivo ou Node.
  - Nunca faça `Get-Content -Raw` seguido de `WriteAllText` nesse PowerShell.
