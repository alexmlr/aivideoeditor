// As peças dos motions: textos, placas, rótulos, marcadores, números e gráficos. Cada uma sabe o tamanho dela, quando acaba de entrar,
// os sons que faz e como se desenha no instante t, do jeito do kit. Os tipos de motion (motionTipos.ts) só as arrumam.
import { alfa, contraste, legivel, mistura, vazada, type FichaKit } from '../core/kits'
import { chaveDito, palavrasDito } from '../core/motion'
import { janelaNo } from '../core/palavrasFixas'
import { estiloDe } from './motionEstilos'
import { escalaDe, faisca, guardado, pontas, type Corpo } from './motionEstilo'
import type { Cena } from './motionCenas'
import { ESPIA, espiando } from './motionFormas'
import type { EventoSom } from './motionSom'
import {
  acaso, caixa, chega, cl, degrade, disco, freia, icone, inclinada, linhaAte, mola, pr, risco, rr, vai, volta, type C, type Cor, type NomeIcone,
} from './motionBase'
import { compor, digitado, emTexto, fimEnf, fixa, noTom, pintarTexto, semMarcas, sombra, somEnf, tempoDe, type Bloco, type Ctx, type OpTexto, type Tom } from './motionEscrita'
import { barraDe, DURA, fita, FOLGA, listrasDe, PLACAS, PORTE, type DesPlaca, type OpPlaca } from './motionPlacas'

/** Quando (s), o quê e o tom (1 = o normal). */
export type Som = [number, EventoSom, number?]
export interface Peca {
  w: number
  h: number
  /** Quando ela acaba de entrar (s). */
  fim: number
  sons: Som[]
  des: (c: C, x: number, y: number, t: number) => void
  /** Fica por cima das vizinhas (a etiqueta colada na borda de uma placa). */
  alta?: boolean
  /** O clarão atrás dela: numa cena, ele vai por baixo da imagem de quem fala, que nunca fica manchada. */
  veu?: Peca['des']
  /** Só nos motions que acompanham a fala: quando ela começa a aparecer (s)… */
  ini?: number
  /** …e a altura que ela ocupa a partir de cada instante [s, px]: a placa cresce com o que vai sendo dito. */
  cresce?: Degrau[]
  /** É um momento de impacto: a imagem de quem fala também se mexe, e quem desenha é o motor das cenas (motionCenas.ts). */
  cena?: Cena
  /** Tem texto em árabe ou hebraico: o que se arruma da esquerda para a direita vai ao contrário. */
  dir?: boolean
  /** Tem um lado (uma seta, um fio que começa na esquerda): junto de um texto desses, ela se vira também. */
  vira?: boolean
}
type Degrau = [number, number]
export type Alinha = 'esq' | 'centro' | 'dir'
type Item = Peca | number | null | false | undefined

// ---------- arrumar ----------
export const vazio = (w = 0, h = 0): Peca => ({ w, h, fim: 0, sons: [], des: () => undefined })
export function peca(w: number, h: number, fim: number, des: Peca['des'], sons: Som[] = []): Peca {
  return { w, h, fim, sons, des }
}
const porCima = <T extends { p: Peca }>(ps: T[]): T[] => (ps.some((q) => q.p.alta) ? [...ps.filter((q) => !q.p.alta), ...ps.filter((q) => q.p.alta)] : ps)
const junta = (ps: Peca[]) => ({ fim: Math.max(0, ...ps.map((p) => p.fim)), sons: ps.flatMap((p) => p.sons), ...(ps.some((p) => p.dir) && { dir: true }) })
/** A mesma peça vista no espelho. */
const espelhada = (p: Peca): Peca => ({
  ...p,
  des(c, x, y, t) {
    c.save()
    c.translate(2 * x + p.w, 0)
    c.scale(-1, 1)
    p.des(c, x, y, t)
    c.restore()
  },
})
/** O lado em que uma peça encosta: a que se lê da direita para a esquerda encosta na direita. */
const lado = (al: Alinha, dir?: boolean): Alinha => (al === 'esq' && dir ? 'dir' : al)
/** Em ordem de hora, só os que aumentam a altura; os quase juntos viram um. */
function degraus(ds: Degrau[]): Degrau[] {
  const out: Degrau[] = []
  for (const [t, a] of ds.slice().sort((x, y) => x[0] - y[0] || y[1] - x[1])) {
    const u = out[out.length - 1]
    if (u && a <= u[1] + 0.5) continue
    if (u && t - u[0] < 0.18) u[1] = a
    else out.push([t, a])
  }
  return out
}
/** Quando o arranjo começa a aparecer e como ele cresce. O que não tem hora própria (um fio, um ícone) vem com a peça de trás. */
function horas(ps: { p: Peca; y: number }[]): Pick<Peca, 'ini' | 'cresce'> {
  const inis = ps.flatMap(({ p }) => p.ini ?? [])
  if (!inis.length) return {}
  const ini = Math.min(...inis)
  let antes = ini
  return { ini, cresce: degraus(ps.flatMap(({ p, y }) => {
    antes = p.ini ?? antes
    return (p.cresce ?? [[antes, p.h]]).map(([t, a]): Degrau => [t, y + a])
  })) }
}
/** A peça com hora própria, nos motions que acompanham a fala. */
export const naHora = (X: Ctx, p: Peca, d: number): Peca => (X.dito ? { ...p, ini: d } : p)
/** Quando o texto `s` começa a ser dito, menos `antes` (o que chega na frente dele) e nunca antes de `piso`. Fora da fala, `d`. */
export function hora(X: Ctx, s: string | undefined, d: number, antes = 0.12, piso = 0): number {
  const q = X.dito?.[chaveDito(s ?? '')]
  return q ? Math.max(piso, q[0] - antes) : d
}
/** A hora das palavras de um pedaço da linha (o nome ou o valor), contadas do começo ou do fim dela. */
export function ditoEm(X: Ctx, linha: string, pedaco: string, doFim = false): number[] | undefined {
  const q = X.dito?.[chaveDito(linha)]
  const n = q && palavrasDito(pedaco).length
  return n ? (doFim ? q.slice(-n) : q.slice(0, n)) : undefined
}
/** Uma embaixo da outra. Os números são os espaços (negativo = uma cobre a outra; os que sobram nas pontas somem). */
export function pilha(xs: Item[], al: Alinha = 'esq', larg = 0): Peca {
  const ps: { p: Peca; y: number }[] = []
  let h = 0
  let vao = 0
  for (const x of xs) {
    if (typeof x === 'number') vao = vao ? Math.max(vao, x) : x
    else if (x) {
      if (ps.length) h += vao
      vao = 0
      ps.push({ p: x, y: h })
      h += x.h
    }
  }
  const w = Math.max(larg, ...ps.map((q) => q.p.w), 0)
  const ordem = porCima(ps)
  if (ps.some((q) => q.p.dir)) {
    al = lado(al, true)
    for (const q of ps) if (q.p.vira) q.p = espelhada(q.p)
  }
  return {
    w, h, ...junta(ps.map((q) => q.p)), ...horas(ps),
    des: (c, x, y, t) => ordem.forEach((q) => q.p.des(c, x + (al === 'esq' ? 0 : al === 'centro' ? (w - q.p.w) / 2 : w - q.p.w), y + q.y, t)),
  }
}
/** Uma ao lado da outra. */
export function fila(xs: Item[], al: 'topo' | 'meio' | 'base' = 'meio'): Peca {
  const ps: { p: Peca; x: number }[] = []
  let w = 0
  let vao = 0
  const aoContrario = xs.some((x) => x && typeof x === 'object' && x.dir)
  for (const x of aoContrario ? xs.toReversed() : xs) {
    if (typeof x === 'number') vao = vao ? Math.max(vao, x) : x
    else if (x) {
      if (ps.length) w += vao
      vao = 0
      ps.push({ p: aoContrario && x.vira ? espelhada(x) : x, x: w })
      w += x.w
    }
  }
  const h = Math.max(0, ...ps.map((q) => q.p.h))
  const ordem = porCima(ps)
  const H = horas(ps.map(({ p }) => ({ p, y: 0 })))
  return {
    w, h, ...junta(ps.map((q) => q.p)), ...(H.ini != null && { ini: H.ini, cresce: al === 'topo' ? H.cresce : [[H.ini, h]] }),
    des: (c, x, y, t) => ordem.forEach((q) => q.p.des(c, x + q.x, y + (al === 'topo' ? 0 : al === 'meio' ? (h - q.p.h) / 2 : h - q.p.h), t)),
  }
}
/** Uma por cima da outra, a partir do mesmo canto. */
export function camadas(ps: Peca[], w = Math.max(...ps.map((p) => p.w)), h = Math.max(...ps.map((p) => p.h))): Peca {
  return { w, h, ...junta(ps), ...horas(ps.flatMap((p) => (p.ini == null ? [] : { p, y: 0 }))), des: (c, x, y, t) => ps.forEach((p) => p.des(c, x, y, t)) }
}
/** A mesma peça, deslocada (sem mudar o lugar que ela ocupa). */
export const movida = (p: Peca, dx: number, dy: number): Peca => ({ ...p, des: (c, x, y, t) => p.des(c, x + dx, y + dy, t) })
/** A mesma peça numa caixa maior. */
export function naCaixa(p: Peca, w: number, h: number, al: Alinha = 'centro'): Peca {
  al = lado(al, p.dir)
  return { ...p, w, h, ...(p.ini != null && { cresce: undefined }), des: (c, x, y, t) => p.des(c, x + (al === 'esq' ? 0 : al === 'centro' ? (w - p.w) / 2 : w - p.w), y + (h - p.h) / 2, t) }
}
/** Aparece de uma vez, um pouco maior, no instante d. */
export function surge(p: Peca, d: number, L = 0.4): Peca {
  return {
    ...p, fim: Math.max(p.fim, d + L),
    des: (c, x, y, t) => {
      const u = pr(t, d, L)
      if (u <= 0) return
      if (u >= 1) return p.des(c, x, y, t)
      c.save()
      c.globalAlpha *= cl(u * 3)
      const s = Math.max(0.01, mola(u, 1.9))
      c.translate(x + p.w / 2, y + p.h / 2)
      c.scale(s, s)
      p.des(c, -p.w / 2, -p.h / 2, t)
      c.restore()
    },
  }
}

// ---------- textos ----------
/** Os sons de um texto chegando: só os que se ouvem no jeito do kit. */
export function sonsTexto(X: Ctx, B: Bloco, o: OpTexto, T: ReturnType<typeof tempoDe>): Som[] {
  const out: Som[] = []
  if (o.papel === 'titulo' && T.ws) {
    if (T.ent === 'digita') out.push(...digitado(B, T).toques.slice(0, 60).map((d, i): Som => [d, 'digita', 1 + acaso(i) * 0.1]))
    else if (T.ent === 'embaralha' || T.ent === 'escreve') T.ws.slice(0, 12).forEach((d, i) => out.push([d, T.ent === 'escreve' ? 'digita' : 'tique', 1 + acaso(i) * 0.3]))
    else if (T.ent === 'estica' || T.ent === 'mola') out.push([T.d + 0.1, 'bate'])
  } else if (o.papel === 'titulo') {
    if (T.ent === 'digita') for (let i = 0; i < B.nl && i < 46; i++) out.push([T.d + i * T.passo, 'digita', 1 + acaso(i) * 0.1])
    else if (T.ent === 'embaralha') for (let i = 0; i < Math.min(9, B.nl); i++) out.push([T.d + i * 0.055, 'tique', 1 + acaso(i) * 0.4])
    else if (T.ent === 'escreve') out.push([T.d, 'digita', 1])
    else if (T.ent === 'estica' || T.ent === 'mola') out.push([T.d + 0.1, 'bate'])
  }
  if (B.ls.some((l) => l.ps.some((p) => p.en)) && ['marca', 'circulo', 'sublinha', 'onda', 'pincel', 'raios'].includes(X.k.enfase)) out.push([somEnf(B, T), 'marca'])
  return out
}
export interface Texto extends Peca {
  /** Em quantas linhas ele ficou e quanto encolheu para caber (1 = nada). */
  linhas?: number
  coube?: number
  /** Na entrada que digita: a hora de cada letra e onde está a ponta da escrita (px). */
  escrita?: ReturnType<typeof digitado>
}
export function texto(X: Ctx, s: string | undefined, o: OpTexto): Texto | null {
  if (!String(s ?? '').replace(/\*/g, '').trim()) return null
  const B = compor(X, s!, o)
  const quando = o.quando === undefined ? X.dito?.[chaveDito(s!)] : o.quando
  const T = tempoDe(X, B, { ...o, quando })
  return {
    w: B.w, h: B.h, linhas: B.ls.length, coube: B.coube, fim: fimEnf(X, B, T), sons: sonsTexto(X, B, o, T), des: (c, x, y, t) => pintarTexto(c, X, B, T, x, y, t, o.cor ?? X.c.tinta, o.alinha),
    // (a frase longa abre espaço linha por linha)
    ...(X.dito && { ini: T.d, cresce: T.ws ? degraus(B.ls.map((l, i): Degrau => [T.ws![l.ps[0].i], (i + 1) * B.lh])) : [[T.d, B.h]] }),
    ...(T.ent === 'digita' && { escrita: digitado(B, T) }),
    ...(B.dir && { dir: true }),
  }
}
type OpT = Partial<OpTexto> & { d: number }
export const titulo = (X: Ctx, s: string | undefined, o: OpT) => texto(X, s, { papel: 'titulo', px: 66 * X.e, larg: X.L, linhas: 3, ...o })
export const corpo = (X: Ctx, s: string | undefined, o: OpT) => texto(X, s, { papel: 'texto', px: 36 * X.e, larg: X.L, linhas: 5, ritmo: o.ent ? undefined : 0.022, ent: X.k.entrada === 'mascara' || X.k.entrada === 'escreve' ? undefined : 'sobe', min: 0.74, ...o })
export const miudo = (X: Ctx, s: string | undefined, o: OpT) => texto(X, s, { papel: 'detalhe', px: 27 * X.e, larg: X.L, linhas: 2, cor: X.c.suave, ent: X.k.entrada === 'mascara' || X.k.entrada === 'escreve' ? undefined : 'sobe', min: 0.8, ...o })

// ---------- as peças do estilo ----------
const feitas = new WeakMap<FichaKit, Map<string, (c: C, s?: number) => void>>()
/** Uma peça (botão, balão, bolinha, linha…) no material do estilo, a partir de (x, y). false = a placa é uma das doze primeiras: quem chama a desenha. */
export function forma(c: C, X: Ctx, x: number, y: number, w: number, h: number, o: { tipo: Corpo['tipo']; tom?: Tom; cor?: string; r?: number; n?: number; lado?: 'esq' | 'dir'; s?: number }): boolean {
  const E = estiloDe(X.k.placa)
  if (!E || w < 2 || h < 2) return !!E
  const tom = o.tom ?? 'destaque'
  const cs = X.k.cores
  const cor = o.cor ?? (tom === 'fundo' ? X.c.fundo : cs[tom])
  const luz = tom === 'fundo' ? (o.tipo === 'balao' ? cs.destaque2 : cs.destaque) : cs[tom]
  const q: Corpo = { cor, luz, tipo: o.tipo, porte: 'fino', r: Math.min(o.r ?? X.k.raio * X.e * 0.6, h / 2, w / 2), n: X.n + (o.n ?? 0) * 3.1, lado: o.lado }
  let m = feitas.get(X.k)
  if (!m) feitas.set(X.k, (m = new Map()))
  const chave = [o.tipo, Math.round(w), Math.round(h), cor, luz, Math.round(q.r), q.n.toFixed(1), o.lado].join('|')
  let p = m.get(chave)
  if (!p) m.set(chave, (p = guardado(w, h, 44, (g) => E.peca(g, X, w, h, q))))
  c.save()
  c.translate(x, y)
  p(c, o.s)
  c.restore()
  return true
}
/** A cor do que vai por cima de uma peça de destaque (nas vazadas, a própria cor acesa). */
export const emCima = (X: Ctx, tom: 'destaque' | 'destaque2' = 'destaque') => (vazada(X.k.placa) ? (tom === 'destaque' ? X.c.realce : X.c.realce2) : tom === 'destaque' ? X.c.sobre : X.c.sobre2)
/** O que uma placa tem de altura além do texto e das folgas (a barra da janela, as listras, as bordas do estilo). */
export function sobraPlaca(X: Ctx, o: Pick<OpPlaca, 'porte' | 'pilula'>): number {
  const b = X.nu ? null : estiloDe(X.k.placa)?.bordas?.(X, { d: 0, ...o })
  return barraDe(X, o) + listrasDe(X, o) + (b ? b[0] + b[2] : 0)
}
/** A placa chega um pouco antes do primeiro texto dela. A que abre o motion entra com ele: o primeiro texto nunca demora. */
const chegaPlaca = (d: number, ini: number | undefined) => (ini == null || (d < 0.1 && ini < 0.9) ? d : Math.max(d, ini - 0.25))
/** O rótulo que vai na barra da janela, dito antes do resto: ela já abre com ele, e o corpo dela, quando o texto chega. */
function comRotulo(p: Peca, t: number | ''): Peca {
  if (p.ini == null || !(t !== '' && t < p.ini - 0.45)) return p
  return { ...p, ini: t, cresce: [[t, 0], ...(p.cresce ?? [[p.ini, p.h] as Degrau])] }
}
/** O nome na barra da janela: um texto da pessoa muda com o campo dele; os outros ("lista.txt"), ela troca à parte. */
const nomeBarra = (X: Ctx, b: string) =>
  !b.trim() || Object.entries(X.campos ?? {}).some(([k, v]) => !/[#@]/.test(k) && semMarcas(v).length > 1 && b.includes(semMarcas(v))) ? b : fixa(X, b.replace(/\d+/g, ''), janelaNo(b, X.idioma))
/** O conteúdo numa placa do kit. O que está dentro deve ter sido montado com `noTom(X, tom)`. */
export function cartao(X: Ctx, conteudo: Peca, o: OpPlaca): Peca {
  const q = PORTE[o.porte ?? 'grande']
  const naBarra = barraDe(X, o) ? (o.barra ?? '').replace(/^! /, '') : ''
  const dentro = comRotulo(conteudo, naBarra && hora(X, naBarra, NaN))
  const d = chegaPlaca(o.d, dentro.ini)
  const Y = noTom(X, o.tom ?? 'fundo')
  const E = X.nu ? undefined : estiloDe(X.k.placa)
  const [fv, fh] = o.pad ?? (X.nu ? [0, 0] : (E?.folga ?? FOLGA[X.p]).map((v) => v * q * X.e))
  const [bt, br, bb, bl] = E?.bordas?.(X, o) ?? [0, 0, 0, 0]
  const topo = barraDe(X, o)
  const n = X.n + (o.n ?? 0) * 13.7
  const listras = listrasDe(X, o)
  const w = Math.max(o.larg ?? 0, dentro.w + fh * 2 + listras + bl + br)
  const sobra = fv * 2 + topo + listras + bt + bb
  const h = dentro.h + sobra
  const pintar = (h: number): DesPlaca => {
    const r = o.pilula ? h / 2 : Math.min(X.k.raio * X.e * (o.porte === 'fino' ? 0.6 : o.porte === 'medio' ? 0.8 : 1), h / 2)
    return X.nu ? (c, t, f) => ((c.globalAlpha *= cl(t / 0.2)), f()) : (E?.placa ?? PLACAS[X.p])(Y, w, h, o, r, n)
  }
  const pinta = pintar(h)
  const abre = X.nu || (X.p === 'nada' && !E) ? null : abrir(dentro, d, sobra, pintar, pinta)
  // (os elementos do template, só no cartão principal)
  const espia = X.nu || o.n || o.pilula || (o.porte ?? 'grande') !== 'grande' ? null : espiando(X, w, h, d)
  const corBarra = Y.c.fundo === X.k.cores.fundo ? X.k.cores.extra : X.k.cores.fundo
  const nome = topo && o.barra ? miudo({ ...Y, solto: false }, nomeBarra(X, o.barra), { d: Math.max(d + 0.22, hora(X, naBarra, 0)), px: 25 * X.e, larg: w - topo * 3.2, linhas: 1, cor: legivel(X.k.cores.tinta, corBarra, 4.5), ent: 'corte' }) : null
  const al = lado(o.al ?? 'esq', dentro.dir)
  const dx = al === 'centro' ? (w - listras + bl - br - dentro.w) / 2 : al === 'dir' ? w - listras - br - fh - dentro.w : bl + fh
  return {
    w, h,
    fim: Math.max(dentro.fim, d + (X.nu ? 0.2 : (E?.dura ?? DURA[X.p])), nome?.fim ?? 0, espia ? d + ESPIA : 0),
    sons: [[d, 'entra', 1 + (o.n ?? 0) * 0.06], ...dentro.sons],
    ...(dentro.ini != null && { ini: d }),
    ...(dentro.dir && { dir: true }),
    des(c, x, y, t) {
      if (t < d) return
      const A = abre?.(t)
      c.save()
      c.translate(x, y)
      espia?.(c, A?.h ?? h, t)
      if (A) c.scale(1, A.k)
      ;(A?.pinta ?? pinta)(c, t - d, () => {
        if (A) {
          // (só a placa se estica; o que ainda não tem lugar nela não aparece)
          c.scale(1, 1 / A.k)
          c.beginPath()
          c.rect(-60, -200, w + 120, 200 + A.h)
          c.clip()
        }
        nome?.des(c, 18 * X.e, (topo - nome.h) / 2 - 1, t)
        dentro.des(c, dx, topo + bt + fv, t)
      })
      c.restore()
    },
  }
}
/** A placa que cresce com a fala: no instante t, a pintura da altura em uso, quanto dela já abriu e onde ela acaba. null = já está inteira. */
function abrir(dentro: Peca, d: number, sobra: number, pintar: (h: number) => DesPlaca, inteira: DesPlaca) {
  const hs: Degrau[] = []
  for (const [t, a] of dentro.cresce ?? []) {
    const u = hs[hs.length - 1]
    // (o que aparece logo no começo já entra com ela)
    if (!u) hs.push([d, a])
    else if (t <= d + 0.45) u[1] = a
    else hs.push([t, a])
  }
  if (hs.length < 2) return null
  hs[hs.length - 1][1] = dentro.h
  const alturas = hs.map(([, a]) => a + sobra)
  const fim = hs[hs.length - 1][0] + ABRE - ADIANTA
  const feitas: DesPlaca[] = []
  return (t: number) => {
    if (t >= fim) return null
    const H = hs.reduce((s, [q], i) => (i ? s + (alturas[i] - alturas[i - 1]) * chega(pr(t, q - ADIANTA, ABRE)) : s), alturas[0])
    const i = alturas.findIndex((a) => H <= a + 0.5)
    const k = H / alturas[i]
    return { pinta: (feitas[i] ??= i === hs.length - 1 ? inteira : pintar(alturas[i])), k: k > 0.998 ? 1 : k, h: H }
  }
}
/** Quanto a placa leva para abrir espaço, e quanto antes do texto ela começa (s). */
const ABRE = 0.34
const ADIANTA = 0.22

/** O título com cada linha numa tira do kit. */
export function tiras(X: Ctx, s: string, o: { d: number; px: number; larg: number; linhas?: number; enf?: string; tons?: Tom[] }): Peca {
  const B = compor(X, s, { papel: 'titulo', px: o.px, larg: o.larg - 90 * X.e, linhas: o.linhas ?? 3, d: 0, enf: o.enf })
  const papel = X.p === 'papel'
  const tons = o.tons ?? (papel ? ['tinta', 'fundo', 'tinta', 'fundo'] : ['fundo', 'fundo', 'fundo', 'fundo'])
  // (junto com a fala, cada tira entra com a primeira palavra dela)
  const q = X.dito?.[chaveDito(s)]
  const aosPoucos = q && q[q.length - 1] - q[0] > 0.05
  return pilha(
    B.ls.flatMap((l, i): (Peca | number)[] => {
      const lin = emTexto(l.ps.map((p) => (p.en ? { ...p, s: '*' + p.s + '*' } : p)))
      const tom = tons[i % tons.length]
      const dela = aosPoucos ? q.slice(l.ps[0].i, l.ps[0].i + l.ps.length) : null
      const d = dela ? Math.max(o.d, dela[0] - 0.12) : Math.max(o.d, (q?.[0] ?? 0) - 0.12) + i * 0.13
      const p = titulo(noTom(X, tom), lin, { d: d + 0.12, px: o.px * B.coube, larg: 9999, linhas: 1, quando: dela })!
      const t = cartao(X, p, { d, tom, porte: 'fino', n: i + 1, pad: [papel ? 9 * X.e : 11 * X.e, papel ? 26 * X.e : 34 * X.e], giro: papel ? (acaso(X.n + i) - 0.5) * 0.026 : undefined })
      const dx = papel ? [0, 24, 8, 30][i % 4] * X.e : i * -0.2 * t.h * 0.5 + (B.ls.length - 1) * t.h * 0.1
      return [movida({ ...t, w: t.w + Math.max(0, dx) }, dx, 0), papel ? -5 * X.e : 7 * X.e]
    }),
  )
}

// ---------- o rótulo pequeno ----------
export function selo(X: Ctx, s: string | undefined, d: number, tom: 'destaque' | 'destaque2' = 'destaque'): Peca | null {
  if (!String(s ?? '').trim()) return null
  const h = Math.max(d, hora(X, s, d))
  const p = desSelo(X, s!, h, tom)
  return X.dito ? { ...p, ini: h, fim: Math.max(p.fim, (X.dito[chaveDito(s!)]?.at(-1) ?? 0) + 0.6) } : p
}
function desSelo(X: Ctx, s: string, d: number, tom: 'destaque' | 'destaque2'): Peca {
  const { k, c: K, e } = X
  const fundo = tom === 'destaque' ? K.destaque : K.destaque2
  const sobre = tom === 'destaque' ? K.sobre : K.sobre2
  const realce = tom === 'destaque' ? K.realce : K.realce2
  const T = (o: Partial<OpTexto>) => miudo(X, s, { d: d + 0.08, px: 25 * e, linhas: 1, ent: 'sobe', ...o })!
  switch (k.selo) {
    case 'pilula': {
      const vivo = X.p === 'listras' || X.solto
      const p = T({ cor: vivo ? sobre : X.p === 'solida' ? realce : K.tinta, px: 24 * e })
      const [w, h] = [p.w + 42 * e, p.h + 15 * e]
      return peca(w, h, d + 0.5, (c, x, y, t) => {
        const u = pr(t, d, 0.45)
        if (u <= 0) return
        c.save()
        c.globalAlpha *= cl(u * 3)
        const W = h + (w - h) * freia(u)
        caixa(c, x, y, W, h, h / 2, vivo ? fundo : X.p === 'solida' ? alfa(fundo, 0.13) : alfa(K.tinta, 0.17))
        rr(c, x, y, W, h, h / 2)
        c.clip()
        p.des(c, x + 21 * e, y + 7.5 * e, t)
        c.restore()
      })
    }
    case 'caixa': {
      const p = T({ cor: sobre, peso: k.pesos.detalhe, caixa: k.caixa || X.p === 'faixa' })
      const [w, h] = [p.w + 30 * e, p.h + 10 * e]
      return peca(w, h, d + 0.45, (c, x, y, t) => {
        const u = pr(t, d, 0.32)
        if (u <= 0) return
        c.save()
        const s = escalaDe(c)
        if (k.placa === 'faixa') {
          c.beginPath()
          c.rect(x - 20, y - 4, (w + 40) * vai(u), h + 8)
          c.clip()
          inclinada(c, x, y, w, h, h * 0.1)
          c.fillStyle = fundo
          c.fill()
        } else {
          c.translate(x + w / 2, y + h / 2)
          const m = Math.max(0.01, mola(u, 2.2))
          c.scale(m, m)
          c.translate(-x - w / 2, -y - h / 2)
          if (forma(c, X, x, y, w, h, { tipo: 'linha', cor: fundo, tom, r: Math.min(k.raio * 0.5, h / 3), s })) {
            // (o material do estilo)
          } else caixa(c, x, y, w, h, Math.min(k.raio * 0.5, h / 3), fundo)
          if (k.traco && !estiloDe(k.placa)) {
            rr(c, x, y, w, h, Math.min(k.raio * 0.5, h / 3))
            c.strokeStyle = k.cores.tinta
            c.lineWidth = k.traco * 0.7
            c.stroke()
          }
        }
        p.des(c, x + 15 * e, y + 5 * e, t)
        c.restore()
      })
    }
    case 'colchete': {
      const p = T({ cor: realce, ent: 'embaralha', caixa: true, esp: 0.06, px: 24 * e })
      const g = 20 * e
      return peca(p.w + g + 14 * e, p.h, p.fim, (c, x, y, t) => {
        const u = pr(t, d, 0.2)
        if (u <= 0) return
        // o quadradinho pisca, como uma luz de gravação
        const aceso = Math.floor(t * 2) % 2 === 0
        caixa(c, x, y + p.h / 2 - 5.5 * e, 11 * e, 11 * e, 0, alfa(fundo, aceso ? 1 : 0.35))
        p.des(c, x + g, y, t)
      })
    }
    case 'fita': {
      const p = T({ cor: '#2a2419', ent: 'corte', px: 26 * e })
      const [w, h] = [p.w + 46 * e, p.h + 12 * e]
      return peca(w, h, d + 0.35, (c, x, y, t) => {
        const u = pr(t, d, 0.25)
        if (u <= 0) return
        c.save()
        c.translate(x + w / 2, y + h / 2)
        c.rotate(-0.022 + (1 - chega(u)) * 0.12)
        c.scale(1 + 0.12 * (1 - chega(u)), 1 + 0.12 * (1 - chega(u)))
        fita(c, -w / 2, -h / 2, w, h, X.n + d)
        p.des(c, -w / 2 + 23 * e, -h / 2 + 6 * e, t)
        c.restore()
      })
    }
    case 'linha': {
      const p = T({ cor: X.p === 'nada' ? realce : K.realce, caixa: true, esp: X.p === 'nada' ? 0.3 : 0.14, px: 21 * e, ent: X.p === 'nada' ? 'abre' : undefined })
      const g = 58 * e
      return peca(p.w + g, p.h, p.fim, (c, x, y, t) => {
        caixa(c, x, y + p.h / 2 - 1, 42 * e * freia(pr(t, d, 0.6)), 2.4, 0, realce)
        p.des(c, x + g, y, t)
      })
    }
    case 'rabisco': {
      const p = T({ cor: realce, ent: 'escreve', px: 35 * e })
      return peca(p.w, p.h + 6 * e, p.fim + 0.3, (c, x, y, t) => {
        p.des(c, x, y, t)
        const u = vai(pr(t, p.fim, 0.3))
        if (u <= 0) return
        c.save()
        c.strokeStyle = alfa(fundo, 0.9)
        c.lineWidth = 3.4
        c.lineCap = 'round'
        linhaAte(c, risco(x - 2, y + p.h + 1, x + p.w + 6, y + p.h - 3, X.n + (Math.floor(t * 5) % 3) * 5, 1.6, 30), u)
        c.stroke()
        c.restore()
      })
    }
    // uma etiqueta de preço, com o furo
    case 'etiqueta': {
      const p = T({ cor: sobre, peso: k.pesos.detalhe })
      const [w, h] = [p.w + 62 * e, p.h + 14 * e]
      return peca(w, h, d + 0.6, (c, x, y, t) => {
        const u = pr(t, d, 0.55)
        if (u <= 0) return
        c.save()
        // balança presa pelo furo
        c.translate(x + 20 * e, y + h / 2)
        c.rotate(Math.sin(u * 11) * (1 - u) ** 1.6 * 0.42)
        c.globalAlpha *= cl(u * 6)
        c.translate(-20 * e, -h / 2)
        c.beginPath()
        c.moveTo(h * 0.42, 0)
        c.lineTo(w, 0)
        c.lineTo(w, h)
        c.lineTo(h * 0.42, h)
        c.lineTo(0, h * 0.68)
        c.lineTo(0, h * 0.32)
        c.closePath()
        c.moveTo(20 * e + 5 * e, h / 2)
        c.arc(20 * e, h / 2, 5 * e, 0, 7, true)
        c.fillStyle = fundo
        c.fill('evenodd')
        p.des(c, 40 * e, 7 * e, t)
        c.restore()
      })
    }
    // carimbado torto, com moldura dupla
    case 'carimbo': {
      const p = T({ cor: realce, caixa: true, esp: 0.08, px: 24 * e, ent: 'corte', d })
      const [w, h] = [p.w + 38 * e, p.h + 16 * e]
      return peca(w, h, d + 0.3, (c, x, y, t) => {
        const u = pr(t, d, 0.16)
        if (u <= 0) return
        c.save()
        c.translate(x + w / 2, y + h / 2)
        c.rotate(-0.045)
        const m = 1 + 0.9 * (1 - chega(u))
        c.scale(m, m)
        c.globalAlpha *= cl(u * 3) * 0.94
        c.translate(-w / 2, -h / 2)
        c.strokeStyle = realce
        rr(c, 0, 0, w, h, 6 * e)
        c.lineWidth = 3.4 * e
        c.stroke()
        rr(c, 6 * e, 6 * e, w - 12 * e, h - 12 * e, 3 * e)
        c.lineWidth = 1.3 * e
        c.stroke()
        p.des(c, 19 * e, 8 * e, d + 9)
        c.restore()
      }, [[d, 'marca']])
    }
    // fita de rotulador, com as letras em relevo
    case 'dymo': {
      const p = T({ cor: '#ffffff', caixa: true, esp: 0.16, px: 23 * e, ent: 'corte' })
      const [w, h] = [p.w + 34 * e, p.h + 12 * e]
      return peca(w, h, d + 0.4, (c, x, y, t) => {
        const u = pr(t, d, 0.36)
        if (u <= 0) return
        c.save()
        c.beginPath()
        c.rect(x - 4, y - 8, (w + 8) * (Math.floor(u * 9) / 9), h + 20)
        c.clip()
        c.save()
        sombra(c, 'rgba(0,0,0,.35)', 6, 0, 3)
        caixa(c, x, y, w, h, 2, mistura(fundo, '#000000', brilhoDe(fundo) > 0.3 ? 0.55 : 0.08))
        c.restore()
        c.fillStyle = degrade(c, 0, y, 0, y + h, ['rgba(255,255,255,.34)', 'rgba(255,255,255,.04)', 'rgba(0,0,0,.12)'])
        c.fillRect(x, y, w, h)
        p.des(c, x + 17 * e, y + 6 * e, t)
        c.restore()
      })
    }
    case 'neon': {
      const p = T({ cor: realce, px: 24 * e, ent: 'pisca' })
      const [w, h] = [p.w + 44 * e, p.h + 15 * e]
      return peca(w, h, d + 0.7, (c, x, y, t) => {
        const u = pr(t, d, 0.5)
        if (u <= 0) return
        c.save()
        c.globalAlpha *= u < 0.2 ? 0.7 : u < 0.34 ? 0.1 : u < 0.55 ? 0.8 : u < 0.64 ? 0.25 : 1
        sombra(c, alfa(fundo, 0.95), 16)
        rr(c, x, y, w, h, h / 2)
        c.strokeStyle = fundo
        c.lineWidth = 3 * e
        c.stroke()
        c.stroke()
        c.restore()
        p.des(c, x + 22 * e, y + 7.5 * e, t)
      })
    }
    case 'seta': {
      const p = T({ cor: realce, peso: Math.max(600, k.pesos.detalhe) })
      const g = 44 * e
      return peca(p.w + g, p.h, d + 0.55, (c, x, y, t) => {
        const u = freia(pr(t, d, 0.5))
        if (u <= 0) return
        c.save()
        if (p.dir) {
          c.translate(2 * x + p.w + g, 0)
          c.scale(-1, 1)
        }
        icone(c, 'seta', x + 16 * e - (1 - u) * 40 * e, y + p.h / 2, 34 * e, realce, 2.6, 1)
        c.restore()
        p.des(c, p.dir ? x : x + g, y, t)
      })
    }
    // um balãozinho de fala
    case 'balao': {
      const p = T({ cor: sobre, peso: Math.max(600, k.pesos.detalhe) })
      const [w, h] = [p.w + 40 * e, p.h + 14 * e]
      return peca(w, h + 9 * e, d + 0.45, (c, x, y, t) => {
        const u = pr(t, d, 0.4)
        if (u <= 0) return
        const m = Math.max(0.01, mola(u, 2.4))
        c.save()
        c.translate(x + 26 * e, y + h + 9 * e)
        c.scale(m, m)
        c.translate(-26 * e, -h - 9 * e)
        rr(c, 0, 0, w, h, h * 0.42)
        c.moveTo(20 * e, h - 1)
        c.lineTo(23 * e, h + 11 * e)
        c.lineTo(40 * e, h - 1)
        c.fillStyle = fundo
        c.fill()
        p.des(c, 20 * e, 7 * e, t)
        c.restore()
      })
    }
    case 'estrela': {
      const p = T({ cor: K.tinta })
      const g = 38 * e
      return peca(p.w + g, p.h, d + 0.6, (c, x, y, t) => {
        const u = pr(t, d, 0.6)
        if (u <= 0) return
        faisca(c, x + 14 * e, y + p.h / 2, 16 * e * mola(u, 2.6), realce, (1 - freia(u)) * -2.4)
        p.des(c, x + g, y, t)
      })
    }
    // a bolinha de "ao vivo", que pulsa
    case 'ponto': {
      const p = T({ cor: K.tinta, caixa: true, esp: 0.08, px: 23 * e })
      const g = 30 * e
      return peca(p.w + g, p.h, d + 0.5, (c, x, y, t) => {
        const u = pr(t, d, 0.35)
        if (u <= 0) return
        const [cx, cy, R] = [x + 9 * e, y + p.h / 2, 7.5 * e]
        const o = ((t - d) % 1.2) / 1.2
        disco(c, cx, cy, R * (1 + 1.1 * o), alfa(realce, 0.4 * (1 - o)))
        disco(c, cx, cy, R * mola(u, 2.4), realce)
        p.des(c, x + g, y, t)
      })
    }
    case 'barra': {
      const p = T({ cor: K.tinta, caixa: true, esp: 0.06, px: 23 * e })
      const g = 20 * e
      return peca(p.w + g, p.h, d + 0.5, (c, x, y, t) => {
        const u = freia(pr(t, d, 0.4))
        if (u <= 0) return
        const h = p.h * 0.86 * u
        caixa(c, x, y + (p.h - h) / 2, 6 * e, h, 0, realce)
        p.des(c, x + g, y, t)
      })
    }
  }
}
const brilhoDe = (h: string) => contraste(h, '#000000') / 21
/** A forma de um marcador, no centro (0, 0), com raio R. */
function desMarca(c: C, m: 'estrela' | 'bolha' | 'losango' | 'cruz' | 'coracao' | 'selo', R: number, cor: string) {
  c.fillStyle = cor
  if (m === 'estrela') pontas(c, 0, R * 0.06, R, 5, 0.47)
  else if (m === 'selo') pontas(c, 0, 0, R, 12, 0.84)
  else if (m === 'losango') {
    c.save()
    c.rotate(Math.PI / 4)
    rr(c, -R * 0.74, -R * 0.74, R * 1.48, R * 1.48, R * 0.14)
    c.restore()
  } else if (m === 'cruz') {
    c.beginPath()
    c.rect(-R, -R * 0.3, R * 2, R * 0.6)
    c.rect(-R * 0.3, -R, R * 0.6, R * 2)
  } else if (m === 'coracao') {
    c.save()
    c.scale(R / 9, R / 9)
    c.translate(-12, -12.4)
    c.fill(new Path2D('M12 20.4S3.4 15.4 3.4 9.4A4.7 4.7 0 0 1 12 6.8a4.7 4.7 0 0 1 8.6 2.6c0 6-8.6 11-8.6 11z'))
    c.restore()
    return
  } else {
    disco(c, 0, 0, R, degrade(c, -R * 0.5, -R, R * 0.4, R, [mistura(cor, '#ffffff', 0.45), cor, mistura(cor, '#000000', 0.16)]))
    c.save()
    c.translate(-R * 0.32, -R * 0.5)
    c.rotate(-0.5)
    c.scale(1, 0.56)
    disco(c, 0, 0, R * 0.32, 'rgba(255,255,255,.75)')
    c.restore()
    return
  }
  c.fill()
}
// ---------- o marcador das listas ----------
export function marcador(X: Ctx, i: number, o: { d: number; tipo: 'ponto' | 'num' | 'check' | 'xis'; lado?: number; cor?: string }): Peca {
  const { k, c: K, e } = X
  const L = (o.lado ?? 46) * e
  const cor = o.cor ?? K.destaque
  const sobre = o.cor && !vazada(k.placa) ? '#ffffff' : o.cor ?? emCima(X)
  const realce = o.cor ?? K.realce
  const n = X.n + i * 5.3
  const ic: NomeIcone | null = o.tipo === 'check' ? 'check' : o.tipo === 'xis' ? 'xis' : null
  // (os que não têm um fundo por trás do número: ele é o próprio marcador)
  const so = ['numero', 'traco', 'rabisco', 'seta', 'cruz', 'anel'].includes(k.marca)
  const num = texto(X, String(i + 1).padStart(k.marca === 'numero' && X.p === 'tecnica' ? 2 : 1, '0'), {
    papel: so ? 'titulo' : 'detalhe', px: L * { numero: 0.92, traco: 0.86, rabisco: 0.74, seta: 0.9, cruz: 0.9, anel: 0.56, disco: 0.6, quadrado: 0.6, pixel: 0.6, estrela: 0.54, bolha: 0.6, losango: 0.54, coracao: 0.54 }[k.marca], larg: L * 1.6, linhas: 1, d: o.d + 0.1, quando: null, ent: k.entrada === 'corte' ? 'corte' : 'sobe',
    cor: so ? realce : sobre, ital: k.enfase === 'italico', caixa: false,
  })!
  const comNum = o.tipo === 'num' || (o.tipo === 'ponto' && k.marca === 'numero')
  const largura = comNum && k.marca === 'numero' ? Math.max(L * 0.9, num.w) : L
  const p = naHora(X, peca(largura, L, o.d + 0.42, (c, x, y, t) => {
    const u = pr(t, o.d, 0.4)
    if (u <= 0) return
    const s0 = escalaDe(c)
    // o fundo de um número ou de um check, no material do estilo
    const base = (q: number, f: () => void) => noCentro(() => void (forma(c, X, -q / 2, -q / 2, q, q, { tipo: 'marca', cor, r: k.marca === 'quadrado' ? k.raio * 0.35 : q / 2, n: i, s: s0 }) || f()))
    const [cx, cy] = [x + largura / 2, y + L / 2]
    const m = Math.max(0.01, mola(u, 2))
    const noCentro = (f: () => void) => {
      c.save()
      c.translate(cx, cy)
      c.scale(m, m)
      f()
      c.restore()
    }
    const poeNum = () => num.des(c, cx - num.w / 2, cy - num.h / 2, t)
    const lw = { macio: 2.6, blocos: 3.4, fino: 1.7, rabisco: 2.6, listrado: 3, neon: 2.2, pontos: 2.8, hachura: 2.2, relevo: 2.6 }[k.grafico]
    const risca = vai(pr(t, o.d + 0.14, 0.32))
    switch (k.marca) {
      case 'disco':
        if (o.tipo === 'ponto') {
          noCentro(() => {
            disco(c, 0, 0, L * 0.36, alfa(cor, 0.24))
            disco(c, 0, 0, L * 0.17, cor)
          })
        } else {
          base(L * 0.96, () => disco(c, 0, 0, L * 0.48, cor))
          if (ic) icone(c, ic, cx, cy, L * 0.72, sobre, 2.9, risca)
          else poeNum()
        }
        break
      case 'quadrado': {
        const q = L * (o.tipo === 'ponto' ? 0.56 : 0.94)
        if (estiloDe(k.placa)) base(q, () => undefined)
        else noCentro(() => {
          if (o.tipo === 'ponto') c.rotate((1 - chega(u)) * 2 + 0.12)
          caixa(c, -q / 2 + 4, -q / 2 + 4, q, q, k.raio * 0.35, k.cores.tinta)
          caixa(c, -q / 2, -q / 2, q, q, k.raio * 0.35, cor)
          rr(c, -q / 2, -q / 2, q, q, k.raio * 0.35)
          c.strokeStyle = k.cores.tinta
          c.lineWidth = Math.max(3, k.traco * 0.62)
          c.stroke()
        })
        if (ic) icone(c, ic, cx, cy, L * 0.78, sobre, 3.6, risca, 'square')
        else if (o.tipo === 'num') poeNum()
        break
      }
      case 'numero':
        if (ic) {
          if (X.p === 'tecnica') {
            c.strokeStyle = alfa(K.tinta, 0.5 * cl(u * 3))
            c.lineWidth = 2
            c.strokeRect(cx - L * 0.36, cy - L * 0.36, L * 0.72, L * 0.72)
          }
          icone(c, ic, cx, cy, L * (X.p === 'tecnica' ? 0.72 : 1.05), realce, lw, risca, X.p === 'papel' || X.p === 'faixa' ? 'square' : 'round')
        } else poeNum()
        break
      case 'rabisco': {
        const s = n + (Math.floor(t * 5) % 3) * 3
        c.save()
        c.strokeStyle = ic ? K.tinta : realce
        c.lineWidth = 3.4
        c.lineCap = c.lineJoin = 'round'
        if (o.tipo === 'ponto') {
          linhaAte(c, volta(cx, cy, L * 0.17, L * 0.17, s, 1.9), chega(u))
          c.stroke()
        } else if (o.tipo === 'num') {
          poeNum()
          linhaAte(c, volta(cx, cy, L * 0.5, L * 0.48, s), vai(u))
          c.stroke()
        } else {
          linhaAte(c, [...risco(cx - L * 0.34, cy - L * 0.32, cx + L * 0.34, cy - L * 0.34, s), ...risco(cx + L * 0.34, cy - L * 0.34, cx + L * 0.33, cy + L * 0.33, s + 2), ...risco(cx + L * 0.33, cy + L * 0.33, cx - L * 0.34, cy + L * 0.34, s + 4), ...risco(cx - L * 0.34, cy + L * 0.34, cx - L * 0.34, cy - L * 0.36, s + 6)], vai(u))
          c.stroke()
          icone(c, ic!, cx + L * 0.06, cy - L * 0.08, L * 1.15, realce, 2.8, risca)
        }
        c.restore()
        break
      }
      case 'traco':
        if (ic) icone(c, ic, cx, cy, L * 0.92, realce, 1.6, risca)
        else if (o.tipo === 'num') poeNum()
        else caixa(c, x, cy - 1.2, L * 0.6 * freia(u), 2.6, 0, realce)
        break
      case 'pixel': {
        const p = Math.max(3, Math.round(L / 11))
        const des = ic === 'check' ? PX_CHECK : ic === 'xis' ? PX_XIS : PX_SETA
        if (o.tipo === 'num') {
          caixa(c, cx - L * 0.44, cy - L * 0.44, L * 0.88, L * 0.88, 0, cor)
          c.strokeStyle = k.cores.tinta
          c.lineWidth = Math.max(3, k.traco * 0.8)
          c.strokeRect(cx - L * 0.44, cy - L * 0.44, L * 0.88, L * 0.88)
          poeNum()
        } else {
          const vis = Math.ceil(des.length * u)
          const W = des[0].length
          des.slice(0, vis).forEach((lin, a) => [...lin].forEach((v, b) => v === '#' && caixa(c, Math.round(cx + (b - W / 2) * p), Math.round(cy + (a - des.length / 2) * p), p + 0.4, p + 0.4, 0, realce)))
        }
        break
      }
      case 'estrela':
      case 'losango':
      case 'coracao':
      case 'bolha':
        if (o.tipo === 'ponto') noCentro(() => (c.rotate((1 - chega(u)) * -1.4), desMarca(c, k.marca as 'estrela', L * (k.marca === 'estrela' ? 0.36 : 0.3), realce)))
        else {
          base(L * 0.98, () => desMarca(c, k.marca === 'losango' ? 'losango' : k.marca === 'estrela' ? 'selo' : 'bolha', L * (k.marca === 'losango' ? 0.6 : 0.5), cor))
          if (ic) icone(c, ic, cx, cy, L * 0.7, sobre, 3, risca)
          else poeNum()
        }
        break
      case 'cruz':
        if (ic) icone(c, ic, cx, cy, L * 0.92, realce, 3.4, risca, 'butt')
        else if (o.tipo === 'num') poeNum()
        else noCentro(() => (c.rotate((1 - chega(u)) * 1.57), desMarca(c, 'cruz', L * 0.24, realce)))
        break
      case 'seta':
        if (ic) icone(c, ic, cx, cy, L * 0.95, realce, lw, risca)
        else if (o.tipo === 'num') poeNum()
        else icone(c, 'seta', cx - (1 - freia(u)) * L * 0.6, cy, L * 0.86, realce, lw, 1)
        break
      case 'anel':
        noCentro(() => {
          c.beginPath()
          c.arc(0, 0, L * (o.tipo === 'ponto' ? 0.2 : 0.46), -1.57, -1.57 + 6.2832 * freia(u))
          c.strokeStyle = realce
          c.lineWidth = o.tipo === 'ponto' ? L * 0.1 : Math.max(2, L * 0.05)
          c.stroke()
        })
        if (ic) icone(c, ic, cx, cy, L * 0.62, realce, lw, risca)
        else if (o.tipo === 'num') poeNum()
        break
    }
  }, [[o.d, o.tipo === 'check' ? 'certo' : 'item', 1 + i * 0.07]]), o.d)
  return o.tipo === 'ponto' && (k.marca === 'seta' || k.marca === 'pixel') ? { ...p, vira: true } : p
}
const PX_CHECK = ['.......#', '......##', '.....##.', '#...##..', '##.##...', '.###....', '..#.....']
const PX_XIS = ['#.....#', '##...##', '.##.##.', '..###..', '.##.##.', '##...##', '#.....#']
const PX_SETA = ['##....', '####..', '######', '####..', '##....']

// ---------- pessoas e avaliações ----------
/** As iniciais de um nome ("Ana Souza" → AS). */
export const iniciais = (s: string | undefined) => {
  const p = String(s ?? '').replace(/[@*]/g, '').split(/[\s._-]+/).filter(Boolean)
  return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toLocaleUpperCase('pt-BR')
}
/** O círculo com as iniciais (ou um ícone), do jeito do kit. */
export function avatar(X: Ctx, s: string | undefined, L: number, d: number, ic?: NomeIcone): Peca {
  const { k, c: K } = X
  const quadrado = X.p === 'contorno' || X.p === 'papel' || X.p === 'tecnica' || X.p === 'janela' || X.p === 'faixa'
  const em = emCima(X)
  const letra = ic ? null : texto(X, fixa(X, 'iniciais', iniciais(s) || '•'), { papel: 'titulo', px: L * 0.42, larg: L, linhas: 1, d: d + 0.12, quando: null, cor: em, ent: 'sobe', caixa: true, esp: 0 })
  const cores: Cor = K.destaque
  return peca(L, L, d + 0.45, (c, x, y, t) => {
    const u = pr(t, d, 0.45)
    if (u <= 0) return
    c.save()
    c.translate(x + L / 2, y + L / 2)
    const m = Math.max(0.01, mola(u, 1.8))
    const s = escalaDe(c)
    c.scale(m, m)
    const R = L / 2
    if (forma(c, X, -R, -R, L, L, { tipo: 'disco', cor: K.destaque, r: quadrado ? k.raio * 0.6 : R, s })) {
      // (o material do estilo)
    } else if (k.placa === 'faixa') {
      inclinada(c, -R, -R, L, L, L * 0.08)
      c.fillStyle = cores
      c.fill()
    } else if (quadrado) {
      if (k.placa === 'contorno') caixa(c, -R + 5, -R + 5, L, L, k.raio * 0.6, k.cores.tinta)
      caixa(c, -R, -R, L, L, k.placa === 'contorno' ? k.raio * 0.6 : 0, cores)
      if (k.traco) {
        rr(c, -R, -R, L, L, k.placa === 'contorno' ? k.raio * 0.6 : 0)
        c.strokeStyle = k.placa === 'tecnica' ? K.tinta : k.cores.tinta
        c.lineWidth = Math.max(2, k.traco * 0.75)
        c.stroke()
      }
    } else {
      disco(c, 0, 0, R, k.grafico === 'macio' ? degrade(c, -R, -R, R, R, k.placa === 'solida' ? [K.destaque, mistura(K.destaque, '#ffffff', 0.35)] : K.grad) : cores)
      if (k.placa === 'vidro' || k.placa === 'degrade') {
        c.beginPath()
        c.arc(0, 0, R - 1.5, 0, Math.PI * 2)
        c.strokeStyle = 'rgba(255,255,255,.6)'
        c.lineWidth = 2.4
        c.stroke()
      }
    }
    c.restore()
    if (ic) icone(c, ic, x + L / 2, y + L / 2, L * 0.6, em, k.grafico === 'fino' ? 1.5 : 2.2, vai(pr(t, d + 0.12, 0.45)))
    else if (letra) letra.des(c, x + (L - letra.w) / 2, y + (L - letra.h) / 2, t)
  }, [[d, 'item']])
}
/** Cinco estrelas que acendem em sequência. */
export function estrelas(X: Ctx, L: number, d: number, cheias = 5): Peca {
  const vao = L * 0.2
  const cor = X.p === 'solida' && contraste(X.k.cores.extra, X.c.fundo) >= 1.7 ? X.k.cores.extra : X.c.realce
  return peca(L * 5 + vao * 4, L, d + 0.75, (c, x, y, t) => {
    for (let i = 0; i < 5; i++) {
      const u = pr(t, d + i * 0.08, 0.36)
      if (u <= 0) continue
      c.save()
      c.translate(x + i * (L + vao) + L / 2, y + L / 2)
      const m = Math.max(0.01, mola(u, 2.4))
      c.scale(m, m)
      c.rotate((1 - chega(u)) * -0.9)
      c.beginPath()
      for (let j = 0; j < 10; j++) {
        const r = j % 2 ? L * 0.23 : L * 0.52
        const a = -Math.PI / 2 + (j * Math.PI) / 5
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r + L * 0.03)
      }
      c.closePath()
      if (i < cheias) {
        c.fillStyle = cor
        c.fill()
      }
      if (X.k.traco >= 4 || i >= cheias) {
        c.strokeStyle = X.k.traco >= 4 ? X.k.cores.tinta : cor
        c.lineWidth = X.k.traco >= 4 ? 3 : 1.6
        c.lineJoin = 'round'
        c.stroke()
      }
      c.restore()
    }
  }, Array.from({ length: 5 }, (_, i): Som => [d + i * 0.08, 'tique', 1 + i * 0.12]))
}
/** Um ícone solto (sem fundo), riscado. */
export function icon(X: Ctx, nome: NomeIcone, L: number, d: number, cor: Cor = X.c.realce): Peca {
  const lw = { macio: 2, blocos: 2.6, fino: 1.3, rabisco: 2, listrado: 2.4, neon: 1.8, pontos: 2.2, hachura: 1.8, relevo: 2.2 }[X.k.grafico]
  return peca(L, L, d + 0.5, (c, x, y, t) => {
    c.save()
    if (X.solto) sombra(c, 'rgba(0,0,0,.5)', 12)
    icone(c, nome, x + L / 2, y + L / 2, L, cor, lw, vai(pr(t, d, 0.5)), X.k.grafico === 'blocos' ? 'square' : 'round')
    c.restore()
  })
}
