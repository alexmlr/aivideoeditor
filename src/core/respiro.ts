// Cortes finos: até onde dá para cortar ou adicionar frames antes e depois de uma fala. O ajuste em si (padIniF/padFimF) é
// o mesmo do protótipo; aqui só se descobre se um toque no + ou no − muda mesmo o vídeo editado. Sem frames para usar
// (a fala vizinha já começa ali, ou o arquivo acabou), o botão fica desligado.
import { RESPIRO_MAX, RESPIRO_MIN } from './cortes'
import { calcRanges, FPS_PADRAO, keptGroups } from './trechos'
import type { Fala, Fonte, ItemRoteiro } from './tipos'

export type LadoRespiro = 'padIniF' | 'padFimF'

/** Quadros por toque. */
export const PASSO_RESPIRO = 3

const primeira = (f: Fala) => f.words?.find((w) => !w.cut)?.s ?? f.start!
const ultima = (f: Fala) => f.words?.filter((w) => !w.cut).pop()?.e ?? f.end

/** As falas mantidas, na ordem do tempo (guardadas enquanto o roteiro for o mesmo). */
const guardadas = new WeakMap<ItemRoteiro[], Fala[]>()
function mantidas(items: ItemRoteiro[]): Fala[] {
  let l = guardadas.get(items)
  if (!l) {
    l = items
      .filter((x): x is Fala => x.type === 'row' && x.start != null && !x.cut && (!x.words?.length || x.words.some((w) => !w.cut)))
      .sort((a, b) => a.start! - b.start!)
    guardadas.set(items, l)
  }
  return l
}

/** Quanto do vídeo entra entre a fala de cima e a de baixo, com o respiro `pad` nesta (null = o respiro come a fala toda). */
function medidor(items: ItemRoteiro[], i: number, k: LadoRespiro, fontes: Fonte[], fps: number) {
  const it = items[i] as Fala
  const l = mantidas(items)
  const n = l.indexOf(it)
  if (n < 0) return null
  const antes = l[n - 1]
  const depois = l[n + 1]
  const de = antes ? Math.min(ultima(antes), primeira(it)) : -Infinity
  const ate = depois ? Math.max(primeira(depois), ultima(it)) : Infinity
  // só conta o que existe nos arquivos
  const arquivos = fontes.filter((f) => f.dur).map((f): [number, number] => [f.off, f.off + f.dur!])
  if (!arquivos.length) arquivos.push([0, Infinity])
  return (pad: number): number | null => {
    const com = { ...it, [k]: pad }
    if (keptGroups(com, fontes, fps).some((g) => g.e - g.s < 1 / fps)) return null
    const perto = [antes, com, depois].filter((x): x is Fala => !!x)
    const r = calcRanges(perto, fontes, fps).ranges.filter((x) => x.e > x.s).sort((a, b) => a.s - b.s)
    let total = 0
    for (const [a, b] of arquivos) {
      let fim = Math.max(a, de)
      for (const x of r) {
        const s = Math.max(x.s, fim)
        const e = Math.min(x.e, b, ate)
        if (e > s) {
          total += e - s
          fim = e
        }
      }
    }
    return total
  }
}

/**
 * O respiro depois de um toque no + (sentido 1) ou no − (sentido −1), ou null quando o toque não mudaria o vídeo.
 * Passos que não mudariam nada são pulados, para todo toque ter efeito.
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
    const pad = Math.min(RESPIRO_MAX, Math.max(RESPIRO_MIN, p))
    if (muda(pad)) {
      // devolveu tudo o que tinha sido cortado: volta para o 0, e não para um −3 que dá no mesmo
      if (sentido > 0 && pad < 0 && Math.abs((medir(0) ?? 0) - (medir(pad) ?? 0)) <= minimo) return 0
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

/** Os toques possíveis numa fala, num número só (fácil de comparar): 1 e 2 = + e − antes; 4 e 8 = + e − depois. */
export function toquesRespiro(items: ItemRoteiro[], i: number, fontes: Fonte[], fps?: number): number {
  const pode = (k: LadoRespiro, s: 1 | -1) => proximoRespiro(items, i, k, s, fontes, fps) != null
  return (pode('padIniF', 1) ? 1 : 0) + (pode('padIniF', -1) ? 2 : 0) + (pode('padFimF', 1) ? 4 : 0) + (pode('padFimF', -1) ? 8 : 0)
}
