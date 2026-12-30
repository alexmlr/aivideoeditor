import { describe, expect, it } from 'vitest'
import { COLA, daDireita, ENTRE_PALAVRAS, escreverValor, letrasDe, numerosBR, numerosNo, ordemNaTela, pontuacao, pontuacaoDe, prenderDirecao, separar } from './escritas'

const partes = (t: string, id: string) => separar(t, id).split(COLA)

describe('as letras de uma palavra', () => {
  it('separa letra por letra onde dá', () => {
    expect(letrasDe('Zivo')).toEqual(['Z', 'i', 'v', 'o'])
    expect(letrasDe('ação')).toEqual(['a', 'ç', 'ã', 'o'])
    expect(letrasDe('動画')).toEqual(['動', '画'])
    expect(letrasDe('Видео')).toHaveLength(5)
  })
  it('não separa o que se desenha junto', () => {
    expect(letrasDe('مرحبا')).toEqual(['مرحبا'])
    expect(letrasDe('שלום')).toEqual(['שלום'])
    // (o hindi e o tailandês têm sinais que ficam em cima ou embaixo da letra)
    expect(letrasDe('की')).toEqual(['की'])
    expect(letrasDe('ที่นี่')).toEqual(['ที่', 'นี่'])
    expect(letrasDe('é'.normalize('NFD'))).toHaveLength(1)
    for (const s of ['नमस्ते', 'สวัสดี', 'Việt']) expect(letrasDe(s).join('')).toBe(s)
  })
})

describe('da direita para a esquerda', () => {
  const tela = (t: string) => {
    const ps = prenderDirecao(t.split(' '))
    return ordemNaTela(ps).map((i) => ps[i].replaceAll('\u200f', ''))
  }
  it('a primeira palavra fica na direita', () => {
    expect(tela('אחת שתיים שלוש')).toEqual(['שלוש', 'שתיים', 'אחת'])
  })
  it('um nome em letras latinas não se inverte, nem o número que vem com ele', () => {
    expect(tela('שלום Zivo Studio 15 היום')).toEqual(['היום', 'Zivo', 'Studio', '15', 'שלום'])
    expect(tela('ב 2026 היום')).toEqual(['היום', '2026', 'ב'])
  })
  it('prende a direção para a pontuação cair do lado certo', () => {
    expect(prenderDirecao(['שלום!', 'Zivo', '15', '!אז'])).toEqual(['\u200fשלום!\u200f', 'Zivo', '15', '\u200f!אז\u200f'])
    expect(daDireita('\u200f2026\u200f')).toBe(true)
    // (com a direção presa, a palavra anda inteira)
    expect(letrasDe('\u200f2026\u200f')).toHaveLength(1)
  })
  it('sem árabe nem hebraico, nada muda', () => {
    expect(ordemNaTela(['um', 'dois', 'três'])).toEqual([0, 1, 2])
  })
})

describe('idiomas sem espaço', () => {
  it('marca onde as palavras acabam, sem mudar o texto', () => {
    for (const [t, id] of [['動画の最初の3秒がすべてです。', 'ja'], ['视频的前三秒决定一切。', 'zh'], ['สามวินาทีแรกสำคัญที่สุด', 'th']]) {
      const s = separar(t, id)
      expect(s.replaceAll(COLA, '')).toBe(t)
      expect(s.split(COLA).length).toBeGreaterThan(2)
    }
  })
  it('a terminação e a pontuação ficam com a palavra de trás', () => {
    const ps = partes('動画が大事です。', 'ja')
    expect(ps[0]).toBe('動画が')
    expect(ps.at(-1)).toMatch(/です。$/)
    for (const p of [...ps, ...partes('これは「最高」の動画!', 'ja'), ...partes('你好,世界!', 'zh')]) expect(p).not.toMatch(/^[。、!?,」]/)
    expect(partes('これは「最高」の動画', 'ja').some((p) => p.startsWith('「最高」'))).toBe(true)
  })
  it('no japonês, a linha não quebra entre o ideograma e a terminação dele', () => {
    const ps = partes('すべてが変わった日', 'ja')
    expect(ps).toContain('変わった')
    expect(ps.at(-1)).toBe('日')
    for (const t of ['誰も買わない', '次に始まる話', '毎日続ける方法', 'バズった動画']) for (const [i, p] of partes(t, 'ja').entries()) if (i) expect(p, t).not.toMatch(/^[\u3041-\u309f]/)
    // (o que é longo demais ainda pode quebrar)
    for (const p of partes('見つけられなかったのかもしれませんでした', 'ja')) expect([...p].length).toBeLessThan(20)
  })
  it('o número fica com a unidade dele', () => {
    expect(partes('毎月3つの動画', 'ja')).toContain('3つの')
    expect(partes('2026年の目標', 'ja')[0]).toMatch(/^2026年/)
  })
  it('o destaque vira uma palavra à parte, com a pontuação junto', () => {
    const ps = partes('最初の*3秒*が大事', 'ja')
    expect(ps.some((p) => p.startsWith('*'))).toBe(true)
    expect(partes('それは*大事*。', 'ja').at(-1)).toBe('*大事*。')
    expect(separar('5 * 3', 'ja').replaceAll(COLA, '')).toBe('5 * 3')
  })
  it('guarda as quebras de linha e os espaços', () => {
    expect(separar('一行目\n二行目', 'ja').replaceAll(COLA, '')).toBe('一行目\n二行目')
    expect(separar('YouTube の動画', 'ja').split(ENTRE_PALAVRAS)[0]).toBe('YouTube')
  })
  it('nos outros idiomas, o texto fica como está', () => {
    expect(separar('The first 3 seconds', 'en')).toBe('The first 3 seconds')
  })
})

describe('os números de cada idioma', () => {
  it('sabe o que separa os milhares e os centavos', () => {
    expect(pontuacao('en')).toEqual({ mil: ',', dec: '.' })
    // (o espanhol é o da América Latina, como vai no pedido)
    expect(pontuacao('es')).toEqual({ mil: ',', dec: '.' })
    expect(pontuacao('de')).toEqual({ mil: '.', dec: ',' })
    expect(pontuacao('fr').dec).toBe(',')
  })
  it('passa os números do Brasil para o idioma', () => {
    expect(numerosNo('R$ 1.250,50', 'en')).toBe('R$ 1,250.50')
    expect(numerosNo('1.250.000 pessoas', 'en')).toBe('1,250,000 pessoas')
    expect(numerosNo('2,5x', 'en')).toBe('2.5x')
    expect(numerosNo('R$ 1.250,50', 'es')).toBe('R$ 1,250.50')
    expect(numerosNo('R$ 1.250,50', 'de')).toBe('R$ 1.250,50')
    expect(numerosNo('1.250', 'fr')).toMatch(/^1\s250$/)
    // (o que não é número com separador fica igual)
    for (const s of ['85%', '2026', '12/05/2026', '10:30', '3.5', '1.2.3']) expect(numerosNo(s, 'en'), s).toBe(s)
    // (o árabe e o hindi também em algarismos de sempre)
    expect(numerosNo('1.250', 'ar')).toBe('1,250')
    expect(escreverValor(1234567, 0, true, 'hi')).toBe('12,34,567')
  })
  it('e o caminho de volta, para o desenho ler o valor', () => {
    expect(numerosBR('$1,250.50 a month', 'en')).toBe('$1.250,50 a month')
    expect(numerosBR('1,250', 'en')).toBe('1.250')
    expect(numerosBR('2.5M', 'en')).toBe('2,5M')
    expect(numerosBR('12,34,567', 'hi')).toBe('1.234.567')
    expect(numerosBR('85%', 'en')).toBe('85%')
    expect(numerosBR('R$ 10.2 mil', 'es')).toBe('R$ 10,2 mil')
    for (const id of ['en', 'es', 'fr', 'de', 'ja', 'pt-PT', 'ru', 'ar', 'hi', 'pl'])
      for (const s of ['1.250', '1.250,50', '12.345.678', '2,5', '97', 'R$ 48.000']) expect(numerosBR(numerosNo(s, id), id), id + ' ' + s).toBe(s)
  })
  it('um texto escrito com a pontuação do outro lugar é lido e repetido como está', () => {
    const [brasil, eua] = [{ mil: '.', dec: ',' }, { mil: ',', dec: '.' }]
    for (const [s, id, p, v, casas, mil] of [
      ['R$ 10,2 mil', 'es', brasil, 10.2, 1, false],
      ['R$ 10.2 mil', 'es', eua, 10.2, 1, false],
      ['1.250,50', 'en', brasil, 1250.5, 2, true],
      ['1,250.50', 'en', eua, 1250.5, 2, true],
      ['1.250.000', 'en', brasil, 1250000, 0, true],
      ['1,250', 'es', eua, 1250, 0, true],
      ['2.5x', 'de', eua, 2.5, 1, false],
      ['1.250', 'de', brasil, 1250, 0, true],
      ['1,250.50', 'fr', eua, 1250.5, 2, true],
    ] as const) {
      expect(pontuacaoDe(s, id), id + ' ' + s).toEqual(p)
      const escrito = escreverValor(v, casas, mil, id, pontuacaoDe(s, id))
      expect(s, id + ' ' + escrito).toContain(escrito)
      expect(numerosBR(s, id), id + ' ' + s).toContain(escreverValor(v, casas, mil, 'de'))
    }
    // (sem separador nenhum, vale a do idioma)
    expect(pontuacaoDe('85%', 'en')).toEqual(eua)
    expect(pontuacaoDe('sem número', 'de')).toEqual(brasil)
  })
})
