// Aberturas retrô: a fita VHS, o sol dos anos 80, as faixas dos anos 70, o cromado da virada do século, o videogame de 8 bits e o quadrinho.
import { trama } from './motionBase'
import { acaso, alfa, bolha, bordas, chega, cheio, cl, contorno, deFoto, degrade, escreve, fixa, freia, fundoPara, mistura, mola, NOITE, noLugar, noTom, poeLogo, pr, seLe, sobre, terceira, texto, usar, vai, type C, type Letra, type Modelo, type Quadro, type Texto } from './vinhetaBase'
import { bloco, cintila, clarao, emPassos, logoNo, meioTom, metal, organico, pontas, porLinha, raios, reflexo, semSombra, soltas, sombra, treme } from './vinhetaPecas'

const RUSSO: Letra = { id: 'russo', peso: 400, esp: 0.01, caixa: true }
const VT: Letra = { id: 'vt323', peso: 400, esp: 0.05, caixa: true }
const ORBITRON: Letra = { id: 'orbitron', peso: 900, esp: 0.02, caixa: true }
const DAFOE: Letra = { id: 'mrdafoe', peso: 400 }
const SHRIKHAND: Letra = { id: 'shrikhand', peso: 400, esp: -0.005 }
const RIGHTEOUS: Letra = { id: 'righteous', peso: 400, esp: 0.03 }
const KRONA: Letra = { id: 'krona', peso: 400, esp: -0.03, caixa: true }
const SYNCOPATE: Letra = { id: 'syncopate', peso: 700, esp: 0.12, caixa: true }
const PRESS: Letra = { id: 'pressstart', peso: 400, esp: 0, caixa: true }
const SILK: Letra = { id: 'silkscreen', peso: 400, esp: 0 }
const BANGERS: Letra = { id: 'bangers', peso: 400, esp: 0.025, caixa: true }
const COMIC: Letra = { id: 'comicneue', peso: 700, esp: 0 }

/** Um desenho de pontos: cada letra do mapa é uma cor, e o ponto é um vazio. */
function pontinhos(c: C, mapa: string[], x: number, y: number, u: number, cores: Record<string, string>) {
  mapa.forEach((l, j) => {
    for (let i = 0; i < l.length; ) {
      let n = 1
      while (l[i + n] === l[i]) n++
      if (cores[l[i]]) {
        c.fillStyle = cores[l[i]]
        c.fillRect(x + i * u, y + j * u, n * u, u)
      }
      i += n
    }
  })
}
const CORRE = [
  ['...hhhh....', '..hhhhhh...', '..hssess...', '..sssess...', '...ssss....', '..bbbbb....', '.sbbbbbs...', '.sbbbbb.s..', '..ppppp....', '..pp.pp....', '.pp...pp...', '.kk....kk..'],
  ['...hhhh....', '..hhhhhh...', '..hssess...', '..sssess...', '...ssss....', '..bbbbb....', '..bsbbb....', '..bbsbb....', '..ppppp....', '...ppp.....', '...pppk....', '...kk......'],
]
const VIDA = ['.xx.xx.', 'xwxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...']

/** A foto como num videogame antigo: em poucos pontos grandes. */
const miudas = new WeakMap<HTMLImageElement, HTMLCanvasElement>()
function emPontos(q: Quadro, u: number) {
  const { c, L, A, foto } = q
  const [w, h] = [Math.round(L / u), Math.round(A / u)]
  let m = miudas.get(foto!)
  if (!m || m.width !== w || m.height !== h) {
    m = Object.assign(document.createElement('canvas'), { width: w, height: h })
    const g = m.getContext('2d')!
    const k = Math.max(w / (foto!.naturalWidth || 1), h / (foto!.naturalHeight || 1))
    g.drawImage(foto!, (w - foto!.naturalWidth * k) / 2, (h - foto!.naturalHeight * k) / 2, foto!.naturalWidth * k, foto!.naturalHeight * k)
    miudas.set(foto!, m)
  }
  const s = c.imageSmoothingEnabled
  c.imageSmoothingEnabled = false
  c.drawImage(m, 0, 0, L, A)
  c.imageSmoothingEnabled = s
}

/** 8 bits: quando o corredor pega a primeira moeda e de quanto em quanto vêm as outras, em segundos (o som também usa). */
export const MOEDAS = { ini: 1.7, cada: 1.2 }

export const RETRO: Modelo[] = [
  {
    id: 'vhs',
    n: 'VHS',
    lado: 'abre',
    fam: 'retro',
    alta: true,
    dica: 'A fita rola, chia e se acerta, com o PLAY no canto',
    fontes: [RUSSO, VT],
    cores: ['#ff3ea5', '#2ad4ff'],
    fundo: '#15123c',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro } = q
      const n = Math.floor(t * 14)
      if (q.foto) deFoto(q, 0.42)
      else {
        cheio(q, degrade(c, 0, 0, 0, A, mistura(fu, NOITE, claro ? 0.04 : 0.45), fu, mistura(fu, m.c1, 0.42)))
        const f = claro ? 0.5 : 1
        bolha(c, L * 0.18, A * 0.92, Math.max(L, A) * 0.5, m.c1, 0.42 * f)
        bolha(c, L * 0.86, A * 0.12, Math.max(L, A) * 0.44, terceira(m), 0.34 * f)
      }
      const B = bloco(q, RUSSO, VT, { px: [212, 206], larg: [0.8, 0.86], linhas: [2, 5], linha: 1.02, menor: [76, 72], vao: 54 })
      // no começo a imagem está fora de sincronia; depois, falha de vez em quando
      const solto = 1 - vai(pr(e, 0.1, 0.8))
      const falha = Math.max(solto, e > 1.6 && (t % 2.3) < 0.16 ? 0.7 : 0)
      const cena = () => {
        logoNo(q, B, 1)
        const pinta = (dx: number) => {
          c.save()
          c.translate(cx + dx, 0)
          c.transform(1, 0, -0.13, 1, (B.y1 + B.T.alt / 2) * 0.13, 0)
          c.globalCompositeOperation = claro ? 'multiply' : 'screen'
          const r = 9 + 26 * falha
          escreve(c, B.T, -r, B.y1 + 3, m.c1)
          escreve(c, B.T, r, B.y1 - 3, m.c2)
          c.globalCompositeOperation = 'source-over'
          escreve(c, B.T, 0, B.y1, tx)
          c.restore()
        }
        if (falha < 0.04) pinta(0)
        else {
          // a linha se parte em fatias que escorregam
          const h = 46
          const y0 = B.y1 - 40
          for (let i = 0; i * h < B.T.alt + 80; i++) {
            c.save()
            c.beginPath()
            c.rect(-200, y0 + i * h, L + 400, h + 1)
            c.clip()
            pinta(130 * falha * treme(i * 3 + n * 7) * (acaso(i + n * 5) > 0.35 ? 1 : 0.1))
            c.restore()
          }
        }
        if (B.S) {
          c.globalCompositeOperation = claro ? 'source-over' : 'screen'
          escreve(c, B.S, cx - 4, B.y2, m.c1)
          escreve(c, B.S, cx + 4, B.y2, m.c2)
          c.globalCompositeOperation = 'source-over'
          escreve(c, B.S, cx, B.y2, tx)
        }
      }
      const rola = (A + 90) * (1 - freia(pr(e, 0, 0.85))) * 1.6
      if (rola > 2) {
        // a imagem passa rolando, com a tarja preta entre uma volta e outra
        const dy = rola % (A + 90)
        for (const y of [dy, dy - A - 90]) {
          c.save()
          c.translate(0, y)
          cena()
          c.fillStyle = '#05040a'
          c.fillRect(-10, A, L + 20, 90)
          c.restore()
        }
      } else cena()
      // o chiado da fita embaixo, e na tela toda enquanto ela não se acerta
      const risca = (y0: number, alto: number, quantos: number, forca: number, s: number) => {
        for (let i = 0; i < quantos; i++) {
          c.fillStyle = alfa(i % 5 ? '#ffffff' : i % 2 ? m.c1 : m.c2, forca * (0.25 + 0.75 * acaso(i + n * 31 + s)))
          const w = 18 + 230 * acaso(i * 3 + n + s) ** 3
          c.fillRect(acaso(i * 7 + n * 13 + s) * (L + 200) - 200, y0 + acaso(i * 11 + n * 17 + s) * alto, w, 3 + 3 * acaso(i + s))
        }
      }
      const yb = A * (v ? 0.9 : 0.87) + 26 * Math.sin(t * 1.3)
      c.fillStyle = alfa('#ffffff', 0.05)
      c.fillRect(0, yb - 8, L, 84)
      risca(yb, 66, 70, 0.62, 1)
      if (solto > 0.02) risca(0, A, Math.round(420 * solto), 0.85, 9)
      trama(c, 'varredura', 0, 0, L, A, '#000000', claro ? 0.1 : 0.24)
      bordas(q, 0.62)
      // o que o videocassete escreve
      const mg = v ? 74 : 92
      const osd = tx
      usar(c, VT, 74)
      c.fillStyle = osd
      const y = v ? 210 : 132
      const play = fixa(m, 'PLAY').trim()
      if (play && (e > 0.25 || n % 2)) {
        c.fillText(play, mg, y)
        const x = mg + c.measureText(play).width + 18
        c.beginPath()
        c.moveTo(x, y - 42)
        c.lineTo(x + 34, y - 21)
        c.lineTo(x, y)
        c.fill()
      }
      const s = Math.floor(t)
      const rel = fixa(m, '0:00:00', '0:00:' + String(s).padStart(2, '0'))
      c.fillText(rel, L - mg - c.measureText(rel).width, y)
      c.fillText(fixa(m, 'SP'), mg, A - (v ? 190 : 84))
    },
  },
  {
    id: 'anos80',
    n: 'Anos 80',
    lado: 'abre',
    fam: 'retro',
    dica: 'O sol listrado, a grade que corre e o título cromado',
    fontes: [ORBITRON, DAFOE],
    cores: ['#ff2f9a', '#ffb54a'],
    fundo: '#13082e',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro } = q
      const hz = A * (v ? 0.62 : 0.68)
      const R = v ? L * 0.4 : A * 0.38
      if (q.foto) deFoto(q, 0.62)
      else {
        cheio(q, degrade(c, 0, 0, 0, hz, mistura(fu, NOITE, claro ? 0 : 0.35), fu, mistura(fu, m.c1, 0.5)))
        for (let i = 0; i < 70; i++) {
          const y = hz * 0.86 * acaso(i + 9)
          c.fillStyle = alfa(tx, (0.2 + 0.7 * acaso(i + 70)) * (0.6 + 0.4 * Math.sin(t * 3 + i)) * (1 - y / hz) * chega(pr(e, 0, 0.6)))
          const r = 2 + 3 * acaso(i + 3)
          c.fillRect(L * acaso(i), y, r, r)
        }
      }
      // o sol sobe por trás do horizonte
      const ys = hz - R * 0.52 + (1 - chega(pr(e, 0, 1.1))) * R * 1.7
      c.save()
      c.beginPath()
      c.rect(0, 0, L, hz)
      c.clip()
      bolha(c, cx, ys, R * 2.1, m.c1, claro ? 0.3 : 0.62)
      c.beginPath()
      const cortes = 7
      let y0 = ys - R - 2
      for (let i = 0; i <= cortes; i++) {
        // as listras escuras engrossam para baixo e descem devagar
        const k = (i + ((t * 0.22) % 1)) / cortes
        const y = ys - R * 0.12 + R * 1.15 * k
        const h = 5 + 26 * k
        c.rect(cx - R, y0, 2 * R, Math.max(0, y - y0))
        y0 = y + h
      }
      c.clip()
      c.beginPath()
      c.arc(cx, ys, R, 0, Math.PI * 2)
      c.fillStyle = degrade(c, 0, ys - R, 0, ys + R * 0.8, mistura(m.c2, '#ffffff', 0.25), m.c2, terceira(m), m.c1)
      c.fill()
      c.restore()
      // o chão em perspectiva
      const H = A - hz
      c.fillStyle = degrade(c, 0, hz, 0, A, mistura(fu, m.c1, 0.34), mistura(fu, NOITE, claro ? 0.08 : 0.4))
      c.fillRect(0, hz, L, H)
      const linha = claro ? mistura(m.c1, NOITE, 0.1) : mistura(m.c1, '#ffffff', 0.12)
      c.lineWidth = 3
      const abre = vai(pr(e, 0.1, 0.9))
      const g = c.createLinearGradient(0, hz, 0, A)
      g.addColorStop(0, alfa(linha, 0))
      g.addColorStop(0.16, alfa(linha, 0.55))
      g.addColorStop(1, alfa(linha, 0.95))
      c.strokeStyle = g
      c.beginPath()
      const passo = L * (v ? 0.2 : 0.115)
      for (let i = -16; i <= 16; i++) {
        c.moveTo(cx + i * passo * 0.07, hz)
        c.lineTo(cx + i * passo * abre * 1.25, A)
      }
      c.stroke()
      const frac = (t * 1.7) % 1
      for (let i = 0; i < 18; i++) {
        const y = hz + H / (1 + (i + 1 - frac) * 0.34)
        c.fillStyle = alfa(linha, cl((y - hz) / 90) * 0.95 * abre)
        c.fillRect(0, y, L, 1.5 + (3 * (y - hz)) / H)
      }
      c.fillStyle = alfa(mistura(m.c1, '#ffffff', 0.4), 0.9)
      c.fillRect(cx - (L / 2) * abre, hz - 2, L * abre, 4)
      bolha(c, cx, hz, L * 0.5, m.c1, claro ? 0.16 : 0.34)
      // o título cromado, linha por linha de cada lado
      const T = texto(c, m.titulo, ORBITRON, L * (v ? 0.88 : 0.84), v ? 5 : 2, v ? 178 : 206, 1.06, A * (v ? 0.36 : 0.44))
      const S = m.sub.trim() ? texto(c, m.sub, DAFOE, L * (v ? 0.86 : 0.7), 2, v ? 124 : 136, 0.98) : null
      const topo = (v ? A * 0.44 : A * 0.46) - (T.alt + (S ? S.alt * 0.72 : 0)) / 2
      if (q.logo) logoNo(q, { T, S, y1: topo, y2: 0, yl: topo - 190, hl: 150 }, chega(pr(e, 0.5, 0.5)))
      const cromo = mistura(m.c1, '#6d8cff', 0.62)
      porLinha(T, topo, (l, i, y) => {
        const p = freia(pr(e, 0.45 + i * 0.12, 0.7))
        if (p <= 0) return
        const x = cx + (i % 2 ? 1 : -1) * L * (1 - p)
        const a = y + l.lh * 0.5 - l.cap * 0.62
        const b = y + l.lh * 0.5 + l.cap * 0.62
        c.lineJoin = 'round'
        sombra(c, alfa(m.c1, 0.9), 34)
        escreve(c, l, x, y, claro ? mistura(m.c1, NOITE, 0.5) : '#ffffff', { traco: 12 })
        semSombra(c)
        escreve(c, l, x, y, mistura(cromo, NOITE, 0.72), { traco: 7 })
        escreve(c, l, x, y, m.ct ? tx : metal(c, a, b, cromo, 0.02))
        const r = pr(e, 1.15 + i * 0.1, 0.7)
        if (r > 0 && r < 1) escreve(c, l, x, y, reflexo(c, cx - l.w / 2, l.w, r))
      })
      if (S) {
        // a assinatura em neon por cima do cromado
        const p = vai(pr(e, 1.2, 0.7))
        const w = S.w + 160
        c.save()
        // (e nas escritas mais altas que a nossa, ela não encosta nele)
        const nossa = !m.titulo.trim() || /\p{Script=Latin}/u.test(m.titulo)
        const desce = Math.max(0, 0.0375 * S.w - T.lh * (nossa ? 0.25 : 0)) - (nossa ? Math.min(S.alt * 0.2, T.lh * 0.3) : 0)
        c.translate(cx + (v ? 0 : L * 0.05), topo + T.alt + desce + S.alt / 2)
        c.rotate(-0.075)
        c.beginPath()
        c.rect(S.dir ? w / 2 - w * p : -w / 2, -S.alt * 1.2, w * p, S.alt * 2.4)
        c.clip()
        sombra(c, m.c1, 40)
        escreve(c, S, 0, -S.alt / 2, m.c1, { traco: 14 })
        sombra(c, m.c1, 16)
        escreve(c, S, 0, -S.alt / 2, mistura(m.c1, '#ffffff', 0.78))
        semSombra(c)
        c.restore()
      }
      if (e > 1.1) for (const [i, [x, y]] of [[cx - T.w * 0.46, topo + 16], [cx + T.w * 0.44, topo + T.alt * 0.42]].entries()) cintila(c, x, y, 78 * Math.max(0, Math.sin((e - 1.1 - i * 0.25) * 2.6)), '#ffffff', 0.05)
      trama(c, 'varredura', 0, 0, L, A, '#000000', claro ? 0.05 : 0.14)
      bordas(q, 0.5)
    },
  },
  {
    id: 'anos70',
    n: 'Anos 70',
    lado: 'abre',
    fam: 'retro',
    dica: 'Faixas coloridas que fazem a curva e uma letra bem redonda',
    fontes: [SHRIKHAND, RIGHTEOUS],
    cores: ['#e4572e', '#f6b22d'],
    fundo: '#f8e8c8',
    tinta: (m) => seLe(mistura(m.c1, '#2a0d08', 0.68), m.cf, 4.5),
    desenha(q) {
      const { c, L, A, t, e, v, m, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.5)
      else {
        cheio(q, fu)
        raios(c, v ? L * 0.1 : L * 0.12, A * 1.02, Math.hypot(L, A), 20, 0.08 + t * 0.03, alfa(mistura(fu, m.c2, 0.6), 0.34))
      }
      const cores = [mistura(m.c1, '#2a0d08', 0.55), m.c1, terceira(m), m.c2, mistura(m.c2, claro ? '#ffffff' : m.c1, 0.42)]
      const w = v ? 46 : 48
      const [yb, xr] = v ? [A * 0.76, L * 0.74] : [A * 0.72, L * 0.79]
      cores.forEach((cor, i) => {
        const [y, x, r] = [yb + i * w, xr + i * w, 170 + i * w]
        const tudo = x - r + 60 + (Math.PI / 2) * r + y - r + 60
        c.beginPath()
        c.moveTo(-60, y)
        c.lineTo(x - r, y)
        c.arc(x - r, y - r, r, Math.PI / 2, 0, true)
        c.lineTo(x, -60)
        c.setLineDash([tudo * vai(pr(e, i * 0.07, 1)), tudo])
        c.lineWidth = w + 1
        c.strokeStyle = cor
        c.stroke()
      })
      c.setLineDash([])
      // o título no espaço que as faixas abraçam
      const larg = xr - w / 2
      const T = texto(c, m.titulo, SHRIKHAND, larg - (v ? 130 : 230), v ? 5 : 3, v ? 210 : 226, 1.0, (yb - w / 2) * (v ? 0.62 : 0.66))
      const S = m.sub.trim() ? texto(c, m.sub, RIGHTEOUS, larg - (v ? 130 : 240), 2, v ? 54 : 56, 1.2) : null
      const [x, cy] = [larg / 2, (yb - w / 2) / 2 + 12]
      const topo = cy - (T.alt + (S ? S.alt + 46 : 0) - (q.logo ? 170 : 0)) / 2
      if (q.logo) logoNo(q, { T, S, y1: topo, y2: 0, yl: topo - 170, hl: 140 }, mola(pr(e, 0.4, 0.6)), x)
      const funda = vai(pr(e, 1, 0.55))
      const sobe = (i: number) => mola(pr(e, 0.5 + i * 0.1, 0.6))
      for (let k = 4; k >= 1; k--) {
        if (funda <= 0) break
        const d = k * (v ? 7 : 8) * funda
        escreve(c, T, x + d, topo + d, cores[4 - k + (claro ? 0 : 1)], { sobe })
      }
      escreve(c, T, x, topo, tx, { sobe })
      if (S) {
        c.globalAlpha = chega(pr(e, 1.25, 0.5))
        escreve(c, S, x, topo + T.alt + 46 + 18 * (1 - chega(pr(e, 1.25, 0.5))), noTom(q, m.c1, claro ? 0.35 : 0.2) && seLe(mistura(m.c1, tx, 0.25), fu, q.foto ? 0 : 3.4))
        c.globalAlpha = 1
      }
      if (!q.foto) trama(c, 'toner', 0, 0, L, A, fu, 0.3)
    },
  },
  {
    id: 'cromado',
    n: 'Cromado',
    lado: 'abre',
    fam: 'retro',
    alta: true,
    dica: 'Letra de metal líquido, com brilhos e órbitas',
    fontes: [KRONA, SYNCOPATE],
    cores: ['#8fb3ff', '#ff9ee6'],
    fundo: '#0c0d1b',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, fu, claro } = q
      const luz = chega(pr(e, 0, 0.9))
      if (q.foto) deFoto(q, 0.55)
      else {
        cheio(q, fu)
        const f = claro ? 0.6 : 0.85
        bolha(c, L * (0.24 + 0.04 * Math.sin(t * 0.5)), A * 0.2, Math.max(L, A) * 0.46, m.c1, 0.5 * f * luz)
        bolha(c, L * (0.8 - 0.05 * Math.sin(t * 0.4)), A * 0.84, Math.max(L, A) * 0.48, m.c2, 0.5 * f * luz)
        bolha(c, L * 0.66, A * (0.1 + 0.04 * Math.sin(t * 0.7)), Math.max(L, A) * 0.3, mistura(m.c1, '#6ff2ff', 0.5), 0.34 * f * luz)
      }
      // as órbitas
      for (let i = 0; i < 3; i++) {
        const p = vai(pr(e, 0.05 + i * 0.12, 1.1))
        if (p <= 0) continue
        c.save()
        c.translate(cx, cy)
        c.rotate([-0.32, 0.24, -0.12][i] + Math.sin(t * 0.3 + i) * 0.05)
        c.strokeStyle = degrade(c, -L / 2, 0, L / 2, 0, alfa(m.c1, 0.1), alfa(claro ? mistura(m.c2, NOITE, 0.2) : '#ffffff', 0.75), alfa(m.c2, 0.1))
        c.lineWidth = 2.5
        c.beginPath()
        const [rx, ry] = v ? [L * (0.62 + i * 0.1), A * (0.13 + i * 0.05)] : [L * (0.44 + i * 0.05), A * (0.2 + i * 0.1)]
        c.ellipse(0, 0, rx, ry, 0, -0.6, -0.6 + Math.PI * 2 * p)
        c.stroke()
        // o ponto que corre por ela
        const a = -0.6 + Math.PI * 2 * p + t * (0.5 + 0.2 * i)
        c.fillStyle = claro ? m.c2 : '#ffffff'
        c.beginPath()
        c.arc(Math.cos(a) * rx, Math.sin(a) * ry, 9 - i * 2, 0, Math.PI * 2)
        c.fill()
        c.restore()
      }
      // as gotas de metal
      const gotas: [number, number, number][] = v ? [[0.14, 0.2, 130], [0.88, 0.32, 84], [0.84, 0.82, 150], [0.16, 0.74, 70]] : [[0.1, 0.24, 118], [0.91, 0.2, 76], [0.88, 0.8, 140], [0.14, 0.82, 72]]
      gotas.forEach(([x, y, r], i) => {
        const p = mola(pr(e, 0.15 + i * 0.12, 0.7))
        if (p <= 0) return
        const [gx, gy, gr] = [L * x + 14 * Math.sin(t * 0.8 + i), A * y + 18 * Math.cos(t * 0.7 + i * 2), r * p]
        organico(c, gx, gy, gr, gr * 0.86, t * 1.1, i * 4.1 + 1, 0.16, 6)
        sombra(c, alfa(NOITE, claro ? 0.25 : 0.6), 40, 20)
        c.fillStyle = metal(c, gy - gr, gy + gr, mistura(i % 2 ? m.c2 : m.c1, '#ffffff', 0.15), 0.06 * Math.sin(t + i))
        c.fill()
        semSombra(c)
        c.fillStyle = alfa('#ffffff', 0.85)
        c.beginPath()
        c.ellipse(gx - gr * 0.3, gy - gr * 0.42, Math.max(0, gr * 0.2), Math.max(0, gr * 0.09), -0.6, 0, Math.PI * 2)
        c.fill()
      })
      const B = bloco(q, KRONA, SYNCOPATE, { px: [190, 150], larg: [0.76, 0.88], linhas: [3, 5], linha: 1.12, menor: [36, 34], largMenor: [0.7, 0.84], vao: 48 })
      logoNo(q, B, mola(pr(e, 0.2, 0.6)))
      const cromo = mistura(mistura(m.c1, m.c2, 0.3), '#c9d4ea', 0.35)
      const ls = soltas(c, B.T, cx, B.y1)
      const cada = Math.min(0.045, 0.75 / Math.max(1, ls.length))
      c.lineJoin = 'round'
      for (const passe of [0, 1])
        for (const l of ls) {
          const p = freia(pr(e, 0.3 + l.i * cada, 0.75))
          if (p <= 0) continue
          const meio = B.y1 + (l.n + 0.5) * B.T.lh
          const [a, b] = [meio - B.T.cap * 0.6, meio + B.T.cap * 0.6]
          c.save()
          c.globalAlpha = cl(p * 2.4)
          c.translate(l.x + l.w / 2, 0)
          // a letra gira de lado até ficar de frente
          c.scale(Math.max(0.02, p), 1)
          c.translate(-l.w / 2, 0)
          if (!passe) {
            sombra(c, alfa(NOITE, claro ? 0.4 : 0.8), 26, 16)
            c.fillStyle = mistura(cromo, NOITE, 0.66)
            c.fillText(l.s, 0, l.y + 9)
            semSombra(c)
            c.fillText(l.s, 0, l.y + 5)
          } else {
            c.fillStyle = m.ct ? tx : metal(c, a, b, cromo, 0.05 * Math.sin(t * 0.9 + l.i * 0.35) + 0.22 * (1 - p))
            c.fillText(l.s, 0, l.y)
          }
          c.restore()
        }
      // o furta-cor e a luz que passa
      const k = chega(pr(e, 0.9, 0.7))
      if (k > 0) {
        const s = (t * 0.16) % 1
        const g = c.createLinearGradient(cx - B.T.w * (0.8 - s), B.y1, cx + B.T.w * (0.6 + s), B.y1 + B.T.alt)
        ;[m.c2, mistura(m.c1, '#6ff2ff', 0.6), terceira(m), m.c1, m.c2].forEach((x, i) => g.addColorStop(i / 4, alfa(x, 0.6 * k)))
        c.save()
        c.globalCompositeOperation = 'overlay'
        escreve(c, B.T, cx, B.y1, g)
        c.restore()
        const r = ((e - 1.1) / 1.1) % 2.6
        if (r > 0 && r < 1) escreve(c, B.T, cx, B.y1, reflexo(c, cx - B.T.w / 2, B.T.w, r, '#ffffff', 0.95))
      }
      const primeira = B.T.linhas[0]?.w ?? 0
      const ultima = B.T.linhas[B.T.linhas.length - 1]?.w ?? 0
      ;([[cx - primeira / 2 + 10, B.y1 + B.T.lh * 0.16, 96, 0], [cx + ultima / 2 - 14, B.y1 + B.T.alt - B.T.lh * 0.2, 74, 0.35], [cx + primeira * 0.24, B.y1 + B.T.lh * 0.12, 52, 0.7]] as const).forEach(([x, y, r, d]) => {
        const p = pr(e, 1 + d, 0.4)
        cintila(c, x, y, r * p * (0.8 + 0.2 * Math.sin(t * 5 + d * 9)), claro ? mistura(m.c2, NOITE, 0.1) : '#ffffff', 0.06)
      })
      if (B.S) {
        const p = chega(pr(e, 1.25, 0.6))
        c.globalAlpha = p
        escreve(c, B.S, cx, B.y2 + 20 * (1 - p), noTom(q, m.c1, 0.55))
        c.globalAlpha = 1
      }
      bordas(q, 0.45)
    },
  },
  {
    id: 'pixel',
    n: '8 bits',
    lado: 'abre',
    fam: 'retro',
    dica: 'Fase de videogame antigo: moedas, corações e um corredor',
    fontes: [PRESS, SILK],
    cores: ['#ffd23f', '#ff5d7a'],
    fundo: '#251a52',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro } = q
      const u = 6
      const [W, H] = [L / u, A / u]
      const tt = emPassos(t, 12)
      const ee = emPassos(e, 12)
      const px = (x: number, y: number, w: number, h: number, cor: string) => {
        c.fillStyle = cor
        c.fillRect(Math.round(x) * u, Math.round(y) * u, Math.round(w) * u, Math.round(h) * u)
      }
      const chao = H - (v ? 34 : 22)
      const anda = Math.floor(tt * 34)
      if (q.foto) {
        emPontos(q, u * 1.5)
        cheio(q, alfa(mistura(fu, NOITE, 0.3), 0.62))
      } else {
        const faixas = 9
        for (let i = 0; i < faixas; i++) px(0, (i * chao) / faixas, W, chao / faixas + 1, mistura(fu, mistura(m.c2, m.c1, 0.2), (i / faixas) ** 1.7 * 0.62))
        for (let i = 0; i < 46; i++) if (acaso(i * 3 + Math.floor(tt * 2.2)) > 0.22) px(acaso(i) * W, acaso(i + 30) * chao * 0.62, 1 + (i % 9 === 0 ? 1 : 0), 1 + (i % 9 === 0 ? 1 : 0), alfa(tx, 0.4 + 0.5 * acaso(i + 8)))
        // a lua
        const [lx, ly, lr] = v ? [W * 0.78, H * 0.18, 17] : [W * 0.63, H * 0.14, 15]
        for (let y = -lr; y <= lr; y += 2) {
          const w = Math.round(Math.sqrt(lr * lr - y * y) / 2) * 2
          px(lx - w, ly + y, 2 * w, 2, mistura(m.c1, '#ffffff', 0.45))
        }
        ;[[-7, -5, 5], [4, 3, 6], [-3, 8, 3]].forEach(([x, y, s]) => px(lx + x, ly + y, s, s, mistura(m.c1, '#ffffff', 0.18)))
        // os morros, que passam mais devagar
        for (const [k, alto, cor, vel] of [[0, 30, mistura(fu, m.c2, 0.24), 0.22], [1, 17, mistura(fu, claro ? '#ffffff' : NOITE, 0.3), 0.5]] as const) {
          const d = Math.floor(anda * vel)
          for (let x = -(d % 6) - 6; x < W; x += 6) {
            const n = Math.round((x + d) / 6)
            const h = Math.round((alto * (0.62 + 0.3 * Math.sin(n * 0.31 + k * 2) + 0.18 * Math.sin(n * 0.83 + k))) / 3) * 3
            px(x, chao - h, 6, h, cor)
          }
        }
      }
      // o chão de blocos
      const terra = mistura(m.c2, NOITE, 0.45)
      px(0, chao, W, H - chao, terra)
      px(0, chao, W, 3, m.c1)
      px(0, chao + 3, W, 1, mistura(m.c1, NOITE, 0.4))
      for (let j = 0; j * 8 + chao + 4 < H; j++) {
        px(0, chao + 11 + j * 8, W, 1, mistura(terra, NOITE, 0.4))
        for (let x = -((anda + (j % 2 ? 8 : 0)) % 16); x < W; x += 16) px(x, chao + 4 + j * 8, 1, 7, mistura(terra, NOITE, 0.4))
      }
      // as moedas chegam com o chão, e o corredor pula para pegar
      const xc = v ? 14 : 34
      const passo = MOEDAS.cada * 34
      let pulo = 0
      let pegou = 0
      for (let i = 0; i < 40; i++) {
        const x = xc + 12 + MOEDAS.ini * 34 + i * passo - anda
        if (x < xc + 12) {
          pegou++
          continue
        }
        if (x > W + 8) break
        const w = [10, 6, 2, 6][Math.floor(tt * 9 + i) % 4]
        const y = chao - 46
        px(x + 5 - w / 2, y + 1, w, 10, m.c1)
        if (w > 2) px(x + 6 - w / 2, y, w - 2, 12, m.c1)
        if (w > 2) px(x + 5 - w / 2 + Math.round(w / 4), y + 3, w > 6 ? 2 : 1, 6, mistura(m.c1, '#ffffff', 0.7))
      }
      const falta = (((MOEDAS.ini * 34 - anda) % passo) + passo) % passo
      const perto = Math.min(falta, passo - falta)
      if (perto < 14) pulo = Math.round(22 * (1 - (perto / 14) ** 2))
      const roupa = { h: m.c2, s: '#ffcfa3', e: '#231a35', b: m.c1, p: mistura(terceira(m), NOITE, 0.25), k: '#fffdf5' }
      pontinhos(c, CORRE[pulo > 2 ? 0 : Math.floor(tt * 8) % 2], xc * u, (chao - 24 - pulo) * u, 2 * u, roupa)
      // o placar
      const y0 = v ? 26 : 10
      for (let i = 0; i < 3; i++) if (ee > 0.15 + i * 0.12) pontinhos(c, VIDA, (10 + i * 9) * u, y0 * u, u, { x: terceira(m), w: '#ffffff' })
      if (ee > 0.4) {
        usar(c, PRESS, 42)
        const s = '×' + String(pegou).padStart(2, '0')
        const w = c.measureText(s).width
        c.fillStyle = tx
        c.fillText(s, L - 60 - w, (y0 + 7) * u)
        px((L - 60 - w) / u - 9, y0 - 1, 6, 8, m.c1)
        px((L - 60 - w) / u - 8, y0 + 1, 1, 4, mistura(m.c1, '#ffffff', 0.7))
      }
      // as letras caem no lugar, uma por uma
      const S = m.sub.trim() ? texto(c, m.sub, SILK, L * (v ? 0.86 : 0.7), 2, v ? 46 : 50, 1.3) : null
      const dele = q.logo ? 150 : 0
      const [alto, baixo] = [(y0 + 11) * u + dele, (chao - 46) * u - 34 - (S ? S.alt + 40 : 0)]
      const T = texto(c, m.titulo, PRESS, L * (v ? 0.88 : 0.82), v ? 6 : 4, v ? 126 : 138, 1.38, Math.min(A * (v ? 0.44 : 0.46), baixo - alto))
      const topo = Math.max(alto, Math.min(baixo - T.alt, (v ? A * 0.44 : A * 0.43) - (T.alt + (S ? S.alt + 40 : 0) - dele) / 2))
      if (q.logo) logoNo(q, { T, S, y1: topo, y2: 0, yl: topo - 150, hl: 130 }, ee > 0.2 ? 1 : 0)
      const ls = soltas(c, T, cx, topo)
      const cada = Math.min(0.05, 0.85 / Math.max(1, ls.length))
      const g = Math.max(u, Math.round((T.px * 0.115) / u) * u)
      for (const l of ls) {
        const p = pr(ee, 0.15 + l.i * cada, 0.42)
        if (p <= 0) continue
        const cai = p < 0.55 ? -(1 - (p / 0.55) ** 2) * (l.y + 60) : -Math.sin(((p - 0.55) / 0.45) * Math.PI) * 42
        const y = l.y + Math.round(cai / u) * u + (p >= 1 && Math.floor(tt * 6) % 14 === l.i % 14 ? -u : 0)
        c.fillStyle = mistura(m.c2, NOITE, 0.62)
        c.fillText(l.s, l.x + g, y + g)
        c.fillStyle = m.c2
        c.fillText(l.s, l.x + g / 2, y + g / 2)
        c.fillStyle = m.ct ? tx : claro ? mistura(m.c1, '#ffffff', 0.2) : tx
        c.fillText(l.s, l.x, y)
      }
      if (S && ee > 1.25 && (ee > 1.8 || Math.floor(ee * 9) % 2)) {
        escreve(c, S, cx + u, topo + T.alt + 40 + u, mistura(fu, NOITE, 0.6))
        escreve(c, S, cx, topo + T.alt + 40, noTom(q, m.c1, 0.1))
      }
    },
  },
  {
    id: 'gibi',
    n: 'Quadrinhos',
    lado: 'abre',
    fam: 'retro',
    dica: 'O título estoura num balão, com retícula e raios',
    fontes: [BANGERS, COMIC],
    cores: ['#ffd21f', '#ff3040'],
    fundo: (m) => m.c1,
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, fu, claro } = q
      const n = Math.floor(t * 6)
      const preto = '#15121c'
      if (q.foto) {
        deFoto(q, 0.3)
        trama(c, 'reticula', 0, 0, L, A, m.c1, 0.35)
      } else {
        cheio(q, fu)
        raios(c, cx, cy, Math.hypot(L, A), 24, 0.05 + n * 0.012, mistura(fu, claro ? '#ffffff' : m.c2, claro ? 0.36 : 0.22))
      }
      const p0 = freia(pr(e, 0, 0.45))
      for (const [x, y, s] of v ? [[0, 0, 1], [L, A, 1.1], [L, 0, 0.6]] : [[0, A, 1.1], [L, 0, 1], [0, 0, 0.5]]) meioTom(c, x, y, Math.min(L, A) * 0.62 * s * p0, 34, 0.4, s < 1 ? terceira(m) : m.c2, 1.15)
      // os riscos do impacto
      const imp = pr(e, 0.18, 0.5)
      if (imp > 0 && imp < 1) {
        c.fillStyle = alfa(preto, 0.9 * (1 - imp))
        for (let i = 0; i < 38; i++) {
          const a = acaso(i) * Math.PI * 2
          const [r0, r1] = [(0.34 + 0.3 * imp) * L * (0.7 + 0.5 * acaso(i + 5)), L * 1.2]
          c.beginPath()
          c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
          c.lineTo(cx + Math.cos(a - 0.012) * r1, cy + Math.sin(a - 0.012) * r1)
          c.lineTo(cx + Math.cos(a + 0.012) * r1, cy + Math.sin(a + 0.012) * r1)
          c.fill()
        }
      }
      const T: Texto = texto(c, m.titulo, BANGERS, L * (v ? 0.7 : 0.56), v ? 5 : 3, v ? 270 : 280, 0.98, A * (v ? 0.5 : 0.48))
      const S = m.sub.trim() ? texto(c, m.sub, COMIC, L * (v ? 0.76 : 0.6), 2, 50, 1.22) : null
      const yb = cy - (S ? S.alt * 0.5 + 14 : 0) + (q.logo ? 40 : 0)
      const [rx, ry] = [Math.min(L * (v ? 0.56 : 0.44), T.w * 0.5 + (v ? 190 : 260)), Math.min(A * 0.44, T.alt * 0.5 + (v ? 230 : 170))]
      const p = mola(pr(e, 0.12, 0.5))
      if (p > 0) {
        const vibra = 0.006 * treme(n)
        // um estouro de cor atrás e o balão branco na frente
        c.save()
        c.translate(cx, yb)
        c.rotate(-0.05 + vibra)
        c.scale(p, p)
        c.lineJoin = 'round'
        for (const [cor, z, giro, s] of [[m.c2, 1.13, 0.16, 5], ['#ffffff', 1, 0, 11]] as const) {
          pontas(c, 16, 18, rx * z, ry * z, 15, 0.76, -Math.PI / 2 + giro, 0.09, s)
          c.fillStyle = preto
          c.fill()
          pontas(c, 0, 0, rx * z, ry * z, 15, 0.76, -Math.PI / 2 + giro, 0.09, s)
          c.fillStyle = cor
          c.fill()
          c.strokeStyle = preto
          c.lineWidth = 12
          c.stroke()
        }
        c.restore()
      }
      if (q.logo) {
        const z = mola(pr(e, 0.5, 0.5))
        const k = Math.min(330 / (q.logo.naturalWidth || 1), 104 / (q.logo.naturalHeight || 1))
        const [w, h] = [q.logo.naturalWidth * k + 56, q.logo.naturalHeight * k + 40]
        if (z > 0) {
          c.save()
          c.translate(cx - (v ? 0 : rx * 0.2), Math.max(h / 2 + 34, yb - ry + 4))
          c.rotate(-0.03)
          c.scale(z, z)
          noLugar(c, 0, 0, () => {
            c.fillStyle = preto
            c.fillRect(-w / 2 + 10, -h / 2 + 11, w, h)
            c.fillStyle = fundoPara(q.logo!, '#ffffff', preto)
            c.fillRect(-w / 2, -h / 2, w, h)
            c.strokeStyle = preto
            c.lineWidth = 7
            c.strokeRect(-w / 2, -h / 2, w, h)
            poeLogo(c, q.logo!, 0, 0, w - 56, h - 40)
          })
          c.restore()
        }
      }
      // cada palavra bate no balão
      const cor = seLe(m.ct ? tx : m.c2, '#ffffff', 2.4)
      const volta = contorno(cor, preto)
      let i = 0
      const y1 = yb - T.alt / 2
      c.save()
      c.translate(cx, yb)
      c.rotate(-0.06)
      c.translate(-cx, -yb)
      c.lineJoin = 'round'
      T.linhas.forEach((l, k) => {
        for (const w of l.ps) {
          const z = pr(e, 0.38 + Math.min(0.17, 0.8 / T.linhas.flatMap((o) => o.ps).length) * i++, 0.3)
          if (z <= 0) continue
          const x = cx - l.w / 2 + w.x + w.w / 2
          const base = y1 + (k + 0.5) * T.lh + T.cap * 0.5 - T.ergue
          c.save()
          c.translate(x, base - T.cap / 2)
          c.scale(1.9 - 0.9 * freia(z), 1.9 - 0.9 * freia(z))
          c.globalAlpha = cl(z * 4)
          usar(c, T.f, T.px)
          c.strokeStyle = volta === preto ? preto : m.c1
          c.lineWidth = T.px * 0.11
          c.strokeText(w.s, -w.w / 2 + 8, T.cap / 2 + 9)
          c.strokeStyle = volta
          c.strokeText(w.s, -w.w / 2, T.cap / 2)
          c.fillStyle = degrade(c, 0, -T.cap / 2, 0, T.cap / 2, mistura(cor, sobre(cor) === '#ffffff' ? '#ffffff' : cor, 0.18), cor, mistura(cor, preto, 0.12))
          c.fillText(w.s, -w.w / 2, T.cap / 2)
          c.restore()
        }
      })
      c.restore()
      if (S) {
        const z = mola(pr(e, 1.15, 0.4))
        if (z > 0) {
          const [w, h] = [S.w + 70, S.alt + 34]
          c.save()
          c.translate(cx + (v ? 0 : rx * 0.24), Math.min(A - h / 2 - 50, yb + ry + 6))
          c.rotate(0.022)
          c.scale(z, z)
          c.fillStyle = preto
          c.fillRect(-w / 2 + 10, -h / 2 + 11, w, h)
          c.fillStyle = '#fffbe6'
          c.fillRect(-w / 2, -h / 2, w, h)
          c.strokeStyle = preto
          c.lineWidth = 7
          c.strokeRect(-w / 2, -h / 2, w, h)
          escreve(c, S, 0, -S.alt / 2, preto)
          c.restore()
        }
      }
      clarao(q, '#ffffff', 0.8 * (1 - pr(e, 0.14, 0.16)) * (e > 0.14 ? 1 : 0))
    },
  },
]
