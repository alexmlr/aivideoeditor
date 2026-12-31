// "Cortes para Reels e Shorts" (Finalização): a IA lê a fala do vídeo pronto e escolhe os momentos que funcionam sozinhos; cada um vira um vídeo em pé,
// com a janela seguindo o rosto de quem fala. Só o texto das falas sobe; o recorte e a exportação são feitos no computador da pessoa
// (exportar/clipe.ts). As contas estão em core/clipes.ts.
import { create } from 'zustand'
import { andarPonta, caminhoDaJanela, escolherClipes, limitesDoClipe, recortar, type AjustesClipe, type Clipe, type LugarNoClipe, type MotionNoClipe, type PassoJanela, type TrechoIA } from '../core/clipes'
import { pontoDe } from '../core/publicar'
import type { Trechos } from '../core/vinheta'
import { trechosDaGravacao } from './agora'
import { quadroFinal } from './enquadramento'
import { LOTE_CORTES } from './estimativaIA'
import { comTempo, falasDaGravacao } from './falasVideo'
import { andamento } from './funcaoIA'
import { rostoAoLongo } from './rostos'
import { ehVertical, useEditor, type FonteVideo } from './store'
import { juntar, letras, pedirTexto, sobreVideo } from './textosIA'

export type DurClipe = 'curto' | 'medio' | 'longo'
export const DURACOES: { id: DurClipe; n: string; min: number; max: number }[] = [
  { id: 'curto', n: 'Até 30 s', min: 12, max: 30 },
  { id: 'medio', n: '30 a 60 s', min: 28, max: 60 },
  { id: 'longo', n: '60 a 90 s', min: 55, max: 90 },
]
const faixaDe = (dur: DurClipe) => DURACOES.find((x) => x.id === dur)!
/** Quantos vídeos curtos desta duração cabem no vídeo, sem repetir um momento. */
export const quantosCabem = (dur: DurClipe) => Math.max(1, Math.floor(trechosDaGravacao().edDur / faixaDe(dur).min))

export interface EstadoClipes {
  dur: DurClipe
  quantos: number
  /** O que a pessoa quer que a IA procure. */
  procurar: string
  /** A janela segue o rosto (senão, fica no meio). */
  seguir: boolean
  legendas: boolean
  /** O gancho escrito no alto, no começo. */
  gancho: boolean
  lista: Clipe[]
  /** Os que a pessoa desmarcou: não são exportados. */
  fora: string[]
  /** O que está aberto na prévia. */
  ver: string | null
  /** Com a lista pronta, a pessoa foi procurar outros. */
  procurando: boolean
  /** Na última busca vieram menos do que ela pediu: quantos ela pediu e quantos vieram. */
  poucos: [number, number] | null
  indo: number | null
  erro: string
}
const VAZIO = { lista: [], fora: [], ver: null, procurando: false, poucos: null, indo: null, erro: '' }
export const useClipes = create<EstadoClipes>(() => ({ dur: 'medio', quantos: 5, procurar: '', seguir: true, legendas: true, gancho: true, ...VAZIO }))
const EST = useClipes.getState
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useClipes.setState({ ...VAZIO, procurar: '' })
})
import.meta.hot?.dispose(semEd)

/** Onde o clipe está agora no vídeo sem a abertura (null = foi cortado). */
export function limitesAgora(c: Clipe): [number, number] | null {
  const { fontes, ranges, edDur } = trechosDaGravacao()
  return limitesDoClipe(c, fontes, ranges, edDur)
}

/** O vídeo é curto demais para ter vídeos curtos dentro dele. */
export const curtoDemais = () => trechosDaGravacao().edDur < DURACOES[0].min * 1.5

/** A IA escolhe os momentos. Com a lista já feita, os novos entram depois dos que estão nela. */
export async function acharMomentos() {
  if (EST().indo != null) return
  const { token, fontes } = useEditor.getState()
  const falas = falasDaGravacao()
  if (!falas.length) return
  const { dur, procurar, lista: antes } = EST()
  const quantos = Math.min(EST().quantos, quantosCabem(dur))
  const comLugar = (cs: Clipe[]) =>
    cs.flatMap((c) => {
      const lim = limitesAgora(c)
      return lim ? [lim] : []
    })
  const jaTem = comLugar(antes)
  const total = trechosDaGravacao().edDur
  const faixa = faixaDe(dur)
  const novos: Clipe[] = []
  useClipes.setState({ indo: 0.03, erro: '' })
  const parar = andamento((8 + letras(falas) / 900) * Math.ceil(quantos / LOTE_CORTES), (indo) => useClipes.setState({ indo }))
  try {
    // (muitos vão em pedidos seguidos: cada um sabe o que já foi escolhido)
    while (novos.length < quantos) {
      const n = Math.min(LOTE_CORTES, quantos - novos.length)
      const r = await pedirTexto<{ cortes: TrechoIA[] }>({
        acao: 'cortes',
        falas: comTempo(falas),
        pedido: juntar(
          'Quantos cortes: ' + n + '.',
          'Duração de cada corte: de ' + Math.min(faixa.min, Math.round(total * 0.5)) + ' a ' + Math.min(faixa.max, Math.round(total)) + ' segundos.',
          !!procurar.trim() && 'O que o criador quer nos cortes: ' + procurar.trim(),
          jaTem.length > 0 && 'Estes trechos o criador já tem; escolha outros: ' + jaTem.map(([a, b]) => 'de ' + Math.round(a) + ' a ' + Math.round(b) + ' s').join(', ') + '.',
          sobreVideo(),
        ),
      }).catch((e) => {
        // (o que já veio continua valendo)
        if (!novos.length) throw e
        return { cortes: [] }
      })
      if (useEditor.getState().token !== token) return
      const mais = escolherClipes(r.cortes ?? [], falas, fontes, faixa, n, () => crypto.randomUUID().slice(0, 8), jaTem)
      novos.push(...mais)
      jaTem.push(...comLugar(mais))
      // (veio menos do que o pedido: não há outro que funcione sozinho)
      if (mais.length < n) break
    }
    if (!novos.length) throw new Error('A Zivo IA não achou ' + (jaTem.length ? 'outro' : 'um') + ' trecho que funcione sozinho neste vídeo. Tente outra duração ou diga o que procurar.')
    useClipes.setState((s) => ({ lista: [...s.lista, ...novos], ver: novos[0].id, procurando: false, poucos: novos.length < quantos ? [quantos, novos.length] : null }))
  } catch (e) {
    if (useEditor.getState().token === token) useClipes.setState({ erro: (e as Error).message || 'A Zivo IA não respondeu.' })
  } finally {
    parar()
    if (useEditor.getState().token === token) useClipes.setState({ indo: null })
  }
}
export const marcarClipe = (id: string) => useClipes.setState((s) => ({ fora: s.fora.includes(id) ? s.fora.filter((x) => x !== id) : [...s.fora, id] }))
export const tirarClipe = (id: string) => useClipes.setState((s) => ({ lista: s.lista.filter((c) => c.id !== id), fora: s.fora.filter((x) => x !== id), ver: s.ver === id ? null : s.ver }))
export const mudarClipe = (id: string, p: Partial<Pick<Clipe, 'titulo' | 'gancho'>>) => useClipes.setState((s) => ({ lista: s.lista.map((c) => (c.id === id ? { ...c, ...p } : c)) }))

// ---------- os gráficos de cada um ----------
const comAjustes = (c: Clipe, fn: (a: AjustesClipe) => AjustesClipe): Clipe => {
  const cheios = Object.entries(fn(c.ajustes ?? {})).filter(([, v]) => v && Object.keys(v).length)
  return { ...c, ajustes: cheios.length ? (Object.fromEntries(cheios) as AjustesClipe) : undefined }
}
const mudarUm = (id: string, fn: (a: AjustesClipe) => AjustesClipe) => useClipes.setState((s) => ({ lista: s.lista.map((c) => (c.id === id ? comAjustes(c, fn) : c)) }))
/** O que muda num motion só neste vídeo curto (null = ele volta a ser como no vídeo). */
export const ajustarMotion = (id: string, motion: string, p: Partial<MotionNoClipe> | null) =>
  mudarUm(id, (a) => {
    const { [motion]: antes, ...outros } = a.motions ?? {}
    const novo = p && Object.fromEntries(Object.entries({ ...antes, ...p }).filter(([, v]) => v !== undefined))
    return { ...a, motions: novo && Object.keys(novo).length ? { ...outros, [motion]: novo } : outros }
  })
/** O lugar e o tamanho da legenda ou da frase do alto neste vídeo curto (null = os de sempre). */
export const porNoLugar = (id: string, k: 'legenda' | 'gancho', l: LugarNoClipe | null) => mudarUm(id, (a) => ({ ...a, [k]: l ?? undefined }))
/** O mesmo lugar em todos. */
export const lugarEmTodos = (k: 'legenda' | 'gancho', l: LugarNoClipe | null) => useClipes.setState((s) => ({ lista: s.lista.map((c) => comAjustes(c, (a) => ({ ...a, [k]: l ?? undefined }))) }))

/** Uma fala a mais ou a menos numa das pontas (só pergunta, sem mudar nada: dá para fazer?). */
export function ajustarPonta(c: Clipe, ponta: 'de' | 'ate', dir: -1 | 1, soVer = false): boolean {
  const onde = limitesAgora(c)
  const falas = falasDaGravacao()
  const n = onde && andarPonta(falas, onde, ponta, dir)
  if (!n) return false
  if (soVer) return true
  const { fontes } = useEditor.getState()
  const [a, b] = n
  useClipes.setState((s) => ({ lista: s.lista.map((x) => (x.id === c.id ? { ...x, de: pontoDe(fontes, falas[a].T[0]), ate: pontoDe(fontes, falas[b].T[1]) } : x)) }))
  return true
}

// ---------- o vídeo do clipe ----------
export type CenaClipe = Trechos & { fontes: FonteVideo[] }
/** O pedaço do vídeo que é dele, como um vídeo à parte. */
export function cenaDoClipe([x0, x1]: [number, number]): CenaClipe {
  const { fontes, ranges } = trechosDaGravacao()
  return { fontes, ...recortar(ranges, x0, x1) }
}
/** Quanto da largura do vídeo cabe na tela em pé (1 = ele já é em pé). */
export function larguraJanela(fontes: FonteVideo[]): number {
  const { w, h } = quadroFinal(ehVertical(fontes))
  return Math.min(1, (h * 9) / 16 / w)
}
const caminhos = new WeakMap<object, Map<string, Promise<PassoJanela[]>>>()
/** O caminho da janela neste clipe. Olhar os rostos leva um instante; fica guardado enquanto os cortes forem os mesmos. */
export function janelaDoClipe(lim: [number, number], seguir: boolean): Promise<PassoJanela[]> {
  const { fontes, ranges } = trechosDaGravacao()
  const larg = larguraJanela(fontes)
  if (!seguir || larg >= 1) return Promise.resolve([{ t: 0, x: 0.5, leva: 0 }])
  let m = caminhos.get(ranges)
  if (!m) caminhos.set(ranges, (m = new Map()))
  const k = lim.map((x) => x.toFixed(2)).join() + fontes.map((f) => [f.enq.z, f.enq.ox, f.enq.oy, f.enq.r ?? 0].join()).join('|')
  let p = m.get(k)
  if (!p) {
    p = rostoAoLongo(cenaDoClipe(lim)).then((am) => caminhoDaJanela(am, larg))
    m.set(k, p)
  }
  return p
}
