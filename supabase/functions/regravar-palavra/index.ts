// "Corrigir palavra" (Melhorar com IA, no Tratamento de áudio do editor): fala a frase de novo, com a palavra certa, na voz
// de quem gravou (ElevenLabs). O encaixe da palavra na gravação é feito no navegador; aqui só se gera a fala.
//   POST multipart/form-data, conta ativa obrigatória:
//     dados = JSON {texto, antes, depois, idioma, versoes, limpar, autorizo, projeto, projeto_nome}
//       autorizo = quem edita confirmou que a voz é dele ou que tem autorização; limpar = a gravação tem ruído
//     amostra = WAV mono, só com a voz de quem fala (5 s a 1 min)
//   → {versoes: [{audio, letras: {c, s, e}}]}  (áudio em base64 e o tempo de cada letra)
// A cópia da voz só existe durante o pedido: é apagada antes da resposta. A chave fica no Vault (public.chave_servidor).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const API = 'https://api.elevenlabs.io'

/** Maior pedido aceito (bytes): 1 min de WAV mono 48 kHz 16 bits ≈ 6 MB, com folga. */
const MAX_BYTES = 10 * 1024 * 1024
const MAX_TEXTO = 400
const MAX_VERSOES = 3
/** Fala gerada: modelo e US$ por mil letras (tabela da API em 25/12/2026). Copiar a voz não é cobrado. */
const MODELO = 'eleven_v4'
const USD_MIL = 0.08
/** Quanto maior, mais contida a leitura. Cada versão sai de um jeito, e o navegador põe na frente a que mais parece a gravação. */
const FIRMEZA = [0.75, 1, 0.5]
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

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
class Falha extends Error {
  constructor(
    public status: number,
    msg: string,
    public codigo?: string,
  ) {
    super(msg)
  }
}
const texto = (x: unknown, max: number) =>
  String(x ?? '')
    .trim()
    .slice(0, max)

/** O nome de cada permissão no painel da ElevenLabs. */
const PERMISSAO: Record<string, string> = { text_to_speech: 'Text to Speech', voices_write: 'Voices (Write)' }
/** O erro da ElevenLabs em palavras. */
async function explicar(r: Response, oQue: string): Promise<Falha> {
  const t = (await r.text()).slice(0, 600)
  console.error('elevenlabs', oQue, r.status, t)
  const falta = /missing the permission (\w+)/.exec(t)?.[1]
  if (falta) return new Falha(502, `A chave da ElevenLabs não tem a permissão "${PERMISSAO[falta] ?? falta}". Um administrador precisa ligar essa permissão na chave, no painel da ElevenLabs.`)
  if (r.status === 401) return new Falha(502, 'A ElevenLabs recusou a chave configurada (confira em Chaves das APIs).')
  if (/subscription|can_not_use_instant_voice_cloning|feature_not_available/i.test(t)) return new Falha(502, 'O plano da ElevenLabs não inclui a cópia de voz.')
  if (/voice_limit|voice_add_edit|maximum amount of custom voices/i.test(t)) return new Falha(502, 'A conta da ElevenLabs chegou ao limite de vozes copiadas deste mês.')
  if (r.status === 402 || /quota|credits/i.test(t)) return new Falha(502, 'Os créditos da ElevenLabs acabaram.')
  if (r.status === 429) return new Falha(503, 'A ElevenLabs está ocupada agora. Tente de novo em instantes.')
  return new Falha(502, `A ElevenLabs respondeu ${r.status} ${oQue}.`)
}

/** Copia a voz da amostra. */
async function copiarVoz(chave: string, amostra: Blob, limpar: boolean): Promise<string> {
  const fd = new FormData()
  fd.append('name', 'temporaria-' + crypto.randomUUID().slice(0, 8))
  fd.append('description', 'Criada para corrigir uma palavra; apagada em seguida.')
  fd.append('files', amostra, 'voz.wav')
  fd.append('remove_background_noise', String(limpar))
  const r = await fetch(API + '/v1/voices/add', { method: 'POST', headers: { 'xi-api-key': chave }, body: fd })
  if (!r.ok) throw await explicar(r, 'ao copiar a voz')
  const j = await r.json()
  if (j.requires_verification) {
    await apagarVoz(chave, j.voice_id)
    throw new Falha(502, 'A ElevenLabs pediu uma verificação para usar esta voz, e por aqui não dá para fazer.')
  }
  return j.voice_id
}
async function apagarVoz(chave: string, voz: string) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(API + '/v1/voices/' + voz, { method: 'DELETE', headers: { 'xi-api-key': chave } }).catch(() => null)
    if (r?.ok || r?.status === 404) return
    console.error('apagar voz', r?.status, (await r?.text())?.slice(0, 200))
    await new Promise((ok) => setTimeout(ok, 600 * (i + 1)))
  }
}

interface Pedido {
  texto: string
  antes: string
  depois: string
  idioma: string
}
async function falar(chave: string, voz: string, p: Pedido, versao: number) {
  for (let i = 0; ; i++) {
    const r = await fetch(`${API}/v1/text-to-speech/${voz}/with-timestamps?output_format=pcm_48000`, {
      method: 'POST',
      headers: { 'xi-api-key': chave, 'content-type': 'application/json' },
      body: JSON.stringify({
        text: p.texto,
        model_id: MODELO,
        ...(p.idioma ? { language_code: p.idioma } : {}),
        ...(p.antes ? { previous_text: p.antes } : {}),
        ...(p.depois ? { next_text: p.depois } : {}),
        seed: 1000 + versao * 7919,
        voice_settings: { stability: FIRMEZA[versao % FIRMEZA.length], similarity_boost: 0.9 },
      }),
    })
    if (r.ok) {
      const j = await r.json()
      const a = j.alignment
      return { audio: j.audio_base64 as string, letras: a ? { c: a.characters, s: a.character_start_times_seconds, e: a.character_end_times_seconds } : null }
    }
    // a voz acabou de nascer: às vezes demora um instante para valer; e a ElevenLabs pode estar ocupada
    if (i < 3 && (r.status === 404 || r.status === 429 || r.status >= 500)) {
      await r.body?.cancel()
      await new Promise((ok) => setTimeout(ok, 700 * (i + 1)))
      continue
    }
    throw await explicar(r, 'ao gerar a fala')
  }
}

Deno.serve(comPedidos(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })
  if (Number(req.headers.get('content-length') ?? '0') > MAX_BYTES) return resposta(req, 413, { erro: 'Amostra de voz grande demais.' })

  const auth = req.headers.get('Authorization') ?? ''
  const comoQuemChamou = createClient(URL_SB, CHAVE_PUBLICA, { global: { headers: { Authorization: auth } } })
  const { data: usuario, error: erroUsuario } = await comoQuemChamou.auth.getUser()
  if (erroUsuario || !usuario.user) return resposta(req, 401, { erro: 'Entre na sua conta de novo.' })
  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const { data: perfil } = await servico.from('profiles').select('ativo, role').eq('id', usuario.user.id).maybeSingle()
  if (!perfil?.ativo) return resposta(req, 403, { erro: 'Sua conta não está liberada.' })
  // sem créditos, a IA não é chamada (o desconto é feito pelo banco ao gravar o uso: _shared/saldo.ts)
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'regravar-palavra')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)

  let voz = ''
  let chave = ''
  let usd = 0
  // deno-lint-ignore no-explicit-any
  let d: any = {}
  try {
    const fd = await req.formData().catch(() => null)
    const amostra = fd?.get('amostra')
    try {
      d = JSON.parse(String(fd?.get('dados') ?? '{}'))
    } catch {
      d = {}
    }
    const frase = texto(d.texto, MAX_TEXTO)
    if (!frase || !(amostra instanceof File) || amostra.size < 300_000) throw new Falha(400, 'Pedido inválido.')
    if (d.autorizo !== true) throw new Falha(400, 'Confirme que a voz é sua ou que você tem autorização para usá-la.')
    const { data: k, error } = await servico.rpc('chave_servidor', { p_servico: 'elevenlabs' })
    if (error) throw new Falha(500, 'Não deu para ler a chave da ElevenLabs.')
    if (!k) throw new Falha(503, 'A chave da ElevenLabs ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')
    chave = String(k).trim()

    const p: Pedido = { texto: frase, antes: texto(d.antes, 600), depois: texto(d.depois, 600), idioma: /^[a-z]{2}$/.test(String(d.idioma)) ? d.idioma : '' }
    const n = Math.max(1, Math.min(MAX_VERSOES, Math.round(Number(d.versoes) || 1)))
    voz = await copiarVoz(chave, amostra, d.limpar === true)
    const faladas = await Promise.allSettled(Array.from({ length: n }, (_, i) => falar(chave, voz, p, i)))
    // (uma versão que falhou não derruba as outras)
    const versoes = faladas.flatMap((f) => (f.status === 'fulfilled' ? [f.value] : []))
    if (!versoes.length) throw (faladas[0] as PromiseRejectedResult).reason
    usd = (versoes.length * frase.length * USD_MIL) / 1000
    return resposta(req, 200, { versoes, ...(perfil.role === 'admin' ? { custo: usd } : {}) })
  } catch (e) {
    if (e instanceof Falha) return resposta(req, e.status, { erro: e.message, codigo: e.codigo })
    console.error('regravar-palavra', e)
    return resposta(req, 502, { erro: 'Não deu para regravar agora. Tente de novo em instantes.' })
  } finally {
    if (voz) await apagarVoz(chave, voz)
    // consumo (falha aqui só vai para o log)
    if (usd > 0) {
      const { error } = await servico.from('consumo_ia').insert({
        usuario_id: usuario.user.id,
        projeto: UUID.test(String(d.projeto ?? '')) ? d.projeto : null,
        projeto_nome: String(d.projeto_nome ?? '').slice(0, 200) || null,
        etapa: 'audio',
        modelo: MODELO,
        custo_usd: usd,
        ok: true,
      })
      if (error) console.error('consumo', error.message)
    }
  }
}))
