// Imagens com o Nano Banana 3, direto no Google (Gemini API), com a chave do sistema: a miniatura da Finalização e as
// imagens de "Gerar mídias com IA". A imagem vem na mesma resposta, em 2K. Os outros motores são da função "higgsfield",
// que escreve os mesmos pedidos (mudou o texto de um, mude o do outro).
//   POST JSON, conta ativa obrigatória: {tarefa: 'miniatura' | 'imagem', formato: '16:9' | '9:16', projeto, projeto_nome, ...}
//     miniatura: {titulo, estilo, extra, imagem?: 'data:image/jpeg;base64,...'} (o quadro que o usuário escolheu, opcional)
//     imagem: {cena, estilo}
//   → os bytes da imagem (x-custo para administradores), com o consumo já registrado
//   erro → {erro, codigo?, cobrado?}
//     codigo: 'sem_chave', 'recusou' (filtro de segurança) ou 'falhou' (vale tentar de novo)
//     cobrado: o Google cobrou algo mesmo sem entregar a imagem (os outros casos não são cobrados: ver COBRADOS)
// O vídeo bruto nunca sobe. A chave fica no Vault (public.chave_servidor).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const MODELO = 'gemini-nano-banana-3'
const NOME = 'Nano Banana 3'
/** US$ por token (tabela do Google em 26/12/2026). Uma imagem em 2K são 1.680 tokens de imagem: US$ 0,0504. */
const USD = { entrada: 1.5e-6, texto: 7.5e-6, imagem: 30e-6 }
/** Sem imagem na resposta, só estes finais são cobrados (aistudio.google.com/docs/billing); no SAFETY, só a entrada. */
const COBRADOS = ['STOP', 'MAX_TOKENS', 'CONTINUATION', 'SAFETY']
const MAX_IMAGEM = 4 * 1024 * 1024
/** A função responde em até 150 s; daqui para trás é o tempo do Google. */
const LIMITE_MS = 135_000
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Formato = '16:9' | '9:16'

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
/** O estilo das mídias geradas. */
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

const pedidoMidia = (c: { cena: string; estilo: string; formato: Formato }) =>
  [
    `B-roll image (${c.formato === '9:16' ? 'vertical 9:16' : 'horizontal 16:9'}) to illustrate a moment of an edited video.`,
    'Scene: ' + c.cena,
    ESTILOS_MIDIA[c.estilo] || ESTILOS_MIDIA.realista,
    'No text, captions, letters, watermark or logos.',
  ].join('\n')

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
  constructor(
    public status: number,
    msg: string,
    public codigo?: string,
    public cobrado?: boolean,
  ) {
    super(msg)
  }
}
const texto = (x: unknown, max: number) => String(x ?? '').trim().slice(0, max)
const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms))

// ---------- o Google ----------

interface Uso {
  promptTokenCount?: number
  candidatesTokenCount?: number
  thoughtsTokenCount?: number
  candidatesTokensDetails?: { modality?: string; tokenCount?: number }[]
}
interface Saida {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean; inlineData?: { mimeType?: string; data?: string } }[] } }[]
  promptFeedback?: { blockReason?: string }
  usageMetadata?: Uso
}

/** O custo pelo uso que o Google devolve: entrada, raciocínio (cobrado como texto) e a imagem. */
function gasto(u: Uso = {}) {
  const entrada = u.promptTokenCount ?? 0
  const saida = u.candidatesTokenCount ?? 0
  const det = u.candidatesTokensDetails
  const imagem = det ? det.reduce((a, d) => a + (d.modality === 'IMAGE' ? (d.tokenCount ?? 0) : 0), 0) : saida
  const escrito = Math.max(0, saida - imagem) + (u.thoughtsTokenCount ?? 0)
  return { entrada, saida: imagem + escrito, usdEntrada: entrada * USD.entrada, usd: entrada * USD.entrada + escrito * USD.texto + imagem * USD.imagem }
}

/** A chave é de um projeto sem faturamento: o modelo não tem uso grátis, e o limite dela é zero. */
const semFaturamento = (status: number, t: string) => status === 402 || /free_tier|limit: 0\b/i.test(t) || (status !== 429 && /billing/i.test(t))

/** O erro do Google em palavras. Pedidos que voltam com erro não são cobrados. */
function explicar(status: number, t: string): Falha {
  console.error('google', status, t.slice(0, 800))
  let msg = ''
  try {
    msg = String(JSON.parse(t).error?.message ?? '').split('\n')[0].slice(0, 180).replace(/\.$/, '')
  } catch {
    /* veio sem o JSON de erro */
  }
  if (status === 401 || /API[_ ]key[_ ](invalid|not valid|expired)/i.test(t)) return new Falha(502, 'O Google recusou a chave configurada (confira em Chaves das APIs).')
  if (semFaturamento(status, t)) return new Falha(502, `O ${NOME} não tem uso grátis: ligue o faturamento do projeto desta chave no Google AI Studio.`)
  if (status === 403) return new Falha(502, 'A chave do Google não tem permissão para gerar imagens' + (msg ? ' (' + msg + ')' : '') + '.')
  if (status === 404) return new Falha(502, `O ${NOME} não está disponível para esta chave do Google.`)
  if (status === 429) return new Falha(503, 'A chave do Google chegou ao limite de uso. Tente de novo em alguns minutos.')
  if (status < 500) return new Falha(502, 'O Google não aceitou o pedido' + (msg ? ' (' + msg + ')' : '') + '.')
  return new Falha(502, `O ${NOME} está fora do ar ou ocupado agora.`, 'falhou')
}

/** Pede a imagem. Ocupado (503) ou no limite por minuto (429), espera o que o Google manda e tenta de novo (não é cobrado). */
async function pedir(chave: string, corpo: unknown): Promise<Saida> {
  const fim = Date.now() + LIMITE_MS
  for (let i = 0; ; i++) {
    let r: Response
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODELO}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': chave, 'Content-Type': 'application/json' },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(Math.max(1000, fim - Date.now())),
      })
      if (r.ok) return await r.json()
    } catch (e) {
      if ((e as Error)?.name === 'TimeoutError') throw new Falha(504, `O ${NOME} demorou demais para responder. Tente de novo daqui a pouco.`)
      throw e
    }
    const t = await r.text()
    const espera = Number(/"retryDelay":\s*"(\d+)/.exec(t)?.[1] ?? 3 * (i + 1)) * 1000 + 500
    const passa = r.status === 503 || (r.status === 429 && !semFaturamento(r.status, t))
    // sobra pelo menos 1 minuto para a imagem depois da espera
    if (i > 1 || !passa || Date.now() + espera + 60_000 > fim) throw explicar(r.status, t)
    await dormir(espera)
  }
}

function deBase64(s: string): Uint8Array {
  const b = atob(s)
  const u = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i)
  return u
}

Deno.serve(comPedidos(async (req) => {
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
  // sem créditos, a IA não é chamada (o desconto é feito pelo banco ao gravar o uso: _shared/saldo.ts)
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'gerar-imagem')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)

  try {
    const d = await req.json().catch(() => ({}))
    const mini = d.tarefa === 'miniatura'
    if (!mini && d.tarefa !== 'imagem') throw new Falha(400, 'Tarefa desconhecida.')
    const formato: Formato = d.formato === '9:16' ? '9:16' : '16:9'

    let quadro = ''
    if (mini && d.imagem) {
      quadro = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(d.imagem))?.[1] ?? ''
      if (!quadro) throw new Falha(400, 'O quadro precisa ser um JPEG.')
      if (quadro.length * 0.75 > MAX_IMAGEM) throw new Falha(413, 'Quadro grande demais.')
    }
    const cena = texto(d.cena, 1500)
    if (!mini && !cena) throw new Falha(400, 'Descreva a cena.')
    const pedido = mini
      ? pedidoMiniatura({ titulo: texto(d.titulo, 120), estilo: String(d.estilo ?? 'impacto'), extra: texto(d.extra, 600), formato, comImagem: !!quadro })
      : pedidoMidia({ cena, estilo: String(d.estilo ?? 'realista'), formato })

    const { data: chave, error } = await servico.rpc('chave_servidor', { p_servico: 'google' })
    if (error) throw new Falha(500, 'Não deu para ler a chave do Google.')
    if (!chave) throw new Falha(503, 'A chave do Google ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')

    const s = await pedir(String(chave).trim(), {
      contents: [{ role: 'user', parts: [...(quadro ? [{ inlineData: { mimeType: 'image/jpeg', data: quadro } }] : []), { text: pedido }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: formato, imageSize: '2K' } },
    })
    const c = s.candidates?.[0]
    // a última imagem é a final (as do raciocínio vêm marcadas como "thought")
    const img = c?.content?.parts?.filter((p) => p.inlineData?.data && !p.thought).at(-1)?.inlineData
    const g = gasto(s.usageMetadata)

    // consumo (falha aqui só vai para o log); ok = false não desconta créditos do usuário
    const registrar = async (usd: number, ok: boolean) => {
      const { error: erroConsumo } = await servico.from('consumo_ia').insert({
        usuario_id: usuario.user.id,
        projeto: UUID.test(String(d.projeto ?? '')) ? d.projeto : null,
        projeto_nome: texto(d.projeto_nome, 200) || null,
        etapa: mini ? 'miniatura' : 'insert',
        modelo: MODELO,
        tokens_entrada: g.entrada,
        tokens_saida: g.saida,
        custo_usd: usd,
        ok,
      })
      if (erroConsumo) console.error('consumo', erroConsumo.message)
    }

    if (!img?.data) {
      const barrado = s.promptFeedback?.blockReason
      const fim = c?.finishReason ?? ''
      const cobrado = !barrado && COBRADOS.includes(fim)
      console.error('google', 'sem imagem', barrado ?? fim, 'pedido:', pedido.slice(0, 600))
      if (cobrado) await registrar(fim === 'SAFETY' ? g.usdEntrada : g.usd, false)
      if (/RECITATION/.test(fim)) throw new Falha(422, `O ${NOME} barrou a imagem por ficar parecida demais com uma obra protegida.`, 'recusou')
      if (barrado || /SAFETY|PROHIBITED|BLOCKLIST|SPII/.test(fim))
        throw new Falha(
          422,
          `O filtro de segurança do ${NOME} barrou ${barrado ? 'o pedido' : 'a imagem'} (conteúdo sensível).` + (cobrado ? ' O Google cobra só o texto do pedido, menos de 1 centavo.' : ''),
          'recusou',
          cobrado,
        )
      throw new Falha(502, `O ${NOME} não devolveu a imagem.`, 'falhou', cobrado)
    }

    await registrar(g.usd, true)
    const h: Record<string, string> = { ...cors(req), 'Content-Type': img.mimeType || 'image/png' }
    if (perfil.role === 'admin') h['x-custo'] = String(g.usd)
    return new Response(deBase64(img.data), { status: 200, headers: h })
  } catch (e) {
    if (e instanceof Falha) return resposta(req, e.status, { erro: e.message, codigo: e.codigo, cobrado: e.cobrado })
    console.error('gerar-imagem', e)
    return resposta(req, 502, { erro: 'Não deu para gerar a imagem agora. Tente de novo em instantes.' })
  }
}))
