// Aberturas de papel e tinta: papel rasgado, letras recortadas, camadas de papel, lousa, grafite e o zine de duas cores.
import { icone, type NomeIcone, pincelSeco, rasgado, texturizar, trama } from './motionBase'
import { acaso, alfa, bolha, bordas, chega, cheio, cl, cobre, contorno, deFoto, degrade, entre, escreve, freia, fundoPara, idioma, letraNo, mistura, mola, NOITE, poeLogo, pr, seLe, sobre, terceira, texto, usar, vai, type C, type Letra, type Modelo, type Quadro } from './vinhetaBase'
import { baseDa, bloco, emPassos, logoNo, meioTom, organico, pontas, porLinha, semSombra, soltas, sombra, treme } from './vinhetaPecas'
import { letrasDe } from '../core/escritas'

const SPECIAL: Letra = { id: 'specialcond', peso: 400, esp: 0.005, caixa: true }
const ELITE: Letra = { id: 'specialelite', peso: 400, esp: -0.01 }
const FREDOKA: Letra = { id: 'fredoka', peso: 700, esp: -0.015 }
const FREDOKA_LEVE: Letra = { id: 'fredoka', peso: 500, esp: 0 }
const SKETCH: Letra = { id: 'cabinsketch', peso: 700, esp: 0 }
const PATRICK: Letra = { id: 'patrick', peso: 400, esp: 0.01 }
const SEDGWICK: Letra = { id: 'sedgwick', peso: 400, esp: 0 }
const MARKER: Letra = { id: 'marker', peso: 400, esp: 0 }
const BLACK: Letra = { id: 'archivoblack', peso: 400, esp: -0.03, caixa: true }
const SPACEMONO: Letra = { id: 'spacemono', peso: 700, esp: -0.02 }
/** As letras do Recortes: cada uma sai de uma revista diferente. */
const REVISTAS: Letra[] = [
  { id: 'anton', peso: 400 }, { id: 'abril', peso: 400 }, { id: 'bowlby', peso: 400 }, { id: 'courier', peso: 700 }, { id: 'playfair', peso: 900 }, { id: 'archivoblack', peso: 400 },
]

/** Um papel rasgado centrado em (x, y): a sombra, o miolo branco que aparece no rasgo e a cor. */
function papelRasgado(c: C, x: number, y: number, w: number, h: number, giro: number, n: number, cor: string, dentro?: () => void) {
  c.save()
  c.translate(x, y)
  c.rotate(giro)
  c.translate(-w / 2, -h / 2)
  sombra(c, alfa(NOITE, 0.4), 22, 12, 4)
  c.fillStyle = mistura(cor, '#ffffff', sobre(cor) === '#ffffff' ? 0.86 : 0.7)
  c.save()
  c.translate(-7, -7)
  c.fill(rasgado(w + 14, h + 14, n + 30, 9, 0.7))
  c.restore()
  semSombra(c)
  c.save()
  c.clip(rasgado(w, h, n, 7, 0.6))
  c.fillStyle = cor
  c.fillRect(-20, -20, w + 40, h + 40)
  dentro?.()
  texturizar(c, 'papel', -20, -20, w + 40, h + 40, 1)
  c.restore()
  c.restore()
}
/** Um pedaço de fita adesiva. */
function fita(c: C, x: number, y: number, w: number, giro: number) {
  c.save()
  c.translate(x, y)
  c.rotate(giro)
  c.fillStyle = 'rgba(250,240,205,.62)'
  c.beginPath()
  const h = w * 0.3
  for (let i = 0; i <= 6; i++) c.lineTo(-w / 2 + (i % 2 ? 7 : 0), -h / 2 + (i * h) / 6)
  for (let i = 6; i >= 0; i--) c.lineTo(w / 2 - (i % 2 ? 7 : 0), -h / 2 + (i * h) / 6)
  c.closePath()
  c.fill()
  c.fillStyle = 'rgba(255,255,255,.25)'
  c.fillRect(-w / 2 + 8, -h / 2 + 3, w - 16, h * 0.2)
  c.restore()
}

interface Recorte {
  s: string
  f: Letra
  x: number
  y: number
  w: number
  h: number
  px: number
  /** Do meio do papel até a linha de base e a borda esquerda da letra. */
  dx: number
  dy: number
}
const montados = new Map<string, { ps: Recorte[]; w: number; h: number }>()
/** As letras recortadas no maior tamanho em que o título cabe: cada uma com a sua revista e o seu papel. */
function recortar(c: C, titulo: string, maxW: number, maxH: number, maxL: number, maior: number) {
  const k = [titulo, maxW, maxH, maxL, maior, idioma].join('|')
  const feito = montados.get(k)
  if (feito) return feito
  const pals = titulo.trim().split(/[\s\u200b]+/).filter(Boolean)
  let n = 0
  const letras = pals.map((p) =>
    letrasDe(p).map((s) => {
      const i = n++
      const f0 = REVISTAS[Math.floor(acaso(i * 1.7 + 4) * REVISTAS.length)]
      const t = acaso(i + 9) > 0.45 ? s.toLocaleUpperCase(idioma ?? 'pt-BR') : s
      return { s: t, f: letraNo(f0, t, idioma), z: 0.9 + 0.22 * acaso(i + 2) }
    }),
  )
  const tenta = (px: number) => {
    const linhas: { w: number; h: number; ps: Recorte[] }[] = []
    for (const p of letras) {
      let x = 0
      const ps = p.map(({ s, f, z }): Recorte => {
        usar(c, f, px * z)
        const m = c.measureText(s)
        const [a, b] = [m.actualBoundingBoxAscent, m.actualBoundingBoxDescent]
        const w = Math.max(px * 0.34, m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + px * 0.26
        const h = Math.max(px * 0.8, a + b) + px * 0.26
        const o = { s, f, x: x + w / 2, y: 0, w, h, px: px * z, dx: -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2, dy: (a - b) / 2 }
        x += w * 0.94
        return o
      })
      const u = linhas[linhas.length - 1]
      const h = Math.max(...ps.map((o) => o.h))
      if (u && u.w + px * 0.34 + x <= maxW) {
        ps.forEach((o) => (o.x += u.w + px * 0.34))
        u.ps.push(...ps)
        u.w += px * 0.34 + x
        u.h = Math.max(u.h, h)
      } else linhas.push({ w: x, h, ps })
    }
    return linhas
  }
  let px = maior
  let ls = tenta(px)
  const alto = () => ls.reduce((a, l) => a + l.h + px * 0.1, 0)
  while (px > 24 && (ls.length > maxL || alto() > maxH || ls.some((l) => l.w > maxW))) ls = tenta((px *= 0.94))
  let y = 0
  const ps = ls.flatMap((l) => {
    y += l.h / 2
    const saem = l.ps.map((o, i) => ({ ...o, x: o.x - l.w / 2, y: y + px * 0.05 * treme(i + y) }))
    y += l.h / 2 + px * 0.1
    return saem
  })
  const r = { ps, w: Math.max(0, ...ls.map((l) => l.w)), h: Math.max(0, y - px * 0.1) }
  if (montados.size > 60) montados.clear()
  montados.set(k, r)
  return r
}

/** Um rabisco de giz (ou de spray) da lousa e do muro, no lugar dele. */
const rabisco = (q: Quadro, nome: NomeIcone, x: number, y: number, px: number, cor: string, k: number, giro: number, lw = 1.5) => {
  if (k <= 0) return
  q.c.save()
  q.c.translate(x, y)
  q.c.rotate(giro)
  icone(q.c, nome, 0, 0, px, cor, lw, k)
  q.c.restore()
}

export const PAPEL: Modelo[] = [
  {
    id: 'rasgado',
    n: 'Papel rasgado',
    lado: 'abre',
    fam: 'papel',
    alta: true,
    dica: 'Tiras de papel rasgado e fita adesiva, quadro a quadro',
    fontes: [SPECIAL, ELITE],
    cores: ['#ff4d2b', '#ffd646'],
    fundo: '#e7dccb',
    tinta: '#17141d',
    emoldura: true,
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, foto, logo } = q
      const ee = emPassos(e, 12)
      const n = Math.floor(t * 6)
      cheio(q, fu)
      texturizar(c, 'papel', 0, 0, L, A, 1)
      const cai = (ini: number, dur = 0.34) => freia(pr(ee, ini, dur))
      const mexe = (i: number) => 0.0045 * treme(n + i * 7)
      // os pedaços grandes dos cantos
      const a = cai(0)
      papelRasgado(c, v ? L * 0.12 : L * 0.08 - 500 * (1 - a), v ? A * 0.13 - 500 * (1 - a) : A * 0.72, v ? L * 1.1 : L * 0.42, v ? A * 0.32 : A * 0.86, (v ? -0.13 : 0.16) + mexe(1), 11, m.c1)
      const b = cai(0.1)
      papelRasgado(c, v ? L * 0.92 : L * 0.93 + 500 * (1 - b), v ? A * 0.9 + 500 * (1 - b) : A * 0.24, v ? L * 1.05 : L * 0.38, v ? A * 0.3 : A * 0.72, (v ? -0.1 : 0.14) + mexe(2), 23, m.c2)
      if (foto) {
        // a foto, em preto e branco, com a cor por cima
        const p = cai(0.16)
        const [w, h] = v ? [L * 0.82, A * 0.36] : [L * 0.44, A * 0.74]
        if (p > 0)
          papelRasgado(c, v ? cx : L * 0.7, (v ? A * 0.3 : A * 0.46) - 900 * (1 - p), w, h, 0.045 + mexe(3), 37, '#ffffff', () => {
            cobre(c, foto, 0, 0, w, h, 1.04)
            c.globalCompositeOperation = 'saturation'
            c.fillStyle = '#808080'
            c.fillRect(-20, -20, w + 40, h + 40)
            c.globalCompositeOperation = 'source-over'
            trama(c, 'reticula', -20, -20, w + 40, h + 40, '#14121d', 0.18)
          })
      }
      // cada linha do título na sua tira
      const y0 = foto && v ? A * 0.17 : 0
      const T = texto(c, m.titulo, SPECIAL, L * (v ? 0.8 : foto ? 0.5 : 0.76), v ? 5 : foto ? 4 : 3, v ? 330 : 262, 1.14, A * (v ? (foto ? 0.46 : 0.62) : 0.62))
      const S = m.sub.trim() ? texto(c, m.sub, ELITE, L * (v ? 0.76 : 0.6), 2, v ? 46 : 46, 1.2) : null
      const xc = foto && !v ? L * 0.36 : cx
      const topo = A / 2 + y0 - (T.alt + (S ? S.alt + 70 : 0)) / 2
      const papeis = ['#fffdf6', terceira(m), m.c2, tx, m.c1]
      if (logo) {
        const p = cai(0.3)
        if (p > 0) {
          papelRasgado(c, xc, topo - 90 - 600 * (1 - p), 380, 140, -0.03 + mexe(4), 51, fundoPara(logo, '#fffdf6', '#1d1a24'))
          poeLogo(c, logo, xc, topo - 90 - 600 * (1 - p), 320, 96)
        }
      }
      porLinha(T, topo, (l, i, y) => {
        const p = cai(0.34 + i * 0.2, 0.26)
        if (p <= 0) return
        const cor = papeis[i % papeis.length]
        const giro = [-0.028, 0.02, -0.014, 0.026][i % 4] + mexe(i + 5)
        const w = l.w + l.px * 0.42
        const h = l.lh * 0.98
        const x = xc + [-34, 40, -10, 26][i % 4] * (v ? 0.5 : 1)
        const z = 1 + 0.5 * (1 - p)
        c.save()
        c.translate(x, y + l.lh / 2)
        c.scale(z, z)
        papelRasgado(c, 0, 0, w, h, giro, 3 + i * 5.3, cor)
        c.rotate(giro)
        escreve(c, l, 0, -l.lh / 2, seLe(tx, cor, 3))
        c.restore()
        if (i === 0 || i === T.linhas.length - 1) fita(c, x + (i ? 1 : -1) * (w / 2 - 6), y + l.lh * (i ? 0.86 : 0.12), 150, (i ? -0.5 : -0.62) + mexe(i))
      })
      if (S) {
        const p = cai(0.95, 0.25)
        if (p > 0) {
          const y = topo + T.alt + 70 + S.alt / 2
          papelRasgado(c, xc, y + 120 * (1 - p), S.w + 70, S.alt + 34, 0.012 + mexe(9), 77, '#fffdf6')
          c.save()
          c.translate(xc, y + 120 * (1 - p))
          c.rotate(0.012 + mexe(9))
          escreve(c, S, 0, -S.alt / 2, seLe(tx, '#fffdf6', 3))
          c.restore()
        }
      }
    },
  },
  {
    id: 'recortes',
    n: 'Recortes',
    lado: 'abre',
    fam: 'papel',
    alta: true,
    dica: 'Letras recortadas de revista, uma diferente da outra',
    fontes: [...REVISTAS, ELITE],
    cores: ['#ef3f32', '#16b3a4'],
    fundo: '#efe6d4',
    tinta: '#17141d',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, cy, tx, fu, logo } = q
      const ee = emPassos(e, 12)
      const n = Math.floor(t * 5)
      if (q.foto) deFoto(q, 0.4)
      else {
        cheio(q, fu)
        texturizar(c, 'papel', 0, 0, L, A, 1)
      }
      const escuro = '#17141d'
      const R = recortar(c, m.titulo, L * (v ? 0.9 : 0.86), A * (v ? 0.56 : 0.6), v ? 6 : 3, v ? 210 : 240)
      const S = m.sub.trim() ? texto(c, m.sub, ELITE, L * (v ? 0.8 : 0.66), 2, 48, 1.24) : null
      const hl = logo ? 170 : 0
      const topo = cy - (R.h + hl + (S ? S.alt + 76 : 0)) / 2 + hl
      // retalhos de cor atrás
      if (!q.foto)
        for (let i = 0; i < 6; i++) {
          const p = freia(pr(ee, 0.02 * i, 0.4))
          if (p <= 0) continue
          c.save()
          c.translate(L * [0.08, 0.93, 0.16, 0.86, 0.52, 0.4][i], A * [0.14, 0.2, 0.9, 0.86, 0.04, 0.98][i])
          c.rotate(treme(i + 3) * 0.5 + 0.004 * treme(n + i))
          c.scale(p, p)
          sombra(c, alfa(NOITE, 0.25), 14, 7)
          c.fillStyle = [m.c1, m.c2, terceira(m), mistura(m.c1, fu, 0.5), mistura(m.c2, NOITE, 0.45), terceira(m)][i]
          pontas(c, 0, 0, (v ? 190 : 210) + 60 * acaso(i), 130 + 50 * acaso(i + 5), 3, 0.92, i, 0.12, i * 9)
          c.fill()
          semSombra(c)
          c.restore()
        }
      if (logo) poeLogo(c, logo, cx, topo - 96, 420, 140, freia(pr(ee, 0, 0.35)), q.atras)
      const cores = ['#fffdf5', m.c1, escuro, m.c2, '#f7e9bd', terceira(m)]
      R.ps.forEach((o, i) => {
        const p = mola(pr(ee, 0.12 + i * Math.min(0.04, 0.9 / R.ps.length), 0.3))
        if (p <= 0) return
        const cor = cores[Math.floor(acaso(i * 3.3 + 1) * cores.length)]
        c.save()
        c.translate(cx + o.x, topo + o.y)
        c.rotate(0.1 * treme(i * 2.1) + 0.012 * treme(n + i * 3) + 0.5 * (1 - p))
        c.scale(1.6 - 0.6 * p, 1.6 - 0.6 * p)
        sombra(c, alfa(NOITE, 0.34), 12, 7, 3)
        c.fillStyle = cor
        c.beginPath()
        const [w, h] = [o.w / 2, o.h / 2]
        const j = (k: number) => o.px * 0.05 * treme(i * 13 + k)
        ;[[-w, -h], [w * 0.2, -h], [w, -h], [w, h * 0.1], [w, h], [-w * 0.1, h], [-w, h]].forEach(([x, y], k) => c.lineTo(x + j(k), y + j(k + 20)))
        c.closePath()
        c.fill()
        semSombra(c)
        if (acaso(i + 40) > 0.72) {
          // as linhas de uma página impressa
          c.save()
          c.clip()
          c.fillStyle = alfa(sobre(cor), 0.12)
          for (let y = -h; y < h; y += 13) c.fillRect(-w, y, o.w, 4)
          c.restore()
        }
        usar(c, o.f, o.px)
        c.fillStyle = cor === '#fffdf5' || cor === '#f7e9bd' ? (acaso(i + 71) > 0.72 ? seLe(m.c1, cor) : seLe(m.ct ? tx : escuro, cor)) : sobre(cor)
        c.fillText(o.s, o.dx, o.dy)
        c.restore()
      })
      if (S) {
        const p = freia(pr(ee, 1.05, 0.3))
        if (p <= 0) return
        c.save()
        c.translate(cx, topo + R.h + 64 + S.alt / 2)
        c.rotate(-0.014 + 0.004 * treme(n))
        c.scale(p, 1)
        sombra(c, alfa(NOITE, 0.3), 12, 6)
        c.fillStyle = '#fffdf5'
        c.fillRect(-S.w / 2 - 32, -S.alt / 2 - 15, S.w + 64, S.alt + 30)
        semSombra(c)
        escreve(c, S, 0, -S.alt / 2, escuro)
        c.restore()
      }
    },
  },
  {
    id: 'camadas',
    n: 'Camadas',
    lado: 'abre',
    fam: 'papel',
    dica: 'Camadas de papel recortado se abrem, com sombra entre elas',
    fontes: [FREDOKA, FREDOKA_LEVE],
    cores: ['#2b2f9c', '#ff7f6e'],
    fundo: '#fff2de',
    solta: true,
    tinta: (m) => seLe(mistura(m.c1, NOITE, 0.35), m.cf, 4.5),
    desenha(q) {
      const { c, L, A, t, D, e, v, m, cx, cy, tx, fu, foto } = q
      if (foto) deFoto(q, 0.45)
      else {
        cheio(q, fu)
        // um sol de papel lá no fundo
        const p = mola(pr(e, 0.6, 0.8))
        c.fillStyle = mistura(fu, terceira(m), 0.3)
        c.beginPath()
        c.arc(cx + (v ? 200 : 420), cy - (v ? 420 : 210), (v ? 210 : 170) * p, 0, Math.PI * 2)
        c.fill()
      }
      const B = bloco(q, FREDOKA, FREDOKA_LEVE, { px: [178, 156], larg: [0.56, 0.72], linhas: [3, 5], linha: 1.02, menor: [46, 46], largMenor: [0.48, 0.66], vao: 30, logo: 110, cabe: [0.53, 0.5] })
      logoNo(q, B, mola(pr(e, 0.9, 0.6)))
      let i = 0
      porLinha(B.T, B.y1, (l, _, y) => {
        for (const p of l.linhas[0].ps) {
          const k = mola(pr(e, 0.72 + i++ * 0.08, 0.6))
          if (k <= 0) continue
          const x = cx - l.w / 2 + p.x + p.w / 2
          const base = baseDa(l, y)
          c.save()
          c.translate(x, base)
          c.scale(k, k)
          usar(c, l.f, l.px)
          sombra(c, alfa(foto ? NOITE : m.c1, 0.3), 10, 8)
          c.fillStyle = tx
          c.fillText(p.s, -p.w / 2, 0)
          semSombra(c)
          c.restore()
        }
      })
      if (B.S) escreve(c, B.S, cx, B.y2, alfa(tx, 0.85 * chega(pr(e, 1.4, 0.5))))
      // da folha de baixo (a menor) para a de cima
      const N = 6
      for (let k = 0; k < N; k++) {
        const u = k / (N - 1)
        const cor = u < 0.5 ? mistura(mistura(m.c2, '#ffffff', 0.45), m.c2, u * 2) : entre(m, 2 - u * 2)
        const abre = mola(pr(e, 0.05 + (N - 1 - k) * 0.075, 0.95))
        const rx = L * (v ? 0.455 + 0.052 * k : 0.352 + 0.043 * k) * abre
        const ry = A * (v ? 0.3 + 0.045 * k : 0.375 + 0.045 * k) * abre
        c.save()
        sombra(c, alfa(mistura(m.c1, NOITE, 0.6), 0.5), 34, 14)
        c.fillStyle = k === N - 1 ? mistura(m.c1, NOITE, 0.16) : cor
        c.beginPath()
        c.rect(-80, -80, L + 160, A + 160)
        if (abre > 0.002) organico(c, cx + 14 * Math.sin(t * 0.5 + k), cy + 12 * Math.cos(t * 0.45 + k * 2), rx, ry, t * 0.55 + (t / D) * 0.6, 1.7 + k * 1.9, 0.075, 9, true)
        c.fill('evenodd')
        c.restore()
      }
      texturizar(c, 'papel', 0, 0, L, A, 0.5)
    },
  },
  {
    id: 'lousa',
    n: 'Lousa',
    lado: 'abre',
    fam: 'papel',
    dica: 'O título é escrito a giz, com desenhos que se completam em volta',
    fontes: [SKETCH, PATRICK],
    cores: ['#ffe07a', '#8fd6ff'],
    fundo: '#1f3b32',
    tinta: '#f7f4ea',
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro } = q
      if (q.foto) deFoto(q, 0.74)
      else {
        cheio(q, degrade(c, 0, 0, L, A, mistura(fu, '#ffffff', 0.07), fu, mistura(fu, NOITE, 0.22)))
        // o pó de giz de quem já apagou a lousa
        for (let i = 0; i < 7; i++) {
          c.save()
          c.translate(L * acaso(i + 2), A * acaso(i + 12))
          c.rotate(treme(i) * 0.5)
          c.scale(1, 0.34)
          bolha(c, 0, 0, L * (0.2 + 0.16 * acaso(i)), tx, claro ? 0.03 : 0.055)
          c.restore()
        }
      }
      const B = bloco(q, SKETCH, PATRICK, { px: [220, 214], larg: [0.74, 0.88], linhas: [3, 5], linha: 1.04, menor: [68, 68], vao: 78 })
      logoNo(q, B, chega(pr(e, 0, 0.5)))
      const giz = (cor: string) => mistura(cor, fu, 0.06)
      // a frase é escrita letra por letra, e o pó cai de onde o giz passa
      const ls = soltas(c, B.T, cx, B.y1)
      const cada = Math.min(0.05, 1.05 / Math.max(1, ls.length))
      c.fillStyle = giz(tx)
      for (const l of ls) {
        const p = pr(e, 0.12 + l.i * cada, 0.14)
        if (p <= 0) continue
        c.save()
        if (p < 1) {
          c.beginPath()
          c.rect(l.x - 4, l.y - B.T.px, (l.w + 12) * p, B.T.px * 1.4)
          c.clip()
        }
        c.fillText(l.s, l.x, l.y)
        c.restore()
        const s = e - 0.12 - l.i * cada
        if (s > 0 && s < 0.9)
          for (let k = 0; k < 4; k++) {
            c.fillStyle = alfa(tx, 0.55 * (1 - s / 0.9))
            c.fillRect(l.x + l.w * acaso(l.i * 5 + k), l.y - B.T.cap * acaso(l.i + k * 3) + 340 * s * s, 3.5, 3.5)
            c.fillStyle = giz(tx)
          }
      }
      // os riscos embaixo
      const u = vai(pr(e, 1.2, 0.45))
      if (u > 0) {
        c.strokeStyle = giz(m.c1)
        c.lineWidth = 10
        c.lineCap = 'round'
        const w = Math.min(B.T.w * 0.8, L * 0.7)
        const y = B.y1 + B.T.alt + 22
        c.setLineDash([w * 1.06 * u, 9000])
        c.beginPath()
        c.moveTo(cx - w / 2, y + 6)
        c.quadraticCurveTo(cx, y - 16, cx + w / 2, y + 2)
        c.stroke()
        const u2 = vai(pr(e, 1.45, 0.35))
        c.setLineDash([w * 0.7 * u2, 9000])
        if (u2 > 0) {
          c.beginPath()
          c.moveTo(cx - w * 0.3, y + 28)
          c.quadraticCurveTo(cx, y + 12, cx + w * 0.32, y + 24)
          c.stroke()
        }
        c.setLineDash([])
      }
      // os desenhos dos cantos
      const z = v ? 150 : 165
      const cantos: [NomeIcone, number, number, string, number][] = v
        ? [['lampada', 0.17, 0.14, m.c1, -0.12], ['sobe', 0.82, 0.12, m.c2, 0.05], ['play', 0.5, 0.2, terceira(m), 0.04], ['lupa', 0.2, 0.86, m.c2, 0.1], ['coracao', 0.8, 0.85, m.c1, 0.14], ['mais', 0.5, 0.8, terceira(m), 0.1]]
        : [['lampada', 0.09, 0.2, m.c1, -0.14], ['sobe', 0.91, 0.18, m.c2, 0.06], ['play', 0.075, 0.6, terceira(m), 0.05], ['lupa', 0.14, 0.86, m.c2, 0.12], ['coracao', 0.93, 0.56, m.c1, 0.16], ['documento', 0.87, 0.85, terceira(m), -0.08]]
      cantos.forEach(([nome, x, y, cor, giro], i) => rabisco(q, nome, L * x, A * y, z, giz(cor), vai(pr(e, 0.5 + i * 0.16, 0.6)), giro + 0.02 * Math.sin(t * 1.4 + i), 1.35))
      if (B.S) {
        const k = pr(e, 1.45, 0.6)
        c.save()
        c.beginPath()
        const w = B.S.w + 40
        c.rect(B.S.dir ? cx + w / 2 - w * k : cx - w / 2, B.y2 - 20, w * k, B.S.alt + 50)
        c.clip()
        escreve(c, B.S, cx, B.y2, giz(seLe(m.c2, fu)))
        c.restore()
      }
      // o giz falha: a textura da lousa aparece por dentro dele
      if (!q.foto) {
        trama(c, 'toner', 0, 0, L, A, fu, 0.95)
        c.save()
        c.translate(137, 91)
        c.scale(0.7, 0.7)
        trama(c, 'toner', -200, -140, L * 1.6, A * 1.6, fu, 0.8)
        c.restore()
      }
      bordas(q, 0.4)
    },
  },
  {
    id: 'grafite',
    n: 'Grafite',
    lado: 'abre',
    fam: 'papel',
    dica: 'O spray pinta o muro e a tinta escorre',
    fontes: [SEDGWICK, MARKER],
    cores: ['#ff3f86', '#35e6ff'],
    fundo: '#43444c',
    desenha(q) {
      const { c, L, A, e, v, m, cx, tx, fu } = q
      if (q.foto) deFoto(q, 0.55)
      else {
        cheio(q, fu)
        // os tijolos do muro
        const [w, h] = [174, 78]
        c.fillStyle = alfa(NOITE, 0.2)
        for (let y = 0, i = 0; y < A; y += h, i++) {
          c.fillRect(0, y, L, 5)
          for (let x = i % 2 ? 0 : -w / 2; x < L; x += w) c.fillRect(x, y, 5, h)
        }
        for (let i = 0; i < 40; i++) {
          c.fillStyle = alfa(i % 2 ? '#ffffff' : NOITE, 0.05)
          const lin = Math.floor(acaso(i) * (A / h))
          c.fillRect(Math.floor(acaso(i + 50) * (L / w)) * w + (lin % 2 ? 5 : 5 - w / 2), lin * h + 5, w - 5, h - 5)
        }
        texturizar(c, 'grao', 0, 0, L, A, 1)
        bordas(q, 0.7)
      }
      const B = bloco(q, SEDGWICK, MARKER, { px: [300, 260], larg: [0.8, 0.86], linhas: [2, 4], linha: 0.92, menor: [52, 50], vao: v ? 110 : 84, folga: 40 })
      const yc = B.y1 + B.T.alt / 2
      const vaiAte = vai(pr(e, 0, 0.7))
      // a nuvem de spray por trás
      const N = 15
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1)
        const k = cl((vaiAte - u * 0.8) * 5)
        if (k <= 0) continue
        const x = cx + (u - 0.5) * B.T.w * 1.08
        const y = yc + B.T.alt * 0.34 * Math.sin(u * 9 + 1)
        const cor = [m.c1, terceira(m), m.c2][i % 3]
        bolha(c, x, y, B.T.alt * 0.42 + 150, cor, 0.6 * k)
        c.fillStyle = alfa(cor, 0.75 * k)
        for (let j = 0; j < 16; j++) {
          const a = acaso(i * 31 + j) * 6.3
          const r = (B.T.alt * 0.4 + 120) * (0.6 + 0.7 * acaso(i * 17 + j))
          c.beginPath()
          c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 1.5 + 5 * acaso(i + j * 3) ** 3, 0, Math.PI * 2)
          c.fill()
        }
      }
      logoNo(q, B, chega(pr(e, 0.2, 0.5)))
      // o título em três passadas: o contorno de cor, o que separa a letra dele e o miolo
      const fino = Math.max(0.34, Math.min(1, B.T.px / 200))
      const cores: [string | CanvasGradient, number, number][] = [
        [m.c2, 54 * fino, 0.4],
        [contorno(tx, '#121118'), 34 * fino, 0.55],
        [degrade(c, 0, B.y1, 0, B.y1 + B.T.alt, tx, mistura(tx, m.c2, 0.45)), 0, 0.72],
      ]
      c.lineJoin = c.lineCap = 'round'
      const n = B.T.linhas.length
      cores.forEach(([cor, lw, ini]) =>
        porLinha(B.T, B.y1, (l, i, y) => {
          const p = vai(pr(e, ini + (i * 0.22) / n, 0.5))
          if (p <= 0) return
          const w = l.w + 120
          c.save()
          c.beginPath()
          c.rect(l.dir ? cx + w / 2 - w * p : cx - w / 2, y - l.px * 0.5, w * p, l.lh + l.px)
          c.clip()
          if (lw) escreve(c, l, cx, y, cor, { traco: lw })
          else escreve(c, l, cx, y, cor)
          c.restore()
        }),
      )
      // a tinta escorre das letras
      const ls = soltas(c, B.T, cx, B.y1).filter((l) => l.n === n - 1 && /\p{L}/u.test(l.s))
      for (let i = 0; i < Math.min(7, ls.length); i++) {
        const l = ls[Math.floor(((i + 0.5) / Math.min(7, ls.length)) * ls.length)]
        const g = chega(pr(e, 1 + 0.35 * acaso(i), 1.5)) * (60 + 150 * acaso(i + 8))
        if (g < 2) continue
        const x = l.x + l.w * (0.3 + 0.4 * acaso(i + 4))
        c.strokeStyle = m.c2
        c.lineWidth = 11 + 6 * acaso(i)
        c.beginPath()
        c.moveTo(x, l.y + 8)
        c.lineTo(x, l.y + 8 + g)
        c.stroke()
        c.fillStyle = m.c2
        c.beginPath()
        c.arc(x, l.y + 10 + g, 9 + 5 * acaso(i), 0, Math.PI * 2)
        c.fill()
      }
      if (B.S) {
        const k = vai(pr(e, 1.25, 0.45))
        if (k <= 0) return
        const w = B.S.w + 90
        const h = B.S.alt + 34
        c.save()
        c.translate(cx - w / 2, B.y2 - 17)
        pincelSeco(c, w, h, 5, m.c1, k)
        c.restore()
        c.globalAlpha = chega(pr(e, 1.5, 0.35))
        escreve(c, B.S, cx, B.y2, sobre(m.c1))
        c.globalAlpha = 1
      }
    },
  },
  {
    id: 'zine',
    n: 'Zine',
    lado: 'abre',
    fam: 'papel',
    alta: true,
    dica: 'Impressão de duas tintas, fora do registro, com retícula',
    fontes: [BLACK, SPACEMONO],
    cores: ['#ff4b6b', '#2450ff'],
    fundo: '#f4efe2',
    tinta: (m) => seLe(m.c2, m.cf),
    desenha(q) {
      const { c, L, A, t, e, v, m, cx, tx, fu, claro, foto } = q
      const ee = emPassos(e, 10)
      const tt = emPassos(t, 8)
      cheio(q, fu)
      texturizar(c, 'papel', 0, 0, L, A, claro ? 1 : 0.4)
      c.save()
      // tinta sobre tinta dá uma terceira cor
      c.globalCompositeOperation = claro ? 'multiply' : 'screen'
      const p1 = freia(pr(ee, 0, 0.5))
      if (foto) {
        // a foto numa tinta só
        c.save()
        c.globalAlpha = 0.9 * p1
        cobre(c, foto, 0, 0, L, A, 1.04)
        c.globalCompositeOperation = 'saturation'
        cheio(q, '#808080')
        c.globalCompositeOperation = claro ? 'lighten' : 'darken'
        cheio(q, claro ? m.c1 : mistura(m.c1, NOITE, 0.5))
        c.globalCompositeOperation = 'source-over'
        c.globalAlpha = 0.42
        cheio(q, fu)
        c.restore()
      } else {
        const R = Math.min(L, A) * (v ? 0.62 : 0.6)
        const [x, y] = v ? [L * 0.6, A * 0.3] : [L * 0.7, A * 0.42]
        meioTom(c, x, y, R * (0.6 + 0.4 * p1), 27, 0.35 + tt * 0.02, m.c1, p1 * 1.12)
        // as faixas da outra tinta
        const p2 = freia(pr(ee, 0.18, 0.5))
        c.fillStyle = m.c2
        const [w, h] = v ? [L * 0.9, 24] : [L * 0.4, 24]
        for (let i = 0; i < 9; i++) c.fillRect(v ? -10 : -10, (v ? A * 0.72 : A * 0.66) + i * 44, w * p2 * (1 - i * 0.07), h * (1 - i * 0.075))
        c.beginPath()
        c.arc(v ? L * 0.2 : L * 0.17, v ? A * 0.16 : A * 0.25, (v ? 150 : 165) * p2, 0, Math.PI * 2)
        c.fill()
      }
      c.restore()
      const B = bloco(q, BLACK, SPACEMONO, { px: [216, 236], larg: [0.88, 0.88], linhas: [2, 5], linha: 0.94, menor: [44, 46], vao: 56, folga: 30 })
      logoNo(q.foto ? { ...q, atras: mistura(m.c1, '#ffffff', 0.6) } : q, B, freia(pr(ee, 0.2, 0.4)))
      // um respiro do papel atrás da letra, a primeira tinta fora do lugar e a segunda por cima
      const a1 = freia(pr(ee, 0.32, 0.35))
      const a2 = freia(pr(ee, 0.62, 0.35))
      const foge = 13 + 3 * treme(Math.floor(t * 4))
      c.lineJoin = 'round'
      if (a1 > 0) {
        c.save()
        c.globalAlpha = a1
        escreve(c, B.T, cx, B.y1, fu, { traco: 34 })
        escreve(c, B.T, cx, B.y1, fu)
        c.restore()
        c.save()
        c.globalCompositeOperation = claro ? 'multiply' : 'screen'
        c.globalAlpha = a1
        escreve(c, B.T, cx + foge, B.y1 - foge * 0.8 + 60 * (1 - a1), m.c1)
        c.globalAlpha = a2
        escreve(c, B.T, cx, B.y1 + 60 * (1 - a2), tx)
        c.restore()
      }
      if (B.S && ee > 1) {
        const w = B.S.w + 54
        c.fillStyle = tx
        c.fillRect(cx - w / 2, B.y2 - 15, w * freia(pr(ee, 1, 0.3)), B.S.alt + 30)
        if (ee > 1.2) escreve(c, B.S, cx, B.y2, sobre(tx))
      }
      // as marcas de registro da impressão
      c.strokeStyle = claro ? '#17141d' : '#ffffff'
      c.lineWidth = 2.5
      const mg = 52
      for (const [x, y] of [[mg, mg], [L - mg, mg], [mg, A - mg], [L - mg, A - mg]]) {
        c.beginPath()
        c.arc(x, y, 14, 0, Math.PI * 2)
        c.moveTo(x - 25, y)
        c.lineTo(x + 25, y)
        c.moveTo(x, y - 25)
        c.lineTo(x, y + 25)
        c.stroke()
      }
      ;[m.c1, m.c2, terceira(m)].forEach((k, i) => {
        c.fillStyle = k
        c.fillRect(cx - 75 + i * 52, mg - 12, 44, 24)
      })
      // a tinta falha um pouco
      c.save()
      c.scale(1.15, 1.15)
      trama(c, 'toner', 0, 0, L, A, fu, 0.9)
      c.restore()
    },
  },
]
