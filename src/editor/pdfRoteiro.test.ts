import { describe, expect, it } from 'vitest'
import { doPdf, type PaginaPdf, type PedacoPdf } from './pdfRoteiro'

// uma folha A4 em que cada letra tem meia altura de largura; a margem é 60 dos dois lados, e cabem 79 letras de tamanho 12 por linha
const L = 595
const A = 842
const t = (s: string, x: number, y: number, h = 12): PedacoPdf => ({ s, x, y, w: s.length * h * 0.5, h })
const folha = (...pedacos: PedacoPdf[]): PaginaPdf => ({ larg: L, alt: A, pedacos })
/** Um texto quebrado na largura, a partir de (x, y), com a linha seguinte 18 abaixo. */
function texto(s: string, x: number, y: number, larg = L - 60 - x, recuo = 0): PedacoPdf[] {
  const linhas: string[] = ['']
  for (const p of s.split(' ')) {
    const l = linhas.at(-1)!
    if (l && (l.length + 1 + p.length) * 6 + (linhas.length === 1 ? recuo : 0) > larg) linhas.push(p)
    else linhas[linhas.length - 1] = l ? l + ' ' + p : p
  }
  return linhas.map((l, k) => t(l, x + (k ? 0 : recuo), y + k * 18))
}
const FRASE = 'Olá, pessoal! Hoje eu vou mostrar como editar um vídeo inteiro com a ajuda da inteligência artificial, do começo ao fim, sem complicação.'
const so = (...linhas: string[]) => linhas.map((l) => [l])

describe('o PDF volta a ser texto', () => {
  it('a frase que só quebrou na margem é uma só; o parágrafo seguinte, não', () => {
    expect(doPdf([folha(...texto(FRASE, 60, 100), ...texto('E uma frase curta.', 60, 148), ...texto(FRASE, 60, 178))])).toEqual(so(FRASE, 'E uma frase curta.', FRASE))
    // com recuo na primeira linha e sem espaço entre os parágrafos
    expect(doPdf([folha(...texto(FRASE, 60, 100, 475, 30), ...texto('Curta.', 60, 136, 475, 30), ...texto(FRASE, 60, 154, 475, 30))])).toEqual(so(FRASE, 'Curta.', FRASE))
  })
  it('uma lista curta continua um assunto por linha, mesmo o mais comprido', () => {
    const itens = ['O que é', 'Exportar para o Premiere', 'Preço', 'Cortes automáticos']
    expect(doPdf([folha(t('Pauta', 60, 90, 20), ...itens.map((s, k) => t(s, 78, 130 + k * 18)))])).toEqual(so('# Pauta', ...itens))
  })
  it('o ponto do Word, num pedaço só dele, e o "o" do segundo nível', () => {
    const item = (m: string, s: string, x: number, y: number) => [t(m, x, y), t(s, x + 24, y)]
    expect(doPdf([folha(...item('\uf0b7', 'O que é', 60, 100), ...item('o', 'Quem criou', 84, 118), ...item('1.', 'Preço', 60, 136))])).toEqual(so('• O que é', '• Quem criou', '1. Preço'))
    // um item de duas linhas volta a ser um só
    expect(doPdf([folha(t('•', 60, 100), ...texto(FRASE, 78, 100), t('•', 60, 136), t('Fim', 78, 136))])).toEqual(so('• ' + FRASE, '• Fim'))
  })
  it('as letras e as palavras que vêm soltas se juntam', () => {
    expect(doPdf([folha(t('Pre', 60, 100), t('ço', 78, 100), t('bom', 93, 100), t('mesmo', 114.2, 100))])).toEqual(so('Preço bom mesmo'))
  })
  it('a palavra partida no fim da linha', () => {
    const [a, b] = texto(FRASE, 60, 100)
    expect(doPdf([folha({ ...a, s: a.s + '\u00ad' }, b)])[0][0]).toBe(FRASE)
  })
})

describe('tabelas e colunas do PDF', () => {
  const X = [60, 110, 260]
  const LARG = [44, 130, 275]
  const fila = (y: number, ...cs: string[]) => cs.flatMap((c, k) => texto(c, X[k], y, LARG[k]))
  it('cada linha da tabela é uma linha, mesmo com células de várias linhas', () => {
    const filas = [
      ['Tempo', 'Cena', 'Fala'],
      ['0:00', 'Plano aberto do escritório', 'Olá, pessoal! Hoje eu vou mostrar como editar um vídeo inteiro.'],
      ['0:12', 'Tela do computador', 'Primeiro, você envia a gravação e espera a transcrição.'],
      ['0:25', 'Close no rosto', 'No fim, é só exportar.'],
    ]
    expect(doPdf([folha(...filas.flatMap((f, k) => fila(100 + k * 60, ...f)))])).toEqual(filas)
  })
  it('dois parágrafos na primeira célula ficam nela', () => {
    const celula = (y: number, a: string[], b: string) => [...a.map((s, k) => t(s, 60, y + k * 24)), ...texto(b, 260, y, 275)]
    expect(doPdf([folha(...celula(100, ['Mídia'], 'Texto'), ...celula(140, ['Cena 1', 'praia.jpg'], FRASE), ...celula(220, ['logo.png'], 'Assine o canal.'))])).toEqual([
      ['Mídia', 'Texto'],
      ['Cena 1 praia.jpg', FRASE],
      ['logo.png', 'Assine o canal.'],
    ])
  })
  it('uma página em duas colunas é lida uma coluna depois da outra', () => {
    const esq = [...texto(FRASE, 60, 130, 220), ...texto('E uma frase curta.', 60, 280, 220)]
    const dir = [...texto(FRASE, 320, 130, 220), ...texto('O fim.', 320, 280, 220)]
    expect(doPdf([folha(t('Duas colunas', 60, 90, 20), ...esq, ...dir)])).toEqual(so('# Duas colunas', FRASE, 'E uma frase curta.', FRASE, 'O fim.'))
  })
  it('se o arquivo foi escrito fora de ordem, vale a posição na página', () => {
    const itens = ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito']
    const ps = itens.map((s, k) => t(s, 60 + (k % 2) * 4, 100 + k * 18))
    expect(doPdf([folha(...[7, 2, 5, 0, 3, 6, 1, 4].map((k) => ps[k]))]).flat()).toEqual(itens)
  })
})

describe('o que fica de fora', () => {
  it('o cabeçalho que se repete, o rodapé e o número da página', () => {
    const pg = (n: number, s: string) => folha(t('Agência Exemplo', 200, 30), ...texto(s, 60, 120), t('Página ' + n + ' de 2', 260, 810))
    expect(doPdf([pg(1, FRASE), pg(2, 'O fim.')])).toEqual(so(FRASE, 'O fim.'))
    expect(doPdf([folha(t('1', 300, 810), t('Preço', 60, 40), t('Garantia', 60, 58))])).toEqual(so('Preço', 'Garantia'))
  })
  it('uma página vazia', () => {
    expect(doPdf([folha(), folha(t('Preço', 60, 100))])).toEqual(so('Preço'))
  })
})

describe('da direita para a esquerda', () => {
  it('as letras soltas, desenhadas da esquerda para a direita, voltam à ordem de leitura', () => {
    // "السعر" e "من نحن": cada letra num pedaço, com a forma que ela tem na palavra
    const linha = (ls: string[], y: number) => {
      let x = 400
      return ls.map((s) => (s === ' ' ? ((x += 6), null) : ((x += 6), { s, x: x - 6, y, w: 6, h: 12 }))).filter((p) => !!p)
    }
    const pg = { ...folha(...linha(['ﺮ', 'ﻌ', 'ﺴ', 'ﻟ', 'ا'], 100), ...linha(['ﻦ', 'ﺤ', 'ﻧ', ' ', 'ﻦ', 'ﻣ'], 118)), rtl: true }
    expect(doPdf([pg])).toEqual(so('السعر', 'من نحن'))
  })
})
