// Marcar palavras do roteiro (Mídias e Motion Graphics) como com um marca-texto: apertar numa palavra e arrastar. A última é pintada só até
// o mouse; ao soltar, o traço fecha nela e a coluna do meio mostra os tipos de motion. As contas são de src/core/marcaTexto.ts.
import type { MouseEvent as EventoMouse } from 'react'
import { comecoMarca, marcadasAte, palavraPerto } from '../core/marcaTexto'
import { useAbaMeio } from './ColunaMeio'
import { marcarPalavras, pedDe, soltarMarcacao, useMotion } from './motionEstado'
import { previaAtual } from './previa'

/** Quanto o mouse anda para o aperto virar marcação (px). Menos que isso é um clique, que só leva a agulha até a fala. */
const FOLGA = 4
/** A essa distância da borda da lista (px), ela rola para mostrar o resto da fala. */
const BORDA = 26

/** O clique que o navegador manda ao soltar o mouse não é um clique na fala. */
function engolirClique() {
  const engole = (e: MouseEvent) => (e.stopPropagation(), e.preventDefault())
  addEventListener('click', engole, { capture: true, once: true })
  setTimeout(() => removeEventListener('click', engole, true))
}

/** No aperto do mouse no texto de uma fala. Com ela esperando as palavras (caixinha "+"), um clique já marca uma. */
export function comecarMarca(e: EventoMouse<HTMLElement>, uid: number) {
  const alvo = e.target as Element
  const espera = useMotion.getState().marcando === uid
  if (e.button !== 0 || alvo.closest('button') || !(espera || alvo.closest('.tx'))) return
  const fala = e.currentTarget.closest<HTMLElement>('.row')!
  const rot = fala.closest<HTMLElement>('.rot')!
  const ws = [...fala.querySelectorAll<HTMLElement>('.tx .w:not(.wc)')]
  const ix = ws.map((w) => Number(w.dataset.w))
  const perto = (x: number, y: number) =>
    palavraPerto(
      ws.map((w, p) => {
        const r = w.getBoundingClientRect()
        return { p, x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }
      }),
      x,
      y,
    )
  const ini = perto(e.clientX, e.clientY)
  if (!ini) return
  e.preventDefault()
  const antes = pedDe(uid)?.sel ?? []
  const { ancora, fica } = comecoMarca(antes.map((i) => ix.indexOf(i)).filter((p) => p >= 0), ini.p, e.ctrlKey || e.metaKey)
  const de = { x: e.clientX, y: e.clientY }
  let em = de
  let marcou = false
  let raf = 0
  let ponta: HTMLElement | null = null

  const pintar = () => {
    if (!marcou) {
      marcou = true
      previaAtual.p?.pause()
      fala.toggleAttribute('data-marca', true)
      document.body.classList.add('marcandotx')
    }
    const w = perto(em.x, em.y)!
    marcarPalavras(uid, marcadasAte(ancora, w.p, fica).map((p) => ix[p]))
    // a palavra em que o mouse está: a tinta vai até ele (para trás, do fim dela até ele)
    const volta = w.p < ancora
    fala.toggleAttribute('data-volta', volta)
    if (ponta !== ws[w.p]) ponta?.style.removeProperty('--tinta')
    ponta = ws[w.p]
    const k = (volta ? w.x1 - em.x : em.x - w.x0) / Math.max(1, w.x1 - w.x0)
    if (w.p === ancora) ponta.style.removeProperty('--tinta')
    else ponta.style.setProperty('--tinta', Math.round(Math.min(1, Math.max(0.15, k)) * 100) + '%')
  }
  // fala maior que a lista: perto da borda, a lista anda junto
  const rolar = () => {
    raf = 0
    const r = rot.getBoundingClientRect()
    const f = fala.getBoundingClientRect()
    const d = em.y < r.top + BORDA && f.top < r.top ? em.y - r.top - BORDA : em.y > r.bottom - BORDA && f.bottom > r.bottom ? em.y - r.bottom + BORDA : 0
    if (!d) return
    rot.scrollTop += Math.max(-14, Math.min(14, d / 3))
    pintar()
    raf = requestAnimationFrame(rolar)
  }
  const mover = (ev: MouseEvent) => {
    // (soltou fora da janela)
    if (!(ev.buttons & 1)) return acabar(true)
    em = { x: ev.clientX, y: ev.clientY }
    if (!marcou && Math.hypot(em.x - de.x, em.y - de.y) < FOLGA) return
    pintar()
    raf ||= requestAnimationFrame(rolar)
  }
  const soltar = () => acabar(true)
  const tecla = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return
    ev.stopPropagation()
    acabar(false)
  }
  const acabar = (vale: boolean) => {
    removeEventListener('mousemove', mover)
    removeEventListener('mouseup', soltar)
    removeEventListener('keydown', tecla, true)
    cancelAnimationFrame(raf)
    if (!marcou) return
    ponta?.style.removeProperty('--tinta')
    fala.removeAttribute('data-marca')
    fala.removeAttribute('data-volta')
    document.body.classList.remove('marcandotx')
    engolirClique()
    // Esc no meio: volta ao que estava marcado
    if (!vale) return marcarPalavras(uid, antes)
    useAbaMeio.setState({ aba: 'motion' })
    soltarMarcacao(uid)
  }
  addEventListener('mousemove', mover)
  addEventListener('mouseup', soltar)
  addEventListener('keydown', tecla, true)
  if (espera) pintar()
}
