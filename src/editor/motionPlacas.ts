// As placas: o fundo que cada kit põe atrás dos textos, do jeito que ela chega. As doze primeiras estão aqui; as outras são estilos
// (motionEstilo.ts), que se arrumam como uma destas.
import { alfa, caminho, mistura, type Arranjo } from '../core/kits'
import {
  acaso, balanca, caixa, chega, cl, degrade, freia, inclinada, linhaAte, malha, mancha, mola, penumbra, pr, rasgado, risco, rr, texturizar, trama, treme, vai, type C,
} from './motionBase'
import { semSombra, sombra, type Ctx, type Tom } from './motionEscrita'
import type { Alinha } from './motionPecas'

export interface OpPlaca {
  d: number
  tom?: Tom
  porte?: 'grande' | 'medio' | 'fino'
  /** Largura mínima. */
  larg?: number
  al?: Alinha
  /** O que vai na barra de título (kit de janelas). */
  barra?: string
  /** Muda o papel rasgado, a inclinação… de uma placa para outra do mesmo motion. */
  n?: number
  giro?: number
  /** Cantos totalmente redondos. */
  pilula?: boolean
  /** Folgas próprias [vertical, horizontal], em px do quadro. */
  pad?: [number, number]
}
export type DesPlaca = (c: C, t: number, dentro: () => void) => void
export const PORTE = { grande: 1, medio: 0.74, fino: 0.5 }
export const FOLGA: Record<Arranjo, [number, number]> = {
  solida: [36, 42], vidro: [34, 46], contorno: [30, 36], papel: [26, 40], linhas: [44, 42], faixa: [24, 52], tecnica: [36, 42], degrade: [40, 48], rabisco: [36, 50],
  listras: [38, 48], janela: [30, 38], nada: [8, 0],
}
/** Quanto a placa leva para ficar pronta (s): a luz que atravessa o vidro, os fios que se riscam, as listras… */
export const DURA: Record<Arranjo, number> = { solida: 0.6, vidro: 1.35, contorno: 0.5, papel: 0.4, linhas: 1.06, faixa: 0.62, tecnica: 1.05, degrade: 0.76, rabisco: 0.76, listras: 0.95, janela: 0.3, nada: 0.8 }
/** A altura da barra de título das janelas. */
const BARRA = 50
/** Para o que se move o tempo todo sem ninguém notar o passo: a exportação repete os quadros iguais. */
export const VIVO_FPS = 10
const lento = (t: number) => Math.floor(t * VIVO_FPS) / VIVO_FPS

export const aoCentro = (c: C, w: number, h: number, s: number, giro = 0, dy = 0) => {
  c.translate(w / 2, h / 2 + dy)
  if (giro) c.rotate(giro)
  c.scale(s, s)
  c.translate(-w / 2, -h / 2)
}
export const PLACAS: Record<Arranjo, (X: Ctx, w: number, h: number, o: OpPlaca, r: number, n: number) => DesPlaca> = {
  // cartão claro que sobe com uma mola leve
  solida: (X, w, h, _o, r) => (c, t, dentro) => {
    const k = mola(t / 0.6, 1.2)
    c.globalAlpha *= cl(t / 0.16)
    aoCentro(c, w, h, 0.9 + 0.1 * k, 0, (1 - chega(t / 0.55)) * 54)
    c.save()
    sombra(c, 'rgba(12,18,36,.26)', 54, 0, 22)
    caixa(c, 0, 0, w, h, r, X.c.fundo)
    c.restore()
    textura(c, X, w, h, r)
    rr(c, 0.75, 0.75, w - 1.5, h - 1.5, r)
    c.strokeStyle = alfa(X.c.tinta, 0.08)
    c.lineWidth = 1.5
    c.stroke()
    dentro()
  },
  // nasce como uma gota e se abre; a luz corre pela borda
  vidro: (X, w, h, o, r) => (c, t, dentro) => {
    const k = balanca(t / 0.85, 1.6, 6.5)
    const H = h * (0.72 + 0.28 * chega(t / 0.4))
    const W = Math.max(Math.min(h, w) * 0.72, Math.min(h, w) * 0.72 + (w - Math.min(h, w) * 0.72) * k)
    const x = o.al === 'dir' ? w - W : o.al === 'centro' ? (w - W) / 2 : 0
    const y = (h - H) / 2
    const R = Math.min(r, H / 2)
    c.globalAlpha *= cl(t / 0.14)
    c.save()
    sombra(c, 'rgba(4,8,20,.42)', 60, 0, 24)
    const f = X.c.fundo
    const op = X.k.opaco
    caixa(c, x, y, W, H, R, degrade(c, x, y, x + W * 0.5, y + H, [alfa(mistura(f, '#ffffff', 0.34), op), alfa(f, Math.min(1, op + 0.12)), alfa(mistura(f, '#000000', 0.25), Math.min(1, op + 0.1))]))
    c.restore()
    c.save()
    rr(c, x, y, W, H, R)
    c.clip()
    // a luz de cima, o brilho colorido de baixo e o reflexo que atravessa
    const luz = c.createLinearGradient(0, y, 0, y + Math.min(H * 0.55, 150))
    luz.addColorStop(0, 'rgba(255,255,255,.30)')
    luz.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = luz
    c.fillRect(x, y, W, H)
    mancha(c, x + W * 0.88, y + H * 1.05, Math.max(H, 180) * 1.15, X.k.cores.destaque, 0.34)
    mancha(c, x + W * 0.08, y + H * 1.1, Math.max(H, 160) * 0.9, X.k.cores.destaque2, 0.24)
    const s = pr(t, 0.3, 1)
    if (s > 0 && s < 1) {
      const X0 = x - H * 1.2 + (W + H * 2.4) * vai(s)
      c.transform(1, 0, -0.42, 1, 0.42 * (y + H), 0)
      c.fillStyle = degrade(c, X0 - 90, 0, X0 + 90, 0, ['rgba(255,255,255,0)', 'rgba(255,255,255,.42)', 'rgba(255,255,255,0)'])
      c.fillRect(X0 - 90, y, 180, H)
    }
    c.restore()
    // a borda: clara em cima à esquerda e embaixo à direita
    rr(c, x + 1, y + 1, W - 2, H - 2, R)
    c.strokeStyle = degrade(c, x, y, x + W, y + H, ['rgba(255,255,255,.95)', 'rgba(255,255,255,.22)', 'rgba(255,255,255,.12)', 'rgba(255,255,255,.72)'])
    c.lineWidth = 2.2
    c.stroke()
    rr(c, x + 5, y + 5, W - 10, H - 10, R - 5)
    c.strokeStyle = 'rgba(255,255,255,.10)'
    c.lineWidth = 3
    c.stroke()
    dentro()
  },
  // adesivo: pula e só então ganha a sombra dura
  contorno: (X, w, h, o, r, n) => (c, t, dentro) => {
    const u = cl(t / 0.44)
    const s = Math.max(0.01, 0.45 + 0.55 * mola(u, 2.6))
    const q = (X.k.traco * 1.2 + 6) * PORTE[o.porte ?? 'grande'] * mola((t - 0.2) / 0.24, 1.4)
    const tinta = X.k.cores.tinta
    aoCentro(c, w, h, s, (o.giro ?? 0) + (1 - chega(u)) * treme(n) * 0.3)
    if (t > 0.2 && q > 0) caixa(c, q, q, w, h, r, tinta)
    caixa(c, 0, 0, w, h, r, X.c.fundo)
    textura(c, X, w, h, r)
    if (X.k.traco) {
      rr(c, 0, 0, w, h, r)
      c.strokeStyle = tinta
      c.lineWidth = X.k.traco * (o.porte === 'fino' ? 0.8 : 1)
      c.stroke()
    }
    dentro()
  },
  // o papel cai na mesa, torto
  papel: (X, w, h, o, _r, n) => (c, t, dentro) => {
    const k = chega(t / 0.34)
    aoCentro(c, w, h, 1 + 0.16 * (1 - k), (o.giro ?? treme(n) * 0.012) + (1 - k) * treme(n + 1) * 0.2, -34 * (1 - k))
    c.save()
    sombra(c, 'rgba(0,0,0,.46)', 20 + 30 * (1 - k), 3, 9 + 26 * (1 - k))
    // a fibra branca que aparece no rasgo
    c.translate(-4, -5)
    c.fillStyle = mistura(X.c.fundo, '#ffffff', X.c.escuro ? 0.82 : 0.7)
    c.fill(rasgado(w + 8, h + 11, n + 5, 6))
    c.restore()
    const p = rasgado(w, h, n, 4.4)
    c.fillStyle = X.c.fundo
    c.fill(p)
    c.save()
    c.clip(p)
    texturizar(c, 'papel', 0, 0, w, h, X.c.escuro ? 0.7 : 1)
    const luz = degrade(c, 0, 0, w * 0.4, h, ['rgba(255,255,255,.12)', 'rgba(255,255,255,0)', 'rgba(60,40,10,.07)'])
    c.fillStyle = luz
    c.fillRect(0, 0, w, h)
    c.restore()
    dentro()
  },
  // página de revista: a folha desce e os fios se riscam
  linhas: (X, w, h, o, r) => (c, t, dentro) => {
    const k = vai(t / 0.6)
    const fino = o.porte === 'fino'
    c.save()
    c.beginPath()
    c.rect(-60, -60, w + 120, 60 + (h + 70) * k)
    c.clip()
    c.save()
    sombra(c, 'rgba(30,20,10,.26)', 46, 0, 16)
    caixa(c, 0, 0, w, h, r, X.c.fundo)
    c.restore()
    textura(c, X, w, h, r)
    c.restore()
    const f = freia((t - 0.12) / 0.75)
    c.fillStyle = X.c.tinta
    if (!fino) c.fillRect(0, 0, w * f, 7)
    c.fillStyle = alfa(X.c.tinta, 0.75)
    c.fillRect(0, fino ? 0 : 15, w * f, 1.8)
    c.fillRect(0, h - 1.8, w * freia((t - 0.3) / 0.75), 1.8)
    dentro()
  },
  // a faixa passa correndo: primeiro a cor, depois o fundo
  faixa: (X, w, h, _o, _r, n) => (c, t, dentro) => {
    const inc = Math.min(22, h * 0.1)
    const vem = acaso(n) > 0.5 ? 1 : -1
    const a = vai(t / 0.28)
    const b = vai((t - 0.09) / 0.32)
    const tapa = (k: number, cor: string) => {
      if (k <= 0) return
      c.save()
      c.beginPath()
      if (vem > 0) c.rect(-60, -10, (w + 120) * k, h + 20)
      else c.rect(w + 60 - (w + 120) * k, -10, (w + 120) * k, h + 20)
      c.clip()
      inclinada(c, 0, 0, w, h, inc)
      c.fillStyle = cor
      c.fill()
      c.restore()
    }
    const marca = X.c.fundo === X.k.cores.destaque ? X.k.cores.destaque2 : X.k.cores.destaque
    c.save()
    sombra(c, 'rgba(0,0,0,.35)', 30, 0, 12)
    tapa(a, marca)
    c.restore()
    tapa(b, X.c.fundo)
    // o fio de cor que fica na ponta de onde ela veio
    if (b > 0.98) {
      c.save()
      inclinada(c, 0, 0, w, h, inc)
      c.clip()
      const f = 11 * chega((t - 0.4) / 0.2)
      c.beginPath()
      const x = vem > 0 ? -inc : w - f - inc
      c.moveTo(x + inc * 2, 0)
      c.lineTo(x + inc * 2 + f, 0)
      c.lineTo(x + f, h)
      c.lineTo(x, h)
      c.fillStyle = marca
      c.fill()
      c.restore()
    }
    if (b <= 0) return
    c.save()
    if (b < 1) {
      c.beginPath()
      if (vem > 0) c.rect(-60, -40, (w + 120) * b, h + 80)
      else c.rect(w + 60 - (w + 120) * b, -40, (w + 120) * b, h + 80)
      c.clip()
    }
    dentro()
    c.restore()
  },
  // uma linha se estica, abre para cima e para baixo e a grade acende
  tecnica: (X, w, h, o) => (c, t, dentro) => {
    const kw = vai(t / 0.3)
    const kh = freia((t - 0.2) / 0.34)
    const W = w * kw
    const H = Math.max(3, h * kh)
    const x = (w - W) / 2
    const y = (h - H) / 2
    const cor = X.k.cores.destaque
    caixa(c, x, y, W, H, 0, alfa(X.c.fundo, X.k.opaco))
    if (kh > 0) {
      c.save()
      c.beginPath()
      c.rect(x, y, W, H)
      c.clip()
      if (X.k.textura === 'grade' || X.k.textura === 'pontos') {
        c.globalAlpha *= cl((t - 0.35) / 0.4)
        malha(c, X.k.textura, 0, 0, w, h, 36, alfa(X.c.tinta, 0.06))
      }
      c.restore()
      const s = pr(t, 0.3, 0.7)
      if (s > 0 && s < 1) {
        c.fillStyle = degrade(c, 0, h * s - 60, 0, h * s, [alfa(cor, 0), alfa(cor, 0.22)])
        c.fillRect(0, Math.max(0, h * s - 60), w, Math.min(60, h * s))
        caixa(c, 0, h * s, w, 2, 0, alfa(cor, 0.8))
      }
    }
    c.strokeStyle = alfa(X.c.tinta, 0.22)
    c.lineWidth = 1.4
    c.strokeRect(x, y, W, H)
    // os cantos
    const q = (o.porte === 'fino' ? 12 : 24) * freia((t - 0.3) / 0.4)
    if (q > 0) {
      c.strokeStyle = cor
      c.lineWidth = Math.max(3, X.k.traco * 1.6)
      c.beginPath()
      for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [w, h, -1, -1], [0, h, 1, -1]]) {
        c.moveTo(cx + sx * q, cy)
        c.lineTo(cx, cy)
        c.lineTo(cx, cy + sy * q)
      }
      c.stroke()
    }
    if (o.porte !== 'fino' && w > 240) {
      // os tracinhos de régua no canto
      const a = cl((t - 0.5) / 0.3)
      for (let i = 0; i < 5; i++) caixa(c, w - 26 - i * 11, 14, 5, 5, 0, alfa(cor, a * (i < 1 + (Math.floor(lento(t) * 2) % 5) ? 0.95 : 0.25)))
    }
    c.save()
    c.globalAlpha *= cl((t - 0.24) / 0.2)
    dentro()
    c.restore()
  },
  // o degradê se move devagar por dentro
  degrade: (X, w, h, _o, r, n) => (c, t, dentro) => {
    c.globalAlpha *= cl(t / 0.3)
    aoCentro(c, w, h, 0.86 + 0.14 * freia(t / 0.75))
    c.save()
    sombra(c, alfa(X.k.cores.destaque, 0.4), 80, 0, 18)
    caixa(c, 0, 0, w, h, r, alfa(X.c.fundo, X.k.opaco))
    c.restore()
    c.save()
    rr(c, 0, 0, w, h, r)
    c.clip()
    if (X.c.fundo === X.k.cores.fundo) aurora(c, X, 0, 0, w, h, t, n)
    else caixa(c, 0, 0, w, h, 0, degrade(c, 0, 0, w, h, caminho(X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.extra)))
    texturizar(c, 'grao', 0, 0, w, h, 0.55)
    c.restore()
    rr(c, 1, 1, w - 2, h - 2, r)
    c.strokeStyle = degrade(c, 0, 0, w, h, ['rgba(255,255,255,.55)', 'rgba(255,255,255,.08)', 'rgba(255,255,255,.3)'])
    c.lineWidth = 2
    c.stroke()
    dentro()
  },
  // folha de caderno com a borda riscada à mão
  rabisco: (X, w, h, o, r, n) => (c, t, dentro) => {
    const k = mola(t / 0.42, 1.8)
    c.globalAlpha *= cl(t / 0.1)
    aoCentro(c, w, h, 0.8 + 0.2 * k, (o.giro ?? treme(n) * 0.012) + (1 - chega(t / 0.42)) * 0.05)
    c.save()
    sombra(c, 'rgba(20,24,40,.3)', 34, 0, 13)
    caixa(c, 0, 0, w, h, r, X.c.fundo)
    c.restore()
    c.save()
    rr(c, 0, 0, w, h, r)
    c.clip()
    if (X.c.fundo === X.k.cores.fundo) {
      if (X.k.textura === 'pautado' || X.k.textura === 'grade') malha(c, X.k.textura, 0, 14, w, h, X.k.textura === 'grade' ? 34 : 46, alfa(X.k.cores.extra, 0.26))
      if (o.porte !== 'fino' && X.k.textura === 'pautado') caixa(c, 30, 0, 2, h, 0, alfa(X.k.cores.destaque, 0.4))
    }
    texturizar(c, 'papel', 0, 0, w, h, 0.55)
    c.restore()
    contornoMao(c, X, 0, 0, w, h, (t - 0.12) / 0.6, n, t)
    dentro()
  },
  // letra direto no vídeo, só com um escurecido macio por trás
  nada: (X, w, h) => {
    const escuro = X.k.opaco > 0.05 ? penumbra(w, h, X.c.fundo, X.k.opaco) : null
    return (c, t, dentro) => {
      if (escuro) {
        c.save()
        c.globalAlpha *= chega(t / 0.8)
        escuro(c)
        c.restore()
      }
      dentro()
    }
  },
  // as listras dos anos 70 entram uma a uma pelo canto
  listras: (X, w, h, o, r) => (c, t, dentro) => {
    const k = mola(t / 0.5, 1.5)
    c.globalAlpha *= cl(t / 0.12)
    aoCentro(c, w, h, 0.84 + 0.16 * k, 0, (1 - chega(t / 0.5)) * 60)
    c.save()
    sombra(c, 'rgba(60,30,10,.34)', 40, 0, 16)
    caixa(c, 0, 0, w, h, r, X.c.fundo)
    c.restore()
    c.save()
    rr(c, 0, 0, w, h, r)
    c.clip()
    listrasLado(c, X, w, h, r, listrasDe(X, o), t - 0.12)
    if (X.k.textura !== 'nenhuma') texturizar(c, 'grao', 0, 0, w, h, 0.8)
    c.restore()
    dentro()
  },
  // janela de sistema antigo: o contorno cresce em três passos e ela abre
  janela: (X, w, h, o) => (c, t, dentro) => {
    const tr = X.k.traco || 3
    const tinta = X.k.cores.tinta
    if (t < 0.2) {
      const q = Math.floor(t / 0.05)
      for (let i = 0; i <= q; i++) {
        const k = (i + 1) / 5
        c.strokeStyle = alfa(tinta, i === q ? 1 : 0.35)
        c.lineWidth = tr
        c.strokeRect((w * (1 - k)) / 2, (h * (1 - k)) / 2, w * k, h * k)
      }
      return
    }
    const s = 10
    caixa(c, s, s, w, h, 0, alfa(tinta, 0.42))
    caixa(c, 0, 0, w, h, 0, X.c.fundo)
    const b = barraDe(X, o)
    if (b) {
      caixa(c, 0, 0, w, b, 0, X.c.fundo === X.k.cores.fundo ? X.k.cores.extra : X.k.cores.fundo)
      caixa(c, 0, b - tr / 2, w, tr, 0, tinta)
      const lado = b * 0.44
      for (let i = 0; i < 3; i++) {
        const x = w - (b - lado) / 2 - lado - i * (lado + 9)
        const y = (b - tr / 2 - lado) / 2
        caixa(c, x, y, lado, lado, 0, [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.fundo][i])
        c.strokeStyle = tinta
        c.lineWidth = tr * 0.7
        c.strokeRect(x, y, lado, lado)
        c.lineWidth = tr * 0.75
        c.beginPath()
        const m = lado * 0.28
        if (i === 0) {
          c.moveTo(x + m, y + m)
          c.lineTo(x + lado - m, y + lado - m)
          c.moveTo(x + lado - m, y + m)
          c.lineTo(x + m, y + lado - m)
        } else if (i === 1) c.rect(x + m, y + m, lado - 2 * m, lado - 2 * m)
        else {
          c.moveTo(x + m, y + lado - m)
          c.lineTo(x + lado - m, y + lado - m)
        }
        c.stroke()
      }
    }
    c.strokeStyle = tinta
    c.lineWidth = tr
    c.strokeRect(0, 0, w, h)
    dentro()
  },
}
/** A altura da barra de título (só no kit de janelas, e não nas placas finas). */
export const barraDe = (X: Ctx, o: Pick<OpPlaca, 'porte'>) => (X.k.placa === 'janela' && !X.nu && o.porte !== 'fino' ? BARRA * X.e * (o.porte === 'medio' ? 0.84 : 1) : 0)
/** A textura do kit por cima da placa. */
function textura(c: C, X: Ctx, w: number, h: number, r: number) {
  const q = X.k.textura
  if (q === 'nenhuma') return
  c.save()
  rr(c, 0, 0, w, h, r)
  c.clip()
  tecer(c, X, 0, 0, w, h)
  c.restore()
}
/** A textura da ficha numa área já recortada. */
export function tecer(c: C, X: Ctx, x: number, y: number, w: number, h: number, forca = 1) {
  const q = X.k.textura
  if (q === 'nenhuma') return
  if (q === 'papel' || q === 'grao') texturizar(c, q, x, y, w, h, (q === 'grao' ? 0.7 : 0.9) * forca)
  else if (q === 'grade' || q === 'pontos' || q === 'pautado') malha(c, q, x, y, w, h, q === 'pautado' ? 46 : 34, alfa(X.c.tinta, 0.09 * forca))
  else trama(c, q, x, y, w, h, X.c.escuro ? '#ffffff' : '#000000', { reticula: 0.09, varredura: 0.1, tecido: 0.08, toner: 0.5 }[q] * forca)
}
/** As manchas de cor que passeiam devagar. */
export function aurora(c: C, X: Ctx, x: number, y: number, w: number, h: number, t: number, n: number, forca = 1) {
  const T = lento(t) * 0.5 + n
  const R = Math.max(w, h)
  const { destaque, destaque2, extra } = X.k.cores
  ;[
    [destaque, 0.1, 0.05, 0.62, 0.95],
    [extra, 0.62, 0.85, 0.6, 0.9],
    [destaque2, 0.98, 0.1, 0.55, 0.85],
    [destaque, 0.3, 1.15, 0.36, 0.6],
  ].forEach(([cor, fx, fy, fr, a], i) => {
    const dx = Math.sin(T * (0.7 + i * 0.13) + i * 2.1) * 0.12
    const dy = Math.cos(T * (0.6 + i * 0.17) + i * 1.3) * 0.16
    mancha(c, x + ((fx as number) + dx) * w, y + ((fy as number) + dy) * h, R * (fr as number), cor as string, (a as number) * forca)
  })
  // o escuro no meio segura a leitura
  c.fillStyle = alfa(X.k.cores.fundo, 0.26)
  c.fillRect(x, y, w, h)
}
/** A largura do feixe de listras de uma placa (0 = sem ele). */
export const listrasDe = (X: Ctx, o: Pick<OpPlaca, 'porte' | 'pilula'>) => (X.k.placa === 'listras' && !X.nu && !o.pilula && o.porte !== 'fino' ? (o.porte === 'medio' ? 22 : 32) * X.e : 0)
/** As listras correm por baixo da placa, fazem a curva no canto e sobem pela direita. */
function listrasLado(c: C, X: Ctx, w: number, h: number, r: number, esp: number, t: number) {
  if (!esp) return
  const g = esp / 4
  const R = Math.max(r, esp + 18)
  ;[X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.extra, X.k.cores.tinta].forEach((cor, i) => {
    const k = vai(cl((t - i * 0.07) / 0.6))
    if (k <= 0) return
    const o = g * (i + 0.5)
    const L = w - R + (Math.PI / 2) * (R - o) + h - R
    c.beginPath()
    c.moveTo(0, h - o)
    c.lineTo(w - R, h - o)
    c.arc(w - R, h - R, R - o, Math.PI / 2, 0, true)
    c.lineTo(w - o, 0)
    c.strokeStyle = cor === X.c.fundo ? X.k.cores.fundo : cor
    c.lineWidth = g + 0.6
    c.setLineDash([L * k, L * 2])
    c.stroke()
    c.setLineDash([])
  })
}
/** As listras em arco no canto de baixo, à direita. */
export function arcos(c: C, X: Ctx, w: number, h: number, R: number, t: number) {
  const cs = [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.extra, X.k.cores.tinta]
  const g = Math.max(9, R * 0.075)
  cs.forEach((cor, i) => {
    const k = freia((t - i * 0.07) / 0.55)
    if (k <= 0) return
    c.beginPath()
    c.arc(w, h, (R - i * g * 1.32) * k, 0, Math.PI * 2)
    c.strokeStyle = cor
    c.lineWidth = g
    c.stroke()
  })
}
/** Um retângulo riscado à mão (o traço treme de leve enquanto está na tela). */
export function contornoMao(c: C, X: Ctx, x: number, y: number, w: number, h: number, k: number, n: number, t: number, cor = X.k.cores.tinta, lw = X.k.traco || 3) {
  if (k <= 0) return
  const s = n + (Math.floor(t * 5) % 3) * 11
  c.save()
  c.strokeStyle = cor
  c.lineWidth = lw
  c.lineCap = c.lineJoin = 'round'
  const lados: [number, number, number, number][] = [[x - 7, y + 1, x + w + 5, y - 1], [x + w, y - 6, x + w + 1, y + h + 5], [x + w + 6, y + h, x - 5, y + h + 1], [x, y + h + 6, x - 1, y - 6]]
  lados.forEach((l, i) => {
    const u = vai(cl(k * 4 - i))
    if (u <= 0) return
    linhaAte(c, risco(l[0], l[1], l[2], l[3], s + i * 7, 1.6, 40), u)
    c.stroke()
  })
  c.restore()
}

/** Um pedaço de fita crepe, com as pontas serrilhadas. */
export function fita(c: C, x: number, y: number, w: number, h: number, n: number, cor = '#e8d59b') {
  const d = 7
  const q = Math.max(3, Math.round(h / d))
  c.save()
  sombra(c, 'rgba(0,0,0,.28)', 8, 1, 3)
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + w, y)
  for (let i = 1; i <= q; i++) c.lineTo(x + w + (i % 2 ? 5 : 0), y + (h * i) / q)
  for (let i = q; i >= 0; i--) c.lineTo(x - (i % 2 ? 5 : 0), y + (h * i) / q)
  c.closePath()
  c.fillStyle = alfa(cor, 0.9)
  c.fill()
  semSombra(c)
  c.clip()
  for (let i = 0; i < 6; i++) caixa(c, x + acaso(n + i) * w, y - 2, 2 + acaso(n + i * 3) * 16, h + 4, 0, i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(120,90,30,.07)')
  c.restore()
}
