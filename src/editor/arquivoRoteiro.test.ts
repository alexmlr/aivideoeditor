// O roteiro em qualquer arquivo: o que ele é, o texto que sai dele e o aviso de quando não dá para ler.
import { DOMParser } from '@xmldom/xmldom'
import { describe, expect, it, vi } from 'vitest'
import { topicosDo } from '../core/roteiroTopicos'
import { daLegenda, doHtml, doOpenDocument, doRtf, doSlide, doWord, textoDasLinhas, textoDosBytes, tipoDoArquivo, type Linha } from './arquivoRoteiro'
import { lerArquivoRoteiro, lerRoteiroIA } from './roteiroIA'

vi.stubGlobal('DOMParser', DOMParser)

const bytes = (s: string) => new TextEncoder().encode(s)
/** Cada letra é um byte (acentos do Windows). */
const ansi = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0))
const arquivo = (nome: string, b: Uint8Array | string) => new File([b as BlobPart], nome)
const texto = (ls: Linha[]) => textoDasLinhas(ls)

/** Um zip sem compressão, como os que Word, PowerPoint e LibreOffice usam. */
function zip(arqs: Record<string, string>): Uint8Array {
  const partes: number[] = []
  const central: number[] = []
  const n2 = (n: number) => [n & 255, (n >> 8) & 255]
  const n4 = (n: number) => [...n2(n), ...n2(n >>> 16)]
  for (const [nome, conteudo] of Object.entries(arqs)) {
    const [n, c] = [bytes(nome), bytes(conteudo)]
    const meio = [...n2(20), ...n2(0), ...n2(0), ...n4(0), ...n4(0), ...n4(c.length), ...n4(c.length), ...n2(n.length), ...n2(0)]
    central.push(...n4(0x02014b50), ...n2(20), ...meio, ...n2(0), ...n2(0), ...n2(0), ...n4(0), ...n4(partes.length), ...n)
    partes.push(...n4(0x04034b50), ...meio, ...n, ...c)
  }
  const total = Object.keys(arqs).length
  return Uint8Array.from([...partes, ...central, ...n4(0x06054b50), ...n2(0), ...n2(0), ...n2(total), ...n2(total), ...n4(central.length), ...n4(partes.length), ...n2(0)])
}

const p = (t: string, pPr = '') => `<w:p>${pPr && `<w:pPr>${pPr}</w:pPr>`}<w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`
const ITEM = '<w:pStyle w:val="PargrafodaLista"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr><w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs>'
const word = (corpo: string) => `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${corpo}</w:body></w:document>`

describe('Word', () => {
  it('parágrafos, títulos e tópicos, que são reconhecidos como lista', () => {
    const t = texto(doWord(word(p('Vídeo da loja', '<w:pStyle w:val="Ttulo1"/>') + p('Quem somos', ITEM) + p('Pre&#231;o &amp; garantia', ITEM) + p('Entrega', ITEM))))
    expect(t).toBe('# Vídeo da loja\n• Quem somos\n• Preço & garantia\n• Entrega')
    expect(topicosDo(t)).toEqual(['Quem somos', 'Preço & garantia', 'Entrega'])
  })
  it('a linha quebrada dentro do parágrafo, a tabulação e o que foi apagado na revisão', () => {
    const t = '<w:p><w:r><w:t>Olá,</w:t><w:br/><w:t>pessoal</w:t><w:tab/><w:t>!</w:t></w:r><w:del><w:r><w:delText>fora</w:delText><w:t>fora</w:t></w:r></w:del></w:p>'
    expect(texto(doWord(word(t)))).toBe('Olá,\npessoal !')
  })
  it('a tabela vira colunas, e os parágrafos em volta dela continuam', () => {
    const c = (...ps: string[]) => `<w:tc>${ps.map((x) => p(x)).join('')}</w:tc>`
    const t = texto(doWord(word(p('Antes') + `<w:tbl><w:tr>${c('Cena')}${c('Fala')}</w:tr><w:tr>${c('')}${c('Oi,', 'pessoal')}</w:tr></w:tbl>` + p('Depois'))))
    expect(t).toBe('Antes\nCena | Fala\n— | Oi, pessoal\nDepois')
  })
  it('o arquivo inteiro', async () => {
    const f = arquivo('roteiro.docx', zip({ '[Content_Types].xml': '', 'word/document.xml': word(p('Olá, pessoal!') + p('') + p('') + p('') + p('Vamos começar.')) }))
    expect(await lerArquivoRoteiro(f)).toBe('Olá, pessoal!\n\nVamos começar.')
    expect(await lerRoteiroIA(f)).toMatchObject({ nome: 'roteiro.docx', texto: 'Olá, pessoal!\nVamos começar.', linhas: 2, comMidia: null, cortado: false })
  })
})

describe('PowerPoint', () => {
  const sp = (tipo: string, ...ps: string[]) => `<p:sp><p:nvSpPr><p:nvPr>${tipo}</p:nvPr></p:nvSpPr><p:txBody>${ps.map((x) => `<a:p><a:r><a:t>${x}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp>`
  it('o título e os tópicos de cada slide, sem o número da página', () => {
    expect(texto(doSlide(sp('<p:ph type="title"/>', 'Preço') + sp('<p:ph idx="1"/>', 'À vista', 'Parcelado') + sp('<p:ph type="sldNum"/>', '3') + sp('', 'Solto')))).toBe('# Preço\n• À vista\n• Parcelado\nSolto')
  })
  it('os slides na ordem da apresentação, com as anotações', async () => {
    const rel = (xs: string[][]) => `<Relationships>${xs.map(([id, alvo]) => `<Relationship Id="${id}" Type="x" Target="${alvo}"/>`).join('')}</Relationships>`
    const f = arquivo('aula.pptx', zip({
      'ppt/presentation.xml': '<p:presentation><p:sldIdLst><p:sldId id="257" r:id="rId3"/><p:sldId id="256" r:id="rId2"/></p:sldIdLst></p:presentation>',
      'ppt/_rels/presentation.xml.rels': rel([['rId2', 'slides/slide1.xml'], ['rId3', 'slides/slide2.xml']]),
      'ppt/slides/slide1.xml': sp('<p:ph type="ctrTitle"/>', 'O fim'),
      'ppt/slides/slide2.xml': sp('<p:ph type="ctrTitle"/>', 'O começo'),
      'ppt/slides/_rels/slide2.xml.rels': rel([['rId1', '../notesSlides/notesSlide1.xml']]),
      'ppt/notesSlides/notesSlide1.xml': sp('<p:ph type="sldImg"/>', 'nada') + sp('<p:ph type="body" idx="1"/>', 'Olá, pessoal!') + sp('<p:ph type="sldNum"/>', '1'),
    }))
    expect(await lerArquivoRoteiro(f)).toBe('# O começo\nOlá, pessoal!\n\n# O fim')
  })
})

describe('Excel e tabelas de texto', () => {
  it('a primeira planilha, coluna por coluna', async () => {
    const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
    const f = arquivo('tabela.xlsx', zip({
      'xl/workbook.xml': '<workbook/>',
      'xl/sharedStrings.xml': `<sst ${ns}><si><t>Cena</t></si><si><t>Fala</t></si><si><t>Olá!</t></si></sst>`,
      'xl/worksheets/sheet1.xml': `<worksheet ${ns}><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row><row><c r="B2" t="s"><v>2</v></c></row></sheetData></worksheet>`,
    }))
    expect(await lerArquivoRoteiro(f)).toBe('Cena | Fala\n— | Olá!')
    expect(await lerRoteiroIA(f)).toMatchObject({ comMidia: 0 })
  })
  it('CSV com ponto e vírgula e os acentos do Windows', async () => {
    expect(await lerArquivoRoteiro(arquivo('tabela.csv', ansi('Cena;Fala\r\n1;"Ol\xe1; pessoal"')))).toBe('Cena | Fala\n1 | Olá; pessoal')
  })
})

describe('LibreOffice, sites e Rich Text', () => {
  it('OpenDocument: títulos, lista, tabela e sem os comentários', () => {
    const t = `<office:document-content><office:automatic-styles><style:x>fora</style:x></office:automatic-styles><office:body><office:text>
      <text:h text:outline-level="1">Loja</text:h><text:p>Oi,<text:s text:c="2"/>gente<text:line-break/>!<office:annotation><text:p>comentário</text:p></office:annotation></text:p>
      <text:list><text:list-item><text:p>Preço</text:p></text:list-item><text:list-item><text:p>Garantia</text:p></text:list-item></text:list>
      <table:table><table:table-row><table:table-cell><text:p>Cena</text:p></table:table-cell><table:table-cell table:number-columns-repeated="2"/><table:table-cell><text:p>Fala</text:p></table:table-cell></table:table-row></table:table>
    </office:text></office:body></office:document-content>`
    expect(texto(doOpenDocument(t))).toBe('# Loja\nOi, gente\n!\n• Preço\n• Garantia\nCena | — | — | Fala')
  })
  it('HTML: só o que se lê na página', () => {
    const t = `<!DOCTYPE html><html><head><title>x</title><style>p{}</style></head><body><h1></h1><h2>Aula&nbsp;1</h2>
      <p>Ol&aacute;,
      <b>pessoal</b><br>!</p><ul><li><p>Pre&ccedil;o</p></li><li>Garantia</li></ul><table><tr><th>Cena</th><td>Fala</td></tr></table><script>fora()</script></body></html>`
    expect(texto(doHtml(t))).toBe('# Aula 1\nOlá, pessoal\n!\n• Preço\n• Garantia\nCena | Fala')
  })
  it('RTF: os acentos, a lista e a tabela, sem a configuração', () => {
    const t = String.raw`{\rtf1\ansi\ansicpg1252{\fonttbl{\f0 Calibri;}}{\*\generator Riched20;}{\stylesheet{\s1 Normal;}}
{\pard Ol\'e1, \u231?\'e9 pessoal\par}
{\pntext\f1\'B7\tab}Pre\'e7o\par
{\pntext\f1\'B7\tab}Garantia\par
\trowd Cena\cell Fala\cell\row}`
    expect(texto(doRtf(t))).toBe('Olá, çé pessoal\n· Preço\n· Garantia\nCena | Fala')
  })
})

describe('legendas', () => {
  it('só o que é dito, uma frase por linha', () => {
    const srt = '1\r\n00:00:00,000 --> 00:00:02,000\r\nOlá, pessoal!\r\nHoje eu vou\r\n\r\n2\r\n00:00:02,000 --> 00:00:04,000\r\n<i>falar de preço.</i>\r\n'
    expect(texto(daLegenda(srt))).toBe('Olá, pessoal!\nHoje eu vou falar de preço.')
  })
  it('VTT com notas e com a linha que se repete na legenda automática', () => {
    const vtt = 'WEBVTT\nKind: captions\nLanguage: pt\n\nNOTE um aviso\nde duas linhas\n\nabertura\n00:00.000 --> 00:02.000 align:start\nolá pessoal\n\n00:02.000 --> 00:04.000\nolá pessoal\n\n00:04.000 --> 00:06.000\n2026 foi bom\n'
    expect(texto(daLegenda(vtt))).toBe('olá pessoal 2026 foi bom')
  })
})

describe('o que o arquivo é', () => {
  const tipo = (nome: string, b: Uint8Array | string) => tipoDoArquivo(nome, typeof b === 'string' ? ansi(b) : b)
  it('pelo conteúdo, mesmo com o nome errado', () => {
    expect(tipo('a.txt', 'PK\x03\x04…')).toBe('zip')
    expect(tipo('a.txt', '%PDF-1.7')).toBe('pdf')
    expect(tipo('a.doc', '{\\rtf1 oi}')).toBe('rtf')
    expect(tipo('a.txt', '1\n00:00:01,000 --> 00:00:02,000\nOi')).toBe('legenda')
    expect(tipo('a.doc', '<html><body>Oi</body></html>')).toBe('html')
    expect(tipo('a.fdx', '<?xml version="1.0"?><FinalDraft><Content/></FinalDraft>')).toBe('fdx')
    expect(tipo('sem nome', 'Olá, pessoal!\n\n• Preço')).toBe('texto')
    expect(tipo('conta.txt', 'A seta --> mostra o caminho')).toBe('texto')
  })
  it('o que não dá para ler diz o que fazer', async () => {
    const aviso = (nome: string, b: Uint8Array | string) => () => tipo(nome, b)
    expect(aviso('a.doc', '\xd0\xcf\x11\xe0\xa1\xb1')).toThrow(/Office antigo/)
    expect(aviso('foto.txt', '\xff\xd8\xff\xe0')).toThrow(/foto/)
    expect(aviso('IMG.HEIC', '\0\0\0\x18ftypheic')).toThrow(/foto/)
    expect(aviso('a.bin', '\0\0\0\x18ftypisom')).toThrow(/vídeo/)
    expect(aviso('a.mp3', 'ID3')).toThrow(/vídeo ou um áudio/)
    expect(aviso('Roteiro.gdoc', '{"url":"x"}')).toThrow(/atalho/)
    expect(aviso('a.exe', 'MZ' + '\x01\x02\0'.repeat(300))).toThrow(/Não conheço/)
    await expect(lerArquivoRoteiro(arquivo('a.pages', zip({ 'Index/Document.iwa': 'x' })))).rejects.toThrow(/Pages/)
    await expect(lerArquivoRoteiro(arquivo('a.zip', zip({ 'foto.png': 'x' })))).rejects.toThrow(/compactado/)
    await expect(lerArquivoRoteiro(arquivo('a.docx', 'PK\x03\x04 cortado'))).rejects.toThrow(/incompleto/)
    await expect(lerArquivoRoteiro(arquivo('a.txt', ' \n '))).rejects.toThrow(/Não achei texto/)
  })
  it('os acentos de cada jeito de gravar', () => {
    const t = 'Ação é já'
    const u16 = (le: boolean) => Uint8Array.from([...t].flatMap((c) => (le ? [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8] : [c.charCodeAt(0) >> 8, c.charCodeAt(0) & 255])))
    for (const b of [bytes(t), bytes('\ufeff' + t), ansi(t), u16(true), u16(false), Uint8Array.from([0xff, 0xfe, ...u16(true)])]) expect(textoDosBytes(b)).toBe(t)
    // só o começo de um arquivo: a última letra pode estar pela metade
    expect(textoDosBytes(bytes('Ação').subarray(0, 4), true)).toBe('Aç')
  })
})

it('no PDF, o ponto do tópico que ficou sozinho volta para o texto dele', () => {
  expect(texto([['•', 'Preço'], ['2.', 'Garantia'], ['10', 'Olá']])).toBe('• Preço\n2. Garantia\n10 | Olá')
})
