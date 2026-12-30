// Inserir mídias com IA (etapa Inserção de Mídias do editor): o usuário escolhe imagens e vídeos de Minhas mídias e a
// IA (Claude Opus 5.5, vendo cada imagem) escolhe o melhor momento do roteiro já cortado para cada uma.
// POST JSON, conta ativa obrigatória:
//   {falas:[{n, ini, fim, texto}], midias:[{id, nome, tipo:'imagem'|'video', dur, img}], ocupados:[[a,b]], duracao, planejado?}
//     planejado = o roteiro que o usuário planejou (opcional), uma linha por linha da tabela: "mídia | texto"
//     ini/fim/duracao em segundos do vídeo editado; img = JPEG em base64 (a imagem, ou um quadro do vídeo)
//   → {colocacoes:[{id, ini, motivo}]}: um momento (segundos) para cada mídia
// O vídeo nunca sobe: só o texto das falas e as imagens escolhidas. A chave fica no Vault (public.chave_servidor).
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'
import { registrarConsumo, semGasto, somarAnthropic, somarOpenRouter, type Gasto } from '../_shared/consumo.ts'
import { custoAnthropic, custoOpenRouter, type Uso } from '../_shared/custo.ts'

const ORIGENS = ['https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

/** Limites do pedido (o navegador já manda dentro deles). */
const MAX_MIDIAS = 20
const MAX_FALAS = 800
const MAX_TEXTO = 80000
const MAX_PLANEJADO = 40000
const MAX_IMG = 600_000 // caracteres de base64 por imagem (~450 KB)

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['colocacoes'],
  properties: {
    colocacoes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['midia', 'fala', 'inicio', 'motivo'],
        properties: {
          midia: { type: 'string' },
          fala: { type: 'integer' },
          inicio: { type: 'number' },
          motivo: { type: 'string' },
        },
      },
    },
  },
}

const SYS = `Você é um editor de vídeo. O vídeo é de uma pessoa falando para a câmera, e o editor quer cobrir alguns momentos com imagens e vídeos de apoio (inserts) que ele mesmo escolheu.
Você recebe o roteiro do vídeo já cortado, fala por fala, com o tempo de cada fala em segundos no vídeo final, e as mídias escolhidas (cada uma com a imagem, ou um quadro dela se for vídeo, e quanto tempo fica na tela).
Para CADA mídia, escolha o momento em que ela entra: o trecho em que a fala tem mais relação com o que a mídia mostra (o assunto, um objeto, um lugar, uma ação ou uma ideia que a imagem ilustra). Leia o contexto das falas vizinhas para entender do que se trata.
Regras:
- Use todas as mídias, cada uma uma única vez.
- "midia": o id da mídia, exatamente como veio.
- "fala": o número da fala onde ela entra.
- "inicio": o segundo (do vídeo final) em que ela entra: dentro da fala escolhida, de preferência logo quando a palavra ou a ideia ligada à imagem começa a ser dita, e de modo que a mídia caiba até o fim do vídeo.
- Duas mídias não podem ficar na tela ao mesmo tempo: entre o início de uma e o da seguinte, deixe pelo menos a duração da primeira.
- Evite os trechos que já têm mídia (lista "Já com mídia"), se houver outro bom momento.
- Se uma mídia não tiver relação clara com nenhuma fala, ponha no momento que menos destoa e diga isso no motivo.
- "motivo": uma frase curta em português explicando a escolha.
Roteiro planejado (quando vier): é o roteiro que o editor escreveu antes de gravar, em geral uma tabela com a mídia à esquerda e o texto à direita ("mídia | texto"). A coluna da mídia traz o nome de um arquivo ou uma descrição da imagem. Ele tem prioridade:
- Ligue cada mídia escolhida à linha do roteiro planejado que fala dela: pelo nome do arquivo (o arquivo pode ter mudado de extensão ao ser convertido, ex.: "arte.psd" virou "arte-psd.png") ou, se for uma descrição, pelo que a imagem mostra.
- Ache na fala gravada o trecho que corresponde ao texto daquela linha (a pessoa pode ter falado um pouco diferente do roteiro) e ponha a mídia ali.
- Linhas sem mídia ("—") são trechos que o editor quer no rosto: evite pôr mídias neles.
- A mídia que não aparece no roteiro planejado segue a regra geral (o trecho mais ligado ao que ela mostra).
- No motivo, diga quando a escolha veio do roteiro planejado.`

const NOMES: Record<string, string> = { anthropic: 'Anthropic' }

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
const num = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : NaN)
const seg = (x: number) => x.toFixed(1)

class Falha extends Error {
  constructor(public status: number, msg: string, public codigo?: string) {
    super(msg)
  }
}

interface Fala {
  n: number
  ini: number
  fim: number
  texto: string
}
interface Midia {
  id: string
  nome: string
  tipo: 'imagem' | 'video'
  dur: number
  img: string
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
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'inserir-ia')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)
  // custo real da IA neste pedido (US$); vai na resposta só para administradores, inclusive quando falha
  const gasto = semGasto()
  const comCusto = <T extends object>(o: T) => (perfil.role === 'admin' && gasto.usd > 0 ? { ...o, custo: gasto.usd } : o)

  let corpo: Record<string, unknown>
  try {
    corpo = (await req.json()) ?? {}
  } catch {
    return resposta(req, 400, { erro: 'Pedido inválido.' })
  }

  try {
    const { falas, midias, ocupados, duracao, planejado } = lerPedido(corpo)
    const { data: chave, error } = await servico.rpc('chave_servidor', { p_servico: 'anthropic' })
    if (error) throw new Falha(500, `Não deu para ler a chave da ${NOMES.anthropic}.`)
    if (!chave) throw new Falha(503, `A chave da ${NOMES.anthropic} ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.`, 'sem_chave')
    const r = await escolher(String(chave), falas, midias, ocupados, duracao, planejado, gasto)
    await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, true)
    return resposta(req, 200, comCusto(r))
  } catch (e) {
    await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, false)
    if (e instanceof Falha) return resposta(req, e.status, comCusto({ erro: e.message, codigo: e.codigo }))
    console.error('inserir-ia', e)
    return resposta(req, 502, comCusto({ erro: String((e as Error)?.message || e).slice(0, 300) }))
  }
}))

function lerPedido(c: Record<string, unknown>) {
  const duracao = num(c.duracao)
  if (!(duracao > 0)) throw new Falha(400, 'Pedido sem a duração do vídeo.')
  let total = 0
  const falas: Fala[] = (Array.isArray(c.falas) ? c.falas : [])
    .slice(0, MAX_FALAS)
    .map((f: Record<string, unknown>) => ({ n: Math.round(num(f?.n)), ini: num(f?.ini), fim: num(f?.fim), texto: texto(f?.texto, 4000).trim() }))
    .filter((f) => f.n > 0 && f.ini >= 0 && f.fim > f.ini && f.texto && (total += f.texto.length) <= MAX_TEXTO)
  if (!falas.length) throw new Falha(400, 'O roteiro está vazio.')
  const ids = new Set<string>()
  const midias: Midia[] = (Array.isArray(c.midias) ? c.midias : [])
    .map((m: Record<string, unknown>) => ({
      id: texto(m?.id, 80),
      nome: texto(m?.nome, 120),
      tipo: m?.tipo === 'video' ? ('video' as const) : ('imagem' as const),
      dur: Math.max(0.5, Math.min(60, num(m?.dur) || 4)),
      img: texto(m?.img, MAX_IMG + 1),
    }))
    .filter((m) => m.id && !ids.has(m.id) && ids.add(m.id) && /^[A-Za-z0-9+/=]+$/.test(m.img) && m.img.length <= MAX_IMG)
  if (!midias.length) throw new Falha(400, 'Escolha pelo menos uma mídia.')
  if (midias.length > MAX_MIDIAS) throw new Falha(400, `Escolha no máximo ${MAX_MIDIAS} mídias por vez.`)
  const ocupados = (Array.isArray(c.ocupados) ? c.ocupados : [])
    .slice(0, 200)
    .map((o: unknown) => (Array.isArray(o) ? [num(o[0]), num(o[1])] : [NaN, NaN]))
    .filter(([a, b]) => a >= 0 && b > a) as [number, number][]
  const planejado = texto(c.planejado, MAX_PLANEJADO).trim()
  return { falas, midias, ocupados, duracao, planejado }
}

/** O pedido para a IA: o roteiro (texto) e depois cada mídia (rótulo + imagem). */
function montar(falas: Fala[], midias: Midia[], ocupados: [number, number][], duracao: number, planejado: string) {
  const roteiro =
    'Duração do vídeo final: ' + seg(duracao) + ' s\n\nRoteiro (fala · início–fim em segundos · texto):\n' +
    falas.map((f) => '[' + f.n + '] ' + seg(f.ini) + '–' + seg(f.fim) + ': ' + f.texto).join('\n') +
    '\n\nJá com mídia: ' + (ocupados.length ? ocupados.map(([a, b]) => seg(a) + '–' + seg(b)).join(', ') : 'nenhum trecho') +
    (planejado ? '\n\nRoteiro planejado pelo editor (mídia | texto):\n' + planejado : '') +
    '\n\nMídias escolhidas (' + midias.length + '):'
  const partes: ({ tipo: 'texto'; t: string } | { tipo: 'img'; b64: string })[] = [{ tipo: 'texto', t: roteiro }]
  for (const m of midias) {
    partes.push({ tipo: 'texto', t: 'Mídia id "' + m.id + '" · ' + (m.tipo === 'video' ? 'vídeo (quadro abaixo)' : 'imagem') + ' · fica ' + seg(m.dur) + ' s na tela · arquivo: ' + m.nome })
    partes.push({ tipo: 'img', b64: m.img })
  }
  return partes
}

async function escolher(chave: string, falas: Fala[], midias: Midia[], ocupados: [number, number][], duracao: number, planejado: string, gasto: Gasto) {
  const partes = montar(falas, midias, ocupados, duracao, planejado)
  let txt: string
  if (/^sk-or-/.test(chave)) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + chave, 'X-Title': 'Assistente Edicao' },
      body: JSON.stringify({
        model: 'anthropic/claude-opus-5.5',
        max_tokens: 16000,
        usage: { include: true },
        reasoning_effort: 'medium',
        messages: [
          { role: 'system', content: SYS + '\n\nResponda só com o JSON pedido.' },
          {
            role: 'user',
            content: partes.map((p) => (p.tipo === 'texto' ? { type: 'text', text: p.t } : { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + p.b64 } })),
          },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'resposta', strict: true, schema: SCHEMA } },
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
        max_tokens: 16000,
        system: SYS,
        messages: [
          {
            role: 'user',
            content: partes.map((p) => (p.tipo === 'texto' ? { type: 'text', text: p.t } : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.b64 } })),
          },
        ],
        output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      } as never) as unknown as { stop_reason: string; model?: string; usage?: Uso; content: { type: string; text?: string }[] }
      somarAnthropic(gasto, m, custoAnthropic(m))
      if (m.stop_reason === 'refusal') throw new Falha(502, 'A IA recusou o pedido.')
      if (m.stop_reason === 'max_tokens') throw new Falha(502, 'A resposta da IA ficou longa demais. Tente com menos mídias.')
      txt = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
    } catch (e) {
      if (e instanceof Falha) throw e
      if (e instanceof Anthropic.AuthenticationError) throw new Falha(502, 'A Anthropic recusou a chave configurada.')
      if (e instanceof Anthropic.APIError) throw new Falha(502, 'A Anthropic respondeu ' + (e.status ?? '') + '.')
      throw e
    }
  }
  let r: { colocacoes?: { midia?: string; fala?: number; inicio?: number; motivo?: string }[] }
  try {
    r = JSON.parse(txt)
  } catch {
    throw new Falha(502, 'A IA não devolveu uma resposta válida.')
  }
  // só mídias que vieram no pedido, uma vez cada, com o início dentro do vídeo (cabendo a duração dela)
  const porId = new Map(midias.map((m) => [m.id, m]))
  const usadas = new Set<string>()
  const colocacoes: { id: string; ini: number; motivo: string }[] = []
  for (const c of r.colocacoes || []) {
    const m = porId.get(String(c.midia ?? ''))
    const ini = num(c.inicio)
    if (!m || usadas.has(m.id) || !(ini >= 0)) continue
    usadas.add(m.id)
    colocacoes.push({ id: m.id, ini: Math.max(0, Math.min(ini, duracao - Math.min(m.dur, duracao))), motivo: texto(c.motivo, 300) })
  }
  if (!colocacoes.length) throw new Falha(502, 'A IA não escolheu nenhum momento.')
  return { colocacoes }
}
