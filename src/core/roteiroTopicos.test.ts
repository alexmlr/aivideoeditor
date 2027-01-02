import { describe, expect, it } from 'vitest'
import { fraseTexto, fraseTopicos, guiaRoteiro, infoRoteiro, jeitoDoRoteiro, palavras, parecerTopicos, resumoDoRoteiro, topicosDo } from './roteiroTopicos'
import type { PontoComparacao } from './validacao'

describe('reconhece uma lista de tópicos', () => {
  const TRES = ['Quem somos', 'Como funciona', 'Preço e garantia']
  it('com qualquer marca na frente, ou sem nenhuma', () => {
    for (const m of ['- ', '• ', '* ', '– ', '☐ ', '[ ] ', '- [x] ', '# ', '', '→ ']) expect(topicosDo(TRES.map((t) => m + t).join('\n')), m).toEqual(TRES)
    expect(topicosDo('1. Quem somos\n2. Como funciona\n3. Preço e garantia')).toEqual(TRES)
    expect(topicosDo('1) Quem somos\n2) Como funciona\n3) Preço e garantia')).toEqual(TRES)
    expect(topicosDo('1 - Quem somos\n2 - Como funciona\n3 - Preço e garantia')).toEqual(TRES)
    expect(topicosDo('a) Quem somos\nb) Como funciona\nc) Preço e garantia')).toEqual(TRES)
  })
  it('o título da lista, as linhas em branco, o ponto no fim e os repetidos saem', () => {
    expect(topicosDo('Tópicos do vídeo:\n\n- Quem somos;\n- Como funciona;\n\n- Preço e garantia.\n- quem somos')).toEqual(TRES)
    expect(topicosDo('Vídeo da loja nova\n- Quem somos\n- Como funciona\n- Preço e garantia')).toEqual(TRES)
    expect(topicosDo('Pauta\nQuem somos\nComo funciona\nPreço e garantia')).toEqual(TRES)
  })
  it('colados do Word, com a tabulação depois do ponto', () => {
    expect(topicosDo('•\tQuem somos\n•\tComo funciona\n•\tPreço e garantia')).toEqual(TRES)
    expect(topicosDo('1.\tQuem somos\n2.\tComo funciona\n3.\tPreço e garantia')).toEqual(TRES)
  })
  it('um título que só agrupa os de baixo não é um assunto', () => {
    expect(topicosDo('# Loja\n\n## Começo\n- Quem somos\n- Como funciona\n## Fim\n- Preço e garantia')).toEqual(TRES)
    expect(topicosDo('Começo:\n- Quem somos\n- Como funciona\nFim:\n- Preço e garantia')).toEqual(TRES)
    expect(topicosDo('# Loja nova\nQuem somos\nComo funciona\nPreço e garantia')).toEqual(TRES)
    // sem nada embaixo, ele é
    expect(topicosDo('## Quem somos\n## Como funciona\n## Preço e garantia')).toEqual(TRES)
    expect(topicosDo('# Quem somos\n- Nossa história\n# Como funciona\n# Preço e garantia')).toEqual(['Nossa história', 'Como funciona', 'Preço e garantia'])
  })
  it('numa linha só, separados por vírgula ou ponto e vírgula', () => {
    expect(topicosDo('quem somos, como funciona e preço')).toEqual(['quem somos', 'como funciona', 'preço'])
    expect(topicosDo('Tópicos: quem somos; como funciona; preço e garantia')).toEqual(['quem somos', 'como funciona', 'preço e garantia'])
  })
  it('em outros idiomas e escritas', () => {
    expect(topicosDo('- Who we are\n- How it works\n- Price')).toHaveLength(3)
    expect(topicosDo('• من نحن\n• كيف يعمل\n• السعر')).toHaveLength(3)
    expect(topicosDo('・自己紹介\n・使い方\n・価格')).toHaveLength(3)
  })
  it('um número ou um ano no começo não é marca', () => {
    expect(topicosDo('2026 foi um bom ano\n3 passos para vender\nPreço')).toEqual(['2026 foi um bom ano', '3 passos para vender', 'Preço'])
  })
})

describe('assuntos com uma explicação do lado', () => {
  it('valem, se todos têm o ponto ou o número na frente', () => {
    const itens = ['Quem somos e por que criamos a empresa em 2019, na garagem de casa, com três amigos e nenhum dinheiro', 'O que o produto faz', 'Preço', 'Garantia de sete dias para quem comprar pelo site, com o dinheiro de volta sem nenhuma pergunta']
    expect(topicosDo(itens.map((t, k) => k + 1 + '. ' + t).join('\n'))).toEqual(itens)
    expect(topicosDo(itens.join('\n'))).toBeNull()
  })
  it('falas com um ponto ou um travessão na frente continuam sendo falas', () => {
    expect(topicosDo('- Olá, pessoal!\n- Hoje eu vou falar do produto\n- Ele custa pouco')).toBeNull()
    expect(topicosDo('— Oi, tudo bem?\n— Tudo ótimo!\n— Então vamos começar.')).toBeNull()
  })
})

describe('o que não é uma lista de tópicos', () => {
  it('um texto para ler, mesmo curto ou quebrado em linhas', () => {
    for (const t of [
      '',
      'Preço',
      'Olá, pessoal! Hoje eu vou mostrar como editar um vídeo inteiro com inteligência artificial.',
      'Olá, pessoal, hoje vou falar de preço',
      'Olá, pessoal!\nHoje vamos falar de preço.\nVamos começar?',
      'Oi, gente\nHoje tem vídeo novo\nVamos falar de preço',
      'Hoje eu vou mostrar\ncomo editar um vídeo\nsem gastar nada\ne sem sair de casa',
      'Hoje eu vou mostrar como você pode\neditar um vídeo inteiro com a ajuda\nda inteligência artificial, sem sair\ndo navegador e sem instalar nada',
      '- Primeiro você envia a gravação, e a transcrição sai pronta em poucos minutos, sem nada para instalar.\n- Depois é só escolher os cortes, ver o resultado na hora e exportar o vídeo para onde você quiser.',
    ])
      expect(topicosDo(t), t).toBeNull()
  })
  it('um diálogo e uma tabela', () => {
    expect(topicosDo('Ana: Oi, tudo bem?\nJoão: Tudo, e você?\nAna: Vamos começar\nJoão: Vamos')).toBeNull()
    expect(topicosDo('Cena | Texto\n1 | Olá, pessoal\n2 | Preço')).toBeNull()
    expect(jeitoDoRoteiro('Cena | Texto\n1 | Olá, pessoal\n2 | Preço')).toEqual({ tipo: 'tabela', n: 3 })
  })
})

describe('o que aparece na tela sobre o roteiro', () => {
  it('conta os tópicos, as palavras ou as linhas', () => {
    expect(infoRoteiro('- A casa\n- O preço')).toBe('2 tópicos')
    expect(infoRoteiro('Olá, pessoal! Vamos lá.', 'fala.docx')).toBe('fala.docx · 4 palavras')
    expect(infoRoteiro('Oi!')).toBe('1 palavra')
    expect(infoRoteiro('  ')).toBe('')
    expect(palavras('自己紹介です')).toBe(3)
  })
})

describe('o pedido', () => {
  it('ensina a ler qualquer formato e, na lista, diz quantos assuntos são', () => {
    const t = guiaRoteiro('- Preço\n- Garantia\n- Entrega')
    expect(t).toMatch(/^Roteiro planejado \(compare com a gravação, como pedido em "comparacao"\)/)
    expect(t).toContain('são estes 3, e em "roteiro" vai o texto de um deles por item:\n1. Preço\n2. Garantia\n3. Entrega\n\n')
    expect(t.endsWith('\n\nO roteiro:\n- Preço\n- Garantia\n- Entrega')).toBe(true)
    expect(guiaRoteiro('Olá, pessoal! Hoje vamos falar de preço.')).not.toContain('parece uma lista')
  })
  it('um roteiro enorme vai só até o limite', () => {
    const t = guiaRoteiro('a'.repeat(90000))
    expect(t.length - t.indexOf('O roteiro:')).toBe(60000 + 'O roteiro:\n'.length)
  })
})

describe('o parecer dos tópicos', () => {
  const p = (tipo: PontoComparacao['tipo'], roteiro: string, explicacao = 'x'): PontoComparacao => ({ tipo, trecho: 1, roteiro, gravado: '', explicacao })
  const ts = ['Quem somos', 'Preço', 'Garantia de 2 anos', 'Entrega']
  const st = (cs: PontoComparacao[], t = ts) => parecerTopicos(t, cs).topicos.map((x) => x.st)
  it('o que a IA não aponta foi falado', () => {
    expect(st([])).toEqual(['falou', 'falou', 'falou', 'falou'])
    expect(st([p('a_mais', '')])).toEqual(['falou', 'falou', 'falou', 'falou'])
  })
  it('acha o assunto escrito igual, com a marca da lista ou um pouco diferente', () => {
    expect(st([p('faltou', '2. PREÇO.'), p('diverge', 'Garantia (2 anos)')])).toEqual(['falou', 'faltou', 'parte', 'falou'])
    expect(parecerTopicos(ts, [p('faltou', 'Entrega', 'Não apareceu.')]).topicos[3]).toMatchObject({ t: 'Entrega', pontos: [{ explicacao: 'Não apareceu.' }] })
  })
  it('dois assuntos num item só valem para os dois; faltou vale mais que pela metade', () => {
    expect(st([p('faltou', 'Preço e entrega')])).toEqual(['falou', 'faltou', 'falou', 'faltou'])
    for (const cs of [[p('diverge', 'Preço'), p('faltou', 'Preço')], [p('faltou', 'Preço'), p('diverge', 'Preço')]]) {
      expect(st(cs)).toEqual(['falou', 'faltou', 'falou', 'falou'])
      expect(parecerTopicos(ts, cs).topicos[1].pontos).toEqual(cs)
    }
  })
  it('um assunto que está no nome de outro não se confunde com ele', () => {
    expect(st([p('faltou', 'Fim: garantia estendida')], ['Garantia', 'Garantia estendida', 'Preço'])).toEqual(['falou', 'faltou', 'falou'])
    expect(st([p('faltou', 'Garantia')], ['Garantia', 'Garantia estendida', 'Preço'])).toEqual(['faltou', 'falou', 'falou'])
  })
  it('o que não é sobre nenhum deles vem à parte', () => {
    const cs = [p('faltou', 'Um convite para o canal'), p('a_mais', ''), p('diverge', '')]
    expect(st(cs)).toEqual(['falou', 'falou', 'falou', 'falou'])
    expect(parecerTopicos(ts, cs).soltos).toEqual(cs)
  })
  it('em outra escrita', () => {
    expect(st([p('faltou', '• السعر')], ['من نحن', 'السعر'])).toEqual(['falou', 'faltou'])
  })
  it('numa frase', () => {
    const f = (...cs: PontoComparacao[]) => fraseTopicos(parecerTopicos(ts, cs))
    expect(f()).toBe('Todos os 4 assuntos foram falados')
    expect(f(p('faltou', 'Preço'))).toBe('3 dos 4 assuntos foram falados')
    expect(f(p('faltou', 'Preço'), p('faltou', 'Entrega'), p('diverge', 'Quem somos'))).toBe('1 dos 4 assuntos foi falado')
    expect(f(p('faltou', 'Preço e entrega'), p('faltou', 'Quem somos'), p('faltou', 'Garantia de 2 anos'))).toBe('Nenhum dos 4 assuntos foi falado')
    expect(f(p('faltou', 'Preço e entrega'), p('faltou', 'Quem somos'), p('diverge', 'Garantia de 2 anos'))).toBe('Nenhum dos 4 assuntos foi falado por inteiro')
    expect(fraseTexto(0, 0, 0)).toBe('Tudo o que estava no roteiro foi dito')
    expect(fraseTexto(3, 2, 1)).toBe('3 partes ficaram de fora, 2 trechos saíram diferentes e 1 não estava no roteiro')
    expect(fraseTexto(1, 0, 2)).toBe('1 parte ficou de fora e 2 não estavam no roteiro')
    expect(fraseTexto(0, 1, 0)).toBe('1 trecho saiu diferente')
  })
  it('em poucas palavras, quando a decupagem acaba', () => {
    const lista = ts.map((t) => '- ' + t).join('\n')
    expect(resumoDoRoteiro(lista, [p('faltou', 'Preço')])).toBe('3 de 4 assuntos do roteiro')
    expect(resumoDoRoteiro('Olá, pessoal! Hoje eu vou mostrar como funciona a garantia de dois anos.', [p('faltou', 'dois anos')])).toBe('1 ponto do roteiro')
    expect(resumoDoRoteiro('Olá, pessoal! Hoje eu vou mostrar como funciona a garantia de dois anos.', [])).toBe('0 pontos do roteiro')
  })
})
