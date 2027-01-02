// "Trilha e efeitos" (Melhorar com IA, no Tratamento de áudio do editor): cria uma música de fundo ou um efeito sonoro a
// partir de um texto (ElevenLabs). Do vídeo não sobe nada, nem o som; o corte, o volume e o encaixe são do navegador.
//   POST JSON, conta ativa obrigatória: {tipo: 'trilha' | 'efeito', clima, texto, segundos, projeto, projeto_nome}
//     clima = um dos CLIMAS (só na trilha); texto = o que o usuário escreveu
//   → o áudio, como a ElevenLabs devolve (o navegador decodifica)
// A chave fica no Vault (public.chave_servidor).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const API = 'https://api.elevenlabs.io'

const MAX_TEXTO = 300
/** Modelo, US$ por minuto de som (tabela da API em 25/12/2026) e duração aceita (s). */
const TIPOS = {
  trilha: { modelo: 'music_v2_5', usdMin: 0.15, min: 5, max: 90 },
  efeito: { modelo: 'eleven_text_to_sound_v3', usdMin: 0.12, min: 0.5, max: 20 },
}
type Tipo = keyof typeof TIPOS
const CLIMAS: Record<string, string> = {
  calma: 'calm, warm and gentle: soft pads, light felt piano, slow tempo',
  inspiradora: 'uplifting and hopeful: piano, warm strings, light percussion, medium tempo',
  animada: 'upbeat and cheerful: clean funky guitar, claps, bouncy bass, fast tempo',
  corporativa: 'modern and confident: muted guitar, marimba, light electronic beat, medium tempo',
  emocionante: 'emotional and cinematic: intimate piano, slow strings, wide reverb, slow tempo',
  tecnologia: 'modern and minimal electronic: soft synth arpeggio, subtle beat, medium tempo',
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function cors(req: Request) {
  const origem = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ORIGENS.includes(origem) ? origem : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Expose-Headers': 'x-custo',
    Vary: 'Origin',
  }
}
function resposta(req: Request, status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } })
}
class Falha extends Error {
  constructor(
    public status: number,
    msg: string,
    public codigo?: string,
  ) {
    super(msg)
  }
}

/** O nome de cada permissão no painel da ElevenLabs. */
const PERMISSAO: Record<string, string> = { music_generation: 'Music Generation', sound_generation: 'Sound Effects' }
/** O erro da ElevenLabs em palavras. */
async function explicar(r: Response, tipo: Tipo): Promise<Falha> {
  const t = (await r.text()).slice(0, 800)
  console.error('elevenlabs', tipo, r.status, t)
  const falta = /missing the permission (\w+)/.exec(t)?.[1]
  if (falta) return new Falha(502, `A chave da ElevenLabs não tem a permissão "${PERMISSAO[falta] ?? falta}". Um administrador precisa ligar essa permissão na chave, no painel da ElevenLabs.`)
  if (r.status === 401) return new Falha(502, 'A ElevenLabs recusou a chave configurada (confira em Chaves das APIs).')
  if (/bad_prompt|terms of service|copyright/i.test(t)) return new Falha(422, 'A ElevenLabs não aceita imitar artistas nem músicas que já existem. Descreva o som sem citar nomes.')
  if (/quota|credits/i.test(t)) return new Falha(502, 'Os créditos da ElevenLabs acabaram.')
  if (r.status === 402 || /paid_plan|subscription|upgrade/i.test(t)) return new Falha(502, `O plano da ElevenLabs não inclui a criação de ${tipo === 'trilha' ? 'música' : 'efeitos'} pela API.`)
  if (r.status === 429) return new Falha(503, 'A ElevenLabs está ocupada agora. Tente de novo em instantes.')
  return new Falha(502, `A ElevenLabs respondeu ${r.status} ao criar o som.`)
}

/** A música fica por baixo de uma pessoa falando: é isso que o pedido diz, além do clima e do que o usuário escreveu. */
function pedidoTrilha(clima: string, texto: string): string {
  return [
    'Instrumental background music bed for a video in which a person talks the whole time.',
    CLIMAS[clima] ? `Mood: ${CLIMAS[clima]}.` : '',
    texto ? `The creator asks for: ${texto}.` : '',
    'Understated and steady, so the voice stays clear: simple melody, few notes in the speech range, no vocals, no voice samples, no sudden drops or loud hits. Starts right away and keeps the same energy until the last second, so it can be looped.',
  ]
    .filter(Boolean)
    .join(' ')
}

async function criar(chave: string, tipo: Tipo, clima: string, texto: string, seg: number): Promise<Response> {
  const { modelo } = TIPOS[tipo]
  const [rota, corpo] =
    tipo === 'trilha'
      ? ['/v1/music', { prompt: pedidoTrilha(clima, texto), music_length_ms: Math.round(seg * 1000), model_id: modelo, force_instrumental: true }]
      : ['/v1/sound-generation', { text: texto, duration_seconds: seg, prompt_influence: 0.45, model_id: modelo }]
  for (let i = 0; ; i++) {
    const r = await fetch(API + rota + '?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': chave, 'content-type': 'application/json' }, body: JSON.stringify(corpo) })
    if (r.ok) return r
    if (i < 2 && (r.status === 429 || r.status >= 500)) {
      await r.body?.cancel()
      await new Promise((ok) => setTimeout(ok, 1200 * (i + 1)))
      continue
    }
    throw await explicar(r, tipo)
  }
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
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'gerar-som')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)

  try {
    const d = await req.json().catch(() => ({}))
    const tipo: Tipo | null = d.tipo === 'trilha' || d.tipo === 'efeito' ? d.tipo : null
    const texto = String(d.texto ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, MAX_TEXTO)
    const clima = String(d.clima ?? '')
    if (!tipo || (tipo === 'efeito' ? !texto : !texto && !CLIMAS[clima])) throw new Falha(400, 'Pedido inválido.')
    const { modelo, usdMin, min, max } = TIPOS[tipo]
    const seg = Math.max(min, Math.min(max, Number(d.segundos) || min))

    const { data: k, error } = await servico.rpc('chave_servidor', { p_servico: 'elevenlabs' })
    if (error) throw new Falha(500, 'Não deu para ler a chave da ElevenLabs.')
    if (!k) throw new Falha(503, 'A chave da ElevenLabs ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')

    const r = await criar(String(k).trim(), tipo, clima, texto, seg)
    const usd = (seg / 60) * usdMin
    // consumo (falha aqui só vai para o log)
    const { error: erroConsumo } = await servico.from('consumo_ia').insert({
      usuario_id: usuario.user.id,
      projeto: UUID.test(String(d.projeto ?? '')) ? d.projeto : null,
      projeto_nome: String(d.projeto_nome ?? '').slice(0, 200) || null,
      etapa: 'audio',
      modelo,
      segundos: Math.round(seg * 100) / 100,
      custo_usd: usd,
      ok: true,
    })
    if (erroConsumo) console.error('consumo', erroConsumo.message)
    const h: Record<string, string> = { ...cors(req), 'Content-Type': r.headers.get('content-type') ?? 'audio/mpeg' }
    if (perfil.role === 'admin') h['x-custo'] = String(usd)
    return new Response(r.body, { status: 200, headers: h })
  } catch (e) {
    if (e instanceof Falha) return resposta(req, e.status, { erro: e.message, codigo: e.codigo })
    console.error('gerar-som', e)
    return resposta(req, 502, { erro: 'Não deu para criar o som agora. Tente de novo em instantes.' })
  }
}))
