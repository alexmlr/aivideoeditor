// Os Letterings de luz e de material.
import { letrasDe } from '../core/escritas'
import { alfa, mistura, type LetraKit } from '../core/kits'
import { mancha, acaso, chega, cl, degrade, mola, pr, texturizar, type C } from './motionBase'
import { semSombra, sombra, type Ctx } from './motionEscrita'
import { dentroDe, esculpe, faisca, listradas } from './motionEstilo'
import { folheado, iris, metal, pedra, sol } from './motionEstiloLuz'
import type { Peca } from './motionPecas'
import { comLetra, emVolume, type Medida } from './motionSoletra'

type Lets = Partial<Record<LetraKit, (X: Ctx, s: string) => Peca>>
const BR = '#ffffff'
/** As letras engordadas por um contorno. */
const gorda = (esc: (g: C, risco?: boolean) => void, lw: number) => (z: C) => {
  z.lineWidth = lw
  esc(z, true)
  esc(z)
}
/** Estrelas de luz que surgem na palavra pronta: [x, y (em alturas de letra), tamanho, atraso]. */
const brilhos = (ps: [number, number, number, number][], cor = BR) => (c: C, _t: number, k: number, m: Medida) => {
  for (const [x, y, r, d] of ps) {
    const u = mola(cl((k - d) / (1 - d)), 2.6)
    if (k > d) faisca(c, m.w * x, m.cap * y, m.px * r * u, cor, (1 - u) * 1.4)
  }
}

export const LETRAS_LUZ: Lets = {
  cromo: (X, s) =>
    emVolume(X, s, { vem: 'vira', px: 190, fora: 60, cima: brilhos([[0.96, 0.02, 0.2, 0.7], [0.05, 0.9, 0.13, 0.82], [0.44, -0.04, 0.09, 0.88]]) }, (g, esc, m) => {
      const cor = mistura(X.k.cores.destaque, '#a9b1c4', 0.45)
      sombra(g, 'rgba(0,0,0,.65)', 30, 0, 12)
      g.strokeStyle = '#05070f'
      g.lineWidth = m.px * 0.13
      esc(g, true)
      semSombra(g)
      g.strokeStyle = metal(g, 0, m.px * 0.08, m.px * 0.2, -m.cap * 1.1, cor)
      g.lineWidth = m.px * 0.085
      esc(g, true)
      g.strokeStyle = '#05070f'
      g.lineWidth = m.px * 0.026
      esc(g, true)
      g.fillStyle = metal(g, 0, -m.cap * 1.02, m.px * 0.06, m.px * 0.02, cor)
      esc(g)
      esculpe(g, esc, alfa(BR, 0.95), m.px * 0.012, m.px * 0.008, m.px * 0.012)
    }),
  balao: (X, s) =>
    emVolume(X, s, { vem: 'derrete', px: 196, fora: 80, esp: 0.03 }, (g, esc, m) => {
      const { destaque, destaque2, extra } = X.k.cores
      const f = gorda(esc, m.px * 0.1)
      const b = m.px * 0.13
      sombra(g, 'rgba(40,0,40,.5)', b * 1.5, 0, b * 0.8)
      f(g)
      semSombra(g)
      const cs = [destaque, destaque2, extra]
      dentroDe(g, f, (z) => {
        m.ls.forEach((l, i) => {
          const a = i ? (l.x + m.ls[i - 1].x + m.ls[i - 1].w) / 2 : -m.px
          z.fillStyle = cs[i % 3]
          z.fillRect(a, -m.px * 1.6, m.w + m.px * 2, m.px * 2.4)
        })
      })
      esculpe(g, f, 'rgba(60,0,70,.5)', b, -b * 0.24, -b * 0.42)
      esculpe(g, f, alfa(BR, 0.85), b * 0.6, b * 0.2, b * 0.3)
      // o reflexo duro no alto de cada letra
      dentroDe(g, (z) => {
        z.lineWidth = m.px * 0.012
        z.translate(-m.px * 0.012, -m.px * 0.02)
        esc(z, true)
      }, (z) => {
        z.fillStyle = degrade(z, 0, -m.cap * 1.06, 0, -m.cap * 0.55, [alfa(BR, 0.95), alfa(BR, 0)])
        z.globalCompositeOperation = 'source-in'
        z.fillRect(-m.px, -m.px * 1.6, m.w + m.px * 2, m.px * 2.4)
      })
    }),
  gel: (X, s) =>
    emVolume(X, s, { vem: 'pula', px: 196, fora: 60 }, (g, esc, m) => {
      const { destaque, destaque2 } = X.k.cores
      const f = gorda(esc, m.px * 0.05)
      sombra(g, 'rgba(0,40,70,.5)', 26, 0, 10)
      g.strokeStyle = BR
      g.lineWidth = m.px * 0.14
      esc(g, true)
      semSombra(g)
      dentroDe(g, f, (z) => {
        z.fillStyle = degrade(z, 0, -m.cap, 0, 0, [mistura(destaque, '#003050', 0.25), destaque, mistura(destaque2, BR, 0.12)])
        z.fillRect(-m.px, -m.px * 1.6, m.w + m.px * 2, m.px * 2.4)
        // a luz que sobe do fundo e o vidro na metade de cima
        z.fillStyle = degrade(z, 0, -m.cap * 0.4, 0, m.px * 0.08, [alfa(BR, 0), alfa(BR, 0.5)])
        z.fillRect(-m.px, -m.cap * 0.4, m.w + m.px * 2, m.px)
        z.fillStyle = degrade(z, 0, -m.cap * 1.05, 0, -m.cap * 0.48, [alfa(BR, 0.92), alfa(BR, 0.3)])
        z.beginPath()
        z.moveTo(-m.px, -m.px * 1.6)
        z.lineTo(m.w + m.px, -m.px * 1.6)
        z.lineTo(m.w + m.px, -m.cap * 0.62)
        z.quadraticCurveTo(m.w / 2, -m.cap * 0.36, -m.px, -m.cap * 0.62)
        z.fill()
      })
      esculpe(g, f, alfa('#00304f', 0.55), m.px * 0.04, 0, -m.px * 0.02)
      esculpe(g, f, alfa(BR, 0.9), m.px * 0.02, 0, m.px * 0.012)
    }),
  neon: (X, s) => {
    const luz = X.k.cores.destaque
    return emVolume(X, s, {
      vem: 'acende', px: 190, fora: 110, passo: 0.13, som: letrasDe(s).map((_, i) => [0.04 + i * 0.09, 'item', 0.9 + acaso(i) * 0.3]),
      // os tubos apagados, presos na parede
      baixo: (c, t, _k, m) => {
        c.globalAlpha *= chega(pr(t, 0, 0.15))
        comLetra(c, m.font, m.esp)
        c.lineJoin = 'round'
        c.fillStyle = mistura(luz, '#15101c', 0.74)
        c.fillText(m.ls.map((l) => l.s).join(''), 0, m.cap)
      },
    }, (g, esc, m) => {
      sombra(g, 'rgba(0,0,0,.7)', 24, 0, 10)
      g.strokeStyle = 'rgba(8,4,16,.75)'
      g.lineWidth = m.px * 0.14
      esc(g, true)
      g.fillStyle = luz
      sombra(g, alfa(luz, 0.95), m.px * 0.42)
      esc(g)
      esc(g)
      sombra(g, luz, m.px * 0.14)
      esc(g)
      semSombra(g)
      g.strokeStyle = luz
      g.lineWidth = m.px * 0.05
      esc(g, true)
      g.fillStyle = mistura(luz, BR, 0.88)
      esc(g)
    })
  },
  sol: (X, s) => {
    const { destaque, destaque2, extra, fundo } = X.k.cores
    return emVolume(X, s, {
      vem: 'sobe', px: 200, fora: 70, alto: 2.5,
      baixo(c, t, _k, m) {
        const u = chega(pr(t, 0, 0.7))
        const R = Math.min(m.w * 0.36, m.cap * 1.22)
        c.globalAlpha *= u
        c.save()
        mancha(c, m.w / 2, m.cap * 0.5 + (1 - u) * R * 0.7, R * 1.5, destaque, 0.55)
        sol(c, m.w / 2, m.cap * 0.5 + (1 - u) * R * 0.7, R, [destaque2, mistura(destaque2, destaque, 0.5), destaque])
        c.restore()
      },
      cima: brilhos([[0.97, 0.06, 0.16, 0.8], [0.1, 0.98, 0.1, 0.88]]),
    }, (g, esc, m) => {
      sombra(g, 'rgba(10,0,30,.7)', 24, 0, 10)
      g.strokeStyle = mistura(fundo, '#000000', 0.35)
      g.lineWidth = m.px * 0.15
      esc(g, true)
      semSombra(g)
      g.strokeStyle = degrade(g, 0, -m.cap, 0, 0, [extra, BR, extra])
      g.lineWidth = m.px * 0.07
      esc(g, true)
      g.strokeStyle = mistura(fundo, '#000000', 0.35)
      g.lineWidth = m.px * 0.028
      esc(g, true)
      dentroDe(g, esc, (z) => {
        z.fillStyle = degrade(z, 0, -m.cap, 0, 0, [BR, mistura(destaque2, BR, 0.35), destaque2, destaque, mistura(destaque, '#4a00a0', 0.4)])
        z.fillRect(-m.px, -m.px * 1.5, m.w + m.px * 2, m.px * 2.4)
        // as faixas do sol, nas pernas das letras
        z.fillStyle = mistura(fundo, '#000000', 0.2)
        for (let i = 0; i < 6; i++) z.fillRect(-m.px, -m.cap * (0.44 - i * 0.078), m.w + m.px * 2, m.cap * (0.012 + i * 0.006))
      })
    })
  },
  holo: (X, s) =>
    emVolume(X, s, { vem: 'bate', px: 200, fora: 60, cima: luzQueCorre }, (g, esc, m) => {
      const { destaque2, extra, fundo } = X.k.cores
      sombra(g, 'rgba(10,8,30,.55)', 26, 0, 11)
      g.strokeStyle = BR
      g.lineWidth = m.px * 0.2
      esc(g, true)
      semSombra(g)
      g.strokeStyle = X.k.cores.tinta
      g.lineWidth = m.px * 0.075
      esc(g, true)
      dentroDe(g, esc, (z) => {
        z.translate(0, -m.cap)
        z.fillStyle = iris(z, m.w, m.cap, mistura(fundo, BR, 0.2), [destaque2, extra], 0)
        z.fillRect(-m.px, -m.px, m.w + m.px * 2, m.px * 2.4)
        listradas(z, -m.px, -m.px * 0.4, m.w + m.px * 2, m.px * 1.8, 11, alfa(BR, 0.4), 0.4, 1)
      })
      esculpe(g, esc, alfa(BR, 0.9), m.px * 0.02, 0, m.px * 0.014)
    }),
  calor: (X, s) =>
    emVolume(X, s, { vem: 'derrete', px: 206, fora: 120, passo: 0.05 }, (g, esc, m) => {
      const { destaque, destaque2, extra, fundo } = X.k.cores
      const f = gorda(esc, m.px * 0.04)
      sombra(g, fundo, 40, 0, 6)
      g.fillStyle = fundo
      f(g)
      f(g)
      sombra(g, extra, m.px * 0.5)
      f(g)
      f(g)
      sombra(g, destaque, m.px * 0.22)
      f(g)
      semSombra(g)
      dentroDe(g, f, (z) => {
        z.fillStyle = degrade(z, 0, -m.cap * 1.05, 0, m.px * 0.05, [mistura(destaque2, BR, 0.7), destaque2, destaque, mistura(destaque, extra, 0.6)])
        z.fillRect(-m.px, -m.px * 1.6, m.w + m.px * 2, m.px * 2.4)
        texturizar(z, 'grao', -m.px, -m.px * 1.6, m.w + m.px * 2, m.px * 2.4, 1.2)
      })
      esculpe(g, f, alfa(BR, 0.8), m.px * 0.035, 0, 0)
    }),
  ouro: (X, s) => {
    const cor = X.k.cores.destaque
    return emVolume(X, s, { vem: 'passa', px: 196, fora: 60, cima: luzQueCorre, som: [[0.04, 'entra'], [0.4, 'certo']] }, (g, esc, m) => {
      const q = Math.max(4, m.px * 0.045)
      sombra(g, 'rgba(0,0,0,.7)', 28, 0, 12)
      g.fillStyle = mistura(cor, '#1e1002', 0.75)
      g.translate(q, q)
      esc(g)
      semSombra(g)
      g.translate(-q, -q)
      for (let i = q; i > 0; i -= 1) {
        g.save()
        g.translate(i, i)
        g.fillStyle = mistura(cor, '#2a1804', 0.5 + (i / q) * 0.22)
        esc(g)
        g.restore()
      }
      g.fillStyle = folheado(g, 0, -m.cap, m.w * 0.5, m.cap * 0.6, cor)
      esc(g)
      esculpe(g, esc, alfa('#fff6d8', 0.95), m.px * 0.01, m.px * 0.008, m.px * 0.01)
      esculpe(g, esc, alfa('#3a2004', 0.5), m.px * 0.02, -m.px * 0.008, -m.px * 0.012)
    })
  },
  strass: (X, s) =>
    emVolume(X, s, {
      vem: 'pula', px: 200, fora: 60,
      cima(c, t, k, m) {
        for (let i = 0; i < 5; i++) {
          const f = (t * 1.1 + i * 0.31) % 1
          const n = Math.floor(t * 1.1 + i * 0.31)
          faisca(c, m.w * acaso(i * 3 + n * 5), m.cap * acaso(i * 7 + n), m.px * 0.14 * Math.sin(f * Math.PI) * k, BR, f)
        }
      },
    }, (g, esc, m) => {
      const { destaque, tinta } = X.k.cores
      const f = gorda(esc, m.px * 0.05)
      sombra(g, 'rgba(50,0,30,.6)', 26, 0, 10)
      g.strokeStyle = BR
      g.lineWidth = m.px * 0.17
      esc(g, true)
      semSombra(g)
      g.strokeStyle = mistura(destaque, tinta, 0.35)
      g.lineWidth = m.px * 0.09
      esc(g, true)
      dentroDe(g, f, (z) => {
        z.fillStyle = mistura(destaque, BR, 0.5)
        z.fillRect(-m.px, -m.px * 1.6, m.w + m.px * 2, m.px * 2.4)
        const r = m.px * 0.026
        for (let b = 0, y = -m.px * 1.2; y < m.px * 0.4; y += r * 1.95, b++) for (let x = -m.px * 0.1 + (b % 2) * r * 1.1; x < m.w + m.px * 0.1; x += r * 2.2) pedra(z, x, y, r, acaso(x * 3 + b) > 0.72 ? '#ffd3ec' : '#e4ebff', x + b)
      })
    }),
}
/** A luz que atravessa a palavra quando ela chega. */
function luzQueCorre(c: C, _t: number, k: number, m: Medida) {
  const u = cl((k - 0.55) / 0.45)
  if (u <= 0 || u >= 1) return
  const x = -m.w * 0.2 + m.w * 1.4 * u
  c.globalAlpha *= Math.sin(u * Math.PI)
  faisca(c, x, m.cap * (0.1 + 0.2 * u), m.px * 0.3, BR, u)
}
