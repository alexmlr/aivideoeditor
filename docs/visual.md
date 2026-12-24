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
  - Verde (`.pr-local`): o que roda no computador do usuário (ler o vídeo, analisar a voz, converter, exportar).
  - Roxo (`.pr-api`): chamadas de API (decupar, comparar, melhorar com IA). A carga inteira é roxa, do começo ao fim: também as partes locais dela (extrair o áudio) e a barra já concluída.
  - No Tratamento de Áudio, a onda e os botões seguem a mesma regra: verde (`--ok`) no tratamento local, outro verde (`--trecho`) quando vale só num trecho e roxo só com o "Melhorar com IA".
  - Use `BarraViva` nas barras, `FaixaCarregando` na linha do tempo e `.anelvivo` em botões e cartões. As cores são `--pa` e `--pb`.
- **Editor:** recebe as cores e os efeitos, mas não muda de layout, tamanho de janela nem de botão.

## Estrutura das telas
- **Plataforma** (`/`, `/conta`, `/admin/*`): menu lateral em vidro, topo com o menu da conta e conteúdo em cartões.
- **Editor** (`/editor`, `/cortes`, `/validacao`, `/inserts`, `/motion`, `/exportacao`): a barra do topo com a mesma altura de antes e o menu da conta à direita.
  - O layout é pensado para Full HD (1920×1080): toda tela nova é conferida primeiro nesse tamanho.
  - O editor usa a largura toda até 2560 px. Numa tela mais larga (4K sem ampliação, ultrawide) ele para de crescer e
    fica no centro, com bordas dos lados (`.shell` com `max-width:2560px`).
- **Início:**
  - para o usuário, o painel dele;
  - para o administrador, o painel de admin (números de usuários, chaves das APIs e ações rápidas).
