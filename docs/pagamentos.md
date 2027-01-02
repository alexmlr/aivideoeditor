# Pagamento online: como ligar

O **Stripe** é o gateway (decidido em 01/01/2027): no Brasil cobra em reais (cartão ou boleto; Pix só nos créditos
avulsos, quando o Stripe liberar na conta) e fora, em dólar (cartão). O Asaas continua no código, desligado: só
serve às assinaturas que já existiam nele. Comece sempre pelo ambiente de teste.

## Conectar os gateways
Em Admin → Chaves das APIs → **Gateways de pagamento** (só admin, com 2 fatores):

1. Escolha **Teste** ou **Produção** e cole a chave secreta.
   - Asaas: Integrações → Chaves de API (`$aact_hmlg_…` no teste, `$aact_prod_…` na produção).
   - Stripe: Developers → API keys → Secret key (`sk_test_…` ou `sk_live_…`).
2. Clique em **Conectar**. A função `gateways` confere a chave, cadastra o webhook no gateway e guarda a chave e o
   segredo do webhook criptografados no Vault. Não há secrets nem webhook para cadastrar à mão.

- No Stripe, ligue os meios de pagamento em Settings → Payment methods (cartão e boleto; Pix quando liberado). O app
  mostra o que estiver ligado.
- Conectar de novo substitui a chave e o webhook. Conecte de novo depois de publicar uma versão com aviso novo.
- Trocar de conta ou de ambiente refaz o cadastro dos clientes na próxima cobrança.
- **Desconectar** com assinaturas ativas faz a plataforma parar de receber os pagamentos delas.
- Não cole chaves no chat nem no código.

## Planos
Em Admin → Planos, marque o plano como "à venda". Para vender fora do Brasil, preencha também o preço em dólar.

## Como funciona
- A assinatura só começa quando o gateway confirma o pagamento.
- Os créditos de cada mês entram apenas para períodos pagos.
- Boleto: os créditos só entram quando o Stripe avisa que foi pago. Vencido sem pagamento, o pedido expira.
- Uma troca agendada (plano menor, reativação) pede o cartão.
- Cancelada, a assinatura vale até o fim do período pago.
- Onde conferir: tabelas `checkouts`, `pagamentos` e `gateway_eventos` (avisos recebidos, com o erro se houver).

## Ainda não faz
- Trocar de plano numa assinatura paga online (a tela manda falar com a equipe).
- Cancelar sozinho após estorno ou contestação: o estorno fica registrado, e a decisão é manual no painel do gateway.
- Compra de créditos avulsos.

## Troca de plano (assinatura paga online)

- **Upgrade** (mais créditos, ou o mesmo plano passando a anual): cobra agora, com desconto dos dias não usados, e começa no pagamento.
- **Plano menor, anual para mensal e reativação:** valem no fim do período pago, sem cobrança agora. A tela mostra a troca agendada, com "Desfazer" enquanto não for paga.
- No upgrade, o que sobrou dos créditos do plano anterior é encerrado e entram os do plano novo. Bônus e créditos
  avulsos continuam.
- Toda troca é uma assinatura nova no gateway; a anterior é cancelada lá. Se o cancelamento falhar, o log da função mostra
  "ASSINATURA ANTIGA NÃO CANCELADA NO GATEWAY": cancele pelo painel do gateway.
- No Stripe, a troca agendada exige ao menos 48 horas até a primeira cobrança.

## Créditos avulsos

- O gestor compra por um valor digitado ou por um botão pronto (tela Assinatura). Créditos = valor ÷ preço do crédito.
- Preço, botões, mínimo, máximo e validade: admin, tela Planos. Sem preço em dólar, não vende fora do Brasil.
- Os créditos entram quando o gateway confirma o pagamento; no estorno pelo Asaas, sai o que não foi usado.
- Estorno feito no Stripe ainda não chega sozinho: retire os créditos pela tela Organizações.
- Vendas: Analytics, aba Créditos.
