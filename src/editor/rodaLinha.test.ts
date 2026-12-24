import { describe, expect, it } from 'vitest'
import { acaoRoda, acumuladorRoda } from './rodaLinha'

const roda = (p: Partial<WheelEvent>) => ({ deltaX: 0, deltaY: 0, deltaMode: 0, shiftKey: false, ctrlKey: false, metaKey: false, ...p })

describe('roda da linha do tempo', () => {
  it('a roda anda com a agulha: 2% do trecho visível por clique, para baixo é para a frente', () => {
    expect(acaoRoda(roda({ deltaY: 100 }), 200)).toEqual({ tipo: 'agulha', d: 4 })
    expect(acaoRoda(roda({ deltaY: -100 }), 50)).toEqual({ tipo: 'agulha', d: -1 })
    expect(acaoRoda(roda({ deltaY: 3, deltaMode: 1 }), 100)).toEqual({ tipo: 'agulha', d: 1.98 })
  })
  it('Ctrl + roda dá zoom; Shift e o gesto de lado deixam rolar', () => {
    expect(acaoRoda(roda({ deltaY: -100, ctrlKey: true }), 100)).toEqual({ tipo: 'zoom', d: 8 })
    expect(acaoRoda(roda({ deltaY: 100, shiftKey: true }), 100)).toBeNull()
    expect(acaoRoda(roda({ deltaY: 10, deltaX: 40 }), 100)).toBeNull()
  })
  it('cliques seguidos somam a partir do último alvo, dentro do vídeo', () => {
    const soma = acumuladorRoda(10_000)
    expect(soma(10, 2, 100)).toBe(12)
    expect(soma(10, 2, 100)).toBe(14)
    expect(soma(10, -50, 100)).toBe(0)
  })
})
