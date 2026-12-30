// Os efeitos do vídeo gravado e das mídias por cima dele (aba Controle de Efeitos). Três famílias: a do movimento só mexe no enquadramento (e vira
// quadros-chave no Premiere e no DaVinci); a da luz desenha por cima; a do estilo muda os pontos do quadro. O desenho das duas últimas é um só, na
// prévia e na exportação (src/editor/efeitosDesenho.ts). Aqui ficam a lista e a conta da câmera, sem DOM.
import type { EfeitoFala, Intervalo } from './tipos'
import { fimEd } from './trechos'

export type FamiliaFx = 'camera' | 'luz' | 'estilo'
export interface EfeitoVideo {
  id: string
  nome: string
  dica: string
  familia: FamiliaFx
  /** A força com que ele entra (0 a 1). */
  f: number
  /** Só acontece no começo do bloco. */
  entrada?: boolean
}
export const FAMILIAS_FX: { id: FamiliaFx; nome: string }[] = [
  { id: 'camera', nome: 'Movimento' },
  { id: 'luz', nome: 'Luz e cinema' },
  { id: 'estilo', nome: 'Cor e estilo' },
]
export const EFEITOS_VIDEO: EfeitoVideo[] = [
  { id: 'zoomin', nome: 'Zoom in lento', dica: 'A câmera se aproxima aos poucos', familia: 'camera', f: 0.4 },
  { id: 'zoomout', nome: 'Zoom out lento', dica: 'A câmera se afasta aos poucos', familia: 'camera', f: 0.4 },
  { id: 'impacto', nome: 'Zoom de impacto', dica: 'Corta para mais perto de uma vez, para destacar a frase', familia: 'camera', f: 0.5, entrada: true },
  { id: 'chegada', nome: 'Chegada rápida', dica: 'Começa bem perto e abre num golpe', familia: 'camera', f: 0.5, entrada: true },
  { id: 'pulso', nome: 'Pulso', dica: 'A imagem bate no ritmo, como numa música', familia: 'camera', f: 0.4 },
  { id: 'tremor', nome: 'Câmera tremida', dica: 'Um tremor forte, para tensão ou humor', familia: 'camera', f: 0.4 },
  { id: 'mao', nome: 'Câmera na mão', dica: 'Um balanço leve e natural', familia: 'camera', f: 0.5 },
  { id: 'panoramica', nome: 'Panorâmica', dica: 'A câmera passa devagar de um lado para o outro', familia: 'camera', f: 0.5 },
  { id: 'flash', nome: 'Flash', dica: 'Um clarão branco na entrada', familia: 'luz', f: 0.7, entrada: true },
  { id: 'vazamento', nome: 'Vazamento de luz', dica: 'Luzes quentes passam pelas beiradas', familia: 'luz', f: 0.6 },
  { id: 'particulas', nome: 'Luzes desfocadas', dica: 'Pontos de luz flutuam na frente', familia: 'luz', f: 0.5 },
  { id: 'brilho', nome: 'Brilho suave', dica: 'As luzes se espalham, num ar de sonho', familia: 'luz', f: 0.5 },
  { id: 'granulado', nome: 'Granulado', dica: 'O grão do filme de cinema', familia: 'luz', f: 0.5 },
  { id: 'bordas', nome: 'Bordas escuras', dica: 'O olhar vai para o centro', familia: 'luz', f: 0.6 },
  { id: 'cinema', nome: 'Barras de cinema', dica: 'As faixas pretas entram e deixam o quadro largo', familia: 'luz', f: 0.5 },
  { id: 'gravando', nome: 'Câmera gravando', dica: 'O visor da câmera, com REC e o tempo', familia: 'luz', f: 0.8 },
  { id: 'pb', nome: 'Preto e branco', dica: 'Sem cor, com mais contraste', familia: 'estilo', f: 1 },
  { id: 'filme', nome: 'Filme antigo', dica: 'Tom envelhecido, grão, riscos e poeira', familia: 'estilo', f: 0.7 },
  { id: 'vhs', nome: 'Fita VHS', dica: 'Cores que vazam, linhas e chuvisco dos anos 90', familia: 'estilo', f: 0.6 },
  { id: 'glitch', nome: 'Glitch', dica: 'A imagem falha em golpes, como sinal ruim', familia: 'estilo', f: 0.5 },
  { id: 'rgb', nome: 'Cores separadas', dica: 'O vermelho e o azul se afastam nas beiradas', familia: 'estilo', f: 0.4 },
  { id: 'foco', nome: 'Entra em foco', dica: 'Começa desfocada, e a imagem fica nítida', familia: 'estilo', f: 0.6, entrada: true },
  { id: 'pixel', nome: 'Pixels', dica: 'Os quadradinhos grandes viram a imagem', familia: 'estilo', f: 0.6, entrada: true },
  { id: 'trio', nome: 'Tela em três', dica: 'O centro da imagem repetido em três faixas', familia: 'estilo', f: 0.5 },
]
const DE_ID = new Map(EFEITOS_VIDEO.map((e) => [e.id, e]))
export const efeitoVideo = (id: string) => DE_ID.get(id)
/** Os que partem de um ponto do quadro (EfeitoFala.c). */
export const usaPonto = (id: string) => ['zoomin', 'zoomout', 'impacto', 'chegada', 'pulso', 'trio'].includes(id)
/** A força de um efeito (0 a 1). */
export const forcaFx = (e: EfeitoFala) => Math.max(0, Math.min(1, e.f ?? DE_ID.get(e.id)?.f ?? 0.5))

/** "Zoom in lento" · "3 efeitos" · '' */
export function nomeDosEfeitos(fx?: EfeitoFala[]): string {
  const l = (fx ?? []).filter((e) => DE_ID.has(e.id))
  return !l.length ? '' : l.length === 1 ? DE_ID.get(l[0].id)!.nome : l.length + ' efeitos'
}
/** Tem efeito que muda ou cobre os pontos do quadro (e não só o enquadramento). */
export const temPintura = (fx?: EfeitoFala[]) => !!fx?.some((e) => (DE_ID.get(e.id)?.familia ?? 'camera') !== 'camera')
export const temCamera = (fx?: EfeitoFala[]) => !!fx?.some((e) => DE_ID.get(e.id)?.familia === 'camera')

// ---------- em que ponto do efeito está um instante do vídeo ----------

/** Um pedaço do vídeo editado (s) e o que há nele. em = de onde até onde ele vai no tempo dos efeitos do bloco (Intervalo.fxEm). */
export interface PecaFx {
  ini: number
  fim: number
  fx?: EfeitoFala[]
  em?: [number, number]
}
export const pecaDoTrecho = (r: Intervalo): PecaFx => ({ ini: r.acc, fim: fimEd(r), fx: r.vazio ? undefined : r.fx, em: r.fxEm })
export interface MomentoFx {
  fx: EfeitoFala[]
  /** Quanto do bloco já passou (s) e quanto ele dura. */
  t: number
  dur: number
  /** O instante no vídeo (s): o que flutua não recomeça a cada bloco. */
  x: number
  /** Os efeitos do bloco de antes e do de depois, colados neste: o que continua de um para o outro não entra nem sai de novo. */
  antes?: EfeitoFala[]
  depois?: EfeitoFala[]
}
/** O instante x do vídeo, dentro da peça k da lista. null = sem efeito. */
export function momentoFx<T>(l: readonly T[], k: number, x: number, peca: (p: T) => PecaFx): MomentoFx | null {
  const p = l[k] && peca(l[k])
  if (!p?.fx?.length) return null
  const [a, b] = p.em ?? [0, 1]
  const dur = (p.fim - p.ini) / Math.max(1e-6, b - a)
  // (as peças do mesmo bloco são um pedaço só)
  let [i, j] = [k, k]
  while (i > 0 && (peca(l[i]).em?.[0] ?? 0) > 1e-6) i--
  while (j < l.length - 1 && (peca(l[j]).em?.[1] ?? 1) < 1 - 1e-6) j++
  const vizinho = (de: number, ate: number) => (l[de] && l[ate] && Math.abs(peca(l[de]).fim - peca(l[ate]).ini) < 0.03 ? peca(de < i ? l[de] : l[ate]).fx : undefined)
  return { fx: p.fx, t: Math.max(0, Math.min(dur, a * dur + x - p.ini)), dur, x, antes: vizinho(i - 1, i), depois: vizinho(j, j + 1) }
}

// ---------- a câmera ----------

/** Como a câmera está: escala (1 = o quadro todo) e quanto o centro andou (fração da largura e da altura). */
export interface PoseCamera {
  s: number
  x: number
  y: number
}
export const PARADA: PoseCamera = { s: 1, x: 0, y: 0 }
/** De que ponto a câmera se aproxima, sem um rosto achado: um pouco acima do meio, onde quem fala costuma estar. */
export const CENTRO_FX: [number, number] = [0.5, 0.42]
export const centroDe = (fx?: EfeitoFala[]) => fx?.find((e) => e.c)?.c ?? CENTRO_FX

const macio = (p: number) => p * p * (3 - 2 * p)
const solta = (p: number) => 1 - (1 - p) ** 4
/** Um balanço que não se repete à vista: a soma de ondas sem múltiplo entre elas (−1 a 1). */
const onda = (t: number, a: number, b: number, c: number) => (Math.sin(t * a) + Math.sin(t * b + 1.3) * 0.6 + Math.sin(t * c + 4.1) * 0.35) / 1.95

function poseDe(e: EfeitoFala, t: number, dur: number): PoseCamera {
  const f = forcaFx(e)
  const p = dur > 0 ? Math.min(1, t / dur) : 0
  /** Mais perto do ponto c, que fica parado. */
  const perto = (s: number): PoseCamera => {
    const [cx, cy] = e.c ?? CENTRO_FX
    return { s, x: (cx - 0.5) * (1 - s), y: (cy - 0.5) * (1 - s) }
  }
  switch (e.id) {
    case 'zoomin':
      return perto(1 + (0.05 + 0.3 * f) * p)
    case 'zoomout':
      return perto(1 + (0.05 + 0.3 * f) * (1 - p))
    case 'impacto':
      return perto(1 + (0.08 + 0.42 * f) * solta(Math.min(1, t / 0.22)))
    case 'chegada':
      return perto(1 + (0.15 + 0.85 * f) * (1 - solta(Math.min(1, t / 0.55))))
    case 'pulso': {
      // duas batidas por segundo: sobe de uma vez e volta macio
      const q = (t * 2) % 1
      return perto(1 + (0.02 + 0.12 * f) * (q < 0.12 ? q / 0.12 : 1 - solta((q - 0.12) / 0.88)))
    }
    case 'tremor': {
      const a = 0.004 + 0.022 * f
      return { s: 1 + a * 2.2, x: a * onda(t, 47, 71, 97), y: a * onda(t + 9, 53, 67, 89) }
    }
    case 'mao': {
      const a = 0.004 + 0.018 * f
      return { s: 1 + a * 2.6 + a * 0.4 * onda(t + 3, 0.7, 1.1, 1.9), x: a * onda(t, 1.3, 2.1, 3.7), y: a * onda(t + 5, 1.1, 2.3, 4.1) }
    }
    case 'panoramica': {
      const s = 1.06 + 0.22 * f
      return { s, x: ((s - 1) / 2) * (1 - 2 * macio(p)), y: 0 }
    }
  }
  return PARADA
}
/**
 * Onde a câmera está em t segundos do bloco, com todos os efeitos dela juntos: as escalas se multiplicam e os deslocamentos se somam. O quadro
 * nunca mostra a beirada: o deslocamento vai até onde a escala cobre. null = parada.
 */
export function poseDosEfeitos(fx: EfeitoFala[] | undefined, t: number, dur: number): PoseCamera | null {
  if (!temCamera(fx)) return null
  const r = { ...PARADA }
  for (const e of fx!) {
    if (DE_ID.get(e.id)?.familia !== 'camera') continue
    const p = poseDe(e, t, dur)
    r.s *= p.s
    r.x += p.x
    r.y += p.y
  }
  const folga = (r.s - 1) / 2
  r.x = Math.max(-folga, Math.min(folga, r.x))
  r.y = Math.max(-folga, Math.min(folga, r.y))
  return r
}

/** Uma pose contada do canto do quadro W×H (px): um ponto p vai para x + s·p, como nos momentos de impacto. */
export const doCanto = (p: PoseCamera, W: number, H: number): PoseCamera => ({ s: p.s, x: (W / 2) * (1 - p.s) + p.x * W, y: (H / 2) * (1 - p.s) + p.y * H })
/** A imagem já na pose `dentro`, levada junto pela pose `fora` (as duas contadas do mesmo canto). */
export const juntarPoses = (fora: PoseCamera, dentro: PoseCamera): PoseCamera => ({ s: fora.s * dentro.s, x: fora.x + fora.s * dentro.x, y: fora.y + fora.s * dentro.y })
