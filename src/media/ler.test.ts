// O quadro para a miniatura: o do <video>; se o navegador parou de decodificar, o lido direto do arquivo. Nunca uma imagem preta.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { aosPoucos, quadroDe, quadroEm } from './ler'

const arquivo = vi.hoisted(() => ({ canvas: null as unknown, abriu: 0, opcoes: null as unknown, t: -1, nunca: false }))
/** Até que quadro a placa e o processador vão antes de falhar (ou de travar, sem avisar). */
const leitor = vi.hoisted(() => ({ placa: Infinity, processador: Infinity, trava: false }))
vi.mock('mediabunny', () => ({
  ALL_FORMATS: [],
  BlobSource: class {},
  Input: class {
    getPrimaryVideoTrack = async () => ({ getFirstTimestamp: async () => 0.5, canDecode: async () => true })
    dispose() {}
  },
  CanvasSink: class {
    quem: 'placa' | 'processador'
    constructor(_: unknown, o: { decoderOptions?: { hardwareAcceleration: string } }) {
      arquivo.abriu++
      arquivo.opcoes = o
      this.quem = o.decoderOptions?.hardwareAcceleration === 'prefer-software' ? 'processador' : 'placa'
    }
    async *canvasesAtTimestamps(ts: number[]) {
      for (const [i, t] of ts.entries()) {
        if (i >= leitor[this.quem]) {
          if (leitor.trava) await new Promise(() => {})
          throw new Error(this.quem + ' falhou')
        }
        yield { canvas: this.quem + ' ' + (t - 0.5) }
      }
    }
    getCanvas(t: number) {
      arquivo.t = t
      return arquivo.nunca ? new Promise(() => {}) : Promise.resolve(arquivo.canvas && { canvas: arquivo.canvas })
    }
  },
}))

/** Um <video> de mentira. `demora` = quanto o quadro leva para chegar (ms; null = nunca). */
function video(demora: number | null, readyState = 1) {
  const ouve = new Map<string, () => void>()
  let quadro: ((a: number, q: { mediaTime: number }) => void) | null = null
  let t = 0
  const v = {
    readyState,
    seeking: false,
    get currentTime() {
      return t
    },
    set currentTime(x: number) {
      t = x
      v.seeking = true
      if (demora == null) return
      setTimeout(() => {
        v.seeking = false
        v.readyState = 4
        ouve.get('seeked')?.()
        quadro?.(0, { mediaTime: x })
      }, demora)
    },
    requestVideoFrameCallback: (f: typeof quadro) => ((quadro = f), 1),
    cancelVideoFrameCallback: () => (quadro = null),
    addEventListener: (n: string, f: () => void) => ouve.set(n, f),
    removeEventListener: (n: string) => ouve.delete(n),
  }
  return v as unknown as HTMLVideoElement
}
const file = new Blob(['x'])

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
  Object.assign(arquivo, { canvas: { do: 'arquivo' }, abriu: 0, opcoes: null, t: -1, nunca: false })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
const depois = async <T,>(p: Promise<T>, ms: number): Promise<T | 'ainda não'> => {
  let r: T | 'ainda não' = 'ainda não'
  void p.then((x) => (r = x))
  await vi.advanceTimersByTimeAsync(ms)
  return r
}

describe('o quadro de um vídeo', () => {
  it('o navegador entrega: é o do <video>, e o arquivo nem é aberto de novo', async () => {
    const v = video(900)
    expect(await depois(quadroDe(v, file, 12, 640), 1000)).toBe(v)
    await vi.advanceTimersByTimeAsync(20000)
    expect(arquivo.abriu).toBe(0)
  })
  it('o navegador parou: vem do arquivo, lido pelo processador, no mesmo instante do vídeo', async () => {
    const p = quadroDe(video(null), file, 12, 640)
    expect(await depois(p, 2400)).toBe('ainda não')
    expect(await depois(p, 200)).toBe(arquivo.canvas)
    expect(arquivo.t).toBe(12.5)
    expect(arquivo.opcoes).toEqual({ width: 640, decoderOptions: { hardwareAcceleration: 'prefer-software' } })
  })
  it('só devagar, num formato que o processador não abre: espera o do <video>', async () => {
    arquivo.canvas = null
    const v = video(5000)
    const p = quadroDe(v, file, 3, 640)
    expect(await depois(p, 4000)).toBe('ainda não')
    expect(await depois(p, 1200)).toBe(v)
  })
  it('nenhum dos dois: nada, em vez de uma imagem preta', async () => {
    arquivo.canvas = null
    expect(await depois(quadroDe(video(null), file, 3, 640), 8100)).toBe(null)
  })
  it('a leitura do arquivo também travou: desiste do mesmo jeito', async () => {
    arquivo.nunca = true
    expect(await depois(quadroDe(video(null), file, 3, 640), 10600)).toBe(null)
  })
  it('no limite de tempo, vale o quadro que o <video> já tiver', async () => {
    const parado = video(null, 4)
    const p = quadroEm(parado, 3)
    ;(parado as unknown as { seeking: boolean }).seeking = false
    expect(await depois(p, 8000)).toBe(true)
    expect(await depois(quadroEm(video(null, 4), 3), 8000)).toBe(false)
  })
})

describe('os quadros de um arquivo', () => {
  let quadrosEm: typeof import('./ler').quadrosEm
  beforeEach(async () => {
    Object.assign(leitor, { placa: Infinity, processador: Infinity, trava: false })
    // (a falha da placa é lembrada pelo módulo)
    vi.resetModules()
    ;({ quadrosEm } = await import('./ler'))
  })
  const ler = async (tempos: number[], url?: string) => {
    const out: unknown[] = []
    try {
      for await (const q of quadrosEm({ file: file as File, url, toca: !!url }, tempos, 640)) out.push(q)
    } catch (e) {
      out.push((e as Error).message)
    }
    return out
  }
  it('vêm da placa de vídeo, na ordem', async () => {
    expect(await ler([1, 2, 3])).toEqual(['placa 1', 'placa 2', 'placa 3'])
    expect(arquivo.abriu).toBe(1)
  })
  it('a placa falhou no meio: o resto vem do processador, sem pular nem repetir', async () => {
    leitor.placa = 2
    expect(await ler([1, 2, 3, 4])).toEqual(['placa 1', 'placa 2', 'processador 3', 'processador 4'])
    // por um minuto, a leitura já começa por ele
    leitor.placa = Infinity
    expect(await ler([5])).toEqual(['processador 5'])
    await vi.advanceTimersByTimeAsync(61000)
    expect(await ler([6])).toEqual(['placa 6'])
  })
  it('a placa travou sem avisar: depois da espera, vem do processador', async () => {
    Object.assign(leitor, { placa: 1, trava: true })
    const p = ler([1, 2])
    expect(await depois(p, 14000)).toBe('ainda não')
    expect(await depois(p, 1100)).toEqual(['placa 1', 'processador 2'])
  })
  it('num formato que só a placa abre, entra o <video>', async () => {
    Object.assign(leitor, { placa: 1, processador: 0 })
    const v = video(100) as unknown as Record<string, unknown>
    Object.assign(v, { removeAttribute() {}, load() {} })
    Object.defineProperty(v, 'src', { set: () => setTimeout(() => (v.onloadedmetadata as () => void)(), 10) })
    vi.stubGlobal('document', { createElement: () => v })
    expect(await depois(ler([1, 2, 3], 'blob:x'), 2000)).toEqual(['placa 1', v, v])
  })
  it('nenhum deles: o erro é o da placa', async () => {
    Object.assign(leitor, { placa: 1, processador: 0 })
    expect(await ler([1, 2])).toEqual(['placa 1', 'placa falhou'])
  })
  it('quem para no meio fecha a leitura', async () => {
    for await (const q of quadrosEm({ file: file as File, toca: false }, [1, 2, 3], 640)) {
      expect(q).toBe('placa 1')
      break
    }
    expect(vi.getTimerCount()).toBe(0)
  })
})

it('o andamento passa até dez vezes por segundo, e o do fim sempre', () => {
  let agora = 0
  vi.spyOn(performance, 'now').mockImplementation(() => agora)
  const vistos: number[] = []
  const avisar = aosPoucos((p) => vistos.push(p))
  // 2.000 avisos em 1 segundo
  for (let i = 0; i < 2000; i++) {
    agora = i / 2
    avisar(i / 2000)
  }
  expect(vistos.length).toBe(10)
  expect(vistos[0]).toBe(0)
  avisar(1)
  expect(vistos.at(-1)).toBe(1)
})
