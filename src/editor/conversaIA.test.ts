import { describe, expect, it } from 'vitest'
import { lerPerguntas, MAX_MSG, perguntasAbertas, textoDoEnvio, type Recado } from './conversaIA'

const recado = (de: Recado['de'], mais: Partial<Recado> = {}): Recado => ({ id: 1, de, texto: 'x', ...mais })

describe('as perguntas da IA', () => {
  it('lê o texto e as respostas prontas', () => {
    expect(lerPerguntas([{ texto: ' Para quem é o vídeo? ', opcoes: ['Iniciantes', 'Quem já edita'] }])).toEqual([{ texto: 'Para quem é o vídeo?', opcoes: ['Iniciantes', 'Quem já edita'] }])
  })
  it('no máximo três, cada uma com até quatro respostas, sem repetir', () => {
    const q = { texto: 'Qual?', opcoes: ['a', 'b', 'a', ' b ', 'c', 'd', 'e'] }
    const r = lerPerguntas([q, q, q, q])
    expect(r).toHaveLength(3)
    expect(r[0].opcoes).toEqual(['a', 'b', 'c', 'd'])
  })
  it('ignora o que vier fora do formato', () => {
    for (const x of [null, undefined, 'oi', {}, [null], [{ texto: 'Sem respostas?' }], [{ texto: 'Só uma?', opcoes: ['sim'] }], [{ texto: 'Iguais?', opcoes: ['sim', 'sim'] }], [{ texto: '', opcoes: ['a', 'b'] }], [{ texto: 3, opcoes: ['a', 'b'] }], [{ texto: 'Tortas?', opcoes: [1, null, 'a'] }]]) expect(lerPerguntas(x)).toEqual([])
  })
})

describe('o recado da pessoa', () => {
  const qs = [
    { texto: 'Para quem é?', opcoes: ['Iniciantes', 'Empresas'] },
    { texto: 'Qual o ritmo?', opcoes: ['Calmo', 'Rápido'] },
  ]
  it('leva as respostas marcadas, com a pergunta de cada uma, e o que ela escreveu', () => {
    expect(textoDoEnvio(qs, ['Iniciantes', ''], ' sem música ')).toBe('Para quem é? Iniciantes\nsem música')
    expect(textoDoEnvio(qs, ['', 'Rápido'], '')).toBe('Qual o ritmo? Rápido')
  })
  it('vazio quando não há nada a dizer', () => {
    expect(textoDoEnvio(qs, [], '  \n')).toBe('')
    expect(textoDoEnvio([], ['Iniciantes'], '')).toBe('')
  })
  it('tem um tamanho máximo', () => {
    expect(textoDoEnvio([], [], 'a'.repeat(9000))).toHaveLength(MAX_MSG)
  })
})

describe('as perguntas ainda abertas', () => {
  const perguntas = [{ texto: 'Qual?', opcoes: ['a', 'b'] }]
  it('são só as da última resposta', () => {
    expect(perguntasAbertas([])).toEqual([])
    expect(perguntasAbertas([recado('ia', { perguntas })])).toEqual(perguntas)
    expect(perguntasAbertas([recado('ia', { perguntas }), recado('pessoa')])).toEqual([])
    expect(perguntasAbertas([recado('ia', { perguntas }), recado('pessoa'), recado('ia')])).toEqual([])
  })
})
