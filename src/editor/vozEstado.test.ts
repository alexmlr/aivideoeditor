// A conta do volume final em segundo plano: com ajustes chegando no meio dela, o que fica na tela é sempre o do último.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ajustesPadrao } from '../core/audio/ajustes'
import type { ItemRoteiro } from '../core/tipos'

interface Pedido {
  id: number
  tipo: string
  p?: { ajustes: { ruido: number } }
}
let pedidos: Pedido[] = []
let responde: (r: object) => void = () => undefined
class WorkerFalso {
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: unknown = null
  constructor() {
    responde = (r) => this.onmessage?.({ data: r })
  }
  postMessage(m: Pedido) {
    pedidos.push(m)
  }
}
vi.stubGlobal('Worker', WorkerFalso)
afterAll(() => vi.unstubAllGlobals())

const { useEditor } = await import('./store')
const { calcularVoz, useVoz, vozParaExportar } = await import('./vozEstado')
const { guardarCorrecao } = await import('./remendos')

/** Um WAV vazio com um segundo de silêncio. */
function wav(): ArrayBuffer {
  const b = new ArrayBuffer(12 + 8 + 32000)
  const dv = new DataView(b)
  dv.setUint32(12, 0x64617461, false)
  dv.setUint32(16, 32000, true)
  return b
}
const fala = { type: 'row', uid: 1, start: 0, end: 1, cut: false, t: 'oi', words: [{ t: 'oi', s: 0, e: 1, type: 'word' }] } as unknown as ItemRoteiro
const respiro = () => new Promise((ok) => setTimeout(ok, 0))
/** Espera o próximo pedido deste tipo e tira ele da fila. */
async function proximo(tipo: string): Promise<Pedido> {
  for (let i = 0; i < 50; i++) {
    const k = pedidos.findIndex((x) => x.tipo === tipo)
    if (k >= 0) return pedidos.splice(k, 1)[0]
    await respiro()
  }
  throw new Error('não pediu: ' + tipo)
}
const ruido = (v: number) => useEditor.setState((s) => ({ audio: { ...s.audio, ruido: v, ligado: true } }))
/** O volume de cada conta traz o ajuste que ela usou. */
const volume = (m: Pedido) => responde({ id: m.id, volume: { saidaDb: m.p!.ajustes.ruido, antesLufs: -28, depoisLufs: -14, antes: new Float32Array(1), depois: new Float32Array(1) } })
const naTela = () => useVoz.getState().volume?.saidaDb

describe('volume final em segundo plano', () => {
  beforeEach(async () => {
    pedidos = []
    useEditor.setState((s) => ({
      token: s.token + 1,
      items: [fala],
      fontes: [{ id: s.token + 10, file: {} as File, name: 'a.mp4', size: 1, off: 0, dur: 1, audio: wav() }] as unknown as typeof s.fontes,
      audio: { ...ajustesPadrao(), ruido: 10, ligado: true },
    }))
    const p = calcularVoz()
    const m = await proximo('analisar')
    responde({ id: m.id, analise: { partes: [{ voz: -28 }], falas: { 1: -28 }, voz: -28 } })
    volume(await proximo('volume'))
    await p
  })

  it('calcula, mostra e não refaz a conta à toa', async () => {
    expect(naTela()).toBe(10)
    expect(useVoz.getState().calculando).toBe(false)
    pedidos = []
    await calcularVoz()
    expect(pedidos).toEqual([])
  })

  it('voltou ao ajuste já calculado no meio de outra conta: o resultado do meio não vale', async () => {
    ruido(50)
    const p = calcularVoz()
    const meio = await proximo('volume')
    expect(useVoz.getState().calculando).toBe(true)
    ruido(10)
    void calcularVoz()
    volume(meio)
    await p
    expect(naTela()).toBe(10)
    expect(useVoz.getState().calculando).toBe(false)
    expect(pedidos.filter((x) => x.tipo === 'volume')).toEqual([])
  })

  it('vários ajustes seguidos: uma conta por vez, e a próxima já é a do último', async () => {
    ruido(20)
    const p = calcularVoz()
    const primeira = await proximo('volume')
    for (const v of [30, 40, 60]) {
      ruido(v)
      void calcularVoz()
      await respiro()
    }
    expect(pedidos.filter((x) => x.tipo === 'volume')).toEqual([])
    volume(primeira)
    const ultima = await proximo('volume')
    expect(ultima.p!.ajustes.ruido).toBe(60)
    expect(naTela()).toBe(10)
    volume(ultima)
    await p
    expect(naTela()).toBe(60)
    expect(pedidos.filter((x) => x.tipo === 'volume')).toEqual([])
  })

  it('a conta que falhou não trava: avisa e a próxima mudança calcula de novo', async () => {
    ruido(70)
    const p = calcularVoz()
    const m = await proximo('volume')
    responde({ id: m.id, erro: 'sem memória' })
    await p
    expect(useVoz.getState()).toMatchObject({ erro: 'sem memória', calculando: false })
    ruido(80)
    const q = calcularVoz()
    volume(await proximo('volume'))
    await q
    expect(naTela()).toBe(80)
  })

  it('a nota só entra se ainda for a do volume que está na tela', async () => {
    const medidas = { antes: { limpeza: 1 }, depois: { limpeza: 2 } }
    const velha = await proximo('medir')
    ruido(90)
    const p = calcularVoz()
    volume(await proximo('volume'))
    await p
    responde({ id: velha.id, medidas })
    await respiro()
    expect(useVoz.getState().medidas).toBeNull()
    const nova = await proximo('medir')
    responde({ id: nova.id, medidas })
    await respiro()
    expect(useVoz.getState().medidas).toEqual(medidas)
  })
})

describe('o que a exportação recebe', () => {
  /** A fala com a palavra corrigida, como "Corrigir palavra" deixa. */
  const corrigir = () => {
    const { fontes } = useEditor.getState()
    const som = { x: new Float32Array(480).fill(0.5), fundo: new Float32Array(480) }
    const palavras = [{ t: 'olá', s: 0, e: 1, cut: false, nova: true, r: 'c1.0' }]
    guardarCorrecao({
      id: 'c1', fonte: fontes[0].id, errada: 'oi', certa: 'olá', antes: [{ t: 'oi', s: 0, e: 1, cut: false }], de: 0, ate: 0,
      versoes: [{ palavras, s: 0.2, som: { 48000: som, 16000: som }, entra: 0.001, sai: 0.001, l: 1, r: 1, ref: new Float32Array(1), refS: 0, estica: 1 }],
    })
    useEditor.setState({ items: [{ ...fala, words: palavras } as unknown as ItemRoteiro] })
  }
  beforeEach(() => {
    pedidos = []
    useVoz.setState({ original: false })
    useEditor.setState((s) => ({
      token: s.token + 1,
      items: [fala],
      fontes: [{ id: s.token + 10, file: {} as File, name: 'a.mp4', size: 1, off: 0, dur: 1, audio: wav() }] as unknown as typeof s.fontes,
      audio: ajustesPadrao(),
    }))
  })

  it('sem tratamento e sem palavra corrigida: o som da gravação', async () => {
    expect(await vozParaExportar()).toBeNull()
  })

  it('a palavra corrigida sai também sem tratamento e em "Original", sem ligar mais nada', async () => {
    corrigir()
    const v = await vozParaExportar()
    expect(v).toMatchObject({ ligada: false, agenda: [], extras: [], ia: { sr: 48000, pedacos: [], faixas: [], remendos: [{ id: 'c1.0', s: 0.2 }] } })
    // ("Original" com ajustes feitos: eles não valem, a palavra vale)
    useEditor.setState((s) => ({ audio: { ...s.audio, ligado: true, ruido: 80 } }))
    useVoz.setState({ original: true })
    expect(await vozParaExportar()).toEqual(v)
    expect(pedidos).toEqual([])
    // desfeita, volta o som da gravação
    useEditor.setState({ items: [fala] })
    expect(await vozParaExportar()).toBeNull()
  })

  it('com o tratamento, ela passa por ele como o resto da fala', async () => {
    corrigir()
    useEditor.setState((s) => ({ audio: { ...s.audio, ligado: true, ruido: 80 } }))
    const p = vozParaExportar()
    const a = await proximo('analisar')
    responde({ id: a.id, analise: { partes: [{ voz: -28 }], falas: { 1: -28 }, voz: -28 } })
    const ia = (await proximo('ia')) as Pedido & { remendos: unknown[] }
    expect(ia.remendos).toHaveLength(1)
    responde({ id: ia.id })
    volume(await proximo('volume'))
    const v = await p
    expect(v).toMatchObject({ ligada: true, ajustes: { ruido: 80, saidaDb: 80 }, ia: { remendos: [{ id: 'c1.0' }] } })
  })
})
