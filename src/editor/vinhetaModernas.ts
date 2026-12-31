// Aberturas modernas: líquido, formas geométricas, cartões (bento) e a mínima.
import { daDireita } from '../core/escritas'
import { quica } from './motionBase'
import { acaso, alfa, bolha, caixa, chega, cheio, cl, cobre, deFoto, degrade, entre, escreve, freia, mistura, mola, NOITE, poeLogo, pr, respira, seLe, sobre, terceira, texto, vai, type Letra, type Modelo, type Quadro } from './vinhetaBase'
import { bloco, logoNo, organico, pontas, soltas } from './vinhetaPecas'

const BRICOLAGE: Letra = { id: 'bricolage', peso: 800, esp: -0.035 }
const BRICOLAGE_LEVE: Letra = { id: 'bricolage', peso: 500, esp: -0.01 }
const SPARTAN: Letra = { id: 'spartan', peso: 800, esp: -0.045 }
const SPARTAN_LEVE: Letra = { id: 'spartan', peso: 500, esp: -0.01 }
const GEIST: Letra = { id: 'geist', peso: 700, esp: -0.045 }
const GEIST_LEVE: Letra = { id: 'geist', peso: 500, esp: -0.01 }
const INSTRUMENT: Letra = { id: 'instrument', peso: 400, esp: -0.025 }
const JOST: Letra = { id: 'jost', peso: 500, esp: 0.01 }

/** As peças do Formas, num quadrado de lado s em volta do zero. */
function peca(q: Quadro, tipo: number, s: number, cor: string, outra: string) {
  const { c } = q
  const r = s / 2
  c.fillStyle = cor
  c.beginPath()
  if (tipo === 0) c.arc(0, 0, r, 0, Math.PI * 2)
  else if (tipo === 1) {
    c.moveTo(-r, -r)
    c.arc(-r, -r, s, 0, Math.PI / 2)
  } else if (tipo === 2) c.arc(0, -r, r, 0, Math.PI)
  else if (tipo === 3) {
    c.moveTo(-r, -r)
    c.lineTo(r, r)
    c.lineTo(-r, r)
  } else if (tipo === 4) {
    // uma folha
    c.moveTo(-r, -r)
    c.arc(-r, r, s, -Math.PI / 2, 0)
    c.arc(r, -r, s, Math.PI / 2, Math.PI)
  } else if (tipo === 5) for (const [x, y] of [[-r, -r], [0, 0]]) c.rect(x, y, r, r)
  else c.rect(-r, -r, s, s)
  c.fill()
  c.fillStyle = outra
  c.beginPath()
  if (tipo === 0) c.arc(0, 0, r * 0.42, 0, Math.PI * 2)
  else if (tipo === 1) {
    c.moveTo(-r, -r)
    c.arc(-r, -r, s * 0.5, 0, Math.PI / 2)
  } else if (tipo === 2) c.arc(0, r, r, Math.PI, 0)
  else if (tipo === 6) for (let i = 0; i < 4; i++) c.rect(-r, -r + (i * s) / 4, s, s / 8)
  c.fill()
}

export const MODERNAS: Modelo[] = [
  {
    id: 'liquido',
    n: 'Líquido',
    lado: 'abre',
    fam: 'moderna',
    alta: true,
    dica: 'Ondas de cor enchem a tela e o título boia no meio',
    fontes: [BRICOLAGE, BRICOLAGE_LEVE],
    cores: ['#5a2cff', '#ff86c8'],
    fundo: '#fdf2e5',
    tinta: (m) => seLe(mistura(m.c1, NOITE, 0.68), m.cf, 4.5),
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx } = q
      const onda = (ini: number, dur: number, s: number) => {
        const p = vai(pr(e, ini, dur))
        const amp = 14 + (v ? 80 : 100) * Math.sin(Math.PI * p)
        const y0 = A + 150 - (A + 330) * p
        c.beginPath()
        c.moveTo(-20, A + 20)
        for (let x = -20; x <= L + 40; x += 30) c.lineTo(x, y0 + amp * Math.sin(x / (v ? 190 : 290) + t * 3.4 + s) + amp * 0.35 * Math.sin(x / 118 - t * 2.3 + s * 2))
        c.lineTo(L + 40, A + 20)
        c.closePath()
        return p
      }
      cheio(q, degrade(c, 0, 0, L, A, m.c1, mistura(m.c1, NOITE, 0.25)))
      if (onda(0, 0.95, 0) > 0) {
        c.fillStyle = m.c2
        c.fill()
      }
      if (onda(0.2, 0.95, 2) > 0) {
        c.fillStyle = terceira(m)
        c.fill()
      }
      if (onda(0.42, 0.95, 4) <= 0) return
      c.save()
      c.clip()
      if (q.foto) deFoto(q)
      else {
        cheio(q, q.fu)
        // as manchas dos cantos, que nunca param
        const R = Math.min(L, A)
        const p = freia(pr(e, 0.7, 1.4))
        organico(c, L * (v ? 0.03 : 0.015), A * (v ? 0.03 : 0), R * (v ? 0.5 : 0.41) * p, R * (v ? 0.44 : 0.36) * p, t * 1.3, 1, 0.13)
        c.fillStyle = degrade(c, 0, 0, R * 0.4, R * 0.4, m.c1, mistura(m.c1, m.c2, 0.35))
        c.fill()
        organico(c, L * 0.98, A * 0.99, R * 0.56 * p, R * 0.48 * p, t * 1.2, 5, 0.14)
        c.fillStyle = degrade(c, L, A, L - R * 0.5, A - R * 0.4, m.c2, mistura(m.c2, m.c1, 0.3))
        c.fill()
        // gotas que se soltam
        for (let i = 0; i < 9; i++) {
          const u = (t * (0.05 + 0.05 * acaso(i)) + acaso(i + 3)) % 1
          const esq = i % 2 === 0
          const x = (esq ? L * (0.03 + (v ? 0.2 : 0.11) * acaso(i + 11)) : L * (0.97 - (v ? 0.2 : 0.11) * acaso(i + 11))) + 18 * Math.sin(t * 1.2 + i)
          const y = v ? (esq ? A * (0.1 + 0.24 * u) : A * (0.92 - 0.24 * u)) : esq ? A * (0.2 + 0.7 * u) : A * (0.8 - 0.7 * u)
          c.fillStyle = alfa(esq ? m.c1 : m.c2, 0.95 * Math.sin(Math.PI * u) * p)
          c.beginPath()
          c.ellipse(x, y, 10 + 22 * acaso(i + 5), 11 + 24 * acaso(i + 5), 0, 0, Math.PI * 2)
          c.fill()
        }
      }
      respira(q, 0.03)
      const B = bloco(q, BRICOLAGE, BRICOLAGE_LEVE, { px: [190, 150], larg: [0.72, 0.84], linhas: [3, 5], linha: 1, menor: [50, 48] })
      logoNo(q, B, mola(pr(e, 0.8, 0.6)))
      escreve(c, B.T, cx, B.y1, tx, { sobe: (i) => mola(pr(e, 0.9 + i * 0.07, 0.7)) })
      if (B.S) {
        const k = chega(pr(e, 1.35, 0.6))
        c.globalAlpha = 0.86 * k
        escreve(c, B.S, cx, B.y2 + 24 * (1 - k), tx)
      }
      c.restore()
    },
  },
  {
    id: 'formas',
    n: 'Formas',
    lado: 'abre',
    fam: 'moderna',
    dica: 'Peças geométricas giram, se encaixam e abrem espaço para o título',
    fontes: [SPARTAN, SPARTAN_LEVE],
    cores: ['#ff4b3a', '#ffc63a'],
    fundo: '#f6efe2',
    tinta: '#172033',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu } = q
      const s = 216
      const [cols, lins] = v ? [5, 9] : [9, 5]
      const [x0, y0] = [(L - cols * s) / 2, (A - lins * s) / 2]
      // o miolo, onde fica o título
      const dentro = (a: number, b: number) => (v ? b > 1 && b < 7 : a > 0 && a < 8 && b > 0 && b < 4)
      cheio(q, fu)
      if (q.foto) {
        c.save()
        c.beginPath()
        if (v) c.rect(0, y0 + 2 * s, L, 5 * s)
        else c.rect(x0 + s, y0 + s, 7 * s, 3 * s)
        c.clip()
        deFoto(q)
        c.restore()
      }
      const escuro = sobre(fu) === '#ffffff' ? mistura(fu, '#ffffff', 0.86) : '#172033'
      const pares: [string, string, string][] = [
        [m.c1, escuro, fu], [fu, m.c1, m.c2], [m.c2, m.c1, escuro], [escuro, m.c2, m.c1], [fu, escuro, m.c2], [m.c1, m.c2, fu], [terceira(m), fu, m.c1],
      ]
      for (let b = 0; b < lins; b++)
        for (let a = 0; a < cols; a++) {
          const n = a * 7 + b * 13
          const longe = Math.hypot(a - (cols - 1) / 2, b - (lins - 1) / 2)
          const entra = freia(pr(e, 0.02 + (a + b) * 0.032, 0.6))
          const sai = dentro(a, b) ? vai(pr(e, 0.72 + longe * 0.06, 0.42)) : 0
          if (entra <= 0 || sai >= 1) continue
          // de vez em quando, uma peça da moldura vira de lado
          const u = Math.max(0, (t - 1.5 - 2.6 * acaso(n + 1)) / 2.6)
          const vira = dentro(a, b) ? 0 : Math.floor(u) + vai((u % 1) * 4)
          const z = entra * (1 - sai)
          const [fundo, cor, outra] = pares[Math.floor(acaso(n) * pares.length)]
          c.save()
          c.translate(x0 + (a + 0.5) * s, y0 + (b + 0.5) * s)
          c.rotate(-Math.PI * (1 - entra) + (Math.PI / 2) * (Math.floor(acaso(n + 5) * 4) + vira + sai))
          c.scale(z, z)
          c.fillStyle = fundo
          c.fillRect(-s / 2 - 0.6, -s / 2 - 0.6, s + 1.2, s + 1.2)
          peca(q, Math.floor(acaso(n + 9) * 7), s, cor, outra)
          c.restore()
        }
      const B = bloco(q, SPARTAN, SPARTAN_LEVE, { px: [212, 172], larg: [0.68, 0.88], linhas: [3, 5], linha: 0.98, menor: [46, 46], largMenor: [0.6, 0.82], vao: 30, logo: 110, cabe: [0.52, 0.5] })
      logoNo(q, B, mola(pr(e, 1, 0.6)))
      escreve(c, B.T, cx, B.y1, tx, { sobe: (i) => freia(pr(e, 1.05 + i * 0.07, 0.8)) })
      if (B.S) {
        c.globalAlpha = 0.85 * chega(pr(e, 1.5, 0.5))
        escreve(c, B.S, cx, B.y2, tx)
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'bento',
    n: 'Bento',
    lado: 'abre',
    fam: 'moderna',
    alta: true,
    dica: 'Cartões arredondados se montam em volta do título',
    fontes: [GEIST, GEIST_LEVE],
    cores: ['#6f5bff', '#2fe3b4'],
    fundo: '#0b0c12',
    emoldura: true,
    solta: true,
    desenha(q) {
      const { c, t, e, v, m, fu, tx, logo, foto } = q
      cheio(q, fu)
      const cartao = mistura(fu, tx, 0.075)
      type Caixa = [number, number, number, number]
      const [A1, B1, C1, D1, E1]: Caixa[] = v
        ? [[50, 520, 980, 760], [50, 70, 477, 424], [50, 1560, 980, 290], [553, 70, 477, 424], [50, 1306, 980, 228]]
        : [[60, 60, 1160, 620], [1246, 60, 614, 400], [1246, 486, 614, 534], [60, 706, 360, 314], [446, 706, 774, 314]]
      const monta = ([x, y, w, h]: Caixa, ini: number, dx: number, dy: number, cor: string | CanvasGradient, f: () => void) => {
        const p = mola(pr(e, ini, 0.75))
        if (p <= 0) return
        c.save()
        c.globalAlpha = cl(pr(e, ini, 0.25))
        c.translate(x + w / 2 + dx * (1 - p), y + h / 2 + dy * (1 - p) + 4 * Math.sin(t * 0.9 + x))
        c.scale(0.72 + 0.28 * p, 0.72 + 0.28 * p)
        c.translate(-w / 2, -h / 2)
        caixa(c, 0, 0, w, h, 52)
        c.fillStyle = cor
        c.fill()
        c.save()
        c.clip()
        f()
        c.restore()
        c.strokeStyle = alfa(tx, 0.1)
        c.lineWidth = 2
        caixa(c, 1, 1, w - 2, h - 2, 51)
        c.stroke()
        c.restore()
      }
      // o do título
      monta(A1, 0, 0, 0, cartao, () => {
        const [, , w, h] = A1
        bolha(c, w * (0.12 + 0.05 * Math.sin(t * 0.7)), h * 1.05, h * 1.1, m.c1, 0.55)
        bolha(c, w * (0.98 + 0.03 * Math.cos(t * 0.6)), -h * 0.08, h * 0.75, m.c2, 0.26)
        const T = texto(c, m.titulo, GEIST, w - 150, v ? 5 : 3, v ? 132 : 150, 1.04, h - 150)
        const al = T.dir ? 'dir' : 'esq'
        escreve(c, T, T.dir ? w - 74 : 74, h - 70 - T.alt, tx, { al, sobe: (i) => freia(pr(e, 0.45 + i * 0.07, 0.85)) })
        // o cursor que corre no alto
        const k = vai(pr(e, 0.5, 1))
        c.fillStyle = degrade(c, 74, 0, 74 + 260, 0, m.c1, terceira(m))
        caixa(c, T.dir ? w - 74 - 260 * k : 74, 74, 260 * k, 14, 7)
        c.fill()
      })
      // o do logo (ou do play), com anéis
      monta(B1, 0.14, 160, -90, m.c1, () => {
        const [, , w, h] = B1
        c.lineWidth = 3
        for (let i = 0; i < 5; i++) {
          const u = (t * 0.32 + i / 5) % 1
          c.strokeStyle = alfa(sobre(m.c1), 0.5 * (1 - u))
          c.beginPath()
          c.arc(w / 2, h / 2, 70 + 300 * u, 0, Math.PI * 2)
          c.stroke()
        }
        if (logo) poeLogo(c, logo, w / 2, h / 2, w * 0.62, h * 0.5, 1, m.c1)
        // (com o logo em outro lugar, o cartão não fica vazio: volta o play)
        const foi = m.lugar && (Math.abs(m.lugar.x * q.L) > w * 0.5 || Math.abs(m.lugar.y * q.A) > h * 0.5)
        if (logo && !foi) return
        c.fillStyle = sobre(m.c1)
        c.beginPath()
        c.arc(w / 2, h / 2, 86, 0, Math.PI * 2)
        c.fill()
        c.fillStyle = m.c1
        c.strokeStyle = m.c1
        c.lineWidth = 14
        c.lineJoin = 'round'
        c.beginPath()
        c.moveTo(w / 2 - 20, h / 2 - 32)
        c.lineTo(w / 2 + 34, h / 2)
        c.lineTo(w / 2 - 20, h / 2 + 32)
        c.closePath()
        c.fill()
        c.stroke()
      })
      // o da foto (ou das cores que se misturam)
      monta(C1, 0.38, 160, 110, mistura(m.c1, NOITE, 0.55), () => {
        const [, , w, h] = C1
        if (foto) return cobre(c, foto, 0, 0, w, h, 1.12 - 0.08 * (q.t / q.D))
        for (let i = 0; i < 4; i++) bolha(c, w * (0.5 + 0.46 * Math.cos(t * 0.6 + i * 1.7)), h * (0.5 + 0.5 * Math.sin(t * 0.5 + i * 2.2)), Math.max(w, h) * 0.62, [m.c1, m.c2, terceira(m), m.c2][i], 0.85)
      })
      // o do sinal que gira
      monta(D1, 0.3, v ? 160 : -140, v ? -90 : 110, m.c2, () => {
        const [, , w, h] = D1
        c.fillStyle = sobre(m.c2)
        pontas(c, w / 2, h / 2, 104, 104, 8, 0.36, t * 0.7 + Math.PI * 2 * freia(pr(e, 0.4, 1.4)))
        c.lineJoin = 'round'
        c.lineWidth = 16
        c.strokeStyle = sobre(m.c2)
        c.fill()
        c.stroke()
      })
      // o do texto menor (ou de uma onda)
      monta(E1, 0.22, 0, 140, cartao, () => {
        const [, , w, h] = E1
        const n = 26
        const S = m.sub.trim() ? texto(c, m.sub, GEIST_LEVE, w - 130, 2, v ? 50 : 54, 1.24, h * 0.5) : null
        const base = S ? 62 : h / 2 + 60
        const alto = S ? 52 : 130
        for (let i = 0; i < n; i++) {
          const x = 64 + (i * (w - 128)) / n
          const k = (0.25 + 0.75 * Math.abs(Math.sin(t * 2.6 + i * 0.62) * Math.sin(t * 1.1 + i * 0.21))) * chega(pr(e, 0.5 + i * 0.015, 0.5))
          c.fillStyle = entre(m, i / n)
          caixa(c, x, base - (alto * k) / 2 + (S ? 26 : -60), (w - 128) / n - 9, alto * k, 9)
          c.fill()
        }
        if (!S) return
        c.globalAlpha *= chega(pr(e, 0.95, 0.5))
        escreve(c, S, S.dir ? w - 64 : 64, h - 50 - S.alt, tx, { al: S.dir ? 'dir' : 'esq' })
      })
    },
  },
  {
    id: 'minima',
    n: 'Mínima',
    lado: 'abre',
    fam: 'moderna',
    dica: 'Uma linha, um ponto e o título: só o essencial',
    fontes: [INSTRUMENT, JOST],
    cores: ['#ff4a24', '#1c1a17', '#f0a63a'],
    fundo: '#f6f3eb',
    tinta: (m) => seLe(m.c2, m.cf, 4.5),
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, cy, tx, logo } = q
      if (q.foto) deFoto(q)
      else cheio(q, q.fu)
      const margem = L * (v ? 0.08 : 0.075)
      const T = texto(c, m.titulo, INSTRUMENT, L - margem * 2 - 60, v ? 5 : 2, v ? 190 : 232, 0.98, A * 0.6)
      const S = m.sub.trim() ? texto(c, m.sub, JOST, L - margem * 2, 2, v ? 44 : 42, 1.34) : null
      const y1 = cy - T.alt / 2 - (v ? 30 : 34)
      const yLinha = y1 + T.alt + (v ? 54 : 46)
      if (logo) {
        c.globalAlpha = chega(pr(e, 0.1, 0.7))
        poeLogo(c, logo, cx, Math.min(A * 0.14, y1 - 90), 320, 110, 1, q.atras)
        c.globalAlpha = 1
      }
      const ls = soltas(c, T, cx, y1)
      c.fillStyle = tx
      for (const l of ls) {
        const p = chega(pr(e, 0.35 + l.i * 0.022, 0.8))
        if (p <= 0) continue
        c.globalAlpha = p
        c.fillText(l.s, l.x, l.y + T.px * 0.16 * (1 - p))
      }
      c.globalAlpha = 1
      // a linha, com um pedaço de cor que anda até o fim da abertura
      const k = vai(pr(e, 0, 1.05))
      const w = L - margem * 2
      const dir = daDireita(m.titulo) && T.dir
      c.fillStyle = alfa(tx, 0.9)
      c.fillRect(dir ? L - margem - w * k : margem, yLinha, w * k, 3)
      const anda = w * cl(t / D) * k
      c.fillStyle = terceira(m)
      c.fillRect(dir ? L - margem - anda : margem, yLinha - 2, anda, 7)
      if (S) {
        const s = chega(pr(e, 1.2, 0.7))
        c.globalAlpha = 0.82 * s
        escreve(c, S, dir ? L - margem : margem, yLinha + 34 + 14 * (1 - s), tx, { al: dir ? 'dir' : 'esq' })
        c.globalAlpha = 1
      }
      // o ponto final cai do alto e pousa no fim da frase (ou no fim da linha, se ela já tem pontuação)
      const u = ls[ls.length - 1]
      const r = T.px * 0.072
      const fimLinha = !u || /[.!?…:;]$/.test(m.titulo.trim())
      const px = fimLinha ? (dir ? margem : L - margem) : dir ? Math.min(...ls.filter((l) => l.n === u.n).map((l) => l.x)) - r * 1.8 : u.x + u.w + r * 1.7
      const chao = (fimLinha ? yLinha : u.y) - r
      const f = pr(e, 0.85, 0.85)
      if (f <= 0) return
      const y = -r + (chao + r) * quica(f)
      const amassa = f < 1 ? 0.22 * Math.max(0, 1 - Math.abs(f - 0.5) * 14) : 0
      c.save()
      c.translate(px, y + r)
      c.scale(1 + amassa, 1 - amassa)
      c.fillStyle = m.c1
      c.beginPath()
      c.arc(0, -r, r, 0, Math.PI * 2)
      c.fill()
      c.restore()
      const o = pr(e, 1.28, 0.7)
      if (o > 0 && o < 1) {
        c.strokeStyle = alfa(m.c1, 0.7 * (1 - o))
        c.lineWidth = 4 * (1 - o) + 1
        c.beginPath()
        c.ellipse(px, chao + r, r + 90 * chega(o), (r + 90 * chega(o)) * 0.3, 0, 0, Math.PI * 2)
        c.stroke()
      }
    },
  },
]
