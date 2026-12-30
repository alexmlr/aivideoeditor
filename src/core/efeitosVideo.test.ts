// A conta dos efeitos do vídeo base: em que ponto do bloco está um instante, onde a câmera fica, e como as poses se juntam.
import { describe, expect, it } from 'vitest'
import { CENTRO_FX, doCanto, EFEITOS_VIDEO, FAMILIAS_FX, forcaFx, juntarPoses, momentoFx, nomeDosEfeitos, pecaDoTrecho, poseDosEfeitos, temCamera, temPintura, usaPonto, type PecaFx } from './efeitosVideo'
import type { EfeitoFala, Intervalo } from './tipos'

const DA_CAMERA = EFEITOS_VIDEO.filter((e) => e.familia === 'camera').map((e) => e.id)

describe('a lista', () => {
  it('três famílias com o mesmo tanto de efeitos, cada um com nome, dica e força', () => {
    expect(new Set(EFEITOS_VIDEO.map((e) => e.id)).size).toBe(EFEITOS_VIDEO.length)
    expect(FAMILIAS_FX.map((f) => EFEITOS_VIDEO.filter((e) => e.familia === f.id).length)).toEqual([8, 8, 8])
    for (const e of EFEITOS_VIDEO) expect(e.nome && e.dica && e.f > 0 && e.f <= 1, e.id).toBeTruthy()
  })
  it('o nome, a força e o que cada um muda; um efeito que não existe mais não atrapalha', () => {
    expect(nomeDosEfeitos()).toBe('')
    expect(nomeDosEfeitos([{ id: 'vhs' }])).toBe('Fita VHS')
    expect(nomeDosEfeitos([{ id: 'vhs' }, { id: 'flash' }, { id: 'sumiu' }])).toBe('2 efeitos')
    expect([forcaFx({ id: 'pb' }), forcaFx({ id: 'pb', f: 0.3 }), forcaFx({ id: 'pb', f: 9 }), forcaFx({ id: 'sumiu' })]).toEqual([1, 0.3, 1, 0.5])
    expect([temCamera([{ id: 'vhs' }]), temPintura([{ id: 'vhs' }]), temCamera([{ id: 'mao' }]), temPintura([{ id: 'mao' }])]).toEqual([false, true, true, false])
    expect([temCamera([{ id: 'sumiu' }]), temPintura([{ id: 'sumiu' }]), temPintura()]).toEqual([false, false, false])
  })
})

describe('a câmera', () => {
  const pose = (fx: EfeitoFala[], t: number, dur = 6) => poseDosEfeitos(fx, t, dur)!
  it('nunca mostra a beirada do quadro, sozinha ou com os efeitos juntos, de qualquer ponto e com qualquer força', () => {
    const juntos = [...DA_CAMERA.map((id) => [id]), ['zoomin', 'mao'], ['impacto', 'tremor', 'panoramica'], ['zoomout', 'chegada', 'pulso'], DA_CAMERA]
    for (const ids of juntos)
      for (const f of [0, 0.5, 1])
        for (const c of [[0.5, 0.42], [0.12, 0.88], [0.88, 0.12]] as [number, number][])
          for (const dur of [0.3, 2, 9])
            for (let t = 0; t <= dur; t += dur / 37) {
              const p = pose(ids.map((id) => ({ id, f, c })), t, dur)
              const folga = (p.s - 1) / 2 + 1e-9
              expect(p.s >= 1 - 1e-9 && Math.abs(p.x) <= folga && Math.abs(p.y) <= folga, ids + ' em ' + t).toBe(true)
            }
  })
  it('o zoom lento começa no quadro inteiro, e o que se afasta acaba nele', () => {
    expect(pose([{ id: 'zoomin' }], 0).s).toBe(1)
    expect(pose([{ id: 'zoomin' }], 6).s).toBeGreaterThan(1.1)
    expect(pose([{ id: 'zoomout' }], 0).s).toBeGreaterThan(1.1)
    expect(pose([{ id: 'zoomout' }], 6).s).toBe(1)
  })
  it('o de impacto chega rápido e fica; a chegada rápida abre e para no quadro inteiro', () => {
    expect(pose([{ id: 'impacto' }], 0.25)).toEqual(pose([{ id: 'impacto' }], 5))
    expect(pose([{ id: 'impacto' }], 5).s).toBeGreaterThan(1.2)
    expect(pose([{ id: 'chegada' }], 0).s).toBeGreaterThan(1.4)
    expect(pose([{ id: 'chegada' }], 0.6).s).toBe(1)
  })
  it('o ponto de que ela se aproxima não sai do lugar', () => {
    for (const c of [CENTRO_FX, [0.3, 0.36], [0.62, 0.55]] as [number, number][])
      for (const id of DA_CAMERA.filter(usaPonto)) {
        const p = pose([{ id, c }], 1.03)
        expect(0.5 + (c[0] - 0.5) * p.s + p.x).toBeCloseTo(c[0], 9)
        expect(0.5 + (c[1] - 0.5) * p.s + p.y).toBeCloseTo(c[1], 9)
      }
  })
  it('sem efeito de câmera, ela fica parada', () => {
    expect(poseDosEfeitos([{ id: 'vhs' }], 1, 4)).toBeNull()
    expect(poseDosEfeitos(undefined, 1, 4)).toBeNull()
  })
})

describe('as poses', () => {
  it('juntar é aplicar uma e depois a outra', () => {
    const [fora, dentro] = [{ s: 0.4, x: 700, y: 120 }, doCanto({ s: 1.3, x: 0.04, y: -0.02 }, 1920, 1080)]
    const junto = juntarPoses(fora, dentro)
    for (const [px, py] of [[0, 0], [960, 540], [1920, 1080]]) {
      const [a, b] = [dentro.x + dentro.s * px, dentro.y + dentro.s * py]
      expect(junto.x + junto.s * px).toBeCloseTo(fora.x + fora.s * a, 9)
      expect(junto.y + junto.s * py).toBeCloseTo(fora.y + fora.s * b, 9)
    }
  })
  it('contada do canto, o centro continua no centro quando ela só cresce', () => {
    const p = doCanto({ s: 1.5, x: 0, y: 0 }, 1920, 1080)
    expect([p.x + p.s * 960, p.y + p.s * 540]).toEqual([960, 540])
  })
})

describe('momentoFx', () => {
  const de = (p: PecaFx) => p
  const vhs: EfeitoFala[] = [{ id: 'vhs' }]
  const flash: EfeitoFala[] = [{ id: 'flash' }]
  it('sem efeito no pedaço, nada', () => {
    expect(momentoFx([{ ini: 0, fim: 4 }], 0, 1, de)).toBeNull()
    expect(momentoFx([{ ini: 0, fim: 4, fx: [] }], 0, 1, de)).toBeNull()
    expect(momentoFx([], 0, 1, de)).toBeNull()
  })
  it('os pedaços de uma fala com um corte no meio são um bloco só', () => {
    const l: PecaFx[] = [{ ini: 2, fim: 5, fx: vhs, em: [0, 0.6] }, { ini: 5, fim: 7, fx: vhs, em: [0.6, 1] }]
    expect(momentoFx(l, 0, 2, de)).toMatchObject({ t: 0, dur: 5 })
    expect(momentoFx(l, 1, 6, de)).toMatchObject({ t: 4, dur: 5, x: 6 })
    // (o vizinho é o bloco de fora, e não o outro pedaço)
    expect(momentoFx(l, 0, 3, de)).toMatchObject({ antes: undefined, depois: undefined })
  })
  it('sabe os efeitos do bloco colado de cada lado; depois de um espaço em branco, não há vizinho', () => {
    const l: PecaFx[] = [{ ini: 0, fim: 2, fx: vhs }, { ini: 2, fim: 5, fx: vhs, em: [0, 0.5] }, { ini: 5, fim: 8, fx: vhs, em: [0.5, 1] }, { ini: 8, fim: 9, fx: flash }, { ini: 11, fim: 12, fx: vhs }]
    expect(momentoFx(l, 1, 3, de)).toMatchObject({ antes: vhs, depois: flash })
    expect(momentoFx(l, 2, 6, de)).toMatchObject({ antes: vhs, depois: flash })
    expect(momentoFx(l, 4, 11.5, de)!.antes).toBeUndefined()
  })
  it('o instante não passa do bloco', () => {
    expect(momentoFx([{ ini: 2, fim: 5, fx: vhs }], 0, 1.9, de)!.t).toBe(0)
    expect(momentoFx([{ ini: 2, fim: 5, fx: vhs }], 0, 5.2, de)!.t).toBe(3)
  })
  it('o trecho em outra velocidade dura o que dura no vídeo; o espaço em branco não tem efeito', () => {
    const r = { s: 10, e: 14, acc: 3, vel: 2, fx: vhs } as Intervalo
    expect(pecaDoTrecho(r)).toMatchObject({ ini: 3, fim: 5, fx: vhs })
    expect(pecaDoTrecho({ s: 10, e: 14, acc: 3, vazio: 'vao', fx: vhs } as Intervalo).fx).toBeUndefined()
  })
})
