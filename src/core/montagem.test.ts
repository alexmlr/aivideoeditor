// A montagem do vídeo base: sem nada mexido, a conta é a de sempre; com blocos fora do lugar, espaços em branco e velocidade, o tempo vai e
// volta sem se perder, e o que está preso às falas anda com elas.
import { describe, expect, it } from 'vitest'
import type { SomExtra } from './audio/sons'
import type { Motion } from './motion'
import { esvaziarVao, foraDeOrdem, montagem, montar, motionsNaVelocidade, moverBloco, preverMover, mudarFx, mudarVao, mudarVel, naOrdem, ordemDoRoteiro, reancorar, semMontagem, temMontagem, trocarLugar, voltarAoLugar } from './montagem'
import { calcRanges, durEd, ed2src, ed2srcIni, ehVao, emRange, fimEd, pedacoNoEd, src2ed } from './trechos'
import type { Fala, Fonte, InsertFala, ItemRoteiro } from './tipos'

const FPS = 30
const FONTES = [{ id: 1, off: 0, dur: 1000 }] as (Fonte & { id: number })[]
const sorte = (a: number) => () => (a = (a * 16807) % 2147483647) / 2147483647
/** Uma fala com três palavras coladas. */
const fala = (uid: number, start: number, end: number, mais: Partial<Fala> = {}): Fala => {
  const p = (end - start) / 3
  return { type: 'row', uid, start, end, cut: false, t: 'fala ' + uid, words: [0, 1, 2].map((k) => ({ t: 'p' + uid + k, s: start + k * p, e: start + (k + 1) * p, cut: false })), ...mais }
}
/** Cinco falas de 4 s com 2 s de pausa (cada uma vira um bloco com corte dos dois lados). */
const cinco = () => [1, 2, 3, 4, 5].map((u) => fala(u, u * 6, u * 6 + 4))
const ordem = (l: ItemRoteiro[]) => montagem(l, FONTES, FPS).blocos.map((b) => b.uid)
const lugares = (l: ItemRoteiro[]) => montagem(l, FONTES, FPS).blocos.map((b) => [+b.a.toFixed(3), +b.b.toFixed(3)])
const bloco = (l: ItemRoteiro[], uid: number) => montagem(l, FONTES, FPS).blocos.find((b) => b.uid === uid)!
const roteiroSolto = (rnd: () => number, n = 10): ItemRoteiro[] => {
  let t = 0.5
  return Array.from({ length: n }, (_, k) => {
    const s = t + rnd() * (rnd() < 0.4 ? 0.5 : 2)
    t = s + 0.6 + rnd() * 3
    const it = fala(k + 1, s, t, { cut: rnd() < 0.2 })
    if (rnd() < 0.2) it.words![1].cut = true
    if (rnd() < 0.2) it.padIniF = Math.round(rnd() * 20 - 8)
    if (rnd() < 0.2) it.padFimF = Math.round(rnd() * 20 - 8)
    if (rnd() < 0.15) it.quebra = true
    return it
  })
}

describe('sem nada mexido', () => {
  it('os trechos são exatamente os de sempre, e os blocos cobrem o vídeo inteiro', () => {
    const rnd = sorte(5)
    for (let c = 0; c < 200; c++) {
      const l = roteiroSolto(rnd)
      const base = calcRanges(l, FONTES, FPS)
      expect(temMontagem(l)).toBe(false)
      expect(montar(l, FONTES, FPS)).toEqual(base)
      const m = montagem(l, FONTES, FPS)
      expect(m.ranges.map((r) => ({ ...r, uid: undefined }))).toEqual(base.ranges)
      expect(m.edDur).toBeCloseTo(base.edDur, 9)
      let fim = 0
      for (const b of m.blocos) {
        expect(b.a).toBeCloseTo(fim, 9)
        expect(b.vao).toBe(0)
        fim = b.b
      }
      expect(fim).toBeCloseTo(base.edDur, 9)
    }
  })
  it('o tempo vai e volta como antes da montagem existir', () => {
    // as contas de antes, copiadas
    const src = (ranges: { s: number; e: number; acc: number }[], edDur: number, t: number) => {
      let fim = edDur
      for (const r of ranges) {
        if (t < r.s) return r.acc
        fim = r.acc + (r.e - r.s)
        if (t <= r.e) return r.acc + (t - r.s)
      }
      return fim
    }
    const rnd = sorte(9)
    for (let c = 0; c < 100; c++) {
      const { ranges, edDur } = calcRanges(roteiroSolto(rnd), FONTES, FPS)
      for (let k = 0; k < 60; k++) {
        const t = rnd() * 45
        expect(src2ed(ranges, edDur, t)).toBe(src(ranges, edDur, t))
        expect(emRange(ranges, t)).toBe(ranges.find((r) => t >= r.s - 0.03 && t < r.e))
        const [a, b] = [t, t + rnd() * 6]
        const p = pedacoNoEd(ranges, edDur, a, b)
        expect(p[0]).toBeCloseTo(src(ranges, edDur, a), 9)
        expect(p[1]).toBeCloseTo(src(ranges, edDur, b), 9)
      }
      for (const r of ranges) for (const t of [r.s, r.e, (r.s + r.e) / 2]) expect(src2ed(ranges, edDur, t)).toBe(src(ranges, edDur, t))
    }
  })
})

describe('levar um bloco para outro lugar', () => {
  it('os outros ficam onde estão, e o lugar dele vira um espaço em branco', () => {
    const l = cinco()
    const era = lugares(l)
    const dur = bloco(l, 2).b - bloco(l, 2).a
    // o 2 vai para bem depois do fim do vídeo
    const m = moverBloco(l, FONTES, FPS, 2, era[4][1] + 3)
    expect(ordem(m)).toEqual([1, 3, 4, 5, 2])
    expect(bloco(m, 3).vao).toBeCloseTo(dur, 2)
    expect(bloco(m, 3).a).toBeCloseTo(era[2][0], 2)
    expect(bloco(m, 5).a).toBeCloseTo(era[4][0], 2)
    expect(bloco(m, 2).a).toBeCloseTo(era[4][1] + 3, 2)
    expect(bloco(m, 2).vao).toBeCloseTo(3, 2)
    // a transcrição continua na ordem da gravação
    expect(m.map((x) => x.uid)).toEqual([1, 2, 3, 4, 5])
  })
  it('em cima dos outros, os de trás andam só o que falta', () => {
    const l = cinco()
    const era = lugares(l)
    const m = moverBloco(l, FONTES, FPS, 5, era[1][0] + 0.2)
    expect(ordem(m)).toEqual([1, 5, 2, 3, 4])
    const d = bloco(m, 5).b - bloco(m, 5).a
    expect(bloco(m, 5).a).toBeCloseTo(era[1][0] + 0.2, 2)
    expect(bloco(m, 2).a).toBeCloseTo(era[1][0] + 0.2 + d, 2)
    expect(bloco(m, 4).b).toBeCloseTo(era[3][1] + 0.2 + d, 1)
    // e um espaço que já existia absorve o empurrão
    const comVao = mudarVao(l, 3, 10)
    const k = moverBloco(comVao, FONTES, FPS, 5, bloco(comVao, 2).a)
    expect(ordem(k)).toEqual([1, 5, 2, 3, 4])
    expect(bloco(k, 3).a).toBeCloseTo(bloco(comVao, 3).a, 1)
  })
  it('para a frente no lugar dele, só abre espaço', () => {
    const l = cinco()
    const m = moverBloco(l, FONTES, FPS, 3, bloco(l, 3).a + 1.5)
    expect(ordem(m)).toEqual([1, 2, 3, 4, 5])
    expect(m.some((x) => (x as Fala).ordem != null)).toBe(false)
    expect(bloco(m, 3).vao).toBeCloseTo(1.5, 2)
    expect(bloco(m, 4).vao).toBe(0)
    // levado de volta, o espaço passa para depois dele; e voltar ao lugar fecha tudo
    const v = moverBloco(m, FONTES, FPS, 3, bloco(l, 3).a)
    expect(bloco(v, 3).vao).toBe(0)
    expect(bloco(v, 4).vao).toBeCloseTo(1.5, 2)
    expect(mudarVao(v, 4, 0)).toEqual(l)
  })
  it('no começo do vídeo', () => {
    const l = cinco()
    const m = moverBloco(l, FONTES, FPS, 4, 0)
    expect(ordem(m)).toEqual([4, 1, 2, 3, 5])
    expect(bloco(m, 4).a).toBe(0)
    // (o ponteiro ainda em cima do lugar dele)
    const n = moverBloco(l, FONTES, FPS, 1, 2, 3)
    expect(ordem(n)).toEqual([1, 2, 3, 4, 5])
    expect(bloco(n, 1).a).toBeCloseTo(2, 6)
    expect(montagem(n, FONTES, FPS).ranges[0].vazio).toBe('vao')
  })
  it('levar e desistir deixa tudo como era', () => {
    const rnd = sorte(21)
    for (let c = 0; c < 150; c++) {
      const l = roteiroSolto(rnd)
      const { blocos, edDur } = montagem(l, FONTES, FPS)
      if (blocos.length < 3) continue
      const u = blocos[Math.floor(rnd() * blocos.length)].uid
      const x = rnd() * (edDur + 3)
      const m = moverBloco(l, FONTES, FPS, u, x, x + rnd() * 2)
      const v = voltarAoLugar(m, FONTES, FPS, u)
      expect(ordem(v)).toEqual(ordem(l))
      expect(v.some((x) => (x as Fala).ordem != null)).toBe(false)
      const vaos = montagem(v, FONTES, FPS).blocos.map((b) => b.vao)
      expect(vaos.every((s) => s === 0)).toBe(true)
      expect(semMontagem(m)).toEqual(l)
    }
  })
  it('muitas idas e vindas não bagunçam a ordem', () => {
    const rnd = sorte(33)
    let l = cinco() as ItemRoteiro[]
    for (let c = 0; c < 400; c++) {
      const { blocos, edDur } = montagem(l, FONTES, FPS)
      const b = blocos[Math.floor(rnd() * blocos.length)]
      const x = rnd() * edDur
      const quer = blocos.filter((y) => y !== b)
      let k = quer.findIndex((y) => (y.a + y.b) / 2 > x)
      if (k < 0) k = quer.length
      quer.splice(k, 0, b)
      l = moverBloco(l, FONTES, FPS, b.uid, x)
      expect(ordem(l)).toEqual(quer.map((y) => y.uid))
      if (c % 9 === 0) l = semMontagem(l).map((y) => (y.uid === 1 + (c % 5) ? y : y))
    }
    expect(semMontagem(l)).toEqual(cinco())
  })
  it('sem mais números entre duas, a ordem é escrita de novo', () => {
    let l = cinco() as ItemRoteiro[]
    // o 4 e o 5 se revezam entre o 1 e o 2 até a conta ficar sem espaço
    for (let c = 0; c < 140; c++) {
      const u = c % 2 ? 4 : 5
      l = moverBloco(l, FONTES, FPS, u, bloco(l, 1).b)
      expect(ordem(l).slice(0, 2)).toEqual([1, u])
    }
    expect(new Set(naOrdem(l).map((x) => x.ordem ?? x.start)).size).toBe(5)
  })
})

describe('o lugar de cada bloco enquanto um é arrastado', () => {
  it('a prévia do arraste é onde os blocos ficam mesmo', () => {
    const rnd = sorte(31)
    for (let c = 0; c < 150; c++) {
      let l = roteiroSolto(rnd, 7)
      for (let k = 0; k < 3; k++) {
        const { blocos, edDur } = montagem(l, FONTES, FPS)
        const b = blocos[Math.floor(rnd() * blocos.length)]
        const x = rnd() * (edDur + 3)
        const ponto = x + rnd() * (b.b - b.a)
        const antes = preverMover(blocos, b.uid, x, ponto)
        const novo = moverBloco(l, FONTES, FPS, b.uid, x, ponto)
        const depois = montagem(novo, FONTES, FPS).blocos
        expect(depois.map((y) => y.uid)).toEqual(antes.map((y) => y.uid))
        // (separar dois vizinhos muda um pouco a margem deles; um espaço menor que o mínimo fecha)
        depois.forEach((y, n) => expect(Math.abs(y.a - antes[n].a)).toBeLessThan(1.6))
        l = novo
      }
    }
  })
  it('na primeira metade de um bloco entra antes dele; na segunda, depois', () => {
    const { blocos } = montagem(cinco(), FONTES, FPS)
    const [, B] = blocos
    const em = (p: number) => preverMover(blocos, 4, B.a, B.a + (B.b - B.a) * p).map((x) => x.uid)
    expect(em(0.4)).toEqual([1, 4, 2, 3, 5])
    expect(em(0.6)).toEqual([1, 2, 4, 3, 5])
  })
  it('o espaço depois da última fala não conta: o vídeo acaba nela', () => {
    const l = mudarVao(cinco(), 5, 3)
    expect(montagem(l, FONTES, FPS).ranges.at(-2)!.vazio).toBe('vao')
    const m = montagem(l.map((it) => (it.uid === 5 ? ({ ...it, cut: true } as Fala) : it)), FONTES, FPS)
    expect(m.ranges.at(-1)!.vazio).toBeUndefined()
    expect(m.edDur).toBeCloseTo(m.blocos.at(-1)!.b, 6)
  })
})

describe('trocar com o vizinho, espaços e velocidade', () => {
  it('troca sem abrir espaço, e trocar de novo desfaz', () => {
    const l = cinco()
    const m = trocarLugar(l, FONTES, FPS, 2, 1)
    expect(ordem(m)).toEqual([1, 3, 2, 4, 5])
    expect(montagem(m, FONTES, FPS).blocos.every((b) => b.vao === 0)).toBe(true)
    expect(trocarLugar(m, FONTES, FPS, 2, -1)).toEqual(l)
    expect(trocarLugar(l, FONTES, FPS, 1, -1)).toBe(l)
    expect(trocarLugar(l, FONTES, FPS, 5, 1)).toBe(l)
  })
  it('o espaço em branco é um trecho do vídeo, com um tempo só dele', () => {
    const l = mudarVao(cinco(), 3, 2.5)
    const { ranges, edDur } = montagem(l, FONTES, FPS)
    const k = ranges.findIndex((r) => r.vazio === 'vao')
    expect(k).toBe(2)
    expect(durEd(ranges[k])).toBeCloseTo(2.5, 9)
    expect(edDur).toBeCloseTo(calcRanges(cinco(), FONTES, FPS).edDur + 2.5, 6)
    const x = ranges[k].acc + 1
    const T = ed2src(ranges, x)
    expect(ehVao(T)).toBe(true)
    expect(src2ed(ranges, edDur, T)).toBeCloseTo(x, 6)
    expect(mudarVao(l, 3, 0)).toEqual(cinco())
  })
  it('o espaço continua quando a fala depois dele é cortada', () => {
    const l = mudarVao(cinco(), 3, 2).map((x) => (x.uid === 3 ? { ...x, cut: true } : x)) as ItemRoteiro[]
    expect(ordem(l)).toEqual([1, 2, 4, 5])
    expect(bloco(l, 4).vao).toBe(2)
    expect(mudarVao(l, 4, 0).some((x) => (x as Fala).vao)).toBe(false)
  })
  it('a velocidade encolhe ou estica o bloco, e o tempo vai e volta', () => {
    const l = mudarVel(mudarVel(cinco(), [2], 2), [4], 0.5)
    const era = montagem(cinco(), FONTES, FPS).blocos.map((b) => b.b - b.a)
    expect(bloco(l, 2).b - bloco(l, 2).a).toBeCloseTo(era[1] / 2, 6)
    expect(bloco(l, 4).b - bloco(l, 4).a).toBeCloseTo(era[3] * 2, 6)
    const { ranges, edDur } = montagem(l, FONTES, FPS)
    for (let x = 0.01; x < edDur; x += 0.13) expect(src2ed(ranges, edDur, ed2src(ranges, x))).toBeCloseTo(x, 6)
    expect(mudarVel(mudarVel(l, [2], 1), [4], 1)).toEqual(cinco())
    expect((mudarVel(cinco(), [1], 99)[0] as Fala).vel).toBe(4)
  })
  it('duas falas emendadas com velocidades diferentes continuam coladas na gravação', () => {
    const l = [fala(1, 2, 5), fala(2, 5.2, 8), fala(3, 8.1, 11)]
    expect(calcRanges(l, FONTES, FPS).ranges.length).toBe(1)
    const { ranges } = montagem(mudarVel(l, [2], 1.5), FONTES, FPS)
    expect(ranges.map((r) => r.vel ?? 1)).toEqual([1, 1.5, 1])
    expect(ranges[1].s).toBe(ranges[0].e)
    expect(ranges[2].s).toBe(ranges[1].e)
    expect(ranges[1].acc).toBeCloseTo(fimEd(ranges[0]), 9)
  })
})

describe('o tempo com blocos fora do lugar', () => {
  it('cada instante da gravação é de um trecho só, e o tempo vai e volta', () => {
    const rnd = sorte(77)
    for (let c = 0; c < 120; c++) {
      let l = roteiroSolto(rnd)
      for (let v = 0; v < 3; v++) {
        const { blocos, edDur } = montagem(l, FONTES, FPS)
        if (!blocos.length) break
        const u = blocos[Math.floor(rnd() * blocos.length)].uid
        l = rnd() < 0.7 ? moverBloco(l, FONTES, FPS, u, rnd() * edDur) : mudarVel(l, [u], 0.25 + rnd() * 3)
      }
      const { ranges, edDur, blocos } = montagem(l, FONTES, FPS)
      const g = ranges.filter((r) => !r.vazio).sort((a, b) => a.s - b.s)
      for (let k = 1; k < g.length; k++) expect(g[k].s).toBeGreaterThanOrEqual(g[k - 1].e)
      let acc = 0
      for (const r of ranges) {
        expect(r.acc).toBeCloseTo(acc, 6)
        expect(r.e).toBeGreaterThan(r.s)
        acc += durEd(r)
      }
      expect(edDur).toBeCloseTo(acc, 6)
      for (let k = 0; k < 40; k++) {
        const x = rnd() * edDur
        expect(src2ed(ranges, edDur, ed2src(ranges, x))).toBeCloseTo(x, 5)
        expect(src2ed(ranges, edDur, ed2srcIni(ranges, x))).toBeCloseTo(x, 5)
      }
      // o começo de cada bloco é dele, e não do fim do que estava antes na gravação
      for (const b of blocos) {
        expect(src2ed(ranges, edDur, b.s)).toBeCloseTo(b.a, 5)
        expect(src2ed(ranges, edDur, b.e)).toBeCloseTo(b.b, 5)
        expect(ed2srcIni(ranges, b.a)).toBeCloseTo(b.s, 5)
      }
    }
  })
  it('uma legenda que passa do fim do bloco não pula para outro lugar', () => {
    // 1 e 2 quase colados na gravação; o 2 vai para o fim
    const l = [fala(1, 2, 5), fala(2, 5.3, 8), fala(3, 9, 12)]
    const m = moverBloco(l, FONTES, FPS, 2, 99)
    const { ranges, edDur } = montagem(m, FONTES, FPS)
    const [a, b] = pedacoNoEd(ranges, edDur, 4.5, 5.6)
    expect(b).toBeCloseTo(bloco(m, 1).b, 6)
    expect(b).toBeGreaterThan(a)
  })
  it('o efeito corre do começo ao fim da fala, mesmo com um corte dentro dela', () => {
    const l = [fala(1, 2, 8), fala(2, 12, 15)]
    l[0].words![1].cut = true
    const m = montagem(mudarFx(l, [1], () => [{ id: 'zoomin' }]), FONTES, FPS)
    expect(m.ranges.length).toBe(3)
    expect(m.ranges[0].fxEm![0]).toBe(0)
    expect(m.ranges[0].fxEm![1]).toBeCloseTo(m.ranges[1].fxEm![0], 9)
    expect(m.ranges[1].fxEm![1]).toBe(1)
    expect(m.ranges[2].fx).toBeUndefined()
  })
})

describe('o que está preso ao vídeo base', () => {
  const midia = (ini: number, fim: number, name = 'm'): InsertFala => ({ kind: 'up', name, ini, fim })
  const motion = (uid: number, srcT: number, dur: number) => ({ uid, srcT, dur, tpl: 'tt', campos: {} }) as unknown as Motion
  const noVideo = (l: ItemRoteiro[], T: number) => {
    const { ranges, edDur } = montagem(l, FONTES, FPS)
    return src2ed(ranges, edDur, T)
  }
  const doVideo = (l: ItemRoteiro[], x: number) => ed2srcIni(montagem(l, FONTES, FPS).ranges, x)

  it('a mídia vai com a fala dela e continua com a mesma duração', () => {
    const l = cinco() as Fala[]
    // começa no meio da fala 2 e passa 1 s para dentro da 3
    const era = [noVideo(l, 14), bloco(l, 3).a + 1]
    l[1] = { ...l[1], v: midia(14, ed2src(montagem(l, FONTES, FPS).ranges, era[1])) }
    const depois = moverBloco(l, FONTES, FPS, 2, bloco(l, 5).b)
    const r = reancorar({ items: l, motions: [], sons: [] }, depois, FONTES, FPS, 2)
    const v = (r.items[1] as Fala).v!
    expect(v.ini).toBe(14)
    // (no fim do vídeo, ela acaba com ele)
    expect(noVideo(r.items, v.fim as number)).toBeCloseTo(bloco(r.items, 2).b, 3)
    const meio = reancorar({ items: l, motions: [], sons: [] }, moverBloco(l, FONTES, FPS, 2, bloco(l, 4).b), FONTES, FPS, 2)
    const w = (meio.items[1] as Fala).v!
    expect(noVideo(meio.items, w.fim as number) - noVideo(meio.items, w.ini!)).toBeCloseTo(era[1] - era[0], 2)
  })
  it('a mídia que cobria um espaço em branco fica onde estava, e anda se o bloco de antes andar', () => {
    let l = mudarVao(cinco(), 3, 6) as Fala[]
    const x = bloco(l, 2).b + 1
    l = l.map((it) => (it.uid === 2 ? { ...it, v: midia(doVideo(l, x), doVideo(l, x + 3)) } : it))
    expect(ehVao((l[1].v as InsertFala).ini!)).toBe(true)
    // o 5 entra no fim do espaço: nada antes dele se mexe
    const a = reancorar({ items: l, motions: [], sons: [] }, moverBloco(l, FONTES, FPS, 5, bloco(l, 3).a - 1), FONTES, FPS, 5).items as Fala[]
    expect(noVideo(a, a[1].v!.ini!)).toBeCloseTo(x, 2)
    // o 5 entra no começo do vídeo: o espaço anda o que o bloco de antes andou
    const b = reancorar({ items: l, motions: [], sons: [] }, moverBloco(l, FONTES, FPS, 5, 0), FONTES, FPS, 5).items as Fala[]
    expect(noVideo(b, b[1].v!.ini!) - bloco(b, 2).b).toBeCloseTo(1, 2)
    // o espaço fecha: ela passa a cobrir a fala que veio para o lugar dele
    const c = reancorar({ items: l, motions: [], sons: [] }, mudarVao(l, 3, 0), FONTES, FPS).items as Fala[]
    expect(ehVao(c[1].v!.ini!)).toBe(false)
    expect(noVideo(c, c[1].v!.ini!)).toBeCloseTo(x, 2)
    expect(noVideo(c, c[1].v!.fim as number) - noVideo(c, c[1].v!.ini!)).toBeCloseTo(3, 2)
  })
  it('duas mídias da mesma camada não ficam uma em cima da outra', () => {
    const l = cinco() as Fala[]
    const m = montagem(l, FONTES, FPS)
    // a da 1 entra pela 2; a da 4 começa junto com ela
    l[0] = { ...l[0], v: midia(8, ed2src(m.ranges, bloco(l, 2).a + 2)) }
    l[3] = { ...l[3], v: midia(ed2srcIni(m.ranges, bloco(l, 4).a + 0.5), ed2src(m.ranges, bloco(l, 4).b)) }
    const r = reancorar({ items: l, motions: [], sons: [] }, moverBloco(l, FONTES, FPS, 4, bloco(l, 1).b), FONTES, FPS, 4).items as Fala[]
    expect(ordem(r)).toEqual([1, 4, 2, 3, 5])
    expect(noVideo(r, r[0].v!.fim as number)).toBeLessThanOrEqual(noVideo(r, r[3].v!.ini!) + 1e-3)
    expect(r[3].v!.ini).toBe(l[3].v!.ini)
  })
  it('os motions seguem a fala; o que estava no espaço em branco fica no lugar, e nada muda à toa', () => {
    const l = mudarVao(cinco(), 3, 5)
    const x = bloco(l, 2).b + 2
    const ms = [motion(1, 13, 3), motion(2, doVideo(l, x), 2), motion(3, 25, 3)]
    const sons = [{ id: 'a', tipo: 'efeito', som: 's', nome: 'n', vol: 0, fonte: 1, t: doVideo(l, x) }] as SomExtra[]
    const depois = moverBloco(l, FONTES, FPS, 5, 0)
    const r = reancorar({ items: l, motions: ms, sons }, depois, FONTES, FPS, 5)
    expect(r.motions[0]).toBe(ms[0])
    expect(r.motions[2]).toBe(ms[2])
    const anda = bloco(r.items, 2).b - bloco(l, 2).b
    expect(noVideo(r.items, r.motions[1].srcT)).toBeCloseTo(x + anda, 2)
    expect(noVideo(r.items, r.sons[0].t!)).toBeCloseTo(x + anda, 2)
    const igual = reancorar({ items: l, motions: ms, sons }, l, FONTES, FPS)
    expect(igual.items).toBe(l)
    expect(igual.motions).toBe(ms)
    expect(igual.sons).toBe(sons)
  })
  it('juntar duas falas que tinham um espaço no meio não perde a mídia dele', () => {
    let l = mudarVao(cinco(), 3, 6) as ItemRoteiro[]
    const x = bloco(l, 2).b + 1
    l = l.map((it) => (it.uid === 1 ? { ...it, v: midia(doVideo(l, x), doVideo(l, x + 3)) } : it))
    const r = esvaziarVao(l, 3, 18) as Fala[]
    expect(r[0].v!.ini).toBe(18)
    expect(r[0].v!.fim).toBeCloseTo(21, 6)
  })
})

describe('os motions quando a velocidade muda', () => {
  const mo = (id: string, srcT: number, dur: number) => ({ id, tpl: 'cx', campos: {}, srcT, dur }) as unknown as Motion
  it('cada um continua cobrindo o mesmo pedaço da fala', () => {
    const l = cinco()
    const [a, b] = [bloco(l, 2), bloco(l, 3)]
    const motions = [mo('dentro', a.s + 1, 2), mo('passa', a.e - 1, 2), mo('longe', b.s + 1, 1)]
    const novo = mudarVel(l, [2], 2)
    const r = motionsNaVelocidade({ items: l, motions, sons: [] }, novo, FONTES, FPS)
    expect(r[0].dur).toBeCloseTo(1, 3)
    expect(r[1].dur).toBeCloseTo(1.5, 3)
    expect(r[2]).toBe(motions[2])
    // e volta
    const volta = motionsNaVelocidade({ items: novo, motions: r, sons: [] }, mudarVel(novo, [2], 1), FONTES, FPS)
    volta.forEach((m, k) => expect(m.dur).toBeCloseTo(motions[k].dur, 3))
  })
  it('sem nada para mudar, é a mesma lista', () => {
    const l = cinco()
    const motions = [mo('a', bloco(l, 4).s + 1, 2)]
    expect(motionsNaVelocidade({ items: l, motions, sons: [] }, mudarVel(l, [1], 2), FONTES, FPS)).toBe(motions)
  })
})

describe('um bloco que sai do vídeo', () => {
  it('o que começa nele fica com ele, e o resto anda', () => {
    const l = cinco()
    const m = (id: string, uid: number) => ({ id, tpl: 'cx', campos: {}, srcT: bloco(l, uid).s + 1, dur: 1 }) as unknown as Motion
    const antes = { items: l, motions: [m('sai', 3), m('fica', 4)], sons: [] as SomExtra[] }
    const r = reancorar(antes, l.map((it) => (it.uid === 3 ? ({ ...it, cut: true } as Fala) : it)), FONTES, FPS)
    expect(r.motions.map((x) => x.srcT)).toEqual(antes.motions.map((x) => x.srcT))
  })
})

describe('o roteiro da montagem', () => {
  it('sem nada fora do lugar, é a lista de sempre; com um espaço, ele aparece antes da fala', () => {
    const l: ItemRoteiro[] = [{ type: 'band', name: 'Abertura' }, ...cinco()]
    expect(ordemDoRoteiro(l)).toEqual([0, 1, 2, 3, 4, 5].map((i) => ({ i })))
    expect(foraDeOrdem(l)).toBe(false)
    const m = mudarVao(l, 2, 3)
    expect(ordemDoRoteiro(m)[2]).toEqual({ i: 2, vao: 3 })
    expect(foraDeOrdem(m)).toBe(true)
  })
  it('a fala levada muda de lugar, e o título do bloco fica com as que ficaram', () => {
    const l: ItemRoteiro[] = [{ type: 'band', name: 'Um' }, fala(1, 6, 10), { type: 'band', name: 'Dois' }, fala(2, 12, 16), fala(3, 18, 22)]
    const m = moverBloco(l, FONTES, FPS, 2, 99)
    expect(ordemDoRoteiro(m).map((x) => x.i)).toEqual([0, 1, 2, 4, 3])
    expect(ordemDoRoteiro(m)[3].vao).toBeCloseTo(bloco(l, 2).b - bloco(l, 2).a, 1)
  })
})
