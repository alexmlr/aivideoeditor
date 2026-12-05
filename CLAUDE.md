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
- `Documentos/`: documentos de apoio. `Contas e acessos.txt` é privado: nunca leia, mostre ou envie esse arquivo.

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
