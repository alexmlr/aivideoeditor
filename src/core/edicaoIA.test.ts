import { describe, expect, it } from 'vitest'
import {
  comEscolhas, emOrdem, escolhasDoPlano, formaDoPlano, lerPlano, ligada, ligar, MAX_MIDIAS, midiasBoas, MODELO, mudancas, NAO, outroTemplate, PARTES,
  origemDe, planoPadrao, planoParaIA, SEM_ESCOLHAS, TODAS, type Escolhas, type Forma, type OpcoesEdicao,
} from './edicaoIA'

const OP: OpcoesEdicao = {
  audio: ['auto', 'natural', 'podcast'],
  climas: ['calma', 'inspiradora', 'animada'],
  abre: ['aurora', 'cinetica', 'vidro'],
  fecha: ['inscreva', 'obrigado'],
  climasAbre: ['epica', 'elegante'],
  estilosMidia: ['realista', '3d'],
  templates: ['impacto', 'vidro', 'jornal'],
  legendas: ['palavra', 'classica'],
  miniaturas: ['impacto', 'limpo'],
}
const DEITADO = planoPadrao(OP, { dur: 300, vertical: false })
const EM_PE = planoPadrao(OP, { dur: 45, vertical: true })

describe('planoPadrao', () => {
  it('no vídeo em pé: legenda grande, sem abertura e mais mídias por minuto', () => {
    expect(EM_PE.abertura.usar).toBe(false)
    expect(EM_PE.legendas).toMatchObject({ usar: true, estilo: 'palavra' })
    expect(EM_PE.midias.n).toBe(6)
  })
  it('no deitado: abertura e encerramento', () => {
    expect(DEITADO.abertura.usar && DEITADO.encerramento.usar).toBe(true)
    expect(DEITADO.legendas.usar).toBe(false)
    expect(DEITADO.midias.n).toBe(MAX_MIDIAS)
  })
  it('só usa opções que existem', () => {
    const p = planoPadrao({ ...OP, climas: ['calma'], abre: ['vidro'], legendas: ['neon'] }, { dur: 60, vertical: true })
    expect([p.trilha.clima, p.abertura.modelo, p.legendas.estilo]).toEqual(['calma', 'vidro', 'neon'])
  })
  it('midiasBoas fica entre 2 e o máximo', () => {
    expect([midiasBoas(5, true), midiasBoas(9999, false)]).toEqual([2, MAX_MIDIAS])
  })
})

describe('lerPlano', () => {
  it('o que a IA manda é o que vale, e vai e volta igual', () => {
    const p = { ...DEITADO, cores: ['#ff0000', '#00ff00'] as [string, string], quadros: [2, 5], prioridade: emOrdem(['midias']), motions: { ...DEITADO.motions, template: 'jornal', doModelo: true } }
    expect(lerPlano(JSON.parse(JSON.stringify(planoParaIA(p))), OP, EM_PE)).toEqual({ ...p, abertura: { ...p.abertura }, resumo: p.resumo })
  })
  it('fora das opções, fica o de antes; maiúsculas não importam', () => {
    const p = lerPlano({ motions: { usar: true, template: 'JORNAL', quanto: 'demais' }, trilha: { clima: 'nenhum' }, midias: { quantas: 99, estilo: 'nenhum', tipo: 'video' } }, OP, DEITADO)!
    expect(p.motions).toEqual({ usar: true, template: 'jornal', doModelo: false, quanto: 'medida', impacto: false })
    expect(p.trilha.clima).toBe(DEITADO.trilha.clima)
    // (um campo que o plano não tem mais, de uma conversa antiga, não entra)
    expect(p.midias).toEqual({ ...DEITADO.midias, n: MAX_MIDIAS })
  })
  it('zero mídias é não usar mídias (e a quantidade de antes fica, para quando a pessoa ligar)', () => {
    const p = lerPlano({ midias: { usar: true, quantas: 0 } }, OP, DEITADO)!
    expect(p.midias).toMatchObject({ usar: false, n: DEITADO.midias.n })
  })
  it('os segundos e os textos têm limite', () => {
    const p = lerPlano({ abertura: { titulo: '  a \n b  ' + 'x'.repeat(200), segundos: 40 }, sobre: 'y'.repeat(5000) }, OP, DEITADO)!
    expect(p.abertura.seg).toBe(8)
    expect(p.abertura.titulo.startsWith('a b')).toBe(true)
    expect(p.abertura.titulo.length).toBeLessThanOrEqual(70)
    expect(p.sobre.length).toBe(1200)
  })
  it('cores: só um par de #rrggbb diferentes', () => {
    const cor = (cor1: string, cor2: string) => lerPlano({ audio: { estilo: 'auto' }, cor1, cor2 }, OP, DEITADO)!.cores
    expect(cor('#FF0000', '#00ff00')).toEqual(['#ff0000', '#00ff00'])
    const tres = (cor3: unknown) => lerPlano({ audio: { estilo: 'auto' }, cor1: '#ff0000', cor2: '#00ff00', cor3 }, OP, DEITADO)!.cores
    expect(tres('#0000FF')).toEqual(['#ff0000', '#00ff00', '#0000ff'])
    // (uma terciária que não serve não leva as outras duas junto)
    for (const x of ['', 'azul', '#ff0000', undefined]) expect(tres(x)).toEqual(['#ff0000', '#00ff00'])
    expect([cor('', ''), cor('#ff0000', ''), cor('vermelho', '#000000'), cor('#ff0000', '#FF0000')]).toEqual([null, null, null, null])
  })
  it('o texto do fim vem em campos só dele: a IA escreve sempre, e o da abertura não se mistura', () => {
    const p = lerPlano({ abertura: { titulo: '', sub: '' }, encerramento: { usar: true, convite: ' Siga para  mais dicas ', apoio: 'Toda semana', titulo: 'x', sub: 'y' } }, OP, DEITADO)!
    expect([p.abertura.titulo, p.encerramento.titulo, p.encerramento.sub]).toEqual(['', 'Siga para mais dicas', 'Toda semana'])
    expect(planoParaIA(p).encerramento).toMatchObject({ convite: 'Siga para mais dicas', apoio: 'Toda semana' })
  })
  it('sem nenhuma etapa não é um plano', () => {
    for (const x of [null, 3, 'oi', [], {}, { resumo: 'só isso' }, { motions: 'sim' }]) expect(lerPlano(x, OP, DEITADO)).toBeNull()
  })
  it('a ordem do que importa tem sempre todas as partes, sem repetir', () => {
    const p = lerPlano({ midias: { usar: true }, prioridade: ['Trilha', 'trilha', 'xis', 'midias', 7] }, OP, DEITADO)!
    // (o que a pessoa trouxe vem sempre antes do que a IA cria)
    expect(p.prioridade.slice(0, 3)).toEqual(['minhas', 'trilha', 'midias'])
    expect([...p.prioridade].sort()).toEqual([...TODAS].sort())
  })
  it('as mídias da pessoa não são da IA: ela não as recebe no plano nem mexe nelas', () => {
    const minhas = { usar: true, ids: ['a', 'b'], cobrir: true }
    expect(planoParaIA({ ...DEITADO, minhas })).not.toHaveProperty('minhas')
    expect(lerPlano({ midias: { usar: true }, minhas: { usar: false, ids: ['x'] } }, OP, { ...DEITADO, minhas })!.minhas).toEqual(minhas)
  })
  it('os quadros são números a partir de 1, no máximo três', () => {
    expect(lerPlano({ audio: { estilo: 'auto' }, quadros: [3, 3, 0, -1, 2.5, 'a', 7, 9, 11] }, OP, DEITADO)!.quadros).toEqual([3, 7, 9])
  })
})

describe('formaDoPlano', () => {
  it('tem os mesmos campos que planoParaIA devolve', () => {
    const campos = (x: unknown, de = ''): string[] =>
      x && typeof x === 'object' && !Array.isArray(x) && !('$lista' in x) ? Object.entries(x).flatMap(([k, v]) => campos(v, de + '.' + k)) : [de]
    expect(campos(formaDoPlano(OP)).sort()).toEqual(campos(planoParaIA({ ...DEITADO, cores: null })).sort())
  })
  it('nenhuma lista vazia', () => {
    const listas = (f: Forma): (readonly string[])[] => (typeof f === 'string' ? [] : Array.isArray(f) ? [f as readonly string[]] : Object.values(f).flatMap((v) => listas(v as Forma)))
    for (const l of listas(formaDoPlano(OP))) expect(l.length).toBeGreaterThan(0)
  })
})

describe('ligar e desligar', () => {
  it('cada parte liga e desliga sem mexer nas outras', () => {
    for (const k of PARTES) {
      const off = ligar(DEITADO, k, false)
      expect(ligada(off, k)).toBe(false)
      expect(ligada(ligar(off, k, true), k)).toBe(true)
      for (const o of PARTES) if (o !== k) expect(ligada(off, o)).toBe(ligada(DEITADO, o))
    }
  })
  it('a voz que já era "sempre" continua', () => {
    const p = { ...DEITADO, audio: { estilo: 'auto', voz: 'sempre' as const } }
    expect(ligar(p, 'voz', true).audio.voz).toBe('sempre')
  })
})

describe('o que a pessoa escolheu nos cartões', () => {
  const com = (x: Partial<Escolhas>, p = DEITADO) => comEscolhas(p, { ...SEM_ESCOLHAS, ...x })
  it('sem nenhuma escolha, o plano da IA fica como está', () => {
    for (const p of [DEITADO, EM_PE]) expect(comEscolhas(p, SEM_ESCOLHAS)).toEqual(p)
  })
  it('a escolha entra no lugar do que a IA decidiu e liga a parte dela', () => {
    expect(com({ legendas: 'palavra', lugar: 'meio' }).legendas).toEqual({ ...DEITADO.legendas, usar: true, estilo: 'palavra', lugar: 'meio' })
    expect(com({ trilha: 'calma', pedido: ' só piano ' }).trilha).toEqual({ usar: true, clima: 'calma', pedido: 'só piano' })
    expect(com({ midias: '3d' }).midias).toEqual({ usar: true, estilo: '3d', n: DEITADO.midias.n })
    expect(com({ minhas: ['a', 'b'], cobrir: 'sim' }).minhas).toEqual({ usar: true, ids: ['a', 'b'], cobrir: true })
    expect(com({ ritmo: 'muitos', cores: ['#ff0000', '#00ff00'] })).toMatchObject({ motions: { quanto: 'muitos' }, cores: ['#ff0000', '#00ff00'] })
  })
  it('"sem isto" desliga, e a opção da IA fica para quando a pessoa ligar de novo', () => {
    const p = com({ trilha: NAO, pedido: 'só piano', template: NAO, legendas: NAO, midias: NAO }, EM_PE)
    expect([p.trilha.usar, p.motions.usar, p.legendas.usar, p.midias.usar]).toEqual([false, false, false, false])
    expect([p.trilha.clima, p.motions.template, p.legendas.estilo, p.midias.estilo]).toEqual([EM_PE.trilha.clima, EM_PE.motions.template, EM_PE.legendas.estilo, EM_PE.midias.estilo])
  })
  it('de onde vêm as mídias: escolher uma ou um estilo já diz', () => {
    const de = (x: Partial<Escolhas>) => origemDe({ ...SEM_ESCOLHAS, ...x })
    expect([de({}), de({ midias: '3d' }), de({ minhas: ['a'] }), de({ minhas: [] })]).toEqual(['', 'ia', 'minhas', ''])
    expect([de({ minhas: ['a'], midias: '3d' }), de({ origem: 'duas' }), de({ origem: 'minhas', midias: '3d' }), de({ origem: 'minhas', minhas: ['a'], midias: NAO })]).toEqual(['duas', 'duas', 'minhas', NAO])
  })
  it('só as dela: a IA não cria nenhuma; as duas: as dela e as criadas; nenhuma: o vídeo fica sem', () => {
    const liga = (x: Partial<Escolhas>) => { const p = com(x); return [p.minhas.usar, p.midias.usar] }
    expect([liga({ origem: 'minhas', minhas: ['a'] }), liga({ origem: 'duas', minhas: ['a'] }), liga({ origem: 'ia', minhas: ['a'] }), liga({ midias: NAO, minhas: ['a'] })]).toEqual([[true, false], [true, true], [false, true], [false, false]])
  })
  it('o template escolhido vence o "com a cara do modelo" da IA, e o contrário', () => {
    const doModelo = { ...DEITADO, motions: { ...DEITADO.motions, doModelo: true } }
    expect(com({ template: 'jornal' }, doModelo).motions).toMatchObject({ usar: true, template: 'jornal', doModelo: false })
    expect(com({ template: MODELO }).motions).toMatchObject({ usar: true, template: DEITADO.motions.template, doModelo: true })
  })
  it('só o pedido para a música já liga a trilha, mesmo que o texto seja "nao"', () => {
    const sem = ligar(DEITADO, 'trilha', false)
    expect(com({ pedido: 'nao' }, sem).trilha).toEqual({ usar: true, clima: sem.trilha.clima, pedido: 'nao' })
  })
  it('o que ela escolheu é o último a sair se o valor não der', () => {
    const p = com({ trilha: 'calma', legendas: 'palavra' })
    expect(p.prioridade.slice(0, 3)).toEqual(['minhas', ...DEITADO.prioridade.filter((k) => k === 'trilha' || k === 'legendas')])
    expect([...p.prioridade].sort()).toEqual([...TODAS].sort())
    // (só as mídias dela: não há mídias da IA para guardar)
    expect(com({ origem: 'minhas', midias: '3d' }).prioridade).toEqual(DEITADO.prioridade)
  })
  it('os momentos de impacto: querer liga os motions, e não querer tira só eles', () => {
    expect([DEITADO.motions.impacto, EM_PE.motions.impacto]).toEqual([false, true])
    const sem = ligar(DEITADO, 'motions', false)
    expect(com({ impacto: 'sim' }, sem).motions).toEqual({ ...DEITADO.motions, usar: true, impacto: true })
    expect(com({ impacto: 'sim' }).prioridade.slice(0, 2)).toEqual(['minhas', 'motions'])
    expect(com({ impacto: 'nao' }, EM_PE).motions).toEqual({ ...EM_PE.motions, impacto: false })
    expect(com({ impacto: 'sim', template: NAO }, EM_PE).motions.usar).toBe(false)
    expect(lerPlano({ motions: { usar: true, impacto: true } }, OP, DEITADO)!.motions.impacto).toBe(true)
    expect([DEITADO, EM_PE].map((p) => escolhasDoPlano(p).impacto)).toEqual(['nao', 'sim'])
  })
  it('os cartões mostram o que está no plano, e marcá-los não muda nada', () => {
    const p = { ...ligar(EM_PE, 'midias', false), cores: ['#112233', '#445566'] as [string, string], motions: { ...EM_PE.motions, doModelo: true } }
    expect(escolhasDoPlano(p)).toMatchObject({ trilha: p.trilha.clima, template: MODELO, legendas: 'palavra', midias: NAO, cores: p.cores })
    expect({ ...comEscolhas(p, escolhasDoPlano(p)), prioridade: p.prioridade }).toEqual(p)
    // com as mídias dela, com ou sem as criadas pela IA
    for (const usar of [true, false]) {
      const q = { ...EM_PE, minhas: { usar: true, ids: ['a', 'b'], cobrir: usar }, midias: { ...EM_PE.midias, usar } }
      expect(escolhasDoPlano(q)).toMatchObject({ origem: usar ? 'duas' : 'minhas', minhas: ['a', 'b'], cobrir: usar ? 'sim' : 'nao' })
      expect({ ...comEscolhas(q, escolhasDoPlano(q)), prioridade: q.prioridade }).toEqual(q)
    }
  })
})

describe('mudancas', () => {
  it('nada mudou', () => expect(mudancas(DEITADO, structuredClone(DEITADO))).toEqual([]))
  it('uma parte de cada vez', () => {
    expect(mudancas(DEITADO, { ...DEITADO, trilha: { ...DEITADO.trilha, clima: 'calma' } })).toEqual(['trilha'])
    expect(mudancas(DEITADO, { ...DEITADO, audio: { estilo: 'podcast', voz: 'sempre' } })).toEqual(['audio', 'voz'])
    expect(mudancas(DEITADO, { ...DEITADO, motions: { ...DEITADO.motions, quanto: 'muitos' } })).toEqual(['motions'])
    expect(mudancas(DEITADO, { ...DEITADO, motions: { ...DEITADO.motions, impacto: true } })).toEqual(['motions'])
    expect(mudancas(DEITADO, { ...DEITADO, miniatura: { ...DEITADO.miniatura, titulo: 'Novo' } })).toEqual(['miniatura'])
  })
  it('outras mídias da pessoa (ou cobrindo o vídeo) refazem só elas', () => {
    const a = { ...DEITADO, minhas: { usar: true, ids: ['a'], cobrir: false } }
    expect(mudancas(a, { ...a, minhas: { ...a.minhas, ids: ['a', 'b'] } })).toEqual(['minhas'])
    expect(mudancas(a, { ...a, minhas: { ...a.minhas, cobrir: true } })).toEqual(['minhas'])
    expect(mudancas(DEITADO, a)).toEqual(['minhas'])
    expect(mudancas(DEITADO, { ...DEITADO, minhas: { usar: false, ids: ['a'], cobrir: false } })).toEqual([])
  })
  it('o visual novo refaz o que usa as cores dele, e só o que está ligado', () => {
    const b = { ...DEITADO, motions: { ...DEITADO.motions, template: 'jornal' } }
    expect(mudancas(DEITADO, b)).toEqual(['template', 'abertura', 'encerramento'])
    expect(mudancas(EM_PE, { ...EM_PE, motions: { ...EM_PE.motions, template: 'jornal' } })).toEqual(['template', 'legendas'])
  })
  it('só as cores: os motions mudam de cor sem trocar de template (e, sem motions, eles não contam)', () => {
    const cores = ['#ff0000', '#00ff00'] as [string, string]
    expect(mudancas(DEITADO, { ...DEITADO, cores })).toEqual(['template', 'abertura', 'encerramento'])
    expect(mudancas(EM_PE, { ...EM_PE, cores })).toEqual(['template', 'legendas'])
    const sem = ligar(DEITADO, 'motions', false)
    expect(mudancas(sem, { ...sem, cores })).toEqual(['abertura', 'encerramento'])
    expect(outroTemplate(DEITADO, { ...DEITADO, cores })).toBe(false)
    expect(outroTemplate(DEITADO, comEscolhas(DEITADO, { ...SEM_ESCOLHAS, template: 'jornal' }))).toBe(true)
    expect(outroTemplate(DEITADO, comEscolhas(DEITADO, { ...SEM_ESCOLHAS, template: MODELO }))).toBe(true)
  })
  it('o que está desligado nos dois não conta', () => {
    const a = ligar(DEITADO, 'midias', false)
    expect(mudancas(a, { ...a, midias: { ...a.midias, n: 3 } })).toEqual([])
    expect(mudancas(a, ligar(a, 'midias', true))).toEqual(['midias'])
  })
  it('o resumo e a ordem não refazem nada', () => {
    expect(mudancas(DEITADO, { ...DEITADO, resumo: 'outro', sobre: 'x', prioridade: emOrdem(['voz']), quadros: [1] })).toEqual([])
  })
})
