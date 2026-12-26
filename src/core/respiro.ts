// Cortes finos: até onde dá para cortar ou adicionar frames antes e depois de uma fala (padIniF/padFimF). A conta de onde ela
// entra e sai do vídeo é a de trechos.ts; aqui se descobre se um toque no + ou no − muda mesmo o vídeo. Sem frames para usar
// (a fala vizinha já começa ali, ou o arquivo acabou), o botão fica desligado.
import { RESPIRO_MAX, RESPIRO_MIN } from './cortes'
import { calcRanges, FPS_PADRAO, keptGroups, pedacos } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'

export type LadoRespiro = 'padIniF' | 'padFimF'

/** Quadros por toque. */
export const PASSO_RESPIRO = 3

const noVideo = (f: Fala) => !f.cut && (!f.words?.length || f.words.some((w) => !w.cut))

/** Todas as falas, na ordem do tempo (guardadas enquanto o roteiro for o mesmo). */
const guardadas = new WeakMap<ItemRoteiro[], Fala[]>()
function emOrdem(items: ItemRoteiro[]): Fala[] {
  let l = guardadas.get(items)
  if (!l) {
    l = items.filter((x): x is Fala => x.type === 'row' && x.start != null).sort((a, b) => a.start! - b.start!)
    guardadas.set(items, l)
  }
  return l
}

/** A fala e as vizinhas, até a mantida de cada lado (as cortadas no meio seguram o respiro do fim). null = ela não está no vídeo. */
function emVolta(items: ItemRoteiro[], it: Fala): Fala[] | null {
  const l = emOrdem(items)
  const n = l.indexOf(it)
  if (n < 0 || !noVideo(it)) return null
  let a = n - 1
  while (a > 0 && !noVideo(l[a])) a--
  let b = n + 1
  while (b < l.length - 1 && !noVideo(l[b])) b++
  return l.slice(Math.max(0, a), b + 1)
}

/** Quanto do vídeo fica com o ajuste `pad` na fala (null = ele come a fala toda). */
function medidor(items: ItemRoteiro[], i: number, k: LadoRespiro, fontes: Fonte[], fps: number) {
  const it = items[i] as Fala
  const perto = emVolta(items, it)
  if (!perto) return null
  return (pad: number): number | null => {
    const com = { ...it, [k]: pad }
    if (keptGroups(com, fontes, fps).some((g) => g.e - g.s < 1 / fps)) return null
    return calcRanges(perto.map((x) => (x === it ? com : x)), fontes, fps).edDur
  }
}

/**
 * O ajuste depois de um toque no + (sentido 1) ou no − (sentido −1), ou null quando o toque não mudaria o vídeo. Passos que não
 * mudariam nada são pulados, para todo toque ter efeito, e o toque que passaria pelo 0 para nele.
 */
export function proximoRespiro(items: ItemRoteiro[], i: number, k: LadoRespiro, sentido: 1 | -1, fontes: Fonte[], fps: number = FPS_PADRAO): number | null {
  const it = items[i]
  if (!it || it.type !== 'row' || it.start == null || it.cut) return null
  const medir = medidor(items, i, k, fontes, fps)
  if (!medir) return null
  const atual = it[k] || 0
  const agora = medir(atual) ?? 0
  const minimo = 0.5 / fps // menos que meio quadro não aparece
  const muda = (pad: number) => {
    const m = medir(pad)
    return m != null && (m - agora) * sentido > minimo
  }
  // no máximo do + ainda não entra nada: nem precisa olhar os passos
  if (sentido > 0 && (atual >= RESPIRO_MAX || !muda(RESPIRO_MAX))) return null
  for (let p = atual + PASSO_RESPIRO * sentido; ; p += PASSO_RESPIRO * sentido) {
    let pad = Math.min(RESPIRO_MAX, Math.max(RESPIRO_MIN, p))
    if (atual * pad < 0 && muda(0)) return 0
    if (muda(pad)) {
      const igual = (x: number) => Math.abs((medir(x) ?? 0) - (medir(pad) ?? 0))
      // devolveu tudo o que tinha sido cortado: volta para o 0, e não para um −3 que dá no mesmo
      if (sentido > 0 && pad < 0 && igual(0) <= minimo) return 0
      // só sobravam 1 ou 2 frames: o número diz o que entrou mesmo
      while (sentido > 0 && pad - 1 > atual && igual(pad - 1) < 1e-6) pad--
      return pad
    }
    if (pad !== p || pad === RESPIRO_MAX || pad === RESPIRO_MIN) return null
  }
}

/** Um clique: `vezes` toques seguidos (Shift = 5), parando quando não há mais frames. */
export function tocarRespiro(items: ItemRoteiro[], i: number, k: LadoRespiro, sentido: 1 | -1, vezes: number, fontes: Fonte[], fps?: number): ItemRoteiro[] {
  let out = items
  for (let n = 0; n < vezes; n++) {
    const pad = proximoRespiro(out, i, k, sentido, fontes, fps)
    if (pad == null) break
    out = out.slice()
    out[i] = { ...(out[i] as Fala), [k]: pad }
  }
  return out
}

/** O 1º e o último pedaço da fala i no vídeo e o que vem logo depois dela, com o ajuste dela (ou outro, em `ajuste`). */
function pedacosDaFala(items: ItemRoteiro[], i: number, fontes: Fonte[], fps: number, ajuste?: Partial<Record<LadoRespiro, number>>) {
  const it = items[i] as Fala
  const perto = emVolta(items, it)
  if (!perto) return null
  const com = ajuste ? { ...it, ...ajuste } : it
  const l = pedacos(perto.map((x) => (x === it ? com : x)), fontes, fps)
  const a = l.findIndex((p) => p.it === com)
  let b = a
  while (l[b + 1]?.it === com) b++
  return a < 0 ? null : { primeiro: l[a], ultimo: l[b], depois: l[b + 1] }
}

/**
 * Onde a fala i entra e sai do vídeo editado (tempo T). Emendada na vizinha (sem corte entre as duas), a divisa fica na pausa que
 * há entre elas. null = a fala não está no vídeo.
 */
export function pontasNoVideo(items: ItemRoteiro[], i: number, fontes: Fonte[], fps: number = FPS_PADRAO, ajuste?: Partial<Record<LadoRespiro, number>>): [number, number] | null {
  const p = pedacosDaFala(items, i, fontes, fps, ajuste)
  return p && [p.primeiro.s, p.ultimo.e]
}

/** Onde "tocar só esta fala" para (tempo T): na saída dela ou, emendada na de baixo, um instante depois da última palavra. */
export function fimNoVideo(items: ItemRoteiro[], i: number, fontes: Fonte[], fps: number = FPS_PADRAO): number | null {
  const p = pedacosDaFala(items, i, fontes, fps)
  if (!p) return null
  return p.depois && p.depois.s <= p.ultimo.e ? Math.min(p.ultimo.e, p.ultimo.fim) : p.ultimo.e
}

/** O que o painel dos cortes finos mostra de uma fala (tempo T). */
export interface ClipeFala {
  /** Onde ela entra e sai do vídeo. */
  ini: number
  fim: number
  /** Até onde dá para levar cada ponta. */
  iniMin: number
  iniMax: number
  fimMin: number
  fimMax: number
  /** Os toques possíveis (toquesRespiro). */
  toques: number
  /** O que é dito em volta e não faz parte dela: aparece ao esticar as pontas. */
  volta: [number, number][]
}
/** Quanto do vídeo em volta da fala interessa (s). */
const EM_VOLTA = 1.2

const clipes = new WeakMap<Fala, { perto: Fala[] | null; fontes: Fonte[]; fps: number; clipe: ClipeFala | null }>()
/** O clipe da fala i (o mesmo objeto enquanto ela e as vizinhas forem as mesmas). */
export function clipeDaFala(items: ItemRoteiro[], i: number, fontes: Fonte[], fps: number = FPS_PADRAO): ClipeFala | null {
  const it = items[i] as Fala
  const perto = emVolta(items, it)
  const g = clipes.get(it)
  if (g && g.fontes === fontes && g.fps === fps && g.perto?.length === perto?.length && (g.perto ?? []).every((x, n) => x === perto![n])) return g.clipe
  const p = pontasNoVideo(items, i, fontes, fps)
  let clipe: ClipeFala | null = null
  if (p) {
    const [ini, fim] = p
    const toques = toquesRespiro(items, i, fontes, fps)
    /** A ponta com o ajuste no limite; quando ele come a fala inteira, o maior corte que ainda deixa alguma coisa. */
    const limite = (k: LadoRespiro, pad: number): number => {
      const lado = k === 'padIniF' ? 0 : 1
      const atual = it[k] || 0
      for (let x = pad; x !== atual; x += Math.sign(atual - x)) {
        if (keptGroups({ ...it, [k]: x }, fontes, fps).every((y) => y.e - y.s >= 1 / fps)) return pontasNoVideo(items, i, fontes, fps, { [k]: x })?.[lado] ?? p[lado]
      }
      return p[lado]
    }
    const volta: [number, number][] = []
    for (const o of items) {
      if (o === it || o.type !== 'row' || o.start == null || o.silencio || o.end < ini - EM_VOLTA || o.start > fim + EM_VOLTA) continue
      for (const w of o.words?.length ? o.words : [{ s: o.start, e: o.end }]) if (w.e > ini - EM_VOLTA && w.s < fim + EM_VOLTA) volta.push([w.s, w.e])
    }
    clipe = {
      ini,
      fim,
      iniMin: toques & 1 ? Math.min(ini, limite('padIniF', RESPIRO_MAX)) : ini,
      iniMax: toques & 2 ? Math.max(ini, limite('padIniF', RESPIRO_MIN)) : ini,
      fimMin: toques & 8 ? Math.min(fim, limite('padFimF', RESPIRO_MIN)) : fim,
      fimMax: toques & 4 ? Math.max(fim, limite('padFimF', RESPIRO_MAX)) : fim,
      toques,
      volta,
    }
  }
  clipes.set(it, { perto, fontes, fps, clipe })
  return clipe
}

/** Os toques possíveis numa fala, num número só (fácil de comparar): 1 e 2 = + e − antes; 4 e 8 = + e − depois. */
export function toquesRespiro(items: ItemRoteiro[], i: number, fontes: Fonte[], fps?: number): number {
  const pode = (k: LadoRespiro, s: 1 | -1) => proximoRespiro(items, i, k, s, fontes, fps) != null
  return (pode('padIniF', 1) ? 1 : 0) + (pode('padIniF', -1) ? 2 : 0) + (pode('padFimF', 1) ? 4 : 0) + (pode('padFimF', -1) ? 8 : 0)
}
