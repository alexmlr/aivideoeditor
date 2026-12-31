// A abertura feita a partir da arte: o que vem da IA é conferido, o que a pessoa escolheu vale, e o pedido cabe no que a função aceita.
import { describe, expect, it } from 'vitest'
import {
  arteDaIA, arteGuardada, arteParaIA, comALogo, comDirecaoArte, comLogo, direcaoArteGuardada, ehArte, guiaArte, logoGuardada, MAX_ELEMENTOS, modeloComArte, NOMES_ARTE, OPCOES_ARTE, opcoesArte,
  partesDaArte, quantasDaArte, recadoArte, recadoMudancas, SEM_DIRECAO_ARTE, semRepetirArte, temDetalhe, temposDaArte, type ArteAbertura, type LogoArte, type ParteArte,
} from './arteAbertura'
import { exemploComLogo } from './artesExemplo'
import type { FormaKit } from './formasKit'
import { contraste, KITS } from './kits'
import { guiaKit } from './motionIA'

const FONTES = new Set(KITS.flatMap((k) => Object.values(k.fontes)))
const circulo = (i: number) => ({ d: `M${10 + i} 10L90 10L90 90L10 90Z`, tipo: 'cheia', cor: 'destaque' })
const daIA = (o: object = {}) => ({
  nome: 'Feira Livre', descricao: 'Frutas recortadas', placa: 'papel', cores: { fundo: '#f6e7c8', tinta: '#2a1a10', destaque: '#e4452b', destaque2: '#2f7d4f', extra: '#f2b632' },
  formas: Array.from({ length: 8 }, (_, i) => circulo(i * 3)), arranjo: 'explode', cenario: 'raios', ritmo: 'rapido', ...o,
})
const arte = (o: object = {}) => arteDaIA(daIA(o), 'arte-1', FONTES)!
const LOGO: LogoArte = { id: 'logo-1', w: 1200, h: 440, fundo: '#0c1026', cores: ['#2f6bff', '#a040ff', '#33ddff'], partes: 4 }

describe('a ficha que volta da IA', () => {
  it('guarda as cores, os elementos e o jeito de acontecer', () => {
    const a = arte()
    expect(a).toMatchObject({ id: 'arte-1', arranjo: 'explode', cenario: 'raios', ritmo: 'rapido', kit: { n: 'Feira Livre', placa: 'papel', cores: { destaque: '#e4452b' } } })
    expect(a.kit.formas).toHaveLength(MAX_ELEMENTOS)
  })
  it('o que não existe dá lugar ao mais comum, e sem ficha não há abertura', () => {
    expect(arte({ arranjo: 'foguete', cenario: 3, ritmo: null })).toMatchObject({ arranjo: 'moldura', cenario: 'liso', ritmo: 'vivo' })
    expect(arte({ formas: 'nenhuma' }).kit.formas).toBeUndefined()
    expect(arteDaIA({ nome: 'x' }, 'arte-2', FONTES)).toBeNull()
    expect(arteDaIA(null, 'arte-2', FONTES)).toBeNull()
  })
  it('volta igual do que ficou guardado', () => {
    const a = { ...arte(), kit: { ...arte().kit, de: 'arte.png', capa: 'data:image/jpeg;base64,AA' } }
    expect(arteGuardada(JSON.parse(JSON.stringify(a)), FONTES)).toEqual(a)
    for (const ruim of [null, 'x', {}, { id: 'k12', kit: a.kit }, { ...a, kit: null }]) expect(arteGuardada(ruim, FONTES)).toBeNull()
  })
  it('as escolhas da pessoa valem mais do que as da IA', () => {
    expect(comDirecaoArte(arte(), SEM_DIRECAO_ARTE)).toEqual(arte())
    expect(comDirecaoArte(arte(), { ...SEM_DIRECAO_ARTE, arranjo: 'lado', ritmo: 'calmo' })).toMatchObject({ arranjo: 'lado', cenario: 'raios', ritmo: 'calmo' })
    expect(direcaoArteGuardada({ arranjo: 'lado', revela: 'x', cenario: 'nada' })).toEqual({ arranjo: 'lado', revela: null, cenario: null, ritmo: null })
    expect(quantasDaArte({ ...SEM_DIRECAO_ARTE, arranjo: 'lado', ritmo: 'vivo' })).toBe(2)
  })
})

describe('com a logo da pessoa', () => {
  it('o movimento passa a ser o jeito de a logo aparecer', () => {
    expect([partesDaArte(false), partesDaArte(true)]).toEqual([['arranjo', 'cenario', 'ritmo'], ['revela', 'cenario', 'ritmo']])
    const d = { ...SEM_DIRECAO_ARTE, arranjo: 'lado' as const, revela: 'traco' as const }
    expect([quantasDaArte(d, false), quantasDaArte(d, true)]).toEqual([1, 1])
    expect(quantasDaArte({ ...d, revela: null }, true)).toBe(0)
    expect(comDirecaoArte(arte(), d)).toMatchObject({ arranjo: 'lado', revela: 'traco' })
  })
  it('entra em qualquer uma, com o jeito que a IA escolheu ou, sem ele, um diferente para cada', () => {
    const tres = [arte(), arte(), arte({ revela: 'fatias' })].map((a, i) => comALogo(a, LOGO, i))
    expect(tres.map((a) => [a.revela, a.logo!.id])).toEqual([['luz', 'logo-1'], ['partes', 'logo-1'], ['fatias', 'logo-1']])
    const iguais = semRepetirArte([arte({ revela: 'impacto' }), arte({ revela: 'impacto' }), arte({ revela: 'impacto' })].map((a) => comALogo(a, LOGO)), SEM_DIRECAO_ARTE)
    expect(new Set(iguais.map((a) => a.revela)).size).toBe(3)
    expect(semRepetirArte(iguais.map((a) => ({ ...a, revela: 'luz' as const })), { ...SEM_DIRECAO_ARTE, revela: 'luz' }).every((a) => a.revela === 'luz')).toBe(true)
  })
  it('sem ela, volta a ser só os elementos', () => {
    const sem = comALogo(comALogo(arte(), LOGO), null)
    expect(sem).toEqual(arte())
    expect(Object.keys(sem)).not.toContain('logo')
  })
  it('é a estrela só quando está mesmo no modelo', () => {
    const logo = { nome: 'Logo.webp', arquivo: new Blob(), url: 'blob:x', w: 1200, h: 440 }
    const a = comALogo(arte(), LOGO)
    expect([comLogo({ arte: a, logo }), comLogo({ arte: a }), comLogo({ arte: arte(), logo }), comLogo({ logo })]).toEqual([true, false, false, false])
  })
  it('volta igual do que ficou guardado, e uma estragada fica de fora', () => {
    const a = comALogo(arte(), { ...LOGO, difusa: true })
    expect(arteGuardada(JSON.parse(JSON.stringify(a)), FONTES)).toEqual(a)
    expect(arteGuardada({ ...a, logo: { id: '', w: 1, h: 1 } }, FONTES)!.logo).toBeUndefined()
    for (const ruim of [null, 'x', {}, { ...LOGO, w: 0 }, { ...LOGO, h: 'a' }]) expect(logoGuardada(ruim)).toBeUndefined()
    expect(logoGuardada({ ...LOGO, fundo: 'azul', cores: ['#2f6bff', 7, 'x'], partes: 99 })).toEqual({ ...LOGO, fundo: '', cores: ['#2f6bff'], partes: 12 })
  })
  it('o exemplo com ela usa o fundo e as cores dela, e tudo se lê', () => {
    for (const l of [LOGO, { ...LOGO, fundo: '', cores: ['#101010'] }, { ...LOGO, fundo: '', cores: ['#ffffff', '#fff2a8'] }, { ...LOGO, fundo: '#ffffff', cores: [] }]) {
      const { kit, logo, revela } = exemploComLogo(l)
      expect([logo, revela]).toEqual([l, 'luz'])
      if (l.fundo) expect(kit.cores.fundo).toBe(l.fundo)
      for (const c of [kit.cores.destaque, kit.cores.destaque2, kit.cores.extra]) expect(contraste(c, kit.cores.fundo)).toBeGreaterThanOrEqual(1.69)
      expect(contraste(kit.cores.tinta, kit.cores.fundo)).toBeGreaterThan(4.5)
      // (sobre o fundo escolhido para ela, a logo também aparece)
      for (const c of l.cores) expect(contraste(c, kit.cores.fundo)).toBeGreaterThan(1.5)
    }
  })
})

it('três no mesmo pedido saem com movimentos diferentes, menos no que a pessoa escolheu', () => {
  const tres = [arte(), arte(), arte({ arranjo: 'moldura' })]
  const xs = semRepetirArte(tres, SEM_DIRECAO_ARTE)
  expect(xs.map((a) => a.arranjo)).toEqual(['explode', 'moldura', 'gigante'])
  expect(new Set(xs.map((a) => a.cenario)).size).toBe(3)
  expect(semRepetirArte(tres, { ...SEM_DIRECAO_ARTE, arranjo: 'explode' }).map((a) => a.arranjo)).toEqual(['explode', 'explode', 'moldura'])
})

it('na vinheta, as cores são as da arte, e o texto da pessoa fica', () => {
  const m = modeloComArte({ id: 'neon', titulo: 'Meu título', sub: '', c1: '#111111', c2: '#222222', cf: '#333333' }, arte())
  expect(m).toMatchObject({ id: 'arte-1', titulo: 'Meu título', c1: '#e4452b', c2: '#2f7d4f', arte: { arranjo: 'explode' } })
  expect(m.cf).toBeUndefined()
  expect(ehArte(m.id)).toBe(true)
  expect(ehArte('neon')).toBe(false)
})

it('a cor dos detalhes só se troca onde ela pinta alguma coisa', () => {
  const a = { ...arte(), arranjo: 'moldura', cenario: 'liso', logo: undefined } as ArteAbertura
  const com = (cor: string, o: Partial<ArteAbertura> = {}) => temDetalhe({ ...a, ...o, kit: { ...a.kit, formas: [{ ...circulo(1), cor } as FormaKit] } })
  expect(com('extra')).toBe(true)
  expect(com('destaque')).toBe(false)
  for (const o of [{ arranjo: 'explode' }, { arranjo: 'desfile' }, { cenario: 'degrade' }] as const) expect(com('destaque', o), JSON.stringify(o)).toBe(true)
  // (sem elementos, entram três formas simples, e uma delas é dessa cor)
  expect(temDetalhe({ ...a, kit: { ...a.kit, formas: undefined } })).toBe(true)
})

describe('os tempos', () => {
  const todas: Pick<ArteAbertura, 'arranjo' | 'ritmo' | 'kit'>[] = OPCOES_ARTE.arranjo.flatMap((arranjo) => OPCOES_ARTE.ritmo.map((ritmo) => ({ arranjo, ritmo, kit: arte().kit })))
  const comEla = OPCOES_ARTE.revela.flatMap((revela) => OPCOES_ARTE.ritmo.flatMap((ritmo) => [1, 4, 12].map((partes) => ({ ...arte(), revela, ritmo, logo: { ...LOGO, partes } }))))
  it('tudo já entrou bem antes do fim, da mais curta à mais longa, com a logo e sem ela', () => {
    for (const a of [...todas, ...comEla])
      for (const D of [2, 3, 4, 8, 15]) {
        const logo = 'revela' in a
        const t = temposDaArte(a, D, logo)
        const oque = (logo ? (a as ArteAbertura).revela + ' ' + (a as ArteAbertura).logo!.partes : a.arranjo) + ' ' + a.ritmo + ' ' + D
        expect(Math.max(...t.els, t.tit, t.sub, t.vira ?? 0), oque).toBeLessThan(D * 0.72)
        expect(Math.min(...t.els), oque).toBeGreaterThanOrEqual(0)
        expect(t.els.every((x, i) => !i || x > t.els[i - 1]), oque).toBe(true)
      }
  })
  it('com a logo, o título só entra depois de ela estar inteira, e cada letra tem a sua vez', () => {
    for (const a of comEla)
      for (const D of [2, 4, 8]) {
        const t = temposDaArte(a, D, true)
        const oque = a.revela + ' ' + a.logo.partes + ' ' + a.ritmo + ' ' + D
        expect(t.vira, oque).toBeGreaterThan(t.els[t.els.length - 1])
        expect(t.tit, oque).toBeGreaterThan(t.vira!)
        if (a.revela === 'partes') expect(t.els, oque).toHaveLength(a.logo.partes)
      }
    // (a arte sabe como a logo apareceria, mas ela não está no modelo: vale o arranjo)
    expect(temposDaArte(comEla[0], 4)).toEqual(temposDaArte({ ...arte(), ritmo: comEla[0].ritmo }, 4))
  })
  it('o calmo entra mais devagar que o rápido', () => {
    const em = (ritmo: ArteAbertura['ritmo']) => temposDaArte({ arranjo: 'explode', ritmo, kit: arte().kit }, 4).tit
    expect(em('calmo')).toBeGreaterThan(em('vivo'))
    expect(em('vivo')).toBeGreaterThan(em('rapido'))
  })
})

describe('o pedido', () => {
  const pedido = { lado: 'abre' as const, titulo: 'T'.repeat(200), sub: 'S'.repeat(200), pe: true, dir: { ...SEM_DIRECAO_ARTE, arranjo: 'gigante' as const, revela: 'traco' as const, ritmo: 'vivo' as const }, quantas: 3 }
  const comAsImagens = { ...pedido, logo: { logo: { ...LOGO, difusa: true, cores: ['#2f6bff', '#a040ff', '#33ddff', '#112233', '#445566', '#778899'], partes: 12 }, na: 5, so: 6 } }
  it('cabe no que a função publicada aceita', () => {
    expect((guiaKit() + '\n' + guiaArte(true)).length).toBeLessThanOrEqual(24000)
    for (const p of [pedido, { ...pedido, procura: true }, comAsImagens]) expect(recadoArte(p).length).toBeLessThanOrEqual(5000)
    // (os nomes das partes e das opções: só letras minúsculas)
    for (const [p, ops] of Object.entries(OPCOES_ARTE)) for (const x of [p, ...ops]) expect(x).toMatch(/^[a-z]{2,16}$/)
    const longa = arte({ formas: Array.from({ length: 6 }, (_, i) => ({ d: 'M0 0' + `L${i + 1}0 9${i}`.repeat(1) + 'L55 12'.repeat(80) + 'Z', tipo: 'cheia', cor: 'extra' })) })
    expect(longa.kit.formas).toHaveLength(6)
    expect(JSON.stringify(arteParaIA(comALogo(longa, LOGO))).length).toBeLessThanOrEqual(7000)
  })
  it('com a logo, ela é a estrela: a IA cria o que há em volta e nunca a redesenha', () => {
    const r = recadoArte(comAsImagens)
    for (const parte of ['A LOGO DA PESSOA É A ESTRELA', 'a imagem 5 é a arte da pessoa', 'a imagem 6 é só a logo', 'Nunca redesenhe a logo', '#0c1026', '#2f6bff', '12 partes soltas', 'uma luz em volta', 'revela = traco, ritmo = vivo', 'outro revela'])
      expect(r).toContain(parte)
    // (o arranjo que ela tinha marcado é das aberturas sem logo)
    expect(r).not.toContain('gigante')
    expect(r).not.toContain('Redesenhe de 4 a 6')
    const so = recadoArte({ ...comAsImagens, logo: { logo: { ...LOGO, partes: 1, fundo: '' }, na: 0, so: 0 } })
    expect(so).toContain('A LOGO DA PESSOA É A ESTRELA. Ela aparece')
    expect(so).toContain('uma peça só')
    // as opções da logo só vão quando pode haver uma
    expect([guiaArte().includes('revela'), guiaArte(true).includes('revela')]).toEqual([false, true])
    expect([Object.keys(opcoesArte(false)), Object.keys(opcoesArte(true))]).toEqual([['arranjo', 'cenario', 'ritmo'], ['arranjo', 'revela', 'cenario', 'ritmo']])
  })
  it('quando o editor não achou uma, a IA procura também', () => {
    expect(recadoArte({ ...pedido, procura: true })).toContain('veja se alguma imagem é a logo da pessoa')
    expect(recadoArte(pedido)).not.toContain('logo da pessoa')
  })
  it('diz para que serve, o título e o que a pessoa já decidiu', () => {
    const r = recadoArte(pedido)
    expect(r).toContain('A ABERTURA DO VÍDEO')
    expect(r).toContain('em pé (9:16)')
    expect(r).toContain('arranjo = gigante, ritmo = vivo')
    expect(recadoArte({ ...pedido, lado: 'fecha', dir: SEM_DIRECAO_ARTE, quantas: 1 })).not.toContain('já decidiu')
    expect(r).toContain('se veem na referência')
    expect(recadoArte({ ...pedido, semArte: true })).not.toContain('referência')
    expect(recadoMudancas([])).toContain('Livre')
    expect(recadoMudancas(['cores'], ' com roxo ')).toBe('- outra combinação de cores, mantendo o resto\n- Nas palavras da pessoa: com roxo')
  })
  it('toda opção tem nome e explicação', () => {
    for (const p of Object.keys(OPCOES_ARTE) as ParteArte[]) expect(Object.keys(NOMES_ARTE[p])).toEqual([...OPCOES_ARTE[p]])
  })
})
