// A abertura e o encerramento (aba Abertura): o que a pessoa arruma fica no rascunho até entrar no vídeo, e cada escolha muda só o que é
// dela.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ItemRoteiro } from '../core/tipos'
import type { MidiaPool } from './pool'

vi.mock('../lib/supabase', () => ({
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_CHAVE_PUBLICA: 'chave-publica',
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: 'tk' } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}))
const { useEditor } = await import('./store')
const { trechosAgora, trechosDaGravacao, trechosDoVideo } = await import('./agora')
const { usePool } = await import('./pool')
const { botaoDe, iniciais, modeloDe, noRitmo, tempoTipografia } = await import('./vinhetaDesenho')
const { COLA, separar } = await import('../core/escritas')
const V = await import('./vinhetas')

const fala = (uid: number, start: number, end: number) => ({ type: 'row', uid, start, end, cut: false, t: 'oi', words: [{ t: 'oi', s: start, e: end, type: 'word' }] }) as unknown as ItemRoteiro
const midia = (id: string, o: Partial<MidiaPool> = {}): MidiaPool => ({ id, nome: id + '.mp4', tamanho: 3, video: true, thumb: null, dur: 8, w: 1920, h: 1080, pasta: null, criado: 0, arquivo: new File(['abc'], id + '.mp4'), ...o })
const inicial = { r: V.useRascunho.getState(), i: V.useIntro.getState() }
beforeEach(() => {
  V.useRascunho.setState(inicial.r, true)
  V.useIntro.setState(inicial.i, true)
  usePool.setState({ midias: [midia('clipe'), midia('foto', { nome: 'foto.png', video: false, dur: undefined }), midia('outra', { dur: 3 })] })
  useEditor.setState({ titulo: '', vinhetas: [], items: [fala(1, 2, 6), fala(2, 10, 14)], fontes: [{ name: 'a.mp4', size: 1, off: 0, dur: 60, ok: true, fps: 30 }] as never })
})
const abre = () => V.vinhetaAtual('abre')

describe('o rascunho e o vídeo', () => {
  it('enquanto a pessoa não a insere, nada muda no vídeo', () => {
    V.mudarVinheta('abre', { dur: 6 })
    V.trocarModelo('abre', 'neon')
    expect(useEditor.getState().vinhetas).toEqual([])
    expect(abre()).toMatchObject({ dur: 6, modelo: { id: 'neon' } })
  })
  it('entra como está; a abertura vem antes do encerramento, em qualquer ordem', () => {
    V.trocarModelo('abre', 'glitch')
    V.inserirVinheta('fecha', false)
    V.inserirVinheta('abre', false)
    expect(useEditor.getState().vinhetas.map((v) => v.lado)).toEqual(['abre', 'fecha'])
    expect(V.noVideo('abre')!.modelo.id).toBe('glitch')
    V.inserirVinheta('abre', false)
    expect(useEditor.getState().vinhetas).toHaveLength(2)
  })
  it('tirando, ela volta para o rascunho do jeito que estava', () => {
    V.inserirVinheta('abre', false)
    V.mudarModelo('abre', { titulo: 'Meu título' })
    V.mudarVinheta('abre', { dur: 7 })
    const antes = V.noVideo('abre')
    V.removerVinheta('abre')
    expect(V.noVideo('abre')).toBeNull()
    expect(abre()).toEqual(antes)
    V.removerVinheta('abre')
    expect(abre()).toEqual(antes)
  })
  it('a fala começa quando a abertura acaba, e só nas etapas em que ela existe', () => {
    const { edDur } = trechosDoVideo()
    V.inserirVinheta('abre', false)
    V.mudarVinheta('abre', { passa: { tipo: 'corte', quadros: 15 } })
    expect(trechosDoVideo().edDur).toBeCloseTo(edDur + 4)
    expect(trechosDoVideo().ranges[1].acc).toBeCloseTo(4)
    expect(trechosDaGravacao().edDur).toBeCloseTo(edDur)
    expect(trechosAgora().edDur).toBeCloseTo(edDur)
  })
})

describe('os textos', () => {
  it('começam com o título do vídeo e acompanham o modelo, até a pessoa escrever', () => {
    expect(abre().modelo.titulo).toBe('Título do vídeo')
    useEditor.setState({ titulo: 'Como podar roseiras' })
    expect(abre().modelo.titulo).toBe('Como podar roseiras')
    V.trocarModelo('abre', 'contagem')
    expect(abre().modelo.titulo).toBe('Vai começar')
    V.mudarModelo('abre', { titulo: 'Só hoje' })
    V.trocarModelo('abre', 'aurora')
    expect(abre().modelo.titulo).toBe('Só hoje')
  })
  it('o título apagado pela pessoa continua vazio', () => {
    V.mudarModelo('abre', { titulo: '' })
    expect(abre().modelo.titulo).toBe('')
    V.inserirVinheta('abre', false)
    expect(V.noVideo('abre')!.modelo.titulo).toBe('')
  })
  it('a Finalização sabe quando o texto ainda é o de exemplo', () => {
    expect(V.textoDeExemplo(abre())).toBe('Título do vídeo')
    V.mudarModelo('abre', { titulo: 'Meu título' })
    expect(V.textoDeExemplo(abre())).toBe('')
    V.trocarModelo('fecha', 'obrigado')
    expect(V.textoDeExemplo(V.vinhetaAtual('fecha'))).toBe('@seucanal')
    // num vídeo da pessoa sem título por cima, o texto não aparece
    V.usarMidia('fecha', V.daPool('clipe')!)
    expect(V.textoDeExemplo(V.vinhetaAtual('fecha'))).toBe('')
  })
})

describe('o botão do encerramento', () => {
  it.each(['Siga o perfil para mais dicas', 'Me segue aqui', 'Gostou? Quer seguir?', 'SIGA PARA MAIS', 'Mais dicas no meu perfil'])('"%s": o botão é o de seguir', (t) => expect(botaoDe(t)).toEqual(['Seguir', 'Seguindo']))
  it.each(['Inscreva-se no canal', 'Se inscreve e siga o canal', 'Obrigado por assistir!', 'Você consegue', 'Consiga mais clientes', ''])('"%s": o de inscrição', (t) => expect(botaoDe(t)[0]).toBe('Inscrever-se'))
})

describe('em outro idioma', () => {
  const { gs } = tempoTipografia('Por que algumas marcas estão em todo lugar', 4)
  it('a Tipografia continua nas batidas do som: uma por grupo de palavras do original', () => {
    expect(gs).toEqual(['Por', 'que', 'algumas', 'marcas', 'estão', 'em todo', 'lugar'])
    // com menos palavras, uma fica por mais de uma batida; com mais, as curtas entram juntas
    expect(noRitmo('Why brands win', 7, 'en')).toEqual(['Why', 'Why', 'Why', 'brands', 'brands', 'win', 'win'])
    const mais = noRitmo('Por qué algunas marcas siempre están en todas las partes', 7, 'es')
    expect(mais).toHaveLength(7)
    expect(mais.join(' ')).toBe('Por qué algunas marcas siempre están en todas las partes')
  })
  it('sem espaço entre as palavras, elas também entram juntas sem ele', () => {
    const t = separar('なぜあのブランドはどこにでもあるのか', 'ja')
    expect(noRitmo(t, 2, 'ja').join('').replaceAll(COLA, '')).toBe('なぜあのブランドはどこにでもあるのか')
    expect(noRitmo(t, 2, 'ja').join('')).not.toContain(' ')
  })
  it('as iniciais do logo: uma letra só onde duas diriam outra coisa', () => {
    const de = (titulo: string, idioma?: string) => iniciais({ titulo, idioma })
    expect(de('Marketing sem Mistério')).toBe('MS')
    expect(de('Почему одни бренды', 'ru')).toBe('ПО')
    expect(de('「なぜあのブランド」', 'ja')).toBe('な')
    expect(de('कुछ ब्रांड', 'hi')).toBe('कु')
    expect(de('Zivo Studio', 'ja')).toBe('ZS')
  })
})

describe('as cores', () => {
  it('as do modelo dão lugar às do outro; as que a pessoa escolheu ficam', () => {
    V.trocarModelo('abre', 'neon')
    expect([abre().modelo.c1, abre().modelo.c2]).toEqual(modeloDe('neon').cores)
    V.mudarModelo('abre', { c1: '#112233' })
    V.trocarModelo('abre', 'vidro')
    expect(abre().modelo).toMatchObject({ id: 'vidro', c1: '#112233', c2: modeloDe('neon').cores[1] })
  })
  it('o fundo e o texto só existem quando a pessoa os escolhe, e acompanham a troca de modelo', () => {
    V.trocarModelo('abre', 'super8')
    expect(abre().modelo).toMatchObject({ c1: modeloDe('super8').cores[0] })
    expect([abre().modelo.cf, abre().modelo.ct]).toEqual([undefined, undefined])
    V.mudarModelo('abre', { cf: '#fff4e0', ct: '#201000' })
    V.trocarModelo('abre', 'grafite')
    // a principal e o destaque eram do modelo antigo: dão lugar aos do novo; o fundo e o texto são da pessoa
    expect(abre().modelo).toMatchObject({ id: 'grafite', c1: modeloDe('grafite').cores[0], c2: modeloDe('grafite').cores[1], cf: '#fff4e0', ct: '#201000' })
    // "automática" volta a deixar o modelo escolher
    V.mudarModelo('abre', { cf: undefined, ct: undefined })
    V.inserirVinheta('abre', false)
    expect([V.noVideo('abre')!.modelo.cf, V.noVideo('abre')!.modelo.ct]).toEqual([undefined, undefined])
  })
})

describe('as palavras do modelo e o lugar da logo', () => {
  const mexer = () => {
    V.trocarModelo('abre', 'vhs')
    V.mudarModelo('abre', { titulo: 'Meu canal', logo: V.daPool('foto')!, foto: V.daPool('outra')!, c1: '#112233', cf: '#fff4e0', ct: '#201000', trocas: { PLAY: 'NO AR' }, lugar: { x: 0.2, y: 0.3, s: 1.5 } })
  }
  it('são daquele modelo: em outro, saem; o que é da pessoa fica', () => {
    mexer()
    V.trocarModelo('abre', 'neon')
    expect(abre().modelo).toMatchObject({ id: 'neon', titulo: 'Meu canal', c1: '#112233', logo: { pool: 'foto' } })
    expect([abre().modelo.trocas, abre().modelo.lugar]).toEqual([undefined, undefined])
  })
  it('"Resetar" volta ao modelo como ele é, com os textos, a logo e o fundo da pessoa', () => {
    V.trocarModelo('abre', 'vhs')
    expect(V.mudouDoModelo(abre().modelo)).toBe(false)
    V.mudarModelo('abre', { titulo: 'Meu canal', logo: V.daPool('foto')! })
    // (o texto e a logo são dela: não há o que resetar)
    expect(V.mudouDoModelo(abre().modelo)).toBe(false)
    for (const p of [{ c1: '#112233' }, { cf: '#fff4e0' }, { ct: '#201000' }, { trocas: { PLAY: 'NO AR' } }, { lugar: { x: 0.2, y: 0.3, s: 1.5 } }]) {
      V.mudarModelo('abre', p)
      expect(V.mudouDoModelo(abre().modelo), JSON.stringify(p)).toBe(true)
      V.resetarModelo('abre')
      expect(V.mudouDoModelo(abre().modelo), JSON.stringify(p)).toBe(false)
    }
    mexer()
    V.resetarModelo('abre')
    const [c1, c2] = modeloDe('vhs').cores
    expect(abre().modelo).toMatchObject({ id: 'vhs', titulo: 'Meu canal', logo: { pool: 'foto' }, foto: { pool: 'outra' }, c1, c2, cf: undefined, ct: undefined, trocas: undefined, lugar: undefined })
  })
})

describe('a mesma abertura no encerramento', () => {
  const fecha = () => V.vinhetaAtual('fecha')
  it('ele fica igual a ela, já no vídeo, e depois cada um muda sozinho', () => {
    V.trocarModelo('abre', 'neon')
    V.mudarModelo('abre', { titulo: 'Meu canal', c1: '#112233', logo: V.daPool('foto')! })
    V.mudarVinheta('abre', { dur: 6 })
    V.escolherSom('abre', { id: 'lib:cinema', nome: 'Cinema' })
    V.inserirVinheta('abre', false)
    expect(V.mesmaImagem(abre(), fecha())).toBe(false)
    V.repetirNoEncerramento()
    expect(V.noVideo('fecha')).toMatchObject({ lado: 'fecha', dur: 6, som: { id: 'lib:cinema' }, modelo: { id: 'neon', titulo: 'Meu canal', c1: '#112233', logo: { pool: 'foto' } } })
    expect(V.noVideo('abre')!.lado).toBe('abre')
    expect(V.mesmaImagem(abre(), fecha())).toBe(true)
    // (o som e a duração de cada um são outra coisa)
    V.mudarVinheta('fecha', { dur: 4 })
    expect(V.mesmaImagem(abre(), fecha())).toBe(true)
    V.mudarModelo('fecha', { titulo: 'Até a próxima' })
    expect([abre().modelo.titulo, V.mesmaImagem(abre(), fecha())]).toEqual(['Meu canal', false])
  })
  it('com um encerramento já no vídeo, ele toma o lugar dele', () => {
    V.trocarModelo('fecha', 'obrigado')
    V.inserirVinheta('fecha', false)
    V.usarNaVinheta('abre', 'clipe')
    V.repetirNoEncerramento()
    expect(useEditor.getState().vinhetas.map((v) => [v.lado, v.midia?.pool])).toEqual([['abre', 'clipe'], ['fecha', 'clipe']])
    expect(V.mesmaImagem(abre(), fecha())).toBe(true)
  })
  it('um modelo de abertura escolhido para o fim já vem com um texto de despedida', () => {
    V.trocarModelo('fecha', 'neon')
    expect([fecha().modelo.titulo, fecha().modelo.sub]).toEqual(['Obrigado por assistir!', '@seucanal'])
    expect(V.textoDeExemplo(fecha())).toBe('@seucanal')
    // (é um texto de exemplo: num modelo de encerramento, dá lugar ao dele)
    V.trocarModelo('fecha', 'inscreva')
    expect(fecha().modelo.titulo).toBe('Inscreva-se no canal')
    expect(V.textosDe('neon')).toEqual(['Título do vídeo', ''])
  })
})

describe('o vídeo ou a imagem da pessoa', () => {
  it('o vídeo entra inteiro e com o som dele; voltando ao modelo, volta o som do modelo', () => {
    V.usarMidia('abre', V.daPool('clipe')!)
    expect(abre()).toMatchObject({ midia: { pool: 'clipe', video: true }, som: { id: 'video' } })
    expect(abre().dur).toBeCloseTo(8, 1)
    V.trocarModelo('abre', 'aurora')
    expect(abre().midia).toBeUndefined()
    expect(abre().som!.id).toBe('auto')
  })
  it('a duração nunca passa do que o vídeo tem, em quadros inteiros', () => {
    V.usarMidia('abre', V.daPool('clipe')!)
    for (const mi of [0, 1.2, 3.33, 6]) {
      const m = { ...abre().midia!, mi }
      const [min, max] = V.limitesDur({ midia: m })
      const quadros = (max * 30000) / 1001
      expect(min).toBe(1)
      expect(max).toBeLessThanOrEqual(8 - mi)
      expect(quadros).toBeCloseTo(Math.round(quadros), 6)
      V.mudarVinheta('abre', { midia: m, dur: 60 })
      expect(abre().dur).toBeCloseTo(max, 6)
    }
    // começando quase no fim, ainda sobra meio segundo de vinheta
    expect(V.limitesDur({ midia: { ...abre().midia!, mi: 7.9 } })).toEqual([0.5, 0.5])
  })
  it('a imagem pode ficar até 30 s, e o modelo de 2 a 15', () => {
    expect(V.limitesDur({ midia: V.daPool('foto')! })).toEqual([1, 30])
    V.mudarVinheta('abre', { dur: 99 })
    expect(abre().dur).toBe(15)
    V.mudarVinheta('abre', { dur: 0.3 })
    expect(abre().dur).toBe(2)
  })
  it('escolhida em Minhas mídias, já entra no vídeo', () => {
    V.usarNaVinheta('fecha', 'foto')
    expect(V.noVideo('fecha')).toMatchObject({ midia: { pool: 'foto' }, som: { id: 'auto' } })
    V.usarNaVinheta('fecha', 'não existe')
    expect(V.noVideo('fecha')!.midia!.pool).toBe('foto')
  })
  it('a cena da IA leva o título por cima e fica com o som que a vinheta tinha', () => {
    V.escolherSom('abre', { id: 'lib:cinema', nome: 'Cinema' })
    V.usarCriada('abre', 'clipe', false)
    expect(V.noVideo('abre')).toMatchObject({ midia: { pool: 'clipe', titulo: true }, som: { id: 'lib:cinema' } })
    V.usarMidia('abre', V.daPool('outra')!)
    V.usarCriada('abre', 'clipe', false)
    expect(V.noVideo('abre')!.som!.id).toBe('auto')
  })
  it('refeita na IA, a nova toma o lugar com os mesmos ajustes', () => {
    V.usarNaVinheta('abre', 'clipe')
    V.mudarVinheta('abre', { midia: { ...abre().midia!, titulo: true } })
    V.mudarModelo('fecha', { foto: V.daPool('clipe')! })
    V.trocarNasVinhetas('clipe', 'outra')
    expect(abre()).toMatchObject({ midia: { pool: 'outra', titulo: true } })
    expect(abre().dur).toBeLessThanOrEqual(3)
    expect(V.vinhetaAtual('fecha').modelo.foto!.pool).toBe('outra')
  })
  it('apagada de Minhas mídias: a vinheta feita dela sai do vídeo; o logo e o fundo só saem do modelo', () => {
    V.usarNaVinheta('abre', 'clipe')
    V.inserirVinheta('fecha', false)
    V.mudarModelo('fecha', { logo: V.daPool('foto')!, foto: V.daPool('clipe')! })
    expect(V.vinhetasCom(['clipe'])).toEqual(['abre', 'fecha'])
    V.soltarDasVinhetas(['clipe'])
    expect(V.noVideo('abre')).toBeNull()
    expect(abre().midia).toBeUndefined()
    expect(V.noVideo('fecha')!.modelo).toMatchObject({ foto: undefined, logo: { pool: 'foto' } })
  })
})

describe('o som', () => {
  it('sem som, a trilha do vídeo toca por baixo dela; escolhendo um de novo, volta a troca', () => {
    expect(abre().trilha.modo).toBe('cruza')
    V.mudarSomDela('abre', -4)
    V.escolherSom('abre', null)
    expect(abre()).toMatchObject({ som: undefined, trilha: { modo: 'junto' } })
    V.escolherSom('abre', { id: 'lib:suave', nome: 'Suave' })
    expect(abre()).toMatchObject({ som: { id: 'lib:suave' }, trilha: { modo: 'cruza' } })
  })
  it('trocar o som não muda o volume nem o modo que a pessoa escolheu', () => {
    V.mudarSomDela('abre', -4)
    V.mudarTroca('abre', { modo: 'junto', s: 2.5 })
    V.escolherSom('abre', { id: 'lib:cinema', nome: 'Cinema' })
    expect(abre()).toMatchObject({ som: { id: 'lib:cinema', vol: -4 }, trilha: { modo: 'junto', s: 2.5 } })
  })
})

describe('uma ideia da IA', () => {
  it('troca o modelo, os textos e as cores de uma vez; o logo da pessoa fica', () => {
    V.mudarModelo('abre', { logo: V.daPool('foto')! })
    V.usarPronta('abre', { id: 'digita', titulo: 'Por que ela não floresce?', sub: '', c1: '#112233', c2: '#445566' })
    expect(abre().modelo).toMatchObject({ id: 'digita', titulo: 'Por que ela não floresce?', sub: '', c1: '#112233', logo: { pool: 'foto' } })
    // o texto vazio dela é dela, e não falta de texto
    useEditor.setState({ titulo: 'Outro' })
    V.inserirVinheta('abre', false)
    expect(V.noVideo('abre')!.modelo.titulo).toBe('Por que ela não floresce?')
  })
  it('o fundo e o texto que a pessoa tinha pintado saem: eram das cores de antes', () => {
    V.mudarModelo('abre', { cf: '#ffffff', ct: '#ffffff' })
    V.usarPronta('abre', { id: 'cinema', titulo: 'Oi', sub: '', c1: '#112233', c2: '#445566' })
    expect([abre().modelo.cf, abre().modelo.ct]).toEqual([undefined, undefined])
  })
})
