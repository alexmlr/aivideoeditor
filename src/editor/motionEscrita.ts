// O texto dos motions: escolhe a letra do kit, acha o tamanho e as quebras que cabem, e desenha as palavras chegando do jeito do kit,
// com a palavra importante destacada. Um *asterisco* de cada lado destaca a palavra; o campo "destaque" faz o mesmo.
import { COLA, daDireita, letrasDe, letrasLigadas, ordemNaTela, prenderDirecao } from '../core/escritas'
import { alfa, arranjoDe, brilho, coresMo, coresNoPar, legivel, mistura, sobreCor, vazada, type Arranjo, type CoresKit, type CoresMo, type EnfaseKit, type EntradaKit, type FichaKit } from '../core/kits'
import { moNorm, type Campos, type TextoMo } from '../core/motion'
import type { Dito } from '../core/motionFala'
import { altoDaLinha, AUMENTO, familiaMo, fonteMo, fonteNo, pedirLetras, pesoPerto, versaoFontes } from './fontesMo'
import { acaso, caixa, chega, cl, degrade, freia, inclinada, linhaAte, mola, pincelada, pincelSeco, pr, quica, risco, rr, vai, volta, type C, type Cor } from './motionBase'

export interface Quadro {
  w: number
  h: number
}
/** O que a montagem de um motion sabe: o kit (já com os ajustes da pessoa), as cores em uso e o quadro. */
export interface Ctx {
  k: FichaKit
  /** Como ele se arruma (a placa dele ou a das doze primeiras que ela segue). */
  p: Arranjo
  c: CoresMo
  /** Qual das cores do kit é o fundo aqui. */
  tom?: Tom
  Q: Quadro
  /** Em pé (9:16). */
  v: boolean
  /** O tamanho das letras no quadro: em pé elas são maiores. */
  e: number
  /** A maior largura de um motion encostado na lateral. */
  L: number
  /** O acaso deste motion. */
  n: number
  /** O que a pessoa mudou nas letras: peso somado e espaço entre elas (px). */
  dp: number
  esp?: number
  /** A pessoa tirou o fundo. */
  nu: boolean
  /** Sem placa, direto sobre o vídeo: as letras levam uma sombra. */
  solto: boolean
  /** A cor do contorno das letras, quando foi a pessoa que a escolheu (motionLivre.ts). */
  borda?: string
  /** A hora em que cada palavra é dita, linha por linha. Sem ela, o motion entra de uma vez. */
  dito?: Dito | null
  /** O idioma dos textos, quando eles foram traduzidos (core/telaIdiomas.ts). */
  idioma?: string
  /** Os textos do motion: os campos dele e, com um #, as palavras do desenho que a pessoa trocou (fixa). */
  campos?: Campos
  /** As palavras que o desenho escreve por conta própria e como cada uma aparece. */
  fixas: Map<string, string>
}
/**
 * Uma palavra que o próprio desenho escreve ("Seguir", "VS", "PLAY"): a que a pessoa pôs no lugar ou a de sempre (`no` = como ela sai aqui: em outro
 * idioma ou noutro jeito do template). Vazia = a pessoa a tirou, e o que vai em volta dela sai junto.
 */
export function fixa(X: Ctx, base: string, no?: string): string {
  X.fixas.set(base, no ?? base)
  return X.campos?.['#' + base] ?? no ?? base
}
/** O que aparece no lugar de um campo que a pessoa deixou vazio: ela o troca escrevendo no campo. */
export function noVazio(X: Ctx, campo: string, valor: string | undefined, padrao: string): string {
  if (valor?.trim()) return valor
  X.fixas.set('@' + campo, padrao)
  return padrao
}
/** As cores do texto por cima da placa do kit: no degradê, o fundo de verdade é mais claro que o da ficha (as manchas passam atrás). */
function coresNaPlaca(k: FichaKit, cores: CoresKit): CoresMo {
  const c = coresMo(cores)
  if (k.placa !== 'degrade' || cores.fundo !== k.cores.fundo) return c
  const f = mistura(cores.fundo, cores.destaque, 0.42)
  const le = (z: string) => legivel(z, f, 3.4)
  return { ...c, realce: le(c.realce), realce2: le(c.realce2), gradTexto: c.gradTexto.map(le), suave: legivel(c.suave, f, 5) }
}
export function fazCtx(k: FichaKit, Q: Quadro, n: number, tx?: TextoMo, dito?: Dito | null, idioma?: string, campos?: Campos): Ctx {
  const f = tx?.fonte
  const kit: FichaKit =
    f || tx?.caixa != null
      ? { ...k, ...(f && { fontes: { titulo: f, texto: f, detalhe: f } }), ...(tx?.caixa != null && { caixa: tx.caixa }) }
      : k
  const base = tx?.marca ? coresNoPar(k.cores, tx.marca) : k.cores
  const cores: CoresKit = {
    ...base,
    ...(tx?.bg && tx.bg !== 'none' && { fundo: tx.bg }),
    ...(tx?.cor && { tinta: tx.cor }),
    ...(tx?.ac && { destaque: tx.ac }),
    ...(tx?.ac2 && { destaque2: tx.ac2 }),
    ...(tx?.ac3 && { extra: tx.ac3 }),
  }
  const c = coresNaPlaca({ ...k, cores: base }, cores)
  // (a cor que a pessoa escolheu vale como está)
  if (tx?.cor) c.suave = mistura(tx.cor, cores.fundo, 0.25)
  if (tx?.ac) c.realce = tx.ac
  if (tx?.ac2) c.realce2 = tx.ac2
  const v = Q.h > Q.w
  const nu = tx?.bg === 'none'
  const p = arranjoDe(k.placa)
  return { k: { ...kit, cores }, p, c, Q, v, e: v ? 1.34 : 1.25, L: v ? 936 : 720, n, dp: tx?.peso || 0, esp: tx?.esp, nu, solto: nu || p === 'nada', dito, idioma, campos, fixas: new Map() }
}
export type Tom = 'fundo' | 'tinta' | 'destaque' | 'destaque2' | 'extra'
/** As cores quando o fundo é outra das cores do kit. */
export function noTom(X: Ctx, tom: Tom): Ctx {
  if (tom === 'fundo' || X.nu) return X
  const o = X.k.cores
  // (as vazadas continuam escuras por dentro: a cor vai para o contorno e para o texto)
  if (vazada(X.k.placa)) return { ...X, tom, c: coresNaPlaca(X.k, { ...o, tinta: tom === 'tinta' ? o.tinta : legivel(o[tom], o.fundo, 4.5), destaque: tom === 'destaque' ? o.tinta : o.destaque }) }
  const fundo = o[tom]
  const cores: CoresKit = tom === 'tinta' ? { ...o, fundo, tinta: o.fundo } : { ...o, fundo, tinta: sobreCor(fundo), destaque: tom === 'destaque' ? o.fundo : o.destaque, destaque2: tom === 'destaque2' ? o.fundo : o.destaque2 }
  return { ...X, tom, c: coresNaPlaca(X.k, cores) }
}
export const semPlaca = (X: Ctx): Ctx => ({ ...X, solto: true })

/** Sombras e desfoques não seguem a escala do canvas: aqui eles seguem. */
export function sombra(c: C, cor: string, borrao: number, dx = 0, dy = 0) {
  const m = c.getTransform()
  const s = Math.hypot(m.a, m.b)
  c.shadowColor = cor
  c.shadowBlur = borrao * s
  c.shadowOffsetX = dx * s
  c.shadowOffsetY = dy * s
}
export const semSombra = (c: C) => {
  c.shadowColor = 'transparent'
}

// ---------- medir ----------
let medidor: C | null = null
/** Contexto só para medir texto. */
export function moMed(): C {
  if (!medidor) medidor = document.createElement('canvas').getContext('2d')!
  return medidor
}
export type Papel = 'titulo' | 'texto' | 'detalhe'
export interface OpTexto {
  papel?: Papel
  px: number
  /** A largura em que ele precisa caber e em quantas linhas. */
  larg: number
  linhas?: number
  /** O comprido demais, que nem encolhendo cabe nelas, pode ter até quantas (uma a mais, no que já tem duas ou mais). */
  ate?: number
  /** Até quanto ele pode encolher (em frações de px). */
  min?: number
  peso?: number
  cor?: Cor
  alinha?: 'esq' | 'centro' | 'dir'
  caixa?: boolean
  /** Espaço entre as letras (em frações do tamanho) e altura da linha. */
  esp?: number
  lh?: number
  ital?: boolean
  /** Quando a primeira palavra entra (s), quanto as outras esperam e como elas chegam. */
  d: number
  ritmo?: number
  ent?: EntradaKit
  /** As palavras destacadas. */
  enf?: string
  /** Não divide as linhas em partes parecidas. */
  solta?: boolean
  /** A hora (s) em que cada palavra é dita: ela entra aí. Sem isto, vale a da linha em Ctx.dito; null = não acompanha a fala. */
  quando?: number[] | null
}
interface Pal {
  s: string
  x: number
  w: number
  en: boolean
  /** A ordem dela e a da primeira letra dela no texto. */
  i: number
  l0: number
  lin: number
  /** Escrita colada na de trás. */
  cola?: boolean
  /** As letras dela e onde cada uma começa (só nas entradas letra a letra). */
  cs?: string[]
  xs?: number[]
}
const letrasPal = (p: Pal) => (p.cs ??= letrasDe(p.s))
export interface Bloco {
  ls: { ps: Pal[]; w: number }[]
  px: number
  lh: number
  /** Altura de uma maiúscula. */
  cap: number
  w: number
  h: number
  font: string
  fontI: string
  esp: number
  np: number
  nl: number
  /** Quanto ele encolheu para caber (1 = nada). */
  coube: number
  /** É um título: leva o acabamento das letras. */
  tit: boolean
  /** Em árabe ou hebraico: a linha começa na direita. */
  dir?: boolean
  /** Quanto as letras sobem na linha (px): as do árabe descem bem mais que as nossas, e os pontos de baixo mudam a palavra. */
  sobe: number
}
/** Onde começa a linha de um bloco posto em x. */
const comecoLinha = (B: Bloco, alinha: OpTexto['alinha'], x: number, lin: number) =>
  alinha === 'centro' ? x + (B.w - B.ls[lin].w) / 2 : alinha === 'dir' || B.dir ? x + B.w - B.ls[lin].w : x
interface Letra {
  id: string
  peso: number
  caixa: boolean
  esp: number
  ital: boolean
}
function letraDe(X: Ctx, o: Pick<OpTexto, 'papel' | 'peso' | 'caixa' | 'esp' | 'ital'>, texto: string): Letra {
  const p = o.papel ?? 'texto'
  const { id, peso } = fonteNo(X.k.fontes[p], (o.peso ?? X.k.pesos[p]) + X.dp, X.idioma, texto)
  return {
    id,
    peso: pesoPerto(fonteMo(id), peso),
    caixa: o.caixa ?? (p === 'titulo' && X.k.caixa),
    esp: o.esp ?? (p === 'titulo' ? X.k.esp : 0),
    ital: !!o.ital,
  }
}
const cssDe = (f: Letra, px: number, ital: boolean) => (ital ? 'italic ' : '') + f.peso + ' ' + px + 'px ' + familiaMo(f.id, f.peso, ital)
const fatores = new Map<string, number>()
let versao = -1
/** As letras de cada fonte têm alturas diferentes no mesmo tamanho: este fator as iguala. */
function fator(f: Letra): number {
  if (versao !== versaoFontes.v) {
    versao = versaoFontes.v
    fatores.clear()
  }
  const k = f.id + f.peso + f.caixa
  let v = fatores.get(k)
  if (v == null) {
    const m = moMed()
    m.font = cssDe(f, 100, false)
    const alt = (s: string) => m.measureText(s).actualBoundingBoxAscent / 100
    const H = alt('H') || 0.7
    const x = alt('x') || 0.5
    v = Math.max(0.8, Math.min(1.5, f.caixa || x > H * 0.93 ? 0.72 / H : (0.53 / x + 0.72 / H) / 2))
    fatores.set(k, v)
  }
  return v
}
interface PalavraEscrita {
  s: string
  en: boolean
  nova: boolean
  /** Escrita colada na de trás (os idiomas sem espaço). */
  cola?: boolean
}
/** As palavras do texto, com as destacadas marcadas (*assim* ou pelas palavras de `enf`). */
export function palavrasDe(bruto: string, enf?: string): PalavraEscrita[] {
  const out: PalavraEscrita[] = []
  let en = false
  String(bruto ?? '').split('\n').forEach((lin, li) => {
    let nova = li > 0
    for (const junta of lin.trim().split(/\s+/))
      junta.split(COLA).forEach((p, k) => {
        if (!p) return
        // (um asterisco solto não é destaque: "5 * 3")
        const abre = p.startsWith('*') && p.length > 1
        if (abre) en = true
        const s = p.replace(/\*/g, '')
        if (s) out.push({ s, en, nova, ...(k > 0 && { cola: true }) })
        if (s) nova = false
        if (/\*[^\p{L}\p{N}]*$/u.test(p.slice(abre ? 1 : 0))) en = false
      })
  })
  const alvo = String(enf ?? '').split(/\s+/).map(moNorm).filter(Boolean)
  if (alvo.length && !out.some((p) => p.en))
    for (let a = 0; a + alvo.length <= out.length; a++) {
      if (alvo.every((x, i) => moNorm(out[a + i].s) === x)) {
        for (let i = 0; i < alvo.length; i++) out[a + i].en = true
        break
      }
    }
  return out
}
/** As palavras de uma linha, de volta num texto só. */
export const emTexto = (ps: Pick<PalavraEscrita, 's' | 'cola'>[] = []) => ps.map((p, i) => (i ? (p.cola ? COLA : ' ') : '') + p.s).join('')
export const semMarcas = (s: string | undefined) => String(s ?? '').replace(/\*/g, '').trim()

const ARABE = /\p{Script=Arabic}/u
/** Quanto cada ênfase afasta as palavras vizinhas (em frações do tamanho). */
const FOLGA_ENF: Partial<Record<EnfaseKit, number>> = { caixa: 0.13, marca: 0.1, colchete: 0.11, circulo: 0.2, pincel: 0.13, raios: 0.12 }
/** Texto menor do que isto já não se lê (px, num quadro de 1080). */
const LEGIVEL = 18
/**
 * O texto no maior tamanho em que ele cabe na largura e no número de linhas, com as linhas de tamanhos parecidos. O comprido demais ganha
 * mais uma linha ou encolhe mais um pouco: palavra nenhuma some, a não ser que nem assim ele caiba.
 */
export function compor(X: Ctx, bruto: string, o: OpTexto): Bloco {
  const f = letraDe(X, o, bruto)
  let ps = palavrasDe(bruto, o.enf).map((p) => ({ ...p, s: f.caixa ? p.s.toLocaleUpperCase(X.idioma ?? 'pt-BR') : p.s }))
  const dir = !!X.idioma && ps.some((p) => daDireita(p.s))
  if (dir) {
    const presas = prenderDirecao(ps.map((p) => p.s))
    ps = ps.map((p, i) => ({ ...p, s: presas[i] }))
  }
  // (o árabe e o hindi ligam uma letra na outra: um espaço entre elas quebraria a palavra)
  const ligadas = !!X.idioma && ps.some((p) => letrasLigadas(p.s))
  const itEnf = X.k.enfase === 'italico' && !f.ital
  const maxL = o.linhas ?? 9
  // o que vai em volta da palavra destacada pede um respiro ao lado das vizinhas e entre as linhas
  const ha = ps.some((p) => p.en)
  const folga = ha ? (FOLGA_ENF[X.k.enfase] ?? 0) : 0
  const px0 = o.px * fator(f) * (X.idioma && f.id !== X.k.fontes[o.papel ?? 'texto'] ? (AUMENTO[f.id] ?? 1) : 1)
  const min = px0 * (o.min ?? 0.62)
  const m = moMed()
  const medir = (px: number) => {
    const esp = ligadas ? 0 : X.esp != null ? X.esp : f.esp * px
    const font = cssDe(f, px, f.ital)
    const fontI = itEnf ? cssDe(f, px, true) : font
    if (X.idioma) for (const z of new Set([font, fontI])) pedirLetras(z, bruto)
    m.letterSpacing = esp + 'px'
    m.font = font
    const esq = m.measureText(' ').width
    const ws = ps.map((p) => {
      m.font = p.en ? fontI : font
      return m.measureText(p.s).width - esp
    })
    /** O espaço entre duas palavras vizinhas (b vem depois de a). */
    const entre = (a: number, b: number) => (ps[b].cola ? 0 : esq) + esp + (ps[a].en !== ps[b].en ? folga * px : 0)
    return { esp, font, fontI, ws, entre, vao: (i: number) => (i ? entre(i - 1, i) : esq + esp) }
  }
  type Medida = ReturnType<typeof medir>
  const quebrar = (med: Medida, larg: number) => {
    const ls: number[][] = []
    let w = 0
    ps.forEach((p, i) => {
      const u = ls[ls.length - 1]
      if (!u || p.nova || w + med.vao(i) + med.ws[i] > larg) {
        ls.push([i])
        w = med.ws[i]
      } else {
        u.push(i)
        w += med.vao(i) + med.ws[i]
      }
    })
    return ls
  }
  /** Encolhe de `de` até `ate`, até caber em `n` linhas. */
  const caber = (n: number, de: number, ate: number) => {
    for (let px = de; ; px = Math.max(ate, px * 0.95)) {
      const med = medir(px)
      const ls = quebrar(med, o.larg)
      const ok = ls.length <= n && Math.max(0, ...med.ws) <= o.larg
      if (ok || px <= ate) return { px, med, ls, n, ok }
    }
  }
  let r = caber(maxL, px0, min)
  if (!r.ok) {
    const teto = o.ate ?? (maxL > 1 ? maxL + 1 : 1)
    const piso = Math.min(min, Math.max(min * 0.5, LEGIVEL * X.e * fator(f)))
    if (teto > maxL) r = caber(teto, Math.max(min, px0 * 0.86), min)
    if (!r.ok) r = caber(teto, min, piso)
    if (!r.ok && maxL > 2) r = caber(teto + 2, piso, piso)
  }
  const { px, med } = r
  let { ls } = r
  // não coube nem no menor tamanho: corta no fim da última linha
  if (ls.length > r.n) {
    ls = ls.slice(0, r.n)
    const u = ls[r.n - 1]
    const i = u[u.length - 1]
    ps[i] = { ...ps[i], s: ps[i].s.replace(/[.,;:!?…\u200f]*$/, dir ? '…\u200f' : '…') }
    m.letterSpacing = med.esp + 'px'
    m.font = med.font
    med.ws[i] = m.measureText(ps[i].s).width
  }
  // linhas parecidas: a menor largura que não cria outra linha
  if (!o.solta && ls.length > 1 && ls.length <= 6 && ls.flat().length === ps.length) {
    let a = Math.max(o.larg * 0.45, ...med.ws)
    let b = o.larg
    for (let i = 0; i < 9 && b - a > 4; i++) {
      const meio = (a + b) / 2
      if (quebrar(med, meio).length === ls.length) b = meio
      else a = meio
    }
    ls = quebrar(med, b)
  }
  m.font = med.font
  const cap = m.measureText('H').actualBoundingBoxAscent || px * 0.7
  const lh = (o.lh ?? (o.papel === 'titulo' ? 1.06 : 1.3)) * (folga && o.papel === 'titulo' ? 1.1 : 1) * altoDaLinha(X.idioma) * o.px * (px / px0)
  let l0 = 0
  let i0 = 0
  const linhas = ls.map((ix, lin) => {
    let x = 0
    const xs: number[] = []
    const naTela = dir ? ordemNaTela(ix.map((i) => ps[i].s)).map((k) => ix[k]) : ix
    naTela.forEach((i, k) => {
      if (k) x += dir ? med.entre(naTela[k - 1], i) : med.vao(i)
      xs[i] = x
      x += med.ws[i]
    })
    const out = ix.map((i): Pal => {
      const p: Pal = { s: ps[i].s, x: xs[i], w: med.ws[i], en: ps[i].en, i: i0++, l0, lin, ...(ps[i].cola && { cola: true }) }
      l0 += p.s.length + 1
      return p
    })
    return { ps: out, w: x }
  })
  return { ls: linhas, px, lh, cap, w: Math.max(1, ...linhas.map((l) => l.w)), h: linhas.length * lh, font: med.font, fontI: med.fontI, esp: med.esp, np: i0, nl: Math.max(1, l0), coube: px / px0, sobe: dir && ps.some((p) => ARABE.test(p.s)) ? cap * 0.15 : 0, tit: o.papel === 'titulo', ...(dir && { dir }) }
}

// ---------- o ritmo de cada entrada ----------
/** Quanto uma palavra leva para chegar e quanto a seguinte espera; nas que contam letras, é o tempo por letra. */
const RITMO: Record<EntradaKit, { L: number; passo: number; letras?: boolean; todo: number }> = {
  sobe: { L: 0.5, passo: 0.055, todo: 0.7 },
  mascara: { L: 0.62, passo: 0.05, todo: 0.6 },
  mola: { L: 0.46, passo: 0.075, todo: 0.8 },
  corte: { L: 0.09, passo: 0.0834, todo: 0.9 },
  digita: { L: 0.02, passo: 0.042, letras: true, todo: 1.4 },
  foco: { L: 0.55, passo: 0.055, todo: 0.7 },
  escreve: { L: 0.05, passo: 0.034, letras: true, todo: 1.2 },
  estica: { L: 0.4, passo: 0.06, todo: 0.6 },
  embaralha: { L: 0.24, passo: 0.024, letras: true, todo: 0.7 },
  abre: { L: 0.95, passo: 0.03, todo: 0.3 },
  glitch: { L: 0.34, passo: 0.06, todo: 0.5 },
  pisca: { L: 0.62, passo: 0.09, todo: 0.6 },
  vira: { L: 0.34, passo: 0.028, letras: true, todo: 0.8 },
  cai: { L: 0.55, passo: 0.03, letras: true, todo: 0.7 },
  onda: { L: 0.6, passo: 0.024, letras: true, todo: 0.6 },
  zoom: { L: 0.26, passo: 0.1, todo: 0.9 },
  desliza: { L: 0.55, passo: 0.06, todo: 0.6 },
}
export interface Tempo {
  ent: EntradaKit
  d: number
  passo: number
  L: number
  letras: boolean
  fim: number
  /** Junto com a fala: quando cada palavra começa a entrar e o tempo de cada letra dela (s). */
  ws?: number[]
  pl?: number[]
}
export function tempoDe(X: Ctx, B: Pick<Bloco, 'np' | 'nl' | 'ls'>, o: Pick<OpTexto, 'd' | 'ritmo' | 'ent' | 'quando'>): Tempo {
  const ent = o.ent ?? X.k.entrada
  const R = RITMO[ent]
  const q = R.letras ? B.nl : B.np
  const passo = o.ritmo ?? Math.min(R.passo, R.todo / Math.max(1, q))
  const w = o.quando
  // (as palavras que entram todas na mesma hora chegam do jeito de sempre)
  const d = w?.length ? Math.max(o.d, w[0]) : o.d
  const T: Tempo = { ent, d, passo, L: R.L, letras: !!R.letras, fim: d + Math.max(0, q - 1) * passo + R.L }
  return w && w[w.length - 1] - w[0] > 0.05 ? naFala(T, B.ls, w) : T
}
/** A mesma entrada, com cada palavra na hora em que é dita. */
function naFala(T: Tempo, ls: Bloco['ls'], quando: number[]): Tempo {
  const ps = ls.flatMap((l) => l.ps)
  const n = ps.map((p) => letrasPal(p).length)
  const hora = (i: number) => quando[Math.min(i, quando.length - 1)]
  const ws: number[] = []
  // (a palavra dita junto com a de trás a segue, no ritmo do template)
  n.forEach((_, i) => ws.push(i ? Math.max(hora(i), ws[i - 1] + (hora(i) > hora(i - 1) + 0.03 ? 0.03 : T.letras ? (n[i - 1] + 1) * T.passo : T.passo)) : T.d))
  const L = T.letras ? T.L : Math.min(T.L, 0.5)
  // (uma palavra escrita letra por letra acaba antes de a próxima começar)
  const pl = n.map((q, i) => (i + 1 < n.length ? Math.min(T.passo, (ws[i + 1] - ws[i]) / (q + 1)) : T.passo))
  const u = n.length - 1
  return { ...T, L, ws, pl, fim: ws[u] + (T.letras ? (n[u] - 1) * pl[u] : 0) + L }
}
/** Quando a palavra começa a entrar e quanto cada letra dela espera. */
const iniPal = (T: Tempo, p: Pick<Pal, 'i' | 'l0'>) => (T.ws ? T.ws[p.i] : T.d + (T.letras ? p.l0 : p.i) * T.passo)
const passoPal = (T: Tempo, p: Pick<Pal, 'i'>) => (T.pl ? T.pl[p.i] : T.passo)
/** Numa entrada que digita: a hora de cada letra, e onde fica a ponta da escrita no instante t (px, a partir do começo da linha) e em que linha. */
export function digitado(B: Bloco, T: Tempo): { toques: number[]; ponta: (t: number) => number; linha: (t: number) => number } {
  const ps = B.ls.flatMap((l) => l.ps)
  return {
    toques: ps.flatMap((p) => letrasPal(p).map((_, i) => iniPal(T, p) + i * passoPal(T, p))),
    ponta(t) {
      const p = ps.findLast((q) => t >= iniPal(T, q))
      // (da direita para a esquerda, a linha encosta na direita e a ponta anda para trás)
      const x0 = B.dir ? comecoLinha(B, 'esq', 0, p?.lin ?? 0) : 0
      if (!p) return B.dir ? B.w : 0
      return daDireita(p.s) ? x0 + p.x - B.px * 0.16 : x0 + p.x + p.w * cl((Math.floor((t - iniPal(T, p)) / passoPal(T, p)) + 1) / letrasPal(p).length)
    },
    linha: (t) => ps.findLast((q) => t >= iniPal(T, q))?.lin ?? 0,
  }
}

// ---------- desenhar ----------
const SORTE = 'ABCDEFGHKLMNPRSTUVXYZ0123456789#/<>+=%'
/** Ligado nas passadas em contorno: as letras são riscadas em vez de cheias. */
let riscadas = false
export function letras(c: C, s: string, x: number, y: number) {
  if (riscadas) c.strokeText(s, x, y)
  else c.fillText(s, x, y)
}
/** Cada letra da palavra, com o ponto (0 a 1) da entrada dela. */
function porLetra(c: C, T: Tempo, p: Pal, x: number, t: number, f: (z: string, u: number, x: number, w: number, i: number) => void) {
  const n = letrasPal(p)
  p.xs ??= [...n.map((_, i) => (i ? c.measureText(n.slice(0, i).join('')).width : 0)), p.w]
  n.forEach((z, i) => {
    const u = pr(t, T.ws ? T.ws[p.i] + i * T.pl![p.i] : T.d + (p.l0 + i) * T.passo, T.L)
    if (u > 0) f(z, u, x + p.xs![i], p.xs![i + 1] - p.xs![i], i)
  })
}
/** Uma palavra no ponto k (0 a 1) da entrada dela. `y` é a linha de base. */
function palavra(c: C, B: Bloco, T: Tempo, p: Pal, x: number, y: number, t: number) {
  const { px, cap, lh } = B
  if (T.letras) {
    const t0 = iniPal(T, p)
    const passo = passoPal(T, p)
    const n = letrasPal(p)
    if (T.ent === 'digita') {
      const q = Math.floor((t - t0) / passo) + 1
      if (q > 0) letras(c, q >= n.length ? p.s : n.slice(0, q).join(''), x, y)
    } else if (T.ent === 'escreve') {
      const k = pr(t, t0, n.length * passo + T.L)
      if (k <= 0) return
      if (k >= 1) return letras(c, p.s, x, y)
      c.save()
      c.beginPath()
      // (a ponta da revelação é inclinada, como a da letra à mão)
      const volta = daDireita(p.s)
      const fx = volta ? x + p.w + px * 0.1 - (p.w + px * 0.35) * k : x - px * 0.1 + (p.w + px * 0.35) * k
      const borda = volta ? x + p.w + px * 0.4 : x - px * 0.4
      c.moveTo(borda, y - px * 1.2)
      c.lineTo(fx + px * 0.18, y - px * 1.2)
      c.lineTo(fx - px * 0.18, y + px * 0.5)
      c.lineTo(borda, y + px * 0.5)
      c.clip()
      letras(c, p.s, x, y)
      c.restore()
    } else if (T.ent === 'vira' || T.ent === 'cai' || T.ent === 'onda') {
      if (t >= t0 + (n.length - 1) * passo + T.L) return letras(c, p.s, x, y)
      porLetra(c, T, p, x, t, (z, u, lx, lw, i) => {
        c.save()
        c.translate(lx + lw / 2, y - cap / 2)
        if (T.ent === 'vira') {
          // a plaquinha vira duas vezes, com outra letra no meio
          const v = u * 2
          c.scale(1, Math.max(0.02, Math.abs(Math.cos(v * Math.PI))))
          const s = v < 1.5 && /[\p{L}\p{N}]/u.test(z) ? SORTE[Math.floor(acaso(p.i * 31 + i * 7 + (v < 0.5 ? 0 : 3)) * 32)] : z
          letras(c, s, -(s === z ? lw : Math.min(lw, c.measureText(s).width)) / 2, cap / 2)
        } else if (T.ent === 'cai') {
          c.globalAlpha *= cl(u * 6)
          c.translate(0, -(1 - quica(u)) * px * 1.9)
          c.rotate((1 - chega(u)) * (acaso(p.i * 5 + i) - 0.5) * 1.1)
          letras(c, z, -lw / 2, cap / 2)
        } else {
          c.globalAlpha *= cl(u * 2.4)
          c.translate(0, Math.cos(u * Math.PI * 1.5) * (1 - u) * px * 0.5)
          letras(c, z, -lw / 2, cap / 2)
        }
        c.restore()
      })
    } else {
      // embaralha: cada letra passa por outras até parar na certa
      if (t < t0) return
      if (t >= t0 + n.length * passo + T.L) return letras(c, p.s, x, y)
      let s = ''
      for (let i = 0; i < n.length; i++) {
        const ti = t0 + i * passo
        if (t < ti) break
        s += t >= ti + T.L || !/[\p{L}\p{N}]/u.test(n[i]) ? n[i] : SORTE[Math.floor(acaso(p.i * 31 + i * 7 + Math.floor(t * 22)) * SORTE.length)]
      }
      letras(c, s, x, y)
    }
    return
  }
  // (a máscara anda por linha; as outras, por palavra)
  const i = T.ent === 'mascara' ? p.lin * 1.7 + (p.x / Math.max(1, B.w)) * 1.4 : p.i
  const u = pr(t, T.ws ? T.ws[p.i] : T.d + i * T.passo, T.L)
  if (u <= 0) return
  if (u >= 1) return letras(c, p.s, x, y)
  c.save()
  switch (T.ent) {
    case 'sobe':
      c.globalAlpha *= cl(u * 1.8)
      letras(c, p.s, x, y + (1 - freia(u)) * px * 0.55)
      break
    case 'mascara': {
      c.beginPath()
      c.rect(x - px * 0.3, y - cap - (lh - cap) * 0.55 - px * 0.12, p.w + px * 0.7, lh + px * 0.16)
      c.clip()
      letras(c, p.s, x, y + (1 - freia(u)) * lh * 1.08)
      break
    }
    case 'mola': {
      const s = Math.max(0.01, mola(u, 2.1))
      c.globalAlpha *= cl(u * 4)
      c.translate(x + p.w / 2, y - cap / 2)
      c.rotate((1 - chega(u)) * (p.i % 2 ? 0.16 : -0.16))
      c.scale(s, s)
      letras(c, p.s, -p.w / 2, cap / 2)
      break
    }
    case 'corte':
      c.translate(x + p.w / 2, y - cap / 2)
      c.rotate((acaso(p.i + 3) - 0.5) * 0.09)
      c.scale(1.12, 1.12)
      letras(c, p.s, -p.w / 2, cap / 2)
      break
    case 'foco': {
      // um desfoque barato: cópias transparentes em volta, que se juntam
      const e = freia(u)
      const r = (1 - e) * px * 0.3
      const a = c.globalAlpha
      if (r > 0.6) {
        c.globalAlpha = (a * cl(u * 2.2)) / 7
        for (let q = 0; q < 12; q++) {
          const g = (q / 12) * Math.PI * 2
          const rr2 = q % 2 ? r : r * 0.5
          letras(c, p.s, x + Math.cos(g) * rr2, y + Math.sin(g) * rr2 + (1 - e) * px * 0.2)
        }
      }
      c.globalAlpha = a * cl(u * 1.5 - 0.35)
      letras(c, p.s, x, y + (1 - e) * px * 0.2)
      break
    }
    case 'estica': {
      const e = freia(u)
      c.beginPath()
      c.rect(x - px * 0.3, y - lh * 0.96, p.w + px * 0.6, lh * 1.2)
      c.clip()
      c.translate(x, y)
      c.scale(1, Math.max(0.01, 0.1 + 0.9 * mola(u, 1.2)))
      c.globalAlpha *= cl(u * 5)
      letras(c, p.s, 0, (1 - e) * px * 0.2)
      break
    }
    case 'zoom': {
      const s = 1 + 1.7 * (1 - chega(u)) ** 1.4
      c.globalAlpha *= cl(u * 2.2)
      c.translate(x + p.w / 2, y - cap / 2)
      c.scale(s, s)
      letras(c, p.s, -p.w / 2, cap / 2)
      break
    }
    case 'desliza':
      c.beginPath()
      c.rect(x - px * 0.3, y - lh, p.w + px * 0.6, lh * 1.4)
      c.clip()
      letras(c, p.s, x + (1 - freia(u)) * (p.w + px * 0.4), y)
      break
    case 'pisca': {
      // acende falhando, como uma lâmpada fria
      const a = u < 0.12 ? 0.75 : u < 0.24 ? 0.06 : u < 0.36 ? 0.9 : u < 0.5 ? 0.16 : u < 0.6 ? 0.7 : 1
      c.globalAlpha *= a
      letras(c, p.s, x, y)
      break
    }
    case 'glitch': {
      // três fatias fora do lugar, com as cores separadas, que vão se acertando
      const q = Math.floor(t * 24)
      const f = (1 - u) * px * 0.42
      const cor = c.fillStyle
      const H = lh * 1.1
      for (let i = 0; i < 3; i++) {
        const dx = (acaso(q * 3.1 + i * 7 + p.i) - 0.5) * 2 * f
        c.save()
        c.beginPath()
        c.rect(x - px, y - lh + (H * i) / 3, p.w + px * 2, H / 3 + 0.5)
        c.clip()
        if (!riscadas) {
          c.globalAlpha *= 0.85
          c.fillStyle = '#ff2d55'
          letras(c, p.s, x + dx - f * 0.24, y)
          c.fillStyle = '#19e3ff'
          letras(c, p.s, x + dx + f * 0.24, y)
          c.globalAlpha /= 0.85
          c.fillStyle = cor
        }
        letras(c, p.s, x + dx, y)
        c.restore()
      }
      break
    }
    case 'abre': {
      const e = freia(u)
      c.globalAlpha *= vai(u)
      // as letras vêm de longe e se aproximam
      const esp = B.esp + (1 - e) * px * 0.34
      c.letterSpacing = esp + 'px'
      const larga = c.measureText(p.s).width - esp
      letras(c, p.s, x + (p.w - larga) / 2, y)
      break
    }
  }
  c.restore()
}

/** Os trechos destacados de cada linha: de onde a onde, quando cada um pode aparecer e quando a caneta passa por ele. */
function trechosEnf(B: Bloco, T: Tempo) {
  const out: { x0: number; x1: number; lin: number; d: number; f: number; n: number }[] = []
  B.ls.forEach((l, lin) => {
    let a: Pal | null = null
    let b: Pal | null = null
    // (junto com a fala, ela não espera a frase inteira: passa assim que a última palavra do trecho chega)
    const caneta = (p: Pal) => (T.ws ? Math.max(T.ws[p.i] + (T.letras ? (letrasPal(p).length - 1) * T.pl![p.i] : 0) + T.L * 0.8, (out[out.length - 1]?.f ?? 0) + 0.2) : T.fim + 0.02 + out.length * 0.2)
    const fecha = () => {
      if (a && b) {
        // (em árabe, a primeira palavra do trecho é a mais da direita)
        const xs = l.ps.slice(l.ps.indexOf(a), l.ps.indexOf(b) + 1)
        out.push({ x0: Math.min(...xs.map((q) => q.x)), x1: Math.max(...xs.map((q) => q.x + q.w)), lin, d: iniPal(T, a), f: caneta(b), n: a.i })
      }
      a = b = null
    }
    for (const p of l.ps) {
      if (!p.en) fecha()
      else {
        a ??= p
        b = p
      }
    }
    fecha()
  })
  return out
}
/** As que são riscadas com a frase já pronta. */
const DE_CANETA: ReadonlySet<EnfaseKit> = new Set<EnfaseKit>(['marca', 'sublinha', 'circulo', 'onda', 'pincel', 'raios'])
/** Quando a ênfase começa: as de caneta vêm depois da frase pronta; as outras, junto com a palavra. */
export function fimEnf(X: Ctx, B: Bloco, T: Tempo): number {
  if (!B.ls.some((l) => l.ps.some((p) => p.en))) return T.fim
  const qs = trechosEnf(B, T)
  if (!DE_CANETA.has(X.k.enfase)) return T.fim
  return T.ws ? Math.max(T.fim, qs[qs.length - 1].f + 0.46) : T.fim + 0.05 + qs.length * 0.22 + 0.25
}
/** Quando se ouve a caneta riscar (s). */
export const somEnf = (B: Bloco, T: Tempo) => (T.ws ? trechosEnf(B, T)[0].f + 0.02 : T.fim + 0.04)

export function pintarTexto(c: C, X: Ctx, B: Bloco, T: Tempo, x: number, y: number, t: number, cor: Cor, alinha: OpTexto['alinha'] = 'esq') {
  if (t < T.d) return
  const { k, c: K } = X
  const base = (lin: number) => y + lin * B.lh + (B.lh + B.cap) / 2 - B.sobe
  const ini = (lin: number) => comecoLinha(B, alinha, x, lin)
  const es = trechosEnf(B, T)
  const pad = B.px * 0.16
  // por baixo das letras
  es.forEach((e) => {
    const X0 = ini(e.lin) + e.x0
    const w = e.x1 - e.x0
    const yb = base(e.lin)
    if (k.enfase === 'marca') {
      const u = vai(pr(t, e.f, 0.3))
      if (u <= 0) return
      const h = B.cap * 1.5
      c.save()
      c.translate(X0 - pad, yb - B.cap * 1.24)
      c.beginPath()
      c.rect(-h, -h, (w + pad * 2 + h * 1.6) * u + h * 0.4, h * 3)
      c.clip()
      c.fillStyle = K.destaque
      c.fill(pincelada(w + pad * 2, h, X.n + e.n))
      c.restore()
    } else if (k.enfase === 'pincel') {
      const u = vai(pr(t, e.f, 0.34))
      if (u <= 0) return
      const h = B.cap * 1.72
      c.save()
      c.translate(X0 - pad * 1.7, yb - B.cap * 1.36)
      pincelSeco(c, w + pad * 3.4, h, X.n + e.n, K.destaque, u)
      c.restore()
    } else if (k.enfase === 'caixa') {
      const u = freia(pr(t, e.d - 0.04, 0.3))
      if (u <= 0) return
      const h = B.cap * 1.62
      const [bx, by, bw] = [X0 - pad * 1.15, yb - B.cap * 1.31, (w + pad * 2.3) * u]
      if (k.placa === 'faixa') {
        inclinada(c, bx, by, bw, h, h * 0.09)
        c.fillStyle = K.destaque
        c.fill()
      } else {
        const r = Math.min(k.raio * 0.6, h * 0.3)
        caixa(c, bx, by, bw, h, r, K.destaque)
        if (k.traco) {
          rr(c, bx, by, bw, h, r)
          c.strokeStyle = k.cores.tinta
          c.lineWidth = Math.min(k.traco, B.px * 0.09)
          c.stroke()
        }
      }
    }
  })
  c.save()
  c.textBaseline = 'alphabetic'
  c.textAlign = 'left'
  c.letterSpacing = B.esp + 'px'
  c.font = B.font
  c.fillStyle = cor
  // (o metal só no texto da cor do template, por cima do fundo dele)
  const metal = B.tit && k.acabamento === 'metal' && (!X.tom || X.tom === 'fundo') && cor === X.c.tinta
  if (acaba(X, B.tit, cor) && (metal || k.acabamento !== 'metal')) passadas(c, X, B, T, x, y, t, cor, alinha, es)
  else destaca(c, X, B.px * 0.28, cor)
  let atual = B.font
  B.ls.forEach((l, lin) => {
    const yb = base(lin)
    const x0 = ini(lin)
    const base1 = metal ? metalica(c, X, cor, yb, B.cap) : cor
    if (base1 !== cor) c.fillStyle = base1
    for (const p of l.ps) {
      const f = p.en ? B.fontI : B.font
      if (f !== atual) c.font = atual = f
      if (p.en) {
        c.fillStyle = corEnf(c, X, es, p, lin, x0, t, cor)
        if (k.enfase === 'brilho') {
          c.save()
          sombra(c, alfa(K.destaque, 0.95), B.px * 0.5)
          palavra(c, B, T, p, x0 + p.x, yb, t)
          c.restore()
        } else if (k.enfase === 'sombra') {
          const [a, d] = [c.fillStyle, B.px * 0.055]
          c.fillStyle = K.destaque2
          palavra(c, B, T, p, x0 + p.x + d, yb + d, t)
          c.fillStyle = a
        }
      }
      palavra(c, B, T, p, x0 + p.x, yb, t)
      if (p.en) c.fillStyle = base1
    }
  })
  c.restore()
  // por cima
  es.forEach((e) => {
    const X0 = ini(e.lin) + e.x0
    const w = e.x1 - e.x0
    const yb = base(e.lin)
    if (k.enfase === 'sublinha' || k.enfase === 'circulo') {
      const u = vai(pr(t, e.f, 0.42))
      if (u <= 0) return
      const n = X.n + e.n + (k.quadros ? Math.floor(t * 5) % 3 : 0) * 3
      c.save()
      c.strokeStyle = K.realce
      c.lineCap = c.lineJoin = 'round'
      c.lineWidth = Math.max(3, B.px * 0.065)
      if (k.enfase === 'circulo') linhaAte(c, volta(X0 + w / 2, yb - B.cap * 0.42, w / 2 + B.px * 0.3, B.cap * 1.02, n), u)
      else linhaAte(c, risco(X0 - pad * 0.4, yb + B.cap * 0.34, X0 + w + pad * 0.4, yb + B.cap * 0.26, n, B.px * 0.02), u)
      c.stroke()
      c.restore()
    } else if (k.enfase === 'onda') {
      const u = vai(pr(t, e.f, 0.45))
      if (u <= 0) return
      const a = B.px * 0.045
      const passo = B.px * 0.26
      c.save()
      c.strokeStyle = K.realce
      c.lineCap = c.lineJoin = 'round'
      c.lineWidth = Math.max(3, B.px * 0.06)
      const n = Math.max(6, Math.round((w / passo) * 8))
      linhaAte(c, Array.from({ length: n + 1 }, (_, i): [number, number] => [X0 + (w * i) / n, yb + B.cap * 0.32 + Math.sin(((w * i) / n / passo) * Math.PI * 2) * a]), u)
      c.stroke()
      c.restore()
    } else if (k.enfase === 'raios') {
      // três tracinhos em cada canto de cima
      const u = chega(pr(t, e.f, 0.26))
      if (u <= 0) return
      c.save()
      c.strokeStyle = K.realce
      c.lineCap = 'round'
      c.lineWidth = Math.max(3, B.px * 0.06)
      c.beginPath()
      for (const lado of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + lado * (0.35 + i * 0.5)
          const [ox, oy] = [lado < 0 ? X0 : X0 + w, yb - B.cap * 0.98]
          const [r0, r1] = [B.px * 0.13, B.px * (0.13 + 0.17 * u)]
          c.moveTo(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0)
          c.lineTo(ox + Math.cos(a) * r1, oy + Math.sin(a) * r1)
        }
      c.stroke()
      c.restore()
    } else if (k.enfase === 'colchete') {
      const u = freia(pr(t, e.d, 0.4))
      if (u <= 0) return
      c.save()
      c.globalAlpha *= u
      c.strokeStyle = K.realce
      c.lineWidth = Math.max(2.5, B.px * 0.05)
      const [g, a, b] = [B.px * 0.1 + (1 - u) * B.px * 0.4, yb - B.cap * 1.18, yb + B.cap * 0.2]
      const m = B.px * 0.1
      c.beginPath()
      c.moveTo(X0 - g + m, a)
      c.lineTo(X0 - g, a)
      c.lineTo(X0 - g, b)
      c.lineTo(X0 - g + m, b)
      c.moveTo(X0 + w + g - m, a)
      c.lineTo(X0 + w + g, a)
      c.lineTo(X0 + w + g, b)
      c.lineTo(X0 + w + g - m, b)
      c.stroke()
      c.restore()
    }
  })
}
/** A tinta metálica de uma linha: clara em cima, com o horizonte escuro no meio e a luz que volta de baixo. */
export function metalica(c: C, X: Ctx, cor: Cor, yb: number, cap: number): CanvasGradient {
  const tinta = typeof cor === 'string' && cor.startsWith('#') ? cor : X.c.tinta
  const { destaque } = X.k.cores
  const claro = X.c.escuro
  const g = c.createLinearGradient(0, yb - cap * 1.06, 0, yb + cap * 0.1)
  const cs: [number, string][] = claro
    ? [[0, mistura(tinta, '#ffffff', 0.75)], [0.36, tinta], [0.52, mistura(tinta, destaque, 0.5)], [0.57, mistura(tinta, destaque, 0.85)], [0.76, mistura(tinta, destaque, 0.3)], [1, mistura(tinta, '#ffffff', 0.6)]]
    : [[0, mistura(tinta, destaque, 0.5)], [0.45, tinta], [0.56, mistura(tinta, '#000000', 0.4)], [1, mistura(tinta, destaque, 0.35)]]
  for (const [p, z] of cs) g.addColorStop(p, z)
  return g
}
const letraEscura = (cor: Cor) => typeof cor === 'string' && cor.startsWith('#') && brilho(cor) < 0.2
/** O acabamento do template vale para este texto? O contorno vale também para os textos menores direto sobre o vídeo, e nunca em volta de uma letra escura. */
export function acaba(X: Ctx, tit: boolean, cor: Cor): boolean {
  if (X.k.acabamento === 'contorno') return (tit || X.solto) && (!!X.borda || !letraEscura(cor))
  return tit && X.k.acabamento !== 'liso'
}
/** A sombra que separa do vídeo o texto sem placa. O texto escuro está por cima de uma peça clara (sem sombra) ou, se a pessoa tirou o fundo, leva uma clara. */
export function destaca(c: C, X: Ctx, borrao: number, cor: Cor) {
  if (!X.solto) return
  if (!letraEscura(cor)) sombra(c, 'rgba(0,0,0,.55)', borrao, 0, borrao * 0.1)
  else if (X.nu) sombra(c, 'rgba(255,255,255,.6)', borrao)
}
/** As passadas do acabamento: o mesmo texto, antes, em outra cor, deslocado ou só em contorno. */
function passadas(c: C, X: Ctx, B: Bloco, T: Tempo, x: number, y: number, t: number, cor: Cor, alinha: OpTexto['alinha'], es: ReturnType<typeof trechosEnf>) {
  const { px } = B
  const tudo = (dx: number, dy: number) => {
    let atual = c.font
    B.ls.forEach((l, lin) => {
      const yb = y + lin * B.lh + (B.lh + B.cap) / 2 - B.sobe + dy
      const x0 = comecoLinha(B, alinha, x, lin) + dx
      for (const p of l.ps) {
        // (a palavra numa caixa não leva a sombra das outras)
        if (p.en && (X.k.enfase === 'caixa' || (es.length && X.k.enfase === 'pincel')) && !riscadas) continue
        const f = p.en ? B.fontI : B.font
        if (f !== atual) c.font = atual = f
        palavra(c, B, T, p, x0 + p.x, yb, t)
      }
    })
  }
  acabar(c, X, px, cor, tudo)
}
/** O mesmo, para qualquer texto: `tudo` o escreve deslocado (com `letras`), na cor que estiver no canvas. */
export function acabar(c: C, X: Ctx, px: number, cor: Cor, tudo: (dx: number, dy: number) => void) {
  const { cores } = X.k
  c.save()
  switch (X.k.acabamento) {
    case 'neon':
      sombra(c, alfa(cores.destaque, 0.95), px * 0.62)
      c.fillStyle = alfa(cores.destaque, 0.85)
      tudo(0, 0)
      sombra(c, alfa(cores.destaque, 0.9), px * 0.2)
      tudo(0, 0)
      break
    case 'contorno':
      riscadas = true
      sombra(c, 'rgba(0,0,0,.6)', px * 0.2, 0, px * 0.07)
      c.lineJoin = 'round'
      c.lineWidth = px * 0.2
      c.strokeStyle = X.borda ?? (brilho(cores.fundo) < 0.3 ? cores.fundo : '#0a0a0c')
      tudo(0, px * 0.012)
      riscadas = false
      break
    case 'chroma': {
      const d = px * 0.04
      if (X.solto) sombra(c, 'rgba(0,0,0,.5)', px * 0.24)
      c.fillStyle = X.c.escuro ? '#ff2d55' : alfa(cores.destaque, 0.9)
      tudo(-d, 0)
      semSombra(c)
      c.fillStyle = X.c.escuro ? '#19e3ff' : alfa(cores.destaque2, 0.9)
      tudo(d, 0)
      break
    }
    case 'sobreposto':
      c.fillStyle = cores.destaque
      tudo(px * 0.055, px * 0.045)
      break
    case 'dura': {
      const sob = cor === cores.destaque ? cores.tinta : cores.destaque
      c.fillStyle = sob
      const q = Math.max(3, Math.round(px * 0.085))
      for (let i = q; i > 0; i -= Math.max(1.2, px * 0.02)) tudo(i, i)
      break
    }
    case 'relevo':
      c.fillStyle = X.c.escuro ? 'rgba(0,0,0,.42)' : 'rgba(255,255,255,.95)'
      tudo(px * 0.012, px * 0.034)
      c.fillStyle = X.c.escuro ? 'rgba(255,255,255,.3)' : 'rgba(40,50,80,.22)'
      tudo(-px * 0.008, -px * 0.022)
      break
    case 'metal':
      sombra(c, 'rgba(0,0,0,.55)', px * 0.1, 0, px * 0.05)
      c.fillStyle = mistura(cores.destaque, '#000000', 0.45)
      tudo(0, 0)
      break
  }
  c.restore()
}
/** A cor de uma palavra destacada. */
function corEnf(c: C, X: Ctx, es: ReturnType<typeof trechosEnf>, p: Pal, lin: number, x0: number, t: number, cor: Cor): Cor {
  const { c: K } = X
  switch (X.k.enfase) {
    case 'caixa':
      return K.sobre
    case 'pincel':
    case 'marca': {
      const e = es.find((z) => z.lin === lin && p.x >= z.x0 - 1 && p.x <= z.x1)
      return e && t > e.f + 0.14 ? K.sobre : cor
    }
    case 'degrade': {
      const e = es.find((z) => z.lin === lin && p.x >= z.x0 - 1 && p.x <= z.x1)
      return e ? degrade(c, x0 + e.x0, 0, x0 + e.x1, 0, K.gradTexto) : K.realce
    }
    case 'sublinha':
    case 'circulo':
    case 'onda':
      return cor
    default:
      return K.realce
  }
}
/** Uma cor com menos força (os textos de apoio). */
export const apagada = (cor: string, a: number) => (cor.startsWith('#') ? alfa(cor, a) : cor)
