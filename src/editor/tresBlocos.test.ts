import { describe, expect, it } from 'vitest'
import { repartir, type Blocos } from './tresBlocos'

const IGUAL: Blocos = { previa: 500, meio: 500, roteiro: 500 }
const MIN: Blocos = { previa: 350, meio: 280, roteiro: 430 }
const soma = (b: Blocos) => b.previa + b.meio + b.roteiro
const so = ({ previa, meio, roteiro }: Blocos) => [previa, meio, roteiro]

describe('a borda do roteiro', () => {
  it('para a esquerda, ele cresce: sai do meio e, no mínimo dele, da prévia', () => {
    expect(so(repartir(IGUAL, MIN, IGUAL, 'roteiro', -100))).toEqual([500, 400, 600])
    expect(so(repartir(IGUAL, MIN, IGUAL, 'roteiro', -300))).toEqual([420, 280, 800])
    // (até a prévia chegar ao mínimo)
    expect(so(repartir(IGUAL, MIN, IGUAL, 'roteiro', -900))).toEqual([350, 280, 870])
  })
  it('para a direita, o meio fica com o que ele solta, até o mínimo do roteiro', () => {
    expect(so(repartir(IGUAL, MIN, IGUAL, 'roteiro', 40))).toEqual([500, 540, 460])
    expect(so(repartir(IGUAL, MIN, IGUAL, 'roteiro', 400))).toEqual([500, 570, 430])
  })
  it('gruda no tamanho igual ao passar perto', () => {
    const b = repartir({ previa: 500, meio: 380, roteiro: 620 }, MIN, IGUAL, 'roteiro', 110)
    expect(b).toEqual({ ...IGUAL, ima: true })
  })
})
describe('a borda do meio', () => {
  it('para a esquerda, ele cresce e só a prévia cede', () => {
    expect(so(repartir(IGUAL, MIN, IGUAL, 'meio', -90))).toEqual([410, 590, 500])
    expect(so(repartir(IGUAL, MIN, IGUAL, 'meio', -900))).toEqual([350, 650, 500])
  })
  it('para a direita, ele encolhe até o mínimo e daí em diante empurra o roteiro', () => {
    expect(so(repartir(IGUAL, MIN, IGUAL, 'meio', 120))).toEqual([620, 380, 500])
    expect(so(repartir(IGUAL, MIN, IGUAL, 'meio', 260))).toEqual([760, 280, 460])
    expect(so(repartir(IGUAL, MIN, IGUAL, 'meio', 900))).toEqual([790, 280, 430])
  })
  it('o roteiro empurrado também gruda no tamanho igual', () => {
    const b = repartir({ previa: 400, meio: 300, roteiro: 800 }, MIN, IGUAL, 'meio', 310)
    expect(so(b)).toEqual([720, 280, 500])
    expect(b.ima).toBe(true)
  })
})
it('a soma nunca muda', () => {
  for (const borda of ['meio', 'roteiro'] as const) for (let d = -1200; d <= 1200; d += 37) expect(soma(repartir({ previa: 613, meio: 402, roteiro: 485 }, MIN, IGUAL, borda, d))).toBe(1500)
})
