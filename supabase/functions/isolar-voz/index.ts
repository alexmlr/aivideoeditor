// "Melhorar com IA" no Tratamento de áudio do editor: separa a voz do resto do som (Voice Isolator da ElevenLabs).
// POST multipart/form-data com o campo "audio" (WAV mono, um pedaço de até 2 minutos), conta ativa obrigatória.
// Cabeçalhos opcionais: x-projeto e x-projeto-nome (encodeURIComponent).
// → o áudio com a voz separada, como a ElevenLabs devolve (o navegador decodifica). A duração cobrada é medida aqui,
// pelas amostras (_shared/wav.ts). O áudio fica só na memória enquanto o pedido dura; o vídeo nunca sobe. A chave fica
// no Vault (public.chave_servidor).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'
import { conferirWav } from '../_shared/wav.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

/** Maior pedido aceito (bytes): 2 min de WAV mono 48 kHz 16 bits ≈ 11,5 MB, com folga. */
const MAX_BYTES = 16 * 1024 * 1024
/** Preço do Voice Isolator: US$ por minuto de áudio (tabela da API em 20/12/2026). */
const USD_MINUTO = 0.12
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function cors(req: Request) {
  const origem = req.headers.get('Origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ORIGENS.includes(origem) ? origem : ORIGENS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-segundos, x-projeto, x-projeto-nome',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Expose-Headers': 'x-custo',
    Vary: 'Origin',
  }
}
function resposta(req: Request, status: number, corpo: unknown) {
  return new Response(JSON.stringify(corpo), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } })
}

/** O corpo inteiro, ou null se passar do tamanho (mesmo sem o navegador ter avisado quanto era). */
async function lerAte(corpo: ReadableStream<Uint8Array> | null, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const partes: Uint8Array[] = []
  let total = 0
  const leitor = corpo?.getReader()
  while (leitor) {
    const { done, value } = await leitor.read()
    if (done) break
    total += value.length
    if (total > max) {
      await leitor.cancel()
      return null
    }
    partes.push(value)
  }
  const tudo = new Uint8Array(total)
  let onde = 0
  for (const p of partes) {
    tudo.set(p, onde)
    onde += p.length
  }
  return tudo
}

/** O campo "audio" do formulário, conferido. */
async function lerAudio(corpo: Uint8Array<ArrayBuffer>, tipo: string) {
  try {
    const audio = (await new Response(corpo, { headers: { 'content-type': tipo } }).formData()).get('audio')
    return audio instanceof Blob ? conferirWav(new Uint8Array(await audio.arrayBuffer())) : null
  } catch {
    return null
  }
}

Deno.serve(comPedidos(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })
  const tipo = req.headers.get('content-type') ?? ''
  if (!tipo.startsWith('multipart/form-data')) return resposta(req, 400, { erro: 'Mande o áudio num formulário (campo "audio").' })
  const tam = Number(req.headers.get('content-length') ?? '0')
  if (tam > MAX_BYTES) return resposta(req, 413, { erro: 'Pedaço de áudio grande demais.' })

  const auth = req.headers.get('Authorization') ?? ''
  const comoQuemChamou = createClient(URL_SB, CHAVE_PUBLICA, { global: { headers: { Authorization: auth } } })
  const { data: usuario, error: erroUsuario } = await comoQuemChamou.auth.getUser()
  if (erroUsuario || !usuario.user) return resposta(req, 401, { erro: 'Entre na sua conta de novo.' })

  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const { data: perfil } = await servico.from('profiles').select('ativo, role').eq('id', usuario.user.id).maybeSingle()
  if (!perfil?.ativo) return resposta(req, 403, { erro: 'Sua conta não está liberada.' })
  const corpo = await lerAte(req.body, MAX_BYTES)
  if (!corpo) return resposta(req, 413, { erro: 'Pedaço de áudio grande demais.' })
  const audio = await lerAudio(corpo, tipo)
  if (!audio) return resposta(req, 400, { erro: 'O áudio precisa ser um WAV mono de 16 bits.' })
  const seg = audio.segundos
  const usd = (seg / 60) * USD_MINUTO
  // sem créditos, a IA não é chamada (o desconto é feito pelo banco ao gravar o uso: _shared/saldo.ts)
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'isolar-voz', usd)
  if (barrado) return resposta(req, barrado.status, barrado.corpo)

  const { data: chave, error: erroChave } = await servico.rpc('chave_servidor', { p_servico: 'elevenlabs' })
  if (erroChave) return resposta(req, 500, { erro: 'Não deu para ler a chave da ElevenLabs.' })
  if (!chave) {
    return resposta(req, 503, {
      erro: 'A chave da ElevenLabs ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.',
      codigo: 'sem_chave',
    })
  }

  // vai um formulário novo, só com o áudio conferido: nada mais do que chegou segue adiante
  const envio = new FormData()
  envio.append('audio', new Blob([audio.wav], { type: 'audio/wav' }), 'voz.wav')
  const r = await fetch('https://api.elevenlabs.io/v1/audio-isolation', {
    method: 'POST',
    headers: { 'xi-api-key': String(chave) },
    body: envio,
  })
  const ok = r.ok
  // consumo (falha aqui só vai para o log)
  if (ok && usd > 0) {
    const projeto = decodeURIComponent(req.headers.get('x-projeto') ?? '')
    const nome = decodeURIComponent(req.headers.get('x-projeto-nome') ?? '').slice(0, 200)
    await servico
      .from('consumo_ia')
      .insert({
        usuario_id: usuario.user.id,
        projeto: UUID.test(projeto) ? projeto : null,
        projeto_nome: nome || null,
        etapa: 'audio',
        modelo: 'voice-isolator',
        segundos: Math.round(seg * 100) / 100,
        custo_usd: usd,
        ok: true,
      })
      .then(({ error }: { error: { message: string } | null }) => error && console.error('consumo', error.message))
  }
  if (!ok) {
    const texto = (await r.text()).slice(0, 300)
    console.error('elevenlabs', r.status, texto)
    const msg =
      r.status === 401 && /permission/i.test(texto)
        ? 'A chave da ElevenLabs não tem permissão para o Isolador de Voz. Um administrador precisa ligar a permissão "Voice Isolator" na chave, no painel da ElevenLabs.'
        : r.status === 401
        ? 'A ElevenLabs recusou a chave configurada (confira em Chaves das APIs).'
        : r.status === 402 || /quota|credits/i.test(texto)
          ? 'Os créditos da ElevenLabs acabaram.'
          : r.status === 429
            ? 'A ElevenLabs está ocupada agora. Tente de novo em instantes.'
            : `A ElevenLabs não aceitou o áudio (erro ${r.status}). Tente de novo.`
    // (ocupada: o navegador tenta de novo sozinho)
    return resposta(req, r.status === 429 ? 429 : 502, { erro: msg })
  }
  const h: Record<string, string> = { ...cors(req), 'Content-Type': r.headers.get('content-type') ?? 'audio/mpeg' }
  if (perfil.role === 'admin') h['x-custo'] = String(usd)
  return new Response(r.body, { status: 200, headers: h })
}))
