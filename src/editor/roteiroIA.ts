// Roteiro de apoio da Inserção com IA: o roteiro que o usuário planejou (coluna de mídia + coluna de texto), lido no
// navegador. Só o texto sobe para a IA, com cada linha da tabela como "mídia | texto"; a IA usa os nomes de arquivo e as
// descrições da coluna de mídia para saber onde o usuário pensou em cada imagem.
// Aceita DOCX (tabelas e parágrafos), PDF (texto, com as colunas separadas pela posição), XLSX, CSV e TXT/MD.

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

export const ACCEPT_ROTEIRO = '.docx,.pdf,.xlsx,.csv,.tsv,.txt,.md'

const CABECALHO = /m[ií]dia|imagem|image|visual|v[ií]deo|cena|texto|fala|locu[cç][aã]o|roteiro|[aá]udio|tempo/i

const ext = (nome: string) => (nome.match(/\.([^.]+)$/)?.[1] || '').toLowerCase()

export async function lerRoteiroIA(f: File): Promise<RoteiroIA> {
  const e = ext(f.name)
  let linhas: string[][]
  try {
    if (e === 'docx') linhas = await deDocx(f)
    else if (e === 'xlsx') linhas = await deXlsx(f)
    else if (e === 'pdf') linhas = await dePdf(f)
    else if (e === 'csv' || e === 'tsv') linhas = deCsv(await f.text())
    else if (e === 'txt' || e === 'md' || f.type.startsWith('text/')) linhas = (await f.text()).replace(/^﻿/, '').split(/\r?\n/).map((l) => [l])
    else throw new Error('Formato não aceito. Use DOCX, PDF, XLSX, CSV ou TXT.')
  } catch (er) {
    const m = (er as Error)?.message || ''
    throw new Error(/^Formato|^Este|^O arquivo/.test(m) ? m : 'Não deu para ler "' + f.name + '". O arquivo pode estar corrompido ou protegido por senha.')
  }
  const limpas = linhas.map((l) => l.map((c) => c.replace(/\s+/g, ' ').trim())).filter((l) => l.some(Boolean))
  if (!limpas.length) throw new Error('O arquivo não tem texto. Se for um PDF escaneado (imagem), exporte o roteiro como DOCX ou PDF com texto.')
  // a 1ª linha da tabela costuma ser o cabeçalho ("Mídia | Texto"): não conta como linha com mídia
  const tabela = limpas.filter((l) => l.length >= 2).filter((l, i) => !(i === 0 && l.every((c) => c.length < 30 && (!c || CABECALHO.test(c)))))
  const comMidia = tabela.length ? tabela.filter((l) => l[0] && l.slice(1).some(Boolean)).length : null
  let texto = limpas.map((l) => (l.length >= 2 ? l.map((c) => c || '—').join(' | ') : l[0])).join('\n')
  const cortado = texto.length > MAX_ROTEIRO
  if (cortado) texto = texto.slice(0, MAX_ROTEIRO)
  return { nome: f.name, texto, linhas: limpas.length, comMidia, cortado }
}

// ---------- ZIP (DOCX e XLSX são zip) ----------

async function arquivosDoZip(f: Blob, quer: (nome: string) => boolean): Promise<Map<string, string>> {
  const buf = new Uint8Array(await f.arrayBuffer())
  const dv = new DataView(buf.buffer)
  let e = buf.length - 22
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error('O arquivo não parece um DOCX ou XLSX.')
  const n = dv.getUint16(e + 10, true)
  let p = dv.getUint32(e + 16, true)
  const td = new TextDecoder()
  const out = new Map<string, string>()
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break
    const met = dv.getUint16(p + 10, true)
    const cs = dv.getUint32(p + 20, true)
    const nl = dv.getUint16(p + 28, true)
    const xl = dv.getUint16(p + 30, true)
    const cl = dv.getUint16(p + 32, true)
    const lho = dv.getUint32(p + 42, true)
    const nome = td.decode(buf.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/')
    if (quer(nome)) {
      const ini = lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true)
      const dados = buf.slice(ini, ini + cs)
      const bytes =
        met === 0 ? dados : new Uint8Array(await new Response(new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
      out.set(nome, td.decode(bytes))
    }
    p += 46 + nl + xl + cl
  }
  return out
}

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml')

// ---------- DOCX ----------

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

/** Parágrafos viram uma linha de uma célula; cada linha de tabela vira uma linha com as células. */
async function deDocx(f: File): Promise<string[][]> {
  const arqs = await arquivosDoZip(f, (n) => n === 'word/document.xml')
  const doc = arqs.get('word/document.xml')
  if (!doc) throw new Error('O arquivo não parece um DOCX.')
  const corpo = xml(doc).getElementsByTagNameNS(W, 'body')[0]
  const out: string[][] = []
  const textoDe = (el: Element) =>
    [...el.getElementsByTagNameNS(W, 'p')]
      .map((p) => [...p.getElementsByTagNameNS(W, 't')].map((t) => t.textContent).join(''))
      .filter(Boolean)
      .join(' ')
  const visitar = (el: Element) => {
    for (const filho of el.children) {
      if (filho.namespaceURI !== W) continue
      if (filho.localName === 'p') out.push([textoDe(filho)])
      else if (filho.localName === 'tbl') {
        for (const tr of filho.children) {
          if (tr.localName !== 'tr') continue
          out.push([...tr.children].filter((c) => c.localName === 'tc').map(textoDe))
        }
      } else if (filho.localName === 'sdt' || filho.localName === 'sdtContent') visitar(filho)
    }
  }
  if (corpo) visitar(corpo)
  return out
}

// ---------- XLSX ----------

const S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'

/** A 1ª planilha: cada linha com as células na ordem das colunas. */
async function deXlsx(f: File): Promise<string[][]> {
  const arqs = await arquivosDoZip(f, (n) => n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
  const folhas = [...arqs.keys()].filter((n) => n.startsWith('xl/worksheets/')).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
  if (!folhas.length) throw new Error('O arquivo não parece um XLSX.')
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

/** Texto de cada página, linha a linha; pedaços separados por um vão grande viram colunas. */
async function dePdf(f: File): Promise<string[][]> {
  const pdfjs = await import('pdfjs-dist')
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const tarefa = pdfjs.getDocument({ data: new Uint8Array(await f.arrayBuffer()) })
  try {
    const doc = await tarefa.promise
    const out: string[][] = []
    for (let pg = 1; pg <= Math.min(doc.numPages, 60); pg++) {
      const pag = await doc.getPage(pg)
      const { items } = await pag.getTextContent()
      const pedacos = (items as { str?: string; transform?: number[]; width?: number; height?: number }[])
        .filter((it) => it.str?.trim() && it.transform)
        .map((it) => ({ s: it.str!, x: it.transform![4], y: it.transform![5], w: it.width || 0, h: Math.abs(it.height || it.transform![3] || 10) }))
      // agrupa por linha (mesmo y, com tolerância de meia altura)
      pedacos.sort((a, b) => b.y - a.y || a.x - b.x)
      const linhas: (typeof pedacos)[] = []
      for (const p of pedacos) {
        const l = linhas.at(-1)
        if (l && Math.abs(l[0].y - p.y) < Math.max(2, p.h * 0.5)) l.push(p)
        else linhas.push([p])
      }
      for (const l of linhas) {
        l.sort((a, b) => a.x - b.x)
        const cels: string[] = []
        let fim = -Infinity
        for (const p of l) {
          // vão maior que ~2 letras: outra coluna
          if (cels.length && p.x - fim > Math.max(12, p.h * 2)) cels.push(p.s)
          else if (cels.length) cels[cels.length - 1] += (p.x - fim > 1 && !/\s$/.test(cels.at(-1)!) ? ' ' : '') + p.s
          else cels.push(p.s)
          fim = p.x + p.w
        }
        out.push(cels)
      }
    }
    return out
  } finally {
    void tarefa.destroy()
  }
}
