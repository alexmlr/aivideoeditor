// "Corrigir palavra": a frase que vai para a IA e a troca no roteiro (e a volta).
import { describe, expect, it } from 'vitest'
import { correcaoDe, MAX_FRASE, montarFrase, remarcar, trocarPalavras, vestir } from './regravar'
import type { Fala, ItemRoteiro, PalavraFala } from './tipos'

/** Uma fala a partir do texto: 0,3 s por palavra, começando em `s`. "~palavra" = cortada. */
function fala(texto: string, s: number, extra: Partial<Fala> = {}): Fala {
  const words = texto.split(' ').map((t, k): PalavraFala => ({ t: t.replace('~', ''), s: s + k * 0.3, e: s + k * 0.3 + 0.25, cut: t.startsWith('~') }))
  return { type: 'row', uid: Math.round(s * 10) + 1, t: texto, start: s, end: words[words.length - 1].e, cut: false, words, ...extra }
}
const junto = () => true
const nunca = () => false
const texto = (it: ItemRoteiro) => (it as Fala).words!.map((w) => w.t).join(' ')

describe('vestir', () => {
  it('guarda a pontuação e a maiúscula da palavra antiga', () => {
    expect(vestir(['mais.'], 'melhor', false)).toEqual(['melhor.'])
    expect(vestir(['Terça,'], 'quinta', true)).toEqual(['Quinta,'])
    expect(vestir(['"Terça"'], 'quinta feira', true)).toEqual(['"Quinta', 'feira"'])
  })
  it('no meio da frase, vale a letra que a pessoa escreveu; e a pontuação dela também', () => {
    expect(vestir(['Maria'], 'joana', false)).toEqual(['joana'])
    expect(vestir(['mais.'], 'melhor!', false)).toEqual(['melhor!'])
    expect(vestir(['50%'], '60%', false)).toEqual(['60%'])
  })
})

describe('montarFrase', () => {
  it('fala comum: vai inteira, com a palavra trocada e as falas vizinhas só como contexto', () => {
    const items: ItemRoteiro[] = [fala('Antes disso tudo aqui.', 0), fala('Não é porque elas postam mais vezes que as outras marcas do mercado.', 5), fala('Depois vem o resto.', 12)]
    const f = montarFrase(items, 1, 5, 5, 'melhor', junto)!
    expect(f.texto).toBe('Não é porque elas postam melhor vezes que as outras marcas do mercado.')
    expect(f.antes).toBe('Antes disso tudo aqui.')
    expect(f.depois).toBe('Depois vem o resto.')
    expect([f.de, f.ate, f.min, f.max, f.novas]).toEqual([5, 5, 0, 12, ['melhor']])
    expect(f.pals).toHaveLength(13)
    expect(f.texto.split(' ')).toHaveLength(f.pals.length)
  })

  it('fala curta: leva a vizinha junto, sem a troca passar para ela', () => {
    const items: ItemRoteiro[] = [fala('E aí vem um erro comum:', 0), fala('tentar falar sobre tudo.', 2.4)]
    const f = montarFrase(items, 1, 3, 3, 'nada', junto)!
    expect(f.texto).toBe('E aí vem um erro comum: tentar falar sobre nada.')
    expect([f.de, f.ate, f.min, f.max]).toEqual([9, 9, 6, 9])
    // de outra pessoa ou de outra parte, não
    expect(montarFrase(items, 1, 3, 3, 'nada', nunca)!.texto).toBe('tentar falar sobre nada.')
    // longe demais no tempo, também não
    expect(montarFrase([fala('E aí vem um erro comum:', 0), fala('tentar falar sobre tudo.', 9)], 1, 3, 3, 'nada', junto)!.texto).toBe('tentar falar sobre nada.')
  })

  it('o que foi cortado não é falado, e a troca não passa por cima de um corte', () => {
    const f = montarFrase([fala('Quanto mais ~né genérica é a sua comunicação hoje em dia, ~assim mais fácil é ser ignorado', 0)], 0, 3, 3, 'clara', junto)!
    expect(f.texto).toBe('Quanto mais clara é a sua comunicação hoje em dia, mais fácil é ser ignorado')
    expect([f.de, f.min, f.max]).toEqual([2, 2, 9])
    // com um corte no meio das palavras trocadas não dá: o som novo cairia em cima dele
    expect(montarFrase([fala('segunda ~né feira', 0)], 0, 0, 2, 'terça', junto)).toBeNull()
  })

  it('não cresce por cima de outra palavra regravada', () => {
    const it0 = fala('Escolha um território, desenvolva uma linguagem própria e compartilhe', 0)
    it0.words![2] = { ...it0.words![2], r: 'x.0', nova: true }
    const f = montarFrase([it0], 0, 5, 5, 'voz', junto)!
    expect([f.de, f.min, f.max]).toEqual([5, 3, 8])
  })

  it('fala comprida: só um pedaço, de uma pausa a outra, com a palavra dentro', () => {
    const longa = Array.from({ length: 12 }, (_, k) => 'parte' + k + ' com algumas palavras,').join(' ')
    const f = montarFrase([fala(longa, 0)], 0, 25, 25, 'várias', junto)!
    expect(f.texto.length).toBeLessThanOrEqual(MAX_FRASE)
    expect(f.texto.length).toBeGreaterThan(MAX_FRASE * 0.6)
    expect(f.texto).toContain('parte6 várias algumas palavras,')
    expect(f.texto).toMatch(/^parte\d+ .*,$/)
    expect(f.antes.endsWith('palavras,')).toBe(true)
    // sem nenhuma pausa: palavra por palavra, em volta
    const corrida = Array.from({ length: 60 }, (_, k) => 'palavra' + k).join(' ')
    const g = montarFrase([fala(corrida, 0)], 0, 30, 30, 'outra', junto)!
    expect(g.texto.length).toBeLessThanOrEqual(MAX_FRASE)
    expect(g.de).toBeGreaterThan(5)
    expect(g.pals.length - g.ate).toBeGreaterThan(5)
  })

  it('sem palavra certa, ou com a palavra já cortada, não há frase', () => {
    expect(montarFrase([fala('um dois', 0)], 0, 1, 1, '  ', junto)).toBeNull()
    expect(montarFrase([fala('um ~dois', 0)], 0, 1, 1, 'três', junto)).toBeNull()
  })
})

describe('trocarPalavras', () => {
  const novas = (ws: string[], s: number, r: string): PalavraFala[] => ws.map((t, k) => ({ t, s: s + k * 0.2, e: s + k * 0.2 + 0.18, cut: false, r, ...(t === t.toUpperCase() ? { nova: true } : {}) }))
  const base = (): Fala => fala('um dois três quatro cinco', 10)

  it('troca, muda de versão e volta: tempos, texto e duração acompanham', () => {
    const items = [base()]
    const a = trocarPalavras(items, 'c', novas(['dois', 'TRINTA', 'quatro'], 10.3, 'c.0'), { i: 0, k0: 1, k1: 3 }).items
    expect(texto(a[0])).toBe('um dois TRINTA quatro cinco')
    expect((a[0] as Fala).t).toBe('um dois TRINTA quatro cinco')
    const b = trocarPalavras(a, 'c', novas(['dois', 'TRINTA', 'E', 'TRÊS', 'quatro'], 10.31, 'c.1'))
    expect(texto(b.items[0])).toBe('um dois TRINTA E TRÊS quatro cinco')
    expect(b.mudou).toEqual([{ uid: 101, de: 2, ate: 2, novas: 3 }])
    const c = trocarPalavras(b.items, 'c', items[0].words!.slice(1, 4))
    expect(c.items[0]).toEqual({ ...items[0], d: expect.any(Number) })
    expect(items[0].words).toHaveLength(5)
  })

  it('na ponta da fala, o começo e o fim mudam junto', () => {
    const a = trocarPalavras([base()], 'c', [{ t: 'SEIS', s: 11.2, e: 11.9, cut: false, r: 'c.0', nova: true }], { i: 0, k0: 4, k1: 4 }).items[0] as Fala
    expect(a.end).toBe(11.9)
    expect(a.d).toBeCloseTo(1.9)
  })

  it('o que foi cortado continua cortado, também com outro número de palavras', () => {
    const a = trocarPalavras([base()], 'c', novas(['dois', 'TRINTA', 'quatro'], 10.3, 'c.0'), { i: 0, k0: 1, k1: 3 }).items
    ;(a[0] as Fala).words![1].cut = true
    ;(a[0] as Fala).words![2].cut = true
    const b = trocarPalavras(a, 'c', novas(['dois', 'TRINTA', 'E', 'TRÊS', 'quatro'], 10.3, 'c.1')).items[0] as Fala
    expect(b.words!.map((w) => w.cut)).toEqual([false, true, true, true, true, false, false])
  })

  it('com a fala quebrada no meio, cada palavra vai para a fala dela', () => {
    const [a] = trocarPalavras([base()], 'c', novas(['dois', 'TRINTA', 'quatro'], 10.3, 'c.0'), { i: 0, k0: 1, k1: 3 }).items as Fala[]
    const partes: ItemRoteiro[] = [
      { ...a, words: a.words!.slice(0, 3) },
      { ...a, uid: 7, words: a.words!.slice(3) },
    ]
    const r = trocarPalavras(partes, 'c', novas(['dois', 'VINTE', 'quatro'], 10.31, 'c.1')).items
    expect(r.map(texto)).toEqual(['um dois VINTE', 'quatro cinco'])
    expect((r[1] as Fala).start).toBeCloseTo(10.71)
  })

  it('sem a correção no roteiro, nada muda', () => {
    const items = [base()]
    expect(trocarPalavras(items, 'x', novas(['A'], 0, 'x.0')).items).toBe(items)
  })

  it('sabe de qual correção é cada palavra', () => {
    expect(correcaoDe({ r: 'ab12.2' })).toBe('ab12')
    expect(correcaoDe({})).toBe('')
  })
})

describe('remarcar', () => {
  it('as palavras escolhidas continuam as mesmas', () => {
    expect(remarcar([0, 2, 4], 2, 2, 1)).toEqual([0, 2, 4])
    expect(remarcar([0, 2, 4], 2, 2, 3)).toEqual([0, 2, 3, 4, 6])
    expect(remarcar([1, 2, 3, 5], 2, 4, 1)).toEqual([1, 2, 3])
    expect(remarcar([3], 1, 1, 0)).toEqual([2])
  })
})
