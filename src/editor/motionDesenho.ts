// O desenho dos motions: junta o tipo (motionTipos.ts), o kit gráfico (kits.ts) e os textos numa montagem e a pinta no instante t.
// É função só do tempo: a mesma conta faz a miniatura, a prévia por cima do vídeo e os quadros da exportação. O quadro tem o formato do
// vídeo (1920×1080 deitado, 1080×1920 em pé), e cada motion é arrumado para ele.
import { MO_SAI, MO_TPL, type Campos, type TextoMo, type TplId, type Xf } from '../core/motion'
import type { Escrito } from '../core/escrito'
import type { Dito } from '../core/motionFala'
import type { FichaKit, LetraKit } from '../core/kits'
import { caixaDoDesenho, cantoDoDesenho, cobreTudo, type DesenhoLivre } from '../core/motionLivre'
import { anotar } from './escrito'
import { carregarFonte, fonteMo, letrasProntas, pesoPerto, versaoFontes } from './fontesMo'
import { resolverKit } from './kits'
import { acaso, cl, mola, pr, semente, vai, type C } from './motionBase'
import { desenharCena, momentoDa, parada, rostoDe, type Momento, type Pintor, type Pose, type Rosto } from './motionCenas'
import { estiloDe } from './motionEstilos'
import type { Peca, Som } from './motionPecas'
import { fazCtx, type Ctx, type Quadro } from './motionEscrita'
import { fichaLivre, imagensProntas, letrasDoDesenho, pecaLivre } from './motionLivre'
import { longeDosRostos, type Caixa, type Margens } from './motionLugar'
import { LUGAR, TIPOS, type Lugar } from './motionTipos'

export type { Quadro }
export { LUGAR as TIPOS_LUGAR }
export const DEITADO: Quadro = { w: 1920, h: 1080 }
export const EM_PE: Quadro = { w: 1080, h: 1920 }
export const quadroMo = (vertical: boolean): Quadro => (vertical ? EM_PE : DEITADO)

export interface Desenhavel {
  tpl: TplId
  campos: Campos
  dur: number
  /** O kit: o id dele ou a ficha (um que ainda não foi guardado). Sem ele, o que está em uso. */
  kit?: string | FichaKit
  /** Onde a pessoa o pôs. Sem isto, ele fica no lugar dele e desvia dos rostos. */
  xf?: Xf
  /** O lugar dele, quando a pessoa mudou o do tipo. */
  lugar?: Xf
  tx?: TextoMo
  /** A hora em que cada palavra dele é dita (core/motionFala.ts): ela entra aí. Sem isto, ele entra de uma vez. */
  dito?: Dito | null
  /** Os rostos que aparecem enquanto ele está na tela, em px do quadro (rostos.ts). */
  rostos?: Caixa[]
  /** O desenho do que a pessoa fez do zero (tipo 'lv'). Sem ele, vale o do template. */
  livre?: DesenhoLivre
}
export const fichaDe = (k: Desenhavel['kit']): FichaKit => (k && typeof k === 'object' ? k : resolverKit(k))
const SEM_DESENHO: DesenhoLivre = { pe: false, camadas: [], saida: 'some', som: 'suave', dur: 5 }
export const desenhoDe = (m: Pick<Desenhavel, 'kit' | 'livre'>): DesenhoLivre => m.livre ?? fichaDe(m.kit).livre ?? SEM_DESENHO
/** A ficha com que este motion se veste: a do template ou, no feito do zero, a que nasce do próprio desenho. */
export const fichaDoMotion = (m: Pick<Desenhavel, 'tpl' | 'kit' | 'livre'>): FichaKit => (m.tpl === 'lv' ? fichaLivre(desenhoDe(m)) : fichaDe(m.kit))

// ---------- a montagem (guardada: só é refeita quando o texto, o kit, o formato ou as fontes mudam) ----------
interface Montagem {
  p: Peca
  X: Ctx
  /** Quantas vezes por segundo ele ainda muda depois de entrar (0 = fica parado). */
  vivo: number
  /** Junto com a fala: as horas em que algo entra (s). */
  pulsos?: number[]
  /** O que ele ocupa, contado do canto dele, quando não é o tamanho da peça (o feito do zero, com outros textos). */
  caixa?: Caixa
}
const SEMPRE = 1e6
let montagens = new Map<string, Montagem>()
let versao = -1
const numeros = new WeakMap<FichaKit, number>()
let proximo = 0
/** Um número para cada ficha: ela é trocada por outra quando algo nela muda. */
export function chaveKit(k: FichaKit): number {
  let n = numeros.get(k)
  if (n == null) numeros.set(k, (n = ++proximo))
  return n
}
/** Os Letterings que não param depois de entrar, e quantas vezes por segundo eles mudam. */
const LETRAS_VIVAS: Partial<Record<LetraKit, number>> = { janela: 10, degrade: 10, glitch: 15, fitavhs: 12, strass: 12, onda: 24, manga: 12, cinetico: 24, discos: 20 }
function vida(X: Ctx, tpl: TplId): number {
  if (MO_TPL[tpl].cena || tpl === 'co' || tpl === 'ci' || tpl === 'ct') return SEMPRE
  const { k } = X
  const mao = k.grafico === 'rabisco' || k.marca === 'rabisco' || k.selo === 'rabisco' || k.placa === 'rabisco' || (!!k.quadros && (k.enfase === 'circulo' || k.enfase === 'sublinha'))
  const cheia = tpl === 'en' && ['vidro', 'faixa', 'tecnica'].includes(k.placa)
  const E = X.nu ? undefined : estiloDe(k.placa)
  const doEstilo = Math.max((tpl === 'en' ? E?.vivoCheia : tpl === 'let' || tpl === 'bt' ? 0 : E?.vivo) ?? 0, tpl === 'let' ? (LETRAS_VIVAS[k.letra] ?? 0) : 0)
  if (tpl === 'en' && k.formas?.length && !X.nu) return Math.max(15, doEstilo)
  if (cheia || k.placa === 'degrade' || k.placa === 'tecnica' || k.selo === 'colchete' || tpl === 'bu') return Math.max(10, doEstilo)
  return Math.max(doEstilo, k.selo === 'ponto' && tpl !== 'let' ? 12 : mao ? 5 : 0)
}
const emOrdem = (ts: number[]) => [...new Set(ts)].sort((a, b) => a - b)
function montar(m: Desenhavel, Q: Quadro): Montagem {
  if (versao !== versaoFontes.v) {
    versao = versaoFontes.v
    montagens.clear()
  }
  const k = fichaDoMotion(m)
  const chave = m.tpl + chaveKit(k) + '|' + Q.w + 'x' + Q.h + '|' + (m.tpl === 'ct' ? m.dur : '') + JSON.stringify([m.campos, m.tx || null, m.dito || null])
  let M = montagens.get(chave)
  if (!M && m.tpl === 'lv') {
    const p = pecaLivre(desenhoDe(m), m.campos || {}, m.dito)
    if (montagens.size > 260) montagens.clear()
    montagens.set(chave, (M = { p, X: fazCtx(k, Q, 0), vivo: p.viva ? SEMPRE : 0, pulsos: m.dito ? emOrdem([0, ...Object.values(m.dito).flat(), ...p.marcas]) : undefined, caixa: p.caixa }))
  }
  if (!M) {
    // (um momento de impacto precisa do fundo dele: tirá-lo não se aplica)
    const tx = MO_TPL[m.tpl].cena && m.tx?.bg === 'none' ? { ...m.tx, bg: undefined } : m.tx
    const X = fazCtx(k, Q, semente(m.tpl + k.id), tx, m.dito, m.campos?.['@'], m.campos)
    if (montagens.size > 260) montagens.clear()
    const pulsos = m.dito ? emOrdem([0, ...Object.values(m.dito).flat()]) : undefined
    montagens.set(chave, (M = { p: TIPOS[m.tpl](X, m.campos || {}, m.dur), X, vivo: vida(X, m.tpl), pulsos }))
  }
  return M
}
/** Num motion curto a entrada corre mais, para sobrar tempo de ler. (Junto com a fala, quem manda é ela; no feito do zero, a pessoa.) */
const pressa = (M: Montagem, m: Desenhavel) => (m.tpl === 'ct' || M.pulsos ? 1 : Math.max(1, M.p.fim / Math.max(0.6, m.dur - MO_SAI - (m.tpl === 'lv' ? 0 : 0.4))))

/** Quando ele acaba de entrar (s). */
export function moEnt(m: Desenhavel, Q: Quadro): number {
  const M = montar(m, Q)
  return Math.min(M.p.fim / pressa(M, m), Math.max(0.1, m.dur - MO_SAI))
}
/** Um instante com o motion já parado (prévia pausada, miniatura). */
export const moTEstatico = (m: Desenhavel, Q: Quadro) => Math.max(0.05, Math.min(m.dur - MO_SAI - 0.05, moEnt(m, Q) + 0.05))
/** Os sons dele, na hora em que cada coisa acontece. */
export function moSons(m: Desenhavel, Q: Quadro): Som[] {
  const M = montar(m, Q)
  const v = pressa(M, m)
  return M.p.sons.map(([t, e, tom]) => [t / v, e, tom])
}

const passo = (x: number, n: number) => (n >= SEMPRE ? x : Math.floor(x * n + 1e-6) / n)
/** O instante do desenho em t e quanto da saída já passou. Depois de entrar, só anda o que é vivo: os quadros iguais saem iguais. */
function instante(M: Montagem, m: Desenhavel, t: number): { T: number; sai: number } {
  const v = pressa(M, m)
  const q = M.X.k.quadros
  const x = q ? passo(t, q) : t
  const fim = M.p.fim / v + 0.04
  const sai = pr(x, m.dur - MO_SAI, MO_SAI)
  if (M.pulsos) return { T: esperando(M, x), sai }
  // (a folga garante que a última palavra já assentou)
  const T = x < fim ? x * v : Math.max(M.p.fim + 0.04, M.vivo ? passo(x, M.vivo) * v : 0)
  return { T, sai }
}
/** O que entra numa palavra já se mexe um pouco antes dela, e acaba logo depois (s). */
const VEM = 0.5
const ASSENTA = 2
/** Junto com a fala: entre uma palavra e outra que demora, ele fica parado, e só anda o que é vivo. */
function esperando(M: Montagem, x: number): number {
  const ps = M.pulsos!
  let i = 0
  while (i + 1 < ps.length && ps[i + 1] - VEM <= x) i++
  const ate = i + 1 < ps.length ? ps[i] + ASSENTA : M.p.fim + 0.04
  return x <= ate ? x : Math.max(ate, M.vivo ? passo(x, M.vivo) : 0)
}
/** O quadro em t é igual ao anterior (a exportação repete, sem desenhar de novo). */
export function moIgual(m: Desenhavel, Q: Quadro, t: number, antes: number): boolean {
  const M = montar(m, Q)
  const [a, b] = [instante(M, m, t), instante(M, m, antes)]
  return a.T === b.T && a.sai === b.sai
}

// ---------- a saída ----------
let folha: HTMLCanvasElement | null = null
/** Pinta tudo numa folha à parte e a põe com transparência: as partes que se cobrem não aparecem umas por baixo das outras. */
function transparente(c: C, a: number, f: (g: C) => void) {
  if (a >= 0.995) return f(c)
  if (a <= 0) return
  const { width: w, height: h } = c.canvas
  folha ??= document.createElement('canvas')
  if (folha.width !== w || folha.height !== h) {
    folha.width = w
    folha.height = h
  }
  const g = folha.getContext('2d')!
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.clearRect(0, 0, w, h)
  g.setTransform(c.getTransform())
  g.save()
  f(g)
  g.restore()
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalAlpha *= a
  c.drawImage(folha, 0, 0)
  c.restore()
}
function sair(c: C, M: Montagem, m: Desenhavel, T: number, u: number, direita: boolean, Q: Quadro) {
  const { w, h } = M.p
  const des = (g: C, t = T) => M.p.des(g, 0, 0, t)
  const noMeio = (s: number, dy = 0, giro = 0) => {
    c.translate(w / 2, h / 2 + dy)
    c.rotate(giro)
    c.scale(s, s)
    c.translate(-w / 2, -h / 2)
  }
  if (MO_TPL[m.tpl].cheia) return transparente(c, 1 - vai(u), des)
  switch (M.X.k.saida) {
    case 'volta': {
      // (a entrada ao contrário; a que acompanhou a fala é longa demais para voltar: volta a de uma vez)
      const { p } = m.dito ? montar({ ...m, dito: null }, Q) : M
      return transparente(c, 1 - pr(u, 0.5, 0.5), (g) => p.des(g, 0, 0, Math.min(p.fim, 1.1) * Math.pow(1 - u, 1.3)))
    }
    case 'sobe':
      c.translate(0, -90 * u * u)
      break
    case 'desce':
      noMeio(1, 150 * u * u * u, M.X.k.placa === 'papel' ? 0.05 * u * u : 0)
      break
    case 'encolhe':
      noMeio(Math.max(0.01, 1 - mola(1 - u, 1.6) >= 1 ? 0.01 : mola(1 - u, 1.6)))
      return transparente(c, 1 - pr(u, 0.75, 0.25), des)
    case 'lado': {
      // passa uma borda inclinada, levando o motion para o lado de onde ele está perto
      const k = vai(u)
      const inc = h * 0.12
      const x = direita ? -80 + (w + 160) * k : w + 80 - (w + 160) * k
      const fora = direita ? w + 400 : -400
      c.translate((direita ? 110 : -110) * k, 0)
      c.beginPath()
      c.moveTo(fora, -200)
      c.lineTo(x + inc, -200)
      c.lineTo(x - inc, h + 200)
      c.lineTo(fora, h + 200)
      c.closePath()
      c.clip()
      return des(c)
    }
    case 'desliga': {
      // a TV desligando: vira uma linha de luz, depois um ponto
      const a = cl(u / 0.55)
      const b = cl((u - 0.55) / 0.45)
      c.translate(w / 2, h / 2)
      c.scale(Math.max(0.004, 1 - b * b), Math.max(0.006, 1 - vai(a) * 0.994))
      c.translate(-w / 2, -h / 2)
      transparente(c, 1 - cl((b - 0.6) / 0.4), des)
      if (a > 0.5) {
        c.globalAlpha *= (a - 0.5) * 2 * (1 - b * 0.4)
        c.fillStyle = '#ffffff'
        c.fillRect(0, 0, w, h)
      }
      return
    }
    case 'glitch': {
      // fatias que escapam para os lados
      const q = Math.floor(u * 9)
      const n = 7
      transparente(c, 1 - pr(u, 0.7, 0.3), (g) => {
        for (let i = 0; i < n; i++) {
          if (acaso(q * 5.3 + i * 2.7) < (u - 0.35) * 1.2) continue
          g.save()
          g.beginPath()
          g.rect(-400, (h * i) / n - (i ? 0 : 60), w + 800, h / n + (i === n - 1 ? 60 : 0.5))
          g.clip()
          g.translate((acaso(q * 3.1 + i * 7.7) - 0.5) * u * 320, 0)
          des(g)
          g.restore()
        }
      })
      return
    }
    case 'estoura': {
      const s = u < 0.4 ? 1 + 0.14 * vai(u / 0.4) : 1.14 * Math.max(0.01, 1 - ((u - 0.4) / 0.6) ** 2)
      noMeio(s)
      return transparente(c, 1 - pr(u, 0.72, 0.28), des)
    }
    case 'gira':
      noMeio(Math.max(0.01, 1 - vai(u)), 0, vai(u) * Math.PI * 1.5)
      return transparente(c, 1 - pr(u, 0.7, 0.3), des)
  }
  transparente(c, 1 - cl((u - 0.15) / 0.85), des)
}

// ---------- os momentos de impacto ----------
const saltos = (T: number, n: number | undefined) => (n ? passo(T, n) : T)
/** O instante de uma cena: onde a imagem está, o tempo do desenho e quanto da saída já passou. */
function naCena(M: Montagem, m: Desenhavel, t: number, Q: Quadro): { X: Momento; T: number; sai: number; rosto: Rosto } {
  const cena = M.p.cena!
  const { T, sai } = instante(M, m, t)
  const rosto = rostoDe(m.rostos, Q)
  const Tc = saltos(T, cena.quadros)
  return { X: momentoDa(cena, rosto, Q, Tc, t * pressa(M, m), sai), T: Tc, sai, rosto }
}
/** Onde a imagem da câmera fica em t, num momento de impacto (null = no lugar de sempre): a prévia, o MP4 e o XML a põem aí. */
export function poseCena(m: Desenhavel, t: number, Q: Quadro): Pose | null {
  if (!MO_TPL[m.tpl]?.cena || t < 0 || t > m.dur) return null
  const { X } = naCena(montar(m, Q), m, t, Q)
  return parada(X.pose) ? null : X.pose
}
/** Os momentos de impacto antes dos outros motions: o fundo deles cobre a tela, e os outros ficam por cima. */
export const cenasAntes = <T>(xs: T[], tpl: (x: T) => Desenhavel['tpl']): T[] => [...xs.filter((x) => MO_TPL[tpl(x)].cena), ...xs.filter((x) => !MO_TPL[tpl(x)].cena)]
/** Onde estão os textos dele e onde o rosto aparece, com a cena já formada: a legenda não passa por cima. */
export function caixasDaCena(m: Desenhavel, Q: Quadro): { textos: Caixa; rosto: Caixa | null } {
  const M = montar(m, Q)
  const { caixa } = M.p.cena!
  const { X, rosto } = naCena(M, m, moTEstatico(m, Q), Q)
  const { x, y, h } = X.R
  return { textos: typeof caixa === 'function' ? caixa(X.R) : caixa, rosto: rosto.achou ? { x0: x - h * 0.42, x1: x + h * 0.42, y0: y - h / 2, y1: y + h / 2 } : null }
}

/**
 * Desenha o motion no tempo local t (0..dur), no quadro Q, já com a saída e a posição (a escolhida ou a do tipo). video = pinta o quadro da
 * câmera dentro de um momento de impacto; sem ele, a cena deixa um furo no lugar da imagem, que está por baixo.
 */
export function moDesenha(c: C, m: Desenhavel, t: number, Q: Quadro, semPosicao = false, video?: Pintor) {
  if (!TIPOS[m.tpl] || t < 0 || t > m.dur) return
  const M = montar(m, Q)
  if (M.p.cena) {
    const { X, T, sai } = naCena(M, m, t, Q)
    if (sai >= 1) return
    c.save()
    try {
      desenharCena(c, M.p.cena, X, T, sai, video, transparente)
    } finally {
      c.restore()
    }
    return
  }
  const { T, sai } = instante(M, m, t)
  if (sai >= 1) return
  c.save()
  try {
    const x = semPosicao ? null : moXfEf(m, Q)
    if (x) {
      c.translate(x.x || 0, x.y || 0)
      c.scale(x.s || 1, x.s || 1)
    }
    if (sai > 0) sair(c, M, m, T, sai, !!x && x.x + (M.p.w * x.s) / 2 > Q.w / 2, Q)
    else M.p.des(c, 0, 0, T)
  } finally {
    c.restore()
  }
}

// ---------- o que ele escreve ----------
/** Tudo o que está escrito nele em t, e onde (px do quadro). (Feito do zero: o que já estava pintado numa folha guardada não seria visto.) */
export function moEscrito(m: Desenhavel, t: number, Q: Quadro): { textos: Escrito[]; fixas: Map<string, string> } {
  const guardadas = montagens
  montagens = new Map()
  try {
    const { textos } = anotar(Q.w, Q.h, (c) => moDesenha(c, m, t, Q))
    return { textos, fixas: montar(m, Q).X.fixas }
  } finally {
    montagens = guardadas
  }
}

// ---------- posição e tamanho ----------
// Sem m.xf, cada tipo tem o seu lugar (LUGAR): encostado nas margens e acima da legenda. Se ali houver um rosto, ele vai para o lugar
// livre mais perto (motionLugar.ts).
const MARGEM: Record<'deitado' | 'pe', Margens> = {
  deitado: { lado: 96, topo: 104, base: 1080 - 848, aperto: { topo: 56, base: 110 } },
  // (embaixo ficam o nome e a descrição do Reels, do TikTok e do Shorts)
  pe: { lado: 72, topo: 236, base: 1920 - 1480, aperto: { topo: 130, base: 360 } },
}
const ACIMA_DA_CABECA = 330
const margens = (Q: Quadro) => (Q.h > Q.w ? MARGEM.pe : MARGEM.deitado)
/** O que ele ocupa na escala 1, contado do canto dele. (No feito do zero, um texto maior ou menor que o do desenho passa do canto ou fica para dentro.) */
export function moBBox(m: Desenhavel, Q: Quadro): Caixa {
  const { p, caixa } = montar(m, Q)
  return caixa ?? { x0: 0, y0: 0, x1: p.w, y1: p.h }
}
function ancorado(m: Desenhavel, Q: Quadro, h: 'esq' | 'centro' | 'dir', v: 'topo' | 'meio' | 'base', s: number): Xf {
  const { x0, y0, x1, y1 } = moBBox(m, Q)
  const [w, a] = [x1 - x0, y1 - y0]
  const g = margens(Q)
  const x = h === 'esq' ? g.lado : h === 'dir' ? Q.w - g.lado - w * s : (Q.w - w * s) / 2
  const y = v === 'topo' ? g.topo : v === 'base' ? Q.h - g.base - a * s : (g.topo + Q.h - g.base - a * s) / 2
  return { x: Math.round(x - x0 * s), y: Math.round(y - y0 * s), s }
}
function lugarDele(m: Desenhavel, Q: Quadro): Xf {
  if (m.lugar) return m.lugar
  const d = m.tpl === 'lv' ? desenhoDe(m) : null
  if (d && d.pe === Q.h > Q.w) {
    // (ele fica onde foi desenhado)
    const { x0, y0 } = caixaDoDesenho(d)
    return { x: Math.round(x0), y: Math.round(y0), s: 1 }
  }
  const L: Lugar = d ? cantoDoDesenho(d) : LUGAR[m.tpl]
  const g = margens(Q)
  const b = moBBox(m, Q)
  const [w, a] = [b.x1 - b.x0, b.y1 - b.y0]
  const s = Math.floor(Math.min(1, (Q.w - g.lado * 2) / w, (Q.h - g.topo - g.base) / a) * 1000) / 1000
  const pe = Q.h > Q.w
  let h = L.h
  if (MO_TPL[m.tpl].pos && m.campos?.pos) h = m.campos.pos === 'dir' ? 'dir' : 'esq'
  if (!pe) return ancorado(m, Q, h, L.v, s)
  // Em pé, o que é largo fica no meio (menos o nome e cargo, que tem o lado escolhido pela pessoa); em cima só há a faixa acima
  // da cabeça: o que é mais alto do que ela desce.
  if (m.tpl !== 'nc' && w * s > Q.w * 0.62) h = 'centro'
  const v = L.p ?? L.v
  return ancorado(m, Q, h, v === 'topo' && a * s > ACIMA_DA_CABECA ? 'base' : v, s)
}
export function moXfAuto(m: Desenhavel, Q: Quadro): Xf | null {
  if (MO_TPL[m.tpl].cheia) return null
  const de = lugarDele(m, Q)
  if (!m.rostos?.length || (m.tpl === 'lv' && cobreTudo(desenhoDe(m)))) return de
  const { x0, y0, x1, y1 } = moBBox(m, Q)
  const dele = { x: de.x + x0 * de.s, y: de.y + y0 * de.s, s: de.s }
  const z = longeDosRostos(x1 - x0, y1 - y0, dele, m.rostos, Q, margens(Q))
  return z === dele ? de : { x: Math.round(z.x - x0 * z.s), y: Math.round(z.y - y0 * z.s), s: z.s }
}
/** Ele saiu do lugar dele por causa de um rosto. */
export function moDesviou(m: Desenhavel, Q: Quadro): boolean {
  if (m.xf || !m.rostos?.length || MO_TPL[m.tpl].cheia) return false
  const [a, b] = [moXfAuto(m, Q)!, lugarDele(m, Q)]
  return a.x !== b.x || a.y !== b.y || a.s !== b.s
}
/** O lugar escolhido na grade do editor, no tamanho s (sem s, o de agora). A tela cheia não muda. */
export function moXfEm(m: Desenhavel, Q: Quadro, h: 'esq' | 'centro' | 'dir', v: 'topo' | 'meio' | 'base', s?: number): Xf | null {
  return MO_TPL[m.tpl].cheia ? null : ancorado(m, Q, h, v, s ?? moXfEf(m, Q)?.s ?? 1)
}
export const moXfEf = (m: Desenhavel, Q: Quadro): Xf | null => m.xf || moXfAuto(m, Q)
/** A caixa dele no quadro. */
export function moBoxTela(m: Desenhavel, Q: Quadro) {
  const b = moBBox(m, Q)
  const { x, y, s } = moXfEf(m, Q) || { x: 0, y: 0, s: 1 }
  return { x0: x + b.x0 * s, y0: y + b.y0 * s, x1: x + b.x1 * s, y1: y + b.y1 * s, b, s }
}

// ---------- miniaturas ----------
/** O motion grande, no meio de uma miniatura w × h (a tela cheia a cobre inteira). Um momento de impacto aparece com o quadro todo do vídeo e
 *  precisa da imagem de quem fala (video). */
export function moMini(c: C, m: Desenhavel, t: number, w: number, h: number, vertical: boolean, folga = 0.12, video?: Pintor) {
  if (MO_TPL[m.tpl].cena) {
    const Q = quadroMo(vertical)
    const s = Math.min(w / Q.w, h / Q.h)
    const [x, y] = [(w - Q.w * s) / 2, (h - Q.h * s) / 2]
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.roundRect(0, 0, Q.w * s, Q.h * s, x > 2 || y > 2 ? Math.min(w, h) * 0.05 : 0)
    c.clip()
    c.scale(s, s)
    moDesenha(c, m, t, Q, true, video)
    c.restore()
    return
  }
  if (MO_TPL[m.tpl].cheia) {
    const Q: Quadro = vertical ? { w: 1080, h: Math.round((1080 * h) / w) } : { w: 1920, h: Math.round((1920 * h) / w) }
    c.save()
    c.scale(w / Q.w, w / Q.w)
    moDesenha(c, m, t, Q, true)
    c.restore()
    return
  }
  const Q = quadroMo(vertical)
  const b = moBBox(m, Q)
  const f = Math.min(w, h) * folga
  const s = Math.min((w - f * 2) / (b.x1 - b.x0), (h - f * 2) / (b.y1 - b.y0), w / 560)
  c.save()
  c.translate((w - (b.x0 + b.x1) * s) / 2, (h - (b.y0 + b.y1) * s) / 2)
  c.scale(s, s)
  moDesenha(c, m, t, Q, true)
  c.restore()
}

// ---------- fontes ----------
/** Os Letterings que misturam outras fontes. */
const FONTES_LETRA: Partial<Record<LetraKit, [string, number][]>> = {
  recorte: [['anton', 400], ['abril', 400], ['archivoblack', 400], ['alfaslab', 400], ['zillaslab', 700], ['bebas', 400]],
  ascii: [['jetbrains', 700]],
}
/** Os arquivos de todas as fontes que um kit usa. */
export async function carregarKit(k: FichaKit): Promise<void> {
  const ps: Promise<void>[] = []
  for (const p of ['titulo', 'texto', 'detalhe'] as const) {
    const f = fonteMo(k.fontes[p])
    ps.push(carregarFonte(f, k.pesos[p]))
    // (os textos destacados usam pesos maiores: motionTipos.ts)
    if (p === 'texto') for (const w of new Set([500, 600, 700].map((w) => pesoPerto(f, w)))) ps.push(carregarFonte(f, w))
    if (k.enfase === 'italico' && f.ital) ps.push(carregarFonte(f, k.pesos[p], true))
  }
  for (const [id, w] of FONTES_LETRA[k.letra] ?? []) ps.push(carregarFonte(fonteMo(id), w))
  // (o motion que a pessoa desenhou nele tem as letras e as imagens dele)
  if (k.livre) {
    for (const [id, w] of letrasDoDesenho(k.livre)) ps.push(carregarFonte(fonteMo(id), pesoPerto(fonteMo(id), w)))
    ps.push(imagensProntas(k.livre))
  }
  await Promise.all(ps)
}
/** Antes de exportar: as fontes de todos os motions já carregadas (senão os primeiros quadros saem na fonte reserva). Nos traduzidos, também as da escrita do idioma. */
export async function prepararFontesMo(ms: Desenhavel[]): Promise<void> {
  const kits = new Set(ms.map(fichaDoMotion))
  await Promise.all([
    ...[...kits].map(carregarKit),
    ...ms.flatMap((m) => {
      if (!m.tx?.fonte) return []
      const f = fonteMo(m.tx.fonte)
      return f.pesos.map((p) => carregarFonte(f, p))
    }),
  ])
  const traduzidos = ms.filter((m) => m.campos?.['@'])
  if (!traduzidos.length) return
  // (medir o motion é o que pede as letras dele)
  for (const m of traduzidos) moBBox(m, quadroMo(false))
  await letrasProntas()
}
