import { describe, expect, it } from 'vitest'
import { anguloComIma, enqIgual, enqLimpa, enqNoLugar, enqPadrao, geoMidia, girarEnq, girarPonto, lugarDaMidia, pousoGiro, puxarCanto, quadroFinal, valorGiro, zoomMinimo } from './enquadramento'

describe('puxar um canto do vídeo no quadro', () => {
  const e = { z: 1.5, ox: 0.1, oy: -0.05 }
  it('o canto oposto fica parado e o canto puxado acompanha o mouse', () => {
    const a = geoMidia(e, 1000, 1000, 1600, 900).full
    // na diagonal de um vídeo quadrado: 100 px em cada eixo
    const b = geoMidia(puxarCanto(e, 1000, 1000, 1600, 900, 1, 1, 100, 100), 1000, 1000, 1600, 900).full
    expect(b.left).toBeCloseTo(a.left, 6)
    expect(b.top).toBeCloseTo(a.top, 6)
    expect(b.right).toBeCloseTo(a.right + 100, 6)
    expect(b.bottom).toBeCloseTo(a.bottom + 100, 6)
  })
  it('puxar para dentro diminui, sem passar de 100%; para fora, até 300%', () => {
    expect(puxarCanto(e, 1920, 1080, 960, 540, -1, -1, 5000, 5000).z).toBe(1)
    expect(puxarCanto(e, 1920, 1080, 960, 540, -1, -1, -5000, -5000).z).toBe(3)
  })
  it('voltando a 100% num vídeo do formato do quadro, ele fica centralizado', () => {
    const n = enqLimpa(puxarCanto(e, 1920, 1080, 960, 540, 1, -1, -5000, 5000), 1920, 1080, false)
    expect(n.ox).toBeCloseTo(0, 9)
    expect(n.oy).toBeCloseTo(0, 9)
  })
})

describe('girar o vídeo no quadro', () => {
  /** Quanto o pior canto do quadro passa para fora do vídeo (px; até 0 = coberto). */
  const descoberto = (e: { z: number; ox: number; oy: number; r?: number }, w: number, h: number, vertical: boolean) => {
    const Q = quadroFinal(vertical)
    const g = geoMidia(e, w, h, Q.w, Q.h)
    return Math.max(
      ...[[0, 0], [Q.w, 0], [0, Q.h], [Q.w, Q.h]].map(([x, y]) => {
        const [a, b] = girarPonto(x, y, g.cx, g.cy, -(e.r || 0))
        return Math.max(g.full.left - a, a - g.full.right, g.full.top - b, b - g.full.bottom)
      }),
    )
  }
  it('em qualquer ângulo, formato e posição, o vídeo cobre o quadro todo', () => {
    for (const vertical of [false, true])
      for (const [w, h] of [[1920, 1080], [1080, 1920], [1000, 1000]])
        for (let r = -180; r <= 180; r += 7.5)
          for (const e of [{ z: 1, ox: 0, oy: 0 }, { z: 1.4, ox: 0.6, oy: -0.7 }]) expect(descoberto(enqLimpa({ ...e, r }, w, h, vertical), w, h, vertical)).toBeLessThan(0.01)
  })
  it('o zoom é só o necessário: 100% sem giro, e o quadro encosta na borda do vídeo', () => {
    expect(zoomMinimo(1920, 1080, 0, false)).toBe(1)
    expect(zoomMinimo(1920, 1080, 90, false)).toBeCloseTo(16 / 9, 9)
    expect(descoberto(girarEnq({ z: 1, ox: 0, oy: 0 }, 5, 1920, 1080, false), 1920, 1080, false)).toBeCloseTo(0, 6)
  })
  it('ir e voltar devolve o enquadramento de antes', () => {
    const base = { z: 1.2, ox: 0.1, oy: -0.1 }
    expect(enqIgual(girarEnq(base, 0, 1920, 1080, false), base)).toBe(true)
    // já com giro e no menor zoom: em 0° volta para 100%
    expect(girarEnq(girarEnq({ z: 1, ox: 0, oy: 0 }, 12, 1920, 1080, false), 0, 1920, 1080, false)).toEqual({ z: 1, ox: 0, oy: 0 })
  })
  it('puxar o canto de um vídeo girado mantém o canto oposto parado', () => {
    const e = { z: 1.5, ox: 0.05, oy: 0, r: 20 }
    const oposto = (x: typeof e) => {
      const g = geoMidia(x, 1920, 1080, 960, 540)
      return girarPonto(g.full.left, g.full.top, g.cx, g.cy, 20)
    }
    const a = oposto(e)
    const b = oposto(puxarCanto(e, 1920, 1080, 960, 540, 1, 1, 60, 40) as typeof e)
    expect(b[0]).toBeCloseTo(a[0], 6)
    expect(b[1]).toBeCloseTo(a[1], 6)
  })
  it('a régua segura no 0° e para em décimos de grau', () => {
    expect(valorGiro(0.25)).toBe(0)
    expect(valorGiro(-52)).toBe(-45)
    expect(pousoGiro(-0.4)).toBe(0)
    expect(pousoGiro(3.27)).toBe(3.3)
  })
})

describe('os lugares prontos da mídia', () => {
  const CANTOS = ['ce', 'cd', 'be', 'bd'] as const
  const casos = [false, true].flatMap((v) => ([[1920, 1080], [1080, 1920], [1000, 1000], [3000, 700]] as const).map(([w, h]) => [v, w, h] as const))
  it.each(casos)('em pé = %s, mídia de %s×%s: fica inteira na tela, e o editor reconhece onde ela está', (v, w, h) => {
    const Q = quadroFinal(v)
    for (const l of CANTOS) {
      const e = enqNoLugar(enqPadrao(), l, w, h, v)
      const { vis } = geoMidia(e, w, h, Q.w, Q.h)
      expect(Math.min(vis.l, vis.t, Q.w - vis.r, Q.h - vis.b), l).toBeGreaterThan(0)
      // do lado certo
      expect([(vis.t + vis.b) / 2 < Q.h / 2, (vis.l + vis.r) / 2 < Q.w / 2], l).toEqual([l[0] === 'c', l[1] === 'e'])
      expect(lugarDaMidia(e, w, h, v), l).toBe(l)
    }
    expect(lugarDaMidia(enqNoLugar(enqPadrao(), 'meio', w, h, v), w, h, v)).toBe('meio')
  })
  it('uma que já é pequena só muda de lugar', () => {
    const e = { z: 0.3, ox: 0.05, oy: 0.1 }
    for (const l of CANTOS) expect(enqNoLugar(e, l, 1920, 1080, false).z).toBe(0.3)
  })
  it('na tela toda, volta ao começo; num lugar qualquer, nenhum fica marcado', () => {
    expect(enqNoLugar({ z: 0.3, ox: 0.2, oy: 0 }, 'cheia', 1920, 1080, false)).toEqual(enqPadrao())
    expect(lugarDaMidia(undefined, 1920, 1080, false)).toBe('cheia')
    expect(lugarDaMidia({ z: 0.3, ox: 0.11, oy: 0.07 }, 1920, 1080, false)).toBeNull()
  })
  it('com um recorte, quem encosta no canto é a parte que se vê', () => {
    const c: [number, number, number, number] = [0.25, 0, 0.25, 0]
    const e = enqNoLugar({ z: 0.4, ox: 0, oy: 0, c }, 'cd', 1920, 1080, false)
    const { vis } = geoMidia(e, 1920, 1080, 1920, 1080)
    const sem = geoMidia(enqNoLugar({ z: 0.4, ox: 0, oy: 0 }, 'cd', 1920, 1080, false), 1920, 1080, 1920, 1080).vis
    expect(vis.r).toBeCloseTo(sem.r, 3)
    expect(vis.t).toBeCloseTo(sem.t, 3)
  })
})

describe('rotação da mídia', () => {
  it('ímã de 45 em 45 graus (a 5°), sempre entre -180 e 180', () => {
    expect(anguloComIma(43)).toBe(45)
    expect(anguloComIma(-52)).toBe(-52)
    expect(anguloComIma(-48)).toBe(-45)
    expect(anguloComIma(3.2)).toBe(0)
    expect(anguloComIma(272)).toBe(-90)
    expect(anguloComIma(181)).toBe(180)
  })
  it('girar um ponto e desgirar volta ao mesmo lugar', () => {
    const [x, y] = girarPonto(10, 0, 0, 0, 90)
    expect(x).toBeCloseTo(0, 9)
    expect(y).toBeCloseTo(10, 9)
    const [a, b] = girarPonto(...girarPonto(7, 3, 2, 1, 33), 2, 1, -33)
    expect(a).toBeCloseTo(7, 9)
    expect(b).toBeCloseTo(3, 9)
  })
  it('geometria: mídia quadrada a 60% num quadro vertical, com recorte', () => {
    const g = geoMidia({ z: 0.6, ox: 0.1, oy: 0, c: [0.25, 0, 0, 0] }, 1000, 1000, 90, 160)
    expect(g.cx).toBe(54)
    expect(g.full.width).toBeCloseTo(96, 6)
    expect(g.vis.l).toBeCloseTo(g.full.left + 24, 6)
  })
})
