// Legendas animadas: o jeito da legenda (estilo, posição, tamanho, fonte, cores) e o desenho dela por cima da prévia.
// Os blocos têm as palavras com o tempo de cada uma (tempo T do original): os estilos animados marcam a palavra falada.
// O jeito fica guardado no navegador (vale para todos os projetos).
import { create } from 'zustand'
import { LEG_LIN } from '../core/validacao'
import type { ItemRoteiro } from '../core/tipos'
import { fonteMo, ligarFonte, pesoPerto } from './motionDesenho'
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
export const LARG_MIN = 20
export const LARG_MAX = 100
/** Quanto a letra cresce em cada estilo. */
export const multEstilo = (e: EstiloLeg) => (e === 'palavra' ? 1.8 : e === 'letra' ? 1.4 : 1)
/** O tamanho da letra em fração da largura do vídeo (o mesmo cálculo da prévia, que usa px). */
function fonteRel(cfg: Pick<CfgLeg, 'estilo' | 'tam'>, vertical: boolean) {
  const alturaPorLargura = vertical ? 16 / 9 : 9 / 16
  return Math.min(alturaPorLargura * LEG_FONTE, 0.94 / (LEG_LIN * LETRA_EM)) * (cfg.tam / 100) * multEstilo(cfg.estilo)
}
/** As letras por linha no padrão de cada estilo (com o tamanho em 100%). */
const letrasPadrao = (cfg: Pick<CfgLeg, 'estilo' | 'linhas'>) => (cfg.estilo === 'letra' ? 25 : cfg.linhas === 1 ? 32 : LEG_LIN)
/** A largura do espaço da legenda (% do vídeo): a escolhida, ou a do padrão do estilo. */
export function largLegenda(cfg: Pick<CfgLeg, 'estilo' | 'linhas' | 'larg'>, vertical: boolean): number {
  if (cfg.larg != null) return cfg.larg
  return Math.min(LARG_MAX, Math.round(letrasPadrao(cfg) * LETRA_EM * fonteRel({ estilo: cfg.estilo, tam: 100 }, vertical) * 100))
}
/** Quantas letras cabem numa linha: a largura do espaço dividida pela largura da letra (que cresce com o tamanho). */
export function letrasPorLinha(cfg: Pick<CfgLeg, 'estilo' | 'linhas' | 'larg' | 'tam'>, vertical: boolean): number {
  const larg = cfg.larg ?? letrasPadrao(cfg) * LETRA_EM * fonteRel({ estilo: cfg.estilo, tam: 100 }, vertical) * 100
  return Math.max(8, Math.floor(larg / 100 / (LETRA_EM * fonteRel(cfg, vertical)) + 1e-6))
}
/**
 * Os limites para montar a legenda: as letras por linha dos blocos e as da Letra a letra (que regrupa cada bloco em
 * linhas curtas; o bloco dela é proporcional). Palavra a palavra mostra uma palavra por vez: não usa a largura.
 */
export function limitesLegenda(cfg: CfgLeg, vertical: boolean): { bloco: number; letra: number } {
  if (cfg.estilo === 'palavra') return { bloco: cfg.linhas === 1 ? 32 : LEG_LIN, letra: 25 }
  const n = letrasPorLinha(cfg, vertical)
  return cfg.estilo === 'letra' ? { bloco: Math.round((n * LEG_LIN) / 25), letra: n } : { bloco: n, letra: 25 }
}

/** Mostra na prévia o espaço da legenda (enquanto a largura é ajustada). */
export const useEspacoLeg = create<boolean>(() => false)
let tEspaco = 0
export function mostrarEspacoLeg(ligado: boolean, depois = 0) {
  clearTimeout(tEspaco)
  if (ligado || !depois) useEspacoLeg.setState(ligado, true)
  else tEspaco = window.setTimeout(() => useEspacoLeg.setState(false, true), depois)
}

const CHAVE_ON = 'edv-legendas'
const CHAVE = 'edv-legendas-estilo'
export const LEG_PADRAO: Omit<CfgLeg, 'on'> = { estilo: 'classica', x: 50, y: 86, tam: 100, caixa: false, fonte: 'roboto', cor: '#ffffff', ac: '#ffd84d', linhas: 2, larg: null, peso: null }

function ler(): CfgLeg {
  let on = true
  let cfg: Partial<CfgLeg> & { pos?: string } = {}
  try {
    on = localStorage.getItem(CHAVE_ON) !== '0'
    cfg = JSON.parse(localStorage.getItem(CHAVE) || '{}')
  } catch {
    /* sem localStorage: fica o padrão */
  }
  // a posição antiga (em cima, no meio, embaixo) vira o ponto
  if (cfg.pos && cfg.y == null) cfg.y = cfg.pos === 'cima' ? 12 : cfg.pos === 'meio' ? 50 : 86
  delete cfg.pos
  if (!ESTILOS_LEG.some((e) => e.id === cfg.estilo)) delete cfg.estilo
  if (cfg.larg != null && !(cfg.larg >= LARG_MIN && cfg.larg <= LARG_MAX)) delete cfg.larg
  if (cfg.peso != null && !(cfg.peso >= 100 && cfg.peso <= 900)) delete cfg.peso
  return { ...LEG_PADRAO, ...cfg, on }
}
export const useLegendas = create<CfgLeg>(() => ler())

/** Muda o jeito da legenda (e guarda no navegador). */
export function mudarLegendas(p: Partial<CfgLeg>) {
  useLegendas.setState(p)
  const { on, ...cfg } = useLegendas.getState()
  try {
    localStorage.setItem(CHAVE_ON, on ? '1' : '0')
    localStorage.setItem(CHAVE, JSON.stringify(cfg))
  } catch {
    /* sem localStorage: só não lembra */
  }
}

// ---------- blocos com as palavras ----------

export interface PalLeg {
  t: string
  s: number
  e: number
}
/** Um bloco: as linhas (cada uma com as palavras), mostrado de s a e (tempo T). */
export interface BlocoLeg {
  s: number
  e: number
  l: PalLeg[][]
}

type PalCorte = { t: string; s?: number; e?: number }
const FIM_FRASE = /[.?!…]["”')\]]*$/
const VIRGULA = /[,;:—–]["”')\]]*$/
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
const PRESA = /^(o|a|os|as|um|uma|uns|umas|de|do|da|dos|das|em|no|na|nos|nas|num|numa|ao|à|aos|às|por|pelo|pela|pelos|pelas|com|sem|e|ou|que|se|meu|minha|seu|sua|nosso|nossa|esse|essa|este|esta|isso|muito|mais|tão|bem)$/
const limpa = (t: string) => t.toLowerCase().replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, '')
/** Sem pontuação nem pausa: +1 se a palavra seguinte abre um trecho, −1 se a linha terminaria numa palavra presa. */
export function jeitoCorte(ws: PalCorte[], j: number): number {
  const nx = ws[j + 1]
  if (!nx) return 0
  return (LIGA.test(limpa(nx.t)) ? 1 : 0) - (PRESA.test(limpa(ws[j].t)) ? 1 : 0)
}
const tamanho = (xs: { t: string }[]) => xs.reduce((a, x, i) => a + x.t.length + (i ? 1 : 0), 0)

/**
 * Quebra as palavras em 1 linha, ou em 2: entre as divisões em que as duas linhas cabem, a mais equilibrada, mas
 * preferindo quebrar depois de pontuação ou de uma pausa na fala, e sem deixar uma palavrinha sozinha embaixo.
 */
export function emLinhas(ws: PalLeg[], max: number): PalLeg[][] {
  if (tamanho(ws) <= max) return [ws]
  let best: { c: number; i: number; cabe: boolean } | null = null
  for (let i = 1; i < ws.length; i++) {
    const a = tamanho(ws.slice(0, i))
    const b = tamanho(ws.slice(i))
    const cabe = a <= max && b <= max
    const c = Math.max(a, b) - 7 * forcaCorte(ws, i - 1) - 4 * jeitoCorte(ws, i - 1) + (b <= 3 || a <= 3 ? 6 : 0)
    if (!best || (cabe && !best.cabe) || (cabe === best.cabe && c < best.c)) best = { c, i, cabe }
  }
  return [ws.slice(0, best!.i), ws.slice(best!.i)]
}

/**
 * Os blocos da legenda com as palavras mantidas de cada fala. Fecha:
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
    let cur: PalLeg[] = []
    const fecha = () => {
      if (!cur.length) return
      out.push({ s: cur[0].s, e: cur[cur.length - 1].e, l: linhas === 1 ? [cur] : emLinhas(cur, lin) })
      cur = []
    }
    const ws = it.words.filter((w) => !w.cut).map((w) => ({ t: w.t, s: w.s, e: w.e }))
    const lim = lin * linhas
    ws.forEach((w, j) => {
      if (cur.length && tamanho(cur) + 1 + w.t.length > lim) {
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
  }
  out.sort((a, b) => a.s - b.s)
  for (let i = 0; i < out.length; i++) {
    const nx = out[i + 1]
    out[i].e = Math.min(nx ? nx.s : Infinity, out[i].e + 0.7)
  }
  return out
}

// ---------- desenho (prévia e as miniaturas dos estilos) ----------

/** As classes e as variáveis do texto da legenda (a prévia e as miniaturas usam as mesmas). Na prévia, o lugar dela. */
export function aplicarJeito(el: HTMLElement, cfg: CfgLeg, base: string, noLugar = false) {
  el.className = base + ' legtx est-' + cfg.estilo + (cfg.caixa ? ' caixa' : '')
  if (noLugar) posicionarLegenda(el, cfg.x, cfg.y)
  el.style.setProperty('--leg-cor', cfg.cor)
  el.style.setProperty('--leg-ac', cfg.ac)
  const f = fonteMo(cfg.fonte)
  void ligarFonte(f)
  el.style.fontFamily = '"' + f.fam + '","Roboto","Segoe UI",Arial,sans-serif'
  // a variação escolhida, ou a do estilo; sempre uma que a fonte tem (sem negrito falso)
  el.style.fontWeight = String(pesoPerto(f, cfg.peso ?? PESO_ESTILO[cfg.estilo]))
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

/** As letras de uma palavra, cada uma entrando depois da outra (no tempo da palavra). */
function letras(x: HTMLElement, w: PalLeg) {
  const ls = [...w.t]
  const passo = Math.min(0.07, Math.max(0.025, (w.e - w.s) / Math.max(1, ls.length)))
  ls.forEach((c, k) => {
    const sp = document.createElement('span')
    sp.className = 'lt'
    sp.textContent = c
    sp.style.animationDelay = (k * passo).toFixed(3) + 's'
    x.append(sp)
  })
}

/** Monta as palavras: dita (já falada), agora (a da vez) e vem (ainda não). i = a da vez no bloco (-1 = nenhuma). */
export function montarLegenda(el: HTMLElement, l: PalLeg[][], i: number, estilo: EstiloLeg, porLinha?: number) {
  // Letra a letra: grupos de até 2 linhas curtas; a da vez entra letra por letra, as anteriores ficam paradas e as
  // seguintes guardam o lugar (escondidas), para o grupo não pular
  if (estilo === 'letra') {
    const todas = l.flat()
    const k = Math.max(0, i)
    const g = gruposLetra(todas, porLinha).find((x) => x.some((ln) => ln.includes(k))) || []
    const filhos: Node[] = []
    for (const ln of g) {
      if (filhos.length) filhos.push(document.createElement('br'))
      const sp = document.createElement('span')
      sp.className = 'ln'
      ln.forEach((j, n) => {
        const w = todas[j]
        if (n) sp.append(' ')
        const x = document.createElement('span')
        x.className = 'w ' + (j < k ? 'dita' : j === k ? 'agora' : 'vem')
        if (j === k) letras(x, w)
        else x.textContent = w.t
        sp.append(x)
      })
      filhos.push(sp)
    }
    el.replaceChildren(...filhos)
    return
  }
  // uma palavra por vez
  if (estilo === 'palavra') {
    const todas = l.flat()
    const w = todas[Math.max(0, i)]
    const sp = document.createElement('span')
    sp.className = 'ln'
    const x = document.createElement('span')
    x.className = 'w agora'
    x.textContent = w ? w.t : ''
    sp.append(x)
    el.replaceChildren(sp)
    return
  }
  let k = 0
  const filhos: Node[] = []
  l.forEach((ln, n) => {
    if (n) filhos.push(document.createElement('br'))
    const sp = document.createElement('span')
    sp.className = 'ln'
    ln.forEach((w, j) => {
      if (j) sp.append(' ')
      const x = document.createElement('span')
      x.className = 'w ' + (k < i ? 'dita' : k === i ? 'agora' : 'vem')
      x.textContent = w.t
      sp.append(x)
      k++
    })
    filhos.push(sp)
  })
  el.replaceChildren(...filhos)
}

/** A palavra da vez num bloco: a última que já começou (fica acesa até a próxima). */
export function palavraDaVez(b: BlocoLeg, t: number) {
  let i = -1
  b.l.flat().forEach((w, k) => {
    if (t >= w.s - 0.03) i = k
  })
  return i
}

// ---------- arquivo de legenda (.srt / .vtt), no tempo do vídeo editado ----------

const hms = (t: number, sep: string) => {
  const ms = Math.max(0, Math.round(t * 1000))
  const p = (n: number, k = 2) => String(n).padStart(k, '0')
  return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + sep + p(ms % 1000, 3)
}
/** O texto do .srt ou do .vtt. paraEd = do tempo T do original para o tempo do vídeo editado. */
export function textoLegendas(blocos: BlocoLeg[], paraEd: (t: number) => number, formato: 'srt' | 'vtt') {
  const sep = formato === 'srt' ? ',' : '.'
  const partes = blocos.map((b, i) => {
    const txt = b.l.map((ln) => ln.map((w) => w.t).join(' ')).join('\n')
    const ts = hms(paraEd(b.s), sep) + ' --> ' + hms(paraEd(b.e), sep)
    return (formato === 'srt' ? i + 1 + '\n' : '') + ts + '\n' + txt
  })
  return (formato === 'vtt' ? 'WEBVTT\n\n' : '') + partes.join('\n\n') + '\n'
}
/** Baixa o arquivo de legenda. */
export function baixarArquivo(nome: string, texto: string) {
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
