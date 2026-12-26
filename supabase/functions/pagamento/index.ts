// Pagamento online das assinaturas. Asaas para clientes do Brasil (reais) e Stripe para os de fora (dólar).
//   { acao: 'checkout', organizacao, plano, ciclo, pais, documento? } → { url }: abre a cobrança e devolve para onde
//       mandar o cliente. No Brasil, o CPF ou CNPJ é obrigatório (o Asaas exige).
//   { acao: 'cancelar', organizacao } → { encerra_em }: cancela no gateway; a assinatura vale até o fim do período pago.
// A assinatura só nasce quando o gateway avisa que o pagamento foi confirmado (asaas-webhook e stripe-webhook).
// Regras e valores ficam no banco (checkout_criar, pagamento_cancelamento), não aqui.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { asaas, asaasConfigurado, dataBrasilia } from '../_shared/asaas.ts'
import { documentoValido } from '../_shared/documento.ts'
import { stripe, stripeConfigurado } from '../_shared/stripe.ts'

const ORIGENS = ['https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

function cors(req: Request) {
  const origem = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ORIGENS.includes(origem) ? origem : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

function resposta(req: Request, status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } })
}

const SEM_GATEWAY = { erro: 'O pagamento online ainda não está disponível. Fale com a gente para ativar o plano.', codigo: 'sem_gateway' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })

  const comoQuemChamou = createClient(URL_SB, CHAVE_PUBLICA, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: usuario, error: erroUsuario } = await comoQuemChamou.auth.getUser()
  if (erroUsuario || !usuario.user) return resposta(req, 401, { erro: 'Entre na sua conta de novo.' })
  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const { data: perfil } = await servico.from('profiles').select('ativo, nome').eq('id', usuario.user.id).maybeSingle()
  if (!perfil?.ativo) return resposta(req, 403, { erro: 'Sua conta não está liberada.' })

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return resposta(req, 400, { erro: 'Corpo inválido.' })
  }
  const organizacao = String(corpo.organizacao ?? '')
  // volta do checkout para a mesma origem que chamou (site ou ambiente local)
  const origem = ORIGENS.includes(req.headers.get('Origin') ?? '') ? req.headers.get('Origin')! : ORIGENS[0]

  if (corpo.acao === 'checkout') {
    const brasil = corpo.pais === 'BR'
    const documento = brasil ? documentoValido(corpo.documento) : null
    if (brasil && !documento) return resposta(req, 400, { erro: 'Informe um CPF ou CNPJ válido.' })
    if (brasil ? !asaasConfigurado() : !stripeConfigurado()) return resposta(req, 503, SEM_GATEWAY)

    const { data: chk, error } = await servico.rpc('checkout_criar', {
      p_usuario: usuario.user.id,
      p_organizacao: organizacao,
      p_plano: String(corpo.plano ?? ''),
      p_ciclo: String(corpo.ciclo ?? ''),
      p_moeda: brasil ? 'BRL' : 'USD',
    })
    if (error) return resposta(req, 400, { erro: error.message })
    const c = chk as {
      id: string; plano: string; ciclo: 'mensal' | 'anual'; valor: number; organizacao_nome: string | null
      organizacao_tipo: string; anteriores: { gateway: string; gateway_id: string | null; gateway_assinatura: string | null }[]
    }

    // pedidos anteriores em aberto: fecha no gateway também (o banco já os marcou como cancelados)
    for (const a of c.anteriores) {
      try {
        if (a.gateway === 'asaas' && a.gateway_assinatura) await asaas(`/subscriptions/${a.gateway_assinatura}`, 'DELETE')
        if (a.gateway === 'stripe' && a.gateway_id) await stripe.checkout.sessions.expire(a.gateway_id)
      } catch (e) {
        console.warn('pedido anterior não fechado no gateway', a, String(e))
      }
    }

    try {
      const { data: cliente } = await servico.from('pagamento_clientes').select('cliente_id, documento')
        .eq('organizacao_id', organizacao).eq('gateway', brasil ? 'asaas' : 'stripe').maybeSingle()
      const nome = (c.organizacao_tipo === 'corporativo' && c.organizacao_nome) || perfil.nome || usuario.user.email || 'Cliente'
      const descricao = `${c.plano} (${c.ciclo})`

      if (brasil) {
        let clienteId = cliente?.documento === documento ? cliente?.cliente_id : null
        if (!clienteId) {
          const novo = await asaas<{ id: string }>('/customers', 'POST', {
            name: nome, cpfCnpj: documento, email: usuario.user.email, externalReference: organizacao,
          })
          clienteId = novo.id
          await servico.from('pagamento_clientes').upsert({ organizacao_id: organizacao, gateway: 'asaas', cliente_id: clienteId, documento })
        }
        // Pix, boleto ou cartão: o cliente escolhe na fatura. A primeira vence amanhã; vencida sem pagamento, o
        // asaas-webhook cancela a assinatura.
        const sub = await asaas<{ id: string; paymentLink?: string }>('/subscriptions', 'POST', {
          customer: clienteId,
          billingType: 'UNDEFINED',
          value: c.valor / 100,
          nextDueDate: dataBrasilia(1),
          cycle: c.ciclo === 'anual' ? 'YEARLY' : 'MONTHLY',
          description: descricao,
          externalReference: c.id,
        })
        await servico.from('checkouts').update({ gateway_assinatura: sub.id }).eq('id', c.id)
        let url: string | null = null
        for (let i = 0; i < 3 && !url; i++) {
          if (i) await new Promise((r) => setTimeout(r, 1000))
          const lista = await asaas<{ data: { invoiceUrl?: string }[] }>(`/subscriptions/${sub.id}/payments`)
          url = lista.data?.[0]?.invoiceUrl ?? null
        }
        if (!url) throw new Error('Asaas não devolveu a fatura da assinatura ' + sub.id)
        await servico.from('checkouts').update({ url }).eq('id', c.id)
        return resposta(req, 200, { url })
      }

      const sessao = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [{
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: c.valor,
            recurring: { interval: c.ciclo === 'anual' ? 'year' : 'month' },
            product_data: { name: descricao },
          },
        }],
        ...(cliente?.cliente_id ? { customer: cliente.cliente_id } : { customer_email: usuario.user.email }),
        client_reference_id: c.id,
        metadata: { checkout_id: c.id, organizacao },
        subscription_data: { metadata: { checkout_id: c.id, organizacao } },
        success_url: `${origem}/assinatura?pagamento=ok`,
        cancel_url: `${origem}/assinatura?pagamento=cancelado`,
      })
      await servico.from('checkouts').update({ gateway_id: sessao.id, url: sessao.url }).eq('id', c.id)
      return resposta(req, 200, { url: sessao.url })
    } catch (e) {
      console.error('checkout', c.id, String(e))
      await servico.from('checkouts').update({ situacao: 'cancelado', concluido_em: new Date().toISOString() }).eq('id', c.id)
      return resposta(req, 502, { erro: 'Não foi possível abrir o pagamento agora. Tente de novo em alguns minutos.' })
    }
  }

  if (corpo.acao === 'cancelar') {
    const { data: gestor } = await servico.from('organizacao_membros').select('papel')
      .eq('organizacao_id', organizacao).eq('usuario_id', usuario.user.id).maybeSingle()
    if (gestor?.papel !== 'gestor') return resposta(req, 403, { erro: 'Só o gestor pode cancelar a assinatura.' })
    const { data: ass } = await servico.from('assinaturas').select('gateway, gateway_id, cancelar_em')
      .eq('organizacao_id', organizacao).is('fim', null).maybeSingle()
    if (!ass?.gateway) return resposta(req, 400, { erro: 'Não há assinatura paga online para cancelar.' })
    if (ass.cancelar_em) return resposta(req, 200, { encerra_em: ass.cancelar_em })
    try {
      if (ass.gateway === 'asaas') await asaas(`/subscriptions/${ass.gateway_id}`, 'DELETE')
      else await stripe.subscriptions.cancel(ass.gateway_id)
    } catch (e) {
      console.error('cancelar', ass, String(e))
      return resposta(req, 502, { erro: 'Não foi possível cancelar agora. Tente de novo em alguns minutos.' })
    }
    const { data: r, error } = await servico.rpc('pagamento_cancelamento', {
      p_gateway: ass.gateway, p_assinatura_gw: ass.gateway_id, p_motivo: 'Cancelada pelo cliente', p_imediato: false,
    })
    if (error) return resposta(req, 500, { erro: error.message })
    return resposta(req, 200, { encerra_em: (r as { encerra_em: string }).encerra_em })
  }

  return resposta(req, 400, { erro: 'Ação desconhecida.' })
})
