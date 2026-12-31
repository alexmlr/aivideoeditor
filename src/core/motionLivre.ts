// O motion feito do zero: a pessoa arruma textos, formas e imagens no quadro, e o desenho vira um motion do vídeo ou um template. Aqui ele é
// só dados: as camadas, a conferência do que ficou guardado, os textos dele e a ficha que veste os outros tipos com a mesma cara.
// Quem o desenha é o src/editor/motionLivre.ts; a janela em que ele é feito, o src/editor/Estudio.tsx.
import { brilho, contraste, HEX, kitDaIA, mistura, OPCOES_KIT, sobreCor, type AcabamentoKit, type EnfaseKit, type EntradaKit, type FichaKit, type PlacaKit, type SaidaKit, type SomKit } from './kits'
import type { Campos, Motion, Xf } from './motion'

/** Como as formas e as imagens chegam. (Os textos chegam como os dos templates.) */
export const ENTRADAS_FORMA = ['sobe', 'mola', 'corre', 'abre', 'desliza', 'foco', 'pisca', 'cai', 'zoom', 'gira', 'corte'] as const
export type EntradaForma = (typeof ENTRADAS_FORMA)[number]
/** O que uma camada continua fazendo depois de entrar. */
export const VIVOS = ['flutua', 'pulsa', 'balanca', 'gira'] as const
export type Vivo = (typeof VIVOS)[number]
export const FORMAS_LIVRES = ['ret', 'elipse', 'linha', 'seta', 'tri', 'estrela', 'balao', 'fita', 'pincel', 'rasgo'] as const
export type FormaLivre = (typeof FORMAS_LIVRES)[number]

interface Base {
  id: string
  /** O canto de cima à esquerda e o tamanho, em px do quadro. O giro (graus) é em volta do meio. */
  x: number
  y: number
  w: number
  h: number
  giro?: number
  /** De 0 a 1 (sem isto, 1). */
  opaco?: number
  sombra?: boolean
  /** Quando ela entra (s, a partir do começo do motion). */
  quando: number
  vivo?: Vivo
}
/** O fundo de um texto: uma caixa só ou uma tira em cada linha. Ele cresce com o texto. */
export interface FundoTexto {
  cor: string
  raio: number
  folga: number
  jeito: 'caixa' | 'linhas'
}
export interface CamadaTexto extends Base {
  tipo: 'texto'
  /** O texto está no motion, neste campo ('t1', 't2'…); `s` é o do desenho. */
  campo: string
  s: string
  fonte: string
  peso: number
  px: number
  /** A cor da letra, a das palavras destacadas (*assim*) e a do efeito (o contorno, o brilho, a sombra dura). */
  cor: string
  realce: string
  efeito: string
  caixa: boolean
  esp: number
  lh: number
  alinha: 'esq' | 'centro' | 'dir'
  estilo: AcabamentoKit
  enf: EnfaseKit
  fundo?: FundoTexto
  /** A pessoa escolheu a largura. Sem isto, ela é a do texto. */
  fixa?: true
  ent: EntradaKit
}
export interface CamadaForma extends Base {
  tipo: 'forma'
  qual: FormaLivre
  /** null = só o contorno. */
  cor: string | null
  /** Com ela, um degradê da primeira cor até esta. */
  cor2?: string
  contorno?: string
  traco?: number
  raio?: number
  ent: EntradaForma
}
export interface CamadaImagem extends Base {
  tipo: 'imagem'
  /** A imagem, pequena, dentro do próprio desenho. */
  img: string
  raio?: number
  ent: EntradaForma
}
export type CamadaLivre = CamadaTexto | CamadaForma | CamadaImagem
export interface DesenhoLivre {
  /** Feito para o vídeo em pé (1080 × 1920). */
  pe: boolean
  /** De baixo para cima. */
  camadas: CamadaLivre[]
  saida: SaidaKit
  som: SomKit
  dur: number
}

export const MAX_TEXTOS = 8
export const MAX_IMAGENS = 4
export const MAX_CAMADAS = 24
/** O tamanho de uma imagem dentro do desenho (caracteres). O template fica no navegador, e o espaço ali é pouco. */
export const MAX_IMG = 260_000
export const DUR_LIVRE = { min: 1.5, max: 15 }
export const PX_LIVRE = { min: 14, max: 520 }

export const quadroDoDesenho = (pe: boolean) => (pe ? { w: 1080, h: 1920 } : { w: 1920, h: 1080 })
export const ehTexto = (c: CamadaLivre): c is CamadaTexto => c.tipo === 'texto'
export const textosDo = (d: DesenhoLivre): CamadaTexto[] => d.camadas.filter(ehTexto)

// ---------- a geometria ----------
export interface Caixa {
  x0: number
  y0: number
  x1: number
  y1: number
}
/** A caixa reta em volta de uma camada, já com o giro. */
export function caixaDaCamada({ x, y, w, h, giro }: Pick<CamadaLivre, 'x' | 'y' | 'w' | 'h' | 'giro'>): Caixa {
  if (!giro) return { x0: x, y0: y, x1: x + w, y1: y + h }
  const a = (giro * Math.PI) / 180
  const [co, se] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))]
  const [W, H] = [w * co + h * se, w * se + h * co]
  const [cx, cy] = [x + w / 2, y + h / 2]
  return { x0: cx - W / 2, y0: cy - H / 2, x1: cx + W / 2, y1: cy + H / 2 }
}
/** Quanto o fundo de um texto passa dele, dos lados e em cima. */
export const folgaDoFundo = (f: FundoTexto | undefined) => (f ? { x: f.folga, y: f.folga * 0.6 } : { x: 0, y: 0 })
/** O lugar do que ela mostra: num texto, com o fundo dele. */
export function lugarCheio(c: CamadaLivre): Pick<CamadaLivre, 'x' | 'y' | 'w' | 'h' | 'giro'> {
  const { x, y } = folgaDoFundo(ehTexto(c) ? c.fundo : undefined)
  return x ? { x: c.x - x, y: c.y - y, w: c.w + x * 2, h: c.h + y * 2, giro: c.giro } : c
}
export const caixaCheia = (c: CamadaLivre): Caixa => caixaDaCamada(lugarCheio(c))
/** Uma camada k vezes maior, com tudo o que há nela (a letra, os cantos, o traço). O canto dela vai para (x, y). */
export function aumentada<T extends CamadaLivre>(c: T, k: number, x: number, y: number): T
export function aumentada(c: CamadaLivre, k: number, x: number, y: number): CamadaLivre {
  const lugar = { x, y, w: c.w * k, h: c.h * k }
  if (c.tipo === 'texto') return { ...c, ...lugar, px: c.px * k, ...(c.fundo && { fundo: { ...c.fundo, raio: c.fundo.raio * k, folga: c.fundo.folga * k } }) }
  if (c.tipo === 'forma') return { ...c, ...lugar, ...(c.traco && { traco: c.traco * k }), ...(c.raio && { raio: c.raio * k }) }
  return { ...c, ...lugar, ...(c.raio && { raio: c.raio * k }) }
}
export const juntas = (cs: Caixa[]): Caixa | null =>
  cs.length ? { x0: Math.min(...cs.map((c) => c.x0)), y0: Math.min(...cs.map((c) => c.y0)), x1: Math.max(...cs.map((c) => c.x1)), y1: Math.max(...cs.map((c) => c.y1)) } : null
/** A caixa do desenho inteiro: o canto dela é o ponto que a posição do motion leva. */
export const caixaDoDesenho = (d: DesenhoLivre): Caixa => juntas(d.camadas.map(caixaCheia)) ?? { x0: 0, y0: 0, x1: 1, y1: 1 }
/** Ele cobre quase o quadro todo: fica onde está, sem desviar de rosto nenhum. */
export function cobreTudo(d: DesenhoLivre): boolean {
  const [b, Q] = [caixaDoDesenho(d), quadroDoDesenho(d.pe)]
  return Math.min(b.x1, Q.w) - Math.max(b.x0, 0) >= Q.w * 0.9 && Math.min(b.y1, Q.h) - Math.max(b.y0, 0) >= Q.h * 0.9
}
/** Em que canto do quadro ele foi desenhado (para o vídeo do outro formato). */
export function cantoDoDesenho(d: DesenhoLivre): { h: 'esq' | 'centro' | 'dir'; v: 'topo' | 'meio' | 'base' } {
  const [b, Q] = [caixaDoDesenho(d), quadroDoDesenho(d.pe)]
  const [x, y] = [(b.x0 + b.x1) / 2 / Q.w, (b.y0 + b.y1) / 2 / Q.h]
  return { h: x < 0.4 ? 'esq' : x > 0.6 ? 'dir' : 'centro', v: y < 0.38 ? 'topo' : y > 0.62 ? 'base' : 'meio' }
}
const reta = (c: CamadaLivre) => ({ x0: c.x, y0: c.y, x1: c.x + c.w, y1: c.y + c.h })
const contem = (a: Caixa, b: Caixa, folga = 2) => a.x0 <= b.x0 + folga && a.y0 <= b.y0 + folga && a.x1 >= b.x1 - folga && a.y1 >= b.y1 - folga
const area = (c: Caixa) => (c.x1 - c.x0) * (c.y1 - c.y0)

/**
 * Onde um texto pode crescer quando outra frase entra no lugar da que foi desenhada: dentro da forma em que ele está ou no espaço livre em
 * volta, sem passar por cima do que há perto. `abraca` = a forma justa em volta dele, que cresce junto.
 */
export interface EspacoTexto extends Caixa {
  abraca?: string
}
/** Fora de uma forma, a linha não passa disto (em partes da largura do quadro)… */
const LARGA = { deitado: 0.55, pe: 0.85 }
/** …e ele ganha até estas linhas a mais. Depois disso, a letra diminui. */
const LINHAS_A_MAIS = 2
export function espacoDoTexto(d: DesenhoLivre, c: CamadaTexto): EspacoTexto {
  const Q = quadroDoDesenho(d.pe)
  const eu = reta(c)
  const linha = c.px * c.lh
  if (c.giro) return { ...eu, y0: eu.y0 - linha / 2, y1: eu.y1 + linha / 2 }
  const abaixo = d.camadas.slice(0, Math.max(0, d.camadas.indexOf(c)))
  const formas = abaixo.filter((f): f is CamadaForma => f.tipo === 'forma' && !f.giro && f.qual !== 'linha' && f.qual !== 'seta' && contem(reta(f), eu))
  const dentro = formas.sort((a, b) => area(reta(a)) - area(reta(b)))[0]
  // (quanto fica entre ele e o que há perto: o fundo dele, ou a borda da forma que cresce junto, também conta)
  const f0 = folgaDoFundo(c.fundo)
  const vao = { x: f0.x + 8, y: f0.y + (c.fundo ? 8 : Math.max(8, c.px * 0.18)) }
  let lim: Caixa = { x0: Q.w * 0.05 + f0.x, y0: Q.h * 0.05 + f0.y, x1: Q.w * 0.95 - f0.x, y1: Q.h * 0.95 - f0.y }
  let abraca: string | undefined
  if (dentro) {
    const f = reta(dentro)
    const [e, t, r, b] = [eu.x0 - f.x0, eu.y0 - f.y0, f.x1 - eu.x1, f.y1 - eu.y1]
    const sozinho = !d.camadas.some((o) => o !== c && o !== dentro && contem(f, reta(o)))
    if (sozinho && !dentro.vivo && Math.max(e, r) <= c.px * 1.6 && Math.max(t, b) <= c.px * 1.3) {
      abraca = dentro.id
      vao.x += Math.max(e, r)
      vao.y += Math.max(t, b)
      lim = { x0: lim.x0 + e, y0: lim.y0 + t, x1: lim.x1 - r, y1: lim.y1 - b }
    } else {
      const m = Math.max(16, Math.min(f.x1 - f.x0, f.y1 - f.y0) * 0.08)
      lim = { x0: f.x0 + Math.min(e, m), y0: f.y0 + Math.min(t, m), x1: f.x1 - Math.min(r, m), y1: f.y1 - Math.min(b, m) }
    }
  }
  // (o que já foi desenhado fora desses limites continua onde está)
  lim = juntas([lim, eu])!
  const outros = d.camadas.filter((o) => o !== c && o.id !== abraca && !contem(reta(o), eu) && !contem(eu, reta(o))).map(caixaCheia)
  const nasLinhas = outros.filter((o) => o.y0 < eu.y1 - 4 && o.y1 > eu.y0 + 4)
  for (const o of nasLinhas) {
    if (o.x0 >= eu.x1 - 6) lim.x1 = Math.max(eu.x1, Math.min(lim.x1, o.x0 - vao.x))
    if (o.x1 <= eu.x0 + 6) lim.x0 = Math.min(eu.x0, Math.max(lim.x0, o.x1 + vao.x))
  }
  let [x0, x1] = [eu.x0, eu.x1]
  if (!c.fixa) {
    const larg = Math.max(c.w, dentro && !abraca ? Infinity : Q.w * (d.pe ? LARGA.pe : LARGA.deitado))
    if (c.alinha === 'esq') x1 = Math.min(lim.x1, x0 + larg)
    else if (c.alinha === 'dir') x0 = Math.max(lim.x0, x1 - larg)
    else {
      const meio = (x0 + x1) / 2
      const m = Math.min(larg / 2, meio - lim.x0, lim.x1 - meio)
      ;[x0, x1] = [meio - m, meio + m]
    }
  }
  for (const o of outros) {
    if (o.x0 >= x1 - 4 || o.x1 <= x0 + 4) continue
    if (o.y0 >= eu.y1 - 6) lim.y1 = Math.max(eu.y1, Math.min(lim.y1, o.y0 - vao.y))
    if (o.y1 <= eu.y0 + 6) lim.y0 = Math.min(eu.y0, Math.max(lim.y0, o.y1 + vao.y))
  }
  const alto = c.h + linha * LINHAS_A_MAIS
  return { x0, x1, y0: Math.max(lim.y0, eu.y1 - alto), y1: Math.min(lim.y1, eu.y0 + alto), ...(abraca && { abraca }) }
}

/** As barras finas encostadas num texto, de um lado ou do outro: quando ele ganha uma linha, elas crescem com ele. */
export function barrasDo(d: DesenhoLivre, c: CamadaTexto): CamadaForma[] {
  if (c.giro) return []
  const t = caixaCheia(c)
  return d.camadas.filter((o): o is CamadaForma => {
    if (o.tipo !== 'forma' || o.giro || (o.qual !== 'ret' && o.qual !== 'linha') || o.w > 40 || o.h < o.w * 2) return false
    const b = reta(o)
    const vao = Math.max(t.x0 - b.x1, b.x0 - t.x1)
    return vao >= -6 && vao <= 30 && Math.min(b.y1, t.y1) - Math.max(b.y0, t.y0) >= (t.y1 - t.y0) * 0.8
  })
}

// ---------- os textos ----------
/** O texto principal: o de letra maior (e, entre iguais, o que se lê primeiro). É ele que recebe a frase marcada. */
export function principal(d: DesenhoLivre): CamadaTexto | null {
  return textosDo(d).reduce<CamadaTexto | null>((a, c) => (!a || c.px > a.px * 1.02 || (c.px > a.px * 0.98 && c.y < a.y) ? c : a), null)
}
/** Os textos do motion que nasce deste desenho. `texto` = a frase que entra no principal. */
export function camposDoDesenho(d: DesenhoLivre, texto?: string): Campos {
  const p = texto?.trim() ? principal(d) : null
  return Object.fromEntries(textosDo(d).map((c) => [c.campo, c === p ? texto!.trim() : c.s]))
}
/** Os textos de um motion neste desenho: o que mais importa vai no principal, e os outros dele nos demais, na ordem. O que falta fica como no desenho. */
export function porTextos(d: DesenhoLivre, texto: string, outros: readonly (string | null | undefined)[] = []): Campos {
  const campos = camposDoDesenho(d, texto)
  const p = texto.trim() ? principal(d) : null
  const vao = outros.filter((s): s is string => !!s?.trim())
  textosDo(d).filter((c) => c !== p).sort(porCampo).forEach((c, i) => vao[i] && (campos[c.campo] = vao[i]))
  return campos
}
const porCampo = (a: CamadaTexto, b: CamadaTexto) => (a.campo < b.campo ? -1 : 1)
/** O texto que mais importa num motion: é ele que vai junto quando o motion muda de desenho ou de tipo. */
export function textoPrincipal({ tpl, campos, livre }: Pick<Motion, 'tpl' | 'campos' | 'livre'>): string {
  if (tpl !== 'lv') return ['titulo', 'texto', 'numero', 'nome', 'itens'].map((k) => campos[k]?.trim()).find(Boolean) ?? ''
  const p = livre && principal(livre)
  return p ? (campos[p.campo] ?? p.s).trim() : ''
}
/**
 * Os textos de um motion noutro desenho. No mesmo desenho, mudado, cada um segue a sua camada; noutro, o principal vai para o principal e o que a pessoa
 * escreveu nos demais, para os demais. O que ela não tinha mudado fica como o desenho novo traz.
 */
export function camposEm(de: DesenhoLivre | undefined, para: DesenhoLivre, campos: Campos): Campos {
  if (!de) return camposDoDesenho(para)
  const dela = (c: CamadaTexto) => (campos[c.campo] != null && campos[c.campo] !== c.s ? campos[c.campo] : null)
  const antes = new Map(textosDo(de).map((c) => [c.id, c]))
  const iguais = textosDo(para).filter((c) => antes.has(c.id))
  if (!iguais.length) return porTextos(para, textoPrincipal({ tpl: 'lv', campos, livre: de }), textosDo(de).filter((c) => c !== principal(de)).sort(porCampo).map(dela))
  const novos = camposDoDesenho(para)
  for (const c of iguais) novos[c.campo] = dela(antes.get(c.id)!) ?? c.s
  return novos
}
const DA_IA = ['texto', 'rotulo', 'legenda', 'subtitulo', 'nome', 'cargo', 'texto2']
/** Cada texto dele com o campo em que a IA o escreve: o principal é o título; os outros, na ordem em que se lê. */
export function camposNaIA(d: DesenhoLivre): [CamadaTexto, string][] {
  const p = principal(d)
  const outros = textosDo(d).filter((c) => c !== p).sort(porCampo)
  return textosDo(d).sort(porCampo).map((c) => [c, c === p ? 'titulo' : DA_IA[outros.indexOf(c)]])
}
const CAMPO = /^t([1-8])$/
/** Os campos que um motion destes tem, em ordem. */
export const camposLivres = (campos: Campos): string[] => Object.keys(campos).filter((k) => CAMPO.test(k)).sort()
/** Dá os números dos textos pela ordem em que se lê: de cima para baixo e, na mesma linha, da esquerda para a direita. */
export function numerar(d: DesenhoLivre): DesenhoLivre {
  const ordem = textosDo(d).sort((a, b) => (Math.abs(a.y + a.h / 2 - b.y - b.h / 2) < Math.min(a.h, b.h) * 0.5 ? a.x - b.x : a.y - b.y))
  const n = new Map(ordem.map((c, i) => [c.id, 't' + (i + 1)]))
  return { ...d, camadas: d.camadas.map((c) => (ehTexto(c) && c.campo !== n.get(c.id) ? { ...c, campo: n.get(c.id)! } : c)) }
}

/**
 * O desenho na posição e no tamanho em que a pessoa deixou o motion. É assim que ele volta ao estúdio. `b` = a caixa de onde a posição é contada: a do
 * desenho como foi feito, se ele já vem com outros textos.
 */
export function assentado(d: DesenhoLivre, xf: Xf | null | undefined, b = caixaDoDesenho(d)): DesenhoLivre {
  const { x, y, s } = xf ?? { x: b.x0, y: b.y0, s: 1 }
  if (s === 1 && Math.abs(x - b.x0) < 0.5 && Math.abs(y - b.y0) < 0.5) return d
  return { ...d, camadas: d.camadas.map((c) => aumentada(c, s, x + (c.x - b.x0) * s, y + (c.y - b.y0) * s)) }
}

/** Dois desenhos iguais (um motion ainda como o template está). */
export const mesmoDesenho = (a: DesenhoLivre | undefined, b: DesenhoLivre | undefined) => !!a && !!b && igual(a, b)
/** (o que volta do navegador vem com os campos noutra ordem, e um campo vazio é o mesmo que um que não existe) */
function igual(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>]
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => igual(x[k], y[k]))
}

// ---------- a conferência do que ficou guardado ----------
const num = (v: unknown, a: number, b: number, padrao: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : padrao)
const cor = (v: unknown): string | null => (HEX.test(String(v)) ? String(v).toLowerCase() : null)
const em = <T extends string>(lista: readonly T[], v: unknown, padrao: T): T => (lista.includes(v as T) ? (v as T) : padrao)

function camadaGuardada(j: unknown, i: number, fontes: ReadonlySet<string>): CamadaLivre | null {
  const o = (j ?? {}) as Record<string, unknown>
  const vivo = VIVOS.includes(o.vivo as Vivo) ? (o.vivo as Vivo) : undefined
  const base: Base = {
    id: typeof o.id === 'string' && o.id ? o.id.slice(0, 24) : 'c' + i,
    x: num(o.x, -4000, 4000, 0),
    y: num(o.y, -4000, 4000, 0),
    w: num(o.w, 2, 6000, 200),
    h: num(o.h, 2, 6000, 100),
    ...(num(o.giro, -180, 180, 0) && { giro: num(o.giro, -180, 180, 0) }),
    ...(num(o.opaco, 0, 1, 1) < 1 && { opaco: num(o.opaco, 0, 1, 1) }),
    ...(o.sombra === true && { sombra: true }),
    quando: num(o.quando, 0, DUR_LIVRE.max, 0),
    ...(vivo && { vivo }),
  }
  if (o.tipo === 'texto') {
    if (typeof o.s !== 'string' || !CAMPO.test(String(o.campo)) || !cor(o.cor)) return null
    const f = o.fundo as Partial<FundoTexto> | undefined
    const letra = cor(o.cor)!
    return {
      ...base,
      tipo: 'texto',
      campo: String(o.campo),
      s: o.s.slice(0, 600),
      fonte: fontes.has(String(o.fonte)) ? String(o.fonte) : 'inter',
      peso: Math.round(num(o.peso, 100, 900, 700) / 100) * 100,
      px: num(o.px, 4, 2000, 90),
      cor: letra,
      realce: cor(o.realce) ?? letra,
      efeito: cor(o.efeito) ?? '#0a0a0c',
      caixa: o.caixa === true,
      esp: num(o.esp, -0.1, 0.6, 0),
      lh: num(o.lh, 0.7, 2.2, 1.1),
      alinha: em(['esq', 'centro', 'dir'], o.alinha, 'esq'),
      estilo: em(OPCOES_KIT.acabamento, o.estilo, 'liso'),
      enf: em(OPCOES_KIT.enfase, o.enf, 'cor'),
      ...(f && cor(f.cor) && { fundo: { cor: cor(f.cor)!, raio: num(f.raio, 0, 600, 0), folga: num(f.folga, 0, 400, 20), jeito: em(['caixa', 'linhas'], f.jeito, 'caixa') } }),
      ...(o.fixa === true && { fixa: true as const }),
      ent: em(OPCOES_KIT.entrada, o.ent, 'sobe'),
    }
  }
  const ent = em(ENTRADAS_FORMA, o.ent, 'sobe')
  const raio = num(o.raio, 0, 3000, 0)
  if (o.tipo === 'forma' && FORMAS_LIVRES.includes(o.qual as FormaLivre)) {
    const traco = num(o.traco, 0, 200, 0)
    const contorno = cor(o.contorno)
    const cheia = cor(o.cor)
    if (!cheia && !(contorno && traco)) return null
    return {
      ...base, tipo: 'forma', qual: o.qual as FormaLivre, cor: cheia, ent,
      ...(cheia && cor(o.cor2) && { cor2: cor(o.cor2)! }),
      ...(contorno && traco && { contorno, traco }),
      ...(raio && { raio }),
    }
  }
  // (só imagens que já estão no desenho: um endereço de fora não entra)
  if (o.tipo === 'imagem' && typeof o.img === 'string' && /^data:image\/(webp|png|jpeg);base64,/.test(o.img) && o.img.length <= MAX_IMG) return { ...base, tipo: 'imagem', img: o.img, ent, ...(raio && { raio }) }
  return null
}
/** Um desenho lido do navegador ou de um projeto, conferido campo a campo (null = não sobrou nada nele). */
export function desenhoGuardado(j: unknown, fontes: ReadonlySet<string>): DesenhoLivre | null {
  if (!j || typeof j !== 'object') return null
  const o = j as Partial<DesenhoLivre>
  const camadas: CamadaLivre[] = []
  const [ids, campos] = [new Set<string>(), new Set<string>()]
  let imagens = 0
  for (const [i, x] of (Array.isArray(o.camadas) ? o.camadas : []).entries()) {
    const c = camadas.length < MAX_CAMADAS && camadaGuardada(x, i, fontes)
    if (!c || ids.has(c.id)) continue
    if (ehTexto(c) && (campos.has(c.campo) || !campos.add(c.campo))) continue
    if (c.tipo === 'imagem' && ++imagens > MAX_IMAGENS) continue
    ids.add(c.id)
    camadas.push(c)
  }
  if (!camadas.length) return null
  return { pe: o.pe === true, camadas, saida: em(OPCOES_KIT.saida, o.saida, 'some'), som: em(OPCOES_KIT.som, o.som, 'suave'), dur: num(o.dur, DUR_LIVRE.min, DUR_LIVRE.max, 5) }
}

// ---------- o template que nasce dele ----------
/** Quanto de cor ela mostra (0 = branco, cinza ou preto). */
export const croma = (h: string) => {
  const n = parseInt(h.slice(1), 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return (Math.max(...c) - Math.min(...c)) / 255
}
/** Os degradês, o papel, o pincel e o contorno viram a placa de mesmo jeito nos outros tipos. */
function placaDe(f: CamadaForma | undefined, fundo: boolean): PlacaKit {
  if (!f) return fundo ? 'solida' : 'nada'
  if (f.qual === 'pincel') return 'pincel'
  if (f.qual === 'rasgo') return 'papel'
  if (!f.cor) return 'contorno'
  return f.cor2 ? 'degrade' : f.contorno ? 'contorno' : 'solida'
}
/**
 * A ficha com a cara deste desenho: as cores, as letras, a placa, a entrada, a saída e o som. É ela que veste os outros tipos (lista, número,
 * gráfico…) quando ele vira um template.
 */
export function fichaDoDesenho(d: DesenhoLivre, id: string, nome: string, fontes: ReadonlySet<string>): FichaKit {
  const ts = textosDo(d).sort((a, b) => b.px - a.px)
  const p = principal(d)
  const [apoio, detalhe] = [ts[1] ?? p, ts[ts.length - 1] ?? p]
  const formas = d.camadas.filter((c): c is CamadaForma => c.tipo === 'forma')
  const grandes = formas.filter((f) => !['linha', 'seta', 'estrela', 'tri'].includes(f.qual)).sort((a, b) => b.w * b.h - a.w * a.h)
  // a placa é a forma em que há um texto; sem nenhuma, o fundo do próprio texto
  const placa = grandes.find((f) => ts.some((t) => contem(reta(f), reta(t), 8)))
  const doTexto = (p?.fundo && p) || ts.find((t) => t.fundo)
  const sobre = p?.cor ?? '#ffffff'
  const escura = brilho(sobre) > 0.4
  const fundo = placa?.cor ?? (placa ? undefined : doTexto?.fundo?.cor) ?? (escura ? '#101014' : '#ffffff')
  const tinta = !placa && doTexto && doTexto !== p ? doTexto.cor : sobre
  // os destaques: primeiro o das palavras, depois as cores que mais aparecem nas formas e nos efeitos
  const cores = [
    ...(p && p.realce !== p.cor ? [p.realce] : []),
    ...formas.filter((f) => f !== placa).sort((a, b) => b.w * b.h - a.w * a.h).flatMap((f) => [f.cor, f.contorno, f.cor2]),
    ...(placa ? [placa.contorno, placa.cor2] : []),
    ...ts.flatMap((t) => [t.fundo?.cor, ['neon', 'dura', 'sobreposto', 'metal'].includes(t.estilo) ? t.efeito : null, t.cor]),
  ].filter((c): c is string => !!c && contraste(c, fundo) >= 1.35)
  const vistas = [...new Set(cores)]
  const [a, b, e] = [...vistas.filter((c) => croma(c) >= 0.15), ...vistas.filter((c) => croma(c) < 0.15)]
  const destaque = a ?? mistura(fundo, sobreCor(fundo), 0.75)
  const letra = (t: CamadaTexto | null | undefined, k: 'fonte' | 'peso') => t?.[k]
  const k = kitDaIA(
    {
      nome, descricao: 'Feito do zero por você', placa: placaDe(placa, !!doTexto),
      cores: { fundo, tinta, destaque, destaque2: b ?? destaque, extra: e ?? b ?? destaque },
      fontes: { titulo: letra(p, 'fonte'), texto: letra(apoio, 'fonte'), detalhe: letra(detalhe, 'fonte') },
      pesos: { titulo: letra(p, 'peso'), texto: letra(apoio, 'peso'), detalhe: letra(detalhe, 'peso') },
      caixa: p?.caixa ?? false, esp: p?.esp ?? 0,
      raio: Math.min(60, placa ? (placa.qual === 'elipse' ? 40 : (placa.raio ?? 0)) : (doTexto?.fundo?.raio ?? 14)),
      traco: Math.min(10, placa?.contorno ? (placa.traco ?? 0) : 0),
      opaco: Math.max(0.5, placa?.opaco ?? doTexto?.opaco ?? 1),
      entrada: p?.ent, acabamento: p?.estilo, enfase: p?.enf, saida: d.saida, som: d.som, textura: 'nenhuma', quadros: 0,
      tiras: !placa && !!doTexto && doTexto === p && p.fundo?.jeito === 'linhas', soltos: false,
    },
    id, fontes,
  )!
  // (o nome e a cor da letra valem como estão)
  return { ...k, n: nome.trim().slice(0, 40) || 'Meu motion', cores: { ...k.cores, tinta } , livre: d }
}

/** Um template com o desenho mudado no estúdio: só muda o que vem do que mudou no desenho. O nome e os outros ajustes dela ficam. */
export function comOutroDesenho(k: FichaKit, d: DesenhoLivre, fontes: ReadonlySet<string>): FichaKit {
  if (!k.livre) return { ...k, livre: d }
  const [a, b] = [fichaDoDesenho(k.livre, k.id, k.n, fontes), fichaDoDesenho(d, k.id, k.n, fontes)]
  const muda = <T extends object>(x: T, y: T, atual: T): T => {
    const novo = { ...atual }
    for (const p of Object.keys(y) as (keyof T)[]) if (typeof y[p] !== 'object' && y[p] !== x[p]) novo[p] = y[p]
    return novo
  }
  return { ...muda(a, b, k), cores: muda(a.cores, b.cores, k.cores), fontes: muda(a.fontes, b.fontes, k.fontes), pesos: muda(a.pesos, b.pesos, k.pesos), livre: d }
}

/** Há uma forma cheia, uma imagem ou o fundo do próprio texto por trás dele? Sem isso, ele fica direto sobre o vídeo. */
const temFundo = (d: DesenhoLivre, c: CamadaTexto) =>
  !!c.fundo || d.camadas.slice(0, d.camadas.indexOf(c)).some((o) => (o.tipo === 'imagem' || (o.tipo === 'forma' && !!o.cor)) && contem(reta(o), reta(c), 8))
/**
 * O desenho com as cores e as letras que a pessoa trocou no template dele: o que era da cor antiga passa para a nova. daIA = quem as escolheu foi a IA,
 * numa variação: uma letra clara que fica direto sobre o vídeo não escurece, porque sumiria na imagem.
 */
export function vestirDesenho(d: DesenhoLivre, antes: Pick<FichaKit, 'cores' | 'fontes'>, depois: Pick<FichaKit, 'cores' | 'fontes'>, daIA = false): DesenhoLivre {
  const cs = new Map((['extra', 'destaque2', 'destaque', 'tinta', 'fundo'] as const).filter((k) => antes.cores[k] !== depois.cores[k]).map((k) => [antes.cores[k], depois.cores[k]]))
  const fs = new Map((['detalhe', 'texto', 'titulo'] as const).filter((k) => antes.fontes[k] !== depois.fontes[k]).map((k) => [antes.fontes[k], depois.fontes[k]]))
  if (!cs.size && !fs.size) return d
  const z = <T extends string | null | undefined>(c: T): T => ((c && cs.get(c)) || c) as T
  return {
    ...d,
    camadas: d.camadas.map((c): CamadaLivre => {
      const some = daIA && c.tipo === 'texto' && brilho(c.cor) > 0.4 && brilho(z(c.cor)) <= 0.4 && !temFundo(d, c)
      if (c.tipo === 'texto') return { ...c, fonte: fs.get(c.fonte) ?? c.fonte, cor: some ? c.cor : z(c.cor), realce: z(c.realce), efeito: z(c.efeito), ...(c.fundo && { fundo: { ...c.fundo, cor: z(c.fundo.cor) } }) }
      if (c.tipo === 'forma') return { ...c, cor: z(c.cor), ...(c.cor2 && { cor2: z(c.cor2) }), ...(c.contorno && { contorno: z(c.contorno) }) }
      return c
    }),
  }
}
