// As cenas dos momentos de impacto. Cada uma diz onde a imagem de quem fala vai parar, o que há em volta dela e onde ficam os textos. Como
// nos outros tipos, nenhuma tem cor nem letra própria: tudo vem do template, e por isso qualquer template tem todas.
// (O motor está em motionCenas.ts; as molduras e os enfeites, em motionCenasArte.ts.)
import { alfa, brilho, contraste, coresMo, legivel, mistura, sobreCor } from '../core/kits'
import { chaveDito, type Campos, type CenaId } from '../core/motion'
import { fixaNo } from '../core/palavrasFixas'
import { acaso, caixa, chega, cl, cursor, curvaPor, degrade, disco, freia, icone, linhaAte, mancha, mola, penumbra, pontoEm, pr, rasgado, riscar, rr, texturizar, trama, vai, type C } from './motionBase'
import { caixaDaJanela, contornoJanela, type Cena, type Janela, type Rosto } from './motionCenas'
import {
  cantoDe, chuvisco, corQueLe, clarao, estouro, faiscas, fitaCorrendo, fundoDoKit, largaMoldura, moldura, pedePlaca, poeira, raios, reflexo, setaMao, soltas, tubo, velozes, vinheta, voltaMao,
} from './motionCenasArte'
import { compor, moMed, noTom, noVazio, semMarcas, semSombra, sombra, type Ctx } from './motionEscrita'
import { explosao, reticula } from './motionEstilo'
import { numero } from './motionGraficos'
import type { Caixa } from './motionLugar'
import { cartao, corpo, fila, hora, icon, marcador, miudo, peca, pilha, selo, surge, texto, tiras, titulo, type Alinha, type Peca, type Som } from './motionPecas'
import { fita } from './motionPlacas'

type Monta = (X: Ctx, f: Campos, dur: number) => Peca
interface Posta {
  p: Peca
  x: number
  y: number
}
/** O preto por cima da gravação, para o texto claro se ler. */
const NOITE = '#0a0713'

// ---------- arrumar ----------
/** A cena pronta: os textos entram por cima do que ela mesma desenha na frente. */
function cena(X: Ctx, o: Omit<Cena, 'caixa'> & Partial<Pick<Cena, 'caixa'>>, ps: (Posta | null | false)[], sons: Som[] = [], fim = 0.9): Peca {
  const { w, h } = X.Q
  const qs = ps.filter((q): q is Posta => !!q && q.p.w > 0)
  const junto: Caixa = qs.length
    ? { x0: Math.min(...qs.map((q) => q.x)), y0: Math.min(...qs.map((q) => q.y)), x1: Math.max(...qs.map((q) => q.x + q.p.w)), y1: Math.max(...qs.map((q) => q.y + q.p.h)) }
    : { x0: w * 0.3, y0: h * 0.4, x1: w * 0.7, y1: h * 0.6 }
  const frente = o.frente
  return {
    w, h, fim: Math.max(fim, ...qs.map((q) => q.p.fim)), des: () => undefined,
    sons: [[0, 'entra', 0.8], ...sons, ...qs.flatMap((q) => q.p.sons)],
    cena: {
      caixa: junto, ...o,
      atras(c, t, j, R) {
        o.atras?.(c, t, j, R)
        for (const q of qs) q.p.veu?.(c, q.x, q.y, t)
      },
      frente(c, t, j, R) {
        frente?.(c, t, j, R)
        for (const q of qs) q.p.des(c, q.x, q.y, t)
      },
    },
  }
}
/** A peça, menor se não couber. */
function cabe(p: Peca, w: number, h: number): Peca {
  const s = Math.min(1, w / Math.max(1, p.w), h / Math.max(1, p.h))
  if (s >= 1) return p
  const menor = (des: Peca['des']): Peca['des'] => (c, x, y, t) => {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    des(c, 0, 0, t)
    c.restore()
  }
  return { ...p, w: p.w * s, h: p.h * s, cresce: undefined, des: menor(p.des), ...(p.veu && { veu: menor(p.veu) }) }
}
const girada = (p: Peca, g: number): Peca => ({
  ...p,
  des(c, x, y, t) {
    c.save()
    c.translate(x + p.w / 2, y + p.h / 2)
    c.rotate(g)
    p.des(c, -p.w / 2, -p.h / 2, t)
    c.restore()
  },
})
/** Um clarão macio da cor do fundo, atrás do texto (firme até a beira dele), para os enfeites não o atrapalharem. Quem o pinta é a `cena`. */
function comVeu(X: Ctx, p: Peca, a = 0.86): Peca {
  const des = penumbra(p.w, p.h, X.k.cores.fundo, a, 112, 112)
  return {
    ...p,
    veu(c, x, y, t) {
      c.save()
      c.globalAlpha *= pr(t, (p.ini ?? 0.35) - 0.1, 0.4)
      c.translate(x, y)
      des(c)
      c.restore()
    },
  }
}
interface OpFalas {
  selo?: string
  titulo?: string
  texto?: string
  px?: number
  linhas?: number
  pxT?: number
  linhasT?: number
  larg: number
  d?: number
  al?: Alinha
  /** Embaixo de tudo. */
  pe?: (Y: Ctx, d: number) => Peca | null
  veu?: number
}
/** Rótulo, título e texto direto no fundo do template (nos que não deixam ler, numa placa dele). */
function falas(X: Ctx, o: OpFalas): Peca {
  const { e } = X
  const placa = pedePlaca(X)
  const Y: Ctx = { ...X, solto: false }
  const d = o.d ?? 0.4
  const larg = o.larg - (placa ? 96 * e : 0)
  const al = o.al ?? 'esq'
  const s = selo(Y, o.selo, d)
  const T = titulo(Y, o.titulo, { d: d + (s ? 0.14 : 0), px: o.px ?? 74 * e, larg, linhas: o.linhas ?? 3, alinha: al })
  const dt = Math.max(d + 0.2, (T?.fim ?? d) - 0.25)
  const P = corpo(Y, o.texto, { d: dt, px: o.pxT ?? 38 * e, larg: Math.min(larg, 700 * e), linhas: o.linhasT ?? 4, cor: o.titulo ? Y.c.suave : Y.c.tinta, alinha: al })
  const p = pilha([s, 24 * e, T, 26 * e, P, 26 * e, o.pe?.(Y, Math.max(P?.fim ?? 0, T?.fim ?? 0) - 0.15)], al)
  return placa ? cartao(X, p, { d: d - 0.12, porte: 'medio', al, pad: [34 * e, 44 * e] }) : comVeu(X, p, o.veu)
}
const itensDe = (s: string | undefined, max: number) => String(s ?? '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, max)
/** As cores por cima da gravação escurecida: claras, seja qual for o template. */
function noEscuro(X: Ctx): Ctx {
  const o = X.k.cores
  const tinta = brilho(o.tinta) >= 0.5 ? o.tinta : brilho(o.fundo) >= 0.5 ? o.fundo : '#ffffff'
  const viva = [o.destaque, o.destaque2, o.extra].find((k) => contraste(k, NOITE) >= 3) ?? o.destaque
  const cores = { ...o, fundo: NOITE, tinta, destaque: viva }
  return { ...X, tom: undefined, nu: true, solto: true, k: { ...X.k, cores }, c: coresMo(cores) }
}
/** As cores de uma folha impressa: papel claro e tinta escura. */
function noPapel(X: Ctx): Ctx {
  const o = X.k.cores
  const claro = [o.fundo, o.tinta].find((k) => brilho(k) >= 0.6)
  const escuro = [o.tinta, o.fundo].find((k) => brilho(k) <= 0.12)
  const cores = { ...o, fundo: claro ? mistura(claro, '#f3ecdc', 0.8) : '#f3ecdc', tinta: escuro ?? '#17130f' }
  return { ...X, tom: undefined, nu: false, solto: false, p: 'linhas', k: { ...X.k, cores, placa: 'linhas', acabamento: 'liso', textura: 'nenhuma' }, c: coresMo(cores) }
}
/** Os destaques que aparecem no fundo do template. */
const vivas = (X: Ctx): [string, string] => [X.c.realce, X.c.realce2]
const palavrasEm = (X: Ctx, s: string | undefined) => X.dito?.[chaveDito(s ?? '')]
/** Só a janela, com um fundo: o começo comum de quase todas. */
const base = (X: Ctx, janela: Janela): Pick<Cena, 'janela' | 'atras' | 'borda'> => {
  const fundo = fundoDoKit(X)
  return { janela, atras: (c, t) => fundo(c, t), borda: moldura(X) }
}

/** Deitado, a legenda passa daqui para baixo (px): os textos param antes. */
const FAIXA_LEG = 846
/** Descendo um pouco, ela ainda cabe embaixo de um texto que acabe aqui. */
const FIM_TEXTO = 886
/** Embaixo do rosto e, deitado, acima da legenda: a altura do texto (de h px) e quanto ele diminui para caber (min = no máximo).
 *  de = o mais alto que ele fica; ate = a folga embaixo dele. */
function sobRosto({ y, h: rosto }: Rosto, h: number, { v, H, de, ate, min }: { v: boolean; H: number; de: number; ate: number; min: number }): [number, number] {
  const a = Math.max(de, y + rosto * 0.52)
  const k = v || !h ? 1 : Math.max(min, Math.min(1, (FAIXA_LEG - a) / h))
  return [Math.min(H - ate - h * k, a), k]
}

/** Aspas de abertura, com o meio em x. */
function aspas(c: C, x: number, y: number, L: number, cor: string) {
  c.fillStyle = cor
  for (const s of [-0.62, 0.12]) {
    c.beginPath()
    c.arc(x + (s + 0.25) * L, y, L * 0.25, 0, 7)
    c.moveTo(x + s * L, y)
    c.quadraticCurveTo(x + s * L, y - L * 0.52, x + (s + 0.44) * L, y - L * 0.66)
    c.lineTo(x + (s + 0.5) * L, y - L * 0.48)
    c.quadraticCurveTo(x + (s + 0.26) * L, y - L * 0.36, x + (s + 0.24) * L, y)
    c.fill()
  }
}

export const CENAS: Record<CenaId, Monta> = {
  // a imagem numa moldura, e a manchete ao lado
  xq(X, f) {
    const { v } = X
    const j: Janela = v ? { x: 72, y: 214, w: 936, h: 760, r: cantoDe(X) } : { x: 900, y: 100, w: 916, h: 712, r: cantoDe(X) }
    const B = base(X, j)
    const [a, b] = vivas(X)
    const larg = v ? 936 : 740 - largaMoldura(X)
    const desce = largaMoldura(X, true)
    const p = cabe(falas(X, { selo: f.rotulo, titulo: f.titulo, texto: f.texto, px: v ? 112 : 120, larg, linhas: v ? 3 : 4 }), larg, v ? 452 - desce : 760)
    const enf = soltas(X, v ? [[118, 176, 30], [980, 1010, 38], [940, 150, 22]] : [[132, 938, 40], [1846, 96, 30], [1800, 910, 22]], 0.6)
    return cena(X, {
      ...B,
      atras(c, t, jj, R) {
        B.atras!(c, t, jj, R)
        // dois cartões tortos por trás dela
        for (const [g, cor, d] of [[-0.075, b, 0.34], [0.045, a, 0.24]] as [number, string, number][]) {
          const u = mola(pr(t, d, 0.6), 1.5)
          if (u <= 0) continue
          c.save()
          c.translate(j.x + j.w / 2, j.y + j.h / 2)
          c.rotate(g * u)
          caixa(c, -j.w / 2, -j.h / 2, j.w, j.h, j.r, alfa(cor, g < 0 ? 0.55 : 1))
          c.restore()
        }
        enf(c, t)
      },
      frente: (c, t, jj) => reflexo(c, jj, t, 0.7),
    }, [{ p, x: v ? 72 : 96, y: v ? 1030 + desce : Math.max(84, j.y + (j.h - p.h) / 2) }])
  },
  // a imagem em metade da tela, com o corte inclinado, e a lista na outra
  xd(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const j: Janela = v
      ? { x: -40, y: -40, w: W + 80, h: 902, r: 0, torta: [[0, 0], [0, 0], [0, -74], [0, 74]] }
      : { x: 1006, y: -40, w: W - 966, h: H + 80, r: 0, torta: [[92, 0], [0, 0], [0, 0], [-92, 0]] }
    const fundo = fundoDoKit(X)
    const [a, b] = vivas(X)
    const Y: Ctx = { ...X, solto: false }
    const placa = pedePlaca(X)
    const larg = (v ? 936 : 800) - (placa ? 96 * e : 0)
    const T = titulo(Y, f.titulo, { d: 0.36, px: v ? 96 : 100, larg, linhas: 2 })
    const itens = itensDe(f.itens, 5)
    const [pxI, lado] = itens.length > 4 ? [44, 58] : itens.length > 3 ? [48, 62] : [54, 68]
    const ps = itens.flatMap((s, i): (Peca | number | null)[] => {
      const d = hora(X, s, 0.62 + i * 0.22, 0.14, 0.5)
      const m = marcador(Y, i, { d, tipo: 'num', lado })
      const q = corpo(Y, s, { d: d + 0.08, px: pxI * e, larg: larg - m.w - 30 * e, linhas: 2, peso: Math.max(600, X.k.pesos.texto) })
      const linha = i ? peca(larg, 2, d + 0.4, (c, x, y, t) => caixa(c, x, y, larg * freia(pr(t, d - 0.05, 0.5)), 2, 0, Y.c.fio)) : null
      return [linha && { ...linha, ...(X.dito && { ini: d }) }, 18 * e, fila([m, 24 * e, q]), 18 * e]
    })
    const dentro = pilha([T, 30 * e, ...ps])
    const p = cabe(placa ? cartao(X, dentro, { d: 0.3, porte: 'medio', pad: [34 * e, 44 * e] }) : comVeu(X, dentro), v ? 936 : 800, v ? 500 : 760)
    return cena(X, {
      janela: j, salto: 0,
      atras: (c, t) => fundo(c, t),
      borda(c, _t, jj, u, parte) {
        // as faixas acompanham o corte
        if (parte === 'atras' || u < 0.02) return
        const [p0, p1] = v
          ? [[jj.x + jj.w, jj.y + jj.h + jj.torta![2][1]], [jj.x, jj.y + jj.h + jj.torta![3][1]]]
          : [[jj.x + jj.torta![0][0], jj.y], [jj.x + jj.torta![3][0], jj.y + jj.h]]
        const tira = (de: number, ate: number, cor: string) => {
          c.beginPath()
          const s = v ? 1 : -1
          ;[[p0, de], [p1, de], [p1, ate], [p0, ate]].forEach(([q, k]) => c.lineTo((q as number[])[0] + (v ? 0 : s * (k as number)), (q as number[])[1] + (v ? s * (k as number) : 0)))
          c.closePath()
          c.fillStyle = cor
          c.fill()
        }
        tira(-3, 22 * u, a)
        tira(36 * u, 46 * u, b)
      },
    }, [{ p, x: v ? 72 : 96, y: v ? 1000 : Math.max(104, (H - 130 - p.h) / 2 + 10) }])
  },
  // o quadro dá dois saltos na direção do rosto, com as linhas de velocidade e a palavra enorme
  xz(X, f) {
    const { v } = X
    const { w: W, h: H } = X.Q
    const N = noEscuro(X)
    const q = palavrasEm(X, f.texto)
    const [b1, b2] = [q ? Math.max(0, q[0] - 0.06) : 0.05, q ? Math.max(q[0] + 0.4, q[q.length - 1] - 0.04) : 0.62]
    const longo = semMarcas(f.texto).length > 15
    const p = texto(N, f.texto, { papel: 'titulo', px: v ? 230 : longo ? 190 : 290, larg: W * (v ? 0.86 : 0.84), linhas: v || longo ? 2 : 1, d: b1 + 0.02, alinha: 'centro', min: 0.3 })
    const ate = (R: Rosto) => (R.achou ? Math.max(1.12, Math.min(1.62, (0.6 * H) / R.h)) : 1.34)
    const chegou = (t: number) => 0.52 * mola(pr(t, b1, 0.2), 1.6) + 0.48 * mola(pr(t, b2, 0.2), 1.6)
    const lugar = (R: Rosto) => sobRosto(R, p?.h ?? 0, { v, H, de: H * (v ? 0.6 : 0.55), ate: v ? 430 : 70, min: 0.42 })
    const cor = brilho(N.c.realce) > 0.25 ? N.c.realce : '#ffffff'
    return cena(X, {
      janela: null,
      zoom: (t, R) => 1 + (ate(R) - 1) * chegou(t) + 0.012 * t,
      treme(t, R) {
        const u = [b1, b2].reduce((s, d) => s + (t >= d ? Math.exp(-(t - d) * 9) : 0), 0)
        // (deitado, o rosto também sobe: o texto e a legenda cabem embaixo dele)
        const sobe = v || !R.achou ? 0 : Math.min(0, H * 0.55 - R.y - (ate(R) * R.h) / 2) * chegou(t)
        return u < 0.02 ? [0, sobe] : [Math.sin(t * 91) * 24 * u, sobe + Math.cos(t * 77) * 18 * u]
      },
      caixa: (R) => {
        const [y, k] = lugar(R)
        const [w, h] = [(p?.w ?? 0) * k, (p?.h ?? 0) * k]
        return { x0: (W - w) / 2, x1: (W + w) / 2, y0: y, y1: y + h }
      },
      frente(c, t, _j, R) {
        const liga = pr(t, b1, 0.16)
        vinheta(c, W, H, R.x, R.y, 0.86 * liga, NOITE)
        const u = Math.max(0.16, ...[b1, b2].map((d) => (t >= d ? Math.exp(-(t - d) * 2.6) : 0))) * liga
        velozes(c, W, H, R.x, R.y, [Math.max(R.h * 0.86, W * (v ? 0.4 : 0.24)), Math.max(R.h * 0.86, H * 0.36)], t, alfa(cor, 0.92 * u), 54)
        ;[b1, b2].forEach((d) => clarao(c, W, H, t, d, '#ffffff', 0.55, 0.16))
        if (!p) return
        const [y, k] = lugar(R)
        c.save()
        c.fillStyle = degrade(c, 0, y - 150, 0, y + p.h * k * 0.6, [alfa(NOITE, 0), alfa(NOITE, 0.72 * liga)])
        c.fillRect(0, y - 150, W, H - y + 150)
        const bate = 1 + 0.09 * [b1, b2].reduce((s, d) => s + (t >= d ? Math.exp(-(t - d) * 8) : 0), 0)
        c.translate(W / 2, y + (p.h * k) / 2)
        c.scale(bate * k, bate * k)
        p.des(c, -p.w / 2, -p.h / 2, t)
        c.restore()
      },
    }, [], [[b1, 'bate'], [b2, 'bate', 1.2], ...(p?.sons ?? [])], Math.max(b2 + 0.5, p?.fim ?? 0))
  },
  // a palavra enorme passa por trás e pela frente do cartão
  xp(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const j: Janela = v ? { x: 190, y: 300, w: 700, h: 860, r: cantoDe(X) } : { x: 640, y: 72, w: 640, h: 670, r: cantoDe(X) }
    const B = base(X, j)
    const Y: Ctx = { ...X, solto: false }
    const s = noVazio(X, 'texto', semMarcas(f.texto), 'Palavra')
    const d = hora(X, f.texto, 0.32, 0.1, 0.1)
    const compoe = (px: number) => {
      const G = compor(Y, s, { papel: 'titulo', px, larg: W * 0.93, linhas: 1, min: 0.12, d: 0 })
      const m = moMed()
      m.font = G.font
      // (rabo = quanto a cedilha e as letras que descem passam da linha)
      return { G, rabo: Math.max(0, ...G.ls[0].ps.map((p) => m.measureText(p.s).actualBoundingBoxDescent)) }
    }
    let { G, rabo } = compoe(v ? 520 : 470)
    // deitado, ela cabe entre o queixo e a legenda
    if (!v && G.cap + rabo > 364) ({ G, rabo } = compoe((470 * 364) / (G.cap + rabo)))
    const yb = v ? j.y + j.h * 0.8 + G.cap / 2 : Math.min(j.y + j.h * 0.79 + G.cap / 2, 800 - rabo)
    const S = miudo(Y, f.legenda, { d: Math.max(d + 0.5, 0.8), px: (v ? 42 : 36) * e, larg: v ? 860 : 1100, linhas: 2, cor: Y.c.tinta, alinha: 'centro' })
    const ys = Math.max(j.y + j.h + (v ? 34 * e : 18) + largaMoldura(X, true), yb + rabo + 14)
    const sub = S && cabe(pedePlaca(X) ? cartao(X, S, { d: d + 0.4, porte: 'fino' }) : comVeu(X, S, 0.6), W, v ? H : FIM_TEXTO - ys)
    const cs = X.k.cores
    // (onde nenhuma cor se lê de ponta a ponta, os enfeites somem num clarão atrás da palavra)
    const lugar: Caixa = { x0: (W - G.w) / 2, y0: yb - G.cap, x1: (W + G.w) / 2, y1: yb }
    const opcoes = [...vivas(X), cs.extra, cs.fundo, cs.tinta]
    const direto = corQueLe(X, lugar, opcoes)
    const a = direto.bem ? direto.cor : corQueLe(X, lugar, [...opcoes, '#ffffff', '#14121a'], 0.84).cor
    const claro = direto.bem ? null : penumbra(G.w, G.cap, cs.fundo, 0.84, 62, 84)
    const palavra = (c: C, t: number, contorno: boolean) => {
      const u = freia(pr(t, d, 0.6))
      if (u <= 0) return
      c.save()
      c.globalAlpha *= cl(u * 2)
      c.font = G.font
      c.letterSpacing = G.esp + 'px'
      c.textBaseline = 'alphabetic'
      c.textAlign = 'left'
      // (corre devagar, para as duas camadas darem profundidade)
      const x = (W - G.w) / 2 + (1 - u) * (contorno ? 260 : -260) + Math.sin(t * 0.7) * (contorno ? 9 : -9)
      const cheia = (dx: number, cor: string) => {
        c.fillStyle = cor
        for (const p of G.ls[0].ps) c.fillText(p.s, x + p.x + dx, yb + dx)
      }
      if (!contorno) {
        cheia(0, a)
      } else {
        c.lineJoin = 'round'
        c.lineWidth = Math.max(5, G.px * 0.016)
        c.strokeStyle = '#ffffff'
        sombra(c, 'rgba(0,0,0,.45)', 18, 0, 5)
        for (const p of G.ls[0].ps) riscar(c, p.s, x + p.x, yb)
      }
      c.restore()
    }
    const enf = soltas(X, v ? [[120, 330, 40], [965, 520, 34], [140, 1010, 30], [950, 1090, 44]] : [[500, 190, 40], [1420, 170, 46], [360, 470, 28], [1590, 520, 34]], 0.5)
    return cena(X, {
      ...B, perto: 0.34, alto: 0.38,
      atras(c, t, jj, R) {
        B.atras!(c, t, jj, R)
        // a mesma palavra, em linhas de contorno que correm
        const u = chega(pr(t, d + 0.1, 0.7))
        if (u > 0) {
          const m = 0.36
          const [passo, lin] = [G.w * m + 70, G.cap * m * 1.36]
          c.save()
          c.globalAlpha *= 0.2 * u
          c.font = G.font
          c.letterSpacing = G.esp + 'px'
          c.textAlign = 'left'
          c.textBaseline = 'alphabetic'
          c.strokeStyle = Y.c.tinta
          c.lineWidth = 2.4 / m
          c.scale(m, m)
          for (let i = 0; i * lin < H + lin; i++) {
            const anda = ((t * 34 * (i % 2 ? 1 : -1) + i * 97) % passo + passo) % passo
            for (let x = anda - passo; x < W; x += passo) riscar(c, s, x / m, (i * lin + G.cap * m) / m)
          }
          c.restore()
        }
        enf(c, t)
        if (claro) {
          c.save()
          c.globalAlpha *= pr(t, d - 0.15, 0.4)
          c.translate(lugar.x0, lugar.y0)
          claro(c)
          c.restore()
        }
        // (o clarão da legenda vai por baixo da palavra)
        sub?.veu?.(c, (W - sub.w) / 2, ys, t)
        palavra(c, t, false)
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.75)
        // (na frente, só dentro do cartão)
        c.save()
        contornoJanela(c, jj)
        c.clip()
        c.fillStyle = degrade(c, 0, yb - G.cap * 1.7, 0, yb, [alfa(NOITE, 0), alfa(NOITE, 0.5 * pr(t, d, 0.4))])
        c.fillRect(jj.x, yb - G.cap * 1.7, jj.w, H)
        palavra(c, t, true)
        c.restore()
      },
      caixa: { x0: W * 0.05, x1: W * 0.95, y0: yb - G.cap, y1: sub ? ys + sub.h : Math.max(yb, j.y + j.h) },
    }, [sub && { p: { ...sub, veu: undefined }, x: (W - sub.w) / 2, y: ys }], [[d, 'bate']], d + 0.7)
  },
  // papéis rasgados, foto com fita e rabiscos, aos saltos
  xc(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const cs = X.k.cores
    const j: Janela = v ? { x: 150, y: 250, w: 780, h: 780, r: 0 } : { x: 900, y: 140, w: 800, h: 660, r: 0 }
    const [a, b] = [cs.destaque, cs.destaque2]
    const chao = contraste(a, '#fbf8f0') > 1.25 ? a : b
    const outra = chao === a ? b : a
    const larg = v ? 936 : 800
    const px = v ? 108 : 100
    const T = f.titulo ? tiras(X, f.titulo, { d: 0.55, px, larg, linhas: 4 }) : null
    const Y: Ctx = { ...X, c: { ...X.c, tinta: '#2a2419' } }
    const L = miudo(Y, f.rotulo, { d: 0.5, px: 34 * e, larg: 520 * e, linhas: 1, ent: 'corte', cor: '#2a2419' })
    const etiqueta = L && peca(L.w + 64 * e, L.h + 20 * e, L.fim, (c, x, y, t) => {
      const u = pr(t, Math.max(0.35, (L.ini ?? 0.5) - 0.1), 0.2)
      if (u <= 0) return
      c.save()
      c.translate(x + (L.w + 64 * e) / 2, y + (L.h + 20 * e) / 2)
      c.rotate(-0.035 + 0.12 * (1 - chega(u)))
      fita(c, -(L.w + 64 * e) / 2, -(L.h + 20 * e) / 2, L.w + 64 * e, L.h + 20 * e, X.n, '#efe3bd')
      L.des(c, -L.w / 2, -L.h / 2, t)
      c.restore()
    }, [[0.4, 'marca']])
    const p = cabe(pilha([etiqueta, 4 * e, T]), larg, v ? 420 : 720)
    const px0 = { x: v ? 72 : 96, y: v ? 1084 : Math.max(130, (H - 150 - p.h) / 2) }
    const papeis: [number, number, number, number, number, string][] = v
      ? [[-60, 1010, 1240, 420, -0.045, cs.fundo], [40, 150, 760, 640, -0.09, mistura('#fbf8f0', cs.extra, 0.16)], [420, 470, 740, 620, 0.07, outra], [-80, 60, 520, 260, 0.12, '#fbf8f0']]
      : [[-80, 330, 1180, 430, -0.05, cs.fundo], [760, 70, 820, 640, -0.08, mistura('#fbf8f0', cs.extra, 0.16)], [1080, 250, 860, 640, 0.075, outra], [1500, -60, 560, 330, 0.14, '#fbf8f0']]
    return cena(X, {
      janela: j, quadros: 12, salto: 1.4, entra: [0, 0.5],
      atras(c, t) {
        caixa(c, 0, 0, W, H, 0, chao)
        reticula(c, 0, 0, W, H, 26, alfa(sobreCor(chao), 0.13), (fx, fy) => cl(1.15 - fx * 0.9 - fy * 0.55), 0.5)
        const R0 = Math.min(W, H) * 0.36
        const u0 = mola(pr(t, 0.12, 0.4), 1.8)
        if (u0 > 0) reticula(c, j.x + j.w * 0.62 - R0 * u0, j.y - R0 * 0.55 * u0, R0 * 2 * u0, R0 * 2 * u0, 22, cs.extra, (fx, fy) => (Math.hypot(fx - 0.5, fy - 0.5) < 0.5 ? 1.05 - Math.hypot(fx - 0.5, fy - 0.5) * 1.5 : 0), 0.4)
        papeis.forEach(([x, y, w, h, g, cor], i) => {
          const u = pr(t, 0.06 + i * 0.09, 0.2)
          if (u <= 0) return
          const m = 1 + 0.24 * (1 - chega(u))
          c.save()
          c.translate(x + w / 2, y + h / 2)
          c.rotate(g + 0.08 * (1 - u))
          c.scale(m, m)
          c.translate(-w / 2, -h / 2)
          const forma = rasgado(w, h, X.n + i * 7, 9, 1)
          sombra(c, 'rgba(0,0,0,.34)', 26, 0, 9)
          c.fillStyle = '#fffdf6'
          c.save()
          c.translate(-5, -6)
          c.fill(forma)
          c.restore()
          semSombra(c)
          c.fillStyle = cor
          c.fill(forma)
          c.clip(forma)
          texturizar(c, 'papel', 0, 0, w, h, 0.8)
          c.restore()
        })
      },
      borda(c, t, jj, u, parte) {
        if (parte === 'atras') {
          c.save()
          c.translate(jj.x - 26 * u, jj.y - 26 * u)
          sombra(c, 'rgba(0,0,0,.42)', 30, 0, 12)
          c.fillStyle = '#fdfaf2'
          c.fill(rasgado(jj.w + 52 * u, jj.h + 52 * u, X.n + 3, 7, 1))
          c.restore()
          return
        }
        ;[[jj.x + 34, jj.y - 8, -0.66], [jj.x + jj.w - 30, jj.y + 2, 0.6], [jj.x + jj.w * 0.5, jj.y + jj.h + 12, 0.05]].forEach(([x, y, g], i) => {
          if (t < 0.48 + i * 0.1) return
          c.save()
          c.translate(x, y)
          c.rotate(g)
          fita(c, -88, -22, 176, 44, X.n + i * 5, i === 1 ? mistura('#efe3bd', cs.extra, 0.5) : '#efe3bd')
          c.restore()
        })
      },
      frente(c, t) {
        const risco = sobreCor(chao)
        voltaMao(c, j.x + j.w * 0.5, j.y + j.h * 0.98, j.w * 0.34, 46, vai(pr(t, 0.95, 0.5)), cs.extra, 9, X.n, t, 1.7)
        ;(v ? [[950, 200, 40], [110, 1040, 30]] : [[j.x + j.w + 70, j.y + j.h - 30, 46], [120, 150, 34]]).forEach(([x, y, r], i) => {
          const u = pr(t, 0.8 + i * 0.14, 0.12)
          if (u > 0) for (let k = 0; k < 4; k++) {
            const g = (k * Math.PI) / 4 + (Math.floor(t * 5) % 2) * 0.09
            c.save()
            c.strokeStyle = i ? risco : cs.tinta
            c.lineWidth = 8
            c.lineCap = 'round'
            c.beginPath()
            c.moveTo(x - Math.cos(g) * r, y - Math.sin(g) * r)
            c.lineTo(x + Math.cos(g) * r, y + Math.sin(g) * r)
            c.stroke()
            c.restore()
          }
        })
        if (!v) setaMao(c, [760, 850], [j.x - 6, j.y + j.h - 60], -0.32, vai(pr(t, 1.05, 0.5)), risco, 9, X.n + 9, t)
      },
    }, [{ p, ...px0 }], [[0.06, 'bate', 0.9], [0.15, 'bate', 1.1], [0.24, 'bate']])
  },
  // uma página aberta no navegador, com o endereço sendo digitado e um aviso que o cursor abre
  xw(X, f) {
    const { v, e } = X
    const { w: W } = X.Q
    const cs = X.k.cores
    const j: Janela = v ? { x: 84, y: 420, w: 912, h: 720, r: 12 } : { x: 300, y: 196, w: 1320, h: 596, r: 12 }
    const [a] = vivas(X)
    const fundo = fundoDoKit(X)
    const escuro = X.c.escuro
    const [corpoJ, barraJ, tintaJ] = escuro ? [mistura(cs.fundo, '#ffffff', 0.12), mistura(cs.fundo, '#ffffff', 0.24), '#f6f4ff'] : ['#ffffff', '#eceaf3', '#1c1930']
    const Y: Ctx = { ...X, solto: false, k: { ...X.k, acabamento: 'liso' }, c: { ...X.c, tinta: tintaJ } }
    const A = miudo(Y, f.titulo, { d: 0.55, px: (v ? 32 : 31) * e, larg: v ? 630 : 980, linhas: 1, ate: 2, lh: 1.2, ent: X.dito ? undefined : 'digita', cor: tintaJ })
    const d2 = Math.max(hora(X, f.texto, 1.35, 0.15), (A?.ini ?? 0.55) + 0.3)
    const P = f.texto ? cartao(X, corpo(X, f.texto, { d: d2 + 0.12, px: (v ? 42 : 38) * e, larg: v ? 700 : 640, linhas: 3, peso: Math.max(600, X.k.pesos.texto) })!, { d: d2, porte: 'medio', barra: X.p === 'janela' ? 'aviso' : undefined }) : null
    const lugar = P && (v ? { x: (W - P.w) / 2, y: j.y + j.h - 40 } : { x: j.x + j.w - P.w + 90, y: Math.min(j.y + j.h - P.h * 0.45, FAIXA_LEG - P.h) })
    // (um endereço comprido ganha a segunda linha, e a barra cresce)
    const alto = (A?.linhas ?? 1) > 1 ? (A!.h + 30) / 0.6 : 104
    const navegador = (c: C, jj: Janela, u: number, vazio: boolean) => {
      const h = alto * u
      c.save()
      sombra(c, 'rgba(8,5,24,.42)', 60, 0, 26)
      caixa(c, jj.x - 12 * u, jj.y - h, jj.w + 24 * u, jj.h + h + 14 * u, 28 * u, vazio ? alfa(corpoJ, 0.9) : corpoJ)
      semSombra(c)
      caixa(c, jj.x - 12 * u, jj.y - h, jj.w + 24 * u, h, [28 * u, 28 * u, 0, 0], barraJ)
      for (let i = 0; i < 3; i++) disco(c, jj.x + 26 + i * 34, jj.y - h / 2, 10 * u, [cs.destaque, cs.destaque2, cs.extra][i])
      const x0 = jj.x + 146
      caixa(c, x0, jj.y - h * 0.8, jj.w - 180, h * 0.6, Math.min(h * 0.3, 32), corpoJ)
      c.restore()
      return { x: x0, y: jj.y - h / 2 }
    }
    const enf = soltas(X, v ? [[120, 330, 34], [965, 300, 42], [120, 1340, 40], [950, 1420, 30]] : [[170, 260, 44], [1760, 200, 38], [180, 850, 32], [1790, 690, 26]], 0.5)
    return cena(X, {
      janela: j,
      atras(c, t) {
        fundo(c, t)
        enf(c, t)
        // outra página, por trás
        const u = mola(pr(t, 0.3, 0.6), 1.2)
        if (u > 0) {
          c.save()
          c.globalAlpha *= 0.55 * cl(u)
          navegador(c, { ...j, x: j.x + 56 * u, y: j.y - 58 * u }, 1, true)
          c.restore()
        }
      },
      borda(c, t, jj, u, parte) {
        if (parte === 'frente') return
        const o = navegador(c, jj, u, false)
        if (u < 0.9) return
        // o cadeado e o endereço
        const r = 9 * e
        caixa(c, o.x + 26, o.y - r * 0.2, r * 1.7, r * 1.25, 3, alfa(tintaJ, 0.6))
        c.beginPath()
        c.arc(o.x + 26 + r * 0.85, o.y - r * 0.2, r * 0.55, Math.PI, 0)
        c.strokeStyle = alfa(tintaJ, 0.6)
        c.lineWidth = 3
        c.stroke()
        if (A) A.des(c, o.x + 26 + r * 2.8, o.y - A.h / 2, t)
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.7)
        if (!lugar || !P) return
        // o cursor vem, clica e o aviso abre
        const alvo = [lugar.x + P.w * 0.9, lugar.y + P.h * 0.9]
        const k = vai(pr(t, d2 - 0.62, 0.5))
        if (t > d2 - 0.62) {
          const o = pr(t, d2 - 0.08, 0.4)
          if (o > 0 && o < 1) {
            c.beginPath()
            c.arc(alvo[0], alvo[1], 14 + 70 * freia(o), 0, 7)
            c.strokeStyle = alfa(a, 1 - o)
            c.lineWidth = 7
            c.stroke()
          }
          P.des(c, lugar.x, lugar.y, t)
          const s = 1 - 0.18 * Math.sin(Math.PI * pr(t, d2 - 0.12, 0.2))
          cursor(c, W * (v ? 0.5 : 0.62) + (alvo[0] + 40 - W * (v ? 0.5 : 0.62)) * k, j.y + j.h * 0.4 + (alvo[1] + 26 - j.y - j.h * 0.4) * k, 58 * s)
        }
      },
      caixa: { x0: j.x, x1: j.x + j.w, y0: j.y - alto, y1: Math.max(j.y + j.h, lugar && P ? lugar.y + P.h : 0) },
    }, [], [...(A?.sons ?? []), [d2 - 0.08, 'clique'], ...(P?.sons ?? [])], Math.max(A?.fim ?? 0, P?.fim ?? 0, 0.9))
  },
  // a imagem num celular, com curtidas que sobem
  xm(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const j: Janela = v ? { x: 270, y: 500, w: 540, h: 940, r: 58 } : { x: 1190, y: 92, w: 452, h: 796, r: 52 }
    const B = base(X, j)
    const [a, b] = vivas(X)
    const larg = v ? 936 : 860
    const p = cabe(falas(X, { titulo: f.titulo, texto: f.texto, px: v ? 86 : 96, larg, linhas: v ? 2 : 3, linhasT: v ? 2 : 3, al: v ? 'centro' : 'esq' }), larg, v ? 270 : 640)
    const dn = hora(X, f.numero, 1, 0.1, 0.6)
    const Z = noTom(X, 'fundo')
    const N = f.numero ? cartao(X, fila([icon({ ...Z, solto: false }, 'coracao', 44 * e, dn + 0.1, X.c.realce), 14 * e, numero({ ...Z, solto: false }, f.numero, { d: dn + 0.1, px: 62 * e })]), { d: dn, porte: 'fino', pad: [16 * e, 28 * e] }) : null
    const lado = v ? j.x + j.w - 62 : j.x + j.w - 54
    return cena(X, {
      ...B, alto: 0.4,
      atras(c, t, jj, R) {
        B.atras!(c, t, jj, R)
        const u = mola(pr(t, 0.2, 0.8), 1.1)
        const [cx, cy] = [j.x + j.w / 2, j.y + j.h / 2]
        for (let i = 3; i > 0; i--) disco(c, cx, cy, (j.h * 0.4 + i * j.h * 0.13) * u * (1 + 0.02 * Math.sin(t * 1.6 + i)), alfa(i % 2 ? a : b, 0.16))
      },
      borda(c, _t, jj, u, parte) {
        if (parte === 'atras') {
          const m = 18 * u
          c.save()
          sombra(c, 'rgba(6,3,20,.5)', 70, 0, 34)
          caixa(c, jj.x - m, jj.y - m, jj.w + m * 2, jj.h + m * 2, jj.r + m, '#0c0b12')
          semSombra(c)
          rr(c, jj.x - m, jj.y - m, jj.w + m * 2, jj.h + m * 2, jj.r + m)
          c.strokeStyle = degrade(c, jj.x, jj.y, jj.x + jj.w, jj.y + jj.h, ['#9a98a8', '#3a3846', '#8b8998'])
          c.lineWidth = 4
          c.stroke()
          for (const [y, h] of [[0.2, 0.05], [0.28, 0.09], [0.39, 0.09]]) caixa(c, jj.x - m - 5, jj.y + jj.h * y, 6, jj.h * h, 3, '#4b4957')
          caixa(c, jj.x + jj.w + m - 1, jj.y + jj.h * 0.3, 6, jj.h * 0.13, 3, '#4b4957')
          c.restore()
        } else if (u > 0.9) caixa(c, jj.x + jj.w / 2 - 66, jj.y + 20, 132, 36, 18, '#0c0b12')
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.75)
        // os botões da lateral e os corações que sobem deles
        ;(['coracao', 'baloes', 'seta'] as const).forEach((ic, i) => {
          const u = mola(pr(t, 0.62 + i * 0.09, 0.4), 2)
          if (u <= 0) return
          const y = jj.y + jj.h * (0.56 + i * 0.115)
          c.save()
          c.translate(lado, y)
          const bate = i ? 1 : 1 + 0.16 * Math.max(0, Math.sin(t * 7)) * pr(t, dn, 0.3)
          c.scale(u * bate, u * bate)
          sombra(c, 'rgba(0,0,0,.45)', 14)
          disco(c, 0, 0, 34, i ? 'rgba(255,255,255,.24)' : X.k.cores.destaque)
          semSombra(c)
          icone(c, ic, 0, 0, 42, i ? '#ffffff' : sobreCor(X.k.cores.destaque), 2.4, 1)
          c.restore()
        })
        for (let i = 0; i < 16; i++) {
          const n = 0.9 + i * 0.17
          const u = ((t - n) % 2.8) / 1.9
          if (t < n || u < 0 || u > 1) continue
          const x = lado + Math.sin(u * 6 + i * 1.7) * 30 + (acaso(i * 3.1) - 0.5) * 60 * u + 34 * u
          const y = jj.y + jj.h * 0.54 - u * (v ? 560 : 430)
          c.save()
          c.translate(x, y)
          c.rotate(Math.sin(t * 3 + i) * 0.3)
          c.globalAlpha *= cl(u * 6) * (1 - pr(u, 0.65, 0.35))
          const L = (30 + acaso(i * 7.7) * 34) * (0.6 + 0.4 * chega(u * 3))
          c.scale(L / 18, L / 18)
          c.translate(-12, -12.4)
          c.fillStyle = [a, b, X.k.cores.extra][i % 3]
          c.fill(coracao())
          c.restore()
        }
      },
    }, [
      { p, x: v ? (W - p.w) / 2 : 110, y: v ? 206 : Math.max(120, (H - 100 - p.h) / 2) },
      N && { p: N, x: v ? j.x - 130 : j.x - N.w * 0.62, y: v ? j.y + j.h - 210 : j.y + j.h - 210 },
    ])
  },
  // dentro de uma TV de tubo, que chia antes de pegar
  xv(X, f) {
    const { v } = X
    const { h: H } = X.Q
    const cs = X.k.cores
    const j: Janela = v ? { x: 124, y: 400, w: 700, h: 560, r: 54 } : { x: 930, y: 226, w: 664, h: 540, r: 52 }
    const movel = v ? { x: 72, y: 346, w: 936, h: 672 } : { x: 880, y: 172, w: 910, h: 648 }
    const [a, b] = vivas(X)
    const caixaCor = contraste(cs.destaque, cs.fundo) >= 1.6 ? cs.destaque : contraste(cs.destaque2, cs.fundo) >= 1.6 ? cs.destaque2 : cs.extra
    const fundo = fundoDoKit(X)
    const larg = v ? 936 : 720
    const p = cabe(falas(X, { selo: f.rotulo, titulo: f.titulo, px: v ? 100 : 104, larg, linhas: v ? 3 : 4 }), larg, v ? 400 : 700)
    return cena(X, {
      janela: j, salto: 0.9,
      atras(c, t) {
        fundo(c, t)
        const u = freia(pr(t, 0.1, 0.6))
        const [cx, cy] = [movel.x + movel.w / 2, movel.y + movel.h / 2]
        c.save()
        c.globalAlpha *= u
        raios(c, cx, cy, movel.w * 1.5, 14, alfa(b, 0.2), t * 0.08)
        c.restore()
        // a antena
        const k = mola(pr(t, 0.42, 0.5), 2)
        if (k > 0)
          for (const s of [-1, 1]) {
            const [x0, y0] = [cx + s * 26, movel.y + 6]
            const [x1, y1] = [cx + s * (26 + 170 * k), movel.y - 150 * k]
            c.strokeStyle = sobreCor(cs.fundo) === '#ffffff' ? '#d9d6e4' : '#2b2836'
            c.lineWidth = 9
            c.lineCap = 'round'
            c.beginPath()
            c.moveTo(x0, y0)
            c.lineTo(x1, y1)
            c.stroke()
            disco(c, x1, y1, 15, a)
          }
      },
      borda(c, t, jj, u, parte) {
        if (parte === 'atras') {
          // o móvel abre junto com a tela
          const m = { x: jj.x + (movel.x - j.x) * u, y: jj.y + (movel.y - j.y) * u, x1: jj.x + jj.w + (movel.x + movel.w - j.x - j.w) * u, y1: jj.y + jj.h + (movel.y + movel.h - j.y - j.h) * u }
          const [w, h] = [m.x1 - m.x, m.y1 - m.y]
          for (const s of [0.16, 0.76]) caixa(c, m.x + w * s, m.y1 - 12, 74, 58 * u, 8, mistura(caixaCor, '#000000', 0.55))
          c.save()
          sombra(c, 'rgba(0,0,0,.45)', 60, 0, 28)
          caixa(c, m.x, m.y, w, h, 74 * u, degrade(c, 0, m.y, 0, m.y1, [mistura(caixaCor, '#ffffff', 0.18), caixaCor, mistura(caixaCor, '#000000', 0.22)]))
          semSombra(c)
          rr(c, m.x + 9, m.y + 9, w - 18, h - 18, 66 * u)
          c.strokeStyle = 'rgba(255,255,255,.32)'
          c.lineWidth = 4
          c.stroke()
          caixa(c, jj.x - 24 * u, jj.y - 24 * u, jj.w + 48 * u, jj.h + 48 * u, jj.r + 24 * u, '#15131c')
          // os botões e a saída de som
          const bx = jj.x + jj.w + 24 + (m.x1 - jj.x - jj.w - 24) / 2
          ;[0.2, 0.42].forEach((fy, i) => {
            const [y, r] = [m.y + h * fy, 42 * u]
            disco(c, bx, y + 5, r, 'rgba(0,0,0,.35)')
            disco(c, bx, y, r, '#efe9da')
            const g = i ? t * 0.5 : -2.3 + 3.4 * vai(pr(t, 0.2, 0.35))
            c.strokeStyle = '#2b2836'
            c.lineWidth = 8
            c.lineCap = 'round'
            c.beginPath()
            c.moveTo(bx, y)
            c.lineTo(bx + Math.cos(g) * r * 0.72, y + Math.sin(g) * r * 0.72)
            c.stroke()
          })
          for (let i = 0; i < 6; i++) caixa(c, bx - 40, m.y + h * 0.62 + i * 24, 80, 9, 4, 'rgba(0,0,0,.32)')
          c.restore()
          return
        }
        chuvisco(c, jj, t, Math.max(1 - pr(t, 0.42, 0.28), Math.abs(((t + 0.7) % 3.1) - 1.5) < 0.05 ? 0.35 : 0))
        tubo(c, jj, u)
      },
    }, [{ p, x: v ? 72 : 96, y: v ? 1092 : Math.max(104, (H - 110 - p.h) / 2) }], [[0.05, 'alerta', 0.8]])
  },
  // a imagem num círculo, com anéis que giram em volta
  xr(X, f) {
    const { v } = X
    const { h: H } = X.Q
    const R0 = v ? 350 : 340
    const [cx, cy] = v ? [540, 640] : [1370, 496]
    const j: Janela = { x: cx - R0, y: cy - R0, w: R0 * 2, h: R0 * 2, r: R0 }
    const fundo = fundoDoKit(X)
    const [a, b] = vivas(X)
    const larg = v ? 936 : 770
    const p = cabe(falas(X, { titulo: f.titulo, texto: f.texto, px: v ? 96 : 98, larg, linhas: v ? 3 : 4, al: v ? 'centro' : 'esq' }), larg, v ? 380 : 720)
    const arco = (c: C, r: number, de: number, ate: number, lw: number, cor: string) => {
      c.beginPath()
      c.arc(cx, cy, r, de, ate)
      c.strokeStyle = cor
      c.lineWidth = lw
      c.stroke()
    }
    return cena(X, {
      janela: j, alto: 0.46, perto: 0.46,
      atras(c, t) {
        fundo(c, t)
        const u = freia(pr(t, 0.22, 0.8))
        if (u <= 0) return
        c.save()
        c.lineCap = 'round'
        mancha(c, cx, cy, R0 * 1.9, a, 0.4 * u)
        for (let i = 0; i < 3; i++) {
          const o = (t * 0.42 + i / 3) % 1
          arco(c, R0 + 20 + o * 210, 0, 7, 3, alfa(b, 0.5 * (1 - o) * u))
        }
        for (let i = 0; i < 90; i++) {
          const g = (i / 90) * Math.PI * 2 - t * 0.16
          const [r, L] = [R0 + 92, i % 5 ? 12 : 26]
          c.beginPath()
          c.moveTo(cx + Math.cos(g) * r, cy + Math.sin(g) * r)
          c.lineTo(cx + Math.cos(g) * (r + L * u), cy + Math.sin(g) * (r + L * u))
          c.strokeStyle = alfa(X.c.tinta, i % 5 ? 0.26 : 0.6)
          c.lineWidth = 3
          c.stroke()
        }
        arco(c, R0 + 54, t * 0.9, t * 0.9 + 2.2 * u, 16, a)
        arco(c, R0 + 54, t * 0.9 + 2.7, t * 0.9 + 2.7 + 0.9 * u, 16, b)
        arco(c, R0 + 54, t * 0.9 + 4.2, t * 0.9 + 4.2 + 1.3 * u, 16, alfa(X.c.tinta, 0.3))
        for (let i = 0; i < 3; i++) {
          const g = -t * (0.7 + i * 0.2) + i * 2.3
          disco(c, cx + Math.cos(g) * (R0 + 138), cy + Math.sin(g) * (R0 + 138), (i ? 13 : 20) * u, [a, b, X.k.cores.extra][i])
        }
        c.restore()
      },
      borda(c, _t, jj, u, parte) {
        if (parte === 'atras') {
          c.save()
          sombra(c, 'rgba(0,0,0,.45)', 60, 0, 22)
          contornoJanela(c, jj, 12 * u)
          c.fillStyle = X.c.escuro ? '#ffffff' : X.k.cores.tinta
          c.fill()
          c.restore()
        }
      },
      frente: (c, t, jj) => reflexo(c, jj, t, 0.8),
    }, [{ p, x: v ? (1080 - p.w) / 2 : 96, y: v ? 1108 : Math.max(104, (H - 90 - p.h) / 2) }])
  },
  // tudo escurece em volta do rosto, com um anel de luz, e o texto fica no lado livre
  xh(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const N = noEscuro(X)
    const larg = v ? 900 : 640
    const d = 0.45
    const T = titulo(N, f.titulo, { d, px: v ? 104 : 92, larg, linhas: v ? 3 : 4, alinha: v ? 'centro' : 'esq', min: 0.5 })
    const S = corpo(N, f.texto, { d: Math.max(d + 0.3, (T?.fim ?? d) - 0.2), px: 40 * e, larg, linhas: v ? 3 : 5, alinha: v ? 'centro' : 'esq', cor: mistura(N.c.tinta, NOITE, 0.12) })
    const p = pilha([T, 24 * e, S], v ? 'centro' : 'esq')
    const raio = (R: Rosto) => Math.min(H * 0.39, Math.max(H * 0.17, R.h * (v ? 0.7 : 0.63)))
    const perto = (R: Rosto) => (v ? 0.07 : Math.max(0.08, Math.min(0.34, (0.6 * H) / R.h - 1)))
    // (no começo do zoom o rosto ainda está no lugar de sempre: ele já diz para que lado vai)
    const naDireita = (R: Rosto) => R.x > W * 0.56
    const lugar = (R: Rosto): Posta => {
      if (v) return { p, x: (W - p.w) / 2, y: Math.min(1480 - p.h, Math.max(R.y + raio(R) + 90, 860)) }
      return { p, x: naDireita(R) ? 96 : W - 96 - p.w, y: Math.max(110, (H - 60 - p.h) / 2) }
    }
    const cor = N.c.realce
    const mao = X.k.grafico === 'rabisco' || X.p === 'papel' || X.p === 'rabisco'
    return cena(X, {
      janela: null,
      zoom: (t, R) => 1 + perto(R) * vai(pr(t, 0, 0.7)) + 0.012 * t,
      treme: (t, R) => [v ? 0 : (W * (naDireita(R) ? 0.68 : 0.32) - R.x) * vai(pr(t, 0, 0.7)), 0],
      caixa: (R) => {
        const q = lugar(R)
        return { x0: q.x, y0: q.y, x1: q.x + p.w, y1: q.y + p.h }
      },
      frente(c, t, _j, R) {
        const u = vai(pr(t, 0, 0.45))
        const r = raio(R)
        const g = c.createRadialGradient(R.x, R.y, r * 0.92, R.x, R.y, r * 2.1)
        g.addColorStop(0, alfa(NOITE, 0))
        g.addColorStop(0.28, alfa(NOITE, 0.66 * u))
        g.addColorStop(1, alfa(NOITE, 0.9 * u))
        c.fillStyle = g
        c.fillRect(0, 0, W, H)
        poeira(c, W, H, t, cor, 26, X.n, 6)
        const k = vai(pr(t, 0.25, 0.65))
        if (mao) voltaMao(c, R.x, R.y, r * 1.02, r * 1.02, k, cor, 9, X.n, t, 1.3)
        else if (k > 0) {
          c.save()
          c.lineCap = 'round'
          c.strokeStyle = cor
          sombra(c, alfa(cor, 0.8), 34)
          c.lineWidth = 7
          c.beginPath()
          c.arc(R.x, R.y, r * 1.04, -1.57, -1.57 + 6.2832 * k)
          c.stroke()
          semSombra(c)
          c.lineWidth = 3
          c.strokeStyle = alfa(N.c.realce2, 0.8)
          for (const s of [0, 2.2, 4.1]) {
            c.beginPath()
            c.arc(R.x, R.y, r * 1.04 + 26, s + t * 0.6, s + t * 0.6 + 1.1 * k)
            c.stroke()
          }
          c.restore()
        }
        const q = lugar(R)
        p.des(c, q.x, q.y, t)
      },
    }, [], p.sons, p.fim)
  },
  // o número toma a tela e conta até o valor
  xn(X, f) {
    const { v, e } = X
    const { w: W } = X.Q
    const j: Janela = v ? { x: 72, y: 214, w: 936, h: 640, r: cantoDe(X) } : { x: 1200, y: 124, w: 620, h: 742, r: cantoDe(X) }
    const B = base(X, j)
    const Y: Ctx = { ...X, solto: false }
    const [a, b] = vivas(X)
    const larg = v ? 936 : 1030 - largaMoldura(X)
    const desce = largaMoldura(X, true)
    const d = 0.4
    const N = numero(Y, noVazio(X, 'numero', f.numero, '100%'), { d, px: v ? 380 : 400, larg, cor: legivel(a, X.k.cores.fundo, 4.8) })!
    const S = titulo(Y, f.legenda, { d: Math.max(d + 0.35, 0.8), px: v ? 70 : 64, larg, linhas: 2, alinha: v ? 'centro' : 'esq' })
    const q = pilha([N, 10 * e, S], v ? 'centro' : 'esq')
    const p = cabe(pedePlaca(X) ? cartao(X, q, { d: d - 0.1, porte: 'medio', al: v ? 'centro' : 'esq' }) : comVeu(X, q, 0.55), larg, v ? 600 - desce : 740)
    const pos = { x: v ? (W - p.w) / 2 : 96, y: v ? 900 + desce : Math.max(110, 124 + (742 - p.h) / 2) }
    const [nx, ny] = [pos.x + p.w / 2, pos.y + (N.h * (p.h / Math.max(1, q.h))) / 2]
    return cena(X, {
      ...B,
      atras(c, t, jj, R) {
        B.atras!(c, t, jj, R)
        const u = freia(pr(t, 0.15, 0.8))
        c.save()
        c.globalAlpha *= u
        raios(c, nx, ny, W * 1.1, 18, alfa(a, X.c.escuro ? 0.14 : 0.16), t * 0.1)
        c.restore()
        for (let i = 0; i < 3; i++) {
          const o = pr(t, N.fim - 0.1 + i * 0.13, 0.9)
          if (o <= 0 || o >= 1) continue
          c.beginPath()
          c.arc(nx, ny, 120 + 620 * freia(o), 0, 7)
          c.strokeStyle = alfa(i % 2 ? b : a, 0.7 * (1 - o))
          c.lineWidth = 16 * (1 - o)
          c.stroke()
        }
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.7)
        estouro(c, nx, ny, t - N.fim + 0.12, [a, b, X.k.cores.extra, X.c.tinta], 70, X.n)
      },
    }, [{ p, ...pos }], [[N.fim, 'certo']])
  },
  // fitas com a frase correndo, por trás e pela frente
  xl(X, f) {
    const { v } = X
    const W = X.Q.w
    const j: Janela = v ? { x: 130, y: 330, w: 820, h: 960, r: cantoDe(X) } : { x: 540, y: 128, w: 840, h: 720, r: cantoDe(X) }
    const B = base(X, j)
    const cs = X.k.cores
    const s = noVazio(X, 'texto', semMarcas(f.texto), 'Agora')
    // (a frase aparece inteira: as fitas esperam a última palavra dela)
    const q = palavrasEm(X, f.texto)
    const d = q ? Math.max(0.1, q[q.length - 1] - 0.3) : 0.3
    const h = v ? 128 : 112
    const claraDeMais = (k: string) => contraste(k, cs.fundo) < 1.3
    const cores = [cs.destaque, cs.destaque2, cs.tinta].map((k) => (claraDeMais(k) ? cs.tinta : k))
    const tras = v
      ? [fitaCorrendo(X, s, { x: W / 2, y: 430, h, giro: -0.13, vel: 130, fundo: cores[1] }), fitaCorrendo(X, s, { x: W / 2, y: 700, h, giro: 0.1, vel: -110, fundo: cores[2], lado: -1 })]
      : [fitaCorrendo(X, s, { x: W / 2, y: 250, h, giro: -0.11, vel: 150, fundo: cores[1] }), fitaCorrendo(X, s, { x: W / 2, y: 580, h, giro: 0.085, vel: -130, fundo: cores[2], lado: -1 })]
    const yf = v ? 1150 : 752
    const frente = fitaCorrendo(X, s, { x: W / 2, y: yf, h: h * 1.16, giro: -0.07, vel: 170, fundo: cores[0], borda: sobreCor(cores[0]) })
    return cena(X, {
      ...B, alto: 0.36, perto: 0.36,
      atras(c, t, jj, R) {
        B.atras!(c, t, jj, R)
        tras.forEach((q, i) => q(c, t, freia(pr(t, d + 0.12 + i * 0.12, 0.7))))
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.8)
        frente(c, t, freia(pr(t, d, 0.6)))
      },
      // (a fita é inclinada: deitado, até onde ela desce na largura da legenda)
      caixa: { x0: 0, x1: W, y0: yf - h * 0.85, y1: v ? 1290 + h * 1.4 : yf + h * 0.84 },
    }, [], [[d, 'bate'], [d + 0.14, 'entra', 1.2]], d + 0.9)
  },
  // um quadrinho, com a explosão e a palavra
  xg(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const cs = X.k.cores
    const tinta = [cs.tinta, cs.fundo].find((k) => brilho(k) < 0.08) ?? '#15110f'
    const chao = [cs.destaque, cs.destaque2, cs.extra].find((k) => brilho(k) > 0.12 && brilho(k) < 0.85) ?? cs.destaque
    const outra = [cs.destaque2, cs.extra, cs.destaque].find((k) => k !== chao && contraste(k, chao) > 1.3) ?? '#ffe14d'
    const luz = [cs.extra, cs.destaque2, cs.destaque].find((k) => k !== chao && k !== outra && brilho(k) > 0.4) ?? '#ffe14d'
    const j: Janela = v ? { x: 84, y: 330, w: 912, h: 840, r: 0, torta: [[0, 40], [0, 0], [0, 36], [0, -14]] } : { x: 660, y: 104, w: 1090, h: 706, r: 0, torta: [[52, 0], [0, 26], [-40, 0], [0, -30]] }
    const s = semMarcas(f.texto)
    const d = hora(X, f.texto, 0.5, 0.08, 0.3)
    const [bw, bh] = v ? [600, 400] : [640, 440]
    const Z: Ctx = { ...X, nu: false, solto: false, k: { ...X.k, acabamento: 'liso' }, c: { ...X.c, tinta } }
    const P = texto(Z, s, { papel: 'titulo', px: v ? 150 : 160, larg: bw * 0.62, linhas: 2, d: d + 0.05, alinha: 'centro', ent: 'mola', min: 0.4, cor: tinta })
    const T = titulo(Z, f.titulo, { d: 0.42, px: v ? 62 : 58, larg: v ? 800 : 620, linhas: 2, cor: tinta, ent: 'corte' })
    const [bx, by] = v ? [40, 1060] : [220, 402]
    const fora = explosao(bw, bh, X.n, 15, 0.7)
    const dentro = explosao(bw * 0.84, bh * 0.82, X.n + 4, 15, 0.72)
    const quadro = (c: C, x: number, y: number, w: number, h: number, cor: string) => {
      caixa(c, x + 9, y + 9, w, h, 0, tinta)
      caixa(c, x, y, w, h, 0, cor)
      c.strokeStyle = tinta
      c.lineWidth = 7
      c.strokeRect(x, y, w, h)
    }
    const nota = T && peca(T.w + 60 * e, T.h + 30 * e, T.fim, (c, x, y, t) => {
      const u = pr(t, Math.max(0.3, (T.ini ?? 0.42) - 0.1), 0.24)
      if (u <= 0) return
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(-12, -12, (T.w + 60 * e + 30) * vai(u), T.h + 30 * e + 34)
      c.clip()
      quadro(c, 0, 0, T.w + 60 * e, T.h + 30 * e, luz)
      T.des(c, 30 * e, 15 * e, t)
      c.restore()
    }, [[0.35, 'bate', 1.2]])
    return cena(X, {
      janela: j, salto: 1.6, entra: [0, 0.45], quadros: 15,
      atras(c, t) {
        caixa(c, 0, 0, W, H, 0, chao)
        raios(c, W * (v ? 0.5 : 0.62), H * 0.45, W * 1.3, 16, alfa(outra, 0.55), Math.floor(t * 4) * 0.03)
        reticula(c, 0, 0, W, H, 30, alfa(tinta, 0.3), (fx, fy) => cl(Math.hypot(fx - 0.6, fy - 0.45) * 1.5 - 0.42), 0.5)
      },
      borda(c, t, jj, u, parte) {
        if (parte === 'atras') {
          c.save()
          c.translate(14 * u, 16 * u)
          contornoJanela(c, jj, 22 * u)
          c.fillStyle = tinta
          c.fill()
          c.restore()
          contornoJanela(c, jj, 22 * u)
          c.fillStyle = '#ffffff'
          c.fill()
          return
        }
        c.save()
        contornoJanela(c, jj)
        c.strokeStyle = tinta
        c.lineWidth = 11 * u
        c.lineJoin = 'miter'
        c.stroke()
        contornoJanela(c, jj)
        c.clip()
        const b0 = caixaDaJanela(jj)
        const f0 = Math.max(0.32, 1 - pr(t, d + 0.1, 0.9))
        if (t >= d - 0.05) {
          c.translate(b0.x0, b0.y0)
          velozes(c, b0.x1 - b0.x0, b0.y1 - b0.y0, (b0.x1 - b0.x0) / 2, (b0.y1 - b0.y0) * 0.45, [(b0.x1 - b0.x0) * 0.5, (b0.y1 - b0.y0) * 0.54], t, alfa(tinta, 0.9 * f0), 46)
        }
        c.restore()
      },
      frente(c, t) {
        if (!P) return
        const u = mola(pr(t, d, 0.34), 2.6)
        if (u <= 0) return
        const pulsa = 1 + 0.025 * Math.sin(t * 9)
        c.save()
        c.translate(bx + bw / 2, by + bh / 2)
        c.rotate(-0.1)
        c.scale(u * pulsa, u * pulsa)
        const pinta = (f0: Path2D, w: number, h: number, cor: string, lw: number) => {
          c.save()
          c.translate(-w / 2, -h / 2)
          c.fillStyle = cor
          c.fill(f0)
          c.strokeStyle = tinta
          c.lineWidth = lw
          c.lineJoin = 'miter'
          c.stroke(f0)
          c.restore()
        }
        c.save()
        c.translate(14, 16)
        c.translate(-bw / 2, -bh / 2)
        c.fillStyle = tinta
        c.fill(fora)
        c.restore()
        pinta(fora, bw, bh, outra === chao ? luz : outra, 10)
        pinta(dentro, bw * 0.84, bh * 0.82, '#ffffff', 6)
        P.des(c, -P.w / 2, -P.h / 2, t)
        c.restore()
      },
      caixa: { x0: v ? 40 : 96, x1: bx + bw, y0: v ? by : 118, y1: by + bh },
    }, [nota && { p: girada(nota, -0.02), x: v ? 72 : 96, y: v ? 226 : 150 }], [[d, 'bate'], ...(P?.sons ?? [])], Math.max(P?.fim ?? 0, 0.9))
  },
  // a primeira página de um jornal: a imagem é a foto
  xj(X, f) {
    const { v, e } = X
    const { h: H } = X.Q
    const P = noPapel(X)
    const [papel, tinta] = [P.k.cores.fundo, P.k.cores.tinta]
    const fundo = fundoDoKit(X)
    const pg = v ? { x: 40, y: 190, w: 1000, h: H } : { x: 130, y: 70, w: 1660, h: H + 60 }
    const m = 56
    const M = titulo(P, noVazio(X, 'rotulo', f.rotulo, fixaNo('Notícia', X.idioma)), { d: 0.3, px: v ? 108 : 104, larg: pg.w - m * 2, linhas: 1, alinha: 'centro', quando: null, cor: tinta, enf: '' })!
    const yT = pg.y + 34 + M.h + 34
    const larg = v ? pg.w - m * 2 : 760
    const T = titulo(P, f.titulo, { d: 0.55, px: v ? 100 : 96, larg, linhas: v ? 3 : 4, cor: tinta })
    const j: Janela = v ? { x: pg.x + m, y: yT + (T?.h ?? 0) + 34, w: pg.w - m * 2, h: Math.max(420, 1330 - yT - (T?.h ?? 0) - 34), r: 0 } : { x: 990, y: yT + 6, w: 740, h: 860 - yT, r: 0 }
    const L = corpo(P, f.texto, { d: Math.max(0.9, (T?.fim ?? 0) - 0.1), px: 34 * e, larg: v ? larg : 760, linhas: 3, cor: mistura(tinta, papel, 0.22) })
    const yL = v ? j.y + j.h + 26 : yT + (T?.h ?? 0) + 26
    const linhas = (c: C, x: number, y: number, w: number, ate: number, cols: number) => {
      const g = 34
      const cw = (w - g * (cols - 1)) / cols
      for (let k = 0; k < cols; k++) for (let i = 0; y + i * 25 < ate; i++) caixa(c, x + k * (cw + g), y + i * 25, cw * (i % 6 === 5 ? 0.55 : 0.94 + acaso(X.n + i * 3 + k) * 0.06), 9, 0, alfa(tinta, 0.2))
    }
    return cena(X, {
      janela: j, salto: 0,
      atras(c, t) {
        fundo(c, t)
        // as páginas de trás e a da frente sobem uma depois da outra
        ;[[0.06, 40, 0.1], [-0.05, 24, 0.04], [0, 0, 0]].forEach(([g, dy, d], i) => {
          const u = freia(pr(t, d, 0.65))
          c.save()
          c.translate(pg.x + pg.w / 2, pg.y + pg.h / 2 + dy + (1 - u) * H)
          c.rotate(g * u)
          sombra(c, 'rgba(0,0,0,.4)', 46, 0, 14)
          caixa(c, -pg.w / 2, -pg.h / 2, pg.w, pg.h, 2, i < 2 ? mistura(papel, '#8c8372', 0.22 - i * 0.08) : papel)
          semSombra(c)
          if (i === 2) {
            c.translate(-pg.x - pg.w / 2, -pg.y - pg.h / 2)
            c.beginPath()
            c.rect(pg.x, pg.y, pg.w, pg.h)
            c.clip()
            texturizar(c, 'papel', pg.x, pg.y, pg.w, pg.h, 0.8)
            M.des(c, pg.x + (pg.w - M.w) / 2, pg.y + 30, t)
            const u2 = freia(pr(t, 0.45, 0.6))
            caixa(c, pg.x + m, pg.y + 26, (pg.w - m * 2) * u2, 4, 0, tinta)
            caixa(c, pg.x + m, yT - 26, (pg.w - m * 2) * u2, 8, 0, tinta)
            caixa(c, pg.x + m, yT - 14, (pg.w - m * 2) * u2, 2.5, 0, tinta)
            linhas(c, pg.x + m, yL + (L ? L.h + 30 : 10), v ? pg.w - m * 2 : 760, H + 20, 2)
            if (!v) linhas(c, j.x, j.y + j.h + 34, j.w, H + 20, 2)
          }
          c.restore()
        })
      },
      borda(c, t, jj, u, parte) {
        if (parte === 'atras') return
        contornoJanela(c, jj)
        c.strokeStyle = tinta
        c.lineWidth = 5 * u
        c.stroke()
        // a foto chega impressa em pontos e vai ficando nítida
        const k = 0.9 * (1 - pr(t, 0.5, 0.7)) + 0.12
        c.save()
        contornoJanela(c, jj)
        c.clip()
        trama(c, 'reticula', jj.x, jj.y, jj.w, jj.h, '#ffffff', k * u)
        c.restore()
      },
    }, [T && { p: T, x: pg.x + m, y: yT }, L && { p: L, x: pg.x + m, y: yL }], [[0.02, 'entra'], [0.12, 'entra', 1.2]])
  },
  // as barras do cinema fecham, a imagem chega devagar e o título abre
  xk(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const N = noEscuro(X)
    const barra = H * (v ? 0.13 : 0.125)
    const T = titulo(N, f.titulo, { d: 0.6, px: v ? 108 : 112, larg: W * 0.84, linhas: v || semMarcas(f.titulo).length > 34 ? 2 : 1, alinha: 'centro', ent: 'abre', esp: 0.1, min: 0.45 })
    const S = miudo(N, f.subtitulo, { d: Math.max(1.1, (T?.fim ?? 0) - 0.3), px: 36 * e, larg: W * 0.8, linhas: 2, alinha: 'centro', cor: legivel(N.c.realce, NOITE, 6), esp: 0.12, caixa: true })
    const p = pilha([T, 22 * e, S], 'centro')
    const onde = (R: Rosto, h: number, min = 0.55) => sobRosto(R, h, { v, H, de: H * (v ? 0.64 : 0.6), ate: barra + 44, min })
    // (deitado, com o rosto tomando a tela, só o título cabe entre ele e a legenda)
    const lugar = (R: Rosto): [number, number, typeof p] => {
      const [y, k] = onde(R, p.h)
      return v || !T || !S || y + p.h * k <= FIM_TEXTO ? [y, k, p] : [...onde(R, T.h, 0.42), T]
    }
    const perto = (t: number) => 1 + 0.045 * freia(pr(t, 0, 0.9)) + 0.018 * t
    return cena(X, {
      janela: null, junto: true,
      zoom: perto,
      // (deitado, com o rosto muito perto da câmera, ele sobe: o texto e a legenda cabem embaixo dele)
      treme: (t, R) => [0, v || !R.achou ? 0 : Math.min(0, H * 0.66 - R.y - (perto(t) * R.h) / 2)],
      caixa: (R) => {
        const [y, k, q] = lugar(R)
        return { x0: (W - q.w * k) / 2, x1: (W + q.w * k) / 2, y0: y, y1: y + q.h * k }
      },
      frente(c, t, _j, R) {
        const u = freia(pr(t, 0, 0.7))
        vinheta(c, W, H, W / 2, H * 0.42, 0.62 * u, NOITE)
        const [y, k0, q] = lugar(R)
        c.fillStyle = degrade(c, 0, y - 200, 0, H - barra, [alfa(NOITE, 0), alfa(NOITE, 0.78 * u)])
        c.fillRect(0, y - 200, W, H - y + 200)
        // a luz que vaza pela lente
        c.save()
        c.globalCompositeOperation = 'screen'
        const k = pr(t, 0.2, 2.6)
        mancha(c, W * (1.14 - k * 0.24), H * 0.2, W * 0.42, mistura(N.k.cores.destaque, '#ffb066', 0.45), 0.3 * Math.sin(Math.PI * cl(k)))
        mancha(c, W * (-0.14 + k * 0.2), H * 0.75, W * 0.36, N.k.cores.destaque2, 0.2 * Math.sin(Math.PI * cl(k)))
        c.restore()
        poeira(c, W, H, t, '#ffffff', 18, X.n, 4)
        caixa(c, 0, -2, W, barra * u + 2, 0, '#000000')
        caixa(c, 0, H - barra * u, W, barra * u + 2, 0, '#000000')
        const L = W * 0.12 * freia(pr(t, 0.5, 0.8))
        caixa(c, W / 2 - L, y - 28 * e, L * 2, 3, 0, N.c.realce)
        c.save()
        c.translate((W - q.w * k0) / 2, y)
        c.scale(k0, k0)
        q.des(c, 0, 0, t)
        c.restore()
      },
    }, [], [[0.05, 'bate', 0.7], ...p.sons], p.fim)
  },
  // o mito de um lado, a verdade do outro
  xo(X, f) {
    const { v, e } = X
    const { h: H } = X.Q
    const j: Janela = v ? { x: 72, y: 214, w: 936, h: 610, r: cantoDe(X) } : { x: 660, y: 124, w: 600, h: 742, r: cantoDe(X) }
    const B = base(X, j)
    const larg = v ? 936 : 500 - largaMoldura(X)
    const topo = 872 + largaMoldura(X, true)
    const lado = (rot: string | undefined, tx: string | undefined, certo: boolean, d0: number) => {
      const d = Math.min(hora(X, rot, d0, 0.12, 0.25), hora(X, tx, d0, 0.12, 0.25))
      const tom = certo ? ('destaque' as const) : ('fundo' as const)
      const Y = noTom(X, tom)
      const m = marcador(Y, 0, { d: d + 0.12, tipo: certo ? 'check' : 'xis', lado: 58, cor: certo ? undefined : Y.c.realce2 })
      const r = titulo(Y, rot, { d: d + 0.12, px: (v ? 52 : 46) * e, larg: larg - m.w - 110 * e, linhas: 1, ate: 2 })
      const t = corpo(Y, tx, { d: d + 0.24, px: (v ? 44 : 42) * e, larg: larg - 90 * e, linhas: v ? 3 : 6, peso: Math.max(500, X.k.pesos.texto) })
      return { d, p: cabe(cartao(X, pilha([fila([m, 18 * e, r]), 18 * e, t]), { d, tom, porte: 'medio', larg, n: certo ? 3 : 1 }), larg, v ? 300 : 640) }
    }
    const nao = lado(noVazio(X, 'rotulo', f.rotulo, fixaNo('Mito', X.idioma)), f.texto, false, 0.35)
    const sim = lado(noVazio(X, 'rotulo2', f.rotulo2, fixaNo('Verdade', X.idioma)), f.texto2, true, Math.max(1.25, nao.p.fim + 0.15))
    const mito: Peca = {
      ...nao.p,
      des(c, x, y, t) {
        // (quando a verdade chega, o mito se apaga)
        const u = vai(pr(t, sim.d, 0.4))
        c.save()
        c.globalAlpha *= 1 - 0.55 * u
        c.translate(x + nao.p.w / 2, y + nao.p.h / 2)
        c.scale(1 - 0.05 * u, 1 - 0.05 * u)
        nao.p.des(c, -nao.p.w / 2, -nao.p.h / 2, t)
        c.restore()
      },
    }
    const verdade = surge(sim.p, sim.d, 0.45)
    const y0 = (p: Peca) => Math.max(110, 124 + (742 - p.h) / 2)
    const enf = soltas(X, v ? [[110, 170, 30], [985, 850, 36]] : [[600, 180, 36], [1320, 830, 42], [1300, 170, 28]], 0.6)
    return cena(X, {
      ...B,
      atras(c, t, jj, R) {
        B.atras!(c, t, jj, R)
        enf(c, t)
        const [cx, cy] = v ? [540, 1300] : [1570, 495]
        const o = pr(t, sim.d, 0.9)
        if (o > 0 && o < 1)
          for (let i = 0; i < 2; i++) {
            c.beginPath()
            c.arc(cx, cy, 160 + (520 + i * 200) * freia(o), 0, 7)
            c.strokeStyle = alfa(X.c.realce, 0.6 * (1 - o))
            c.lineWidth = 14 * (1 - o)
            c.stroke()
          }
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.7)
        const [cx, cy] = v ? [540, 1250] : [1570, 420]
        estouro(c, cx, cy, t - sim.d - 0.05, [X.k.cores.destaque, X.k.cores.destaque2, X.k.cores.extra], 34, X.n, 0.8)
      },
    }, v
      ? [{ p: mito, x: 72, y: topo }, { p: verdade, x: 72, y: Math.min(1500 - sim.p.h, topo + nao.p.h + 26) }]
      : [{ p: mito, x: 96, y: Math.min(H - 220 - nao.p.h, y0(nao.p)) }, { p: verdade, x: 1920 - 96 - sim.p.w, y: Math.min(H - 220 - sim.p.h, y0(sim.p)) }], [[sim.d, 'certo'], [nao.d, 'alerta', 0.9]])
  },
  // a frase enorme, com quem fala numa janela em pé
  xi(X, f) {
    const { v, e } = X
    const { h: H } = X.Q
    const j: Janela = v ? { x: 300, y: 214, w: 480, h: 560, r: 240 } : { x: 120, y: 116, w: 480, h: 700, r: 240 }
    const fundo = fundoDoKit(X)
    const Y: Ctx = { ...X, solto: false }
    const [a, b] = vivas(X)
    const larg = v ? 936 : 1090
    const d = 0.45
    const T = titulo(Y, f.texto, { d, px: v ? 100 : 118, larg: larg - (pedePlaca(X) ? 90 * e : 0), linhas: v ? 5 : 5, alinha: v ? 'centro' : 'esq', min: 0.45 })
    const S = f.nome ? fila([!v && peca(70 * e, 6, d + 0.9, (c, x, y, t) => caixa(c, x, y, 70 * e * freia(pr(t, d + 0.5, 0.5)), 6, 3, b)), 22 * e, miudo(Y, f.nome, { d: d + 0.6, px: 38 * e, larg: 700, linhas: 1, cor: Y.c.tinta, quando: null })]) : null
    const q = pilha([T, 34 * e, S], v ? 'centro' : 'esq')
    const p = cabe(pedePlaca(X) ? cartao(X, q, { d: d - 0.1, porte: 'medio', al: v ? 'centro' : 'esq' }) : comVeu(X, q, 0.7), larg, v ? 600 : 700)
    const pos = { x: v ? (1080 - p.w) / 2 : 720, y: v ? 850 : Math.max(130, (H - 100 - p.h) / 2) }
    return cena(X, {
      janela: j, alto: 0.44, perto: 0.42,
      atras(c, t) {
        fundo(c, t)
        // as pílulas de trás
        ;[[34, b, 0.3], [-30, a, 0.2]].forEach(([dx, cor, d0]) => {
          const u = mola(pr(t, d0 as number, 0.6), 1.5)
          if (u > 0) caixa(c, j.x + (dx as number) * u, j.y + 26 * u * ((dx as number) > 0 ? 1 : -1), j.w, j.h, j.r, cor as string)
        })
      },
      borda(c, _t, jj, u, parte) {
        if (parte !== 'atras') return
        c.save()
        sombra(c, 'rgba(0,0,0,.4)', 50, 0, 20)
        contornoJanela(c, jj, 11 * u)
        c.fillStyle = X.c.escuro ? '#ffffff' : X.k.cores.tinta
        c.fill()
        c.restore()
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.8)
        // as aspas, num disco preso na borda da janela
        const u = mola(pr(t, 0.4, 0.5), 2)
        if (u <= 0) return
        c.save()
        c.translate(v ? j.x + j.w - 66 : j.x + j.w - 58, j.y + j.h - 74)
        c.scale(u, u)
        sombra(c, 'rgba(0,0,0,.35)', 26, 0, 10)
        disco(c, 0, 0, 74, X.k.cores.destaque)
        semSombra(c)
        aspas(c, 0, 20, 62, X.c.sobre)
        c.restore()
      },
    }, [{ p, ...pos }], [[0.4, 'bate', 1.1]])
  },
  // uma linha que dispara para cima, passando por trás da imagem
  xy(X, f) {
    const { v, e } = X
    const { w: W, h: H } = X.Q
    const j: Janela = v ? { x: 72, y: 214, w: 640, h: 700, r: cantoDe(X) } : { x: 110, y: 124, w: 780, h: 720, r: cantoDe(X) }
    const B = base(X, j)
    const Y: Ctx = { ...X, solto: false }
    const [a, b] = vivas(X)
    const larg = v ? 936 : 830
    const N = numero(Y, f.numero, { d: 0.6, px: v ? 280 : 270, larg, cor: Y.c.tinta })
    const T = titulo(Y, f.titulo, { d: 0.45, px: v ? 62 : 58, larg, linhas: 2 })
    const S = corpo(Y, f.legenda, { d: 1.05, px: 40 * e, larg, linhas: 2, cor: Y.c.suave })
    const q = pilha([T, 6 * e, N, 4 * e, S])
    const p = cabe(pedePlaca(X) ? cartao(X, q, { d: 0.4, porte: 'medio' }) : comVeu(X, q, 0.72), larg, v ? 500 - largaMoldura(X, true) : 470)
    const pos = v ? { x: 72, y: 980 + largaMoldura(X, true) } : { x: 990, y: 866 - p.h }
    const ps = curvaPor(v ? [[-60, 1290], [180, 1190], [420, 1010], [640, 930], [800, 640], [960, 300]] : [[-60, 960], [320, 900], [700, 760], [1040, 560], [1380, 430], [1610, 300], [1800, 110]], 16)
    const colunas = v ? 9 : 14
    return cena(X, {
      ...B,
      atras(c, t, jj, R) {
        B.atras!(c, t, jj, R)
        // colunas que crescem ao fundo
        for (let i = 0; i < colunas; i++) {
          const u = freia(pr(t, 0.2 + i * 0.045, 0.7))
          const w = W / colunas
          const h = H * (0.08 + 0.62 * (i / (colunas - 1)) ** 1.8 + acaso(X.n + i) * 0.05) * u
          c.fillStyle = degrade(c, 0, H - h, 0, H, [alfa(i % 2 ? a : b, X.c.escuro ? 0.26 : 0.22), alfa(i % 2 ? a : b, 0.03)])
          rr(c, i * w + 8, H - h, w - 16, h + 30, 14)
          c.fill()
        }
        const k = vai(pr(t, 0.35, 0.95))
        if (k <= 0) return
        c.save()
        c.lineCap = c.lineJoin = 'round'
        sombra(c, alfa(a, 0.75), 40)
        c.strokeStyle = degrade(c, 0, H, W, 0, [b, a])
        c.lineWidth = 26
        linhaAte(c, ps, k)
        c.stroke()
        semSombra(c)
        c.strokeStyle = 'rgba(255,255,255,.6)'
        c.lineWidth = 6
        linhaAte(c, ps, k)
        c.stroke()
        const [x1, y1] = pontoEm(ps, k)
        const [x0, y0] = pontoEm(ps, Math.max(0, k - 0.02))
        const g = Math.atan2(y1 - y0, x1 - x0)
        const pulsa = k >= 1 ? 1 + 0.06 * Math.sin(t * 7) : 1
        c.translate(x1, y1)
        c.rotate(g)
        c.scale(pulsa, pulsa)
        c.beginPath()
        c.moveTo(74, 0)
        c.lineTo(-26, -58)
        c.lineTo(-4, 0)
        c.lineTo(-26, 58)
        c.closePath()
        sombra(c, alfa(a, 0.75), 30)
        c.fillStyle = a
        c.fill()
        c.restore()
      },
      frente(c, t, jj) {
        reflexo(c, jj, t, 0.7)
        const [x, y] = ps[ps.length - 1]
        faiscas(c, [[x - 120, y - 20, 30], [x + 40, y + 110, 22], [x - 40, y + 90, 16]], X.k.cores.extra, t, 1.3)
      },
    }, [{ p, ...pos }], [[0.4, 'sobe'], [1.3, 'fim']])
  },
}
let desenhoCoracao: Path2D | null = null
const coracao = () => (desenhoCoracao ??= new Path2D('M12 20.4S3.4 15.4 3.4 9.4A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 8.6 2.6c0 6-8.6 11-8.6 11z'))
