// As cenas dos momentos de impacto: o que elas mostram, quantas cabem num vídeo e o que fica guardado do gosto da pessoa.
import { describe, expect, it } from 'vitest'
import { MO_CAMPOS_IA, MO_TPL } from './motion'
import { APOIO_CENA, camposDaCena, CENA_IDS, CENAS_NA_TELA, ehCena, gostoImpacto, GUIA_CENA, IMPACTOS_MAX, quantosImpactos, SEM_IMPACTO, tetoImpactos } from './motionCena'

describe('as cenas', () => {
  it('são tela cheia, aparecem todas na janela e têm nome, uso e exemplo próprios', () => {
    expect([...CENAS_NA_TELA].sort()).toEqual([...CENA_IDS].sort())
    for (const k of CENA_IDS) {
      expect(MO_TPL[k], k).toMatchObject({ cena: true, cheia: true })
      expect(ehCena(k), k).toBe(true)
      expect(GUIA_CENA[k].length, k).toBeGreaterThan(20)
      // (o nome e o uso cabem no cartão)
      expect([MO_TPL[k].n.length <= 22, MO_TPL[k].uso.length <= 52], k).toEqual([true, true])
    }
    expect(new Set(CENA_IDS.map((k) => MO_TPL[k].n)).size).toBe(CENA_IDS.length)
    expect([ehCena('tt'), ehCena('nb')]).toEqual([false, false])
  })
  it('o texto de apoio é um dos campos da cena, e nunca o único', () => {
    for (const [k, campo] of Object.entries(APOIO_CENA)) {
      const campos = MO_TPL[k as (typeof CENA_IDS)[number]].campos.map(([x]) => x as string)
      expect(campos, k).toContain(campo)
      expect(campos.length, k).toBeGreaterThan(1)
      expect(campos[0], k).not.toBe(campo)
    }
  })
  it('os textos tirados da fala preenchem só os campos da cena, e nenhum sai vazio de todo', () => {
    const o = { bn: 'Ideia', palavra: 'vendas', itens: () => 'Um\nDois', num: '87%', legenda: 'das pessoas', lados: ['errado', 'certo'] as [string, string] }
    for (const limpo of ['Pare', 'a maioria das pessoas desiste do vídeo nos três primeiros segundos porque ninguém disse a elas por que deveriam ficar'])
      for (const k of CENA_IDS) {
        const c = camposDaCena(k, limpo, o)
        const campos = MO_TPL[k].campos.map(([x]) => x)
        expect(Object.keys(c).filter((x) => !campos.includes(x as (typeof campos)[number])), k).toEqual([])
        expect(Object.values(c).some(Boolean), k).toBe(true)
        expect(Object.keys(c).every((x) => MO_CAMPOS_IA.includes(x as (typeof MO_CAMPOS_IA)[number])), k).toBe(true)
      }
  })
})

describe('quantas cabem', () => {
  it('uma a cada 45 s no vídeo deitado e a cada 14 s no vídeo em pé, sem passar de uma a cada três falas', () => {
    expect([30, 90, 240, 3600].map((s) => quantosImpactos(s, 400))).toEqual([1, 2, 5, IMPACTOS_MAX])
    expect([15, 45, 90].map((s) => quantosImpactos(s, 400, true))).toEqual([1, 3, 6])
    expect([0, 1, 2, 9, 400].map(tetoImpactos)).toEqual([0, 1, 1, 3, IMPACTOS_MAX])
    expect(quantosImpactos(240, 6)).toBe(2)
  })
  it('as que o vídeo já tem são descontadas', () => {
    expect([0, 2, 5, 9].map((tem) => quantosImpactos(240, 400, false, tem))).toEqual([5, 3, 0, 0])
  })
})

describe('o que estava guardado no navegador', () => {
  it('volta como foi, na ordem da tela', () => {
    expect(gostoImpacto({ on: true, so: true, ids: ['xn', 'xq'], n: 3 })).toEqual({ on: true, so: true, ids: ['xq', 'xn'], n: 3 })
  })
  it('o que não faz sentido vira o padrão', () => {
    for (const x of [null, undefined, 'oi', 7, {}, [], { on: 'sim', so: 1, ids: 'xq', n: 'muitos' }]) expect(gostoImpacto(x)).toEqual(SEM_IMPACTO)
    expect(gostoImpacto({ on: true, ids: ['tt', 'zz', 'xq', 'xq'], n: 99 })).toEqual({ ...SEM_IMPACTO, on: true, ids: ['xq'] })
    expect([0, -2, 1.4, IMPACTOS_MAX].map((n) => gostoImpacto({ n }).n)).toEqual([null, null, 1, IMPACTOS_MAX])
  })
})
