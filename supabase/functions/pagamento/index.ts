// Pagamento online das assinaturas, pelo Stripe: reais para quem está no Brasil (cartão e boleto; Pix nos créditos
// avulsos, quando liberado na conta) e dólar para os demais. O Asaas continua no código, desligado: quem diz qual
// gateway cobra é o banco (checkout_criar e creditos_compra_criar).
//   { acao: 'checkout', organizacao, plano, ciclo, pais, documento? } → { url }: abre a cobrança e devolve para onde
//       mandar o cliente. No Brasil, o CPF ou CNPJ é obrigatório (para a nota fiscal).
//       Com assinatura em vigor, é troca de plano: upgrade cobra agora com desconto; plano menor e reativação valem no
//       fim do período pago, e então a resposta traz { agendado } (numa troca agendada no Asaas, sem precisar sair da tela).
//   { acao: 'cancelar', organizacao } → { encerra_em }: cancela no gateway; a assinatura vale até o fim do período pago.
//   { acao: 'desfazer', organizacao } → { ok }: desiste de uma troca agendada que ainda não foi paga.
//   { acao: 'creditos', organizacao, valor, pais, documento? } → { url }: compra de créditos avulsos (valor em centavos).
// A assinatura só nasce quando o gateway avisa que o pagamento foi confirmado (asaas-webhook e stripe-webhook).
// Regras e valores ficam no banco (checkout_criar, pagamento_cancelamento), não aqui.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { clienteAsaas, dataBrasilia } from '../_shared/asaas.ts'
import { documentoValido } from '../_shared/documento.ts'
import { credenciais } from '../_shared/gateways.ts'
import { clienteStripe } from '../_shared/stripe.ts'
import { encerrarNoGateway, type Substituida } from '../_shared/troca.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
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

// CPF ou CNPJ no formato que o Stripe guarda no cliente
const documentoStripe = (d: string) => d.length === 11
  ? { type: 'br_cpf' as const, value: d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') }
  : { type: 'br_cnpj' as const, value: d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5') }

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
  // null = gateway não conectado na tela "Chaves das APIs"
  const abrirAsaas = async () => {
    const c = await credenciais(servico, 'asaas')
    return c ? clienteAsaas(c) : null
  }
  const abrirStripe = async () => {
    const c = await credenciais(servico, 'stripe')
    return c ? clienteStripe(c.chave) : null
  }
  // volta do checkout para a mesma origem que chamou (site ou ambiente local)
  const origem = ORIGENS.includes(req.headers.get('Origin') ?? '') ? req.headers.get('Origin')! : ORIGENS[0]

  if (corpo.acao === 'checkout') {
    const brasil = corpo.pais === 'BR'
    const documento = brasil ? documentoValido(corpo.documento) : null
    if (brasil && !documento) return resposta(req, 400, { erro: 'Informe um CPF ou CNPJ válido.' })
    const asaas = await abrirAsaas()
    const stripe = await abrirStripe()
    if (!stripe) return resposta(req, 503, SEM_GATEWAY)

    const { data: chk, error } = await servico.rpc('checkout_criar', {
      p_usuario: usuario.user.id,
      p_organizacao: organizacao,
      p_plano: String(corpo.plano ?? ''),
      p_ciclo: String(corpo.ciclo ?? ''),
      p_moeda: brasil ? 'BRL' : 'USD',
    })
    if (error) return resposta(req, 400, { erro: error.message })
    const c = chk as {
      id: string; gateway: 'asaas' | 'stripe'; moeda: 'BRL' | 'USD'; plano: string; ciclo: 'mensal' | 'anual'; valor: number; organizacao_nome: string | null
      organizacao_tipo: string; desconto: number; inicia_em: string | null; anteriores: { gateway: string; gateway_id: string | null; gateway_assinatura: string | null }[]
    }

    // pedidos anteriores em aberto: fecha no gateway também (o banco já os marcou como cancelados)
    for (const a of c.anteriores) {
      try {
        if (a.gateway === 'asaas' && a.gateway_assinatura) await asaas?.(`/subscriptions/${a.gateway_assinatura}`, 'DELETE')
        // boleto emitido e ainda não pago: a sessão já terminou, quem precisa parar é a assinatura
        if (a.gateway === 'stripe' && a.gateway_assinatura) await stripe.subscriptions.cancel(a.gateway_assinatura)
        else if (a.gateway === 'stripe' && a.gateway_id) await stripe.checkout.sessions.expire(a.gateway_id)
      } catch (e) {
        console.warn('pedido anterior não fechado no gateway', a, String(e))
      }
    }

    // assinatura criada no gateway por este pedido, para desfazer se algo falhar depois
    let criada: string | null = null
    try {
      const { data: cliente } = await servico.from('pagamento_clientes').select('cliente_id, documento')
        .eq('organizacao_id', organizacao).eq('gateway', c.gateway).maybeSingle()
      const nome = (c.organizacao_tipo === 'corporativo' && c.organizacao_nome) || perfil.nome || usuario.user.email || 'Cliente'
      const descricao = `${c.plano} (${c.ciclo})`

      if (c.gateway === 'asaas') {
        if (!asaas) throw new Error('Asaas desconectado')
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
        // troca agendada: a primeira cobrança vence no fim do período já pago
        const inicio = c.inicia_em ? new Date(c.inicia_em).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : ''
        const vencimento = inicio > dataBrasilia() ? inicio : dataBrasilia(1)
        const sub = await asaas<{ id: string }>('/subscriptions', 'POST', {
          customer: clienteId,
          billingType: 'UNDEFINED',
          value: c.valor / 100,
          nextDueDate: vencimento,
          cycle: c.ciclo === 'anual' ? 'YEARLY' : 'MONTHLY',
          description: descricao,
          externalReference: c.id,
        })
        criada = sub.id
        await servico.from('checkouts').update({ gateway_assinatura: sub.id }).eq('id', c.id)
        let url: string | null = null
        let primeira = ''
        for (let i = 0; i < 3 && !url; i++) {
          if (i) await new Promise((r) => setTimeout(r, 1000))
          const lista = await asaas<{ data: { id: string; invoiceUrl?: string }[] }>(`/subscriptions/${sub.id}/payments`)
          url = lista.data?.[0]?.invoiceUrl ?? null
          primeira = lista.data?.[0]?.id ?? ''
        }
        if (!url) throw new Error('Asaas não devolveu a fatura da assinatura ' + sub.id)
        // upgrade: só a primeira cobrança tem o desconto dos créditos não usados
        if (c.desconto > 0) {
          await asaas(`/payments/${primeira}`, 'PUT', { billingType: 'UNDEFINED', value: (c.valor - c.desconto) / 100, dueDate: vencimento })
        }
        await servico.from('checkouts').update({ url }).eq('id', c.id)
        if (c.inicia_em) {
          const { data: ag, error: erroAg } = await servico.rpc('pagamento_agendar', { p_checkout: c.id, p_assinatura_gw: sub.id })
          if (erroAg) throw new Error(erroAg.message)
          await encerrarNoGateway(servico, (ag as { substituidas: Substituida[] }).substituidas)
          return resposta(req, 200, { agendado: c.inicia_em })
        }
        return resposta(req, 200, { url })
      }

      const moeda = c.moeda.toLowerCase()
      // no Brasil o cliente é criado antes, com o CPF ou CNPJ; fora, o próprio checkout cria
      let clienteId = cliente?.cliente_id && (!brasil || cliente.documento === documento) ? cliente.cliente_id : null
      if (brasil && !clienteId) {
        const novo = await stripe.customers.create({
          name: nome, email: usuario.user.email, tax_id_data: [documentoStripe(documento!)], metadata: { organizacao },
        })
        clienteId = novo.id
        await servico.from('pagamento_clientes').upsert({ organizacao_id: organizacao, gateway: 'stripe', cliente_id: clienteId, documento })
      }
      const cupom = c.desconto > 0
        ? await stripe.coupons.create({ amount_off: c.desconto, currency: moeda, duration: 'once', name: 'Créditos não usados do plano anterior' })
        : null
      // troca agendada: o cartão é informado agora e a cobrança acontece no fim do período pago (o Stripe exige ao
      // menos 48 horas de espera)
      const espera = c.inicia_em ? Math.max(Math.floor(new Date(c.inicia_em).getTime() / 1000), Math.floor(Date.now() / 1000) + 49 * 3600) : null
      // sem payment_method_types o Stripe mostra o que estiver ligado na conta e servir para a cobrança (cartão, boleto);
      // na troca agendada só o cartão, que é o que fica guardado para cobrar depois
      const sessao = await stripe.checkout.sessions.create({
        mode: 'subscription',
        locale: brasil ? 'pt-BR' : 'auto',
        ...(espera ? { payment_method_types: ['card' as const] } : {}),
        line_items: [{
          quantity: 1,
          price_data: {
            currency: moeda,
            unit_amount: c.valor,
            recurring: { interval: c.ciclo === 'anual' ? 'year' : 'month' },
            product_data: { name: descricao },
          },
        }],
        ...(clienteId ? { customer: clienteId } : { customer_email: usuario.user.email }),
        client_reference_id: c.id,
        metadata: { checkout_id: c.id, organizacao },
        subscription_data: { metadata: { checkout_id: c.id, organizacao }, ...(espera ? { trial_end: espera } : {}) },
        ...(cupom ? { discounts: [{ coupon: cupom.id }] } : {}),
        success_url: `${origem}/assinatura?pagamento=ok`,
        cancel_url: `${origem}/assinatura?pagamento=cancelado`,
      })
      await servico.from('checkouts').update({ gateway_id: sessao.id, url: sessao.url }).eq('id', c.id)
      return resposta(req, 200, { url: sessao.url })
    } catch (e) {
      console.error('checkout', c.id, String(e))
      if (criada) await encerrarNoGateway(servico, [{ gateway: 'asaas', gateway_assinatura: criada }])
      await servico.from('checkouts').update({ situacao: 'cancelado', concluido_em: new Date().toISOString() }).eq('id', c.id)
      return resposta(req, 502, { erro: 'Não foi possível abrir o pagamento agora. Tente de novo em alguns minutos.' })
    }
  }

  if (corpo.acao === 'creditos') {
    const brasil = corpo.pais === 'BR'
    const documento = brasil ? documentoValido(corpo.documento) : null
    if (brasil && !documento) return resposta(req, 400, { erro: 'Informe um CPF ou CNPJ válido.' })
    const stripe = await abrirStripe()
    if (!stripe) return resposta(req, 503, SEM_GATEWAY)
    const { data: pedido, error } = await servico.rpc('creditos_compra_criar', {
      p_usuario: usuario.user.id,
      p_organizacao: organizacao,
      p_valor: Math.round(Number(corpo.valor)),
      p_moeda: brasil ? 'BRL' : 'USD',
    })
    if (error) return resposta(req, 400, { erro: error.message })
    const c = pedido as { id: string; gateway?: 'asaas' | 'stripe'; valor: number; creditos: number; organizacao_nome: string | null; organizacao_tipo: string }
    const descricao = `${c.creditos} créditos avulsos`
    const gateway = c.gateway ?? 'stripe'
    try {
      const { data: cliente } = await servico.from('pagamento_clientes').select('cliente_id, documento')
        .eq('organizacao_id', organizacao).eq('gateway', gateway).maybeSingle()
      const nome = (c.organizacao_tipo === 'corporativo' && c.organizacao_nome) || perfil.nome || usuario.user.email || 'Cliente'
      if (gateway === 'asaas') {
        const asaas = await abrirAsaas()
        if (!asaas) throw new Error('Asaas desconectado')
        let clienteId = cliente?.documento === documento ? cliente?.cliente_id : null
        if (!clienteId) {
          const novo = await asaas<{ id: string }>('/customers', 'POST', {
            name: nome, cpfCnpj: documento, email: usuario.user.email, externalReference: organizacao,
          })
          clienteId = novo.id
          await servico.from('pagamento_clientes').upsert({ organizacao_id: organizacao, gateway: 'asaas', cliente_id: clienteId, documento })
        }
        const pag = await asaas<{ id: string; invoiceUrl: string }>('/payments', 'POST', {
          customer: clienteId, billingType: 'UNDEFINED', value: c.valor / 100, dueDate: dataBrasilia(1),
          description: descricao, externalReference: c.id,
        })
        await servico.from('creditos_compras').update({ gateway_id: pag.id, url: pag.invoiceUrl }).eq('id', c.id)
        return resposta(req, 200, { url: pag.invoiceUrl })
      }
      let clienteId = cliente?.cliente_id && (!brasil || cliente.documento === documento) ? cliente.cliente_id : null
      if (brasil && !clienteId) {
        const novo = await stripe.customers.create({
          name: nome, email: usuario.user.email, tax_id_data: [documentoStripe(documento!)], metadata: { organizacao },
        })
        clienteId = novo.id
        await servico.from('pagamento_clientes').upsert({ organizacao_id: organizacao, gateway: 'stripe', cliente_id: clienteId, documento })
      }
      // cartão, boleto e Pix: o que estiver ligado na conta do Stripe
      const sessao = await stripe.checkout.sessions.create({
        mode: 'payment',
        locale: brasil ? 'pt-BR' : 'auto',
        line_items: [{ quantity: 1, price_data: { currency: brasil ? 'brl' : 'usd', unit_amount: c.valor, product_data: { name: descricao } } }],
        ...(clienteId ? { customer: clienteId } : { customer_email: usuario.user.email }),
        client_reference_id: c.id,
        metadata: { compra_id: c.id, organizacao },
        success_url: `${origem}/assinatura?pagamento=creditos`,
        cancel_url: `${origem}/assinatura?pagamento=cancelado`,
      })
      await servico.from('creditos_compras').update({ gateway_id: sessao.id, url: sessao.url }).eq('id', c.id)
      return resposta(req, 200, { url: sessao.url })
    } catch (e) {
      console.error('creditos', c.id, String(e))
      await servico.from('creditos_compras').update({ situacao: 'cancelado' }).eq('id', c.id)
      return resposta(req, 502, { erro: 'Não foi possível abrir o pagamento agora. Tente de novo em alguns minutos.' })
    }
  }

  if (corpo.acao === 'desfazer') {
    const { data: gestor } = await servico.from('organizacao_membros').select('papel')
      .eq('organizacao_id', organizacao).eq('usuario_id', usuario.user.id).maybeSingle()
    if (gestor?.papel !== 'gestor') return resposta(req, 403, { erro: 'Só o gestor pode mudar o plano.' })
    const { data: t } = await servico.from('checkouts').select('id, gateway, gateway_assinatura, cobre_agendado')
      .eq('organizacao_id', organizacao).eq('situacao', 'agendado').maybeSingle()
    if (!t) return resposta(req, 400, { erro: 'Não há troca agendada.' })
    if (t.cobre_agendado) return resposta(req, 400, { erro: 'Essa troca já foi paga. Fale com a gente para desfazer.' })
    try {
      const gw = t.gateway === 'asaas' ? await abrirAsaas() : await abrirStripe()
      if (!gw) throw new Error('gateway desconectado')
      if (typeof gw === 'function') await gw(`/subscriptions/${t.gateway_assinatura}`, 'DELETE')
      else await gw.subscriptions.cancel(t.gateway_assinatura)
    } catch (e) {
      console.error('desfazer', t, String(e))
      return resposta(req, 502, { erro: 'Não foi possível desfazer agora. Tente de novo em alguns minutos.' })
    }
    await servico.from('checkouts').update({ situacao: 'cancelado', concluido_em: new Date().toISOString() }).eq('id', t.id)
    return resposta(req, 200, { ok: true })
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
      const gw = ass.gateway === 'asaas' ? await abrirAsaas() : await abrirStripe()
      if (!gw) throw new Error('gateway desconectado')
      if (typeof gw === 'function') await gw(`/subscriptions/${ass.gateway_id}`, 'DELETE')
      else await gw.subscriptions.cancel(ass.gateway_id)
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
