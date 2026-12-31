import { describe, expect, it } from 'vitest'
import { COLA } from './escritas'
import { MO_IDS, MO_TPL, type Campos, type TplId } from './motion'
import { fixaNo, janelaNo } from './palavrasFixas'
import { arrumarTela, camposNo, modeloNo, original, semRepetir, temPalavra, textosDoModelo, textosDoMotion, type MapaTela } from './telaIdiomas'

const os = (tpl: TplId, campos: Campos) => textosDoMotion(tpl, campos).map((t) => t.o)
/** Uma "tradução" fácil de conferir: o texto entre colchetes, com o destaque e as quebras no lugar. */
const mapaDe = (tpl: TplId, campos: Campos): MapaTela => Object.fromEntries(os(tpl, campos).map((o) => [o, arrumarTela('[' + o + ']', o)]))
const ida = (tpl: TplId, campos: Campos, id = 'en') => camposNo(tpl, campos, mapaDe(tpl, campos), id)

describe('o que precisa de tradução', () => {
  it('número, moeda, medida, perfil e endereço não vão', () => {
    for (const s of ['85%', 'R$ 97', 'R$ 1.250,50', '2x', '12 km', '2026', '10:30', '@seucanal', 'www.zivo.com.br', 'zivo.com.br/curso', 'ana@zivo.com', '—']) expect(temPalavra(s), s).toBe(false)
    for (const s of ['12 mil', '3 de 4', '1º lugar', 'Loja', 'só até sexta', 'R$ 97 por mês', '動画', 'x da questão']) expect(temPalavra(s), s).toBe(true)
  })
  it('recolhe cada texto na ordem da tela', () => {
    expect(os('ls', { titulo: 'Antes de gravar', itens: 'Teste o áudio\n\nLimpe a lente' })).toEqual(['Antes de gravar', 'Teste o áudio', 'Limpe a lente'])
    expect(os('nb', { numero: '85%', legenda: 'assistem sem som' })).toEqual(['assistem sem som'])
    expect(os('ad', { rotulo: 'Janeiro', numero: '12 mil', rotulo2: 'Junho', texto2: '85 mil' })).toEqual(['Janeiro', '12 mil', 'Junho', '85 mil'])
    expect(os('so', { nome: '@seucanal', texto: 'Siga para mais', rotulo: 'Instagram' })).toEqual(['Siga para mais'])
    // (o lado em que o motion fica não é texto)
    expect(os('nc', { nome: 'Ana Souza', cargo: 'Diretora', pos: 'esq' })).toEqual(['Ana Souza', 'Diretora'])
    expect(textosDoMotion('let', { texto: 'Criatividade' })).toEqual([{ o: 'Criatividade', uma: true }])
  })
  it('todo tipo com texto tem o que traduzir', () => {
    for (const k of MO_IDS) if (k !== 'ct') expect(os(k, MO_TPL[k].demo).length, k).toBeGreaterThan(0)
  })
  it('a mesma frase só vai uma vez', () => {
    expect(semRepetir([{ o: 'Foco' }, { o: 'Oi' }, { o: 'Foco', uma: true }])).toEqual([{ o: 'Foco', uma: true }, { o: 'Oi' }])
  })
})

describe('os textos que não são de um campo de sempre', () => {
  it('num motion feito do zero, cada texto dele vai e volta', () => {
    const c = { t1: 'Dica do dia', t2: 'Grave perto\nda *janela*', t4: '85%' }
    expect(os('lv', c)).toEqual(['Dica do dia', 'Grave perto ⏎ da *janela*'])
    expect(ida('lv', c)).toMatchObject({ t1: '[Dica do dia]', t2: '[Grave perto\nda *janela*]', t4: '85%', 't1@': 'Dica do dia' })
  })
  it('as palavras do desenho que a pessoa trocou também: as tiradas continuam tiradas', () => {
    const c = { nome: '@seucanal', texto: 'Siga para mais', rotulo: 'Instagram', '#Seguir': 'Quero mais', '#Seguindo': '' }
    expect(os('so', c)).toEqual(['Siga para mais', 'Quero mais'])
    expect(ida('so', c)).toMatchObject({ '#Seguir': '[Quero mais]', '#Seguindo': '', rotulo: 'Instagram' })
  })
  it('e as da abertura', () => {
    const m = { id: 'vhs', titulo: 'Meu canal', sub: '', c1: '#000000', c2: '#ffffff', trocas: { PLAY: 'No ar', '0:00:03': '0:00:09', SP: '' } }
    expect(textosDoModelo(m).map((t) => t.o)).toEqual(['Meu canal', 'No ar'])
    expect(modeloNo(m, { 'Meu canal': 'My channel', 'No ar': 'On air' }, 'en')).toMatchObject({ titulo: 'My channel', trocas: { PLAY: 'On air', '0:00:03': '0:00:09', SP: '' } })
    // (sem nenhuma trocada, o modelo não ganha a parte delas)
    expect(modeloNo({ ...m, trocas: undefined }, {}, 'en').trocas).toBeUndefined()
  })
})

describe('de volta para o lugar', () => {
  it('cada texto volta para o campo dele, e o que é só número muda a pontuação', () => {
    const c = ida('pr', { rotulo: 'Oferta', numero: 'R$ 1.297,90', texto: 'R$ 1.997', legenda: 'só até sexta' })
    expect(c).toMatchObject({ rotulo: '[Oferta]', numero: 'R$ 1,297.90', texto: 'R$ 1,997', legenda: '[só até sexta]', '@': 'en', 'numero@': 'R$ 1.297,90' })
    expect(original(c, 'numero')).toBe('R$ 1.297,90')
    expect(original({ numero: '85%' }, 'numero')).toBe('85%')
  })
  it('as listas guardam as linhas, também as vazias', () => {
    expect(ida('ls', { titulo: 'T', itens: 'um item\n\noutro item' }).itens).toBe('[um item]\n\n[outro item]')
  })
  it('gráficos e enquetes traduzem o nome e deixam o valor', () => {
    expect(ida('gb', { titulo: 'Vendas', itens: 'Loja: 1.250\nSite - 58\nRedes 94' }).itens).toBe('[Loja]: 1,250\n[Site]: 58\n[Redes]: 94')
    expect(ida('eq', { titulo: 'Quando?', itens: 'De manhã: 36%\nÀ noite: 64%' }).itens).toBe('[De manhã]: 36%\n[À noite]: 64%')
    expect(ida('gl', { titulo: 'Novos', itens: 'Jan: 12 mil' }).itens).toBe('[Jan]: [12 mil]')
  })
  it('na linha do tempo, a data e o fato vão separados', () => {
    const itens = '2019: Primeiro vídeo\nMarço de 2022: 100 mil inscritos'
    expect(os('lt', { titulo: '', itens })).toEqual(['Primeiro vídeo', 'Março de 2022', '100 mil inscritos'])
    expect(ida('lt', { titulo: '', itens }).itens).toBe('2019: [Primeiro vídeo]\n[Março de 2022]: [100 mil inscritos]')
  })
  it('na conversa, cada mensagem continua do lado dela', () => {
    expect(ida('ch', { itens: 'Eu: Quanto custa?\nCliente: Te mando\n> Oi\nFechado' }).itens).toBe('> [Quanto custa?]\n< [Te mando]\n> [Oi]\n[Fechado]')
  })
  it('o marca-texto leva o destaque dentro da frase', () => {
    const c = { texto: 'As pessoas compram de quem elas lembram.', destaque: 'elas lembram' }
    expect(os('hl', c)).toEqual(['As pessoas compram de quem *elas lembram*.'])
    expect(camposNo('hl', c, { 'As pessoas compram de quem *elas lembram*.': 'People buy from those *they remember*.' }, 'en')).toMatchObject({ texto: 'People buy from those *they remember*.', destaque: '' })
    // sem a tradução, ele fica como estava
    expect(camposNo('hl', c, {}, 'en')).toMatchObject(c)
  })
  it('a quebra que a pessoa fez vai marcada e volta', () => {
    const c = { titulo: 'Vídeo curto\né o futuro' }
    expect(os('ma', c)).toEqual(['Vídeo curto ⏎ é o futuro'])
    expect(ida('ma', c).titulo).toBe('[Vídeo curto\né o futuro]')
  })
  it('sem tradução, fica o original', () => {
    for (const k of MO_IDS) expect(camposNo(k, MO_TPL[k].demo, {}, 'es'), k).toMatchObject(k === 'ch' ? {} : MO_TPL[k].demo)
  })
  it('todo tipo recebe de volta tudo o que mandou, com as mesmas linhas', () => {
    for (const k of MO_IDS) {
      const c = ida(k, MO_TPL[k].demo)
      const tudo = MO_TPL[k].campos.map(([f]) => c[f] ?? '').join('\n')
      for (const o of os(k, MO_TPL[k].demo)) expect(tudo, k).toContain('[' + o + ']')
      if (MO_TPL[k].demo.itens) expect(c.itens.split('\n').length, k).toBe(MO_TPL[k].demo.itens.split('\n').length)
    }
  })
  it('nos idiomas sem espaço, marca onde a linha pode quebrar, menos na palavra do lettering', () => {
    expect(camposNo('tt', { rotulo: '', titulo: 'Os 3 segundos' }, { 'Os 3 segundos': '最初の3秒がすべて' }, 'ja').titulo).toContain(COLA)
    expect(camposNo('let', { texto: 'Criatividade' }, { Criatividade: '創造力の時代' }, 'ja').texto).toBe('創造力の時代')
  })
})

describe('a abertura', () => {
  const m = { id: 'linhas', titulo: 'Marketing sem mistério', sub: 'com Ana Souza', c1: '#000000', c2: '#ffffff' }
  it('vai com o título e o subtítulo', () => {
    expect(textosDoModelo(m).map((t) => t.o)).toEqual(['Marketing sem mistério', 'com Ana Souza'])
    expect(modeloNo(m, { 'Marketing sem mistério': 'Marketing Made Simple' }, 'en')).toEqual({ ...m, titulo: 'Marketing Made Simple', idioma: 'en', de: { titulo: 'Marketing sem mistério', sub: 'com Ana Souza' } })
    expect(textosDoModelo({ titulo: '2026', sub: '' })).toEqual([])
  })
})

describe('a resposta da IA', () => {
  it('volta arrumada', () => {
    expect(arrumarTela('  Short video ⏎ is the   future ', 'Vídeo curto ⏎ é o futuro')).toBe('Short video\nis the future')
    expect(arrumarTela('Vidéo'.normalize('NFD'), 'Vídeo')).toBe('Vidéo'.normalize('NFC'))
    // (o que a IA põe a mais sai: uma linha nova seria um item novo da lista)
    expect(arrumarTela('Test the ⏎ audio', 'Teste o áudio')).toBe('Test the audio')
    expect(arrumarTela('*Test* the audio', 'Teste o áudio')).toBe('Test the audio')
    expect(arrumarTela('What holds *attention*', 'O que prende a *atenção*')).toBe('What holds *attention*')
  })
})

describe('as palavras que o desenho escreve', () => {
  it('estão prontas em todos os idiomas', () => {
    expect(fixaNo('agora')).toBe('agora')
    expect(fixaNo('Responder', 'en')).toBe('Reply')
    expect(fixaNo('Cupom nº', 'es')).toBe('Cupón n.º')
    expect(fixaNo('Responder', 'pt-BR')).toBe('Responder')
    expect(janelaNo('lista.txt', 'es')).toBe('list.txt')
    expect(janelaNo('lista.txt')).toBe('lista.txt')
    expect(janelaNo('top3.txt', 'en')).toBe('top3.txt')
  })
})
