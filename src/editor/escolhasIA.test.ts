// "Editar o vídeo todo com Zivo IA": o que está nos cartões existe no editor, como as escolhas vão escritas para a IA e a cara da demonstração.
import { describe, expect, it } from 'vitest'
import { formaDoPlano, MODELO, NAO, planoPadrao, QUANTOS, SEM_ESCOLHAS, type Escolhas, type Forma } from '../core/edicaoIA'
import { contraste, tresDoEsquema } from '../core/kits'
import { MO_TPL } from '../core/motion'
import { opcoesEdicao } from './catalogoIA'
import { MAX_CONTE, MAX_MSG } from './conversaIA'
import {
  abaDe, ABAS, CARA_CLIMA, coresDoVideo, escolheuAlgo, escolhido, exemplosDe, marcado, marcar, marcasDe, nasCores, nomesDoVisual, PALETAS,
  pedidoDasEscolhas, TIPOS_VIDEO, visualDasEscolhas, visualDoPlano,
} from './escolhasIA'
import { resolverKit } from './kits'
import { pedidoDoModelo, TUDO_DO_MODELO } from './seguirModelo'
import { CLIMAS } from './sonsIA'

const OP = opcoesEdicao()
const e = (x: Partial<Escolhas> = {}): Escolhas => ({ ...SEM_ESCOLHAS, ...x })
/** Todos os cartões marcados, com o pedido para a música no tamanho máximo do campo e muitas mídias da pessoa. */
const TUDO = e({
  tipo: 'redes', ritmo: 'muitos', cores: ['#e11d74', '#14b8a6'], trilha: 'corporativa', pedido: 'p'.repeat(160), template: 'recortes', impacto: 'sim', legendas: 'palavra', lugar: 'meio',
  origem: 'duas', midias: 'cinematografico', minhas: Array.from({ length: 300 }, (_, i) => 'm' + i), cobrir: 'sim',
})
const TIPOS = ['', ...TIPOS_VIDEO.map((t) => t.id)]

describe('os cartões', () => {
  it('os exemplos de cada tipo usam só o que o editor tem', () => {
    for (const t of TIPOS)
      for (const x of exemplosDe(t)) {
        const onde = t + ' ' + x.template
        expect(OP.templates, onde).toContain(x.template)
        expect(OP.legendas, onde).toContain(x.legendas)
        expect(OP.climas, onde).toContain(x.trilha)
        expect(OP.estilosMidia, onde).toContain(x.midias)
        expect(QUANTOS, onde).toContain(x.ritmo)
      }
  })
  it('os motions da demonstração preenchem os campos do tipo deles', () => {
    for (const t of TIPOS)
      for (const [tpl, campos] of visualDasEscolhas(e({ tipo: t }), false).motions) {
        expect(Object.keys(campos).sort(), t + ' ' + tpl).toEqual(MO_TPL[tpl].campos.map(([k]) => k).sort())
      }
  })
  it('onze tipos (o outro cartão é deixar com a IA), com um ícone para cada um; num jogo e num tutorial, as gravações da pessoa cobrem o vídeo', () => {
    expect(TIPOS_VIDEO).toHaveLength(11)
    for (const x of ['id', 'k', 'n', 'pede'] as const) expect(new Set(TIPOS_VIDEO.map((t) => t[x])).size, x).toBe(11)
    expect(TIPOS_VIDEO.filter((t) => t.cobre).map((t) => t.id)).toEqual(['gameplay', 'tutorial'])
  })
  it('cada clima tem o seu ritmo e as suas cores', () => {
    for (const [k, c] of Object.entries(CARA_CLIMA)) {
      expect(c.onda, k).toHaveLength(14)
      expect(Math.min(...c.onda) > 0 && Math.max(...c.onda) <= 1 && c.v > 0, k).toBe(true)
    }
    expect(new Set(Object.values(CARA_CLIMA).map((c) => c.cores.join())).size).toBe(Object.keys(CLIMAS).length)
  })
})

describe('o que está escolhido em cada aba', () => {
  const nomes = (x: Escolhas) => ABAS.map((a) => escolhido(a.id, x))
  it('vazio quando a IA escolhe', () => {
    expect(nomes(e())).toEqual(ABAS.map(() => ''))
    expect(escolheuAlgo(e())).toBe(false)
    expect(marcasDe(e())).toEqual([])
  })
  it('o nome de cada escolha', () => {
    expect(nomes(TUDO)).toEqual(['Reels e Shorts', 'As suas cores', 'Corporativa', resolverKit('recortes').n, 'Palavra a palavra', '300 suas e da Zivo IA'])
    expect(nomes(e({ trilha: NAO, template: NAO, legendas: NAO, midias: NAO })).slice(2)).toEqual(['Sem música', 'Sem motions', 'Sem legendas', 'Sem mídias'])
  })
  it('as mídias: as criadas pela IA, as da pessoa ou as duas', () => {
    const n = (x: Partial<Escolhas>) => escolhido('midias', e(x))
    expect([n({ origem: 'ia' }), n({ midias: '3d' }), n({ minhas: ['a'] }), n({ minhas: ['a', 'b'] })]).toEqual(['Criadas pela Zivo IA', '3D', '1 sua', '2 suas'])
    expect([n({ origem: 'minhas' }), n({ origem: 'duas' }), n({ origem: 'duas', minhas: ['a'] })]).toEqual(['Escolha quais', 'Suas e da Zivo IA', '1 sua e da Zivo IA'])
  })
  it('o que não é um cartão também aparece', () => {
    expect(nomes(e({ ritmo: 'poucos', pedido: 'só piano', template: MODELO, lugar: 'alto', origem: 'ia' }))).toEqual(['Ritmo calmo', '', 'Do seu jeito', 'Como o modelo', 'No alto', 'Criadas pela Zivo IA'])
    expect(escolheuAlgo(e({ pedido: '  ' }))).toBe(false)
  })
  it('os momentos de impacto, sem um template escolhido', () => {
    const so = (['sim', 'nao'] as const).map((impacto) => e({ impacto }))
    expect(so.map((x) => escolhido('motions', x))).toEqual(['Com impacto', 'Sem impacto'])
    expect(so.map((x) => marcasDe(x))).toEqual([[{ k: 'motions', txt: 'Com momentos de impacto' }], [{ k: 'motions', txt: 'Sem momentos de impacto' }]])
    expect(so.map((x) => pedidoDasEscolhas(x).split('\n')[1])).toEqual(['- motions.usar: true, motions.impacto: true', '- motions.impacto: false'])
    // (sem motions, eles também não entram)
    const nada = e({ impacto: 'sim', template: NAO })
    expect([marcasDe(nada).length, pedidoDasEscolhas(nada).includes('impacto'), visualDasEscolhas(nada, false).impacto]).toEqual([1, false, false])
  })
  it('no recado, uma marca para cada escolha', () => {
    expect(marcasDe(TUDO).map((m) => m.k)).toEqual(['redes', 'estilo', 'cores', 'trilha', 'motions', 'motions', 'legendas', 'minhas', 'midias'])
    expect(marcasDe(e({ trilha: 'calma', pedido: 'só piano', legendas: 'palavra', lugar: 'meio' })).map((m) => m.txt)).toEqual(['Trilha calma: só piano', 'Legendas: Palavra a palavra, no meio'])
  })
})

describe('as cores prontas', () => {
  it('cada par tem o seu nome, e a edição usa as três cores como estão no cartão', () => {
    expect(new Set(PALETAS.map((p) => p.n)).size).toBe(PALETAS.length)
    expect(new Set(PALETAS.map((p) => p.c.join())).size).toBe(PALETAS.length)
    for (const { n, c } of PALETAS) {
      expect(tresDoEsquema(c), n).toEqual(c)
      expect(new Set(c).size, n).toBe(3)
      expect(escolhido('cores', e({ cores: c }))).toBe(n)
      expect(marcasDe(e({ cores: c }))).toEqual([{ k: 'cores', txt: n }])
    }
  })
  it('outras são as da própria pessoa', () => {
    const minhas = e({ cores: ['#123456', '#fedcba'] })
    expect([escolhido('cores', e()), escolhido('cores', minhas), marcasDe(minhas)[0].txt]).toEqual(['', 'As suas cores', 'Com as minhas cores'])
  })
  it('em toda galeria, o cartão marcado é o da escolha', () => {
    const cores = PALETAS[3].c
    for (const [aba, v] of [['estilo', 'aula'], ['trilha', 'calma'], ['motions', 'neon'], ['legendas', 'pop'], ['midias', '3d'], ['cores', cores.join(' ')]] as const) {
      const { campo } = abaDe(aba)
      expect([v, ''].map((x) => marcado(campo, { ...TUDO, ...marcar(campo, x) })), aba).toEqual([v, ''])
    }
    expect([marcar('cores', cores.join(' ')), marcar('cores', '')]).toEqual([{ cores }, { cores: null }])
  })
})

describe('as escolhas por escrito, para a IA', () => {
  const forma = formaDoPlano(OP)
  /** O campo do plano (com as opções dele), pelo caminho escrito: "trilha.clima". */
  const campo = (nome: string) => nome.split('.').reduce<Forma | undefined>((f, k) => (f && typeof f === 'object' && !Array.isArray(f) ? (f as Record<string, Forma>)[k] : undefined), forma)
  it('todo campo citado existe no plano, com um valor que ele aceita', () => {
    const sem = e({ trilha: NAO, template: NAO, legendas: NAO, midias: NAO })
    let vistos = 0
    for (const x of [TUDO, sem, { ...TUDO, template: MODELO }])
      for (const [, nome, valor] of pedidoDasEscolhas(x).matchAll(/(?:^- |, )((?:[a-z]+\.[a-z_]+)|cor[12]): ([^\s,]+)/gm)) {
        const f = campo(nome)
        expect(f, nome).toBeDefined()
        if (Array.isArray(f)) expect(f, nome).toContain(valor)
        if (f === 'simnao') expect(valor, nome).toMatch(/^(true|false)$/)
        vistos++
      }
    expect(vistos).toBeGreaterThan(25)
  })
  it('o que foi deixado de fora não leva mais nada', () => {
    const t = pedidoDasEscolhas(e({ trilha: NAO, pedido: 'só piano', legendas: NAO, lugar: 'meio', midias: NAO, origem: 'ia' }))
    expect(t).toContain('trilha.usar: false')
    expect(t).toContain('midias.usar: false')
    expect(t).not.toMatch(/piano|lugar|midias\.estilo/)
  })
  it('as mídias da pessoa vão pela quantidade, sem os nomes delas; o jogo e a tela cobrem o vídeo sozinhos', () => {
    const t = (x: Partial<Escolhas>) => pedidoDasEscolhas(e(x)).split('\n').filter((l) => /m[ií]dia/.test(l) && l.startsWith('- '))
    expect(t({ minhas: ['a', 'b'] })).toEqual(['- midias.usar: false', '- 2 mídias minhas entram nos momentos certos (o aplicativo põe)'])
    expect(t({ tipo: 'gameplay', minhas: ['a'] })[1]).toContain('uma mídia minha entra cobrindo quase o vídeo todo')
    expect(t({ tipo: 'gameplay', minhas: ['a'], cobrir: 'nao' })[1]).toContain('nos momentos certos')
    expect(t({ origem: 'duas', minhas: ['a'] })).toEqual(['- midias.usar: true', '- uma mídia minha entra nos momentos certos (o aplicativo põe): crie só as que faltarem'])
    expect(t({ midias: NAO, minhas: ['a'] })).toEqual(['- midias.usar: false'])
  })
  it('sem escolhas não escreve nada; só com o tipo, vão as palavras da pessoa', () => {
    expect(pedidoDasEscolhas(e())).toBe('')
    expect(pedidoDasEscolhas(e({ tipo: 'aula' }))).toBe(TIPOS_VIDEO.find((t) => t.id === 'aula')!.pede)
  })
  it('com tudo escolhido, um vídeo de modelo e o texto no máximo, o recado ainda vai inteiro', () => {
    // (deixar uma parte do modelo de fora também se escreve, e o que a pessoa define sai dele: valem todas as combinações)
    const partes = <T,>(xs: T[]) => Array.from({ length: 2 ** xs.length }, (_, n) => xs.filter((_, i) => n & (1 << i)))
    const doModelo = partes(TUDO_DO_MODELO)
    const { tipo: _, ...resto } = TUDO
    let maior = 0
    for (const campos of partes(Object.keys(resto) as (keyof typeof resto)[])) {
      const x = e(Object.fromEntries(campos.map((k) => [k, TUDO[k]])))
      const modelo = Math.max(...doModelo.map((segue) => pedidoDoModelo(segue, x).length))
      maior = Math.max(maior, modelo + 1 + pedidoDasEscolhas(x).length)
    }
    for (const t of TIPOS_VIDEO) expect(maior + 1 + t.pede.length + 1 + MAX_CONTE, t.id).toBeLessThanOrEqual(MAX_MSG)
  })
})

describe('a cara da demonstração', () => {
  it('o que a pessoa não escolheu vem de um exemplo do tipo, outro a cada volta', () => {
    for (const t of TIPOS) {
      const xs = exemplosDe(t)
      for (let i = 0; i < xs.length * 2; i++) {
        const v = visualDasEscolhas(e({ tipo: t }), false, i)
        const x = xs[i % xs.length]
        expect([v.kit?.id, v.legenda?.estilo, v.clima, v.midia, v.ritmo]).toEqual([x.template, x.legendas, x.trilha, x.midias, x.ritmo])
      }
    }
  })
  it('o que ela escolheu fica em todas as voltas', () => {
    for (let i = 0; i < 4; i++) {
      const v = visualDasEscolhas(TUDO, true, i)
      expect([v.kit?.id, v.legenda?.estilo, v.legenda?.y, v.clima, v.midia, v.ritmo]).toEqual(['recortes', 'palavra', 50, 'corporativa', 'cinematografico', 'muitos'])
      expect(nomesDoVisual(v)).toBe(['Corporativa', resolverKit('recortes').n, 'Palavra a palavra', 'Minhas mídias', 'Cinematográfico'].join(' · '))
      expect([v.minhas.length, v.cobre, v.cena]).toEqual([300, true, ''])
    }
  })
  it('num jogo ou num tutorial, a demonstração já mostra a gravação que ela vai pôr; com as dela escolhidas, mostra as dela', () => {
    const v = (x: Partial<Escolhas>) => { const { minhas, cobre, cena } = visualDasEscolhas(e(x), false); return [minhas.length, cobre, cena] }
    expect([v({ tipo: 'gameplay' }), v({ tipo: 'tutorial' }), v({ tipo: 'vlog' })]).toEqual([[0, true, 'jogo'], [0, true, 'tela'], [0, false, '']])
    expect([v({ tipo: 'gameplay', minhas: ['a'] }), v({ tipo: 'gameplay', cobrir: 'nao' }), v({ tipo: 'gameplay', origem: 'ia' })]).toEqual([[1, true, ''], [0, false, ''], [0, false, '']])
  })
  it('sem música, motions, legendas nem imagens', () => {
    const v = visualDasEscolhas(e({ trilha: NAO, template: NAO, legendas: NAO, midias: NAO }), false)
    expect([v.clima, v.kit, v.legenda, v.midia]).toEqual(['', null, null, ''])
    expect(nomesDoVisual(v)).toBe('')
  })
  it('com um vídeo de modelo, o exemplo sai nas cores dele', () => {
    const v = visualDasEscolhas(e({ template: MODELO }), false, 0, ['#e11d74', '#14b8a6'])
    expect([v.kit!.cores.destaque, v.kit!.cores.destaque2]).toEqual(['#e11d74', '#14b8a6'])
    expect(nomesDoVisual(v)).toContain('Como o modelo')
  })
  it('pelo plano: o que ele liga, com a legenda no lugar e no tamanho dele', () => {
    const p = planoPadrao(OP, { dur: 40, vertical: true })
    const v = visualDoPlano({ ...p, legendas: { ...p.legendas, tam: 'grande', lugar: 'alto' }, midias: { ...p.midias, usar: false } }, true, 'redes')
    expect(v).toMatchObject({ clima: p.trilha.clima, midia: '', ritmo: 'medida', legenda: { estilo: 'palavra', tam: 125, y: 14 } })
    expect(v.motions).toBe(TIPOS_VIDEO[0].motions)
  })
})

describe('as cores da pessoa', () => {
  const kit = resolverKit('neon')
  it('entram no lugar dos destaques do template, que continua o mesmo', () => {
    const k = nasCores(kit, ['#e11d74', '#14b8a6'])
    expect(k).toMatchObject({ id: 'neon', placa: kit.placa, fontes: kit.fontes })
    expect([k.cores.destaque, k.cores.destaque2, k.cores.extra]).toEqual(coresDoVideo(['#e11d74', '#14b8a6'], kit))
    expect(nasCores(kit, ['#e11d74', '#14b8a6', '#ffd23f']).cores.extra).toBe('#ffd23f')
    expect(k.cores.fundo).toBe(kit.cores.fundo)
  })
  it('num template de placa colorida, a placa também muda: ele não continua verde-limão com azul e laranja escolhidos', () => {
    const lima = resolverKit('cinetico')
    const k = nasCores(lima, ['#2f6bff', '#ff8a1f'])
    expect([k.cores.fundo, k.cores.destaque]).toEqual(coresDoVideo(['#2f6bff', '#ff8a1f'], lima).slice(0, 2))
    expect(k).toMatchObject({ id: 'cinetico', placa: lima.placa, fontes: lima.fontes })
    // os cartões mostram a paleta como ela fica no vídeo
    for (const p of PALETAS) expect(contraste(nasCores(lima, p.c).cores.tinta, nasCores(lima, p.c).cores.fundo), p.n).toBeGreaterThanOrEqual(3.6)
  })
  it('as mesmas cores dão sempre o mesmo objeto; sem cores, é o próprio template', () => {
    expect(nasCores(kit, ['#e11d74', '#14b8a6'])).toBe(nasCores(kit, ['#e11d74', '#14b8a6']))
    expect(nasCores(kit, null)).toBe(kit)
  })
  it('o destaque das legendas é sempre lido em cima do vídeo, mesmo com uma cor escura', () => {
    for (const cores of [null, ['#0b1b4d', '#3a0b2e'], ['#ffffff', '#000000'], ['#e11d74', '#14b8a6']] as Escolhas['cores'][]) {
      const v = visualDasEscolhas(e({ cores, legendas: 'palavra' }), false)
      expect(contraste(v.legenda!.ac, '#101014'), String(cores)).toBeGreaterThanOrEqual(4.4)
    }
  })
})
