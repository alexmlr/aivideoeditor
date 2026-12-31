import { afterEach, describe, expect, it } from 'vitest'
import { pesoDe } from './espacoUsado'
import { comMarca, lerMarca, MAX_MARCA } from './marca'
import { lerPreferencias, PREF_PADRAO, usePref } from './preferencias'
import { comSnap, pontoPerto } from './snap'

describe('as preferências guardadas', () => {
  it('nada guardado, ou ilegível, vale o padrão', () => {
    expect(lerPreferencias(null)).toEqual(PREF_PADRAO)
    expect(lerPreferencias('{oi')).toEqual(PREF_PADRAO)
    expect(lerPreferencias('null')).toEqual(PREF_PADRAO)
  })
  it('um tema que não existe mais volta ao de sempre, sem perder o resto', () => {
    expect(lerPreferencias('{"tom":"roxo","leve":true,"ima":false}')).toEqual({ ...PREF_PADRAO, leve: true, ima: false })
    // (nome que todo objeto tem não é tema)
    expect(lerPreferencias('{"tom":"toString"}').tom).toBe('aurora')
    expect(lerPreferencias('{"tom":"cafe","som":"sim"}')).toEqual({ ...PREF_PADRAO, tom: 'cafe' })
    // (quem já usava o editor ganha as explicações, e quem as desligou continua sem)
    expect(lerPreferencias('{"tom":"cafe"}').dicas).toBe(true)
    expect(lerPreferencias('{"dicas":false}').dicas).toBe(false)
  })
})

describe('o ímã da linha do tempo', () => {
  afterEach(() => usePref.setState({ ima: true }))
  it('desligado, nada gruda', () => {
    const r = { s: 1.02, e: 3 }
    expect(comSnap('m', r, [1], 0.1, 0, 10)).toMatchObject({ s: 1, lado: 's' })
    expect(pontoPerto(1.02, [1], 0.1)).toBe(1)
    usePref.setState({ ima: false })
    expect(comSnap('m', r, [1], 0.1, 0, 10)).toEqual(r)
    expect(pontoPerto(1.02, [1], 0.1)).toBeNull()
  })
})

describe('a marca da pessoa', () => {
  const prontas = [
    { c: '#ffffff', dica: 'Branco' },
    { c: '#FFD84D', dica: 'Amarelo' },
  ]
  it('só guarda imagem e cor de verdade, sem repetir e até o limite', () => {
    expect(lerMarca(null)).toEqual({ logo: '', cores: [] })
    expect(lerMarca('{"logo":"https://x.com/a.png","cores":["#FF0000","#ff0000","vermelho",3]}')).toEqual({ logo: '', cores: ['#ff0000'] })
    expect(lerMarca('{"logo":"data:image/png;base64,AA","cores":"#ff0000"}')).toEqual({ logo: 'data:image/png;base64,AA', cores: [] })
    expect(lerMarca(JSON.stringify({ cores: Array.from({ length: 9 }, (_, i) => '#00000' + i) })).cores).toHaveLength(MAX_MARCA)
  })
  it('as cores dela vêm na frente das prontas, sem repetir uma que já está lá', () => {
    expect(comMarca(prontas, ['#ff0000', '#ffd84d']).map((a) => a.c)).toEqual(['#ff0000', '#ffffff', '#FFD84D'])
    expect(comMarca(prontas, ['#1', '#2', '#3', '#4'], 2).map((a) => a.c)).toEqual(['#1', '#2', '#ffffff', '#FFD84D'])
    // (sem marca, a mesma lista: nada redesenha à toa)
    expect(comMarca(prontas, [])).toBe(prontas)
  })
})

describe('o espaço usado', () => {
  it('conta os arquivos e os sons dentro do que está guardado', () => {
    expect(pesoDe(new Blob(['12345']))).toBe(5)
    expect(pesoDe({ nome: 'abc', onda: new Float32Array(10), partes: [new ArrayBuffer(6), null] })).toBe(3 + 40 + 6)
    expect(pesoDe(undefined)).toBe(0)
  })
})
