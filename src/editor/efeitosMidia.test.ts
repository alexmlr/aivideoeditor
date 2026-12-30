// A conta dos efeitos numa mídia inserida: a câmera, a pintura e o instante. É a mesma na prévia, no MP4 e no XML.
import { describe, expect, it } from 'vitest'
import { EFEITOS_VIDEO, poseDosEfeitos } from '../core/efeitosVideo'
import { caixaDaPintura, enqComCamera, INTEIRA, momentoDaMidia } from './efeitosMidia'
import { cobrir, geoMidia, girarPonto, type EnqMidia } from './enquadramento'

const [W, H] = [1920, 1080]
/** Os quatro cantos do que aparece da mídia no quadro (px), já girados. */
const cantos = (e: EnqMidia, w: number, h: number) => {
  const { vis, cx, cy, r } = geoMidia(e, w, h, W, H)
  return [[vis.l, vis.t], [vis.r, vis.t], [vis.r, vis.b], [vis.l, vis.b]].map(([x, y]) => girarPonto(x, y, cx, cy, r))
}
/** As mídias do teste: a que preenche, a grande, a janela num canto, a cortada pela beirada, a recortada, a girada e a girada com recorte. */
const JEITOS: [string, EnqMidia, number, number][] = [
  ['preenche', INTEIRA, 1920, 1080],
  ['mais larga, com zoom', { z: 1.4, ox: 0.1, oy: -0.05 }, 2400, 1000],
  ['em pé, preenchendo', INTEIRA, 1080, 1920],
  ['janela no canto', { z: 0.35, ox: 0.3, oy: 0.28 }, 1600, 900],
  ['passando da beirada', { z: 0.5, ox: 0.45, oy: -0.4 }, 1000, 1000],
  ['recortada', { z: 0.6, ox: -0.1, oy: 0.1, c: [0.1, 0.2, 0.05, 0.3] }, 1600, 900],
  ['girada', { z: 0.5, ox: 0.1, oy: 0, r: 30 }, 1600, 900],
  ['girada e recortada', { z: 0.6, ox: -0.12, oy: 0.08, r: -75, c: [0.2, 0, 0.1, 0.15] }, 900, 1600],
]

describe('a câmera dos efeitos numa mídia', () => {
  const fx = [{ id: 'zoomin', f: 0.6, c: [0.5, 0.5] as [number, number] }, { id: 'mao', f: 0.8 }]
  it('parada, o enquadramento é o mesmo', () => {
    for (const [, e, w, h] of JEITOS) expect(enqComCamera(e, w, h, W, H, null)).toBe(e)
    const [, e, w, h] = JEITOS[3]
    const n = enqComCamera(e, w, h, W, H, { s: 1, x: 0, y: 0 })
    expect([n.z, n.ox, n.oy].map((x) => +x.toFixed(9))).toEqual([e.z, e.ox, e.oy])
  })
  it('na tela toda, é a câmera do vídeo gravado', () => {
    const p = { s: 1.3, x: 0.06, y: -0.1 }
    const n = enqComCamera(INTEIRA, 1920, 1080, W, H, p)
    expect(n).toEqual({ z: 1.3, ox: expect.closeTo(0.06, 9), oy: expect.closeTo(-0.1, 9) })
  })
  it('o lugar em que a mídia estava continua todo coberto, em qualquer instante, formato, giro e recorte', () => {
    for (const [nome, e, w, h] of JEITOS)
      for (let t = 0; t <= 4; t += 0.13) {
        const n = enqComCamera(e, w, h, W, H, poseDosEfeitos(fx, t, 4))
        const g = geoMidia(n, w, h, W, H)
        for (const [x, y] of cantos(e, w, h)) {
          // (só o que aparece no quadro precisa continuar coberto)
          const [px, py] = e.r ? [x, y] : [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]
          const [a, b] = girarPonto(px, py, g.cx, g.cy, -g.r)
          expect(Math.max(g.vis.l - a, a - g.vis.r, g.vis.t - b, b - g.vis.b), nome + ' em ' + t.toFixed(2)).toBeLessThan(1e-6)
        }
      }
  })
  it('girada, ela anda no próprio eixo', () => {
    const [, e, w, h] = JEITOS[6]
    const n = enqComCamera(e, w, h, W, H, { s: 1.2, x: 0.1, y: 0 })
    const [dx, dy] = [(n.ox - e.ox) * W, (n.oy - e.oy) * H]
    expect(Math.atan2(dy, dx) * (180 / Math.PI)).toBeCloseTo(30, 6)
  })
})

describe('a pintura de uma mídia', () => {
  it('cobrindo o quadro, é o quadro inteiro, e a câmera anda dentro dela', () => {
    for (const [nome, e, w, h] of JEITOS.slice(0, 3)) {
      const c = caixaDaPintura(e, w, h, W, H)!
      expect([c.W, c.H, c.cheia, c.enq], nome).toEqual([W, H, true, INTEIRA])
      cobrir(W, H, w, h, (x, y, dw, dh) => expect([c.x, c.y, c.w, c.h].map(Math.round)).toEqual([x, y, dw, dh].map(Math.round)), e)
    }
  })
  it('numa janela, tem o tamanho dela e fica exatamente no lugar dela', () => {
    for (const [nome, e, w, h] of JEITOS.slice(3)) {
      const c = caixaDaPintura(e, w, h, W, H)!
      expect(c.cheia, nome).toBe(false)
      const dela = cantos(e, w, h).map(([x, y]) => (e.r ? [x, y] : [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]))
      const g = geoMidia(c.enq, c.W, c.H, W, H)
      const pintura = [[g.full.left, g.full.top], [g.full.right, g.full.top], [g.full.right, g.full.bottom], [g.full.left, g.full.bottom]].map(([x, y]) => girarPonto(x, y, g.cx, g.cy, g.r))
      pintura.forEach(([x, y], i) => expect(Math.hypot(x - dela[i][0], y - dela[i][1]), nome).toBeLessThan(1))
      // e o meio da mídia, desenhado dentro da pintura, cai onde ele está no quadro
      const m = geoMidia(e, w, h, W, H)
      const k = g.full.width / c.W
      const [mx, my] = girarPonto(g.full.left + (c.x + c.w / 2) * k, g.full.top + (c.y + c.h / 2) * k, g.cx, g.cy, g.r)
      expect(Math.hypot(mx - m.cx, my - m.cy), nome).toBeLessThan(1)
    }
  })
  it('com a câmera, a pintura e a mídia andam juntas', () => {
    const p = { s: 1.25, x: 0.05, y: -0.08 }
    for (const [nome, e, w, h] of JEITOS.slice(3)) {
      const c = caixaDaPintura(e, w, h, W, H)!
      const [a, b] = [enqComCamera(e, w, h, W, H, p), enqComCamera(c.enq, c.W, c.H, W, H, p)]
      const m = geoMidia(a, w, h, W, H)
      const g = geoMidia(b, c.W, c.H, W, H)
      const k = g.full.width / c.W
      const [mx, my] = girarPonto(g.full.left + (c.x + c.w / 2) * k, g.full.top + (c.y + c.h / 2) * k, g.cx, g.cy, g.r)
      expect(Math.hypot(mx - m.cx, my - m.cy), nome).toBeLessThan(1.5)
    }
  })
  it('com partes transparentes, nunca é o quadro inteiro: a máscara é a da mídia', () => {
    const c = caixaDaPintura(INTEIRA, 1920, 1080, W, H, { alfa: true })!
    expect([c.cheia, c.W, c.H, +c.enq.z.toFixed(6)]).toEqual([false, W, H, 1])
  })
  it('numa prévia menor, a pintura acompanha a tela; uma mídia girada enorme não passa muito do quadro', () => {
    const [, e, w, h] = JEITOS[3]
    const [a, b] = [caixaDaPintura(e, w, h, W, H)!, caixaDaPintura(e, w, h, W / 4, H / 4, { k: 2 })!]
    expect([b.W, b.H]).toEqual([a.W / 2, a.H / 2].map(Math.round))
    const g = caixaDaPintura({ z: 3, ox: 0, oy: 0, r: 20 }, 1920, 1080, W, H)!
    expect(Math.max(g.W, g.H)).toBeLessThanOrEqual(W * 1.25)
  })
  it('num arquivo, os lados são pares e nunca pequenos demais', () => {
    const c = caixaDaPintura({ z: 0.05, ox: 0.2, oy: 0.1 }, 1333, 1001, W, H, { arquivo: true })!
    expect([c.W % 2, c.H % 2]).toEqual([0, 0])
    expect(Math.min(c.W, c.H)).toBeGreaterThanOrEqual(142)
  })
  it('fora do quadro, não há o que pintar', () => {
    expect(caixaDaPintura({ z: 0.3, ox: 0.9, oy: 0 }, 1920, 1080, W, H)).toBeNull()
  })
})

describe('o instante dos efeitos de uma mídia', () => {
  it('sem efeitos, nada', () => {
    expect(momentoDaMidia(undefined, 1, 3)).toBeNull()
    expect(momentoDaMidia([], 1, 3)).toBeNull()
  })
  it('conta do começo dela e só se monta na entrada o que faz parte dela', () => {
    const fx = EFEITOS_VIDEO.map(({ id }) => ({ id }))
    const m = momentoDaMidia(fx, 1.25, 4)!
    expect([m.t, m.x, m.dur]).toEqual([1.25, 1.25, 4])
    expect(fx.filter((e) => !m.antes!.includes(e)).map((e) => e.id)).toEqual(['cinema', 'trio'])
    expect(m.depois).toBe(fx)
    expect(momentoDaMidia(fx, -0.2, 4)!.t).toBe(0)
  })
})
