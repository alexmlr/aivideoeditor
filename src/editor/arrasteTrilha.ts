// Arrastar a trilha, na linha do tempo e no desenho da aba Trilha e Efeitos Sonoros: o corpo muda ela de lugar, as pontas cortam, e os
// dois pontos do alto mudam em quanto tempo ela entra e some. Gruda no começo das falas, na agulha e nas pontas do vídeo (com Alt,
// corre solta). O arrasto inteiro é um passo só do desfazer.
import type { PointerEvent as Ponteiro } from 'react'
import { create } from 'zustand'
import { cortarComeco, cortarFim, levarTrilha } from '../core/audio/lugarTrilha'
import { PONTA_MAX } from '../core/audio/sons'
import { trechosAgora } from './agora'
import { semPasso } from './historico'
import { iniciosFalas, marcarImaAgulha } from './irFala'
import { previaAtual } from './previa'
import { pontoPerto } from './snap'
import { agulhaNoVideo, mudarSom, trilhaDe } from './sonsIA'
import { misturaAgora, SR_SONS } from './sonsVideo'
import { useEditor } from './store'

export type ParteTrilha = 'corpo' | 'ini' | 'fim' | 'entra' | 'sai'
/** O que está sendo arrastado e o instante em que grudou (s do vídeo editado). */
export const useArrasteTrilha = create<{ parte: ParteTrilha | ''; ima: number | null }>(() => ({ parte: '', ima: null }))

const decimo = (s: number) => Math.round(s * 10) / 10
type NoVideo = NonNullable<NonNullable<ReturnType<typeof misturaAgora>>['trilha']>

/** O que muda na trilha com a parte dela levada `dx` segundos adiante. `gruda` devolve o ponto em que ela pega, se houver um perto. */
function levada(t: NoVideo, parte: ParteTrilha, dx: number, dur: number, aoFim: boolean, gruda: (x: number) => number | null) {
  if (parte === 'entra') return { muda: { entra: decimo(Math.max(0, Math.min(PONTA_MAX, (t.ate - t.desde) / 2, (t.entra ?? 0) + dx))) }, ima: null }
  if (parte === 'sai') return { muda: { sai: decimo(Math.max(0, Math.min(PONTA_MAX, (t.ate - t.desde) / 2, (t.sai ?? 0) - dx))) }, ima: null }
  if (parte === 'fim') {
    const ima = gruda(t.ate + dx)
    return { muda: cortarFim(t, ima ?? t.ate + dx, dur), ima }
  }
  const x = t.desde + dx
  let ima = gruda(x)
  if (parte === 'ini') return { muda: cortarComeco(t, ima ?? x, SR_SONS), ima }
  let alvo = ima ?? x
  if (!aoFim) {
    // (o bloco gruda pela ponta que estiver mais perto)
    const len = t.ate - t.desde
    const noFim = gruda(x + len)
    if (noFim != null && (ima == null || Math.abs(noFim - x - len) < Math.abs(ima - x))) {
      ima = noFim
      alvo = noFim - len
    }
  }
  return { muda: levarTrilha(t, alvo, dur, aoFim), ima }
}

/** Começa a arrastar. `faixa` = o elemento que vai do começo ao fim do vídeo. Solto sem ter andado, foi um clique. */
export function pegarTrilha(e: Ponteiro<HTMLElement>, parte: ParteTrilha, faixa: HTMLElement, aoClicar?: () => void) {
  e.stopPropagation()
  if (e.button !== 0) return
  const t = misturaAgora()?.trilha
  const larg = faixa.getBoundingClientRect().width
  if (!t || !larg) return
  const el = e.currentTarget
  const { edDur } = trechosAgora()
  const { sons } = useEditor.getState()
  const aoFim = trilhaDe(sons)!.fim == null
  const pontos = [0, edDur, ...t.livre, agulhaNoVideo(), ...iniciosFalas()]
  const x0 = e.clientX
  let andou = false
  el.setPointerCapture(e.pointerId)
  const mover = (ev: PointerEvent) => {
    if (!andou) {
      if (Math.abs(ev.clientX - x0) < 4) return
      andou = true
      previaAtual.p?.pause()
    }
    const { muda, ima } = levada(t, parte, ((ev.clientX - x0) / larg) * edDur, edDur, aoFim, (x) => (ev.altKey ? null : pontoPerto(x, pontos, (7 / larg) * edDur)))
    semPasso(() => mudarSom('trilha', muda))
    marcarImaAgulha(ima)
    useArrasteTrilha.setState({ parte, ima })
  }
  const largar = (ev: PointerEvent) => {
    el.removeEventListener('pointermove', mover)
    el.removeEventListener('pointerup', largar)
    el.removeEventListener('pointercancel', largar)
    marcarImaAgulha(null)
    useArrasteTrilha.setState({ parte: '', ima: null })
    if (!andou) return ev.type === 'pointerup' ? aoClicar?.() : undefined
    const depois = useEditor.getState().sons
    semPasso(() => useEditor.setState({ sons }))
    if (ev.type === 'pointerup') useEditor.setState({ sons: depois })
  }
  el.addEventListener('pointermove', mover)
  el.addEventListener('pointerup', largar)
  el.addEventListener('pointercancel', largar)
}

/** As setas do teclado numa parte da trilha: um décimo de segundo por toque, um segundo com Shift. */
export function teclaTrilha(e: React.KeyboardEvent, parte: ParteTrilha) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  const t = d && misturaAgora()?.trilha
  if (!t) return
  e.preventDefault()
  e.stopPropagation()
  porTrilha(parte, d * (e.shiftKey ? 1 : 0.1))
}
/** Leva uma parte da trilha `dx` segundos adiante. */
export function porTrilha(parte: ParteTrilha, dx: number) {
  const t = misturaAgora()?.trilha
  const s = trilhaDe(useEditor.getState().sons)
  if (t && s) mudarSom('trilha', levada(t, parte, dx, trechosAgora().edDur, s.fim == null, () => null).muda)
}
/** Leva uma ponta da trilha para o instante x do vídeo editado. */
export function levarPonta(ponta: 'ini' | 'fim', x: number) {
  const t = misturaAgora()?.trilha
  if (t) porTrilha(ponta, x - (ponta === 'ini' ? t.desde : t.ate))
}
/** De volta ao padrão: do começo ao fim do vídeo (ou da troca com a abertura), desde a primeira nota. */
export const ocuparVideo = () => mudarSom('trilha', { ini: undefined, fim: undefined, pula: undefined })
