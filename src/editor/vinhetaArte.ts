// A abertura (e o encerramento) feita a partir da arte da pessoa: os oito movimentos dos elementos gráficos dela. A ficha está em
// core/arteAbertura.ts, os cenários e as peças em vinhetaArtePecas.ts, e o som (vinhetaArteSom.ts) sai dos mesmos tempos.
import { comLogo, temposDaArte, type ArranjoArte, type ArteAbertura } from '../core/arteAbertura'
import { letrasLigadas, semEspaco } from '../core/escritas'
import type { FormaKit } from '../core/formasKit'
import { mistura, sobreCor, type CoresKit, type FichaKit } from '../core/kits'
import { fonteMo, pesoPerto, versaoFontes } from './fontesMo'
import { caixa, chega, cl, disco, freia, mola, pr, semente, vai, type C } from './motionBase'
import { estouro, fitaCorrendo } from './motionCenasArte'
import { compor, noTom, type Ctx, type Tom } from './motionEscrita'
import { escalaDe } from './motionEstilo'
import type { Caixa } from './motionLugar'
import { titulo } from './motionPecas'
import { tecer } from './motionPlacas'
import {
  bloco, caixaNo, CENARIOS, colocar, corteEm, ctxDaArte, deTamanho, elemento, emVolta, entrando, lerCores, LEVA, metade, noMeio, onda, poe, respingo, solta, telaNo, texturaTela, tomGrande, tomNo, tremor,
  type DoisJeitos, type Mesa, type OpBloco, type Pinta, type Posto,
} from './vinhetaArtePecas'
import { deFoto, type Letra, type Modelo, type Quadro } from './vinhetaBase'
import { montarLogo } from './vinhetaLogo'

/** Quando a arte não tem elementos: três formas simples, nas cores dela. */
const SIMPLES: FormaKit[] = [
  { d: 'M98 50C98 76.5 76.5 98 50 98C23.5 98 2 76.5 2 50C2 23.5 23.5 2 50 2C76.5 2 98 23.5 98 50Z', tipo: 'cheia', cor: 'destaque' },
  { d: 'M50 0Q55 45 100 50Q55 55 50 100Q45 55 0 50Q45 45 50 0Z', tipo: 'cheia', cor: 'destaque2' },
  { d: 'M2 50C12 14 24 14 34 50C44 86 56 86 66 50C76 14 88 14 98 50', tipo: 'linha', cor: 'extra' },
]

// ---------- o lugar dos elementos ----------
/** Em volta do título, vazando pelas bordas. */
const CERCO: DoisJeitos = {
  deitado: [[0.055, 0.15, 0.52, -0.25], [0.945, 0.86, 0.56, 0.2], [0.93, 0.1, 0.4, 0.3], [0.075, 0.9, 0.42, 0.15], [0.34, 0.0, 0.25, 0.12], [0.67, 1.0, 0.26, -0.2], [0.995, 0.47, 0.2, 0], [0.003, 0.52, 0.2, 0.25]],
  pe: [[0.1, 0.1, 0.62, -0.22], [0.9, 0.9, 0.66, 0.2], [0.9, 0.08, 0.44, 0.28], [0.1, 0.92, 0.46, -0.12], [0.52, 0.215, 0.26, 0.12], [0.5, 0.795, 0.26, -0.18], [1.0, 0.3, 0.24, 0.1], [0.0, 0.7, 0.24, 0.25]],
}
/** Depois do estouro: mais espalhados, de tamanhos bem diferentes. */
const ESPALHADOS: DoisJeitos = {
  deitado: [[0.08, 0.2, 0.44, -0.4], [0.92, 0.8, 0.46, 0.3], [0.9, 0.17, 0.32, 0.5], [0.1, 0.83, 0.34, 0.2], [0.27, 0.05, 0.2, 0.3], [0.73, 0.96, 0.2, -0.4], [0.6, 0.03, 0.15, 0.1], [0.4, 0.98, 0.16, 0.5], [0.985, 0.48, 0.18, 0.2], [0.015, 0.52, 0.17, -0.2]],
  pe: [[0.14, 0.1, 0.5, -0.4], [0.86, 0.9, 0.54, 0.3], [0.86, 0.13, 0.36, 0.5], [0.15, 0.89, 0.38, 0.2], [0.5, 0.05, 0.24, 0.3], [0.5, 0.95, 0.24, -0.4], [0.3, 0.235, 0.2, 0.1], [0.72, 0.77, 0.2, 0.5], [0.97, 0.29, 0.22, 0.2], [0.03, 0.72, 0.22, -0.2]],
}
/** Poucos e grandes: cada um é uma batida. */
const BATIDOS: DoisJeitos = {
  deitado: [[0.12, 0.22, 0.5, -0.26], [0.88, 0.79, 0.52, 0.2], [0.87, 0.17, 0.38, 0.26], [0.13, 0.83, 0.4, 0.14], [0.5, 0.05, 0.26, -0.12]],
  pe: [[0.22, 0.13, 0.6, -0.2], [0.78, 0.87, 0.62, 0.18], [0.84, 0.15, 0.42, 0.26], [0.17, 0.85, 0.44, 0.12], [0.5, 0.03, 0.26, -0.1]],
}
/** Pequenos, em volta do título, sobre a cor cheia. */
const POUCOS: DoisJeitos = {
  deitado: [[0.1, 0.24, 0.27, -0.3], [0.9, 0.76, 0.3, 0.24], [0.88, 0.2, 0.2, 0.3], [0.12, 0.8, 0.21, 0.1]],
  pe: [[0.18, 0.2, 0.34, -0.3], [0.82, 0.8, 0.36, 0.24], [0.82, 0.17, 0.24, 0.3], [0.18, 0.83, 0.25, 0.1]],
}
/** A composição do lado colorido. */
const AO_LADO: DoisJeitos = {
  deitado: [[0.76, 0.5, 0.64, -0.1], [0.945, 0.13, 0.36, 0.3], [0.61, 0.87, 0.32, 0.22], [0.6, 0.12, 0.24, -0.2], [0.95, 0.87, 0.32, -0.25]],
  pe: [[0.5, 0.25, 0.74, -0.08], [0.09, 0.07, 0.4, 0.3], [0.92, 0.07, 0.36, -0.2], [0.09, 0.42, 0.36, 0.2], [0.91, 0.4, 0.38, -0.3]],
}
/** Uns bem pequenos, nos vãos entre os grandes e as letras. */
const MIUDOS: Record<'deitado' | 'pe', readonly (readonly [number, number, number])[]> = {
  deitado: [[0.205, 0.34, 0.07], [0.795, 0.64, 0.075], [0.245, 0.735, 0.055], [0.765, 0.27, 0.055], [0.5, 0.075, 0.06], [0.485, 0.925, 0.065], [0.155, 0.6, 0.045], [0.86, 0.43, 0.045]],
  pe: [[0.3, 0.245, 0.085], [0.72, 0.755, 0.09], [0.78, 0.235, 0.065], [0.24, 0.765, 0.065], [0.55, 0.115, 0.07], [0.46, 0.885, 0.075], [0.07, 0.31, 0.055], [0.93, 0.69, 0.055]],
}
function miudos(m: Mesa, b: Caixa, grandes: Posto[]): Posto[] {
  return MIUDOS[m.v ? 'pe' : 'deitado'].flatMap(([fx, fy, tam], i) => {
    const [x, y, px] = [m.W * fx, m.H * fy, m.M * tam]
    const perto = Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1)) < px * 0.7 || grandes.some((q) => Math.hypot(q.x - x, q.y - y) < (q.E.px + px) * 0.52)
    return perto ? [] : [{ x, y, g: i * 0.9, E: elemento(m.X, m.formas[(i * 2 + 1) % m.formas.length], px, m.chao(x, y, px), i) }]
  })
}
/** O bloco do meio da tela. */
const meio = ({ W, H, v, X }: Mesa, k = 1): OpBloco => {
  const px = (v ? 140 : 182) * k * (X.k.placa === 'nada' ? 0.78 : 1)
  return v ? { larg: W * 0.82, px, linhas: 4, alto: H * 0.38 } : { larg: W * 0.58, px, linhas: 3, alto: H * 0.62 }
}
// ---------- os movimentos ----------
const ARRANJOS: Record<ArranjoArte, (m: Mesa) => Pinta> = {
  moldura(m) {
    const P = noMeio(m, meio(m))
    const b = caixaNo(P, m.W / 2, m.H / 2, 26)
    const grandes = colocar(m, CERCO, b)
    const es = emVolta(m, grandes, m.T.els, 'fora')
    const ms = emVolta(m, miudos(m, b, grandes), Array.from({ length: 8 }, (_, i) => m.T.tit + (0.1 + i * 0.06) * m.T.k), 'lugar')
    const txt = poe(m, P)
    return (c, t) => {
      ms(c, t)
      es(c, t)
      txt(c, t)
    }
  },
  explode(m) {
    const { X, T, W, H, M, formas } = m
    const vira = T.vira!
    const P = noMeio(m, meio(m))
    // o monte do meio: cada um aparece por cima do de baixo
    let atras = m.chao(W / 2, H / 2, M * 0.2)
    const monte = T.els.map((d, i) => {
      const E = elemento(X, formas[i % formas.length], M * (m.v ? 0.72 : 0.56) * (1 - i * 0.13), atras, i)
      atras = E.cor
      return { d, E, g: (i % 2 ? 1 : -1) * (0.12 + i * 0.1) }
    })
    const b = caixaNo(P, W / 2, H / 2, 22)
    const grandes = colocar(m, ESPALHADOS, b)
    const es = emVolta(m, [...grandes, ...miudos(m, b, grandes)], Array.from({ length: 18 }, (_, i) => vira + i * 0.01), 'meio')
    const txt = poe(m, P)
    const cs = X.k.cores
    const cores = [cs.destaque, cs.destaque2, cs.extra, cs.tinta]
    return (c, t) => {
      if (t < vira + 0.05) {
        // (ele se encolhe antes de estourar)
        const z = 1 - 0.2 * vai(pr(t, vira - 0.24 * T.k, 0.24 * T.k)) + 0.5 * pr(t, vira, 0.05)
        deTamanho(m, c, z, () => {
          for (const { d, E, g } of monte) {
            const u = pr(t, d, 0.44 * T.k)
            if (u <= 0) continue
            c.save()
            c.translate(W / 2, H / 2)
            c.rotate(g + (1 - chega(u)) * 1.4 + Math.sin(t * 5 + d * 40) * 0.03)
            E.des(c, mola(u, 2.6))
            c.restore()
          }
        })
      }
      if (t < vira) return
      onda(c, W / 2, H / 2, Math.hypot(W, H) * 0.56, t - vira, 0.6 * T.k, X.c.realce, M * 0.09)
      es(c, t)
      estouro(c, W / 2, H / 2, (t - vira) / Math.sqrt(T.k), cores, 46, X.n, 1.25)
      deTamanho(m, c, 0.5 + 0.5 * mola(pr(t, vira, 0.55 * T.k), 1.5), () => txt(c, t))
    }
  },
  gigante(m) {
    const { X, T, W, H, M, formas } = m
    const vira = T.vira!
    const cs = X.k.cores
    // (uma cor que aparece dos dois lados do meio)
    const lados = [0.36, 0.5, 0.64].map((x) => m.chao(W * x, H * (m.v ? x : 0.5), M * 0.05))
    const tom = [formas[0].cor, ...(['destaque', 'destaque2', 'extra', 'tinta'] as const)].find((k) => lados.every((z) => tomNo(cs, k, z) === k)) ?? 'tinta'
    const cor = telaNo(X, tom)
    const E = elemento(X, formas[0], M * (m.v ? 0.78 : 0.62), cor, 0, cs[tom])
    // do outro lado do mergulho, tudo é sobre a cor dele
    const Y: Mesa = { ...m, X: noTom(X, tom), chao: () => cor }
    const P = bloco(Y, meio(m, 1.06))
    const txt = poe(m, P)
    const de = formas.length > 1 ? 1 : 0
    const es = emVolta(Y, colocar(Y, POUCOS, caixaNo(P, W / 2, H / 2, 22), de), [0, 1, 2, 3].map((i) => T.tit + (0.16 + i * 0.09) * T.k), 'lugar')
    // o mesmo elemento, enorme, quase da cor do fundo
    const sombraDele = elemento({ ...X, p: 'solida', k: { ...X.k, placa: 'solida', grafico: 'macio', acabamento: 'liso', traco: 0, textura: 'nenhuma' } }, formas[0], M * 1.25, cor, 0, mistura(cor, sobreCor(cor), 0.09))
    const R = Math.hypot(W, H) / 2 + 20
    return (c, t) => {
      const u = pr(t, vira, 0.5 * T.k)
      if (u < 1) {
        const v = pr(t, T.els[0], 0.6 * T.k)
        const pulso = 1 + 0.05 * Math.sin(t * 7) * cl((t - 0.5 * T.k) * 4) - 0.16 * vai(pr(t, vira - 0.2 * T.k, 0.2 * T.k))
        c.save()
        c.translate(W / 2, H / 2)
        c.rotate(-0.1 + (1 - freia(v)) * -2.2 + t * 0.12 + u * 0.9)
        E.des(c, Math.max(0, mola(v, 2.4) * pulso) + 24 * u ** 3)
        c.restore()
        // (o que o desenho dele não cobre se fecha a partir do meio)
        if (u > 0.3) disco(c, W / 2, H / 2, R * vai((u - 0.3) / 0.7), cor)
        return
      }
      caixa(c, 0, 0, W, H, 0, cor)
      const s = chega(pr(t, vira + 0.4 * T.k, 0.9))
      for (const [x, y, g] of [[0.02, 1.02, 1], [0.99, -0.03, -1]]) {
        c.save()
        c.translate(W * x, H * y)
        c.rotate(g * (0.4 + t * 0.09))
        sombraDele.des(c, 0.5 + 0.5 * s)
        c.restore()
      }
      es(c, t)
      txt(c, t)
    }
  },
  desfile(m) {
    const { X, T, W, H, formas } = m
    const cs = X.k.cores
    const n = m.v ? 7 : 4
    const h = H / n
    // (duas fileiras vizinhas nunca têm a mesma cor)
    const tons: Tom[] = []
    const roda: Tom[] = ['destaque', 'fundo', 'destaque2', 'extra']
    for (let i = 0; i < n; i++) {
      const antes = tons[i - 1]
      tons.push(antes ? tomNo(cs, roda[i % 4] === antes ? roda[(i + 1) % 4] : roda[i % 4], telaNo(X, antes)) : tomGrande(X))
    }
    const passo = h * 1.24
    const linhas = tons.map((tom, i) => {
      const cor = telaNo(X, tom)
      return { cor, es: formas.map((f, j) => elemento(X, f, h * 0.7, cor, j)), lado: i % 2 ? -1 : 1, d: T.els[i % 4] + Math.floor(i / 4) * 0.07 * T.k }
    })
    const P = bloco(m, { ...meio(m, 0.86), placa: 'fundo' })
    const txt = poe(m, P)
    return (c, t) => {
      linhas.forEach(({ cor, es, lado, d }, i) => {
        const u = pr(t, d, 0.62 * T.k)
        if (u <= 0) return
        const y = i * h
        const fora = (1 - freia(u)) * W * -lado
        caixa(c, fora - (lado > 0 ? 40 : 0), y - 0.5, W + 40, h + 1, 0, cor)
        const anda = lado * (t * h * 0.42 + W * 0.5 * freia(u))
        for (let j = Math.floor((-passo - anda) / passo); j * passo + anda < W + passo; j++) {
          const k = ((j % es.length) + es.length) % es.length
          c.save()
          c.translate(j * passo + anda, y + h / 2)
          c.rotate(Math.sin(t * 2.1 + j * 1.3) * 0.13)
          es[k].des(c)
          c.restore()
        }
      })
      txt(c, t)
    }
  },
  lado(m) {
    const { X, T, W, H, M } = m
    const tom = tomGrande(X)
    const cor = telaNo(X, tom)
    const lado = (c: C, u: number, a: number) => {
      const d = (1 - u) * (m.v ? H : W) * 0.62
      c.beginPath()
      if (m.v) {
        c.moveTo(-10, -H - d)
        c.lineTo(W + 10, -H - d)
        c.lineTo(W + 10, H * (0.455 + a) - d)
        c.lineTo(-10, H * (0.53 + a) - d)
      } else {
        c.moveTo(W * (0.555 - a) + d, -10)
        c.lineTo(W * 2, -10)
        c.lineTo(W * 2, H + 10)
        c.lineTo(W * (0.475 - a) + d, H + 10)
      }
      c.closePath()
    }
    const outro = telaNo(X, tomGrande(X, cor, tom))
    const Y: Mesa = { ...m, chao: () => cor }
    const es = emVolta(Y, colocar(Y, AO_LADO, null), T.els, 'lugar')
    const larg = W * (m.v ? 0.84 : 0.4)
    const o: OpBloco = { larg, px: m.v ? 138 : 158, linhas: 4, alto: H * (m.v ? 0.34 : 0.76), al: m.v ? 'centro' : 'esq' }
    const P = bloco(m, o)
    const txt = m.v ? poe(m, P, W / 2, H * 0.765) : poe(m, P, W * 0.06 + P.w / 2)
    return (c, t) => {
      // uma lâmina fina da segunda cor vem na frente
      lado(c, vai(pr(t, 0, 0.6 * T.k)), 0.022)
      c.fillStyle = outro
      c.fill()
      const u = vai(pr(t, 0.09 * T.k, 0.62 * T.k))
      lado(c, u, 0)
      c.fillStyle = cor
      c.fill()
      c.save()
      c.clip()
      c.translate(m.v ? 0 : (1 - u) * M * 0.3, m.v ? (1 - u) * -M * 0.3 : 0)
      es(c, t)
      c.restore()
      txt(c, t)
    }
  },
  faixas(m) {
    const { X, T, W, H, M, v } = m
    const vira = T.vira!
    const cs = X.k.cores
    const [a, b] = [tomGrande(X), tomGrande(X, cs.fundo, tomGrande(X))]
    const s = (m.tit || m.sub).replace(/\*/g, '')
    const h = M * (v ? 0.135 : 0.13)
    const vel = M * 0.17
    const de = (x: { y: number; giro: number; lado: 1 | -1; fundo: string }) => fitaCorrendo(X, s, { x: W / 2, h, vel: vel * x.lado, ...x })
    const cruzadas = [
      { d: T.els[0], y: v ? 0.36 : 0.27, foge: v ? -0.15 : -0.12, f: de({ y: 0, giro: v ? -0.2 : -0.11, lado: 1, fundo: cs[a] }) },
      { d: T.els[1], y: v ? 0.64 : 0.73, foge: v ? 0.15 : 0.12, f: de({ y: 0, giro: v ? 0.17 : 0.09, lado: -1, fundo: cs[b] }) },
    ]
    // a do meio se abre, e o título entra nela
    const tom: Tom = 'tinta'
    const giro = -0.035
    const Y: Mesa = { ...m, X: noTom(X, tom), chao: () => telaNo(X, tom) }
    const corre = de({ y: 0, giro: 0, lado: 1, fundo: telaNo(X, tom) })
    const P = bloco(Y, { ...meio(m, 0.84), larg: W * (v ? 0.84 : 0.7), alto: H * (v ? 0.3 : 0.44) })
    const alta = P.h + M * 0.13
    const txt = poe(m, P, 0, 0)
    const soltos = v ? CANTOS.pe : CANTOS.deitado
    const es = emVolta(m, colocar(m, { deitado: soltos, pe: soltos }, null), soltos.map((_, i) => vira + (0.12 + i * 0.08) * T.k), 'lugar')
    return (c, t) => {
      const u = vai(pr(t, vira, 0.5 * T.k))
      es(c, t)
      for (const q of cruzadas) {
        c.save()
        c.translate(0, H * (q.y + q.foge * u))
        q.f(c, t, vai(pr(t, q.d, 0.55 * T.k)))
        c.restore()
      }
      c.save()
      c.translate(W / 2, H / 2)
      c.rotate(giro)
      if (u < 1) {
        c.save()
        c.translate(-W / 2, 0)
        corre(c, t, vai(pr(t, T.els[2], 0.55 * T.k)))
        c.restore()
      }
      if (u > 0) {
        const L = Math.hypot(W, H)
        const z = h + (alta - h) * u
        caixa(c, -L / 2, -z / 2, L, z, 0, telaNo(X, tom))
        c.beginPath()
        c.rect(-L / 2, -z / 2, L, z)
        c.clip()
        txt(c, t)
      }
      c.restore()
    }
  },
  cartaz(m) {
    const { X, T, W, H, M, v } = m
    const Y: Ctx = { ...X, solto: false }
    const vao = M * 0.028
    // o logo e o subtítulo vão embaixo; o título enche o que sobra
    const S = m.sub || m.logo ? bloco({ ...m, tit: '' }, { larg: W * 0.8, px: M * 0.11, linhas: 1, alto: M * 0.3, logo: M * 0.13 }) : null
    const cabe = Math.min(H * (v ? 0.62 : 0.78), H * 0.88 - (S?.h ? S.h + vao * 1.8 : 0))
    const ls = emLinhas(m, W * (v ? 0.88 : 0.9), cabe, vao)
    if (!ls) return ARRANJOS.moldura(m)
    const alto = ls.reduce((s, l) => s + l.cap, 0) + vao * (ls.length - 1)
    const y0 = (H - alto - (S?.h ? S.h + vao * 1.8 : 0)) / 2
    let y = y0
    const pecas = ls.map((l, i) => {
      const cor = ls.length > 1 && i === ls.length - 1 ? Y.c.realce : Y.c.tinta
      const p = titulo(Y, l.s, { d: i * 0.12, px: l.px, larg: 1e5, linhas: 1, alinha: 'centro', cor })!
      const topo = y
      y += l.cap + vao
      return { p, x: (W - p.w) / 2, y: topo - (p.h - l.cap) / 2 }
    })
    const larg = Math.max(...pecas.map(({ p }) => p.w))
    const fim = Math.max(...pecas.map(({ p }) => p.fim))
    const txt = entrando(m, { ...pecas[0].p, fim, des: (c, _x, _y, t) => pecas.forEach((q) => q.p.des(c, q.x, q.y, t)) })
    const sub = S?.h ? entrando(m, S) : null
    // por cima das pontas das letras, sem esconder nenhuma
    const [x0, x1] = [(W - larg) / 2, (W + larg) / 2]
    const y1 = y0 + alto
    const pontas: [number, number, number, number][] = [
      [x1 + M * 0.005, y0 - M * 0.02, 0.27, 0.3], [x0 - M * 0.005, y1 + M * 0.03, 0.29, -0.25], [x1 - larg * 0.04, y1 + M * 0.05, 0.2, 0.2],
      [x0 + larg * 0.05, y0 - M * 0.035, 0.18, -0.3], [W * 0.6, y0 - M * 0.075, 0.13, 0.15], [x0 - M * 0.05, y0 + alto * 0.45, 0.15, -0.1],
    ]
    const bs = S?.h ? caixaNo(S, W / 2, y1 + vao * 1.8 + S.h / 2, 14) : null
    const es = emVolta(m, pontas.slice(0, T.els.length).map(([fx, fy, tam, g], i) => {
      const [x, yy, px] = solta(m, fx, fy, M * tam, bs)
      return { x, y: yy, g, E: elemento(X, m.formas[i % m.formas.length], px, m.chao(x, yy, px * 0.3), i) }
    }), T.els, 'lugar')
    return (c, t) => {
      txt(c, 0, 0, t)
      if (S?.h) sub?.(c, (W - S.w) / 2, y1 + vao * 1.8, t)
      es(c, t)
    }
  },
  carimbo(m) {
    const { X, T, W, H, M } = m
    const P = noMeio(m, meio(m))
    const ps = colocar(m, BATIDOS, caixaNo(P, W / 2, H / 2, 20)).slice(0, T.els.length)
    const es = emVolta(m, ps, T.els, 'bate')
    const L = LEVA.bate * T.k
    const batidas = [...T.els, T.tit].map((d) => d + L)
    return (c, t) => {
      const [dx, dy] = tremor(t, batidas, M * 0.011)
      c.save()
      c.translate(dx, dy)
      es(c, t)
      ps.forEach(({ x, y, E }, i) => respingo(c, x, y, E.px * 0.56, t - batidas[i], T.k, X.c.tinta, i * 0.37))
      const u = pr(t, T.tit, L)
      if (u > 0) {
        c.globalAlpha *= cl(u * 4)
        deTamanho(m, c, 1 + 0.8 * (1 - u) ** 1.7, () => P.des(c, (W - P.w) / 2, (H - P.h) / 2, P.fim + 0.6 + t))
      }
      c.restore()
    }
  },
}
/** Nos cantos que as fitas deixam livres. */
const CANTOS: DoisJeitos = {
  deitado: [[0.1, 0.1, 0.24, -0.2], [0.9, 0.92, 0.26, 0.2], [0.55, 0.045, 0.17, 0.2], [0.42, 0.965, 0.18, -0.2]],
  pe: [[0.2, 0.09, 0.4, -0.2], [0.8, 0.91, 0.42, 0.2], [0.8, 0.08, 0.26, 0.24], [0.2, 0.92, 0.28, -0.1]],
}
interface LinhaCartaz {
  s: string
  px: number
  cap: number
}
/** O título em linhas que vão de ponta a ponta: a divisão que mais enche o espaço. null = não dá (sem título, comprido demais, sem espaços). */
function emLinhas({ X, tit, v }: Mesa, larg: number, cabe: number, vao: number): LinhaCartaz[] | null {
  const ps = tit.replace(/\*/g, '').trim().split(/\s+/).filter(Boolean)
  if (!ps.length || ps.length > 10 || (X.idioma && semEspaco(X.idioma))) return null
  const Y: Ctx = { ...X, solto: false }
  const medir = (s: string) => compor(Y, s, { papel: 'titulo', px: 100, larg: 1e6, linhas: 1, d: 0 })
  const feitas = new Map<string, { w: number; cap: number }>()
  const da = (s: string) => {
    let q = feitas.get(s)
    if (!q) {
      const B = medir(s)
      // (minúsculas sobem e descem mais que as maiúsculas, e o árabe e o hindi, mais ainda)
      feitas.set(s, (q = { w: B.w, cap: B.cap * (letrasLigadas(s) ? 1.62 : X.k.caixa ? 1.04 : /[gjpqyç]/.test(s) ? 1.36 : 1.12) }))
    }
    return q
  }
  const maior = ps.length > 1 ? (v ? 330 : 420) : v ? 470 : 600
  let melhor: { nota: number; ls: LinhaCartaz[] } | null = null
  for (let corte = 0; corte < 1 << (ps.length - 1); corte++) {
    const linhas: string[] = [ps[0]]
    for (let i = 1; i < ps.length; i++) {
      if ((corte >> (i - 1)) & 1) linhas.push(ps[i])
      else linhas[linhas.length - 1] += ' ' + ps[i]
    }
    if (linhas.length > (v ? 6 : 4)) continue
    const ls = linhas.map((s) => {
      const q = da(s)
      const px = Math.min(maior, (100 * larg) / q.w)
      return { s, px, cap: (q.cap * px) / 100 }
    })
    const alto = cabe - vao * (ls.length - 1)
    const soma = ls.reduce((s, l) => s + l.cap, 0)
    const z = Math.min(1, alto / soma)
    // (cheio de ponta a ponta e sem uma linha muito maior que a outra)
    const area = ls.reduce((s, l) => s + l.cap * z * Math.min(larg, (da(l.s).w * l.px * z) / 100), 0) / (larg * alto)
    const desigual = Math.max(...ls.map((l) => l.px)) / Math.min(...ls.map((l) => l.px))
    const nota = area - 0.035 * (desigual - 1)
    if (!melhor || nota > melhor.nota) melhor = { nota, ls: ls.map((l) => ({ s: l.s, px: l.px * z, cap: l.cap * z })) }
  }
  return melhor?.ls ?? null
}
/** Os movimentos em que o corte das duas cores passa por trás de tudo: as letras e os elementos trocam de cor nele. */
const DIVIDE = new Set<ArranjoArte>(['moldura', 'explode', 'cartaz', 'carimbo'])

// ---------- a montagem ----------
type Cena = (q: Quadro, t: number) => void
function montar(q: Quadro, a: ArteAbertura): Cena {
  const { m, L: W, A: H, v, D } = q
  if (q.logo && comLogo(m)) return montarLogo(q, a, q.logo)
  const cs = a.kit.cores
  const cores: CoresKit = { destaque: m.c1, destaque2: m.c2, extra: m.c3 ?? cs.extra, fundo: q.foto ? q.atras : q.fu, tinta: q.tx }
  const formas = a.kit.formas?.length ? a.kit.formas : SIMPLES
  const X = ctxDaArte(m, { ...a.kit, cores, formas }, W, H, semente(a.id))
  const T = temposDaArte(a, D)
  // (no lado a lado, as duas cores já são os dois lados)
  const pinta = CENARIOS[a.arranjo === 'lado' && a.cenario === 'duas' ? 'liso' : a.cenario](X, W, H, formas, T.k)
  const tece = texturaTela(X, a.cenario)
  const cenario: Cena = q.foto
    ? (z) => deFoto(z, 0.5)
    : ({ c }, t) => {
        pinta(c, t)
        if (tece) tecer(c, X, 0, 0, W, H, 0.8)
      }
  const mesa: Mesa = { X, T, D, W, H, M: Math.min(W, H), v, formas, tit: m.titulo.trim(), sub: m.sub.trim(), logo: q.logo, chao: lerCores(q, cenario) }
  // o corte das duas cores: cada metade é a mesma cena, com as cores que se leem nela
  const divide = !q.foto && a.cenario === 'duas' && DIVIDE.has(a.arranjo)
  const tom = tomGrande(X)
  const cor = telaNo(X, tom)
  const cena = ARRANJOS[a.arranjo](divide ? { ...mesa, chao: () => cores.fundo } : mesa)
  const outra = divide ? ARRANJOS[a.arranjo]({ ...mesa, X: noTom(X, tom), chao: () => cor }) : null
  return (z, t) => {
    const { c } = z
    // tudo chega perto bem devagar
    const k = 1 + 0.028 * (t / D)
    c.save()
    c.translate(W / 2, H / 2)
    c.scale(k, k)
    c.translate(-W / 2, -H / 2)
    cenario(z, t)
    c.save()
    cena(c, t)
    c.restore()
    if (outra) {
      c.save()
      metade(c, W, H, corteEm(t, T.k))
      c.clip()
      caixa(c, 0, 0, W, H, 0, cor)
      if (tece) tecer(c, X, 0, 0, W, H, 0.8)
      outra(c, t)
      c.restore()
    }
    c.restore()
  }
}
const prontas = new WeakMap<FichaKit, Map<string, Cena>>()
const CABEM = 10
let aparte: Map<string, Cena> | null = null
/** Faz algo com as cenas montadas de novo, sem as que já estão prontas: é quando cada folha delas é pintada. */
export function doZero<T>(f: () => T): T {
  aparte = new Map()
  try {
    return f()
  } finally {
    aparte = null
  }
}
/** O instante t. A cena é montada uma vez para cada combinação de textos, cores e tamanho. */
function desenha(q: Quadro) {
  const { m, D } = q
  const a = m.arte!
  let guardadas = aparte ?? prontas.get(a.kit)
  if (!guardadas) prontas.set(a.kit, (guardadas = new Map()))
  const tela = Math.round(Math.log2(Math.max(0.01, escalaDe(q.c))) * 2)
  const chave = [comLogo(m) ? a.revela : a.arranjo, a.cenario, a.ritmo, m.titulo, m.sub, m.c1, m.c2, m.c3, q.fu, q.tx, m.idioma, q.L, D.toFixed(2), versaoFontes.v, q.logo?.src, q.foto?.src, tela, JSON.stringify(m.trocas ?? 0)].join('|')
  let cena = guardadas.get(chave)
  if (!cena) {
    if (guardadas.size >= CABEM) guardadas.delete(guardadas.keys().next().value!)
    guardadas.set(chave, (cena = montar(q, a)))
  }
  const n = a.kit.quadros
  // (as de papel e as feitas à mão andam em 12 desenhos por segundo)
  cena(q, n ? Math.floor(q.t * n + 1e-6) / n : q.t)
}

const modelos = new WeakMap<ArteAbertura, Modelo>()
/** A arte como mais um modelo de abertura e de encerramento. */
export function modeloDaArte(a: ArteAbertura): Modelo {
  let M = modelos.get(a)
  if (!M) {
    const { kit } = a
    const letra = (p: 'titulo' | 'texto' | 'detalhe'): Letra => ({ id: kit.fontes[p], peso: pesoPerto(fonteMo(kit.fontes[p]), kit.pesos[p]), ...(p === 'titulo' && kit.caixa && { caixa: true }) })
    M = { id: a.id, n: kit.n, lado: 'abre', dica: kit.desc, fontes: [letra('titulo'), letra('texto'), letra('detalhe')], cores: [kit.cores.destaque, kit.cores.destaque2], fundo: kit.cores.fundo, tinta: kit.cores.tinta, bom: 0.8, desenha }
    modelos.set(a, M)
  }
  return M
}
