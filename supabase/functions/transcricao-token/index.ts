// Token de uso único da ElevenLabs para a transcrição (batch_scribe): vale 15 minutos e uma chamada só.
// O navegador manda o áudio DIRETO para a ElevenLabs com esse token (?token=...); a chave da API nunca sai daqui
// (fica no Vault, lida com public.chave_servidor) e o áudio não passa pelo Supabase.
// Quem chama precisa estar logado com uma conta ativa.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'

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

Deno.serve(comPedidos(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })

  const auth = req.headers.get('Authorization') ?? ''
  const comoQuemChamou = createClient(URL_SB, CHAVE_PUBLICA, { global: { headers: { Authorization: auth } } })
  const { data: usuario, error: erroUsuario } = await comoQuemChamou.auth.getUser()
  if (erroUsuario || !usuario.user) return resposta(req, 401, { erro: 'Entre na sua conta de novo.' })

  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const { data: perfil } = await servico.from('profiles').select('ativo, role').eq('id', usuario.user.id).maybeSingle()
  if (!perfil?.ativo) return resposta(req, 403, { erro: 'Sua conta não está liberada.' })
  // sem créditos, a IA não é chamada (o desconto é feito pelo banco ao gravar o uso: _shared/saldo.ts)
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'transcricao-token')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)

  const { data: chave, error: erroChave } = await servico.rpc('chave_servidor', { p_servico: 'elevenlabs' })
  if (erroChave) return resposta(req, 500, { erro: 'Não deu para ler a chave da ElevenLabs.' })
  if (!chave) {
    return resposta(req, 503, {
      erro: 'A chave da ElevenLabs ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.',
      codigo: 'sem_chave',
    })
  }

  const r = await fetch('https://api.elevenlabs.io/v1/single-use-token/batch_scribe', {
    method: 'POST',
    headers: { 'xi-api-key': String(chave) },
  })
  if (!r.ok) {
    const texto = (await r.text()).slice(0, 300)
    const msg = r.status === 401 ? 'A ElevenLabs recusou a chave configurada (confira em Chaves das APIs).' : `A ElevenLabs respondeu ${r.status}: ${texto}`
    return resposta(req, 502, { erro: msg })
  }
  const { token } = await r.json()
  if (!token) return resposta(req, 502, { erro: 'A ElevenLabs não devolveu o token.' })
  return resposta(req, 200, { token })
}))
