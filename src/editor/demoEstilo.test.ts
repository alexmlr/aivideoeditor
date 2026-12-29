// A demonstração do estilo: as cenas pelo ritmo e o que aparece em cada uma.
import { describe, expect, it } from 'vitest'
import { NAO, SEM_ESCOLHAS, type Escolhas } from '../core/edicaoIA'
import { MO_TPL } from '../core/motion'
import { inicioDe, montarDemo } from './demoEstilo'
import { TIPOS_VIDEO, visualDasEscolhas } from './escolhasIA'

const demo = (x: Partial<Escolhas> = {}, vertical = false, volta = 0) => montarDemo(visualDasEscolhas({ ...SEM_ESCOLHAS, ...x }, vertical, volta), vertical)
const cenas = (x: Partial<Escolhas>) => demo({ impacto: 'nao', ...x }).cenas.map((c) => c.k).join('')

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
    const d = demo({ template: 'jornal', ritmo: 'muitos', impacto: 'nao' })
    const ms = d.cenas.filter((c) => c.k === 'm')
    expect(new Set(ms.map((c) => c.motion!.tpl)).size).toBe(ms.length)
    for (const c of ms) {
      expect(c.motion!.kit).toMatchObject({ id: 'jornal' })
      expect(c.motion!.dur!).toBeLessThan(c.fim - c.ini)
    }
    expect(d.cenas.filter((c) => c.k !== 'm').some((c) => c.motion)).toBe(false)
  })
  it('com os momentos de impacto, a última cena é um deles, com tempo para se formar', () => {
    expect((['poucos', 'medida', 'muitos'] as const).map((ritmo) => cenas({ ritmo, impacto: 'sim' }))).toEqual(['rix', 'mirx', 'mimix'])
    expect([cenas({ tipo: 'gameplay', impacto: 'sim' }), cenas({ ritmo: 'medida', impacto: 'sim', template: NAO })]).toEqual(['ricix', 'rirr'])
    for (const ritmo of ['poucos', 'medida', 'muitos'] as const) {
      const d = demo({ ritmo, impacto: 'sim', template: 'jornal' })
      const x = d.cenas[d.cenas.length - 1]
      expect(MO_TPL[x.motion!.tpl].cena).toBe(true)
      expect(x.motion!.kit).toMatchObject({ id: 'jornal' })
      expect([x.fim - x.ini >= 3.59, d.dur < 14, x.fim]).toEqual([true, true, d.dur])
      expect(inicioDe(d, 'impacto')).toBe(x.ini)
    }
    // (sem a pessoa dizer, só os exemplos com energia os mostram)
    expect([demo({ ritmo: 'muitos' }), demo({ ritmo: 'medida' }), demo({ ritmo: 'muitos', tipo: 'gameplay' })].map((d) => d.cenas.some((c) => c.k === 'x'))).toEqual([true, false, false])
  })
  it('num jogo ou num tutorial, a gravação ocupa a tela depois do começo, com os motions por cima', () => {
    expect(cenas({ tipo: 'gameplay' })).toBe('ricic')
    expect(cenas({ tipo: 'tutorial' })).toBe('rici')
    expect(cenas({ tipo: 'gameplay', template: NAO })).toBe('riiii')
    // (só com mídias criadas pela IA, ou se a pessoa não quer que cubram, é um vídeo comum)
    for (const x of [{ midias: 'realista' }, { origem: 'ia' }, { cobrir: 'nao' }] as Partial<Escolhas>[]) expect(cenas({ tipo: 'tutorial', ...x }), JSON.stringify(x)).toBe('mirm')
    const d = demo({ tipo: 'gameplay' })
    for (const c of d.cenas) expect(!!c.motion).toBe(c.k === 'c')
    // em qualquer tipo, as gravações da pessoa podem cobrir o vídeo
    expect(cenas({ ritmo: 'medida', minhas: ['a'], cobrir: 'sim' })).toBe('rici')
    expect(cenas({ ritmo: 'medida', minhas: ['a'] })).toBe('mirm')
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
    expect([inicioDe(d, 'motion'), inicioDe(d, 'midia')]).toEqual([0, d.cenas[1].ini])
    expect(inicioDe(demo({ midias: NAO }), 'midia')).toBe(0)
    const jogo = demo({ tipo: 'gameplay' })
    expect([inicioDe(jogo, 'motion'), inicioDe(jogo, 'midia')]).toEqual([jogo.cenas[2].ini, jogo.cenas[1].ini])
  })
})
