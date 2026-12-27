import { describe, expect, it } from 'vitest'
import { dePerto } from './rosto'

const a = (x0: number, y0: number, lado: number) => ({ x0, y0, x1: x0 + lado * 0.8, y1: y0 + lado, nota: 0.9 })

describe('quem fala', () => {
  it('fica, em partes do quadro; quem está bem ao fundo, uma foto na parede ou um rosto minúsculo, não', () => {
    expect(dePerto([a(100, 40, 60), a(20, 10, 15)], 320, 180)).toEqual([{ x0: 100 / 320, y0: 40 / 180, x1: 148 / 320, y1: 100 / 180 }])
    expect(dePerto([a(100, 40, 8)], 320, 180)).toEqual([])
    expect(dePerto([], 320, 180)).toEqual([])
  })
  it('duas pessoas conversando são as duas', () => {
    expect(dePerto([a(40, 40, 50), a(220, 44, 42)], 320, 180)).toHaveLength(2)
  })
})
