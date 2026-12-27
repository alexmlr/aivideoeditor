// Avisos do Asaas (publicada sem verificação de JWT: quem chama é o Asaas). Autenticada pelo token cadastrado no
// webhook, que chega no cabeçalho asaas-access-token.
// O webhook é cadastrado pela função "gateways", com os eventos: PAYMENT_CREATED, PAYMENT_UPDATED, PAYMENT_CONFIRMED, PAYMENT_RECEIVED,
// PAYMENT_OVERDUE, PAYMENT_DELETED, PAYMENT_RESTORED, PAYMENT_REFUNDED, SUBSCRIPTION_DELETED e SUBSCRIPTION_INACTIVATED.
// Cada aviso é gravado em gateway_eventos pelo id: o Asaas pode mandar o mesmo mais de uma vez.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { clienteAsaas, dataAsaasParaIso, meioAsaas, situacaoAsaas } from '../_shared/asaas.ts'
import { credenciais } from '../_shared/gateways.ts'
import { encerrarNoGateway, type Substituida } from '../_shared/troca.ts'

const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function iguais(a: string, b: string) {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

const json = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'Content-Type': 'application/json' } })

type Obj = Record<string, unknown>

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'Método não permitido.' })
  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const gw = await credenciais(servico, 'asaas')
  if (!gw?.segredo || !iguais(req.headers.get('asaas-access-token') ?? '', gw.segredo)) return json(401, { erro: 'Token inválido.' })
  const asaas = clienteAsaas(gw)

  let ev: Obj
  try {
    ev = await req.json()
  } catch {
    return json(400, { erro: 'Corpo inválido.' })
  }
  const eventoId = String(ev.id ?? '')
  const tipo = String(ev.event ?? '')
  if (!eventoId || !tipo) return json(400, { erro: 'Aviso sem id ou tipo.' })

  const { data: jaVisto } = await servico.from('gateway_eventos').select('id, resultado')
    .eq('gateway', 'asaas').eq('evento_id', eventoId).maybeSingle()
  if (jaVisto && jaVisto.resultado !== 'erro') return json(200, { ok: true, repetido: true })
  if (!jaVisto) {
    const { error } = await servico.from('gateway_eventos').insert({ gateway: 'asaas', evento_id: eventoId, tipo, dados: ev })
    // outro envio do mesmo aviso chegou junto
    if (error?.code === '23505') return json(200, { ok: true, repetido: true })
    if (error) return json(500, { erro: error.message })
  }

  const marcar = (resultado: 'processado' | 'ignorado' | 'erro', erro?: string) =>
    servico.from('gateway_eventos').update({ resultado, erro: erro?.slice(0, 1000) ?? null })
      .eq('gateway', 'asaas').eq('evento_id', eventoId)

  try {
    if (tipo.startsWith('PAYMENT_')) {
      const p = (ev.payment ?? {}) as Obj
      // cobrança avulsa (sem assinatura): é da plataforma só se for uma compra de créditos
      if (!p.subscription) {
        const compra = typeof p.externalReference === 'string' && UUID.test(p.externalReference) ? p.externalReference : null
        // vencida continua podendo ser paga
        const mudou =
          tipo === 'PAYMENT_CONFIRMED' || tipo === 'PAYMENT_RECEIVED' ? 'pago'
          : tipo === 'PAYMENT_DELETED' ? 'cancelado'
          : tipo === 'PAYMENT_REFUNDED' ? 'estornado'
          : null
        if (!compra || !mudou) {
          await marcar('ignorado')
          return json(200, { ok: true })
        }
        const { data: r, error } = await servico.rpc('creditos_compra_registrar', {
          p_compra: compra, p_gateway: 'asaas', p_situacao: mudou, p_gateway_id: String(p.id), p_meio: meioAsaas(p.billingType),
          p_pago_em: mudou === 'pago' ? dataAsaasParaIso(p.confirmedDate ?? p.paymentDate ?? p.clientPaymentDate) ?? new Date().toISOString() : null,
        })
        if (error) throw new Error(error.message)
        await marcar((r as { ignorado?: boolean }).ignorado ? 'ignorado' : 'processado')
        return json(200, { ok: true })
      }
      const situacao =
        tipo === 'PAYMENT_CONFIRMED' || tipo === 'PAYMENT_RECEIVED' ? 'pago'
        : tipo === 'PAYMENT_OVERDUE' ? 'atrasado'
        : tipo === 'PAYMENT_DELETED' ? 'cancelado'
        : tipo === 'PAYMENT_REFUNDED' ? 'estornado'
        : tipo === 'PAYMENT_CREATED' || tipo === 'PAYMENT_UPDATED' || tipo === 'PAYMENT_RESTORED' ? situacaoAsaas(p.status)
        : null
      if (!situacao) {
        await marcar('ignorado')
        return json(200, { ok: true })
      }
      const ref = typeof p.externalReference === 'string' && UUID.test(p.externalReference) ? p.externalReference : null
      const { data: r, error } = await servico.rpc('pagamento_registrar', {
        p_gateway: 'asaas',
        p_pagamento: String(p.id),
        p_assinatura_gw: String(p.subscription),
        p_checkout: ref,
        p_situacao: situacao,
        p_moeda: 'BRL',
        p_valor: Math.round(Number(p.value ?? 0) * 100),
        p_meio: meioAsaas(p.billingType),
        p_vencimento: typeof p.dueDate === 'string' ? p.dueDate.slice(0, 10) : null,
        p_pago_em: situacao === 'pago' ? dataAsaasParaIso(p.confirmedDate ?? p.paymentDate ?? p.clientPaymentDate) ?? new Date().toISOString() : null,
        p_cobre_ate: null,
        p_fatura: typeof p.invoiceUrl === 'string' ? p.invoiceUrl : null,
      })
      if (error) throw new Error(error.message)
      const res = r as { ignorado?: boolean; primeira_vencida?: boolean; substituidas?: Substituida[] }
      // troca de plano: a assinatura anterior para de cobrar
      await encerrarNoGateway(servico, res.substituidas)
      // a primeira fatura venceu sem pagamento: a assinatura não segue gerando cobranças
      if (res.primeira_vencida) {
        try {
          await asaas(`/subscriptions/${p.subscription}`, 'DELETE')
        } catch (e) {
          console.warn('assinatura vencida não removida no Asaas', p.subscription, String(e))
        }
      }
      await marcar(res.ignorado ? 'ignorado' : 'processado')
      return json(200, { ok: true })
    }

    if (tipo === 'SUBSCRIPTION_DELETED' || tipo === 'SUBSCRIPTION_INACTIVATED') {
      const s = (ev.subscription ?? {}) as Obj
      const { error } = await servico.rpc('pagamento_cancelamento', {
        p_gateway: 'asaas', p_assinatura_gw: String(s.id), p_motivo: 'Cancelada no Asaas', p_imediato: false,
      })
      if (error) throw new Error(error.message)
      await marcar('processado')
      return json(200, { ok: true })
    }

    await marcar('ignorado')
    return json(200, { ok: true })
  } catch (e) {
    console.error('asaas-webhook', tipo, eventoId, String(e))
    await marcar('erro', String(e))
    // erro: o Asaas tenta de novo
    return json(500, { erro: 'Falha ao processar.' })
  }
})
