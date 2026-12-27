// Avisos do Stripe (publicada sem verificação de JWT: quem chama é o Stripe). Autenticada pela assinatura do
// cabeçalho Stripe-Signature com o "signing secret" do webhook.
// O webhook é cadastrado pela função "gateways", com os eventos: checkout.session.completed, checkout.session.expired, invoice.paid,
// invoice.payment_failed e customer.subscription.deleted.
// Cada aviso é gravado em gateway_eventos pelo id: o Stripe pode mandar o mesmo mais de uma vez.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { credenciais } from '../_shared/gateways.ts'
import { assinaturaDaFatura, clienteStripe, cripto, fimDoPeriodo } from '../_shared/stripe.ts'
import { encerrarNoGateway, type Substituida } from '../_shared/troca.ts'

const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const json = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })

type Obj = Record<string, unknown>
const uuid = (v: unknown) => (typeof v === 'string' && UUID.test(v) ? v : null)
const idDe = (v: unknown) => (typeof v === 'string' ? v : ((v as Obj | null)?.id as string | undefined) ?? null)

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'Método não permitido.' })
  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const gw = await credenciais(servico, 'stripe')
  if (!gw?.segredo) return json(503, { erro: 'Webhook não configurado.' })

  const texto = await req.text()
  let ev: { id: string; type: string; data: { object: Obj } }
  try {
    ev = (await clienteStripe(gw.chave).webhooks.constructEventAsync(texto, req.headers.get('Stripe-Signature') ?? '', gw.segredo, undefined, cripto)) as unknown as typeof ev
  } catch {
    return json(400, { erro: 'Assinatura inválida.' })
  }

  const { data: jaVisto } = await servico.from('gateway_eventos').select('id, resultado')
    .eq('gateway', 'stripe').eq('evento_id', ev.id).maybeSingle()
  if (jaVisto && jaVisto.resultado !== 'erro') return json(200, { ok: true, repetido: true })
  if (!jaVisto) {
    const { error } = await servico.from('gateway_eventos').insert({ gateway: 'stripe', evento_id: ev.id, tipo: ev.type, dados: ev })
    if (error?.code === '23505') return json(200, { ok: true, repetido: true })
    if (error) return json(500, { erro: error.message })
  }
  const marcar = (resultado: 'processado' | 'ignorado' | 'erro', erro?: string) =>
    servico.from('gateway_eventos').update({ resultado, erro: erro?.slice(0, 1000) ?? null })
      .eq('gateway', 'stripe').eq('evento_id', ev.id)

  const o = ev.data.object
  try {
    switch (ev.type) {
      case 'checkout.session.completed': {
        // compra de créditos avulsos (pagamento único)
        if (o.mode === 'payment') {
          const compra = uuid((o.metadata as Obj | undefined)?.compra_id)
          if (!compra || o.payment_status !== 'paid') break
          const { error } = await servico.rpc('creditos_compra_registrar', {
            p_compra: compra, p_gateway: 'stripe', p_situacao: 'pago', p_gateway_id: String(o.id), p_meio: 'cartao',
            p_pago_em: new Date().toISOString(),
          })
          if (error) throw new Error(error.message)
          await marcar('processado')
          return json(200, { ok: true })
        }
        const checkout = uuid(o.client_reference_id) ?? uuid((o.metadata as Obj | undefined)?.checkout_id)
        if (o.mode !== 'subscription' || !checkout) break
        const sub = idDe(o.subscription)
        const cliente = idDe(o.customer)
        const { data: chk } = await servico.from('checkouts').update({ gateway_assinatura: sub })
          .eq('id', checkout).eq('gateway', 'stripe').select('organizacao_id, inicia_em').maybeSingle()
        // troca agendada: com o cartão informado, está confirmada
        if (chk?.inicia_em) {
          const { data: ag, error } = await servico.rpc('pagamento_agendar', { p_checkout: checkout, p_assinatura_gw: sub })
          if (error) throw new Error(error.message)
          await encerrarNoGateway(servico, (ag as { substituidas: Substituida[] }).substituidas)
        }
        if (chk && cliente) {
          await servico.from('pagamento_clientes').upsert({ organizacao_id: chk.organizacao_id, gateway: 'stripe', cliente_id: cliente })
        }
        await marcar('processado')
        return json(200, { ok: true })
      }
      case 'checkout.session.expired': {
        const checkout = uuid(o.client_reference_id)
        if (!checkout) break
        await servico.from('checkouts').update({ situacao: 'expirado', concluido_em: new Date().toISOString() })
          .eq('id', checkout).eq('situacao', 'aberto')
        await servico.from('creditos_compras').update({ situacao: 'cancelado' }).eq('id', checkout).eq('situacao', 'aberto')
        await marcar('processado')
        return json(200, { ok: true })
      }
      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const { id: sub, metadata } = assinaturaDaFatura(o)
        if (!sub) break
        const pago = ev.type === 'invoice.paid'
        // fatura de valor zero: é a do período de espera de uma troca agendada, não um pagamento
        if (pago && !Number(o.amount_paid)) break
        const pagoEm = Number((o.status_transitions as Obj | undefined)?.paid_at ?? 0)
        const { data: r, error } = await servico.rpc('pagamento_registrar', {
          p_gateway: 'stripe',
          p_pagamento: String(o.id),
          p_assinatura_gw: sub,
          p_checkout: uuid(metadata.checkout_id),
          p_situacao: pago ? 'pago' : 'atrasado',
          // os checkouts do Stripe são sempre em dólar (checkout_criar)
          p_moeda: 'USD',
          p_valor: Number(pago ? o.amount_paid : o.amount_due) || 0,
          p_meio: 'cartao',
          p_vencimento: o.due_date ? new Date(Number(o.due_date) * 1000).toISOString().slice(0, 10) : null,
          p_pago_em: pago ? new Date((pagoEm || Date.now() / 1000) * 1000).toISOString() : null,
          p_cobre_ate: pago ? fimDoPeriodo(o) : null,
          p_fatura: typeof o.hosted_invoice_url === 'string' ? o.hosted_invoice_url : null,
        })
        if (error) throw new Error(error.message)
        const res = r as { ignorado?: boolean; substituidas?: Substituida[] }
        await encerrarNoGateway(servico, res.substituidas)
        await marcar(res.ignorado ? 'ignorado' : 'processado')
        return json(200, { ok: true })
      }
      case 'customer.subscription.deleted': {
        const { error } = await servico.rpc('pagamento_cancelamento', {
          p_gateway: 'stripe', p_assinatura_gw: String(o.id), p_motivo: 'Cancelada no Stripe', p_imediato: false,
        })
        if (error) throw new Error(error.message)
        await marcar('processado')
        return json(200, { ok: true })
      }
    }
    await marcar('ignorado')
    return json(200, { ok: true })
  } catch (e) {
    console.error('stripe-webhook', ev.type, ev.id, String(e))
    await marcar('erro', String(e))
    // erro: o Stripe tenta de novo
    return json(500, { erro: 'Falha ao processar.' })
  }
})
