import { describe, expect, it } from 'vitest'
import { fimDo, mouseEm, poseEm, quadroDo, type CenaDados } from './cenaDados'
import { CENA_LINHA, COMO, ITENS_LINHA } from './cenas'
import { ABAS, TIPOS_VIDEO } from './escolhasIA'
import { exemploDe, EXEMPLO_TIPO } from './exemplos'

const todas: [string, CenaDados][] = [...Object.entries(COMO).map(([k, c]) => [k, c.cena] as [string, CenaDados]), ...ABAS.map((a) => [a.id, exemploDe(a.id).cena] as [string, CenaDados]), ...Object.entries(EXEMPLO_TIPO).map(([k, x]) => [k, x.cena] as [string, CenaDados]), ['linha', CENA_LINHA]]

describe('cenas que explicam as telas', () => {
  it('cada etapa tem três passos, e a cena passa pelos três na ordem', () => {
    for (const [k, c] of Object.entries(COMO)) {
      expect(c.passos, k).toHaveLength(3)
      expect([...new Set(c.cena.quadros)], k).toEqual([0, 1, 2])
      expect(c.cena.quadros, k).toEqual([...c.cena.quadros].sort())
      expect(quadroDo(c.cena, 0)).toBe(0)
      expect(fimDo(c.cena, 2)).toBe(c.cena.quadros.length - 1)
    }
  })
  it('nada muda num quadro que não existe, e o ponteiro fica dentro da cena', () => {
    for (const [k, c] of todas) {
      const n = c.quadros.length
      for (const p of c.pecas) for (const q of Object.keys(p.em ?? {})) expect(+q, k).toBeLessThanOrEqual(c === CENA_LINHA || k === 'legendas' ? n : n - 1)
      for (const [q, m] of Object.entries(c.mouse ?? {})) {
        expect(+q, k).toBeLessThan(n)
        for (const v of [m.x, m.y]) expect(v >= 0 && v <= 100, k).toBe(true)
      }
    }
  })
  it('o que não muda vale do quadro anterior, e o clique vale só no quadro dele', () => {
    const c: CenaDados = { quadros: [0, 1, 2], mouse: { 1: { x: 5, y: 6, clica: true } }, pecas: [{ t: 'barra', de: { x: 1, y: 2, w: 3, h: 4 }, em: { 1: { x: 9 } } }] }
    expect(poseEm(c.pecas[0], 0).x).toBe(1)
    expect(poseEm(c.pecas[0], 2)).toMatchObject({ x: 9, y: 2 })
    expect(mouseEm(c, 0)).toBeNull()
    expect(mouseEm(c, 1)?.clica).toBe(true)
    expect(mouseEm(c, 2)).toEqual({ x: 5, y: 6 })
  })
  it('no Controle de Efeitos, o ponteiro clica em cada item, e só ele acende', () => {
    ITENS_LINHA.forEach((_, q) => {
      const m = mouseEm(CENA_LINHA, q)!
      expect(m.clica).toBe(true)
      const acesos = CENA_LINHA.pecas.filter((p) => poseEm(p, q).on)
      expect(acesos).toEqual([CENA_LINHA.pecas[q]])
      const { x, y, w, h } = acesos[0].de
      expect(m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h).toBe(true)
    })
  })
  it('toda pergunta conta o que ela muda no vídeo', () => {
    for (const a of ABAS) expect(a.explica.length > 20 , a.id).toBe(true)
  })
  it('todo tipo de vídeo tem o exemplo dele, em três momentos, na ordem', () => {
    expect(Object.keys(EXEMPLO_TIPO).sort()).toEqual(TIPOS_VIDEO.map((t) => t.id).sort())
    for (const x of [...ABAS.map((a) => exemploDe(a.id)), ...Object.values(EXEMPLO_TIPO)]) {
      expect([...new Set(x.cena.quadros)]).toEqual([0, 1, 2])
      expect(x.cena.quadros).toEqual([...x.cena.quadros].sort())
    }
  })
  it('nas cores, o exemplo usa as três que a pessoa escolheu', () => {
    const usadas = exemploDe('cores', '', ['#111111', '#222222', '#333333']).cena.pecas.map((p) => p.de.cl)
    for (const c of ['#111111', '#222222', '#333333']) expect(usadas).toContain(c)
  })
})
