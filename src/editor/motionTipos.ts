// Os tipos de motion: cada um arruma as peças do kit (motionPecas.ts) com os textos da pessoa. Nenhum tem cor nem letra própria: o
// visual vem todo do kit, e por isso qualquer kit (os prontos e os que a IA cria) tem todos os tipos.
import { alfa, contraste, legivel, mistura, vazada, type Arranjo } from '../core/kits'
import { chaveDito, moUmaPalavra, type Campos, type CenaId, type TplId } from '../core/motion'
import { CENA_IDS } from '../core/motionCena'
import { fixaNo } from '../core/palavrasFixas'
import { original } from '../core/telaIdiomas'
import { acaso, caixa, chega, cl, cursor, degrade, disco, freia, icone, inclinada, linhaAte, mancha, mola, pontoEm, pr, rasgado, risco, rr, vai, volta, type C, type NomeIcone } from './motionBase'
import { lettering, telaCheia } from './motionLetras'
import { escalaDe } from './motionEstilo'
import { estiloDe } from './motionEstilos'
import { anel, barra, colunas, comecoDados, curva, fracao, horaDados, lerDados, numero, type Dado } from './motionGraficos'
import {
  avatar, camadas, cartao, corpo, ditoEm, emCima, estrelas, fila, forma, hora, icon, marcador, miudo, movida, naCaixa, naHora, peca, pilha, selo, sobraPlaca, surge, texto, tiras, titulo, vazio, type Alinha, type Peca, type Som,
} from './motionPecas'
import { fita, type OpPlaca } from './motionPlacas'
import { CENAS } from './motionCenasTipos'
import { fixa, noTom, noVazio, semMarcas, semPlaca, sombra, type Ctx, type OpTexto, type Tom } from './motionEscrita'

/** Onde cada tipo entra: h e v do quadro deitado; em pé, ele fica no meio, em cima ou embaixo. */
export interface Lugar {
  h: Alinha
  v: 'topo' | 'meio' | 'base'
  /** Em pé. */
  p?: 'topo' | 'meio' | 'base'
  /** Pode passar da largura das laterais (fica embaixo, ao centro). */
  largo?: boolean
}
type Monta = (X: Ctx, f: Campos, dur: number) => Peca
/** Anda de ponto em ponto, chegando em cada valor na hora dele: [quando, valor]. */
const aosPoucos = (t: number, ps: [number, number][], L = 0.45) => ps.reduce((s, [q, v], i) => s + (v - (i ? ps[i - 1][1] : 0)) * vai(pr(t, q - L, L)), 0)
const linhasDe = (s: string | undefined, max = 6) => String(s ?? '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, max)

// ---------- arranjos que se repetem ----------
interface OpBloco {
  selo?: string
  titulo?: string
  px?: number
  linhas?: number
  enf?: string
  texto?: string
  pxT?: number
  linhasT?: number
  larg?: number
  d?: number
  /** O que vem ao lado do título (um ícone, um avatar). */
  ao?: (d: number, X: Ctx) => Peca | null
  /** O que vem embaixo de tudo. */
  pe?: (d: number, X: Ctx, larg: number) => Peca | null
  /** Sempre numa placa só. */
  junto?: boolean
  tom?: Tom
  tomSelo?: 'destaque' | 'destaque2'
  placa?: Partial<OpPlaca>
  /** O nome da janela, sem rótulo (kit de janelas). */
  janela?: string
  /** Um fio entre o título e o texto. */
  fio?: boolean
}
/** Rótulo, título, texto e o que mais houver: numa placa só ou, nos kits de tiras, o título nas tiras e o resto numa placa embaixo. */
function bloco(X: Ctx, o: OpBloco): Peca {
  const { k, e } = X
  const d = o.d ?? 0
  const larg = o.larg ?? X.L
  const px = (o.px ?? 68) * e
  if (k.tiras && !o.junto && !X.nu && o.titulo) {
    // (aqui o rótulo fica direto sobre o vídeo: os que não têm fundo viram uma caixa)
    const semFundo = k.selo === 'linha' || k.selo === 'colchete' || k.selo === 'rabisco'
    const s = selo({ ...X, solto: true, k: semFundo ? { ...k, selo: 'caixa' } : k }, o.selo, d, o.tomSelo)
    const T = tiras(X, o.titulo, { d: d + (s ? 0.12 : 0), px: px * 1.1, larg, linhas: o.linhas, enf: o.enf })
    const Y = noTom(X, X.p === 'papel' ? 'fundo' : 'fundo')
    const resto = pilha([corpo(Y, o.texto, { d: T.fim - 0.1, larg: Math.min(larg - 70 * e, 560 * e), px: (o.pxT ?? 34) * e, linhas: o.linhasT }), 18 * e, o.pe?.(T.fim, Y, larg - 90 * e)])
    const baixo = resto.h ? cartao(X, resto, { d: T.fim - 0.22, porte: 'medio', n: 7, giro: X.p === 'papel' ? 0.008 : undefined }) : null
    const ic = o.ao?.(d + 0.1, X)
    const corpoTudo = pilha([s && { ...movida(s, 14 * e, 0), alta: true }, X.p === 'papel' ? -7 * e : 10 * e, T, X.p === 'papel' ? -3 * e : 10 * e, baixo && movida({ ...baixo, w: baixo.w + 26 * e }, 26 * e, 0)])
    return ic ? fila([ic, 18 * e, corpoTudo], 'topo') : corpoTudo
  }
  const tom = o.tom ?? 'fundo'
  const Y = noTom(X, tom)
  const [, fh] = o.placa?.pad ?? [0, 48 * e]
  const dentro = larg - fh * 2
  const ic = o.ao?.(d + 0.22, Y)
  const lt = dentro - (ic ? ic.w + 24 * e : 0)
  const barraTit = X.p === 'janela' ? o.selo || o.janela || 'nota.txt' : undefined
  const s = X.p === 'janela' ? null : selo(Y, o.selo, d + 0.2, o.tomSelo)
  const T = titulo(Y, o.titulo, { d: d + (s ? 0.32 : 0.24), px, larg: lt, linhas: o.linhas ?? 3, enf: o.enf })
  const dt = (T?.fim ?? d + 0.4) - 0.25
  const P = corpo(Y, o.texto, { d: dt, larg: ic && !T ? lt : dentro, px: (o.pxT ?? 36) * e, linhas: o.linhasT })
  const cab = pilha([s, 14 * e, T])
  const topo = ic ? fila([ic, 24 * e, cab.h ? cab : P], cab.h && cab.h > ic.h * 1.5 ? 'topo' : 'meio') : cab
  const wi = Math.max(topo.w, P?.w ?? 0)
  // (o fio vem com o texto que ele separa)
  const df = P?.ini != null ? Math.max(dt, P.ini - 0.15) : dt
  const fio = o.fio && T && P ? deLado(naHora(X, peca(wi, 3, df + 0.4, (c, x, y, t) => caixa(c, x, y, (k.grafico === 'fino' ? wi : 64 * e) * freia(pr(t, df, 0.5)), k.grafico === 'fino' ? 1.6 : 5, k.raio ? 3 : 0, k.grafico === 'fino' ? Y.c.fio : Y.c.realce)), df)) : null
  const dp = Math.max(P?.fim ?? 0, T?.fim ?? 0) - 0.15
  const pe = o.pe?.(dp, Y, Math.max(wi, Math.min(dentro, 380 * e)))
  return cartao(X, pilha([topo, 18 * e, fio, 16 * e, ic && !cab.h ? null : P, 24 * e, pe && (pe.ini == null ? naHora(X, pe, dp) : pe)], X.p === 'nada' ? 'esq' : 'esq'), { d, tom, barra: barraTit, ...o.placa })
}
/** Um fio que começa na esquerda (na direita, junto de um texto em árabe). */
const deLado = (p: Peca): Peca => ({ ...p, vira: true })
/** Uma lista: o título e os itens, numa placa só ou cada item na dele. */
function lista(X: Ctx, tit: string | undefined, itens: string[], tipo: 'ponto' | 'num' | 'check', o: { passo?: number; item?: (Y: Ctx, i: number, d: number) => Peca | null; ligados?: boolean } = {}): Peca {
  const { k, e } = X
  const passo = o.passo ?? 0.2
  const larg = X.L
  if (k.soltos && !X.nu) {
    const papel = X.p === 'papel'
    const tomT: Tom = papel ? 'tinta' : X.p === 'faixa' ? 'destaque' : X.p === 'contorno' ? 'tinta' : 'fundo'
    const YT = noTom(X, tomT)
    const T = titulo(YT, tit, { d: 0.14, px: 50 * e, larg: larg - 100 * e, linhas: 2 })
    const cab = T && cartao(X, T, { d: 0, tom: tomT, porte: 'fino', pad: [15 * e, 32 * e], giro: papel ? -0.014 : X.p === 'contorno' ? -0.018 : undefined })
    const d0 = T ? 0.34 : 0
    const monta = (igual: number) =>
      itens.map((s, i) => {
        const d = hora(X, s, d0 + i * passo, 0.14, d0)
        const tom: Tom = X.p === 'contorno' ? (['fundo', 'destaque2', 'extra', 'fundo', 'destaque2'] as Tom[])[i % 5] : 'fundo'
        const Y = noTom(X, tom)
        // (o marcador da cor do template pode sumir numa placa de outra cor)
        const some = X.p === 'contorno' && !!estiloDe(k.placa) && contraste(X.c.realce, Y.c.fundo) < 2.2
        const m = marcador(X.p === 'contorno' ? X : Y, i, { d: d + 0.12, tipo: X.p === 'faixa' && tipo === 'ponto' ? 'num' : tipo, lado: 46, cor: some ? Y.c.tinta : undefined })
        const extra = o.item?.(Y, i, d + 0.2)
        const p = corpo(Y, s, { d: d + 0.14, px: (papel || X.p === 'faixa' ? 40 : 36) * e, larg: larg - 150 * e - (extra ? extra.w + 20 * e : 0), linhas: 2, peso: X.p === 'solida' ? 500 : undefined })
        const linha = fila([m, 18 * e, p, 22 * e, extra])
        return cartao(X, linha, { d, tom, porte: 'fino', n: i + 2, larg: igual, pad: [(papel ? 11 : 15) * e, 24 * e], giro: papel ? (acaso(X.n + i * 3) - 0.5) * 0.024 : X.p === 'contorno' ? (i % 2 ? 0.008 : -0.008) : undefined })
      })
    let ps = monta(0)
    if (X.p === 'solida' || X.p === 'faixa') ps = monta(Math.max(...ps.map((p) => p.w), cab && X.p === 'solida' ? cab.w : 0))
    return pilha([cab, (papel ? 2 : 14) * e, ...ps.flatMap((p, i) => [movida(papel ? { ...p, w: p.w + (i % 2 ? 18 * e : 0) } : p, papel && i % 2 ? 18 * e : X.p === 'faixa' ? -i * 5 * e : 0, 0), (papel ? 3 : X.p === 'contorno' ? 16 : 11) * e])])
  }
  const Y = X
  const barraTit = X.p === 'janela' ? 'lista.txt' : undefined
  const T = titulo(Y, tit, { d: 0.24, px: 54 * e, larg: larg - 96 * e, linhas: 2 })
  const d0 = Math.min(0.75, (T?.fim ?? 0.4) - 0.2)
  const dentro = larg - 96 * e
  const vao = (o.ligados ? 26 : 20) * e
  const ds = itens.map((s, i) => hora(X, s, d0 + i * passo, 0.1, T ? 0.3 : 0.2))
  const ls = itens.map((s, i) => {
    const d = ds[i]
    const m = marcador(Y, i, { d, tipo, lado: o.ligados ? 52 : 44 })
    const extra = o.item?.(Y, i, d + 0.1)
    const p = corpo(Y, s, { d: d + 0.06, px: 37 * e, larg: dentro - 74 * e - (extra ? extra.w + 20 * e : 0), linhas: 2 })
    return fila([naCaixa(m, Math.max(m.w, (o.ligados ? 52 : 44) * e), m.h, 'esq'), 20 * e, p, 22 * e, extra])
  })
  const w = Math.max(T?.w ?? 0, ...ls.map((p) => p.w))
  // o fio entre um item e outro, nos kits de linhas finas
  const fios = X.p === 'linhas' || X.p === 'tecnica'
  // (junto com a fala, o que liga um item ao outro vem com o segundo)
  const df = (i: number) => (X.dito ? ds[i + 1] - 0.1 : d0 + i * passo + 0.1)
  const corpoL = pilha(ls.flatMap((p, i) => [p, vao * 0.8, fios && i < ls.length - 1 ? naHora(X, peca(w, 1.4, 0, (c, x, y, t) => caixa(c, x, y, w * freia(pr(t, df(i), 0.5)), 1.4, 0, Y.c.fio)), df(i)) : null, vao * 0.8].filter((_, j) => j !== 3 || i < ls.length - 1)))
  let conteudo: Peca = corpoL
  if (o.ligados && !fios) {
    // a linha que liga os números
    const lado = 52 * e
    let y0 = 0
    const ys = ls.map((p) => {
      const y = y0 + p.h / 2
      y0 += p.h + vao * 0.8 * (1)
      return y
    })
    const liga = peca(lado, corpoL.h, 0, (c, x, y, t) => {
      c.save()
      c.strokeStyle = k.grafico === 'rabisco' ? alfa(Y.c.tinta, 0.5) : Y.c.fio
      c.lineWidth = k.grafico === 'fino' ? 1.6 : 4
      ys.slice(1).forEach((b, i) => {
        const u = vai(pr(t, X.dito ? ds[i + 1] - 0.2 : d0 + (i + 0.5) * passo, 0.3))
        const a = ys[i] + lado * 0.6
        if (u > 0 && b - lado * 0.6 > a) {
          c.beginPath()
          c.moveTo(x + lado / 2, y + a)
          c.lineTo(x + lado / 2, y + a + (b - lado * 0.6 - a) * u)
          c.stroke()
        }
      })
      c.restore()
    })
    conteudo = camadas([corpoL.dir ? movida(liga, corpoL.w - lado, 0) : liga, corpoL], corpoL.w, corpoL.h)
  }
  const dt = X.dito && ds.length ? Math.max(0.45, ds[0] - 0.2) : 0.45
  const fioT = T && X.p !== 'janela' ? deLado(naHora(X, peca(w, 3, X.dito ? dt + 0.5 : 0.8, (c, x, y, t) => caixa(c, x, y, (fios || k.grafico === 'fino' ? w : 60 * e) * freia(pr(t, dt, 0.5)), fios || k.grafico === 'fino' ? 1.8 : 5, k.raio ? 3 : 0, fios || k.grafico === 'fino' ? Y.c.fio : Y.c.realce)), dt)) : null
  return cartao(X, pilha([T, 18 * e, fioT, 26 * e, conteudo]), { d: 0, barra: barraTit })
}
/** A cor da placa do "depois" na comparação. */
const tomBom = (placa: Arranjo): Tom => (placa === 'solida' ? 'tinta' : ['vidro', 'degrade', 'tecnica', 'nada', 'linhas'].includes(placa) ? 'fundo' : 'destaque')
/** O sinal que divide duas partes (×, +, =) numa bolinha do kit. */
function sinal(X: Ctx, z: 'mais' | 'igual' | 'seta' | 'vs', L: number, d: number): Peca {
  const { k, c: K } = X
  const solto = X.p === 'nada' || X.nu
  // (entre as duas placas da comparação ele tem outra cor: a de uma delas já é o destaque)
  const tom: Tom = z === 'vs' && !tomBom(X.p).startsWith('fundo') && X.p !== 'solida' ? (X.p === 'papel' || X.p === 'listras' ? 'tinta' : 'destaque2') : z === 'vs' && X.p === 'linhas' ? 'tinta' : 'destaque'
  const Z = noTom(X, tom).c
  const [cheia, em] = [Z.fundo, vazada(k.placa) ? emCima(X, tom === 'destaque2' ? tom : 'destaque') : Z.tinta]
  const vs = z === 'vs' ? fixa(X, 'VS', k.enfase === 'italico' ? fixaNo('ou', X.idioma) : 'VS') : ''
  if (z === 'vs' && !vs.trim()) return vazio(L, L)
  const p = z === 'vs' ? texto(solto ? semPlaca(X) : X, vs, { papel: 'titulo', px: L * (solto ? 0.6 : 0.5), larg: L * 2, linhas: 1, d: d + 0.1, cor: solto ? K.realce : em, ent: 'sobe', ital: k.enfase === 'italico', esp: 0 }) : null
  return surge(peca(L, L, d + 0.4, (c, x, y, t) => {
    const [cx, cy] = [x + L / 2, y + L / 2]
    if (!solto) {
      if (forma(c, X, cx - L * 0.44, cy - L * 0.44, L * 0.88, L * 0.88, { tipo: 'disco', tom, r: L * 0.44, n: 5 })) {
        // (o material do estilo)
      } else if (X.p === 'contorno' || X.p === 'janela' || X.p === 'papel' || X.p === 'tecnica') {
        const q = L * 0.86
        if (k.traco >= 4) caixa(c, cx - q / 2 + 5, cy - q / 2 + 5, q, q, k.raio * 0.5, k.cores.tinta)
        caixa(c, cx - q / 2, cy - q / 2, q, q, X.p === 'contorno' ? k.raio * 0.5 : 0, cheia)
        if (k.traco >= 4) {
          rr(c, cx - q / 2, cy - q / 2, q, q, X.p === 'contorno' ? k.raio * 0.5 : 0)
          c.strokeStyle = k.cores.tinta
          c.lineWidth = k.traco * 0.8
          c.stroke()
        }
      } else {
        c.save()
        sombra(c, 'rgba(0,0,0,.3)', 18, 0, 6)
        disco(c, cx, cy, L * 0.44, cheia)
        c.restore()
      }
    } else if (z !== 'vs') {
      c.save()
      sombra(c, 'rgba(0,0,0,.5)', 14)
      icone(c, z, cx, cy, L * 0.86, K.realce, 1.7)
      c.restore()
    }
    if (p) p.des(c, cx - p.w / 2, cy - p.h / 2, t)
    else if (!solto && z !== 'vs') icone(c, z, cx, cy, L * 0.62, em, k.grafico === 'blocos' ? 3.2 : 2.6)
  }), d)
}
/** Um botão do kit, que afunda quando o cursor clica. */
function botao(X: Ctx, s: string, o: { d: number; px?: number; clica?: number; ic?: NomeIcone; tom?: Tom; larg?: number }): Peca {
  const { k, e } = X
  const tom = o.tom ?? (X.p === 'nada' ? 'destaque' : 'destaque')
  const Y: Ctx = { ...noTom(X, tom), solto: false }
  const px = (o.px ?? 46) * e
  const p = texto(Y, s, { papel: X.p === 'linhas' || X.p === 'nada' ? 'detalhe' : 'titulo', px: X.p === 'linhas' || X.p === 'nada' ? px * 0.72 : px, larg: (o.larg ?? X.L) - 90 * e, linhas: 1, d: o.d + 0.16, ent: 'sobe', esp: X.p === 'nada' ? 0.14 : undefined, caixa: X.p === 'nada' || X.p === 'faixa' || (k.caixa && X.p !== 'papel') || undefined })!
  const ic = o.ic ? icon(Y, o.ic, px * 0.95, o.d + 0.2, Y.c.tinta) : null
  const dentro = fila([ic, 14 * e, p])
  const [w, h] = [dentro.w + px * 1.5, Math.max(dentro.h, px * 1.1) + px * 0.72]
  const r = X.p === 'contorno' ? k.raio : X.p === 'papel' || X.p === 'faixa' || X.p === 'janela' || X.p === 'tecnica' || X.p === 'linhas' || X.p === 'nada' ? 0 : k.raio > 12 ? h / 2 : k.raio
  const cor = vazada(k.placa) ? k.cores[tom] : Y.c.fundo
  return {
    ...surge(peca(w, h, dentro.fim, (c, x, y, t) => {
      const a = o.clica != null ? Math.sin(Math.PI * pr(t, o.clica - 0.07, 0.22)) : 0
      const dep = o.clica != null && t > o.clica
      c.save()
      c.translate(x + w / 2, y + h / 2)
      c.scale(1 - a * 0.06, 1 - a * 0.06)
      c.translate(-w / 2, -h / 2)
      const doEstilo = forma(c, X, 0, 0, w, h, { tipo: 'botao', tom, r, n: 3 })
      if (!doEstilo && k.traco >= 4 && X.p !== 'rabisco') caixa(c, 7 - a * 6, 7 - a * 6, w, h, r, k.cores.tinta)
      c.save()
      if (doEstilo) c.globalAlpha = 0
      if (k.traco < 4) sombra(c, 'rgba(0,0,0,.34)', 26, 0, 10)
      if (X.p === 'faixa') {
        c.beginPath()
        c.moveTo(10, 0)
        c.lineTo(w + 10, 0)
        c.lineTo(w - 10, h)
        c.lineTo(-10, h)
        c.closePath()
        c.fillStyle = cor
        c.fill()
      } else caixa(c, 0, 0, w, h, r, X.p === 'vidro' || X.p === 'degrade' ? degrade(c, 0, 0, w, h, X.c.grad) : cor)
      c.restore()
      if (k.traco >= 4 && !doEstilo) {
        rr(c, 0, 0, w, h, r)
        c.strokeStyle = k.cores.tinta
        c.lineWidth = k.traco * 0.85
        c.lineJoin = 'round'
        c.stroke()
      }
      // a onda do clique
      if (dep) {
        const u = pr(t, o.clica!, 0.5)
        if (u < 1) {
          c.save()
          c.globalAlpha *= (1 - u) * 0.8
          rr(c, -34 * u, -34 * u, w + 68 * u, h + 68 * u, r ? r + 34 * u : 0)
          c.strokeStyle = cor
          c.lineWidth = 5 * (1 - u) + 1
          c.stroke()
          c.restore()
        }
      }
      dentro.des(c, (w - dentro.w) / 2, (h - dentro.h) / 2, t)
      c.restore()
    }), o.d),
    sons: [[o.d, 'entra'], ...(o.clica != null ? ([[o.clica, 'clique']] as Som[]) : [])],
  }
}
/** O cursor que vem de fora, clica no instante `clica` e fica por ali. */
function vemClicar(p: Peca, clica: number, X: Ctx, fx = 0.72, fy = 0.72): Peca {
  const px = 58 * X.e
  return {
    ...p,
    fim: Math.max(p.fim, clica + 0.55),
    des(c, x, y, t) {
      p.des(c, x, y, t)
      const u = vai(pr(t, clica - 0.75, 0.62))
      if (u <= 0) return
      const a = Math.sin(Math.PI * pr(t, clica - 0.07, 0.22))
      const [X1, Y1] = [x + p.w * fx, y + p.h * fy]
      c.save()
      c.globalAlpha *= cl(u * 3)
      c.translate(X1 + (1 - u) * 260, Y1 + (1 - u) * 190)
      c.scale(1 - a * 0.14, 1 - a * 0.14)
      cursor(c, 0, 0, px, '#ffffff', '#111111')
      c.restore()
    },
  }
}
const ICONE_REDE: [RegExp, NomeIcone][] = [
  [/insta|foto/i, 'camera'], [/you|tube|v[ií]deo|canal|twitch/i, 'play'], [/tik|kwai|spotify|pod|m[uú]sica/i, 'nota'], [/link/i, 'maleta'], [/whats|zap|telegram|discord|mensagem/i, 'baloes'], [/news|e-?mail|blog/i, 'documento'],
]
const iconeRede = (s: string | undefined): NomeIcone => ICONE_REDE.find(([r]) => r.test(String(s ?? '')))?.[1] ?? 'globo'

// ---------- os tipos ----------
export const TIPOS: Record<TplId, Monta> = {
  // (o feito do zero tem o próprio desenho: motionLivre.ts)
  lv: () => vazio(1, 1),
  // ----- títulos
  tt: (X, f) => bloco(X, { selo: f.rotulo, titulo: f.titulo, px: 78, janela: 'titulo.txt' }),
  cp(X, f) {
    const { k, e } = X
    const n = noVazio(X, 'numero', semMarcas(f.numero), '1')
    const papel = X.p === 'papel' || X.p === 'faixa' || X.p === 'contorno'
    // (um título comprido precisa do espaço do número)
    const longo = semMarcas(f.titulo).length > 26
    const z = longo ? 0.72 : 1
    const deN = longo ? { larg: X.L * 0.22, min: 0.4 } : { larg: 300 * e }
    if (papel && !X.nu) {
      const Y = noTom(X, 'destaque')
      const N = cartao(X, texto(Y, n, { papel: 'titulo', px: (X.v ? 170 : 140) * z * e, ...deN, linhas: 1, d: 0.1, lh: 0.98 })!, { d: 0, tom: 'destaque', porte: 'medio', pad: [14 * e, 34 * e], giro: X.p === 'faixa' ? undefined : -0.035 })
      const T = k.tiras ? tiras(X, f.titulo || '', { d: 0.24, px: 78 * e, larg: X.L - N.w * 0.8, linhas: 3 }) : cartao(X, titulo(X, f.titulo, { d: 0.4, px: 66 * e, larg: X.L - N.w - 70 * e, linhas: 3 }) ?? vazio(), { d: 0.24, n: 2 })
      return fila([N, X.p === 'contorno' ? -10 * e : 6 * e, T])
    }
    const N = texto(X, n, { papel: 'titulo', px: (X.v ? 190 : 150) * z * e, ...deN, linhas: 1, d: 0.2, cor: X.c.realce, lh: 0.94, ital: k.enfase === 'italico' })!
    const T = pilha([selo(X, fixa(X, 'Capítulo', fixaNo('Capítulo', X.idioma)), 0.32), 12 * e, titulo(X, f.titulo, { d: 0.42, px: 56 * e, larg: X.L - N.w - (X.p === 'nada' ? 64 : 150) * e, linhas: 3 })])
    const fio = peca(2, Math.max(N.h * 0.8, T.h), 0.8, (c, x, y, t) => {
      const h = Math.max(N.h * 0.8, T.h) * freia(pr(t, 0.3, 0.6))
      caixa(c, x, y + (Math.max(N.h * 0.8, T.h) - h) / 2, 2, h, 0, X.c.fio)
    })
    return cartao(X, fila([N, 30 * e, fio, 30 * e, T]), { d: 0, barra: 'capitulo.txt' })
  },
  ma(X, f) {
    const { k, e } = X
    return bloco(X, {
      selo: f.rotulo, titulo: f.titulo, px: 56, linhas: 4, junto: true, tomSelo: X.p === 'papel' ? 'destaque2' : 'destaque',
      pe: (d, Y, w) => {
        const p = miudo(Y, f.texto, { d: d + 0.1, px: 26 * e, larg: w, linhas: 1 })
        // as linhas de texto borradas de um jornal
        const ls = peca(w, 44 * e, d + 0.7, (c, x, y, t) => {
          for (let i = 0; i < 3; i++) caixa(c, x, y + i * 17 * e, w * [1, 0.94, 0.58][i] * freia(pr(t, d + i * 0.07, 0.5)), 6 * e, k.raio ? 3 : 0, alfa(Y.c.tinta, 0.13))
        })
        return pilha([ls, 18 * e, p])
      },
    })
  },
  en: (X, f) => telaCheia(X, f.titulo, f.subtitulo),
  // ----- frases
  // (traduzida, uma palavra pode virar duas)
  let: (X, f) => lettering(X, X.idioma ? semMarcas(f.texto) : moUmaPalavra(semMarcas(f.texto))),
  hl: (X, f) => bloco(X, { titulo: f.texto, enf: f.destaque, px: 62, linhas: 4, janela: 'frase.txt' }),
  qt(X, f) {
    const { k, e } = X
    const L = 74 * e
    // as aspas: duas gotas do kit
    const aspas = peca(L * 1.15, L * 0.8, 0.7, (c, x, y, t) => {
      for (let i = 0; i < 2; i++) {
        const u = mola(pr(t, 0.22 + i * 0.09, 0.4), 2)
        if (u <= 0) continue
        const q = L * 0.46
        c.save()
        c.translate(x + i * L * 0.62 + q / 2, y + L * 0.4)
        c.scale(u, u)
        c.beginPath()
        if (k.raio > 4 || k.grafico === 'fino' || k.grafico === 'rabisco') {
          c.arc(0, L * 0.12, q * 0.46, 0, 7)
          c.fillStyle = X.c.realce
          c.fill()
          c.beginPath()
          c.moveTo(-q * 0.46, L * 0.12)
          c.quadraticCurveTo(-q * 0.5, -L * 0.3, q * 0.28, -L * 0.36)
          c.quadraticCurveTo(-q * 0.05, -L * 0.18, q * 0.02, L * 0.02)
          c.fill()
        } else {
          c.moveTo(-q * 0.46, L * 0.34)
          c.lineTo(-q * 0.46, -L * 0.04)
          c.lineTo(-q * 0.12, -L * 0.36)
          c.lineTo(q * 0.3, -L * 0.36)
          c.lineTo(q * 0.04, -L * 0.04)
          c.lineTo(q * 0.46, -L * 0.04)
          c.lineTo(q * 0.46, L * 0.34)
          c.closePath()
          c.fillStyle = X.c.realce
          c.fill()
        }
        c.restore()
      }
    }, [[0.24, 'item']])
    const T = texto(X, f.texto, { papel: 'titulo', px: 50 * e, larg: X.L - 100 * e, linhas: 6, d: 0.36, caixa: false, lh: 1.16, esp: X.p === 'nada' ? 0.01 : undefined, ritmo: 0.04 })
    const N = miudo(X, f.nome, { d: (T?.fim ?? 0.5) - 0.1, px: 28 * e, larg: X.L - 180 * e, linhas: 1, ate: 2 })
    const dn = Math.max((T?.fim ?? 0.5) - 0.1, (N?.ini ?? 0) - 0.15)
    const nome = N && fila([peca(38 * e, 3, 0, (c, x, y, t) => caixa(c, x, y, 38 * e * freia(pr(t, dn, 0.4)), 3, 0, X.c.realce)), 16 * e, N])
    return cartao(X, pilha([aspas, 20 * e, T, 26 * e, nome]), { d: 0, barra: 'citacao.txt' })
  },
  tw(X, f) {
    const { e } = X
    const T = titulo(X, f.titulo, { d: 0.32, px: 68 * e, larg: X.L - 130 * e, linhas: 2, ent: 'digita', ritmo: undefined })
    const fim = T?.fim ?? 0.5
    const com = T && {
      ...T, w: T.w + 34 * e,
      des(c: C, x: number, y: number, t: number) {
        T.des(c, x, y, t)
        // o cursor anda com a escrita e pisca até a definição chegar
        if (t < 0.1 || t > fim + 0.7) return
        const k = pr(t, 0.32, fim - 0.32)
        if (k >= 1 && Math.floor((t - fim) * 5) % 2) return
        if (T.h > 100 * e) return
        caixa(c, x + (X.dito && T.escrita ? T.escrita.ponta(t) : T.w * k) + 8 * e, y + T.h * 0.14, 6 * e, T.h * 0.72, 0, X.c.realce)
      },
    }
    const fio = deLado(naHora(X, peca(Math.max(T?.w ?? 0, 200 * e), 4, fim + 0.4, (c, x, y, t) => caixa(c, x, y, Math.max(T?.w ?? 0, 200 * e) * vai(pr(t, fim, 0.4)), X.k.grafico === 'fino' ? 2 : 4, 0, X.c.realce)), fim))
    return cartao(X, pilha([com, 12 * e, fio, 20 * e, corpo(X, f.texto, { d: fim + 0.15, px: 35 * e, larg: X.L - 100 * e, linhas: 5 })]), { d: 0, barra: 'dicionario.txt' })
  },
  // ----- pessoas e lugares
  nc: (X, f) => pessoa(X, f.nome, f.cargo),
  so(X, f) {
    const { e } = X
    const p = pessoa(X, f.nome, f.texto, { ic: iconeRede(f.rotulo), seguir: true })
    return { ...p, h: p.h + 6 * e }
  },
  lo: (X, f) => pessoa(X, f.titulo, f.texto, { ic: 'pino' }),
  ft(X, f) {
    const { e } = X
    const s = semMarcas(f.texto)
    const ic = icon(X, 'documento', 30 * e, 0.16)
    const antes = /^fonte\b/i.test(semMarcas(original(f, 'texto'))) ? '' : fixa(X, 'Fonte', fixaNo('Fonte', X.idioma)).trim()
    const tem = !antes
    const q = X.dito?.[chaveDito(s)]
    const p = miudo(X, tem ? s : antes + ': ' + s, { d: 0.16, px: 27 * e, larg: X.L - 90 * e, linhas: 2, cor: X.c.tinta, quando: q && !tem ? [q[0], ...q] : undefined })
    return cartao(X, fila([ic, 12 * e, p]), { d: 0, porte: 'fino', pad: X.p === 'nada' ? [0, 0] : [11 * e, 22 * e], pilula: X.p === 'vidro' })
  },
  // ----- explicações
  cx: (X, f) => bloco(X, { titulo: f.titulo, px: 52, linhas: 3, texto: f.texto, pxT: 36, linhasT: 7, fio: true }),
  co(X, f) {
    const { e } = X
    const esq = f.pos === 'esq'
    const Y = X
    const card = cartao(X, pilha([titulo(Y, f.rotulo, { d: 0.62, px: 44 * e, larg: X.L * 0.62, linhas: 2 }), 8 * e, corpo(Y, f.texto, { d: 0.78, px: 32 * e, larg: X.L * 0.62, linhas: 4 })]), { d: 0.42, porte: 'medio', al: esq ? 'esq' : 'esq' })
    const lado = 150 * e
    const w = card.w + lado + 40 * e
    const h = Math.max(card.h, 130 * e)
    const [px, py] = [esq ? w - 34 * e : 34 * e, h - 34 * e]
    const cx = esq ? 0 : lado + 40 * e
    const pts: [number, number][] = [[px, py], [esq ? px - 66 * e : px + 66 * e, Math.min(py - 40 * e, card.h * 0.5)], [esq ? card.w : cx, card.h * 0.5]]
    const dl = Math.max(0.2, (card.ini ?? 0) - 0.22)
    return {
      w, h, fim: card.fim, sons: [[0.02, 'item'], [dl + 0.04, 'tique'], ...card.sons],
      des(c, x, y, t) {
        card.des(c, x + cx, y, t)
        const u = vai(pr(t, dl, 0.32))
        if (u <= 0) return ponteiro(c, X, x + px, y + py, t)
        c.save()
        // de contorno, o fio leva a cor da placa por fora: ele aparece em vídeo claro e em vídeo escuro
        const deContorno = X.k.traco >= 4
        const grosso = { macio: 4, blocos: deContorno ? 5 : 4, fino: 3, rabisco: 5, listrado: 6, neon: 4, pontos: 4, hachura: 3, relevo: 5 }[X.k.grafico]
        c.lineCap = c.lineJoin = 'round'
        sombra(c, 'rgba(0,0,0,.4)', 8, 0, 2)
        const q = pts.map(([a, b]): [number, number] => [x + a, y + b])
        linhaAte(c, X.k.grafico === 'rabisco' ? [...risco(...q[0], ...q[1], X.n, 2), ...risco(...q[1], ...q[2], X.n + 3, 2)] : q, u)
        if (deContorno) {
          c.strokeStyle = X.k.cores.fundo
          c.lineWidth = grosso + 8 * e
          c.stroke()
          c.shadowColor = 'transparent'
        }
        c.strokeStyle = deContorno ? X.k.cores.tinta : X.k.cores.destaque
        c.lineWidth = grosso
        c.stroke()
        c.restore()
        ponteiro(c, X, x + px, y + py, t)
      },
    }
  },
  ci(X, f) {
    const { e } = X
    const R = 150 * e
    // (o alvo primeiro, e depois a etiqueta; junto com a fala, ela não espera por ele)
    const [dt, dc] = X.dito ? [0.18, 0.04] : [0.62, 0.48]
    const T = titulo({ ...noTom(X, 'fundo') }, f.texto, { d: dt, px: 42 * e, larg: X.L * 0.7, linhas: 2 })
    const card = T && cartao(X, T, { d: dc, porte: 'medio' })
    const w = Math.max(R * 2 + 24, card?.w ?? 0)
    const h = R * 1.7 + (card ? card.h + 26 * e : 0)
    return {
      w, h, fim: card?.fim ?? 0.8, sons: [[0.05, 'marca'], ...(card?.sons ?? [])],
      des(c, x, y, t) {
        alvo(c, X, x + w / 2, y + R * 0.85, R, R * 0.8, t)
        card?.des(c, x + (w - card.w) / 2, y + R * 1.7 + 26 * e, t)
      },
    }
  },
  vs(X, f) {
    const { e } = X
    const vao = 26 * e
    const dir = X.v ? X.L / 2 - vao / 2 : 500
    const lado = (rot: string | undefined, tx: string | undefined, bom: boolean, d: number, alt = 0): Peca => {
      const tom: Tom = bom ? tomBom(X.p) : 'fundo'
      const Y = noTom(X, tom)
      const m = marcador(Y, 0, { d: d + 0.3, tipo: bom ? 'check' : 'xis', lado: 44, cor: !bom && X.p === 'solida' ? '#e5484d' : undefined })
      const cab = fila([m, 14 * e, titulo(Y, rot, { d: d + 0.24, px: 42 * e, larg: dir - 140 * e, linhas: 1, ate: 2, min: 0.5 })])
      const p = pilha([cab, 16 * e, corpo(Y, tx, { d: d + 0.36, px: 33 * e, larg: dir - 74 * e, linhas: 5 })])
      return cartao(X, { ...p, h: Math.max(p.h, alt) }, { d, tom, porte: 'medio', larg: dir, n: bom ? 3 : 1, pad: [28 * e, 34 * e], barra: bom ? 'depois' : 'antes', giro: X.p === 'papel' || X.p === 'contorno' ? (bom ? 0.012 : -0.012) : undefined })
    }
    // (junto com a fala, o segundo lado espera a vez dele)
    const vez = Math.min(hora(X, f.rotulo2, 99, 0.3), hora(X, f.texto2, 99, 0.36))
    const db = vez < 99 ? Math.max(0.16, vez) : 0.16
    let [a, b] = [lado(f.rotulo, f.texto, false, 0), lado(f.rotulo2, f.texto2, true, db)]
    const folga = Math.min(a.h, b.h) === a.h ? a.h : b.h
    const m = Math.max(a.h, b.h)
    if (folga !== m) {
      const dif = m - folga
      if (a.h < b.h) a = lado(f.rotulo, f.texto, false, 0, a.h - (a.h - dentroH(a, X)) + dif)
      else b = lado(f.rotulo2, f.texto2, true, db, dentroH(b, X) + dif)
    }
    const dS = vez < 99 ? Math.max(0.5, db + 0.1) : 0.5
    const S = sinal(X, 'vs', 78 * e, dS)
    const F = fila([a, vao, b], 'topo')
    return { ...F, fim: Math.max(F.fim, S.fim), sons: [...F.sons, [dS + 0.02, 'bate']], des: (c, x, y, t) => (F.des(c, x, y, t), S.des(c, x + a.w + vao / 2 - S.w / 2, y + F.h / 2 - S.h / 2, t)) }
  },
  qz: (X, f) => bloco(X, { ao: (d, Y) => avatar(Y, '', 92 * X.e, d, 'lampada'), selo: X.p === 'janela' ? f.rotulo : undefined, titulo: f.rotulo, px: 48, linhas: 2, texto: f.texto, pxT: 37, linhasT: 6 }),
  al(X, f) {
    const tom: Tom = X.p === 'papel' ? 'destaque2' : X.p === 'nada' || X.p === 'vidro' || X.p === 'degrade' || X.p === 'tecnica' ? 'fundo' : 'destaque'
    const p = bloco(X, {
      junto: true, tom, titulo: f.titulo, px: 54, linhas: 2, texto: f.texto, pxT: 36, linhasT: 5, placa: { barra: '! ' + (semMarcas(f.titulo) || 'aviso') },
      ao: (d, Y) => {
        const p = icon(Y, 'alerta', 96 * X.e, d, Y.c.tinta === Y.c.realce ? Y.c.tinta : tom === 'fundo' ? Y.c.realce : Y.c.tinta)
        // pisca duas vezes e para
        return { ...p, fim: d + 1.1, des: (c, x, y, t) => { const u = t - d - 0.45; if (u > 0 && u < 0.6 && Math.floor(u / 0.15) % 2 === 0) return; p.des(c, x, y, t) } }
      },
    })
    return { ...p, sons: [...p.sons.filter((s) => s[1] === 'entra'), [0.24, 'alerta']] }
  },
  fo(X, f) {
    const { e } = X
    const ps = linhasDe(f.itens, 4)
    const passo = 0.3
    const larg = X.v ? X.L * 0.8 : 480
    const parte = (s: string, i: number, d: number, res: boolean) => {
      const tom: Tom = res ? 'destaque' : X.p === 'contorno' ? (['fundo', 'destaque2', 'extra'] as Tom[])[i % 3] : 'fundo'
      const usa: Tom = X.p === 'nada' ? 'fundo' : tom
      const Y = noTom(X, usa)
      return cartao(X, titulo(Y, s, { d: d + 0.14, px: (res ? 54 : 46) * e, larg, linhas: 2, cor: res && X.p === 'nada' ? Y.c.realce : undefined })!, { d, tom: usa, porte: 'medio', n: i + 1, pad: [22 * e, 34 * e], barra: ' ', giro: X.p === 'papel' ? (i % 2 ? 0.014 : -0.014) : undefined })
    }
    const xs: (Peca | number)[] = []
    ps.forEach((s, i) => {
      const d = i ? hora(X, s, i * passo, 0.24, 0.2) : 0
      if (i) xs.push(12 * e, sinal(X, 'mais', 62 * e, d - 0.06), 12 * e)
      xs.push(parte(s, i, d, false))
    })
    const d = hora(X, f.texto, ps.length * passo, 0.3, 0.3)
    if (semMarcas(f.texto)) xs.push(12 * e, sinal(X, 'igual', 62 * e, d - 0.04), 12 * e, parte(f.texto, 9, d + 0.08, true))
    const F = X.v ? pilha(xs, 'centro') : fila(xs)
    return { ...F, sons: [...F.sons, [d + 0.12, 'fim']] }
  },
  // ----- listas
  ls: (X, f) => lista(X, f.titulo, linhasDe(f.itens), 'ponto'),
  ck: (X, f) => lista(X, f.titulo, linhasDe(f.itens), 'check', { passo: 0.32 }),
  et: (X, f) => lista(X, f.titulo, linhasDe(f.itens), 'num', { passo: 0.32, ligados: true }),
  rk(X, f) {
    const { k, e } = X
    const its = linhasDe(f.itens, 5)
    const T = titulo(X, f.titulo, { d: 0.22, px: 50 * e, larg: X.L - 100 * e, linhas: 2 })
    const W = Math.min(X.L - 96 * e, 560 * e)
    // as outras linhas são um degrau acima do fundo: clareiam num kit claro e ganham um pouco da tinta num escuro
    const outra = k.traco >= 4 && !X.c.escuro ? mistura(X.c.fundo, '#ffffff', 0.6) : mistura(X.c.fundo, X.c.tinta, k.traco >= 4 ? 0.16 : 0.1)
    const ls = its.map((s, i) => {
      const d = hora(X, s, 0.45 + (its.length - 1 - i) * 0.2, 0.16, 0.3)
      const w = W * (1 - i * (0.5 / Math.max(1, its.length)))
      const h = (i ? 66 : 82) * e
      const Y = noTom(X, i ? 'fundo' : 'destaque')
      const N = texto(i ? X : Y, String(i + 1), { papel: 'titulo', px: (i ? 44 : 58) * e, larg: 200 * e, linhas: 1, d: d + 0.1, quando: null, ent: 'sobe', caixa: false, cor: i ? legivel(X.c.realce, outra, 3) : Y.c.tinta })
      const p = corpo(i ? X : Y, s, { d: d + 0.16, px: (i ? 34 : 40) * e, larg: w - (N?.w ?? 0) - 74 * e, linhas: 1, min: 0.6, peso: i ? undefined : 700, ...(i > 0 && { cor: legivel(X.c.tinta, outra, 5) }) })
      return naHora(X, peca(W, h, X.dito ? Math.max(d + 0.6, p?.fim ?? 0) : d + 0.6, (c, x, y, t) => {
        const u = freia(pr(t, d, 0.6))
        if (u <= 0) return
        const r = Math.min(k.raio * 0.6, h / 2)
        c.save()
        if (u < 1) {
          c.beginPath()
          c.rect(x - 60, y - 40, 60 + w * u, h + 80)
          c.clip()
        }
        const doEstilo = forma(c, X, x, y, w, h, { tipo: 'linha', tom: i ? 'fundo' : 'destaque', cor: i ? outra : undefined, r, n: i })
        c.restore()
        if (doEstilo) {
          N?.des(c, x + 22 * e, y + (h - N.h) / 2, t)
          p?.des(c, x + 40 * e + (N?.w ?? 0), y + (h - p.h) / 2, t)
          return
        }
        if (k.traco >= 4) caixa(c, x + 6, y + 6, w * u, h, r, k.cores.tinta)
        caixa(c, x, y, w * u, h, r, i ? (k.traco >= 4 ? outra : alfa(X.c.tinta, 0.1)) : k.grafico === 'macio' && X.p !== 'solida' ? degrade(c, x, 0, x + w, 0, X.c.grad) : k.cores.destaque)
        if (k.traco >= 4) {
          rr(c, x, y, w * u, h, r)
          c.strokeStyle = k.cores.tinta
          c.lineWidth = k.traco * 0.7
          c.stroke()
        }
        N?.des(c, x + 22 * e, y + (h - N.h) / 2, t)
        p?.des(c, x + 40 * e + (N?.w ?? 0), y + (h - p.h) / 2, t)
      }, [[d, 'item', 1.3 - i * 0.1], ...(i ? [] : ([[d + 0.3, 'fim']] as Som[]))]), d)
    })
    return cartao(X, pilha([T, 26 * e, ...ls.flatMap((p) => [p, 12 * e])]), { d: 0, barra: 'top' + its.length + '.txt' })
  },
  lt(X, f) {
    const { k, e } = X
    const its = linhasDe(f.itens, 5).map((l) => {
      // (traduzida, a data pode ficar mais comprida)
      const m = l.match(X.idioma ? /^(.{1,40}?)\s*[:–]\s+(.*)$/ : /^(.{1,16}?)\s*[:–]\s+(.*)$/) ?? l.match(/^(\S+)\s+-\s+(.*)$/)
      const z = m ? { q: m[1], s: m[2] } : { q: '', s: l }
      return { ...z, qq: ditoEm(X, l, z.q) ?? null, qs: ditoEm(X, l, z.s, true) ?? null }
    })
    const T = titulo(X, f.titulo, { d: 0.22, px: 48 * e, larg: X.v ? X.L - 100 * e : 1200, linhas: 1 })
    const d0 = 0.5
    const passo = 0.42
    const ds = its.map((z, i) => {
      const q = z.qq?.[0] ?? z.qs?.[0]
      return q == null ? d0 + i * passo : Math.max(T ? 0.4 : 0.2, q - 0.15)
    })
    const bola = (c: C, x: number, y: number, u: number, ult: boolean) => {
      if (u <= 0) return
      const r = (ult ? 15 : 11) * mola(u, 2.2) * e
      if (X.p === 'contorno' || X.p === 'janela' || X.p === 'tecnica' || X.p === 'papel') {
        caixa(c, x - r, y - r, r * 2, r * 2, 0, ult ? X.k.cores.destaque : X.c.fundo)
        c.strokeStyle = k.traco >= 4 ? k.cores.tinta : X.c.realce
        c.lineWidth = Math.max(3, k.traco * 0.7)
        c.strokeRect(x - r, y - r, r * 2, r * 2)
      } else {
        if (ult && k.grafico === 'macio') mancha(c, x, y, r * 2.6, X.k.cores.destaque, 0.5)
        disco(c, x, y, r, X.c.realce)
        if (!ult) disco(c, x, y, r * 0.52, X.c.fundo)
      }
    }
    if (X.v) {
      // em pé: a linha desce
      const g = 56 * e
      const ls = its.map((z, i) => pilha([texto(X, z.q, { papel: 'titulo', px: 42 * e, larg: X.L - 160 * e, linhas: 1, d: ds[i] + 0.1, cor: X.c.realce, quando: z.qq }), 4 * e, corpo(X, z.s, { d: ds[i] + 0.18, px: 34 * e, larg: X.L - 170 * e, linhas: 2, quando: z.qs })]))
      const P = pilha(ls.flatMap((p) => [p, 30 * e]))
      const eixo = peca(P.w + g, P.h, X.dito ? P.fim : d0 + its.length * passo, (c, x, y, t) => {
        let yy = 0
        const ys = ls.map((p) => {
          const r = yy + 28 * e
          yy += p.h + 30 * e
          return r
        })
        const desce = X.dito ? aosPoucos(t, ys.map((q, i) => [ds[i], q - ys[0]])) : (ys[ys.length - 1] - ys[0]) * pr(t, d0, Math.max(0.1, (its.length - 1) * passo))
        caixa(c, x + 14 * e - 2, y + ys[0], 4, desce, 0, X.c.fio)
        P.des(c, x + g, y, t)
        ys.forEach((yb, i) => bola(c, x + 14 * e, y + yb, pr(t, ds[i], 0.35), i === its.length - 1))
      })
      return { ...cartao(X, pilha([T, 30 * e, { ...eixo, fim: Math.max(eixo.fim, P.fim), ini: P.ini, cresce: P.cresce }]), { d: 0, barra: 'historia.txt' }), sons: [[0, 'entra'], ...its.map((_, i): Som => [ds[i], 'item', 1 + i * 0.09])] }
    }
    const col = Math.min(370, 1420 / its.length)
    const qs = its.map((z, i) => texto(X, z.q, { papel: 'titulo', px: 46 * e, larg: col - 30, linhas: 1, d: ds[i] + 0.1, cor: X.c.realce, min: 0.5, quando: z.qq }))
    const ss = its.map((z, i) => corpo(X, z.s, { d: ds[i] + 0.18, px: 32 * e, larg: col - 36, linhas: 3, quando: z.qs }))
    const [hq, hs] = [Math.max(0, ...qs.map((p) => p?.h ?? 0)), Math.max(0, ...ss.map((p) => p?.h ?? 0))]
    const ult = its.length - 1
    const W = col * ult + Math.max(40 * e, qs[ult]?.w ?? 0, ss[ult]?.w ?? 0)
    const eixo = peca(W, hq + 48 + hs, Math.max(...[...qs, ...ss].map((p) => p?.fim ?? 0)), (c, x, y, t) => {
      const yb = y + hq + 24
      const anda = X.dito ? aosPoucos(t, [...ds.map((q, i): [number, number] => [q, i * col + 14]), [(ds[ult] ?? 0) + 0.4, W]]) : W * pr(t, d0 - 0.1, (its.length - 1) * passo + 0.35)
      caixa(c, x, yb - 1.5, anda, k.grafico === 'fino' ? 1.8 : 4, 0, X.c.fio)
      its.forEach((_, i) => {
        qs[i]?.des(c, x + i * col, y + hq - qs[i]!.h, t)
        ss[i]?.des(c, x + i * col, yb + 24, t)
        bola(c, x + i * col + 14, yb, pr(t, ds[i], 0.35), i === its.length - 1)
      })
    }, its.map((_, i): Som => [ds[i], 'item', 1 + i * 0.09]))
    return cartao(X, pilha([T, 24, naHora(X, eixo, (ds[0] ?? 0.4) - 0.1)]), { d: 0, barra: 'historia.txt' })
  },
  // ----- números
  nb(X, f) {
    const { k, e } = X
    if ((X.p === 'papel' || X.p === 'faixa' || X.p === 'contorno') && !X.nu) {
      const Y = noTom(X, 'destaque')
      const N = cartao(X, numero(Y, f.numero, { d: 0.14, px: 200 * e, larg: X.L - 100 * e }) ?? vazio(), { d: 0, tom: 'destaque', porte: 'medio', pad: [18 * e, 40 * e], giro: X.p === 'faixa' ? undefined : -0.02 })
      const Z = noTom(X, X.p === 'papel' ? 'tinta' : X.p === 'contorno' ? 'fundo' : 'fundo')
      const L = corpo(Z, f.legenda, { d: 0.6, px: 42 * e, larg: Math.max(N.w, 420 * e) - 60 * e, linhas: 3 })
      return pilha([N, (X.p === 'contorno' ? -6 : -4) * e, L && movida(cartao(X, L, { d: 0.42, tom: X.p === 'papel' ? 'tinta' : 'fundo', porte: 'fino', n: 2, pad: [14 * e, 28 * e], giro: X.p === 'papel' ? 0.012 : undefined }), 26 * e, 0)])
    }
    return cartao(X, pilha([numero(X, f.numero, { d: 0.2, px: 190 * e, larg: X.L - 100 * e, cor: X.p === 'nada' || k.enfase === 'cor' || k.enfase === 'italico' || k.enfase === 'colchete' ? X.c.realce : X.c.tinta }), 12 * e, corpo(X, f.legenda, { d: 0.6, px: 40 * e, larg: X.L - 100 * e, linhas: 3 })]), { d: 0, barra: 'dado.txt' })
  },
  pb(X, f) {
    const { e } = X
    const W = Math.min(X.L - 96 * e, 560 * e)
    const N = numero(X, f.numero, { d: 0.3, px: 104 * e, larg: W, cor: X.c.tinta })
    const L = corpo(X, f.legenda, { d: 0.42, px: 36 * e, larg: W - (N?.w ?? 0) - 26 * e > 180 * e ? W - (N?.w ?? 0) - 26 * e : W, linhas: 2 })
    const lado = !!N && !!L && N.w + 26 * e + L.w <= W
    const cab = lado ? fila([N, 24 * e, L], 'base') : pilha([N, 8 * e, L])
    return cartao(X, pilha([cab, 26 * e, barra(X, fracao(original(f, 'numero')), W, (X.k.grafico === 'fino' ? 26 : 34) * e, { d: Math.max(0.34, hora(X, f.numero, 0, -0.04)) })]), { d: 0, barra: 'progresso' })
  },
  an(X, f) {
    const { e } = X
    const R = (X.v ? 150 : 122) * e
    const N = numero(X, f.numero, { d: 0.3, px: R * 0.58, larg: R * 1.18 })
    const A = anel(X, fracao(original(f, 'numero')), R, { d: Math.max(0.28, hora(X, f.numero, 0, 0.02)), meio: N })
    const L = corpo(X, f.legenda, { d: 0.7, px: 38 * e, larg: X.L - R * 2 - 130 * e, linhas: 4 })
    return cartao(X, fila([A, 34 * e, L]), { d: 0, barra: 'dado.txt' })
  },
  gb(X, f) {
    const { e } = X
    const ds = lerDados(f.itens, 6, f['itens@'])
    const H = horaDados(X, f.itens, ds)
    const W = Math.min(X.L - 96 * e, Math.max(420 * e, ds.length * 150 * e))
    return cartao(X, pilha([titulo(X, f.titulo, { d: 0.2, px: 46 * e, larg: W, linhas: 2 }), 28 * e, colunas(X, ds, W, (X.v ? 380 : 300) * e, { d: comecoDados(H, 0.42), H })]), { d: 0, barra: 'grafico.txt' })
  },
  gl(X, f) {
    const { e } = X
    const ds = lerDados(f.itens, 12, f['itens@'])
    const H = horaDados(X, f.itens, ds)
    const W = X.L - 96 * e
    return cartao(X, pilha([titulo(X, f.titulo, { d: 0.2, px: 46 * e, larg: W, linhas: 2 }), 6 * e, curva(X, ds, W, (X.v ? 400 : 310) * e, { d: comecoDados(H, 0.42), H })]), { d: 0, barra: 'grafico.txt' })
  },
  ad(X, f) {
    const { k, e } = X
    const W = X.L - 96 * e
    const lado = (rot: string | undefined, n: string | undefined, d: number, px: number, cor: string, larg: number) => pilha([miudo(X, rot, { d, px: 28 * e, larg, linhas: 1, ate: 2 }), 8 * e, numero(X, n, { d: d + 0.05, px, larg, cor, menor: 0.52 })])
    // (junto com a fala, a seta e o segundo número esperam a vez dele)
    const vez = Math.min(hora(X, f.rotulo2, 99, 0.2), hora(X, f.texto2, 99, 0.2))
    const S = sinal(X, 'seta', 70 * e, vez < 99 ? Math.max(0.4, vez) : 0.62)
    const a = lado(f.rotulo, f.numero, 0.2, 74 * e, X.c.suave, W * 0.3)
    const b = lado(f.rotulo2, f.texto2, X.dito ? 0.4 : 0.75, 124 * e, X.p === 'contorno' || X.p === 'papel' || X.p === 'faixa' ? X.c.tinta : X.c.realce, W - a.w - S.w - 60 * e)
    // a escadinha que sobe por baixo
    const dg = Math.max(0.55, hora(X, f.texto2, 0, 0.05))
    const ga = naHora(X, peca(W, 40 * e, dg + 1.05, (c, x, y, t) => {
      const q = 24
      for (let i = 0; i < q; i++) {
        const u = chega(pr(t, dg + i * 0.026, 0.3))
        const h = (7 + Math.pow(i / (q - 1), 2.1) * 33) * e * u
        const w = W / q
        caixa(c, x + i * w, y + 40 * e - h, w - 7, h, k.raio > 12 ? 3 : 0, i >= q - 3 ? X.k.cores.destaque : alfa(X.c.tinta, 0.2 + (i / q) * 0.16))
      }
    }), dg)
    const p = fila([a, 26 * e, S && { ...S, vira: true }, 26 * e, b], 'base')
    return cartao(X, pilha([p, 24 * e, p.w > W * 0.4 ? { ...ga, vira: true, sons: [[dg + 0.05, 'sobe'], [dg + 1.15, 'fim']] } : null]), { d: 0, barra: 'dado.txt' })
  },
  pr(X, f) {
    const { k, e } = X
    const cheio = (X.p === 'papel' || X.p === 'faixa' || X.p === 'contorno') && !X.nu
    const tom: Tom = cheio ? 'destaque' : 'fundo'
    const Y = noTom(X, tom)
    const V = miudo(Y, f.texto, { d: 0.3, px: 38 * e, larg: X.L - 120 * e, linhas: 1, cor: Y.c.suave })
    // (junto com a fala, o preço antigo é riscado quando chega o novo)
    const dr = V ? Math.max(V.fim - 0.05, hora(X, f.numero, 0, 0.2)) : 0
    const velho = V && {
      ...V, fim: dr + 0.35, sons: [[dr + 0.05, 'marca']] as Som[],
      des(c: C, x: number, y: number, t: number) {
        V.des(c, x, y, t)
        const u = vai(pr(t, dr, 0.28))
        if (u <= 0) return
        c.save()
        c.strokeStyle = cheio ? Y.c.tinta : Y.c.realce
        c.lineWidth = 5
        c.lineCap = 'round'
        linhaAte(c, k.grafico === 'rabisco' || X.p === 'papel' ? risco(x - 6, y + V.h * 0.6, x + V.w + 6, y + V.h * 0.42, X.n, 2) : [[x - 6, y + V.h * 0.56], [x + V.w + 6, y + V.h * 0.46]], u)
        c.stroke()
        c.restore()
      },
    }
    const N = numero(Y, f.numero, { d: velho ? 0.55 : 0.3, px: 168 * e, larg: X.L - 110 * e, cor: cheio ? Y.c.tinta : Y.c.realce, menor: 0.4 })
    const L = corpo(Y, f.legenda, { d: X.dito ? 0.4 : 0.95, px: 34 * e, larg: X.L - 120 * e, linhas: 2 })
    // (o rótulo com fundo próprio fica preso na beira de cima; os outros não se leem sobre o vídeo e vão para dentro)
    const preso = cheio && ['caixa', 'fita', 'etiqueta', 'dymo', 'balao'].includes(k.selo) && !estiloDe(k.placa)?.bordas?.(X, { d: 0 })[0]
    const S = preso ? selo(X, f.rotulo, 0.12, 'destaque2') : selo(Y, f.rotulo, 0.12)
    const card = cartao(X, pilha([!preso && S, 14 * e, velho, 4 * e, N, 8 * e, L]), { d: preso && S ? 0.06 : 0, tom, barra: X.p === 'janela' ? f.rotulo : undefined, giro: X.p === 'papel' ? -0.014 : X.p === 'contorno' ? -0.012 : undefined })
    return preso && S ? pilha([{ ...movida(S, 22 * e, 0), alta: true }, -14 * e, card]) : card
  },
  ct(X, f, dur) {
    const { k, e } = X
    const n = Math.max(1, Math.min(60, Math.round(parseFloat(String(f.numero).replace(',', '.')) || 3)))
    const R = (X.v ? 170 : 140) * e
    const util = Math.max(0.6, dur - 0.5)
    const passo = util / n
    const ns = Array.from({ length: n }, (_, i) => texto(X, String(n - i), { papel: 'titulo', px: R * 1.12, larg: R * 1.5, linhas: 1, d: 0, ent: 'corte' })!)
    const L = corpo(X, f.legenda, { d: 0.4, px: 40 * e, larg: X.L - 100 * e, linhas: 2, alinha: 'centro' })
    const roda = peca(R * 2, R * 2, 0.6, (c, x, y, t) => {
      const T = Math.min(util, t)
      const i = Math.min(n - 1, Math.floor(T / passo))
      const u = (T - i * passo) / Math.min(passo, 1)
      // o anel se esvazia a cada número
      c.save()
      c.globalAlpha *= cl(t * 4)
      const g = { macio: R * 0.14, blocos: R * 0.16, fino: 4, rabisco: 6, listrado: R * 0.16, neon: 7, pontos: R * 0.08, hachura: R * 0.12, relevo: R * 0.15 }[k.grafico]
      const [cx, cy] = [x + R, y + R]
      c.beginPath()
      c.arc(cx, cy, R - g, 0, 7)
      c.strokeStyle = alfa(X.c.tinta, 0.14)
      c.lineWidth = g
      c.stroke()
      c.beginPath()
      c.arc(cx, cy, R - g, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.0001, 1 - (T - i * passo) / passo))
      c.strokeStyle = X.c.realce
      c.lineCap = k.grafico === 'macio' ? 'round' : 'butt'
      c.stroke()
      const s = 1 + 0.5 * (1 - chega(u * 3))
      c.translate(cx, cy)
      c.scale(s, s)
      c.globalAlpha *= cl(u * 7)
      ns[i].des(c, -ns[i].w / 2, -ns[i].h / 2, 9)
      c.restore()
    }, ns.map((_, i): Som => [i * passo + 0.02, i === n - 1 ? 'fim' : 'tique', 0.8]))
    return cartao(X, pilha([roda, 18 * e, L], 'centro'), { d: 0, al: 'centro', barra: 'tempo' })
  },
  // ----- redes e telas
  bt(X, f) {
    const { e } = X
    const s = noVazio(X, 'texto', semMarcas(f.texto), fixaNo('Inscreva-se', X.idioma))
    // (o ícone sai do que a pessoa escreveu, também no motion traduzido)
    const [diz, apoio] = [semMarcas(original(f, 'texto')) || 'Inscreva-se', original(f, 'legenda')]
    const clica = 1.35
    const ic: NomeIcone = /inscrev|assin|sino|ativ/i.test(diz + apoio) ? 'sino' : /sig[ao]|seg[uú]/i.test(diz) ? 'mais' : /compr|garant|quero|vaga/i.test(diz) ? 'etiqueta' : /curt|lik/i.test(diz) ? 'coracao' : 'seta'
    const b = botao(X, s, { d: 0, px: 60, clica, ic })
    const L = f.legenda ? corpo(semPlaca(X), f.legenda, { d: 0.45, px: 36 * e, larg: X.L, linhas: 2, cor: X.p === 'nada' || X.nu ? X.c.tinta : '#ffffff', alinha: 'centro' }) : null
    return vemClicar(pilha([b, 18 * e, L], 'centro'), clica, X, 0.7, L ? 0.42 : 0.62)
  },
  bu(X, f) {
    const { k, e } = X
    const s = noVazio(X, 'texto', semMarcas(f.texto), 'como fazer')
    const Y: Ctx = X
    const L = X.v ? X.L - 40 * e : 900
    const d = 0.5
    const p = texto(Y, s, { papel: 'texto', px: 42 * e, larg: L - 236 * e, linhas: 1, ate: 2, min: 0.62, lh: 1.24, d, ent: 'digita' })!
    const lado = 58 * e
    const alt = Math.max(lado, p.h)
    const dentro = peca(L - 90 * e, alt, p.fim + 0.5, (c, x, y0, t) => {
      const w = L - 90 * e
      const y = y0 + (alt - lado) / 2
      // (em árabe, a lupa fica na direita e o botão, na esquerda)
      const xt = p.dir ? x + w - 62 * e - p.w : x + 62 * e
      icone(c, 'lupa', p.dir ? x + w - 22 * e : x + 22 * e, y + lado / 2, 46 * e, Y.c.suave, k.grafico === 'fino' ? 1.5 : 2.3, vai(pr(t, 0.2, 0.4)))
      p.des(c, xt, y + (lado - p.h) / 2, t)
      const u = cl((t - d) / Math.max(0.05, p.fim - d))
      const nl = p.linhas ?? 1
      const E = (X.dito || nl > 1) && p.escrita
      // (junto com a fala, o cursor espera a próxima palavra piscando)
      const escrevendo = X.dito && E ? t - (E.toques.findLast((q) => q <= t) ?? 0) < 0.3 : u < 1
      const hl = Math.min(lado, p.h / nl)
      if (t > 0.3 && (escrevendo || Math.floor((t - p.fim) * 2.5) % 2 === 0)) caixa(c, xt + (E ? E.ponta(t) : p.dir ? p.w * (1 - u) - 14 * e : p.w * u) + 5 * e, y + lado / 2 + (E ? (E.linha(t) - (nl - 1) / 2) * (p.h / nl) : 0) - hl * 0.34, 4 * e, hl * 0.68, 0, Y.c.realce)
      // o botão acende quando a frase acaba
      const m = mola(pr(t, p.fim + 0.12, 0.35), 2)
      if (m > 0) {
        const R = lado / 2
        const s0 = escalaDe(c)
        c.save()
        c.translate(p.dir ? x + R : x + w - R, y + R)
        c.scale(p.dir ? -m : m, m)
        if (forma(c, X, -R, -R, R * 2, R * 2, { tipo: 'disco', r: k.raio > 12 ? R : k.raio * 0.5, s: s0 })) {
          // (o material do estilo)
        } else if (k.raio > 12) disco(c, 0, 0, R, k.cores.destaque)
        else caixa(c, -R, -R, R * 2, R * 2, k.raio * 0.5, k.cores.destaque)
        icone(c, 'seta', 0, 0, R * 1.2, emCima(X), 2.8)
        c.restore()
      }
    })
    const teclas = X.dito && p.escrita ? p.escrita.toques.slice(0, 60) : [...s].slice(0, 46).flatMap((z, i) => (z === ' ' ? [] : [d + (i * (p.fim - d)) / Math.max(1, s.length)]))
    const sons: Som[] = [[0, 'entra'], ...teclas.map((q, i): Som => [q, 'digita', 1 + acaso(i) * 0.1]), [p.fim + 0.14, 'clique']]
    const card = cartao(X, dentro, { d: 0, porte: 'medio', pilula: X.p === 'solida' || X.p === 'vidro' || X.p === 'degrade' || X.p === 'listras', pad: [20 * e, 34 * e], barra: 'busca' })
    return { ...card, sons }
  },
  no(X, f) {
    const { e } = X
    const L = Math.min(X.L, 660 * e)
    const ic = avatar(X, '', 84 * e, 0.18, 'sino')
    const agora = miudo(X, fixa(X, 'agora', fixaNo('agora', X.idioma)), { d: 0.4, px: 24 * e, larg: 200, linhas: 1 }) ?? vazio()
    const w = L - 84 * e - 90 * e
    const T = titulo(X, f.titulo, { d: 0.24, px: 36 * e, larg: w - agora.w - 20 * e, linhas: 1, ate: 2, min: 0.6, ent: 'sobe' })
    const cab = naHora(X, peca(w, Math.max(T?.h ?? 0, agora.h), X.dito ? Math.max(0.8, T?.fim ?? 0) : 0.8, (c, x, y, t) => {
      T?.des(c, T.dir ? x + w - T.w : x, y, t)
      agora.des(c, T?.dir ? x : x + w - agora.w, y + ((T?.h ?? agora.h) - agora.h) / 2, t)
    }), 0)
    const card = cartao(X, fila([ic, 22 * e, pilha([cab, 4 * e, corpo(X, f.texto, { d: 0.36, px: 32 * e, larg: w, linhas: 3 })])]), { d: 0, porte: 'medio', pad: [24 * e, 28 * e], barra: 'aviso' })
    // ela cai do alto e balança
    return {
      ...card, sons: [[0.02, 'avisa']],
      des(c, x, y, t) {
        const u = pr(t, 0, 0.55)
        c.save()
        if (X.p !== 'papel') c.translate(0, (1 - mola(u, 1.4)) * -120)
        card.des(c, x, y, t)
        c.restore()
      },
    }
  },
  ch(X, f) {
    const { k, e } = X
    const its = linhasDe(f.itens, 6)
    const L = Math.min(X.L, 660 * e)
    const passo = its.length > 4 ? 0.62 : 0.8
    const ps = its.map((bruto, i) => {
      // ("> texto" ou "Eu: texto" força o lado)
      const eu = /^(>|eu\s*:)/i.test(bruto) ? true : /^(<|ele\s*:|ela\s*:|cliente\s*:)/i.test(bruto) ? false : i % 2 === 1
      const s = bruto.replace(/^(>|<|eu\s*:|ele\s*:|ela\s*:|cliente\s*:)\s*/i, '')
      const tom: Tom = eu ? 'destaque' : 'fundo'
      const Y: Ctx = { ...noTom(X, tom), solto: X.nu }
      // (os três pontinhos vêm um pouco antes da primeira palavra)
      const q = ditoEm(X, bruto, s, true)
      const d = q ? Math.max(0, q[0] - 0.5) : i * passo
      /** Quando os pontinhos dão lugar ao balão inteiro: ele já está aberto na primeira palavra. */
      const abre = q ? Math.max(d + 0.26, q[0] - 0.2) : d + 0.26
      const p = corpo(Y, s, { d: q ? abre + 0.16 : d + 0.34, px: 36 * e, larg: L * 0.74 - 60 * e, linhas: 4, ent: 'sobe', ritmo: 0, quando: q }) ?? vazio()
      const [w, h] = [p.w + 60 * e, p.h + 34 * e]
      const r = k.raio > 4 ? Math.min(34 * e, h / 2) : 0
      const cantos = r ? (eu ? [r, r, 6, r] : [r, r, r, 6]) : 0
      const balao = peca(L, h, q ? Math.max(d + 0.8, p.fim) : d + 0.8, (c, x, y, t) => {
        const u = pr(t, d, 0.32)
        if (u <= 0) return
        // primeiro os três pontinhos; depois o balão cresce até o texto
        const g = vai(pr(t, abre, 0.2))
        const [w0, h0] = [Math.min(w, 104 * e), Math.min(h, 62 * e)]
        const [W, H] = [w0 + (w - w0) * g, h0 + (h - h0) * g]
        const bx = eu ? x + L - W : x
        const m = Math.max(0.01, mola(u, 1.8))
        const s0 = escalaDe(c)
        c.save()
        c.translate(eu ? x + L : x, y + h)
        c.scale(m, m)
        c.translate(-(eu ? x + L : x), -(y + h))
        const by = y + h - H
        // no estilo, o balão pequeno dos pontinhos se estica até o do texto
        const esticado = () => {
          const [a, b] = g > 0 ? [w, h] : [w0, h0]
          c.save()
          c.translate(bx, by)
          c.scale(W / a, H / b)
          const foi = forma(c, X, 0, 0, a, b, { tipo: 'balao', tom, r, n: i, lado: eu ? 'dir' : 'esq', s: s0 })
          c.restore()
          return foi
        }
        if (!X.nu && !esticado()) {
          if (k.traco >= 4) caixa(c, bx + 6, by + 6, W, H, cantos, k.cores.tinta)
          c.save()
          if (k.traco < 4) sombra(c, 'rgba(0,0,0,.28)', 24, 0, 9)
          if (X.p === 'papel' || X.p === 'faixa') {
            c.translate(bx, by)
            c.fillStyle = Y.c.fundo
            if (X.p === 'papel') c.fill(rasgado(W, H, X.n + i * 7.3, 3.6))
            else {
              inclinada(c, 0, 0, W, H, H * 0.1)
              c.fill()
            }
          } else caixa(c, bx, by, W, H, cantos, eu && k.grafico === 'macio' && X.p !== 'solida' ? degrade(c, bx, by, bx + W, by + H, X.c.grad) : X.p === 'vidro' ? alfa(Y.c.fundo, eu ? 1 : 0.82) : Y.c.fundo)
          c.restore()
          if (k.traco >= 2) {
            rr(c, bx, by, W, H, cantos)
            c.strokeStyle = k.traco >= 4 ? k.cores.tinta : alfa(k.cores.destaque, 0.6)
            c.lineWidth = k.traco >= 4 ? k.traco * 0.8 : 2
            c.stroke()
          }
        }
        if (g < 0.4) for (let j = 0; j < 3; j++) disco(c, bx + W / 2 + (j - 1) * 20 * e, by + H / 2 - Math.max(0, Math.sin(t * 13 - j * 0.9)) * 7, 6 * e, alfa(Y.c.tinta, 0.6 * (1 - g)))
        c.restore()
        p.des(c, (eu ? x + L - w : x) + 30 * e, y + 17 * e, t)
      }, [[d, 'item', eu ? 1.25 : 0.95]])
      return balao
    })
    return pilha(ps.flatMap((p) => [p, 16 * e]))
  },
  cm(X, f) {
    const { e } = X
    const L = Math.min(X.L, 680 * e)
    const w = L - 84 * e - 100 * e
    const A = avatar(X, f.nome, 82 * e, 0.16)
    const T = corpo(X, f.texto, { d: 0.36, px: 36 * e, larg: w, linhas: 5 })
    const d = (T?.fim ?? 0.8) - 0.1
    const n = numero(X, fixa(X, '248'), { d: d + 0.1, px: 27 * e, papel: 'detalhe', cor: X.c.suave, quando: null })
    const pe = fila([
      n && peca(34 * e, 34 * e, d + 0.4, (c, x, y, t) => {
        const u = mola(pr(t, d, 0.4), 2.6)
        if (u <= 0) return
        c.save()
        c.translate(x + 17 * e, y + 17 * e)
        c.scale(u, u)
        const cor = X.p === 'solida' ? '#f0445a' : X.c.realce
        icone(c, 'coracao', 0, 0, 36 * e, cor, 2)
        c.scale((36 * e) / 24, (36 * e) / 24)
        c.translate(-12, -12)
        c.fillStyle = cor
        c.fill(new Path2D('M12 19.6S4.4 15.2 4.4 9.6A4.1 4.1 0 0 1 12 7.4a4.1 4.1 0 0 1 7.6 2.2c0 5.6-7.6 10-7.6 10z'))
        c.restore()
      }, [[d, 'item', 1.3]]),
      n && 10 * e,
      n && { ...n, sons: [] },
      26 * e,
      miudo(X, fixa(X, 'Responder', fixaNo('Responder', X.idioma)), { d: d + 0.1, px: 25 * e, larg: 300, linhas: 1 }),
    ])
    return cartao(X, fila([A, 20 * e, pilha([miudo(X, f.nome, { d: 0.24, px: 28 * e, larg: w, linhas: 1 }), 6 * e, T, 16 * e, pe])], 'topo'), { d: 0, porte: 'medio', pad: [30 * e, 32 * e], barra: 'comentario' })
  },
  de(X, f) {
    const { e } = X
    const w = Math.min(X.L, 700 * e) - 96 * e
    const E = estrelas(X, 40 * e, 0.24)
    const T = texto(X, f.texto, { papel: X.p === 'faixa' || X.p === 'papel' ? 'texto' : 'titulo', px: 46 * e, larg: w, linhas: 6, d: 0.5, caixa: false, lh: 1.18, ritmo: 0.035, peso: X.p === 'faixa' || X.p === 'papel' ? 700 : undefined, esp: X.p === 'nada' ? 0.01 : undefined })
    const d = (T?.fim ?? 0.9) - 0.2
    const N = texto(X, f.nome, { papel: 'texto', px: 34 * e, larg: w - 100 * e, linhas: 1, ate: 2, d: d + 0.1, peso: 700, ent: 'sobe' })
    const quem = fila([f.nome ? avatar(X, f.nome, 72 * e, N?.ini != null ? N.ini - 0.1 : d) : null, 18 * e, pilha([N, 2, miudo(X, f.cargo, { d: d + 0.18, px: 26 * e, larg: w - 100 * e, linhas: 1, ate: 2 })])])
    return cartao(X, pilha([E, 22 * e, T, 28 * e, quem]), { d: 0, barra: 'cliente' })
  },
  eq(X, f) {
    const { k, e } = X
    const ds = lerDados(f.itens, 4, f['itens@'])
    const soma = ds.reduce((a: number, z: Dado) => a + z.v, 0) || 1
    const W = Math.min(X.L, 680 * e) - 96 * e
    const max = Math.max(...ds.map((z) => z.v))
    const T = titulo(X, f.titulo, { d: 0.22, px: 48 * e, larg: W, linhas: 3 })
    const d0 = (T?.fim ?? 0.5) - 0.15
    // (junto com a fala, a opção entra com o nome dela e a barra enche quando o valor é dito)
    const H = horaDados(X, f.itens, ds)
    const ls = ds.map((z, i) => {
      const p = z.v / (ds.some((q) => /%/.test(q.s)) ? 100 : soma)
      const d = H ? Math.max(0.3, Math.min(H[i].v, H[i].nome?.[0] ?? 99) - 0.12) : d0 + i * 0.14
      const enche = H ? Math.max(d + 0.3, H[i].v - 0.05) : d + 0.42
      const dn = H ? enche + 0.03 : d + 0.45
      const quando = H ? H[i].nome : null
      const h = 74 * e
      const maior = z.v === max
      const r = Math.min(k.raio * 0.6, h / 2)
      const N = numero(X, Math.round(p * 100) + '%', { d: dn, px: 38 * e, papel: X.p === 'faixa' || X.p === 'papel' ? 'titulo' : 'detalhe', quando: null })!
      const S = corpo(X, z.nome, { d: d + 0.1, px: 34 * e, larg: W - N.w - 80 * e, linhas: 1, ate: 2, min: 0.6, lh: 1.14, peso: maior ? 700 : undefined, quando })
      const forte = maior && (k.grafico === 'blocos' || X.p === 'listras')
      // (nas vazadas a barra cheia é da cor acesa: o texto por cima dela é escuro)
      const Z: Ctx = vazada(k.placa) ? { ...X, c: { ...X.c, tinta: X.c.sobre, suave: X.c.sobre, realce: X.c.sobre } } : noTom(X, 'destaque')
      const N2 = forte ? numero(Z, Math.round(p * 100) + '%', { d: dn, px: 38 * e, papel: X.p === 'faixa' || X.p === 'papel' ? 'titulo' : 'detalhe', quando: null }) : null
      const S2 = forte ? corpo(Z, z.nome, { d: d + 0.1, px: 34 * e, larg: W - N.w - 80 * e, linhas: 1, ate: 2, min: 0.6, lh: 1.14, peso: 700, quando }) : null
      return naHora(X, peca(W, h, H ? Math.max(enche + 1.15, S?.fim ?? 0) : d + 1.4, (c, x, y, t) => {
        const a = pr(t, d, 0.35)
        if (a <= 0) return
        const u = vai(pr(t, enche, 0.8)) * cl(p)
        c.save()
        c.globalAlpha *= cl(a * 3)
        caixa(c, x, y, W, h, r, alfa(X.c.tinta, 0.09))
        c.save()
        rr(c, x, y, W, h, r)
        c.clip()
        caixa(c, x, y, W * u, h, 0, maior ? alfa(k.cores.destaque, forte ? 1 : 0.42) : alfa(X.c.tinta, 0.14))
        c.restore()
        rr(c, x, y, W, h, r)
        c.strokeStyle = k.traco >= 4 ? k.cores.tinta : maior ? alfa(k.cores.destaque, 0.9) : X.c.fio
        c.lineWidth = k.traco >= 4 ? k.traco * 0.7 : 2.4
        c.stroke()
        const escreve = (de: number, ate: number, a: Peca | null, b: Peca | null) => {
          c.save()
          c.beginPath()
          c.rect(x + de, y, ate - de, h)
          c.clip()
          a?.des(c, x + 24 * e, y + (h - a.h) / 2, t)
          b?.des(c, x + W - b.w - 24 * e, y + (h - b.h) / 2, t)
          c.restore()
        }
        escreve(forte ? W * u : 0, W, S, N)
        if (forte) escreve(0, W * u, S2, N2)
        c.restore()
      }, [[d, 'item', 1 + i * 0.1], ...(maior ? ([[enche + 0.73, 'fim']] as Som[]) : [])]), d)
    })
    return cartao(X, pilha([T, 26 * e, ...ls.flatMap((p) => [p, 14 * e])]), { d: 0, barra: 'enquete' })
  },
  // os momentos de impacto
  ...CENAS,
}

/** A altura do conteúdo de uma placa de porte médio (para igualar duas lado a lado). */
const dentroH = (p: Peca, X: Ctx) => p.h - 56 * X.e - sobraPlaca(X, { porte: 'medio' })

/** Nome e uma linha embaixo, com avatar ou ícone: apresenta alguém, um perfil ou um lugar. */
function pessoa(X: Ctx, nome: string | undefined, linha: string | undefined, o: { ic?: NomeIcone; seguir?: boolean } = {}): Peca {
  const { k, e } = X
  const larg = o.seguir && !X.v ? 880 : X.L
  if ((k.tiras && X.p !== 'nada') || X.p === 'contorno') {
    if (!X.nu) {
      // duas placas que se cobrem
      const papel = X.p === 'papel'
      const t1: Tom = papel ? 'tinta' : 'fundo'
      const t2: Tom = 'destaque'
      const N = titulo(noTom(X, t1), nome, { d: 0.12, px: 74 * e, larg: larg - 150 * e, linhas: 1, ate: 2, min: 0.5, caixa: o.seguir ? false : undefined }) ?? vazio()
      const a = cartao(X, o.ic ? fila([icon(noTom(X, t1), o.ic, 58 * e, 0.1), 16 * e, N]) : N, { d: 0, tom: t1, porte: 'fino', pad: [(papel ? 10 : 14) * e, 32 * e], giro: papel ? -0.014 : X.p === 'contorno' ? -0.016 : undefined })
      const C2 = corpo(noTom(X, t2), linha, { d: 0.44, px: 36 * e, larg: larg - 120 * e, linhas: 1, ate: 2, min: 0.6, peso: papel ? 600 : 700 })
      const b = C2 && cartao(X, C2, { d: 0.3, tom: t2, porte: 'fino', n: 2, pad: [9 * e, 24 * e], giro: papel ? 0.01 : X.p === 'contorno' ? 0.014 : undefined })
      const dx = (X.p === 'faixa' ? -6 : 34) * e
      const p = pilha([a, X.p === 'faixa' ? 4 * e : -9 * e, b && movida({ ...b, w: b.w + Math.max(0, dx) }, dx, 0)])
      const tape = papel && !o.ic ? peca(p.w, p.h, 0.5, (c, x, y, t) => { if (t < 0.34) return; c.save(); c.translate(x + a.w - 20 * e, y - 4 * e); c.rotate(0.62); fita(c, -46 * e, -13 * e, 92 * e, 27 * e, X.n); c.restore() }) : null
      return tape ? { ...camadas([p, tape], p.w, p.h), sons: p.sons } : p
    }
  }
  const semAvatar = X.p === 'nada' || X.p === 'linhas' || (X.p === 'tecnica' && !o.ic)
  const A = o.ic ? (semAvatar ? icon(X, o.ic, 62 * e, 0.22) : avatar(X, '', 88 * e, 0.2, o.ic)) : semAvatar ? null : avatar(X, nome, 92 * e, 0.2)
  // (junto com a fala, o clique espera o convite)
  const clica = Math.max(1.7, hora(X, linha, 0, -1.1))
  const seguir = o.seguir && X.p !== 'nada' ? fixa(X, 'Seguir', fixaNo('Seguir', X.idioma)).trim() : ''
  const B = seguir ? botao(X, seguir, { d: 0.7, px: 30, clica, larg: 300 * e }) : null
  const w = larg - (A ? A.w + 24 * e : 0) - (B ? B.w + 26 * e : 0) - 110 * e
  const N = titulo(X, nome, { d: 0.26, px: 54 * e, larg: w, linhas: 1, ate: 2, min: 0.45, caixa: o.seguir ? false : undefined })
  const L = corpo(X, linha, { d: 0.5, px: 32 * e, larg: w, linhas: 1, ate: 2, min: 0.6, cor: X.c.suave, ital: k.enfase === 'italico' })
  const fio = X.p === 'nada' || X.p === 'linhas' ? deLado(peca(Math.max(N?.w ?? 0, 120 * e), 2, 0.9, (c, x, y, t) => caixa(c, x, y, Math.max(N?.w ?? 0, 120 * e) * freia(pr(t, 0.4, 0.7)), 2, 0, X.c.realce))) : null
  const txt = pilha([N, (fio ? 10 : 2) * e, fio, 10 * e, L])
  const redonda = X.p === 'vidro' || X.p === 'degrade'
  const dentro = fila([A, 22 * e, txt, 26 * e, B ?? (redonda && A ? vazio(1, 1) : null)])
  const card = cartao(X, dentro, { d: 0, porte: 'medio', pilula: redonda, pad: redonda ? [18 * e, A && !semAvatar ? 24 * e : 44 * e] : X.p === 'nada' ? [0, 0] : [22 * e, 30 * e], barra: o.ic === 'pino' ? 'local' : 'perfil' })
  if (!B) return card
  const c2 = vemClicar(card, clica, X, card.dir ? (90 * e) / card.w : 1 - (90 * e) / card.w, 0.62)
  return { ...c2, sons: [...card.sons.filter((s, i, l) => l.findIndex((z) => z[1] === 'entra') === i || s[1] !== 'entra')] }
}
/** O ponto que pulsa em cima do detalhe apontado. */
function ponteiro(c: C, X: Ctx, x: number, y: number, t: number) {
  const u = mola(pr(t, 0, 0.35), 2)
  if (u <= 0) return
  const { k, e } = X
  const cor = k.cores.destaque
  const T = (t % 1.4) / 1.4
  const R = 13 * e
  c.save()
  c.globalAlpha *= (1 - T) * 0.7
  c.strokeStyle = cor
  c.lineWidth = 4
  if (X.p === 'tecnica' || X.p === 'janela') c.strokeRect(x - R - 30 * T, y - R - 30 * T, (R + 30 * T) * 2, (R + 30 * T) * 2)
  else {
    c.beginPath()
    c.arc(x, y, R + 32 * T, 0, 7)
    c.stroke()
  }
  c.restore()
  c.save()
  sombra(c, 'rgba(0,0,0,.45)', 10, 0, 3)
  if (X.p === 'tecnica' || X.p === 'janela' || X.p === 'contorno') {
    if (k.traco >= 4) caixa(c, x - R * u - 4, y - R * u - 4, R * 2 * u + 8, R * 2 * u + 8, 0, k.cores.tinta)
    caixa(c, x - R * u, y - R * u, R * 2 * u, R * 2 * u, 0, cor)
  } else {
    disco(c, x, y, R * u + 5, '#ffffff')
    disco(c, x, y, R * u, cor)
  }
  c.restore()
}
/** O destaque em volta de um ponto da imagem, do jeito do kit. */
function alvo(c: C, X: Ctx, x: number, y: number, rx: number, ry: number, t: number) {
  const { k } = X
  const cor = k.cores.destaque
  const u = vai(pr(t, 0.05, 0.55))
  if (u <= 0) return
  c.save()
  sombra(c, 'rgba(0,0,0,.45)', 14, 0, 4)
  c.strokeStyle = cor
  c.lineCap = c.lineJoin = 'round'
  const passo = Math.floor(t * 5) % 3
  switch (X.p) {
    case 'papel':
    case 'rabisco':
    case 'contorno':
    case 'faixa':
    case 'listras': {
      const lw = X.p === 'contorno' || X.p === 'faixa' ? 14 : 9
      if (X.p === 'contorno') {
        c.strokeStyle = k.cores.tinta
        c.lineWidth = lw + 9
        linhaAte(c, volta(x, y, rx, ry, X.n + passo * 3, 1.1), u)
        c.stroke()
      }
      c.strokeStyle = X.p === 'papel' ? k.cores.destaque2 : cor
      c.lineWidth = lw
      linhaAte(c, volta(x, y, rx, ry, X.n + passo * 3, 1.1), u)
      c.stroke()
      if (X.p === 'listras') {
        c.strokeStyle = k.cores.destaque2
        linhaAte(c, volta(x, y, rx - 14, ry - 14, X.n + passo * 3, 1.1), vai(pr(t, 0.15, 0.55)))
        c.stroke()
      }
      break
    }
    case 'tecnica':
    case 'janela':
    case 'solida': {
      // cantos de mira ou caixa de seleção
      const s = 1.35 - 0.35 * u
      const [a, b] = [rx * s, ry * s]
      if (X.p === 'solida') {
        c.globalAlpha *= cl(u * 2)
        c.lineWidth = 5
        rr(c, x - a, y - b, a * 2, b * 2, 22)
        c.stroke()
        c.shadowColor = 'transparent'
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          caixa(c, x + i * a - 11, y + j * b - 11, 22, 22, 5, '#ffffff')
          c.lineWidth = 4
          c.strokeRect(x + i * a - 9, y + j * b - 9, 18, 18)
        }
      } else {
        const q = 46
        c.globalAlpha *= cl(u * 2)
        c.lineCap = 'butt'
        c.lineJoin = 'miter'
        c.lineWidth = X.p === 'janela' ? 9 : 5
        c.beginPath()
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          c.moveTo(x + i * a - i * q, y + j * b)
          c.lineTo(x + i * a, y + j * b)
          c.lineTo(x + i * a, y + j * b - j * q)
        }
        c.stroke()
        if (X.p === 'tecnica' && Math.floor(t * 2) % 2 === 0) {
          c.lineWidth = 2
          c.beginPath()
          c.moveTo(x - 16, y)
          c.lineTo(x + 16, y)
          c.moveTo(x, y - 16)
          c.lineTo(x, y + 16)
          c.stroke()
        }
      }
      break
    }
    default: {
      // um anel de luz fino que se fecha, com um ponto que corre por ele
      const lw = k.grafico === 'fino' ? 4 : 7
      const pts = Array.from({ length: 73 }, (_, i): [number, number] => [x + Math.cos(-1.57 + (i / 72) * 6.2832) * rx, y + Math.sin(-1.57 + (i / 72) * 6.2832) * ry])
      if (k.grafico !== 'fino') sombra(c, alfa(cor, 0.9), 30)
      c.strokeStyle = k.grafico === 'fino' ? cor : degrade(c, x - rx, y - ry, x + rx, y + ry, X.c.grad)
      c.lineWidth = lw
      linhaAte(c, pts, u)
      c.stroke()
      const [px, py] = pontoEm(pts, u < 1 ? u : (t * 0.22) % 1)
      disco(c, px, py, lw * 1.7, '#ffffff')
    }
  }
  c.restore()
}

/** Onde cada tipo entra por padrão: encostado numa lateral, longe do rosto e acima da legenda. */
export const LUGAR: Record<TplId, Lugar> = {
  tt: { h: 'esq', v: 'topo' }, cp: { h: 'esq', v: 'topo' }, ma: { h: 'esq', v: 'topo' }, en: { h: 'centro', v: 'meio' },
  let: { h: 'esq', v: 'topo' }, hl: { h: 'esq', v: 'topo' }, qt: { h: 'esq', v: 'topo', p: 'base' }, tw: { h: 'esq', v: 'topo' },
  nc: { h: 'esq', v: 'base' }, so: { h: 'esq', v: 'base' }, lo: { h: 'esq', v: 'topo', p: 'topo' }, ft: { h: 'esq', v: 'base' },
  cx: { h: 'dir', v: 'topo', p: 'base' }, co: { h: 'dir', v: 'meio', p: 'base' }, ci: { h: 'dir', v: 'meio', p: 'meio' }, vs: { h: 'centro', v: 'base', largo: true }, qz: { h: 'dir', v: 'topo', p: 'base' },
  fo: { h: 'centro', v: 'base', largo: true }, al: { h: 'dir', v: 'topo', p: 'base' },
  ls: { h: 'esq', v: 'topo', p: 'base' }, ck: { h: 'dir', v: 'topo', p: 'base' }, et: { h: 'esq', v: 'topo', p: 'base' }, rk: { h: 'esq', v: 'topo', p: 'base' }, lt: { h: 'centro', v: 'base', largo: true },
  nb: { h: 'dir', v: 'topo' }, pb: { h: 'dir', v: 'topo' }, an: { h: 'dir', v: 'topo' }, gb: { h: 'dir', v: 'topo', p: 'base' }, gl: { h: 'dir', v: 'topo', p: 'base' }, ad: { h: 'dir', v: 'topo' }, pr: { h: 'dir', v: 'topo' }, ct: { h: 'dir', v: 'topo' },
  bt: { h: 'centro', v: 'base' }, bu: { h: 'centro', v: 'base' }, no: { h: 'dir', v: 'topo', p: 'topo' }, ch: { h: 'dir', v: 'topo', p: 'base' }, cm: { h: 'esq', v: 'base' }, de: { h: 'esq', v: 'topo', p: 'base' }, eq: { h: 'dir', v: 'topo', p: 'base' },
  ...(Object.fromEntries(CENA_IDS.map((k) => [k, { h: 'centro', v: 'meio' }])) as Record<CenaId, Lugar>),
  lv: { h: 'centro', v: 'meio' },
}
export type { OpTexto }
