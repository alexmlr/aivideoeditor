// "Editar no estilo de outro vídeo": o que a pessoa liga e desliga, o que já se sabe do modelo e como o pedido vai escrito para a IA.
import { describe, expect, it } from 'vitest'
import { formaDoPlano, MODELO, NAO, planoPadrao, SEM_ESCOLHAS, type Escolhas, type Forma } from '../core/edicaoIA'
import { opcoesEdicao } from './catalogoIA'
import {
  alternar, cortesPorMinuto, definida, DEFINIVEIS, desfazer, detalheDe, marcaDoModelo, medidaDe, origemDe, PARTES_MODELO, pedidoDoModelo, semOTemplateDele,
  TUDO_DO_MODELO, type Segue,
} from './seguirModelo'

/** Todas as combinações com pelo menos uma parte ligada. */
const COMBINACOES = Array.from({ length: 2 ** TUDO_DO_MODELO.length - 1 }, (_, n) => TUDO_DO_MODELO.filter((_, i) => (n + 1) & (1 << i)))
const linhas = (segue: Segue[]) => {
  const t = pedidoDoModelo(segue)
  return { t, siga: /^Siga dele: (.*)$/m.exec(t)![1], nao: /^Não siga dele: (.*)$/m.exec(t)?.[1] ?? '' }
}

describe('o que a IA copia do modelo', () => {
  it('desliga e liga uma parte, sempre na mesma ordem', () => {
    const sem = alternar(alternar(TUDO_DO_MODELO, 'cores'), 'ritmo')
    expect(sem).toEqual(['legendas', 'motions', 'musica'])
    expect(alternar(sem, 'ritmo')).toEqual(['ritmo', 'legendas', 'motions', 'musica'])
    expect(alternar(alternar(sem, 'ritmo'), 'cores')).toEqual(TUDO_DO_MODELO)
  })
  it('a última não sai', () => {
    expect(alternar(['musica'], 'musica')).toEqual(['musica'])
    expect(alternar(['musica'], 'ritmo')).toEqual(['ritmo', 'musica'])
  })
  it('mostra o que foi medido; o resto a IA vê nos quadros', () => {
    expect([0.3, 0.6, 1.4, 11.7].map(cortesPorMinuto)).toEqual(['Quase sem cortes', '1 corte/min', '1 corte/min', '12 cortes/min'])
    const m = { trocas: 10.2, musica: true }
    expect(TUDO_DO_MODELO.map((id) => medidaDe(id, m))).toEqual(['10 cortes/min', '', '', '', 'Com música'])
    expect(medidaDe('musica', { ...m, musica: false })).toBe('Sem música')
    // (não deu para medir, ou ele ainda está sendo lido)
    for (const x of [{ trocas: null, musica: null }, null]) expect(TUDO_DO_MODELO.map((id) => medidaDe(id, x)).join('')).toBe('')
  })
})

describe('o pedido, por escrito', () => {
  it('cada parte está ou no que seguir ou no que não seguir', () => {
    for (const segue of COMBINACOES) {
      const { siga, nao } = linhas(segue)
      for (const { id, a } of PARTES_MODELO) {
        const nome = a.split(' (')[0]
        expect([siga.includes(nome), nao.includes(nome)], segue.join() + ' / ' + id).toEqual([segue.includes(id), !segue.includes(id)])
      }
    }
  })
  it('com tudo ligado, não fala do que não seguir', () => expect(pedidoDoModelo(TUDO_DO_MODELO)).not.toMatch(/não siga/i))
  it('os campos do plano que ele cita existem', () => {
    const forma = formaDoPlano(opcoesEdicao()) as Record<string, Forma>
    const motions = forma.motions as Record<string, Forma>
    for (const segue of COMBINACOES) {
      const { t, siga, nao } = linhas(segue)
      expect(Object.keys(forma)).toEqual(expect.arrayContaining(t.match(/\bcor\d\b/g)!))
      expect(motions).toHaveProperty(/motions\.(\w+)/.exec(t)![1])
      expect((segue.includes('motions') ? siga : nao).match(/motions\.do_modelo: (\w+)/)![1]).toBe(String(segue.includes('motions')))
    }
  })
  it('sem as cores dele, mas com os motions: a IA põe outras (senão viriam as do template dele)', () => {
    expect(linhas(alternar(TUDO_DO_MODELO, 'cores')).nao).toContain('ponha outras em cor1, cor2 e cor3')
    expect(linhas(['ritmo']).nao).toContain('cor1, cor2 e cor3 vazias')
  })
  it('como ele aparece na conversa', () => {
    expect([TUDO_DO_MODELO, ['ritmo', 'cores', 'legendas'], ['ritmo', 'musica'], ['cores']].map((s) => marcaDoModelo(s as Segue[]).txt)).toEqual([
      'No estilo do modelo',
      'Do modelo: ritmo, cores e legendas',
      'Do modelo: ritmo e música',
      'Do modelo: cores',
    ])
  })
})

describe('o que a pessoa define no lugar do modelo', () => {
  const e = (x: Partial<Escolhas> = {}): Escolhas => ({ ...SEM_ESCOLHAS, ...x })
  const DELA: Record<Segue, Partial<Escolhas>> = {
    ritmo: { ritmo: 'muitos' },
    cores: { cores: ['#2f6bff', '#ff8a1f'] },
    legendas: { legendas: 'palavra' },
    motions: { template: 'neon' },
    musica: { trilha: 'epica' },
  }
  const define = (ids: Segue[]) => e(Object.assign({}, ...ids.map((id) => DELA[id])))
  const siga = (t: string) => /^Siga dele: (.*)\.$/m.exec(t)?.[1] ?? ''
  const naoSiga = (t: string) => /^Não siga dele: (.*)$/m.exec(t)?.[1] ?? ''

  it('aparece pelo nome; desfazer devolve a parte ao modelo ou à IA', () => {
    expect(TUDO_DO_MODELO.map((id) => definida(id, e())).join('')).toBe('')
    expect(TUDO_DO_MODELO.map((id) => definida(id, define(TUDO_DO_MODELO)))).toEqual(['Acelerado', 'Azul e laranja', 'Palavra a palavra', 'Neon', 'Épica'])
    expect(DEFINIVEIS.map((p) => p.id)).toEqual(['cores', 'legendas', 'motions', 'musica'])
    for (const id of TUDO_DO_MODELO) {
      const com = { ...define([id]), ...(id === 'legendas' ? { lugar: 'alto' as const } : id === 'musica' ? { pedido: 'só piano' } : {}) }
      expect([TUDO_DO_MODELO, []].map((segue) => origemDe(id, segue, com)), id).toEqual(['pessoa', 'pessoa'])
      const sem = { ...com, ...desfazer(id) }
      expect(sem, id).toEqual(SEM_ESCOLHAS)
      expect([TUDO_DO_MODELO, []].map((segue) => origemDe(id, segue, sem)), id).toEqual(['modelo', 'ia'])
    }
  })
  it('não querer legendas, motions ou música também é definir; os motions "com a cara do modelo", não', () => {
    expect(TUDO_DO_MODELO.map((id) => definida(id, e({ legendas: NAO, template: NAO, trilha: NAO })))).toEqual(['', '', 'Sem legendas', 'Sem motions', 'Sem música'])
    expect(definida('motions', e({ template: MODELO }))).toBe('')
  })
  it('o lugar das legendas e um pedido para a música, sozinhos, são só um detalhe', () => {
    const x = e({ lugar: 'alto', pedido: ' só piano ' })
    expect(TUDO_DO_MODELO.map((id) => [definida(id, x), detalheDe(id, x)].join())).toEqual([',', ',', ',no alto', ',', ',só piano'])
    expect(['legendas', 'musica'].map((id) => detalheDe(id as Segue, { ...x, legendas: 'pop', trilha: 'epica' }))).toEqual(['', ''])
  })
  it('os momentos de impacto são um detalhe dos motions: sem ela dizer, a IA olha se o modelo tem', () => {
    const t = (x: Partial<Escolhas>, segue: Segue[] = ['motions']) => siga(pedidoDoModelo(segue, e(x)))
    expect((['', 'sim', 'nao'] as const).map((impacto) => detalheDe('motions', e({ impacto })))).toEqual(['', 'com momentos de impacto', 'sem momentos de impacto'])
    expect(detalheDe('motions', e({ impacto: 'sim', template: 'neon' }))).toBe('')
    expect([t({}), t({ impacto: 'nao' })].map((x) => x.includes('motions.impacto'))).toEqual([true, false])
    expect(t({ impacto: 'nao' })).toContain('motions.do_modelo: true')
    expect(desfazer('motions')).toEqual({ template: '', impacto: '' })
  })
  it('a última que ainda vem do modelo não sai, mesmo com outras definidas', () => {
    const x = define(['cores', 'motions'])
    const segue: Segue[] = ['cores', 'legendas', 'motions']
    expect(alternar(segue, 'legendas', x)).toBe(segue)
    expect(alternar(['cores', 'legendas', 'musica'], 'legendas', x)).toEqual(['cores', 'musica'])
    expect(alternar(segue, 'musica', x)).toEqual(['cores', 'legendas', 'motions', 'musica'])
  })
  it('o que ela definiu não vai no que seguir nem no que não seguir', () => {
    for (const dela of [[], ...COMBINACOES])
      for (const segue of COMBINACOES) {
        const x = define(dela)
        const t = pedidoDoModelo(segue, x)
        const onde = segue.join() + ' / ' + dela.join()
        for (const { id, a } of PARTES_MODELO) {
          const de = origemDe(id, segue, x)
          expect(de, onde).toBe(dela.includes(id) ? 'pessoa' : segue.includes(id) ? 'modelo' : 'ia')
          // (do estilo das legendas que ela escolheu, o tamanho e o lugar ainda são os dele)
          const nome = id === 'legendas' ? 'as legendas (o estilo' : a.split(' (')[0]
          expect([siga(t).includes(nome), naoSiga(t).includes(id === 'legendas' ? 'as legendas' : nome)], onde + ' / ' + id).toEqual([de === 'modelo', de === 'ia'])
        }
        expect(siga(t).includes('o tamanho e o lugar das legendas'), onde).toBe(dela.includes('legendas') && segue.includes('legendas'))
        expect(t.startsWith(siga(t) ? 'Edite o meu vídeo no estilo do vídeo de modelo.' : 'O vídeo de modelo é só uma referência: '), onde).toBe(true)
      }
  })
  it('das legendas, vem dele o que ela não definiu', () => {
    const leg = (x: Partial<Escolhas>) => siga(pedidoDoModelo(['legendas'], e(x)))
    expect([leg({}), leg({ lugar: 'alto' }), leg({ legendas: 'pop' }), leg({ legendas: 'pop', lugar: 'alto' }), leg({ legendas: NAO })]).toEqual([
      'as legendas (o estilo, o tamanho e o lugar)',
      'as legendas (o estilo e o tamanho)',
      'o tamanho e o lugar das legendas',
      'o tamanho das legendas',
      '',
    ])
  })
  it('sem as cores dele: se o template é outro, elas ficam vazias (valem as dele)', () => {
    expect(naoSiga(pedidoDoModelo(['ritmo', 'motions']))).toContain('ponha outras em cor1, cor2 e cor3')
    expect(naoSiga(pedidoDoModelo(['ritmo', 'motions'], define(['motions'])))).toContain('cor1, cor2 e cor3 vazias')
  })
  it('na conversa, a marca do modelo diz só o que veio dele', () => {
    expect([[], ['cores'], ['ritmo', 'cores', 'motions'], TUDO_DO_MODELO].map((dela) => marcaDoModelo(TUDO_DO_MODELO, define(dela as Segue[])).txt)).toEqual([
      'No estilo do modelo',
      'Do modelo: ritmo, legendas, motions e música',
      'Do modelo: legendas e música',
      'Com um modelo de referência',
    ])
  })
})

it('sem seguir os motions, o plano não cria um template a partir do modelo', () => {
  const p = planoPadrao(opcoesEdicao(), { dur: 40, vertical: false })
  const comEle = { ...p, motions: { ...p.motions, doModelo: true } }
  expect(semOTemplateDele(comEle, TUDO_DO_MODELO)).toBe(comEle)
  expect(semOTemplateDele(comEle, ['ritmo', 'cores']).motions).toEqual({ ...p.motions, doModelo: false })
  expect(semOTemplateDele(p, ['ritmo'])).toBe(p)
})
