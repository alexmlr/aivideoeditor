// "Original | Tratado" e "Sem tratamento": o que cada um faz com o que já foi mexido no áudio.
import { beforeEach, describe, expect, it } from 'vitest'
import { ajustesPadrao, type AjustesAudio, type TrechoAudio } from '../core/audio/ajustes'
import type { ItemRoteiro } from '../core/tipos'
import { abaAtiva } from './painelVoz'
import { useEditor } from './store'
import { comTrechos, ouvirTratado, resetarTratamento, semTratamentoGeral, temTratamento, tratamentoGeral } from './tratamento'
import { mudarAudio, useVoz } from './vozEstado'

const trecho: TrechoAudio = { id: 1, t: [[0, 1]], vol: 0, ruido: 50 }
const fala = { type: 'row', uid: 1, start: 0, end: 1, cut: false, t: 'oi', vol: 3, words: [] } as unknown as ItemRoteiro
const audio = () => useEditor.getState().audio
const comecar = (a: Partial<AjustesAudio>, items: ItemRoteiro[] = []) => {
  useEditor.setState({ audio: { ...ajustesPadrao(), ...a }, items })
  useVoz.setState({ original: true })
}
beforeEach(() => comecar({}))

describe('Tratado', () => {
  it('sem nada mexido, fica para o 1 clique', () => {
    expect(ouvirTratado()).toBe(false)
    comecar({ ligado: true })
    expect(ouvirTratado()).toBe(false)
  })

  it('volta a tocar o que já foi mexido, sem mudar nenhum ajuste', () => {
    const casos: [Partial<AjustesAudio>, ItemRoteiro[]][] = [
      [{ ligado: true, trechos: [trecho] }, []],
      [{ ligado: true }, [fala]],
      [{ ligado: true, ruido: 40 }, []],
      [{ ligado: true, teto: -6 }, []],
      [{ ligado: true, ia: true }, []],
    ]
    for (const [a, items] of casos) {
      comecar(a, items)
      const antes = audio()
      expect(ouvirTratado()).toBe(true)
      expect(useVoz.getState().original).toBe(false)
      expect(audio()).toBe(antes)
    }
  })

  it('com os ajustes prontos e o tratamento desligado, só liga', () => {
    comecar({ ruido: 40, estilo: 'podcast' })
    expect(ouvirTratado()).toBe(true)
    expect(audio()).toMatchObject({ ligado: true, ruido: 40, estilo: 'podcast' })
    expect(useVoz.getState().original).toBe(false)
  })
})

describe('resetar tratamento', () => {
  it('volta tudo ao começo, menos as palavras corrigidas: elas são o que foi dito', () => {
    const words = [{ t: 'olá', s: 0, e: 1, cut: false, nova: true, r: 'c1.0' }]
    comecar({ ligado: true, ruido: 40, ia: true, teto: -6, trechos: [trecho] }, [{ ...fala, words } as unknown as ItemRoteiro])
    resetarTratamento()
    expect(audio()).toEqual(ajustesPadrao())
    const it0 = useEditor.getState().items[0] as { vol?: number; words: unknown }
    expect(it0.vol).toBeUndefined()
    expect(it0.words).toBe(words)
    // e uma palavra corrigida, sozinha, não é tratamento: nada para resetar
    expect(temTratamento(useEditor.getState())).toBe(false)
  })

  it('só aparece ligado enquanto há o que voltar', () => {
    const tem = () => temTratamento(useEditor.getState())
    mudarAudio({ ruido: 30 }, true)
    expect(tem()).toBe(true)
    mudarAudio({ ruido: 0 }, true)
    expect(tem()).toBe(false)
    for (const a of [{ ia: true }, { trechos: [trecho] }, { teto: -6 }, { alvo: -14 }]) {
      comecar(a)
      expect(tem()).toBe(true)
    }
    comecar({}, [fala])
    expect(tem()).toBe(true)
  })
})

describe('trechos aplicados e tirados', () => {
  it('o primeiro liga a cadeia, sem ligar o tratamento do vídeo todo que estava desligado', () => {
    comecar({ ligado: false, ruido: 40 })
    expect(comTrechos(audio(), [trecho])).toMatchObject({ ligado: true, ruido: 0, trechos: [trecho] })
  })
  it('sem o último, o tratamento só continua ligado se houver mais alguma coisa', () => {
    comecar({ ligado: true, trechos: [trecho] })
    expect(comTrechos(audio(), [])).toEqual(ajustesPadrao())
    comecar({ ligado: true, trechos: [trecho] }, [fala])
    expect(comTrechos(audio(), []).ligado).toBe(true)
    comecar({ ligado: true, ruido: 40, trechos: [trecho] })
    expect(comTrechos(audio(), [])).toMatchObject({ ligado: true, ruido: 40, trechos: [] })
  })
})

describe('limitador de pico', () => {
  it('mudado, conta como tratamento do vídeo todo', () => {
    mudarAudio({ teto: -6 })
    expect(tratamentoGeral(audio())).toBe(true)
    expect(abaAtiva('volume', audio())).toBe(true)
    mudarAudio({ teto: -1.5 })
    expect(tratamentoGeral(audio())).toBe(false)
    expect(abaAtiva('volume', audio())).toBe(false)
  })

  it('"Sem tratamento" também volta ele ao padrão, e os trechos continuam', () => {
    mudarAudio({ teto: -6, ruido: 40, alvo: -16 })
    semTratamentoGeral()
    expect(audio().ligado).toBe(false)
    expect(abaAtiva('volume', audio())).toBe(false)
    expect(temTratamento(useEditor.getState())).toBe(false)
    comecar({ ligado: true, teto: -6, ruido: 40, trechos: [trecho] })
    semTratamentoGeral()
    expect(audio()).toMatchObject({ ligado: true, ruido: 0, trechos: [trecho] })
    expect(audio().teto).toBeUndefined()
  })
})
