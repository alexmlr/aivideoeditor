// Decupagem com IA (Claude Opus 5.6): recebe a transcrição em trechos numerados e devolve, em streaming, o JSON com
// título, blocos, cortes, avisos e a comparação com o roteiro. As instruções (SYS) e o formato (SCHEMA) ficam aqui no
// servidor: o navegador só manda o texto dos trechos, então a chave não vira um acesso livre à IA.
// A chave da Anthropic fica no Vault (public.chave_servidor). Quem chama precisa estar logado com uma conta ativa.
//
// Resposta: NDJSON, uma linha por evento:
//   {"t":"..."}       pedaço do texto do JSON
//   {"reinicia":true} a resposta recomeçou: o modelo reserva assumiu, ou ela saiu fora do formato (descarte o texto recebido)
//   {"fim":"end_turn","custo":0.07} terminou (stop_reason); custo real em US$, só para administradores
//   {"erro":"..."}    falhou no meio
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA, segurarReserva } from '../_shared/saldo.ts'
import { registrarConsumo, semGasto, somarAnthropic, somarOpenRouter, type Gasto } from '../_shared/consumo.ts'
import { custoClaude, foraDoFormato, MODELOS, naoAtende, pedidoClaude } from '../_shared/claude.ts'
import { custoOpenRouter, type Uso } from '../_shared/custo.ts'

const ORIGENS = ['https://app.zivoeditor.com', 'https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const MAX_PEDIDO = 600_000 // caracteres (≈ 3 horas de fala + roteiro)

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['titulo', 'blocos', 'cortes', 'avisos', 'comparacao'],
  properties: {
    comparacao: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['tipo', 'trecho', 'roteiro', 'gravado', 'explicacao'],
        properties: {
          tipo: { type: 'string', enum: ['faltou', 'diverge', 'a_mais'] },
          trecho: { type: 'integer' },
          roteiro: { type: 'string' },
          gravado: { type: 'string' },
          explicacao: { type: 'string' },
        },
      },
    },
    titulo: { type: 'string' },
    blocos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['nome', 'primeiro_trecho'],
        properties: { nome: { type: 'string' }, primeiro_trecho: { type: 'integer' } },
      },
    },
    cortes: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['trecho', 'motivo'],
        properties: {
          trecho: { type: 'integer' },
          motivo: { type: 'string', enum: ['tomada descartada', 'começo falso', 'repetição', 'fora do conteúdo', 'vício'] },
        },
      },
    },
    avisos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['trecho', 'texto'],
        properties: { trecho: { type: 'integer' }, texto: { type: 'string' } },
      },
    },
  },
}

// Mesmas regras do protótipo (DEC_VERSAO v4), sem a parte de sugestões de insert (removidas do app de propósito).
const SYS = `Você é o assistente de edição de uma equipe de vídeos. Recebe a transcrição de um vídeo bruto, dividida em trechos numerados com tempo e falante, e faz a decupagem.

O que cortar (lista "cortes"):
- Tomadas repetidas (regra fixa da equipe): quando a mesma frase ou trecho aparece mais de uma vez na transcrição, a versão correta é SEMPRE A ÚLTIMA. Mantenha a última ocorrência e corte todas as anteriores ("tomada descartada" ou "repetição"), mesmo que uma anterior pareça melhor. Só não use a última se ela estiver claramente incompleta (frase abandonada no meio); nesse caso ela é um "começo falso" e vale a anterior. Com o vídeo em partes, "última" segue a ordem das partes e dos trechos numerados.
- Começos falsos e frases abandonadas no meio ("começo falso").
- Falas que não são conteúdo: comentários para a equipe, pedidos para regravar, contagem, "pode cortar", testes de som ("fora do conteúdo").
- Use "vício" só quando o trecho inteiro for hesitação sem conteúdo.
Nunca corte conteúdo técnico que aparece uma única vez. Na dúvida, mantenha.

Avisos (lista "avisos"): use SÓ para sugerir cortar palavras dentro de um trecho que fica (vícios e muletas como "né", "tipo", "éé", "assim", "então" soltos, ou uma palavra repetida). Escreva curto e direto, no formato: Cortar "assim," do início. Não comente qualidade, tom, clareza ou se algo está adequado; se não houver uma palavra para cortar, não registre aviso.

Blocos: divida o conteúdo mantido em 3 a 7 blocos por assunto, na ordem do vídeo, com nomes curtos (2 a 4 palavras) e o número do primeiro trecho de cada bloco. O primeiro bloco começa no primeiro trecho mantido.

Título: um título curto para a vinheta de abertura (até 60 caracteres).

Comparação com o roteiro (lista "comparacao"): só quando a mensagem trouxer o roteiro planejado; sem roteiro, devolva a lista vazia.
Compare o roteiro com o que foi gravado, considerando todas as tomadas (se uma fala do roteiro foi gravada em qualquer tomada, ela não faltou). Registre só o que o editor precisa conferir:
- "faltou": fala ou ideia do roteiro que não aparece em nenhum trecho gravado. "roteiro" traz o texto do roteiro; "gravado" fica vazio; "trecho" é o número do trecho mantido logo antes de onde ela deveria entrar (use -1 se fosse antes do primeiro).
- "diverge": o gravado diz algo diferente do roteiro de um jeito que importa: termo técnico, número, unidade, nome, ordem de passos, ou sentido trocado. Ignore pequenas variações de fala (contrações, sinônimos, ordem de palavras sem mudar o sentido, "né", "então"). "trecho" é o número do trecho (de preferência a tomada que você manteve), "gravado" copia literalmente as palavras desse trecho que divergem (só a parte diferente, de 1 a 15 palavras), "roteiro" traz o texto correspondente do roteiro.
- "a_mais": conteúdo gravado que não está no roteiro e que muda ou acrescenta informação. Não repita aqui o que você já colocou em "cortes". "gravado" copia literalmente as palavras do trecho; "roteiro" fica vazio.
"explicacao" diz em uma frase curta o que é diferente. Siga a ordem do roteiro. Seja criterioso: no máximo 25 itens, os mais importantes.`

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

function mensagemErro(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'A Anthropic recusou a chave configurada (confira em Chaves das APIs).'
  if (e instanceof Anthropic.PermissionDeniedError) return 'A chave da Anthropic não tem permissão para este modelo.'
  if (e instanceof Anthropic.RateLimitError) return 'A Anthropic está com muitos pedidos agora (limite de uso). Tente de novo em alguns minutos.'
  if (e instanceof Anthropic.APIError) {
    const m = String(e.message || '')
    if (/credit|billing|balance/i.test(m)) return 'A conta da Anthropic está sem créditos.'
    return `A Anthropic respondeu ${e.status ?? ''}: ${m.slice(0, 300)}`
  }
  return 'Falha na decupagem: ' + String((e as Error)?.message || e).slice(0, 300)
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
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'decupar')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)
  const admin = perfil.role === 'admin'

  let pedido = ''
  let dados: Record<string, unknown> = {}
  try {
    dados = (await req.json()) ?? {}
    pedido = String(dados.pedido ?? '')
  } catch {
    return resposta(req, 400, { erro: 'Pedido inválido.' })
  }
  if (!pedido.trim()) return resposta(req, 400, { erro: 'A transcrição veio vazia.' })
  if (pedido.length > MAX_PEDIDO) return resposta(req, 413, { erro: 'A transcrição é longa demais para uma decupagem só.' })

  const { data: chave, error: erroChave } = await servico.rpc('chave_servidor', { p_servico: 'anthropic' })
  if (erroChave) return resposta(req, 500, { erro: 'Não deu para ler a chave da Anthropic.' })
  if (!chave) {
    return resposta(req, 503, {
      erro: 'A chave da Anthropic ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.',
      codigo: 'sem_chave',
    })
  }

  // (a resposta vai em fluxo: a reserva só é liberada depois de o consumo ser gravado)
  const liberar = segurarReserva(req)
  const registrar = async (g: Gasto, ok: boolean) => {
    await registrarConsumo(servico, usuario.user.id, dados, 'decupagem', g, ok)
    await liberar()
  }
  const enc = new TextEncoder()
  const ndjson = { ...cors(req), 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' }
  if (/^sk-or-/.test(String(chave))) return new Response(viaOpenRouter(String(chave), pedido, admin, registrar), { headers: ndjson })

  const cliente = new Anthropic({ apiKey: String(chave) })
  const corpo = new ReadableStream({
    async start(ctl) {
      const linha = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + '\n'))
      // se a resposta parar no meio (ex.: a pessoa fechou a página), o que já foi gerado é cobrado: registra aproximado
      let inicio: { model?: string; usage?: Uso } | null = null
      let recebido = 0
      const g = semGasto()
      const ler = async (modelo: number) => {
        recebido = 0
        const stream = cliente.beta.messages.stream(pedidoClaude({ system: SYS, user: pedido, schema: SCHEMA, effort: 'medium', max_tokens: 32000 }, modelo) as never)
        for await (const ev of stream as AsyncIterable<{ type: string; message?: { model?: string; usage?: Uso }; content_block?: { type: string }; delta?: { type?: string; text?: string } }>) {
          if (ev.type === 'message_start' && ev.message) inicio = ev.message
          else if (ev.type === 'content_block_start' && ev.content_block?.type === 'fallback') linha({ reinicia: true })
          else if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) {
            recebido += ev.delta.text.length
            linha({ t: ev.delta.text })
          }
        }
        const final = await (stream as unknown as { finalMessage(): Promise<{ stop_reason: string | null; model?: string; usage?: Uso }> }).finalMessage()
        inicio = null
        somarAnthropic(g, final, custoClaude(final))
        return final
      }
      try {
        let modelo = 0
        let final = null
        for (let vez = 1; !final; ) {
          try {
            const r = await ler(modelo)
            // (fora do formato pedido, a resposta inteira é descartada: vale uma segunda tentativa)
            if (foraDoFormato(r) && vez++ < 2) linha({ reinicia: true })
            else final = r
          } catch (e) {
            // o modelo principal não atende esta conta: o de reserva entra (nada foi escrito ainda)
            if (inicio || !naoAtende(e) || modelo === MODELOS.length - 1) throw e
            modelo++
          }
        }
        await registrar(g, true)
        linha(admin ? { fim: final.stop_reason, custo: g.usd } : { fim: final.stop_reason })
      } catch (e) {
        console.error('decupar', e)
        const parou = inicio as { model?: string; usage?: Uso } | null
        if (parou) {
          const parcial = { model: parou.model, usage: { ...parou.usage, iterations: undefined, output_tokens: Math.round(recebido / 3.5) } }
          somarAnthropic(g, parcial, custoClaude(parcial))
        }
        await registrar(g, false)
        try {
          linha({ erro: mensagemErro(e) })
        } catch {
          return // quem pediu já saiu
        }
      }
      ctl.close()
    },
  })
  return new Response(corpo, { headers: ndjson })
}))

// Chave do OpenRouter (sk-or-): mesmo modelo, no formato de chat da OpenAI que o OpenRouter usa (como no protótipo).
function viaOpenRouter(chave: string, pedido: string, admin: boolean, registrar: (g: Gasto, ok: boolean) => Promise<void>): ReadableStream<Uint8Array> {
  const enc = new TextEncoder()
  return new ReadableStream({
    async start(ctl) {
      const linha = (o: unknown) => ctl.enqueue(enc.encode(JSON.stringify(o) + '\n'))
      try {
        const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + chave, 'X-Title': 'Assistente Edicao' },
          body: JSON.stringify({
            model: 'anthropic/claude-opus-5.5',
            max_tokens: 32000,
            stream: true,
            usage: { include: true },
            reasoning_effort: 'medium',
            messages: [
              { role: 'system', content: SYS + '\n\nResponda só com o JSON pedido, sem texto antes ou depois.' },
              { role: 'user', content: pedido },
            ],
            response_format: { type: 'json_schema', json_schema: { name: 'decupagem', strict: true, schema: SCHEMA } },
          }),
        })
        if (r.status === 401) throw new Error('O OpenRouter recusou a chave configurada (confira em Chaves das APIs).')
        if (r.status === 402) throw new Error('A conta do OpenRouter está sem créditos.')
        if (!r.ok || !r.body) throw new Error('O OpenRouter respondeu ' + r.status + ': ' + (await r.text()).slice(0, 300))
        const leitor = r.body.getReader()
        const dec = new TextDecoder()
        let buf = ''
        let fim: string | null = null
        let uso: { cost?: number; prompt_tokens?: number; completion_tokens?: number } | null = null
        for (;;) {
          const { done, value } = await leitor.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          let i
          while ((i = buf.indexOf('\n')) >= 0) {
            const l = buf.slice(0, i).trim()
            buf = buf.slice(i + 1)
            if (!l.startsWith('data:')) continue
            const dado = l.slice(5).trim()
            if (dado === '[DONE]') continue
            let ev
            try {
              ev = JSON.parse(dado)
            } catch {
              continue
            }
            if (ev.error) throw new Error('OpenRouter: ' + String(ev.error.message || JSON.stringify(ev.error)).slice(0, 300))
            if (ev.usage) uso = ev.usage
            const ch = ev.choices?.[0]
            if (!ch) continue
            if (typeof ch.delta?.content === 'string' && ch.delta.content) linha({ t: ch.delta.content })
            if (ch.finish_reason) fim = ch.finish_reason
          }
        }
        // mesmos nomes do stop_reason da Anthropic, para o navegador tratar igual
        const fimAnthropic = fim === 'length' ? 'max_tokens' : fim === 'content_filter' ? 'refusal' : 'end_turn'
        const g = semGasto()
        somarOpenRouter(g, 'anthropic/claude-opus-5.5', uso, custoOpenRouter(uso))
        await registrar(g, true)
        linha(admin ? { fim: fimAnthropic, custo: g.usd } : { fim: fimAnthropic })
      } catch (e) {
        console.error('decupar/openrouter', e)
        linha({ erro: String((e as Error)?.message || e).slice(0, 400) })
      }
      ctl.close()
    },
  })
}
