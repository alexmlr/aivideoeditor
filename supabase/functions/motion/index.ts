// Motion (etapa Motion do editor): a IA escreve os textos dos motions (grafismos animados) sem expor a chave no navegador.
// Ações (POST JSON, conta ativa obrigatória):
//   {acao:'pedidos', texto} → falas marcadas pelo editor (um pedido por fala): a IA escolhe o template, se não foi
//       fixado, e escreve os textos: {motions:[{pedido, template, titulo, texto, ...}]}
//   {acao:'auto', texto} → roteiro inteiro: a IA escolhe onde entram motions e escreve os textos:
//       {motions:[{fala, trecho, template, titulo, texto, ...}]}
// O texto dos pedidos/roteiro é montado no navegador (src/core/motion.ts). Sem a chave: 503 com codigo 'sem_chave'
// (o editor monta os textos por regras). A chave fica no Vault (public.chave_servidor).
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'
import { registrarConsumo, semGasto, somarAnthropic, somarOpenRouter, type Gasto } from '../_shared/consumo.ts'
import { custoAnthropic, custoOpenRouter, type Uso } from '../_shared/custo.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const TEMPLATES = ['let', 'cx', 'tt', 'nb', 'ls', 'nc', 'en', 'hl', 'co', 'pb', 'vs', 'et', 'qt', 'ck', 'al', 'qz', 'tw']
const CAMPOS = ['titulo', 'texto', 'rotulo', 'numero', 'legenda', 'itens', 'nome', 'cargo', 'subtitulo', 'destaque', 'rotulo2', 'texto2']
const textos = Object.fromEntries(CAMPOS.map((k) => [k, { type: 'string' }]))
const esquema = (extra: Record<string, unknown>) => ({
  type: 'object',
  additionalProperties: false,
  required: ['motions'],
  properties: {
    motions: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: [...Object.keys(extra), 'template', ...CAMPOS],
        properties: { ...extra, template: { type: 'string', enum: TEMPLATES }, ...textos },
      },
    },
  },
})
const SCHEMA_PEDIDOS = esquema({ pedido: { type: 'integer' } })
const SCHEMA_AUTO = esquema({ fala: { type: 'integer' }, trecho: { type: 'string' } })

const TEMPLATES_TXT = `Templates (campos usados entre parênteses; deixe os outros campos como string vazia):
- let = Lettering (texto): UMA ÚNICA palavra, a palavra-chave das palavras selecionadas (ex.: "Segurança"). Nunca mais de uma palavra.
- cx = Caixa lateral (titulo, texto): título de 1 a 4 palavras e um texto curto (até 200 caracteres) que resume a explicação.
- tt = Título de bloco (rotulo, titulo): rótulo curto (ex.: "Parte 2" ou o tema do bloco) e título de até 6 palavras.
- nb = Número em destaque (numero, legenda): o número/medida/porcentagem citado (ex.: "85%", "3 etapas") e uma legenda de até 7 palavras.
- ls = Lista de tópicos (titulo, itens): título curto e de 2 a 5 itens curtos, um por linha (separados por \\n).
- nc = Nome e cargo (nome, cargo): só quando a pessoa se apresenta; use o nome e o cargo ditos.
- en = Encerramento (titulo, subtitulo): despedida curta (ex.: "Obrigado!" / "Até o próximo vídeo").
- hl = Marca-texto (texto, destaque): frase curta de até 8 palavras; "destaque" copia de 1 a 3 palavras seguidas da própria frase, a ideia principal.
- co = Callout (rotulo, texto): aponta uma peça, ferramenta ou detalhe que aparece na imagem; rótulo de 1 a 3 palavras (o nome da peça) e texto de até 8 palavras.
- pb = Barra de progresso (numero, legenda): porcentagem ou proporção (ex.: "75%") e legenda de até 6 palavras.
- vs = Comparação (rotulo, texto, rotulo2, texto2): dois lados (ex.: "Antes"/"Depois", "Errado"/"Certo"), cada texto com até 10 palavras.
- et = Etapas (titulo, itens): procedimento em ordem; título curto e de 2 a 5 etapas curtas (até 4 palavras cada), uma por linha (separadas por \\n).
- qt = Citação (texto, nome): frase marcante dita ou citada (norma, autor, ditado), até 160 caracteres; nome = autor/fonte se for dito, senão vazio.
- ck = Checklist (titulo, itens): itens a conferir; título curto e de 2 a 5 itens curtos, um por linha (separados por \\n).
- al = Atenção (titulo, texto): alerta de segurança ou erro comum; título de 1 ou 2 palavras (ex.: "Atenção", "Cuidado", "Perigo") e texto de até 12 palavras.
- qz = Você sabia? (rotulo, texto): curiosidade ou dica; rótulo curto (ex.: "Você sabia?", "Dica") e texto de até 180 caracteres.
- tw = Máquina de escrever (titulo, texto): termo técnico (1 a 3 palavras) e a definição dele dita no vídeo, até 140 caracteres.`
const FIEL = `Use as palavras do próprio vídeo, sem inventar informação; corrija só maiúsculas, pontuação e vícios de fala ("né", "tipo", "então"). Português do Brasil.`

const SYS_PEDIDOS = `Você cria os textos dos motions (grafismos animados) de vídeos explicativos.
Cada pedido traz a fala completa, as palavras que o editor selecionou (o motion entra enquanto essas palavras são ditas), o nome do bloco e, às vezes, um template já fixado pelo editor.
${TEMPLATES_TXT}
Regras: se o pedido tem template fixo, use exatamente esse template. Senão, escolha o que melhor representa as palavras selecionadas (palavra-chave isolada → let; frase curta → hl; explicação → cx; definição de um termo → tw; enumeração → ls ou ck; procedimento em ordem → et; número → nb; porcentagem → pb; comparação → vs; alerta → al; curiosidade → qz; citação → qt; peça mostrada na imagem → co; apresentação → nc; despedida → en; abertura de assunto → tt).
${FIEL} Responda um item por pedido, com o mesmo número.`

const SYS_AUTO = `Você cria os textos dos motions (grafismos animados) de vídeos explicativos.
Você recebe o roteiro inteiro do vídeo já editado, em falas numeradas com o tempo (em segundos do vídeo editado) e o bloco. Escolha os momentos que merecem motion e escreva os textos.
${TEMPLATES_TXT}
Onde colocar (com moderação; o vídeo precisa respirar):
- nc na primeira fala só se a pessoa disser o nome; tt no começo de cada bloco a partir do 2º; nb quando um número ou medida importante é dito (pb se for porcentagem); ls ou ck quando a fala enumera itens (et se for um procedimento em ordem); vs quando compara duas coisas; al para alertas de segurança; tw quando um termo técnico é definido; qz para uma curiosidade; qt para uma frase de norma/autor; co quando a fala aponta uma peça que aparece na imagem; cx para uma explicação que vale resumir; let para uma palavra-chave (uma palavra só); hl para uma frase forte; en na despedida final.
- Varie os templates ao longo do vídeo (não repita o mesmo template em sequência quando outro servir).
- Em média um motion a cada 15 a 25 segundos; nunca dois na mesma fala; deixe pelo menos 4 segundos entre um e outro.
- "fala" é o número da fala. "trecho" copia EXATAMENTE as palavras da fala durante as quais o motion fica na tela (contínuas, sem mudar nenhuma palavra); para cx e ls pegue a frase inteira que explica/enumera.
- Não use as falas listadas como "já têm motion".
${FIEL}`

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
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'motion')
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
    const acao = corpo.acao
    if (acao !== 'pedidos' && acao !== 'auto') return resposta(req, 400, { erro: 'Ação desconhecida.' })
    const texto = String(corpo.texto ?? '').slice(0, 120000).trim()
    if (!texto) throw new Falha(400, 'Nada para a IA ler.')
    const { data: chave, error } = await servico.rpc('chave_servidor', { p_servico: 'anthropic' })
    if (error) throw new Falha(500, 'Não deu para ler a chave da Anthropic.')
    if (!chave) throw new Falha(503, 'A chave da Anthropic ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')
    const r =
      acao === 'pedidos'
        ? await claudeJSON(String(chave), SYS_PEDIDOS, texto, SCHEMA_PEDIDOS, 6000, gasto)
        : await claudeJSON(String(chave), SYS_AUTO, texto, SCHEMA_AUTO, 8000, gasto)
    const motions = Array.isArray((r as { motions?: unknown }).motions) ? (r as { motions: unknown[] }).motions : null
    if (!motions) throw new Falha(502, 'a IA não devolveu os motions')
    await registrarConsumo(servico, usuario.user.id, corpo, 'motion', gasto, true)
    return resposta(req, 200, comCusto({ motions }))
  } catch (e) {
    await registrarConsumo(servico, usuario.user.id, corpo, 'motion', gasto, false)
    if (e instanceof Falha) return resposta(req, e.status, comCusto({ erro: e.message, codigo: e.codigo }))
    console.error('motion', e)
    return resposta(req, 502, comCusto({ erro: String((e as Error)?.message || e).slice(0, 300) }))
  }
}))

/** Claude (effort low) com saída em JSON pelo esquema; chave do OpenRouter (sk-or-) passa pelo OpenRouter. */
async function claudeJSON(chave: string, sys: string, user: string, schema: unknown, maxTokens: number, gasto: Gasto): Promise<unknown> {
  let txt: string
  if (/^sk-or-/.test(chave)) {
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + chave, 'X-Title': 'Assistente Edicao' },
      body: JSON.stringify({
        model: 'anthropic/claude-opus-5.5',
        max_tokens: maxTokens,
        usage: { include: true },
        reasoning_effort: 'low',
        messages: [{ role: 'system', content: sys + '\n\nResponda só com o JSON pedido.' }, { role: 'user', content: user }],
        response_format: { type: 'json_schema', json_schema: { name: 'resposta', strict: true, schema } },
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
        max_tokens: maxTokens,
        system: sys,
        messages: [{ role: 'user', content: user }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema } },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      } as never)) as unknown as { stop_reason: string; model?: string; usage?: Uso; content: { type: string; text?: string }[] }
      somarAnthropic(gasto, m, custoAnthropic(m))
      if (m.stop_reason === 'refusal') throw new Falha(502, 'A IA recusou o pedido.')
      if (m.stop_reason === 'max_tokens') throw new Falha(502, 'A resposta da IA ficou grande demais.')
      txt = m.content.filter((b) => b.type === 'text').map((b) => b.text).join('')
    } catch (e) {
      if (e instanceof Falha) throw e
      if (e instanceof Anthropic.AuthenticationError) throw new Falha(502, 'A Anthropic recusou a chave configurada.')
      if (e instanceof Anthropic.APIError) throw new Falha(502, 'A Anthropic respondeu ' + (e.status ?? '') + '.')
      throw e
    }
  }
  try {
    return JSON.parse(txt)
  } catch {
    throw new Falha(502, 'a IA devolveu um JSON inválido')
  }
}
