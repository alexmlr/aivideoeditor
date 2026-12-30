// A logo da pessoa nas artes que ela enviou para fazer a abertura: o editor procura sozinho, no computador dela, antes de gastar qualquer coisa. Ela
// confirma, ajusta ou diz que não é; o que ficar vale para as aberturas que a Zivo IA criar (criacaoArte.ts).
import { create } from 'zustand'
import type { LogoAchada } from '../core/arteAbertura'
import { quantasDeCada } from '../core/pedidoKit'
import { imagemDaRef, porLogoNaRef, useCriacao, type Ref } from './criacaoKit'
import { guardarLogo, lerLogo, srcDaLogo, type LogoLida } from './logoArte'

/** Quantas artes ainda estão sendo olhadas. */
export const useProcura = create<{ n: number }>(() => ({ n: 0 }))
const olhando = new Set<number>()

export const achada = async (l: LogoLida, por: LogoAchada['por']): Promise<LogoAchada> => ({ logo: await guardarLogo(l), area: l.area, por, solta: l.solta, usar: por === 'talvez' ? null : true })
/** Procura nas que ainda não foram olhadas, uma por vez. Só a primeira que tiver uma logo é a da pessoa. */
export async function procurarLogos() {
  const novas = useCriacao.getState().refs.filter((r) => r.logo === undefined && !r.video && !olhando.has(r.id))
  if (!novas.length) return
  for (const r of novas) olhando.add(r.id)
  useProcura.setState((s) => ({ n: s.n + novas.length }))
  for (const r of novas) {
    try {
      const l = await lerLogo(imagemDaRef(r))
      const a = l && (await achada(l, l.certeza ?? 'talvez'))
      // (a pessoa pode ter tirado a arte, ou mostrado a logo, enquanto isso)
      const { refs } = useCriacao.getState()
      if (refs.find((x) => x.id === r.id)?.logo === undefined) porLogoNaRef(r.id, a && { ...a, usar: a.usar && !refs.some((x) => x.logo?.usar) })
    } catch {
      // (não deu para olhar esta: a pessoa ainda pode mostrar onde ela está)
      porLogoNaRef(r.id, null)
    } finally {
      olhando.delete(r.id)
      useProcura.setState((s) => ({ n: s.n - 1 }))
    }
  }
}

const numero = (v: unknown, max: number) => (typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(max, v)) : null)
/** A que a Zivo IA viu e o editor não: ela diz em qual imagem e em que retângulo (de 0 a 1000), e o recorte é feito aqui, com os pontos da arte. */
export async function logoDaIA(refs: readonly Ref[], j: unknown): Promise<LogoAchada | null> {
  const o = (j ?? {}) as Record<string, unknown>
  const [x0, y0, x1, y1] = ['x0', 'y0', 'x1', 'y1'].map((k) => numero(o[k], 1000))
  const r = o.tem === true && refs.find((x) => !x.video && imagemNoPedido(refs, x) === o.imagem)
  if (!r || x0 == null || y0 == null || x1 == null || y1 == null || x1 - x0 < 15 || y1 - y0 < 15) return null
  // (o retângulo dela é aproximado: uma folga, para nenhuma letra sair cortada)
  const f = Math.min(25, Math.max(x1 - x0, y1 - y0) * 0.05)
  const [a, b, c, d] = [Math.max(0, x0 - f), Math.max(0, y0 - f), Math.min(1000, x1 + f), Math.min(1000, y1 + f)]
  try {
    const l = await lerLogo(imagemDaRef(r), { area: { x: a / 1000, y: b / 1000, w: (c - a) / 1000, h: (d - b) / 1000 } })
    if (!l) return null
    const dela = await achada(l, 'ia')
    porLogoNaRef(r.id, dela)
    return dela
  } catch {
    // (as aberturas já foram pagas: sem a logo, elas valem do mesmo jeito)
    return null
  }
}

/** A que ainda existe neste navegador. */
const tem = (r: Ref) => !!r.logo && !!srcDaLogo(r.logo.logo)
/** A arte de onde sai a logo da pessoa. */
export const refDaLogo = (refs: readonly Ref[]) => refs.find((r) => r.logo?.usar && tem(r)) ?? null
/** A que falta ela dizer se é mesmo a logo. */
export const refNaDuvida = (refs: readonly Ref[]) => refs.find((r) => r.logo?.usar === null && tem(r)) ?? null
/** O número da primeira imagem desta arte no pedido (0 = ela não vai). */
export function imagemNoPedido(refs: readonly Ref[], r: Ref): number {
  const n = quantasDeCada(refs)
  const i = refs.indexOf(r)
  return n[i] ? n.slice(0, i).reduce((s, x) => s + x, 0) + 1 : 0
}
