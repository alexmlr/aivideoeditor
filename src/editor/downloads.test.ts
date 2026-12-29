import { beforeEach, describe, expect, it } from 'vitest'
import { comecarDownload, fraseFalta, jaBaixado, limparLista, ritmo, tipoDe, txtFalta, useDownloads } from './downloads'

beforeEach(() => useDownloads.setState({ lista: [], avisos: [] }))

describe('a lista de downloads', () => {
  it('um arquivo anda, fica pronto e avisa', () => {
    let parou = false
    const d = comecarDownload({ nome: 'aula_editado.mp4', pasta: '', parar: () => (parou = true) })
    expect(useDownloads.getState().lista[0]).toMatchObject({ nome: 'aula_editado.mp4', tipo: 'video', estado: 'indo', pct: 0 })
    useDownloads.getState().lista[0].parar!()
    expect(parou).toBe(true)
    d.pronto({ bytes: 1200 })
    const [x] = useDownloads.getState().lista
    expect(x).toMatchObject({ estado: 'pronto', pct: 1, bytes: 1200, parar: undefined })
    expect(useDownloads.getState().avisos).toEqual([x.id])
  })
  it('o erro fica na lista; o cancelado sai dela', () => {
    comecarDownload({ nome: 'a.mp4' }).falhar('sem espaço')
    comecarDownload({ nome: 'b.mp4' }).largar()
    expect(useDownloads.getState().lista.map((d) => [d.nome, d.estado, d.erro])).toEqual([['a.mp4', 'erro', 'sem espaço']])
  })
  it('o que veio junto entra sem aviso, e limpar guarda o que ainda anda', () => {
    jaBaixado({ nome: 'legendas_en.srt', bytes: 10, quieto: true })
    expect(useDownloads.getState().avisos).toEqual([])
    comecarDownload({ nome: 'c.mp4' })
    limparLista()
    expect(useDownloads.getState().lista.map((d) => d.nome)).toEqual(['c.mp4'])
  })
  it('sabe o tipo pelo nome', () => {
    expect(['x.MP4', 'x.xml', 'x.vtt', 'x.jpg', 'x.zip', 'x.wav', 'x.txt'].map(tipoDe)).toEqual(['video', 'projeto', 'legenda', 'imagem', 'zip', 'audio', 'texto'])
  })
})

describe('quanto falta', () => {
  it('é pelo ritmo dos últimos segundos', () => {
    let t = 0
    const falta = ritmo(() => t)
    expect(falta(0)).toBeNull()
    t = 2000
    expect(falta(0.1)).toBeNull()
    t = 10000
    expect(falta(0.5)).toBeCloseTo(10, 5)
    // (o que passou há mais de 20 s não conta: agora ele anda devagar)
    for (let i = 1; i <= 30; i++) {
      t = 10000 + i * 1000
      falta(0.5 + i * 0.01)
    }
    expect(falta(0.8)).toBeCloseTo(20, 0)
  })
  it('em palavras, sem ficar pulando', () => {
    expect([null, 3, 21, 50, 70, 200, 3900].map(txtFalta)).toEqual(['', 'quase lá', 'faltam uns 25 s', 'faltam uns 50 s', 'falta cerca de 1 min', 'faltam uns 3 min', 'faltam uns 1 h 5 min'])
    // (sozinho numa linha)
    expect([null, 3, 21].map(fraseFalta)).toEqual(['Calculando o tempo…', 'Quase lá', 'Faltam uns 25 s'])
  })
})
