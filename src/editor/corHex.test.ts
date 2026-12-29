// O HEX que a pessoa escreve e a conta entre ele e o quadro de cores.
import { describe, expect, it } from 'vitest'
import { hexDe, hsvDe, lerHex } from './corHex'

describe('lerHex', () => {
  it('aceita com ou sem #, maiúsculas, espaços e a transparência no fim', () => {
    for (const t of ['#7a5cff', '7A5CFF', '  #7A5cff ', '7a5cff80']) expect(lerHex(t), t).toBe('#7a5cff')
  })
  it('o de três dígitos só vale quando a pessoa termina de escrever', () => {
    expect(lerHex('f0a')).toBeNull()
    expect(lerHex('#F0a', true)).toBe('#ff00aa')
  })
  it('o que não é uma cor não vale', () => {
    for (const t of ['', '#', '7a5cf', 'azul', '#gg0000', '7a5cff8']) expect(lerHex(t, true), t).toBeNull()
  })
})

describe('o quadro de cores', () => {
  it('as cores básicas', () => {
    expect(hsvDe('#ff0000')).toEqual({ h: 0, s: 1, v: 1 })
    expect(hsvDe('#00ff00')).toEqual({ h: 120, s: 1, v: 1 })
    expect(hsvDe('#0000ff')).toEqual({ h: 240, s: 1, v: 1 })
    expect(hsvDe('#ffffff')).toEqual({ h: 0, s: 0, v: 1 })
    expect(hsvDe('#000000')).toEqual({ h: 0, s: 0, v: 0 })
  })
  it('ir e voltar dá a mesma cor, em qualquer tom', () => {
    for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 17) for (let b = 0; b < 256; b += 15) {
      const c = '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
      if (hexDe(hsvDe(c)) !== c) expect(hexDe(hsvDe(c))).toBe(c)
    }
  })
  it('360 é o mesmo matiz que 0', () => expect(hexDe({ h: 360, s: 1, v: 1 })).toBe('#ff0000'))
})
