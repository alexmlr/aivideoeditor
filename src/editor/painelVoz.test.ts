import { beforeEach, describe, expect, it } from 'vitest'
import type { Diagnostico } from '../core/audio/agenda'
import { ajustesPadrao, comEstilo, CONTROLES_AUDIO, FAIXAS_EQ, TETO_MIN, TETO_PADRAO } from '../core/audio/ajustes'
import { ABAS_VOZ, abaAtiva, abaDoAviso, avisosDaVoz, conferirReceita, controlesDaAba, CONTROLES_VOZ, guardarMeuEstilo, irPara, mesmaReceita, receitaDe, useMeuEstilo, usePainelVoz } from './painelVoz'

const d = (k: Diagnostico['k'], grau: 0 | 1 | 2, txt = 'x'): Diagnostico => ({ k, n: k, grau, txt })

describe('abas do Tratamento de áudio', () => {
  it('todo controle aparece em uma aba, e só em uma', () => {
    const nasAbas = ABAS_VOZ.flatMap((x) => controlesDaAba(x.k))
    expect([...nasAbas].sort()).toEqual([...CONTROLES_AUDIO].sort())
    for (const k of CONTROLES_AUDIO) expect(CONTROLES_VOZ[k].liga).toBeGreaterThan(0)
  })
  it('o ponto aceso só aparece na aba com algo ligado', () => {
    const a = ajustesPadrao()
    expect(ABAS_VOZ.filter((x) => abaAtiva(x.k, a))).toEqual([])
    expect(abaAtiva('limpeza', { ...a, zumbido: 20 })).toBe(true)
    expect(abaAtiva('voz', { ...a, zumbido: 20 })).toBe(false)
    expect(abaAtiva('voz', { ...a, centro: true })).toBe(true)
    expect(abaAtiva('volume', { ...a, alvo: -23 })).toBe(true)
    expect(abaAtiva('volume', { ...a, teto: TETO_PADRAO })).toBe(false)
    expect(abaAtiva('volume', { ...a, teto: -6 })).toBe(true)
  })
  it('ir para um ajuste sai da tela da IA', () => {
    usePainelVoz.setState({ ia: true })
    irPara('voz', 'pop')
    expect(usePainelVoz.getState()).toMatchObject({ aba: 'voz', foco: 'pop', ia: false })
  })
})

describe('avisos do que a gravação tem', () => {
  const antes = [d('ruido', 2, 'alto'), d('volume', 1, 'um pouco baixo'), d('falas', 0), d('eco', 1, 'um pouco'), d('pop', 2, 'forte')]
  it('no original: só os problemas, os piores primeiro', () => {
    expect(avisosDaVoz(antes, null).map((x) => [x.k, x.estado])).toEqual([['ruido', 'ruim'], ['pop', 'ruim'], ['volume', 'medio'], ['eco', 'medio']])
  })
  it('no tratado: o que resolveu vai para o fim, com o nome curto', () => {
    const depois = [d('ruido', 0, 'quase nenhum'), d('volume', 0, 'no ponto'), d('falas', 0), d('eco', 1, 'um pouco'), d('pop', 1, 'leve')]
    const r = avisosDaVoz(antes, depois)
    expect(r.map((x) => [x.k, x.estado])).toEqual([['eco', 'medio'], ['pop', 'medio'], ['ruido', 'ok'], ['volume', 'ok']])
    expect(r[2]).toMatchObject({ txt: 'Ruído', de: 'alto', para: 'quase nenhum' })
  })
  it('diz se o volume está alto ou baixo', () => {
    expect(avisosDaVoz([d('volume', 2, 'muito alto')], null)[0].txt).toBe('Volume alto')
    expect(avisosDaVoz([d('volume', 2, 'muito baixo')], null)[0].txt).toBe('Volume baixo')
  })
  it('cada aviso leva à aba do ajuste que cuida dele', () => {
    expect(abaDoAviso('volume')).toBe('volume')
    expect(abaDoAviso('zumbido')).toBe('limpeza')
    expect(abaDoAviso('abafa')).toBe('voz')
  })
})

describe('Meu estilo', () => {
  beforeEach(() => guardarMeuEstilo(null))
  it('guarda os ajustes da voz, sem o que é deste vídeo', () => {
    const a = { ...comEstilo(ajustesPadrao(), 'podcast', {}), ia: true, trechos: [{ id: 1 }] as never }
    guardarMeuEstilo(a)
    const r = useMeuEstilo.getState().r!
    expect(r).not.toHaveProperty('ia')
    expect(r).not.toHaveProperty('trechos')
    expect(mesmaReceita(a, r)).toBe(true)
    expect(mesmaReceita({ ...a, ruido: a.ruido + 1 }, r)).toBe(false)
  })
  it('a receita passa inteira pela conferência', () => {
    const r = receitaDe(comEstilo(ajustesPadrao(), 'radio', {}))
    expect(conferirReceita(JSON.parse(JSON.stringify(r)))).toEqual(r)
  })
  it('o que vem de fora é conferido: valores nos limites e o que falta fica neutro', () => {
    expect(conferirReceita(null)).toBeNull()
    expect(conferirReceita('ruido')).toBeNull()
    const r = conferirReceita({ ruido: 999, eco: -5, nivel: 'muito', eq: [{ f: 1, g: 99 }, null], alvo: -3, centro: 'sim', teto: -90 })!
    expect(r).toMatchObject({ ruido: 100, eco: 0, nivel: 0, pop: 0, alvo: null, centro: false, teto: TETO_MIN })
    expect(r.eq.map((p) => p.g)).toEqual([12, 0, 0, 0])
    expect(r.eq[0].f).toBe(FAIXAS_EQ[0].min)
    expect(r.eq[3].f).toBe(FAIXAS_EQ[3].f)
  })
})
