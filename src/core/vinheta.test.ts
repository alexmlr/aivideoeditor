// A abertura e o encerramento no vídeo: a fala começa depois da abertura, os tempos vão e voltam sem erro, e o que existia sem
// vinheta continua igual.
import { describe, expect, it } from 'vitest'
import { cortesEditados } from './cortesIA'
import { marcasRemovidas } from './cortes'
import { quadrosEmS } from './inserts'
import type { Intervalo } from './tipos'
import { ed2src, ehVinheta, emRange, gravados, src2ed } from './trechos'
import { comAsVinhetas, comVinhetas, foraDaVinheta, ladoDe, PASSA_PADRAO, pinturaEm, poses, saindo, semVinhetas, soDela, tomados, trechoVinheta, ZONA, type Passagem, type Pose, type TempoVinheta } from './vinheta'

/** Três trechos da gravação: 1–4, 6–10 e 10–13 (o segundo e o terceiro encostados). */
const base = () => {
  const rs: [number, number][] = [[1, 4], [6, 10], [12, 15]]
  let acc = 0
  const ranges: Intervalo[] = rs.map(([s, e]) => { const r = { s, e, he: false, acc }; acc += e - s; return r })
  return { ranges, edDur: acc }
}
const corte: Passagem = { tipo: 'corte', quadros: 15 }
const abre = (o: Partial<TempoVinheta> = {}): TempoVinheta => ({ lado: 'abre', dur: 5, passa: corte, ...o })
const fecha = (o: Partial<TempoVinheta> = {}): TempoVinheta => ({ lado: 'fecha', dur: 4, passa: corte, ...o })
const junto = quadrosEmS(15)

describe('sem vinheta', () => {
  it('devolve o mesmo objeto', () => {
    const b = base()
    expect(comVinhetas(b, [])).toBe(b)
    expect(gravados(b.ranges)).toBe(b.ranges)
    expect(tomados(b.ranges)).toEqual([])
    expect(foraDaVinheta(b.ranges, 3)).toBe(3)
  })
  it('vídeo sem nada mantido: não há onde encostar a abertura', () => {
    const b = { ranges: [], edDur: 0 }
    expect(comVinhetas(b, [abre()])).toBe(b)
  })
})

describe('abertura no começo', () => {
  it('com corte seco, empurra a fala inteira', () => {
    const v = comVinhetas(base(), [abre()])
    expect(v.edDur).toBeCloseTo(15)
    expect(v.ranges.map((r) => r.acc)).toEqual([0, 5, 8, 12])
    expect(v.ranges[0]).toMatchObject({ s: ZONA.abre, e: ZONA.abre + 5, vazio: 'abre' })
    expect(v.ranges[0].pos).toBeUndefined()
  })
  it('com dissolve, a fala começa embaixo, antes de a abertura acabar', () => {
    const v = comVinhetas(base(), [abre({ passa: PASSA_PADRAO })])
    expect(v.ranges[0].pos).toBeCloseTo(junto)
    expect(v.ranges[0].pre).toBeUndefined()
    expect(v.ranges[1].acc).toBeCloseTo(5 - junto)
    expect(v.edDur).toBeCloseTo(15 - junto)
  })
  it('a passagem nunca come mais que um terço da abertura', () => {
    const v = comVinhetas(base(), [abre({ dur: 1, passa: { tipo: 'zoom', quadros: 60 } })])
    expect(v.ranges[0].pos).toBeCloseTo(1 / 3)
  })
  it('preto e clarão não dividem o tempo', () => {
    for (const tipo of ['preto', 'clarao'] as const) expect(comVinhetas(base(), [abre({ passa: { tipo, quadros: 30 } })]).ranges[1].acc).toBe(5)
  })
})

describe('encerramento', () => {
  it('entra depois da última fala', () => {
    const v = comVinhetas(base(), [fecha()])
    expect(v.edDur).toBeCloseTo(14)
    expect(v.ranges[3]).toMatchObject({ s: ZONA.fecha, vazio: 'fecha', acc: 10 })
  })
  it('com dissolve, sobe por cima do fim da fala', () => {
    const v = comVinhetas(base(), [abre({ passa: PASSA_PADRAO }), fecha({ passa: PASSA_PADRAO })])
    const f = trechoVinheta(v.ranges, 'fecha')!
    expect(f.pre).toBeCloseTo(junto)
    expect(f.pos).toBeUndefined()
    expect(f.acc).toBeCloseTo(5 - junto + 10 - junto)
    expect(v.edDur).toBeCloseTo(5 + 10 + 4 - 2 * junto)
  })
})

describe('abertura depois do gancho', () => {
  it('no corte entre dois trechos', () => {
    const v = comVinhetas(base(), [abre({ depois: 7 })], (u) => (u === 7 ? 4 : null))
    expect(v.ranges.map((r) => r.vazio ?? r.s)).toEqual([1, 'abre', 6, 12])
    expect(v.ranges.map((r) => r.acc)).toEqual([0, 3, 8, 12])
  })
  it('no meio de um trecho, a gravação se divide em dois', () => {
    const v = comVinhetas(base(), [abre({ depois: 7 })], () => 8)
    expect(v.ranges.map((r) => [r.vazio ?? r.s, r.e - r.s])).toEqual([[1, 3], [6, 2], ['abre', 5], [8, 2], [12, 3]])
    expect(v.edDur).toBeCloseTo(15)
  })
  it('com dissolve, passa dos dois lados', () => {
    const v = comVinhetas(base(), [abre({ depois: 7, passa: PASSA_PADRAO })], () => 4)
    const r = trechoVinheta(v.ranges, 'abre')!
    expect([r.pre, r.pos].map((x) => +x!.toFixed(4))).toEqual([+junto.toFixed(4), +junto.toFixed(4)])
    expect(v.edDur).toBeCloseTo(15 - 2 * junto)
    expect(v.ranges[2].acc).toBeCloseTo(3 - junto + 5 - junto)
  })
  it('fala do gancho cortada ou última fala: a abertura volta para o começo', () => {
    expect(comVinhetas(base(), [abre({ depois: 7 })], () => null).ranges[0].vazio).toBe('abre')
    expect(comVinhetas(base(), [abre({ depois: 7 })], () => 15).ranges[0].vazio).toBe('abre')
  })
})

describe('os tempos vão e voltam', () => {
  const casos: [string, TempoVinheta[], number | null][] = [
    ['corte', [abre(), fecha()], null],
    ['dissolve', [abre({ passa: PASSA_PADRAO }), fecha({ passa: PASSA_PADRAO })], null],
    ['gancho', [abre({ passa: PASSA_PADRAO, depois: 7 }), fecha()], 4],
    ['gancho no meio do trecho', [abre({ passa: PASSA_PADRAO, depois: 7 })], 8],
  ]
  for (const [nome, vs, t] of casos)
    it(nome, () => {
      const v = comVinhetas(base(), vs, () => t)
      for (let x = 0; x <= v.edDur; x += 0.01) {
        const T = ed2src(v.ranges, x)
        expect(src2ed(v.ranges, v.edDur, T)).toBeCloseTo(x, 5)
        // e o trecho achado é o mesmo
        const r = emRange(v.ranges, T)
        if (x < v.edDur - 0.01 && r) expect(!!r.vazio).toBe(ehVinheta(T))
      }
    })
  it('durante a passagem de saída, quem manda no relógio é a fala', () => {
    const v = comVinhetas(base(), [abre({ passa: PASSA_PADRAO })])
    expect(ehVinheta(ed2src(v.ranges, 5 - junto - 0.02))).toBe(true)
    expect(ed2src(v.ranges, 5 - junto + 0.02)).toBeCloseTo(1.02)
    // e o fim da abertura, em T, cai no fim da passagem
    expect(src2ed(v.ranges, v.edDur, ZONA.abre + 5)).toBeCloseTo(5)
  })
  it('T no meio de um corte cai no começo do trecho seguinte, sem parar na vinheta', () => {
    const v = comVinhetas(base(), [abre({ depois: 7 }), fecha()], () => 4)
    expect(src2ed(v.ranges, v.edDur, 5)).toBe(8)
    expect(src2ed(v.ranges, v.edDur, 0.2)).toBe(0)
    expect(src2ed(v.ranges, v.edDur, 99)).toBe(15)
  })
  it('T de uma vinheta que saiu cai no começo ou no fim', () => {
    const b = base()
    expect(src2ed(b.ranges, b.edDur, ZONA.abre + 2)).toBe(0)
    expect(src2ed(b.ranges, b.edDur, ZONA.fecha + 2)).toBe(b.edDur)
    expect(ladoDe(ZONA.abre + 60)).toBe('abre')
    expect(ladoDe(ZONA.fecha)).toBe('fecha')
  })
})

describe('mídias e motions ficam fora da vinheta', () => {
  it('no começo vai para a primeira fala; no fim, para a última', () => {
    const v = comVinhetas(base(), [abre({ passa: PASSA_PADRAO }), fecha({ passa: PASSA_PADRAO })])
    const [, b] = soDela(v.ranges[0])
    expect(foraDaVinheta(v.ranges, 0)).toBeCloseTo(b)
    expect(foraDaVinheta(v.ranges, 2)).toBeCloseTo(b)
    expect(foraDaVinheta(v.ranges, 7)).toBe(7)
    const [a] = soDela(v.ranges[4])
    expect(foraDaVinheta(v.ranges, v.edDur)).toBeCloseTo(a)
  })
  it('no gancho vai para o lado mais perto', () => {
    const v = comVinhetas(base(), [abre({ depois: 7 })], () => 4)
    expect(foraDaVinheta(v.ranges, 4)).toBe(3)
    expect(foraDaVinheta(v.ranges, 7)).toBe(8)
    expect(foraDaVinheta(v.ranges, 3)).toBe(3)
  })
  it('conta como pedaço ocupado', () => {
    expect(tomados(comVinhetas(base(), [abre(), fecha()]).ranges)).toEqual([{ i: -2, a: 0, b: 5 }, { i: -2, a: 15, b: 19 }])
  })
})

describe('cortes', () => {
  it('as marcas do que saiu da gravação ficam no lugar novo, e a vinheta não vira marca', () => {
    const b = base()
    const v = comVinhetas(base(), [abre(), fecha()])
    const antes = marcasRemovidas([], [], b.ranges, b.edDur, 20)
    const depois = marcasRemovidas([], [], v.ranges, v.edDur, 20)
    expect(antes.length).toBe(4)
    expect(depois).toEqual(antes.map((m) => ({ ...m, x: m.x + 5 })))
    // e a abertura no meio de um trecho não cria marca nova
    const g = comVinhetas(base(), [abre({ depois: 7 })], () => 8)
    expect(marcasRemovidas([], [], g.ranges, g.edDur, 20).length).toBe(4)
  })
  it('a entrada da fala depois da abertura também é um corte', () => {
    const v = comVinhetas(base(), [abre(), fecha()])
    expect(cortesEditados(v.ranges, [])).toEqual([5, 8, 12, 15])
  })
})

describe('passagem quadro a quadro', () => {
  it('dissolve: some aos poucos, só no fim', () => {
    const v = comVinhetas(base(), [abre({ passa: PASSA_PADRAO })])
    const r = v.ranges[0]
    expect(pinturaEm(r, v.edDur, PASSA_PADRAO, 0)).toEqual({ op: 1, dx: 0, z: 1, capa: 0 })
    expect(pinturaEm(r, v.edDur, PASSA_PADRAO, 5 - junto / 2)!.op).toBeCloseTo(0.5)
    expect(pinturaEm(r, v.edDur, PASSA_PADRAO, 5)).toBeNull()
  })
  it('no encerramento, entra ao contrário', () => {
    const v = comVinhetas(base(), [fecha({ passa: { tipo: 'slide', quadros: 15 } })])
    const r = trechoVinheta(v.ranges, 'fecha')!
    const p = pinturaEm(r, v.edDur, { tipo: 'slide', quadros: 15 }, r.acc + 0.001)!
    expect(p.dx).toBeLessThan(-0.95)
    expect(pinturaEm(r, v.edDur, { tipo: 'slide', quadros: 15 }, r.acc + r.pre!)!.dx).toBeCloseTo(0)
    // no fim do vídeo ela só acaba
    expect(pinturaEm(r, v.edDur, { tipo: 'slide', quadros: 15 }, v.edDur - 0.01)).toMatchObject({ op: 1, z: 1 })
  })
  it('preto e clarão: a cor cobre tudo bem no encontro das duas imagens', () => {
    const passa: Passagem = { tipo: 'preto', quadros: 30 }
    const v = comVinhetas(base(), [abre({ passa })])
    const em = (x: number) => pinturaEm(v.ranges[0], v.edDur, passa, x)
    expect(em(0)!.capa).toBe(0)
    expect(em(5)).toMatchObject({ op: 0, capa: 1 })
    expect(em(4.99)!.op).toBe(1)
    expect(em(5.3)!.capa).toBeGreaterThan(0)
    expect(em(5.6)).toBeNull()
  })
  it('zoom cresce enquanto some', () => {
    expect(saindo('zoom', 0)).toEqual({ op: 1, dx: 0, z: 1 })
    expect(saindo('zoom', 1).z).toBeCloseTo(1.6)
  })
  it('com o vídeo parado no fim, o encerramento continua na tela; a abertura, depois dela, não', () => {
    const v = comVinhetas(base(), [abre(), fecha()])
    const [a, f] = [trechoVinheta(v.ranges, 'abre')!, trechoVinheta(v.ranges, 'fecha')!]
    for (const x of [v.edDur - 0.01, v.edDur, v.edDur + 0.02]) expect(pinturaEm(f, v.edDur, corte, x)).toEqual({ op: 1, dx: 0, z: 1, capa: 0 })
    expect(pinturaEm(f, v.edDur, corte, f.acc - 0.01)).toBeNull()
    expect(pinturaEm(a, v.edDur, corte, 5)).toBeNull()
  })
})

describe('o movimento em poucos pontos, para o Premiere e o DaVinci', () => {
  const daAbertura = (passa: Passagem) => comVinhetas(base(), [abre({ passa })])
  /** Entre dois pontos, o programa vai em linha reta. */
  const reta = (ps: Pose[], x: number) => {
    const i = Math.max(1, ps.findIndex((p) => p.x >= x))
    const [a, b] = [ps[i - 1], ps[i]]
    const k = Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x)))
    return { dx: a.dx + (b.dx - a.dx) * k, z: a.z + (b.z - a.z) * k }
  }
  it('o que não se move não tem ponto nenhum', () => {
    for (const tipo of ['corte', 'dissolve', 'preto', 'clarao'] as const) expect(poses(daAbertura({ tipo, quadros: 15 }).ranges[0], tipo)).toEqual([])
  })
  it('slide: a abertura sai pela direita, e o encerramento entra pela esquerda', () => {
    const passa: Passagem = { tipo: 'slide', quadros: 15 }
    const a = poses(daAbertura(passa).ranges[0], 'slide')
    expect(a[0]).toEqual({ x: 5 - junto, dx: 0, z: 1 })
    expect(a[a.length - 1].x).toBeCloseTo(5)
    expect(a[a.length - 1].dx).toBeCloseTo(1)
    const f = poses(trechoVinheta(comVinhetas(base(), [fecha({ passa })]).ranges, 'fecha')!, 'slide')
    expect(f[0].x).toBe(0)
    expect(f[0].dx).toBeCloseTo(-1)
    expect(f[f.length - 1].dx).toBeCloseTo(0)
  })
  it('a linha reta entre os pontos fica colada no que a prévia mostra', () => {
    for (const tipo of ['slide', 'zoom'] as const)
      for (const quadros of [8, 15, 30, 60]) {
        const passa: Passagem = { tipo, quadros }
        const v = daAbertura(passa)
        const r = v.ranges[0]
        const ps = poses(r, tipo)
        for (let x = 5 - r.pos!; x < 5; x += 0.01) {
          const p = pinturaEm(r, v.edDur, passa, x)!
          const q = reta(ps, x)
          expect(Math.abs(p.dx - q.dx)).toBeLessThan(0.012)
          expect(Math.abs(p.z - q.z)).toBeLessThan(0.012)
        }
      }
  })
  it('nunca mais de um ponto por quadro', () => {
    const ps = poses(daAbertura({ tipo: 'zoom', quadros: 4 }).ranges[0], 'zoom')
    expect(ps.length).toBe(5)
    ps.slice(1).forEach((p, i) => expect(p.x - ps[i].x).toBeGreaterThanOrEqual(quadrosEmS(1) - 1e-6))
  })
  it('a imagem parada cresce em linha reta do começo ao fim, e o zoom da passagem vem por cima', () => {
    expect(poses(daAbertura(PASSA_PADRAO).ranges[0], 'dissolve', 0.08)).toEqual([{ x: 0, dx: 0, z: 1 }, { x: 5, dx: 0, z: 1.08 }])
    const ps = poses(daAbertura({ tipo: 'zoom', quadros: 15 }).ranges[0], 'zoom', 0.08)
    expect(ps[0]).toEqual({ x: 0, dx: 0, z: 1 })
    expect(ps[1].z).toBeCloseTo(1 + (0.08 * (5 - junto)) / 5)
    expect(ps[ps.length - 1].z).toBeCloseTo(1.6 * 1.08)
  })
})

describe('do vídeo inteiro para só a fala, e de volta', () => {
  it('com a abertura no meio e o encerramento, cada ponto da fala volta para o mesmo lugar', () => {
    for (const passa of [corte, PASSA_PADRAO]) {
      const v = comVinhetas(base(), [abre({ passa }), fecha({ passa })])
      const fala = base().edDur
      for (let m = 0; m <= fala; m += 0.13) {
        const x = comAsVinhetas(v.ranges, m)
        expect(semVinhetas(v.ranges, x)).toBeCloseTo(m, 6)
        expect(x).toBeGreaterThanOrEqual(m)
      }
      // na emenda: o começo da fala vem depois da abertura; o fim da última, antes do encerramento
      expect(comAsVinhetas(v.ranges, 0)).toBeCloseTo(soDela(v.ranges[0])[1], 6)
      expect(comAsVinhetas(v.ranges, 0, false)).toBe(0)
      expect(comAsVinhetas(v.ranges, fala, false)).toBeCloseTo(soDela(v.ranges.at(-1)!)[0], 6)
    }
  })
  it('sem elas, é o mesmo ponto', () => {
    expect(comAsVinhetas(base().ranges, 4)).toBe(4)
    expect(semVinhetas(base().ranges, 4)).toBe(4)
  })
})
