import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FonteVideo } from './store'

/** O que a leitura dos quadros devolve em cada arquivo, e o que ela foi chamada para olhar. */
const lido: { nome: string; tempos: number[] }[] = []
/** Quantas vezes o arquivo "instável" ainda falha. */
let falhas = 0
let mostra: (nome: string, t: number) => { x0: number; y0: number; x1: number; y1: number }[] = () => []
vi.mock('../media/rosto', () => ({
  async *rostosNosTempos({ file }: { file: File }, tempos: number[]) {
    lido.push({ nome: file.name, tempos })
    if (file.name === 'quebrado.mp4' || (file.name === 'instavel.mp4' && falhas-- > 0)) throw new Error('não abre')
    for (const t of tempos) yield mostra(file.name, t)
  },
}))
const { noQuadro, olharRostos, rostosDe, useRostos } = await import('./rostos')

const fonte = (nome: string, off: number, dur: number, extra: Partial<FonteVideo> = {}) =>
  ({ id: off, file: new File(['x'], nome), name: nome, size: 1, off, dur, w: 1920, h: 1080, ok: true, url: 'blob:' + nome, enq: { z: 1, ox: 0, oy: 0 }, ...extra }) as FonteVideo
const cena = (fontes: FonteVideo[]) => {
  let acc = 0
  const ranges = fontes.map((f) => {
    const r = { s: f.off, e: f.off + f.dur!, he: false, acc }
    acc += f.dur!
    return r
  })
  return { fontes, ranges, edDur: acc }
}
const meio = [{ x0: 0.45, y0: 0.3, x1: 0.55, y1: 0.5 }]
const canto = [{ x0: 0.1, y0: 0.3, x1: 0.2, y1: 0.5 }]
const centro = (c: { x0: number; x1: number }) => Math.round((c.x0 + c.x1) / 2)

beforeEach(() => {
  lido.length = 0
  mostra = () => meio
  vi.stubGlobal('Worker', class {})
  vi.useFakeTimers()
})
afterEach(async () => {
  await vi.runAllTimersAsync() // (o que ficou pedido não passa para o próximo teste)
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('os rostos de cada motion', () => {
  it('a prévia pede e não espera; com os quadros olhados, a cabeça aparece no quadro do vídeo', async () => {
    const c = cena([fonte('a.mp4', 0, 60)])
    const m = { campos: {}, srcT: 10, dur: 4 }
    expect(rostosDe(m, c)).toEqual([])
    expect(lido).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(300)
    expect(lido).toHaveLength(1)
    // do começo ao fim dele, em ordem
    const { tempos } = lido[0]
    expect(tempos).toEqual([...tempos].sort((a, b) => a - b))
    expect(tempos[0]).toBeLessThan(10.8)
    expect(tempos.at(-1)).toBeGreaterThan(13.2)
    const [cabeca, ...mais] = rostosDe(m, c)
    expect(mais).toEqual([])
    expect(centro(cabeca)).toBe(960)
    // (com o cabelo e as orelhas)
    expect(cabeca.y0).toBeLessThan(0.3 * 1080)
    // a prévia pergunta a cada quadro: a resposta é a mesma, e nada é lido de novo
    expect(rostosDe(m, c)).toBe(rostosDe(m, c))
    await vi.advanceTimersByTimeAsync(1000)
    expect(lido).toHaveLength(1)
  })

  it('enquanto os quadros certos não chegam, valem os vistos mais perto deles', async () => {
    mostra = (_, t) => (t < 30 ? meio : canto)
    const c = cena([fonte('b.mp4', 0, 60)])
    await olharRostos([{ campos: {}, srcT: 5, dur: 3 }, { campos: {}, srcT: 50, dur: 3 }], c)
    lido.length = 0
    expect(centro(rostosDe({ campos: {}, srcT: 12, dur: 3 }, c)[0])).toBe(960)
    expect(centro(rostosDe({ campos: {}, srcT: 42, dur: 3 }, c)[0])).toBe(288)
  })

  it('arrastando o motion na linha do tempo, só o último lugar é olhado', async () => {
    const c = cena([fonte('c.mp4', 0, 60)])
    const campos = {}
    for (let t = 10; t < 40; t += 2) {
      rostosDe({ campos, srcT: t, dur: 2 }, c)
      await vi.advanceTimersByTimeAsync(50)
    }
    expect(lido).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(300)
    expect(lido).toHaveLength(1)
    expect(Math.min(...lido[0].tempos)).toBeGreaterThan(37)
  })

  it('um motion que passa de uma parte para a outra desvia do rosto das duas', async () => {
    const c = cena([fonte('d.mp4', 0, 10), fonte('e.mp4', 12, 10)])
    mostra = (nome) => (nome === 'd.mp4' ? meio : canto)
    const m = { campos: {}, srcT: 8, dur: 4 }
    await olharRostos([m], c)
    expect(rostosDe(m, c).map(centro).sort((a, b) => a - b)).toEqual([288, 960])
  })

  it('um arquivo que não abre não trava nada, e só é tentado de novo quando muda (a cópia leve ficou pronta)', async () => {
    const f = fonte('quebrado.mp4', 0, 20, { ok: false })
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const m = { campos: {}, srcT: 2, dur: 3 }
    await olharRostos([m], cena([f]))
    await olharRostos([m], cena([f]))
    expect(rostosDe(m, cena([f]))).toEqual([])
    expect(lido).toHaveLength(1)
    await olharRostos([m], cena([{ ...f, proxy: true, url: 'blob:leve' }]))
    expect(lido).toHaveLength(2)
    aviso.mockRestore()
  })

  it('o navegador parou de abrir vídeos por um instante: o arquivo é tentado de novo sozinho', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    falhas = 1
    const m = { campos: {}, srcT: 2, dur: 3 }
    const c = cena([fonte('instavel.mp4', 0, 20)])
    // (a prévia pergunta de novo cada vez que o número muda)
    const parar = useRostos.subscribe(() => void rostosDe(m, c))
    expect(rostosDe(m, c)).toEqual([])
    await vi.advanceTimersByTimeAsync(15000)
    expect([lido.length, rostosDe(m, c).length]).toEqual([1, 0])
    await vi.advanceTimersByTimeAsync(6000)
    expect([lido.length, rostosDe(m, c).length]).toEqual([2, 1])
    parar()
    aviso.mockRestore()
  })
  it('o que nunca abre é tentado poucas vezes, cada vez mais espaçadas', async () => {
    const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const m = { campos: {}, srcT: 2, dur: 3 }
    const c = cena([fonte('quebrado.mp4', 0, 20)])
    const parar = useRostos.subscribe(() => void rostosDe(m, c))
    rostosDe(m, c)
    const quantas: number[] = []
    for (const s of [1, 21, 41, 81, 3600]) {
      await vi.advanceTimersByTimeAsync(s * 1000)
      quantas.push(lido.length)
    }
    expect(quantas).toEqual([1, 2, 3, 4, 4])
    parar()
    aviso.mockRestore()
  })

  it('parar no meio deixa o resto sem olhar, e quem espera é avisado do andamento', async () => {
    const c = cena([fonte('g.mp4', 0, 400)])
    const ms = Array.from({ length: 12 }, (_, i) => ({ campos: {}, srcT: i * 30, dur: 4 }))
    const andou: number[] = []
    let levas = 0
    await olharRostos(ms, c, (u) => (andou.push(u), levas++), () => levas >= 2)
    expect(andou).toHaveLength(2)
    expect(lido.flatMap((x) => x.tempos)).toHaveLength(24)
    const v = useRostos.getState().v
    await olharRostos(ms, c, (u) => andou.push(u))
    expect(andou.at(-1)).toBe(1)
    expect(useRostos.getState().v).toBeGreaterThan(v)
  })
})

describe('o rosto no enquadramento', () => {
  const Q = { w: 1920, h: 1080 }
  const c = { x0: 0.4, y0: 0.4, x1: 0.6, y1: 0.6 }
  const px = (b: typeof c) => [b.x0, b.y0, b.x1, b.y1].map(Math.round)
  it('segue o zoom, o deslocamento, o giro e o corte do vídeo que não tem a forma do quadro', () => {
    expect(px(noQuadro(c, { enq: { z: 1, ox: 0, oy: 0 }, w: 1920, h: 1080 }, Q))).toEqual([768, 432, 1152, 648])
    expect(px(noQuadro(c, { enq: { z: 2, ox: 0.1, oy: 0 }, w: 1920, h: 1080 }, Q))).toEqual([768, 324, 1536, 756])
    // um vídeo em pé num quadro deitado: a largura cobre, e a altura passa
    expect(px(noQuadro(c, { enq: { z: 1, ox: 0, oy: 0 }, w: 1080, h: 1920 }, Q))).toEqual([768, 199, 1152, 881])
    // girado 90°, o que era largo fica alto
    expect(px(noQuadro(c, { enq: { z: 1, ox: 0, oy: 0, r: 90 }, w: 1920, h: 1080 }, Q))).toEqual([852, 348, 1068, 732])
  })
  it('o que o enquadramento deixou de fora não conta', () => {
    const b = noQuadro({ x0: 0, y0: 0, x1: 0.1, y1: 0.1 }, { enq: { z: 2, ox: 0, oy: 0 }, w: 1920, h: 1080 }, Q)
    expect((b.x1 - b.x0) * (b.y1 - b.y0)).toBe(0)
  })
})
