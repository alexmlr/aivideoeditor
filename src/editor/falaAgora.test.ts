import { describe, expect, it } from 'vitest'
import type { Intervalo, ItemRoteiro } from '../core/tipos'
import { falaNoTempo } from './falaAgora'

const fala = (start: number, end: number, cut = false) => ({ type: 'row', t: '', start, end, cut }) as unknown as ItemRoteiro
const items = [fala(0, 2), fala(2, 5, true), fala(5, 7), fala(7.5, 9)]
const ranges = [
  { s: 0, e: 2, acc: 0 },
  { s: 4.4, e: 9.2, acc: 2 },
] as unknown as Intervalo[]

describe('falaNoTempo', () => {
  it('acha a fala sob a agulha', () => {
    expect(falaNoTempo(items, ranges, 1)).toBe(0)
    expect(falaNoTempo(items, ranges, 6)).toBe(2)
  })
  it('no respiro antes da fala, vale ela e não a cortada', () => {
    expect(falaNoTempo(items, ranges, 4.4)).toBe(2)
    expect(falaNoTempo(items, ranges, 4.9)).toBe(2)
  })
  it('com a agulha no meio de uma fala cortada, vale a cortada', () => {
    expect(falaNoTempo(items, ranges, 3)).toBe(1)
  })
  it('na folga depois da última palavra (onde "só esta fala" para), ainda vale a mesma fala', () => {
    expect(falaNoTempo(items, ranges, 2.12)).toBe(0)
    expect(falaNoTempo(items, ranges, 7.15)).toBe(2)
    expect(falaNoTempo(items, ranges, 9.2)).toBe(3)
    // com frames a mais no fim, a folga é maior
    const mais = items.map((x, i) => (i === 0 ? { ...x, padFimF: 12 } : x)) as ItemRoteiro[]
    expect(falaNoTempo(mais, ranges, 2.6, 24)).toBe(0)
    expect(falaNoTempo(items, ranges, 2.6, 24)).toBe(1)
  })
  it('na pausa entre duas falas mantidas, nenhuma', () => {
    expect(falaNoTempo(items, ranges, 7.27)).toBe(-1)
  })
  it('no respiro logo antes de uma fala mantida, vale ela', () => {
    expect(falaNoTempo(items, ranges, 7.5 - 3 / 24 - 0.05, 24)).toBe(3)
    expect(falaNoTempo(items, ranges, 7.3, 24)).toBe(-1)
  })
})
