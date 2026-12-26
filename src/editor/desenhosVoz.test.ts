import { describe, expect, it } from 'vitest'
import { CONTROLES_AUDIO } from '../core/audio/ajustes'
import { ALT, DESENHOS, estrela, FRASE_AGORA, FRASE_ANTES, graos, LARG, LARG_FRASE, type Cena } from './desenhosVoz'

/** Quantos números cada comando do caminho leva (o último par é onde o traço para). */
const LEVA: Record<string, number> = { m: 2, l: 2, t: 2, h: 1, v: 1, q: 4, s: 4, c: 6, a: 7, z: 0 }
/** Os pontos por onde o traço passa. */
function pontos(d: string) {
  const out: [number, number][] = []
  let x = 0
  let y = 0
  for (const [, cmd, resto] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const c = cmd.toLowerCase()
    const rel = cmd === c
    const ns = (resto.match(/-?\d*\.?\d+/g) ?? []).map(Number)
    if (!LEVA[c]) continue
    expect(ns.length % LEVA[c], cmd + resto).toBe(0)
    for (let i = 0; i < ns.length; i += LEVA[c]) {
      const fim = ns.slice(i, i + LEVA[c]).slice(-2)
      if (c === 'h') x = (rel ? x : 0) + fim[0]
      else if (c === 'v') y = (rel ? y : 0) + fim[0]
      else {
        x = (rel ? x : 0) + fim[0]
        y = (rel ? y : 0) + fim[1]
      }
      out.push([x, y])
    }
  }
  return out
}
const caminhos = (c: Cena) => Object.values(c).filter((d) => d != null) as string[]
/** Altura de cada barra em pé (`Mx yvh`). */
const alturas = (d: string) => [...d.matchAll(/v([\d.]+)/g)].map((m) => +m[1])
const TODOS = [...CONTROLES_AUDIO, 'centro'] as const

describe('desenhos dos controles do Tratamento de áudio', () => {
  it('todo controle tem o seu, e o tratado é diferente do que tem o defeito', () => {
    expect(Object.keys(DESENHOS).sort()).toEqual([...TODOS].sort())
    for (const k of TODOS) {
      const { antes, depois } = DESENHOS[k]
      expect(antes.v.length, k).toBeGreaterThan(50)
      expect(depois.v.length, k).toBeGreaterThan(50)
      expect(JSON.stringify(depois), k).not.toBe(JSON.stringify(antes))
    }
    expect(new Set(TODOS.map((k) => JSON.stringify(DESENHOS[k].antes))).size).toBe(TODOS.length)
  })
  it('nada sai do quadro nem fica sem número', () => {
    for (const k of TODOS)
      for (const d of [...caminhos(DESENHOS[k].antes), ...caminhos(DESENHOS[k].depois)]) {
        expect(d, k).not.toMatch(/NaN|undefined|Infinity/)
        for (const [x, y] of pontos(d)) {
          expect(x, k).toBeGreaterThanOrEqual(0)
          expect(x, k).toBeLessThanOrEqual(LARG)
          expect(y, k).toBeGreaterThanOrEqual(0)
          expect(y, k).toBeLessThanOrEqual(ALT)
        }
      }
  })
  it('o tratado não mostra mais o defeito', () => {
    for (const k of TODOS) expect([DESENHOS[k].depois.s, DESENHOS[k].depois.s2], k).toEqual([undefined, undefined])
    // as falas ficam da mesma altura e a voz não passa mais da faixa
    const picos = (d: string) => Array.from({ length: 5 }, (_, i) => Math.max(...alturas(d).slice(i * 6, i * 6 + 5)))
    expect(new Set(picos(DESENHOS.falas.antes.v)).size).toBe(5)
    expect(new Set(picos(DESENHOS.falas.depois.v)).size).toBe(1)
    const topo = (d: string) => Math.min(...pontos(d).map(([, y]) => y))
    for (const k of ['nivel', 'estouro'] as const) expect(topo(DESENHOS[k].depois.v), k).toBeGreaterThan(topo(DESENHOS[k].depois.g!))
    expect(topo(DESENHOS.nivel.antes.s!)).toBeLessThan(topo(DESENHOS.nivel.antes.g!))
  })
  it('sai igual toda vez', () => {
    expect(graos(20, 3)).toBe(graos(20, 3))
    expect(graos(20, 3)).not.toBe(graos(20, 4))
    expect(estrela(10, 10, 8)).toBe(estrela(10, 10, 8))
  })
  it('a frase da aba Volume ocupa o quadro dela, com os picos no máximo', () => {
    for (const d of [FRASE_AGORA, FRASE_ANTES]) for (const [x, y] of pontos(d)) expect(x >= 0 && x <= LARG_FRASE && y >= 0 && y <= ALT, x + ' ' + y).toBe(true)
    for (const d of [FRASE_AGORA, FRASE_ANTES]) expect(Math.max(...alturas(d))).toBe(ALT)
  })
})
