// Ações de admin sobre contas, que exigem a chave de serviço (nunca vai ao navegador):
//   { acao: 'criar', email, nome?, role? }  → cria a conta já confirmada, com senha provisória
//   { acao: 'redefinir', id }               → gera nova senha provisória
// Quem chama precisa ser admin com 2 fatores verificado (public.is_admin() exige aal2).
import { createClient } from 'npm:@supabase/supabase-js@2'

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

// Sem caracteres ambíguos (0/O, 1/l/I) para a senha ser ditada ou digitada sem erro.
function senhaProvisoria() {
  const alfabeto = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const s = [...bytes].map((b) => alfabeto[b % alfabeto.length]).join('')
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}`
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

  return resposta(req, 400, { erro: 'Ação desconhecida.' })
})
