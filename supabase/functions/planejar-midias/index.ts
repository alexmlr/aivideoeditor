// Planejar com IA ("Gerar com IA" de Mídias e Motion Graphics, fase 1): o Claude, direto na API da Anthropic, lê a
// transcrição inteira do vídeo editado e o que o criador contou sobre o vídeo, entende o tema e escolhe até n falas sem
// mídia, escrevendo a cena de cada uma. Nada é gerado aqui: as imagens e os vídeos saem depois pelas funções "gerar-imagem"
// (Nano Banana 3) e "higgsfield" (os outros motores), com as cenas que o usuário revisou.
// POST JSON, conta ativa obrigatória:
//   {falas:[{uid,texto}], n, tipo:'imagem'|'video', estilo, sobre?, roteiro?}
//     falas = as falas sem mídia (onde a IA pode pôr uma); roteiro = a transcrição inteira, uma fala por linha;
//     sobre = o que o criador escreveu sobre o vídeo (público, objetivo, tom, o que mostrar ou evitar)
//   → {tema, cenas:[{uid, cena (inglês, para o gerador), cena_pt (português, para o usuário)}]}
// Só texto sobe; o vídeo nunca. Chave no Vault: chave_servidor('anthropic'), sempre direto na Anthropic.
import Anthropic from 'npm:@anthropic-ai/sdk'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { comPedidos, pedirIA } from '../_shared/saldo.ts'
import { registrarConsumo, semGasto, somarAnthropic, type Gasto } from '../_shared/consumo.ts'
import { custoAnthropic, type Uso } from '../_shared/custo.ts'

const ORIGENS = ['https://aivideoeditor-two.vercel.app', 'http://localhost:5173']
const URL_SB = Deno.env.get('SUPABASE_URL')!
const CHAVE_PUBLICA = Deno.env.get('SUPABASE_ANON_KEY')!
const CHAVE_SERVICO = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const MAX_FALAS = 400
const MAX_ROTEIRO = 24000
const MAX_SOBRE = 1500

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['tema', 'cenas'],
  properties: {
    tema: { type: 'string' },
    cenas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['uid', 'ideia', 'cena', 'cena_pt'],
        properties: { uid: { type: 'integer' }, ideia: { type: 'string' }, cena: { type: 'string' }, cena_pt: { type: 'string' } },
      },
    },
  },
}

const SYS = `Você é o diretor de arte de um editor de vídeos. O vídeo é de uma pessoa falando para a câmera, e o editor quer cobrir alguns momentos com imagens ou vídeos curtos gerados por IA (B-roll), que entram por cima enquanto ela fala.
Você recebe a transcrição inteira do vídeo editado, o que o criador contou sobre o vídeo (quando ele escreve), as falas que ainda não têm mídia (cada uma com um uid), quantas mídias criar, o tipo (imagem ou vídeo curto) e o estilo.

Trabalhe em três etapas.
1. Entenda o vídeo antes de qualquer cena. Leia a transcrição inteira e o que o criador contou. Escreva em "tema", numa frase em português, do que o vídeo trata, em que contexto (onde aquilo acontece: no digital, numa empresa, numa cozinha...) e para quem. Ex.: "Posicionamento de marca nas redes sociais e no digital, para pequenos empreendedores".
2. Para cada fala que vai ganhar mídia, escreva em "ideia" o que ela quer dizer DENTRO desse tema, numa frase curta em português (não repita a fala: interprete). Ex.: num vídeo sobre marcas no digital, "algumas marcas parecem estar em todo lugar" → "a marca aparece o tempo todo no feed, nos stories e nos anúncios de quem a segue".
3. Só então escreva a cena a partir da "ideia", nunca a partir das palavras soltas da fala.

Regras:
- O que o criador contou sobre o vídeo manda sobre tudo: o assunto, o contexto, o público, o tom e o que ele quer ou não quer mostrar. Se a leitura literal de uma fala contradiz esse contexto, vale o contexto.
- A cena acontece no mesmo contexto do tema. Num vídeo sobre o digital, mostre o digital: telas de celular e de computador, feeds, perfis, posts, notificações, pessoas usando o celular, métricas, conteúdo sendo criado. Ruas, lojas, vitrines, prateleiras, faróis e outros ambientes físicos ou metáforas visuais só entram se o vídeo for de fato sobre eles ou se o criador pedir.
- Prefira mostrar a situação real de que a fala trata a uma metáfora. Metáfora só quando a ideia é abstrata demais para ser mostrada, e mesmo assim dentro do universo do tema.
- As cenas formam um conjunto: o mesmo universo visual e o mesmo assunto do começo ao fim do vídeo.
- A abertura é do apresentador: o começo do vídeo precisa mostrar o rosto dele, para o público criar conexão. Por isso as falas da abertura não vêm na lista: nunca ponha mídia no começo do vídeo.
- Escolha ATÉ N falas: só as que realmente ganham com uma imagem (uma situação, um exemplo, um contraste, um número, um resultado). Se poucas valem a pena, escolha menos; nunca force. Evite saudações, chamadas para se inscrever, falas vagas e falas seguidas que pedem a mesma imagem. Espalhe as escolhas pelo vídeo todo.
- "cena": a descrição em inglês para um gerador de imagem/vídeo: concreta e visual (o que aparece, o ambiente, a luz, o enquadramento), 1 a 3 frases, sem texto legível na imagem, sem pessoas famosas, sem marcas reais nem logotipos.
- Pessoas na cena: o filtro de segurança dos geradores costuma barrar rosto em close e corpo em destaque, mesmo numa cena inocente (principalmente em vídeo). Mostre as pessoas de costas, de longe, fora de foco ou só as mãos, e deixe o destaque para a tela, o objeto ou o ambiente. Nunca peça close de rosto.
- "cena_pt": a mesma cena numa frase curta em português, para o editor ver.
- Use só uids da lista de falas sem mídia. Mantenha a ordem do vídeo.`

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
  const barrado = await pedirIA(req, servico, usuario.user.id, perfil.role, 'planejar-midias')
  if (barrado) return resposta(req, barrado.status, barrado.corpo)
  const admin = perfil.role === 'admin'

  let corpo: Record<string, unknown>
  try {
    corpo = await req.json()
  } catch {
    return resposta(req, 400, { erro: 'Pedido inválido.' })
  }

  const gasto = semGasto()
  try {
    const { data: chave, error } = await servico.rpc('chave_servidor', { p_servico: 'anthropic' })
    if (error) throw new Falha(500, 'Não deu para ler a chave da Anthropic.')
    if (!chave) throw new Falha(503, 'A chave da Anthropic ainda não foi configurada. Um administrador precisa colocá-la em Chaves das APIs.', 'sem_chave')
    const r = await planejar(String(chave).trim(), corpo, gasto)
    await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, true)
    return resposta(req, 200, admin ? { ...r, custo: gasto.usd } : r)
  } catch (e) {
    if (gasto.usd > 0) await registrarConsumo(servico, usuario.user.id, corpo, 'insert', gasto, false)
    if (e instanceof Falha) return resposta(req, e.status, { erro: e.message, codigo: e.codigo })
    console.error('planejar-midias', e)
    return resposta(req, 502, { erro: String((e as Error)?.message || e).slice(0, 300) })
  }
}))

async function planejar(chave: string, c: Record<string, unknown>, gasto: Gasto) {
  const falas = (Array.isArray(c.falas) ? c.falas : [])
    .slice(0, MAX_FALAS)
    .map((x) => ({ uid: Number((x as { uid?: unknown }).uid), texto: texto((x as { texto?: unknown }).texto, 600) }))
    .filter((x) => Number.isInteger(x.uid) && x.texto)
  if (!falas.length) throw new Falha(400, 'Não há falas sem mídia para ilustrar.')
  const n = Math.max(1, Math.min(12, Math.round(Number(c.n) || 3), falas.length))
  const sobre = texto(c.sobre, MAX_SOBRE)
  const roteiro = texto(c.roteiro, MAX_ROTEIRO)
  const user =
    (sobre ? 'Sobre o vídeo (escrito pelo criador):\n' + sobre + '\n\n' : 'O criador não escreveu nada sobre o vídeo: deduza o tema e o contexto pela transcrição.\n\n') +
    (roteiro ? 'Transcrição inteira do vídeo editado:\n' + roteiro + '\n\n' : '') +
    'Criar: até ' +
    n +
    ' ' +
    (c.tipo === 'video' ? 'vídeos curtos' : 'imagens') +
    '\nEstilo: ' +
    texto(c.estilo, 40) +
    '\n\nFalas sem mídia (escolha entre estas):\n' +
    falas.map((f) => f.uid + ': ' + f.texto).join('\n')

  const cliente = new Anthropic({ apiKey: chave })
  let txt: string
  try {
    const m = (await cliente.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 8000,
      system: SYS,
      messages: [{ role: 'user', content: user }],
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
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

  let j: { tema?: string; cenas?: { uid: number; ideia?: string; cena: string; cena_pt: string }[] }
  try {
    j = JSON.parse(txt)
  } catch {
    throw new Falha(502, 'A IA respondeu num formato inesperado.')
  }
  const validos = new Set(falas.map((f) => f.uid))
  const vistos = new Set<number>()
  const cenas = (j.cenas ?? [])
    .filter((x) => validos.has(x.uid) && !vistos.has(x.uid) && vistos.add(x.uid) && x.cena)
    .slice(0, n)
    .map((x) => ({ uid: x.uid, cena: String(x.cena).slice(0, 1500), cena_pt: String(x.cena_pt ?? '').slice(0, 300) }))
  if (!cenas.length) throw new Falha(502, 'A IA não escolheu nenhuma fala. Tente de novo.')
  return { tema: String(j.tema ?? '').slice(0, 300), cenas }
}
