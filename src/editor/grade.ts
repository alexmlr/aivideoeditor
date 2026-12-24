/**
 * Grade de composição da prévia: só uma ajuda visual (não vai para o vídeo). Cada grade divide o quadro em d partes
 * iguais na largura e na altura: 3 (2 linhas de cada lado), 5 (o dobro: 4 linhas), 7 (o triplo: 6 linhas) e 9 (8 linhas).
 */
export const GRADES = [3, 5, 7, 9] as const
export type TipoGrade = (typeof GRADES)[number]
/** A grade de quem ainda não escolheu e a de cada vídeo novo: 3 × 3 (2 linhas de cada lado). */
export const GRADE_PADRAO: TipoGrade = 3

const tipoValido = (t: string | null): TipoGrade | null => {
  const n = Number(t)
  return (GRADES as readonly number[]).includes(n) ? (n as TipoGrade) : null
}

/**
 * O que estava salvo no navegador: se a grade está ligada ('1'/'0') e o tipo escolhido (3, 5, 7 ou 9; padrão 3).
 * Uma versão anterior guardava o tipo no lugar do ligado: vale como ligada com aquele tipo.
 */
export function lerGrade(ligada: string | null, tipo: string | null): { on: boolean; tipo: TipoGrade } {
  const antigo = tipoValido(ligada)
  // sem escolha guardada: ligada, no padrão (3 × 3)
  return { on: ligada == null || ligada === '1' || !!antigo, tipo: tipoValido(tipo) ?? antigo ?? GRADE_PADRAO }
}

/** Posições das linhas, em fração do quadro (sem as bordas). */
export function linhasGrade(d: number): number[] {
  const out: number[] = []
  for (let k = 1; k < d; k++) out.push(k / d)
  return out
}

/** Distância (px) em que a mídia gruda numa linha. */
export const IMA_GRADE = 6

/**
 * Ímã leve da grade ao mover uma mídia: as bordas e o centro da parte que aparece (l, t, r, b em px na caixa W×H)
 * grudam na linha mais perto (ou na borda do quadro), se estiver a até `tol` px. Devolve quanto andar em x e em y.
 * Com d = 1 (grade desligada) só as bordas da mídia grudam, e só nas bordas do quadro.
 */
export function imaGrade(
  vis: { l: number; t: number; r: number; b: number },
  W: number,
  H: number,
  d: number,
  tol = IMA_GRADE,
): { dx: number; dy: number } {
  const fr = [0, ...linhasGrade(d), 1]
  const eixo = (pts: number[], tam: number) => {
    let melhor = 0
    let dist = tol + 1e-9
    for (const f of fr) {
      const L = f * tam
      for (const p of pts) {
        const dd = L - p
        if (Math.abs(dd) < dist) {
          dist = Math.abs(dd)
          melhor = dd
        }
      }
    }
    return melhor
  }
  const meio = d > 1
  return {
    dx: eixo(meio ? [vis.l, (vis.l + vis.r) / 2, vis.r] : [vis.l, vis.r], W),
    dy: eixo(meio ? [vis.t, (vis.t + vis.b) / 2, vis.b] : [vis.t, vis.b], H),
  }
}
