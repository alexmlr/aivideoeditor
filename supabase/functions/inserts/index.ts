// Inserts (etapa Inserts do editor): busca de vídeos de apoio sem expor as chaves no navegador.
// Ações (POST JSON, conta ativa obrigatória):
//   {acao:'termo', video, bloco, fala, selecao} → a IA (Claude, effort low) transforma as palavras selecionadas num
//       termo visual em inglês para o banco de vídeos: {q, alts, cena}
//   {acao:'pixabay', q, pt} → vídeos do Pixabay (uma busca): {hits:[{id,tags,duration,tiny,small,large}]}
//   {acao:'youtube', q} → vídeos do YouTube SÓ Creative Commons, com a licença conferida vídeo a vídeo:
//       {hits:[{id,titulo,canal,canalId,thumb,dur}], semPt}
// Sem a chave do serviço: 503 com codigo 'sem_chave'. As chaves ficam no Vault (public.chave_servidor).
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { conferirSaldo, comPedidos, pedirIA } from '../_shared/saldo.ts'
import { registrarConsumo, semGasto, somarAnthropic, somarOpenRouter, type Gasto } from '../_shared/consumo.ts'
import { custoAnthropic, custoOpenRouter, type Uso } from '../_shared/custo.ts'

const ORIGENS = ['https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const BUSCA_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['termo_en', 'alternativas', 'cena_pt'],
  properties: { termo_en: { type: 'string' }, alternativas: { type: 'array', items: { type: 'string' } }, cena_pt: { type: 'string' } },
}
const BUSCA_SYS = `Você ajuda um editor de vídeos a achar um vídeo curto de apoio (B-roll de 3 a 4 segundos) num banco de vídeos gratuito (Pixabay), que busca por palavras em inglês e funciona melhor com termos visuais simples.
Recebe a fala do apresentador, as palavras que o editor selecionou e o contexto do vídeo. Pense em qual cena filmável ilustra melhor a ideia selecionada, dentro do contexto da fala.
- "termo_en": 2 a 3 substantivos em inglês, concretos e visuais (objetos, lugares, pessoas), do jeito que aparecem nas tags de um banco de vídeos. Evite verbos e palavras genéricas soltas ("running", "working", "people", "concept"), sem artigos, sem pontuação. Ex.: "factory assembly line", "warehouse shelves", "conveyor belt factory".
- "alternativas": 2 ou 3 buscas em inglês cada vez mais amplas, para usar se a primeira não trouxer resultado; a última com 1 ou 2 palavras.
- "cena_pt": uma frase curta em português descrevendo a cena procurada.`

const NOMES: Record<string, string> = { anthropic: 'Anthropic', pixabay: 'Pixabay', youtube: 'YouTube Data API' }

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
const texto = (x: unknown, max: number) => String(x ?? '').slice(0, max)

class Falha extends Error {
  constructor(public status: number, msg: string, public codigo?: string) {
    super(msg)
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
  const semSaldo = await conferirSaldo(servico, usuario.user.id, perfil.role)
  if (semSaldo) return resposta(req, 402, semSaldo)
  // custo real da IA neste pedido (US$); vai na resposta só para administradores, inclusive quando falha
  const gasto = semGasto()
  const comCusto = <T extends object>(o: T) => (perfil.role === 'admin' && gasto.usd > 0 ? { ...o, custo: gasto.usd } : o)

  let corpo: Record<string, unknown>
  try {
    corpo = (await req.json()) ?? {}
  } catch {
    return resposta(req, 400, { erro: 'Pedido inválido.' })
  }

  const chaveDe = async (s: string) => {
    const { data, error } = await servico.rpc('chave_servidor', { p_servico: s })
    if (error) throw new Falha(500, `Não deu para ler a chave do ${NOMES[s]}.`)
    if (!data) throw new Falha(503, `A chave do ${NOMES[s]} ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.`, 'sem_chave')
    return String(data)
  }

  try {
    const acao = corpo.acao
    if (acao === 'termo') {
      const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'inserts')
      if (barrado) return resposta(req, barrado.status, barrado.corpo)
      const t = await termo(await chaveDe('anthropic'), corpo, gasto)
      await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, true)
      return resposta(req, 200, comCusto(t))
    }
    if (acao === 'pixabay') return resposta(req, 200, await pixabay(await chaveDe('pixabay'), texto(corpo.q, 100), !!corpo.pt))
    if (acao === 'youtube') return resposta(req, 200, await youtube(await chaveDe('youtube'), texto(corpo.q, 120)))
    return resposta(req, 400, { erro: 'Ação desconhecida.' })
  } catch (e) {
    await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, false)
    if (e instanceof Falha) return resposta(req, e.status, comCusto({ erro: e.message, codigo: e.codigo }))
    console.error('inserts', e)
    return resposta(req, 502, comCusto({ erro: String((e as Error)?.message || e).slice(0, 300) }))
  }
}))

// ---------- termo de busca com a IA ----------
async function termo(chave: string, c: Record<string, unknown>, gasto: Gasto) {
  const sel = texto(c.selecao, 500).trim()
  if (!sel) throw new Falha(400, 'Selecione as palavras da fala.')
  const user = 'Vídeo: ' + texto(c.video, 200) + '\nBloco: ' + texto(c.bloco, 200) + '\nFala completa: ' + texto(c.fala, 4000) + '\nPalavras selecionadas pelo editor: ' + sel
  let txt: string
  if (/^sk-or-/.test(chave)) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + chave, 'X-Title': 'Assistente Edicao' },
      body: JSON.stringify({
        model: 'anthropic/claude-opus-5.5',
        max_tokens: 2000,
        usage: { include: true },
        reasoning_effort: 'low',
        messages: [{ role: 'system', content: BUSCA_SYS + '\n\nResponda só com o JSON pedido.' }, { role: 'user', content: user }],
        response_format: { type: 'json_schema', json_schema: { name: 'resposta', strict: true, schema: BUSCA_SCHEMA } },
      }),
    })
    if (!r.ok) throw new Falha(502, 'O OpenRouter respondeu ' + r.status + '.')
    const j = await r.json()
    somarOpenRouter(gasto, 'anthropic/claude-opus-5.5', j.usage, custoOpenRouter(j.usage))
    txt = j.choices?.[0]?.message?.content ?? ''
  } else {
    const cliente = new Anthropic({ apiKey: chave })
    try {
      const m = await cliente.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 2000,
        system: BUSCA_SYS,
        messages: [{ role: 'user', content: user }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: BUSCA_SCHEMA } },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      } as never) as unknown as { stop_reason: string; model?: string; usage?: Uso; content: { type: string; text?: string }[] }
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
  const r = JSON.parse(txt) as { termo_en?: string; alternativas?: string[]; cena_pt?: string }
  const out = {
    q: String(r.termo_en || '').trim(),
    alts: (r.alternativas || []).map((s) => String(s).trim()).filter(Boolean).slice(0, 3),
    cena: String(r.cena_pt || '').trim(),
  }
  if (!out.q) throw new Falha(502, 'a IA não devolveu o termo')
  return out
}

// ---------- Pixabay ----------
interface HitPixabay {
  id: number
  tags: string
  duration: number
  videos: Record<string, { url: string; width: number; height: number }>
}
async function pixabay(chave: string, q: string, pt: boolean) {
  if (!q.trim()) throw new Falha(400, 'Busca vazia.')
  const u = 'https://pixabay.com/api/videos/?key=' + encodeURIComponent(chave) + '&q=' + encodeURIComponent(q) + '&per_page=20&safesearch=true' + (pt ? '&lang=pt' : '')
  const r = await fetch(u)
  if (!r.ok) throw new Falha(502, 'O Pixabay respondeu ' + r.status + '.')
  const j = (await r.json()) as { hits?: HitPixabay[] }
  // só o que a tela usa (a URL dos vídeos é pública, no CDN do Pixabay)
  return {
    hits: (j.hits || []).map((h) => ({
      id: h.id,
      tags: h.tags,
      duration: h.duration,
      tiny: h.videos?.tiny?.url || '',
      small: h.videos?.small?.url || h.videos?.tiny?.url || '',
      large: h.videos?.large?.url || h.videos?.medium?.url || '',
    })),
  }
}

// ---------- YouTube (só Creative Commons) ----------
const YT_API = 'https://www.googleapis.com/youtube/v3/'
function durSeg(iso: string) {
  const m = String(iso || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 0
  return (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0)
}
const decodifica = (s: string) =>
  String(s || '').replace(/&(amp|lt|gt|quot|#39|#x27);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'" })[e as string] as string)

async function youtube(chave: string, q: string) {
  if (!q.trim()) throw new Falha(400, 'Busca vazia.')
  const k = encodeURIComponent(chave)
  // primeiro em português; se não achar nada, sem a preferência de idioma
  for (const lang of ['&relevanceLanguage=pt', '']) {
    const r = await fetch(YT_API + 'search?part=snippet&type=video&videoLicense=creativeCommon&videoEmbeddable=true&safeSearch=strict&maxResults=15&q=' + encodeURIComponent(q) + lang + '&key=' + k)
    const j = await r.json()
    if (!r.ok) throw new Falha(502, j?.error?.message || 'O YouTube respondeu ' + r.status + '.')
    const ids: string[] = (j.items || []).map((x: { id?: { videoId?: string } }) => x.id?.videoId).filter(Boolean)
    if (!ids.length) continue
    // confere licença, duração e se pode incorporar
    const r2 = await fetch(YT_API + 'videos?part=snippet,contentDetails,status&id=' + ids.join(',') + '&key=' + k)
    const j2 = await r2.json()
    if (!r2.ok) throw new Falha(502, j2?.error?.message || 'O YouTube respondeu ' + r2.status + '.')
    // deno-lint-ignore no-explicit-any
    const por = new Map<string, any>((j2.items || []).map((x: { id: string }) => [x.id, x]))
    const hits = ids
      .map((id) => por.get(id))
      .filter((x) => x && x.status?.license === 'creativeCommon' && x.status?.embeddable !== false && durSeg(x.contentDetails?.duration) >= 3)
      .map((x) => ({
        id: x.id,
        titulo: decodifica(x.snippet.title),
        canal: decodifica(x.snippet.channelTitle),
        canalId: x.snippet.channelId,
        thumb: (x.snippet.thumbnails.medium || x.snippet.thumbnails.default).url,
        dur: durSeg(x.contentDetails.duration),
      }))
    if (hits.length) return { hits, semPt: !lang }
  }
  return { hits: [], semPt: false }
}
