// O arquivo do roteiro, no formato que a pessoa usa. Aqui se descobre o que ele é, pelo conteúdo e não só pelo nome, e se tira o texto de cada tipo:
// uma linha por parágrafo e, nas tabelas, uma célula por coluna. Os tópicos saem com "• " na frente, e os títulos, com "# ". Nada sai do computador.
// O PDF e o Excel são lidos em roteiroIA.ts, que usa tudo isto.

/** Uma linha do roteiro: uma célula só ou, nas tabelas, uma por coluna. */
export type Linha = string[]

/** O arquivo não serve: a frase diz à pessoa o que fazer. */
export class AvisoArquivo extends Error {}

export const FORMATOS = 'Word, PDF, PowerPoint, Excel, texto ou legenda'
/** O que a janela de escolher arquivo mostra. */
export const ACEITA = '.docx,.pdf,.pptx,.xlsx,.odt,.odp,.ods,.rtf,.txt,.md,.srt,.vtt,.csv,.tsv,.html,.htm,.fdx,.fountain,text/plain'

// ---------- o que ele é ----------

const FOTO = /^(jpe?g|png|gif|webp|hei[cf]|avif|bmp|tiff?)$/
const MIDIA = /^(mp[34]|m4[av]|mov|avi|mkv|webm|wav|ogg|aac|flac|wma|wmv)$/
const TEMPO = /^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}[.,]\d{1,3}\s*-->/m

export type Tipo = 'zip' | 'pdf' | 'rtf' | 'csv' | 'legenda' | 'html' | 'fdx' | 'texto'
/** zip = Word, Excel, PowerPoint ou LibreOffice: quem diz qual deles é são os nomes lá dentro (noZip). */
export function tipoDoArquivo(nome: string, b: Uint8Array): Tipo {
  const e = (nome.match(/\.([^.]+)$/)?.[1] || '').toLowerCase()
  const t = String.fromCharCode(...b.subarray(0, 1024))
  const comeca = (...xs: string[]) => xs.some((x) => t.startsWith(x))
  /** O tipo que vem escrito depois dos oito primeiros bytes (fotos do celular, vídeos e sons). */
  const marca = t.slice(4, 8) === 'ftyp' || comeca('RIFF') ? t.slice(8, 12) : ''
  if (comeca('PK')) return 'zip'
  if (t.includes('%PDF-')) return 'pdf'
  if (/^\s*\{\\rtf/.test(t)) return 'rtf'
  if (comeca('\xd0\xcf\x11\xe0')) throw new AvisoArquivo('Este arquivo é do Office antigo. Abra, salve como .docx ou PDF e envie de novo, ou cole o texto aqui.')
  if (FOTO.test(e) || comeca('\xff\xd8\xff', '\x89PNG', 'GIF8') || /^(WEBP|hei|mif|avi[fs])/.test(marca))
    throw new AvisoArquivo('De uma foto não dá para ler. No celular, segure o dedo em cima do texto da foto, copie e cole aqui.')
  if (MIDIA.test(e) || marca || comeca('ID3', 'OggS', 'fLaC', '\x1aE\xdf\xa3')) throw new AvisoArquivo('Este arquivo é um vídeo ou um áudio. O roteiro precisa ser um texto.')
  if (/^g(doc|sheet|slides?)$/.test(e)) throw new AvisoArquivo('Este arquivo é só um atalho do Google. Lá, baixe como Word ou PDF, ou copie o texto e cole aqui.')
  if (e === 'csv' || e === 'tsv') return 'csv'
  const txt = textoDosBytes(b.subarray(0, 4000), true)
  if (e === 'srt' || e === 'vtt' || /^\s*WEBVTT/.test(txt) || TEMPO.test(txt)) return 'legenda'
  if (/<FinalDraft\b/.test(txt)) return 'fdx'
  if (/^\s*(?:<\?xml[^>]*>\s*)?<(?:!doctype html|html)\b/i.test(txt)) return 'html'
  // (um arquivo que não é de texto vira um monte de sinais de controle)
  if ([...txt].filter((c) => c < '\t' || (c > '\r' && c < ' ') || c === '\ufffd').length > txt.length * 0.02) throw new AvisoArquivo('Não conheço esse tipo de arquivo. Envie em ' + FORMATOS + ', ou cole o roteiro aqui.')
  return 'texto'
}
export type DentroDoZip = 'docx' | 'xlsx' | 'pptx' | 'odf'
/** Qual dos formatos compactados ele é, pelos nomes dos arquivos de dentro. */
export function noZip(nomes: string[]): DentroDoZip {
  const tem = (n: string) => nomes.includes(n)
  if (tem('word/document.xml')) return 'docx'
  if (tem('ppt/presentation.xml')) return 'pptx'
  if (tem('xl/workbook.xml')) return 'xlsx'
  if (tem('content.xml')) return 'odf'
  if (nomes.some((n) => /\.iwa$|^Index\.zip$/.test(n))) throw new AvisoArquivo('Este arquivo é do Pages, do Mac. Lá, exporte como Word ou PDF, ou copie o texto e cole aqui.')
  throw new AvisoArquivo('Este arquivo compactado não é um roteiro. Abra e envie o que está dentro dele.')
}

/** O texto dos bytes: UTF-8, UTF-16 ou o do Windows, que é como o Bloco de Notas antigo grava os acentos. comeco = é só o começo do arquivo. */
export function textoDosBytes(b: Uint8Array, comeco = false): string {
  const em = (enc: string) => new TextDecoder(enc).decode(b)
  if (b[0] === 0xff && b[1] === 0xfe) return em('utf-16le')
  if (b[0] === 0xfe && b[1] === 0xff) return em('utf-16be')
  const n = Math.min(b.length, 400)
  const zeros = [0, 0]
  for (let i = 0; i < n; i++) if (!b[i]) zeros[i % 2]++
  if (zeros[1] > n * 0.3) return em('utf-16le')
  if (zeros[0] > n * 0.3) return em('utf-16be')
  // (o começo do arquivo pode parar no meio de uma letra: até 3 bytes a menos)
  for (let fim = b.length; fim >= Math.max(0, b.length - (comeco ? 3 : 0)); fim--) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(b.subarray(0, fim))
    } catch {
      /* não é UTF-8 até aqui */
    }
  }
  return em('windows-1252')
}

// ---------- o texto de cada um ----------

const ACENTO: Record<string, string> = { grave: '\u0300', acute: '\u0301', circ: '\u0302', tilde: '\u0303', uml: '\u0308', ring: '\u030a', cedil: '\u0327' }
const NOMES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', bull: '•', middot: '·', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', laquo: '«', raquo: '»', ordf: 'ª', ordm: 'º', euro: '€' }
/** As letras escritas como código no HTML e no XML: "&ccedil;" = ç. */
const letras = (s: string) =>
  s.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z])(grave|acute|circ|tilde|uml|ring|cedil)|([a-z]+));/gi, (tudo, dec, hex, l, acento, nome) => {
    const n = dec ? Number(dec) : hex ? parseInt(hex, 16) : 0
    if (n) return n < 0x110000 ? String.fromCodePoint(n) : ''
    return l ? (l + ACENTO[acento.toLowerCase()]).normalize('NFC') : (NOMES[nome.toLowerCase()] ?? tudo)
  })

interface Leitor {
  abre?: (tag: string, atributos: string) => void
  fecha?: (tag: string) => void
  texto?: (t: string) => void
}
/** Passa pelas marcas de um XML (ou HTML), na ordem. Uma marca vazia (<w:br/>) abre e fecha. */
function percorrer(xml: string, { abre, fecha, texto }: Leitor) {
  for (const m of xml.matchAll(/<!--[\s\S]*?-->|<[!?][^>]*>|<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>|([^<]+)/g)) {
    if (m[5] != null) texto?.(letras(m[5]))
    else if (!m[2]) continue
    else if (m[1]) fecha?.(m[2])
    else {
      abre?.(m[2], m[3])
      if (m[4]) fecha?.(m[2])
    }
  }
}
const atributo = (a: string, nome: string) => a.match(new RegExp('(?:^|\\s)' + nome + '\\s*=\\s*["\']([^"\']*)'))?.[1]

/** Junta os parágrafos e as tabelas de um documento. Dentro de uma célula, os parágrafos dela ficam na mesma linha. */
function folha() {
  const linhas: Linha[] = []
  let p = ''
  let marca = ''
  let fila: string[] | null = null
  let celula: string[] = []
  const parar = () => {
    const ps = p.split('\n').map((x) => x.replace(/\s+/g, ' ').trim())
    if (fila) celula.push(...ps.filter(Boolean))
    else ps.forEach((x, k) => linhas.push([x && (k ? '' : marca) + x]))
    p = ''
    marca = ''
  }
  return {
    linhas,
    mais: (t: string) => void (p += t),
    marcar: (m: string) => void (marca = m),
    parar,
    /** Há texto esperando o fim do parágrafo? */
    temTexto: () => !!p.trim(),
    abrirFila: () => void (fila = []),
    abrirCelula: () => void (celula = []),
    fecharCelula: () => {
      if (p.trim()) parar()
      fila?.push(celula.join(' '))
      celula = []
    },
    fecharFila: () => {
      while (fila?.length && !fila.at(-1)) fila.pop()
      if (fila?.length) linhas.push(fila)
      fila = null
    },
  }
}

/** Word (word/document.xml). */
export function doWord(xml: string): Linha[] {
  const f = folha()
  let texto = false
  let trecho = 0
  let fora = 0
  let tabela = 0
  percorrer(xml, {
    abre(tag, a) {
      // (o desenho alternativo repete o texto da caixa; o que foi apagado na revisão não vale)
      if (tag === 'mc:Fallback' || tag === 'w:del') fora++
      if (fora) return
      if (tag === 'w:t') texto = true
      else if (tag === 'w:r') trecho++
      else if (tag === 'w:br' || tag === 'w:cr') f.mais('\n')
      else if (tag === 'w:tab' && trecho) f.mais('\t')
      else if (tag === 'w:noBreakHyphen') f.mais('-')
      else if (tag === 'w:numId' && atributo(a, 'w:val') !== '0') f.marcar('• ')
      else if (tag === 'w:pStyle') {
        const s = atributo(a, 'w:val') ?? ''
        if (/^(heading|t[ií]?tulo|title|berschrift|titre)/i.test(s)) f.marcar('# ')
        else if (/^list(bullet|number)/i.test(s)) f.marcar('• ')
      } else if (tag === 'w:tbl') tabela++
      else if (tag === 'w:tr' && tabela === 1) f.abrirFila()
      else if (tag === 'w:tc' && tabela === 1) f.abrirCelula()
    },
    fecha(tag) {
      if (tag === 'mc:Fallback' || tag === 'w:del') fora--
      else if (fora) return
      else if (tag === 'w:t') texto = false
      else if (tag === 'w:r') trecho--
      else if (tag === 'w:p') f.parar()
      else if (tag === 'w:tc' && tabela === 1) f.fecharCelula()
      else if (tag === 'w:tr' && tabela === 1) f.fecharFila()
      else if (tag === 'w:tbl') tabela--
    },
    texto: (t) => texto && !fora && f.mais(t),
  })
  return f.linhas
}

/** PowerPoint: um slide ou a folha de anotações dele. Do slide, o título e os tópicos; das anotações, só o que a pessoa escreveu. */
export function doSlide(xml: string, anotacoes = false): Linha[] {
  const f = folha()
  let texto = false
  let lugar: string | null = null
  const vale = () => (anotacoes ? lugar === 'body' : !/^(sldNum|dt|ftr|hdr)$/.test(lugar ?? ''))
  percorrer(xml, {
    abre(tag, a) {
      if (tag === 'p:sp' || tag === 'p:graphicFrame') lugar = null
      else if (tag === 'p:ph') lugar = atributo(a, 'type') ?? 'obj'
      else if (tag === 'a:t') texto = true
      else if (tag === 'a:br') f.mais('\n')
      else if (tag === 'a:p' && !anotacoes) f.marcar(/itle/.test(lugar ?? '') ? '# ' : lugar === 'obj' || lugar === 'body' ? '• ' : '')
      else if (tag === 'a:tr') f.abrirFila()
      else if (tag === 'a:tc') f.abrirCelula()
    },
    fecha(tag) {
      if (tag === 'a:t') texto = false
      else if (tag === 'a:p') f.parar()
      else if (tag === 'a:tc') f.fecharCelula()
      else if (tag === 'a:tr') f.fecharFila()
    },
    texto: (t) => texto && vale() && f.mais(t),
  })
  return f.linhas.filter((l) => l.some(Boolean))
}
/** Os slides na ordem da apresentação, cada um com as anotações dele logo abaixo (é onde costuma estar o que vai ser dito). */
export function doPowerPoint(arqs: Map<string, string>): Linha[] {
  const ligacoes = (de: string) => {
    const m = new Map<string, string>()
    percorrer(arqs.get(de) ?? '', { abre: (tag, a) => tag === 'Relationship' && m.set(atributo(a, 'Id') ?? '', (atributo(a, 'Target') ?? '').replace(/^(\.\.)?\/?(ppt\/)?/, 'ppt/')) })
    return m
  }
  const ids: string[] = []
  percorrer(arqs.get('ppt/presentation.xml') ?? '', { abre: (tag, a) => tag === 'p:sldId' && ids.push(atributo(a, 'r:id') ?? '') })
  const de = ligacoes('ppt/_rels/presentation.xml.rels')
  return ids.flatMap((id) => {
    const slide = de.get(id) ?? ''
    const notas = [...ligacoes(slide.replace('slides/', 'slides/_rels/') + '.rels').values()].find((x) => x.includes('notesSlides/'))
    const ls = [...doSlide(arqs.get(slide) ?? ''), ...doSlide(arqs.get(notas ?? '') ?? '', true)]
    return ls.length ? [...ls, ['']] : []
  })
}

/** LibreOffice e Google Docs (content.xml de .odt, .ods e .odp). */
export function doOpenDocument(xml: string): Linha[] {
  const f = folha()
  let corpo = false
  let p = 0
  let fora = 0
  let repete = 1
  percorrer(xml, {
    abre(tag, a) {
      if (/^(office:annotation|text:tracked-changes|text:note)$/.test(tag)) fora++
      if (fora) return
      if (tag === 'office:body') corpo = true
      else if (tag === 'text:list-item') f.marcar('• ')
      else if (tag === 'text:h' || tag === 'text:p') {
        p++
        if (tag === 'text:h') f.marcar('# ')
      } else if (tag === 'text:s') f.mais(' ')
      else if (tag === 'text:tab') f.mais('\t')
      else if (tag === 'text:line-break') f.mais('\n')
      else if (tag === 'table:table-row') f.abrirFila()
      else if (/^table:(covered-)?table-cell$/.test(tag)) {
        f.abrirCelula()
        repete = Math.min(20, Number(atributo(a, 'table:number-columns-repeated')) || 1)
      }
    },
    fecha(tag) {
      if (/^(office:annotation|text:tracked-changes|text:note)$/.test(tag)) fora--
      else if (fora) return
      else if (tag === 'text:p' || tag === 'text:h') {
        p--
        f.parar()
      } else if (/^table:(covered-)?table-cell$/.test(tag)) {
        f.fecharCelula()
        while (--repete > 0) f.fecharCelula()
      } else if (tag === 'table:table-row') f.fecharFila()
    },
    texto: (t) => corpo && p > 0 && !fora && f.mais(t),
  })
  return f.linhas
}

const BLOCO = /^(p|div|li|tr|ul|ol|table|section|article|header|footer|blockquote|h[1-6]|pre)$/
/** Uma página (ou o texto de um site, salvo como .html). */
export function doHtml(html: string): Linha[] {
  const f = folha()
  let marca = ''
  let fila = false
  // (um bloco abre ou fecha: o texto que vinha antes vira uma linha)
  const quebrar = () => f.temTexto() && (f.marcar(marca), f.parar(), (marca = ''))
  percorrer(html.replace(/<(script|style|head|template|noscript|svg)\b[\s\S]*?<\/\1>/gi, ' '), {
    abre(tag0) {
      const tag = tag0.toLowerCase()
      if (tag === 'br') f.mais('\n')
      if (!BLOCO.test(tag) && tag !== 'td' && tag !== 'th') return
      quebrar()
      if (tag === 'li') marca = '• '
      else if (/^h[1-6]$/.test(tag)) marca = '# '
      else if (tag === 'tr') {
        f.abrirFila()
        fila = true
      } else if (fila && (tag === 'td' || tag === 'th')) f.abrirCelula()
    },
    fecha(tag0) {
      const tag = tag0.toLowerCase()
      if (fila && (tag === 'td' || tag === 'th')) f.fecharCelula()
      else if (tag === 'tr') {
        f.fecharFila()
        fila = false
      } else if (BLOCO.test(tag)) {
        quebrar()
        if (/^(li|h[1-6])$/.test(tag)) marca = ''
      }
    },
    texto: (t) => f.mais(t.replace(/\s+/g, ' ')),
  })
  quebrar()
  return f.linhas
}

/** Final Draft: um parágrafo por linha. */
export function doFinalDraft(xml: string): Linha[] {
  const f = folha()
  let texto = false
  percorrer(xml, {
    abre: (tag) => void (texto ||= tag === 'Text'),
    fecha(tag) {
      if (tag === 'Text') texto = false
      else if (tag === 'Paragraph') f.parar()
    },
    texto: (t) => texto && f.mais(t),
  })
  return f.linhas
}

/** Legendas (.srt e .vtt): só o que é dito, sem os números e os tempos, uma frase por linha. */
export function daLegenda(t: string): Linha[] {
  const ls = t.replace(/^\ufeff/, '').split(/\r\n|\r|\n/).map((l) => l.trim())
  const falas: string[] = []
  let nota = false
  ls.forEach((l, k) => {
    if (!l) nota = false
    else if (/^(NOTE|STYLE|REGION)\b/.test(l)) nota = true
    if (!l || nota || l.includes('-->') || ls[k + 1]?.includes('-->') || (!falas.length && /^(WEBVTT|Kind:|Language:)/.test(l))) return
    const fala = letras(l.replace(/<[^>]*>|\{\\[^}]*\}/g, '')).trim()
    // (a legenda automática repete a linha de cima em cada bloco)
    if (fala && fala !== falas.at(-1)) falas.push(fala)
  })
  const tudo = falas.join(' ')
  const frases = tudo.split(/(?<=[.!?…]["”']?)\s+/)
  return (frases.length > falas.length / 12 ? frases : falas).map((x) => [x])
}

const PAGINA: Record<string, string> = { 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5' }
const SINAIS: Record<string, string> = { par: '\n', line: '\n', sect: '\n', page: '\n', row: '\n', tab: '\t', cell: '\ue001', emdash: '—', endash: '–', bullet: '•', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”' }
/** Rich Text (WordPad, TextEdit). */
export function doRtf(t: string): Linha[] {
  const pagina = t.match(/\\ansicpg(\d+)/)?.[1] ?? '1252'
  let dec: TextDecoder
  try {
    dec = new TextDecoder(PAGINA[pagina] ?? 'windows-' + pagina)
  } catch {
    dec = new TextDecoder('windows-1252')
  }
  let out = ''
  let bytes: number[] = []
  const soltar = () => {
    if (bytes.length) out += dec.decode(new Uint8Array(bytes))
    bytes = []
  }
  /** Um grupo de chaves: se ele é só configuração, o texto dele não conta. */
  const grupos: { fora: boolean; uc: number }[] = [{ fora: false, uc: 1 }]
  let pular = 0
  for (const m of t.matchAll(/\\([a-z]+)(-?\d+)? ?|\\'([\da-f]{2})|\\([^a-z\d])|([{}])|([^\\{}\r\n]+)/gi)) {
    const g = grupos[grupos.length - 1]
    if (m[3]) {
      if (pular) pular--
      else if (!g.fora) bytes.push(parseInt(m[3], 16))
      continue
    }
    soltar()
    if (m[5] === '{') grupos.push({ ...g })
    else if (m[5]) {
      if (grupos.length > 1) grupos.pop()
    } else if (m[1]) {
      if (/^(fonttbl|colortbl|stylesheet|info|pict|header[lrf]?|footer[lrf]?|object|themedata|listtable|listoverridetable|rsidtbl|generator)$/.test(m[1])) g.fora = true
      else if (m[1] === 'uc') g.uc = Number(m[2] ?? 1)
      else if (g.fora) continue
      else if (m[1] === 'u') {
        out += String.fromCharCode((Number(m[2]) + 65536) % 65536)
        pular = g.uc
      } else out += SINAIS[m[1]] ?? ''
    } else if (m[4]) {
      if (m[4] === '*') g.fora = true
      else if (!g.fora) out += /[\\{}]/.test(m[4]) ? m[4] : m[4] === '~' ? ' ' : m[4] === '_' ? '-' : /[\r\n]/.test(m[4]) ? '\n' : ''
    } else if (m[6] && !g.fora) {
      const x = m[6].slice(Math.min(pular, m[6].length))
      pular = Math.max(0, pular - m[6].length)
      out += x
    }
  }
  soltar()
  return out.split('\n').map((l) => l.replace(/\ue001\s*$/, '').split('\ue001').map((c) => c.replace(/[ \u00a0]+/g, ' ').trim()))
}

/** As linhas como texto: a tabela com " | " entre as colunas, e no máximo uma linha em branco seguida. */
export function textoDasLinhas(linhas: Linha[]): string {
  return linhas
    .map((l) => {
      const cs = l.map((c) => c.replace(/\s+/g, ' ').trim())
      // (no PDF, o ponto do tópico pode vir numa coluna só dele)
      if (cs.length > 1 && /^([-–—•●○■□▪▫◦‣·*]|\d{1,2}[.)])$/.test(cs[0])) cs.splice(0, 2, cs[0] + ' ' + cs[1])
      return cs.some(Boolean) ? (cs.length > 1 ? cs.map((c) => c || '—').join(' | ') : cs[0]) : ''
    })
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}
