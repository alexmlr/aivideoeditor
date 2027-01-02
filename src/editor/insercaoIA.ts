// Inserir mídias com IA (Inserção de Mídias): o usuário escolhe mídias de Minhas mídias e a IA (função inserir-ia, Claude
// Opus 5.6 vendo cada imagem) escolhe o momento do roteiro já cortado para cada uma. As mídias entram como se fossem
// soltas ali na linha do tempo: na Camada 1 se o ponto está livre; senão, na camada de cima (nunca trocam uma mídia).
// Só sobem o texto das falas e uma imagem reduzida de cada mídia (de um vídeo, a miniatura); o vídeo nunca sai daqui.
import { create } from 'zustand'
import { cobrir, janelaLivre, type Reparte } from '../core/cobrir'
import { cortesEditados } from '../core/cortesIA'
import { insFaixas, textoMantido } from '../core/inserts'
import { src2ed } from '../core/trechos'
import type { Fala } from '../core/tipos'
import { tomados } from '../core/vinheta'
import { SUPABASE_CHAVE_PUBLICA, SUPABASE_URL, supabase } from '../lib/supabase'
import { trechosAgora } from './agora'
import { falasMantidas } from './cobertura'
import { projetoAtual, somarCustoIA } from './consumo'
import { LOTE_IA } from './estimativaIA'
import { andamento } from './funcaoIA'
import { porCobertura, soltarDaIA } from './insercaoPool'
import { semMarcas } from './papel'
import { duracaoInsert, midiaPorId, type MidiaPool } from './pool'
import { lerRoteiroIA, type RoteiroIA } from './roteiroIA'

/** Lado maior da imagem enviada (px): basta para a IA entender a cena e deixa o pedido leve. */
const LADO_IMG = 768

export interface ColocacaoIA {
  id: string
  ini: number
  motivo: string
}

/** O texto do andamento na barra do topo e na linha do tempo, enquanto a IA escolhe os momentos. */
export const TXT_INS_IA = 'A Zivo IA está escolhendo o momento de cada mídia…'

export const useInsIA = create<{
  /** Ids das mídias escolhidas (as selecionadas em Minhas mídias, pela barra de baixo). */
  sel: string[]
  enviando: boolean
  /** Andamento (0..1) enquanto a IA escolhe os momentos: enche o botão. */
  pct: number
  erro: string | null
  /** O que a IA fez na última vez (mostrado embaixo do botão). */
  feito: { n: number; motivos: { nome: string; ini: number; motivo: string }[] } | null
  /** Roteiro planejado pelo usuário (opcional): fica até ele tirar, para os próximos pedidos. */
  roteiro: RoteiroIA | null
  lendoRoteiro: boolean
  erroRoteiro: string | null
  /** Lote sendo enviado, quando são mais mídias que cabem num pedido. */
  lote: { i: number; n: number } | null
}>(() => ({ sel: [], enviando: false, pct: 0, erro: null, feito: null, roteiro: null, lendoRoteiro: false, erroRoteiro: null, lote: null }))

/** Lê o roteiro do usuário no navegador (os formatos: arquivoRoteiro.ts). */
export async function enviarRoteiroIA(f: File) {
  if (useInsIA.getState().enviando) return
  useInsIA.setState({ lendoRoteiro: true, erroRoteiro: null })
  try {
    useInsIA.setState({ roteiro: await lerRoteiroIA(f) })
  } catch (e) {
    useInsIA.setState({ erroRoteiro: (e as Error).message })
  } finally {
    useInsIA.setState({ lendoRoteiro: false })
  }
}
export function tirarRoteiroIA() {
  if (!useInsIA.getState().enviando) useInsIA.setState({ roteiro: null, erroRoteiro: null })
}

/** Troca a escolha inteira (a seleção de Minhas mídias, antes de mandar para a IA). */
export function definirSelIA(ids: string[]) {
  if (useInsIA.getState().enviando) return
  useInsIA.setState({ sel: [...new Set(ids)], erro: null })
}

/** O roteiro como vai para a IA: as falas mantidas, com o tempo no vídeo editado e só o texto que ficou. */
export function falasParaIA(): { n: number; ini: number; fim: number; texto: string }[] {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const out: { n: number; ini: number; fim: number; texto: string }[] = []
  for (const f of falasMantidas(items, fontes, fps)) {
    const texto = textoMantido(items[f.i] as Fala).trim()
    if (!texto) continue
    out.push({ n: out.length + 1, ini: arred(src2ed(ranges, edDur, f.a)), fim: arred(src2ed(ranges, edDur, f.b)), texto })
  }
  return out
}
const arred = (x: number) => Math.round(x * 100) / 100

/** Imagem da mídia reduzida (lado maior LADO_IMG) em JPEG base64; de um vídeo, a miniatura. */
async function imagemDe(m: MidiaPool): Promise<string> {
  let fonte: ImageBitmap
  if (m.video) {
    if (!m.thumb) throw new Error('O vídeo "' + m.nome + '" não tem miniatura.')
    // (por <img>: a política de segurança do site não deixa buscar um endereço data: com fetch)
    const im = new Image()
    im.src = m.thumb
    await im.decode()
    fonte = await createImageBitmap(im)
  } else fonte = await createImageBitmap(m.arquivo)
  const k = Math.min(1, LADO_IMG / Math.max(fonte.width, fonte.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(fonte.width * k))
  c.height = Math.max(1, Math.round(fonte.height * k))
  const g = c.getContext('2d')!
  // fundo branco (PNG com transparência)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.drawImage(fonte, 0, 0, c.width, c.height)
  fonte.close()
  return c.toDataURL('image/jpeg', 0.82).split(',')[1]
}

/** Tempo na tela de uma mídia já escolhida (para os lotes seguintes e o lugar livre). */
const durDe = (id: string) => {
  const m = midiaPorId(id)
  return m ? duracaoInsert(m) : 4
}

/**
 * Pergunta à IA o momento de cada mídia. Sem limite de mídias: vão em lotes de LOTE_IA, um pedido depois do outro, e cada lote já sabe
 * onde as mídias dos anteriores entram. Se um lote falhar, vale o que já tinha vindo. longe = trechos em que nenhuma deve entrar.
 */
async function momentosDaIA(midias: MidiaPool[], roteiro: RoteiroIA | null, longe: [number, number][] = []): Promise<{ cols: ColocacaoIA[]; respondidas: MidiaPool[]; erro: string | null }> {
  const cols: ColocacaoIA[] = []
  const respondidas: MidiaPool[] = []
  let erro: string | null = null
  let pararAndamento = () => {}
  try {
    if (!midias.length) throw new Error('As mídias escolhidas não estão mais em Minhas mídias.')
    const falas = falasParaIA()
    if (!falas.length) throw new Error('O roteiro está vazio.')
    const { items, fontes, fps, ranges, edDur } = trechosAgora()
    const ocupados0 = [...insFaixas(items, fontes, ranges, edDur, fps, 0).map((f) => [f.a, f.b]), ...longe].map(([a, b]) => [arred(a), arred(b)])
    const { data: sessao } = await supabase.auth.getSession()
    const token = sessao.session?.access_token
    if (!token) throw new Error('Entre na sua conta de novo.')
    const lotes: MidiaPool[][] = []
    for (let i = 0; i < midias.length; i += LOTE_IA) lotes.push(midias.slice(i, i + LOTE_IA))
    for (let k = 0; k < lotes.length; k++) {
      const lote = lotes[k]
      if (lotes.length > 1) useInsIA.setState({ lote: { i: k + 1, n: lotes.length } })
      pararAndamento()
      pararAndamento = andamento(9 + 1.2 * lote.length, (p) => useInsIA.setState({ pct: (k + p) / lotes.length }))
      const corpo = {
        falas,
        ocupados: [...ocupados0, ...cols.map((c) => [arred(c.ini), arred(c.ini + durDe(c.id))])],
        duracao: arred(edDur),
        ...(roteiro ? { planejado: roteiro.texto } : {}),
        midias: await Promise.all(
          lote.map(async (m) => ({ id: m.id, nome: m.nome, tipo: m.video ? 'video' : 'imagem', dur: duracaoInsert(m), img: await imagemDe(m) })),
        ),
        ...projetoAtual(),
      }
      let r: Response
      try {
        r = await fetch(SUPABASE_URL + '/functions/v1/inserir-ia', {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token, apikey: SUPABASE_CHAVE_PUBLICA },
          body: JSON.stringify(corpo),
        })
      } catch {
        // sem resposta: internet fora, ou a função não existe no servidor (sem ela, nem o CORS responde)
        throw new Error(navigator.onLine ? 'O serviço de inserção com Zivo IA não respondeu. Ele pode não estar publicado no servidor ainda; avise o administrador.' : 'Sem internet. Confira a conexão e tente de novo.')
      }
      const j = await r.json().catch(() => ({}))
      somarCustoIA(j.custo)
      if (!r.ok) throw new Error(semMarcas(j.erro || 'A inserção com Zivo IA respondeu ' + r.status + '.'))
      cols.push(...((j.colocacoes || []) as ColocacaoIA[]).filter((c) => lote.some((m) => m.id === c.id) && !cols.some((x) => x.id === c.id)))
      respondidas.push(...lote)
    }
  } catch (e) {
    erro = (e as Error)?.message || String(e)
  }
  pararAndamento()
  return { cols, respondidas, erro }
}

/**
 * Manda as mídias escolhidas para a IA e insere cada uma no momento que ela escolheu. Se um lote falhar, entram as que já tinham momento
 * e as que faltam continuam escolhidas para tentar de novo.
 */
export async function iniciarInsIA() {
  const st = useInsIA.getState()
  if (st.enviando || !st.sel.length) return
  useInsIA.setState({ enviando: true, pct: 0, erro: null, lote: null })
  const midias = st.sel.map(midiaPorId).filter((m): m is MidiaPool => !!m)
  const { cols, respondidas, erro: falha } = await momentosDaIA(midias, st.roteiro)
  let erro = falha
  try {
    // a IA deixou alguma de fora: entra no começo da fala mais longa que ainda está livre
    for (const m of respondidas)
      if (!cols.some((c) => c.id === m.id)) cols.push({ id: m.id, ini: lugarLivre(duracaoInsert(m), cols), motivo: 'A Zivo IA não escolheu um momento; entrou num trecho livre.' })
    cols.sort((a, b) => a.ini - b.ini)
    for (const c of cols) await soltarDaIA(c.ini, c.id, 0)
  } catch (e) {
    erro ??= (e as Error)?.message || String(e)
  }
  const feito = cols.length ? { n: cols.length, motivos: cols.map((c) => ({ nome: midiaPorId(c.id)?.nome || '', ini: c.ini, motivo: c.motivo })) } : null
  if (erro) {
    const faltam = st.sel.filter((id) => !cols.some((c) => c.id === id))
    useInsIA.setState({
      sel: faltam,
      feito,
      erro: cols.length ? (cols.length === 1 ? '1 mídia entrou' : cols.length + ' mídias entraram') + '; as outras continuam escolhidas. ' + erro : erro,
    })
  } else useInsIA.setState({ sel: [], feito })
  useInsIA.setState({ enviando: false, lote: null })
}

/**
 * As mídias da pessoa em "Editar o vídeo todo": as longas tocam em sequência por cima da fala; as curtas entram no momento que a IA
 * escolher (cobre: uma até a próxima; senão, só naquele momento). Nunca no comecinho nem no fim, em que quem fala aparece. Devolve
 * quantas entraram e o erro, se a IA não respondeu (elas entram assim mesmo, espalhadas).
 */
export async function porMidiasDela({ longas, curtas }: Reparte, cobre: boolean): Promise<{ n: number; erro: string }> {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const falas = falasMantidas(items, fontes, fps).map((f): [number, number] => [src2ed(ranges, edDur, f.a), src2ed(ranges, edDur, f.b)])
  if (!falas.length) return { n: 0, erro: 'O vídeo ficou sem falas.' }
  const [ini, fim] = janelaLivre(falas)
  const daPool = curtas.map((c) => midiaPorId(c.id)).filter((m): m is MidiaPool => !!m)
  const momentos: Record<string, number> = {}
  let erro = ''
  if (daPool.length) {
    useInsIA.setState({ enviando: true, pct: 0, erro: null, lote: null })
    try {
      const r = await momentosDaIA(daPool, null, [[0, ini], [fim, edDur]])
      erro = r.erro ?? ''
      for (const c of r.cols) momentos[c.id] = c.ini
    } finally {
      useInsIA.setState({ enviando: false, lote: null })
    }
  }
  if (cobre) {
    const ocupados = [...insFaixas(items, fontes, ranges, edDur, fps, 0), ...tomados(ranges)].map((f): [number, number] => [f.a, f.b])
    return { n: porCobertura(cobrir({ longas, curtas, momentos, falas, ocupados, cortes: cortesEditados(ranges, fontes.map((f) => f.off)) })), erro }
  }
  // (as que ficaram sem resposta: espalhadas)
  daPool.forEach((m, i) => (momentos[m.id] ??= ini + ((i + 0.5) / daPool.length) * (fim - ini)))
  let n = 0
  for (const m of [...daPool].sort((a, b) => momentos[a.id] - momentos[b.id])) {
    // (de um vídeo longo, o pedaço que a IA viu na miniatura)
    const mi = m.video && (m.dur ?? 0) > 8 ? Math.max(0, Math.min(m.dur! - 5, Math.max(1, m.dur! * 0.1) - 1)) : 0
    if (await soltarDaIA(Math.max(ini, Math.min(momentos[m.id], fim - 1)), m.id, 0, { mudo: true, mi })) n++
  }
  return { n, erro }
}

/** Começo da fala mais longa onde cabe a duração sem encostar em mídia da Camada 1 nem nas já escolhidas. */
function lugarLivre(dur: number, cols: ColocacaoIA[]): number {
  const { items, fontes, fps, ranges, edDur } = trechosAgora()
  const ocup = [...insFaixas(items, fontes, ranges, edDur, fps, 0).map((f) => [f.a, f.b]), ...cols.map((c) => [c.ini, c.ini + durDe(c.id)])]
  const livre = (a: number) => !ocup.some(([x, y]) => a < y && a + dur > x)
  const falas = falasParaIA().sort((p, q) => q.fim - q.ini - (p.fim - p.ini))
  return falas.find((f) => livre(f.ini))?.ini ?? 0
}
