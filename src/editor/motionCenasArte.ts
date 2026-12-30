// As molduras e os enfeites das cenas (motionCenasTipos.ts): tudo nas cores e no jeito do template, e função só do tempo.
import { alfa, contraste, mistura, sobreCor, vazada } from '../core/kits'
import { acaso, caixa, chega, cl, degrade, disco, freia, linhaAte, mola, pr, rasgado, texturizar, trama, treme, vai, volta, type C, type Cor } from './motionBase'
import { contornoJanela, type Cena, type Janela } from './motionCenas'
import { compor, semSombra, sombra, type Ctx } from './motionEscrita'
import { faisca } from './motionEstilo'
import { estiloDe } from './motionEstilos'
import { noFundo, pintaForma } from './motionFormas'
import { FUNDOS } from './motionLetras'
import type { Caixa } from './motionLugar'
import { contornoMao, fita } from './motionPlacas'

const VOLTA = Math.PI * 2

// ---------- o fundo ----------
/** O fundo de tela cheia do template, já montado: a imagem encolhe e ele está lá. */
export function fundoDoKit(X: Ctx, W = X.Q.w, H = X.Q.h): (c: C, t: number) => void {
  const Y: Ctx = X.nu ? { ...X, nu: false } : X
  const f = (estiloDe(Y.k.placa)?.fundo ?? FUNDOS[Y.p])(Y, W, H)
  const enfeite = noFundo(Y, W, H, 0.2)
  return (c, t) => {
    c.save()
    f(c, t + 2)
    c.restore()
    enfeite?.(c, t + 2)
  }
}
/** Neste template o fundo não deixa ler: os textos vão numa placa dele. */
export const pedePlaca = (X: Ctx) => !X.nu && (estiloDe(X.k.placa)?.naPlaca ?? ['papel', 'janela', 'contorno'].includes(X.p))
let amostra: HTMLCanvasElement | null = null
/**
 * Das cores, a primeira que se lê direto no fundo do template naquele pedaço da tela, de ponta a ponta. Se nenhuma se lê bem, a que mais se
 * lê, com bem = false. veu = quanto um clarão da cor do fundo cobre os enfeites ali (0 a 1).
 */
export function corQueLe(X: Ctx, b: Caixa, cores: string[], veu = 0): { cor: string; bem: boolean } {
  const k = 0.05
  amostra ??= document.createElement('canvas')
  const [w, h] = [(amostra.width = Math.round(X.Q.w * k)), (amostra.height = Math.round(X.Q.h * k))]
  const c = amostra.getContext('2d', { willReadFrequently: true })
  if (!c) return { cor: cores[0], bem: true }
  c.setTransform(k, 0, 0, k, 0, 0)
  fundoDoKit(X)(c, 1)
  const [x, y] = [Math.max(0, Math.floor(b.x0 * k)), Math.max(0, Math.floor(b.y0 * k))]
  const L = Math.max(1, Math.min(w - x, Math.ceil((b.x1 - b.x0) * k)))
  const d = c.getImageData(x, y, L, Math.max(1, Math.min(h - y, Math.ceil((b.y1 - b.y0) * k)))).data
  // (em pedaços, da esquerda para a direita: uma letra que some num enfeite já estraga a palavra)
  const chao: string[][] = Array.from({ length: Math.min(12, L) }, () => [])
  for (let i = 0; i < d.length; i += 8) {
    const cor = '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('')
    chao[Math.floor((((i / 4) % L) / L) * chao.length)].push(veu ? mistura(cor, X.k.cores.fundo, veu) : cor)
  }
  const nota = (cor: string) => {
    const cs = chao.map((zs) => zs.map((z) => contraste(cor, z)).sort((p, q) => p - q))
    const todos = cs.flat().sort((p, q) => p - q)
    return Math.min(todos[Math.floor(todos.length * 0.12)] ?? 1, ...cs.filter((z) => z.length).map((z) => z[Math.floor(z.length * 0.4)] * 1.15))
  }
  const notas = cores.map(nota)
  const i = notas.findIndex((n) => n >= 2.3)
  return { cor: cores[i >= 0 ? i : notas.indexOf(Math.max(...notas))], bem: i >= 0 }
}

// ---------- a moldura ----------
/** Os cantos da janela, no jeito das placas do template. */
export const cantoDe = (X: Ctx) => (X.p === 'papel' ? 5 : X.p === 'janela' ? 0 : Math.min(76, X.k.raio * 1.9))
/** Pinta só dentro da janela. */
const dentro = (c: C, j: Janela, f: () => void) => {
  c.save()
  contornoJanela(c, j)
  c.clip()
  f()
  c.restore()
}
const macia = (c: C, j: Janela, a: number, forca = 0.42, mais = 0) => {
  c.save()
  c.globalAlpha *= a
  sombra(c, 'rgba(6,4,18,' + forca + ')', 70, 0, 30)
  contornoJanela(c, j, mais)
  c.fillStyle = '#0a0814'
  c.fill()
  c.restore()
}
/** Quanto uma moldura larga come do espaço entre a imagem e o texto (px): ao lado dela ou embaixo. */
export const largaMoldura = (X: Ctx, embaixo = false) => (X.p === 'listras' ? 30 : X.p === 'faixa' && !embaixo ? 64 : 0)
/** A imagem emoldurada como as placas do template. */
export function moldura(X: Ctx): NonNullable<Cena['borda']> {
  const { k } = X
  const cs = k.cores
  const traco = (c: C, j: Janela, mais: number, cor: Cor, lw: number, a: number) => {
    c.save()
    c.globalAlpha *= a
    contornoJanela(c, j, mais)
    c.strokeStyle = cor
    c.lineWidth = lw
    c.lineJoin = j.r ? 'round' : 'miter'
    c.stroke()
    c.restore()
  }
  if (vazada(k.placa) || k.acabamento === 'neon')
    return (c, t, j, a, parte) => {
      if (parte === 'atras') return macia(c, j, a, 0.6)
      // o tubo aceso: treme quando liga
      const luz = t < 0.9 ? (acaso(Math.floor(t * 24)) > 0.35 ? 1 : 0.35) : 0.92 + 0.08 * Math.sin(t * 9)
      c.save()
      sombra(c, X.c.realce, 34)
      traco(c, j, 9, X.c.realce, 6, a * luz)
      traco(c, j, 9, mistura(X.c.realce, '#ffffff', 0.75), 2.4, a * luz)
      c.restore()
      traco(c, j, 24, alfa(X.c.realce2, 0.5), 2.4, a)
    }
  switch (X.p) {
    case 'contorno': {
      const lw = Math.max(7, k.traco || 0)
      return (c, _t, j, a, parte) => {
        if (parte === 'atras') {
          c.save()
          c.translate(18 * a, 18 * a)
          contornoJanela(c, j, lw)
          c.fillStyle = cs.tinta
          c.fill()
          c.restore()
        } else traco(c, j, lw / 2 - 1, cs.tinta, lw, a)
      }
    }
    case 'papel':
      return (c, t, j, a, parte) => {
        if (parte === 'atras') {
          // a foto revelada: a borda branca é o papel dela
          c.save()
          c.globalAlpha *= cl(a * 3)
          sombra(c, 'rgba(0,0,0,.45)', 34, 0, 14)
          caixa(c, j.x - 22 * a, j.y - 22 * a, j.w + 44 * a, j.h + 66 * a, 4, '#fbf8f0')
          semSombra(c)
          c.beginPath()
          c.rect(j.x - 22 * a, j.y - 22 * a, j.w + 44 * a, j.h + 66 * a)
          c.clip()
          texturizar(c, 'papel', j.x - 22, j.y - 22, j.w + 44, j.h + 66, 0.7)
          c.restore()
          return
        }
        ;[[j.x + 26, j.y - 4, -0.62], [j.x + j.w - 26, j.y - 4, 0.56]].forEach(([x, y, g], i) => {
          if (t < 0.5 + i * 0.09) return
          c.save()
          c.globalAlpha *= a
          c.translate(x, y)
          c.rotate(g)
          fita(c, -84, -21, 168, 42, X.n + i * 5, mistura('#efe3bd', cs.destaque, 0.24))
          c.restore()
        })
      }
    case 'janela': {
      const alto = 52 * X.e
      return (c, _t, j, a, parte) => {
        if (parte === 'frente') return
        const h = alto * a
        c.save()
        c.translate(14 * a, 14 * a)
        caixa(c, j.x - 6, j.y - h, j.w + 12, j.h + h + 6, 0, alfa(cs.tinta, 0.9 * a))
        c.restore()
        caixa(c, j.x - 6, j.y - h, j.w + 12, j.h + h + 6, 0, cs.tinta)
        caixa(c, j.x - 1, j.y - h + 5, j.w + 2, h - 10, 0, cs.fundo)
        for (let i = 0; i < 3; i++) {
          const L = h * 0.42
          caixa(c, j.x + j.w - (i + 1) * L * 1.5 - 6, j.y - h / 2 - L / 2, L, L, 0, cs.tinta)
          caixa(c, j.x + j.w - (i + 1) * L * 1.5 - 3, j.y - h / 2 - L / 2 + 3, L - 6, L - 6, 0, [cs.destaque, cs.destaque2, cs.extra][i])
        }
        for (let i = 0; i < 3; i++) caixa(c, j.x + 16, j.y - h * 0.72 + i * h * 0.19, j.w * 0.62, 3, 0, alfa(cs.tinta, 0.35))
      }
    }
    case 'linhas':
      return (c, t, j, a, parte) => {
        if (parte === 'atras') return macia(c, j, a, 0.24)
        traco(c, j, 16, alfa(cs.tinta, 0.75), 2, a)
        const L = 96 * freia(pr(t, 0.5, 0.6)) * a
        caixa(c, j.x - 20, j.y - 20, L, 8, 0, cs.destaque)
        caixa(c, j.x - 20, j.y - 20, 8, L, 0, cs.destaque)
        caixa(c, j.x + j.w + 20 - L, j.y + j.h + 12, L, 8, 0, cs.destaque)
        caixa(c, j.x + j.w + 12, j.y + j.h + 20 - L, 8, L, 0, cs.destaque)
      }
    case 'faixa':
      return (c, t, j, a, parte) => {
        if (parte === 'atras') {
          macia(c, j, a, 0.4)
          // duas chapas inclinadas por trás, cada uma de um lado
          const [p, q] = [freia(pr(t, 0.28, 0.5)), freia(pr(t, 0.38, 0.5))]
          const chapa = (x: number, y: number, w: number, h: number, inc: number, cor: string) => {
            c.beginPath()
            c.moveTo(x + inc, y)
            c.lineTo(x + w + inc, y)
            c.lineTo(x + w - inc, y + h)
            c.lineTo(x - inc, y + h)
            c.closePath()
            c.fillStyle = cor
            c.fill()
          }
          chapa(j.x - 58 * p, j.y + j.h * 0.12, j.w * 0.5, j.h + 34 * p - j.h * 0.12, 30, cs.destaque)
          chapa(j.x + j.w * 0.55 + 46 * q, j.y - 34 * q, j.w * 0.45, j.h * 0.62, 24, cs.destaque2)
        } else traco(c, j, 0, alfa('#ffffff', 0.5), 2, a)
      }
    case 'tecnica':
      return (c, t, j, a, parte) => {
        if (parte === 'atras') return macia(c, j, a, 0.5)
        traco(c, j, 0, alfa(X.c.realce, 0.55), 2, a)
        const g = 22
        const L = 62 * vai(pr(t, 0.42, 0.5))
        c.save()
        c.globalAlpha *= a
        c.strokeStyle = X.c.realce
        c.lineWidth = 5
        c.beginPath()
        for (const [x, y, sx, sy] of [[j.x - g, j.y - g, 1, 1], [j.x + j.w + g, j.y - g, -1, 1], [j.x + j.w + g, j.y + j.h + g, -1, -1], [j.x - g, j.y + j.h + g, 1, -1]]) {
          c.moveTo(x + sx * L, y)
          c.lineTo(x, y)
          c.lineTo(x, y + sy * L)
        }
        c.stroke()
        // uma linha de leitura passa pela imagem
        const u = pr(t, 0.7, 1.1)
        if (u > 0 && u < 1)
          dentro(c, j, () => {
            const y = j.y + j.h * u
            c.fillStyle = degrade(c, 0, y - 90, 0, y, [alfa(X.c.realce, 0), alfa(X.c.realce, 0.3)])
            c.fillRect(j.x, y - 90, j.w, 90)
            caixa(c, j.x, y, j.w, 3, 0, X.c.realce)
          })
        c.restore()
      }
    case 'rabisco':
      return (c, t, j, a, parte) => {
        if (parte === 'atras') return macia(c, j, a, 0.2)
        contornoMao(c, X, j.x, j.y, j.w, j.h, vai(pr(t, 0.3, 0.7)) * a, X.n, t, cs.tinta, 9)
        contornoMao(c, X, j.x - 15, j.y - 13, j.w + 28, j.h + 29, vai(pr(t, 0.5, 0.8)) * a, X.n + 4, t, cs.destaque, 6)
      }
    case 'listras':
      return (c, t, j, a, parte) => {
        if (parte === 'frente') return
        ;[cs.extra, cs.destaque2, cs.destaque].forEach((cor, i) => {
          const u = mola(pr(t, 0.34 - i * 0.07, 0.5), 1.4) * a
          contornoJanela(c, j, (54 - i * 18) * u)
          c.fillStyle = cor
          c.fill()
        })
      }
    case 'vidro':
    case 'degrade':
      return (c, t, j, a, parte) => {
        if (parte === 'atras') {
          macia(c, j, a, 0.5)
          return
        }
        const g = t * 0.7
        const [x, y, R] = [j.x + j.w / 2, j.y + j.h / 2, Math.hypot(j.w, j.h) / 2]
        const cor = degrade(c, x + Math.cos(g) * R, y + Math.sin(g) * R, x - Math.cos(g) * R, y - Math.sin(g) * R, [cs.destaque, mistura(cs.destaque2, '#ffffff', 0.35), cs.destaque2])
        c.save()
        sombra(c, alfa(cs.destaque, 0.7), 46)
        traco(c, j, 7, cor, 10, a)
        c.restore()
        traco(c, j, 0, 'rgba(255,255,255,.55)', 2.4, a)
      }
    case 'nada':
      return (c, _t, j, a, parte) => {
        if (parte === 'atras') return macia(c, j, a, 0.55)
        traco(c, j, 0, alfa(cs.tinta, 0.3), 2, a)
        traco(c, j, 18, alfa(cs.destaque, 0.85), 1.8, a)
      }
  }
  // o cartão liso: uma borda clara em volta e a sombra macia
  return (c, _t, j, a, parte) => {
    if (parte === 'frente') return
    macia(c, j, a, 0.34, 12 * a)
    contornoJanela(c, j, 12 * a)
    c.fillStyle = X.c.escuro ? mistura(cs.fundo, '#ffffff', 0.16) : '#ffffff'
    c.fill()
  }
}
/** Um reflexo que atravessa a imagem depois que ela para. */
export function reflexo(c: C, j: Janela, t: number, d: number) {
  const u = pr(t, d, 0.75)
  if (u <= 0 || u >= 1) return
  dentro(c, j, () => {
    const L = j.w * 0.34
    const x = j.x - L * 1.6 + (j.w + L * 3) * vai(u)
    c.translate(x, j.y)
    c.transform(1, 0, -0.35, 1, 0, 0)
    c.fillStyle = degrade(c, 0, 0, L, 0, ['rgba(255,255,255,0)', 'rgba(255,255,255,.3)', 'rgba(255,255,255,0)'])
    c.fillRect(0, -20, L, j.h + 40)
  })
}

// ---------- os enfeites ----------
/** Raios de sol girando devagar em volta de um ponto. */
export function raios(c: C, x: number, y: number, R: number, n: number, cor: Cor, giro: number) {
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const a = giro + (i / n) * VOLTA
    c.moveTo(x, y)
    c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R)
    c.lineTo(x + Math.cos(a + VOLTA / n / 2) * R, y + Math.sin(a + VOLTA / n / 2) * R)
    c.closePath()
  }
  c.fillStyle = cor
  c.fill()
}
/** As linhas de velocidade dos quadrinhos: vêm da borda até uma elipse livre em volta do ponto, e trocam 12 vezes por segundo. */
export function velozes(c: C, W: number, H: number, x: number, y: number, livre: [number, number], t: number, cor: Cor, n = 50, s = 0) {
  const q = Math.floor(t * 12)
  const R = Math.hypot(W, H) * 1.1
  c.beginPath()
  for (let i = 0; i < n; i++) {
    const a = ((i + acaso(q * 1.7 + i * 3.3 + s) * 0.9) / n) * VOLTA
    const k = 1 + acaso(q * 0.9 + i * 5.1 + s) * 0.9
    const g = 0.004 + acaso(q * 2.3 + i * 1.9 + s) ** 2 * 0.032
    c.moveTo(x + Math.cos(a) * livre[0] * k, y + Math.sin(a) * livre[1] * k)
    c.lineTo(x + Math.cos(a - g) * R, y + Math.sin(a - g) * R)
    c.lineTo(x + Math.cos(a + g) * R, y + Math.sin(a + g) * R)
    c.closePath()
  }
  c.fillStyle = cor
  c.fill()
}
/** Um estouro de papeizinhos a partir de um ponto. t conta desde o estouro. */
export function estouro(c: C, x: number, y: number, t: number, cores: string[], n: number, s: number, forca = 1) {
  if (t <= 0 || t > 2.6) return
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + treme(s + i * 3.7) * 1.9
    const v = (520 + acaso(s + i * 7.3) * 980) * forca
    const freio = 1 - Math.exp(-t * 2.4)
    const px = x + (Math.cos(a) * v * freio) / 2.4 + Math.sin(t * 4 + i) * 12 * t
    const py = y + (Math.sin(a) * v * freio) / 2.4 + 330 * t * t * (0.6 + acaso(i * 1.3) * 0.7)
    const L = 11 + acaso(s + i * 2.9) * 15
    c.save()
    c.globalAlpha *= 1 - pr(t, 1.7, 0.9)
    c.translate(px, py)
    c.rotate(treme(i * 9.1) * 3 + t * treme(i * 5.3) * 9)
    c.scale(1, Math.cos(t * (5 + acaso(i) * 7) + i))
    if (i % 3) caixa(c, -L / 2, -L * 0.3, L, L * 0.6, 0, cores[i % cores.length])
    else disco(c, 0, 0, L * 0.36, cores[i % cores.length])
    c.restore()
  }
}
/** Pontos de luz que sobem devagar. */
export function poeira(c: C, W: number, H: number, t: number, cor: string, n: number, s: number, raio = 5) {
  for (let i = 0; i < n; i++) {
    const v = 16 + acaso(s + i * 3.1) * 52
    const y = H + 40 - ((acaso(s + i * 7.9) * (H + 80) + t * v) % (H + 80))
    const x = acaso(s + i * 5.3) * W + Math.sin(t * 0.7 + i * 2.1) * 26
    const pisca = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.8 + acaso(i * 2.7)) + i))
    disco(c, x, y, raio * (0.35 + acaso(s + i * 1.7) * 1.1), alfa(cor, 0.55 * pisca))
  }
}
/** O chuvisco de uma TV sem sinal. */
let neve: HTMLCanvasElement | null = null
export function chuvisco(c: C, j: Janela, t: number, a: number) {
  if (a <= 0) return
  if (!neve) {
    neve = document.createElement('canvas')
    neve.width = neve.height = 256
    const g = neve.getContext('2d')!
    const d = g.createImageData(256, 256)
    for (let i = 0; i < 256 * 256; i++) {
      const v = 30 + acaso(i * 0.7919 + 3) ** 1.4 * 225
      d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v
      d.data[i * 4 + 3] = 255
    }
    g.putImageData(d, 0, 0)
  }
  const q = Math.floor(t * 24)
  const [w, h] = [Math.min(256, j.w / 4.6), Math.min(256, j.h / 4.6)]
  dentro(c, j, () => {
    c.globalAlpha *= a
    c.imageSmoothingEnabled = false
    c.drawImage(neve!, acaso(q * 3.1) * (256 - w), acaso(q * 7.7) * (256 - h), w, h, j.x, j.y, j.w, j.h)
    const y = j.y + ((t * 260) % (j.h * 1.4)) - j.h * 0.2
    c.fillStyle = 'rgba(255,255,255,.28)'
    c.fillRect(j.x, y, j.w, j.h * 0.12)
  })
}
/** A imagem de um tubo: linhas, cantos escuros e o reflexo do vidro. */
export function tubo(c: C, j: Janela, a: number) {
  dentro(c, j, () => {
    c.globalAlpha *= a
    trama(c, 'varredura', j.x, j.y, j.w, j.h, 'rgba(0,0,0,.6)', 0.42)
    const [x, y, R] = [j.x + j.w / 2, j.y + j.h / 2, Math.hypot(j.w, j.h) / 2]
    const g = c.createRadialGradient(x, y, R * 0.5, x, y, R)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,.62)')
    c.fillStyle = g
    c.fillRect(j.x, j.y, j.w, j.h)
    c.beginPath()
    c.ellipse(j.x + j.w * 0.3, j.y + j.h * 0.02, j.w * 0.5, j.h * 0.3, -0.12, 0, VOLTA)
    c.fillStyle = degrade(c, 0, j.y, 0, j.y + j.h * 0.32, ['rgba(255,255,255,.2)', 'rgba(255,255,255,0)'])
    c.fill()
  })
}
/** Uma fita que atravessa o quadro com o texto correndo. Devolve o desenho: u = quanto ela já entrou (0 a 1). */
export function fitaCorrendo(X: Ctx, s: string, o: { x: number; y: number; h: number; giro: number; vel: number; fundo: string; lado?: 1 | -1; borda?: string }): (c: C, t: number, u: number) => void {
  const B = compor(X, s, { papel: 'titulo', px: o.h * 0.66, larg: 1e5, linhas: 1, d: 0 })
  const palavras = B.ls[0]?.ps ?? []
  const cor = sobreCor(o.fundo)
  const passo = B.w + o.h * 1.05
  const L = Math.hypot(X.Q.w, X.Q.h) * 0.62
  const mao = X.p === 'papel' || X.p === 'rabisco'
  return (c, t, u) => {
    if (u <= 0) return
    c.save()
    c.translate(o.x, o.y)
    c.rotate(o.giro)
    c.beginPath()
    if ((o.lado ?? 1) > 0) c.rect(-L, -o.h * 1.2, L * 2 * u, o.h * 2.4)
    else c.rect(L - L * 2 * u, -o.h * 1.2, L * 2 * u, o.h * 2.4)
    c.clip()
    sombra(c, 'rgba(0,0,0,.36)', 30, 0, 12)
    c.fillStyle = o.fundo
    if (mao) {
      c.save()
      c.translate(-L, -o.h / 2)
      c.fill(rasgado(L * 2, o.h, X.n + o.y, 5, 0))
      c.restore()
    } else c.fillRect(-L, -o.h / 2, L * 2, o.h)
    semSombra(c)
    if (o.borda) {
      caixa(c, -L, -o.h / 2, L * 2, 7, 0, o.borda)
      caixa(c, -L, o.h / 2 - 7, L * 2, 7, 0, o.borda)
    }
    c.font = B.font
    c.letterSpacing = B.esp + 'px'
    c.textBaseline = 'alphabetic'
    c.textAlign = 'left'
    const anda = (((t * o.vel) % passo) + passo) % passo
    for (let x = -L - passo + anda; x < L; x += passo) {
      c.fillStyle = cor
      for (const p of palavras) c.fillText(p.s, x + p.x, B.cap / 2 - B.sobe)
      faisca(c, x + B.w + o.h * 0.52, 0, o.h * 0.25, cor, t * 0.9)
    }
    c.restore()
  }
}
/** Uma volta riscada à mão em volta de um ponto (o traço treme de leve). */
export function voltaMao(c: C, x: number, y: number, rx: number, ry: number, k: number, cor: Cor, lw: number, n: number, t: number, voltas = 1.14) {
  if (k <= 0) return
  c.save()
  c.strokeStyle = cor
  c.lineWidth = lw
  c.lineCap = c.lineJoin = 'round'
  linhaAte(c, volta(x, y, rx, ry, n + (Math.floor(t * 5) % 3) * 7, voltas), k)
  c.stroke()
  c.restore()
}
/** Uma seta curva feita à mão, de um ponto a outro. */
export function setaMao(c: C, [x0, y0]: [number, number], [x1, y1]: [number, number], curva: number, k: number, cor: Cor, lw: number, n: number, t: number) {
  if (k <= 0) return
  const m = n + (Math.floor(t * 5) % 3) * 7
  const [mx, my] = [(x0 + x1) / 2 - (y1 - y0) * curva, (y0 + y1) / 2 + (x1 - x0) * curva]
  const ps = Array.from({ length: 17 }, (_, i): [number, number] => {
    const u = i / 16
    return [(1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1 + treme(m + i) * 1.6, (1 - u) ** 2 * y0 + 2 * u * (1 - u) * my + u * u * y1 + treme(m + i + 40) * 1.6]
  })
  c.save()
  c.strokeStyle = cor
  c.lineWidth = lw
  c.lineCap = c.lineJoin = 'round'
  linhaAte(c, ps, cl(k * 1.25))
  c.stroke()
  const p = cl((k - 0.75) * 4)
  if (p > 0) {
    const g = Math.atan2(y1 - ps[13][1], x1 - ps[13][0])
    const L = lw * 4.6 * p
    c.beginPath()
    c.moveTo(x1 - Math.cos(g - 0.6) * L, y1 - Math.sin(g - 0.6) * L)
    c.lineTo(x1, y1)
    c.lineTo(x1 - Math.cos(g + 0.6) * L, y1 - Math.sin(g + 0.6) * L)
    c.stroke()
  }
  c.restore()
}
/** Faíscas de quatro pontas que piscam em volta de uma caixa. */
export function faiscas(c: C, ps: [number, number, number][], cor: Cor, t: number, d: number) {
  ps.forEach(([x, y, r], i) => {
    const u = mola(pr(t, d + i * 0.11, 0.4), 2.2)
    if (u > 0) faisca(c, x, y, r * u * (0.82 + 0.18 * Math.sin(t * 3.4 + i * 1.9)), cor, Math.sin(t * 0.8 + i) * 0.2)
  })
}
/** Formas soltas em volta da imagem, no jeito do marcador do template: [x, y, raio]. Elas flutuam e giram devagar. */
export function soltas(X: Ctx, ps: [number, number, number][], d: number): (c: C, t: number) => void {
  const cores = [X.c.realce, X.c.realce2, X.c.tinta]
  const m = X.k.marca
  const lw = { macio: 9, blocos: 13, fino: 3, rabisco: 7, listrado: 11, neon: 6, pontos: 9, hachura: 5, relevo: 10 }[X.k.grafico]
  // (o template criado com IA tem os elementos dele)
  const dele = X.k.formas
  const forma = (c: C, r: number, cor: string, i: number, t: number) => {
    if (dele?.length) return pintaForma(c, X, dele[i % dele.length], r * 2.2)
    c.fillStyle = c.strokeStyle = cor
    c.lineWidth = Math.min(lw, r * 0.4)
    c.lineCap = X.k.grafico === 'blocos' ? 'butt' : 'round'
    c.beginPath()
    if (m === 'rabisco') {
      linhaAte(c, volta(0, 0, r * 0.9, r * 0.9, X.n + i + (Math.floor(t * 5) % 3) * 7, 2.6), 1)
      c.stroke()
    } else if (m === 'estrela' || m === 'coracao') faisca(c, 0, 0, r * 1.25, cor)
    else if (m === 'seta') {
      for (let k = 0; k < 3; k++) {
        c.globalAlpha *= k ? 0.6 : 1
        c.beginPath()
        c.moveTo(-r + k * r * 0.72, -r * 0.7)
        c.lineTo(-r * 0.35 + k * r * 0.72, 0)
        c.lineTo(-r + k * r * 0.72, r * 0.7)
        c.stroke()
      }
    } else if (m === 'quadrado' || m === 'losango') {
      if (m === 'losango') c.rotate(Math.PI / 4)
      if (i % 2) c.strokeRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5)
      else c.fillRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5)
    } else if (m === 'pixel') {
      const q = r / 2.5
      ;['..#..', '..#..', '#####', '..#..', '..#..'].forEach((l, a) => [...l].forEach((z, b) => z === '#' && c.fillRect((b - 2.5) * q, (a - 2.5) * q, q + 0.5, q + 0.5)))
    } else if (m === 'cruz' || m === 'numero' || m === 'traco') {
      c.moveTo(-r, 0)
      c.lineTo(r, 0)
      if (m !== 'traco' || i % 2) {
        c.moveTo(0, -r)
        c.lineTo(0, r)
      }
      c.stroke()
    } else {
      // disco, bolha e anel
      c.arc(0, 0, r * 0.86, 0, VOLTA)
      if (m === 'anel' || i % 2) c.stroke()
      else c.fill()
    }
  }
  return (c, t) =>
    ps.forEach(([x, y, r], i) => {
      const u = mola(pr(t, d + i * 0.09, 0.5), 2.2)
      if (u <= 0) return
      c.save()
      c.translate(x + Math.sin(t * 0.9 + i * 2.3) * 7, y + Math.cos(t * 0.8 + i * 1.7) * 9)
      c.rotate(m === 'seta' || m === 'traco' ? 0 : Math.sin(t * 0.6 + i) * 0.24 + (1 - cl(u)) * 2)
      c.scale(u, u)
      forma(c, r, cores[i % cores.length], i, t)
      c.restore()
    })
}
/** O clarão de um impacto, na cor dada. */
export function clarao(c: C, W: number, H: number, t: number, d: number, cor = '#ffffff', a = 0.6, L = 0.2) {
  const u = pr(t, d, L)
  if (t >= d && u < 1) caixa(c, 0, 0, W, H, 0, alfa(cor, a * (1 - chega(u))))
}
/** Um escurecido só nas bordas do quadro. */
export function vinheta(c: C, W: number, H: number, x: number, y: number, a: number, cor = '#05030c') {
  const R = Math.hypot(W, H) * 0.62
  const g = c.createRadialGradient(x, y, R * 0.34, x, y, R)
  g.addColorStop(0, alfa(cor, 0))
  g.addColorStop(1, alfa(cor, a))
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
}
