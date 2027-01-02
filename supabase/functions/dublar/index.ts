// A dublagem do vídeo com a voz de quem apresenta (Finalização → Outros idiomas), pela ElevenLabs. O texto de cada fala já vem no outro
// idioma e do tamanho certo (textos-ia, ação "dublar"); aqui ele vira voz. O encaixe no tempo do vídeo é feito no navegador.
// POST, conta ativa obrigatória. São três passos, para a voz ser copiada uma vez só e o andamento ser de verdade:
//   1. multipart: dados = JSON {acao:'voz', autorizo, limpar}, amostra = WAV mono só com a voz da pessoa (5 s a 1 min) → {voz}
//        autorizo = quem edita confirmou que a voz é dele ou que tem autorização; limpar = a gravação tem ruído
//        `voz` só vale para a conta que a criou (vai assinada)
//   2. JSON {acao:'falar', voz, idioma, falas:[{n, t, antes, depois}], projeto, projeto_nome} → {falas:[{n, audio, letras:{c, s, e}}]}
//        algumas falas por vez; áudio em MP3 (base64) e o tempo de cada letra. É só este passo que é cobrado
//   3. JSON {acao:'fim', voz} → {ok}: apaga a cópia da voz. Se o navegador fechar antes disso, o próximo pedido de voz apaga a que sobrou
// A chave fica no Vault (public.chave_servidor).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const API = 'https://api.elevenlabs.io'

/** Maior pedido aceito (bytes): 1 min de WAV mono 48 kHz 16 bits ≈ 6 MB, com folga. */
const MAX_BYTES = 10 * 1024 * 1024
const MAX_FALAS = 8
const MAX_FALA = 1500
const MAX_LOTE = 4000
/** Fala gerada: modelo e US$ por mil letras (tabela da API em 25/12/2026). Copiar a voz não é cobrado. */
const MODELO = 'eleven_v4'
const USD_MIL = 0.08
/** Falas pedidas ao mesmo tempo dentro de um lote (o plano da ElevenLabs limita). */
const JUNTAS = 3
/** Uma cópia de voz mais velha que isto (min) ficou para trás: é apagada. */
const SOBRA_MIN = 120
const NOME = 'zivo-dublagem-'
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
  constructor(public status: number, msg: string, public codigo?: string) {
    super(msg)
  }
}
const texto = (x: unknown, max: number) => String(x ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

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

// ---------- a cópia da voz ----------

/** A assinatura que prende a voz a quem a criou: ninguém usa nem apaga a voz de outra conta. */
async function assinar(uid: string, voz: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(CHAVE_SERVICO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const b = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`dublar:${uid}:${voz}`)))
  return Array.from(b.subarray(0, 16), (x) => x.toString(16).padStart(2, '0')).join('')
}
async function lerVoz(uid: string, ficha: unknown): Promise<string> {
  const [voz, assin] = String(ficha ?? '').split('.')
  if (!/^[A-Za-z0-9]{10,40}$/.test(voz ?? '') || assin !== (await assinar(uid, voz))) throw new Falha(400, 'Pedido inválido.')
  return voz
}
const minuto = () => Math.floor(Date.now() / 60000)
async function copiarVoz(chave: string, amostra: Blob, limpar: boolean): Promise<string> {
  const fd = new FormData()
  fd.append('name', NOME + minuto().toString(36) + '-' + crypto.randomUUID().slice(0, 6))
  fd.append('description', 'Criada para dublar um vídeo; apagada em seguida.')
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
    await esperar(600 * (i + 1))
  }
}
/** Apaga as cópias que ficaram para trás (o navegador fechou no meio). Uma falha aqui não atrapalha ninguém. */
async function limparSobras(chave: string) {
  try {
    const r = await fetch(API + '/v2/voices?page_size=100&search=' + NOME, { headers: { 'xi-api-key': chave } })
    if (!r.ok) return void (await r.body?.cancel())
    const { voices } = (await r.json()) as { voices?: { voice_id: string; name: string }[] }
    for (const v of voices ?? []) {
      const m = v.name.startsWith(NOME) ? parseInt(v.name.slice(NOME.length), 36) : NaN
      if (minuto() - m > SOBRA_MIN) await apagarVoz(chave, v.voice_id)
    }
  } catch (e) {
    console.error('sobras', e)
  }
}

// ---------- a fala ----------

interface FalaPedida {
  n: number
  t: string
  antes: string
  depois: string
}
async function falar(chave: string, voz: string, idioma: string, f: FalaPedida) {
  for (let i = 0; ; i++) {
    const r = await fetch(`${API}/v1/text-to-speech/${voz}/with-timestamps?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': chave, 'content-type': 'application/json' },
      body: JSON.stringify({
        text: f.t,
        model_id: MODELO,
        ...(idioma ? { language_code: idioma } : {}),
        ...(f.antes ? { previous_text: f.antes } : {}),
        ...(f.depois ? { next_text: f.depois } : {}),
        voice_settings: { stability: 0.6, similarity_boost: 0.9 },
      }),
    })
    if (r.ok) {
      const j = await r.json()
      const a = j.alignment
      return { n: f.n, audio: j.audio_base64 as string, letras: a ? { c: a.characters, s: a.character_start_times_seconds, e: a.character_end_times_seconds } : null }
    }
    // a voz acabou de nascer: às vezes demora um instante para valer; e a ElevenLabs pode estar ocupada
    if (i < 4 && (r.status === 404 || r.status === 429 || r.status >= 500)) {
      await r.body?.cancel()
      await esperar(800 * (i + 1))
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
  const uid = usuario.user.id
  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const { data: perfil } = await servico.from('profiles').select('ativo, role').eq('id', uid).maybeSingle()
  if (!perfil?.ativo) return resposta(req, 403, { erro: 'Sua conta não está liberada.' })

  // deno-lint-ignore no-explicit-any
  let d: any = {}
  let amostra: unknown = null
  try {
    if ((req.headers.get('content-type') ?? '').startsWith('multipart/')) {
      const fd = await req.formData()
      amostra = fd.get('amostra')
      d = JSON.parse(String(fd.get('dados') ?? '{}'))
    } else d = await req.json()
  } catch {
    d = null
  }
  if (!d || typeof d !== 'object') return resposta(req, 400, { erro: 'Pedido inválido.' })
  // sem créditos, a IA não é chamada (apagar a voz vale sempre; o desconto é feito pelo banco ao gravar o uso: _shared/saldo.ts)
  // (na fala, o custo é exato: pelas letras; copiar a voz não é cobrado)
  const letrasPedidas = Array.isArray(d.falas) ? d.falas.reduce((a: number, f: { t?: unknown }) => a + String(f?.t ?? '').length, 0) : 0
  const barrado = d.acao !== 'fim' && (await pedirIA(req, servico, uid, perfil.role, 'dublar', d.acao === 'falar' ? (Math.min(letrasPedidas, MAX_LOTE) * USD_MIL) / 1000 : 0))
  if (barrado) return resposta(req, barrado.status, barrado.corpo)

  let letras = 0
  try {
    const { data: k, error } = await servico.rpc('chave_servidor', { p_servico: 'elevenlabs' })
    if (error) throw new Falha(500, 'Não deu para ler a chave da ElevenLabs.')
    if (!k) throw new Falha(503, 'A chave da ElevenLabs ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')
    const chave = String(k).trim()

    if (d.acao === 'voz') {
      if (!(amostra instanceof File) || amostra.size < 300_000) throw new Falha(400, 'Pedido inválido.')
      if (d.autorizo !== true) throw new Falha(400, 'Confirme que a voz é sua ou que você tem autorização para usá-la.')
      await limparSobras(chave)
      const voz = await copiarVoz(chave, amostra, d.limpar === true)
      return resposta(req, 200, { voz: voz + '.' + (await assinar(uid, voz)) })
    }
    if (d.acao === 'fim') {
      await apagarVoz(chave, await lerVoz(uid, d.voz))
      return resposta(req, 200, { ok: true })
    }
    if (d.acao !== 'falar') throw new Falha(400, 'Pedido inválido.')

    const voz = await lerVoz(uid, d.voz)
    const idioma = /^[a-z]{2}$/.test(String(d.idioma)) ? String(d.idioma) : ''
    let total = 0
    const falas: FalaPedida[] = (Array.isArray(d.falas) ? d.falas : [])
      .slice(0, MAX_FALAS)
      .map((f: Record<string, unknown>) => ({ n: Math.round(Number(f?.n)), t: texto(f?.t, MAX_FALA), antes: texto(f?.antes, 400), depois: texto(f?.depois, 400) }))
      .filter((f: FalaPedida) => f.n > 0 && f.t && (total += f.t.length) <= MAX_LOTE)
    if (!falas.length) throw new Falha(400, 'Pedido inválido.')

    // (uma fala que falhou não derruba as outras: o que já foi falado foi cobrado, então volta)
    const prontas: Awaited<ReturnType<typeof falar>>[] = []
    let erro: unknown = null
    let i = 0
    const um = async () => {
      while (i < falas.length && !erro) {
        const f = falas[i++]
        try {
          prontas.push(await falar(chave, voz, idioma, f))
          letras += f.t.length
        } catch (e) {
          erro ??= e
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(JUNTAS, falas.length) }, um))
    if (!prontas.length) throw erro
    return resposta(req, 200, {
      falas: prontas,
      ...(erro ? { erro: erro instanceof Falha ? erro.message : 'Uma parte da dublagem não saiu.' } : {}),
      ...(perfil.role === 'admin' ? { custo: (letras * USD_MIL) / 1000 } : {}),
    })
  } catch (e) {
    if (e instanceof Falha) return resposta(req, e.status, { erro: e.message, codigo: e.codigo })
    console.error('dublar', e)
    return resposta(req, 502, { erro: 'Não deu para dublar agora. Tente de novo em instantes.' })
  } finally {
    // consumo (falha aqui só vai para o log)
    if (letras > 0) {
      const { error } = await servico.from('consumo_ia').insert({
        usuario_id: uid,
        projeto: UUID.test(String(d.projeto ?? '')) ? d.projeto : null,
        projeto_nome: String(d.projeto_nome ?? '').slice(0, 200) || null,
        etapa: 'audio',
        modelo: MODELO,
        custo_usd: (letras * USD_MIL) / 1000,
        ok: true,
      })
      if (error) console.error('consumo', error.message)
    }
  }
}))
