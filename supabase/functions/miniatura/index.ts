// "Gerar miniatura com IA" na Exportação: uma capa para o YouTube (16:9) ou para Shorts/Reels (9:16) com o Muse Image
// 2.0 do Higgsfield (US$ 0,01 por imagem). POST JSON, conta ativa obrigatória:
//   { titulo, estilo, extra, formato: '16:9' | '9:16', imagem?: 'data:image/jpeg;base64,...', projeto, projeto_nome }
// `imagem` é um único quadro do vídeo escolhido pelo usuário (opcional): vai como referência e é apagado do Higgsfield
// assim que a miniatura volta. O vídeo nunca sobe. → a imagem gerada (bytes), com x-custo para administradores.
// A chave fica no Vault (public.chave_servidor('higgsfield')), no formato "ID:SEGREDO" do console do Higgsfield.
import { createClient } from 'npm:@supabase/supabase-js@2'

const ORIGENS = ['https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const HF = 'https://api.higgsfield.ai'
const MODELO = 'meta/muse-image-2.0'
/** Preço do Muse Image 2.0 por imagem (docs do Higgsfield, 24/12/2026). Falha e conteúdo recusado não são cobrados. */
const USD_IMAGEM = 0.01
/** Maior quadro aceito (bytes do JPEG). */
const MAX_IMAGEM = 4 * 1024 * 1024
/** Quanto esperar a imagem ficar pronta (a função tem ~150 s no total). */
const ESPERA_MS = 120_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** O jeito de cada estilo da tela (o pedido vai em inglês; o texto da capa, em português). */
const ESTILOS: Record<string, string> = {
  impacto:
    'High-energy YouTube style: bold oversized headline with thick outline or drop shadow, strong rim light on the subject, saturated colors, high contrast, slight background blur.',
  limpo: 'Clean, professional and modern: soft studio light, generous negative space, refined sans-serif headline, calm color palette.',
  dramatico: 'Cinematic and dramatic: dark moody background, strong directional light, deep shadows, intense expression, bold condensed headline.',
  vibrante: 'Vibrant and playful: bright colorful gradient background, pop-art energy, fun graphic accents, chunky rounded headline.',
  minimal: 'Minimalist: one strong subject, flat solid background color, very few elements, small elegant headline.',
}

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

/** O pedido para a IA: a capa, o texto exato, o estilo e o que o usuário acrescentou. */
function montarPedido(c: { titulo: string; estilo: string; extra: string; formato: string; comImagem: boolean }) {
  const partes = [
    c.formato === '9:16'
      ? 'Vertical 9:16 cover image for a YouTube Shorts / Instagram Reels video.'
      : 'Horizontal 16:9 YouTube video thumbnail, designed to be readable at small sizes.',
    c.comImagem
      ? 'Use the reference image as the base: keep the same person (face, identity, hair, clothes) and recognizable setting, but recompose, relight and stylize it as an eye-catching thumbnail. Do not change who the person is.'
      : 'Create an original scene that clearly represents the video topic.',
    c.titulo
      ? `Headline text on the image, in Brazilian Portuguese, spelled exactly like this (keep accents and capitalization): "${c.titulo}". Make it large, legible and the main focal point together with the subject. No other text.`
      : 'No text, letters or words on the image.',
    ESTILOS[c.estilo] || ESTILOS.impacto,
    c.extra ? 'Extra instructions from the creator: ' + c.extra : '',
    'No watermark, no logos, no borders, no UI elements.',
  ]
  return partes.filter(Boolean).join('\n')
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

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return resposta(req, 400, { erro: 'Pedido inválido.' })
  }
  const titulo = String(corpo.titulo ?? '').trim().slice(0, 120)
  const estilo = String(corpo.estilo ?? 'impacto')
  const extra = String(corpo.extra ?? '').trim().slice(0, 600)
  const formato = corpo.formato === '9:16' ? '9:16' : '16:9'
  let imagem: Uint8Array | null = null
  if (typeof corpo.imagem === 'string' && corpo.imagem) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(corpo.imagem)
    if (!m) return resposta(req, 400, { erro: 'O quadro precisa ser um JPEG.' })
    imagem = Uint8Array.from(atob(m[1]), (ch) => ch.charCodeAt(0))
    if (imagem.length > MAX_IMAGEM) return resposta(req, 413, { erro: 'Quadro grande demais.' })
  }

  const { data: chave, error: erroChave } = await servico.rpc('chave_servidor', { p_servico: 'higgsfield' })
  if (erroChave) return resposta(req, 500, { erro: 'Não deu para ler a chave do Higgsfield.' })
  if (!chave) {
    return resposta(req, 503, {
      erro: 'A chave do Higgsfield ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.',
      codigo: 'sem_chave',
    })
  }
  const hdr = { Authorization: 'Key ' + String(chave).trim(), 'Content-Type': 'application/json' }

  // a resposta de erro do Higgsfield, em português
  const erroHF = async (r: Response, onde: string) => {
    const texto = (await r.text()).slice(0, 300)
    console.error('higgsfield', onde, r.status, r.headers.get('x-correlation-id'), texto)
    const msg =
      r.status === 401
        ? 'O Higgsfield recusou a chave configurada (confira em Chaves das APIs; o formato é ID:SEGREDO).'
        : r.status === 403
          ? 'O saldo da conta do Higgsfield acabou.'
          : r.status === 429
            ? 'A fila do Higgsfield está cheia. Tente de novo em alguns segundos.'
            : r.status === 423 || r.status === 503
              ? 'O modelo de imagem do Higgsfield está indisponível agora. Tente de novo daqui a pouco.'
              : `O Higgsfield respondeu ${r.status}: ${texto}`
    return resposta(req, 502, { erro: msg })
  }

  // 1. o quadro de referência vai para o armazenamento temporário do Higgsfield (link pré-assinado)
  let urlImagem = ''
  if (imagem) {
    const r = await fetch(HF + '/files/generate-upload-url', { method: 'POST', headers: hdr, body: JSON.stringify({ content_type: 'image/jpeg' }) })
    if (!r.ok) return erroHF(r, 'upload-url')
    const up: { public_url: string; upload_url: string; upload_headers?: Record<string, string> } = await r.json()
    const put = await fetch(up.upload_url, { method: 'PUT', headers: up.upload_headers ?? { 'Content-Type': 'image/jpeg' }, body: imagem })
    if (!put.ok) return resposta(req, 502, { erro: 'Não deu para enviar o quadro ao Higgsfield (' + put.status + ').' })
    urlImagem = up.public_url
  }

  // 2. o pedido (com o quadro: edição; sem: do texto). Os dados ficam lá no máximo 1 hora.
  const pedido = montarPedido({ titulo, estilo, extra, formato, comImagem: !!urlImagem })
  const r = await fetch(HF + '/' + MODELO + (urlImagem ? '/edit' : '/text-to-image'), {
    method: 'POST',
    headers: { ...hdr, 'Idempotency-Key': crypto.randomUUID(), 'Hf-Expires-After': '3600' },
    body: JSON.stringify({ prompt: pedido, resolution: '2k', aspect_ratio: formato, ...(urlImagem ? { image_urls: [urlImagem] } : {}) }),
  })
  if (!r.ok) return erroHF(r, 'pedido')
  const fila: { request_id: string; status_url: string } = await r.json()
  const apagar = () =>
    fetch(HF + '/requests/' + fila.request_id, { method: 'DELETE', headers: hdr })
      .then((x) => x.body?.cancel())
      .catch(() => undefined)

  // 3. espera ficar pronto (2 s, crescendo até 10 s)
  const t0 = Date.now()
  let espera = 2000
  let st: { status: string; images?: { url: string }[]; error?: string } = { status: 'queued' }
  while (Date.now() - t0 < ESPERA_MS) {
    await new Promise((ok) => setTimeout(ok, espera + Math.random() * 300))
    espera = Math.min(10_000, espera * 1.5)
    const s = await fetch(fila.status_url, { headers: hdr })
    if (!s.ok) {
      if (s.status >= 500) continue
      return erroHF(s, 'status')
    }
    st = await s.json()
    if (!['queued', 'in_progress'].includes(st.status)) break
  }
  if (st.status === 'nsfw') return resposta(req, 422, { erro: 'A IA recusou gerar esta imagem (conteúdo sensível). Mude o texto ou o quadro.' })
  if (st.status === 'failed' || st.status === 'canceled') return resposta(req, 502, { erro: 'A IA não conseguiu gerar a miniatura. Tente de novo.' })
  if (st.status !== 'completed' || !st.images?.[0]?.url) {
    return resposta(req, 504, { erro: 'A miniatura demorou demais. Tente de novo daqui a pouco.' })
  }

  // 4. traz a imagem, registra o consumo e apaga o pedido (o quadro e a imagem) do Higgsfield
  const img = await fetch(st.images[0].url)
  if (!img.ok) return resposta(req, 502, { erro: 'Não deu para baixar a miniatura gerada.' })
  const bytes = new Uint8Array(await img.arrayBuffer())
  const projeto = String(corpo.projeto ?? '')
  const { error: erroConsumo } = await servico.from('consumo_ia').insert({
    usuario_id: usuario.user.id,
    projeto: UUID.test(projeto) ? projeto : null,
    projeto_nome: String(corpo.projeto_nome ?? '').slice(0, 200) || null,
    etapa: 'miniatura',
    modelo: 'muse-image-2.0',
    custo_usd: USD_IMAGEM,
    ok: true,
  })
  if (erroConsumo) console.error('consumo', erroConsumo.message)
  await apagar()

  const h: Record<string, string> = { ...cors(req), 'Content-Type': img.headers.get('content-type') ?? 'image/png' }
  if (perfil.role === 'admin') h['x-custo'] = String(USD_IMAGEM)
  return new Response(bytes, { status: 200, headers: h })
})
