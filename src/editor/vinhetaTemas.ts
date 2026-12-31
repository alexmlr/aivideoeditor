// Aberturas por assunto: podcast, notícia, viagem, negócios e os adesivos dos vídeos curtos.
import { curvaPor, icone, linhaAte, type NomeIcone, pontoEm } from './motionBase'
import { acaso, alfa, bolha, bordas, caixa, chega, cheio, cl, cobre, deFoto, degrade, escreve, freia, fundoPara, mistura, mola, NOITE, noLugar, noTom, poeLogo, pr, seLe, sobre, terceira, texto, usar, vai, type C, type Letra, type Modelo } from './vinhetaBase'
import { baseDa, organico, pontas, porLinha, semSombra, sombra, treme } from './vinhetaPecas'

const FUNNEL: Letra = { id: 'funnel', peso: 800, esp: -0.025 }
const FUNNEL_LEVE: Letra = { id: 'funnel', peso: 500, esp: 0 }
const ARCHIVO: Letra = { id: 'archivo', peso: 900, esp: -0.015, caixa: true }
const ARCHIVO_LEVE: Letra = { id: 'archivo', peso: 700, esp: 0 }
const PAYTONE: Letra = { id: 'paytone', peso: 400, esp: -0.01 }
const CAVEAT: Letra = { id: 'caveat', peso: 700, esp: 0 }
const FIGTREE: Letra = { id: 'figtree', peso: 800, esp: -0.035 }
const FIGTREE_LEVE: Letra = { id: 'figtree', peso: 500, esp: 0 }
const TITAN: Letra = { id: 'titan', peso: 400, esp: 0 }
const BALOO: Letra = { id: 'baloo', peso: 800, esp: 0 }

/** O contorno do microfone de mesa, em volta do ponto (0, 0). */
function microfone(c: C, corpo: string, escuro: string, cor: string) {
  caixa(c, -78, -190, 156, 262, 78)
  sombra(c, alfa(NOITE, 0.35), 34, 18)
  c.fillStyle = corpo
  c.fill()
  semSombra(c)
  c.save()
  caixa(c, -78, -190, 156, 262, 78)
  c.clip()
  // a grade
  c.strokeStyle = alfa(escuro, 0.32)
  c.lineWidth = 5
  c.beginPath()
  for (let i = -9; i <= 9; i++) {
    c.moveTo(i * 22 - 130, -200)
    c.lineTo(i * 22 + 130, 0)
    c.moveTo(i * 22 + 130, -200)
    c.lineTo(i * 22 - 130, 0)
  }
  c.save()
  c.beginPath()
  c.rect(-90, -200, 180, 178)
  c.clip()
  c.beginPath()
  for (let i = -9; i <= 9; i++) {
    c.moveTo(i * 24 - 130, -210)
    c.lineTo(i * 24 + 130, 10)
    c.moveTo(i * 24 + 130, -210)
    c.lineTo(i * 24 - 130, 10)
  }
  c.stroke()
  c.restore()
  c.fillStyle = cor
  c.fillRect(-90, -22, 180, 18)
  c.fillStyle = 'rgba(255,255,255,.34)'
  c.fillRect(-58, -190, 20, 262)
  c.restore()
  // o suporte
  c.strokeStyle = corpo
  c.lineCap = 'round'
  c.lineWidth = 20
  c.beginPath()
  c.moveTo(-122, -44)
  c.lineTo(-122, -8)
  c.arc(0, -8, 122, Math.PI, 0, true)
  c.lineTo(122, -44)
  c.stroke()
  c.beginPath()
  c.moveTo(0, 116)
  c.lineTo(0, 184)
  c.moveTo(-74, 188)
  c.lineTo(74, 188)
  c.stroke()
}
/** Um avião visto de cima, com o bico para a direita. */
function aviao(c: C, x: number, y: number, a: number, z: number, cor: string) {
  c.save()
  c.translate(x, y)
  c.rotate(a)
  c.scale(z, z)
  c.beginPath()
  c.moveTo(62, 0)
  c.quadraticCurveTo(58, -9, 40, -9)
  c.lineTo(14, -9)
  c.lineTo(-14, -56)
  c.lineTo(-28, -56)
  c.lineTo(-12, -9)
  c.lineTo(-40, -8)
  c.lineTo(-52, -25)
  c.lineTo(-62, -25)
  c.lineTo(-54, 0)
  c.lineTo(-62, 25)
  c.lineTo(-52, 25)
  c.lineTo(-40, 8)
  c.lineTo(-12, 9)
  c.lineTo(-28, 56)
  c.lineTo(-14, 56)
  c.lineTo(14, 9)
  c.lineTo(40, 9)
  c.quadraticCurveTo(58, 9, 62, 0)
  c.closePath()
  c.lineJoin = 'round'
  sombra(c, alfa(NOITE, 0.3), 12, 12)
  c.strokeStyle = '#ffffff'
  c.lineWidth = 14
  c.stroke()
  semSombra(c)
  c.fillStyle = cor
  c.fill()
  c.restore()
}
/** O alfinete do mapa, com a ponta em (x, y). */
function alfinete(c: C, x: number, y: number, z: number, cor: string) {
  if (z <= 0) return
  c.save()
  c.translate(x, y)
  c.scale(z, z)
  c.beginPath()
  c.moveTo(0, 0)
  c.bezierCurveTo(-14, -40, -58, -66, -58, -112)
  c.arc(0, -112, 58, Math.PI, 0)
  c.bezierCurveTo(58, -66, 14, -40, 0, 0)
  sombra(c, alfa(NOITE, 0.35), 18, 10)
  c.strokeStyle = '#ffffff'
  c.lineWidth = 12
  c.lineJoin = 'round'
  c.stroke()
  semSombra(c)
  c.fillStyle = cor
  c.fill()
  c.fillStyle = '#ffffff'
  c.beginPath()
  c.arc(0, -112, 23, 0, Math.PI * 2)
  c.fill()
  c.restore()
}
/** Um adesivo recortado: a sombra, a borda branca, a cor e o brilho. */
function adesivo(c: C, z: number, forma: () => void, cor: string, borda = 30) {
  c.lineJoin = c.lineCap = 'round'
  // (no ar, a sombra fica longe; colado, encosta)
  sombra(c, alfa('#2a1b4d', 0.34), 10 + 40 * (1 - cl(z)), 8 + 46 * (1 - cl(z)))
  forma()
  c.strokeStyle = '#ffffff'
  c.lineWidth = borda
  c.stroke()
  semSombra(c)
  c.fillStyle = cor
  c.fill()
}

export const TEMAS: Modelo[] = [
  {
    id: 'podcast',
    n: 'Podcast',
    lado: 'abre',
    fam: 'tema',
    dica: 'Microfone com ondas de voz em volta e o título ao lado',
    fontes: [FUNNEL, FUNNEL_LEVE],
    cores: ['#ff7847', '#ffd36b'],
    fundo: '#201338',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, fu, claro } = q
      // (em pé, com o logo, o microfone sobe um pouco e abre espaço para ele)
      const [mx, my, z] = v ? (q.logo ? [cx, A * 0.25, 1.04] : [cx, A * 0.29, 1.22]) : [L * 0.245, cy, 1.3]
      if (q.foto) deFoto(q, 0.62)
      else {
        cheio(q, fu)
        bolha(c, mx, my, Math.max(L, A) * 0.46, m.c1, claro ? 0.28 : 0.42)
        bolha(c, L * 0.94, A * 0.95, Math.max(L, A) * 0.4, terceira(m), 0.2)
      }
      // uma voz de mentira: sílabas que sobem e descem
      const voz = (i: number) => (0.12 + 0.88 * Math.abs(Math.sin(t * (2.6 + 3 * acaso(i)) + i * 1.7) * Math.sin(t * 2.1 + i * 0.4))) * (0.55 + 0.45 * Math.sin(t * 5.2 + i * 0.11))
      const R = 222 * z
      const p = mola(pr(e, 0, 0.6))
      const n = 84
      c.lineCap = 'round'
      c.lineWidth = 9
      for (let i = 0; i < n; i++) {
        const k = chega(pr(e, 0.25 + (i / n) * 0.45, 0.4))
        if (k <= 0) continue
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        const alto = 12 + 118 * Math.max(0, voz(i % 21)) * (0.45 + 0.55 * Math.abs(Math.sin(a * 1.5)))
        const [r0, r1] = [R + 34, R + 34 + alto * k]
        c.strokeStyle = mistura(m.c1, m.c2, Math.abs(((i / n) * 2 + 0.5) % 2 - 1))
        c.beginPath()
        c.moveTo(mx + Math.cos(a) * r0, my + Math.sin(a) * r0)
        c.lineTo(mx + Math.cos(a) * r1, my + Math.sin(a) * r1)
        c.stroke()
      }
      if (p > 0) {
        c.fillStyle = degrade(c, mx - R, my - R, mx + R, my + R, mistura(m.c1, m.c2, 0.35), m.c1, mistura(m.c1, NOITE, 0.2))
        c.beginPath()
        c.arc(mx, my, R * p, 0, Math.PI * 2)
        c.fill()
      }
      const b = mola(pr(e, 0.18, 0.55))
      if (b > 0) {
        c.save()
        c.translate(mx, my + 6 + 60 * (1 - b))
        c.rotate(-0.12 + 0.02 * Math.sin(t * 2))
        c.scale(z * 0.9 * b, z * 0.9 * b)
        microfone(c, sobre(m.c1) === '#ffffff' ? '#ffffff' : '#1c1428', sobre(m.c1) === '#ffffff' ? '#1c1428' : '#ffffff', m.c2)
        c.restore()
      }
      // o título, a voz em linha e o texto menor
      const larg = v ? L * 0.86 : L * 0.45
      const T = texto(c, m.titulo, FUNNEL, larg, v ? 4 : 5, v ? 178 : 176, 1.0, A * (v ? 0.32 : 0.54))
      const S = m.sub.trim() ? texto(c, m.sub, FUNNEL_LEVE, larg, 2, 50, 1.26) : null
      const hl = q.logo ? 120 : 0
      const alto = (hl ? hl + 36 : 0) + T.alt + 34 + 70 + (S ? S.alt + 26 : 0)
      const xt = v ? cx : T.dir ? L * 0.94 : L * 0.485
      const al = v ? 'meio' : T.dir ? 'dir' : 'esq'
      let y = v ? A * 0.72 - alto / 2 : cy - alto / 2
      if (q.logo) {
        const k = chega(pr(e, 0.3, 0.5))
        c.globalAlpha = k
        const w = Math.min(400, ((q.logo.naturalWidth || 1) / (q.logo.naturalHeight || 1)) * hl)
        poeLogo(c, q.logo, v ? cx : T.dir ? xt - w / 2 : xt + w / 2, y + hl / 2, 400, hl, 1, q.atras)
        c.globalAlpha = 1
        y += hl + 36
      }
      escreve(c, T, xt, y, tx, { al, sobe: (i) => freia(pr(e, 0.4 + i * 0.08, 0.7)) })
      y += T.alt + 34
      const N = 34
      const bw = Math.min(larg, Math.max(520, T.w))
      const x0 = v ? cx - bw / 2 : T.dir ? xt - bw : xt
      const passou = vai(pr(e, 0.9, 1.1))
      for (let i = 0; i < N; i++) {
        const k = chega(pr(e, 0.8 + i * 0.015, 0.3))
        if (k <= 0) continue
        const h = (12 + 58 * Math.max(0, voz(i + 40))) * k
        c.fillStyle = i / N < passou ? (i / N < passou - 0.12 ? m.c1 : terceira(m)) : alfa(tx, 0.25)
        caixa(c, x0 + (i * bw) / N, y + 35 - h / 2, bw / N - 7, h, 5)
        c.fill()
      }
      if (S) {
        const k = chega(pr(e, 1.15, 0.5))
        c.globalAlpha = 0.9 * k
        escreve(c, S, xt, y + 70 + 26 + 20 * (1 - k), tx, { al })
        c.globalAlpha = 1
      }
      bordas(q, 0.4)
    },
  },
  {
    id: 'noticia',
    n: 'Notícia',
    lado: 'abre',
    fam: 'tema',
    dica: 'Globo girando, manchete em tarjas e a faixa que corre embaixo',
    fontes: [ARCHIVO, ARCHIVO_LEVE],
    cores: ['#e3202f', '#2f7dff'],
    fundo: '#0a1636',
    desenha(q) {
      const { c, L, A, t, e, v, m, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.55)
      else cheio(q, degrade(c, 0, 0, L, A, mistura(fu, m.c2, 0.24), fu, mistura(fu, NOITE, claro ? 0.05 : 0.4)))
      // o globo, com os meridianos girando
      const [gx, gy, R] = v ? [L * 0.6, A * 0.26, L * 0.58] : [L * 0.77, A * 0.45, A * 0.56]
      const p = chega(pr(e, 0, 1))
      const linha = claro ? mistura(m.c2, NOITE, 0.1) : mistura(m.c2, '#ffffff', 0.35)
      c.save()
      c.globalAlpha = p
      c.translate(gx, gy)
      c.scale(1.35 - 0.35 * p, 1.35 - 0.35 * p)
      bolha(c, 0, 0, R * 1.5, m.c2, claro ? 0.25 : 0.42)
      c.rotate(-0.3)
      const g = c.createRadialGradient(-R * 0.35, -R * 0.4, 0, 0, 0, R)
      g.addColorStop(0, alfa(mistura(m.c2, '#ffffff', 0.3), 0.55))
      g.addColorStop(1, alfa(mistura(m.c2, NOITE, 0.4), 0.3))
      c.fillStyle = g
      c.beginPath()
      c.arc(0, 0, R, 0, Math.PI * 2)
      c.fill()
      c.lineWidth = 2.5
      for (let i = 0; i < 9; i++) {
        const a = ((i / 9) * Math.PI + t * 0.3) % Math.PI
        c.strokeStyle = alfa(linha, 0.5)
        c.beginPath()
        // (só a metade da frente de cada meridiano)
        const k = Math.cos(a)
        c.ellipse(0, 0, Math.abs(k) * R, R, 0, k > 0 ? -Math.PI / 2 : Math.PI / 2, k > 0 ? Math.PI / 2 : (Math.PI * 3) / 2)
        c.stroke()
      }
      for (let i = -3; i <= 3; i++) {
        const a = (i / 8) * Math.PI
        c.strokeStyle = alfa(linha, i ? 0.36 : 0.7)
        c.beginPath()
        c.ellipse(0, Math.sin(a) * R, Math.cos(a) * R, Math.cos(a) * R * 0.12, 0, 0, Math.PI)
        c.stroke()
      }
      c.strokeStyle = alfa(linha, 0.9)
      c.lineWidth = 4
      c.beginPath()
      c.arc(0, 0, R, 0, Math.PI * 2)
      c.stroke()
      // os pontos ligados por arcos
      for (let i = 0; i < 9; i++) {
        const lon = acaso(i) * Math.PI * 2 + t * 0.3
        const lat = (acaso(i + 20) - 0.5) * 2
        const [x, y, z] = [Math.cos(lat) * Math.sin(lon) * R, -Math.sin(lat) * R, Math.cos(lat) * Math.cos(lon)]
        if (z < 0.08) continue
        const pulso = (t * 0.9 + acaso(i + 5)) % 1
        c.strokeStyle = alfa(m.c1, (1 - pulso) * z)
        c.lineWidth = 4
        c.beginPath()
        c.arc(x, y, 8 + 34 * pulso, 0, Math.PI * 2)
        c.stroke()
        c.fillStyle = alfa(m.c1, cl(z * 2))
        c.beginPath()
        c.arc(x, y, 9, 0, Math.PI * 2)
        c.fill()
      }
      c.restore()
      // faixas de luz que atravessam
      for (let i = 0; i < 3; i++) {
        const x = L * (((t * (0.09 + 0.03 * i) + i * 0.37) % 1.5) - 0.25)
        c.fillStyle = degrade(c, x, 0, x + 260, 0, alfa(linha, 0), alfa(linha, 0.09), alfa(linha, 0))
        c.beginPath()
        c.moveTo(x + 200, 0)
        c.lineTo(x + 460, 0)
        c.lineTo(x + 260, A)
        c.lineTo(x, A)
        c.fill()
      }
      const faixa = v ? 122 : 96
      const mg = L * (v ? 0.06 : 0.065)
      const T = texto(c, m.titulo, ARCHIVO, L * (v ? 0.8 : 0.62), v ? 5 : 3, v ? 170 : 158, 1.24, A * (v ? 0.42 : 0.5))
      const S = m.sub.trim() ? texto(c, m.sub, ARCHIVO_LEVE, L * (v ? 0.78 : 0.56), 2, v ? 50 : 46, 1.24) : null
      const alto = T.alt + (S ? S.alt + 40 : 0)
      const y1 = v ? A * 0.88 - alto - faixa : A * 0.86 - alto - faixa * 0.6
      const lado = T.dir ? -1 : 1
      const xb = T.dir ? L - mg : mg
      if (q.logo) poeLogo(c, q.logo, xb + lado * 180, v ? 200 : 130, 360, 130, chega(pr(e, 0.3, 0.5)), q.atras)
      // a manchete: cada linha na sua tarja
      const cor = m.ct ? seLe(tx, m.c1, 2.4) : sobre(m.c1)
      porLinha(T, y1, (l, i, y) => {
        const a = freia(pr(e, 0.35 + i * 0.13, 0.6))
        const b = freia(pr(e, 0.27 + i * 0.13, 0.6))
        const w = l.w + l.px * 0.56
        const h = l.lh * 0.94
        const re = (k: number, x: number) => (T.dir ? c.fillRect(xb - w * k + x, y, w * k, h) : c.fillRect(xb + x, y, w * k, h))
        c.fillStyle = '#ffffff'
        if (b > 0 && a < 1) re(b, 0)
        if (a <= 0) return
        c.fillStyle = i % 2 ? mistura(m.c1, NOITE, 0.14) : m.c1
        re(a, 0)
        c.save()
        c.beginPath()
        c.rect(T.dir ? xb - w * a : xb, y, w * a, h)
        c.clip()
        escreve(c, { ...l, lh: h }, xb + lado * l.px * 0.28 + lado * -70 * (1 - a), y, cor, { al: T.dir ? 'dir' : 'esq' })
        c.restore()
      })
      if (S) {
        const k = freia(pr(e, 0.95, 0.5))
        if (k > 0) {
          const [w, h] = [S.w + 60, S.alt + 30]
          const y = y1 + T.alt + 4
          c.fillStyle = '#ffffff'
          c.fillRect(T.dir ? xb - w * k : xb, y, w * k, h)
          c.fillStyle = terceira(m)
          c.fillRect(T.dir ? xb - 10 : xb, y, 10, h * k)
          c.save()
          c.beginPath()
          c.rect(T.dir ? xb - w * k : xb, y, w * k, h)
          c.clip()
          escreve(c, S, xb + lado * 32, y + 15, '#0d1526', { al: T.dir ? 'dir' : 'esq' })
          c.restore()
        }
      }
      // a faixa que corre embaixo
      const k = vai(pr(e, 0.55, 0.6))
      if (k > 0) {
        const y = A - faixa * k
        c.fillStyle = mistura(m.c2, NOITE, 0.45)
        c.fillRect(0, y, L, faixa)
        c.fillStyle = terceira(m)
        c.fillRect(0, y, L, 6)
        const F = texto(c, [m.titulo, m.sub].filter((s) => s.trim()).join('  •  '), ARCHIVO_LEVE, 99999, 1, v ? 42 : 38)
        const w = F.w + 140
        c.save()
        c.beginPath()
        c.rect(0, y, L, faixa)
        c.clip()
        if (F.w > 1)
          for (let x = -((t * 150) % w), i = 0; x < L && i < 40; x += w, i++) {
            const xx = T.dir ? L - x - F.w : x
            escreve(c, F, xx, y + 6 + (faixa - 6) / 2 - F.alt / 2, alfa('#ffffff', 0.92), { al: 'esq' })
            c.fillStyle = m.c1
            c.fillRect(xx + (T.dir ? -80 : F.w + 58), y + 6 + (faixa - 6) / 2 - 10, 20, 20)
          }
        c.restore()
      }
    },
  },
  {
    id: 'viagem',
    n: 'Viagem',
    lado: 'abre',
    fam: 'tema',
    dica: 'O avião risca a rota no mapa e o alfinete cai no destino',
    fontes: [PAYTONE, CAVEAT],
    cores: ['#ff6a45', '#2f9e77'],
    fundo: '#c9e8ef',
    tinta: '#17324d',
    emoldura: true,
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro, foto } = q
      cheio(q, fu)
      // as terras, com a praia em volta
      const terras = [m.c2, terceira(m)].map((k) => mistura(k, claro ? '#ffffff' : fu, claro ? 0.45 : 0.4))
      const lugares: [number, number, number, number][] = v
        ? [[0.06, 0.1, 380, 330], [1.0, 0.3, 330, 420], [0.02, 0.62, 300, 330], [0.92, 0.86, 460, 330], [0.24, 1.0, 300, 170]]
        : [[0.06, 0.1, 430, 260], [0.93, 0.06, 420, 240], [0.99, 0.72, 330, 330], [0.12, 0.98, 440, 230], [0.62, 1.05, 360, 150]]
      const p0 = freia(pr(e, 0, 0.7))
      lugares.forEach(([x, y, rx, ry], i) => {
        for (const [f, cor] of [[1.16, alfa('#ffffff', claro ? 0.38 : 0.1)], [1.07, alfa('#ffffff', claro ? 0.5 : 0.12)], [1, terras[i % 2]]] as const) {
          organico(c, L * x, A * y, rx * f * (0.6 + 0.4 * p0), ry * f * (0.6 + 0.4 * p0), 0, i * 3.7 + 1, 0.24, 9)
          c.fillStyle = cor
          c.fill()
        }
      })
      // a malha do mapa
      c.strokeStyle = alfa(tx, 0.1)
      c.lineWidth = 2.5
      c.beginPath()
      for (let i = -1; i < 9; i++) {
        c.moveTo(L * (i / 7), -10)
        c.quadraticCurveTo(L * (i / 7) + 70, A / 2, L * (i / 7), A + 10)
        c.moveTo(-10, A * (i / 6))
        c.quadraticCurveTo(L / 2, A * (i / 6) + 60, L + 10, A * (i / 6))
      }
      c.stroke()
      // a rota
      const rota = curvaPor((v ? [[0.1, 0.93], [0.34, 0.8], [0.72, 0.86], [0.9, 0.66], [0.8, 0.2]] : foto ? [[0.04, 0.9], [0.22, 0.78], [0.42, 0.93], [0.56, 0.72], [0.5, 0.14]] : [[0.05, 0.86], [0.26, 0.76], [0.58, 0.92], [0.86, 0.72], [0.87, 0.3]]).map(([x, y]) => [L * x, A * y] as [number, number]), 18)
      const k = vai(pr(e, 0.2, 1.35))
      if (k > 0) {
        c.lineCap = 'round'
        c.setLineDash([26, 26])
        for (const [cor, lw] of [['#ffffff', 16], [m.c1, 8]] as const) {
          c.strokeStyle = cor
          c.lineWidth = lw
          linhaAte(c, rota, k)
          c.stroke()
        }
        c.setLineDash([])
      }
      c.fillStyle = '#ffffff'
      c.beginPath()
      c.arc(rota[0][0], rota[0][1], 24 * mola(pr(e, 0.1, 0.4)), 0, Math.PI * 2)
      c.fill()
      c.fillStyle = m.c1
      c.beginPath()
      c.arc(rota[0][0], rota[0][1], 13 * mola(pr(e, 0.1, 0.4)), 0, Math.PI * 2)
      c.fill()
      const fim = rota[rota.length - 1]
      if (foto) {
        // a foto como uma polaroide
        const p = mola(pr(e, 0.45, 0.7))
        if (p > 0) {
          const w = v ? L * 0.66 : L * 0.36
          const h = w * (v ? 0.72 : 0.86)
          c.save()
          c.translate(v ? L * 0.46 : L * 0.76, v ? A * 0.25 : A * 0.48)
          c.rotate(0.06 + 0.3 * (1 - p))
          c.scale(p, p)
          sombra(c, alfa(NOITE, 0.35), 40, 22)
          c.fillStyle = '#ffffff'
          c.fillRect(-w / 2 - 26, -h / 2 - 26, w + 52, h + 118)
          semSombra(c)
          c.save()
          c.beginPath()
          c.rect(-w / 2, -h / 2, w, h)
          c.clip()
          cobre(c, foto, -w / 2, -h / 2, w, h, 1.04 + 0.05 * (t / q.D))
          c.restore()
          c.restore()
        }
      }
      const cai = pr(e, 1.42, 0.45)
      if (cai > 0) {
        for (const d of [0, 0.5]) {
          const s = ((t * 0.7 + d) % 1) * (cai >= 1 ? 1 : 0)
          c.strokeStyle = alfa(m.c1, 0.7 * (1 - s))
          c.lineWidth = 6
          c.beginPath()
          c.ellipse(fim[0], fim[1], 20 + 90 * s, 9 + 38 * s, 0, 0, Math.PI * 2)
          c.stroke()
        }
        const b = cai < 0.55 ? 1 - (cai / 0.55) ** 2 : 0.12 * Math.sin(((cai - 0.55) / 0.45) * Math.PI)
        alfinete(c, fim[0], fim[1] - 420 * b, v ? 1.25 : 1.15, m.c1)
      }
      if (k > 0.01 && k < 0.995) {
        const [a, b] = [pontoEm(rota, Math.max(0, k - 0.02)), pontoEm(rota, Math.min(1, k + 0.01))]
        const [x, y] = pontoEm(rota, k)
        aviao(c, x, y, Math.atan2(b[1] - a[1], b[0] - a[0]), 1.3, m.c1)
      }
      // o título, com a borda clara de um rótulo de mapa
      const larg = L * (v ? 0.84 : foto ? 0.48 : 0.74)
      const T = texto(c, m.titulo, PAYTONE, larg, v ? 4 : 4, v ? 196 : 204, 1.02, A * (v ? (foto ? 0.26 : 0.4) : 0.5))
      const S = m.sub.trim() ? texto(c, m.sub, CAVEAT, larg, 2, v ? 92 : 88, 1.02) : null
      const xt = foto && !v ? L * 0.3 : cx
      const alto = T.alt + (S ? S.alt + 26 : 0)
      const topo = (v ? (foto ? A * 0.6 : A * 0.46) : A * (foto ? 0.46 : 0.45)) - alto / 2 + (q.logo ? 60 : 0)
      if (q.logo) poeLogo(c, q.logo, xt, topo - 84, 420, 130, mola(pr(e, 0.3, 0.5)), q.atras)
      const halo = m.ct ? sobre(tx) === '#ffffff' ? '#ffffff' : NOITE : claro ? '#ffffff' : NOITE
      c.lineJoin = 'round'
      let i = 0
      for (const passe of [0, 1]) {
        i = 0
        T.linhas.forEach((l, n) => {
          for (const w of l.ps) {
            const p = mola(pr(e, 0.4 + i++ * 0.1, 0.55))
            if (p <= 0) continue
            c.save()
            c.translate(xt - l.w / 2 + w.x + w.w / 2, baseDa(T, topo, n) - T.cap / 2)
            c.scale(p, p)
            usar(c, T.f, T.px)
            if (!passe) {
              c.strokeStyle = halo
              c.lineWidth = T.px * 0.2
              c.strokeText(w.s, -w.w / 2, T.cap / 2)
            } else {
              c.fillStyle = tx
              c.fillText(w.s, -w.w / 2, T.cap / 2)
            }
            c.restore()
          }
        })
      }
      if (S) {
        const p = pr(e, 1.1, 0.6)
        if (p > 0) {
          const y = topo + T.alt + 26
          c.save()
          c.translate(xt, y + S.alt / 2)
          c.rotate(-0.025)
          const w = S.w + 90
          c.beginPath()
          c.rect(S.dir ? w / 2 - w * vai(p) : -w / 2, -S.alt, w * vai(p), S.alt * 2)
          c.clip()
          escreve(c, S, 0, -S.alt / 2, halo, { traco: 22 })
          escreve(c, S, 0, -S.alt / 2, seLe(mistura(m.c1, tx, 0.18), halo, 3))
          c.restore()
        }
      }
    },
  },
  {
    id: 'negocios',
    n: 'Negócios',
    lado: 'abre',
    fam: 'tema',
    dica: 'Gráfico que cresce, cartões limpos e o título ao lado',
    fontes: [FIGTREE, FIGTREE_LEVE],
    cores: ['#2457ff', '#13c38b'],
    fundo: '#f3f6fc',
    tinta: '#0f1b3d',
    desenha(q) {
      const { c, L, A, t, e, v, m, cy, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.7)
      else {
        cheio(q, fu)
        bolha(c, L * 0.9, A * (v ? 0.9 : 0.2), Math.max(L, A) * 0.5, m.c1, claro ? 0.16 : 0.34)
        bolha(c, L * 0.5, A * 1.05, Math.max(L, A) * 0.4, m.c2, claro ? 0.12 : 0.2)
      }
      const [gx, gw, base, alto] = v ? [L * 0.09, L * 0.82, A * 0.9, A * 0.36] : [L * 0.555, L * 0.375, A * 0.83, A * 0.6]
      // as linhas do gráfico
      const g = chega(pr(e, 0.05, 0.6))
      c.fillStyle = alfa(tx, 0.09)
      for (let i = 0; i < 6; i++) c.fillRect(gx - 20, base - (alto * i) / 5, (gw + 40) * g, i ? 2 : 4)
      const hs = [0.24, 0.34, 0.3, 0.46, 0.54, 0.7, 0.92]
      const passo = gw / hs.length
      const topos = hs.map((h, i) => {
        const p = mola(pr(e, 0.15 + i * 0.075, 0.65))
        const alt = Math.max(0, alto * h * 0.82 * p * (1 + 0.012 * Math.sin(t * 1.7 + i)))
        const x = gx + i * passo + passo * 0.16
        const cor = i === hs.length - 1 ? m.c2 : mistura(m.c1, claro ? '#ffffff' : fu, 0.52 - i * 0.075)
        c.save()
        c.beginPath()
        c.rect(x - 4, base - alt - 40, passo, alt + 40)
        c.clip()
        caixa(c, x, base - alt, passo * 0.68, alt + 40, 16)
        c.fillStyle = degrade(c, 0, base - alt, 0, base, cor, mistura(cor, claro ? '#ffffff' : fu, 0.35))
        c.fill()
        c.restore()
        return [x + passo * 0.34, base - alto * h * 0.82 - (v ? 62 : 56) - (i % 2 ? 0 : 14)] as [number, number]
      })
      // a linha que sobe
      const k = vai(pr(e, 0.7, 0.95))
      if (k > 0) {
        const pts = curvaPor(topos, 12)
        c.lineCap = c.lineJoin = 'round'
        sombra(c, alfa(m.c1, 0.35), 18, 12)
        c.strokeStyle = tx
        c.lineWidth = 9
        linhaAte(c, pts, k)
        c.stroke()
        semSombra(c)
        const [x, y] = pontoEm(pts, k)
        const s = (t * 0.8) % 1
        c.fillStyle = alfa(terceira(m), 0.35 * (1 - s))
        c.beginPath()
        c.arc(x, y, 18 + 46 * s, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = '#ffffff'
        c.beginPath()
        c.arc(x, y, 20, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = terceira(m)
        c.beginPath()
        c.arc(x, y, 12, 0, Math.PI * 2)
        c.fill()
      }
      // dois cartões soltos
      const chapa = claro ? '#ffffff' : mistura(fu, '#ffffff', 0.12)
      const cartao = (x: number, y: number, w: number, h: number, p: number, dentro: () => void) => {
        if (p <= 0) return
        c.save()
        c.translate(x, y + 8 * Math.sin(t * 1.1 + x))
        c.scale(p, p)
        sombra(c, alfa(claro ? m.c1 : NOITE, claro ? 0.22 : 0.5), 46, 22)
        caixa(c, -w / 2, -h / 2, w, h, 26)
        c.fillStyle = chapa
        c.fill()
        semSombra(c)
        dentro()
        c.restore()
      }
      cartao(gx + gw * 0.17, base - alto * (v ? 0.86 : 0.88), 250, 132, mola(pr(e, 0.95, 0.5)), () => {
        // a rosca que se completa
        const r = vai(pr(e, 1.1, 0.9))
        c.lineWidth = 17
        c.lineCap = 'round'
        c.strokeStyle = alfa(m.c1, 0.18)
        c.beginPath()
        c.arc(-62, 0, 34, 0, Math.PI * 2)
        c.stroke()
        c.strokeStyle = m.c1
        c.beginPath()
        c.arc(-62, 0, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.56 * r)
        c.stroke()
        c.fillStyle = alfa(tx, 0.7)
        caixa(c, 6, -28, 84 * r, 15, 7)
        c.fill()
        c.fillStyle = alfa(tx, 0.22)
        caixa(c, 6, 2, 92 * r, 12, 6)
        c.fill()
        caixa(c, 6, 26, 56 * r, 12, 6)
        c.fill()
      })
      cartao(gx + gw * (v ? 0.56 : 0.54), base - alto * (v ? 0.96 : 0.99), 116, 116, mola(pr(e, 1.15, 0.5)), () => {
        c.fillStyle = m.c2
        c.beginPath()
        c.arc(0, 0, 36, 0, Math.PI * 2)
        c.fill()
        icone(c, 'sobe', 0, 0, 44, sobre(m.c2), 2.8, vai(pr(e, 1.35, 0.4)))
      })
      // o título
      const larg = v ? L * 0.84 : L * 0.44
      const T = texto(c, m.titulo, FIGTREE, larg, v ? 4 : 5, v ? 178 : 158, 1.02, A * (v ? 0.32 : 0.56))
      const S = m.sub.trim() ? texto(c, m.sub, FIGTREE_LEVE, larg, 3, 48, 1.32) : null
      const hl = q.logo ? 120 : 26
      const tudo = hl + 34 + T.alt + (S ? S.alt + 32 : 0)
      const xt = T.dir ? (v ? L * 0.92 : L * 0.5) : L * (v ? 0.08 : 0.065)
      const al = T.dir ? 'dir' : 'esq'
      let y = v ? A * 0.27 - tudo / 2 : cy - tudo / 2
      if (q.logo) {
        const w = Math.min(380, ((q.logo.naturalWidth || 1) / (q.logo.naturalHeight || 1)) * hl)
        poeLogo(c, q.logo, xt + (T.dir ? -w / 2 : w / 2), y + hl / 2, 380, hl, chega(pr(e, 0.1, 0.5)), q.atras)
      } else {
        const w = 120 * freia(pr(e, 0.1, 0.6))
        for (const [cor, a, b] of [[m.c1, 0, 0.62], [terceira(m), 0.7, 0.3]] as const) {
          c.fillStyle = cor
          caixa(c, T.dir ? xt - w * (a + b) : xt + w * a, y + 6, w * b, 14, 7)
          c.fill()
        }
      }
      y += hl + 34
      escreve(c, T, xt, y, tx, { al, sobe: (i) => freia(pr(e, 0.3 + i * 0.08, 0.75)) })
      if (S) {
        const p = chega(pr(e, 0.95, 0.5))
        escreve(c, S, xt, y + T.alt + 32 + 22 * (1 - p), alfa(tx, 0.72 * p), { al })
      }
    },
  },
  {
    id: 'adesivos',
    n: 'Adesivos',
    lado: 'abre',
    fam: 'tema',
    alta: true,
    dica: 'Cada palavra é um adesivo que cola na tela, no jeito dos vídeos curtos',
    fontes: [TITAN, BALOO],
    cores: ['#ff5d92', '#ffd13b'],
    fundo: '#cdb9ff',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.18)
      else {
        cheio(q, fu)
        bolha(c, L * 0.5, A * 0.4, Math.max(L, A) * 0.6, '#ffffff', claro ? 0.4 : 0.1)
        // bolinhas que descem devagar
        c.fillStyle = alfa(claro ? '#ffffff' : tx, claro ? 0.42 : 0.1)
        c.beginPath()
        const p = 96
        const d = (t * 20) % (p * 2)
        for (let y = -2, i = 0; y * p < A + 2 * p; y++, i++)
          for (let x = 0; x * p < L + p; x++) {
            const [a, b] = [x * p + (i % 2 ? p / 2 : 0), y * p + d]
            c.moveTo(a + 9, b)
            c.arc(a, b, 9, 0, Math.PI * 2)
          }
        c.fill()
      }
      const escuro = '#2a1b4d'
      const cores = [m.c1, m.ct ? tx : escuro, m.c2, terceira(m)].map((k) => (sobre(k) === '#ffffff' || k === m.c2 || m.ct ? k : k))
      const T = texto(c, m.titulo, TITAN, L * (v ? 0.86 : 0.76), v ? 5 : 3, v ? 240 : 250, 1.16, A * (v ? 0.56 : 0.6))
      const S = m.sub.trim() ? texto(c, m.sub, BALOO, L * (v ? 0.78 : 0.6), 2, 56, 1.1) : null
      const hl = q.logo ? 170 : 0
      const topo = cy - (T.alt + (S ? S.alt + 64 : 0) - hl) / 2
      // os adesivos soltos dos cantos
      const extra = (x: number, y: number, ini: number, giro: number, z0: number, f: () => void) => {
        const z = mola(pr(e, ini, 0.42))
        if (z <= 0) return
        c.save()
        c.translate(L * x, A * y)
        c.rotate(giro + 0.05 * Math.sin(t * 1.8 + x * 9))
        c.scale(z * z0, z * z0)
        f()
        c.restore()
      }
      const desenho = (nome: NomeIcone, cor: string, fundo: string) => () => {
        adesivo(c, 1, () => {
          c.beginPath()
          c.arc(0, 0, 74, 0, Math.PI * 2)
        }, fundo)
        icone(c, nome, 0, 0, 92, cor, 2.6)
      }
      const lug: [number, number][] = v ? [[0.16, 0.13], [0.82, 0.16], [0.15, 0.915], [0.85, 0.9], [0.5, 0.09]] : [[0.085, 0.2], [0.91, 0.24], [0.1, 0.8], [0.9, 0.79], [0.5, 0.09]]
      extra(...lug[0], 0.55, -0.2, 1.15, () => {
        adesivo(c, 1, () => pontas(c, 0, 0, 104, 104, 5, 0.52), m.c2)
        c.fillStyle = 'rgba(255,255,255,.45)'
        c.beginPath()
        c.ellipse(-22, -26, 22, 11, -0.7, 0, Math.PI * 2)
        c.fill()
      })
      extra(...lug[1], 0.75, 0.16, 1.1, () => {
        adesivo(c, 1, () => {
          c.beginPath()
          c.moveTo(0, 82)
          c.bezierCurveTo(-120, 8, -96, -84, -42, -78)
          c.bezierCurveTo(-16, -76, 0, -54, 0, -40)
          c.bezierCurveTo(0, -54, 16, -76, 42, -78)
          c.bezierCurveTo(96, -84, 120, 8, 0, 82)
          c.closePath()
        }, m.c1)
        c.fillStyle = 'rgba(255,255,255,.5)'
        c.beginPath()
        c.ellipse(-42, -40, 20, 11, -0.6, 0, Math.PI * 2)
        c.fill()
      })
      extra(...lug[2], 0.95, 0.14, 1.12, () => {
        // o rosto
        adesivo(c, 1, () => {
          c.beginPath()
          c.arc(0, 0, 82, 0, Math.PI * 2)
        }, mistura(m.c2, '#ffffff', 0.12))
        c.fillStyle = escuro
        for (const s of [-1, 1]) {
          c.beginPath()
          c.ellipse(s * 26, -16, 9, (t * 0.7) % 1.9 < 0.09 ? 2 : 14, 0, 0, Math.PI * 2)
          c.fill()
        }
        c.beginPath()
        c.moveTo(-40, 14)
        c.quadraticCurveTo(0, 74, 40, 14)
        c.closePath()
        c.fill()
      })
      extra(...lug[3], 1.1, -0.12, 1.1, () => {
        // o raio
        adesivo(c, 1, () => {
          c.beginPath()
          ;[[18, -96], [-56, 12], [-8, 12], [-26, 96], [58, -22], [10, -22], [42, -96]].forEach(([x, y]) => c.lineTo(x, y))
          c.closePath()
        }, terceira(m))
      })
      if (v && !q.logo) extra(...lug[4], 1.25, 0.1, 0.9, desenho('play', '#ffffff', escuro))
      if (q.logo) {
        const z = mola(pr(e, 0.1, 0.5))
        if (z > 0) {
          c.save()
          c.translate(cx, topo - hl / 2 - 20)
          c.rotate(-0.03)
          c.scale(z, z)
          const w = Math.min(420, ((q.logo.naturalWidth || 1) / (q.logo.naturalHeight || 1)) * 120)
          noLugar(c, 0, 0, () => {
            adesivo(c, z, () => caixa(c, -w / 2 - 24, -80, w + 48, 160, 36), fundoPara(q.logo!, '#ffffff', '#1b1630'), 8)
            poeLogo(c, q.logo!, 0, 0, w, 120)
          })
          c.restore()
        }
      }
      // as palavras
      const n = T.linhas.reduce((a, l) => a + l.ps.length, 0)
      let i = 0
      T.linhas.forEach((l, li) => {
        for (const w of l.ps) {
          const p = pr(e, 0.12 + i * Math.min(0.16, 1 / n), 0.34)
          const cor = cores[i % cores.length]
          const giro = 0.055 * treme(i * 2.3 + 1)
          i++
          if (p <= 0) continue
          const z = 1.7 - 0.7 * mola(p)
          c.save()
          c.translate(cx - l.w / 2 + w.x + w.w / 2, baseDa(T, topo, li) - T.cap / 2 + T.px * 0.03 * treme(i * 5) + 5 * Math.sin(t * 1.5 + i))
          c.rotate(giro + 0.2 * (1 - cl(p)) * (i % 2 ? 1 : -1))
          c.scale(z, z)
          c.globalAlpha = cl(p * 3)
          usar(c, T.f, T.px)
          const [x, y] = [-w.w / 2, T.cap / 2]
          c.lineJoin = 'round'
          sombra(c, alfa(escuro, 0.36), 12 + 40 * (1 - cl(p)), 10 + 46 * (1 - cl(p)))
          c.strokeStyle = '#ffffff'
          c.lineWidth = T.px * 0.27
          c.strokeText(w.s, x, y)
          semSombra(c)
          c.fillStyle = cor
          c.fillText(w.s, x, y)
          // o brilho do plástico
          c.fillStyle = degrade(c, 0, -T.cap * 0.62, 0, T.cap * 0.1, 'rgba(255,255,255,.34)', 'rgba(255,255,255,0)')
          c.fillText(w.s, x, y)
          c.restore()
        }
      })
      if (S) {
        const z = mola(pr(e, 1.2, 0.45))
        if (z > 0) {
          const [w, h] = [S.w + 84, S.alt + 40]
          c.save()
          c.translate(cx, topo + T.alt + 64 + S.alt / 2)
          c.rotate(-0.02)
          c.scale(z, z)
          adesivo(c, z, () => caixa(c, -w / 2, -h / 2, w, h, h / 2), escuro, 18)
          escreve(c, S, 0, -S.alt / 2, noTom({ ...q, fu: escuro, tx: '#ffffff', foto: null }, m.c2, 0.1))
          c.restore()
        }
      }
    },
  },
]
