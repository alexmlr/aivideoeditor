// A velocidade da prévia: 1.0x, de 0.25 em 0.25.
import { beforeEach, describe, expect, it } from 'vitest'
import { mudarVeloc, nomeVeloc, porVeloc, useVeloc, VELOCIDADES, velocAgora } from './velocidade'

describe('a velocidade de reprodução', () => {
  beforeEach(() => mudarVeloc(0))
  it('é lida em vezes, e não em porcentagem', () => {
    expect(VELOCIDADES.map(nomeVeloc)).toEqual(['0.5x', '0.75x', '1.0x', '1.25x', '1.5x', '1.75x', '2.0x', '2.25x', '2.5x', '2.75x', '3.0x'])
  })
  it('anda um degrau por vez, para nas pontas e volta a 1.0x', () => {
    const v = () => useVeloc.getState().v
    mudarVeloc(1)
    expect([v(), velocAgora()]).toEqual([125, 1.25])
    mudarVeloc(1)
    expect(v()).toBe(150)
    mudarVeloc(-1)
    expect(v()).toBe(125)
    for (let i = 0; i < 30; i++) mudarVeloc(1)
    expect(v()).toBe(300)
    for (let i = 0; i < 30; i++) mudarVeloc(-1)
    expect(v()).toBe(50)
    mudarVeloc(0)
    expect(v()).toBe(100)
  })
  it('vale para o vídeo que está tocando e para o próximo que ele abrir', () => {
    const el = { playbackRate: 1, defaultPlaybackRate: 1 } as HTMLMediaElement
    mudarVeloc(1)
    porVeloc(el)
    expect(el).toMatchObject({ playbackRate: 1.25, defaultPlaybackRate: 1.25 })
  })
})
