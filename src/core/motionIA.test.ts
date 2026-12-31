// O que vai no pedido à IA dos motions: todos os tipos e todas as opções, nos limites que a função motion-kit aceita.
import { describe, expect, it } from 'vitest'
import { OPCOES_KIT } from './kits'
import { MO_CAMPOS_IA, MO_CATS, MO_COMUNS, MO_DUR_MIN, MO_IDS, MO_TPL, semMarca } from './motion'
import { CENAS_NA_TELA, SEM_IMPACTO, type GostoImpacto } from './motionCena'
import { contaMotions, guiaDela, guiaFala, guiaKit, guiaMotions, guiaTipos, impactoDe, tiposDoPedido, type MotionDela } from './motionIA'
import type { CamadaTexto, DesenhoLivre } from './motionLivre'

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
    const ids = (guia: string) => guia.split('\n').map((l) => l.slice(2, l.indexOf(' = ')))
    expect(ids(guiaTipos(MO_IDS))).toEqual(MO_IDS)
    for (const l of guiaTipos(MO_IDS).split('\n')) expect(l).not.toMatch(/undefined|\(\)/)
    // (os momentos de impacto só vão no pedido quando a pessoa os quer)
    expect(ids(guiaTipos())).toEqual(MO_COMUNS)
    expect([...MO_COMUNS, ...CENAS_NA_TELA].sort()).toEqual([...MO_IDS].sort())
  })
  it('manda animar cada coisa quando ela é dita, com a marca que o editor entende', () => {
    expect(guiaMotions()).toBe(guiaTipos() + '\n\n' + guiaFala())
    const exemplo = guiaFala().match(/Exemplo: "(.+?)"/)![1]
    expect(semMarca(exemplo)).toEqual({ s: 'Responda em 1 dia', onde: 'a gente responde no máximo' })
    // (a função motion-kit recusa um guia com mais de 24 mil letras)
    expect(guiaMotions().length).toBeLessThan(20000)
  })
  it('com os momentos de impacto, vão as cenas que a pessoa quer e quantas marcar', () => {
    const im = (x: Partial<GostoImpacto>) => impactoDe({ ...SEM_IMPACTO, on: true, ...x }, 240, 40, false)!
    const todas = guiaMotions(im({}))
    expect(tiposDoPedido(im({}))).toEqual([...MO_COMUNS, ...CENAS_NA_TELA])
    expect(todas.startsWith(guiaTipos(tiposDoPedido(im({}))) + '\n\n')).toBe(true)
    expect(todas).toContain('exatamente 5 são cenas dessas')
    // (com o que a pessoa contou do vídeo, ainda cabe no limite da função)
    expect(todas.length).toBeLessThan(20000)
    const so = guiaMotions(im({ so: true, ids: ['xn', 'xz'], n: 1 }))
    expect(so.startsWith(guiaTipos(['xn', 'xz']) + '\n\n')).toBe(true)
    expect(so).toContain('Marque o momento mais forte, e só eles.')
    expect(tiposDoPedido(im({ so: true, ids: ['xn', 'xz'] }))).toEqual(['xn', 'xz'])
    // nas falas marcadas, as cenas que ela já escolheu para elas
    expect(tiposDoPedido(null, ['xq'])).toEqual([...MO_COMUNS, 'xq'])
  })
  it('o motion que a pessoa fez do zero entra como mais um tipo, com o que cada texto dele é', () => {
    const texto = (id: string, campo: string, s: string, px: number): CamadaTexto => ({
      id, tipo: 'texto', campo, s, x: 0, y: 0, w: 400, h: 100, quando: 0, fonte: 'inter', peso: 700, px, cor: '#ffffff', realce: '#ffd23f', efeito: '#000000',
      caixa: false, esp: 0, lh: 1.2, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe',
    })
    const d: DesenhoLivre = { pe: false, camadas: [texto('a', 't1', 'Dica\ndo dia', 40), texto('b', 't2', 'Grave perto da janela', 110), texto('c', 't3', 'x'.repeat(300), 30)], saida: 'some', som: 'suave', dur: 5 }
    const dela: MotionDela = { n: 'Meu "quadro"\nda semana', d }
    const g = guiaDela(dela)
    expect(g.split('\n')).toHaveLength(1)
    expect(g).toMatch(/^- lv = /)
    // (na ordem em que se leem; o de letra maior é o título)
    expect(g).toContain('(texto, titulo, rotulo)')
    expect(g).toContain('titulo = "Grave perto da janela", até 29 letras')
    expect(g).toContain('texto = "Dica / do dia", até 15 letras')
    expect(g).toContain('até 140 letras')
    expect(g).not.toContain('x'.repeat(81))
    // (nas ferramentas de quem conecta a IA dela, os campos são os próprios textos)
    expect(guiaDela(dela, true)).toContain('(t1, t2, t3)')
    expect(tiposDoPedido(null, [], dela)).toEqual([...MO_COMUNS, 'lv'])
    const inteiro = guiaMotions(null, [], dela)
    expect(inteiro).toBe(guiaTipos() + '\n' + g + '\n\n' + guiaFala())
    // quando ela quer só os momentos de impacto, ele fica de fora
    const so = impactoDe({ ...SEM_IMPACTO, on: true, so: true }, 240, 40, false)!
    expect(tiposDoPedido(so, [], dela)).toEqual([...CENAS_NA_TELA])
    expect(guiaMotions(so, [], dela)).not.toContain('lv = ')
    const todos = impactoDe({ ...SEM_IMPACTO, on: true }, 240, 40, false)!
    expect(tiposDoPedido(todos, [], dela)).toEqual([...MO_COMUNS, ...CENAS_NA_TELA, 'lv'])
    expect(guiaMotions(todos, [], dela).length).toBeLessThan(21000)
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

describe('quantos motions entram', () => {
  const v = { dur: 240, falas: 40, emPe: false, tem: 0, cenas: 0 }
  const quer = (x: Partial<GostoImpacto> = {}): GostoImpacto => ({ ...SEM_IMPACTO, on: true, ...x })
  const n = (g: GostoImpacto, x: Partial<typeof v> = {}) => {
    const { im, alvo } = contaMotions('medida', g, { ...v, ...x })
    return [alvo, im?.n ?? 0]
  }
  it('os momentos de impacto entram além dos outros', () => {
    expect([n(SEM_IMPACTO), n(quer()), n(quer({ n: 2 })), n(quer({ so: true }))]).toEqual([[12, 0], [17, 5], [14, 2], [5, 5]])
  })
  it('os que o vídeo já tem são descontados, cada um do seu lado', () => {
    expect(n(quer(), { tem: 9, cenas: 3 })).toEqual([8, 2])
    expect(n(SEM_IMPACTO, { tem: 9, cenas: 3 })).toEqual([6, 0])
    // (só os de impacto, com todos os que cabem já no vídeo: nada a criar)
    expect(n(quer({ so: true }), { tem: 5, cenas: 5 })).toEqual([0, 0])
  })
  it('num vídeo curtinho, um; nunca mais que as falas, nem mais de um a cada três', () => {
    expect(n(quer({ so: true }), { dur: 12, falas: 3 })).toEqual([1, 1])
    expect(n(quer(), { dur: 12, falas: 2 })[0]).toBeLessThanOrEqual(2)
    expect(n(quer({ n: 12 }), { falas: 9 })[1]).toBe(3)
    expect(n(quer(), { falas: 0 })[1]).toBe(0)
  })
})
