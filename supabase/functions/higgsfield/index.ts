// Geração com o Higgsfield (miniatura da Finalização e "Gerar com IA" de Minhas mídias), com o motor escolhido pelo
// usuário. Imagem e vídeo podem levar minutos, então o pedido é feito em duas partes (POST JSON, conta ativa):
//   {acao:'enviar', tarefa:'miniatura'|'imagem'|'video', motor, formato:'16:9'|'9:16', ...}
//       miniatura: {titulo, estilo, extra, imagem?: 'data:image/jpeg;base64,...'} (o quadro escolhido, opcional)
//       imagem/video: {cena, estilo, duracao? (vídeo, em segundos)}
//     → {ficha, usd}: a ficha é assinada aqui (quem pediu, o pedido no Higgsfield e o custo) e volta no 'ver'.
//   {acao:'ver', ficha} → {status:'queued'|'in_progress'} enquanto gera; pronto: os bytes da imagem ou do vídeo
//     (x-custo para administradores), já com o consumo registrado e o pedido apagado do Higgsfield.
//   {acao:'cenas', falas:[{uid,texto}], n, tipo, estilo, video} → a IA (Claude) escolhe n falas e escreve a cena de
//     cada uma: {cenas:[{uid, cena, cena_pt}]} (modo automático de "Gerar com IA").
// O custo vem do próprio Higgsfield (POST /estimate/{endpoint}); sem ele, da tabela abaixo. O vídeo bruto nunca sobe:
// só o quadro que o usuário escolheu, apagado de lá assim que a imagem volta. Chave no Vault: chave_servidor('higgsfield').
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { registrarConsumo, semGasto, somarAnthropic, somarOpenRouter, type Gasto } from '../_shared/consumo.ts'
import { custoAnthropic, custoOpenRouter, type Uso } from '../_shared/custo.ts'

const ORIGENS = ['https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const HF = 'https://api.higgsfield.ai'
const MAX_IMAGEM = 4 * 1024 * 1024
/** Validade da ficha: um vídeo longo na fila não passa disso. */
const FICHA_MS = 30 * 60 * 1000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Formato = '16:9' | '9:16'
interface Motor {
  nome: string
  tipo: 'imagem' | 'video'
  /** O endpoint (sem a barra): com o quadro de referência (edita) e sem ele. */
  rota: (comRef: boolean) => string
  /** Aceita o quadro de referência. */
  edita?: boolean
  corpo: (p: { prompt: string; formato: Formato; ref: string; dur: number }) => Record<string, unknown>
  /** US$ por imagem ou por segundo, quando o /estimate não responde (preço de tabela, higgsfield.ai/higgsfield-api). */
  usd: number
  /** Durações aceitas (vídeo). */
  durs?: number[]
  durMin?: number
  durMax?: number
}

// ---------- os motores (ids e campos conferidos na documentação em 24/12/2026) ----------
const MOTORES: Record<string, Motor> = {
  'muse-image': {
    nome: 'Muse Image 2.0',
    tipo: 'imagem',
    edita: true,
    rota: (r) => 'meta/muse-image-2.0/' + (r ? 'edit' : 'text-to-image'),
    corpo: (p) => ({ prompt: p.prompt, resolution: '2k', aspect_ratio: p.formato, ...(p.ref ? { image_urls: [p.ref] } : {}) }),
    usd: 0.01,
  },
  'grok-image': {
    nome: 'Grok Image 2.0',
    tipo: 'imagem',
    edita: true,
    rota: () => 'xai/grok-imagine-image-2.0',
    corpo: (p) => ({ prompt: p.prompt, resolution: '2k', quality: 'medium', aspect_ratio: p.formato, ...(p.ref ? { image_urls: [p.ref] } : {}) }),
    usd: 0.04,
  },
  'qwen-image': {
    nome: 'Qwen Image 3',
    tipo: 'imagem',
    edita: true,
    rota: (r) => 'alibaba/qwen-image-3/' + (r ? 'edit' : 'text-to-image'),
    corpo: (p) => ({ prompt: p.prompt, resolution: '2k', aspect_ratio: p.formato, ...(p.ref ? { image_urls: [p.ref] } : {}) }),
    usd: 0.04,
  },
  ideogram: {
    nome: 'Ideogram 4.0',
    tipo: 'imagem',
    edita: true,
    rota: () => 'ideogram/v4.0',
    corpo: (p) => ({ prompt: p.prompt.slice(0, 2048), rendering_speed: 'DEFAULT', aspect_ratio: p.formato, ...(p.ref ? { image_url: p.ref } : {}) }),
    usd: 0.03,
  },
  'marketing-image': {
    nome: 'Marketing Studio Image',
    tipo: 'imagem',
    edita: true,
    rota: () => 'marketing-studio/image',
    corpo: (p) => ({ prompt: p.prompt, resolution: '2k', quality: 'high', aspect_ratio: p.formato, ...(p.ref ? { image_urls: [p.ref] } : {}) }),
    usd: 0.0126,
  },
  'recraft-pro': {
    nome: 'Recraft V4.1 Pro',
    tipo: 'imagem',
    rota: () => 'recraft/v4.1/pro/text-to-image',
    corpo: (p) => ({ prompt: p.prompt, aspect_ratio: p.formato }),
    usd: 0.035,
  },
  'z-image': {
    nome: 'Z-Image Turbo',
    tipo: 'imagem',
    rota: () => 'z-image/turbo',
    corpo: (p) => ({ prompt: p.prompt.slice(0, 800), resolution: '2k', aspect_ratio: p.formato }),
    usd: 0.015,
  },
  'soul-cinema': {
    nome: 'Soul Cinema',
    tipo: 'imagem',
    rota: () => 'higgsfield-ai/soul/cinema',
    corpo: (p) => ({ prompt: p.prompt, resolution: '1080p', batch_size: 1, aspect_ratio: p.formato }),
    usd: 0.09,
  },
  // vídeo: do texto, sem imagem de entrada, sem som (o som do vídeo é o da fala), em 720p
  'muse-video': {
    nome: 'Muse Video 2.0',
    tipo: 'video',
    rota: () => 'meta/muse-video-2.0/text-to-video',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, aspect_ratio: p.formato }),
    usd: 0.08,
    durMin: 4,
    durMax: 30,
  },
  'kling-3-turbo': {
    nome: 'Kling 3.0 Turbo',
    tipo: 'video',
    rota: () => 'kling-video/v3.0-turbo/text-to-video',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, resolution: '720p', aspect_ratio: p.formato }),
    usd: 0.0714,
    durMin: 3,
    durMax: 15,
  },
  'kling-2-6': {
    nome: 'Kling 2.6 Pro',
    tipo: 'video',
    rota: () => 'kling-video/v2.6/pro/text-to-video',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, sound: 'off', aspect_ratio: p.formato }),
    usd: 0.0523,
    durs: [5, 10],
  },
  'seedance-2-5': {
    nome: 'Seedance 2.5',
    tipo: 'video',
    rota: () => 'bytedance/seedance-2.5/text-to-video',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, resolution: '720p', generate_audio: false, aspect_ratio: p.formato }),
    usd: 0.1177,
    durMin: 4,
    durMax: 30,
  },
  'wan-3': {
    nome: 'Wan 3.0',
    tipo: 'video',
    rota: () => 'alibaba/wan-3.0/text-to-video',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, resolution: '720p', generate_audio: false, aspect_ratio: p.formato }),
    usd: 0.0375,
    durMin: 2,
    durMax: 30,
  },
  'happy-wan': {
    nome: 'Happy Wan',
    tipo: 'video',
    rota: () => 'alibaba/happy-wan/text-to-video',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, resolution: '720p', generate_audio: false, aspect_ratio: p.formato }),
    usd: 0.1,
    durMin: 2,
    durMax: 45,
  },
  'pixverse-v6': {
    nome: 'PixVerse V6',
    tipo: 'video',
    rota: () => 'pixverse/v6/text-to-video',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, resolution: '720p', generate_audio: false, aspect_ratio: p.formato }),
    usd: 0.025,
    durMin: 1,
    durMax: 15,
  },
  'ltx-2-5': {
    nome: 'LTX-2.5 Fast',
    tipo: 'video',
    rota: () => 'lightricks/ltx-2.5/text-to-video/fast',
    corpo: (p) => ({ prompt: p.prompt, duration: p.dur, resolution: '720p', generate_audio: false, aspect_ratio: p.formato }),
    usd: 0.09,
    durs: [6, 8, 10],
  },
}

/** A duração aceita pelo motor mais perto da pedida. */
function duracaoDo(m: Motor, d: number): number {
  if (m.durs) return m.durs.reduce((a, b) => (Math.abs(b - d) < Math.abs(a - d) ? b : a))
  return Math.max(m.durMin ?? 1, Math.min(m.durMax ?? 30, Math.round(d)))
}

// ---------- os pedidos para a IA ----------

/** O jeito de cada estilo da miniatura (o pedido vai em inglês; o texto da capa, em português). */
const ESTILOS_MINI: Record<string, string> = {
  impacto:
    'High-energy YouTube style: bold oversized headline with thick outline or drop shadow, strong rim light on the subject, saturated colors, high contrast, slight background blur.',
  limpo: 'Clean, professional and modern: soft studio light, generous negative space, refined sans-serif headline, calm color palette.',
  dramatico: 'Cinematic and dramatic: dark moody background, strong directional light, deep shadows, intense expression, bold condensed headline.',
  vibrante: 'Vibrant and playful: bright colorful gradient background, pop-art energy, fun graphic accents, chunky rounded headline.',
  minimal: 'Minimalist: one strong subject, flat solid background color, very few elements, small elegant headline.',
}
/** O estilo das mídias geradas (Gerar com IA). */
const ESTILOS_MIDIA: Record<string, string> = {
  realista: 'Photorealistic, natural light, shot on a professional camera, shallow depth of field.',
  cinematografico: 'Cinematic look: anamorphic framing, dramatic lighting, rich color grading, film grain.',
  ilustracao: 'Modern flat digital illustration, clean shapes, harmonious colors.',
  '3d': 'Polished 3D render, soft global illumination, smooth materials, studio backdrop.',
  minimalista: 'Minimalist composition, one clear subject, lots of negative space, soft neutral palette.',
  aquarela: 'Delicate watercolor painting, soft edges, paper texture.',
}

function pedidoMiniatura(c: { titulo: string; estilo: string; extra: string; formato: Formato; comImagem: boolean }) {
  return [
    c.formato === '9:16'
      ? 'Vertical 9:16 cover image for a YouTube Shorts / Instagram Reels video.'
      : 'Horizontal 16:9 YouTube video thumbnail, designed to be readable at small sizes.',
    c.comImagem
      ? 'Use the reference image as the base: keep the same person (face, identity, hair, clothes) and recognizable setting, but recompose, relight and stylize it as an eye-catching thumbnail. Do not change who the person is.'
      : 'Create an original scene that clearly represents the video topic.',
    c.titulo
      ? `Headline text on the image, in Brazilian Portuguese, spelled exactly like this (keep accents and capitalization): "${c.titulo}". Make it large, legible and the main focal point together with the subject. No other text.`
      : 'No text, letters or words on the image.',
    ESTILOS_MINI[c.estilo] || ESTILOS_MINI.impacto,
    c.extra ? 'Extra instructions from the creator: ' + c.extra : '',
    'No watermark, no logos, no borders, no UI elements.',
  ]
    .filter(Boolean)
    .join('\n')
}

function pedidoMidia(c: { cena: string; estilo: string; tipo: 'imagem' | 'video'; formato: Formato }) {
  return [
    c.tipo === 'video'
      ? `Short B-roll video clip (${c.formato === '9:16' ? 'vertical 9:16' : 'horizontal 16:9'}) to illustrate a moment of an edited video.`
      : `B-roll image (${c.formato === '9:16' ? 'vertical 9:16' : 'horizontal 16:9'}) to illustrate a moment of an edited video.`,
    'Scene: ' + c.cena,
    ESTILOS_MIDIA[c.estilo] || ESTILOS_MIDIA.realista,
    c.tipo === 'video' ? 'Smooth, steady camera movement. Nobody talks to the camera.' : '',
    'No text, captions, letters, watermark or logos.',
  ]
    .filter(Boolean)
    .join('\n')
}

// ---------- ficha assinada ----------

interface Ficha {
  u: string
  r: string
  s: string
  usd: number
  t: 'miniatura' | 'imagem' | 'video'
  m: string
  p: string | null
  pn: string | null
  e: number
}
const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const deB64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))
let chaveHmac: Promise<CryptoKey> | null = null
const hmac = () =>
  (chaveHmac ??= crypto.subtle.importKey('raw', new TextEncoder().encode('higgsfield-ficha:' + CHAVE_SERVICO), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']))
async function assinar(f: Ficha): Promise<string> {
  const corpo = b64url(new TextEncoder().encode(JSON.stringify(f)))
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmac(), new TextEncoder().encode(corpo)))
  return corpo + '.' + b64url(sig)
}
async function abrirFicha(s: string): Promise<Ficha | null> {
  const [corpo, sig] = String(s || '').split('.')
  if (!corpo || !sig) return null
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmac(), deB64url(sig), new TextEncoder().encode(corpo))
    return ok ? (JSON.parse(new TextDecoder().decode(deB64url(corpo))) as Ficha) : null
  } catch {
    return null
  }
}

// ---------- http ----------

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
  constructor(public status: number, msg: string, public codigo?: string) {
    super(msg)
  }
}
const texto = (x: unknown, max: number) => String(x ?? '').trim().slice(0, max)

/** A resposta de erro do Higgsfield, em português. */
async function falhaHF(r: Response, onde: string): Promise<Falha> {
  const t = (await r.text()).slice(0, 300)
  console.error('higgsfield', onde, r.status, r.headers.get('x-correlation-id'), t)
  const msg =
    r.status === 401
      ? 'O Higgsfield recusou a chave configurada (confira em Chaves das APIs; o formato é ID:SEGREDO).'
      : r.status === 403
        ? 'O saldo da conta do Higgsfield acabou.'
        : r.status === 429
          ? 'A fila do Higgsfield está cheia. Tente de novo em alguns segundos.'
          : r.status === 423 || r.status === 503
            ? 'Este motor do Higgsfield está indisponível agora. Tente outro ou tente de novo daqui a pouco.'
            : r.status === 422 || r.status === 400
              ? 'O Higgsfield não aceitou o pedido para este motor (' + t.slice(0, 160) + ').'
              : `O Higgsfield respondeu ${r.status}: ${t}`
  return new Falha(502, msg)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) })
  if (req.method !== 'POST') return resposta(req, 405, { erro: 'Método não permitido.' })
  if (Number(req.headers.get('content-length') ?? '0') > MAX_IMAGEM * 1.5) return resposta(req, 413, { erro: 'Imagem grande demais.' })

  const auth = req.headers.get('Authorization') ?? ''
  const comoQuemChamou = createClient(URL_SB, CHAVE_PUBLICA, { global: { headers: { Authorization: auth } } })
  const { data: usuario, error: erroUsuario } = await comoQuemChamou.auth.getUser()
  if (erroUsuario || !usuario.user) return resposta(req, 401, { erro: 'Entre na sua conta de novo.' })
  const servico = createClient(URL_SB, CHAVE_SERVICO, { auth: { persistSession: false } })
  const { data: perfil } = await servico.from('profiles').select('ativo, role').eq('id', usuario.user.id).maybeSingle()
  if (!perfil?.ativo) return resposta(req, 403, { erro: 'Sua conta não está liberada.' })
  const admin = perfil.role === 'admin'

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return resposta(req, 400, { erro: 'Pedido inválido.' })
  }

  const chaveDe = async (servicoNome: string, nome: string) => {
    const { data, error } = await servico.rpc('chave_servidor', { p_servico: servicoNome })
    if (error) throw new Falha(500, 'Não deu para ler a chave do ' + nome + '.')
    if (!data) throw new Falha(503, 'A chave do ' + nome + ' ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')
    return String(data).trim()
  }

  const gasto = semGasto()
  try {
    if (corpo.acao === 'enviar') return resposta(req, 200, await enviar(corpo, usuario.user.id, await chaveDe('higgsfield', 'Higgsfield')))
    if (corpo.acao === 'ver') return await ver(req, corpo, usuario.user.id, admin, servico, await chaveDe('higgsfield', 'Higgsfield'))
    if (corpo.acao === 'cenas') {
      const r = await cenas(await chaveDe('anthropic', 'Anthropic'), corpo, gasto)
      await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, true)
      return resposta(req, 200, admin ? { ...r, custo: gasto.usd } : r)
    }
    return resposta(req, 400, { erro: 'Ação desconhecida.' })
  } catch (e) {
    if (gasto.usd > 0) await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, false)
    if (e instanceof Falha) return resposta(req, e.status, { erro: e.message, codigo: e.codigo })
    console.error('higgsfield', e)
    return resposta(req, 502, { erro: String((e as Error)?.message || e).slice(0, 300) })
  }
})

// ---------- enviar ----------

async function enviar(c: Record<string, unknown>, usuario: string, chave: string) {
  const tarefa = c.tarefa === 'miniatura' || c.tarefa === 'video' ? c.tarefa : c.tarefa === 'imagem' ? 'imagem' : null
  if (!tarefa) throw new Falha(400, 'Tarefa desconhecida.')
  const motorId = String(c.motor ?? '')
  const motor = MOTORES[motorId]
  const tipo = tarefa === 'video' ? 'video' : 'imagem'
  if (!motor || motor.tipo !== tipo) throw new Falha(400, 'Motor desconhecido para esta tarefa.')
  const formato: Formato = c.formato === '9:16' ? '9:16' : '16:9'
  const hdr = { Authorization: 'Key ' + chave, 'Content-Type': 'application/json' }

  // o quadro de referência (só a miniatura) vai para o armazenamento temporário do Higgsfield
  let ref = ''
  if (tarefa === 'miniatura' && typeof c.imagem === 'string' && c.imagem) {
    if (!motor.edita) throw new Falha(400, 'O ' + motor.nome + ' não usa o quadro do vídeo. Escolha outro motor ou desligue o quadro.')
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(c.imagem)
    if (!m) throw new Falha(400, 'O quadro precisa ser um JPEG.')
    const bytes = Uint8Array.from(atob(m[1]), (ch) => ch.charCodeAt(0))
    if (bytes.length > MAX_IMAGEM) throw new Falha(413, 'Quadro grande demais.')
    const r = await fetch(HF + '/files/generate-upload-url', { method: 'POST', headers: hdr, body: JSON.stringify({ content_type: 'image/jpeg' }) })
    if (!r.ok) throw await falhaHF(r, 'upload-url')
    const up: { public_url: string; upload_url: string; upload_headers?: Record<string, string> } = await r.json()
    const put = await fetch(up.upload_url, { method: 'PUT', headers: up.upload_headers ?? { 'Content-Type': 'image/jpeg' }, body: bytes })
    if (!put.ok) throw new Falha(502, 'Não deu para enviar o quadro ao Higgsfield (' + put.status + ').')
    ref = up.public_url
  }

  let prompt: string
  let dur = 0
  if (tarefa === 'miniatura') {
    prompt = pedidoMiniatura({ titulo: texto(c.titulo, 120), estilo: String(c.estilo ?? 'impacto'), extra: texto(c.extra, 600), formato, comImagem: !!ref })
  } else {
    const cena = texto(c.cena, 1500)
    if (!cena) throw new Falha(400, 'Descreva a cena.')
    if (tipo === 'video') dur = duracaoDo(motor, Number(c.duracao) || 5)
    prompt = pedidoMidia({ cena, estilo: String(c.estilo ?? 'realista'), tipo, formato })
  }
  const endpoint = motor.rota(!!ref)
  const body = motor.corpo({ prompt, formato, ref, dur })

  // o custo, pelo próprio Higgsfield (sem resposta: o preço de tabela)
  let usd = motor.usd * (tipo === 'video' ? dur : 1)
  try {
    const e = await fetch(HF + '/estimate/' + endpoint, { method: 'POST', headers: hdr, body: JSON.stringify(body) })
    if (e.ok) {
      const j: { usd?: string | number } = await e.json()
      const v = Number(j.usd)
      if (Number.isFinite(v) && v > 0) usd = v
    } else await e.body?.cancel()
  } catch {
    /* fica o preço de tabela */
  }

  // o pedido (os dados ficam lá no máximo 1 hora)
  const r = await fetch(HF + '/' + endpoint, {
    method: 'POST',
    headers: { ...hdr, 'Idempotency-Key': crypto.randomUUID(), 'Hf-Expires-After': '3600' },
    body: JSON.stringify(body),
  })
  if (!r.ok) throw await falhaHF(r, 'pedido ' + motorId)
  const fila: { request_id: string; status_url: string } = await r.json()
  const projeto = String(c.projeto ?? '')
  const ficha = await assinar({
    u: usuario,
    r: fila.request_id,
    s: fila.status_url,
    usd,
    t: tarefa,
    m: motorId,
    p: UUID.test(projeto) ? projeto : null,
    pn: texto(c.projeto_nome, 200) || null,
    e: Date.now() + FICHA_MS,
  })
  return { ficha, usd: Math.round(usd * 10000) / 10000, duracao: dur || undefined }
}

// ---------- ver ----------

// deno-lint-ignore no-explicit-any
async function ver(req: Request, c: Record<string, unknown>, usuario: string, admin: boolean, servico: any, chave: string) {
  const f = await abrirFicha(String(c.ficha ?? ''))
  if (!f || f.u !== usuario || !f.s.startsWith(HF + '/')) throw new Falha(400, 'Pedido inválido.')
  if (Date.now() > f.e) throw new Falha(410, 'Este pedido expirou. Gere de novo.')
  const hdr = { Authorization: 'Key ' + chave }
  const apagar = () =>
    fetch(HF + '/requests/' + f.r, { method: 'DELETE', headers: hdr })
      .then((x) => x.body?.cancel())
      .catch(() => undefined)

  const s = await fetch(f.s, { headers: hdr })
  if (!s.ok) {
    if (s.status >= 500) return resposta(req, 200, { status: 'in_progress' })
    if (s.status === 404) throw new Falha(410, 'Este pedido não existe mais no Higgsfield. Gere de novo.')
    throw await falhaHF(s, 'status')
  }
  const st: { status: string; images?: { url: string }[]; video?: { url: string }; error?: string } = await s.json()
  if (st.status === 'queued' || st.status === 'in_progress') return resposta(req, 200, { status: st.status })
  if (st.status === 'nsfw') throw new Falha(422, 'A IA recusou gerar isto (conteúdo sensível). Mude a descrição.')
  if (st.status !== 'completed') throw new Falha(502, 'A IA não conseguiu gerar. Tente de novo ou troque o motor.')
  const url = f.t === 'video' ? st.video?.url : st.images?.[0]?.url
  if (!url) throw new Falha(502, 'O Higgsfield terminou, mas não devolveu o arquivo.')

  // traz o arquivo, registra o consumo e apaga o pedido (e o quadro) do Higgsfield
  const arq = await fetch(url)
  if (!arq.ok) throw new Falha(502, 'Não deu para baixar o arquivo gerado.')
  const bytes = new Uint8Array(await arq.arrayBuffer())
  const { error } = await servico.from('consumo_ia').insert({
    usuario_id: usuario,
    projeto: f.p,
    projeto_nome: f.pn,
    etapa: f.t === 'miniatura' ? 'miniatura' : 'insert',
    modelo: 'higgsfield/' + f.m,
    custo_usd: f.usd,
    ok: true,
  })
  if (error) console.error('consumo', error.message)
  await apagar()
  const h: Record<string, string> = { ...cors(req), 'Content-Type': arq.headers.get('content-type') ?? (f.t === 'video' ? 'video/mp4' : 'image/png') }
  if (admin) h['x-custo'] = String(f.usd)
  return new Response(bytes, { status: 200, headers: h })
}

// ---------- cenas (modo automático) ----------

const CENAS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['cenas'],
  properties: {
    cenas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['uid', 'cena', 'cena_pt'],
        properties: { uid: { type: 'integer' }, cena: { type: 'string' }, cena_pt: { type: 'string' } },
      },
    },
  },
}
const CENAS_SYS = `Você ajuda um editor de vídeos a ilustrar a fala de um apresentador com imagens ou vídeos curtos gerados por IA (B-roll), que entram por cima do vídeo enquanto ele fala.
Recebe as falas do vídeo editado (cada uma com um uid) que ainda não têm mídia, quantas mídias criar, o tipo (imagem ou vídeo curto) e o estilo.
- Escolha exatamente as N falas que mais ganham com uma imagem: ideias concretas, exemplos, lugares, objetos, números, comparações. Evite saudações, chamadas para se inscrever e falas vagas. Espalhe as escolhas pelo vídeo todo.
- "cena": a descrição da cena em inglês, para um gerador de imagem/vídeo: concreta e visual (o que aparece, o ambiente, a luz, o enquadramento), 1 a 3 frases, sem texto escrito na imagem, sem pessoas famosas, sem marcas.
- "cena_pt": a mesma cena numa frase curta em português, para o editor ver.
- Use só uids da lista. Mantenha a ordem do vídeo.`

async function cenas(chave: string, c: Record<string, unknown>, gasto: Gasto) {
  const falas = (Array.isArray(c.falas) ? c.falas : [])
    .slice(0, 400)
    .map((x) => ({ uid: Number((x as { uid?: unknown }).uid), texto: texto((x as { texto?: unknown }).texto, 600) }))
    .filter((x) => Number.isInteger(x.uid) && x.texto)
  if (!falas.length) throw new Falha(400, 'Não há falas sem mídia para ilustrar.')
  const n = Math.max(1, Math.min(12, Math.round(Number(c.n) || 3), falas.length))
  const user =
    'Vídeo: ' + texto(c.video, 200) + '\nCriar: ' + n + ' ' + (c.tipo === 'video' ? 'vídeos curtos' : 'imagens') + '\nEstilo: ' + texto(c.estilo, 40) +
    '\n\nFalas sem mídia:\n' + falas.map((f) => f.uid + ': ' + f.texto).join('\n')
  let txt: string
  if (/^sk-or-/.test(chave)) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + chave, 'X-Title': 'Assistente Edicao' },
      body: JSON.stringify({
        model: 'anthropic/claude-opus-5.5',
        max_tokens: 4000,
        usage: { include: true },
        reasoning_effort: 'low',
        messages: [{ role: 'system', content: CENAS_SYS + '\n\nResponda só com o JSON pedido.' }, { role: 'user', content: user }],
        response_format: { type: 'json_schema', json_schema: { name: 'resposta', strict: true, schema: CENAS_SCHEMA } },
      }),
    })
    if (!r.ok) throw new Falha(502, 'O OpenRouter respondeu ' + r.status + '.')
    const j = await r.json()
    somarOpenRouter(gasto, 'anthropic/claude-opus-5.5', j.usage, custoOpenRouter(j.usage))
    txt = j.choices?.[0]?.message?.content ?? ''
  } else {
    const cliente = new Anthropic({ apiKey: chave })
    try {
      const m = (await cliente.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 4000,
        system: CENAS_SYS,
        messages: [{ role: 'user', content: user }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: CENAS_SCHEMA } },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      } as never)) as unknown as { stop_reason: string; model?: string; usage?: Uso; content: { type: string; text?: string }[] }
      somarAnthropic(gasto, m, custoAnthropic(m))
      if (m.stop_reason === 'refusal') throw new Falha(502, 'A IA recusou o pedido.')
      txt = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
    } catch (e) {
      if (e instanceof Falha) throw e
      if (e instanceof Anthropic.AuthenticationError) throw new Falha(502, 'A Anthropic recusou a chave configurada.')
      if (e instanceof Anthropic.APIError) throw new Falha(502, 'A Anthropic respondeu ' + (e.status ?? '') + '.')
      throw e
    }
  }
  let j: { cenas?: { uid: number; cena: string; cena_pt: string }[] }
  try {
    j = JSON.parse(txt)
  } catch {
    throw new Falha(502, 'A IA respondeu num formato inesperado.')
  }
  const validos = new Set(falas.map((f) => f.uid))
  const vistos = new Set<number>()
  const out = (j.cenas ?? [])
    .filter((x) => validos.has(x.uid) && !vistos.has(x.uid) && vistos.add(x.uid) && x.cena)
    .slice(0, n)
    .map((x) => ({ uid: x.uid, cena: String(x.cena).slice(0, 1500), cena_pt: String(x.cena_pt ?? '').slice(0, 300) }))
  if (!out.length) throw new Falha(502, 'A IA não escolheu nenhuma fala. Tente de novo.')
  return { cenas: out }
}
