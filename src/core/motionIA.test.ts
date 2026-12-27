// O que vai no pedido à IA dos motions: todos os tipos e todas as opções, nos limites que a função motion-kit aceita.
import { describe, expect, it } from 'vitest'
import { OPCOES_KIT } from './kits'
import { MO_CAMPOS_IA, MO_CATS, MO_DUR_MIN, MO_IDS, MO_TPL, semMarca } from './motion'
import { guiaFala, guiaKit, guiaMotions, guiaTipos } from './motionIA'

describe('os tipos de motion', () => {
  it('cada um está em um assunto só, com exemplo, duração e campos que a IA preenche', () => {
    expect(MO_CATS.flatMap(([, , ids]) => ids).sort()).toEqual([...MO_IDS].sort())
    for (const k of MO_IDS) {
      expect(MO_DUR_MIN[k], k).toBeGreaterThan(0)
      expect(MO_TPL[k].dur, k).toBeGreaterThanOrEqual(MO_DUR_MIN[k])
      const campos = MO_TPL[k].campos.map(([c]) => c)
      expect(campos.filter((c) => c !== 'pos' && !MO_CAMPOS_IA.includes(c)), k).toEqual([])
      expect(campos.some((c) => MO_TPL[k].demo[c]), k).toBe(true)
    }
  })
  it('os ids são os que a função aceita', () => {
    expect(MO_IDS.length).toBeLessThanOrEqual(80)
    for (const k of MO_IDS) expect(k).toMatch(/^[a-z0-9]{1,6}$/)
  })
})

describe('o guia', () => {
  it('explica todos os tipos, um por linha', () => {
    const linhas = guiaTipos().split('\n')
    expect(linhas.map((l) => l.slice(2, l.indexOf(' = ')))).toEqual(MO_IDS)
    for (const l of linhas) expect(l).not.toMatch(/undefined|\(\)/)
    expect(guiaTipos().length).toBeLessThan(16000)
  })
  it('manda animar cada coisa quando ela é dita, com a marca que o editor entende', () => {
    expect(guiaMotions()).toBe(guiaTipos() + '\n\n' + guiaFala())
    const exemplo = guiaFala().match(/Exemplo: "(.+?)"/)![1]
    expect(semMarca(exemplo)).toEqual({ s: 'Responda em 1 dia', onde: 'a gente responde no máximo' })
    // (a função motion-kit recusa um guia com mais de 24 mil letras)
    expect(guiaMotions().length).toBeLessThan(20000)
  })
  it('explica todas as opções de um kit', () => {
    const linhas = guiaKit().split('\n')
    expect(linhas).toHaveLength(Object.keys(OPCOES_KIT).length)
    for (const [parte, ops] of Object.entries(OPCOES_KIT)) {
      const l = linhas.find((x) => x.startsWith(parte + ': '))!
      for (const o of ops) {
        expect(l, parte).toContain(o + ' (')
        expect(o).toMatch(/^[a-z]{2,16}$/)
      }
    }
    expect(guiaKit()).not.toContain('undefined')
    expect(guiaKit().length).toBeLessThan(16000)
  })
})
