// Ações de admin sobre contas, que exigem a chave de serviço (nunca vai ao navegador):
//   { acao: 'criar', email, nome?, role? }  → cria a conta já confirmada, com senha provisória
//   { acao: 'redefinir', id }               → gera nova senha provisória
//   { acao: 'apagar', id }                  → apaga a conta (pede o código de 2 etapas digitado agora há pouco)
// Quem chama precisa ser admin com 2 fatores verificado (public.is_admin() exige aal2).
import { createClient } from 'npm:@supabase/supabase-js@2'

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

// Sem caracteres ambíguos (0/O, 1/l/I) para a senha ser ditada ou digitada sem erro.
function senhaProvisoria() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const s = [...bytes].map((b) => alfabeto[b % alfabeto.length]).join('')
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}`
}

// Por quanto tempo vale o código de 2 etapas digitado para apagar uma conta.
const CODIGO_VALE_S = 120

/** Quando a pessoa digitou o código do Authenticator pela última vez nesta sessão (0 = nunca). O token já foi validado pelo is_admin(). */
function horaDoCodigo(auth: string): number {
  try {
    const parte = auth.replace(/^Bearer\s+/i, '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const amr = JSON.parse(atob(parte + '='.repeat((4 - (parte.length % 4)) % 4))).amr as { method: string; timestamp: number }[]
    return Math.max(0, ...amr.filter((a) => a.method === 'totp' || a.method === 'mfa/totp').map((a) => a.timestamp))
  } catch {
    return 0
  }
}

/** Apaga a conta. O que é dinheiro ou consumo fica guardado na organização individual, sem os dados da pessoa. */
// deno-lint-ignore no-explicit-any
async function apagar(servico: any, id: string): Promise<{ status: number; corpo: Record<string, unknown> }> {
  const falhou = (status: number, erro: string) => ({ status, corpo: { erro } })
  const { data: vinculos, error } = await servico.from('organizacao_membros').select('papel, organizacao_id, organizacoes(tipo, nome)').eq('usuario_id', id)
  if (error) return falhou(500, error.message)

  const individuais: string[] = []
  for (const v of vinculos ?? []) {
    if (v.organizacoes?.tipo === 'individual') {
      individuais.push(v.organizacao_id)
      continue
    }
    if (v.papel !== 'gestor') continue
    const { count } = await servico.from('organizacao_membros').select('*', { count: 'exact', head: true }).eq('organizacao_id', v.organizacao_id).neq('usuario_id', id)
    if (count) return falhou(409, `Esta pessoa é a gestora de "${v.organizacoes?.nome}". Troque o gestor em Organizações antes de apagar a conta.`)
  }

  if (individuais.length) {
    // uma assinatura paga online continuaria sendo cobrada depois de a conta sumir
    const { data: cobrando, error: erroAss } = await servico.from('assinaturas').select('id').in('organizacao_id', individuais).is('fim', null).not('gateway', 'is', null).is('cancelar_em', null)
    if (erroAss) return falhou(500, erroAss.message)
    if (cobrando?.length) return falhou(409, 'Esta conta tem uma assinatura paga ativa. Cancele a assinatura antes, para a cobrança não continuar.')
  }

  // o que precisa ser guardado é visto antes: depois de apagada, a conta não tem mais como ser ligada a nada
  const guardar = new Set<string>()
  for (const org of individuais) {
    for (const tabela of ['pagamentos', 'creditos_compras', 'consumo_ia']) {
      const { count, error: erroConta } = await servico.from(tabela).select('*', { count: 'exact', head: true }).eq('organizacao_id', org)
      if (erroConta) return falhou(500, erroConta.message)
      if (count) guardar.add(org)
    }
  }

  const { data: fotos } = await servico.storage.from('avatar').list(id)
  if (fotos?.length) await servico.storage.from('avatar').remove(fotos.map((f: { name: string }) => `${id}/${f.name}`))

  const { error: erroApagar } = await servico.auth.admin.deleteUser(id)
  if (erroApagar) return falhou(400, erroApagar.message)

  for (const org of individuais) {
    const q = servico.from('organizacoes')
    const { error: erroOrg } = guardar.has(org) ? await q.update({ nome: 'Conta excluída' }).eq('id', org) : await q.delete().eq('id', org)
    if (erroOrg) console.error('apagar: organização', org, erroOrg.message)
  }
  return { status: 200, corpo: { apagada: true, historico: guardar.size > 0 } }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })

  const auth = req.headers.get('Authorization') ?? ''
  const comoQuemChamou = createClient(URL_SB, CHAVE_PUBLICA, { global: { headers: { Authorization: auth } } })
  const { data: ehAdmin, error: erroAdmin } = await comoQuemChamou.rpc('is_admin')
  if (erroAdmin || ehAdmin !== true) {
    return resposta(req, 403, { erro: 'Somente administradores com verificação em 2 etapas.' })
  }

  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return resposta(req, 400, { erro: 'Corpo inválido.' })
  }

  if (corpo.acao === 'criar') {
    const email = String(corpo.email ?? '').trim().toLowerCase()
    const nome = String(corpo.nome ?? '').trim() || null
    const role = corpo.role === 'admin' ? 'admin' : 'user'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return resposta(req, 400, { erro: 'E-mail inválido.' })

    const senha = senhaProvisoria()
    const { data, error } = await servico.auth.admin.createUser({ email, password: senha, email_confirm: true })
    if (error) {
      const msg = /already|registered|exists/i.test(error.message) ? 'Já existe uma conta com este e-mail.' : error.message
      return resposta(req, 400, { erro: msg })
    }
    const { error: erroPerfil } = await servico
      .from('profiles')
      .update({ nome, role, trocar_senha: true })
      .eq('id', data.user.id)
    if (erroPerfil) return resposta(req, 500, { erro: erroPerfil.message })
    return resposta(req, 200, { email, senha })
  }

  if (corpo.acao === 'redefinir') {
    const id = String(corpo.id ?? '')
    const senha = senhaProvisoria()
    const { data, error } = await servico.auth.admin.updateUserById(id, { password: senha })
    if (error) return resposta(req, 400, { erro: error.message })
    const { error: erroPerfil } = await servico.from('profiles').update({ trocar_senha: true }).eq('id', id)
    if (erroPerfil) return resposta(req, 500, { erro: erroPerfil.message })
    return resposta(req, 200, { email: data.user.email, senha })
  }

  if (corpo.acao === 'apagar') {
    const id = String(corpo.id ?? '')
    if (!/^[0-9a-f-]{36}$/i.test(id)) return resposta(req, 400, { erro: 'Conta inválida.' })
    const { data: quem } = await comoQuemChamou.auth.getUser(auth.replace(/^Bearer\s+/i, ''))
    if (!quem.user) return resposta(req, 401, { erro: 'Entre de novo.' })
    if (quem.user.id === id) return resposta(req, 400, { erro: 'Você não pode apagar a própria conta.' })
    if (Date.now() / 1000 - horaDoCodigo(auth) > CODIGO_VALE_S) {
      return resposta(req, 403, { erro: 'Digite o código do Authenticator de novo para apagar a conta.' })
    }
    const r = await apagar(servico, id)
    if (r.status === 200) console.log('conta apagada', id, 'por', quem.user.id)
    return resposta(req, r.status, r.corpo)
  }

  return resposta(req, 400, { erro: 'Ação desconhecida.' })
})
