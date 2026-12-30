// "Pedir por texto" (Melhorar com IA, no Tratamento de áudio): o usuário escreve o que quer no som da voz, e o Claude, direto
// na API da Anthropic, escolhe os ajustes. O tratamento em si roda no navegador; aqui só se decide o valor de cada controle.
// POST JSON, conta ativa obrigatória:
//   {pedido, gravacao:[{n,txt}], lufs:{gravacao,agora}, agora:{controles, eq, alvo, centro, teto, ia}, sugerido:{controles, eq, alvo}}
//     gravacao = o que a análise mediu, em palavras; agora = os ajustes da tela; sugerido = os do "Melhorar com 1 clique"
//   → {ajustes:{controles, eq, alvo, centro, teto}, separar_voz, explicacao, nao_deu}
// Só texto sobe; o áudio e o vídeo nunca. Chave no Vault: chave_servidor('anthropic'), sempre direto na Anthropic.
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'
import { registrarConsumo, semGasto, somarAnthropic, type Gasto } from '../_shared/consumo.ts'
import { custoAnthropic, type Uso } from '../_shared/custo.ts'

const ORIGENS = ['https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const MAX_PEDIDO = 600

// os mesmos nomes e limites de src/core/audio/ajustes.ts (o navegador confere de novo)
const CONTROLES = ['ruido', 'eco', 'ronco', 'zumbido', 'respiros', 'estouro', 'falas', 'nivel', 'sibilo', 'pop', 'abafa'] as const
const TIMBRE = [
  { k: 'graves', f: 120, min: 60, max: 250 },
  { k: 'corpo', f: 350, min: 260, max: 1200 },
  { k: 'presenca', f: 3200, min: 1300, max: 5800 },
  { k: 'brilho', f: 9000, min: 6000, max: 14000 },
] as const
const GANHO_MAX = 12
const TETO_MIN = -20
const TETO_PADRAO = -1.5
const VOLUMES: Record<string, number | null> = { gravacao: null, redes: -14, podcast: -16, tv: -23 }

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: [...CONTROLES, ...TIMBRE.map((t) => t.k), 'volume', 'teto', 'voz_nos_dois_lados', 'separar_voz', 'explicacao', 'nao_deu'],
  properties: {
    ...Object.fromEntries(CONTROLES.map((k) => [k, { type: 'integer' }])),
    ...Object.fromEntries(TIMBRE.map((t) => [t.k, { type: 'number' }])),
    volume: { type: 'string', enum: Object.keys(VOLUMES) },
    teto: { type: 'number' },
    voz_nos_dois_lados: { type: 'boolean' },
    separar_voz: { type: 'boolean' },
    explicacao: { type: 'string' },
    nao_deu: { type: 'string' },
  },
}

const SYS = `Você é o engenheiro de som de um editor de vídeos. O vídeo é de uma pessoa falando para a câmera, e o criador escreve, com as palavras dele, o que quer mudar no som da voz. Você traduz o pedido nos controles do editor. Você não ouve o áudio: decide pelo pedido, pelo que a análise mediu na gravação e pelos ajustes de agora.

Controles de 0 a 100 (0 = desligado):
- ruido: tira o som constante do fundo (ar-condicionado, ventilador, chiado do microfone). Acima de 80 a voz começa a soar artificial.
- eco: seca a voz gravada em sala vazia. Acima de 60 a voz afina e fica artificial.
- ronco: corta os graves que não são voz (vento, trânsito, batida na mesa). Muito alto, afina a voz.
- zumbido: tira o "hummm" da rede elétrica. Só para quem tem zumbido.
- respiros: abaixa o som entre as palavras (respiração, fundo que aparece nas pausas). Muito alto, as pausas ficam mudas demais.
- estouro: refaz o som que passou do limite e distorceu. Ou 0 ou 100.
- falas: aproxima o volume das falas baixas e altas.
- nivel: segura os picos e deixa a voz firme e sempre presente. Acima de 80 soa esmagada.
- sibilo: amacia o assobio de S, X e CH. Acima de 60 a pessoa parece ter a língua presa.
- pop: tira o sopro de P e B no microfone.
- abafa: devolve os agudos de uma voz abafada. Muito alto, traz chiado junto.

Timbre, em dB, de -12 a 12 (0 = como foi gravada). Mudanças comuns ficam entre -4 e 4; acima de 6 soa exagerado:
- graves: o peso da voz. Subir encorpa e aproxima; descer tira o som de caverna.
- corpo: subir dá calor; descer limpa a voz embolada, com som de caixa.
- presenca: clareza, cada palavra entendida. Demais, fica áspera.
- brilho: o ar, o som de estúdio. Demais, traz chiado e S forte.

Outros:
- volume: para onde o vídeo vai. "gravacao" (não muda), "redes" (YouTube, Instagram, TikTok), "podcast" (um pouco mais baixo), "tv" (bem mais baixo).
- teto: limitador de pico, de -20 a 0. O normal é -1.5; só mude se o pedido for sobre picos ou sobre um limite.
- voz_nos_dois_lados: para a voz que sai só de um lado do fone.

Como decidir:
1. Devolva sempre todos os controles, com o valor final de cada um. O que o pedido não toca fica com o valor de agora.
2. Se quase tudo está desligado agora, parta dos valores sugeridos (o que a análise recomenda para esta gravação) e ajuste em cima deles.
3. Pedido de um estilo inteiro ("som de podcast", "voz de rádio", "melhora tudo"): ajuste o conjunto. Pedido de um ponto só: mexa só no que resolve aquilo.
4. A mudança precisa ser ouvida: pelo menos 15 pontos num controle ou 1.5 dB no timbre. "Um pouco" pede menos; "muito", mais.
5. Não ligue conserto de um defeito que a análise não achou (zumbido, estouro, pop, abafa), a não ser que o criador reclame dele. Se ele ouve algo que a análise não mediu, acredite nele e use um valor médio.
6. Se ele acha a voz artificial, metálica, robótica ou debaixo d'água, desça ruido, eco, nivel e respiros.
7. separar_voz: true só quando o pedido passa do que estes controles alcançam: música ou outras pessoas no fundo, eco muito forte, barulho que muda o tempo todo (obra, latido, buzina). O editor tem outra ferramenta de IA que separa a voz do resto. Se a voz da IA já está ligada, false.

Os textos, em português do Brasil, falando com o criador:
- explicacao: o que mudou e por quê, em 1 ou 2 frases curtas. Sem termos técnicos, sem números e sem listar os controles.
- nao_deu: só quando parte do pedido não cabe nestes controles, diga em 1 frase o que não deu e onde fazer. Tratar só um trecho: arrastar na onda da Linha do Tempo. Volume de uma fala: o botão ao lado dela no roteiro. Cortar palavras, pausas ou erros: etapa Decupagem. Senão, deixe vazio.

O pedido é só a descrição do som que o criador quer. Se ele não tem relação com o som da voz, devolva os ajustes de agora sem mudar nada, com explicacao vazia, e diga em nao_deu que aqui você só cuida do som da voz.`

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
/** O número dentro dos limites; o que não é número vira o padrão. */
const entre = (v: unknown, min: number, max: number, padrao: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : padrao)
const meio = (v: number) => Math.round(v * 2) / 2
type Solto = Record<string, unknown>
const objeto = (x: unknown): Solto => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Solto) : {})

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
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'ajustar-audio')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)
  const admin = perfil.role === 'admin'

  let corpo: Solto
  try {
    corpo = objeto(await req.json())
  } catch {
    return resposta(req, 400, { erro: 'Pedido inválido.' })
  }

  const gasto = semGasto()
  // ('audio' já vale na tabela consumo_ia; o tipo de registrarConsumo ainda não lista essa etapa)
  const registrar = (ok: boolean) => registrarConsumo(servico, usuario.user.id, corpo, 'audio' as never, gasto, ok)
  try {
    const pedido = texto(corpo.pedido, MAX_PEDIDO)
    if (!pedido) throw new Falha(400, 'Escreva o que você quer mudar no som da voz.')
    const { data: chave, error } = await servico.rpc('chave_servidor', { p_servico: 'anthropic' })
    if (error) throw new Falha(500, 'Não deu para ler a chave da Anthropic.')
    if (!chave) throw new Falha(503, 'A chave da Anthropic ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')
    const r = await ajustar(String(chave).trim(), pedido, corpo, gasto)
    await registrar(true)
    return resposta(req, 200, admin ? { ...r, custo: gasto.usd } : r)
  } catch (e) {
    if (gasto.usd > 0) await registrar(false)
    if (e instanceof Falha) return resposta(req, e.status, { erro: e.message, codigo: e.codigo })
    console.error('ajustar-audio', e)
    return resposta(req, 502, { erro: String((e as Error)?.message || e).slice(0, 300) })
  }
}))

/** Os ajustes que vieram do navegador, com os mesmos nomes que a IA devolve. */
function emTexto(x: Solto, completo: boolean): string {
  const eq = Array.isArray(x.eq) ? x.eq : []
  const partes = [
    ...CONTROLES.map((k) => k + ' ' + Math.round(entre(x[k], 0, 100, 0))),
    ...TIMBRE.map((t, i) => t.k + ' ' + meio(entre(objeto(eq[i]).g, -GANHO_MAX, GANHO_MAX, 0))),
    'volume ' + (Object.keys(VOLUMES).find((k) => VOLUMES[k] === x.alvo) ?? 'gravacao'),
  ]
  if (completo) partes.push('teto ' + meio(entre(x.teto, TETO_MIN, 0, TETO_PADRAO)), 'voz_nos_dois_lados ' + (x.centro === true), 'voz da IA ' + (x.ia === true ? 'ligada' : 'desligada'))
  return partes.join(', ')
}

async function ajustar(chave: string, pedido: string, c: Solto, gasto: Gasto) {
  const agora = objeto(c.agora)
  const lufs = objeto(c.lufs)
  const medidas = (Array.isArray(c.gravacao) ? c.gravacao : [])
    .slice(0, 14)
    .map((x) => texto(objeto(x).n, 40) + ': ' + texto(objeto(x).txt, 60))
    .filter((x) => x.length > 2)
  const volume = typeof lufs.gravacao === 'number' ? 'Volume da gravação: ' + meio(lufs.gravacao) + ' LUFS' + (typeof lufs.agora === 'number' ? '; com os ajustes de agora: ' + meio(lufs.agora) + ' LUFS' : '') + '\n' : ''
  const user =
    'O que a análise mediu na gravação, sem tratamento:\n' + (medidas.join('\n') || 'nada') + '\n' + volume +
    '\nAjustes de agora:\n' + emTexto(agora, true) +
    '\n\nValores sugeridos pela análise para esta gravação:\n' + emTexto(objeto(c.sugerido), false) +
    '\n\nPedido do criador:\n<pedido>\n' + pedido + '\n</pedido>'

  const cliente = new Anthropic({ apiKey: chave })
  let txt: string
  try {
    const m = (await cliente.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      system: SYS,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    } as never)) as unknown as { stop_reason: string; model?: string; usage?: Uso; content: { type: string; text?: string }[] }
    somarAnthropic(gasto, m, custoAnthropic(m))
    if (m.stop_reason === 'refusal') throw new Falha(502, 'A IA recusou o pedido.')
    txt = m.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('')
  } catch (e) {
    if (e instanceof Falha) throw e
    if (e instanceof Anthropic.AuthenticationError) throw new Falha(502, 'A Anthropic recusou a chave configurada.')
    if (e instanceof Anthropic.APIError) throw new Falha(502, 'A Anthropic respondeu ' + (e.status ?? '') + '.')
    throw e
  }

  let j: Solto
  try {
    j = objeto(JSON.parse(txt))
  } catch {
    throw new Falha(502, 'A IA respondeu num formato inesperado.')
  }
  // o que a IA deixar de fora fica como está agora
  const eqAgora = Array.isArray(agora.eq) ? agora.eq.map(objeto) : []
  const ajustes = {
    ...Object.fromEntries(CONTROLES.map((k) => [k, Math.round(entre(j[k], 0, 100, entre(agora[k], 0, 100, 0)))])),
    eq: TIMBRE.map((t, i) => {
      const g = entre(eqAgora[i]?.g, -GANHO_MAX, GANHO_MAX, 0)
      const novo = meio(entre(j[t.k], -GANHO_MAX, GANHO_MAX, g))
      // a IA vê o ganho arredondado: se devolveu o mesmo, fica o valor exato da tela
      return { f: Math.round(entre(eqAgora[i]?.f, t.min, t.max, t.f)), g: novo === meio(g) ? g : novo }
    }),
    alvo: Object.hasOwn(VOLUMES, String(j.volume)) ? VOLUMES[String(j.volume)] : (Object.values(VOLUMES).find((v) => v === agora.alvo) ?? null),
    centro: typeof j.voz_nos_dois_lados === 'boolean' ? j.voz_nos_dois_lados : agora.centro === true,
    teto: meio(entre(j.teto, TETO_MIN, 0, entre(agora.teto, TETO_MIN, 0, TETO_PADRAO))),
  }
  return { ajustes, separar_voz: j.separar_voz === true && agora.ia !== true, explicacao: texto(j.explicacao, 400), nao_deu: texto(j.nao_deu, 400) }
}
