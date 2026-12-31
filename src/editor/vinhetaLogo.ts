// A logo da pessoa como a estrela da abertura (ou do encerramento): os oito jeitos de ela aparecer. Ela entra com os pontos da própria arte: aqui
// ela só é cortada, movida e iluminada, sem ninguém redesenhar nada (quem a acha e recorta é o core/logo.ts). O título vai embaixo dela, e os
// elementos da ficha ficam pequenos, nos cantos. O som (vinhetaArteSom.ts) sai dos mesmos tempos.
import { temposDaArte, type ArteAbertura, type RevelaArte, type TemposArte } from '../core/arteAbertura'
import { alfa, contraste, mistura, sobreCor, type CoresKit } from '../core/kits'
import { contornosDe, hexDe, partesDaLogo, tamanho } from '../core/logo'
import { coresDaCara, paletaDe } from '../core/paleta'
import { acaso, caixa, chega, cl, degrade, freia, mancha, mola, penumbra, pontoEm, pr, semente, treme, vai, type C } from './motionBase'
import { velozes } from './motionCenasArte'
import { semSombra, sombra, type Ctx } from './motionEscrita'
import { escalaDe, guardado } from './motionEstilo'
import type { Caixa } from './motionLugar'
import { tecer } from './motionPlacas'
import { bloco, caixaNo, CENARIOS, colocar, corteEm, ctxDaArte, emVolta, lerCores, metade, onda, poe, telaNo, texturaTela, tomGrande, tremor, type DoisJeitos, type Mesa, type OpBloco, type Pinta } from './vinhetaArtePecas'
import { apareceEm, deFoto, fundoPara, seLe, type Quadro } from './vinhetaBase'

// ---------- o que se lê dela ----------
/** O lado maior (px) em que ela é lida para achar as partes, o contorno e os pontos. */
const LIDA = 560
const uma = <T>(f: () => T) => {
  let v: T | undefined
  return () => (v ??= f())
}
const papel = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.ceil(w)), height: Math.max(1, Math.ceil(h)) })
/** Um pedaço dela: a figura e onde ela fica, em frações da logo (0, 0 = o meio). */
interface Parte {
  im: HTMLCanvasElement
  x: number
  y: number
  w: number
  h: number
}
function ler(im: HTMLImageElement) {
  const k = Math.min(1, LIDA / Math.max(im.naturalWidth, im.naturalHeight, 1))
  const [w, h] = [im.naturalWidth, im.naturalHeight].map((n) => Math.max(1, Math.round(n * k)))
  const lida = uma(() => {
    const g = papel(w, h).getContext('2d', { willReadFrequently: true })!
    g.imageSmoothingQuality = 'high'
    g.drawImage(im, 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h).data
    const alfa = new Uint8Array(w * h)
    for (let i = 0; i < alfa.length; i++) alfa[i] = d[i * 4 + 3]
    return { d, alfa }
  })
  const cheio = (i: number) => lida().alfa[i] > 130
  const corDe = (i: number) => hexDe(lida().d.subarray(i * 4, i * 4 + 3) as unknown as number[])
  return {
    w,
    h,
    /** As letras e o símbolo, cada um recortado, na ordem da leitura. */
    partes: uma((): Parte[] => {
      const { alfa } = lida()
      const { mapa, ps } = partesDaLogo(alfa, w, h)
      const z = im.naturalWidth / w
      return ps.map((_, n) => {
        // (com a luz que há em volta dela)
        let [x0, y0, x1, y1] = [w, h, 0, 0]
        for (let i = 0; i < mapa.length; i++) {
          if (mapa[i] !== n + 1 || alfa[i] <= 6) continue
          const [x, y] = [i % w, Math.floor(i / w)]
          x0 = Math.min(x0, x)
          x1 = Math.max(x1, x + 1)
          y0 = Math.min(y0, y)
          y1 = Math.max(y1, y + 1)
        }
        const [lw, lh] = [Math.max(1, x1 - x0), Math.max(1, y1 - y0)]
        const m = papel(lw, lh)
        const gm = m.getContext('2d')!
        const pontos = gm.createImageData(lw, lh)
        for (let y = 0, j = 3; y < lh; y++) for (let x = 0; x < lw; x++, j += 4) if (mapa[(y0 + y) * w + x0 + x] === n + 1) pontos.data[j] = 255
        gm.putImageData(pontos, 0, 0)
        const cv = papel(lw * z, lh * z)
        const g = cv.getContext('2d')!
        g.drawImage(im, x0 * z, y0 * z, lw * z, lh * z, 0, 0, cv.width, cv.height)
        g.globalCompositeOperation = 'destination-in'
        g.drawImage(m, 0, 0, cv.width, cv.height)
        return { im: cv, x: (x0 + lw / 2) / w - 0.5, y: (y0 + lh / 2) / h - 0.5, w: lw / w, h: lh / h }
      })
    }),
    /** O contorno, em linhas que começam na ponta esquerda (px da leitura, 0, 0 = o meio), as maiores primeiro. */
    linhas: uma(() => {
      const ls = contornosDe(lida().alfa, w, h, 0.3).map((l) => ({ l, n: tamanho(l) }))
      const soma = ls.reduce((s, x) => s + x.n, 0)
      return ls
        .filter((x) => x.n > soma * 0.006)
        .slice(0, 40)
        .map(({ l, n }) => {
          const ini = l.reduce((a, p, i) => (p[0] < l[a][0] ? i : a), 0)
          const pts = [...l.slice(ini), ...l.slice(0, ini + 1)].map(([x, y]): [number, number] => [x - w / 2, y - h / 2])
          const p = new Path2D()
          pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)))
          return { p, n, pts }
        })
    }),
    /** Uns mil pontos espalhados por ela, com a cor de cada um. */
    pontos: uma(() => {
      let n = 0
      for (let i = 0; i < w * h; i++) if (cheio(i)) n++
      const passo = Math.max(1.5, Math.sqrt(n / 1000))
      const ps: { x: number; y: number; cor: string }[] = []
      const { d } = lida()
      const tom = (v: number) => Math.min(255, Math.round(v / 20) * 20)
      for (let b = 0, y = passo / 2; y < h; y += passo, b++)
        for (let x = b % 2 ? passo : passo / 2; x < w; x += passo) {
          const i = Math.floor(y) * w + Math.floor(x)
          if (cheio(i)) ps.push({ x: x / w - 0.5, y: y / h - 0.5, cor: hexDe([tom(d[i * 4]), tom(d[i * 4 + 1]), tom(d[i * 4 + 2])]) })
        }
      return { ps, passo: passo / w }
    }),
    /** O lugar mais cheio dela: o meio do maior círculo que cabe no desenho sem passar de uma cor para outra, perto do centro. O raio é uma fração
     *  da largura. */
    foco: uma(() => {
      const px = lida().d
      const pula = (i: number, j: number) => Math.abs(px[i * 4] - px[j * 4]) + Math.abs(px[i * 4 + 1] - px[j * 4 + 1]) + Math.abs(px[i * 4 + 2] - px[j * 4 + 2]) > 42
      const liso = (x: number, y: number) => {
        const i = y * w + x
        return cheio(i) && !(x > 1 && pula(i, i - 2)) && !(y > 1 && pula(i, i - 2 * w))
      }
      const d = new Float32Array(w * h)
      const v = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x])
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (liso(x, y)) d[y * w + x] = Math.min(v(x - 1, y) + 1, v(x, y - 1) + 1, v(x - 1, y - 1) + 1.41, v(x + 1, y - 1) + 1.41)
      let [melhor, onde] = [0, 0]
      for (let y = h - 1; y >= 0; y--)
        for (let x = w - 1; x >= 0; x--) {
          const i = y * w + x
          if (!d[i]) continue
          d[i] = Math.min(d[i], v(x + 1, y) + 1, v(x, y + 1) + 1, v(x + 1, y + 1) + 1.41, v(x - 1, y + 1) + 1.41)
          const nota = d[i] * (1 - 0.5 * Math.hypot(x / w - 0.5, y / h - 0.5))
          if (nota > melhor) [melhor, onde] = [nota, i]
        }
      return { x: ((onde % w) + 0.5) / w - 0.5, y: (Math.floor(onde / w) + 0.5) / h - 0.5, r: Math.max(1, d[onde]) / w, cor: corDe(onde) }
    }),
    /** A cor média dela em sete faixas, da esquerda para a direita. */
    faixas: uma(() => {
      const { d } = lida()
      const somas = Array.from({ length: 7 }, () => [0, 0, 0, 0])
      for (let i = 0; i < w * h; i++) {
        if (!cheio(i)) continue
        const s = somas[Math.floor(((i % w) / w) * 7)]
        for (let j = 0; j < 3; j++) s[j] += d[i * 4 + j]
        s[3]++
      }
      const tem = somas.filter((s) => s[3])
      return somas.map((s, i) => hexDe((s[3] ? s : (tem[Math.min(i, tem.length - 1)] ?? [128, 128, 128, 1])).map((x, _, t) => x / t[3])))
    }),
    cores: uma(() => coresDaCara(paletaDe(lida().d, 8), 4)),
  }
}
type Lida = ReturnType<typeof ler>
const lidas = new WeakMap<HTMLImageElement, Lida>()
const dela = (im: HTMLImageElement) => {
  let l = lidas.get(im)
  if (!l) lidas.set(im, (l = ler(im)))
  return l
}

// ---------- o palco ----------
/** O que cada jeito de aparecer recebe. As contas são em volta do meio dela (0, 0), no tamanho em que ela fica (w × h). */
interface Palco {
  T: TemposArte & { vira: number }
  W: number
  H: number
  M: number
  w: number
  h: number
  /** Enquanto aparece, ela é maior: só depois encolhe e abre lugar para o título. */
  z0: number
  im: HTMLImageElement
  lida: Lida
  /** A escala em que ela aparece no quadro. */
  s: number
  /** Ela inteira, com o meio em (0, 0). */
  ela: (c: C) => void
  /** As cores que a acompanham: as da ficha, que aparecem sobre o fundo. */
  cores: string[]
  escuro: boolean
  n: number
}
interface Jeito {
  /** Por trás e na frente dela, na tela inteira (0, 0 = o meio da tela, sem a escala dela). */
  atras?: Pinta
  ela: Pinta
  frente?: Pinta
  /** Recorta o que dela já se vê. */
  clipe?: Pinta
  /** O tremor do quadro na batida, e quanto ela pula. */
  treme?: number
  pulo?: number
}
/** Pinta a logo num papel à parte, cruza com o que `f` pinta e devolve o resultado: uma luz só dentro dela, ou só um pedaço dela. */
function cruza(P: Palco) {
  let cv: HTMLCanvasElement | null = null
  const [w, h] = [P.w * 1.04, P.h + P.w * 0.04].map((n) => Math.max(1, Math.ceil(n * P.s)))
  return (c: C, modo: 'destination-in' | 'source-in', f: (g: C) => void) => {
    cv ??= papel(w, h)
    const g = cv.getContext('2d')!
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, w, h)
    g.setTransform(P.s, 0, 0, P.s, w / 2, h / 2)
    P.ela(g)
    g.globalCompositeOperation = modo
    f(g)
    c.drawImage(cv, -w / 2 / P.s, -h / 2 / P.s, w / P.s, h / P.s)
  }
}
/** Quanto a luz se inclina para a direita. */
const INCLINA = 0.36
const NORMA = Math.hypot(1, INCLINA)
/** Uma faixa de luz inclinada que passa por (x, 0). As paradas são distâncias até ela. */
function luzEm(g: C, { w, h }: Pick<Palco, 'w' | 'h'>, x: number, ps: readonly (readonly [number, string])[]) {
  const [a, b] = [ps[0][0], ps[ps.length - 1][0]]
  const z = g.createLinearGradient(x + a / NORMA, (a * INCLINA) / NORMA, x + b / NORMA, (b * INCLINA) / NORMA)
  for (const [d, cor] of ps) z.addColorStop((d - a) / (b - a), cor)
  g.fillStyle = z
  g.fillRect(-w, -h * 2, w * 2, h * 4)
}
/** Uma mancha de luz esticada. */
function risca(c: C, x: number, y: number, rx: number, ry: number, cor: string, a: number) {
  c.save()
  c.translate(x, y)
  c.scale(rx / 100, ry / 100)
  mancha(c, 0, 0, 100, cor, a)
  c.restore()
}
/** A luz da batida: abre do meio e some depressa. */
function clarao(c: C, { T, W, H, escuro, cores }: Palco, t: number, a: number) {
  const u = pr(t, T.vira, 0.34 * T.k)
  if (t < T.vira || u >= 1) return
  const R = Math.hypot(W, H) * (0.5 + 0.35 * chega(u))
  c.save()
  if (escuro) c.globalCompositeOperation = 'screen'
  risca(c, 0, 0, R, R * 0.8, cores[0], a * (1 - u) ** 1.6)
  if (escuro) risca(c, 0, 0, R * 0.6, R * 0.45, '#ffffff', a * (1 - u) ** 2.4)
  c.restore()
}
const NADA = 'rgba(255,255,255,0)'

// ---------- os jeitos de ela aparecer ----------
const JEITOS: Record<RevelaArte, (P: Palco) => Jeito> = {
  luz(P) {
    const { T, w, h, W, H, M, z0, cores, escuro } = P
    const vaza = (h * INCLINA) / 2
    const [de, ate] = [-(w / 2 + vaza + M * 0.12), w / 2 + vaza + M * 0.18]
    const ini = T.els[0]
    const onde = (t: number) => {
      const u = pr(t, ini, T.vira - ini)
      return de + (ate - de) * (u * 0.4 + vai(u) * 0.6)
    }
    const macia = w * 0.07 + M * 0.03
    const corta = cruza(P)
    return {
      pulo: 0.022,
      ela(c, t) {
        if (t >= T.vira) return P.ela(c)
        const x = onde(t)
        // (antes da luz, ela mal se vê)
        c.save()
        c.globalAlpha *= 0.1 * pr(t, 0, ini + 0.3 * T.k)
        P.ela(c)
        c.restore()
        corta(c, 'destination-in', (g) => luzEm(g, P, x, [[-macia * 1.6, '#000000'], [macia * 0.4, 'rgba(0,0,0,0)']]))
        corta(c, 'source-in', (g) => luzEm(g, P, x, [[-macia * 2.6, NADA], [-macia * 0.35, 'rgba(255,255,255,.95)'], [macia * 0.5, NADA]]))
      },
      frente(c, t) {
        const u = pr(t, ini - 0.06 * T.k, T.vira - ini + 0.12 * T.k)
        if (u <= 0 || u >= 1) return
        const a = Math.sin(Math.PI * u) ** 0.7
        c.save()
        if (escuro) c.globalCompositeOperation = 'screen'
        c.translate(onde(t) * z0, 0)
        c.save()
        c.rotate(Math.atan(INCLINA))
        risca(c, 0, 0, M * 0.17, H * 0.7, cores[0], 0.5 * a)
        risca(c, 0, 0, M * 0.03, H * 0.62, '#ffffff', 0.95 * a)
        c.restore()
        // o clarão deitado das lentes de cinema
        risca(c, 0, 0, W * 0.42, M * 0.016, cores[1], 0.8 * a)
        risca(c, 0, 0, W * 0.16, M * 0.008, '#ffffff', 0.9 * a)
        risca(c, 0, 0, M * 0.13, M * 0.13, '#ffffff', 0.55 * a)
        c.restore()
      },
    }
  },
  partes(P) {
    const { T, w, h, M, W, H, lida, cores } = P
    const ps = lida.partes()
    const ult = T.els[T.els.length - 1]
    if (ps.length < 2) {
      // (uma peça só: ela se monta em cinco colunas, que sobem e descem)
      const n = 5
      return {
        pulo: 0.03,
        ela(c, t) {
          if (t >= T.vira) return P.ela(c)
          for (let i = 0; i < n; i++) {
            const u = pr(t, T.els[0] + ((ult - T.els[0]) * i) / (n - 1), T.vira - ult)
            if (u <= 0) continue
            c.save()
            c.beginPath()
            c.rect(-w / 2 + (w * i) / n - (i ? 0.4 : w), -h * 0.52, w / n + 0.8 + (i && i < n - 1 ? 0 : w), h * 1.04)
            c.clip()
            c.translate(0, (i % 2 ? 1 : -1) * h * 1.06 * (1 - mola(u, 0.9)))
            P.ela(c)
            c.restore()
          }
        },
      }
    }
    const quando = ps.map((_, i) => T.els[0] + ((ult - T.els[0]) * i) / (ps.length - 1))
    const dura = 0.5 * T.k
    const uma = (c: C, i: number, t: number, a: number) => {
      const u = pr(t, quando[i], dura)
      if (u <= 0) return
      const { im, x, y, w: pw, h: ph } = ps[i]
      const lado = i % 2 ? 1 : -1
      c.save()
      c.globalAlpha *= a * cl(u * 5)
      c.translate(x * w, y * h + lado * h * 0.95 * (1 - mola(u, 1.5)))
      c.rotate(lado * 0.85 * (1 - chega(u)))
      const z = 0.3 + 0.7 * mola(u, 1.9)
      c.scale(z, z)
      c.drawImage(im, (-pw * w) / 2, (-ph * h) / 2, pw * w, ph * h)
      c.restore()
    }
    return {
      pulo: 0.055,
      ela(c, t) {
        if (t >= quando[quando.length - 1] + dura) return P.ela(c)
        for (let i = 0; i < ps.length; i++) {
          const u = pr(t, quando[i], dura)
          // (o rastro de quem chega depressa)
          if (u > 0 && u < 0.7) for (const j of [3, 2, 1]) uma(c, i, t - j * 0.022 * T.k, 0.2 / j)
          uma(c, i, t, 1)
        }
      },
      atras(c, t) {
        // cada uma que chega solta uma luz
        for (let i = 0; i < ps.length; i++) {
          const s = t - quando[i] - dura * 0.34
          const u = s / (0.5 * T.k)
          if (u <= 0 || u >= 1) continue
          const r = Math.max(h * 0.4, ps[i].h * h * 0.75) * P.z0
          risca(c, ps[i].x * w * P.z0, ps[i].y * h * P.z0, r * (0.5 + 0.9 * chega(u)), r * (0.5 + 0.9 * chega(u)), cores[i % cores.length], 0.42 * (1 - u) ** 1.5)
        }
        onda(c, 0, 0, Math.hypot(W, H) * 0.42, t - T.vira, 0.6 * T.k, alfa(cores[0], 0.7), M * 0.03)
      },
    }
  },
  particulas(P) {
    const { T, w, h, W, H, M, lida, z0, n, cores } = P
    const { ps, passo } = lida.pontos()
    const R = Math.hypot(W, H) / 2
    const ini = T.els[0]
    // (por cor e por tamanho: cada monte sai num traço só)
    const montes = new Map<string, { x: number; y: number; a: number; r: number; giro: number; d: number }[]>()
    ps.forEach((p, i) => {
      const s = (j: number) => acaso(n + i * 1.37 + j * 17.3)
      const chave = p.cor + Math.floor(s(1) * 3)
      const q = { x: p.x * w * z0, y: p.y * h * z0, a: s(2) * Math.PI * 2, r: R * (0.42 + 0.75 * s(3)), giro: (1.3 + 1.5 * s(4)) * (i % 5 ? 1 : -0.6), d: 0.3 * s(5) + 0.12 * (p.x + 0.5) }
      const m = montes.get(chave)
      if (m) m.push(q)
      else montes.set(chave, [q])
    })
    const junta = T.vira - 0.16 * T.k
    const lugar = (q: { x: number; y: number; a: number; r: number; giro: number; d: number }, t: number): [number, number, number] => {
      const u = pr(t, ini + q.d * (junta - ini), (junta - ini) * 0.7)
      const e = vai(u) * 0.55 + chega(u) * 0.45
      const a = q.a + q.giro * e
      const r = q.r * (1 - e)
      return [q.x * e + Math.cos(a) * r, q.y * e + Math.sin(a) * r, u]
    }
    return {
      pulo: 0.035,
      ela(c, t) {
        const u = pr(t, junta - 0.1 * T.k, 0.26 * T.k)
        if (u <= 0) return
        c.save()
        c.globalAlpha *= u
        P.ela(c)
        c.restore()
      },
      atras(c, t) {
        // a luz que elas juntam no meio
        const u = pr(t, ini, T.vira - ini)
        const a = t < T.vira ? 0.3 * u * u : 0.3 * (1 - pr(t, T.vira, 0.6 * T.k))
        if (a > 0) risca(c, 0, 0, w * 0.75, h * 1.1, cores[0], a)
      },
      frente(c, t) {
        const some = 1 - pr(t, junta, 0.3 * T.k)
        if (some <= 0) return
        // (finas no voo, do tamanho certo quando se juntam)
        const gordura = pr(t, 0, 0.25 * T.k) * (0.42 + 0.58 * vai(pr(t, ini + (junta - ini) * 0.45, (junta - ini) * 0.55)))
        c.save()
        c.globalAlpha *= some
        c.lineCap = 'round'
        for (const [chave, qs] of montes) {
          c.strokeStyle = chave.slice(0, 7)
          c.lineWidth = Math.max(1.6, passo * w * z0 * (0.6 + 0.34 * +chave.slice(7))) * gordura
          c.beginPath()
          for (const q of qs) {
            const [x, y] = lugar(q, t)
            // (o rastro: de onde ela estava um instante antes)
            const [a, b] = lugar(q, t - 0.018)
            c.moveTo(a, b)
            c.lineTo(x + 0.02, y)
          }
          c.stroke()
        }
        c.restore()
        // umas faíscas escapam quando ela se fecha
        const s = t - junta
        if (s <= 0) return
        for (let i = 0; i < 26; i++) {
          const a = acaso(n + i * 3.1) * Math.PI * 2
          const d = M * (0.25 + 0.5 * acaso(n + i * 7.7)) * chega(s / (0.8 * T.k))
          const z = (1 - pr(s, 0, 0.8 * T.k)) * M * 0.006
          if (z > 0.2) caixa(c, Math.cos(a) * (w * 0.4 + d) - z, Math.sin(a) * (h * 0.4 + d) - z, z * 2, z * 2, z, cores[i % cores.length])
        }
      },
    }
  },
  mergulho(P) {
    const { T, w, h, W, H, M, z0, im, lida, cores, n } = P
    const f = lida.foco()
    const R = Math.hypot(W, H) / 2
    const S = Math.max(4, Math.min(600, (1.2 * R) / (f.r * w * z0)))
    const quanto = (t: number) => {
      const u = pr(t, 0, T.vira)
      return S ** (1 - (u * 0.3 + (1 - (1 - u) ** 2.2) * 0.7) * (0.55 + 0.45 * u) - 0.0001)
    }
    return {
      ela(c, t) {
        if (t >= T.vira) {
          // (ela passa um pouco do tamanho e volta)
          const x = (t - T.vira) / T.k
          const z = 1 - 0.05 * Math.sin(Math.min(1, x / 0.42) * Math.PI) * Math.exp(-x)
          c.scale(z, z)
          return P.ela(c)
        }
        const s = quanto(t)
        const [bx, by] = [(-S * f.x * w * (s - 1)) / (S - 1), (-S * f.y * h * (s - 1)) / (S - 1)]
        if (s < 3) {
          c.translate(bx, by)
          c.scale(s, s)
          return P.ela(c)
        }
        // só o pedaço que cabe na tela
        const [vw, vh] = [(W / z0 / 2) * 1.04, (H / z0 / 2) * 1.04]
        const x0 = Math.max(-w / 2, (-vw - bx) / s)
        const x1 = Math.min(w / 2, (vw - bx) / s)
        const y0 = Math.max(-h / 2, (-vh - by) / s)
        const y1 = Math.min(h / 2, (vh - by) / s)
        if (s > S * 0.8) caixa(c, -vw, -vh, vw * 2, vh * 2, 0, f.cor)
        if (x1 <= x0 || y1 <= y0) return
        const [kx, ky] = [im.naturalWidth / w, im.naturalHeight / h]
        c.drawImage(im, (x0 + w / 2) * kx, (y0 + h / 2) * ky, (x1 - x0) * kx, (y1 - y0) * ky, bx + x0 * s, by + y0 * s, (x1 - x0) * s, (y1 - y0) * s)
      },
      frente(c, t) {
        const u = pr(t, 0, T.vira)
        const a = Math.sin(Math.PI * cl(u * 1.08)) * 0.5
        if (a <= 0.01) return
        c.save()
        c.globalAlpha *= a
        velozes(c, W, H, 0, 0, [W * (0.24 + 0.2 * u), H * (0.24 + 0.2 * u)], t, sobreCor(f.cor), 46, n)
        c.restore()
        clarao(c, P, t, 0.12)
      },
      atras: (c, t) => onda(c, 0, 0, R * 1.05, t - T.vira, 0.6 * T.k, alfa(cores[0], 0.6), M * 0.035),
    }
  },
  traco(P) {
    const { T, w, h, M, lida, cores, escuro } = P
    const ls = lida.linhas()
    const z = w / lida.w
    const fio = Math.max(3, Math.min(M * 0.009, h * 0.03)) / z
    /** Letras miúdas levam um traço mais fino. */
    const grosso = ls.map(({ n }) => fio * Math.max(0.3, Math.min(1, (n / Math.max(1, ls[0]?.n)) * 2.2)))
    const tons = lida.faixas()
    const enche = 0.42 * T.k
    const corta = cruza(P)
    return {
      pulo: 0.04,
      ela(c, t) {
        const u = pr(t, T.vira - enche, enche)
        if (u >= 1) P.ela(c)
        else if (u > 0) {
          // a tinta sobe por dentro do contorno
          const y = h * 0.62 - h * 1.24 * vai(u)
          corta(c, 'destination-in', (g) => {
            g.fillStyle = degrade(g, 0, y - h * 0.12, 0, y + h * 0.12, ['rgba(0,0,0,0)', '#000000'])
            g.fillRect(-w, -h, w * 2, h * 2)
          })
        }
        const some = 1 - pr(t, T.vira - 0.06 * T.k, 0.4 * T.k)
        if (some <= 0) return
        c.save()
        c.globalAlpha *= some
        c.scale(z, z)
        c.lineCap = c.lineJoin = 'round'
        const cor = degrade(c, -lida.w / 2, 0, lida.w / 2, 0, escuro ? tons.map((k) => mistura(k, '#ffffff', 0.25)) : tons)
        ls.forEach(({ p, n, pts }, i) => {
          const d = T.els[i % T.els.length]
          const k = vai(pr(t, d, T.vira - 0.4 * T.k - d))
          if (k <= 0) return
          c.setLineDash(k < 1 ? [n * k, n] : [])
          c.save()
          if (grosso[i] > fio * 0.6) sombra(c, alfa(cores[i % cores.length], escuro ? 0.95 : 0.5), 20 / z)
          c.strokeStyle = cor
          c.lineWidth = grosso[i]
          c.stroke(p)
          c.restore()
          semSombra(c)
          if (escuro) {
            c.strokeStyle = 'rgba(255,255,255,.75)'
            c.lineWidth = grosso[i] * 0.36
            c.stroke(p)
          }
          // a ponta acesa da caneta
          if (k >= 1 || grosso[i] < fio * 0.6) return
          const [x, y] = pontoEm(pts, k)
          // (no fundo claro ela leva a cor do próprio traço: outra cor pareceria sujeira)
          const tom = escuro ? cores[i % cores.length] : tons[Math.max(0, Math.min(tons.length - 1, Math.floor((x / lida.w + 0.5) * tons.length)))]
          mancha(c, x, y, (M * 0.034) / z, tom, escuro ? 0.8 : 0.35)
          mancha(c, x, y, (M * 0.013) / z, escuro ? '#ffffff' : tom, 1)
        })
        c.setLineDash([])
        c.restore()
      },
      atras: (c, t) => onda(c, 0, 0, w * 0.95, t - T.vira, 0.6 * T.k, alfa(cores[0], 0.5), M * 0.022),
    }
  },
  impacto(P) {
    const { T, w, h, W, H, M, n, cores } = P
    const R = Math.hypot(W, H) / 2
    const b = T.vira
    const cacos = Array.from({ length: 34 }, (_, i) => {
      const s = (j: number) => acaso(n + i * 2.3 + j * 11.9)
      const a = ((i + s(1)) / 34) * Math.PI * 2
      return { a, x: Math.cos(a) * w * 0.44, y: Math.sin(a) * h * 0.44, v: M * (0.9 + 1.7 * s(2)), px: M * (0.01 + 0.024 * s(3) ** 2), g: treme(n + i) * 11, pontas: i % 3 ? 3 : 4, cor: cores[i % cores.length] }
    })
    return {
      treme: 0.024,
      ela(c, t) {
        if (t >= b) {
          const x = (t - b) / T.k
          const z = 1 - 0.085 * Math.exp(-7 * x) * Math.cos(x * 24)
          c.scale(z, z)
          return P.ela(c)
        }
        // vem de perto da câmera, cada vez mais depressa, com um rastro
        for (const j of [4, 3, 2, 1, 0]) {
          const u = pr(t - j * 0.02 * T.k, 0, b)
          if (u <= 0) continue
          const z = 1 + 4.6 * (1 - u ** 1.7)
          c.save()
          c.globalAlpha *= (j ? 0.16 : 1) * cl(u * 2.4)
          c.scale(z, z)
          c.rotate(-0.12 * (1 - u))
          P.ela(c)
          c.restore()
        }
      },
      atras(c, t) {
        const s = t - b
        if (s <= 0) return
        risca(c, 0, 0, w * (0.7 + 0.5 * chega(s / (0.5 * T.k))), h * (1 + 0.7 * chega(s / (0.5 * T.k))), cores[0], 0.6 * (1 - pr(s, 0, 0.7 * T.k)))
        onda(c, 0, 0, R * 1.15, s, 0.62 * T.k, cores[0], M * 0.075)
        onda(c, 0, 0, R * 0.9, s - 0.09 * T.k, 0.62 * T.k, cores[1], M * 0.035)
        for (const q of cacos) {
          const u = pr(s, 0, 0.95 * T.k)
          if (u >= 1) continue
          const d = q.v * 0.42 * chega(u)
          c.save()
          c.translate(q.x + Math.cos(q.a) * d, q.y + Math.sin(q.a) * d + M * 0.22 * u * u)
          c.rotate(q.g * u)
          c.beginPath()
          for (let i = 0; i < q.pontas; i++) {
            const k = (i / q.pontas) * Math.PI * 2
            c.lineTo(Math.cos(k) * q.px * (1 - u * u) * 1.5, Math.sin(k) * q.px * (1 - u * u))
          }
          c.closePath()
          c.fillStyle = q.cor
          c.fill()
          c.restore()
        }
      },
      frente: (c, t) => clarao(c, P, t, 0.5),
    }
  },
  cortina({ T, W, H, M, ela, cores, z0 }) {
    const pe = H > W
    const dura = 0.46 * T.k
    /** Onde está cada beirada inclinada: 0 = ainda fora, 1 = já passou. */
    const anda = (t: number, d: number) => vai(pr(t, d, dura))
    const inc = M * 0.2
    /** A beirada em u, de ponta a ponta. (Em pé, elas sobem.) */
    const beirada = (u: number): [[number, number], [number, number]] => {
      const p = -(pe ? H : W) / 2 - inc + ((pe ? H : W) + inc * 2) * u
      return pe ? [[-W, -p + inc / 2], [W, -p - inc / 2]] : [[p + inc / 2, -H], [p - inc / 2, H]]
    }
    /** O pedaço da tela entre duas beiradas. */
    const entre = (c: C, u: number, ate: number) => {
      const [[a, b], [d, e]] = beirada(u)
      const [[f, g], [i, j]] = beirada(ate)
      c.beginPath()
      c.moveTo(a, b)
      c.lineTo(d, e)
      c.lineTo(i, j)
      c.lineTo(f, g)
      c.closePath()
    }
    const abre = T.vira - dura
    const fio = mistura(cores[0], '#ffffff', 0.5)
    return {
      clipe(c, t) {
        entre(c, -1, anda(t, abre))
        c.clip()
      },
      ela(c, t) {
        // (ela desliza junto com a última cortina)
        const u = freia(pr(t, abre, T.vira - abre + 0.35 * T.k))
        c.translate(pe ? 0 : (-W * 0.09 * (1 - u)) / z0, pe ? (H * 0.05 * (1 - u)) / z0 : 0)
        ela(c)
      },
      frente(c, t) {
        const u = anda(t, abre)
        if (u >= 1) return
        c.save()
        // cada uma vai da abertura da última até onde ela já chegou, por cima da anterior
        T.els.forEach((d, i) => {
          const a = anda(t, d)
          if (a <= u) return
          entre(c, u, a)
          c.fillStyle = cores[i % cores.length]
          c.fill()
        })
        // um fio de luz na beirada que se abre
        if (u > 0) {
          const [[a, b], [d, e]] = beirada(u)
          c.strokeStyle = fio
          c.lineWidth = M * 0.007
          c.beginPath()
          c.moveTo(a, b)
          c.lineTo(d, e)
          c.stroke()
        }
        c.restore()
      },
    }
  },
  fatias(P) {
    const { T, w, h, W, M, im, cores, s, n } = P
    const qts = T.els.length
    const tinta = (cor: string) => {
      const p = guardado(w, h, 0, (g) => {
        g.imageSmoothingQuality = 'high'
        g.drawImage(im, 0, 0, w, h)
        g.globalCompositeOperation = 'source-in'
        g.fillStyle = cor
        g.fillRect(0, 0, w, h)
      })
      return (c: C) => {
        c.save()
        c.translate(-w / 2, -h / 2)
        p(c, s)
        c.restore()
      }
    }
    const [azul, rosa] = [tinta(cores[0]), tinta(cores[1])]
    const tomba = 0.1
    const fatia = (c: C, i: number) => {
      const y = (j: number, x: number) => (j <= 0 ? -h * 2 : j >= qts ? h * 2 : -h / 2 + (h * j) / qts - x * tomba)
      c.beginPath()
      c.moveTo(-w * 2, y(i, -w * 2))
      c.lineTo(w * 2, y(i, w * 2))
      c.lineTo(w * 2, y(i + 1, w * 2))
      c.lineTo(-w * 2, y(i + 1, -w * 2))
      c.closePath()
    }
    const trava = 0.09 * T.k
    return {
      pulo: 0.03,
      treme: 0.008,
      ela(c, t) {
        // no estalo, as cores se separam por um instante
        const perto = 1 - Math.abs(t - T.vira) / (0.2 * T.k)
        if (t >= T.vira + 0.2 * T.k) return P.ela(c)
        for (let i = 0; i < qts; i++) {
          const u = pr(t, T.els[i], T.vira - trava - T.els[i])
          if (u <= 0) continue
          const lado = i % 2 ? 1 : -1
          const solta = t < T.vira ? lado * w * 0.024 * (0.6 + 0.8 * acaso(n + i)) * (1 - pr(t, T.vira - trava * 0.5, trava * 0.5)) : 0
          const dx = lado * (W * 0.86) * (1 - freia(u)) + solta
          c.save()
          c.save()
          c.translate(dx, -dx * tomba)
          fatia(c, i)
          c.restore()
          c.clip()
          c.translate(dx, -dx * tomba)
          if (u < 0.6) {
            // o rastro
            c.save()
            c.globalAlpha *= 0.3
            c.translate(lado * w * 0.12 * (1 - u), 0)
            azul(c)
            c.restore()
          }
          if (perto > 0) {
            const d = w * 0.016 * perto * (0.6 + acaso(n + i + Math.floor(t * 24)))
            c.save()
            c.globalAlpha *= 0.8 * perto
            c.translate(-d, 0)
            azul(c)
            c.translate(d * 2, 0)
            rosa(c)
            c.restore()
          }
          P.ela(c)
          c.restore()
        }
      },
      frente(c, t) {
        const u = pr(t, T.vira - 0.03, 0.36 * T.k)
        if (u <= 0 || u >= 1) return
        c.save()
        if (P.escuro) c.globalCompositeOperation = 'screen'
        risca(c, 0, 0, W * (0.2 + 0.5 * chega(u)), M * 0.012 * (1 - u), P.escuro ? '#ffffff' : cores[0], 0.95 * (1 - u))
        c.restore()
        clarao(c, P, t, 0.14)
      },
    }
  },
}
/** Em que ponto da entrada cada jeito se mostra melhor parado (fração do tempo até ela estar inteira). */
export const PARADA: Record<RevelaArte, number> = { luz: 0.6, partes: 0.62, particulas: 0.66, mergulho: 0.62, traco: 0.66, impacto: 1.16, cortina: 0.66, fatias: 0.42 }
export const momentoDaLogo = (a: ArteAbertura, D: number) => {
  const T = temposDaArte(a, D, true)
  return (T.vira ?? T.tit) * PARADA[a.revela ?? 'luz']
}

// ---------- a cena ----------
/** Os elementos da ficha acompanham de longe: pequenos, nos cantos. */
const CANTOS: DoisJeitos = {
  deitado: [[0.075, 0.13, 0.3, -0.25], [0.93, 0.88, 0.32, 0.2], [0.935, 0.12, 0.21, 0.3], [0.07, 0.89, 0.22, 0.15], [0.3, 0.985, 0.13, -0.2], [0.7, 0.015, 0.13, 0.2]],
  pe: [[0.12, 0.09, 0.42, -0.22], [0.88, 0.91, 0.44, 0.2], [0.88, 0.075, 0.27, 0.28], [0.12, 0.925, 0.28, -0.12], [0.02, 0.27, 0.16, 0.12], [0.98, 0.74, 0.16, -0.18]],
}
/** O fundo em que ela aparece inteira: o que a pessoa escolheu, o da ficha, o da arte dela, ou o claro ou o escuro. */
export function fundoDela(im: HTMLImageElement, { arte, cf }: Quadro['m'], fu: string): string {
  const seu = arte?.logo?.fundo || fu
  return cf ?? (arte?.logo?.difusa ? seu : fundoPara(im, fu, seu, '#ffffff', '#0d0b16'))
}
/** Ela se destaca bem sobre esta cor. (A que tem luz em volta não tem uma beirada para medir: valem as cores de dentro.) */
const destaca = (im: HTMLImageElement, cor: string, difusa?: boolean) => apareceEm(im, cor, true) && (!difusa || dela(im).faixas().every((k) => contraste(k, cor) >= 2.2))
/** O corte de duas cores, com a segunda tão perto da primeira quanto for preciso para a logo e o título continuarem visíveis. */
function duasCores(X: Ctx, W: number, H: number, k: number, ve: (cor: string) => boolean): Pinta {
  const { fundo, tinta } = X.k.cores
  const cheia = telaNo(X, tomGrande(X))
  const cor = [1, 0.8, 0.62, 0.46, 0.34, 0.24, 0.16].map((a) => mistura(fundo, cheia, a)).find((z) => ve(z) && contraste(tinta, z) >= 3.4) ?? mistura(fundo, cheia, 0.1)
  return (c, t) => {
    caixa(c, 0, 0, W, H, 0, fundo)
    metade(c, W, H, corteEm(t, k))
    c.fillStyle = cor
    c.fill()
  }
}
/** Os textos se leem direto no cenário, em cada linha deles. */
function leLinhas(m: Mesa, { x0, y0, x1, y1 }: Caixa, cor: string): boolean {
  for (let j = 0; j < 7; j++) {
    let ruins = 0
    for (let i = 0; i < 12; i++) if (contraste(cor, m.chao(x0 + ((x1 - x0) * (i + 0.5)) / 12, y0 + ((y1 - y0) * (j + 0.5)) / 7, 14)) < 3) ruins++
    if (ruins > 1) return false
  }
  return true
}
/** A abertura com a logo da pessoa no meio de tudo. */
export function montarLogo(q: Quadro, a: ArteAbertura, im: HTMLImageElement): (q: Quadro, t: number) => void {
  const { m, L: W, A: H, v, D } = q
  const M = Math.min(W, H)
  const fundo = q.foto ? q.atras : fundoDela(im, m, q.fu)
  const cores: CoresKit = { destaque: m.c1, destaque2: m.c2, extra: m.c3 ?? a.kit.cores.extra, fundo, tinta: m.ct ?? seLe(a.kit.cores.tinta, fundo, 4.5) }
  const formas = a.kit.formas ?? []
  const X = ctxDaArte(m, { ...a.kit, cores, ...(formas.length && { formas }) }, W, H, semente(a.id))
  const T = { vira: 1, ...temposDaArte(a, D, true) }
  const cen = a.cenario === 'estampa' && !formas.length ? 'liso' : a.cenario
  const pinta = cen === 'duas' ? duasCores(X, W, H, T.k, (z) => destaca(im, z, a.logo?.difusa)) : CENARIOS[cen](X, W, H, formas, T.k)
  const tece = texturaTela(X, cen)
  const cenario = q.foto
    ? (z: Quadro) => deFoto(z, 0.5)
    : ({ c }: Quadro, t: number) => {
        pinta(c, t)
        if (tece) tecer(c, X, 0, 0, W, H, 0.8)
      }
  const mesa: Mesa = { X, T, D, W, H, M, v, formas, tit: m.titulo.trim(), sub: m.sub.trim(), logo: null, chao: lerCores(q, cenario) }

  // o lugar de cada coisa: ela em cima, o título embaixo, tudo no meio da tela
  const so = !mesa.tit && !mesa.sub
  const prop = im.naturalWidth / Math.max(1, im.naturalHeight)
  const w = Math.min(W * (v ? 0.8 : so ? 0.62 : 0.54), H * (v ? (so ? 0.36 : 0.28) : so ? 0.52 : 0.4) * prop)
  const h = w / prop
  const op: OpBloco = { larg: W * (v ? 0.84 : 0.7), px: M * Math.max(0.062, Math.min(v ? 0.098 : 0.088, (h / M) * 0.42)), linhas: 2, alto: H * (v ? 0.2 : 0.24), fixo: true }
  const monta = (placa?: 'fundo') => {
    const vao = M * (placa ? 0.075 : 0.055)
    const P = bloco(mesa, { ...op, placa })
    const topo = (H - h - (so ? 0 : vao + P.h)) / 2
    return { P, y: topo + h / 2, yT: topo + h + vao + P.h / 2 }
  }
  let onde = monta()
  if (!so && !leLinhas(mesa, caixaNo(onde.P, W / 2, onde.yT), X.c.tinta)) onde = monta('fundo')
  const { P: texto, y: yDela, yT } = onde
  const txt = so ? null : poe(mesa, texto, W / 2, yT)

  const z0 = so ? 1 : Math.min(1.18, (W * 0.9) / w)
  const s = escalaDe(q.c) * z0
  const figura = guardado(w, h, 0, (g) => {
    g.imageSmoothingQuality = 'high'
    g.drawImage(im, 0, 0, w, h)
  })
  const ela = (c: C) => {
    c.save()
    c.translate(-w / 2, -h / 2)
    figura(c, s)
    c.restore()
  }
  const lida = dela(im)
  // (só as que aparecem sobre o fundo; faltando, as da própria logo)
  const ve = [...new Set([m.c1, m.c2, cores.extra, ...lida.cores(), cores.tinta])].filter((k) => contraste(k, fundo) >= 1.5)
  const P: Palco = { T, W, H, M, w, h, z0, im, lida, s, ela, cores: ve.length > 1 ? ve.slice(0, 4) : [cores.tinta, mistura(cores.tinta, fundo, 0.4)], escuro: sobreCor(fundo) === '#ffffff', n: X.n }
  const jeito = JEITOS[a.revela ?? 'luz'](P)

  // onde o cenário a esconderia, a cor do fundo volta, macia, atrás dela
  const amostras = Array.from({ length: 15 }, (_, i) => mesa.chao(W / 2 + w * (((i % 5) + 0.5) / 5 - 0.5), yDela + h * ((Math.floor(i / 5) + 0.5) / 3 - 0.5), M * 0.03))
  const nuvem = amostras.filter((k) => !apareceEm(im, k)).length > 2 ? penumbra(w, h, fundo, 0.84, M * 0.01, M * 0.19) : null

  const b = { x0: W / 2 - Math.max(w, texto.w) / 2 - 30, y0: yDela - h / 2 - 30, x1: W / 2 + Math.max(w, texto.w) / 2 + 30, y1: (so ? yDela + h / 2 : yT + texto.h / 2) + 30 }
  const enfeites = formas.length ? emVolta(mesa, colocar(mesa, CANTOS, b).slice(0, Math.max(4, formas.length)), Array.from({ length: 6 }, (_, i) => T.vira + (0.04 + i * 0.07) * T.k), 'fora') : null

  // uma última luz passa por ela, já com tudo na tela
  const corta = cruza(P)
  const passa = Math.max(T.sub + 0.55 * T.k, D * 0.5)
  const clara = lida.faixas().every((k) => contraste(k, '#ffffff') < 1.35)
  const luz = clara ? P.cores[0] : '#ffffff'
  const brilho = (c: C, t: number) => {
    const u = pr(t, passa, 0.8)
    if (u <= 0 || u >= 1 || passa + 0.9 > D) return
    const [r, vaza] = [w * 0.09 + M * 0.02, (h * INCLINA) / 2]
    const x = -(w / 2 + vaza + r) + (w + (vaza + r) * 2) * (u * 0.5 + vai(u) * 0.5)
    corta(c, 'source-in', (g) => luzEm(g, P, x, [[-r, alfa(luz, 0)], [0, alfa(luz, clara ? 0.5 : 0.62)], [r, alfa(luz, 0)]]))
  }
  return (z, t) => {
    const { c } = z
    // tudo chega perto bem devagar
    const k = 1 + 0.028 * (t / D)
    c.save()
    c.translate(W / 2, H / 2)
    c.scale(k, k)
    c.translate(-W / 2, -H / 2)
    cenario(z, t)
    if (jeito.treme) c.translate(...tremor(t, [T.vira], M * jeito.treme))
    const desce = so ? 1 : vai(pr(t, T.tit - 0.34 * T.k, 0.62 * T.k))
    const y = so ? yDela : H / 2 + (yDela - H / 2) * desce
    const depois = (t - T.vira) / T.k
    const pulo = jeito.pulo && depois > 0 ? 1 + jeito.pulo * Math.exp(-6 * depois) * Math.sin(Math.min(depois, 1) * 20 + 0.6) : 1
    const tam = (z0 + (1 - z0) * desce) * pulo
    // (ela se mostra no meio da tela e só então vai para onde a pessoa a pôs)
    const l = z.m.lugar
    const anda = !l ? 0 : so ? vai(pr(t, T.vira + 0.1 * T.k, 0.62 * T.k)) : desce
    const noDela = () => {
      c.translate(W / 2 + (l?.x ?? 0) * W * anda, y + (l?.y ?? 0) * H * anda)
      if (l) c.scale(1 + (l.s - 1) * anda, 1 + (l.s - 1) * anda)
    }
    c.save()
    noDela()
    if (nuvem) {
      c.save()
      c.scale(tam, tam)
      c.translate(-w / 2, -h / 2)
      nuvem(c)
      c.restore()
    }
    jeito.atras?.(c, t)
    c.restore()
    enfeites?.(c, t)
    c.save()
    noDela()
    c.save()
    jeito.clipe?.(c, t)
    c.scale(tam, tam)
    jeito.ela(c, t)
    c.restore()
    c.save()
    c.scale(tam, tam)
    brilho(c, t)
    c.restore()
    jeito.frente?.(c, t)
    c.restore()
    txt?.(c, t)
    c.restore()
  }
}
