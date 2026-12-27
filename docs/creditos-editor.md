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

- **Estimativa nos botões.** Quem não é admin vê "~N créditos", com aviso de saldo baixo e o link "Ver planos"
  (`src/editor/CustoEstimado.tsx` e `src/lib/creditosIA.ts`). O admin continua vendo em R$.
- **Sem saldo, a IA não é chamada.** As 14 funções de IA usam `conferirSaldo` (`_shared/saldo.ts`) e respondem 402 com
  `codigo: 'sem_saldo'`. Inclui a `transcricao-token`. Admin não é bloqueado; se a conferência falhar, o pedido segue.
- A conferência exige apenas saldo, não a estimativa do pedido: o custo real só se sabe depois da resposta.
- **Função de IA nova** precisa chamar `conferirSaldo` depois de validar a conta.
- **`motion-kit`** (templates e motions com IA) entra no lugar da `motion`, que o editor deixou de chamar.
- **`editar-video`** (a conversa de "Editar o vídeo todo com IA") grava o consumo na etapa `decupagem`. As etapas do vídeo
  usam as funções de sempre, cada uma com o próprio consumo.
- **Valor autorizado:** nessa edição, a pessoa escolhe antes quanto a IA pode gastar. Quem não é admin não recebe o custo das
  funções: o editor lê o gasto no extrato (`creditos_movimentos`) e, se não conseguir, conta pela estimativa
  (`src/editor/gastoEdicao.ts`).

## Qual organização paga

É a de `organizacao_do_consumo(usuario)`: a empresa, se a pessoa estiver em uma só; senão, a conta individual.
Quando os projetos salvos tiverem organização, o certo passa a ser a organização do projeto. Será preciso rever essa
função junto com a plataforma.
