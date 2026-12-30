// "Outros idiomas" (Finalização): o pedido inteiro de um idioma. Primeiro as falas (a legenda, em legendasIA.ts, ou a voz, em dublagem.ts); depois
// o que está escrito na tela (motions, letterings, a abertura e o encerramento), que é o que este arquivo traduz. Vai para a função "textos-ia"
// como uma lista de textos soltos, e o pedido explica que não são legendas. Junto de cada motion vai o que a voz ou a legenda diz naquele idioma
// enquanto ele está na tela: os dois usam as mesmas palavras. O que volta fica em telaTraduzida.ts, preso ao texto original.
import { create } from 'zustand'
import { MO_TPL, type Motion } from '../core/motion'
import { arrumarTela, textosDoModelo, textosDoMotion, type MapaTela, type TextoTela } from '../core/telaIdiomas'
import { src2ed } from '../core/trechos'
import { trechoVinheta } from '../core/vinheta'
import { trechosDoVideo } from './agora'
import { dublagem, falasDubladas, faltaDublar } from './dubEstado'
import { dublar, parouDublagem, useDublar } from './dublagem'
import { quadroFinal } from './enquadramento'
import { faltaTraduzir, traduzir, useLegIA } from './legendasIA'
import { baseDaTraducao, blocosTraduzidos, idiomaDe, useTraducoes } from './legendasIdiomas'
import { moTEstatico } from './motionDesenho'
import { ehVertical, useEditor } from './store'
import { faltaTela, porTela, situarNoIdioma, textosDaTela, useTela } from './telaTraduzida'
import { emFila, juntar, pedirTexto, plural, sobreVideo } from './textosIA'
import { NOME_LADO } from './vinhetas'
import { temDesenho } from './vinhetaDesenho'

// ---------- onde cada texto está ----------

export interface NaOrdem {
  /** O que ele é: "Lista", "Abertura". */
  que: string
  ts: TextoTela[]
  /** Quando entra (s do vídeo editado) e quanto fica. */
  x: number
  dur: number
  m?: Motion
}
/** Os motions, a abertura e o encerramento, na ordem do vídeo, com os textos de `quais`. Um que se repete fica só no primeiro. */
function naOrdem(quais: TextoTela[]): NaOrdem[] {
  const { motions, vinhetas } = useEditor.getState()
  const { ranges, edDur } = trechosDoVideo()
  const falta = new Map(quais.map((t) => [t.o, t]))
  const todos: NaOrdem[] = [
    ...vinhetas.filter(temDesenho).flatMap((v) => {
      const r = trechoVinheta(ranges, v.lado)
      return r ? [{ que: NOME_LADO[v.lado], ts: textosDoModelo(v.modelo), x: r.acc, dur: r.e - r.s }] : []
    }),
    ...motions.map((m) => ({ que: MO_TPL[m.tpl].n, ts: textosDoMotion(m.tpl, m.campos), x: src2ed(ranges, edDur, m.srcT), dur: m.dur, m })),
  ].sort((a, b) => a.x - b.x)
  return todos.flatMap((g) => {
    // (o mesmo texto duas vezes no motion)
    const ts = [...new Set(g.ts.flatMap((t) => falta.get(t.o) ?? []))]
    for (const t of ts) falta.delete(t.o)
    return ts.length ? [{ ...g, ts }] : []
  })
}
/** Tudo o que está escrito na tela, na ordem do vídeo. */
export const textosNoVideo = (quais = textosDaTela()) => naOrdem(quais)
/** O instante do vídeo, nesta voz, em que ele já apareceu inteiro. */
export function instanteDoTexto({ x, dur, m }: NaOrdem, dub: string | null): number {
  const video = trechosDoVideo()
  return x + (m ? moTEstatico(situarNoIdioma(m, video, dub), quadroFinal(ehVertical(video.fontes))) : dur * 0.6)
}

// ---------- o que vai para a IA ----------

/** Os textos de um motion (ou da abertura): vão sempre juntos. */
export interface GrupoTela {
  /** O que ele é: "Lista", "Abertura". */
  que: string
  ts: TextoTela[]
  /** O que se ouve (ou se lê na legenda) enquanto ele está na tela, já no outro idioma. */
  dito: string
}
/** Quanto do que é dito vai junto de cada um, e a folga de antes e de depois (s). */
const DITO_MAX = 260
const FOLGA = 0.8

/** O que o vídeo diz neste idioma, no tempo dele: a voz dublada ou, sem ela, a legenda. */
function falasNo(id: string, voz: boolean): { t: string; a: number }[] {
  if (voz && dublagem(id)) return falasDubladas(id).flatMap((f) => f.ws)
  const trad = useTraducoes.getState().lista.find((x) => x.id === id)
  if (!trad) return []
  const { items, fontes, ranges, edDur } = trechosDoVideo()
  return blocosTraduzidos(items, fontes, trad, 2).flatMap((b) => b.l.flat().map((w) => ({ t: w.t, a: src2ed(ranges, edDur, w.s) }))).sort((p, q) => p.a - q.a)
}
/** Os textos que faltam neste idioma, na ordem do vídeo. Um que se repete vai uma vez só. */
export function gruposDaTela(id: string, voz: boolean): GrupoTela[] {
  const falta = faltaTela(id)
  const falas = falta.length ? falasNo(id, voz) : []
  const cola = idiomaDe(id).tipo === 'letras' ? '' : ' '
  return naOrdem(falta).map(({ que, ts, x, dur, m }) => {
    const dele = m ? falas.filter((w) => w.a > x - FOLGA && w.a < x + dur + FOLGA).map((w) => w.t).join(cola) : ''
    return { que, ts, dito: dele.length > DITO_MAX ? dele.slice(0, DITO_MAX) + '…' : dele }
  })
}

/** O que cabe num pedido: as letras dos textos e as do que acompanha cada grupo (o pedido inteiro tem até 6.000). */
const LOTE_LETRAS = 3000
const LOTE_JUNTO = 2600
const PEDIDO_MAX = 5900
const letrasDe = (g: GrupoTela) => g.ts.reduce((a, t) => a + t.o.length, 0)
export function lotesDaTela(gs: GrupoTela[]): GrupoTela[][] {
  const out: GrupoTela[][] = []
  let [a, b] = [0, 0]
  for (const g of gs) {
    const [la, lb] = [letrasDe(g), g.que.length + g.dito.length + 14]
    if (!out.length || a + la > LOTE_LETRAS || b + lb > LOTE_JUNTO) {
      out.push([])
      a = b = 0
    }
    out[out.length - 1].push(g)
    a += la
    b += lb
  }
  return out
}
/** Como traduzir o que está escrito na tela (também para a IA que a pessoa conectou). */
export const REGRAS_TELA = [
  '- Cada número é um texto completo. Não reparta uma frase entre dois números nem junte dois.',
  '- O espaço na tela é pouco: escreva curto e direto, como num título desse idioma, do mesmo tamanho do original ou menor.',
  '- *asteriscos* marcam a parte em destaque: ponha-os em volta da parte equivalente. ' + '⏎ marca uma quebra de linha: ponha-a no ponto equivalente. Onde o original não tem, não use.',
  '- Ficam como estão: o que está todo em MAIÚSCULAS (traduzido, também em maiúsculas), @perfis, endereços, emojis, nomes de pessoas e marcas.',
  '- Números em algarismos de 0 a 9, com a pontuação e as abreviações desse idioma (“12 mil” em inglês é “12K”).',
  '- Ponto final só onde o original tem. Um texto que já está nesse idioma volta igual.',
]
/** Os textos numerados e o pedido em frases. */
export function pedidoDaTela(gs: GrupoTela[], id: string): { falas: { n: number; t: string }[]; pedido: string } {
  const ts = gs.flatMap((g) => g.ts)
  const { n: nome, para } = idiomaDe(id)
  let k = 0
  const onde = gs.map((g) => {
    const [de, ate] = [k + 1, (k += g.ts.length)]
    return (de === ate ? de : de + ' a ' + ate) + ': ' + g.que + (g.dito && ' — “' + g.dito + '”')
  })
  const soUma = ts.flatMap((t, i) => (t.uma ? [i + 1] : []))
  const pedido = juntar(
    'Desta vez não são legendas: são os textos escritos na tela do vídeo (títulos, listas, números, rótulos e botões das animações e da abertura).',
    'Traduza para: ' + (para ?? nome.toLowerCase()) + '.',
    ...REGRAS_TELA,
    soUma.length > 0 && '- Têm de continuar sendo uma palavra só: ' + soUma.join(', ') + '.',
    'Onde cada um aparece e, entre aspas, o que o vídeo diz nessa hora, já traduzido (use as mesmas palavras para as mesmas ideias):',
    ...onde,
  )
  const sobre = sobreVideo()
  const resta = PEDIDO_MAX - pedido.length - 1
  return { falas: ts.map((t, i) => ({ n: i + 1, t: t.o })), pedido: sobre && resta > 200 ? pedido + '\n' + sobre.slice(0, resta) : pedido }
}

// ---------- o pedido inteiro ----------

export interface PedidoIdiomas {
  voz: boolean
  /** Os que ainda não tinham as falas: até o fim, não há o que ver deles. */
  novos: string[]
  /** O que está sendo feito agora, em frase. */
  txt: string
  /** Quanto já andou de cada idioma (0 a 1): as falas e, depois delas, os textos da tela. */
  pcts: Record<string, number>
}
interface Estado {
  indo: PedidoIdiomas | null
  /** O que deu errado nos textos da tela. */
  erro: string
}
const VAZIO: Estado = { indo: null, erro: '' }
/** Quanto do andamento de um idioma é das falas, quando ele também tem textos da tela (a voz leva bem mais que a legenda). */
const PESO = { voz: 0.8, legenda: 0.55 }
const FAZENDO_TELA = 'Traduzindo os textos da tela…'
export const useTelaIA = create<Estado>(() => VAZIO)
const EST = useTelaIA.getState
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useTelaIA.setState(VAZIO)
})
import.meta.hot?.dispose(semEd)

/** Traduz os textos da tela que faltam nestes idiomas, todos numa fila só. Cada resposta já entra no vídeo. Devolve o que deu errado. */
async function traduzirTela(ids: string[], voz: boolean, vale: () => boolean, andou: (id: string, pct: number) => void): Promise<string> {
  const lotes = ids.flatMap((id) => lotesDaTela(gruposDaTela(id, voz)).map((gs) => ({ id, gs })))
  const feitos = new Map(ids.map((id) => [id, 0]))
  const andar = (p: number) => {
    for (const id of ids) andou(id, feitos.get(id) === lotes.filter((l) => l.id === id).length ? 1 : Math.min(0.97, p))
  }
  const { erro } = await emFila(lotes, ({ gs }) => 5 + gs.reduce((a, g) => a + letrasDe(g), 0) / 150, andar, async ({ id, gs }) => {
    const { falas, pedido } = pedidoDaTela(gs, id)
    const r = await pedirTexto<{ legendas?: { n: number; t: string }[] }>({ acao: 'traduzir', falas, pedido })
    if (!vale()) return
    const novas: MapaTela = {}
    for (const { n, t } of r.legendas ?? []) {
      const o = falas[n - 1]?.t
      const pronto = o && t ? arrumarTela(t, o) : ''
      if (pronto) novas[o] = pronto
    }
    porTela(id, novas)
    feitos.set(id, feitos.get(id)! + 1)
  })
  const n = ids.reduce((a, id) => a + faltaTela(id).length, 0)
  return n ? erro || plural(n, 'texto da tela ficou', 'textos da tela ficaram') + ' sem tradução. Peça de novo.' : ''
}

/** As falas que faltam num idioma, do jeito pedido. */
export function faltaFalas(id: string, voz: boolean): number {
  const { items, fontes } = useEditor.getState()
  return voz ? faltaDublar(id).length : faltaTraduzir(baseDaTraducao(items, fontes), id).length
}
/** Ainda há o que fazer neste idioma? */
export const faltaIdioma = (id: string, voz: boolean) => faltaFalas(id, voz) > 0 || (useTela.getState().on && faltaTela(id).length > 0)
/** Faz os idiomas: o que falta das falas e, com elas prontas, o que falta do que está escrito na tela. */
export async function fazerIdiomas(ids: string[], voz: boolean) {
  if (EST().indo) return
  const { token } = useEditor.getState()
  const vale = () => useEditor.getState().token === token
  const semFalas = ids.filter((id) => faltaFalas(id, voz))
  const daTela = useTela.getState().on ? ids.filter((id) => faltaTela(id).length) : []
  if (!semFalas.length && !daTela.length) return
  const peso = (id: string) => (!semFalas.includes(id) ? 0 : daTela.includes(id) ? PESO[voz ? 'voz' : 'legenda'] : 1)
  /** (o andamento nunca volta) */
  const andar = (novos: Record<string, number>, txt?: string) => {
    if (vale()) useTelaIA.setState(({ indo }) => ({ indo: indo && { ...indo, txt: txt || indo.txt, pcts: Object.fromEntries(Object.entries(indo.pcts).map(([id, p]) => [id, Math.max(p, novos[id] ?? 0)])) } }))
  }
  // (o erro do pedido anterior)
  if (voz) useDublar.setState({ erro: '', idiomas: {} })
  else useLegIA.setState({ erro: null, idiomas: {} })
  useTelaIA.setState({ indo: { voz, novos: semFalas, txt: !semFalas.length ? FAZENDO_TELA : voz ? 'Copiando a voz…' : 'Traduzindo as legendas…', pcts: Object.fromEntries(ids.map((id) => [id, 0.01])) }, erro: '' })
  const dasFalas = (idiomas: Record<string, { pct: number }>, txt?: string) => andar(Object.fromEntries(Object.entries(idiomas).map(([id, x]) => [id, peso(id) * x.pct])), txt)
  const soltar = voz ? useDublar.subscribe((s) => s.indo && dasFalas(s.idiomas, s.indo.txt)) : useLegIA.subscribe((s) => s.indo && dasFalas(s.idiomas))
  let erro = ''
  try {
    if (semFalas.length) {
      await (voz ? dublar(semFalas) : traduzir(semFalas))
      if (!vale() || (voz && parouDublagem())) return
    }
    const quais = daTela.filter((id) => !faltaFalas(id, voz))
    // (o que não vai adiante, porque deu errado ou não tem mais nada, já acabou)
    andar(Object.fromEntries(ids.map((id) => [id, quais.includes(id) ? peso(id) : 1])), quais.length ? FAZENDO_TELA : '')
    if (quais.length) erro = await traduzirTela(quais, voz, vale, (id, p) => andar({ [id]: peso(id) + (1 - peso(id)) * p }))
  } catch (e) {
    erro = (e as Error).message || 'A Zivo IA não respondeu.'
  } finally {
    soltar()
    if (vale()) useTelaIA.setState({ indo: null, erro })
  }
}

/** O andamento de um pedido, das falas aos textos da tela, para o botão e para a barra do alto (null = parado). */
export function useIdiomasIndo(): { txt: string; pct: number } | null {
  const indo = useTelaIA((s) => s.indo)
  const dub = useDublar((s) => s.indo)
  const leg = useLegIA((s) => (s.indo?.fn === 'traduzir' ? s.indo.pct : null))
  // (a aba Legendas Animadas pede só a legenda, por fora daqui)
  if (!indo) return dub ?? (leg == null ? null : { txt: 'Traduzindo as legendas…', pct: leg })
  const ps = Object.values(indo.pcts)
  return { txt: indo.txt, pct: ps.reduce((a, b) => a + b, 0) / ps.length }
}
