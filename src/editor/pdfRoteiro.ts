// O PDF não guarda parágrafos nem tabelas, só pedaços de texto soltos na página. Aqui eles voltam a ser o que a pessoa escreveu: a frase que só quebrou
// na margem volta a ser uma só, o tópico fica com o ponto dele, a tabela vira linhas e as colunas saem uma depois da outra. O cabeçalho e o número da
// página ficam de fora. (Só contas: quem abre o PDF é o roteiroIA.ts.)
import type { Linha } from './arquivoRoteiro'

/** Um pedaço de texto: onde ele começa (x), a linha em que se apoia (y, de cima para baixo), a largura e o tamanho da letra. */
export interface PedacoPdf {
  s: string
  x: number
  y: number
  w: number
  h: number
}
export interface PaginaPdf {
  larg: number
  alt: number
  pedacos: PedacoPdf[]
  /** Escrita da direita para a esquerda (árabe, hebraico). */
  rtl?: boolean
}

/** O que foi escrito numa linha só, sem um vão grande no meio. */
interface Trecho {
  s: string
  x: number
  y: number
  fim: number
  h: number
}
/** Um parágrafo ou uma célula da tabela. */
interface Bloco extends Trecho {
  topo: number
  partes: number
  ultimo: Trecho
}

/** O ponto ou o número do tópico, quando vem num pedaço só dele (o do Word vem numa letra de símbolos). */
const PONTO = /^(?:[-–—•●○■□▪▫◦‣∙·▸►➢➤✓✔☐☑*\uE000-\uF8FF]|\(?\d{1,2}[.)]|\(?[a-zA-Z][.)])$/u
const COM_PONTO = /^(?:[-–—•●○■□▪▫◦‣∙·▸►➢➤✓✔☐☑*]|\(?\d{1,2}[.)]|\(?[a-zA-Z][.)])\s/u
const NUMERO_PAGINA = /^(?:p[áa]g(?:ina|\.)?|page)?\s*\d{1,3}(?:\s*(?:de|of|\/|-)\s*\d{1,3})?$/i

const mesmaLinha = (a: { y: number; h: number }, b: { y: number; h: number }) => Math.abs(a.y - b.y) < Math.max(2, Math.max(a.h, b.h) * 0.45)
/** O valor do meio (ou, com `onde`, mais perto do menor). */
const meio = (ns: number[], onde = 0.5) => [...ns].sort((a, b) => a - b)[Math.floor(ns.length * onde)] ?? 0

/** Junta os pedaços vizinhos. Um vão maior que umas duas letras, ou que cai no começo de uma coluna, separa. */
function juntar(ps: PedacoPdf[], colunas: number[]): Trecho[] {
  const out: Trecho[] = []
  for (const p of ps) {
    const t = out.at(-1)
    const vao = t ? p.x - t.fim : 0
    if (t && mesmaLinha(t, p) && vao > -p.h * 0.5) {
      const ponto = PONTO.test(t.s) || (t.s === 'o' && vao > p.h * 0.6)
      if (ponto ? vao < p.h * 5 : vao < Math.max(12, p.h * 2) && !(vao > p.h * 0.5 && colunas.some((c) => Math.abs(c - p.x) < 1.5))) {
        if (ponto && !/[a-z\d]/i.test(t.s.replace(/^o$/, ''))) t.s = '•'
        t.s += (ponto || (vao > p.h * 0.12 && !/\s$/.test(t.s) && !/^\s/.test(p.s)) ? ' ' : '') + (ponto ? p.s.trimStart() : p.s)
        t.fim = Math.max(t.fim, p.x + p.w)
        t.h = Math.max(t.h, p.h)
        continue
      }
    }
    out.push({ s: p.s, x: p.x, y: p.y, fim: p.x + p.w, h: p.h })
  }
  return out
}
/** Quem vem à direita do anterior, na mesma linha ou voltando para cima: outra célula da tabela ou outra coluna da página. */
const aoLado = (a: Trecho, b: Trecho) => (mesmaLinha(a, b) ? b.x > a.fim : b.y < a.y && b.x > a.x + b.h)

/** Cada linha com os pedaços dela da esquerda para a direita. */
function porLinha(ps: PedacoPdf[]): PedacoPdf[] {
  const linhas: PedacoPdf[][] = []
  for (const p of ps) {
    const l = linhas.at(-1)
    if (l && mesmaLinha(l[0], p)) l.push(p)
    else linhas.push([p])
  }
  return linhas.flatMap((l) => l.sort((a, b) => a.x - b.x))
}

function trechosDe(pg: PaginaPdf): { ts: Trecho[]; colunas: number[] } {
  // (da direita para a esquerda, a página é lida espelhada, e as letras voltam à forma solta)
  let ps = pg.rtl ? porLinha(pg.pedacos.map((p) => ({ ...p, s: p.s.normalize('NFKC'), x: pg.larg - p.x - p.w }))) : pg.pedacos
  // na ordem em que o arquivo foi escrito, que é a de leitura. Se ela vai e volta pela página, vale a ordem dos olhos
  const antes = juntar(ps, [])
  const voltas = antes.filter((t, k) => k > 0 && t.y < antes[k - 1].y - t.h && t.x < antes[k - 1].x + t.h).length
  if (voltas > Math.max(2, antes.length * 0.12)) ps = porLinha([...ps].sort((a, b) => a.y - b.y))
  const soltos = juntar(ps, [])
  const colunas = soltos.filter((t, k) => k > 0 && aoLado(soltos[k - 1], t)).map((t) => t.x)
  return { ts: colunas.length ? juntar(ps, colunas) : soltos, colunas }
}

/** O cabeçalho e o rodapé: o que se repete na borda das páginas, e o número delas. */
function semBordas(paginas: { pg: PaginaPdf; ts: Trecho[] }[]): Trecho[][] {
  const naBorda = (t: Trecho, pg: PaginaPdf) => t.y < pg.alt * 0.1 || t.y > pg.alt * 0.9
  const molde = (t: Trecho) => t.s.replace(/\d+/g, '#').trim()
  const vezes = new Map<string, number>()
  for (const { pg, ts } of paginas) for (const m of new Set(ts.filter((t) => naBorda(t, pg)).map(molde))) vezes.set(m, (vezes.get(m) ?? 0) + 1)
  return paginas.map(({ pg, ts }) => ts.filter((t) => !naBorda(t, pg) || (!NUMERO_PAGINA.test(t.s.trim()) && vezes.get(molde(t))! < 2)))
}

function linhasDaPagina(pg: PaginaPdf, ts: Trecho[], colunas: number[]): Linha[] {
  if (!ts.length) return []
  const margem = Math.min(...ts.map((t) => t.x))
  const letra = meio(ts.flatMap((t) => Array<number>(Math.ceil(t.s.length / 8)).fill(t.h)))
  // de uma linha à seguinte do mesmo parágrafo (entre dois parágrafos é mais)
  const passo = meio(ts.flatMap((t, k) => (k && t.y > ts[k - 1].y + letra * 0.8 && Math.abs(t.x - ts[k - 1].x) < 3 ? [t.y - ts[k - 1].y] : [])), 0.2) || letra * 1.5
  const seguinte = (t: Trecho) => Math.min(pg.larg - margem, ...colunas.filter((c) => c > t.x + t.h).map((c) => c - t.h * 0.5))
  // a linha só quebrou na margem se a primeira palavra da seguinte não cabia nela
  const passa = (t: Trecho, prox: Trecho, beira: number) => t.fim + t.h * 0.25 + ((prox.fim - prox.x) * (prox.s.trim().match(/^\S+/)?.[0].length ?? 1)) / prox.s.length > beira
  // onde fica essa margem: na coluna seguinte ou na beira da folha; se quase todas as linhas quebram um pouco antes, é ali
  const beiras = new Map<number, number>()
  for (const fim of new Set(ts.map(seguinte))) {
    const dela = ts.filter((t) => seguinte(t) === fim && t.fim <= fim + 4)
    const max = Math.max(0, ...dela.map((t) => t.fim))
    const min = Math.min(...dela.map((t) => t.x))
    const pares = dela.flatMap((t, k) => (k && t.y > dela[k - 1].y && t.y - dela[k - 1].y <= passo * 1.35 && Math.abs(t.x - dela[k - 1].x) < 3 ? [passa(dela[k - 1], t, max)] : []))
    const quebras = pares.filter(Boolean).length
    beiras.set(fim, quebras > 1 && quebras > pares.length * 0.6 && max - min > (fim - min) * 0.7 ? max : fim)
  }
  const cheia = (t: Trecho, prox: Trecho) => passa(t, prox, beiras.get(seguinte(t))!)
  const nSaltos = ts.filter((t, k) => k > 0 && aoLado(ts[k - 1], t)).length
  const tabela = nSaltos > 2 || (nSaltos === 2 && ts.some((t, k) => k > 0 && mesmaLinha(ts[k - 1], t) && aoLado(ts[k - 1], t)))

  const linhas: Bloco[][] = []
  for (const t of ts) {
    const fila = linhas.at(-1)
    const b = fila?.at(-1)
    if (b && !mesmaLinha(b.ultimo, t) && t.y > b.ultimo.y && !COM_PONTO.test(t.s) && Math.abs(t.h - b.ultimo.h) <= b.ultimo.h * 0.15 && t.y - b.ultimo.y <= passo * 1.35) {
      const alinhado = Math.abs(t.x - b.ultimo.x) < 3 || (b.partes === 1 && Math.abs(t.x - b.x) < t.h * 5) || Math.abs(t.x + t.fim - b.ultimo.x - b.ultimo.fim) < 6
      if (alinhado && (cheia(b.ultimo, t) || (fila!.length > 1 && Math.abs(t.x - b.x) < 3))) {
        b.s = b.s.trimEnd().replace(/\u00ad$/, '')
        b.s += (/[\p{L}]-$/u.test(b.s) ? '' : ' ') + t.s.trimStart()
        b.y = t.y
        b.fim = Math.max(b.fim, t.fim)
        b.partes++
        b.ultimo = t
        continue
      }
    }
    const novo: Bloco = { ...t, topo: t.y, partes: 1, ultimo: t }
    const folga = t.h * 0.6
    if (b && mesmaLinha(b.ultimo, t) && t.x > b.ultimo.fim) fila!.push(novo)
    else if (b && tabela && t.x > b.x + t.h && t.y <= Math.max(...fila!.map((c) => c.y)) + folga) {
      // a célula da direita começa no alto da fila. O que ficou acima dela, na mesma coluna, é a primeira célula inteira
      while (linhas.length > 1 && linhas.at(-1)!.length === 1 && linhas.at(-2)!.length === 1 && linhas.at(-1)![0].topo > t.y + folga && linhas.at(-2)![0].topo >= t.y - folga && Math.abs(linhas.at(-2)![0].x - b.x) < 3) {
        const [de] = linhas.pop()!
        const [para] = linhas.at(-1)!
        Object.assign(para, { s: para.s + ' ' + de.s, y: de.y, fim: Math.max(para.fim, de.fim), partes: para.partes + de.partes, ultimo: de.ultimo })
      }
      linhas.at(-1)!.push(novo)
    } else linhas.push([novo])
  }
  // o que está numa letra bem maior que a do texto é um título
  return linhas.map((l) => l.map((b) => (l.length === 1 && b.h > letra * 1.22 && !COM_PONTO.test(b.s) && b.s.length < 90 ? '# ' : '') + b.s.trim()))
}

export function doPdf(paginas: PaginaPdf[]): Linha[] {
  const lidas = paginas.map((pg) => ({ pg, ...trechosDe(pg) }))
  const limpas = semBordas(lidas)
  return lidas.flatMap(({ pg, colunas }, k) => linhasDaPagina(pg, limpas[k], colunas))
}
