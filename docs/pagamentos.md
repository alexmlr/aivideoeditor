# Pagamento online: como ligar

Asaas atende quem está no Brasil (reais; Pix, boleto ou cartão). Stripe atende os demais (dólar; cartão).
Comece sempre pelo ambiente de teste.

## Secrets (painel do Supabase → Edge Functions → Secrets)
Cadastre direto no painel. Não cole chaves no chat nem no código.

| Secret | O que é |
|---|---|
| `ASAAS_API_KEY` | chave de API do Asaas (no sandbox começa com `$aact_hmlg_`) |
| `ASAAS_AMBIENTE` | vazio ou `sandbox` para teste; `producao` para cobrar de verdade |
| `ASAAS_WEBHOOK_TOKEN` | senha longa (32 a 255 caracteres, sem espaços) inventada por você |
| `STRIPE_SECRET_KEY` | `sk_test_…` no teste, `sk_live_…` na produção |
| `STRIPE_WEBHOOK_SECRET` | o `whsec_…` mostrado ao criar o webhook no Stripe |

## Webhooks
**Asaas** (Integrações → Webhooks)
- URL: `https://yfwzdfrisdunmrcfakvu.supabase.co/functions/v1/asaas-webhook`
- Token de autenticação: o mesmo de `ASAAS_WEBHOOK_TOKEN`; versão da API 3; envio sequencial.
- Eventos: `PAYMENT_CREATED`, `PAYMENT_UPDATED`, `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`,
  `PAYMENT_DELETED`, `PAYMENT_RESTORED`, `PAYMENT_REFUNDED`, `SUBSCRIPTION_DELETED`, `SUBSCRIPTION_INACTIVATED`.

**Stripe** (Developers → Webhooks)
- URL: `https://yfwzdfrisdunmrcfakvu.supabase.co/functions/v1/stripe-webhook`
- Eventos: `checkout.session.completed`, `checkout.session.expired`, `invoice.paid`, `invoice.payment_failed`,
  `customer.subscription.deleted`.

## Planos
Em Admin → Planos, marque o plano como "à venda". Para vender fora do Brasil, preencha também o preço em dólar.

## Como funciona
- A assinatura só começa quando o gateway confirma o pagamento.
- Os créditos de cada mês entram apenas para períodos pagos.
- Primeira fatura do Asaas vencida sem pagamento: o pedido expira e a assinatura é removida no Asaas.
- Cancelada, a assinatura vale até o fim do período pago.
- Onde conferir: tabelas `checkouts`, `pagamentos` e `gateway_eventos` (avisos recebidos, com o erro se houver).

## Ainda não faz
- Trocar de plano numa assinatura paga online (a tela manda falar com a equipe).
- Cancelar sozinho após estorno ou contestação: o estorno fica registrado, e a decisão é manual no painel do gateway.
- Compra de créditos avulsos.
