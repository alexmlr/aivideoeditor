// Aberturas de cinema: o letreiro clássico, o trailer, o Super 8, o espaço, o suspense e as faixas de luz.
import { texturizar } from './motionBase'
import { acaso, alfa, bolha, bordas, caixa, chega, cheio, cl, cobre, deFoto, degrade, entre, escreve, freia, mistura, mola, NOITE, noTom, pr, respira, seLe, sobre, terceira, vai, type Letra, type Modelo } from './vinhetaBase'
import { baseDa, bloco, clarao, emPassos, graoVivo, logoNo, metal, porLinha, reflexo, semSombra, soltas, sombra, treme } from './vinhetaPecas'

const MARCELLUS: Letra = { id: 'marcellus', peso: 400, esp: 0.16, caixa: true }
const JOST_CAIXA: Letra = { id: 'jost', peso: 400, esp: 0.24, caixa: true }
const CINZEL: Letra = { id: 'cinzel', peso: 900, esp: 0.02, caixa: true }
const OSWALD_LEVE: Letra = { id: 'oswald', peso: 400, esp: 0.24, caixa: true }
const YELLOWTAIL: Letra = { id: 'yellowtail', peso: 400 }
const COURIER: Letra = { id: 'courier', peso: 700, esp: 0.06, caixa: true }
const MICHROMA: Letra = { id: 'michroma', peso: 400, esp: 0.08, caixa: true }
const BEBAS: Letra = { id: 'bebas', peso: 400, esp: 0.12, caixa: true }
const TIGHT: Letra = { id: 'intertight', peso: 800, esp: -0.03 }
const TIGHT_LEVE: Letra = { id: 'intertight', peso: 500, esp: 0 }

export const CINEMA: Modelo[] = [
  {
    id: 'cinema',
    n: 'Cinema',
    lado: 'abre',
    fam: 'cinema',
    alta: true,
    dica: 'Faixas pretas, poeira na luz e um letreiro que se abre devagar',
    fontes: [MARCELLUS, JOST_CAIXA],
    cores: ['#4aa6ff', '#ffb27a'],
    fundo: '#070a11',
    solta: true,
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, cy, tx, claro } = q
      if (q.foto) deFoto(q, 0.6)
      else {
        cheio(q, q.fu)
        const luz = chega(pr(e, 0, 1.6))
        const f = claro ? 0.5 : 1
        bolha(c, L * (0.12 + 0.05 * Math.sin(t * 0.3)), A * 0.2, Math.max(L, A) * 0.55, m.c1, 0.3 * f * luz)
        bolha(c, L * (0.9 - 0.06 * Math.sin(t * 0.26)), A * 0.86, Math.max(L, A) * 0.6, m.c2, 0.34 * f * luz)
        // a luz baixa atrás do letreiro
        c.save()
        c.translate(cx, cy + (v ? 60 : 40))
        c.scale(1, v ? 0.42 : 0.2)
        bolha(c, 0, 0, L * 0.62, m.c2, 0.4 * f * chega(pr(e, 0.5, 1.4)))
        c.restore()
      }
      // poeira na luz
      for (let i = 0; i < 46; i++) {
        const x = (L * acaso(i) + t * 34 * treme(i + 4) + L) % L
        const y = (A * acaso(i + 30) - t * (12 + 26 * acaso(i + 8)) + 4 * A) % A
        const r = 2 + 7 * acaso(i + 60) ** 3
        c.fillStyle = alfa([tx, m.c2, terceira(m)][i % 3], (0.1 + 0.5 * acaso(i + 90)) * (0.55 + 0.45 * Math.sin(t * 1.4 + i)) * chega(pr(e, 0.2, 1)))
        c.beginPath()
        c.arc(x, y, r, 0, Math.PI * 2)
        c.fill()
      }
      const B = bloco(q, MARCELLUS, JOST_CAIXA, { px: [150, 142], larg: [0.8, 0.86], linhas: [2, 5], linha: 1.16, menor: [34, 34], vao: 46 })
      logoNo(q, B, chega(pr(e, 0.5, 0.9)))
      // as letras acendem do meio para as pontas e se afastam bem devagar
      const abre = 0.955 + 0.045 * chega(t / D)
      const ls = soltas(c, B.T, 0, B.y1)
      const maior = Math.max(1, B.T.w / 2)
      sombra(c, alfa(m.c2, claro ? 0 : 0.5), 34)
      c.fillStyle = degrade(c, 0, B.y1, 0, B.y1 + B.T.alt, tx, noTom(q, m.c2, 0.62))
      for (const l of ls) {
        const longe = Math.abs(l.x + l.w / 2) / maior
        const p = chega(pr(e, 0.5 + longe * 0.55, 1))
        if (p <= 0) continue
        c.globalAlpha = p
        c.fillText(l.s, cx + (l.x + l.w / 2) * abre - l.w / 2, l.y)
      }
      semSombra(c)
      c.globalAlpha = 1
      if (B.S) {
        const p = chega(pr(e, 1.45, 0.9))
        c.globalAlpha = 0.86 * p
        escreve(c, B.S, cx, B.y2, tx)
        // um fio de cada lado
        if (!v) {
          const w = 150 * p
          const y = B.y2 + B.S.lh / 2
          c.fillStyle = degrade(c, cx - B.S.w / 2 - 40 - w, 0, cx - B.S.w / 2 - 40, 0, alfa(tx, 0), alfa(tx, 0.8))
          c.fillRect(cx - B.S.w / 2 - 40 - w, y, w, 2)
          c.fillStyle = degrade(c, cx + B.S.w / 2 + 40, 0, cx + B.S.w / 2 + 40 + w, 0, alfa(tx, 0.8), alfa(tx, 0))
          c.fillRect(cx + B.S.w / 2 + 40, y, w, 2)
        }
        c.globalAlpha = 1
      }
      // o reflexo da lente atravessa a tela
      const f = pr(e, 0.45, 1.5)
      if (f > 0 && f < 1) {
        const x = L * (-0.15 + 1.3 * vai(f))
        const y = B.y1 + B.T.alt / 2
        const k = Math.sin(Math.PI * f)
        c.save()
        c.globalCompositeOperation = claro ? 'source-over' : 'screen'
        c.fillStyle = degrade(c, x - L * 0.5, 0, x + L * 0.5, 0, alfa(m.c1, 0), alfa(m.c1, 0.85 * k), alfa('#ffffff', k), alfa(m.c1, 0.85 * k), alfa(m.c1, 0))
        c.fillRect(x - L * 0.5, y - 3, L, 6)
        c.save()
        c.translate(x, y)
        c.scale(1, 0.16)
        bolha(c, 0, 0, L * 0.34, m.c1, 0.75 * k)
        c.restore()
        bolha(c, x, y, 150, '#ffffff', 0.8 * k)
        for (const [d, r] of [[0.45, 60], [0.8, 34], [1.3, 90]]) bolha(c, x + (cx - x) * 2 * d, y + 30 * d, r, m.c1, 0.35 * k)
        c.restore()
      }
      bordas(q, 0.55)
      graoVivo(q, 0.5)
      const h = (v ? A * 0.105 : A * 0.118) * vai(pr(e, 0, 0.9))
      c.fillStyle = '#000000'
      c.fillRect(0, 0, L, h)
      c.fillRect(0, A - h, L, h)
    },
  },
  {
    id: 'trailer',
    n: 'Trailer',
    lado: 'abre',
    fam: 'cinema',
    dica: 'O título de metal bate na tela, com brasas e um clarão',
    fontes: [CINZEL, OSWALD_LEVE],
    cores: ['#f0b64a', '#ff5a1f'],
    fundo: '#0c0605',
    tinta: (m) => seLe(m.c1, m.cf),
    desenha(q) {
      const { c, L, A, t, D, e, m, cx, cy, tx, claro } = q
      const bate = 0.5
      if (q.foto) deFoto(q, 0.72)
      else {
        cheio(q, q.fu)
        const f = claro ? 0.45 : 1
        bolha(c, cx, A * 1.04, Math.max(L, A) * 0.62, m.c2, f * (0.42 + 0.06 * Math.sin(t * 5)))
        bolha(c, cx, cy, L * 0.5, m.c1, 0.2 * f * chega(pr(e, bate, 0.4)))
        // fumaça
        for (let i = 0; i < 5; i++) bolha(c, L * ((acaso(i) + t * 0.02 * (i % 2 ? 1 : -1) + 1) % 1), A * (0.5 + 0.45 * acaso(i + 7)), Math.max(L, A) * 0.3, mistura(m.c2, NOITE, 0.6), 0.35 * f)
      }
      // brasas que sobem
      for (let i = 0; i < 80; i++) {
        const u = (t * (0.13 + 0.24 * acaso(i)) + acaso(i + 50)) % 1
        const x = L * acaso(i + 20) + 90 * Math.sin(t * 1.6 + i) * u
        const y = A * (1.05 - 1.1 * u)
        const r = 1.6 + 5 * acaso(i + 70) ** 2
        c.fillStyle = alfa(i % 4 ? mistura(m.c2, m.c1, acaso(i + 33)) : terceira(m), (1 - u) * (0.5 + 0.5 * Math.sin(t * 11 + i * 3)))
        c.beginPath()
        c.ellipse(x, y, r, r * 1.7, 0.4 * Math.sin(t * 2 + i), 0, Math.PI * 2)
        c.fill()
      }
      const B = bloco(q, CINZEL, OSWALD_LEVE, { px: [212, 186], larg: [0.84, 0.9], linhas: [2, 5], linha: 1.04, menor: [40, 38], vao: 44 })
      const p = pr(e, 0.12, bate - 0.12)
      const depois = pr(e, bate, 0.45)
      const abalo = 16 * (1 - depois) * (e >= bate ? 1 : 0)
      const k = Math.floor(t * 40)
      c.save()
      c.translate(abalo * treme(k), abalo * treme(k + 9))
      respira(q, 0.045)
      logoNo(q, B, mola(pr(e, bate + 0.1, 0.5)))
      if (p > 0) {
        const z = 1 + 2.4 * (1 - p) ** 2.4
        const yc = B.y1 + B.T.alt / 2
        c.save()
        c.globalAlpha = cl(p * 1.5)
        c.translate(cx, yc)
        c.scale(z, z)
        c.translate(-cx, -yc)
        porLinha(B.T, B.y1, (l, _, y) => {
          const base = baseDa(l, y)
          // a espessura do metal
          for (let i = 7; i > 0; i--) escreve(c, l, cx, y + i * 1.6, mistura(tx, NOITE, 0.62 + 0.04 * i))
          sombra(c, alfa(NOITE, 0.6), 40, 18)
          escreve(c, l, cx, y, metal(c, base - l.cap, base, tx, 0.1 * Math.sin(t * 0.8)))
          semSombra(c)
          const r = pr(t, D * 0.36, 1.1)
          if (r > 0 && r < 1) escreve(c, l, cx, y, reflexo(c, cx - B.T.w / 2, B.T.w, r))
        })
        c.restore()
      }
      if (B.S) {
        const s = chega(pr(e, bate + 0.75, 0.7))
        c.globalAlpha = s
        escreve(c, B.S, cx, B.y2, q.foto || !claro ? '#f4e9d8' : sobre(q.fu))
        c.globalAlpha = 1
      }
      c.restore()
      // faíscas e o anel do impacto
      if (depois > 0 && depois < 1) {
        const y0 = B.y1 + B.T.alt / 2
        for (let i = 0; i < 44; i++) {
          const a = acaso(i + 3) * Math.PI * 2
          const r = (180 + 900 * acaso(i + 14)) * chega(depois)
          c.strokeStyle = alfa(i % 3 ? m.c1 : '#ffffff', 1 - depois)
          c.lineWidth = 4 * (1 - depois) + 1
          c.beginPath()
          c.moveTo(cx + Math.cos(a) * (B.T.w * 0.25 + r), y0 + Math.sin(a) * r * 0.5)
          c.lineTo(cx + Math.cos(a) * (B.T.w * 0.25 + r + 60), y0 + Math.sin(a) * (r + 60) * 0.5)
          c.stroke()
        }
        c.save()
        c.translate(cx, y0)
        c.scale(1, 0.1)
        bolha(c, 0, 0, L * 0.7 * (0.5 + 0.5 * chega(depois)), m.c1, 0.9 * (1 - depois))
        c.restore()
        clarao(q, mistura(m.c1, '#ffffff', 0.7), 0.85 * (1 - depois) ** 3)
      }
      bordas(q, 0.65)
      graoVivo(q, 0.45)
    },
  },
  {
    id: 'super8',
    n: 'Super 8',
    lado: 'abre',
    fam: 'cinema',
    alta: true,
    dica: 'Filme antigo: luz que vaza, riscos, poeira e letra manuscrita',
    fontes: [YELLOWTAIL, COURIER],
    cores: ['#ff8a2b', '#ffe9c4'],
    fundo: '#4a2214',
    tinta: (m) => seLe(m.c2, m.cf),
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, foto, claro } = q
      const n = Math.floor(t * 18)
      cheio(q, '#0b0706')
      // a janela do filme, com os furos do lado
      const [x0, y0, w, h] = v ? [104, 90, L - 104 - 44, A - 180] : [176, 44, L - 176 - 70, A - 88]
      c.save()
      c.translate(3.5 * treme(n), 4 * treme(n + 7) + (acaso(n + 3) > 0.94 ? 16 : 0))
      caixa(c, x0, y0, w, h, 58)
      c.clip()
      if (foto) {
        cobre(c, foto, x0, y0, w, h, 1.04)
        c.fillStyle = alfa(mistura(fu, NOITE, 0.35), 0.52)
        c.fillRect(x0, y0, w, h)
        c.fillStyle = alfa(m.c1, 0.16)
        c.fillRect(x0, y0, w, h)
      } else {
        c.fillStyle = degrade(c, x0, y0, x0 + w, y0 + h, mistura(fu, m.c1, 0.3), fu, mistura(fu, NOITE, claro ? 0.1 : 0.4))
        c.fillRect(x0, y0, w, h)
      }
      // a luz que vaza pelas bordas
      const vaza = 0.75 + 0.25 * Math.sin(t * 7) * acaso(n)
      const R = Math.max(L, A)
      bolha(c, x0 + w * (0.02 + 0.1 * Math.sin(t * 0.9)), y0 + h * (0.3 + 0.25 * Math.sin(t * 0.6)), R * 0.4, m.c1, 0.85 * vaza)
      bolha(c, x0 + w * (1.02 - 0.12 * Math.sin(t * 0.7 + 1)), y0 + h * (0.7 + 0.2 * Math.cos(t * 0.8)), R * 0.34, mistura(m.c1, '#ff2a1a', 0.55), 0.75 * vaza)
      bolha(c, x0 + w * (0.7 + 0.2 * Math.sin(t * 0.5)), y0 - h * 0.05, R * 0.24, terceira(m), 0.4 * vaza)
      const B = bloco(q, YELLOWTAIL, COURIER, { px: [270, 280], larg: [0.72, 0.76], linhas: [2, 4], linha: 0.98, menor: [40, 36], largMenor: [0.6, 0.74], vao: v ? 70 : 56 })
      const xc = x0 + w / 2 + (cx - x0 - w / 2) * 0.2
      logoNo(q, B, chega(pr(e, 0.15, 0.6)), xc)
      // a frase se escreve, linha por linha, no ritmo do filme
      const ee = emPassos(e, 18)
      const cada = 0.95 / Math.max(1, B.T.linhas.length)
      porLinha(B.T, B.y1, (l, i, y) => {
        const p = vai(pr(ee, 0.25 + i * cada, cada + 0.12))
        if (p <= 0) return
        const lar = l.w + l.px * 0.7
        c.save()
        c.beginPath()
        c.rect(l.dir ? xc + lar / 2 - lar * p : xc - lar / 2, y - l.px * 0.35, lar * p, l.lh + l.px * 0.7)
        c.clip()
        sombra(c, alfa(NOITE, 0.5), 16, 7, 5)
        escreve(c, l, xc, y, tx)
        semSombra(c)
        c.restore()
      })
      // o arremate por baixo
      const u = vai(pr(ee, 1.25, 0.4))
      if (u > 0) {
        const y = B.y1 + B.T.alt + (v ? 22 : 16)
        const lar = Math.min(B.T.w * 0.7, 700)
        c.strokeStyle = m.c1
        c.lineWidth = 11
        c.lineCap = 'round'
        c.setLineDash([lar * 1.25 * u, 4000])
        c.beginPath()
        c.moveTo(xc - lar / 2, y + 12)
        c.bezierCurveTo(xc - lar * 0.2, y - 20, xc + lar * 0.2, y - 14, xc + lar / 2, y - 2)
        c.quadraticCurveTo(xc + lar * 0.3, y + 6, xc + lar * 0.2, y + 24)
        c.stroke()
        c.setLineDash([])
      }
      if (B.S && ee > 1.4) {
        c.globalAlpha = 0.95
        escreve(c, B.S, xc, B.y2 + 14, noTom(q, m.c2, 0.4))
        c.globalAlpha = 1
      }
      // riscos, pelos e poeira
      for (let i = 0; i < 3; i++) {
        if (acaso(n * 3 + i) < 0.45) continue
        c.fillStyle = alfa(i % 2 ? '#ffffff' : '#120a06', 0.32)
        c.fillRect(x0 + w * acaso(Math.floor(t * 3) + i * 5) + 3 * treme(n), y0, 2.5, h)
      }
      for (let i = 0; i < 12; i++) {
        c.fillStyle = alfa(acaso(n + i) > 0.5 ? '#120a06' : '#fff4dd', 0.6)
        c.beginPath()
        c.ellipse(x0 + w * acaso(n * 7 + i), y0 + h * acaso(n * 11 + i), 1.5 + 7 * acaso(n + i * 3) ** 3, 2 + 3 * acaso(n + i), acaso(i) * 6, 0, Math.PI * 2)
        c.fill()
      }
      if (acaso(n + 21) > 0.7) {
        const [x, y] = [x0 + w * acaso(n + 2), y0 + h * acaso(n + 5)]
        c.strokeStyle = alfa('#120a06', 0.6)
        c.lineWidth = 2.5
        c.beginPath()
        c.moveTo(x, y)
        c.quadraticCurveTo(x + 40, y + 60 * treme(n), x + 70, y + 20)
        c.stroke()
      }
      // a luz do projetor oscila
      c.fillStyle = alfa(acaso(n + 1) > 0.5 ? '#ffffff' : NOITE, 0.05 * acaso(n + 13))
      c.fillRect(x0, y0, w, h)
      const g = c.createRadialGradient(x0 + w / 2, y0 + h / 2, Math.min(w, h) * 0.42, x0 + w / 2, y0 + h / 2, Math.hypot(w, h) * 0.56)
      g.addColorStop(0, alfa(NOITE, 0))
      g.addColorStop(1, alfa(NOITE, 0.6))
      c.fillStyle = g
      c.fillRect(x0, y0, w, h)
      c.fillStyle = alfa('#fff1d6', 0.95 * (1 - chega(pr(e, 0, 0.38))))
      c.fillRect(x0, y0, w, h)
      c.restore()
      // os furos do filme passam
      const passo = v ? 640 : 540
      for (let i = -1; i < A / passo + 1; i++) {
        const y = i * passo + (((t * 18) % 1) * 26 - 13) + passo / 2
        c.fillStyle = alfa(mistura(m.c2, '#ffffff', 0.4), 0.92)
        caixa(c, v ? 22 : 56, y - 62, v ? 56 : 72, 124, 18)
        c.fill()
      }
      graoVivo(q, 0.7, 18)
    },
  },
  {
    id: 'espaco',
    n: 'Espaço',
    lado: 'abre',
    fam: 'cinema',
    dica: 'As estrelas passam voando e o sol nasce atrás do planeta',
    fontes: [MICHROMA, JOST_CAIXA],
    cores: ['#4d7bff', '#ffd6a0'],
    fundo: '#04050e',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, claro } = q
      if (q.foto) deFoto(q, 0.7)
      else {
        cheio(q, q.fu)
        const f = claro ? 0.5 : 1
        bolha(c, L * 0.2, A * 0.2, Math.max(L, A) * 0.5, m.c1, 0.2 * f)
        bolha(c, L * 0.86, A * 0.34, Math.max(L, A) * 0.42, mistura(m.c1, '#c23bff', 0.6), 0.2 * f)
      }
      // a viagem: rápida no começo, quase parada depois
      const foi = (x: number) => 2.1 * (1 - Math.exp(-2.6 * x)) + 0.03 * x
      const [agora, antes] = [foi(e), foi(Math.max(0, e - 0.05))]
      c.lineCap = 'round'
      for (let i = 0; i < 230; i++) {
        const a = acaso(i) * Math.PI * 2
        const r = 60 + 900 * Math.sqrt(acaso(i + 300))
        const z = (o: number) => {
          const x = 1 - ((acaso(i + 600) + o) % 1)
          return 0.06 + x * 0.94
        }
        const [z1, z0] = [z(agora), z(antes)]
        if (z0 < z1) continue
        const [k1, k0] = [0.42 / z1, 0.42 / z0]
        const [x1, y1] = [cx + Math.cos(a) * r * k1, cy + Math.sin(a) * r * k1]
        if (x1 < -50 || x1 > L + 50 || y1 < -50 || y1 > A + 50) continue
        c.strokeStyle = alfa(i % 5 ? tx : mistura(m.c1, tx, 0.4), cl((1 - z1) * 1.7) * (0.75 + 0.25 * Math.sin(t * 3 + i)))
        c.lineWidth = Math.min(6, 1.3 / z1)
        c.beginPath()
        c.moveTo(cx + Math.cos(a) * r * k0, cy + Math.sin(a) * r * k0)
        c.lineTo(x1 + 0.1, y1)
        c.stroke()
      }
      // o planeta sobe por baixo, com o sol na beirada
      const s = chega(pr(e, 0.55, 1.5))
      const R = v ? 1050 : 1500
      const yp = A + R - (v ? 330 : 215) * s + 40 * (1 - s)
      if (s > 0) {
        const topo = yp - R
        const sol = chega(pr(e, 1, 1.5))
        c.save()
        if (!claro) c.globalCompositeOperation = 'screen'
        c.save()
        c.translate(cx, topo)
        c.scale(1, 0.4)
        bolha(c, 0, 0, L * 0.72, m.c1, 0.8 * s)
        c.restore()
        bolha(c, cx, topo, (v ? 520 : 640) * (0.5 + 0.5 * sol), m.c2, 0.95 * sol)
        c.restore()
        c.save()
        c.beginPath()
        c.arc(cx, yp, R, 0, Math.PI * 2)
        c.clip()
        c.fillStyle = degrade(c, 0, topo, 0, topo + 330, mistura(m.c1, NOITE, 0.45), mistura(m.c1, NOITE, 0.84), mistura(m.c1, NOITE, 0.94))
        c.fillRect(0, topo - 5, L, A)
        bolha(c, cx, topo, 430, terceira(m), 0.55 * sol)
        c.restore()
        c.strokeStyle = degrade(c, cx - L * 0.5, 0, cx + L * 0.5, 0, alfa(m.c1, 0), m.c1, '#ffffff', m.c1, alfa(m.c1, 0))
        c.lineWidth = 7
        sombra(c, m.c1, 40)
        c.beginPath()
        c.arc(cx, yp, R, -Math.PI, 0)
        c.stroke()
        semSombra(c)
        // o brilho do sol
        c.fillStyle = degrade(c, cx - L * 0.42 * sol, 0, cx + L * 0.42 * sol, 0, alfa(m.c2, 0), alfa('#ffffff', 0.9 * sol), alfa(m.c2, 0))
        c.fillRect(cx - L * 0.42 * sol, topo - 2, L * 0.84 * sol, 4)
        bolha(c, cx, topo, 130 * sol, '#ffffff', 0.95 * sol)
      }
      c.translate(0, v ? -110 : -84)
      const B = bloco(q, MICHROMA, JOST_CAIXA, { px: [128, 124], larg: [0.82, 0.88], linhas: [2, 5], linha: 1.2, menor: [36, 36], vao: 40 })
      logoNo(q, B, chega(pr(e, 0.6, 0.8)))
      const z = 1.22 - 0.22 * freia(pr(e, 0.6, 1.6))
      c.translate(cx, cy)
      c.scale(z, z)
      c.translate(-cx, -cy)
      const cor = degrade(c, 0, B.y1, 0, B.y1 + B.T.alt, tx, noTom(q, m.c1, 0.55))
      escreve(c, B.T, cx, B.y1, cor, { op: (i) => chega(pr(e, 0.62 + i * 0.13, 0.9)) })
      if (B.S) escreve(c, B.S, cx, B.y2, alfa(tx, 0.85 * chega(pr(e, 1.45, 0.8))))
    },
  },
  {
    id: 'suspense',
    n: 'Suspense',
    lado: 'abre',
    fam: 'cinema',
    dica: 'Uma lanterna procura o título no escuro até a luz acender',
    fontes: [BEBAS, OSWALD_LEVE],
    cores: ['#e3162c', '#efe8d9', '#c9a86a'],
    fundo: '#080808',
    tinta: (m) => seLe(m.c2, m.cf),
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.78)
      else cheio(q, fu)
      const B = bloco(q, BEBAS, OSWALD_LEVE, { px: [270, 270], larg: [0.84, 0.86], linhas: [2, 5], linha: 0.98, menor: [38, 38], vao: 58 })
      const yc = B.y1 + B.T.alt / 2
      const acende = 1.45
      // a lanterna vai e volta pela frase
      const p = pr(e, 0, acende)
      const w = Math.max(400, B.T.w)
      const lx = cx + (w / 2 + 160) * (p < 0.6 ? -1 + 2 * vai(p / 0.6) : 1 - 1 * vai((p - 0.6) / 0.4)) + 12 * Math.sin(t * 5)
      const ly = yc + (v ? 170 : 60) * Math.sin(p * 7) + 10 * Math.cos(t * 4)
      const R = v ? 330 : 380
      const pisca = e < acende ? 0 : e < acende + 0.32 ? (acaso(Math.floor(e * 30)) > 0.5 ? 0.85 : 0.1) : 0.95 + 0.05 * Math.sin(t * 17) * acaso(Math.floor(t * 9))
      // a parede que a luz mostra
      const parede = (x: number, y: number, r: number, k: number, luz = tx) => {
        c.save()
        c.beginPath()
        c.arc(x, y, r, 0, Math.PI * 2)
        c.clip()
        bolha(c, x, y, r, mistura(fu, luz, 0.5), k)
        c.globalCompositeOperation = 'overlay'
        texturizar(c, 'papel', x - r, y - r, r * 2, r * 2, 1)
        c.restore()
      }
      if (e < acende + 0.32) {
        parede(lx, ly, R * 1.9, 0.55 * cl(e * 5))
        parede(lx, ly, R * 0.95, 0.75 * cl(e * 5))
      }
      if (pisca) parede(cx, yc, L * (v ? 0.95 : 0.66), 0.6 * pisca, terceira(m))
      // fumaça
      for (let i = 0; i < 4; i++) bolha(c, L * ((acaso(i) + t * 0.03 * (i % 2 ? 1 : -1) + 2) % 1), A * (0.3 + 0.55 * acaso(i + 9)), Math.max(L, A) * 0.28, tx, claro ? 0.02 : 0.05)
      respira(q, 0.05)
      logoNo(q, B, pisca)
      if (e < acende + 0.32) {
        const g = c.createRadialGradient(lx, ly, 0, lx, ly, R)
        g.addColorStop(0, tx)
        g.addColorStop(0.55, alfa(tx, 0.8))
        g.addColorStop(1, alfa(tx, 0))
        c.globalAlpha = cl(e * 6)
        escreve(c, B.T, cx, B.y1, g)
        c.globalAlpha = 1
      }
      if (pisca) {
        c.globalAlpha = pisca
        sombra(c, alfa(tx, claro ? 0 : 0.35), 40)
        escreve(c, B.T, cx, B.y1, tx)
        semSombra(c)
        c.globalAlpha = 1
      }
      // o risco vermelho
      const k = freia(pr(e, acende + 0.3, 0.5))
      if (k > 0) {
        const y = B.y1 + B.T.alt + 24
        const lar = Math.max(280, B.T.w) * k
        sombra(c, m.c1, 36)
        c.fillStyle = m.c1
        c.beginPath()
        c.moveTo(cx - lar / 2, y + 3)
        c.lineTo(cx, y - 5)
        c.lineTo(cx + lar / 2, y + 3)
        c.lineTo(cx, y + 9)
        c.closePath()
        c.fill()
        semSombra(c)
      }
      if (B.S) escreve(c, B.S, cx, B.y2 + 10, alfa(q.foto ? tx : seLe(terceira(m), fu, 4.5), 0.9 * chega(pr(e, acende + 0.55, 0.6))))
      bordas(q, 0.85)
      graoVivo(q, 0.8)
    },
  },
  {
    id: 'streaming',
    n: 'Streaming',
    lado: 'abre',
    fam: 'cinema',
    alta: true,
    dica: 'Faixas de luz caem, se abrem e deixam o título na tela',
    fontes: [TIGHT, TIGHT_LEVE],
    cores: ['#ff2d55', '#7b3dff'],
    fundo: '#050508',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, claro } = q
      if (q.foto) deFoto(q, 0.72)
      else cheio(q, q.fu)
      const B = bloco(q, TIGHT, TIGHT_LEVE, { px: [230, 224], larg: [0.86, 0.88], linhas: [2, 5], linha: 0.98, menor: [46, 46], vao: 40 })
      const yc = B.y1 + B.T.alt / 2
      const N = v ? 30 : 54
      // as faixas caem, abrem para os lados e ficam acesas, bem fracas, atrás do título
      const abre = vai(pr(e, 0.55, 0.85))
      c.save()
      if (!claro) c.globalCompositeOperation = 'screen'
      for (let i = 0; i < N; i++) {
        const u = (i + 0.5) / N
        const ini = 0.38 * acaso(i + 2)
        const cai = freia(pr(e, ini, 0.7))
        if (cai <= 0) continue
        const lado = u - 0.5
        const x = cx + lado * L * 1.04 * (0.34 + 0.66 * abre + 0.5 * abre * abre * Math.abs(lado))
        const w = ((L / N) * (0.25 + 0.9 * acaso(i + 40))) * (1 + 1.6 * abre * (1 - abre) * 4)
        const cor = entre(m, cl(u + 0.25 * treme(i + 5)))
        const forca = (0.95 - 0.8 * chega(pr(e, 0.75, 0.9))) * (0.7 + 0.3 * Math.sin(t * 2.2 + i * 1.9))
        const y1 = A * cai
        c.fillStyle = degrade(c, 0, y1 - A * 1.05, 0, y1 + 40, alfa(cor, 0.05), alfa(cor, forca), alfa(mistura(cor, '#ffffff', 0.7), forca), alfa(cor, 0))
        c.fillRect(x - w / 2, y1 - A * 1.05, w, A * 1.05 + 40)
      }
      const k = chega(pr(e, 0.7, 0.5)) * (1 - 0.75 * chega(pr(e, 1.1, 1.2)))
      c.save()
      c.translate(cx, yc)
      c.scale(1, v ? 1.4 : 0.6)
      bolha(c, 0, 0, L * 0.62, terceira(m), 0.8 * k)
      c.restore()
      c.restore()
      respira(q, 0.045)
      logoNo(q, B, chega(pr(e, 0.8, 0.6)))
      // cada letra vem como uma faixa de luz e encolhe até o tamanho dela
      const ls = soltas(c, B.T, cx, B.y1)
      for (const l of ls) {
        const p = freia(pr(e, 0.72 + 0.4 * acaso(l.i + 8), 0.85))
        if (p <= 0) continue
        const cor = entre(m, cl((l.x - cx) / Math.max(1, B.T.w) + 0.5))
        const meio = l.y - B.T.cap / 2
        c.save()
        c.translate(0, meio)
        c.scale(1, 1 + 9 * (1 - p))
        c.translate(0, -meio)
        c.globalAlpha = cl(p * 1.2)
        c.fillStyle = p < 1 ? mistura(cor, tx, p ** 3) : tx
        c.fillText(l.s, l.x, l.y)
        c.restore()
      }
      // uma luz da cor delas corre por cima
      const r = pr(e, 1.5, 1.1)
      if (r > 0 && r < 1) escreve(c, B.T, cx, B.y1, reflexo(c, cx - B.T.w / 2, B.T.w, r, m.c1, 0.9))
      if (B.S) escreve(c, B.S, cx, B.y2, alfa(tx, 0.82 * chega(pr(e, 1.4, 0.6))))
    },
  },
]
