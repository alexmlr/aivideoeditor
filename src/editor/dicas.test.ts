import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICAS, temDica } from './dicas'

describe('explicações do Zivo, ao passar o mouse', () => {
  it('cada uma fala a ação, numa frase curta', () => {
    for (const [k, d] of Object.entries(DICAS)) {
      expect(d.n.length, k).toBeGreaterThan(2)
      expect(d.fala, k).toMatch(/!$/)
      expect(d.fala.length, k).toBeLessThanOrEqual(100)
      // (uma voz só: a do balão grande)
      expect(d.cena.pecas.some((p) => p.t === 'balao'), k).toBe(false)
    }
  })
  it('a cena cabe no cartão e só muda em quadros que existem', () => {
    for (const [k, { cena }] of Object.entries(DICAS)) {
      expect(cena.quadros.length, k).toBeGreaterThan(0)
      for (const p of cena.pecas) for (const q of Object.keys(p.em ?? {})) expect(+q, k).toBeLessThanOrEqual(cena.quadros.length)
    }
  })
  it('cada uma tem o Zivo dela: a cena principal não se repete', () => {
    const mundos = Object.values(DICAS).map((d) => d.cena.pecas[0].de.mundo)
    expect(mundos.every(Boolean)).toBe(true)
    expect(new Set(mundos).size).toBe(mundos.length)
  })
  it('todo nome escrito num botão tem a explicação dele', () => {
    const dir = new URL('.', import.meta.url)
    const nomes = readdirSync(dir)
      .filter((f) => f.endsWith('.tsx'))
      .flatMap((f) => [...readFileSync(new URL(f, dir), 'utf8').matchAll(/(?:data-zivo|\bzivo)(?:="|: ')(\w+)["']/g)].map((m) => m[1]))
    expect(nomes.length).toBeGreaterThan(8)
    for (const n of nomes) expect(temDica(n), n).toBe(true)
  })
})
