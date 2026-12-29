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
  - Inserts do Pixabay e enviados em `inserts/`.
  - YouTube: o trecho entra no XML apontando para `inserts/<nome>`, e o `creditos_youtube.txt` diz o que baixar.
  - O MP4 final usa o mesmo plano do XML (Mediabunny/WebCodecs).
- **Motions:** são templates gráficos (no código, `kit`). Cada template é uma ficha (cores, fontes, placa, letra, movimento e sons)
  que veste todos os tipos de `MO_TPL` (`src/core/motion.ts`). O desenho é um só (`src/editor/motion*.ts`), para os 63 prontos
  (`src/core/kitsProntos.ts`) e para os criados com IA a partir de um arquivo. As opções da ficha estão em `src/core/kits.ts`.
  - Saem no formato do vídeo: 1920×1080 ou 1080×1920.
  - **Crie o template:** a pessoa envia até 6 imagens ou vídeos do projeto dela e escolhe o que quiser (estilo, animação, letras, cores…). A IA
    devolve de 1 a 3 templates, que ela guarda em "Meus templates", tira ou usa para pedir variações. Do vídeo vão só alguns quadros pequenos.
    Opção nova entra em `src/core/direcaoKit.ts`, sem republicar a função: ela vai por escrito no pedido e vale por cima da resposta (`comDirecao`).
    Só esta parte usa o Claude Opus 5.6 (`MODELOS_KIT`, na função `motion-kit`); as outras chamadas ao Claude continuam no 5.5.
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
  - Os templates e os sons da pessoa ("Meus templates", "Meus sons") ficam no navegador dela.
- **Editar o vídeo todo com Zivo IA** (Upload): a pessoa escolhe o estilo em cartões e conta o que mais quiser, a IA monta o plano e a pessoa
  escolhe quanto ela pode gastar. O editor faz as etapas chamando as mesmas funções dos botões (`src/editor/editarTudo.ts`).
  - O que ela marca nos cartões (`src/editor/escolhasIA.ts`) vai por escrito no recado e também entra no plano por cima da resposta da IA
    (`comEscolhas`, em `src/core/edicaoIA.ts`).
  - O plano é só dados (`src/core/edicaoIA.ts`). O que a IA pode escolher vai no pedido (`src/editor/catalogoIA.ts`): opção nova do editor
    entra ali, sem republicar a função `editar-video`.
  - Nenhuma chamada paga sai sem caber no valor autorizado (`custoEdicao.ts` e `gastoEdicao.ts`).
  - Se o motor de imagem não atende (sem chave, sem faturamento, recusa) e nada foi cobrado, entra o reserva dele, nunca mais caro
    (`motoresIA.ts`), e o passo diz por quê. Nos painéis também, menos para o administrador, que escolhe o motor.
  - As mídias podem ser as da pessoa, marcadas uma a uma ou por pasta, sozinhas ou com as da IA. A conta de como elas cobrem o vídeo é local
    (`src/core/cobrir.ts`). Elas entram sem o som, e gravações longas seguem a ordem delas, sem sincronia com a fala.
  - Um vídeo já editado pode servir de modelo: "Editar com base em um vídeo já editado" começa pela escolha dele (`ModeloEdicao.tsx`). Ele não sai do
    computador: para a IA vão 12 quadros pequenos e as medidas de ritmo e cor. O que ela copia dele (ritmo, cores, legendas, motions e música)
    a pessoa liga e desliga ou já define numa galeria (`PainelEscolha.tsx`): o que ela define vale mais que o modelo. Vai tudo por escrito no
    recado (`seguirModelo.ts`), sem republicar a função.
- **Textos com IA** (função `textos-ia`): revisar nomes, traduzir, quebra de linha e destaques das legendas; títulos e capítulos; e os momentos de Reels e Shorts.
  Só sobe o texto das falas. O que a pessoa escolhe vai por escrito no pedido: opção nova não pede para republicar a função.
- **Dublagem** (função `dublar`): com as nossas peças (a `textos-ia` escreve cada fala do tamanho do tempo dela, e uma cópia temporária da voz, com
  autorização, diz o texto). A dublagem pronta da ElevenLabs custaria cerca de 25 vezes mais. A cópia da voz é apagada no fim.
- **Reels e Shorts:** a IA escolhe os trechos, e o recorte em pé, que segue o rosto, é feito no navegador (`src/exportar/clipe.ts`).
- **Trilha com IA:** clima novo entra em `CLIMAS` (`src/editor/sonsIA.ts`), com a descrição em inglês, sem republicar a função `gerar-som`.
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
- **Pendência do editor:** validar o XML exportado no Premiere e no DaVinci.

## Regras
- Responda em português do Brasil, de forma direta.
- O app é genérico: não use nenhuma referência ao SENAI nem a "CT" no app novo.
- O usuário decide o visual e o comportamento. Quando houver mais de um caminho bom, mostre as opções.
- Teste no navegador antes de dizer que algo está pronto.
- Peça permissão antes de gastar créditos de API (Anthropic, ElevenLabs, YouTube) e antes de instalar programas no sistema.
- Chaves de API secretas:
  - Nunca vão para o navegador nem para o git. Ficam nos secrets das Edge Functions do Supabase.
  - O `.env.local` só guarda a URL e a chave pública (publishable).
- Toda tabela nova do Supabase tem RLS ligada **e GRANT explícito** para `authenticated`. O projeto não concede
  privilégios automáticos: sem GRANT, a API devolve erro de permissão mesmo com a política certa. Os papéis são `admin` e `user` (`public.profiles`). Use `public.is_admin()` nas políticas.
- Ao migrar uma etapa do protótipo, mantenha o mesmo comportamento: é a mesma lógica reorganizada em módulos TS e componentes React.
- Não reintroduza o cache de transcrição/decupagem nem as sugestões de insert ("✦ Sugestão"): foram removidos de propósito.
- YouTube: só Creative Commons (CC BY).
- O PowerShell deste PC é o 5.1. Ele lê arquivos UTF-8 sem BOM como ANSI e corrompe os acentos.
  - Para ler ou gravar arquivos do projeto, use as ferramentas de arquivo ou Node.
  - Nunca faça `Get-Content -Raw` seguido de `WriteAllText` nesse PowerShell.
