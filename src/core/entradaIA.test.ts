// O que a IA conectada manda, conferido: os jeitos diferentes de dizer o mesmo valem, e o resto volta com uma frase que ela entende.
import { describe, expect, it } from 'vitest'
import { conferirEntrada } from './entradaIA'
import { FERRAMENTAS } from './ponte'

const f = (nome: string) => FERRAMENTAS.find((x) => x.nome === nome)!
const certo = (nome: string, x: unknown) => {
  const r = conferirEntrada(f(nome), x)
  if ('erro' in r) throw new Error(r.erro)
  return r.entrada
}
const erro = (nome: string, x: unknown) => {
  const r = conferirEntrada(f(nome), x)
  return 'erro' in r ? r.erro : 'passou: ' + JSON.stringify(r.entrada)
}

describe('a entrada das ferramentas', () => {
  it('passa como veio quando está certa, sem os campos nulos', () => {
    expect(certo('cortar_falas', { falas: [3, 4], devolver: true })).toEqual({ falas: [3, 4], devolver: true })
    expect(certo('ver_projeto', undefined)).toEqual({})
    expect(certo('ver_quadro', { fala: 3, segundos: null })).toEqual({ fala: 3 })
    const motions = [{ fala: 3, tipo: 'lista', textos: { titulo: 'Oi', itens: 'a\nb' } }]
    expect(certo('criar_motions', { motions })).toEqual({ motions })
  })
  it('entende números, sim e não e listas escritos de outro jeito', () => {
    expect(certo('cortar_falas', { falas: '3, [4] 5' })).toEqual({ falas: [3, 4, 5] })
    expect(certo('cortar_falas', { falas: 3, devolver: 'sim' })).toEqual({ falas: [3], devolver: true })
    expect(certo('cortar_falas', { falas: '[3,4]', devolver: 'false' })).toEqual({ falas: [3, 4], devolver: false })
    expect(certo('mudar_velocidade', { velocidade: '1,25' })).toEqual({ velocidade: 1.25 })
    expect(certo('tirar_motions', { ids: 'm1|m2' })).toEqual({ ids: ['m1', 'm2'] })
    expect(certo('guardar_textos', { titulos: 'Um, dois | Outro' })).toEqual({ titulos: ['Um, dois ', ' Outro'] })
    expect(certo('ver_opcoes', { tema: 'Motions' })).toEqual({ tema: 'motions' })
    expect(certo('cortar_palavras', { trechos: { fala: 3, palavras: 'é' } })).toEqual({ trechos: [{ fala: 3, palavras: 'é' }] })
    expect(certo('cortar_palavras', '{"trechos":"[{\\"fala\\":3,\\"palavras\\":\\"é\\"}]"}')).toEqual({ trechos: [{ fala: 3, palavras: 'é' }] })
    // (os itens de um motion, um por linha)
    expect(certo('mudar_motion', { id: 'm1', textos: { itens: ['a', 'b'], numero: 85 } })).toEqual({ id: 'm1', textos: { itens: 'a\nb', numero: '85' } })
  })
  it('diz o que está errado', () => {
    expect(erro('cortar_falas', {})).toBe('Falta "falas": Os números das falas.')
    expect(erro('cortar_falas', { fala: 3 })).toBe('Não conheço "fala". Aqui entram: falas, devolver.')
    expect(erro('ver_projeto', { x: 1 })).toBe('Não conheço "x". Esta ferramenta não pede nada.')
    expect(erro('cortar_falas', { falas: ['a'] })).toBe('"falas[0]" precisa ser um número inteiro.')
    expect(erro('cortar_falas', { falas: [1.5] })).toBe('"falas[0]" precisa ser um número inteiro.')
    expect(erro('mudar_velocidade', { velocidade: 9 })).toBe('"velocidade" vai de 0.25 a 4.')
    expect(erro('ver_quadro', { segundos: -1 })).toBe('"segundos" vai de 0 para cima.')
    expect(erro('ver_opcoes', { tema: 'cores' })).toMatch(/^"tema" é um destes: motions, templates/)
    expect(erro('cortar_falas', { falas: [1], devolver: 'talvez' })).toBe('"devolver" é true ou false.')
    expect(erro('criar_motions', { motions: [{ fala: 1, tipo: 'hl', textos: 'Oi' }] })).toBe('"motions[0].textos" precisa ser um objeto.')
    expect(erro('criar_motions', { motions: [{ fala: 1, textos: {} }] })).toBe('Falta "motions[0].tipo": O id do tipo (ver_opcoes "motions").')
    expect(erro('ver_projeto', [1])).toBe('Mande um objeto JSON com os dados da ferramenta.')
    expect(erro('ver_projeto', 'oi')).toBe('Mande um objeto JSON com os dados da ferramenta.')
  })
  it('uma chave de objeto comum não passa por campo', () => {
    expect(erro('ver_projeto', JSON.parse('{"__proto__":{"a":1}}'))).toMatch(/^Não conheço/)
    expect(erro('cortar_falas', { falas: [1], constructor: 1 })).toMatch(/^Não conheço "constructor"/)
  })
})
