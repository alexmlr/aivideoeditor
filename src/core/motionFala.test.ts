import { describe, expect, it } from 'vitest'
import { MO_SAI, chaveDito, moAplicarAuto, moAplicarPedidos, moPedidosIA, semMarca, type Campos, type Motion, type TplId } from './motion'
import { acertarNaFala, acertarNovos, acompanha, ditoDoMotion, palavraDita } from './motionFala'
import { src2ed } from './trechos'
import type { Fala, Intervalo } from './tipos'

/** Um roteiro falado a uma palavra por meio segundo; entre as falas, 1 s de pausa. "[...]" = palavra cortada. */
function falado(...falas: string[]) {
  let t = 10
  const items: Fala[] = falas.map((txt, uid) => {
    const words = txt.split(' ').map((p) => {
      const cut = /^\[.*\]$/.test(p)
      const w = { t: p.replace(/[[\]]/g, ''), s: t, e: t + 0.4, cut }
      t += 0.5
      return w
    })
    t += 1
    return { type: 'row', uid, cut: false, words, start: words[0].s, end: words[words.length - 1].e, t: txt.replace(/[[\]]/g, '') }
  })
  // só ficam as palavras mantidas
  const ranges: Intervalo[] = []
  let acc = 0
  for (const it of items) {
    let r: Intervalo | null = null
    for (const w of it.words!) {
      if (w.cut) r = null
      else if (r) {
        acc += w.s + 0.5 - r.e
        r.e = w.s + 0.5
      } else {
        ranges.push((r = { s: w.s, e: w.s + 0.5, he: false, acc }))
        acc += 0.5
      }
    }
  }
  return { items, ranges, edDur: acc }
}
const mo = (tpl: TplId, campos: Campos, srcT = 10, dur = 12, mais: Partial<Motion> = {}): Motion => ({ id: 'm', tpl, campos, srcT, dur, ...mais })
/** A hora da primeira palavra de cada linha. */
const horas = (m: Motion, f: ReturnType<typeof falado>) => {
  const d = ditoDoMotion(m, f)
  return (linha: string) => d?.[chaveDito(linha)]?.[0]
}

describe('cada linha entra quando é dita', () => {
  const f = falado('Antes de gravar você precisa testar o áudio, depois limpar a lente e por fim escrever o roteiro inteiro')
  it('uma lista: o título com o motion e cada item na hora dele', () => {
    const h = horas(mo('ls', { titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente\nEscreva o roteiro' }), f)
    expect(h('Antes de gravar')).toBe(0)
    // testar é dito em 2,5 s, limpar em 4,5 s e escrever em 7,5 s; com 0,08 s de folga
    expect(h('Teste o áudio')).toBeCloseTo(2.42, 2)
    expect(h('Limpe a lente')).toBeCloseTo(4.42, 2)
    expect(h('Escreva o roteiro')).toBeCloseTo(7.42, 2)
  })
  it('cada palavra da frase na hora dela', () => {
    const d = ditoDoMotion(mo('hl', { texto: 'Você precisa *testar* o áudio' }, 11.5), f)!
    expect(d['Você precisa testar o áudio']).toEqual([0, 0.42, 0.92, 1.42, 1.92])
  })
  it('um item que a pessoa disse com outras palavras fica entre os vizinhos', () => {
    const h = horas(mo('ls', { titulo: 'x', itens: 'Teste o áudio\nCuide da câmera\nEscreva o roteiro' }), f)
    const [a, b, c] = ['Teste o áudio', 'Cuide da câmera', 'Escreva o roteiro'].map((l) => h(l)!)
    expect(a).toBeLessThan(b)
    expect(b).toBeLessThan(c)
    expect(b).toBeCloseTo((a + c) / 2, 1)
  })
  it('o que vem embaixo nunca entra antes do que vem em cima, a não ser no ranking', () => {
    const g = falado('Em terceiro lugar entrevistas, em segundo os tutoriais e em primeiro os bastidores de cada gravação')
    const itens = 'Bastidores\nTutoriais\nEntrevistas'
    const l = horas(mo('ls', { titulo: '', itens }), g)
    expect(l('Bastidores')!).toBeLessThanOrEqual(l('Tutoriais')!)
    expect(l('Tutoriais')!).toBeLessThanOrEqual(l('Entrevistas')!)
    const r = horas(mo('rk', { titulo: 'Os mais vistos', itens }), g)
    expect(r('Entrevistas')!).toBeLessThan(r('Tutoriais')!)
    expect(r('Tutoriais')!).toBeLessThan(r('Bastidores')!)
  })
  it('na comparação, o segundo lado só entra quando é dito', () => {
    const g = falado('Antes era postar sem plano nenhum e hoje depois de tudo é um tema por semana')
    const h = horas(mo('vs', { rotulo: 'Antes', texto: 'Postar sem plano', rotulo2: 'Depois', texto2: 'Um tema por semana' }), g)
    expect(h('Antes')).toBe(0)
    expect(h('Postar sem plano')).toBeCloseTo(0.92, 2)
    expect(h('Depois')!).toBeGreaterThan(3)
    expect(h('Depois')!).toBeLessThanOrEqual(h('Um tema por semana')!)
  })
  it('as duas partes de "2019: Primeiro vídeo" e a mensagem sem o ">"', () => {
    const g = falado('Em dois mil e dezenove saiu o primeiro vídeo, e em 2022 chegaram cem mil inscritos')
    const d = ditoDoMotion(mo('lt', { titulo: '', itens: '2019: Primeiro vídeo\n2022: 100 mil inscritos' }), g)!
    expect(d['2019'][0]).toBeCloseTo(0.42, 2)
    expect(d['Primeiro vídeo'][0]).toBeCloseTo(3.42, 2)
    expect(d['100 mil inscritos'][0]).toBeCloseTo(6.42, 2)
    const c = ditoDoMotion(mo('ch', { itens: '> Quanto custa\nTe mando agora' }, 11), falado('A pessoa perguntou quanto custa e eu disse te mando agora mesmo'))!
    expect(c['Quanto custa'][0]).toBeCloseTo(0.42, 2)
  })
})

describe('o motion feito do zero', () => {
  const f = falado('Grave perto da janela porque a luz do dia deixa o vídeo mais bonito')
  it('só o que é dito acompanha a fala: o resto entra na hora do desenho', () => {
    // ("dia" é dito ali, mas o rótulo não é: uma palavra igual por acaso não o segura)
    const d = ditoDoMotion(mo('lv', { t1: 'Dica do dia', t2: 'Perto da janela', t3: '@seucanal' }), f)!
    expect(Object.keys(d)).toEqual(['Perto da janela'])
  })
  it('um texto de cima dito depois não segura o de baixo', () => {
    const h = horas(mo('lv', { t1: 'Vídeo mais bonito', t2: 'Perto da janela' }), f)
    expect(h('Perto da janela')).toBeCloseTo(0.42, 2)
    expect(h('Vídeo mais bonito')).toBeCloseTo(5.42, 2)
  })
  it('nada dele é dito ali, ou a pessoa pediu: entra tudo como foi desenhado', () => {
    expect(ditoDoMotion(mo('lv', { t1: 'Episódio', t2: '@seucanal' }), f)).toBeNull()
    expect(ditoDoMotion(mo('lv', { t1: 'Vídeo mais bonito' }, 10, 12, { naFala: false }), f)).toBeNull()
  })
})

describe('os números', () => {
  const casos: [string, string][] = [
    ['85%', 'oitenta e cinco por cento'],
    ['R$ 97', 'noventa e sete reais'],
    ['12 mil', 'doze mil'],
    ['1.500', 'mil e quinhentos'],
    ['2,5 milhões', '2,5 milhões'],
    ['2019', 'dois mil e dezenove'],
    ['50%', 'metade'],
    ['3x', 'três'],
  ]
  it.each(casos)('%s é achado em "%s"', (numero, dito) => {
    const f = falado('Olha só que coisa boa ' + dito + ' disso tudo aqui')
    const d = ditoDoMotion(mo('nb', { numero, legenda: '' }, 12, 9), f)
    expect(d?.[numero]?.at(-1)).toBeCloseTo(0.42, 2)
  })
  it('números vizinhos não se somam', () => {
    const d = ditoDoMotion(mo('gb', { titulo: '', itens: 'Loja: 2\nSite: 3\nRedes: 40' }), falado('A loja fez dois, três foram do site e quarenta das redes'))!
    expect(d['2'][0]).toBeCloseTo(1.42, 2)
    expect(d['40'][0]).toBeGreaterThan(3)
  })
})

describe('os números que contam e os preços', () => {
  it('o número que sobe contando chega ao valor antes de o motion sair', () => {
    const f = falado('Nas vendas a loja da praia fez 40 e a do centro fez 85')
    // a loja do centro é dita em 5 s, e o motion acaba em 5,5 s
    const campos = { titulo: 'Vendas', itens: 'Praia: 40\nCentro: 85' }
    const lista = horas(mo('ls', campos, 10, 5.5), f)('Centro: 85')!
    const barras = horas(mo('gb', campos, 10, 5.5), f)('Centro: 85')!
    expect(barras).toBeLessThan(lista)
    expect(barras).toBeLessThan(5.5 - MO_SAI - 1)
  })
  it('o preço de hoje não espera pelo antigo, dito depois dele', () => {
    const f = falado('Hoje ele sai por 97 reais e antes custava 197 reais na loja')
    const h = horas(mo('pr', { rotulo: 'Oferta', texto: 'R$ 197', numero: 'R$ 97', legenda: '' }), f)
    expect(h('R$ 97')).toBeLessThan(3)
    expect(h('R$ 197')).toBeGreaterThan(4)
  })
})

describe('quando ele entra de uma vez', () => {
  const f = falado('A primeira coisa é a clareza de quem fala', 'E a segunda é a constância de quem publica toda semana')
  it('a pessoa pediu, o tipo não acompanha, nada dele é dito ali ou tudo já foi dito', () => {
    const m = mo('hl', { texto: 'A constância de quem publica' }, 17, 6)
    expect(ditoDoMotion(m, f)).not.toBeNull()
    expect(ditoDoMotion({ ...m, naFala: false }, f)).toBeNull()
    expect(ditoDoMotion({ ...m, tpl: 'let', campos: { texto: 'Constância' } }, f)).toBeNull()
    expect(ditoDoMotion({ ...m, campos: { texto: 'Obrigado por assistir' } }, f)).toBeNull()
    expect(ditoDoMotion({ ...m, campos: { texto: 'A primeira coisa' }, srcT: 13.5 }, f)).toBeNull()
    expect([acompanha('let'), acompanha('bt'), acompanha('ct'), acompanha('ls')]).toEqual([false, false, false, true])
  })
  it('sem palavras com tempo, também', () => {
    expect(ditoDoMotion(mo('hl', { texto: 'A constância' }), { ...f, items: f.items.map((i) => ({ ...i, words: undefined })) })).toBeNull()
  })
  it('puxado para bem antes da fala, a primeira linha não deixa a tela vazia', () => {
    const h = horas(mo('ls', { titulo: '', itens: 'Constância\nPublica toda semana' }, 10, 14), f)
    expect(h('Constância')).toBe(0)
    expect(h('Publica toda semana')!).toBeGreaterThan(5)
  })
  it('a linha de cima que entrou com o motion não segura a de baixo', () => {
    // o título resume o que só é dito no fim: ele abre a cena, e o texto de apoio entra na hora dele, e não depois do título
    const f = falado('Para a receita dar certo quando o molho ferver na panela desligue o fogo')
    const marcas = { diz: { 'Fogo desligado': 15.5, 'Quando o molho ferver': 12.5 } }
    const h = horas(mo('xh', { titulo: 'Fogo *desligado*', texto: 'Quando o molho ferver' }, 10, 7, marcas), f)
    expect(h('Fogo desligado')).toBe(0)
    expect(h('Quando o molho ferver')).toBeCloseTo(2.42, 2)
    // a que não foi achada na fala continua depois dele
    const g = horas(mo('xh', { titulo: 'Fogo *desligado*', texto: 'Ponto perfeito' }, 10, 7, { diz: { 'Fogo desligado': 15.5 } }), f)
    expect(g('Fogo desligado')).toBe(0)
    expect(g('Ponto perfeito')!).toBeGreaterThan(5)
  })
})

describe('o corte e a duração', () => {
  it('a hora é a do vídeo editado, e a palavra cortada não conta', () => {
    const f = falado('O áudio [ruim] [é] [áudio] ruim espanta quem assiste')
    const d = ditoDoMotion(mo('hl', { texto: 'Áudio ruim espanta' }, 10, 6), f)!
    expect(d['Áudio ruim espanta']).toEqual([0.42, 0.92, 1.42])
  })
  it('tudo já está na tela antes de o motion sair', () => {
    const f = falado('Primeiro a ideia e depois de um tempo o roteiro e bem mais tarde a gravação e só no fim a edição')
    const m = mo('et', { titulo: 'Do zero ao vídeo', itens: 'Ideia\nRoteiro\nGravação\nEdição' }, 10, 5)
    const d = ditoDoMotion(m, f)!
    expect(d['Edição'][0]).toBeCloseTo(5 - MO_SAI - 0.55, 2)
    for (const l of Object.values(d)) for (const t of l) expect(t).toBeLessThanOrEqual(5 - MO_SAI - 0.54)
  })
})

describe('as marcas da IA', () => {
  const f = falado('Eu sempre falo que a gente retorna em um dia no máximo e que o preço é o mesmo para todo mundo')
  it('separam o texto da tela das palavras da fala; o @ de um perfil fica', () => {
    expect(semMarca('Responda em 1 dia @ a gente retorna')).toEqual({ s: 'Responda em 1 dia', onde: 'a gente retorna' })
    expect(semMarca('@ana.lima @ sou a Ana')).toEqual({ s: '@ana.lima', onde: 'sou a Ana' })
    expect(semMarca('Loja @')).toEqual({ s: 'Loja', onde: '' })
    expect(semMarca('@ana.lima')).toEqual({ s: '@ana.lima', onde: '' })
  })
  const resposta = { fala: 0, trecho: 'a gente retorna', template: 'ck', titulo: 'Combinados', itens: 'Agilidade @ a gente retorna em\nTransparência @ o preço é o' }
  let n = 0
  const aplicar = (r: Record<string, unknown>) => moAplicarAuto(f.items, [], [r], f.ranges, f.edDur, () => 'm' + n++)[0]
  it('saem do texto e valem onde a pessoa disse outra coisa', () => {
    const m = aplicar(resposta)
    expect(m.campos).toEqual({ titulo: 'Combinados', itens: 'Agilidade\nTransparência' })
    // "a gente retorna" é dito em 12 s e "o preço", em 17 s
    expect(m.diz).toEqual({ Agilidade: 12, Transparência: 17 })
    const h = horas({ ...m, dur: 9 }, f)
    expect(h('Agilidade')).toBe(0)
    expect(h('Transparência')).toBeCloseTo(4.92, 2)
  })
  // o problema 10,5 · gravam 13 · pouco 13,5 · "é que no fim" 14 · esquecem 17,5 · revisar 18,5
  const g = falado('O problema não é que elas gravam pouco é que no fim das contas elas esquecem de revisar o texto')
  const comparar = (texto: string, texto2: string) =>
    moAplicarAuto(g.items, [], [{ fala: 0, trecho: 'O problema não é', template: 'vs', rotulo: 'Parece', texto, rotulo2: 'Na verdade', texto2 }], g.ranges, g.edDur, () => 'v')[0]
  it('a primeira palavra da linha também espera a hora dela, mesmo com a marca bem antes', () => {
    const m = comparar('Gravar pouco @ O problema não é', 'Esquecer de revisar @ é que no fim')
    expect(m.diz).toEqual({ 'Gravar pouco': 10, 'Esquecer de revisar': 14 })
    const d = ditoDoMotion({ ...m, dur: 12 }, g)!
    expect(d['Gravar pouco']).toEqual([2.92, 3.42])
    expect(d['Esquecer de revisar']).toEqual([7.42, 7.92, 8.42])
  })
  it('a que a pessoa não diz entra na marca, sem esperar pelas outras', () => {
    const d = ditoDoMotion({ ...comparar('Gravar pouco @ O problema não é', 'Priorize revisar @ é que no fim'), dur: 12 }, g)!
    expect(d['Priorize revisar']).toEqual([3.92, 8.42])
  })
  it('o nome do segundo lado, que ninguém diz, entra quando a pessoa começa a falar dele', () => {
    const h = horas({ ...comparar('Gravar pouco @ O problema não é', 'Esquecer de revisar @ é que no fim'), dur: 12 }, g)
    expect(h('Parece')).toBe(0)
    expect(h('Na verdade')).toBeCloseTo(3.92, 2)
    // sem a marca, só com o que vem embaixo dele
    expect(horas({ ...comparar('Gravar pouco', 'Esquecer de revisar'), dur: 12 }, g)('Na verdade')).toBeCloseTo(7.42, 2)
  })
  it('também nos motions das falas marcadas', () => {
    const peds = moPedidosIA(f.items, [{ uid: 0, sel: [4, 5, 6, 7, 8, 9], dur: null, tpl: 'hl' }], f.ranges, f.edDur)
    const [m] = moAplicarPedidos(f.items, peds, [{ pedido: 0, texto: 'Resposta rápida @ retorna em um dia', destaque: 'rápida' }], () => 'x')
    expect(m).toMatchObject({ campos: { texto: 'Resposta rápida', destaque: 'rápida' }, diz: { 'Resposta rápida': 13 } })
  })
  it('sem marca nenhuma, nada muda', () => {
    const m = aplicar({ ...resposta, itens: 'Agilidade\nTransparência' })
    expect(m).not.toHaveProperty('diz')
    expect(m.campos.itens).toBe('Agilidade\nTransparência')
  })
  it('a que não está na fala é ignorada', () => {
    const m = aplicar({ ...resposta, itens: 'Agilidade @ isso ninguém falou\nTransparência @ o preço é' })
    expect(m.diz).toEqual({ Transparência: 17 })
  })
})

describe('a palavra do Lettering na fala', () => {
  const qual = (texto: string, frase: string, ix?: number[]) => {
    const it = falado(frase).items[0]
    return palavraDita(texto, it, ix ?? it.words!.map((_, i) => i))
  }
  it('é a palavra igual; sem ela, uma da mesma raiz', () => {
    expect(qual('Posicionamento', 'quem posiciona bem ganha: posicionamento é tudo')).toBe(4)
    expect(qual('POSTAR', 'quem está postando todo dia cresce')).toBe(2)
  })
  it('só entre as palavras marcadas, e o número também quando é dito por extenso', () => {
    expect(qual('marca', 'a marca certa cuida da marca', [3, 4, 5])).toBe(5)
    expect(qual('85%', 'são oitenta e cinco por cento das pessoas')).toBe(1)
  })
  it('o que não é dito ali não tem lugar', () => {
    expect(qual('Autoridade', 'quem posta todo dia cresce')).toBeNull()
    expect(qual('', 'quem posta todo dia cresce')).toBeNull()
  })
})

describe('o motion novo no lugar exato', () => {
  const f = falado('Aí vem um erro muito comum que é tentar falar sobre tudo ao mesmo tempo sem escolher um assunto', 'Escolha um tema e fique nele')
  const x = (T: number) => src2ed(f.ranges, f.edDur, T)
  it('começa quando o que ele mostra começa a ser dito, mesmo um pouco antes do ponto citado', () => {
    // a IA citou "tentar falar sobre tudo" (14 s), mas o título é dito antes ("erro", 11,5 s)
    const a = acertarNaFala(mo('al', { titulo: 'Erro comum', texto: 'Tentar falar sobre tudo' }, 14, 4.5), f, 0, f.edDur)
    expect(a.srcT).toBeCloseTo(11.5, 1)
    // e fica até a última palavra ser dita e lida
    expect(a.dur).toBeGreaterThan(5)
    // sem espaço antes dele, o começo fica
    expect(acertarNaFala(mo('al', { titulo: 'Erro comum', texto: 'Tentar falar sobre tudo' }, 14, 4.5), f, 4, f.edDur).srcT).toBe(14)
  })
  it('espera a introdução passar, e o título que não é dito entra um pouco antes', () => {
    const m = mo('hl', { texto: 'Falar sobre tudo' }, 10, 8)
    expect(acertarNaFala(m, f, 0, f.edDur).srcT).toBeCloseTo(14.5, 1)
    const c = acertarNaFala({ ...m, tpl: 'cx', campos: { titulo: 'Cuidado', texto: 'Falar sobre tudo' } }, f, 0, f.edDur)
    expect(c.srcT).toBeCloseTo(14, 1)
  })
  it('o Lettering entra na palavra dele', () => {
    expect(acertarNaFala(mo('let', { texto: 'Assunto' }, 14, 6), f, 0, f.edDur).srcT).toBeCloseTo(19, 1)
  })
  it('não passa do limite, e o item que não caberia sai da lista', () => {
    const m = mo('ck', { titulo: 'Erros', itens: 'Falar sobre tudo\nAo mesmo tempo\nSem escolher um assunto' }, 14, 4)
    const inteiro = acertarNaFala(m, f, 0, f.edDur)
    expect(inteiro.campos.itens.split('\n')).toHaveLength(3)
    const curto = acertarNaFala(m, f, 0, x(17.2))
    expect(x(curto.srcT) + curto.dur).toBeLessThanOrEqual(x(17.2) + 0.01)
    expect(curto.campos.itens).toBe('Falar sobre tudo\nAo mesmo tempo')
  })
  it('uma leva não se sobrepõe, nem passa por cima dos que já estavam', () => {
    const novos = [mo('al', { titulo: 'Erro comum', texto: 'Tentar falar sobre tudo' }, 14, 4.5, { id: 'a' }), mo('hl', { texto: 'Escolha um tema' }, 20.5, 3, { id: 'b' })]
    const velho = mo('let', { texto: 'x' }, 24, 1, { id: 'v' })
    const [a, b] = acertarNovos(novos, [velho], f)
    expect([a.id, b.id]).toEqual(['a', 'b'])
    expect(x(a.srcT) + a.dur).toBeLessThanOrEqual(x(b.srcT) - 0.29)
    expect(a.srcT).toBeCloseTo(11.5, 1)
  })
  it('com o começo escolhido pela pessoa, só a duração muda', () => {
    const m = mo('al', { titulo: 'Erro comum', texto: 'Tentar falar sobre tudo' }, 14, 2)
    const a = acertarNaFala(m, f, 0, f.edDur, true)
    expect(a.srcT).toBe(14)
    expect(a.dur).toBeGreaterThan(3)
    const [b] = acertarNovos([{ ...m, tpl: 'let', campos: { texto: 'Assunto' } }], [], f, true)
    expect(b).toMatchObject({ srcT: 14, dur: 2 })
  })
  it('uma cena de impacto da IA não se arrasta com a frase comprida', () => {
    const f = falado('O desconto de vinte por cento virou no fim do mês uma rotina semanal para trazer toda a clientela de volta e vender o estoque parado na prateleira', 'E tudo isso começou com uma conversa')
    const campos = { rotulo: '', titulo: '20% virou rotina semanal', texto: 'Trazer a clientela e vender o estoque parado' }
    const m = mo('xq', campos, 10, 13.9, { ia: true })
    // o título é dito até 6,5 s; o apoio, de 7,5 a 12,5 s
    const a = acertarNaFala(m, f, 0, f.edDur)
    expect(a.campos).toEqual({ ...campos, texto: '' })
    expect(a.dur).toBeGreaterThan(7)
    expect(a.dur).toBeLessThan(9.5)
    // a da pessoa, a que não é cena e a que cabe no tempo dela ficam com tudo
    const dela = acertarNaFala({ ...m, ia: false }, f, 0, f.edDur)
    expect(dela.campos).toEqual(campos)
    expect(dela.dur).toBeGreaterThan(13)
    expect(acertarNaFala({ ...m, tpl: 'ma' }, f, 0, f.edDur).campos).toEqual(campos)
    const curta = { ...campos, texto: 'No fim do mês' }
    expect(acertarNaFala({ ...m, campos: curta }, f, 0, f.edDur).campos).toEqual(curta)
  })
  // massa 1 s · recheio 9 · forno 17,5 (e a massa outra vez, em 14,5)
  const receita = falado(
    'Primeiro a massa que precisa descansar bastante tempo na geladeira para ficar leve e crescer direito',
    'depois o recheio que a gente prepara sem pressa e combina com a massa',
    'e só no fim é que entra o forno já bem quente e sem abrir a porta',
  )
  const passos = { titulo: 'Três passos', itens: 'Massa\nRecheio\nForno' }
  it('a cena com os pontos ditos longe um do outro entra só no fim, já com o que foi dito', () => {
    const m = mo('xd', passos, 10, 8, { ia: true })
    const r = (T: number) => src2ed(receita.ranges, receita.edDur, T)
    for (const diz of [undefined, { Massa: 11, Recheio: 19.5, Forno: 30.5 }]) {
      const inteira = acertarNaFala({ ...m, diz, ia: false }, receita, 0, receita.edDur)
      expect(inteira.dur).toBeGreaterThan(17)
      const a = acertarNaFala({ ...m, diz }, receita, 0, receita.edDur)
      expect(a.campos).toEqual(passos)
      expect(a.dur).toBeCloseTo(8, 1)
      // sai quando a outra sairia
      expect(r(a.srcT) + a.dur).toBeCloseTo(r(inteira.srcT) + inteira.dur, 1)
      const h = horas({ ...m, diz, ...a }, receita)
      // o que foi dito entra com ela, mesmo o que se repete mais adiante; o último, só na hora dele
      expect([h('Massa'), h('Recheio')]).toEqual([0, 0])
      const forno = receita.items.flatMap((i) => i.words!).find((w) => w.t === 'forno')!.s
      expect(h('Forno')).toBeCloseTo(r(forno) - r(a.srcT) - 0.08, 1)
      expect(h('Forno')).toBeGreaterThan(3)
    }
  })
  it('com as marcas da IA, o último ponto pode vir depois de meio minuto', () => {
    const f = falado(
      'Primeiro a massa que precisa descansar bastante tempo na geladeira para ficar leve e crescer direito',
      'depois o recheio que a gente prepara sem pressa nenhuma com tempero fresco da horta e bastante azeite do bom',
      'e isso é uma coisa que eu aprendi com a minha avó lá no sítio quando eu ainda era bem pequeno e ficava olhando ela cozinhar',
      'e só no fim é que entra o forno já bem quente e sem abrir a porta',
    )
    const T = (p: string) => f.items.flatMap((i) => i.words!).find((w) => w.t === p)!.s
    const m = mo('xd', passos, 10, 8, { ia: true, diz: { Massa: 10, Recheio: T('recheio'), Forno: T('forno') } })
    const r = (t: number) => src2ed(f.ranges, f.edDur, t)
    expect(r(T('forno'))).toBeGreaterThan(30)
    const a = acertarNaFala(m, f, 0, f.edDur)
    expect(a.campos).toEqual(passos)
    expect(a.dur).toBeCloseTo(8, 1)
    const h = horas({ ...m, ...a }, f)
    expect([h('Massa'), h('Recheio')]).toEqual([0, 0])
    expect(h('Forno')).toBeCloseTo(r(T('forno')) - r(a.srcT) - 0.08, 1)
    // sem as marcas, uma palavra solta tão longe não conta
    expect(r(acertarNaFala({ ...m, diz: undefined }, f, 0, f.edDur).srcT)).toBeLessThan(20)
  })
  it('a que tem o começo escolhido pela pessoa não muda de lugar, e a que cabe continua ao vivo', () => {
    const m = mo('xd', passos, 10, 8, { ia: true })
    expect(acertarNaFala(m, receita, 0, receita.edDur, true).srcT).toBe(10)
    const f = falado('Primeiro a massa bem leve depois o recheio sem pressa e no fim o forno já quente')
    const a = acertarNaFala(m, f, 0, f.edDur)
    expect(a.srcT).toBeLessThan(11)
    expect(horas({ ...m, ...a }, f)('Recheio')).toBeGreaterThan(2)
  })
  it('o que não cabe antes da próxima não segura a cena', () => {
    const m = mo('xd', passos, 10, 8, { ia: true })
    const limite = 15.5
    const a = acertarNaFala(m, receita, 0, limite)
    expect(a.campos.itens).toBe('Massa\nRecheio')
    expect(src2ed(receita.ranges, receita.edDur, a.srcT) + a.dur).toBeLessThanOrEqual(limite + 0.01)
  })
  it('no mito e verdade, o primeiro lado já está na tela quando o segundo é dito', () => {
    const f = falado(
      'Todo mundo acha que precisa de câmera cara para gravar em casa',
      'e aí passa meses pesquisando preço e vendo comparação de lente antes de começar',
      'mas o que muda mesmo a imagem é a luz da janela batendo de frente',
    )
    const m = mo('xo', { rotulo: 'Mito', texto: 'Precisa de câmera cara', rotulo2: 'Verdade', texto2: 'Luz da janela' }, 10, 8, { ia: true })
    const a = acertarNaFala(m, f, 0, f.edDur)
    expect(a.dur).toBeLessThan(9)
    const h = horas({ ...m, ...a }, f)
    expect([h('Mito'), h('Precisa de câmera cara')]).toEqual([0, 0])
    expect(h('Luz da janela')).toBeGreaterThan(1)
    expect(h('Verdade')).toBeCloseTo(h('Luz da janela')!, 1)
  })
  it('a cena que já disse tudo sai antes do fim da frase', () => {
    const f = falado('Foram 87 por cento de aumento e depois disso a gente continuou fazendo a mesma coisa por muito tempo sem mudar nada de lugar')
    const m = mo('xn', { numero: '87%', legenda: 'de aumento' }, 10, 11.4, { ia: true })
    expect(acertarNaFala(m, f, 0, f.edDur).dur).toBeCloseTo(8, 1)
    expect(acertarNaFala({ ...m, ia: false }, f, 0, f.edDur).dur).toBeGreaterThan(10.5)
  })
  it('o que entra de uma vez ou não é dito fica como veio', () => {
    const m = mo('hl', { texto: 'Obrigado por assistir' }, 12, 4)
    expect(acertarNaFala(m, f, 0, f.edDur)).toEqual({ srcT: 12, dur: 4, campos: m.campos })
    expect(acertarNaFala({ ...m, campos: { texto: 'Falar sobre tudo' }, naFala: false }, f, 0, f.edDur)).toMatchObject({ srcT: 12, dur: 4 })
  })
})
