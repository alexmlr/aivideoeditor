// Cria a conta de quem recebeu um convite e ainda não tem uma, e já coloca a pessoa na empresa:
//   { token, nome, senha }  → { email }
// Publicada com verify_jwt desligado: quem chama ainda não tem login. A autorização é o código do convite
// (secreto, de uso único, com prazo), e o e-mail vem do convite, nunca do corpo do pedido.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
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

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return resposta(req, 400, { erro: 'Corpo inválido.' })
  }
  const token = String(corpo?.token ?? '')
  const nome = String(corpo?.nome ?? '').trim()
  const senha = String(corpo?.senha ?? '')

  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const { data: convites, error: erroConvite } = await servico.rpc('convite_ver', { p_token: token })
  if (erroConvite) return resposta(req, 500, { erro: 'Não foi possível conferir o convite. Tente de novo.' })
  const convite = convites?.[0] as { email: string; tem_conta: boolean } | undefined
  if (!convite) return resposta(req, 400, { erro: 'Este convite não vale mais. Peça um link novo ao gestor.' })
  if (convite.tem_conta) return resposta(req, 400, { erro: 'Já existe uma conta com este e-mail. Entre com a sua senha.' })

  if (!nome || nome.length > 80) return resposta(req, 400, { erro: 'Informe o seu nome (até 80 letras).' })
  // mesmas regras de src/auth/senha.ts
  if (senha.length < 10 || !/[A-Za-zÀ-ÿ]/.test(senha) || !/\d/.test(senha)) {
    return resposta(req, 400, { erro: 'A senha precisa ter pelo menos 10 caracteres, com letras e números.' })
  }

  const { data, error } = await servico.auth.admin.createUser({ email: convite.email, password: senha, email_confirm: true })
  if (error) {
    const msg = /already|registered|exists/i.test(error.message)
      ? 'Já existe uma conta com este e-mail. Entre com a sua senha.'
      : /weak|pwned|leaked/i.test(error.message)
        ? 'Essa senha é fraca ou já apareceu em vazamentos. Escolha outra.'
        : 'Não foi possível criar a conta. Tente de novo.'
    return resposta(req, 400, { erro: msg })
  }

  const { error: erroEntrar } = await servico.rpc('convite_concluir', { p_token: token, p_usuario: data.user.id })
  if (erroEntrar) {
    // sem convite não há conta: desfaz a que acabou de ser criada, com a organização individual dela
    const { data: orgs } = await servico.from('organizacao_membros').select('organizacao_id').eq('usuario_id', data.user.id)
    const ids = (orgs ?? []).map((o) => o.organizacao_id)
    if (ids.length) await servico.from('organizacoes').delete().in('id', ids).eq('tipo', 'individual')
    await servico.auth.admin.deleteUser(data.user.id)
    return resposta(req, 400, { erro: erroEntrar.message })
  }
  await servico.from('profiles').update({ nome }).eq('id', data.user.id)
  return resposta(req, 200, { email: convite.email })
})
