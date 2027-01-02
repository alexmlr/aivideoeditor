// O roteiro que a pessoa envia num arquivo, lido no navegador: aqui, o arquivo vira texto, com cada linha da tabela como "mídia | texto". Duas telas
// usam: a comparação com a gravação (lerArquivoRoteiro) e a Inserção com IA (lerRoteiroIA), em que a IA segue os nomes de arquivo e as descrições da
// coluna de mídia. Como ler cada formato está em arquivoRoteiro.ts; o PDF, o Excel e a parte de abrir os arquivos compactados estão aqui.
import { ACEITA, AvisoArquivo, daLegenda, doFinalDraft, doHtml, doOpenDocument, doPowerPoint, doRtf, doWord, noZip, textoDasLinhas, textoDosBytes, tipoDoArquivo, type Linha } from './arquivoRoteiro'
import { doPdf, type PaginaPdf } from './pdfRoteiro'

export interface RoteiroIA {
  nome: string
  /** Texto enviado para a IA: uma linha por linha da tabela, células separadas por " | ". */
  texto: string
  /** Linhas com conteúdo. */
  linhas: number
  /** Linhas de tabela com algo na 1ª coluna e texto ao lado (null quando o arquivo não tem tabela). */
  comMidia: number | null
  /** O texto passou do limite e foi cortado. */
  cortado: boolean
}

/** Limite do texto enviado (a função recusa mais que isso). */
export const MAX_ROTEIRO = 40000

export const ACCEPT_ROTEIRO = ACEITA

const CABECALHO = /m[ií]dia|imagem|image|visual|v[ií]deo|cena|texto|fala|locu[cç][aã]o|roteiro|[aá]udio|tempo/i

/** O arquivo, linha a linha. Um erro daqui é uma frase para a pessoa. */
async function linhasDoArquivo(f: File): Promise<Linha[]> {
  let linhas: Linha[]
  try {
    linhas = await abrir(f)
  } catch (e) {
    throw e instanceof AvisoArquivo ? e : new AvisoArquivo('Não deu para ler "' + f.name + '". Ele pode estar corrompido ou protegido por senha.')
  }
  if (!linhas.some((l) => l.some((c) => c.trim()))) throw new AvisoArquivo('Não achei texto nesse arquivo. Se ele for uma imagem escaneada, copie o texto e cole aqui.')
  return linhas
}
async function abrir(f: File): Promise<Linha[]> {
  const b = new Uint8Array(await f.arrayBuffer())
  const tipo = tipoDoArquivo(f.name, b)
  if (tipo === 'pdf') return dePdf(b)
  if (tipo === 'zip') {
    const zip = abrirZip(b)
    const ler = async (nome: string) => (await zip.ler((n) => n === nome)).get(nome) ?? ''
    const qual = noZip(zip.nomes)
    if (qual === 'docx') return doWord(await ler('word/document.xml'))
    if (qual === 'pptx') return doPowerPoint(await zip.ler((n) => /^ppt\/(presentation\.xml|_rels\/|slides\/|notesSlides\/)/.test(n) && !/\.(png|jpe?g|gif|emf|wmf|mp4)$/i.test(n)))
    if (qual === 'odf') return doOpenDocument(await ler('content.xml'))
    return doExcel(await zip.ler((n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n)))
  }
  if (tipo === 'rtf') return doRtf(new TextDecoder('windows-1252').decode(b))
  const t = textoDosBytes(b)
  if (tipo === 'csv') return deCsv(t)
  if (tipo === 'legenda') return daLegenda(t)
  if (tipo === 'html') return doHtml(t)
  if (tipo === 'fdx') return doFinalDraft(t)
  return t.split(/\r\n|\r|\n/).map((l) => [l])
}

/** O roteiro inteiro, como texto: é o que entra na caixa em que a pessoa também pode colar. */
export const lerArquivoRoteiro = async (f: File): Promise<string> => textoDasLinhas(await linhasDoArquivo(f))

export async function lerRoteiroIA(f: File): Promise<RoteiroIA> {
  const limpas = (await linhasDoArquivo(f)).filter((l) => l.some((c) => c.trim()))
  // a 1ª linha da tabela costuma ser o cabeçalho ("Mídia | Texto"): não conta como linha com mídia
  const tabela = limpas.filter((l) => l.length >= 2).filter((l, i) => !(i === 0 && l.every((c) => c.length < 30 && (!c || CABECALHO.test(c)))))
  const comMidia = tabela.length ? tabela.filter((l) => l[0].trim() && l.slice(1).some((c) => c.trim())).length : null
  const texto = textoDasLinhas(limpas)
  return { nome: f.name, texto: texto.slice(0, MAX_ROTEIRO), linhas: limpas.length, comMidia, cortado: texto.length > MAX_ROTEIRO }
}

// ---------- ZIP (Word, Excel, PowerPoint e LibreOffice são zip) ----------

function abrirZip(buf: Uint8Array) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  let e = buf.length - 22
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new AvisoArquivo('Este arquivo está incompleto. Baixe ou salve de novo e envie outra vez.')
  const n = dv.getUint16(e + 10, true)
  let p = dv.getUint32(e + 16, true)
  const td = new TextDecoder()
  const dentro: { nome: string; ler: () => Promise<string> }[] = []
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const met = dv.getUint16(p + 10, true)
    const cs = dv.getUint32(p + 20, true)
    const nl = dv.getUint16(p + 28, true)
    const xl = dv.getUint16(p + 30, true)
    const cl = dv.getUint16(p + 32, true)
    const lho = dv.getUint32(p + 42, true)
    dentro.push({
      nome: td.decode(buf.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/'),
      ler: async () => {
        const ini = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true)
        const dados = buf.slice(ini, ini + cs)
        return td.decode(met === 0 ? dados : await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
      },
    })
    p += 46 + nl + xl + cl
  }
  return {
    nomes: dentro.map((d) => d.nome),
    ler: async (quer: (nome: string) => boolean) => new Map(await Promise.all(dentro.filter((d) => quer(d.nome)).map(async (d) => [d.nome, await d.ler()] as const))),
  }
}

// ---------- Excel ----------

const S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml')

/** A 1ª planilha: cada linha com as células na ordem das colunas. */
function doExcel(arqs: Map<string, string>): Linha[] {
  const folhas = [...arqs.keys()].filter((n) => n.startsWith('xl/worksheets/')).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
  if (!folhas.length) throw new AvisoArquivo('Não achei nenhuma planilha nesse arquivo.')
  const comp = arqs.get('xl/sharedStrings.xml')
  const compartilhados = comp
    ? [...xml(comp).getElementsByTagNameNS(S, 'si')].map((si) => [...si.getElementsByTagNameNS(S, 't')].map((t) => t.textContent).join(''))
    : []
  const col = (ref: string) => {
    const l = ref.match(/^[A-Z]+/)?.[0] || 'A'
    let n = 0
    for (const ch of l) n = n * 26 + ch.charCodeAt(0) - 64
    return n - 1
  }
  const out: string[][] = []
  for (const row of xml(arqs.get(folhas[0])!).getElementsByTagNameNS(S, 'row')) {
    const linha: string[] = []
    for (const c of row.getElementsByTagNameNS(S, 'c')) {
      const t = c.getAttribute('t')
      const v = c.getElementsByTagNameNS(S, 'v')[0]?.textContent ?? ''
      const val =
        t === 's' ? compartilhados[Number(v)] ?? '' : t === 'inlineStr' ? [...c.getElementsByTagNameNS(S, 't')].map((x) => x.textContent).join('') : v
      linha[col(c.getAttribute('r') || '')] = val
    }
    out.push(Array.from(linha, (x) => x ?? ''))
  }
  return out
}

// ---------- CSV ----------

export function deCsv(t: string): string[][] {
  t = t.replace(/^﻿/, '')
  const primeira = t.split(/\r?\n/, 1)[0]
  const sep = [';', '\t', ','].sort((a, b) => primeira.split(b).length - primeira.split(a).length)[0]
  const out: string[][] = []
  let linha: string[] = []
  let cel = ''
  let aspas = false
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (aspas) {
      if (ch === '"' && t[i + 1] === '"') (cel += '"'), i++
      else if (ch === '"') aspas = false
      else cel += ch
    } else if (ch === '"') aspas = true
    else if (ch === sep) linha.push(cel), (cel = '')
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++
      linha.push(cel)
      out.push(linha)
      linha = []
      cel = ''
    } else cel += ch
  }
  if (cel || linha.length) linha.push(cel), out.push(linha)
  return out
}

// ---------- PDF ----------

/** Os pedaços de texto de cada página. Como eles voltam a ser parágrafos, tópicos e tabelas: pdfRoteiro.ts. */
async function dePdf(b: Uint8Array): Promise<Linha[]> {
  const pdfjs = await import('pdfjs-dist')
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const tarefa = pdfjs.getDocument({ data: b })
  try {
    const doc = await tarefa.promise
    const paginas: PaginaPdf[] = []
    for (let n = 1; n <= Math.min(doc.numPages, 60); n++) {
      const pag = await doc.getPage(n)
      const folha = pag.getViewport({ scale: 1 })
      const { items } = await pag.getTextContent()
      const textos = (items as { str?: string; dir?: string; transform?: number[]; width?: number }[]).filter((it) => it.str?.trim() && it.transform)
      const pedacos = textos.flatMap((it) => {
        const [a, inclina, c, d, x, y] = pdfjs.Util.transform(folha.transform, it.transform!) as number[]
        // (a marca d'água atravessada não é texto do roteiro)
        if (Math.abs(inclina) > Math.abs(a) * 0.2) return []
        return [{ s: it.str!, x, y, w: it.width || 0, h: Math.hypot(c, d) || 10 }]
      })
      paginas.push({ larg: folha.width, alt: folha.height, pedacos, rtl: textos.filter((it) => it.dir === 'rtl').length > textos.length / 2 })
    }
    return doPdf(paginas)
  } finally {
    void tarefa.destroy()
  }
}
