// Os Letterings de papel e de mão.
import { letrasDe } from '../core/escritas'
import { alfa, brilho, mistura, type LetraKit } from '../core/kits'
import { fixaNo } from '../core/palavrasFixas'
import { acaso, caixa, chega, cl, degrade, disco, freia, mancha, mola, pr, quica, rasgado, risco, linhaAte, texturizar, trama, treme, vai, type C } from './motionBase'
import { fixa, semSombra, sombra, type Ctx } from './motionEscrita'
import { bilhete, codigoBarras, dentes, dentroDe, esculpe, explosao, faisca, guardado, letreiro, listradas, ondulada, pontas, redondo, reticula, soSombra } from './motionEstilo'
import { acaoDe, aguada, alga, colunas, escorre, nevoa, pinceladas, recadinho, respingos } from './motionEstiloPapel'
import { cartao, peca, type Peca, type Som } from './motionPecas'
import { comLetra, emPecas, emVolume, larguraLet, soletra } from './motionSoletra'

type Lets = Partial<Record<LetraKit, (X: Ctx, s: string) => Peca>>
const BR = '#ffffff'
const PT = '#000000'
type Copia = (c: C, s?: number) => void

/** Letras em peças com material pesado: cada peça é pintada uma vez só. */
function pecasGuardadas(X: Ctx, s: string, o: Parameters<typeof emPecas>[2] & { fora?: number }, pinta: (g: C, lw: number, h: number, i: number, letra: () => void) => void, move: (c: C, u: number, i: number, m: { lw: number; h: number; t: number }) => void): Peca {
  const feitas = new Map<number, Copia>()
  return emPecas(X, s, o, (c, l, m) => {
    let p = feitas.get(m.i)
    if (!p) {
      const { font } = c
      p = guardado(m.lw, m.h, o.fora ?? 30, (g) =>
        pinta(g, m.lw, m.h, m.i, () => {
          comLetra(g, font)
          g.fillText(l.s, m.lw / 2 - l.w / 2, m.h / 2 + m.cap / 2)
        }))
      feitas.set(m.i, p)
    }
    move(c, m.u, m.i, m)
    c.translate(-m.lw / 2, -m.h / 2)
    p(c, m.s)
  })
}

export const LETRAS_MAO: Lets = {
  // duas tintas que não casam
  riso(X, s) {
    const { tinta, destaque, fundo } = X.k.cores
    return emVolume(X, s, { vem: 'passa', px: 212, fora: 50, L: 0.7, som: [[0.04, 'entra'], [0.3, 'tique'], [0.45, 'tique', 1.1]] }, (g, esc, m) => {
      g.strokeStyle = g.fillStyle = fundo
      g.lineWidth = m.px * 0.17
      sombra(g, 'rgba(20,20,50,.4)', 18, 0, 8)
      esc(g, true)
      semSombra(g)
      g.save()
      g.translate(m.px * 0.045, m.px * 0.038)
      dentroDe(g, esc, (z) => {
        z.fillStyle = mistura(fundo, destaque, 0.42)
        z.fillRect(-m.px, -m.px * 1.5, m.w + m.px * 2, m.px * 2.4)
        reticula(z, -m.px * 0.2, -m.px * 1.1, m.w + m.px * 0.4, m.px * 1.5, m.px * 0.05, destaque, (_, fy) => 0.25 + fy * 0.85, 0.42)
      })
      g.restore()
      g.save()
      g.globalCompositeOperation = 'multiply'
      g.fillStyle = tinta
      esc(g)
      g.restore()
      dentroDe(g, esc, (z) => trama(z, 'toner', -m.px, -m.px * 1.5, m.w + m.px * 2, m.px * 2.4, fundo, 0.75))
    })
  },
  // a primeira página que chega girando
  jornal(X, s) {
    const { tinta, fundo } = X.k.cores
    const e = X.e
    const { B, ls, w } = soletra(X, s, 178 * e, larguraLet(X) - 90)
    const pal = ls.map((l) => l.s).join('')
    const W = w + 84 * e
    const [topo, pe] = [46 * e, 74 * e]
    const H = B.cap * 1.75 + topo + pe
    const p = guardado(W, H, 60, (g) => {
      const q = rasgado(W, H, X.n, 3.4, 1)
      soSombra(g, (z) => z.fill(q), 'rgba(15,8,0,.55)', 28, 0, 13)
      g.fillStyle = fundo
      g.fill(q)
      g.save()
      g.clip(q)
      texturizar(g, 'papel', -20, -20, W + 40, H + 40, 1.4)
      const f = 26 * e
      letreiro(g, X, fixa(X, 'Nº', 'Nº ' + Math.floor(1000 + acaso(X.n) * 8000)), f, topo * 0.46, 17 * e, tinta, { papel: 'texto', caixa: false })
      letreiro(g, X, fixa(X, 'Edição extra', fixaNo('Edição extra', X.idioma)), W - f, topo * 0.46, 17 * e, tinta, { papel: 'texto', al: 'dir', caixa: false })
      g.fillStyle = tinta
      pontas(g, W / 2, topo * 0.46, 9 * e)
      g.fill()
      g.fillRect(f, topo * 0.84, W - f * 2, 4)
      g.fillRect(f, topo * 0.84 + 7, W - f * 2, 1.4)
      comLetra(g, B.font, B.esp)
      g.fillText(pal, (W - w) / 2, topo + B.cap * 1.42 - B.sobe)
      g.fillRect(f, H - pe, W - f * 2, 1.6)
      colunas(g, f, H - pe + 11 * e, W - f * 2, pe - 24 * e, 3, alfa(tinta, 0.45), 9 * e, 3)
      g.restore()
    })
    return peca(W, H, 0.95, (c, x, y, t) => {
      const u = freia(pr(t, 0, 0.8))
      if (t <= 0) return
      c.save()
      c.globalAlpha *= cl(t * 8)
      c.translate(x + W / 2, y + H / 2)
      const m = 0.02 + 0.98 * u
      c.rotate((1 - u) * -Math.PI * 5 - 0.028)
      c.scale(m, m)
      c.translate(-W / 2, -H / 2)
      p(c)
      c.restore()
    }, [[0, 'entra'], [0.25, 'entra', 1.2], [0.62, 'bate']])
  },
  // um papelzinho para cada letra
  notas(X, s) {
    const { fundo, destaque, destaque2, extra, tinta } = X.k.cores
    const cs = [fundo, destaque, destaque2, extra]
    return pecasGuardadas(X, s, { px: 132, pad: 0.17, vao: 0.05, igual: true, min: 0.62, alto: 2.1, passo: 0.07, L: 0.42 }, (g, w, h, i, letra) => {
      recadinho(g, w, h, cs[i % 4], w * 0.2)
      g.fillStyle = tinta
      letra()
    }, (c, u, i) => {
      const k = chega(u)
      c.globalAlpha *= cl(u * 5)
      c.rotate(treme(X.n + i * 3.3) * 0.075 + (1 - k) * 0.35 * (i % 2 ? 1 : -1))
      c.translate(0, treme(X.n + i) * 9)
      const m = 1 + 0.45 * (1 - k)
      c.scale(m, m)
    })
  },
  // fotinhas penduradas no barbante
  polaroid(X, s) {
    const { fundo, destaque, destaque2, extra, tinta } = X.k.cores
    const e = X.e
    const cs = [destaque, destaque2, extra]
    const topo = 34 * e
    const p = pecasGuardadas(X, s, { px: 118, pad: 0.16, vao: 0.13, igual: true, min: 0.66, alto: 2.5, passo: 0.07, L: 0.75, d: 0.2 }, (g, w, h, i, letra) => {
      const r = redondo(w, h, 3)
      soSombra(g, (z) => z.fill(r), 'rgba(40,20,20,.5)', 12, 0, 7)
      g.fillStyle = mistura(fundo, BR, 0.6)
      g.fill(r)
      const f = w * 0.09
      const lado = h * 0.74
      g.fillStyle = degrade(g, 0, f, w, lado, [mistura(cs[i % 3], BR, 0.32), cs[i % 3], mistura(cs[i % 3], PT, 0.16)])
      g.fillRect(f, f, w - f * 2, lado)
      g.save()
      g.translate(0, -(h - lado - f * 2) / 2)
      g.fillStyle = brilho(cs[i % 3]) > 0.55 ? tinta : BR
      letra()
      g.restore()
      g.fillStyle = degrade(g, f, f, w, lado, [alfa(BR, 0.4), alfa(BR, 0), alfa(BR, 0)])
      g.fillRect(f, f, w - f * 2, lado)
      // o prendedor
      caixa(g, w / 2 - 6, -15, 12, 30, 2, '#c08a4e')
      caixa(g, w / 2 - 6, -2, 12, 4, 0, '#8d8d92')
    }, (c, u, i, m) => {
      c.globalAlpha *= cl(u * 6)
      // cai e fica balançando no barbante
      c.translate(0, -(1 - quica(cl(u * 1.4))) * 300)
      c.translate(0, -m.h / 2)
      c.rotate(treme(X.n + i * 2.1) * 0.035 + Math.sin(m.t * 5.2 + i) * 0.13 * Math.exp(-Math.max(0, m.t - 0.4) * 1.5) * (1 - pr(m.t, 1.9, 0.8)))
      c.translate(0, m.h / 2)
    })
    // (as fotos ainda balançam depois de caírem)
    return peca(p.w, p.h + topo, Math.max(p.fim, 2.7), (c, x, y, t) => {
      const u = vai(pr(t, 0, 0.3))
      c.save()
      c.strokeStyle = '#e8dcc4'
      sombra(c, 'rgba(40,20,20,.5)', 4, 0, 2)
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(x - 60, y + 6)
      c.quadraticCurveTo(x - 60 + (p.w + 120) * u * 0.5, y + topo * 1.25 * u, x - 60 + (p.w + 120) * u, y + 6)
      c.stroke()
      c.restore()
      p.des(c, x, y + topo * 0.72, t)
    }, p.sons)
  },
  // letras cortadas à tesoura, com folhas atrás
  tesoura(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const cs = [destaque, destaque2, extra, tinta]
    const p = pecasGuardadas(X, s, { px: 206, pad: 0.012, vao: 0.012, min: 0.2, alto: 1.5, passo: 0.06, L: 0.45, d: 0.2 }, (g, _w, _h, i, letra) => {
      g.lineJoin = 'round'
      g.save()
      sombra(g, 'rgba(30,20,10,.5)', 9, 0, 6)
      g.fillStyle = cs[i % 4]
      letra()
      g.restore()
    }, (c, u, i) => {
      const m = Math.max(0.01, mola(u, 2))
      c.rotate(treme(X.n + i * 4.1) * 0.07 + (1 - chega(u)) * 0.7 * (i % 2 ? 1 : -1))
      c.translate(0, treme(X.n + i * 1.9) * 8)
      c.scale(m, m)
    })
    // um papel claro por trás, para ler em qualquer vídeo
    const [W, H] = [p.w + 96, p.h + 40]
    const atras = guardado(W, H, 90, (g) => {
      g.save()
      sombra(g, 'rgba(30,20,10,.36)', 12, 0, 7)
      alga(g, W * 0.06, H * 0.12, H * 0.8, -0.5, destaque2, X.n)
      alga(g, W * 0.95, H * 0.85, H * 0.86, 0.6 + Math.PI, extra, X.n + 3)
      g.fillStyle = fundo
      g.beginPath()
      const q = 7
      for (let i = 0; i <= q; i++) g.lineTo((W * i) / q, 10 + treme(X.n + i * 2.3) * 12)
      for (let i = q; i >= 0; i--) g.lineTo((W * i) / q, H - 10 + treme(X.n + 40 + i * 2.9) * 12)
      g.closePath()
      g.fill()
      g.restore()
    })
    return peca(W, H, p.fim, (c, x, y, t) => {
      const u = mola(pr(t, 0, 0.42), 1.6)
      if (u <= 0) return
      c.save()
      c.translate(x + W / 2, y + H / 2)
      c.scale(Math.max(0.01, u), Math.max(0.01, u))
      c.translate(-W / 2, -H / 2)
      atras(c)
      c.restore()
      p.des(c, x + (W - p.w) / 2, y + (H - p.h) / 2, t)
    }, [[0, 'entra'], ...(p.sons ?? [])])
  },
  // giz de verdade: contorno, enchimento riscado e falhas
  giz(X, s) {
    const { tinta, destaque, destaque2 } = X.k.cores
    const p = emVolume(X, s, {
      vem: 'passa', px: 172, larg: larguraLet(X) - 130, fora: 20, L: 0.85, d: 0.2, alto: 1.55,
      som: [[0.2, 'digita'], [0.42, 'digita', 1.1], [0.64, 'digita', 0.95], [1.0, 'marca']],
      cima(c, t, _k, m) {
        // o sublinhado, por último
        const u = vai(pr(t, 0.95, 0.35))
        if (u <= 0) return
        c.lineCap = 'round'
        for (const [dy, lw, a] of [[0, 6, 0.9], [7, 3, 0.5]] as const) {
          c.strokeStyle = alfa(destaque, a)
          c.lineWidth = lw
          linhaAte(c, risco(m.w * 0.04, m.cap * 1.3 + dy, m.w * 0.97, m.cap * 1.27 + dy, X.n + dy, 3, 40), u)
          c.stroke()
        }
      },
    }, (g, esc, m) => {
      g.save()
      g.globalAlpha = 0.5
      dentroDe(g, esc, (z) => {
        listradas(z, -20, -m.px * 1.2, m.w + 40, m.px * 1.6, 12, destaque2, 0.55, 0.9)
        listradas(z, -20, -m.px * 1.2, m.w + 40, m.px * 1.6, 19, tinta, 0.35, 0.75)
      })
      g.restore()
      g.strokeStyle = tinta
      g.lineWidth = m.px * 0.034
      esc(g, true)
      g.globalAlpha = 0.45
      g.lineWidth = m.px * 0.014
      g.translate(3, -3)
      esc(g, true)
      g.translate(-3, 3)
      g.globalAlpha = 1
      // as falhas do giz
      g.globalCompositeOperation = 'destination-out'
      trama(g, 'toner', -40, -m.px * 1.5, m.w + 80, m.px * 2.3, PT, 0.85)
      trama(g, 'toner', -90, -m.px * 1.5 - 60, m.w + 180, m.px * 2.3 + 60, PT, 0.6)
    })
    return cartao(X, { ...p, fim: 1.35 }, { d: 0, porte: 'medio', pad: [26 * X.e, 50 * X.e] })
  },
  // letra de pincel em cima de uma pincelada
  pincel(X, s) {
    const { fundo, tinta, destaque2 } = X.k.cores
    const cor = brilho(tinta) > brilho(fundo) ? tinta : BR
    let traco: Copia | null = null
    let medida = ''
    return emVolume(X, s, {
      vem: 'passa', px: 200, larg: larguraLet(X) - 70, fora: 70, L: 0.62, d: 0.28, alto: 2.05,
      som: [[0, 'entra'], [0.3, 'marca'], [0.55, 'marca', 1.1]],
      baixo(c, t, _k, m) {
        const [W, H] = [m.w + m.px * 0.7, m.cap * 1.72]
        const k = W + '|' + H
        if (!traco || medida !== k) {
          medida = k
          traco = guardado(W, H, 60, (g) => {
            pinceladas(g, W, H, X.n + 2, fundo, H)
            respingos(g, W * 0.98, H * 0.1, H * 0.42, 18, X.n, fundo)
            respingos(g, W * 0.02, H * 0.9, H * 0.34, 14, X.n + 5, fundo)
          })
        }
        const u = vai(pr(t, 0, 0.42))
        c.translate(-m.px * 0.35, (m.cap - H) / 2)
        c.rotate(-0.022)
        c.beginPath()
        c.rect(-80, -80, (W + 160) * u, H + 160)
        c.clip()
        traco(c)
      },
    }, (g, esc, m) => {
      g.fillStyle = destaque2
      g.translate(m.px * 0.026, m.px * 0.03)
      esc(g)
      g.translate(-m.px * 0.026, -m.px * 0.03)
      g.fillStyle = cor
      esc(g)
      // os fios secos dentro das letras
      dentroDe(g, esc, (z) => {
        z.lineCap = 'round'
        for (let i = 0; i < 46; i++) {
          z.strokeStyle = alfa(fundo, 0.16 + acaso(X.n + i) * 0.3)
          z.lineWidth = 0.8 + acaso(i * 3.1) * 2.2
          const y = -m.px + acaso(X.n + i * 5.7) * m.px * 1.4
          const x = acaso(i * 7.3 + X.n) * m.w
          z.beginPath()
          z.moveTo(x, y)
          z.lineTo(x + m.w * (0.05 + acaso(i * 9.9) * 0.2), y + treme(i) * 6)
          z.stroke()
        }
      })
    })
  },
  // letras cheias de aguada, com a beira mais escura
  aquarela(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    let nuvem: Copia | null = null
    let medida = ''
    return emVolume(X, s, {
      vem: 'sobe', px: 214, fora: 60, L: 0.7, passo: 0.05, d: 0.18, alto: 1.9, som: [[0, 'entra', 0.8], [0.3, 'certo', 0.9]],
      baixo(c, t, _k, m) {
        const [W, H] = [m.w + m.px * 0.8, m.cap * 2]
        const k = W + '|' + H
        if (!nuvem || medida !== k) {
          medida = k
          nuvem = guardado(W, H, 70, (g) => {
            g.fillStyle = alfa(fundo, 0.93)
            const b = ondulada(W, H, X.n, 13, 120)
            soSombra(g, (z) => z.fill(b), 'rgba(50,40,80,.3)', 22, 0, 9)
            g.fill(b)
            g.save()
            g.clip(b)
            aguada(g, W, H, X.n, destaque2, extra, 0.6)
            mancha(g, 0, 0, H * 0.7, destaque, 0.45)
            mancha(g, W, H, H * 0.7, destaque2, 0.45)
            g.save()
            g.translate(W / 2, H / 2)
            g.scale(1, H / W)
            mancha(g, 0, 0, W * 0.6, fundo, 0.95)
            g.restore()
            texturizar(g, 'papel', -20, -20, W + 40, H + 40, 1.2)
            g.restore()
            respingos(g, W - 10, 10, H * 0.42, 14, X.n, alfa(destaque, 0.55))
            respingos(g, 14, H - 8, H * 0.4, 14, X.n + 3, alfa(destaque2, 0.55))
          })
        }
        const u = chega(pr(t, 0, 0.6))
        c.translate(-m.px * 0.4, (m.cap - H) / 2)
        c.globalAlpha *= cl(u * 2)
        c.beginPath()
        for (let i = 0; i < 5; i++) {
          const r = Math.hypot(W * 0.3, H) * cl(u * 1.5 - acaso(X.n + i) * 0.5)
          c.moveTo(W * (0.1 + 0.2 * i) + r, H / 2)
          c.arc(W * (0.1 + 0.2 * i), H * (0.3 + 0.4 * acaso(i)), r, 0, 7)
        }
        c.clip()
        nuvem(c)
      },
    }, (g, esc, m) => {
      const forte = (c: string) => mistura(c, tinta, 0.4)
      dentroDe(g, esc, (z) => {
        z.fillStyle = degrade(z, 0, 0, m.w, 0, [forte(destaque), forte(destaque2), forte(destaque)])
        z.fillRect(-m.px, -m.px * 1.5, m.w + m.px * 2, m.px * 2.4)
        // a água que se juntou
        for (let i = 0; i < 16; i++) mancha(z, acaso(X.n + i * 3.1) * m.w, -acaso(X.n + i * 7.7) * m.cap, m.cap * (0.25 + acaso(i) * 0.5), i % 3 ? BR : tinta, i % 3 ? 0.3 : 0.24)
      })
      esculpe(g, esc, alfa(tinta, 0.6), m.px * 0.022)
      esculpe(g, esc, alfa(tinta, 0.5), m.px * 0.01, 0, -1.5)
    })
  },
  // letra gorda de muro, com névoa e tinta escorrendo
  spray(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const pe = mistura(destaque, extra, 0.75)
    const p = emVolume(X, s, {
      vem: 'pula', px: 200, fora: 70, passo: 0.05, alto: 1.9,
      baixo(c, t, _k, m) {
        // a tinta escorre depois que as letras chegam
        m.ls.forEach((l, i) => {
          if (acaso(X.n + i * 3.7) < 0.42) return
          const u = chega(pr(t, 0.45 + i * 0.05, 1.1))
          const L = m.px * (0.16 + acaso(X.n + i * 5.1) * 0.34) * u
          const x = l.x + l.w * (0.3 + acaso(X.n + i) * 0.4)
          escorre(c, x, m.cap + m.px * 0.05, L + 4, m.px * 0.075, fundo)
          escorre(c, x, m.cap, L, m.px * 0.034, pe)
        })
      },
      cima(c, t, _k, m) {
        const q = mola(pr(t, 0.7, 0.4), 2)
        if (q > 0) faisca(c, m.w * 0.965, m.cap * 0.04, m.px * 0.14 * q, tinta, 0.2)
      },
      som: [[0.02, 'entra'], [0.3, 'entra', 1.2]],
    }, (g, esc, m) => {
      const gordo = (lw: number) => (z: C) => {
        z.lineWidth = m.px * lw
        esc(z, true)
      }
      soSombra(g, gordo(0.24), alfa(destaque2, 0.95), 34)
      soSombra(g, gordo(0.2), alfa(destaque2, 0.7), 16)
      g.save()
      g.translate(-14, -m.cap - 14)
      nevoa(g, m.w + 28, m.cap + 28, destaque2, X.n, 30)
      g.restore()
      g.strokeStyle = fundo
      gordo(0.25)(g)
      const f = (z: C) => {
        gordo(0.085)(z)
        esc(z)
      }
      dentroDe(g, f, (z) => {
        z.fillStyle = degrade(z, 0, -m.cap * 1.05, 0, m.px * 0.05, [mistura(destaque, BR, 0.45), destaque, pe])
        z.fillRect(-m.px, -m.px * 1.5, m.w + m.px * 2, m.px * 2.4)
        z.globalAlpha = 0.5
        reticula(z, -m.px * 0.2, -m.cap * 0.45, m.w + m.px * 0.4, m.cap * 0.6, m.px * 0.05, alfa(BR, 0.7), (_, fy) => 0.02 + fy * 0.35, 0.6)
      })
      esculpe(g, f, alfa(BR, 0.95), m.px * 0.012, m.px * 0.012, m.px * 0.026)
      esculpe(g, f, alfa(PT, 0.32), m.px * 0.03, -m.px * 0.01, -m.px * 0.03)
    })
    return { ...p, fim: 1.55 + letrasDe(s).length * 0.05 }
  },
  // a explosão do gibi
  gibi(X, s) {
    const { destaque, destaque2, extra, fundo } = X.k.cores
    const p = emVolume(X, s, { vem: 'junto', px: 214, larg: larguraLet(X) - 150, fora: 40, L: 0.46, d: 0.08 }, (g, esc, m) => {
      const q = m.px
      g.lineJoin = 'round'
      g.strokeStyle = g.fillStyle = PT
      g.lineWidth = q * 0.17
      for (let i = 9; i >= 0; i--) {
        g.save()
        g.translate(i * q * 0.009, i * q * 0.011)
        esc(g, true)
        g.restore()
      }
      g.strokeStyle = fundo
      g.lineWidth = q * 0.075
      esc(g, true)
      dentroDe(g, esc, (z) => {
        z.fillStyle = destaque
        z.fillRect(-q, -q * 1.5, m.w + q * 2, q * 2.4)
        reticula(z, -q * 0.2, -m.cap * 1.1, m.w + q * 0.4, m.cap * 1.2, q * 0.062, mistura(destaque, PT, 0.34), (_, fy) => Math.max(0, fy - 0.36) * 1.3, 0.78)
      })
      g.strokeStyle = PT
      g.lineWidth = q * 0.018
      esc(g, true)
    })
    const [W, H] = [p.w + 150, p.h + 150 * X.e]
    const boom = guardado(W, H, 60, (g) => {
      for (const [k, cor, n, d] of [[1.12, extra, 3, 0], [1, PT, 9, 12], [1, destaque2, 9, 0]] as const) {
        const e = explosao(W * k, H * k, X.n + n, 17, 0.77)
        g.save()
        g.translate((W * (1 - k)) / 2 + d, (H * (1 - k)) / 2 + d)
        g.fillStyle = cor
        g.fill(e)
        if (!d) {
          g.strokeStyle = PT
          g.lineWidth = 8
          g.lineJoin = 'round'
          g.stroke(e)
        }
        if (k === 1 && !d) {
          g.clip(e)
          reticula(g, 0, 0, W, H, 16, BR, (fx, fy) => Math.max(0, 0.62 - Math.hypot(fx - 0.5, (fy - 0.5) * 0.9) * 1.5), 0.78)
        }
        g.restore()
      }
    })
    return peca(W, H, 0.7, (c, x, y, t) => {
      const u = mola(pr(t, 0, 0.4), 2.6)
      if (u <= 0) return
      c.save()
      c.translate(x + W / 2, y + H / 2)
      c.rotate(-0.055)
      c.save()
      c.scale(Math.max(0.01, u), Math.max(0.01, u))
      c.translate(-W / 2, -H / 2)
      boom(c)
      c.restore()
      p.des(c, -p.w / 2, -p.h / 2, t)
      c.restore()
    }, [[0, 'entra', 1.3], [0.1, 'bate']])
  },
  // onomatopeia de mangá, com as linhas de ação
  manga(X, s) {
    const { fundo, tinta, destaque } = X.k.cores
    const p = emVolume(X, s, {
      vem: 'bate', px: 236, fora: 60, passo: 0.05, L: 0.2, d: 0.08, alto: 1.8,
      baixo(c, t, _k, m) {
        const q = Math.floor(t * 12)
        const a = chega(pr(t, 0, 0.2))
        c.globalAlpha *= a
        c.translate(m.w / 2, m.cap / 2)
        const R = Math.hypot(m.w * 0.62, m.cap * 1.5)
        const perto = (z: number) => 1 / Math.hypot(Math.cos(z) / (m.w * 0.5), Math.sin(z) / (m.cap * 0.84)) / R
        c.scale(1, 0.62)
        acaoDe(c, 0, 0, R, 74, X.n + (q % 3) * 5, fundo, perto, 2.6)
        acaoDe(c, 0, 0, R, 74, X.n + (q % 3) * 5, tinta, perto, 1.5)
      },
      som: [[0.08, 'bate', 0.9], [0.3, 'bate', 1.1]],
    }, (g, esc, m) => {
      const q = m.px
      g.lineJoin = 'miter'
      g.miterLimit = 3
      g.transform(1, 0, -0.12, 1, 0, 0)
      g.strokeStyle = tinta
      g.lineWidth = q * 0.25
      esc(g, true)
      g.strokeStyle = fundo
      g.lineWidth = q * 0.18
      esc(g, true)
      g.save()
      g.translate(q * 0.03, q * 0.035)
      g.fillStyle = destaque
      esc(g)
      g.restore()
      g.fillStyle = tinta
      esc(g)
      dentroDe(g, esc, (z) => reticula(z, -q * 0.2, -m.cap, m.w + q * 0.4, m.cap * 1.05, q * 0.04, alfa(fundo, 0.9), (_, fy) => Math.max(0, 0.3 - fy) * 1.1, 0.78))
    })
    return p
  },
  // a impressora cospe a palavra
  cupom(X, s) {
    const { fundo, tinta, destaque2 } = X.k.cores
    const e = X.e
    const { B, ls, w } = soletra(X, s, 150 * e, larguraLet(X) - 150, { esp: 0.02 })
    const pal = ls.map((l) => l.s).join('')
    const W = w + 96 * e
    const H = B.cap * 1.5 + 150 * e
    const topo = 30 * e
    const p = guardado(W, H, 40, (g) => {
      const q = dentes(W, H, 18, { v: true })
      soSombra(g, (z) => z.fill(q), 'rgba(10,10,20,.5)', 22, 0, 10)
      g.fillStyle = fundo
      g.fill(q)
      g.save()
      g.clip(q)
      g.fillStyle = degrade(g, 0, 0, 0, H, [alfa(PT, 0.1), alfa(PT, 0), alfa(PT, 0.04), alfa(BR, 0.1), alfa(PT, 0.05)])
      g.fillRect(0, 0, W, H)
      const f = 28 * e
      letreiro(g, X, '* * * * * * * * * *', W / 2, 32 * e, 20 * e, tinta, { al: 'centro' })
      g.fillStyle = tinta
      comLetra(g, B.font, B.esp)
      g.fillText(pal, (W - w) / 2, 58 * e + B.cap * 1.2 - B.sobe)
      // a linha que a impressora falhou
      caixa(g, 0, 58 * e + B.cap * 0.62, W, 2.4, 0, alfa(fundo, 0.85))
      caixa(g, 0, 58 * e + B.cap * 0.95, W, 1.4, 0, alfa(fundo, 0.6))
      g.strokeStyle = tinta
      g.lineWidth = 2.6
      g.setLineDash([10, 8])
      g.beginPath()
      g.moveTo(f, H - 74 * e)
      g.lineTo(W - f, H - 74 * e)
      g.stroke()
      codigoBarras(g, f * 1.4, H - 60 * e, W - f * 2.8, 34 * e, X.n, tinta)
      g.restore()
    })
    return peca(W, H + topo * 0.6, 1.15, (c, x, y, t) => {
      const u = Math.floor(vai(pr(t, 0.12, 0.9)) * 13) / 13
      const b = freia(pr(t, 0, 0.25))
      c.save()
      c.save()
      c.beginPath()
      c.rect(x - 60, y + topo * 0.5, W + 120, H + 120)
      c.clip()
      c.translate(x, y + topo * 0.6 - H * (1 - u))
      p(c)
      c.restore()
      // a boca da impressora
      c.translate(x + W / 2, y + topo * 0.5)
      c.scale(b, 1)
      sombra(c, 'rgba(0,0,0,.45)', 14, 0, 6)
      caixa(c, -W / 2 - 26 * e, -topo / 2, W + 52 * e, topo, topo * 0.3, mistura(destaque2, PT, 0.2))
      semSombra(c)
      caixa(c, -W / 2 - 6 * e, -4 * e, W + 12 * e, 8 * e, 4, '#141414')
      disco(c, W / 2 + 14 * e, 0, 4 * e, Math.floor(t * 8) % 2 && t < 1.05 ? '#7dff9b' : '#2bb35a')
      c.restore()
    }, [[0, 'item'], ...Array.from({ length: 8 }, (_, i): Som => [0.14 + i * 0.1, 'digita', 0.8 + (i % 2) * 0.1])])
  },
  // uma tira de ingressos, um para cada letra
  ingresso(X, s) {
    const { fundo, tinta, destaque } = X.k.cores
    const p = pecasGuardadas(X, s, { px: 138, pad: 0.2, vao: 0.012, igual: true, min: 0.6, alto: 2.05, passo: 0.06, L: 0.5 }, (g, w, h, i, letra) => {
      const cor = i % 2 ? destaque : fundo
      const sobre = i % 2 ? mistura(fundo, BR, 0.25) : tinta
      const q = bilhete(w, h, h * 0.1)
      soSombra(g, (z) => z.fill(q), 'rgba(30,10,0,.55)', 13, 0, 7)
      g.fillStyle = cor
      g.fill(q)
      g.save()
      g.clip(q)
      texturizar(g, 'papel', 0, 0, w, h, 1.1)
      g.restore()
      g.strokeStyle = alfa(sobre, 0.8)
      for (const [f, lw] of [[7, 2.4], [12, 1.1]]) {
        g.save()
        g.translate(f, f)
        g.lineWidth = lw
        g.stroke(bilhete(w - f * 2, h - f * 2, h * 0.09))
        g.restore()
      }
      g.fillStyle = sobre
      for (const y of [h * 0.15, h * 0.85]) {
        pontas(g, w / 2, y, h * 0.042)
        g.fill()
      }
      letra()
    }, (c, u, i, m) => {
      // cada um se desdobra do anterior
      c.globalAlpha *= cl(u * 6)
      c.translate(-m.lw / 2, 0)
      c.scale(Math.max(0.02, Math.abs(Math.cos((1 - chega(u)) * Math.PI * 0.5 * 3))), 1)
      c.rotate((1 - chega(u)) * 0.12 * (i % 2 ? 1 : -1))
      c.translate(m.lw / 2, 0)
    })
    return p
  },
  // ponto cheio em cima de um remendo
  bordado(X, s) {
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const cs = [tinta, destaque, extra, destaque2]
    return emVolume(X, s, { vem: 'bate', px: 200, larg: larguraLet(X) - 40, fora: 60, passo: 0.05, L: 0.26, alto: 1.75 }, (g, esc, m) => {
      const q = m.px
      const gordo = (lw: number) => (z: C) => {
        z.lineWidth = q * lw
        esc(z, true)
      }
      soSombra(g, gordo(0.46), 'rgba(6,12,30,.6)', 20, 0, 10)
      // a beira de fios e o tecido do remendo
      g.strokeStyle = mistura(destaque, PT, 0.42)
      gordo(0.46)(g)
      g.save()
      g.setLineDash([3.8, 1.6])
      g.strokeStyle = destaque
      gordo(0.455)(g)
      g.restore()
      g.strokeStyle = fundo
      gordo(0.35)(g)
      dentroDe(g, gordo(0.35), (z) => trama(z, 'tecido', -q, -q * 1.5, m.w + q * 2, q * 2.4, BR, 0.22))
      soSombra(g, esc, 'rgba(0,6,24,.7)', 6, 1, 5)
      // cada letra com a sua linha
      dentroDe(g, esc, (z) => {
        m.ls.forEach((l, i) => {
          const a = i ? (l.x + m.ls[i - 1].x + m.ls[i - 1].w) / 2 : -q
          const b = i < m.ls.length - 1 ? (l.x + l.w + m.ls[i + 1].x) / 2 : m.w + q
          const cor = cs[i % 4]
          z.fillStyle = cor
          z.fillRect(a, -q * 1.4, b - a, q * 2)
          listradas(z, a, -q * 1.4, b - a, q * 2, 6.4, alfa(PT, 0.26), 0.36, 0.42)
          listradas(z, a, -q * 1.4, b - a, q * 2, 6.4, alfa(BR, 0.3), 0.2, 0.42)
        })
      })
      esculpe(g, esc, alfa(BR, 0.5), 3, 1, 2.5)
      esculpe(g, esc, alfa(PT, 0.45), 4, -1, -3)
    })
  },
}
