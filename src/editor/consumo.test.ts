// Consumo de IA no editor: id do vídeo enviado às funções e soma do custo que elas devolvem.
import { describe, expect, it } from 'vitest'
import { formatarUSD, projetoAtual, somarCustoIA } from './consumo'
import { useEditor } from './store'

describe('custo no editor', () => {
  it('soma só valores válidos e zera com um vídeo novo (projeto novo)', () => {
    useEditor.getState().limpar()
    const p1 = useEditor.getState().projeto
    somarCustoIA(0.02)
    somarCustoIA(0.12)
    somarCustoIA(undefined)
    somarCustoIA(-1)
    somarCustoIA('0.5')
    expect(useEditor.getState().custoIA).toBeCloseTo(0.14)
    expect(projetoAtual()).toEqual({ projeto: p1, projeto_nome: '' })
    useEditor.getState().limpar()
    expect(useEditor.getState().custoIA).toBe(0)
    expect(useEditor.getState().projeto).not.toBe(p1)
  })

  it('formata em dólar', () => {
    expect(formatarUSD(0.14)).toBe('US$ 0,14')
    expect(formatarUSD(0.001)).toBe('< US$ 0,01')
    expect(formatarUSD(12.5)).toBe('US$ 12,50')
  })
})
