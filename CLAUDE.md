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
  - Inserts do Pixabay e enviados em `inserts/`.
  - YouTube: o trecho entra no XML apontando para `inserts/<nome>`, e o `creditos_youtube.txt` diz o que baixar.
  - O MP4 final usa o mesmo plano do XML (Mediabunny/WebCodecs).
- **Motions:** são 16:9. No vídeo vertical ficam numa faixa no meio do quadro.
  - Versões 9:16 ficam para depois.
  - O marcador gráfico é uma barra neutra (sem a marca do protótipo).
- **Projetos salvos** (a fazer, plataforma):
  - Salvamento automático, com nome editável.
  - O vídeo não sobe: só os dados da edição, e as mídias são religadas por nome + tamanho + assinatura.
- **Pendências do editor:**
  - validar o XML exportado no Premiere e no DaVinci;
  - sequência do XML em vídeo vertical (hoje sai 1920×1080);
  - motions 9:16.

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
