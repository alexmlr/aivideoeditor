import { describe, expect, it } from 'vitest'
import { cobrir, espalhar, GRAVACAO_S, janelaLivre, MAX_CURTAS, repartir, type MidiaDela, type OndeCobre, type Peca } from './cobrir'
import { PERTO_CORTE } from './cortesIA'

const video = (id: string, dur: number): MidiaDela => ({ id, nome: id + '.mp4', video: true, dur })
const imagem = (id: string): MidiaDela => ({ id, nome: id + '.png', video: false, dur: 0 })
/** Falas de `cada` segundos, coladas, por `dur` segundos. */
const falas = (dur: number, cada = 5): [number, number][] => Array.from({ length: Math.round(dur / cada) }, (_, i) => [i * cada, (i + 1) * cada])
const onde = (x: Partial<OndeCobre>): OndeCobre => ({ longas: [], curtas: [], momentos: {}, falas: falas(300), ocupados: [], cortes: [], ...x })
const cobre = (ps: Peca[]) => ps.reduce((s, p) => s + p.b - p.a, 0)

describe('repartir', () => {
  const o = { dur: 120, vertical: false }
  it('cobrindo o vídeo, as gravações tocam em sequência; nos momentos certos, todas têm um momento', () => {
    const ms = [video('jogo', 600), imagem('placar'), video('gol', 8), video('limite', GRAVACAO_S)]
    expect(repartir(ms, { ...o, cobrir: true })).toEqual({ longas: [ms[0], ms[3]], curtas: [ms[1], ms[2]] })
    expect(repartir(ms, { ...o, cobrir: false })).toEqual({ longas: [], curtas: ms })
  })
  it('com mídias demais, entram as que têm a ver com a fala e, das outras, algumas do começo ao fim da lista', () => {
    const ms = [...Array.from({ length: 40 }, (_, i) => imagem('IMG_' + i)), imagem('Fábrica de sapatos'), imagem('video final')]
    const { curtas } = repartir(ms, { ...o, cobrir: false, fala: 'Hoje eu visitei uma fabrica, e o vídeo final ficou assim.' })
    expect(curtas).toHaveLength(15)
    expect(curtas.map((m) => m.id)).toContain('Fábrica de sapatos')
    expect(curtas).toEqual(ms.filter((m) => curtas.includes(m)))
    const n = curtas.filter((m) => m.id.startsWith('IMG')).map((m) => Number(m.id.slice(4)))
    expect(n[0]).toBeLessThan(5)
    expect(n[n.length - 1]).toBeGreaterThan(34)
  })
  it('num vídeo muito longo há um limite, e num curtinho entram pelo menos duas', () => {
    const ms = Array.from({ length: 200 }, (_, i) => imagem('a' + i))
    expect(repartir(ms, { cobrir: true, dur: 9999, vertical: false }).curtas).toHaveLength(MAX_CURTAS)
    expect(repartir(ms, { cobrir: false, dur: 6, vertical: true }).curtas).toHaveLength(2)
  })
  it('espalhar', () => {
    expect(espalhar([1, 2, 3], 5)).toEqual([1, 2, 3])
    expect(espalhar([1, 2, 3, 4, 5, 6], 2)).toEqual([2, 5])
    expect(espalhar([1, 2], 0)).toEqual([])
  })
})

describe('janelaLivre', () => {
  it('quem fala fica no começo e no fim, e a mídia entra na virada de uma fala', () => {
    expect(janelaLivre(falas(300, 7))).toEqual([7, 294])
  })
  it('num vídeo curto, menos', () => {
    const [a, b] = janelaLivre([[0, 20]])
    expect([a, b]).toEqual([3, 17.6])
  })
  it('depois da abertura, conta a partir da primeira fala', () => {
    expect(janelaLivre(falas(100).map(([a, b]) => [a + 4, b + 4]))[0]).toBe(9)
  })
  it('sem falas', () => expect(janelaLivre([])).toEqual([0, 0]))
})

describe('cobrir', () => {
  it('uma gravação longa cobre tudo entre o começo e o fim, em blocos que continuam um no outro', () => {
    const ps = cobrir(onde({ longas: [video('jogo', 1800)] }))
    expect(ps[0]).toMatchObject({ id: 'jogo', a: 5, mi: 0, entra: true, sai: false })
    expect(ps[ps.length - 1]).toMatchObject({ b: 295, entra: false, sai: true })
    ps.forEach((p, i) => i && expect([p.a, p.mi]).toEqual([ps[i - 1].b, ps[i - 1].mi + ps[i - 1].b - ps[i - 1].a]))
    expect(ps.length).toBeGreaterThan(8)
    for (const p of ps) expect(p.b - p.a).toBeLessThanOrEqual(36)
  })
  it('várias gravações: cada uma com a parte dela, na ordem, sem quem fala aparecer no meio', () => {
    const ps = cobrir(onde({ longas: [video('a', 300), video('b', 600), video('c', 300)] }))
    expect(cobre(ps)).toBeCloseTo(290, 1)
    const de = (id: string) => cobre(ps.filter((p) => p.id === id))
    expect(de('b')).toBeGreaterThan(de('a') * 1.6)
    expect([...new Set(ps.map((p) => p.id))]).toEqual(['a', 'b', 'c'])
    expect(ps.filter((p) => p.entra)).toHaveLength(1)
  })
  it('as imagens entram no momento delas, e a gravação continua de onde parou', () => {
    const ps = cobrir(onde({ longas: [video('jogo', 900)], curtas: [imagem('placar')], momentos: { placar: 61 } }))
    const i = ps.findIndex((p) => p.id === 'placar')
    expect(ps[i]).toMatchObject({ a: 61, b: 66, entra: false, sai: false })
    expect(ps[i + 1].mi).toBeCloseTo(ps[i - 1].mi + ps[i - 1].b - ps[i - 1].a, 3)
  })
  it('gravação curta para o tamanho do vídeo: entra em pedaços do começo ao fim, com quem fala entre eles', () => {
    const ps = cobrir(onde({ longas: [video('tela', 70)] }))
    expect(cobre(ps)).toBeCloseTo(70, 1)
    expect(ps).toHaveLength(5)
    expect(ps[0].a).toBeLessThan(15)
    expect(ps[4].b).toBeGreaterThan(230)
    for (const p of ps) expect([p.entra, p.sai, p.a % 5]).toEqual([true, true, 0])
  })
  it('só imagens: cada uma até a próxima, por no máximo 6 s', () => {
    const curtas = Array.from({ length: 40 }, (_, i) => imagem('i' + i))
    const ps = cobrir(onde({ curtas, momentos: Object.fromEntries(curtas.map((m, i) => [m.id, 6 + i * 7])) }))
    expect(ps).toHaveLength(40)
    for (const p of ps) expect(p.b - p.a).toBeLessThanOrEqual(7.4)
    // (o respiro de 1 s entre elas some: quem fala não pisca na tela)
    expect(ps.slice(1).every((p) => !p.entra)).toBe(true)
  })
  it('sem momentos (a IA não respondeu), elas se espalham', () => {
    const ps = cobrir(onde({ curtas: [imagem('a'), imagem('b'), imagem('c')] }))
    expect(ps.map((p) => Math.round(p.a / 50))).toEqual([1, 3, 5])
  })
  it('os momentos no fim do vídeo não deixam ninguém de fora', () => {
    const curtas = Array.from({ length: 12 }, (_, i) => imagem('i' + i))
    const ps = cobrir(onde({ curtas, momentos: Object.fromEntries(curtas.map((m) => [m.id, 299])) }))
    expect(new Set(ps.map((p) => p.id)).size).toBe(12)
  })
  it('a entrada e a saída com quem fala na tela ficam longe dos cortes', () => {
    const cortes = falas(300).map((f) => f[0])
    const ps = cobrir(onde({ longas: [video('tela', 70)], cortes }))
    for (const p of ps) for (const x of [p.a, p.b]) expect(Math.min(...cortes.map((c) => Math.abs(c - x)))).toBeGreaterThanOrEqual(PERTO_CORTE)
  })
  it('sem falas, sem mídias ou com o vídeo todo tomado, nada entra', () => {
    expect(cobrir(onde({ longas: [video('a', 90)], falas: [] }))).toEqual([])
    expect(cobrir(onde({}))).toEqual([])
    expect(cobrir(onde({ longas: [video('a', 90)], ocupados: [[0, 300]] }))).toEqual([])
  })
  it('com qualquer mistura: nada se sobrepõe, nada passa do que o vídeo tem, e cada um continua de onde parou', () => {
    // (sorteio com semente: o mesmo em toda rodada)
    let s = 7
    const rnd = (a: number, b: number) => ((s = (s * 48271) % 2147483647), a + (s / 2147483647) * (b - a))
    for (let k = 0; k < 400; k++) {
      const fs: [number, number][] = []
      for (let t = rnd(0, 6), n = Math.floor(rnd(1, 60)); n > 0; n--) fs.push([t, (t += rnd(0.6, 14))])
      const fim = fs[fs.length - 1][1]
      const longas = Array.from({ length: Math.floor(rnd(0, 4)) }, (_, i) => video('L' + i, rnd(GRAVACAO_S, 700)))
      const curtas = Array.from({ length: Math.floor(rnd(0, 25)) }, (_, i) => (rnd(0, 1) < 0.5 ? imagem('i' + i) : video('v' + i, rnd(0.6, 24))))
      const momentos = Object.fromEntries(curtas.filter(() => rnd(0, 1) < 0.8).map((m) => [m.id, rnd(-3, fim + 5)]))
      const ocupados = Array.from({ length: Math.floor(rnd(0, 4)) }, (): [number, number] => {
        const a = rnd(0, fim)
        return [a, a + rnd(1, 20)]
      })
      const cortes = fs.map((f) => f[0]).filter(() => rnd(0, 1) < 0.6)
      const ps = cobrir({ longas, curtas, momentos, falas: fs, ocupados, cortes })
      const [ini, ate] = janelaLivre(fs)
      const usado = new Map<string, number>()
      ps.forEach((p, i) => {
        expect(p.b - p.a).toBeGreaterThan(0.5)
        expect(p.a).toBeGreaterThanOrEqual(ini - 0.03)
        expect(p.b).toBeLessThanOrEqual(ate + 0.03)
        if (i) expect(p.a).toBeGreaterThanOrEqual(ps[i - 1].b - 0.002)
        for (const [a, b] of ocupados) expect(Math.min(p.b, b) - Math.max(p.a, a)).toBeLessThan(0.05)
        expect(p.mi).toBeCloseTo(usado.get(p.id) ?? 0, 1)
        usado.set(p.id, (usado.get(p.id) ?? 0) + p.b - p.a)
      })
      for (const m of [...longas, ...curtas]) if (m.video) expect(usado.get(m.id) ?? 0).toBeLessThanOrEqual(m.dur + 0.1)
      // (com gravação de sobra, quase tudo o que está livre fica coberto)
      const pontos = Array.from({ length: Math.floor((ate - ini) * 5) }, (_, i) => ini + i / 5).filter((x) => !ocupados.some(([a, b]) => x >= a - 3 && x <= b + 3))
      if (pontos.length > 150 && longas.reduce((t, m) => t + m.dur, 0) > (ate - ini) * 1.3)
        expect(pontos.filter((x) => ps.some((p) => x >= p.a && x <= p.b)).length / pontos.length).toBeGreaterThan(0.85)
    }
  })
})
