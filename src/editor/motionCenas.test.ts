// Onde a imagem de quem fala fica num momento de impacto: a mesma conta vale para a prévia, o MP4 e os quadros-chave do XML.
import { describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { caixaDaJanela, momentoDa, parada, rostoDe } = await import('./motionCenas')
const { areaPrevia, poseNaCaixa, telaDoDesenho } = await import('./motionPrevia')
type Cena = import('./motionCenas').Cena
type Janela = import('./motionCenas').Janela
type Pose = import('./motionCenas').Pose

const DEITADO = { w: 1920, h: 1080 }
const EM_PE = { w: 1080, h: 1920 }
const caixa = { x0: 0, y0: 0, x1: 10, y1: 10 }
const rosto = (x: number, y: number, h: number) => ({ x0: x - h * 0.4, x1: x + h * 0.4, y0: y - h / 2, y1: y + h / 2 })
/** Números sempre iguais, para os casos sorteados. */
function sorteio(semente: number) {
  let s = semente
  return (a: number, b: number) => {
    s = (s * 16807) % 2147483647
    return a + ((b - a) * s) / 2147483647
  }
}
/** Quanto da janela a imagem deixaria descoberto (px). */
const falta = (p: Pose, j: Janela, Q: typeof DEITADO) => {
  const b = caixaDaJanela(j)
  return Math.max(p.x - b.x0, p.y - b.y0, b.x1 - (p.x + p.s * Q.w), b.y1 - (p.y + p.s * Q.h))
}

describe('rostoDe', () => {
  it('sem ninguém, o meio do quadro, um pouco para cima', () => {
    for (const x of [undefined, []]) expect(rostoDe(x, DEITADO)).toMatchObject({ x: 960, achou: false })
    expect(rostoDe([], EM_PE)).toMatchObject({ x: 540, y: 768, achou: false })
  })
  it('um rosto, ou o de quem está perto quando há gente ao fundo', () => {
    expect(rostoDe([rosto(700, 400, 300)], DEITADO)).toEqual({ x: 700, y: 400, h: 300, achou: true })
    expect(rostoDe([rosto(700, 400, 300), rosto(1500, 300, 90)], DEITADO)).toMatchObject({ x: 700, h: 300 })
  })
  it('duas pessoas do mesmo tamanho: o meio delas', () => {
    expect(rostoDe([rosto(500, 400, 300), rosto(1300, 440, 280)], DEITADO)).toMatchObject({ x: 896, y: 415, h: 300, achou: true })
  })
})

describe('momentoDa', () => {
  const sorteadas = Array.from({ length: 60 }, (_, i) => {
    const r = sorteio(i * 977 + 13)
    const Q = i % 2 ? EM_PE : DEITADO
    const [w, h] = [r(0.25, 0.9) * Q.w, r(0.25, 0.9) * Q.h]
    const janela: Janela = { x: r(0, Q.w - w), y: r(0, Q.h - h), w, h, r: r(0, 40), ...(i % 3 === 0 && { torta: Array.from({ length: 4 }, () => [r(-30, 30), r(-30, 30)] as [number, number]) }) }
    const cena: Cena = { janela, entra: [r(0, 0.3), r(0.3, 0.9)], salto: i % 4 ? r(0, 1) : 0, alto: r(0.3, 0.6), perto: r(0.3, 0.6), caixa, ...(i % 5 === 0 && { zoom: (t: number) => 1 + t * 0.03, treme: () => [r(-60, 60), r(-40, 40)] as [number, number] }) }
    return { Q, cena, R: rostoDe(i % 7 ? [rosto(r(0.2, 0.8) * Q.w, r(0.25, 0.6) * Q.h, r(120, 700))] : [], Q) }
  })
  it('a imagem sempre cobre a janela inteira, do começo ao fim da cena', () => {
    for (const [i, { Q, cena, R }] of sorteadas.entries())
      for (const [t, sai] of [[0, 0], [0.1, 0], [0.25, 0], [0.4, 0], [0.7, 0], [1, 0], [1.6, 0], [3, 0], [3.2, 0.2], [3.3, 0.6], [3.4, 0.95]]) {
        const m = momentoDa(cena, R, Q, t, t, sai)
        expect(falta(m.pose, m.j, Q), 'cena ' + i + ' em ' + t).toBeLessThan(0.01)
      }
  })
  it('começa e termina com a imagem no lugar dela, sem salto', () => {
    for (const { Q, cena, R } of sorteadas) {
      const semZoom = { ...cena, zoom: undefined }
      expect(parada(momentoDa(semZoom, R, Q, 0, 0, 0).pose)).toBe(true)
      expect(parada(momentoDa(cena, R, Q, 4, 4, 1).pose)).toBe(true)
    }
  })
  it('formada, o rosto aparece onde a cena pede, e perto o bastante', () => {
    const janela: Janela = { x: 1000, y: 100, w: 700, h: 880, r: 20 }
    const cena: Cena = { janela, entra: [0, 0.5], salto: 0, alto: 0.44, perto: 0.4, caixa }
    const { R, a } = momentoDa(cena, rostoDe([rosto(900, 420, 260)], DEITADO), DEITADO, 3, 3, 0)
    expect([a, Math.round(R.x), Math.round(R.y)]).toEqual([1, 1350, 487])
    expect(R.h).toBeCloseTo(0.4 * 880, 0)
  })
  it('sem janela, só o zoom: em volta do rosto e sem descobrir as beiradas', () => {
    const cena: Cena = { janela: null, zoom: () => 1.5, caixa }
    const m = momentoDa(cena, rostoDe([rosto(960, 460, 300)], DEITADO), DEITADO, 1, 1, 0)
    expect([m.pose.s, m.R.x, m.R.y].map(Math.round)).toEqual([2, 960, 460])
    // (com o rosto num canto, a imagem encosta na beirada)
    const canto = momentoDa(cena, rostoDe([rosto(120, 160, 200)], DEITADO), DEITADO, 1, 1, 0)
    expect([canto.pose.x <= 0, canto.pose.y <= 0, falta(canto.pose, canto.j, DEITADO) < 0.01]).toEqual([true, true, true])
  })
})

it('na prévia, cada ponto do quadro cai no mesmo lugar que no MP4', () => {
  // (os vídeos da prévia crescem em volta do meio da caixa, que pode ter faixas dos lados)
  for (const [caixaPx, Q] of [[{ w: 800, h: 450 }, DEITADO], [{ w: 500, h: 700 }, DEITADO], [{ w: 640, h: 500 }, EM_PE]] as const) {
    const a = areaPrevia(caixaPx, Q)
    const p: Pose = { s: 0.62, x: 410, y: 88 }
    const css = poseNaCaixa(p, a)!
    const tela = (q: number, meio: number, anda: number) => meio + css.s * (q - meio) + anda
    for (const [px, py] of [[0, 0], [Q.w, Q.h], [Q.w * 0.3, Q.h * 0.7]]) {
      expect(tela(a.ox + a.k * px, a.w / 2, css.x)).toBeCloseTo(a.ox + a.k * (p.x + p.s * px), 6)
      expect(tela(a.oy + a.k * py, a.h / 2, css.y)).toBeCloseTo(a.oy + a.k * (p.y + p.s * py), 6)
    }
  }
  expect(poseNaCaixa(null, areaPrevia({ w: 800, h: 450 }, DEITADO))).toBeNull()
})

it('numa prévia pequena o desenho cresce por inteiro, sem espremer a imagem', () => {
  for (const [caixaPx, Q, dpr] of [[{ w: 126.6, h: 225 }, EM_PE, 1], [{ w: 326, h: 183 }, DEITADO, 1], [{ w: 150, h: 90 }, DEITADO, 1], [{ w: 900, h: 506 }, DEITADO, 1.5], [{ w: 300, h: 225 }, EM_PE, 2]] as const) {
    const a = areaPrevia(caixaPx, Q)
    const t = telaDoDesenho(a, dpr)
    expect(Math.min(t.w, t.h)).toBeGreaterThanOrEqual(180)
    expect(t.px).toBeGreaterThanOrEqual(dpr)
    // a tela é mostrada do tamanho da caixa: o fim do quadro cai onde o vídeo acaba
    expect(((a.ox + a.k * Q.w) * t.px * a.w) / t.w).toBeCloseTo(a.w - a.ox, 0)
    expect(((a.oy + a.k * Q.h) * t.px * a.h) / t.h).toBeCloseTo(a.h - a.oy, 0)
  }
})
