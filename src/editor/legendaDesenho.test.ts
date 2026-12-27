// O que a legenda mostra em cada quadro do vídeo exportado. (O desenho em si é conferido no navegador, contra o HTML da prévia.)
import { describe, expect, it } from 'vitest'
import { calcRanges, src2ed } from '../core/trechos'
import type { FontePlano } from '../core/plano'
import type { Fala, ItemRoteiro } from '../core/tipos'
import { comVinhetas, PASSA_PADRAO } from '../core/vinheta'
import { alturaEm, curva, letrasNaTela, planejarLegenda, type JanelaMotion, type PlanoLeg } from './legendaDesenho'
import { alturaLivre, LEG_PADRAO, linhasDaVez, type CfgLeg } from './legendas'

const FPS = 30000 / 1001
const cfg = (o: Partial<CfgLeg> = {}): CfgLeg => ({ ...LEG_PADRAO, on: true, estilo: 'destaque', ...o })
/** Uma fala com as palavras coladas, de 0,4 s cada. */
const fala = (uid: number, start: number, s: string, mais: Partial<Fala> = {}) => {
  const words = s.split(' ').map((t, k) => ({ t, s: start + k * 0.4, e: start + (k + 1) * 0.4 }))
  return { type: 'row', uid, t: s, cut: false, start, end: words[words.length - 1].e, words, ...mais } as unknown as ItemRoteiro
}
const fontes = [{ name: 'a.mp4', off: 0, dur: 60, w: 1920, h: 1080 }] as unknown as FontePlano[]
const items = [fala(1, 1, 'quem fala bem vende mais'), fala(2, 5, 'esta fala foi cortada', { cut: true }), fala(3, 10, 'posicionamento é escolha')]
const base = calcRanges(items, fontes, 30)
const planejar = (o: Partial<CfgLeg> = {}, motions: JanelaMotion[] = [], tr = base, W = 1920, H = 1080) => planejarLegenda({ items, cfg: cfg(o), W, H, ranges: tr.ranges, edDur: tr.edDur, motions })
const noAr = (p: PlanoLeg, q: number) => p.passos.filter((x) => x.q <= q).pop()!
const palavra = (p: PlanoLeg, x: number) => {
  const s = noAr(p, Math.round(x * FPS))
  return s.b < 0 ? null : (p.blocos[s.b].l.flat()[s.i]?.t ?? '')
}
const em = (s: number, tr = base) => src2ed(tr.ranges, tr.edDur, s)

describe('curva (cubic-bezier do CSS)', () => {
  it('as curvas conhecidas', () => {
    expect(curva(0, 0, 1, 1)(0.37)).toBeCloseTo(0.37, 4)
    expect(curva(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.8024, 3)
    expect(curva(0, 0, 0.58, 1)(0.5)).toBeCloseTo(0.6846, 3)
  })
  it('nas pontas ela é exata, e uma curva de pulo passa de 1 antes de parar', () => {
    const pulo = curva(0.3, 1.6, 0.5, 1)
    expect([pulo(-1), pulo(0), pulo(1), pulo(3)]).toEqual([0, 0, 1, 1])
    expect(Math.max(...Array.from({ length: 50 }, (_, k) => pulo(k / 50)))).toBeGreaterThan(1.02)
  })
})

describe('o que está na tela', () => {
  it('segue a fala no tempo do vídeo editado, sem a parte cortada', async () => {
    const p = await planejar()
    expect(p.n).toBe(Math.round(base.edDur * FPS))
    expect(palavra(p, em(1.2))).toBe('quem')
    expect(palavra(p, em(2.8))).toBe('mais')
    expect(palavra(p, em(10.2))).toBe('posicionamento')
    expect(palavra(p, em(10.6))).toBe('é')
    expect(p.blocos.flatMap((b) => b.l.flat().map((w) => w.t))).not.toContain('cortada')
  })
  it('os passos começam no quadro 0, sobem e acabam dentro do vídeo; cada palavra entra na hora dela', async () => {
    const p = await planejar()
    expect(p.passos[0].q).toBe(0)
    p.passos.slice(1).forEach((s, k) => expect(s.q).toBeGreaterThan(p.passos[k].q))
    expect(p.passos[p.passos.length - 1].q).toBeLessThan(p.n)
    // (a hora certa cai no quadro em que a palavra aparece ou no intervalo antes dele)
    for (const s of p.passos) {
      expect(s.t0).toBeLessThanOrEqual(s.q / FPS + 1e-9)
      expect(s.t0).toBeGreaterThanOrEqual((s.q - 1) / FPS - 1e-9)
    }
  })
  it('com a abertura, nada aparece nela, e o resto anda junto com a fala', async () => {
    const tr = comVinhetas(base, [{ lado: 'abre', dur: 4, passa: PASSA_PADRAO }])
    const [a, b] = [await planejar(), await planejar({}, [], tr)]
    const primeira = b.passos.find((s) => s.b >= 0)!
    expect(primeira.q / FPS).toBeGreaterThan(3)
    expect(b.n - a.n).toBe(Math.round(tr.edDur * FPS) - Math.round(base.edDur * FPS))
    expect(palavra(b, em(10.2, tr))).toBe('posicionamento')
  })
  it('nos estilos de uma palavra por vez, a primeira já aparece com o bloco', async () => {
    for (const estilo of ['palavra', 'letra'] as const) expect((await planejar({ estilo })).passos.filter((s) => s.b >= 0).every((s) => s.i >= 0), estilo).toBe(true)
  })
  it('as letras na tela: nenhuma sem legenda, e só as que o estilo mostra', async () => {
    const p = await planejar({ estilo: 'classica' })
    expect(letrasNaTela(p, p.passos.find((s) => s.b < 0)!)).toBe(0)
    const cheia = p.passos.find((s) => s.b >= 0)!
    expect(letrasNaTela(p, cheia)).toBe(p.blocos[cheia.b].l.flat().reduce((a, w) => a + w.t.length + 1, 0))
    // (na Máquina de escrever, o que ainda não foi dito não aparece)
    const m = await planejar({ estilo: 'maquina' })
    const segunda = m.passos.find((s) => s.b >= 0 && s.i === 1)!
    expect(letrasNaTela(m, segunda)).toBe('quem fala'.length + 1)
  })
})

describe('a altura', () => {
  it('sem motion, é a escolhida do começo ao fim', async () => {
    const p = await planejar({ y: 70 })
    expect(p.alturas).toEqual([{ q: 0, y: 70, de: 70 }])
    expect(alturaEm(p.alturas, p.n - 1)).toBe(70)
  })
  it('com um motion no lugar dela, desliza para o lugar livre e volta', async () => {
    const caixa = { x0: 20, x1: 80, y0: 70, y1: 95 }
    const [de, ate] = [em(1.8), em(2.5)]
    const p = await planejar({}, [{ de, ate, caixa }])
    const livre = alturaLivre(p.cfg, false, [caixa])
    expect(livre).not.toBe(86)
    expect(p.alturas.map((a) => [a.y, a.de])).toEqual([[86, 86], [livre, 86], [86, livre]])
    const q = p.alturas[1].q
    expect(q / FPS).toBeCloseTo(de, 1)
    expect(alturaEm(p.alturas, q)).toBe(86)
    const meio = alturaEm(p.alturas, q + 4)
    expect(meio).toBeGreaterThan(livre)
    expect(meio).toBeLessThan(86)
    expect(alturaEm(p.alturas, q + 9)).toBe(livre)
  })
  it('aparecendo com o motion já na tela, nasce no lugar livre, sem deslizar', async () => {
    const caixa = { x0: 20, x1: 80, y0: 70, y1: 95 }
    const p = await planejar({}, [{ de: em(3.2), ate: em(12), caixa }])
    const livre = alturaLivre(p.cfg, false, [caixa])
    const a = p.alturas.find((x) => x.y === livre)!
    expect(a.de).toBe(livre)
    expect(noAr(p, a.q).q).toBe(a.q)
  })
})

describe('linhasDaVez', () => {
  const l = [['um', 'dois', 'três'], ['quatro', 'cinco']].map((ln) => ln.map((t) => ({ t, s: 0, e: 1 })))
  const como = (estilo: CfgLeg['estilo'], i: number, porLinha?: number) => linhasDaVez(l, i, estilo, porLinha).map((ln) => ln.map((x) => x.w.t + ':' + x.est).join(' '))
  it('o que já foi dito, a da vez e o que vem, nas mesmas linhas', () => {
    expect(como('karaoke', 1)).toEqual(['um:dita dois:agora três:vem', 'quatro:vem cinco:vem'])
    expect(como('karaoke', -1)).toEqual(['um:vem dois:vem três:vem', 'quatro:vem cinco:vem'])
  })
  it('Palavra a palavra: só a da vez', () => {
    expect(como('palavra', 3)).toEqual(['quatro:agora'])
    expect(como('palavra', -1)).toEqual(['um:agora'])
  })
  it('Letra a letra: o grupo da palavra da vez, com as linhas dele', () => {
    expect(como('letra', 1, 25).join(' ')).toContain('dois:agora')
    expect(como('letra', 4, 10).join(' ')).toContain('cinco:agora')
  })
})
