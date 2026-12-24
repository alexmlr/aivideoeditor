import { describe, expect, it } from 'vitest'
import { andamentoCopia, resumoProcesso } from './processar'
import type { FonteVideo } from './store'
import type { EstadoEtapa } from './store'

const p = (estados: EstadoEtapa[], pct: number[]) => ({ estados, pct, msgs: [] })

describe('resumoProcesso', () => {
  it('a leitura do vídeo vai até 100%', () => {
    expect(resumoProcesso(p(['run', '', '', ''], [50, 0, 0, 0]), 2, false)).toMatchObject({ pct: 50, fase: 'ler', fazendo: 'Lendo os vídeos…' })
    expect(resumoProcesso(p(['ok', '', '', ''], [100, 0, 0, 0]), 1, false)).toMatchObject({ pct: 100, fase: 'ler', cls: 'ok', fazendo: null })
  })
  it('a decupagem recomeça do zero e vai até 100%', () => {
    expect(resumoProcesso(p(['ok', 'run', '', ''], [100, 0, 0, 0]), 1, false)).toMatchObject({ pct: 0, fase: 'decupar', fazendo: 'Extraindo o áudio…' })
    expect(resumoProcesso(p(['ok', 'ok', 'run', ''], [100, 100, 50, 0]), 1, false)).toMatchObject({ pct: 50, fazendo: 'Transcrevendo…' })
    expect(resumoProcesso(p(['ok', 'ok', 'ok', 'ok'], [100, 100, 100, 100]), 1, false)).toMatchObject({ pct: 100, cls: 'ok', fazendo: null })
  })
  it('ler o vídeo é local; a decupagem é API do começo ao fim', () => {
    const tipo = (e: EstadoEtapa[]) => resumoProcesso(p(e, [100, 50, 50, 50]), 1, false).tipo
    expect([tipo(['run', '', '', '']), tipo(['ok', '', '', ''])]).toEqual(['local', 'local'])
    expect([tipo(['ok', 'run', '', '']), tipo(['ok', 'ok', 'run', '']), tipo(['ok', 'ok', 'ok', 'run']), tipo(['ok', 'ok', 'ok', 'ok'])]).toEqual(['api', 'api', 'api', 'api'])
  })
  it('com erro, para a animação', () => {
    expect(resumoProcesso(p(['ok', 'ok', 'err', ''], [100, 100, 30, 0]), 1, false)).toMatchObject({ cls: 'erro', fazendo: null })
  })
  it('a cópia leve só conta depois da decupagem', () => {
    expect(resumoProcesso(p(['ok', '', '', ''], [100, 0, 0, 0]), 1, true).fazendo).toBe(null)
    expect(resumoProcesso(p(['ok', 'ok', 'ok', 'ok'], [100, 100, 100, 100]), 1, true).fazendo).toBe('Preparando a prévia…')
  })
  it('a cópia leve mostra o próprio andamento, em verde', () => {
    const r = resumoProcesso(p(['ok', 'ok', 'ok', 'ok'], [100, 100, 100, 100]), 1, 42)
    expect(r).toMatchObject({ pct: 42, tipo: 'local', fazendo: 'Preparando a prévia…' })
    expect(resumoProcesso(p(['ok', 'ok', 'ok', 'ok'], [100, 100, 100, 100]), 1, 0).fazendo).toBe('Preparando a prévia…')
    expect(resumoProcesso(p(['ok', 'ok', 'ok', 'ok'], [100, 100, 100, 100]), 1, false).fazendo).toBe(null)
  })
  it('andamentoCopia faz a média das cópias em curso', () => {
    const f = (x: Partial<FonteVideo>) => x as FonteVideo
    expect(andamentoCopia([f({ proxying: true, pxpct: 0.2 }), f({ proxying: true, pxpct: 0.6 }), f({ pxpct: 1 })])).toBeCloseTo(40)
    expect(andamentoCopia([f({})])).toBe(false)
  })
})
