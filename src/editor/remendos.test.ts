// As palavras corrigidas: quem diz quais valem é o roteiro (o desfazer, os cortes e a ordem das partes valem para elas também).
import { beforeEach, describe, expect, it } from 'vitest'
import type { ItemRoteiro, PalavraFala } from '../core/tipos'
import { chaveRemendos, correcao, correcoesAtivas, guardarCorrecao, remendosDe, type VersaoPalavra } from './remendos'
import { useEditor, type FonteVideo } from './store'

const palavra = (t: string, s: number, r?: string): PalavraFala => ({ t, s, e: s + 0.4, cut: false, ...(r ? { r, nova: true } : {}) })
const fala = (...words: PalavraFala[]) => ({ type: 'row', uid: 1, start: words[0].s, end: words[words.length - 1].e, cut: false, t: '', words }) as unknown as ItemRoteiro
const fontes = (...offs: number[]) => offs.map((off, i) => ({ id: i + 1, off, dur: 10 })) as unknown as FonteVideo[]
const versao = (s: number, v: number): VersaoPalavra => {
  const som = (sr: number) => ({ x: new Float32Array(sr / 100).fill(v), fundo: new Float32Array(sr / 100) })
  return { palavras: [], s, som: { 48000: som(48000), 16000: som(16000) }, entra: 0.01, sai: 0.01, l: 1, r: 1, ref: new Float32Array(9), refS: s - 0.4, estica: 1 }
}
const guardar = (id: string, fonte: number, s: number) =>
  guardarCorrecao({ id, fonte, errada: 'a', certa: 'b', antes: [], de: 0, ate: 0, versoes: [versao(s, 0.1), versao(s + 0.01, 0.2)] })

describe('palavras corrigidas', () => {
  beforeEach(() => {
    useEditor.setState((s) => ({ token: s.token + 1, items: [], fontes: fontes(0, 10) }))
    guardar('um', 1, 2)
    guardar('dois', 2, 3)
  })

  it('só vale a versão que está no roteiro, no tempo da parte dela', () => {
    expect(chaveRemendos()).toBe('')
    useEditor.setState({ items: [fala(palavra('oi', 0), palavra('b', 13, 'dois.1'))] })
    expect(correcoesAtivas().map((c) => c.id)).toEqual(['dois'])
    const [m] = remendosDe(useEditor.getState(), 48000)
    expect(m).toMatchObject({ id: 'dois.1', refS: 12.61, entra: 0.01, l: 1 })
    expect(m.s).toBeCloseTo(13.01)
    expect(m.x[0]).toBeCloseTo(0.2)
    expect(m.x).toHaveLength(480)
    // (a cópia para a conta do volume não leva o som de comparação da prévia)
    const [n] = remendosDe(useEditor.getState(), 16000)
    expect(n.x).toHaveLength(160)
    expect(n.ref).toBeUndefined()
  })

  it('a mais nova vem por último, qualquer que seja a ordem no roteiro', () => {
    useEditor.setState({ items: [fala(palavra('b', 13, 'dois.0')), fala(palavra('b', 2, 'um.0'))] })
    expect(correcoesAtivas().map((c) => c.id)).toEqual(['um', 'dois'])
  })

  it('a parte mudou de lugar: a palavra vai junto', () => {
    useEditor.setState({ items: [fala(palavra('b', 13, 'dois.0'))] })
    const k = chaveRemendos()
    useEditor.setState({ fontes: fontes(10, 0) })
    expect(chaveRemendos()).not.toBe(k)
    expect(remendosDe(useEditor.getState(), 48000)[0].s).toBeCloseTo(3)
  })

  it('fora do roteiro (desfeita) ela não vale, e volta com o refazer', () => {
    const com = [fala(palavra('b', 2, 'um.0'))]
    useEditor.setState({ items: com })
    const k = chaveRemendos()
    useEditor.setState({ items: [fala(palavra('a', 2))] })
    expect(chaveRemendos()).toBe('')
    expect(remendosDe(useEditor.getState(), 48000)).toEqual([])
    // (também pergunta por um roteiro que não é o de agora)
    expect(remendosDe({ items: com, fontes: fontes(0, 10) }, 48000)).toHaveLength(1)
    useEditor.setState({ items: com })
    expect(chaveRemendos()).toBe(k)
  })

  it('outro vídeo: as de antes são esquecidas', () => {
    useEditor.setState({ items: [fala(palavra('b', 2, 'um.0'))] })
    useEditor.setState((s) => ({ token: s.token + 1 }))
    expect(correcao('um')).toBeUndefined()
    useEditor.setState({ items: [fala(palavra('b', 2, 'um.0'))] })
    expect(chaveRemendos()).toBe('')
  })
})
