// Aberturas de tecnologia e jogos: o painel de ficção científica, o editor de código, a rede de pontos e a arena.
import { trama } from './motionBase'
import { acaso, alfa, bolha, bordas, caixa, chega, cheio, cl, contorno, deFoto, degrade, escreve, fixa, freia, idioma, mistura, mola, NOITE, noTom, poeLogo, pr, seLe, sobre, terceira, texto, usar, vai, type Letra, type Modelo } from './vinhetaBase'
import { baseDa, bloco, clarao, logoNo, porLinha, reflexo, reta, semSombra, soltas, sombra, treme } from './vinhetaPecas'

const CHAKRA: Letra = { id: 'chakra', peso: 700, esp: 0.03, caixa: true }
const SHARE: Letra = { id: 'sharetech', peso: 400, esp: 0.08, caixa: true }
const JET: Letra = { id: 'jetbrains', peso: 800, esp: -0.03 }
const JET_LEVE: Letra = { id: 'jetbrains', peso: 400, esp: 0 }
const MANROPE: Letra = { id: 'manrope', peso: 800, esp: -0.035 }
const MANROPE_LEVE: Letra = { id: 'manrope', peso: 500, esp: 0 }
const RUSSO: Letra = { id: 'russo', peso: 400, esp: 0.01, caixa: true }
const SAIRA: Letra = { id: 'sairaextra', peso: 700, esp: 0.16, caixa: true }

/** As iniciais do título, para o escudo de quem não tem um logo. */
const iniciais = (s: string) => {
  const ps = s.trim().split(/[\s\u200b]+/).filter((p) => /[\p{L}\p{N}]/u.test(p))
  const boas = ps.filter((p) => p.length > 2)
  return (boas.length > 1 ? boas : ps).slice(0, 2).map((p) => [...p.replace(/^[^\p{L}\p{N}]+/u, '')][0] ?? '').join('').toLocaleUpperCase(idioma ?? 'pt-BR')
}
/** As linhas de código do fundo: o recuo e os pedaços (largura e cor). */
const CODIGO: [number, [number, number][]][] = [
  [0, [[86, 1], [150, 0], [34, 3]]],
  [1, [[64, 1], [210, 2], [120, 3]]],
  [1, [[130, 0], [54, 3], [180, 2]]],
  [0, [[40, 3]]],
  [0, [[110, 1], [170, 0], [60, 3], [140, 2]]],
  [1, [[96, 0], [240, 3]]],
  [2, [[150, 2], [90, 1]]],
  [1, [[70, 1], [120, 0]]],
  [0, [[34, 3]]],
]

export const TECH: Modelo[] = [
  {
    id: 'hud',
    n: 'HUD',
    lado: 'abre',
    fam: 'tech',
    dica: 'Painel de ficção científica: anéis, mira e letras decodificadas',
    fontes: [CHAKRA, SHARE],
    cores: ['#27e1ff', '#ff9a2e'],
    fundo: '#03101a',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro } = q
      const cor = claro ? mistura(m.c1, NOITE, 0.25) : m.c1
      if (q.foto) deFoto(q, 0.68)
      else {
        cheio(q, fu)
        bolha(c, cx, A / 2, Math.max(L, A) * 0.55, m.c1, claro ? 0.2 : 0.26)
      }
      // a grade fina
      const g = chega(pr(e, 0, 0.7))
      c.fillStyle = alfa(cor, 0.1 * g)
      for (let x = (L % 96) / 2; x < L; x += 96) c.fillRect(x, 0, 2, A)
      for (let y = (A % 96) / 2; y < A; y += 96) c.fillRect(0, y, L, 2)
      c.fillStyle = alfa(cor, 0.42 * g)
      for (let x = (L % 96) / 2; x < L; x += 192) for (let y = (A % 96) / 2; y < A; y += 192) c.fillRect(x - 5, y, 12, 2), c.fillRect(x, y - 5, 2, 12)
      const B = bloco(q, CHAKRA, SHARE, { px: [176, 168], larg: [0.66, 0.78], linhas: [2, 5], linha: 1.08, menor: [48, 48], vao: 84 })
      const yc = B.y1 + B.T.alt / 2
      // os anéis
      const R = v ? L * 0.43 : A * 0.43
      const abre = vai(pr(e, 0.05, 0.9))
      const aneis: [number, number, number, number, string, number][] = [
        [1, 0, 0.72, 0.16, cor, 5], [1, Math.PI, 0.5, 0.16, cor, 5], [0.9, 1, 1.5, -0.32, m.c2, 3], [0.9, 4, 0.9, -0.32, cor, 3], [1.1, 2.4, 0.35, 0.09, cor, 12], [1.1, 5.4, 0.2, 0.09, m.c2, 12],
      ]
      c.lineCap = 'butt'
      for (const [r, a0, larg, vel, k, lw] of aneis) {
        c.strokeStyle = alfa(k, lw > 9 ? 0.4 : 0.75)
        c.lineWidth = lw
        c.beginPath()
        c.arc(cx, yc, R * r, a0 + t * vel - 2 * (1 - abre), a0 + t * vel - 2 * (1 - abre) + larg * Math.PI * abre)
        c.stroke()
      }
      c.strokeStyle = alfa(cor, 0.55)
      c.lineWidth = 3
      c.beginPath()
      for (let i = 0; i < 90 * abre; i++) {
        const a = (i / 90) * Math.PI * 2 - Math.PI / 2 + t * 0.05
        const [r0, r1] = [R * 1.18, R * (i % 5 ? 1.2 : 1.235)]
        c.moveTo(cx + Math.cos(a) * r0, yc + Math.sin(a) * r0)
        c.lineTo(cx + Math.cos(a) * r1, yc + Math.sin(a) * r1)
      }
      c.stroke()
      // um véu no meio, para o título se ler por cima dos anéis
      c.save()
      c.translate(cx, yc)
      c.scale(1, v ? 0.8 : 0.42)
      bolha(c, 0, 0, L * (v ? 0.62 : 0.5), q.foto && !claro ? NOITE : fu, 0.95 * g)
      c.restore()
      // as colunas de números
      const n = Math.floor(t * 9)
      usar(c, SHARE, 26)
      for (const [x, s] of v ? [[60, 1], [L - 190, 2]] : [[84, 1], [L - 230, 2]])
        for (let i = 0; i < (v ? 9 : 12); i++) {
          if (e < 0.2 + i * 0.05) break
          const muda = acaso(i * 3 + s) > 0.55 ? n : Math.floor(n / 9)
          c.fillStyle = alfa(i % 5 === 3 ? terceira(m) : cor, 0.62)
          c.fillText(String(Math.floor(acaso(i * 17 + s * 31 + muda) * 1e8)).padStart(8, '0'), x, (v ? 150 : A / 2 - 210) + i * 38)
        }
      // a mira fecha em volta do título
      const f = freia(pr(e, 0.25, 0.7))
      const [mw, mh] = [Math.min(L - 60, B.T.w + 150) / 2 + 240 * (1 - f), B.T.alt / 2 + 46 + 160 * (1 - f)]
      c.globalAlpha = f
      c.strokeStyle = cor
      c.lineWidth = 6
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        reta(c, [[cx + a * mw, yc + b * (mh - 58)], [cx + a * mw, yc + b * mh], [cx + a * (mw - 58), yc + b * mh]])
        c.stroke()
      }
      c.globalAlpha = 1
      logoNo(q, B, chega(pr(e, 0.2, 0.5)))
      // as letras são decodificadas
      const ls = soltas(c, B.T, cx, B.y1)
      const cada = Math.min(0.04, 0.8 / Math.max(1, ls.length))
      const sinais = '01<>/#%&ABXZ7893'
      const letra = m.ct || claro ? tx : mistura(tx, m.c1, 0.1)
      if (!claro) sombra(c, alfa(m.c1, 0.8), 26)
      for (const l of ls) {
        const s = e - 0.35 - l.i * cada
        if (s < 0) continue
        if (s < 0.32) {
          const x = sinais[Math.floor(acaso(l.i * 7 + Math.floor(t * 24)) * sinais.length)]
          c.fillStyle = s < 0.16 ? alfa(cor, 0.6) : cor
          c.fillText(x, l.x + l.w / 2 - c.measureText(x).width / 2, l.y)
        } else {
          c.fillStyle = letra
          c.fillText(l.s, l.x, l.y)
        }
      }
      semSombra(c)
      // a barra que se completa
      const bw = Math.min(L * 0.78, Math.max(520, B.T.w))
      const y = yc + B.T.alt / 2 + (B.S ? 46 : 96)
      const k = vai(pr(e, 0.35, 1.25))
      const N = 40
      for (let i = 0; i < N; i++) {
        c.fillStyle = i / N < k ? (i > N * 0.86 ? terceira(m) : cor) : alfa(cor, 0.16)
        c.fillRect(cx - bw / 2 + (i * bw) / N, y, bw / N - 5, 10)
      }
      if (B.S) {
        const p = pr(e, 1.1, 0.45)
        if (p > 0 && (p >= 1 || Math.floor(e * 22) % 3)) escreve(c, B.S, cx, B.y2, noTom(q, m.c2, 0.25))
      }
      // a varredura
      const s = ((t * 0.42) % 1.3) * A
      c.fillStyle = degrade(c, 0, s - 170, 0, s, alfa(cor, 0), alfa(cor, 0.15))
      c.fillRect(0, s - 170, L, 170)
      c.fillStyle = alfa(cor, 0.5)
      c.fillRect(0, s, L, 2)
      bordas(q, 0.5)
    },
  },
  {
    id: 'codigo',
    n: 'Código',
    lado: 'abre',
    fam: 'tech',
    dica: 'O título é digitado num editor de código',
    fontes: [JET, JET_LEVE],
    cores: ['#7aa2ff', '#8df0a6'],
    fundo: '#0c0f17',
    solta: true,
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, cy, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.5)
      else {
        cheio(q, fu)
        const f = claro ? 0.5 : 0.8
        bolha(c, L * (0.12 + 0.05 * Math.sin(t * 0.5)), A * 0.1, Math.max(L, A) * 0.5, m.c1, 0.5 * f)
        bolha(c, L * (0.9 - 0.05 * Math.sin(t * 0.4)), A * 0.92, Math.max(L, A) * 0.5, m.c2, 0.36 * f)
      }
      const p = freia(pr(e, 0, 0.6))
      const z = (0.9 + 0.1 * p) * (1 + 0.03 * (t / D))
      const [w, h] = v ? [L * 0.92, A * 0.64] : [L * 0.8, A * 0.8]
      c.save()
      c.translate(cx, cy + 90 * (1 - p))
      c.scale(z, z)
      c.translate(-w / 2, -h / 2)
      c.globalAlpha = cl(p * 1.6)
      const chapa = mistura(q.foto && !claro ? NOITE : fu, claro ? '#ffffff' : '#ffffff', claro ? 0.7 : 0.045)
      sombra(c, alfa(NOITE, claro ? 0.25 : 0.6), 70, 34)
      caixa(c, 0, 0, w, h, 30)
      c.fillStyle = chapa
      c.fill()
      semSombra(c)
      c.save()
      caixa(c, 0, 0, w, h, 30)
      c.clip()
      c.fillStyle = alfa(tx, 0.06)
      c.fillRect(0, 0, w, 74)
      ;['#ff5f57', '#febc2e', '#28c840'].forEach((k, i) => {
        c.fillStyle = k
        c.beginPath()
        c.arc(44 + i * 38, 37, 11, 0, Math.PI * 2)
        c.fill()
      })
      c.fillStyle = alfa(tx, 0.09)
      caixa(c, 190, 16, 250, 74, 16)
      c.fill()
      c.fillStyle = alfa(m.c1, 0.9)
      caixa(c, 214, 30, 20, 14, 4)
      c.fill()
      c.fillStyle = alfa(tx, 0.4)
      caixa(c, 248, 30, 150, 14, 7)
      c.fill()
      // o título como o texto do programa
      const x0 = v ? 116 : 150
      const T = texto(c, m.titulo, JET, w - x0 - (v ? 90 : 130), v ? 6 : 3, v ? 130 : 142, 1.14, h * (v ? 0.5 : 0.44))
      const S = m.sub.trim() ? texto(c, m.sub, JET_LEVE, w - x0 - 160, 2, v ? 42 : 44, 1.36) : null
      const alto = T.alt + (S ? S.alt + 40 : 0)
      const y1 = 74 + (h - 74 - alto) / 2 - (S ? 6 : 0)
      const cores = [m.c1, m.c2, terceira(m), alfa(tx, 0.26)]
      const lin = 48
      // as linhas em volta, até onde cabem, e os números delas
      const antes = Math.max(0, Math.floor((y1 - 74 - 44) / lin))
      const depois = Math.max(0, Math.floor((h - y1 - alto - 44) / lin))
      const barras = (i: number, y: number, ini: number) => {
        let falta = 620 * pr(e, ini, 0.4)
        const [rec, ps] = CODIGO[i % CODIGO.length]
        let x = x0 + rec * 52
        for (const [larg, k] of ps) {
          if (falta <= 0) break
          c.fillStyle = typeof cores[k] === 'string' && k < 3 ? alfa(cores[k], 0.62) : cores[3]
          caixa(c, x, y + 14, Math.min(larg, falta), 16, 8)
          c.fill()
          falta -= larg
          x += larg + 18
        }
      }
      usar(c, JET_LEVE, 28)
      c.fillStyle = alfa(tx, 0.26)
      const linhas = Math.floor((h - 74 - 40) / lin)
      for (let i = 0; i < linhas; i++) {
        const s = String(i + 1)
        c.fillText(s, x0 - 44 - c.measureText(s).width, 74 + 20 + i * lin + 32)
      }
      for (let i = 0; i < antes; i++) barras(i, y1 - 34 - (antes - i) * lin, 0.15 + i * 0.06)
      for (let i = 0; i < depois; i++) barras(i + 4, y1 + alto + 26 + i * lin, 1.35 + i * 0.07)
      // a linha em que se escreve
      c.fillStyle = alfa(tx, 0.045)
      c.fillRect(0, y1 - 16, w, T.alt + 32)
      c.fillStyle = m.c1
      c.fillRect(0, y1 - 16, 7, (T.alt + 32) * chega(pr(e, 0.2, 0.4)))
      const ls = soltas(c, T, x0, y1, T.dir ? 'dir' : 'esq').map((l) => (T.dir ? { ...l, x: l.x + T.w } : l))
      const cada = Math.min(0.055, 1.05 / Math.max(1, ls.length))
      const quantas = Math.floor((e - 0.35) / cada)
      const branco = m.ct ? tx : claro ? tx : mistura(tx, m.c1, 0.08)
      c.fillStyle = branco
      for (const l of ls) if (l.i < quantas) c.fillText(l.s, l.x, l.y)
      const u = ls[Math.min(ls.length, Math.max(0, quantas)) - 1]
      const digita = quantas < ls.length
      if (e > 0.2 && (digita || Math.floor(t * 2.2) % 2 === 0)) {
        c.fillStyle = m.c2
        const x = u ? (T.dir ? u.x - T.px * 0.62 : u.x + u.w + T.px * 0.06) : T.dir ? x0 + T.w : x0
        const y = u ? u.y : baseDa(T, y1)
        c.fillRect(x, y - T.cap * 1.12, T.px * 0.54, T.cap * 1.24)
      }
      if (S) {
        const n = pr(e, 1.4, 0.55)
        if (n > 0) {
          const y = y1 + T.alt + 40
          c.save()
          c.beginPath()
          const larg = S.w + 110
          c.rect(S.dir ? x0 + larg * (1 - n) : x0, y - 20, larg * n, S.alt + 40)
          c.clip()
          const k = seLe(mistura(m.c2, chapa, 0.22), chapa)
          c.fillStyle = alfa(k, 0.7)
          usar(c, S.f, S.px)
          c.fillText('//', S.dir ? x0 + S.w + 24 : x0, baseDa(S, y))
          escreve(c, S, x0 + (S.dir ? 0 : 88), y, k, { al: 'esq' })
          c.restore()
        }
      }
      if (q.logo) poeLogo(c, q.logo, w - 150, 37, 220, 52, chega(pr(e, 0.3, 0.4)), chapa)
      c.restore()
      caixa(c, 0, 0, w, h, 30)
      c.strokeStyle = alfa(tx, 0.14)
      c.lineWidth = 2
      c.stroke()
      c.restore()
    },
  },
  {
    id: 'rede',
    n: 'Conexões',
    lado: 'abre',
    fam: 'tech',
    dica: 'Pontos se ligam em rede, com pulsos de luz',
    fontes: [MANROPE, MANROPE_LEVE],
    cores: ['#1fd6c4', '#4b7cff'],
    fundo: '#061322',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.62)
      else {
        cheio(q, fu)
        const f = claro ? 0.45 : 0.8
        bolha(c, L * 0.2, A * 0.2, Math.max(L, A) * 0.5, m.c2, 0.34 * f)
        bolha(c, L * 0.85, A * 0.85, Math.max(L, A) * 0.5, m.c1, 0.28 * f)
      }
      // os pontos nascem do meio para fora e passeiam devagar
      const N = 74
      const perto = v ? 300 : 290
      const longe = Math.hypot(L, A) / 2
      const ps = Array.from({ length: N }, (_, i) => {
        const lin = Math.floor(i / 10)
        const [gx, gy] = v ? [(i % 7) / 6, Math.floor(i / 7) / 10] : [(i % 11) / 10, Math.floor(i / 11) / 6]
        const x = L * (-0.03 + 1.06 * gx) + 120 * treme(i + 3) + 26 * Math.sin(t * (0.5 + 0.5 * acaso(i)) + i)
        const y = A * (-0.03 + 1.06 * gy) + 120 * treme(i + 90) + 26 * Math.cos(t * (0.4 + 0.5 * acaso(i + 7)) + i * 2)
        const d = Math.hypot(x - cx, y - cy) / longe
        return { x, y, k: chega(pr(e, d * 0.95, 0.5)), r: 4 + 7 * acaso(i + 20) ** 2, s: lin }
      })
      c.lineWidth = 2
      const ponta = claro ? mistura(m.c2, NOITE, 0.2) : m.c1
      const elos: [number, number, number][] = []
      for (let i = 0; i < N; i++)
        for (let j = i + 1; j < N; j++) {
          const d = Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y)
          if (d > perto) continue
          const k = Math.min(ps[i].k, ps[j].k)
          if (k <= 0) continue
          elos.push([i, j, d])
          c.strokeStyle = alfa(i % 2 ? m.c1 : claro ? ponta : m.c2, (1 - d / perto) * 0.75 * k)
          c.beginPath()
          c.moveTo(ps[i].x, ps[i].y)
          c.lineTo(ps[i].x + (ps[j].x - ps[i].x) * k, ps[i].y + (ps[j].y - ps[i].y) * k)
          c.stroke()
        }
      for (const [i, p] of ps.entries()) {
        if (p.k <= 0) continue
        if (i % 6 === 0) bolha(c, p.x, p.y, 46, i % 4 ? terceira(m) : m.c2, 0.55 * p.k)
        c.fillStyle = i % 5 === 0 ? terceira(m) : i % 2 ? m.c1 : claro ? ponta : mistura(m.c2, '#ffffff', 0.25)
        c.beginPath()
        c.arc(p.x, p.y, p.r * p.k, 0, Math.PI * 2)
        c.fill()
      }
      // os pulsos correm pelas ligações
      for (let i = 0; i < elos.length; i += 9) {
        const [a, b, d] = elos[i]
        const k = (t * (170 / d) + acaso(a * 7 + b)) % 1
        const [x, y] = [ps[a].x + (ps[b].x - ps[a].x) * k, ps[a].y + (ps[b].y - ps[a].y) * k]
        const f = Math.sin(Math.PI * k) * Math.min(ps[a].k, ps[b].k)
        if (f < 0.05) continue
        bolha(c, x, y, 24, claro ? m.c1 : '#ffffff', 0.8 * f)
        c.fillStyle = claro ? ponta : '#ffffff'
        c.beginPath()
        c.arc(x, y, 4 * f, 0, Math.PI * 2)
        c.fill()
      }
      const B = bloco(q, MANROPE, MANROPE_LEVE, { px: [196, 178], larg: [0.76, 0.86], linhas: [2, 5], linha: 1.02, menor: [50, 50], vao: 40 })
      const k = chega(pr(e, 0.25, 0.6))
      c.save()
      c.translate(cx, cy)
      const [vx, vy] = [B.T.w / 2 + 330, B.T.alt / 2 + (B.S ? 330 : 260)]
      c.scale(vx / 400, vy / 400)
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 400)
      const base = q.foto && !claro && !m.cf ? mistura(fu, NOITE, 0.4) : fu
      ;[[0, 0.94], [0.55, 0.86], [1, 0]].forEach(([p, a]) => g.addColorStop(p, alfa(base, a * k)))
      c.fillStyle = g
      c.fillRect(-400, -400, 800, 800)
      c.restore()
      logoNo(q, B, chega(pr(e, 0.35, 0.5)))
      const brilho = m.ct ? tx : degrade(c, cx - B.T.w / 2, B.y1, cx + B.T.w / 2, B.y1 + B.T.alt, tx, noTom(q, m.c1, 0.45))
      escreve(c, B.T, cx, B.y1, brilho, { sobe: (i) => freia(pr(e, 0.45 + i * 0.09, 0.75)) })
      if (B.S) escreve(c, B.S, cx, B.y2 + 24 * (1 - chega(pr(e, 1.1, 0.5))), alfa(tx, 0.86 * chega(pr(e, 1.1, 0.5))))
      bordas(q, 0.4)
    },
  },
  {
    id: 'arena',
    n: 'Arena',
    lado: 'abre',
    fam: 'tech',
    dica: 'Cortes na diagonal, escudo e o título que entra batendo',
    fontes: [RUSSO, SAIRA],
    cores: ['#ff2b4a', '#ffb400'],
    fundo: '#0a0c14',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, fu, claro } = q
      const bate = 0.62
      const s = e - bate
      const pancada = s > 0 && s < 0.45 ? (1 - s / 0.45) ** 2 : 0
      c.save()
      c.translate(18 * pancada * treme(Math.floor(t * 40)), 18 * pancada * treme(Math.floor(t * 40) + 9))
      if (q.foto) deFoto(q, 0.6)
      else {
        cheio(q, fu)
        bolha(c, cx, cy, Math.max(L, A) * 0.55, m.c1, claro ? 0.25 : 0.34)
      }
      // os cortes na diagonal
      const corta = (x: number, w: number, cor: string, p: number, lado: number) => {
        if (p <= 0) return
        const inc = A * (v ? 0.24 : 0.34)
        const d = lado * (1 - freia(p)) * L * 1.2
        reta(c, [[x + inc / 2 + d, -20], [x + w + inc / 2 + d, -20], [x + w - inc / 2 + d, A + 20], [x - inc / 2 + d, A + 20]], true)
        c.fillStyle = cor
        c.fill()
      }
      const escuro = mistura(m.c1, NOITE, 0.55)
      const w = v ? 0.13 : 0.1
      corta(L * -0.12, L * (w + 0.16), escuro, pr(e, 0, 0.55), -1)
      corta(L * (v ? 0.09 : 0.115), L * w * 0.8, m.c1, pr(e, 0.06, 0.55), -1)
      corta(L * (v ? 0.225 : 0.21), L * 0.014, m.c2, pr(e, 0.12, 0.55), -1)
      corta(L * (0.96 - w * 0.6), L * (w + 0.16), escuro, pr(e, 0, 0.55), 1)
      corta(L * (v ? 0.8 : 0.805), L * w * 0.8, m.c1, pr(e, 0.06, 0.55), 1)
      corta(L * (v ? 0.76 : 0.775), L * 0.014, m.c2, pr(e, 0.12, 0.55), 1)
      trama(c, 'reticula', 0, 0, L, A, claro ? '#ffffff' : '#000000', 0.2)
      const B = bloco(q, RUSSO, SAIRA, { px: [250, 230], larg: [0.84, 0.9], linhas: [2, 4], linha: 0.98, menor: [54, 52], largMenor: [0.6, 0.76], vao: 46, folga: 34 })
      const temEscudo = !!q.logo || B.T.alt < A * (v ? 0.4 : 0.36)
      const re = v ? 210 : 168
      const sobra = temEscudo ? re * (v ? 1.1 : 0.98) : 0
      const y1 = B.y1 + sobra + (q.logo ? -B.hl / 2 : 0)
      if (temEscudo) {
        // o escudo cai antes do título
        const p = mola(pr(e, 0.2, 0.5))
        const ys = y1 - re * 0.98
        if (p > 0) {
          bolha(c, cx, ys, re * 2.3, m.c1, claro ? 0.3 : 0.6 * cl(p))
          c.save()
          c.translate(cx, ys)
          c.scale(p, p)
          const forma = (r: number) => {
            reta(c, [[0, -r], [r * 0.86, -r * 0.66], [r * 0.8, r * 0.3], [0, r], [-r * 0.8, r * 0.3], [-r * 0.86, -r * 0.66]], true)
          }
          forma(re)
          c.fillStyle = m.c2
          c.fill()
          forma(re * 0.92)
          c.fillStyle = '#0d0f18'
          c.fill()
          forma(re * 0.84)
          c.fillStyle = degrade(c, 0, -re, 0, re, m.c1, escuro)
          c.fill()
          c.save()
          forma(re * 0.84)
          c.clip()
          c.fillStyle = 'rgba(255,255,255,.13)'
          c.beginPath()
          c.moveTo(-re, -re)
          c.lineTo(re * 0.2, -re)
          c.lineTo(-re * 0.5, re)
          c.lineTo(-re, re)
          c.fill()
          c.restore()
          if (q.logo) poeLogo(c, q.logo, 0, -re * 0.06, re * 1.16, re * 0.96, 1, mistura(m.c1, escuro, 0.4))
          else {
            const I = texto(c, fixa(m, 'iniciais', iniciais(m.titulo) || '★'), RUSSO, re * 1.1, 1, re * 0.86)
            escreve(c, I, 6, -re * 0.06 - I.alt / 2 + 7, alfa(NOITE, 0.5))
            escreve(c, I, 0, -re * 0.06 - I.alt / 2, '#ffffff')
          }
          c.restore()
        }
      }
      // o título inclinado, com o corpo por baixo
      const p = pr(e, bate - 0.2, 0.2)
      if (p > 0) {
        const z = 2.6 - 1.6 * p * p
        const yc = y1 + B.T.alt / 2
        c.save()
        c.translate(cx, yc)
        c.scale(z, z)
        c.transform(1, 0, -0.16, 1, 0, 0)
        c.translate(-cx, -yc)
        c.globalAlpha = cl(p * 2)
        c.lineJoin = 'round'
        sombra(c, alfa(NOITE, 0.7), 30, 22)
        escreve(c, B.T, cx + 14, y1 + 14, mistura(m.c1, NOITE, 0.68), { traco: 20 })
        semSombra(c)
        for (let i = 5; i > 0; i--) escreve(c, B.T, cx + i * 2.6, y1 + i * 2.6, i > 2 ? mistura(m.c1, NOITE, 0.5) : m.c1)
        const cor = m.ct ? tx : claro ? '#ffffff' : tx
        porLinha(B.T, y1, (l, _, y) => {
          escreve(c, l, cx, y, contorno(cor, '#0d0f18'), { traco: 13 })
          const [a, b] = [y + l.lh * 0.5 - l.cap * 0.56, y + l.lh * 0.5 + l.cap * 0.56]
          escreve(c, l, cx, y, degrade(c, 0, a, 0, b, cor, cor, mistura(cor, m.c1, 0.3)))
          const r = ((e - 1.15) / 0.8) % 2.8
          if (r > 0 && r < 1) escreve(c, l, cx, y, reflexo(c, cx - l.w / 2, l.w, r, m.c2, 0.95))
        })
        c.restore()
      }
      // as faíscas da pancada
      if (s > 0)
        for (let i = 0; i < 54; i++) {
          const vida = 0.5 + 0.7 * acaso(i)
          const k = s / vida
          if (k >= 1) continue
          const a = acaso(i + 9) * Math.PI * 2
          const r = (180 + L * 0.5 * acaso(i + 31)) * chega(k)
          const [x, y] = [cx + Math.cos(a) * r * 1.2, y1 + B.T.alt / 2 + Math.sin(a) * r * 0.7 + 200 * k * k]
          c.strokeStyle = alfa(i % 3 ? m.c2 : terceira(m), 1 - k)
          c.lineWidth = 5 * (1 - k) + 1
          c.beginPath()
          c.moveTo(x, y)
          c.lineTo(x - Math.cos(a) * 60 * (1 - k), y - Math.sin(a) * 34 * (1 - k))
          c.stroke()
        }
      if (B.S) {
        const k = freia(pr(e, 0.95, 0.5))
        if (k > 0) {
          const y = B.y2 + sobra + (q.logo ? -B.hl / 2 : 0)
          const [bw, bh] = [B.S.w + 120, B.S.alt + 34]
          c.save()
          c.translate(cx, y + B.S.alt / 2)
          c.transform(1, 0, -0.3, 1, 0, 0)
          c.fillStyle = m.c2
          c.fillRect((-bw / 2) * k, -bh / 2, bw * k, bh)
          c.fillStyle = terceira(m)
          c.fillRect((-bw / 2) * k, bh / 2, bw * k, 8)
          c.restore()
          c.globalAlpha = pr(e, 1.15, 0.3)
          escreve(c, B.S, cx, y, sobre(m.c2))
          c.globalAlpha = 1
        }
      }
      bordas(q, 0.5)
      c.restore()
      clarao(q, '#ffffff', 0.7 * pancada)
    },
  },
]
