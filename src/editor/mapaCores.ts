// Qual das cores pinta cada ponto de um desenho. O desenho é refeito, pequeno, trocando uma cor de cada vez: a que mais muda o ponto é a dele.
// Assim o clique num elemento sabe qual cor abrir, e a cor mostra onde ela está, sem que nenhum modelo precise contar o que pinta com o quê.
import { contraste } from '../core/kits'
import { hexDe } from './corHex'

/** O quanto uma cor difere da outra no canal em que mais difere (0 a 255). */
export const distancia = (a: string, b: string) => Math.max(...[1, 3, 5].map((i) => Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16))))
/** As primeiras `n` cores da lista que dá para distinguir umas das outras. */
export const variadas = (cores: readonly string[], n: number): string[] =>
  cores.map((c) => c.toLowerCase()).reduce<string[]>((l, c) => (l.length >= n || l.some((x) => distancia(x, c) < 24) ? l : [...l, c]), [])

const PROVAS = Array.from({ length: 12 }, (_, h) => [0.35, 0.7, 1].flatMap((s) => [0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1].map((v) => hexDe({ h: h * 30, s, v })))).flat()
/** Uma cor de brilho parecido e bem diferente desta: o desenho continua o mesmo (o claro e o escuro dele não se invertem), e dá para ver o que ela pinta. */
export function corDeProva(cor: string): string {
  const nota = (p: string) => distancia(cor, p) / 255 - 0.5 * (contraste(cor, p) - 1)
  return PROVAS.reduce((a, b) => (nota(b) > nota(a) ? b : a))
}

export interface MapaCores {
  w: number
  h: number
  /** Quanto cada cor pesa em cada ponto (0 a 255). */
  pesos: Uint8Array[]
}
/** `base` = os pontos do desenho; `provas` = os dele com cada cor trocada, e o quanto a de prova difere da de verdade. */
export function mapear(w: number, h: number, base: ArrayLike<number>, provas: { d: ArrayLike<number>; longe: number }[]): MapaCores {
  const pesos = provas.map(({ d, longe }) => {
    const p = new Uint8Array(w * h)
    for (let i = 0, j = 0; i < p.length; i++, j += 4) {
      const x = Math.max(Math.abs(d[j] - base[j]), Math.abs(d[j + 1] - base[j + 1]), Math.abs(d[j + 2] - base[j + 2]))
      p[i] = Math.min(255, (x * 255) / Math.max(1, longe))
    }
    return p
  })
  return { w, h, pesos }
}

/** Uma cor com menos que isto num ponto não é a dele (é só um reflexo dela). */
const MINIMO = 26
/** A cor (0, 1, 2…) que mais pesa numa área, fora as `menos`. -1 = nenhuma: ali há uma foto, a logo ou uma cor que é do próprio desenho. */
export function corDaArea({ w, h, pesos }: MapaCores, x0: number, y0: number, x1: number, y1: number, menos: number[] = []): number {
  const [a, b] = [Math.max(0, Math.floor(x0)), Math.min(w - 1, Math.floor(x1))]
  const [c, d] = [Math.max(0, Math.floor(y0)), Math.min(h - 1, Math.floor(y1))]
  if (b < a || d < c) return -1
  let melhor = -1
  let maior = 0
  pesos.forEach((p, n) => {
    if (menos.includes(n)) return
    let s = 0
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) s += p[y * w + x]
    if (s > maior) [melhor, maior] = [n, s]
  })
  // (numa área grande, um texto fino pesa pouco na média: basta ele estar ali)
  return maior / ((b - a + 1) * (d - c + 1)) >= (menos.length ? 2 : MINIMO) ? melhor : -1
}
/** A cor deste ponto (frações do quadro). */
export const corEm = (m: MapaCores, x: number, y: number) => (x < 0 || y < 0 || x > 1 || y > 1 ? -1 : corDaArea(m, x * m.w - 1, y * m.h - 1, x * m.w + 1, y * m.h + 1))

/** O escuro que cobre tudo, menos o que esta cor pinta: os pontos (RGBA) de uma folha do tamanho do mapa. */
export function focoDe({ w, h, pesos }: MapaCores, n: number, forca = 0.74): Uint8ClampedArray<ArrayBuffer> {
  const p = pesos[n]
  // (uma cor que só tinge de leve também precisa aparecer: vale o quanto ela pesa onde mais pesa)
  let pico = 1
  for (const x of p) if (x > pico) pico = x
  const d = new Uint8ClampedArray(w * h * 4)
  for (let i = 0, j = 0; i < p.length; i++, j += 4) {
    const k = Math.min(1, p[i] / (pico * 0.62))
    d[j] = 8
    d[j + 1] = 6
    d[j + 2] = 22
    d[j + 3] = 255 * forca * (1 - k * k * (3 - 2 * k))
  }
  return d
}
/** Esta cor aparece em algum lugar? (o destaque de um modelo pode não ter entrado ainda) */
export const aparece = ({ pesos }: MapaCores, n: number) => {
  let q = 0
  for (const x of pesos[n]) if (x >= MINIMO && ++q > 12) return true
  return false
}
