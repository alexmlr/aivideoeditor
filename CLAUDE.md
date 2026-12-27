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
- **Exportação** (tudo no navegador):
  - Pasta do projeto pela File System Access API (Chrome/Edge). O usuário cola o caminho da pasta uma vez para o XML montar os links.
  - O vídeo original é achado na pasta por nome + tamanho.
  - Motions em `.mov` ProRes 4444 com alfa pelo ffmpeg.wasm (`prores_aw`), em `motion/`, com os sons em WAV.
  - **Legendas:** as sem animação (`semAnimacao`, em `legendas.ts`) saem num `.srt` e num `.vtt`, na pasta do projeto. As animadas saem num
    `.mov` transparente do vídeo inteiro, em `legendas/`, numa faixa por cima dos motions e por baixo da abertura; no MP4, já na imagem.
    A pessoa pode trocar uma forma pela outra (`SaidaLegendas.tsx`).
    - Não vão como gráfico editável: o XML não descreve um texto animado que o Premiere e o DaVinci abram igual.
    - O `.mov` é desenhado em canvas (`legendaDesenho.ts`), igual ao `legendas.css` da prévia. Mudou um estilo: mude nos dois e suba `VERSAO_LEG`.
  - Inserts do Pixabay e enviados em `inserts/`.
  - YouTube: o trecho entra no XML apontando para `inserts/<nome>`, e o `creditos_youtube.txt` diz o que baixar.
  - O MP4 final usa o mesmo plano do XML (Mediabunny/WebCodecs).
- **Motions:** são templates gráficos (no código, `kit`). Cada template é uma ficha (cores, fontes, placa, letra, movimento e sons)
  que veste todos os tipos de `MO_TPL` (`src/core/motion.ts`). O desenho é um só (`src/editor/motion*.ts`), para os 63 prontos
  (`src/core/kitsProntos.ts`) e para os criados com IA a partir de um arquivo. As opções da ficha estão em `src/core/kits.ts`.
  - Saem no formato do vídeo: 1920×1080 ou 1080×1920.
  - Tipo ou opção nova entra no pedido (`src/core/motionIA.ts`), sem republicar a função `motion-kit`.
  - **Na hora da fala:** cada palavra, item ou número entra quando a pessoa o diz, nunca antes. O pedido manda a IA escolher o trecho assim e
    marcar em que ponto da fala cada texto é dito (`guiaFala`); a hora exata quem acha é o editor, pela transcrição (`src/core/motionFala.ts`).
  - **Nunca em cima do rosto:** o editor acha o rosto no próprio vídeo (`src/media/rosto.ts`) e procura outra posição para o motion ou o encolhe
    (`src/editor/motionLugar.ts`); a legenda também desvia. Tudo roda no computador da pessoa: a rede é a YuNet (licença MIT), em
    `src/media/rosto.bin`, feita pelo `scripts/pesos-rosto.mjs`.
  - Os templates e os sons da pessoa ("Meus templates", "Meus sons") ficam no navegador dela.
- **Editar o vídeo todo com IA** (Upload): a pessoa escolhe o estilo em cartões e conta o que mais quiser, a IA monta o plano e a pessoa
  escolhe quanto ela pode gastar. O editor faz as etapas chamando as mesmas funções dos botões (`src/editor/editarTudo.ts`).
  - O que ela marca nos cartões (`src/editor/escolhasIA.ts`) vai por escrito no recado e também entra no plano por cima da resposta da IA
    (`comEscolhas`, em `src/core/edicaoIA.ts`).
  - O plano é só dados (`src/core/edicaoIA.ts`). O que a IA pode escolher vai no pedido (`src/editor/catalogoIA.ts`): opção nova do editor
    entra ali, sem republicar a função `editar-video`.
  - Nenhuma chamada paga sai sem caber no valor autorizado (`custoEdicao.ts` e `gastoEdicao.ts`).
  - Se o motor de imagem não atende (sem chave, sem faturamento, recusa) e nada foi cobrado, entra o reserva dele, nunca mais caro
    (`motoresIA.ts`), e o passo diz qual foi e por quê. Nos painéis em que a pessoa escolhe o motor, não há troca.
  - Um vídeo já editado pode servir de modelo: "Com base num vídeo já editado" começa pela escolha dele (`ModeloEdicao.tsx`). Ele não sai do
    computador: para a IA vão 12 quadros pequenos e as medidas de ritmo e cor. O que ela copia dele (ritmo, cores, legendas, motions e música)
    a pessoa liga e desliga ou já define numa galeria (`PainelEscolha.tsx`): o que ela define vale mais que o modelo. Vai tudo por escrito no
    recado (`seguirModelo.ts`), sem republicar a função.
- **Trilha com IA:** clima novo entra em `CLIMAS` (`src/editor/sonsIA.ts`), com a descrição em inglês, sem republicar a função `gerar-som`.
- **Sons da abertura:** os prontos são feitos pelo nosso código (`src/editor/vinhetaSintese.ts`). Som gerado na ElevenLabs não
  pode virar biblioteca para todos os clientes (termos deles): só quem gerou o reutiliza.
- **Projetos salvos** (a fazer, plataforma):
  - Salvamento automático, com nome editável.
  - O vídeo não sobe: só os dados da edição, e as mídias são religadas por nome + tamanho + assinatura.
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
