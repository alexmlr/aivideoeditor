// O navegador parou de entregar a imagem: a prévia percebe, abre o vídeo de novo e avisa.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PAROU, procurando, reabrirVideo, useImagem, VigiaImagem } from './imagemPresa'

const pagina = { visibilityState: 'visible' }
beforeEach(() => vi.stubGlobal('document', pagina))
afterEach(() => {
  pagina.visibilityState = 'visible'
  vi.unstubAllGlobals()
})

/** Um vídeo de mentira: procurando um quadro e sem achar. */
const preso = (extra: Record<string, unknown> = {}) => {
  const v = { readyState: 1, seeking: true, error: null, quadros: 22, getVideoPlaybackQuality: () => ({ totalVideoFrames: v.quadros }), ...extra }
  return v as unknown as HTMLVideoElement & { quadros: number; readyState: number; seeking: boolean }
}
/** O vigia olhando a cada 100 ms, de `de` até `ate` (ms). Devolve quando ele abriu o vídeo de novo. */
function olhar(v: HTMLVideoElement | null, de: number, ate: number, vigia: VigiaImagem, vezes: { n: number }, aCada?: (t: number) => void) {
  const abriu: number[] = []
  for (let t = de; t <= ate; t += 100) {
    aCada?.(t)
    const antes = vezes.n
    vigia.olhar(v, t)
    if (vezes.n > antes) abriu.push(t)
  }
  return abriu
}
const novo = () => {
  const vezes = { n: 0 }
  return { vezes, vigia: new VigiaImagem(() => void vezes.n++) }
}
const aviso = () => useImagem.getState().vezes

describe('a imagem que não chega', () => {
  it('parado sem decodificar nada: abre de novo, com espera cada vez maior, e avisa', () => {
    const { vigia, vezes } = novo()
    expect(olhar(preso(), 0, 200000, vigia, vezes)).toEqual([5000, 15000, 35000, 75000, 135000, 195000])
    expect(aviso()).toBe(6)
    vigia.soltar()
    expect(aviso()).toBe(0)
  })
  it('a imagem chegou: o aviso some, e a conta volta ao começo', () => {
    const { vigia, vezes } = novo()
    const v = preso()
    olhar(v, 0, 16000, vigia, vezes)
    expect(aviso()).toBe(2)
    Object.assign(v, { readyState: 4, seeking: false })
    vigia.olhar(v, 16100)
    expect(aviso()).toBe(0)
    Object.assign(v, { seeking: true })
    expect(olhar(v, 20000, 26000, vigia, vezes)).toEqual([20000 + PAROU])
    vigia.soltar()
  })
  it('uma busca comum, ou um computador devagar que ainda decodifica: não mexe', () => {
    const { vigia, vezes } = novo()
    const v = preso()
    olhar(v, 0, 4000, vigia, vezes)
    Object.assign(v, { readyState: 4, seeking: false })
    olhar(v, 4100, 9000, vigia, vezes)
    const lento = preso()
    olhar(lento, 10000, 60000, vigia, vezes, (t) => t % 3000 === 0 && lento.quadros++)
    expect(vezes.n).toBe(0)
    expect(aviso()).toBe(0)
  })
  it('pedir outro ponto a toda hora não conta: o que vale é decodificar', () => {
    const { vigia, vezes } = novo()
    const v = preso()
    expect(olhar(v, 0, 5000, vigia, vezes, (t) => Object.assign(v, { currentTime: t / 100 }))).toEqual([5000])
    vigia.soltar()
  })
  it('com a aba escondida, com erro ou fora da gravação: espera', () => {
    const { vigia, vezes } = novo()
    pagina.visibilityState = 'hidden'
    const v = preso()
    olhar(v, 0, 30000, vigia, vezes)
    olhar(null, 30100, 60000, vigia, vezes)
    pagina.visibilityState = 'visible'
    olhar(preso({ error: { code: 3 } }), 60100, 90000, vigia, vezes)
    expect(vezes.n).toBe(0)
    // (de volta à aba, a conta começa ali)
    expect(olhar(v, 100000, 106000, vigia, vezes)).toEqual([105000])
    vigia.soltar()
  })
  it('a agulha foi para a abertura, que não é da gravação: o aviso sai', () => {
    const { vigia, vezes } = novo()
    const v = preso()
    olhar(v, 0, 5000, vigia, vezes)
    expect(aviso()).toBe(1)
    vigia.olhar(null, 5100)
    expect(aviso()).toBe(0)
    expect(olhar(v, 6000, 12000, vigia, vezes)).toEqual([11000])
    vigia.soltar()
  })
  it('a parte da frente mudou: a conta é a dela', () => {
    const { vigia, vezes } = novo()
    olhar(preso(), 0, 4000, vigia, vezes)
    expect(olhar(preso(), 4100, 9200, vigia, vezes)).toEqual([9100])
    vigia.soltar()
  })
  it('"Tentar agora" abre na hora, e a próxima espera conta dali', () => {
    const { vigia, vezes } = novo()
    const v = preso()
    olhar(v, 0, 5000, vigia, vezes)
    vi.spyOn(performance, 'now').mockReturnValue(7000)
    useImagem.getState().tentar()
    expect(vezes.n).toBe(2)
    expect(aviso()).toBe(2)
    expect(olhar(v, 7100, 28000, vigia, vezes)).toEqual([27000])
    vigia.soltar()
    vi.restoreAllMocks()
  })
  it('sair da prévia sem problema não apaga o aviso da outra', () => {
    const a = novo()
    const b = novo()
    olhar(preso(), 0, 5000, a.vigia, a.vezes)
    b.vigia.soltar()
    expect(aviso()).toBe(1)
    a.vigia.soltar()
    expect(aviso()).toBe(0)
  })
})

describe('abrir de novo', () => {
  const video = (t: number) => {
    const feito: string[] = []
    let agora = t
    const v = {
      load: () => void feito.push('abre'),
      play: () => (feito.push('toca'), Promise.reject(new Error('sem permissão'))),
      get currentTime() {
        return agora
      },
      set currentTime(x: number) {
        feito.push('vai para ' + x)
        agora = x
      },
    }
    return { v: v as unknown as HTMLVideoElement, feito }
  }
  it('no mesmo ponto; só volta a tocar se estava tocando', () => {
    const parado = video(32.83)
    reabrirVideo(parado.v, false)
    expect(parado.feito).toEqual(['abre', 'vai para 32.83'])
    const tocando = video(7)
    reabrirVideo(tocando.v, true)
    expect(tocando.feito).toEqual(['abre', 'vai para 7', 'toca'])
  })
  it('procurando = sem quadro ou a caminho de outro', () => {
    expect([[1, false], [4, true], [2, false], [4, false]].map(([readyState, seeking]) => procurando({ readyState, seeking } as never))).toEqual([true, true, false, false])
  })
})
