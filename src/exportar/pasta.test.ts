// Caminho colado pelo usuário → caminho dos arquivos no XML.
import { describe, expect, it } from 'vitest'
import { urlArquivo } from '../xml/caminhos'
import { conferirCaminho, juntarCaminho, limparCaminho } from './pasta'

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
