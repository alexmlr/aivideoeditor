// Os números que chegam contando e os gráficos (barra, anel, colunas e linha), do jeito do kit.
import { daDireita, escreverValor, numerosBR, pontuacaoDe, type Pontuacao } from '../core/escritas'
import { alfa, mistura } from '../core/kits'
import { chaveDito } from '../core/motion'
import { acaso, caixa, chega, cl, curvaPor, degrade, disco, freia, inclinada, linhaAte, mancha, mola, pontoEm, pr, risco, rr, treme, vai, volta, type C, type Cor } from './motionBase'
import { acaba, acabar, compor, destaca, letras, metalica, moMed, semSombra, sombra, type Ctx } from './motionEscrita'
import { redondo, porDentro } from './motionEstilo'
import { ditoEm, miudo, naHora, peca, texto, type Peca, type Som } from './motionPecas'
import { contornoMao } from './motionPlacas'

/** Um traço aceso: o brilho em volta e o miolo claro. */
function aceso(c: C, cor: string, lw: number, traca: () => void) {
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.strokeStyle = cor
  c.lineWidth = lw
  sombra(c, alfa(cor, 0.95), lw * 2.6)
  traca()
  c.stroke()
  semSombra(c)
  c.strokeStyle = mistura(cor, '#ffffff', 0.72)
  c.lineWidth = lw * 0.42
  c.stroke()
  c.restore()
}
/** Um retângulo hachurado, com um contorno fino. */
function hachurado(c: C, x: number, y: number, w: number, h: number, cor: string, passo = 9) {
  if (w <= 0 || h <= 0) return
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  c.strokeStyle = cor
  c.lineWidth = 2
  c.beginPath()
  for (let i = -h; i < w; i += passo) {
    c.moveTo(x + i, y + h)
    c.lineTo(x + i + h, y)
  }
  c.stroke()
  c.lineWidth = 4
  c.strokeRect(x, y, w, h)
  c.restore()
}
interface Numero {
  antes: string
  depois: string
  v: number
  casas: number
  mil: boolean
}
/** "R$ 1.250,50/mês" → o que vem antes, o valor, as casas e o que vem depois. */
export function lerNumero(s: string): Numero | null {
  const m = String(s).match(/^(\D*?)(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)(.*)$/s)
  if (!m) return null
  const mil = /\.\d{3}/.test(m[2])
  const v = parseFloat(mil ? m[2].replace(/\./g, '').replace(',', '.') : m[2].replace(',', '.'))
  return { antes: m[1], depois: m[3], v, casas: (m[2].match(/[.,](\d+)$/)?.[1] ?? '').length * (mil && !m[2].includes(',') ? 0 : 1), mil }
}
/** O número escrito do jeito que veio (1.250,50) ou, num motion traduzido, com a pontuação do texto dele. */
export function escreverNumero(n: Numero, v: number, idioma?: string, p?: Pontuacao): string {
  if (idioma) return escreverValor(v, n.casas, n.mil, idioma, p)
  const [a, b] = v.toFixed(n.casas).split('.')
  return (n.mil ? a.replace(/\B(?=(\d{3})+$)/g, '.') : a) + (b ? ',' + b : '')
}
/** A parte de 0 a 100 de "75%", "3 de 4" ou "0,8". */
export function fracao(s: string | undefined): number {
  const m = String(s ?? '').match(/(\d+(?:[.,]\d+)?)\s*(?:de|\/)\s*(\d+(?:[.,]\d+)?)/)
  const f = (x: string) => parseFloat(x.replace(',', '.'))
  if (m && f(m[2]) > 0) return cl(f(m[1]) / f(m[2]))
  const n = lerNumero(String(s ?? ''))
  if (!n) return 1
  return cl(n.v <= 1 && n.casas ? n.v : n.v / 100)
}
/** Quanto a contagem leva (s). */
const CONTA = 1
/** Um número grande que chega contando (ou girando, ou se decifrando), com o que vem antes e depois menor. */
export function numero(X: Ctx, s: string | undefined, op: { d: number; px: number; larg?: number; cor?: Cor; papel?: 'titulo' | 'texto' | 'detalhe'; peso?: number; menor?: number; quando?: number[] | null }): Peca | null {
  const bruto = String(s ?? '').replace(/\*/g, '').trim()
  if (!bruto) return null
  // (junto com a fala, ele começa a contar quando começa a ser dito)
  const quando = op.quando === undefined ? X.dito?.[chaveDito(bruto)] : op.quando
  const o = { ...op, d: Math.max(op.d, quando?.[0] ?? 0) }
  const N = lerNumero(X.idioma ? numerosBR(bruto, X.idioma) : bruto)
  const pontos = X.idioma ? pontuacaoDe(bruto, X.idioma) : undefined
  const papel = o.papel ?? 'titulo'
  const cor = o.cor ?? X.c.tinta
  if (!N || N.antes.length > 6 || N.depois.length > 12) return texto(X, bruto, { papel, px: o.px * 0.62, larg: o.larg ?? X.L, linhas: 2, d: op.d, quando, cor, peso: o.peso })
  // (em árabe e hebraico, o que vem depois do número fica à esquerda dele)
  if (daDireita(N.antes + N.depois)) [N.antes, N.depois] = [N.depois, N.antes]
  const { k } = X
  const parte = (z: string, px: number) => (z ? texto(X, z.trim(), { papel, px, larg: 9999, linhas: 1, d: o.d + 0.1, quando: null, cor, ent: 'sobe', peso: o.peso }) : null)
  const monta = (px: number) => {
    const cheio = escreverNumero(N, N.v, X.idioma, pontos)
    const B = compor(X, cheio, { papel, px, larg: 9999, linhas: 1, d: o.d, peso: o.peso })
    const pct = /^\s*%/.test(N.depois)
    const a = parte(N.antes, px * (o.menor ?? 0.5))
    const b = parte(N.depois, px * (pct ? 0.62 : (o.menor ?? 0.46)))
    const g = px * 0.09
    return { cheio, B, a, b, pct, g, w: (a ? a.w + g : 0) + B.w + (b ? b.w + g * (pct ? 0.6 : 1.6) : 0) }
  }
  let q = monta(o.px)
  if (o.larg && q.w > o.larg) q = monta((o.px * o.larg) / q.w)
  const { B, a, b, pct, g, cheio } = q
  const h0 = B.cap * 1.34
  let h = h0
  const L = CONTA
  const digitos = [...cheio]
  // onde fica cada algarismo no número pronto
  const xs: number[] = []
  {
    const m = B
    const med = moMed()
    med.font = m.font
    med.letterSpacing = m.esp + 'px'
    digitos.forEach((_, i) => xs.push(i ? med.measureText(digitos.slice(0, i).join('')).width : 0))
    xs.push(B.w)
    // (em algumas fontes o 3, o 5 e o 9 descem da linha)
    const desce = med.measureText(cheio.replace(/[.,]/g, '')).actualBoundingBoxDescent
    if (desce > B.px * 0.06) h += desce
  }
  const jeito = k.entrada === 'embaralha' ? 'decifra' : k.entrada === 'corte' || k.entrada === 'digita' || k.entrada === 'escreve' ? 'passos' : k.entrada === 'estica' || k.entrada === 'mola' ? 'conta' : 'gira'
  const sons: Som[] = Array.from({ length: 9 }, (_, i): Som => [o.d + 0.05 + (i * L * 0.8) / 9, 'tique', 1 + i * 0.05])
  return naHora(X, {
    w: q.w, h, fim: o.d + L + 0.1, sons: [...sons, [o.d + L - 0.02, 'fim']],
    des(c, x, y, t) {
      if (t < o.d) return
      const u = pr(t, o.d, L)
      const yb = y + (h0 + B.cap) / 2
      a?.des(c, x, yb - B.cap - (a.h - B.cap * 0.5) / 2 + B.cap * 0.06, t)
      const x0 = x + (a ? a.w + g : 0)
      c.save()
      c.font = B.font
      c.letterSpacing = '0px'
      c.textBaseline = 'alphabetic'
      c.textAlign = 'center'
      c.fillStyle = cor
      const com = acaba(X, papel === 'titulo', cor)
      if (!com) destaca(c, X, B.px * 0.2, cor)
      if (com && k.acabamento === 'metal') c.fillStyle = metalica(c, X, cor, yb, B.cap)
      // o mesmo desenho, antes, em cada passada do acabamento
      const comAcabamento = (des: () => void) => {
        if (com)
          acabar(c, X, B.px, cor, (dx, dy) => {
            c.save()
            c.translate(dx, dy)
            des()
            c.restore()
          })
        des()
      }
      if (u >= 1) {
        c.textAlign = 'left'
        c.letterSpacing = B.esp + 'px'
        comAcabamento(() => letras(c, cheio, x0, yb))
      } else if (jeito === 'gira') {
        // cada algarismo é uma roda: as da direita dão mais voltas
        c.beginPath()
        c.rect(x0 - B.px * 0.1, yb - B.cap * 1.16, B.w + B.px * 0.2, B.cap * 1.34 + h - h0)
        c.clip()
        c.globalAlpha *= cl(u * 5)
        const nd = digitos.filter((z) => /\d/.test(z)).length
        const rodas = () => {
        let j = 0
        digitos.forEach((z, i) => {
          const cx = x0 + (xs[i] + xs[i + 1]) / 2
          if (!/\d/.test(z)) return letras(c, z, cx, yb)
          const e = freia(cl((u - (j * 0.16) / nd) / (1 - 0.16)))
          j++
          const pos = (+z + 10 * (nd > 1 ? 1 + (j > 1 ? 1 : 0) : 1)) * e
          const passo = B.cap * 1.5
          const base = Math.floor(pos)
          for (let d = 0; d <= 1; d++) letras(c, String((base + d) % 10), cx, yb + (d - pos + base) * passo)
        })
        }
        comAcabamento(rodas)
      } else {
        const v = jeito === 'passos' ? Math.round(chega(u) * 8) / 8 : chega(u)
        let z = escreverNumero(N, N.v * v, X.idioma, pontos)
        if (jeito === 'decifra') z = digitos.map((d, i) => (/\d/.test(d) && u < 0.35 + (i / digitos.length) * 0.6 ? String(Math.floor(acaso(i * 9 + Math.floor(t * 20)) * 10)) : d)).join('')
        c.globalAlpha *= cl(u * 6)
        const m = jeito === 'conta' ? 1 + 0.16 * Math.sin(Math.PI * cl((u - 0.8) / 0.2)) : 1
        c.translate(x0 + B.w / 2, yb - B.cap / 2)
        c.scale(m, m)
        comAcabamento(() => letras(c, z, 0, B.cap / 2))
      }
      c.restore()
      if (b) b.des(c, x0 + B.w + g * (pct ? 0.6 : 1.6), pct ? yb - B.cap - (b.h - B.cap * 0.62) / 2 : yb - B.cap * 0.46 - (b.h - B.cap * 0.46) / 2, t)
    },
  }, o.d)
}

// ---------- gráficos ----------
/** Uma barra de progresso até p (0 a 1). */
export function barra(X: Ctx, p: number, w: number, h: number, o: { d: number; L?: number; cor?: string; trilho?: boolean }): Peca {
  const { k, c: K } = X
  const L = o.L ?? 1
  const cor = o.cor ?? K.destaque
  const n = X.n + w + o.d
  return naHora(X, peca(w, h, o.d + L, (c, x, y, t) => {
    const u = pr(t, o.d, L)
    if (t < o.d - 0.2) return
    const a = cl((t - o.d + 0.2) / 0.25)
    const f = p * chega(u)
    c.save()
    switch (k.grafico) {
      case 'macio': {
        if (o.trilho !== false) caixa(c, x, y, w * freia(a), h, h / 2, alfa(K.tinta, 0.13))
        if (f <= 0) break
        const W = Math.max(h, w * f)
        const cs = o.cor ? [cor, cor] : X.p === 'solida' ? [cor, mistura(cor, K.tinta, 0.12)] : K.grad
        const c2 = cs[cs.length - 1]
        caixa(c, x, y, W, h, h / 2, degrade(c, x, 0, x + Math.max(W, 1), 0, cs))
        // o brilho na ponta enquanto anda
        if (u < 1) mancha(c, x + W - h / 2, y + h / 2, h * 1.5, c2, 0.5 * (1 - u))
        break
      }
      case 'blocos': {
        if (k.traco >= 4) {
          // caixa cheia, com contorno grosso
          caixa(c, x, y, w, h, Math.min(k.raio * 0.6, h / 2), k.cores.fundo === K.fundo ? '#ffffff' : k.cores.fundo)
          c.save()
          rr(c, x, y, w, h, Math.min(k.raio * 0.6, h / 2))
          c.clip()
          if (X.p === 'janela') {
            const q = Math.floor(w / (h * 0.62))
            for (let i = 0; i < q; i++) if ((i + 0.5) / q <= f) caixa(c, x + (w * i) / q + 4, y + 7, w / q - 6, h - 14, 0, cor)
          } else {
            caixa(c, x, y, w * f, h, 0, cor)
            if (f > 0) caixa(c, x + w * f - k.traco / 2, y, k.traco, h, 0, k.cores.tinta)
          }
          c.restore()
          rr(c, x, y, w, h, Math.min(k.raio * 0.6, h / 2))
          c.strokeStyle = k.cores.tinta
          c.lineWidth = k.traco * 0.8
          c.stroke()
        } else {
          // segmentos que acendem um a um
          const q = Math.max(8, Math.round(w / 26))
          const inc = X.p === 'faixa' ? h * 0.12 : 0
          for (let i = 0; i < q; i++) {
            const on = (i + 0.5) / q <= f
            const bx = x + (w * i) / q
            c.fillStyle = on ? cor : alfa(K.tinta, 0.16 * a)
            if (inc) {
              inclinada(c, bx, y, w / q - 7, h, inc)
              c.fill()
            } else c.fillRect(bx, y, w / q - 6, h)
          }
        }
        break
      }
      case 'fino': {
        const m = y + h / 2
        caixa(c, x, m - 0.9, w * freia(a), 1.8, 0, alfa(K.tinta, 0.4))
        for (let i = 0; i <= 10; i++) if (i / 10 <= a) caixa(c, x + (w * i) / 10 - 0.8, m + 7, 1.6, i % 5 ? 7 : 13, 0, alfa(K.tinta, 0.4))
        caixa(c, x, m - 3.5, w * f, 7, 0, o.cor ?? K.realce)
        disco(c, x + w * f, m, 10 * chega(u * 4), o.cor ?? K.realce)
        disco(c, x + w * f, m, 4.4 * chega(u * 4), K.fundo)
        break
      }
      case 'rabisco': {
        const s = n + (Math.floor(t * 5) % 3) * 3
        c.save()
        c.beginPath()
        c.rect(x, y + 2, w * f, h - 4)
        c.clip()
        c.strokeStyle = cor
        c.lineWidth = 5
        c.lineCap = 'round'
        c.beginPath()
        for (let i = -h; i < w; i += 11) {
          c.moveTo(x + i + treme(s + i) * 2, y + h)
          c.lineTo(x + i + h * 0.9 + treme(s + i + 1) * 2, y)
        }
        c.stroke()
        c.restore()
        contornoMao(c, X, x, y, w, h, a, n, t, k.cores.tinta, 3.4)
        break
      }
      case 'listrado': {
        caixa(c, x, y, w * freia(a), h, h / 2, alfa(K.tinta, 0.14))
        if (f <= 0) break
        const W = Math.max(h, w * f)
        c.save()
        rr(c, x, y, W, h, h / 2)
        c.clip()
        caixa(c, x, y, W, h, 0, cor)
        c.fillStyle = K.destaque2
        for (let i = -h; i < W + h; i += h * 1.1) {
          c.beginPath()
          c.moveTo(x + i, y + h)
          c.lineTo(x + i + h * 0.5, y + h)
          c.lineTo(x + i + h * 1.1, y)
          c.lineTo(x + i + h * 0.6, y)
          c.fill()
        }
        c.restore()
        break
      }
      case 'neon': {
        const m = y + h / 2
        const g = Math.min(11, h * 0.36)
        c.lineCap = 'round'
        c.strokeStyle = alfa(K.tinta, 0.2 * a)
        c.lineWidth = g
        c.beginPath()
        c.moveTo(x + g / 2, m)
        c.lineTo(x + w - g / 2, m)
        c.stroke()
        if (f > 0)
          aceso(c, o.cor ?? K.realce, g, () => {
            c.beginPath()
            c.moveTo(x + g / 2, m)
            c.lineTo(x + Math.max(g, w * f - g / 2), m)
          })
        break
      }
      case 'pontos': {
        const passo = Math.max(16, h * 0.62)
        const q = Math.max(6, Math.floor(w / passo))
        const R = Math.min(passo, h) * 0.36
        for (let i = 0; i < q; i++) {
          const v = cl(f * q - i)
          const cx = x + (w * (i + 0.5)) / q
          disco(c, cx, y + h / 2, R * 0.62, alfa(K.tinta, 0.2 * a))
          disco(c, cx, y + h / 2, R * mola(v, 2), o.cor ?? K.realce)
        }
        break
      }
      case 'hachura': {
        caixa(c, x, y + h - 2, w * freia(a), 2, 0, alfa(K.tinta, 0.55))
        hachurado(c, x, y, w * f, h, o.cor ?? K.realce)
        break
      }
      case 'relevo': {
        c.translate(x, y)
        const p0 = redondo(w * freia(a), h, h / 2)
        c.fillStyle = mistura(K.fundo, K.escuro ? '#000000' : '#7d8aa5', K.escuro ? 0.28 : 0.16)
        c.fill(p0)
        porDentro(c, p0, 'rgba(20,30,60,.4)', 8, 0, 4)
        if (f > 0) {
          const W = Math.max(h - 8, (w - 8) * f)
          const p1 = redondo(W, h - 8, h / 2, 4, 4)
          c.save()
          sombra(c, 'rgba(20,30,60,.35)', 6, 0, 3)
          c.fillStyle = cor
          c.fill(p1)
          c.restore()
          porDentro(c, p1, 'rgba(255,255,255,.55)', 4, 0, 3)
        }
        break
      }
    }
    c.restore()
  }, [[o.d, 'sobe']]), o.d - 0.1)
}
/** Um anel até p (0 a 1), com o que vai no meio dele. */
export function anel(X: Ctx, p: number, R: number, o: { d: number; L?: number; meio?: Peca | null }): Peca {
  const { k, c: K } = X
  const L = o.L ?? 1.1
  const g = { macio: R * 0.2, blocos: R * 0.22, fino: 5, rabisco: 5, listrado: R * 0.24, neon: R * 0.1, pontos: R * 0.17, hachura: R * 0.2, relevo: R * 0.24 }[k.grafico]
  const r = R - g / 2 - (k.traco >= 4 ? 3 : 0)
  const A = -Math.PI / 2
  return naHora(X, {
    ...peca(R * 2, R * 2, Math.max(o.d + L, o.meio?.fim ?? 0), (c, x, y, t) => {
      const a = cl((t - o.d + 0.15) / 0.3)
      if (a <= 0) return
      const [cx, cy] = [x + R, y + R]
      const f = p * vai(pr(t, o.d, L))
      const arco = (raio: number, de: number, ate: number, cor: Cor, lw: number, ponta: CanvasLineCap = 'butt') => {
        if (ate <= de) return
        c.beginPath()
        c.arc(cx, cy, raio, A + de * Math.PI * 2, A + ate * Math.PI * 2)
        c.strokeStyle = cor
        c.lineWidth = lw
        c.lineCap = ponta
        c.stroke()
      }
      c.save()
      if (k.grafico === 'macio') {
        arco(r, 0, 1, alfa(K.tinta, 0.13 * a), g)
        if (f > 0) {
          const cg = c.createConicGradient(A - 0.12, cx, cy)
          const cs = X.p === 'solida' ? [K.destaque, mistura(K.destaque, K.tinta, 0.12)] : K.grad
          const ate = Math.max(0.05, Math.min(0.97, p))
          cs.forEach((z, i) => cg.addColorStop((ate * i) / (cs.length - 1), z))
          cg.addColorStop(1, K.destaque)
          arco(r, 0, f, cg, g, 'round')
        }
      } else if (k.grafico === 'blocos') {
        if (k.traco >= 4) {
          disco(c, cx, cy, R - 2, k.cores.tinta)
          arco(r, 0, 1, '#ffffff', g - k.traco)
          arco(r, 0, f, K.destaque, g - k.traco)
          disco(c, cx, cy, r - g / 2, k.cores.tinta)
          disco(c, cx, cy, r - g / 2 - k.traco * 0.8, K.fundo)
        } else {
          const q = 40
          for (let i = 0; i < q; i++) arco(r, i / q + 0.004, (i + 0.72) / q, (i + 0.5) / q <= f ? K.destaque : alfa(K.tinta, 0.17 * a), g)
        }
      } else if (k.grafico === 'fino') {
        arco(r, 0, 1, alfa(K.tinta, 0.3 * a), 1.8)
        arco(r, 0, f, K.realce, 7)
        const fx = A + f * Math.PI * 2
        disco(c, cx + Math.cos(fx) * r, cy + Math.sin(fx) * r, 10, K.realce)
      } else if (k.grafico === 'rabisco') {
        const s = X.n + (Math.floor(t * 5) % 3) * 3
        c.lineCap = 'round'
        c.strokeStyle = alfa(K.tinta, 0.3)
        c.lineWidth = 3
        linhaAte(c, volta(cx, cy, r, r, s, 1.02), a)
        c.stroke()
        c.strokeStyle = K.realce
        c.lineWidth = 4
        for (let j = 0; j < 3; j++) {
          linhaAte(c, volta(cx, cy, r - 6 + j * 6, r - 6 + j * 6, s + j * 9, 1).slice(0, 46), f)
          c.stroke()
        }
      } else if (k.grafico === 'neon') {
        arco(r, 0, 1, alfa(K.tinta, 0.16 * a), g)
        if (f > 0) aceso(c, K.realce, g, () => (c.beginPath(), c.arc(cx, cy, r, A, A + f * Math.PI * 2)))
      } else if (k.grafico === 'pontos') {
        const q = 24
        for (let i = 0; i < q; i++) {
          const z = A + ((i + 0.5) / q) * Math.PI * 2
          const [px, py] = [cx + Math.cos(z) * r, cy + Math.sin(z) * r]
          disco(c, px, py, g * 0.22, alfa(K.tinta, 0.22 * a))
          disco(c, px, py, g * 0.5 * mola(cl(f * q - i), 2), K.realce)
        }
      } else if (k.grafico === 'hachura') {
        // tracinhos radiais, como os de um mostrador
        const q = 72
        c.lineCap = 'butt'
        for (let i = 0; i < q; i++) {
          const z = A + ((i + 0.5) / q) * Math.PI * 2
          const on = (i + 0.5) / q <= f
          const de = on ? R - g : R - g * (i % 6 ? 0.42 : 0.7)
          c.beginPath()
          c.moveTo(cx + Math.cos(z) * de, cy + Math.sin(z) * de)
          c.lineTo(cx + Math.cos(z) * R, cy + Math.sin(z) * R)
          c.strokeStyle = on ? K.realce : alfa(K.tinta, 0.34 * a)
          c.lineWidth = on ? 4 : 2
          c.stroke()
        }
      } else if (k.grafico === 'relevo') {
        c.save()
        c.globalAlpha *= a
        sombra(c, 'rgba(20,30,60,.3)', 12, 5, 6)
        disco(c, cx, cy, R - 4, K.fundo)
        sombra(c, K.escuro ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.95)', 12, -5, -6)
        disco(c, cx, cy, R - 4, K.fundo)
        c.restore()
        arco(r - 2, 0, 1, mistura(K.fundo, K.escuro ? '#000000' : '#7d8aa5', 0.16), g * 0.72)
        arco(r - 2, 0, f, K.realce, g * 0.56, 'round')
      } else {
        const cs = [K.destaque, K.destaque2, k.cores.extra]
        cs.forEach((cor, i) => {
          const w = g / 3
          arco(r + g / 2 - w * (i + 0.5), 0, 1, alfa(K.tinta, 0.1 * a), w - 1)
          arco(r + g / 2 - w * (i + 0.5), 0, p * vai(pr(t, o.d + i * 0.08, L - 0.16)), cor, w - 1, 'round')
        })
      }
      c.restore()
      o.meio?.des(c, cx - o.meio.w / 2, cy - o.meio.h / 2, t)
    }),
    sons: [[o.d, 'sobe'], ...(o.meio?.sons.filter((s) => s[1] !== 'tique') ?? [])],
  }, o.d)
}
export interface Dado {
  nome: string
  v: number
  /** O valor como foi escrito. */
  s: string
}
/** "Loja: 32" por linha. Sem valor, conta como 0. Num motion traduzido, os valores são os do texto original (`de`). */
export function lerDados(s: string | undefined, max = 6, de?: string): Dado[] {
  if (de != null) {
    const vs = lerDados(de, max)
    return lerDados(s, max).map((z, i) => ({ ...z, v: vs[i]?.v ?? z.v }))
  }
  return String(s ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, max)
    .map((l) => {
      const m = l.match(/^(.*?)\s*[:=–-]\s*([^:]*\d[^:]*)$/) ?? l.match(/^(.*?)\s+((?:R\$\s*)?\d[\d.,]*\s*(?:%|mil|milhões)?)$/)
      const v = m ? lerNumero(m[2]) : null
      const vezes = m && /mil\b/i.test(m[2]) ? 1e3 : m && /milh/i.test(m[2]) ? 1e6 : 1
      return { nome: (m ? m[1] : l).trim(), v: v ? v.v * vezes : 0, s: m ? m[2].trim() : '' }
    })
}
/** Quando o nome e o valor de cada dado são ditos. */
interface HoraDado {
  nome: number[] | null
  valor: number[] | null
  /** Quando o valor aparece (s). */
  v: number
}
export function horaDados(X: Ctx, itens: string | undefined, ds: Dado[]): HoraDado[] | null {
  if (!X.dito) return null
  const ls = String(itens ?? '').split('\n').map((l) => l.trim()).filter(Boolean)
  return ds.map((z, i) => {
    const nome = ditoEm(X, ls[i], z.nome) ?? null
    const valor = ditoEm(X, ls[i], z.s, true) ?? null
    return { nome, valor, v: valor?.[0] ?? nome?.[0] ?? 0 }
  })
}
/** Quando um gráfico começa a aparecer: um pouco antes do primeiro dado. */
export const comecoDados = (H: HoraDado[] | null, d: number) => (H?.length ? Math.max(0.3, Math.min(...H.map((z) => Math.min(z.v, z.nome?.[0] ?? z.v))) - 0.2) : d)
/** Os nomes embaixo de um gráfico. Se algum só coubesse miudinho, eles vão em duas fileiras, um em cada uma, com quase o dobro da largura. */
function nomesEmbaixo(X: Ctx, ds: Dado[], w: number, o: { larg: number; px: number; meio: (i: number) => number; d: (i: number) => number; H?: HoraDado[] | null }): Pick<Peca, 'h' | 'des'> {
  const [vao, fora] = [12 * X.e, 22 * X.e]
  const faz = (larg: number, z = 1) => ds.map((x, i) => miudo(X, x.nome, { d: o.d(i), larg, linhas: 1, ate: 3, px: o.px * z, min: 0.8, alinha: 'centro', quando: o.H ? o.H[i].nome : null }))
  const menor = () => Math.min(1, ...ps.map((p) => p?.coube ?? 1))
  let ps = faz(o.larg)
  let larg = o.larg
  const duas = ds.length > 2 && (menor() < 0.78 || ps.some((p) => p && (p.w > larg + 1 || p.linhas! > 2)))
  const porFila = Math.ceil(ds.length / 2)
  if (duas) ps = faz((larg = Math.min(o.larg * 1.9, (w + fora * 2 - vao * (porFila - 1)) / porFila)))
  // (os nomes têm todos o mesmo tamanho; só o que não caberia nem assim fica menor)
  if (menor() < 1) ps = faz(larg, Math.max(0.74, menor()))
  const alto = (k: number) => Math.max(0, ...ps.map((p, i) => (i % 2 === k ? (p?.h ?? 0) : 0)))
  const y2 = duas ? alto(0) + 3 * X.e : 0
  // cada um embaixo do dado dele, sem encostar nos vizinhos da fileira nem sair da placa
  const xs = ps.map((p, i) => o.meio(i) - (p?.w ?? 0) / 2)
  for (const k of duas ? [0, 1] : [0]) {
    const ix = ps.map((_, i) => i).filter((i) => ps[i] && (!duas || i % 2 === k))
    let livre = -fora
    for (const i of ix) livre = (xs[i] = Math.max(xs[i], livre)) + ps[i]!.w + vao
    livre = w + fora
    for (const i of ix.reverse()) livre = (xs[i] = Math.min(xs[i], livre - ps[i]!.w)) - vao
  }
  return { h: duas ? y2 + alto(1) : Math.max(alto(0), alto(1)), des: (c, x, y, t) => ps.forEach((p, i) => p?.des(c, x + xs[i], y + (i % 2 ? y2 : 0), t)) }
}
/** Colunas lado a lado; a maior leva a cor de destaque. */
export function colunas(X: Ctx, ds: Dado[], w: number, h: number, o: { d: number; H?: HoraDado[] | null }): Peca {
  const { k, c: K, e } = X
  const q = ds.length
  const vao = Math.min(28, (w / q) * 0.22)
  const lw = (w - vao * (q - 1)) / q
  const max = Math.max(1e-6, ...ds.map((x) => x.v))
  // (junto com a fala, cada coluna sobe quando o valor dela é dito)
  const F = o.H
  const sobe = ds.map((_, i) => (F ? Math.max(o.d + 0.12, F[i].v - 0.05) : o.d + 0.12 + i * 0.09))
  const nomes = nomesEmbaixo(X, ds, w, { larg: lw + vao * 0.8, px: 25 * e, meio: (i) => i * (lw + vao) + lw / 2, d: (i) => o.d + 0.15 + (F ? 0 : i * 0.09), H: F })
  const vals = ds.map((x, i) => numero(X, x.s, { d: F ? sobe[i] + 0.08 : o.d + 0.2 + i * 0.09, px: 40 * e, larg: lw + vao * 0.7, quando: null }))
  const ab = nomes.h + 12 * e
  const ac = Math.max(0, ...vals.map((p) => p?.h ?? 0)) + (k.grafico === 'fino' ? 20 : 10) * e
  const H = h - ab - ac
  const n = X.n
  return naHora(X, peca(w, h, F ? Math.max(o.d + 1.2, ...sobe.map((t) => t + 1.2)) : o.d + 1.2 + q * 0.09, (c, x, y, t) => {
    const base = y + ac + H
    caixa(c, x, base, w * freia(pr(t, o.d, 0.5)), k.grafico === 'blocos' && k.traco >= 4 ? 4 : 2, 0, alfa(K.tinta, k.grafico === 'blocos' ? 0.9 : 0.35))
    ds.forEach((z, i) => {
      const u = pr(t, sobe[i], 0.75)
      const alt = Math.max(4, (z.v / max) * H)
      const a = alt * (k.grafico === 'macio' || k.grafico === 'listrado' ? mola(u, 1) : chega(u))
      const bx = x + i * (lw + vao)
      const maior = z.v === max
      if (u > 0 && a > 0) {
        c.save()
        const cor = maior ? K.destaque : k.grafico === 'blocos' && k.traco >= 4 ? [K.destaque2, k.cores.extra][i % 2] : k.grafico === 'listrado' ? [K.destaque2, k.cores.extra][i % 2] : alfa(K.tinta, X.p === 'solida' ? 0.16 : 0.3)
        if (k.grafico === 'rabisco') {
          c.save()
          c.beginPath()
          c.rect(bx, base - a, lw, a)
          c.clip()
          c.strokeStyle = maior ? K.destaque : k.cores.extra
          c.lineWidth = 5
          c.lineCap = 'round'
          c.beginPath()
          for (let j = -lw; j < a; j += 12) {
            c.moveTo(bx - 4, base - j + treme(n + j) * 2)
            c.lineTo(bx + lw + 4, base - j - lw * 0.7)
          }
          c.stroke()
          c.restore()
          contornoMao(c, X, bx, base - a, lw, a, u * 1.4, n + i * 7, t, k.cores.tinta, 3.4)
        } else if (k.grafico === 'neon') {
          const lz = maior ? K.realce : K.realce2
          caixa(c, bx + 3, base - a, lw - 6, a, [8, 8, 0, 0], alfa(lz, maior ? 0.24 : 0.1))
          aceso(c, lz, 5, () => (c.beginPath(), c.moveTo(bx + 3, base), c.lineTo(bx + 3, base - a + 8), c.arcTo(bx + 3, base - a, bx + 11, base - a, 8), c.lineTo(bx + lw - 11, base - a), c.arcTo(bx + lw - 3, base - a, bx + lw - 3, base - a + 8, 8), c.lineTo(bx + lw - 3, base)))
        } else if (k.grafico === 'pontos') {
          const nx = Math.max(2, Math.round(lw / 24))
          const s = lw / nx
          for (let j = 0; j * s < a; j++) for (let q = 0; q < nx; q++) disco(c, bx + (q + 0.5) * s, base - (j + 0.5) * s, s * 0.4 * cl((a - j * s) / s), maior ? K.realce : alfa(K.tinta, 0.34))
        } else if (k.grafico === 'hachura') {
          if (maior) caixa(c, bx, base - a, lw, a, 0, K.realce)
          else hachurado(c, bx, base - a, lw, a, alfa(K.tinta, 0.8), 10)
        } else if (k.grafico === 'relevo') {
          const p = redondo(lw, a, [14, 14, 4, 4], bx, base - a)
          c.save()
          sombra(c, 'rgba(20,30,60,.34)', 14, 5, 6)
          c.fillStyle = maior ? K.destaque : mistura(K.fundo, K.escuro ? '#ffffff' : '#ffffff', K.escuro ? 0.12 : 0.45)
          c.fill(p)
          c.restore()
          porDentro(c, p, 'rgba(255,255,255,.7)', 6, 3, 4)
        } else if (k.grafico === 'fino') {
          caixa(c, bx + lw / 2 - 1, base - a, 2, a, 0, maior ? K.realce : alfa(K.tinta, 0.55))
          disco(c, bx + lw / 2, base - a, (maior ? 11 : 7) * chega(u * 2), maior ? K.realce : K.tinta)
        } else if (k.grafico === 'blocos' && k.traco < 4) {
          const s = 15
          for (let j = 0; j * s < a; j++) {
            c.fillStyle = cor
            if (X.p === 'faixa') {
              inclinada(c, bx, base - (j + 1) * s + 4, lw, s - 4, 2)
              c.fill()
            } else c.fillRect(bx, base - (j + 1) * s + 4, lw, s - 4)
          }
        } else {
          const r = k.grafico === 'blocos' ? Math.min(k.raio * 0.6, lw * 0.3) : Math.min(16, lw * 0.3)
          if (k.traco >= 4) caixa(c, bx + 6, base - a + 6, lw, a - 6, [r, r, 0, 0], k.cores.tinta)
          caixa(c, bx, base - a, lw, a, [r, r, 0, 0], maior && k.grafico === 'macio' ? degrade(c, 0, base - a, 0, base, X.p === 'solida' ? [K.destaque, mistura(K.destaque, '#ffffff', 0.25)] : K.grad) : cor)
          if (k.traco >= 4) {
            rr(c, bx, base - a, lw, a, [r, r, 0, 0])
            c.strokeStyle = k.cores.tinta
            c.lineWidth = k.traco * 0.8
            c.stroke()
          }
        }
        c.restore()
      }
      const v = vals[i]
      v?.des(c, bx + (lw - v.w) / 2, base - Math.max(a, 0) - v.h - (k.grafico === 'fino' ? 18 : 8) * e, t)
    })
    nomes.des(c, x, base + 12 * e, t)
  }, ds.map((_, i): Som => [sobe[i], 'item', 1 + i * 0.08])), o.d)
}
/** Uma linha que sobe e desce pelos valores, com o último em destaque. */
export function curva(X: Ctx, ds: Dado[], w: number, h: number, o: { d: number; H?: HoraDado[] | null }): Peca {
  const { k, c: K, e } = X
  const max = Math.max(...ds.map((x) => x.v))
  const min = Math.min(0, ...ds.map((x) => x.v))
  // (junto com a fala, ela anda de ponto em ponto: chega em cada um quando o valor dele é dito)
  const F = o.H
  const passa = F?.map((z) => Math.max(o.d + 0.1, z.v))
  const m = 18
  const nomes = nomesEmbaixo(X, ds, w, { larg: (w / ds.length) * 0.96, px: 24 * e, meio: (i) => m + (ds.length < 2 ? 0 : (i / (ds.length - 1)) * (w - m * 2)), d: (i) => o.d + 0.1 + (F ? 0 : i * 0.05), H: F })
  const ab = nomes.h + 14 * e
  const topo = 74 * e
  const H = h - ab - topo
  const ps = ds.map((z, i): [number, number] => [m + (ds.length < 2 ? 0 : (i / (ds.length - 1)) * (w - m * 2)), topo + H - ((z.v - min) / (max - min || 1)) * H])
  const reta = k.grafico === 'blocos' || k.grafico === 'rabisco'
  const curvo = reta ? ps : curvaPor(ps)
  const L = 1.15
  const ult = ds[ds.length - 1]
  const ultimo = numero(X, ult?.s, { d: passa ? passa[passa.length - 1] : o.d + 0.35, px: 46 * e, larg: w * 0.4, cor: K.realce, quando: null })
  const Vs = passa && ds.map((z, i) => (i === ds.length - 1 ? ultimo : numero(X, z.s, { d: passa[i], px: 40 * e, larg: w * 0.4, cor: K.realce, quando: null })))
  // (em que ponto da linha, de 0 a 1, fica cada dado)
  const onde = passa && medidas(curvo, ps.length)
  const andou = (t: number) => Math.max(1e-4, onde!.reduce((s, f, i) => (i ? s + (f - onde![i - 1]) * vai(pr(t, passa![i] - 0.42, 0.45)) : s), 0))
  return naHora(X, peca(w, h, passa ? Math.max(...passa.map((q) => q + 1.2)) : o.d + L + 0.35, (c, x, y, t) => {
    const u = !passa ? vai(pr(t, o.d + 0.1, L)) : t >= passa[0] - 0.05 ? andou(t) : 0
    c.save()
    c.translate(x, y)
    // as linhas de fundo
    for (let i = 0; i < 4; i++) caixa(c, 0, topo + (H * i) / 3 - 0.7, w * freia(pr(t, o.d + i * 0.05, 0.5)), 1.4, 0, alfa(K.tinta, i === 3 ? 0.42 : 0.13))
    if (u > 0) {
      const [fx, fy] = pontoEm(curvo, u)
      if (k.grafico === 'hachura') {
        // hachura embaixo da linha
        c.save()
        c.beginPath()
        curvo.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)))
        c.lineTo(curvo[curvo.length - 1][0], topo + H)
        c.lineTo(curvo[0][0], topo + H)
        c.clip()
        c.strokeStyle = alfa(K.realce, 0.4)
        c.lineWidth = 1.6
        c.beginPath()
        for (let i = 0; i < fx; i += 11) {
          c.moveTo(i, topo)
          c.lineTo(i, topo + H)
        }
        c.stroke()
        c.restore()
      }
      if (k.grafico === 'macio' || k.grafico === 'listrado' || k.grafico === 'relevo') {
        c.save()
        c.beginPath()
        c.rect(0, 0, fx, h)
        c.clip()
        c.beginPath()
        curvo.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)))
        c.lineTo(curvo[curvo.length - 1][0], topo + H)
        c.lineTo(curvo[0][0], topo + H)
        c.fillStyle = degrade(c, 0, topo, 0, topo + H, [alfa(K.destaque, 0.42), alfa(K.destaque, 0)])
        c.fill()
        c.restore()
      }
      c.lineJoin = k.grafico === 'blocos' ? 'miter' : 'round'
      c.lineCap = k.grafico === 'blocos' ? 'butt' : 'round'
      const traca = (cor: Cor, lw: number, q = curvo) => {
        linhaAte(c, q, u)
        c.strokeStyle = cor
        c.lineWidth = lw
        c.stroke()
      }
      if (k.grafico === 'neon') aceso(c, K.realce, 6, () => linhaAte(c, curvo, u))
      else if (k.grafico === 'pontos') {
        c.save()
        c.setLineDash([0.1, 17])
        traca(K.realce, 10)
        c.restore()
      } else if (k.grafico === 'rabisco') {
        const s = X.n + (Math.floor(t * 5) % 3) * 3
        traca(K.realce, 5.5, ps.slice(1).flatMap((p, i) => risco(ps[i][0], ps[i][1], p[0], p[1], s + i * 5, 2.4, 24)))
      } else if (k.traco >= 4) {
        traca(k.cores.tinta, 15)
        traca(K.destaque, 7)
      } else traca(k.grafico === 'macio' ? degrade(c, 0, 0, w, 0, X.p === 'solida' ? [K.destaque, K.destaque] : [...K.grad].reverse()) : K.realce, { macio: 7, blocos: 5, fino: 3, rabisco: 5, listrado: 9, neon: 5, pontos: 6, hachura: 3.4, relevo: 9 }[k.grafico])
      // os pontos por onde ela já passou
      ps.forEach(([a, b], i) => {
        const v = mola(pr(t, passa ? passa[i] : o.d + 0.1 + (L * i) / Math.max(1, ps.length - 1) - 0.06, 0.3), 2)
        if (v <= 0 || i === ps.length - 1) return
        const r = (k.grafico === 'fino' ? 5 : 8) * v
        if (k.traco >= 4 || X.p === 'tecnica') {
          caixa(c, a - r, b - r, r * 2, r * 2, 0, k.traco >= 4 ? k.cores.tinta : K.fundo)
          c.strokeStyle = K.realce
          c.lineWidth = 2.5
          if (X.p === 'tecnica') c.strokeRect(a - r, b - r, r * 2, r * 2)
        } else {
          disco(c, a, b, r, K.realce)
          disco(c, a, b, r * 0.5, K.fundo)
        }
      })
      // a ponta
      if (k.grafico === 'macio') mancha(c, fx, fy, 34, K.destaque, 0.55)
      disco(c, fx, fy, 12, K.realce)
      disco(c, fx, fy, 5.4, K.fundo)
      const V = Vs ? Vs[Math.max(0, passa!.findLastIndex((q) => t >= q))] : ultimo
      if (V) V.des(c, Math.max(0, Math.min(w - V.w, fx - V.w / 2)), Math.max(-6, fy - V.h - 20 * e), t)
    }
    nomes.des(c, 0, topo + H + 14 * e, t)
    c.restore()
  }, passa ? passa.map((q, i): Som => [q, i === ds.length - 1 ? 'fim' : 'item', 1 + i * 0.08]) : [[o.d + 0.1, 'sobe'], [o.d + L, 'fim']]), o.d)
}
/** Em que fração do comprimento da linha fica cada um dos n pontos por onde ela passa. */
function medidas(pts: [number, number][], n: number): number[] {
  const ac = [0]
  for (let i = 1; i < pts.length; i++) ac.push(ac[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const por = (pts.length - 1) / Math.max(1, n - 1)
  return Array.from({ length: n }, (_, i) => ac[Math.round(i * por)] / (ac[ac.length - 1] || 1))
}
