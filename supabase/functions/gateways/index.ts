// Conexão dos gateways de pagamento (tela "Chaves das APIs"). Só administrador com 2 fatores.
//   { acao: 'conectar', gateway: 'asaas' | 'stripe', ambiente: 'teste' | 'producao', chave } → confere a chave no
//       gateway, cadastra o webhook lá e guarda a chave e o segredo do webhook no Vault. → { ok, conta }
//   { acao: 'desconectar', gateway } → remove o webhook do gateway e apaga a chave. → { ok }
// A chave nunca volta para o navegador.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { clienteAsaas, type Asaas } from '../_shared/asaas.ts'
import { credenciais, type Ambiente, type Credenciais, type Gateway } from '../_shared/gateways.ts'
import { clienteStripe } from '../_shared/stripe.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const URL_AVISOS: Record<Gateway, string> = {
  asaas: `${URL_SB}/functions/v1/asaas-webhook`,
  stripe: `${URL_SB}/functions/v1/stripe-webhook`,
}
const EVENTOS_ASAAS = [
  'PAYMENT_CREATED', 'PAYMENT_UPDATED', 'PAYMENT_CONFIRMED', 'PAYMENT_RECEIVED', 'PAYMENT_OVERDUE', 'PAYMENT_DELETED',
  'PAYMENT_RESTORED', 'PAYMENT_REFUNDED', 'SUBSCRIPTION_DELETED', 'SUBSCRIPTION_INACTIVATED',
]
const EVENTOS_STRIPE = [
  'checkout.session.completed', 'checkout.session.expired', 'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed', 'invoice.paid', 'invoice.payment_failed',
  'customer.subscription.deleted',
] as const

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

/** Erro com texto para a tela. */
class Falha extends Error {}

/** O ambiente que o começo da chave indica, ou null quando não dá para saber. */
function ambienteDaChave(gateway: Gateway, chave: string): Ambiente | null {
  if (gateway === 'asaas') return /^\$aact_prod_/.test(chave) ? 'producao' : /^\$aact_hmlg_/.test(chave) ? 'teste' : null
  return /^(sk|rk)_live_/.test(chave) ? 'producao' : /^(sk|rk)_test_/.test(chave) ? 'teste' : null
}

interface Ligado {
  conta: string | null
  segredo: string
  webhookId: string
}

async function ligarAsaas(chave: string, ambiente: Ambiente): Promise<Ligado> {
  const asaas: Asaas = clienteAsaas({ chave, ambiente })
  const conta = await asaas<{ name?: string; companyName?: string; email?: string }>('/myAccount/commercialInfo/')
  const url = URL_AVISOS.asaas
  const anteriores = (await asaas<{ data?: { id: string; url: string }[] }>('/webhooks?limit=100')).data ?? []
  for (const w of anteriores.filter((w) => w.url === url)) await asaas(`/webhooks/${w.id}`, 'DELETE')
  const segredo = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('')
  const w = await asaas<{ id: string }>('/webhooks', 'POST', {
    name: 'aivideoeditor',
    url,
    email: conta.email,
    enabled: true,
    interrupted: false,
    apiVersion: 3,
    sendType: 'SEQUENTIALLY',
    authToken: segredo,
    events: EVENTOS_ASAAS,
  })
  return { conta: conta.companyName || conta.name || conta.email || null, segredo, webhookId: w.id }
}

async function ligarStripe(chave: string): Promise<Ligado> {
  const stripe = clienteStripe(chave)
  await stripe.balance.retrieve()
  let conta: string | null = null
  try {
    const c = await stripe.accounts.retrieve()
    conta = c.settings?.dashboard?.display_name || c.email || c.id
  } catch {
    // chave restrita não lê a conta
  }
  const url = URL_AVISOS.stripe
  const anteriores = await stripe.webhookEndpoints.list({ limit: 100 })
  // cria o novo antes de apagar os antigos: se falhar, a conexão anterior continua valendo
  const w = await stripe.webhookEndpoints.create({ url, enabled_events: [...EVENTOS_STRIPE], description: 'aivideoeditor' })
  for (const v of anteriores.data.filter((v) => v.url === url)) await stripe.webhookEndpoints.del(v.id)
  return { conta, segredo: w.secret!, webhookId: w.id }
}

/** Tira o webhook do gateway. Falha só vai para o log: a chave pode já ter sido revogada lá. */
async function removerWebhook(gateway: Gateway, c: Credenciais) {
  if (!c.webhook_id) return
  try {
    if (gateway === 'asaas') await clienteAsaas(c)(`/webhooks/${c.webhook_id}`, 'DELETE')
    else await clienteStripe(c.chave).webhookEndpoints.del(c.webhook_id)
  } catch (e) {
    console.warn('webhook anterior não removido', gateway, String(e))
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })

  const comoQuemChamou = createClient(URL_SB, CHAVE_PUBLICA, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: usuario, error: erroUsuario } = await comoQuemChamou.auth.getUser()
  if (erroUsuario || !usuario.user) return resposta(req, 401, { erro: 'Entre na sua conta de novo.' })
  // is_admin() exige os 2 fatores (aal2)
  const { data: admin } = await comoQuemChamou.rpc('is_admin')
  if (admin !== true) return resposta(req, 403, { erro: 'Somente administradores.' })
  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return resposta(req, 400, { erro: 'Corpo inválido.' })
  }
  const gateway = corpo.gateway === 'asaas' || corpo.gateway === 'stripe' ? corpo.gateway : null
  if (!gateway) return resposta(req, 400, { erro: 'Gateway desconhecido.' })
  const nome = gateway === 'asaas' ? 'Asaas' : 'Stripe'

  try {
    const anterior = await credenciais(servico, gateway)

    if (corpo.acao === 'desconectar') {
      if (anterior) await removerWebhook(gateway, anterior)
      const { error } = await servico.rpc('gateway_remover', { p_gateway: gateway })
      if (error) throw new Error(error.message)
      return resposta(req, 200, { ok: true })
    }

    if (corpo.acao !== 'conectar') return resposta(req, 400, { erro: 'Ação desconhecida.' })
    const chave = String(corpo.chave ?? '').trim()
    const ambiente: Ambiente = corpo.ambiente === 'producao' ? 'producao' : 'teste'
    if (!chave || chave.length > 500) throw new Falha('Cole a chave da API.')
    if (chave.startsWith('pk_')) throw new Falha('Essa é a chave publicável. Use a chave secreta (começa com sk_).')
    const indicado = ambienteDaChave(gateway, chave)
    if (gateway === 'stripe' && !indicado) throw new Falha('A chave secreta do Stripe começa com sk_test_ ou sk_live_.')
    if (indicado && indicado !== ambiente) {
      throw new Falha(`Essa chave é de ${indicado === 'producao' ? 'produção' : 'teste'}. Troque o ambiente escolhido.`)
    }

    const ligado = gateway === 'asaas' ? await ligarAsaas(chave, ambiente) : await ligarStripe(chave)
    const { error } = await servico.rpc('gateway_gravar', {
      p_gateway: gateway,
      p_ambiente: ambiente,
      p_chave: chave,
      p_segredo: ligado.segredo,
      p_conta: ligado.conta,
      p_webhook_id: ligado.webhookId,
      p_usuario: usuario.user.id,
    })
    if (error) {
      await removerWebhook(gateway, { chave, segredo: ligado.segredo, ambiente, webhook_id: ligado.webhookId })
      throw new Error(error.message)
    }
    // trocou de conta ou de ambiente: o webhook da conexão anterior ficou na outra conta
    if (anterior && anterior.webhook_id !== ligado.webhookId) await removerWebhook(gateway, anterior)
    return resposta(req, 200, { ok: true, conta: ligado.conta })
  } catch (e) {
    if (e instanceof Falha) return resposta(req, 400, { erro: e.message })
    const texto = String((e as Error)?.message ?? e)
    console.error('gateways', gateway, texto)
    const recusou = /Asaas 401|invalid_access_token|Invalid API Key|StripeAuthenticationError/i.test(texto) ||
      (e as { type?: string })?.type === 'StripeAuthenticationError'
    if (recusou) return resposta(req, 400, { erro: `O ${nome} recusou a chave. Confira se ela está completa e é do ambiente escolhido.` })
    return resposta(req, 502, { erro: `O ${nome} não aceitou a conexão: ${texto.slice(0, 300)}` })
  }
})
