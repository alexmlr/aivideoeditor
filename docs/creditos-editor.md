# Créditos no editor: o que já está pronto e o que falta ligar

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

## Falta ligar (editor)

1. **Estimativa em créditos nos botões, para quem não é admin.** O admin continua vendo em R$.
   - No navegador, `supabase.rpc('creditos_disponiveis')` devolve
     `{ organizacao, saldo, creditos_por_dolar }`.
   - A estimativa em créditos é `custo estimado em US$ × creditos_por_dolar`, com o custo estimado já calculado em
     `src/editor/estimativaIA.ts`.
   - Para o usuário, mostre o valor arredondado para cima.
2. **Bloquear antes de gastar.** Se o saldo for menor que a estimativa, o botão avisa e não chama a IA.
   - A mensagem sugerida é "Créditos insuficientes", com um link para `/assinatura`.
3. **Conferir também no servidor, para ninguém burlar.** Nas Edge Functions, antes de chamar a IA:
   ```ts
   const { data } = await servico.rpc('creditos_conferir', { p_usuario: usuario, p_custo_usd: estimativaUsd })
   if (!data?.ok) return erro(402, 'Créditos insuficientes.')
   ```
   - `creditos_conferir` só pode ser chamada com a chave de serviço (service_role).
   - Ela devolve `{ organizacao, saldo, precisa, ok }`.
4. **Transcrição.** Hoje o navegador fala direto com a ElevenLabs e só depois registra o consumo
   (`consumo_transcricao`).
   - A `transcricao-token` deveria chamar `creditos_conferir` com a estimativa (duração × US$ 0,20/h) antes de
     liberar o token.
   - Sem isso, quem não tiver saldo ainda consegue transcrever.
5. **Medidor de saldo.** Depois de cada uso, chame `recarregarSaldo()` (de `src/lib/creditos.ts`) para o medidor do
   menu atualizar.

## Qual organização paga

É a de `organizacao_do_consumo(usuario)`: a empresa, se a pessoa estiver em uma só; senão, a conta individual.
Quando os projetos salvos tiverem organização, o certo passa a ser a organização do projeto. Será preciso rever essa
função junto com a plataforma.
