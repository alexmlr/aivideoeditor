// O último quadro da etapa que saiu, segurando o lugar até a prévia nova ter imagem.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { guardarQuadro, segurarQuadro } from './quadroPreso'
import type { FonteVideo } from './store'

interface FalsaTela {
  classes: Set<string>
  style: Record<string, string>
  width: number
  height: number
  desenhos: number
  dona: FalsaCaixa | null
}
class FalsaCaixa {
  filhos: unknown[] = []
  appendChild(x: FalsaTela) {
    this.filhos.push(x)
    x.dona = this
  }
  contains(x: unknown) {
    return this.filhos.includes(x)
  }
}
const novaTela = () => {
  const t = {
    classes: new Set<string>(),
    style: {},
    width: 0,
    height: 0,
    desenhos: 0,
    dona: null as FalsaCaixa | null,
    set className(c: string) {
      t.classes = new Set(c.split(' '))
    },
    classList: { add: (c: string) => t.classes.add(c), remove: (c: string) => t.classes.delete(c) },
    setAttribute: () => {},
    getContext: () => ({ drawImage: () => t.desenhos++ }),
    remove: () => {
      if (t.dona) t.dona.filhos = t.dona.filhos.filter((x) => x !== t)
      t.dona = null
    },
  }
  return t
}
let telas: ReturnType<typeof novaTela>[] = []
const video = (extra: Record<string, unknown> = {}) => ({ readyState: 4, seeking: false, videoWidth: 2160, videoHeight: 3840, ...extra }) as unknown as HTMLVideoElement
const fonte = (url: string) => ({ id: 1, url, w: 2160, h: 3840, off: 0, dur: 50, ok: true, enq: { z: 1, ox: 0, oy: 0 } }) as unknown as FonteVideo
const caixa = () => new FalsaCaixa() as unknown as HTMLElement & FalsaCaixa
const presas = (c: FalsaCaixa) => c.filhos.filter((x) => telas.includes(x as ReturnType<typeof novaTela>)) as ReturnType<typeof novaTela>[]

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] })
  vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 16))
  vi.stubGlobal('cancelAnimationFrame', (n: ReturnType<typeof setTimeout>) => clearTimeout(n))
  telas = []
  vi.stubGlobal('document', {
    createElement: () => {
      const t = novaTela()
      telas.push(t)
      return t
    },
  })
  // nada sobra de um teste para o outro
  segurarQuadro(caixa(), [], () => null)()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('o último quadro segura a troca de etapa', () => {
  it('fica na frente até o vídeo novo ter imagem, e some', () => {
    guardarQuadro(video(), 'blob:a')
    const c = caixa()
    const v = video({ readyState: 0 }) as unknown as { readyState: number; seeking: boolean }
    segurarQuadro(c, [fonte('blob:a')], () => v as unknown as HTMLVideoElement)
    expect(presas(c)).toHaveLength(1)
    // reduzido, e desenhado uma vez
    expect([telas[0].width, telas[0].height, telas[0].desenhos]).toEqual([720, 1280, 1])
    c.appendChild(v as never)
    vi.advanceTimersByTime(300)
    expect(presas(c)).toHaveLength(1)
    // já leu o arquivo, mas ainda está indo para o ponto
    v.readyState = 4
    v.seeking = true
    vi.advanceTimersByTime(300)
    expect(telas[0].classes.has('some')).toBe(false)
    v.seeking = false
    vi.advanceTimersByTime(110)
    expect(telas[0].classes.has('some')).toBe(true)
    vi.advanceTimersByTime(300)
    expect(presas(c)).toHaveLength(0)
  })

  it('a prévia que está saindo não conta: só o vídeo de dentro da caixa', () => {
    guardarQuadro(video(), 'blob:a')
    const c = caixa()
    segurarQuadro(c, [fonte('blob:a')], () => video())
    vi.advanceTimersByTime(1000)
    expect(presas(c)).toHaveLength(1)
  })

  it('com a agulha arrastada sem parar (sempre buscando), sai no 2º quadro mostrado', () => {
    guardarQuadro(video(), 'blob:a')
    const c = caixa()
    let mostrar: (() => void) | null = null
    const v = video({ readyState: 1, seeking: true, requestVideoFrameCallback: (f: () => void) => (mostrar = f) })
    segurarQuadro(c, [fonte('blob:a')], () => v)
    c.appendChild(v as never)
    vi.advanceTimersByTime(400)
    expect(telas[0].classes.has('some')).toBe(false)
    // o 1º pode ser o começo do arquivo, antes da busca
    mostrar!()
    vi.advanceTimersByTime(200)
    expect(telas[0].classes.has('some')).toBe(false)
    mostrar!()
    vi.advanceTimersByTime(110)
    expect(telas[0].classes.has('some')).toBe(true)
  })

  it('sair de novo antes de ter imagem passa o quadro para a etapa seguinte', () => {
    guardarQuadro(video(), 'blob:a')
    const [c1, c2] = [caixa(), caixa()]
    const vazio = video({ readyState: 0 })
    const soltar = segurarQuadro(c1, [fonte('blob:a')], () => vazio)
    vi.advanceTimersByTime(2000)
    guardarQuadro(vazio, 'blob:a')
    soltar()
    expect(presas(c1)).toHaveLength(0)
    segurarQuadro(c2, [fonte('blob:a')], () => vazio)
    expect(presas(c2)).toHaveLength(1)
    vi.advanceTimersByTime(1000)
    expect(presas(c1)).toHaveLength(0)
  })

  it('vídeo sem imagem, de outro projeto ou de muito antes: nada é posto', () => {
    const c = caixa()
    guardarQuadro(video({ readyState: 1 }), 'blob:a')
    guardarQuadro(null, 'blob:a')
    guardarQuadro(video(), undefined)
    segurarQuadro(c, [fonte('blob:a')], () => null)
    expect(telas).toHaveLength(0)
    guardarQuadro(video(), 'blob:a')
    segurarQuadro(c, [fonte('blob:outro')], () => null)
    expect(presas(c)).toHaveLength(0)
    guardarQuadro(video(), 'blob:a')
    vi.advanceTimersByTime(4000)
    segurarQuadro(c, [fonte('blob:a')], () => null)
    expect(presas(c)).toHaveLength(0)
  })
})
