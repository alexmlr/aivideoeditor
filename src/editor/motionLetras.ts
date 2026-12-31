// A assinatura de cada kit: o Lettering (uma palavra só, gigante) e a tela cheia do encerramento.
import { letrasDe } from '../core/escritas'
import { alfa, brilho, contraste, legivel, mistura, sobreCor, type Arranjo, type LetraKit } from '../core/kits'
import { fixaNo } from '../core/palavrasFixas'
import { familiaMo, fonteMo, fonteNo, pedirLetras, pesoPerto } from './fontesMo'
import { acaso, caixa, chega, cl, cursor, degrade, disco, freia, linhaAte, malha, mola, pr, rasgado, riscar, risco, rr, texturizar, treme, vai, volta, type C } from './motionBase'
import { cartao, peca, pilha, texto, titulo, vazio, type Peca, type Som } from './motionPecas'
import { emTexto, fixa, moMed, noTom, noVazio, semSombra, sombra, type Ctx } from './motionEscrita'
import { estiloDe } from './motionEstilos'
import { noFundo } from './motionFormas'
import { LETRAS_LUZ } from './motionLetrasLuz'
import { LETRAS_FORMA } from './motionLetrasForma'
import { LETRAS_MAO } from './motionLetrasMao'
import { LETRAS_TELA } from './motionLetrasTela'
import { arcos, aurora, VIVO_FPS } from './motionPlacas'
import { comLetra, larguraLet, soletra } from './motionSoletra'

const VARIAS = ['anton', 'abril', 'archivoblack', 'alfaslab', 'zillaslab', 'bebas']

export const LET: Partial<Record<LetraKit, (X: Ctx, s: string) => Peca>> = {
  ...LETRAS_LUZ,
  ...LETRAS_TELA,
  ...LETRAS_MAO,
  ...LETRAS_FORMA,
  // cada letra recortada de um lugar
  recorte(X, s) {
    const cs = letrasDe(s)
    const m = moMed()
    m.letterSpacing = '0px'
    const cores = [X.k.cores.fundo, X.k.cores.tinta, X.k.cores.destaque, X.k.cores.fundo, X.k.cores.destaque2, X.k.cores.tinta]
    let ult = -1
    const monta = (px: number) => {
      let x = 0
      ult = -1
      const ls = cs.map((z, i) => {
        const n = X.n + i * 3.7
        const id = VARIAS[Math.floor(acaso(n) * VARIAS.length)]
        let cor = Math.floor(acaso(n + 9) * cores.length)
        if (cores[cor] === cores[ult]) cor = (cor + 1) % cores.length
        ult = cor
        const letra = acaso(n + 4) > 0.24 ? z.toLocaleUpperCase(X.idioma ?? 'pt-BR') : z.toLocaleLowerCase(X.idioma ?? 'pt-BR')
        const fn = fonteNo(id, id === 'zillaslab' ? 700 : 400, X.idioma, letra)
        const peso = pesoPerto(fonteMo(fn.id), fn.peso)
        const font = peso + ' ' + px * (0.86 + acaso(n + 2) * 0.22) + 'px ' + familiaMo(fn.id, peso)
        if (X.idioma) pedirLetras(font, letra)
        m.font = font
        const q = m.measureText(letra)
        const w = q.width + px * 0.24
        const h = px * (1.12 + acaso(n + 6) * 0.2)
        const r = { letra, font, w, h, x, y: treme(n + 8) * px * 0.05, giro: treme(n + 11) * 0.075, cor: cores[cor], alt: q.actualBoundingBoxAscent, baixo: q.actualBoundingBoxDescent, tw: q.width, n }
        x += w - px * 0.035
        return r
      })
      return { ls, w: x }
    }
    let px = 168 * X.e
    let q = monta(px)
    const max = larguraLet(X)
    if (q.w > max) q = monta((px *= max / q.w))
    const H = px * 1.36
    const passo = Math.min(0.0834, 0.9 / cs.length)
    return peca(q.w, H, 0.1 + cs.length * passo + 0.25, (c, x, y, t) => {
      q.ls.forEach((l, i) => {
        const u = pr(t, 0.05 + i * passo, 0.2)
        if (u <= 0) return
        const k = 1.35 - 0.35 * chega(u)
        c.save()
        c.translate(x + l.x + l.w / 2, y + H / 2 + l.y)
        c.rotate(l.giro + (1 - chega(u)) * treme(l.n) * 0.4)
        c.scale(k, k)
        c.save()
        sombra(c, 'rgba(0,0,0,.45)', 12 + 20 * (1 - u), 2, 7)
        c.translate(-l.w / 2, -l.h / 2)
        const p = rasgado(l.w, l.h, l.n, 2.6, 1)
        c.fillStyle = l.cor
        c.fill(p)
        semSombra(c)
        c.clip(p)
        texturizar(c, 'papel', 0, 0, l.w, l.h, 0.9)
        c.restore()
        comLetra(c, l.font)
        c.fillStyle = l.cor === X.k.cores.tinta ? X.k.cores.fundo : l.cor === X.k.cores.destaque2 ? sobreCor(l.cor) : X.k.cores.tinta
        c.fillText(l.letra, -l.tw / 2, (l.alt - l.baixo) / 2)
        c.restore()
      })
    }, q.ls.map((_, i): Som => [0.05 + i * passo, 'item', 0.9 + acaso(i) * 0.3]))
  },
  // a palavra dentro de uma cápsula de vidro
  vidro(X, s) {
    const p = titulo(X, s, { d: 0.26, px: 132 * X.e, larg: larguraLet(X) - 150, linhas: 1, min: 0.3, cor: X.c.tinta })!
    return cartao(X, p, { d: 0, pilula: true, al: 'centro', pad: [30 * X.e, 74 * X.e] })
  },
  // cada letra num bloco colorido que pula
  blocos(X, s) {
    const { B, ls } = soletra(X, s, 150 * X.e, larguraLet(X) * 0.7, { esp: 0 })
    const cs = [X.k.cores.fundo, X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.extra]
    const pad = B.px * 0.15
    const h = B.cap * 1.62
    let w = 0
    const bs = ls.map((l, i) => {
      const lw = Math.max(l.w, B.px * 0.32) + pad * 2
      const b = { ...l, x: w, lw, cor: cs[(i + Math.floor(X.n)) % cs.length] }
      w += lw - X.k.traco * 0.6
      return b
    })
    const tr = X.k.traco || 5
    const passo = Math.min(0.06, 0.6 / ls.length)
    return peca(w, h, 0.05 + ls.length * passo + 0.5, (c, x, y, t) => {
      comLetra(c, B.font)
      bs.forEach((b, i) => {
        const u = pr(t, 0.04 + i * passo, 0.5)
        if (u <= 0) return
        const k = mola(u, 2.4)
        c.save()
        c.translate(x + b.x + b.lw / 2, y + h / 2 + (1 - k) * 150)
        c.rotate((1 - k) * (i % 2 ? 0.6 : -0.6) + (i % 2 ? 0.02 : -0.022))
        c.globalAlpha *= cl(u * 5)
        const q = 9 * cl((u - 0.5) * 3)
        caixa(c, -b.lw / 2 + q, -h / 2 + q, b.lw, h, X.k.raio * 0.7, X.k.cores.tinta)
        caixa(c, -b.lw / 2, -h / 2, b.lw, h, X.k.raio * 0.7, b.cor)
        rr(c, -b.lw / 2, -h / 2, b.lw, h, X.k.raio * 0.7)
        c.strokeStyle = X.k.cores.tinta
        c.lineWidth = tr
        c.stroke()
        c.fillStyle = sobreCor(b.cor) === '#ffffff' ? '#ffffff' : X.k.cores.tinta
        c.fillText(b.s, -b.w / 2, B.cap / 2)
        c.restore()
      })
    }, bs.map((_, i): Som => [0.04 + i * passo, 'item', 0.85 + i * 0.07]))
  },
  // serifa enorme: as letras sobem de trás de um fio, e um ponto de cor fecha
  mascara(X, s) {
    const { B, ls, w } = soletra(X, s, 196 * X.e, larguraLet(X) - 140, { ital: X.k.enfase === 'italico' })
    const passo = Math.min(0.05, 0.5 / ls.length)
    const h = B.px * 1.02
    const p = peca(w + B.px * 0.2, h, 0.3 + ls.length * passo + 0.65, (c, x, y, t) => {
      const yb = y + (h + B.cap) / 2 - B.sobe
      c.save()
      c.beginPath()
      c.rect(x - 40, y - B.px * 0.12, w + 120, h + B.px * 0.1 + B.sobe * 2)
      c.clip()
      comLetra(c, B.font, B.esp)
      c.fillStyle = X.c.tinta
      const pronto = t > 0.3 + ls.length * passo + 0.6
      if (pronto) c.fillText(ls.map((l) => l.s).join(''), x, yb)
      else
        ls.forEach((l, i) => {
          const u = pr(t, 0.3 + i * passo, 0.62)
          if (u > 0) c.fillText(l.s, x + l.x, yb + (1 - freia(u)) * h * 1.1)
        })
      c.restore()
      const r = B.px * 0.05
      disco(c, x + w + r * 1.9, yb - r, r * mola(pr(t, 0.34 + ls.length * passo + 0.3, 0.35), 2.6), X.c.realce)
    }, [[0.3, 'digita'], [0.65 + ls.length * passo, 'tique']])
    return cartao(X, p, { d: 0 })
  },
  // a caixa de seleção de um programa de desenho, com o cursor que a puxa
  selecao(X, s) {
    const p = titulo(X, s, { d: 0.3, px: 140 * X.e, larg: larguraLet(X) - 190, linhas: 1, min: 0.3 })!
    const [px, py] = [26 * X.e, 12 * X.e]
    const [w, h] = [p.w + px * 2, p.h + py * 2]
    const cor = X.k.cores.destaque
    const rot = texto(X, Math.round(w) + ' × ' + Math.round(h), { papel: 'detalhe', px: 24 * X.e, larg: 400, linhas: 1, d: 0.75, cor: sobreCor(cor), ent: 'corte' })!
    const d = peca(w, h + 44 * X.e, 1.05, (c, x, y, t) => {
      const u = vai(pr(t, 0.28, 0.5))
      const [W, H] = [w * u, h * u]
      p.des(c, x + px, y + py, t)
      if (u <= 0) return
      caixa(c, x, y, W, H, 0, alfa(cor, 0.07))
      c.strokeStyle = cor
      c.lineWidth = 3
      c.strokeRect(x, y, W, H)
      for (const [a, b] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, 0], [W / 2, H], [0, H / 2], [W, H / 2]]) {
        const q = 7
        caixa(c, x + a - q, y + b - q, q * 2, q * 2, 2, '#ffffff')
        c.lineWidth = 2.6
        c.strokeRect(x + a - q, y + b - q, q * 2, q * 2)
      }
      const a = mola(pr(t, 0.74, 0.3), 1.6)
      if (a > 0) {
        const [bw, bh] = [rot.w + 24 * X.e, rot.h + 6 * X.e]
        c.save()
        c.translate(x + w / 2, y + h + 12 * X.e + bh / 2)
        c.scale(a, a)
        caixa(c, -bw / 2, -bh / 2, bw, bh, 7, cor)
        rot.des(c, -rot.w / 2, -rot.h / 2, t)
        c.restore()
      }
      // o cursor larga o canto e sai um pouco
      const sai = vai(pr(t, 0.82, 0.4))
      cursor(c, x + W + 4 + sai * 26, y + H + 4 + sai * 18, 42 * X.e, '#111827', '#ffffff')
    }, [[0.28, 'clique'], [0.78, 'clique', 1.2]])
    return cartao(X, d, { d: 0, pad: [34 * X.e, 44 * X.e] })
  },
  // a palavra bate na tela e o contorno dela ecoa para cima e para baixo
  eco(X, s) {
    const { B, w } = soletra(X, s, 236 * X.e, larguraLet(X))
    const pal = emTexto(B.ls[0]?.ps)
    const lin = B.cap * 1.13
    const vis = 0.56
    const h = lin * (1 + vis * 2)
    const cor = X.k.cores
    return peca(w, h, 0.75, (c, x, y, t) => {
      const u = pr(t, 0.02, 0.26)
      if (u <= 0) return
      const yb = y + h / 2 + B.cap / 2 - B.sobe
      // o tremor da batida
      const tr = t > 0.24 && t < 0.5 ? (1 - (t - 0.24) / 0.26) * 11 : 0
      c.save()
      c.translate(Math.sin(t * 95) * tr, Math.cos(t * 83) * tr * 0.6)
      comLetra(c, B.font, B.esp)
      for (const lado of [-1, 1])
        for (const i of [1]) {
          const e = freia(pr(t, 0.22 + i * 0.05, 0.5))
          if (e <= 0) continue
          c.save()
          c.beginPath()
          if (lado < 0) c.rect(x - 60, y, w + 120, h / 2 - B.cap / 2 - B.cap * 0.07)
          else c.rect(x - 60, y + h / 2 + B.cap / 2 + B.cap * 0.07, w + 120, h)
          c.clip()
          c.globalAlpha *= e
          c.strokeStyle = lado < 0 ? cor.destaque : cor.destaque2
          c.lineWidth = Math.max(3, B.px * 0.018)
          c.lineJoin = 'miter'
          c.miterLimit = 3
          riscar(c, pal, x + (1 - e) * lado * 160, yb + lado * lin * i * e)
          c.restore()
        }
      const k = 1 + 0.9 * (1 - chega(u))
      c.translate(x + w / 2, yb - B.cap / 2)
      c.scale(k, k)
      c.globalAlpha *= cl(u * 3)
      sombra(c, 'rgba(0,0,0,.6)', 34, 0, 8)
      c.fillStyle = X.nu ? X.c.tinta : cor.tinta
      c.fillText(pal, -w / 2, B.cap / 2)
      c.restore()
    }, [[0.22, 'bate', 0.8]])
  },
  // o terminal decifra a palavra
  codigo(X, s) {
    const { e } = X
    const p = titulo(X, s, { d: 0.42, px: 132 * e, larg: larguraLet(X) - 110, linhas: 1, min: 0.3 })!
    const det = (z: string, d: number, cor = X.c.suave) => texto(X, z, { papel: 'detalhe', px: 21 * e, larg: 600, linhas: 1, d, cor, ent: 'embaralha' }) ?? vazio()
    const [a, b] = [det(fixa(X, '// letras', '// ' + String([...s].length).padStart(2, '0') + ' ' + fixaNo('letras', X.idioma).toLocaleUpperCase(X.idioma ?? 'pt-BR')), 0.4), det(fixa(X, '100%'), 0.9, X.c.realce)]
    const d = pilha([
      peca(p.w, a.h, 1.1, (c, x, y, t) => (a.des(c, x, y, t), undefined)),
      2 * e,
      p,
      14 * e,
      peca(p.w, Math.max(b.h, 12), 1.4, (c, x, y, t) => {
        // a barra de leitura
        const u = vai(pr(t, 0.4, 0.85))
        const q = Math.max(6, Math.round((p.w - b.w - 24 * e) / 15))
        for (let i = 0; i < q; i++) caixa(c, x + i * 15, y + b.h / 2 - 5, 9, 10, 0, alfa(X.k.cores.destaque, (i + 0.5) / q <= u ? 0.95 : 0.16 * cl((t - 0.3) * 4)))
        b.des(c, x + p.w - b.w, y, t)
      }),
    ])
    return cartao(X, d, { d: 0 })
  },
  // a palavra é o próprio degradê, com a luz dela por trás
  degrade(X, s) {
    const { B, ls, w } = soletra(X, s, 206 * X.e, larguraLet(X))
    const pal = ls.map((l) => l.s).join('')
    const { destaque, destaque2, extra } = X.k.cores
    // letras sempre claras sobre uma sombra escura (a do kit, quando o fundo dele é escuro): as cores fechadas clareiam até ler
    const escuro = brilho(X.k.cores.fundo) < 0.12 ? X.k.cores.fundo : '#0d0d14'
    const tres = [destaque, extra, destaque2]
    const claras = [...tres, X.k.cores.fundo, X.k.cores.tinta].filter((k) => contraste(k, '#0d0d14') >= 5.5)
    const cs = [...(tres.some((k) => contraste(k, '#0d0d14') < 4) && claras.length > 1 ? claras.slice(0, 3) : tres)].map((k) => legivel(mistura(k, '#ffffff', 0.2), '#0d0d14', 5.5))
    cs.push(...cs)
    const passo = Math.min(0.055, 0.5 / ls.length)
    const h = B.cap * 1.7
    return peca(w, h, 0.1 + ls.length * passo + 0.6, (c, x, y, t) => {
      const yb = y + (h + B.cap) / 2 - B.sobe
      const T = (Math.floor(t * VIVO_FPS) / VIVO_FPS) * 0.05
      const cor = degrade(c, x - w * (0.7 - T), y, x + w * (1.7 + T), y + h, cs)
      comLetra(c, B.font, B.esp)
      const pronto = t > 0.1 + ls.length * passo + 0.55
      c.save()
      c.globalAlpha *= chega(pr(t, 0.2, 0.9))
      // (um escuro da cor do kit por baixo, para ler também num vídeo claro, e o brilho por cima)
      c.fillStyle = escuro
      sombra(c, escuro, 74, 0, 6)
      c.fillText(pal, x, yb)
      sombra(c, escuro, 22, 0, 3)
      c.fillText(pal, x, yb)
      sombra(c, alfa(extra, 0.75), 40, 0, 0)
      c.fillStyle = alfa(extra, 0.6)
      c.fillText(pal, x, yb)
      c.restore()
      c.fillStyle = cor
      if (pronto) return void c.fillText(pal, x, yb)
      ls.forEach((l, i) => {
        const u = pr(t, 0.08 + i * passo, 0.6)
        if (u <= 0) return
        const e = freia(u)
        c.save()
        const a = c.globalAlpha
        const r = (1 - e) * B.px * 0.22
        if (r > 1) {
          c.globalAlpha = (a * cl(u * 2)) / 7
          for (let q = 0; q < 10; q++) c.fillText(l.s, x + l.x + Math.cos(q * 0.628) * r, yb + Math.sin(q * 0.628) * r + (1 - e) * 40)
        }
        c.globalAlpha = a * cl(u * 1.6 - 0.3)
        c.fillText(l.s, x + l.x, yb + (1 - e) * 40)
        c.restore()
      })
    }, [[0.1, 'sobe', 1.3]])
  },
  // adesivo escrito à mão, com um risco embaixo e faíscas
  contorno(X, s) {
    const { B, w } = soletra(X, s, 200 * X.e, larguraLet(X) - 90)
    const pal = emTexto(B.ls[0]?.ps)
    const g = B.px * 0.13
    const [W, H] = [w + g * 2 + 30, B.px * 1.02 + g]
    const L = Math.min(0.9, 0.16 + pal.length * 0.06)
    return peca(W, H, L + 0.75, (c, x, y, t) => {
      const yb = y + g + B.cap * 1.12 - B.sobe
      const n = X.n + (Math.floor(t * 5) % 3) * 7
      const u = vai(pr(t, 0.08, L))
      c.save()
      c.translate(x + W / 2, y + H / 2)
      c.rotate(-0.028)
      const m = 0.9 + 0.1 * mola(pr(t, 0, 0.4), 1.6)
      c.scale(m, m)
      c.translate(-x - W / 2, -y - H / 2)
      comLetra(c, B.font, B.esp)
      c.lineJoin = c.lineCap = 'round'
      // o papel recortado em volta das letras
      c.save()
      c.globalAlpha *= cl(t / 0.12)
      sombra(c, 'rgba(0,0,0,.42)', 22, 0, 9)
      c.strokeStyle = X.nu ? 'rgba(0,0,0,0)' : X.k.cores.fundo
      c.lineWidth = B.px * 0.24
      c.strokeText(pal, x + g, yb)
      c.restore()
      c.save()
      c.beginPath()
      c.rect(x - 20, y - 60, (W + 60) * u, H + 160)
      c.clip()
      c.fillStyle = X.k.cores.destaque2
      c.fillText(pal, x + g + B.px * 0.035, yb + B.px * 0.03)
      c.strokeStyle = X.c.tinta
      c.lineWidth = Math.max(4, B.px * 0.034)
      riscar(c, pal, x + g + treme(n) * 0.8, yb + treme(n + 1) * 0.8)
      c.restore()
      c.strokeStyle = X.c.realce
      c.lineWidth = Math.max(5, B.px * 0.045)
      const r = vai(pr(t, L, 0.4))
      if (r > 0) {
        linhaAte(c, [...risco(x + g * 0.6, yb + B.px * 0.21, x + g + w, yb + B.px * 0.15, n, 2.4, 40), ...risco(x + g + w, yb + B.px * 0.15, x + g + w * 0.24, yb + B.px * 0.29, n + 3, 2.4, 40)], r)
        c.stroke()
      }
      // as faíscas no canto
      for (let i = 0; i < 3; i++) {
        const f = chega(pr(t, L + 0.25 + i * 0.07, 0.2))
        if (f <= 0) continue
        const a = -1.25 + i * 0.52
        const [ox, oy] = [x + W - 26, yb - B.cap * 1.08]
        c.beginPath()
        c.moveTo(ox + Math.cos(a) * 20, oy + Math.sin(a) * 20)
        c.lineTo(ox + Math.cos(a) * (20 + 34 * f), oy + Math.sin(a) * (20 + 34 * f))
        c.stroke()
      }
      c.restore()
    }, [[0.08, 'digita'], [0.35, 'digita'], [L, 'marca']])
  },
  // as letras se aproximam entre dois fios dourados
  abre(X, s) {
    const p = titulo(X, s, { d: 0.12, px: 122 * X.e, larg: larguraLet(X) - 60, linhas: 1, min: 0.3, esp: 0.16 })!
    const fio = (d: number) =>
      peca(p.w, 2.4, d + 1, (c, x, y, t) => {
        const w = p.w * freia(pr(t, d, 1))
        c.fillStyle = degrade(c, x + (p.w - w) / 2, 0, x + (p.w + w) / 2, 0, [alfa(X.k.cores.destaque, 0), X.k.cores.destaque, alfa(X.k.cores.destaque, 0)])
        c.fillRect(x + (p.w - w) / 2, y, w, 2.4)
      })
    return cartao(X, pilha([fio(0), 14, p, 18, fio(0.12)], 'centro'), { d: 0 })
  },
  // as sombras coloridas dos anos 70 se desdobram atrás das letras
  camadas(X, s) {
    const { B, ls, w } = soletra(X, s, 196 * X.e, larguraLet(X) - 60)
    const { fundo, tinta, destaque, destaque2, extra } = X.k.cores
    const [frente, tras] = brilho(fundo) >= brilho(tinta) ? [fundo, tinta] : [tinta, fundo]
    const cs = [destaque, destaque2, extra, tras]
    const q = Math.max(5, B.px * 0.042)
    const passo = Math.min(0.055, 0.5 / ls.length)
    const [W, H] = [w + q * 5 + 20, B.cap * 1.42 + q * 5]
    const fim = 0.05 + ls.length * passo + 0.5
    return peca(W, H, fim + 0.35, (c, x, y, t) => {
      const yb = y + B.cap * 1.18 - B.sobe
      comLetra(c, B.font, B.esp)
      const ab = freia(pr(t, fim - 0.35, 0.55))
      const pal = ls.map((l) => l.s).join('')
      const junto = (dx: number, dy: number, cor: string, borda = 0) => {
        c.fillStyle = c.strokeStyle = cor
        c.lineWidth = borda
        const letra = (s: string, a: number, b: number) => (borda ? c.strokeText(s, a, b) : c.fillText(s, a, b))
        if (t >= fim) return letra(pal, x + 10 + dx, yb + dy)
        ls.forEach((l, i) => {
          const u = pr(t, 0.04 + i * passo, 0.5)
          if (u <= 0) return
          c.save()
          c.translate(x + 10 + dx + l.x + l.w / 2, yb + dy + (1 - mola(u, 2)) * -170)
          c.globalAlpha *= cl(u * 5)
          c.rotate((1 - chega(u)) * (i % 2 ? 0.5 : -0.5))
          letra(l.s, -l.w / 2, 0)
          c.restore()
        })
      }
      if (ab > 0) {
        c.save()
        sombra(c, 'rgba(0,0,0,.42)', 26, 0, 12)
        junto(q * 4 * ab, q * 4 * ab, cs[3])
        c.restore()
        for (let i = 3; i >= 1; i--) junto(q * i * ab, q * i * ab, cs[i - 1])
      }
      // o contorno escuro é o que segura a letra clara em cima de um vídeo claro
      c.lineJoin = 'round'
      junto(0, 0, tras, Math.max(5, B.px * 0.05))
      junto(0, 0, frente)
    }, ls.map((_, i): Som => [0.04 + i * passo, 'item', 0.8 + i * 0.08]))
  },
  // a janela deixa um rastro de cópias enquanto é arrastada
  janela(X, s) {
    const e = X.e
    const p = titulo({ ...X, k: { ...X.k, enfase: 'cor' } }, s, { d: 0.62, px: 108 * e, larg: larguraLet(X) - 210, linhas: 1, min: 0.3, ent: 'digita' })!
    const dentro = peca(Math.max(p.w, 240 * e) + 24 * e, p.h, p.fim + 0.5, (c, x, y, t) => {
      p.des(c, x, y, t)
      // o cursor de texto anda com as letras e pisca no fim
      const k = cl((t - 0.62) / Math.max(0.05, p.fim - 0.62))
      if (t > 0.45 && (k < 1 || Math.floor(t * 2.5) % 2 === 0)) caixa(c, x + p.w * k + 8 * e, y + p.h * 0.14, 9 * e, p.h * 0.72, 0, X.k.cores.destaque)
    })
    const j = cartao(X, dentro, { d: 0, barra: 'texto.txt' })
    const q = 5
    const g = 22 * e
    const fantasma = cartao(X, peca(dentro.w, dentro.h, 0, () => undefined), { d: -1, barra: ' ' })
    return {
      ...j, w: j.w + g * q, h: j.h + g * q, fim: j.fim,
      des(c, x, y, t) {
        for (let i = 0; i < q; i++) if (t >= 0.14 + i * 0.05) fantasma.des(c, x + i * g, y + i * g, t)
        if (t >= 0.26) j.des(c, x + g * q, y + g * q, t)
      },
      sons: [[0.14, 'clique'], ...j.sons.filter((z) => z[1] !== 'entra')],
    }
  },
}
/** O Lettering do kit. */
export const lettering = (X: Ctx, s: string): Peca => (LET[X.k.letra] ?? LET.mascara!)(X, noVazio(X, 'texto', s, 'Palavra'))

// ---------- a tela cheia do encerramento ----------
/** O fundo do kit, na tela toda: entra em uns 0,7 s. Devolve também os enfeites, que vêm por cima dele. */
export const FUNDOS: Record<Arranjo, (X: Ctx, W: number, H: number) => (c: C, t: number) => void> = {
  solida: (X, W, H) => (c, t) => {
    const k = freia(pr(t, 0, 0.7))
    c.save()
    c.translate(0, (1 - k) * H)
    c.fillStyle = degrade(c, 0, 0, W, H, [mistura(X.k.cores.fundo, X.k.cores.destaque, 0.05), X.k.cores.fundo, mistura(X.k.cores.fundo, X.k.cores.destaque2, 0.08)])
    rr(c, 0, 0, W, H + 80, 60 * (1 - k))
    c.fill()
    malha(c, 'pontos', 0, 0, W, H, 54, alfa(X.k.cores.tinta, 0.13))
    c.restore()
    // cartões soltos nos cantos
    const m = Math.min(W, H)
    ;[[0.12, 0.2, -0.12, 0], [0.9, 0.24, 0.1, 1], [0.1, 0.82, 0.09, 2], [0.88, 0.8, -0.08, 3]].forEach(([fx, fy, g, i]) => {
      const u = mola(pr(t, 0.45 + i * 0.08, 0.6), 1.4)
      if (u <= 0) return
      const s = m * 0.17
      c.save()
      c.translate(W * fx, H * fy + (1 - u) * 90)
      c.rotate(g)
      c.scale(u, u)
      sombra(c, 'rgba(16,24,40,.16)', 40, 0, 18)
      caixa(c, -s / 2, -s / 2, s, s, 30, X.k.cores.fundo)
      semSombra(c)
      const cor = [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.extra, X.k.cores.destaque][i]
      if (i === 0) for (let j = 0; j < 4; j++) caixa(c, -s * 0.28 + j * s * 0.16, s * 0.24 - s * [0.18, 0.32, 0.24, 0.46][j] * u, s * 0.1, s * [0.18, 0.32, 0.24, 0.46][j] * u, 4, j === 3 ? cor : alfa(cor, 0.28))
      else if (i === 1) {
        c.lineWidth = s * 0.1
        c.lineCap = 'round'
        c.strokeStyle = alfa(cor, 0.2)
        c.beginPath()
        c.arc(0, 0, s * 0.24, 0, 7)
        c.stroke()
        c.strokeStyle = cor
        c.beginPath()
        c.arc(0, 0, s * 0.24, -1.57, -1.57 + 4.4 * u)
        c.stroke()
      } else if (i === 2) {
        caixa(c, -s * 0.3, -s * 0.13, s * 0.6, s * 0.26, 99, cor)
        disco(c, s * 0.17, 0, s * 0.1, '#ffffff')
      } else {
        disco(c, 0, 0, s * 0.26, cor)
        c.fillStyle = '#ffffff'
        c.beginPath()
        c.moveTo(-s * 0.07, -s * 0.11)
        c.lineTo(s * 0.13, 0)
        c.lineTo(-s * 0.07, s * 0.11)
        c.fill()
      }
      c.restore()
    })
  },
  vidro: (X, W, H) => (c, t) => {
    const a = chega(pr(t, 0, 0.6))
    c.save()
    c.globalAlpha *= a
    caixa(c, 0, 0, W, H, 0, mistura(X.k.cores.fundo, '#000000', 0.35))
    const T = Math.floor(t * VIVO_FPS) / VIVO_FPS
    aurora(c, { ...X, k: { ...X.k, cores: { ...X.k.cores, extra: X.k.cores.destaque } } }, 0, 0, W, H, T, X.n, 0.55)
    c.restore()
    const m = Math.min(W, H)
    ;[[0.14, 0.24, 0.2], [0.88, 0.76, 0.27], [0.82, 0.16, 0.1], [0.2, 0.86, 0.12]].forEach(([fx, fy, r], i) => {
      const u = mola(pr(t, 0.2 + i * 0.09, 0.8), 1.2)
      if (u <= 0) return
      const [x, y, R] = [W * fx, H * fy + Math.sin(T * 0.8 + i) * 8, m * r * u]
      c.beginPath()
      c.arc(x, y, R, 0, 7)
      c.fillStyle = degrade(c, x - R, y - R, x + R, y + R, ['rgba(255,255,255,.34)', 'rgba(255,255,255,.05)', 'rgba(255,255,255,.16)'])
      c.fill()
      c.strokeStyle = degrade(c, x - R, y - R, x + R, y + R, ['rgba(255,255,255,.9)', 'rgba(255,255,255,.1)', 'rgba(255,255,255,.5)'])
      c.lineWidth = 2.4
      c.stroke()
    })
  },
  contorno: (X, W, H) => (c, t) => {
    const cs = [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.fundo]
    cs.forEach((cor, i) => {
      const k = vai(pr(t, i * 0.09, 0.42))
      if (k > 0) caixa(c, 0, H * (1 - k), W, H * k + 1, 0, cor)
    })
    if (t > 0.45) {
      c.save()
      c.globalAlpha *= cl((t - 0.45) * 5)
      malha(c, 'pontos', 0, 0, W, H, 46, alfa(X.k.cores.tinta, 0.2))
      c.restore()
    }
    const m = Math.min(W, H)
    const cor = [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.extra, X.k.cores.destaque]
    ;[[0.11, 0.2], [0.9, 0.19], [0.12, 0.82], [0.89, 0.8]].forEach(([fx, fy], i) => {
      const u = mola(pr(t, 0.45 + i * 0.09, 0.5), 2.6)
      if (u <= 0) return
      const R = m * 0.095
      const forma = () => {
        c.beginPath()
        if (i === 0) for (let j = 0; j < 24; j++) c.lineTo(Math.cos((j * Math.PI) / 12) * (j % 2 ? R * 0.78 : R * 1.08), Math.sin((j * Math.PI) / 12) * (j % 2 ? R * 0.78 : R * 1.08))
        else if (i === 1) c.arc(0, 0, R * 0.92, 0, 7)
        else if (i === 2) c.roundRect(-R * 0.9, -R * 0.9, R * 1.8, R * 1.8, X.k.raio)
        else [[-R, R * 0.3], [0, -R], [R, R * 0.3], [R * 0.42, R * 0.3], [R * 0.42, R], [-R * 0.42, R], [-R * 0.42, R * 0.3]].forEach(([a, b]) => c.lineTo(a, b))
        c.closePath()
      }
      c.save()
      c.translate(W * fx, H * fy)
      c.rotate((1 - u) * 2 + [0.1, 0, -0.16, 0.5][i])
      c.scale(u, u)
      c.save()
      c.translate(10, 10)
      forma()
      c.fillStyle = X.k.cores.tinta
      c.fill()
      c.restore()
      forma()
      c.fillStyle = cor[i]
      c.fill()
      c.strokeStyle = X.k.cores.tinta
      c.lineWidth = X.k.traco || 6
      c.lineJoin = 'round'
      c.stroke()
      c.restore()
    })
  },
  papel: (X, W, H) => (c, t) => {
    // duas metades rasgadas se encontram
    const k = chega(pr(t, 0, 0.42))
    const meia = (lado: 1 | -1, cor: string) => {
      const h = H * 0.62
      c.save()
      c.translate(-30, lado > 0 ? -h * (1 - k) - 40 : H - h * k + 40)
      c.rotate(lado * -0.012)
      sombra(c, 'rgba(0,0,0,.5)', 40, 0, 10)
      const p = rasgado(W + 60, h, X.n + lado * 9, 15)
      c.fillStyle = cor
      c.fill(p)
      semSombra(c)
      c.clip(p)
      texturizar(c, 'papel', 0, 0, W + 60, h, cor === X.k.cores.tinta ? 0.45 : 0.8)
      c.restore()
    }
    meia(-1, X.k.cores.tinta)
    meia(1, X.k.cores.fundo)
  },
  linhas: (X, W, H) => (c, t) => {
    const k = vai(pr(t, 0, 0.6))
    caixa(c, 0, 0, W, H * k, 0, X.k.cores.fundo)
    c.save()
    c.beginPath()
    c.rect(0, 0, W, H * k)
    c.clip()
    texturizar(c, 'grao', 0, 0, W, H, 0.6)
    c.restore()
    const g = Math.min(W, H) * 0.075
    const f = freia(pr(t, 0.35, 0.9))
    caixa(c, g, g, (W - g * 2) * f, 8, 0, X.k.cores.tinta)
    caixa(c, g, g + 18, (W - g * 2) * f, 2, 0, X.k.cores.tinta)
    caixa(c, W - g - (W - g * 2) * f, H - g - 2, (W - g * 2) * f, 2, 0, X.k.cores.tinta)
    caixa(c, g, H - g - 2, 90 * f, 8, 0, X.k.cores.destaque)
  },
  faixa: (X, W, H) => (c, t) => {
    ;[X.k.cores.destaque2, X.k.cores.destaque, X.k.cores.fundo].forEach((cor, i) => {
      const k = vai(pr(t, i * 0.08, 0.42))
      if (k <= 0) return
      const s = H * 0.3
      c.beginPath()
      c.moveTo(-s, 0)
      c.lineTo((W + s * 2) * k, 0)
      c.lineTo((W + s * 2) * k - s, H)
      c.lineTo(-s, H)
      c.fillStyle = cor
      c.fill()
    })
  },
  tecnica: (X, W, H) => (c, t) => {
    const k = freia(pr(t, 0, 0.45))
    caixa(c, 0, (H / 2) * (1 - k), W, H * k, 0, X.k.cores.fundo)
    if (k < 0.98) return
    const cor = X.k.cores.destaque
    c.save()
    c.globalAlpha *= cl((t - 0.4) * 4)
    malha(c, 'grade', 0, 0, W, H, 60, alfa(X.k.cores.tinta, 0.07))
    c.restore()
    const u = vai(pr(t, 0.4, 0.7))
    caixa(c, W / 2 - (W / 2) * u, H / 2 - 0.7, W * u, 1.4, 0, alfa(X.k.cores.tinta, 0.14))
    caixa(c, W / 2 - 0.7, H / 2 - (H / 2) * u, 1.4, H * u, 0, alfa(X.k.cores.tinta, 0.14))
    c.strokeStyle = cor
    c.lineWidth = 4
    const g = Math.min(W, H) * 0.07
    const q = 54 * u
    c.beginPath()
    for (const [x, y, sx, sy] of [[g, g, 1, 1], [W - g, g, -1, 1], [W - g, H - g, -1, -1], [g, H - g, 1, -1]]) {
      c.moveTo(x + sx * q, y)
      c.lineTo(x, y)
      c.lineTo(x, y + sy * q)
    }
    c.stroke()
    const aceso = Math.floor(t * 2) % 2 === 0
    disco(c, g + 34, g + 34, 8, alfa(cor, aceso ? 1 : 0.3))
  },
  degrade: (X, W, H) => (c, t) => {
    c.save()
    c.globalAlpha *= chega(pr(t, 0, 0.6))
    caixa(c, 0, 0, W, H, 0, X.k.cores.fundo)
    aurora(c, X, 0, 0, W, H, t, X.n)
    texturizar(c, 'grao', 0, 0, W, H, 1)
    c.restore()
  },
  rabisco: (X, W, H) => (c, t) => {
    const k = chega(pr(t, 0, 0.45))
    c.save()
    c.translate(W / 2, H + (1 - k) * H * 0.2)
    c.rotate((1 - k) * 0.09)
    c.translate(-W / 2, -H)
    c.globalAlpha *= cl(t * 6)
    caixa(c, -80, -80, W + 160, H + 160, 0, X.k.cores.fundo)
    malha(c, X.k.textura === 'grade' ? 'grade' : 'pautado', -80, 0, W + 160, H + 80, 62, alfa(X.k.cores.extra, 0.24))
    texturizar(c, 'papel', -80, -80, W + 160, H + 160, 0.6)
    c.restore()
    const n = X.n + (Math.floor(t * 5) % 3) * 5
    const m = Math.min(W, H)
    c.lineCap = c.lineJoin = 'round'
    c.lineWidth = 6
    ;[[0.13, 0.22], [0.87, 0.2], [0.14, 0.8], [0.87, 0.79]].forEach(([fx, fy], i) => {
      const u = vai(pr(t, 0.4 + i * 0.12, 0.5))
      if (u <= 0) return
      const [x, y, R] = [W * fx, H * fy, m * 0.075]
      c.strokeStyle = [X.k.cores.destaque, X.k.cores.extra, X.k.cores.extra, X.k.cores.destaque][i]
      const pts: [number, number][] =
        i === 0
          ? Array.from({ length: 6 }, (_, j): [number, number] => [x + Math.cos(-1.57 + j * 2.513) * R + treme(n + j) * 2, y + Math.sin(-1.57 + j * 2.513) * R + treme(n + j + 9) * 2])
          : i === 1
            ? volta(x, y, R, R * 0.86, n, 2.6).map(([a, b], j): [number, number] => [x + (a - x) * (1 - j / 60), y + (b - y) * (1 - j / 60)])
            : i === 2
              ? Array.from({ length: 34 }, (_, j): [number, number] => [x - R * 1.3 + j * R * 0.08, y + Math.sin(j * 0.9) * R * 0.3 + treme(n + j)])
              : [...risco(x - R, y - R * 0.6, x + R, y + R * 0.7, n, 3), ...risco(x + R, y + R * 0.7, x + R * 0.3, y + R * 0.75, n + 2, 1), ...risco(x + R, y + R * 0.7, x + R * 0.9, y - R * 0.05, n + 4, 1)]
      linhaAte(c, pts, u)
      c.stroke()
    })
  },
  nada: (X, W, H) => (c, t) => {
    caixa(c, 0, 0, W, H, 0, alfa(X.k.cores.fundo, chega(pr(t, 0, 0.7))))
    const f = freia(pr(t, 0.4, 1.3))
    const g = Math.min(W, H) * 0.1
    for (const y of [g, H - g]) {
      const w = (W - g * 2) * f
      c.fillStyle = degrade(c, (W - w) / 2, 0, (W + w) / 2, 0, [alfa(X.k.cores.destaque, 0), alfa(X.k.cores.destaque, 0.9), alfa(X.k.cores.destaque, 0)])
      c.fillRect((W - w) / 2, y - 1.2, w, 2.4)
    }
  },
  listras: (X, W, H) => (c, t) => {
    const k = chega(pr(t, 0, 0.4))
    caixa(c, 0, H * (1 - k), W, H, 0, X.k.cores.fundo)
    const R = Math.min(W, H)
    c.save()
    arcos(c, X, W, H, R * 0.5, t - 0.2)
    c.translate(W, H)
    c.rotate(Math.PI)
    arcos(c, X, W, H, R * 0.5, t - 0.3)
    c.restore()
    c.save()
    c.beginPath()
    c.rect(0, H * (1 - k), W, H)
    c.clip()
    texturizar(c, 'grao', 0, 0, W, H, 0.8)
    c.restore()
  },
  janela: (X, W, H) => (c, t) => {
    const q = 60
    // a tela acende por quadradinhos
    const [nx, ny] = [Math.ceil(W / q), Math.ceil(H / q)]
    const u = pr(t, 0, 0.5)
    c.fillStyle = X.k.cores.extra
    if (u >= 1) c.fillRect(0, 0, W, H)
    else for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) if (acaso(a * 7.3 + b * 13.1) * 0.6 + (a + b) / (nx + ny) * 0.4 < u) c.fillRect(a * q, b * q, q + 1, q + 1)
    if (u < 1) return
    malha(c, 'grade', 0, 0, W, H, q, alfa(X.k.cores.fundo, 0.3))
    // a barra de tarefas
    const h = 62 * X.e
    caixa(c, 0, H - h, W, h, 0, X.k.cores.fundo)
    caixa(c, 0, H - h - 4, W, 4, 0, X.k.cores.tinta)
    caixa(c, 16, H - h + 12, 150 * X.e, h - 24, 0, X.k.cores.destaque)
    c.strokeStyle = X.k.cores.tinta
    c.lineWidth = 4
    c.strokeRect(16, H - h + 12, 150 * X.e, h - 24)
  },
}
/** A tela cheia: o fundo do kit, o título e o subtítulo no meio dela. */
export function telaCheia(X: Ctx, tit: string | undefined, sub: string | undefined): Peca {
  const { w: W, h: H } = X.Q
  const { k, e } = X
  const E = X.nu ? undefined : estiloDe(k.placa)
  const fundo = X.nu ? null : (E?.fundo ?? FUNDOS[X.p])(X, W, H)
  const enfeite = X.nu ? null : noFundo(X, W, H, 1)
  const Y: Ctx = { ...X, solto: X.nu, c: noTom(X, 'fundo').c }
  const larg = W * (X.v ? 0.84 : 0.66)
  const d = 0.5
  const T = titulo(Y, tit, { d, px: (X.v ? 140 : 188) * (k.placa === 'nada' ? 0.72 : 1), larg, linhas: 3, alinha: 'centro' })
  const S = texto(Y, sub, { papel: 'texto', px: 44 * e, larg, linhas: 2, d: (T?.fim ?? d) - 0.1, alinha: 'centro', cor: Y.c.suave, ent: k.entrada === 'mascara' || k.entrada === 'escreve' || k.entrada === 'digita' ? undefined : 'sobe' })
  let meio: Peca
  if (E) meio = E.naPlaca ? cartao(X, pilha([T, 18 * e, S], 'centro'), { d: d - 0.22, al: 'centro', pad: [56 * e, 84 * e] }) : pilha([T, 26 * e, S], 'centro')
  else if (k.placa === 'contorno') meio = pilha([T && cartao(X, T, { d: d - 0.12, tom: 'fundo', giro: -0.02, pad: [44 * e, 64 * e] }), 34 * e, S && cartao(X, texto(noTom(X, 'destaque'), sub, { papel: 'texto', px: 40 * e, larg, linhas: 2, d: d + 0.45, ent: 'sobe' })!, { d: d + 0.3, tom: 'destaque', porte: 'medio', n: 2, giro: 0.015 })], 'centro')
  else if (k.placa === 'papel') {
    const Z = noTom(X, 'destaque')
    meio = pilha([T && cartao(X, titulo(X, tit, { d: d + 0.05, px: X.v ? 130 : 176, larg, linhas: 3, alinha: 'centro' })!, { d: d - 0.08, giro: -0.015, pad: [30 * e, 60 * e] }), -8, S && cartao(X, texto(Z, sub, { papel: 'texto', px: 42 * e, larg, linhas: 2, d: d + 0.5, ent: 'corte' })!, { d: d + 0.42, tom: 'destaque', porte: 'medio', n: 3, giro: 0.02 })], 'centro')
  } else if (k.placa === 'janela') {
    meio = cartao(X, pilha([T, 20 * e, S], 'centro'), { d: d - 0.05, barra: 'fim.exe', pad: [56 * e, 80 * e] })
  } else if (k.placa === 'vidro') {
    meio = cartao(X, pilha([T, 16 * e, S], 'centro'), { d: d - 0.3, al: 'centro', pad: [64 * e, 96 * e] })
  } else if (k.placa === 'faixa') {
    const f = S && cartao(X, texto(noTom(X, 'destaque'), sub, { papel: 'texto', px: 46 * e, larg, linhas: 2, d: d + 0.42 })!, { d: d + 0.24, tom: 'destaque', porte: 'medio' })
    meio = pilha([T, 26 * e, f], 'centro')
    // o título em contorno passa por trás, em linhas
    const eco = tit ? soletra(X, tit.replace(/\*/g, ''), 210, 9999) : null
    if (eco) {
      const m0 = meio
      meio = {
        ...m0,
        des(c, x, y, t) {
          // (junto com a fala, ele espera o título ser dito)
          const a = chega(pr(t, X.dito ? (T?.fim ?? 0.45) : 0.45, 0.6))
          if (a > 0) {
            const lin = eco.B.cap * 1.24
            const passo = eco.w + 90
            c.save()
            comLetra(c, eco.B.font, eco.B.esp)
            c.strokeStyle = alfa(k.cores.tinta, 0.13 * a)
            c.lineWidth = 2.6
            const vel = Math.floor(t * VIVO_FPS) / VIVO_FPS
            for (let i = 0; i * lin < H + lin; i++) for (let j = -1; j * passo < W + passo; j++) riscar(c, tit!.replace(/\*/g, '').toLocaleUpperCase(X.idioma ?? 'pt-BR'), j * passo + (i % 2 ? 1 : -1) * vel * 26 - (i % 2) * passo * 0.4, i * lin + eco.B.cap * 0.6)
            c.restore()
          }
          m0.des(c, x, y, t)
        },
      }
    }
  } else if (k.placa === 'nada') {
    meio = pilha([T, 30 * e, S], 'centro')
  } else if (k.placa === 'linhas') {
    meio = pilha([T, 26 * e, peca(120 * e, 3, d + 1, (c, x, y, t) => { const u = freia(pr(t, d + 0.4, 0.6)); caixa(c, x + 60 * e * (1 - u), y, 120 * e * u, 3, 0, k.cores.destaque) }), 24 * e, S], 'centro')
  } else meio = pilha([T, 22 * e, S], 'centro')
  return {
    w: W, h: H, fim: Math.max(meio.fim, 1.2), sons: [[0, 'entra', 0.8], ...meio.sons, [Math.max(0.9, d + 0.4), 'fim']],
    des(c, x, y, t) {
      c.save()
      c.translate(x, y)
      fundo?.(c, t)
      enfeite?.(c, t)
      meio.des(c, (W - meio.w) / 2, (H - meio.h) / 2, t)
      c.restore()
    },
  }
}
