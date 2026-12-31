// O motion feito do zero: a conferência do que ficou guardado, para onde vai cada texto quando o desenho muda, o espaço que uma frase nova tem e o
// template que nasce dele.
import { describe, expect, it } from 'vitest'
import { contraste, KITS } from './kits'
import type { Campos } from './motion'
import {
  assentado, aumentada, barrasDo, caixaCheia, caixaDaCamada, caixaDoDesenho, camposDoDesenho, camposEm, camposLivres, camposNaIA, cantoDoDesenho, cobreTudo, comOutroDesenho, desenhoGuardado, espacoDoTexto, fichaDoDesenho,
  MAX_CAMADAS, MAX_IMAGENS, MAX_IMG, mesmoDesenho, numerar, porTextos, principal, textoPrincipal, vestirDesenho, type CamadaForma, type CamadaImagem, type CamadaLivre, type CamadaTexto, type DesenhoLivre,
} from './motionLivre'

const FONTES = new Set(['inter', 'poppins', 'anton', 'montserrat'])
const texto = (id: string, campo: string, o: Partial<CamadaTexto> = {}): CamadaTexto => ({
  id, tipo: 'texto', campo, s: 'Texto ' + id, x: 200, y: 400, w: 500, h: 96, quando: 0, fonte: 'inter', peso: 700, px: 80, cor: '#ffffff', realce: '#ffd23f', efeito: '#0a0a0c',
  caixa: false, esp: 0, lh: 1.2, alinha: 'esq', estilo: 'liso', enf: 'cor', ent: 'sobe', ...o,
})
const forma = (id: string, o: Partial<CamadaForma> = {}): CamadaForma => ({ id, tipo: 'forma', qual: 'ret', x: 100, y: 300, w: 900, h: 400, quando: 0, cor: '#11111a', ent: 'mola', ...o })
const imagem = (id: string, o: Partial<CamadaImagem> = {}): CamadaImagem => ({ id, tipo: 'imagem', img: 'data:image/webp;base64,AAAA', x: 0, y: 0, w: 200, h: 200, quando: 0, ent: 'mola', ...o })
const desenho = (...camadas: CamadaLivre[]): DesenhoLivre => ({ pe: false, camadas, saida: 'some', som: 'suave', dur: 5 })
const ida = (d: unknown) => desenhoGuardado(JSON.parse(JSON.stringify(d)), FONTES)

describe('o desenho guardado no navegador', () => {
  it('lido de volta, é o mesmo', () => {
    const d = desenho(
      forma('f', { cor2: '#7c5cff', contorno: '#ffffff', traco: 6, raio: 20, giro: -12, opaco: 0.8, sombra: true, vivo: 'pulsa', quando: 0.4 }),
      forma('so', { cor: null, contorno: '#ffffff', traco: 4 }),
      texto('t', 't1', { fundo: { cor: '#11111a', raio: 12, folga: 26, jeito: 'linhas' }, fixa: true, estilo: 'dura', enf: 'marca' }),
      imagem('i', { raio: 30 }),
    )
    expect(ida(d)).toEqual(d)
    expect(mesmoDesenho(ida(d)!, d)).toBe(true)
    // (os campos voltam noutra ordem: contam o que dizem, e não como foram escritos)
    expect(JSON.stringify(ida(d))).not.toBe(JSON.stringify(d))
    expect(mesmoDesenho({ ...d, camadas: d.camadas.map((c) => ({ ...c, giro: c.giro, vivo: c.vivo })) }, ida(d)!)).toBe(true)
    expect(mesmoDesenho({ ...d, camadas: [...d.camadas].reverse() }, d)).toBe(false)
    expect(mesmoDesenho({ ...d, camadas: d.camadas.slice(1) }, d)).toBe(false)
    expect([mesmoDesenho(undefined, undefined), mesmoDesenho(d, undefined)]).toEqual([false, false])
    expect(ida({ ...d, pe: true })!.pe).toBe(true)
  })
  it('o que não é um desenho não volta', () => {
    for (const j of [null, 1, 'x', {}, { camadas: [] }, { camadas: 'x' }, { camadas: [null, 3, { tipo: 'outro' }] }]) expect(desenhoGuardado(j, FONTES)).toBeNull()
  })
  it('uma camada estragada sai, e as outras ficam', () => {
    const d = ida({ ...desenho(texto('a', 't1')), camadas: [texto('a', 't1'), { ...texto('b', 't2'), cor: 'red' }, { ...texto('c', 't9') }, { ...texto('d', 't3'), s: 5 }, { ...forma('e'), cor: null }, { ...forma('f'), qual: 'cubo' }, forma('g')] })!
    expect(d.camadas.map((c) => c.id)).toEqual(['a', 'g'])
  })
  it('dois textos nunca dividem um campo, nem duas camadas o mesmo nome', () => {
    const d = ida(desenho(texto('a', 't1'), texto('b', 't1'), texto('a', 't2'), texto('c', 't2')))!
    expect(d.camadas.map((c) => [c.id, (c as CamadaTexto).campo])).toEqual([['a', 't1'], ['c', 't2']])
  })
  it('números fora do que o desenho aguenta, letras que não existem e opções trocadas dão lugar às de sempre', () => {
    const d = ida({ ...desenho(), dur: 99, saida: 'xx', som: 3, camadas: [{ ...texto('a', 't1'), x: 1e9, w: -4, px: NaN, opaco: 7, giro: 900, quando: -2, fonte: 'sumiu', peso: 730, estilo: 'zz', enf: 1, ent: null, alinha: 'meio' }] })!
    expect(d).toMatchObject({ dur: 15, saida: 'some', som: 'suave' })
    expect(d.camadas[0]).toMatchObject({ x: 4000, w: 2, px: 90, giro: 180, quando: 0, fonte: 'inter', peso: 700, estilo: 'liso', enf: 'cor', ent: 'sobe', alinha: 'esq' })
    expect(d.camadas[0]).not.toHaveProperty('opaco')
  })
  it('só entram imagens que estão no próprio desenho, pequenas e até o limite', () => {
    const fora = [imagem('a', { img: 'https://exemplo.com/a.png' }), imagem('b', { img: 'data:image/svg+xml;base64,AAAA' }), imagem('c', { img: 'data:image/webp;base64,' + 'A'.repeat(MAX_IMG) })]
    expect(ida(desenho(...fora))).toBeNull()
    expect(ida(desenho(...Array.from({ length: 7 }, (_, i) => imagem('i' + i))))!.camadas).toHaveLength(MAX_IMAGENS)
    expect(ida(desenho(...Array.from({ length: 40 }, (_, i) => forma('f' + i))))!.camadas).toHaveLength(MAX_CAMADAS)
  })
})

describe('os textos', () => {
  const cima = texto('cima', 't2', { y: 100, px: 40, s: 'Neste vídeo' })
  const grande = texto('grande', 't3', { y: 200, px: 120, s: 'O título' })
  const pe = texto('pe', 't1', { y: 600, px: 30, s: '@seucanal' })
  const d = desenho(pe, grande, cima)
  it('ganham os números na ordem em que se lê: de cima para baixo e, na mesma linha, da esquerda para a direita', () => {
    const lado = texto('lado', 't4', { x: 900, y: 612, px: 30 })
    const n = numerar(desenho(lado, pe, grande, cima))
    expect(Object.fromEntries(n.camadas.map((c) => [c.id, (c as CamadaTexto).campo]))).toEqual({ cima: 't1', grande: 't2', pe: 't3', lado: 't4' })
    // (as camadas continuam na altura em que estavam)
    expect(n.camadas.map((c) => c.id)).toEqual(['lado', 'pe', 'grande', 'cima'])
    expect(numerar(n).camadas).toEqual(n.camadas)
  })
  it('o principal é o de letra maior; entre iguais, o de cima', () => {
    expect(principal(d)?.id).toBe('grande')
    expect(principal(desenho(texto('b', 't2', { y: 500 }), texto('a', 't1', { y: 100, px: 80.5 })))?.id).toBe('a')
    expect(principal(desenho(forma('f')))).toBeNull()
  })
  it('a frase marcada entra no principal, e o resto fica como a pessoa deixou', () => {
    expect(camposDoDesenho(d)).toEqual({ t1: '@seucanal', t2: 'Neste vídeo', t3: 'O título' })
    expect(camposDoDesenho(d, '  a frase dita ')).toEqual({ t1: '@seucanal', t2: 'Neste vídeo', t3: 'a frase dita' })
    expect(camposDoDesenho(d, '  ')).toEqual(camposDoDesenho(d))
    expect(camposLivres({ t3: '', t1: '', '@': 'es', pos: 'esq', t9: 'x' })).toEqual(['t1', 't3'])
  })
  it('os outros textos de um motion vão para os que sobram, na ordem', () => {
    expect(porTextos(d, 'Principal', ['', 'Um', null, 'Dois', 'Três'])).toEqual({ t3: 'Principal', t1: 'Um', t2: 'Dois' })
    expect(porTextos(d, 'Principal')).toEqual({ t3: 'Principal', t1: '@seucanal', t2: 'Neste vídeo' })
  })
  it('com o desenho mudado no estúdio, cada texto segue a sua camada', () => {
    // a pessoa escreveu no título e no canal; no estúdio, o canal foi para cima e um texto novo entrou
    const campos: Campos = { t1: '@zivo', t2: 'Neste vídeo', t3: 'Meu título' }
    const novo = numerar(desenho({ ...pe, y: 20 }, grande, { ...cima, s: 'Hoje' }, texto('extra', 't4', { y: 900, s: 'Novo' })))
    expect(camposEm(d, novo, campos)).toEqual({ t1: '@zivo', t2: 'Hoje', t3: 'Meu título', t4: 'Novo' })
    // (um que ela apagou no estúdio não volta)
    expect(camposEm(d, desenho(grande), campos)).toEqual({ t3: 'Meu título' })
  })
  it('noutro desenho, o principal vai para o principal, e o que ela escreveu nos outros, para os outros', () => {
    const outro = desenho(texto('x', 't1', { px: 150, s: 'Grande' }), texto('y', 't2', { px: 40, s: 'Menor' }), texto('z', 't3', { px: 30, s: 'Mínimo' }))
    expect(camposEm(d, outro, { t1: '@zivo', t2: 'Neste vídeo', t3: 'Meu título' })).toEqual({ t1: 'Meu título', t2: '@zivo', t3: 'Mínimo' })
    expect(camposEm(undefined, outro, { titulo: 'x' })).toEqual(camposDoDesenho(outro))
  })
  it('o texto que mais importa num motion', () => {
    expect(textoPrincipal({ tpl: 'lv', campos: { t3: ' Meu título ' }, livre: d })).toBe('Meu título')
    expect(textoPrincipal({ tpl: 'lv', campos: {}, livre: d })).toBe('O título')
    expect(textoPrincipal({ tpl: 'ls', campos: { titulo: 'Lista', itens: 'a\nb' } })).toBe('Lista')
    expect(textoPrincipal({ tpl: 'hl', campos: { texto: 'Frase', destaque: 'x' } })).toBe('Frase')
    expect(textoPrincipal({ tpl: 'vs', campos: {} })).toBe('')
  })
  it('para a IA, o principal é o título, e os outros têm cada um o seu campo', () => {
    expect(camposNaIA(d).map(([c, k]) => [c.id, k])).toEqual([['pe', 'texto'], ['cima', 'rotulo'], ['grande', 'titulo']])
    const oito = desenho(...Array.from({ length: 8 }, (_, i) => texto('c' + i, 't' + (i + 1), { px: 50 + i })))
    const ks = camposNaIA(oito).map(([, k]) => k)
    expect(new Set(ks).size).toBe(8)
    expect(ks.every(Boolean)).toBe(true)
  })
})

describe('as caixas', () => {
  it('com o giro, a caixa reta é a que o cobre', () => {
    const b = caixaDaCamada(forma('f', { x: 100, y: 100, w: 400, h: 100, giro: 90 }))
    expect([b.x0, b.y0, b.x1, b.y1].map(Math.round)).toEqual([250, -50, 350, 350])
  })
  it('o fundo de um texto conta na caixa dele', () => {
    const c = texto('t', 't1', { x: 100, y: 100, w: 300, h: 80, fundo: { cor: '#000000', raio: 0, folga: 20, jeito: 'caixa' } })
    expect(caixaCheia(c)).toEqual({ x0: 80, y0: 88, x1: 420, y1: 192 })
  })
  it('k vezes maior, com a letra, os cantos, o traço e o fundo', () => {
    expect(aumentada(forma('f', { w: 100, h: 50, raio: 10, traco: 4, contorno: '#ffffff' }), 2, 7, 9)).toMatchObject({ x: 7, y: 9, w: 200, h: 100, raio: 20, traco: 8 })
    expect(aumentada(texto('t', 't1', { px: 40, fundo: { cor: '#000000', raio: 8, folga: 10, jeito: 'caixa' } }), 0.5, 0, 0)).toMatchObject({ px: 20, fundo: { raio: 4, folga: 5 } })
  })
  it('volta ao estúdio na posição e no tamanho em que a pessoa deixou o motion', () => {
    const d = desenho(forma('f', { x: 100, y: 300, w: 600, h: 200 }), texto('t', 't1', { x: 150, y: 350, w: 400, h: 96 }))
    expect(assentado(d, null)).toBe(d)
    expect(assentado(d, { x: 100, y: 300, s: 1 })).toBe(d)
    const n = assentado(d, { x: 500, y: 40, s: 2 })
    expect(caixaDoDesenho(n)).toEqual({ x0: 500, y0: 40, x1: 1700, y1: 440 })
    expect(n.camadas[1]).toMatchObject({ x: 600, y: 140, w: 800, px: 160 })
    // (com outros textos, a posição é contada a partir da caixa do desenho como foi feito)
    expect(assentado(d, { x: 100, y: 300, s: 1 }, { x0: 90, y0: 290, x1: 1, y1: 1 }).camadas[0]).toMatchObject({ x: 110, y: 310 })
  })
  it('sabe se ele cobre a tela e em que canto foi feito', () => {
    const veu = forma('v', { x: 0, y: 0, w: 1920, h: 1080 })
    expect([cobreTudo(desenho(veu)), cobreTudo(desenho(forma('f'))), cobreTudo({ ...desenho(veu), pe: true })]).toEqual([true, false, false])
    expect(cantoDoDesenho(desenho(forma('f', { x: 96, y: 700, w: 500, h: 200 })))).toEqual({ h: 'esq', v: 'base' })
    expect(cantoDoDesenho(desenho(veu))).toEqual({ h: 'centro', v: 'meio' })
    expect(cantoDoDesenho(desenho(forma('f', { x: 1400, y: 60, w: 400, h: 200 })))).toEqual({ h: 'dir', v: 'topo' })
  })
})

describe('o espaço de uma frase maior que a do desenho', () => {
  it('sozinho no quadro, cresce para o lado em que se alinha, sem passar da linha confortável nem da margem', () => {
    const e = espacoDoTexto(desenho(texto('t', 't1', { x: 200 })), texto('t', 't1', { x: 200 }))
    expect([e.x0, Math.round(e.x1)]).toEqual([200, 200 + 1920 * 0.55])
    const dir = texto('t', 't1', { x: 1320, w: 500, alinha: 'dir' })
    const r = espacoDoTexto(desenho(dir), dir)
    expect([Math.round(r.x0), r.x1]).toEqual([1820 - 1056, 1820])
    const centro = texto('t', 't1', { x: 700, w: 500, alinha: 'centro' })
    const c = espacoDoTexto(desenho(centro), centro)
    expect((c.x0 + c.x1) / 2).toBeCloseTo(950, 5)
  })
  it('para antes do que há perto', () => {
    const t = texto('t', 't1', { x: 200, y: 400, w: 400 })
    const e = espacoDoTexto(desenho(t, forma('ao lado', { x: 800, y: 380, w: 200, h: 140 }), forma('embaixo', { x: 180, y: 560, w: 500, h: 60 })), t)
    expect(e.x1).toBeLessThanOrEqual(792)
    expect(e.x1).toBeGreaterThan(700)
    expect(e.y1).toBeLessThan(560)
    expect(e.y1).toBeGreaterThanOrEqual(496)
  })
  it('a forma justa em volta dele cresce junto; numa placa grande, ele fica dentro dela', () => {
    const t = texto('t', 't1', { x: 200, y: 400, w: 500, h: 96 })
    const justa = forma('j', { x: 160, y: 380, w: 580, h: 136 })
    expect(espacoDoTexto(desenho(justa, t), t).abraca).toBe('j')
    // (com outro texto na mesma forma, ela não é só dele)
    const outro = texto('u', 't2', { x: 210, y: 460, w: 200, h: 40, px: 30 })
    expect(espacoDoTexto(desenho(justa, t, outro), t).abraca).toBeUndefined()
    const placa = forma('p', { x: 100, y: 200, w: 1200, h: 700 })
    const e = espacoDoTexto(desenho(placa, t), t)
    expect(e.abraca).toBeUndefined()
    expect([e.x0 >= 100, e.x1 <= 1300, e.y0 >= 200, e.y1 <= 900]).toEqual([true, true, true, true])
  })
  it('na largura que a pessoa escolheu, a linha não muda; girado, ele não sai do lugar', () => {
    const fixo = texto('t', 't1', { fixa: true })
    const e = espacoDoTexto(desenho(fixo), fixo)
    expect([e.x0, e.x1]).toEqual([200, 700])
    const torto = texto('t', 't1', { giro: 8 })
    const g = espacoDoTexto(desenho(torto, forma('f', { x: 720, y: 400 })), torto)
    expect([g.x0, g.x1]).toEqual([200, 700])
  })
  it('a barra fina encostada nele cresce com ele; as outras formas, não', () => {
    const t = texto('t', 't1', { x: 200, y: 400, w: 500, h: 96 })
    const barra = forma('barra', { x: 180, y: 396, w: 12, h: 104 })
    const longe = forma('longe', { x: 120, y: 396, w: 12, h: 104 })
    const curta = forma('curta', { x: 704, y: 396, w: 12, h: 40 })
    const d = desenho(barra, longe, curta, forma('placa'), t)
    expect(barrasDo(d, t).map((c) => c.id)).toEqual(['barra'])
    expect(barrasDo(d, { ...t, giro: 4 })).toEqual([])
  })
})

describe('o template que nasce dele', () => {
  const placa = forma('p', { cor: '#1b1464', raio: 32, contorno: '#ffd23f', traco: 5 })
  const t = texto('t', 't1', { fonte: 'anton', peso: 400, px: 120, x: 200, y: 400, w: 600, h: 140, cor: '#ffffff', realce: '#ff5c8a', ent: 'mola', enf: 'marca' })
  const s = texto('s', 't2', { fonte: 'poppins', peso: 600, px: 44, x: 200, y: 560, w: 400, h: 60, cor: '#c9d1ff' })
  const d = desenho(placa, t, s)
  const k = fichaDoDesenho(d, 'meu:1', ' Meu quadro ', FONTES)
  it('leva as cores, as letras, a placa, a entrada, a saída e o som, com o desenho dentro', () => {
    expect(k).toMatchObject({ id: 'meu:1', n: 'Meu quadro', placa: 'contorno', entrada: 'mola', enfase: 'marca', saida: 'some', som: 'suave', fontes: { titulo: 'anton', texto: 'poppins' }, pesos: { titulo: 400, texto: 600 } })
    expect(k.cores).toMatchObject({ fundo: '#1b1464', tinta: '#ffffff', destaque: '#ff5c8a' })
    expect(k.livre).toBe(d)
    expect(fichaDoDesenho(d, 'x', '   ', FONTES).n).toBe('Meu motion')
  })
  it('sem forma nenhuma, a placa é o fundo do texto; sem fundo, não há placa', () => {
    const comFundo = fichaDoDesenho(desenho({ ...t, fundo: { cor: '#0057ff', raio: 10, folga: 20, jeito: 'linhas' } }), 'x', 'X', FONTES)
    expect(comFundo).toMatchObject({ placa: 'solida', tiras: true, cores: { fundo: '#0057ff' } })
    expect(fichaDoDesenho(desenho(t), 'x', 'X', FONTES).placa).toBe('nada')
    const qual = (o: Partial<CamadaForma>) => fichaDoDesenho(desenho(forma('p', o), t), 'x', 'X', FONTES).placa
    expect([qual({ qual: 'pincel' }), qual({ qual: 'rasgo' }), qual({ cor2: '#ff0000' }), qual({ cor: null, contorno: '#ffffff', traco: 4 }), qual({})]).toEqual(['pincel', 'papel', 'degrade', 'contorno', 'solida'])
  })
  it('o texto dos outros tipos sempre se lê, com as cores que forem', () => {
    for (const cor of ['#ffffff', '#101014', '#ffe600', '#00ff88', '#ff3355']) for (const fundo of ['#ffffff', '#101014', '#ffe600', '#1b1464']) {
      if (contraste(cor, fundo) < 3) continue
      const f = fichaDoDesenho(desenho(forma('p', { cor: fundo }), { ...t, cor, realce: cor }), 'x', 'X', FONTES)
      expect(f.cores.tinta).toBe(cor)
      expect(contraste(f.cores.destaque, f.cores.fundo), cor + ' em ' + fundo).toBeGreaterThan(1.3)
    }
  })
  it('mudado no estúdio, o template só muda no que veio do que mudou; o que a pessoa trocou nele fica', () => {
    const dela = { ...k, n: 'Outro nome', cores: { ...k.cores, extra: '#123456' }, textura: 'grao' as const }
    const n = comOutroDesenho(dela, desenho({ ...placa, cor: '#7a0019' }, t, s), FONTES)
    expect(n).toMatchObject({ n: 'Outro nome', textura: 'grao', fontes: k.fontes, entrada: 'mola' })
    expect(n.cores).toMatchObject({ fundo: '#7a0019', extra: '#123456', tinta: '#ffffff' })
    expect(n.livre!.camadas[0]).toMatchObject({ cor: '#7a0019' })
    // (num template pronto, o desenho só entra nele)
    expect(comOutroDesenho(KITS[0], d, FONTES)).toEqual({ ...KITS[0], livre: d })
  })
  it('trocar as cores e as letras do template troca as do desenho', () => {
    const cores = { ...k.cores, fundo: '#003322', destaque: '#00ffaa' }
    const n = vestirDesenho(d, k, { cores, fontes: { ...k.fontes, titulo: 'montserrat' } })
    expect(n.camadas[0]).toMatchObject({ cor: '#003322' })
    expect(n.camadas[1]).toMatchObject({ realce: '#00ffaa', fonte: 'montserrat', cor: '#ffffff' })
    expect(n.camadas[2]).toMatchObject({ fonte: 'poppins' })
    expect(vestirDesenho(d, k, k)).toBe(d)
  })
  it('numa variação da IA, a letra clara direto sobre o vídeo não escurece; sobre uma placa, ela segue a cor nova', () => {
    const solta = texto('z', 't3', { x: 1200, y: 100, w: 300 })
    const d2 = desenho(placa, t, solta)
    const claro = { cores: { ...k.cores, fundo: '#ffffff', tinta: '#101014' }, fontes: k.fontes }
    const cor = (daIA: boolean) => vestirDesenho(d2, k, claro, daIA).camadas.map((c) => c.tipo !== 'imagem' && c.cor)
    expect(cor(true)).toEqual(['#ffffff', '#101014', '#ffffff'])
    expect(cor(false)).toEqual(['#ffffff', '#101014', '#101014'])
  })
})
