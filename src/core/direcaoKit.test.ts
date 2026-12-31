import { describe, expect, it } from 'vitest'
import { IDS_FONTES } from '../editor/fontesMo'
import { ANIMACOES_DIR, CANTOS_DIR, comDirecao, comLuz, direcaoGuardada, ELEMENTOS_DIR, ENFASES_DIR, escolhidoEm, ESTILOS_DIR, FUNDOS_DIR, kitDaDirecao, LETRAS_DIR, MUDANCAS_KIT, quantasEscolhas, SECOES_DIR, SEM_DIRECAO, semEscolha, SONS_DIR, textoDirecao, textoMudancas, TEXTURAS_DIR, type DirecaoKit } from './direcaoKit'
import { brilho, contraste, KITS, OPCOES_KIT } from './kits'

const d = (x: Partial<DirecaoKit>): DirecaoKit => ({ ...SEM_DIRECAO, ...x })
const painel = KITS.find((k) => k.id === 'painel')!

describe('as opções', () => {
  it('usam templates, fontes e valores que existem', () => {
    const kits = KITS.map((k) => k.id)
    for (const o of [...ESTILOS_DIR, ...FUNDOS_DIR]) expect(kits, o.id).toContain(o.kit)
    for (const l of LETRAS_DIR) for (const f of l.fontes) expect(IDS_FONTES.has(f), l.id + ' ' + f).toBe(true)
    const vale = (parte: keyof typeof OPCOES_KIT, xs: readonly string[]) => expect(xs.filter((x) => !(OPCOES_KIT[parte] as readonly string[]).includes(x))).toEqual([])
    vale('entrada', ANIMACOES_DIR.flatMap((a) => a.entradas))
    vale('placa', FUNDOS_DIR.flatMap((f) => f.placas))
    for (const f of FUNDOS_DIR) expect(f.placas, f.id).toContain(KITS.find((k) => k.id === f.kit)!.placa)
  })
  it('todas as placas, os destaques, as texturas e os sons estão em alguma opção', () => {
    expect(FUNDOS_DIR.flatMap((f) => f.placas).sort()).toEqual([...OPCOES_KIT.placa].filter((p) => !['lousa'].includes(p)).sort())
    expect(ENFASES_DIR.map((e) => e.id).sort()).toEqual([...OPCOES_KIT.enfase].sort())
    expect(TEXTURAS_DIR.map((e) => e.id).sort()).toEqual([...OPCOES_KIT.textura].sort())
    expect(SONS_DIR.map((e) => e.id).sort()).toEqual([...OPCOES_KIT.som].sort())
  })
  it('não repetem o id', () => {
    for (const xs of [ESTILOS_DIR, ANIMACOES_DIR, LETRAS_DIR, FUNDOS_DIR, CANTOS_DIR, ELEMENTOS_DIR, MUDANCAS_KIT, SECOES_DIR] as { id: string }[][]) expect(new Set(xs.map((x) => x.id)).size).toBe(xs.length)
  })
  it('cada campo da direção é de uma parte (menos os da referência)', () => {
    expect(SECOES_DIR.flatMap((s) => [...s.campos]).sort()).toEqual(Object.keys(SEM_DIRECAO).filter((k) => k !== 'copiar' && k !== 'fiel').sort())
  })
})

describe('o que ela escolheu', () => {
  it('aparece por parte, e a parte volta para a IA', () => {
    const x = d({ anim: 'elastica', energia: 'forte', cantos: 'retos', cores: ['#112233', '#ffeecc'] })
    expect(SECOES_DIR.map((s) => escolhidoEm(s.id, x))).toEqual(['', 'Elástica · Intensa', '', 'As minhas', 'Cantos retos', '', ''])
    expect(quantasEscolhas(x)).toBe(3)
    expect(escolhidoEm('animacao', { ...x, ...semEscolha('animacao') })).toBe('')
    expect(quantasEscolhas(SEM_DIRECAO)).toBe(0)
  })
  it('o que estava guardado volta conferido', () => {
    const x = d({ copiar: ['cores', 'clima'], fiel: 'igual', estilo: 'colagem', letra: 'finas', caixa: 'alta', cores: ['#112233', '#ffeecc'], luz: 'cor', som: 'magia' })
    expect(direcaoGuardada(JSON.parse(JSON.stringify(x)))).toEqual(x)
    expect(direcaoGuardada({ estilo: 'x', copiar: ['cores', 'x'], cores: ['azul', '#fff'], luz: 3 })).toEqual(d({ copiar: ['cores'] }))
    expect(direcaoGuardada(null)).toEqual(SEM_DIRECAO)
  })
})

describe('por escrito, para a IA', () => {
  it('sem escolhas, nada; com elas, uma linha para cada', () => {
    expect(textoDirecao(SEM_DIRECAO, true)).toBe('')
    const t = textoDirecao(d({ estilo: 'colagem', anim: 'elastica', letra: 'finas', cores: ['#112233', '#ffeecc'], fundo: 'papel', cantos: 'redondos', elementos: 'nao', enfase: 'raios', som: 'pop', quadros: 'mao' }), true)
    expect(t.split('\n')).toHaveLength(10)
    expect(t).toContain('use mola ou cai ou estica')
    expect(t).toContain('peso de 100 a 300')
    expect(t).toContain('#112233 (a primária: destaque), #ffeecc (a secundária: destaque2) e #')
    expect(t).toContain('formas = lista vazia')
  })
  it('o que copiar só vale com referência, e tudo marcado é o mesmo que nada', () => {
    const x = d({ copiar: ['cores', 'letras'], fiel: 'livre' })
    expect(textoDirecao(x, false)).toBe('')
    expect(textoDirecao(x, true)).toContain('só as cores, as letras. O resto (as formas')
    expect(textoDirecao(d({ copiar: ['cores', 'letras', 'formas', 'texturas', 'clima'] }), true)).toBe('')
  })
  it('as mudanças de uma variação', () => {
    expect(textoMudancas([])).toMatch(/^- Livre/)
    expect(textoMudancas(['cores', 'ousado'], ' tira o papel ').split('\n')).toHaveLength(3)
  })
})

describe('por cima do que a IA devolveu', () => {
  it('sem escolhas, a ficha não muda', () => expect(comDirecao(painel, SEM_DIRECAO)).toEqual(painel))
  it('a placa trocada vem com a transparência, o contorno e os cantos dela; a que já servia fica como está', () => {
    const vidro = KITS.find((k) => k.placa === 'vidro')!
    expect(comDirecao(painel, d({ fundo: 'vidro' }))).toEqual({ ...painel, placa: 'vidro', opaco: vidro.opaco, traco: vidro.traco, raio: vidro.raio })
    expect(comDirecao(painel, d({ fundo: 'vidro', cantos: 'retos' })).raio).toBe(0)
    expect(comDirecao({ ...painel, raio: 3 }, d({ fundo: 'cartoes' })).raio).toBe(3)
  })
  it('o que ela marcou, o template tem', () => {
    const k = comDirecao({ ...painel, formas: [{ d: 'M0 0L1 1', tipo: 'cheia', cor: 'tinta' }] }, d({ anim: 'falha', letra: 'altas', caixa: 'alta', quadros: 'mao', fundo: 'papel', cantos: 'retos', enfase: 'onda', textura: 'toner', som: 'spray', elementos: 'nao' }))
    expect(k).toMatchObject({ entrada: 'glitch', caixa: true, quadros: 12, placa: 'papel', raio: 0, enfase: 'onda', textura: 'toner', som: 'spray' })
    expect(k.fontes).toEqual({ ...painel.fontes, titulo: 'bebas' })
    expect('formas' in k).toBe(false)
    expect(painel.fontes.titulo).toBe('geist')
  })
  it('o que a IA escolheu dentro da escolha dela fica; o que não, cada opção leva um jeito', () => {
    expect(comDirecao({ ...painel, entrada: 'cai' }, d({ anim: 'elastica' })).entrada).toBe('cai')
    expect([0, 1, 2, 3].map((i) => comDirecao(painel, d({ anim: 'elastica' }), i).entrada)).toEqual(['mola', 'cai', 'estica', 'mola'])
  })
  it('a grossura entra no que o jeito da letra pede', () => {
    expect(comDirecao(painel, d({ letra: 'finas' })).pesos.titulo).toBe(300)
    expect(comDirecao(painel, d({ letra: 'fortes' })).pesos.titulo).toBe(700)
  })
  it('fundo claro, escuro ou colorido em todos os prontos, sempre legível', () => {
    for (const k of KITS) {
      const claro = comLuz(k.cores, 'claro')
      const escuro = comLuz(k.cores, 'escuro')
      const cor = comLuz(k.cores, 'cor')
      expect(brilho(claro.fundo), k.id + ' claro').toBeGreaterThanOrEqual(0.45)
      expect(brilho(escuro.fundo), k.id + ' escuro').toBeLessThanOrEqual(0.13)
      for (const c of [claro, escuro]) if (c !== k.cores) expect(contraste(c.tinta, c.fundo), k.id).toBeGreaterThanOrEqual(4.5)
      // (numa cor viva, o branco vale antes do preto, como nos prontos)
      if (cor !== k.cores) expect(contraste(cor.tinta, cor.fundo), k.id + ' cor').toBeGreaterThanOrEqual(3)
    }
  })
})

describe('a prévia do caminho', () => {
  it('parte do estilo, do fundo ou do template de sempre', () => {
    expect(kitDaDirecao(SEM_DIRECAO).placa).toBe('degrade')
    expect(kitDaDirecao(d({ fundo: 'telas' })).placa).toBe('janela')
    expect(kitDaDirecao(d({ estilo: 'gamer', fundo: 'telas' })).placa).toBe('janela')
    expect(kitDaDirecao(d({ estilo: 'gamer' })).placa).toBe('neon')
  })
  it('usa as cores da referência, a não ser que ela tenha outras ou não queira copiar as cores', () => {
    const ref = ['#ff0055', '#00c2a8']
    expect(kitDaDirecao(SEM_DIRECAO, ref).cores.destaque).toBe('#ff0055')
    expect(kitDaDirecao(d({ copiar: ['letras'] }), ref).cores.destaque).not.toBe('#ff0055')
    expect(kitDaDirecao(d({ cores: ['#123456', '#abcdef'] }), ref).cores.destaque).toBe('#123456')
  })
})
