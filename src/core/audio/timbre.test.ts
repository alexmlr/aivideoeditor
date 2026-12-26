import { describe, expect, it } from 'vitest'
import { EQ_MAX, eqDe, FAIXAS_EQ, type AjustesAudio } from './ajustes'
import { moverTimbre, nomeTimbre, posTimbre } from './timbre'

const ganhos = (eq: AjustesAudio['eq']) => eq.map((p) => p.g)
const zero = eqDe([0, 0, 0, 0])

describe('quadro de timbre', () => {
  it('sem equalizador, o ponto fica no meio', () => {
    expect(posTimbre(zero)).toEqual({ x: 0, y: 0 })
  })
  it('o ponto volta para onde foi posto', () => {
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.5, -0.7], [-0.8, 0.8], [1, 1], [-1, -1]]) {
      const p = posTimbre(moverTimbre(zero, x, y))
      expect(p.x).toBeCloseTo(x, 1)
      expect(p.y).toBeCloseTo(y, 1)
    }
  })
  it('para a direita a voz fica brilhante; para cima, presente', () => {
    const [graves, , , brilho] = ganhos(moverTimbre(zero, 1, 0))
    expect(graves).toBeLessThan(-2)
    expect(brilho).toBeGreaterThan(2)
    const [, corpo, presenca] = ganhos(moverTimbre(zero, 0, 1))
    expect(corpo).toBeLessThan(-1)
    expect(presenca).toBeGreaterThan(3)
  })
  it('voltar ao meio devolve o que era, e o que foi ajustado à mão fora do quadro fica', () => {
    const mao = eqDe([3, 3, 0, 0])
    const p = posTimbre(mao)
    const volta = ganhos(moverTimbre(moverTimbre(mao, 0.9, -0.4), p.x, p.y))
    volta.forEach((g, i) => expect(Math.abs(g - ganhos(mao)[i])).toBeLessThanOrEqual(0.2))
  })
  it('não passa do ganho máximo nem muda as frequências', () => {
    const forte = moverTimbre(eqDe([EQ_MAX, EQ_MAX, EQ_MAX, EQ_MAX]), 1, 1)
    forte.forEach((p, i) => {
      expect(Math.abs(p.g)).toBeLessThanOrEqual(EQ_MAX)
      expect(p.f).toBe(FAIXAS_EQ[i].f)
    })
  })
  it('diz o timbre em palavras', () => {
    expect(nomeTimbre(0, 0.05)).toBe('')
    expect(nomeTimbre(0.6, 0)).toBe('brilhante')
    expect(nomeTimbre(-0.6, 0.7)).toBe('encorpada e presente')
    expect(nomeTimbre(0, -0.5)).toBe('suave')
  })
})
