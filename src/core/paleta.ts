// As cores que mais aparecem numa imagem, medidas nos pixels: a IA vê o arquivo da pessoa, mas acerta os tons exatos com esta lista.

export interface CorMedida {
  cor: string
  /** A parte da imagem que ela ocupa (0 a 1). */
  parte: number
}
type Tom = [number, number, number]
interface Grupo {
  c: Tom
  n: number
}
const hex = (c: Tom) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
// (o olho percebe mais a diferença no verde)
const longe = (a: Tom, b: Tom) => Math.sqrt(2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2) / 3
/** Quanto a cor é viva (0 = cinza ou preto). */
const viva = (c: Tom) => {
  const [a, b] = [Math.max(...c), Math.min(...c)]
  return a ? ((a - b) / a) * (a / 255) : 0
}

const tom = (cor: string) => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16)) as Tom
/** Abaixo desta distância, duas cores contam a mesma coisa (dois tons de pele, dois verdes). */
const PARECIDAS = 60
/** As que mais dão a cara do vídeo, para mostrar: as vivas antes das comuns (a pele, a parede e o preto são de qualquer vídeo), e sem repetir. */
export function coresDaCara(cores: CorMedida[], n = 4): string[] {
  const peso = ({ cor, parte }: CorMedida) => viva(tom(cor)) * Math.sqrt(parte)
  const ficam: string[] = []
  for (const { cor } of [...cores].sort((a, b) => peso(b) - peso(a)))
    if (ficam.length < n && ficam.every((c) => longe(tom(c), tom(cor)) > PARECIDAS)) ficam.push(cor)
  return ficam
}

/** `px` = RGBA. Até `n` cores: as mais comuns e, mesmo pequenas, as mais vivas (as de destaque de uma arte). */
export function paletaDe(px: ArrayLike<number>, n = 8): CorMedida[] {
  // cada tom (de 16 em 16) guarda a média e a cor exata que mais se repete nele
  const tons = new Map<number, { r: number; g: number; b: number; n: number; exata: number; vezes: number }>()
  const vistas = new Map<number, number>()
  let total = 0
  for (let i = 0; i + 3 < px.length; i += 4) {
    if (px[i + 3] < 128) continue
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]]
    const cor = (r << 16) | (g << 8) | b
    const vezes = (vistas.get(cor) ?? 0) + 1
    vistas.set(cor, vezes)
    const k = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const t = tons.get(k) ?? { r: 0, g: 0, b: 0, n: 0, exata: cor, vezes: 0 }
    t.r += r
    t.g += g
    t.b += b
    t.n++
    if (vezes > t.vezes) [t.exata, t.vezes] = [cor, vezes]
    tons.set(k, t)
    total++
  }
  if (!total) return []
  // junta os tons parecidos em volta dos mais comuns. Numa arte a cor é chapada: vale a exata, e não a média com as bordas das letras
  const grupos: Grupo[] = []
  for (const t of [...tons.values()].sort((a, b) => b.n - a.n)) {
    const c: Tom = t.vezes >= t.n * 0.12 ? [(t.exata >> 16) & 255, (t.exata >> 8) & 255, t.exata & 255] : [t.r / t.n, t.g / t.n, t.b / t.n]
    const perto = grupos.find((x) => longe(x.c, c) < 26)
    if (perto) perto.n += t.n
    else grupos.push({ c, n: t.n })
  }
  grupos.sort((a, b) => b.n - a.n)
  const comuns = grupos.slice(0, Math.ceil(n * 0.6))
  const vivas = grupos.filter((g) => !comuns.includes(g) && g.n >= total * 0.002 && viva(g.c) > 0.35).sort((a, b) => viva(b.c) * Math.sqrt(b.n) - viva(a.c) * Math.sqrt(a.n))
  return [...comuns, ...vivas]
    .slice(0, n)
    .sort((a, b) => b.n - a.n)
    .map((g) => ({ cor: hex(g.c), parte: g.n / total }))
}
