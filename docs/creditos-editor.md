# Créditos no editor: como funciona

Decisão (20/12/2026): o crédito é cobrado pelo **custo real da IA × 3**, e 1 crédito vale R$ 0,10 para o cliente.
Com os valores iniciais, R$ 1 de custo real desconta 30 créditos. O fator, o valor do crédito e o câmbio ficam em
`public.cobranca_config` e o admin os muda em Configurações → Planos → "Cobrança do uso de IA".

## Já funciona (banco, migration `20261220000004_cobranca_ia.sql`)

- **A cobrança é automática.** Toda linha gravada em `consumo_ia` com `ok = true` e `custo_usd > 0` desconta, na hora:
  `custo_usd × creditos_por_dolar()`, com duas casas decimais.
  - Desconta da organização que paga o uso (`organizacao_do_consumo`).
  - O valor cobrado fica em `consumo_ia.creditos`.
  - No extrato da organização entra uma linha "Uso", com a etapa e o nome do vídeo.
  - As funções que já gravam o consumo não precisam mudar: `registrarConsumo` em `_shared/consumo.ts`, a `isolar-voz`
    e a `consumo_transcricao`.
- **Consumo com `ok = false` não cobra.** Isso vale para chamada que falhou ou foi interrompida.
- **Se o saldo não cobrir o uso inteiro, sai o que houver** e o saldo fica em zero. Por isso o editor precisa conferir
  o saldo **antes** de chamar a IA (veja abaixo).
- **A etapa `audio` passou a ser aceita em `consumo_ia`.** Antes o banco recusava, e o consumo da `isolar-voz` não era
  gravado.

## Ligado no editor e nas funções (26/12/2026)

- **O preço dentro dos botões** (02/01/2027): todo botão que usa a IA leva a moeda e quantos créditos a ação deve descontar, sem texto embaixo
  (`src/editor/Creditos.tsx` e `src/lib/creditosIA.ts`). Vale para todos, também para o admin, que vê o custo real em R$ ao parar o mouse na moeda.
  - A conversão é a de Configurações → Planos: o custo estimado em dólar × `creditos_por_dolar`. Em 02/01/2027, US$ 1 = 172,2 créditos. Até a
    resposta do banco chegar, vale esse número (`CREDITOS_POR_DOLAR`).
  - O número é a estimativa da ação. O desconto de verdade é pelo custo real, que costuma ficar entre 0,7 e 1,5 vez dela: a faixa aparece ao parar
    o mouse na moeda.
  - **Decupar e comparar com o roteiro** (a mesma chamada) foram acertados em 02/01/2027 com seis chamadas de verdade, de vídeos de 49 s a 7 min e
    meio: antes, o botão mostrava o dobro nos vídeos curtos. Comparar um vídeo de 49 s com um roteiro de oito tópicos custou R$ 0,20 e descontou 6
    créditos.
  - Só quando o saldo não cobre a ação aparece um aviso embaixo do botão, com o link "Ver planos".
- **Sem saldo, a IA não é chamada.** As 16 funções de IA usam `conferirSaldo` (`_shared/saldo.ts`) e respondem 402 com
  `codigo: 'sem_saldo'`. Inclui a `transcricao-token`. Admin não é bloqueado; se a conferência falhar, o pedido segue.
- A conferência exige apenas saldo, não a estimativa do pedido: o custo real só se sabe depois da resposta.
- **Reserva e limite de pedidos** (30/12/2026, da plataforma): a conferência passou a ser a `pedirIA`, também em `_shared/saldo.ts`. Ela separa o
  valor estimado antes da chamada e limita os pedidos por minuto e por dia (402 sem saldo, 429 no limite). A `comPedidos`, em volta da função,
  solta a reserva no fim. Todas as funções em uso passam por ela.
- **Função de IA nova** chama `pedirIA` depois de validar a conta, dentro de `comPedidos`.
- **Todas as funções que falam com o Claude usam o Opus 5.6**, que custa o mesmo que o 5.5 (US$ 4 e US$ 20 por milhão de tokens). A tabela
  `_shared/custo.ts` ainda não tem esse modelo e o cobraria como `claude-opus-5`, 25% mais caro. O `_shared/claude.ts` contorna isso sozinho
  (`custoClaude`). O certo é a plataforma incluir `'claude-opus-5-6': [4, 20]` na tabela.
- **`motion-kit`** (templates e motions com IA) entra no lugar da `motion`, que o editor deixou de chamar.
  - **Custo real medido** (29/12/2026): 3 templates a partir de 2 imagens R$ 0,61; 2 variações de um template R$ 0,47; os motions de um vídeo de
    47 s, com momentos de impacto, R$ 0,48; 6 momentos de impacto num vídeo de 4 min R$ 0,53; e 2 falas marcadas R$ 0,15.
  - As aberturas feitas da arte da pessoa usam a mesma função. **Custo real medido** (30/12/2026): 3 aberturas com a logo dela R$ 0,54 (a
    estimativa da tela era R$ 0,71).
- **`ideias-abertura`**: 3 ideias, com os 44 modelos para escolher, R$ 0,22 (medido em 30/12/2026).
- **`editar-video`** (a conversa de "Editar o vídeo todo com IA") grava o consumo na etapa `decupagem`. As etapas do vídeo
  usam as funções de sempre, cada uma com o próprio consumo.
- **`textos-ia`** (28/12/2026) grava o consumo na etapa `motion` nas legendas e no texto da dublagem, e na `decupagem` nos títulos e nos
  trechos de Reels e Shorts. **`dublar`** grava na etapa `audio`: só a voz gerada é cobrada, por letra.
  - A tabela `consumo_ia` só aceita as etapas que já existem. Se for útil ver legendas e publicação separadas no extrato, é preciso criar
    etapas novas no banco (plataforma) e trocar o nome nas duas funções.
  - **Custo real medido** (28/12/2026, num vídeo de 47 s com 740 letras de fala): revisar de R$ 0,04 a R$ 0,07 (cresce com o que ela corrige),
    destaques R$ 0,06, cada idioma R$ 0,08, quebra de linha R$ 0,08, Reels e Shorts R$ 0,09, títulos e capítulos R$ 0,29 e dublagem R$ 0,38 por
    idioma (R$ 0,32 é a voz). Títulos e Reels quase não mudam com a duração do vídeo; os outros crescem com a quantidade de fala.
  - Os cortes para Reels e Shorts são pedidos de 20 em 20: quem pede mais que isso paga uma chamada a cada 20, e a estimativa da tela já conta assim.
  - Em 30/12/2026, um idioma num vídeo de 4 min: a legenda (61 falas) R$ 0,29 e 14 textos da tela R$ 0,08.
- **Valor autorizado:** na edição do vídeo todo, a pessoa escolhe antes quanto a IA pode gastar. Quem não é admin não recebe o custo das
  funções: o editor lê o gasto no extrato (`creditos_movimentos`) e, se não conseguir, conta pela estimativa
  (`src/editor/gastoEdicao.ts`).

## Qual organização paga

É a de `organizacao_do_consumo(usuario)`: a empresa, se a pessoa estiver em uma só; senão, a conta individual.
Quando os projetos salvos tiverem organização, o certo passa a ser a organização do projeto. Será preciso rever essa
função junto com a plataforma.
