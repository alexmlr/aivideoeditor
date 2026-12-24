// Caminho colado pelo usuário → caminho dos arquivos no XML.
import { describe, expect, it } from 'vitest'
import { urlArquivo } from '../xml/caminhos'
import { conferirCaminho, deduzirCaminho, juntarCaminho, limparCaminho } from './pasta'

describe('caminho da pasta do projeto', () => {
  it('limpa aspas, barras repetidas e a barra do fim', () => {
    expect(limparCaminho('  "C:\\Users\\Ana\\Projeto\\"  ')).toBe('C:\\Users\\Ana\\Projeto')
    expect(limparCaminho('C:\\\\Users\\\\Ana\\\\Projeto')).toBe('C:\\Users\\Ana\\Projeto')
    expect(limparCaminho('/Users/ana//Projeto/')).toBe('/Users/ana/Projeto')
    expect(limparCaminho('\\\\servidor\\pasta\\Projeto')).toBe('\\\\servidor\\pasta\\Projeto')
  })
  it('confere o começo e a pasta do fim', () => {
    expect(conferirCaminho('C:\\Users\\Ana\\Projeto', 'Projeto')).toBe('')
    expect(conferirCaminho('/Users/ana/Projeto', 'Projeto')).toBe('')
    expect(conferirCaminho('Users\\Ana\\Projeto', 'Projeto')).toMatch(/começar/)
    expect(conferirCaminho('C:\\Users\\Ana\\Outra', 'Projeto')).toMatch(/terminar/)
    expect(conferirCaminho('', 'Projeto')).toMatch(/Cole/)
  })
  it('junta com a barra da pasta e vira pathurl', () => {
    expect(juntarCaminho('C:\\Users\\Ana Souza\\Vídeos\\Projeto', 'motion/a.mov')).toBe('C:\\Users\\Ana Souza\\Vídeos\\Projeto\\motion\\a.mov')
    expect(juntarCaminho('/Users/ana/Projeto', 'inserts/x.mp4')).toBe('/Users/ana/Projeto/inserts/x.mp4')
    expect(urlArquivo('C:\\Users\\Ana Souza\\Vídeos\\Projeto\\motion\\a.mov')).toBe('file://localhost/C%3a/Users/Ana%20Souza/V%C3%ADdeos/Projeto/motion/a.mov')
    expect(urlArquivo('/Users/ana/Meu Projeto/x.mp4')).toBe('file://localhost/Users/ana/Meu%20Projeto/x.mp4')
  })
})

/** Pasta de mentira: compara pelo caminho verdadeiro, como o navegador faz por dentro. */
const pasta = (real: string) =>
  ({
    name: real.split('/').pop(),
    real,
    isSameEntry: async (o: { real: string }) => o.real === real,
    resolve: async (o: { real: string }) => (o.real === real ? [] : o.real.startsWith(real + '/') ? o.real.slice(real.length + 1).split('/') : null),
  }) as unknown as FileSystemDirectoryHandle

describe('caminho da pasta escolhida', () => {
  const videos = { h: pasta('/v/Videos'), c: 'D:\\Videos' }
  const dia = { h: pasta('/v/Videos/2026/21-12'), c: 'D:\\Videos\\2026\\21-12' }
  it('a mesma pasta, e outra com o mesmo nome em outro lugar', async () => {
    expect(await deduzirCaminho(pasta('/v/Videos/2026/21-12'), [videos, dia])).toEqual({ c: dia.c, como: 'certo' })
    expect((await deduzirCaminho(pasta('/outro/21-12'), [dia])).como).toBe('sugerido')
  })
  it('uma dentro da outra: o caminho é certo', async () => {
    expect(await deduzirCaminho(pasta('/v/Videos/2026/22-12'), [dia, videos])).toEqual({ c: 'D:\\Videos\\2026\\22-12', como: 'certo' })
    expect(await deduzirCaminho(pasta('/v/Videos/2026'), [dia])).toEqual({ c: 'D:\\Videos\\2026', como: 'certo' })
  })
  it('sem ligação: sugere ao lado da última usada', async () => {
    expect(await deduzirCaminho(pasta('/v/Videos/2026/22-12'), [dia])).toEqual({ c: 'D:\\Videos\\2026\\22-12', como: 'sugerido' })
    expect(await deduzirCaminho(pasta('/u/Projeto'), [], ['/Users/ana/Projeto'])).toEqual({ c: '/Users/ana/Projeto', como: 'sugerido' })
    expect(await deduzirCaminho(pasta('/u/Projeto'), [])).toEqual({ c: '', como: '' })
  })
})
