// Legendas animadas: o jeito da legenda (estilo, posição, tamanho, fonte, cores) e o desenho dela por cima da prévia.
// Os blocos têm as palavras com o tempo de cada uma (tempo T do original): os estilos animados marcam a palavra falada.
// Todo vídeo começa com ela simples e desligada: a pessoa liga e escolhe o estilo. O jeito é do projeto e volta com ele (projetos.ts).
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { LEG_LIN } from '../core/validacao'
import type { Fala, Intervalo, ItemRoteiro } from '../core/tipos'
import { montados, pedacoNoEd, poucoAntes, src2ed } from '../core/trechos'
import { carregarFonte, fonteMo, ligarFonte, pesoPerto } from './fontesMo'
import './legendas.css'

export type EstiloLeg = 'classica' | 'karaoke' | 'destaque' | 'pop' | 'palavra' | 'letra' | 'maquina' | 'minimal' | 'neon'

/** Os estilos, na ordem da grade. */
export const ESTILOS_LEG: { id: EstiloLeg; n: string; d: string }[] = [
  { id: 'palavra', n: 'Palavra a palavra', d: 'Uma palavra grande por vez, no ritmo da fala' },
  { id: 'letra', n: 'Letra a letra', d: 'Até 2 linhas curtas (4 palavras, 25 letras); cada palavra entra letra por letra no tempo da fala' },
  { id: 'karaoke', n: 'Karaokê', d: 'A palavra falada acende na cor de destaque' },
  { id: 'destaque', n: 'Caixa na palavra', d: 'Uma caixa colorida corre de palavra em palavra' },
  { id: 'pop', n: 'Pop', d: 'As palavras entram uma a uma, com um pulo' },

  { id: 'maquina', n: 'Máquina de escrever', d: 'O texto vai sendo escrito enquanto a pessoa fala' },
  { id: 'minimal', n: 'Minimalista', d: 'Sem fundo, com sombra suave' },
  { id: 'neon', n: 'Neon', d: 'Brilho na cor de destaque' },
  { id: 'classica', n: 'Clássica', d: 'Texto branco em faixa escura, como no YouTube' },
]
/** Os estilos sem movimento: na exportação, eles saem em arquivo de texto (a pessoa pode trocar). */
export const semAnimacao = (e: EstiloLeg) => e === 'classica' || e === 'minimal'
/** O desenho do botão que liga e desliga as legendas, embaixo do vídeo. */
export const IC_LEGENDA = 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM6.5 15.5H12M14.5 15.5h3M6.5 12h2.5M11.5 12h6'

export interface CfgLeg {
  on: boolean
  estilo: EstiloLeg
  /** Onde fica o centro da legenda, em % da largura e da altura do vídeo. */
  x: number
  y: number
  /** Tamanho em % do padrão. */
  tam: number
  caixa: boolean
  fonte: string
  cor: string
  ac: string
  /** Linhas por bloco (1 deixa a legenda mais curta e rápida). */
  linhas: 1 | 2
  /** Largura do espaço da legenda, em % da largura do vídeo; null = o padrão do estilo (42 letras por linha). */
  larg: number | null
  /** A variação da fonte (peso de 100 a 900); null = a do estilo. */
  peso: number | null
}
/** O peso de cada estilo (o mesmo do legendas.css), quando a variação segue o estilo. */
export const PESO_ESTILO: Record<EstiloLeg, number> = { palavra: 900, letra: 800, karaoke: 800, destaque: 800, pop: 900, maquina: 500, minimal: 500, neon: 700, classica: 500 }

// ---------- o espaço da legenda: quantas letras cabem por linha ----------

/** A letra da legenda, em fração da altura da prévia (no vídeo em pé, limitada pela largura). */
export const LEG_FONTE = 0.046
/** Largura média de uma letra, em fração do tamanho da fonte. */
const LETRA_EM = 0.55
/** Quanto da largura do vídeo uma linha pode ocupar. */
const LARG_LINHA = 0.94
export const LARG_MIN = 20
export const LARG_MAX = 100
/** Quanto a letra cresce em cada estilo. */
export const multEstilo = (e: EstiloLeg) => (e === 'palavra' ? 1.8 : e === 'letra' ? 1.4 : 1)
/** O tamanho da letra em fração da largura do vídeo (o mesmo cálculo da prévia, que usa px). */
function fonteRel(cfg: Pick<CfgLeg, 'estilo' | 'tam'>, vertical: boolean) {
  return fontePx(cfg, 1, vertical ? 16 / 9 : 9 / 16)
}
/**
 * O tamanho da letra num quadro de w × h (px): segue a altura dele e, no vídeo em pé, também a largura, para a linha (42 letras) caber
 * inteira. Num quadro pequeno ela encolhe junto, como sai no vídeo.
 */
export const fontePx = (cfg: Pick<CfgLeg, 'estilo' | 'tam'>, w: number, h: number) => Math.min(h * LEG_FONTE, (w * LARG_LINHA) / (LEG_LIN * LETRA_EM)) * (cfg.tam / 100) * multEstilo(cfg.estilo)
/** As letras por linha no padrão de cada estilo (com o tamanho em 100%). */
const letrasPadrao = (cfg: Pick<CfgLeg, 'estilo' | 'linhas'>) => (cfg.estilo === 'letra' ? 25 : cfg.linhas === 1 ? 32 : LEG_LIN)
/** A largura do espaço da legenda (% do vídeo): a escolhida, ou a do padrão do estilo. */
export function largLegenda(cfg: Pick<CfgLeg, 'estilo' | 'linhas' | 'larg'>, vertical: boolean): number {
  if (cfg.larg != null) return cfg.larg
  return Math.min(LARG_MAX, Math.round(letrasPadrao(cfg) * LETRA_EM * fonteRel({ estilo: cfg.estilo, tam: 100 }, vertical) * 100))
}
/** Quantas letras cabem numa linha: a largura do espaço dividida pela largura da letra (que cresce com o tamanho). em = larguraLetra(). */
export function letrasPorLinha(cfg: Pick<CfgLeg, 'estilo' | 'linhas' | 'larg' | 'tam'>, vertical: boolean, em = LETRA_EM): number {
  const larg = cfg.larg ?? letrasPadrao(cfg) * LETRA_EM * fonteRel({ estilo: cfg.estilo, tam: 100 }, vertical) * 100
  return Math.max(8, Math.floor(larg / 100 / (em * fonteRel(cfg, vertical)) + 1e-6))
}
/**
 * Os limites para montar a legenda: as letras por linha dos blocos e as da Letra a letra (que regrupa cada bloco em
 * linhas curtas; o bloco dela é proporcional). Palavra a palavra mostra uma palavra por vez: não usa a largura.
 */
export function limitesLegenda(cfg: CfgLeg, vertical: boolean, em?: number): { bloco: number; letra: number } {
  if (cfg.estilo === 'palavra') return { bloco: cfg.linhas === 1 ? 32 : LEG_LIN, letra: 25 }
  const n = letrasPorLinha(cfg, vertical, em)
  return cfg.estilo === 'letra' ? { bloco: Math.round((n * LEG_LIN) / 25), letra: n } : { bloco: n, letra: 25 }
}

// ---------- a letra de verdade: numa fonte larga (ou em maiúsculas) cabem menos letras na mesma linha ----------

type CfgLetra = Pick<CfgLeg, 'estilo' | 'fonte' | 'peso' | 'caixa'>
/** A fonte da legenda na tela: a variação escolhida ou a do estilo, sempre uma que a fonte tem (sem negrito falso). */
export function letraDe(cfg: CfgLetra) {
  const f = fonteMo(cfg.fonte)
  const peso = pesoPerto(f, cfg.peso ?? PESO_ESTILO[cfg.estilo])
  return { f, peso, familia: '"' + f.fam + '","Roboto","Segoe UI",Arial,sans-serif', chave: f.id + peso + (cfg.caixa ? 'A' : '') }
}
/** Uma frase comum: a largura média das letras dela vale para a fala toda. */
const AMOSTRA = 'Quando você fala com clareza, as pessoas entendem e voltam para ouvir mais'
const medidas = new Map<string, number>()
/**
 * A largura média da letra desta legenda, em fração do tamanho da fonte (antes de a fonte chegar, a comum). Nunca menos que a comum: numa
 * fonte estreita, a linha continua com até 42 letras, que é o que dá para ler de uma vez.
 */
export const larguraLetra = (cfg: CfgLetra) => medidas.get(letraDe(cfg).chave) ?? LETRA_EM
/** Carrega a fonte da legenda e mede a letra dela (uma vez só). */
export async function medirLetra(cfg: CfgLetra): Promise<void> {
  const { f, peso, familia, chave } = letraDe(cfg)
  if (medidas.has(chave) || typeof document === 'undefined') return
  await carregarFonte(f, peso)
  const c = document.createElement('canvas').getContext('2d')
  if (!c) return
  c.font = peso + ' 100px ' + familia
  medidas.set(chave, Math.max(LETRA_EM, c.measureText(cfg.caixa ? AMOSTRA.toUpperCase() : AMOSTRA).width / 100 / AMOSTRA.length))
}
/** Na tela: a largura da letra, refeita quando a fonte chega. */
export function useLarguraLetra(cfg: CfgLetra): { em: number; chegou: boolean } {
  const { chave } = letraDe(cfg)
  const [, refazer] = useState('')
  useEffect(() => {
    let vale = true
    void medirLetra(cfg).then(() => vale && refazer(chave))
    return () => {
      vale = false
    }
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [chave])
  return { em: larguraLetra(cfg), chegou: medidas.has(chave) }
}
/**
 * Quanto a letra precisa encolher para a linha mais larga caber no quadro (1 = já cabe): a média não prevê uma palavra comprida nem uma
 * linha só de letras largas. w = a largura do quadro (px).
 */
export function encaixe(el: HTMLElement, cfg: Pick<CfgLeg, 'larg'>, w: number): number {
  let tem = 0
  for (const ln of el.querySelectorAll<HTMLElement>('.ln')) tem = Math.max(tem, ln.offsetWidth)
  return encolher(tem, cfg, w)
}
/** O mesmo, com a largura da linha já medida (tem, em px). */
export function encolher(tem: number, cfg: Pick<CfgLeg, 'larg'>, w: number): number {
  const cabe = w * Math.min(0.99, Math.max(LARG_LINHA, (cfg.larg ?? 0) / 100))
  return tem > cabe ? cabe / tem : 1
}

// ---------- a legenda e os motions: um não cobre o outro ----------

/** Um retângulo do quadro, em % da largura e da altura dele. */
export interface CaixaPct {
  x0: number
  y0: number
  x1: number
  y1: number
}
/** Letras de uma palavra comprida: na Palavra a palavra, é a largura que conta. */
const LETRAS_PALAVRA = 14
/** Quanto do quadro a legenda ocupa (% da largura e da altura). */
export function tamanhoLegenda(cfg: CfgLeg, vertical: boolean): { w: number; h: number } {
  const f = fonteRel(cfg, vertical)
  const linhas = cfg.estilo === 'palavra' ? 1 : cfg.estilo === 'letra' ? 2 : cfg.linhas
  return {
    w: Math.min(100, cfg.estilo === 'palavra' ? LETRAS_PALAVRA * LETRA_EM * f * 100 : largLegenda(cfg, vertical)),
    h: f * 1.3 * linhas * 100 * (vertical ? 9 / 16 : 16 / 9),
  }
}
/** Um motion na tela, com os rostos que aparecem junto com ele (se já foram achados). */
export type MotionPct = CaixaPct & { rostos?: CaixaPct[] }
/** O espaço entre a legenda e o motion, até onde ela vai e onde costuma estar o rosto (% da altura). */
const FOLGA_LEG = 1.6
const AREA_LEG = { pe: { de: 9, ate: 87, rosto: [16, 43] }, deitado: { de: 5, ate: 96, rosto: [12, 48] } }
/**
 * A altura da legenda (% do quadro) com estes motions na tela: a escolhida ou, se ela ficaria em cima de um deles, logo acima ou logo
 * abaixo, o que for mais perto sem cobrir o rosto de quem fala (o achado no vídeo; antes disso, onde ele costuma estar). Sem lugar livre,
 * ela não sai do lugar.
 */
export function alturaLivre(cfg: CfgLeg, vertical: boolean, motions: MotionPct[]): number {
  if (!motions.length) return cfg.y
  const { w, h } = tamanhoLegenda(cfg, vertical)
  const meia = h / 2 + FOLGA_LEG
  const noCaminho = (m: CaixaPct) => m.x1 > cfg.x - w / 2 && m.x0 < cfg.x + w / 2
  const lado = motions.filter(noCaminho)
  const bate = (y: number) => lado.some((m) => y + meia > m.y0 && y - meia < m.y1)
  if (!bate(cfg.y)) return cfg.y
  const { de, ate, rosto } = vertical ? AREA_LEG.pe : AREA_LEG.deitado
  const rostos = motions.flatMap((m) => m.rostos ?? [])
  const cobre = (y: number) => (rostos.length ? rostos.some((r) => noCaminho(r) && y + h / 2 > r.y0 && y - h / 2 < r.y1) : y > rosto[0] && y < rosto[1])
  const longe = (y: number) => Math.abs(y - cfg.y) + (cobre(y) ? 100 : 0)
  // (a beirada conta como livre: por isso o tantinho a mais)
  const vagas = [...lado, ...rostos.filter(noCaminho)].flatMap((m) => [m.y0 - meia - 0.01, m.y1 + meia + 0.01]).filter((y) => y - h / 2 >= de && y + h / 2 <= ate && !bate(y))
  return vagas.length ? Math.round(vagas.reduce((a, b) => (longe(b) < longe(a) ? b : a)) * 10) / 10 : cfg.y
}

/** Mostra na prévia o espaço da legenda (enquanto a largura é ajustada). */
export const useEspacoLeg = create<boolean>(() => false)
let tEspaco = 0
export function mostrarEspacoLeg(ligado: boolean, depois = 0) {
  clearTimeout(tEspaco)
  if (ligado || !depois) useEspacoLeg.setState(ligado, true)
  else tEspaco = window.setTimeout(() => useEspacoLeg.setState(false, true), depois)
}

export const LEG_PADRAO: Omit<CfgLeg, 'on'> = { estilo: 'classica', x: 50, y: 86, tam: 100, caixa: false, fonte: 'roboto', cor: '#ffffff', ac: '#ffd84d', linhas: 2, larg: null, peso: null }
const COMECO: CfgLeg = { ...LEG_PADRAO, on: false }
export const useLegendas = create<CfgLeg>(() => COMECO)
export const mudarLegendas = (p: Partial<CfgLeg>) => useLegendas.setState(p)
/** Outro vídeo: ela volta ao começo. */
export const zerarLegendas = () => useLegendas.setState(COMECO, true)

// ---------- blocos com as palavras ----------

export interface PalLeg {
  t: string
  s: number
  e: number
  /** Palavra-chave: fica na cor de destaque. */
  f?: boolean
}
/** Um bloco: as linhas (cada uma com as palavras), mostrado de s a e (tempo T). */
export interface BlocoLeg {
  s: number
  e: number
  l: PalLeg[][]
}

type PalCorte = { t: string; s?: number; e?: number }
// (um emoji depois da pontuação não conta)
const FIM_FRASE = /[.?!…]["”')\]]*(\s\p{Extended_Pictographic}\uFE0F?)?$/u
const VIRGULA = /[,;:—–]["”')\]]*(\s\p{Extended_Pictographic}\uFE0F?)?$/u
/** Pausa na fala (s) a partir da qual o corte é forte. */
const PAUSA_LONGA = 0.6
const PAUSA_CURTA = 0.3

/**
 * A força de um corte depois da palavra j: 0 (nenhum motivo), 1 (vírgula ou pausa curta), 2 (fim de frase ou pausa
 * longa); a pausa soma um pouco, para desempatar. Depois da última palavra, 3.
 */
export function forcaCorte(ws: PalCorte[], j: number): number {
  const w = ws[j]
  const nx = ws[j + 1]
  if (!nx) return 3
  const pausa = w.e != null && nx.s != null ? nx.s - w.e : 0
  let f = FIM_FRASE.test(w.t) ? 2 : VIRGULA.test(w.t) ? 1 : 0
  if (pausa >= PAUSA_LONGA) f = Math.max(f, 2) + 0.5
  else if (pausa >= PAUSA_CURTA) f = Math.max(f, 1) + 0.25
  return f
}
/** Palavras que abrem um trecho novo da frase: bom quebrar antes delas. */
const LIGA = /^(e|mas|que|se|porque|pois|quando|onde|como|para|pra|ou|então|porém|enquanto|embora|mesmo|até)$/
/** Palavras que puxam a seguinte: ruim terminar a linha nelas. */
const PRESA = /^(o|a|os|as|um|uma|uns|umas|de|do|da|dos|das|em|no|na|nos|nas|num|numa|ao|à|aos|às|por|pelo|pela|pelos|pelas|com|sem|e|ou|que|se|meu|minha|seu|sua|nosso|nossa|esse|essa|este|esta|isso|muito|mais|tão|bem|todo|toda|todos|todas|cada|qualquer)$/
const limpa = (t: string) => t.toLowerCase().replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')
/** Sem pontuação nem pausa: +1 se a palavra seguinte abre um trecho, −1 se a linha terminaria numa palavra presa. */
export function jeitoCorte(ws: PalCorte[], j: number): number {
  const nx = ws[j + 1]
  if (!nx) return 0
  return (LIGA.test(limpa(nx.t)) ? 1 : 0) - (PRESA.test(limpa(ws[j].t)) ? 1 : 0)
}
const tamanho = (xs: { t: string }[]) => xs.reduce((a, x, i) => a + x.t.length + (i ? 1 : 0), 0)

/** Quanto uma linha pode passar do limite para a frase não ir para dois blocos (na tela, a letra encolhe esse tanto); e quando a palavra
 *  que entra termina a ideia (com ponto, vírgula ou pausa), que não pode ficar para o bloco seguinte. */
const FOLGA_LINHA = 1.07
const FOLGA_FIM = 1.15
/** Existe uma divisão em que as duas linhas têm até max letras? */
const cabeEmDuas = (ws: { t: string }[], max: number) => tamanho(ws) <= max || ws.some((_, i) => i > 0 && tamanho(ws.slice(0, i)) <= max && tamanho(ws.slice(i)) <= max)
/**
 * Quebra as palavras em 1 linha, ou em 2: entre as divisões em que as duas linhas cabem, a mais equilibrada, mas
 * preferindo quebrar depois de pontuação ou de uma pausa na fala, e sem deixar uma palavrinha sozinha embaixo.
 */
export function emLinhas(ws: PalLeg[], max: number): PalLeg[][] {
  // (uma palavra só, mais comprida que a linha, não tem onde quebrar: na tela, a letra encolhe)
  if (ws.length < 2 || tamanho(ws) <= max) return [ws]
  let best: { c: number; i: number; cabe: number } | null = null
  for (let i = 1; i < ws.length; i++) {
    const a = tamanho(ws.slice(0, i))
    const b = tamanho(ws.slice(i))
    const maior = Math.max(a, b)
    // 3 = cabe; 2 e 1 = só com as folgas; 0 = nem assim
    const cabe = maior <= max ? 3 : maior <= max * FOLGA_LINHA ? 2 : maior <= max * FOLGA_FIM ? 1 : 0
    const c = maior - 7 * forcaCorte(ws, i - 1) - 4 * jeitoCorte(ws, i - 1) + (b <= 3 || a <= 3 ? 6 : 0)
    if (!best || cabe > best.cabe || (cabe === best.cabe && c < best.c)) best = { c, i, cabe }
  }
  return [ws.slice(0, best!.i), ws.slice(best!.i)]
}

/** Uma palavra da fala, com a quebra que a IA escolheu para depois dela (0 = nenhuma; sem o campo, ela não olhou esta). */
type PalFala = PalLeg & { q?: 0 | 1 | 2 }
/** Pausa em que a legenda fecha mesmo sem quebra marcada (um trecho cortado depois que a IA olhou, por exemplo). */
const PAUSA_FECHA = 1.4

/** As palavras que ficaram, como aparecem na legenda. A quebra de uma palavra cortada passa para a de antes. */
function palavrasDe(it: Fala): PalFala[] {
  const out: PalFala[] = []
  for (const w of it.words!) {
    const ant = out[out.length - 1]
    if (w.cut) {
      if (ant?.q != null && w.q) ant.q = Math.max(ant.q, w.q) as 0 | 1 | 2
      continue
    }
    out.push({ t: w.em ? w.t + ' ' + w.em : w.t, s: w.s, e: w.e, ...(w.f && { f: true }), ...(w.q != null && { q: w.q }) })
  }
  return out
}
const semQuebra = ({ q: _q, ...w }: PalFala): PalLeg => w

/** Os blocos pelas quebras da IA. O que não cabe mais no espaço da legenda (ela ficou maior, ou mais estreita) é dividido de novo. */
function blocosMarcados(ws: PalFala[], linhas: 1 | 2, lin: number): PalLeg[][][] {
  const out: PalLeg[][][] = []
  let bloco: PalLeg[][] = [[]]
  const fecha = () => {
    const ls = bloco.filter((l) => l.length)
    bloco = [[]]
    if (!ls.length) return
    const cabe = ls.every((l) => tamanho(l) <= lin * FOLGA_FIM)
    if (cabe && ls.length <= linhas) out.push(ls)
    else if (cabe && linhas === 1) out.push(...ls.map((l) => [l]))
    else out.push(...blocosDasPalavras(ls.flat(), linhas, lin))
  }
  ws.forEach((w, j) => {
    bloco[bloco.length - 1].push(semQuebra(w))
    const nx = ws[j + 1]
    if (!nx || w.q === 2 || nx.s - w.e >= PAUSA_FECHA) fecha()
    else if (w.q === 1) bloco.push([])
  })
  return out
}

/**
 * Os blocos da legenda com as palavras mantidas de cada fala. Onde a IA escolheu as quebras (legendasIA.ts), valem as dela; no resto, fecha:
 * - no fim de cada fala, e numa pausa longa na fala (a legenda acompanha o respiro);
 * - no fim da frase (com mais de 24 caracteres; 14 com 1 linha);
 * - na vírgula ou pausa curta, quando o bloco já está bem cheio;
 * - ao passar do tamanho: volta até o melhor ponto (pontuação ou pausa) e o resto começa o bloco seguinte.
 * Cada bloco fica até 0,7 s depois da última palavra. `lin`: as letras por linha (o padrão é 42; com 1 linha, 32).
 */
export function blocosLegenda(items: ItemRoteiro[], linhas: 1 | 2, lin: number = linhas === 1 ? 32 : LEG_LIN): BlocoLeg[] {
  const out: BlocoLeg[] = []
  for (const it of items) {
    if (it.type !== 'row' || it.cut || it.start == null || !it.words) continue
    const ws = palavrasDe(it)
    if (!ws.length) continue
    for (const l of ws.every((w) => w.q != null) ? blocosMarcados(ws, linhas, lin) : blocosDasPalavras(ws.map(semQuebra), linhas, lin)) {
      const ps = l.flat()
      out.push({ s: ps[0].s, e: ps[ps.length - 1].e, l })
    }
  }
  return esticar(out)
}
/** Na ordem do tempo, cada bloco fica até 0,7 s depois da última palavra (sem entrar no seguinte). */
export function esticar(blocos: BlocoLeg[]): BlocoLeg[] {
  blocos.sort((a, b) => a.s - b.s)
  for (let i = 0; i < blocos.length; i++) blocos[i].e = Math.min(blocos[i + 1]?.s ?? Infinity, blocos[i].e + 0.7)
  return blocos
}

/** As palavras de uma fala divididas em blocos, cada um com as linhas dele. */
function blocosDasPalavras(ws: PalLeg[], linhas: 1 | 2, lin: number): PalLeg[][][] {
  const out: PalLeg[][][] = []
  let cur: PalLeg[] = []
  const fecha = () => {
    if (!cur.length) return
    out.push(linhas === 1 ? [cur] : emLinhas(cur, lin))
    cur = []
  }
  const lim = lin * linhas
  const passa = (w: PalLeg, j: number) => {
    const total = tamanho(cur) + 1 + w.t.length
    if (linhas === 1) return total > lim
    const fim = forcaCorte(ws, j) >= 1
    return total > lim * (fim ? FOLGA_LINHA : 1) || !cabeEmDuas([...cur, w], lin * (fim ? FOLGA_FIM : FOLGA_LINHA))
  }
  ws.forEach((w, j) => {
    if (cur.length && passa(w, j)) {
      // passou: o melhor corte depois de 45% do bloco: pontuação ou pausa; sem elas, antes de "que", "mas"...;
      // sem nada disso, a última palavra que não é presa ("de", "a", "se"...); senão fecha tudo
      let b = -1
      let fb = -Infinity
      // o fim da frase que vem é curto ("na indústria."): volta mais, para ele não ficar sozinho no bloco seguinte
      let m = j
      while (forcaCorte(ws, m) < 2) m++
      const cauda = tamanho(ws.slice(j, m + 1))
      if (cauda <= Math.min(20, lin * 0.5))
        for (let k = 0; k < cur.length - 1; k++) {
          if (tamanho(cur.slice(0, k + 1)) < 8 || tamanho(cur.slice(k + 1)) + 1 + cauda > lim) continue
          const p = 10 * Math.min(2, forcaCorte(cur, k)) + jeitoCorte(cur, k)
          if (p >= fb) {
            b = k
            fb = p
          }
        }
      const doResto = b >= 0
      if (!doResto) fb = -Infinity
      for (let k = 0; !doResto && k < cur.length - 1; k++) {
        if (tamanho(cur.slice(0, k + 1)) < lim * 0.45) continue
        const f = forcaCorte(cur, k)
        const p = f >= 1 ? 10 * f : jeitoCorte(cur, k)
        if (p >= 0 && p >= fb) {
          b = k
          fb = p
        }
      }
      if (!doResto && b >= 0 && fb === 0 && !PRESA.test(limpa(cur[cur.length - 1].t))) b = -1
      if (b >= 0) {
        const resto = cur.slice(b + 1)
        cur = cur.slice(0, b + 1)
        fecha()
        cur = resto
      } else fecha()
    }
    cur.push(w)
    const f = forcaCorte(ws, j)
    const tl = tamanho(cur)
    if (f >= 2.5 || (f >= 2 && tl > lim * (linhas === 1 ? 0.44 : 0.29)) || (f >= 1 && tl > lim * 0.6)) fecha()
  })
  fecha()
  return out
}

// ---------- desenho (prévia e as miniaturas dos estilos) ----------

/** As classes e as variáveis do texto da legenda (a prévia e as miniaturas usam as mesmas). Na prévia, o lugar dela. */
export function aplicarJeito(el: HTMLElement, cfg: CfgLeg, base: string, noLugar = false) {
  el.className = base + ' legtx est-' + cfg.estilo + (cfg.caixa ? ' caixa' : '')
  if (noLugar) posicionarLegenda(el, cfg.x, cfg.y)
  el.style.setProperty('--leg-cor', cfg.cor)
  el.style.setProperty('--leg-ac', cfg.ac)
  const { f, peso, familia } = letraDe(cfg)
  void ligarFonte(f)
  el.style.fontFamily = familia
  el.style.fontWeight = String(peso)
}

/** Põe o centro da legenda no ponto (em % do vídeo). */
export function posicionarLegenda(el: HTMLElement, x: number, y: number) {
  el.style.left = x + '%'
  el.style.top = y + '%'
}
/** Limita o ponto para a legenda não sair do vídeo; perto do centro, gruda nele (dica = a linha a mostrar). */
export function pontoLegenda(x: number, y: number, solto = false) {
  x = Math.min(95, Math.max(5, x))
  y = Math.min(96, Math.max(4, y))
  const gx = !solto && Math.abs(x - 50) < 2.5
  const gy = !solto && Math.abs(y - 50) < 2.5
  return { x: gx ? 50 : Math.round(x * 10) / 10, y: gy ? 50 : Math.round(y * 10) / 10, gx, gy }
}

/** Letra a letra: no padrão, cada linha tem até 4 palavras e 25 caracteres; cada grupo, até 2 linhas. */
const LETRA_PALAVRAS = 4
const LETRA_CARACTERES = 25
/**
 * Os grupos da Letra a letra: cada grupo é uma lista de linhas, cada linha os índices das palavras. A linha quebra ao
 * passar do limite (sem terminar numa palavra presa, como "de" ou "a"), e também depois de vírgula ou pausa curta (com a
 * linha já com 10 caracteres); o grupo fecha no fim da frase ou numa pausa longa.
 */
export function gruposLetra(ws: PalCorte[], letras = LETRA_CARACTERES): number[][][] {
  // com o espaço mais largo, cabem mais palavras por linha (e menos, com ele mais estreito)
  const maxPal = Math.max(2, Math.round((LETRA_PALAVRAS * letras) / LETRA_CARACTERES))
  const gs: number[][][] = []
  let g: number[][] = []
  let ln: number[] = []
  let tam = 0
  const fechaLinha = () => {
    if (!ln.length) return
    g.push(ln)
    if (g.length === 2) fechaGrupo()
    ln = []
    tam = 0
  }
  const fechaGrupo = () => {
    if (ln.length && !g.includes(ln)) g.push(ln)
    if (g.length) gs.push(g)
    g = []
    ln = []
    tam = 0
  }
  const cabe = (t: string) => ln.length < maxPal && tam + (ln.length ? 1 : 0) + t.length <= letras
  ws.forEach((w, j) => {
    if (ln.length && !cabe(w.t)) {
      // a linha não termina numa palavra presa ("de", "a", "se"...): ela desce junto
      const desce: number[] = []
      while (ln.length > 1 && PRESA.test(limpa(ws[ln[ln.length - 1]].t))) desce.unshift(ln.pop()!)
      fechaLinha()
      if (desce.length) {
        ln = desce
        tam = tamanho(desce.map((k) => ws[k]))
        if (!cabe(w.t)) fechaLinha()
      }
    }
    tam += (ln.length ? 1 : 0) + w.t.length
    ln.push(j)
    const f = forcaCorte(ws, j)
    if (f >= 2) fechaGrupo()
    else if (f >= 1 && tam >= letras * 0.4) fechaLinha()
  })
  fechaGrupo()
  return gs
}

const GRAFEMAS = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
/** As letras de uma palavra como se veem: um emoji, ou uma letra com os sinais dela (hindi, tailandês), é uma só. */
export const letrasDe = (t: string): string[] => Array.from(GRAFEMAS.segment(t), (x) => x.segment)
/** Letra a letra: quanto cada letra espera pela anterior (s), no tempo da palavra. */
export const passoLetra = (w: PalLeg) => Math.min(0.07, Math.max(0.025, (w.e - w.s) / Math.max(1, letrasDe(w.t).length)))
/** As letras de uma palavra, cada uma entrando depois da outra. */
function letras(x: HTMLElement, w: PalLeg) {
  const passo = passoLetra(w)
  letrasDe(w.t).forEach((c, k) => {
    const sp = document.createElement('span')
    sp.className = 'lt'
    sp.textContent = c
    sp.style.animationDelay = (k * passo).toFixed(3) + 's'
    x.append(sp)
  })
}

/** Uma palavra na tela: dita (já falada), agora (a da vez) ou vem (ainda não). */
export interface NaTela {
  w: PalLeg
  est: 'dita' | 'agora' | 'vem'
}
/** O que aparece, linha por linha. i = a palavra da vez no bloco (-1 = nenhuma). A prévia e o vídeo exportado (legendaDesenho.ts) usam esta conta. */
export function linhasDaVez(l: PalLeg[][], i: number, estilo: EstiloLeg, porLinha?: number): NaTela[][] {
  const todas = l.flat()
  const da = (j: number, k: number): NaTela => ({ w: todas[j], est: j < k ? 'dita' : j === k ? 'agora' : 'vem' })
  const k = Math.max(0, i)
  // uma palavra por vez
  if (estilo === 'palavra') return [todas[k] ? [da(k, k)] : []]
  // Letra a letra: grupos de até 2 linhas curtas; a da vez entra letra por letra, as anteriores ficam paradas e as
  // seguintes guardam o lugar (escondidas), para o grupo não pular
  if (estilo === 'letra') return (gruposLetra(todas, porLinha).find((g) => g.some((ln) => ln.includes(k))) ?? []).map((ln) => ln.map((j) => da(j, k)))
  let j = 0
  return l.map((ln) => ln.map(() => da(j++, i)))
}
/** Monta a legenda na tela. */
export function montarLegenda(el: HTMLElement, l: PalLeg[][], i: number, estilo: EstiloLeg, porLinha?: number) {
  const filhos: Node[] = []
  for (const ln of linhasDaVez(l, i, estilo, porLinha)) {
    if (filhos.length) filhos.push(document.createElement('br'))
    const sp = document.createElement('span')
    sp.className = 'ln'
    ln.forEach(({ w, est }, n) => {
      if (n) sp.append(' ')
      const x = document.createElement('span')
      x.className = 'w ' + est + (w.f ? ' forte' : '')
      if (estilo === 'letra' && est === 'agora') letras(x, w)
      else x.textContent = w.t
      sp.append(x)
    })
    filhos.push(sp)
  }
  el.replaceChildren(...filhos)
}

/** A legenda aparece um instante antes da primeira palavra, e cada palavra acende um instante antes de ser dita (s). */
const ANTES_BLOCO = 0.05
export const ANTES_PALAVRA = 0.03
/** Um bloco no tempo do vídeo editado. de = desde quando ele aparece. */
export interface BlocoNoVideo extends BlocoLeg {
  de: number
}
/**
 * Os blocos no tempo do vídeo editado, na ordem em que aparecem. Cada um acompanha a fala dele: na montagem, não passa para o trecho de uma
 * que foi para outro lugar. solto = cada instante por si (a legenda da voz dublada, que segue o vídeo e não as falas da gravação).
 */
export function blocosNoVideo(blocos: BlocoLeg[], ranges: Intervalo[], edDur: number, solto = false): BlocoNoVideo[] {
  const ed = (t: number) => src2ed(ranges, edDur, t)
  const livre = solto && montados(ranges)
  const antes = (t: number, d: number) => (livre ? Math.max(0, ed(t) - d) : poucoAntes(ranges, edDur, t, d))
  return blocos
    .map((b): BlocoNoVideo => {
      const [s, e] = livre ? [ed(b.s), ed(b.e)] : pedacoNoEd(ranges, edDur, b.s, b.e)
      return { s, e, de: antes(b.s, ANTES_BLOCO), l: b.l.map((ln) => ln.map((w) => ({ ...w, s: antes(w.s, ANTES_PALAVRA) + ANTES_PALAVRA, e: ed(w.e) }))) }
    })
    .filter((b) => b.e > b.de)
    .sort((a, b) => a.s - b.s)
}
/** Qual bloco está na tela no instante x do vídeo (-1 = nenhum). */
export const blocoEm = (blocos: BlocoNoVideo[], x: number) => blocos.findIndex((b) => x >= b.de && x < b.e)

/** A palavra da vez num bloco: a última que já começou (fica acesa até a próxima). */
export function palavraDaVez(b: BlocoLeg, t: number) {
  let i = -1
  b.l.flat().forEach((w, k) => {
    if (t >= w.s - ANTES_PALAVRA) i = k
  })
  return i
}

// ---------- arquivo de legenda (.srt / .vtt), no tempo do vídeo editado ----------

const hms = (t: number, sep: string) => {
  const ms = Math.max(0, Math.round(t * 1000))
  const p = (n: number, k = 2) => String(n).padStart(k, '0')
  return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + sep + p(ms % 1000, 3)
}
/** O texto do .srt ou do .vtt. Os blocos já vêm no tempo do vídeo editado. */
export function textoLegendas(blocos: BlocoLeg[], formato: 'srt' | 'vtt') {
  const sep = formato === 'srt' ? ',' : '.'
  const partes = blocos.map((b, i) => {
    const txt = b.l.map((ln) => ln.map((w) => w.t).join(' ')).join('\n')
    const ts = hms(b.s, sep) + ' --> ' + hms(b.e, sep)
    return (formato === 'srt' ? i + 1 + '\n' : '') + ts + '\n' + txt
  })
  return (formato === 'vtt' ? 'WEBVTT\n\n' : '') + partes.join('\n\n') + '\n'
}
