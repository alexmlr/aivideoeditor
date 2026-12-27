// A demonstração do estilo: as cenas pelo ritmo e o que aparece em cada uma.
import { describe, expect, it } from 'vitest'
import { NAO, SEM_ESCOLHAS, type Escolhas } from '../core/edicaoIA'
import { inicioDe, montarDemo } from './demoEstilo'
import { TIPOS_VIDEO, visualDasEscolhas } from './escolhasIA'

const demo = (x: Partial<Escolhas> = {}, vertical = false, volta = 0) => montarDemo(visualDasEscolhas({ ...SEM_ESCOLHAS, ...x }, vertical, volta), vertical)
const cenas = (x: Partial<Escolhas>) => demo(x).cenas.map((c) => c.k).join('')

describe('montarDemo', () => {
  it('as cenas são seguidas, e o ritmo diz quantas e quanto duram', () => {
    for (const ritmo of ['poucos', 'medida', 'muitos'] as const) {
      const d = demo({ ritmo })
      d.cenas.forEach((c, i) => expect(c.ini).toBeCloseTo(i ? d.cenas[i - 1].fim : 0, 6))
      expect(d.dur).toBeCloseTo(d.cenas[d.cenas.length - 1].fim, 6)
      expect(d.dur).toBeGreaterThan(11)
      expect(d.dur).toBeLessThan(14)
    }
    expect((['poucos', 'medida', 'muitos'] as const).map((ritmo) => demo({ ritmo }).cenas.length)).toEqual([3, 4, 5])
  })
  it('sem motions ou sem imagens, a pessoa fica na tela', () => {
    expect(cenas({ ritmo: 'medida' })).toBe('mirm')
    expect(cenas({ ritmo: 'medida', template: NAO })).toBe('rirr')
    expect(cenas({ ritmo: 'medida', midias: NAO })).toBe('mrrm')
    expect(cenas({ ritmo: 'medida', template: NAO, midias: NAO })).toBe('rrrr')
  })
  it('cada cena de motion tem um, no template escolhido, que sai antes de ela acabar', () => {
    const d = demo({ template: 'jornal', ritmo: 'muitos' })
    const ms = d.cenas.filter((c) => c.k === 'm')
    expect(new Set(ms.map((c) => c.motion!.tpl)).size).toBe(ms.length)
    for (const c of ms) {
      expect(c.motion!.kit).toMatchObject({ id: 'jornal' })
      expect(c.motion!.dur!).toBeLessThan(c.fim - c.ini)
    }
    expect(d.cenas.filter((c) => c.k !== 'm').some((c) => c.motion)).toBe(false)
  })
  it('toda cena tem legenda; sem elas, não há blocos', () => {
    for (const { id } of TIPOS_VIDEO)
      for (const vertical of [false, true]) {
        const d = demo({ tipo: id }, vertical)
        for (const c of d.cenas) expect(d.blocos.some((b) => b.s >= c.ini && b.s < c.fim), id + ' ' + c.ini).toBe(true)
        expect(d.blocos.every((b) => b.s >= 0 && b.s < d.dur && b.e > b.s), id).toBe(true)
      }
    expect(demo({ legendas: NAO }).blocos).toEqual([])
  })
  it('diz onde começa a primeira cena de cada jeito', () => {
    const d = demo({ ritmo: 'medida' })
    expect([inicioDe(d, 'm'), inicioDe(d, 'i')]).toEqual([0, d.cenas[1].ini])
    expect(inicioDe(demo({ midias: NAO }), 'i')).toBe(0)
  })
})
