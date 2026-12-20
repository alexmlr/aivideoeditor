// Clicar numa fala (na Decupagem e na Inserção de Mídias): leva a agulha ao começo dela.
import { inicioFala } from '../core/cortes'
import type { Fala } from '../core/tipos'
import { trechosAgora } from './agora'
import { previaAtual } from './previa'

/** Começo da fala i na versão cortada. */
function comecoFala(i: number) {
  const { items, fontes, fps, ranges } = trechosAgora()
  const it = items[i] as Fala | undefined
  return !it || it.start == null ? null : (inicioFala(it, fontes, ranges, fps) ?? it.start)
}

/** Leva a agulha ao começo da fala i (versão cortada), sem começar a tocar. */
export function irParaFala(i: number) {
  const s = comecoFala(i)
  if (s != null) previaAtual.p?.irPara(s)
}

// ponteiro parado um instante sobre uma fala: a prévia já busca o quadro dela, e o clique responde na hora
let mira = 0
let mirada = -1
export function mirarFala(i: number) {
  if (mirada === i) return
  clearTimeout(mira)
  mirada = i
  const p = previaAtual.p
  mira = window.setTimeout(() => {
    const s = comecoFala(i)
    if (s != null) previaAtual.p?.mirar(s)
  }, p && !p.paused ? 140 : 60)
}
export const largarMira = () => {
  clearTimeout(mira)
  mirada = -1
}
