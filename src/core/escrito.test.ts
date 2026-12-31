import { describe, expect, it } from 'vitest'
import { acharTextos, limpo, textoEm, type Escrito } from './escrito'

/** Palavras numa linha: cada letra com 10 px, 40 de altura. */
function linha(s: string, x = 0, y = 0): Escrito[] {
  let a = x
  return s.split(' ').map((p) => {
    const w = p.length * 10
    const r = { s: p, x0: a, y0: y, x1: a + w, y1: y + 40 }
    a += w + 10
    return r
  })
}
const letras = (s: string, x = 0, y = 0): Escrito[] => [...s].map((l, i) => ({ s: l, x0: x + i * 10, y0: y, x1: x + i * 10 + 10, y1: y + 40 }))
const ids = (xs: { id: string }[]) => xs.map((x) => x.id).sort()

describe('achar os textos num desenho', () => {
  it('compara só letras e números, sem acento nem maiúscula; o que só tem sinais fica como é', () => {
    expect(limpo('Ação, *já*!')).toBe('acaoja')
    expect(limpo('?!')).toBe('?!')
    expect(limpo('Привет')).toBe('привет')
  })
  it('junta as palavras de volta, em mais de uma linha, e diz onde o texto está', () => {
    const es = [...linha('PARTE 2'), ...linha('O QUE PRENDE', 0, 100), ...linha('A ATENÇÃO', 0, 150)]
    const r = acharTextos(es, [{ id: 'titulo', s: 'O que prende a *atenção*' }, { id: 'rotulo', s: 'Parte 2' }])
    expect(ids(r)).toEqual(['rotulo', 'titulo'])
    expect(r.find((x) => x.id === 'titulo')).toMatchObject({ x0: 0, y0: 100, x1: 120, y1: 190 })
    expect(textoEm(r, 20, 170)?.id).toBe('titulo')
    expect(textoEm(r, 20, 60)).toBeNull()
    expect(textoEm(r, 20, 45, 8)?.id).toBe('rotulo')
  })
  it('letra por letra, com a sombra de cada uma escrita antes dela', () => {
    const es = letras('CRIATIVIDADE').flatMap((l) => [{ ...l, x0: l.x0 + 9, x1: l.x1 + 9, y0: l.y0 + 9, y1: l.y1 + 9 }, l])
    const r = acharTextos(es, [{ id: 'texto', s: 'Criatividade' }])
    expect(r).toHaveLength(1)
    expect(r[0].x1).toBeGreaterThanOrEqual(120)
  })
  it('as camadas do relevo contam uma vez só, e a palavra que se repete aparece em cada lugar', () => {
    const camadas = Array.from({ length: 6 }, (_, i) => linha('OFERTA', i, i)[0])
    const r = acharTextos([...camadas, ...linha('OFERTA', 0, 300)], [{ id: 'rotulo', s: 'Oferta' }])
    expect(r).toHaveLength(2)
    expect(r.map((x) => x.y0).sort((a, b) => a - b)).toEqual([5, 300])
  })
  it('dois campos com o mesmo texto não ficam no mesmo lugar', () => {
    const r = acharTextos([...linha('Sim'), ...linha('Sim', 0, 200)], [{ id: 'a', s: 'Sim' }, { id: 'b', s: 'Sim' }])
    expect(ids(r)).toEqual(['a', 'b'])
    expect(r[0].y0).not.toBe(r[1].y0)
  })
  it('pela metade (o resto ainda vai entrar), o texto já é achado; duas letras soltas não bastam', () => {
    const r = acharTextos(linha('Grave com'), [{ id: 'texto', s: 'Grave com a luz da janela' }, { id: 'x', s: 'Comece agora' }])
    expect(ids(r)).toEqual(['texto'])
    expect(acharTextos(linha('a o'), [{ id: 'texto', s: 'Fala o que importa' }])).toEqual([])
  })
  it('escrito junto com outra coisa numa linha só, ele é achado na linha', () => {
    const r = acharTextos([{ s: 'Fonte: IBGE', x0: 0, y0: 0, x1: 110, y1: 40 }], [{ id: 'texto', s: 'IBGE' }])
    expect(r).toMatchObject([{ id: 'texto', x0: 0, y0: 0, x1: 110, y1: 40 }])
  })
  it('o número que ainda conta é o maior que sobrou', () => {
    const es = [...linha('37%', 0, 100).map((x) => ({ ...x, y1: 260 })), ...linha('12', 400, 0), ...linha('assistem sem som', 0, 300)]
    const r = acharTextos(es, [{ id: 'numero', s: '85%', sobra: true }, { id: 'legenda', s: 'assistem sem som' }])
    expect(r.find((x) => x.id === 'numero')).toMatchObject({ y0: 100, y1: 260 })
    expect(acharTextos(es, [{ id: 'numero', s: '85%' }])).toEqual([])
  })
})
