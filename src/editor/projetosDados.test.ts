// Projetos salvos: a edição vira dados que o navegador guarda e volta a ser a mesma edição.
import { describe, expect, it, vi } from 'vitest'
import { campoCamada } from '../core/inserts'
import type { ItemRoteiro } from '../core/tipos'
import type { Vinheta } from '../core/vinheta'
import {
  abrirSom, acharArquivo, arrumarItens, arrumarVinhetas, chavesDe, doBanco, guardarSom, haQuanto, jaEnquadrou, nomeDoArquivo, paraBanco, porPeso, projetoDoVideo, tamanhoDe, tirarPeso,
  type DaPool, type Peso, type ResumoProjeto,
} from './projetosDados'

const arq = (nome: string, n = 10) => new File([new Uint8Array(n)], nome, { type: 'image/png' })

/** Guarda numa memória, como o banco: o que é da pool vai só com o número dela. */
function memoria(pool: Map<object, string> = new Map()) {
  const pesos = new Map<string, object>()
  const de = new Map<object, string>()
  return {
    pesos,
    guardar: (o: object): Peso | DaPool => {
      const m = pool.get(o)
      if (m) return { $m: m }
      let c = de.get(o)
      if (!c) {
        c = 'k' + de.size
        de.set(o, c)
        pesos.set(c, o)
      }
      return { $p: c }
    },
    achar: (r: Peso | DaPool) => ('$m' in r ? [...pool].find(([, id]) => id === r.$m)?.[0] : pesos.get(r.$p)),
  }
}
const endereco = (b: Blob) => 'blob:novo/' + (b as File).name

describe('tirar e pôr o que é pesado', () => {
  it('a edição sai sem arquivos e sem endereços, passa por JSON e volta igual', () => {
    const daPool = arq('praia.png')
    const editada = arq('praia-editada.png')
    const logo = arq('logo.png')
    const m = memoria(new Map([[daPool, 'm1']]))
    const ed = {
      titulo: 'Aula',
      items: [
        { type: 'title', t: 'Parte 1' },
        { type: 'row', t: 'olá', b: { kind: 'up', name: 'praia.png', file: daPool, url: 'blob:x/1', thumb: 'blob:x/1' } },
        { type: 'row', t: 'mundo', b: { kind: 'up', name: 'praia.png', file: editada, url: 'blob:x/2', thumb: 'data:image/jpeg;base64,AA', orig: daPool, origThumb: 'blob:x/1', edicao: { brilho: 1 } } },
      ],
      vinhetas: [{ id: 'v1', modelo: { nome: 'Canal', logo: { nome: 'logo.png', arquivo: logo, url: 'blob:x/3', w: 10, h: 10 } } }],
      f: () => 1,
    }
    const s = tirarPeso(ed, m.guardar) as typeof ed
    const texto = JSON.stringify(s)
    expect(texto).not.toContain('blob:')
    expect(s).not.toHaveProperty('f')
    // o arquivo de Minhas mídias não é copiado
    expect([...m.pesos.values()]).toEqual([editada, logo])
    expect([...chavesDe(JSON.parse(texto))].sort()).toEqual(['k0', 'k1'])

    const v = porPeso(JSON.parse(texto), m.achar, endereco) as typeof ed
    expect(v.titulo).toBe('Aula')
    expect(v.items[0]).toEqual({ type: 'title', t: 'Parte 1' })
    expect(v.items[1].b).toEqual({ kind: 'up', name: 'praia.png', file: daPool, url: 'blob:novo/praia.png', thumb: 'blob:novo/praia.png' })
    expect(v.items[1].b!.file).toBe(daPool)
    expect(v.items[2].b).toMatchObject({ file: editada, url: 'blob:novo/praia-editada.png', thumb: 'data:image/jpeg;base64,AA', orig: daPool, origThumb: 'blob:novo/praia.png', edicao: { brilho: 1 } })
    expect(v.vinhetas[0].modelo.logo).toMatchObject({ nome: 'logo.png', arquivo: logo, url: 'blob:novo/logo.png' })
  })

  it('o que não tem nada pesado continua sendo o mesmo objeto', () => {
    const ed = { items: [{ type: 'row', t: 'a', words: [{ w: 'a', s: 0, e: 1 }] }], audio: { voz: 1 } }
    expect(tirarPeso(ed, () => ({ $p: 'x' }))).toBe(ed)
    const f = arq('a.png')
    const com = { items: ed.items, capa: { arquivo: f } }
    const s = tirarPeso(com, () => ({ $p: 'x' })) as typeof com
    expect(s.items).toBe(ed.items)
    expect(com.capa.arquivo).toBe(f)
  })

  it('o que não existe mais some, com o endereço dele', () => {
    const v = porPeso({ b: { kind: 'up', name: 'x.png', file: { $m: 'sumiu' }, url: { $u: 'file' }, thumb: { $u: 'file' } } }, () => undefined, endereco) as { b: object }
    expect(v.b).toEqual({ kind: 'up', name: 'x.png' })
  })

  it('um endereço que não se sabe de onde veio não é guardado', () => {
    expect(tirarPeso({ url: 'blob:x/1', nome: 'a' }, () => ({ $p: 'x' }))).toEqual({ nome: 'a' })
  })
})

describe('o som guardado', () => {
  it('volta quase igual e ocupa a metade', () => {
    const x = Float32Array.from({ length: 4000 }, (_, i) => Math.sin(i / 9) * 0.03)
    const g = guardarSom(x)
    expect(g.x.byteLength * 2).toBe(x.byteLength)
    const y = abrirSom(g)
    // (o pico baixo não perde precisão)
    expect(Math.max(...x.map((v, i) => Math.abs(v - y[i])))).toBeLessThan(1e-6)
    expect(doBanco(paraBanco(x))).toEqual(y)
    expect(tamanhoDe(x)).toBe(g.x.byteLength)
  })
  it('silêncio e o que passa de 1 também', () => {
    expect([...abrirSom(guardarSom(new Float32Array(3)))]).toEqual([0, 0, 0])
    expect(abrirSom(guardarSom(Float32Array.of(1.5, -0.75)))[0]).toBeCloseTo(1.5, 4)
  })
  it('as outras coisas passam como são', () => {
    const f = arq('a.png', 77)
    expect(paraBanco(f)).toBe(f)
    expect(doBanco(f)).toBe(f)
    expect(doBanco(undefined)).toBeUndefined()
    expect(tamanhoDe(f)).toBe(77)
  })
})

describe('ao reabrir', () => {
  it('as mídias que não estão no computador saem', () => {
    let n = 100
    const ok = arq('ok.png')
    const [c0, c1] = [campoCamada(0), campoCamada(1)]
    const items = [
      { type: 'title', t: 'x' },
      { type: 'row', [c0]: { kind: 'ap' } },
      { type: 'row', [c0]: { kind: 'up', name: 'sumiu.png' }, [c1]: { kind: 'up', name: 'sumiu2.png' } },
      { type: 'row', [c0]: { kind: 'up', name: 'ok.png', file: ok, bid: 3 }, [c1]: { kind: 'yt', bid: 4, q: 'mar' } },
      { type: 'row', [c0]: { kind: 'up', name: 'ed.png', file: ok, edicao: { z: 1 }, origThumb: 'x', origNome: 'y' } },
    ] as unknown as ItemRoteiro[]
    const { items: s, perdidas } = arrumarItens(items, () => ++n)
    // (a última é de um banco de vídeos, de um projeto antigo)
    expect(perdidas).toEqual(['sumiu.png', 'sumiu2.png', 'mídia'])
    expect(s[0]).toBe(items[0])
    expect(s[1]).toBe(items[1])
    expect(s[2]).toEqual({ type: 'row', [c0]: { kind: 'ap' } })
    expect(s[3]).toEqual({ type: 'row', [c0]: { kind: 'up', name: 'ok.png', bid: 101, file: ok } })
    // a mídia editada fica; sem o original, não dá para voltar a ele
    expect((s[4] as unknown as Record<string, object>)[c0]).toEqual({ kind: 'up', name: 'ed.png', file: ok, bid: 102 })
  })
  it('a abertura sem o vídeo dela sai; sem a logo, fica', () => {
    const f = arq('a.mp4')
    const vs = [
      { id: '1', midia: { nome: 'sumiu.mp4' }, modelo: {} },
      { id: '2', midia: { nome: 'a.mp4', arquivo: f }, modelo: { logo: { nome: 'logo.png' }, nome: 'Canal' } },
    ] as unknown as Vinheta[]
    const { vinhetas, perdidas } = arrumarVinhetas(vs)
    expect(perdidas).toEqual(['sumiu.mp4', 'logo.png'])
    expect(vinhetas).toEqual([{ id: '2', midia: { nome: 'a.mp4', arquivo: f }, modelo: { nome: 'Canal' } }])
  })
  it('sabe se o enquadramento já foi ajustado, também nos projetos de antes', () => {
    const solto = [{ enq: { z: 1, ox: 0, oy: 0 } }]
    const mexido = [{ enq: { z: 1.4, ox: 0, oy: 0 } }]
    expect(jaEnquadrou({ enqOk: true, cortesOk: false }, solto)).toBe(true)
    expect(jaEnquadrou({ enqOk: false, cortesOk: true }, mexido)).toBe(false)
    // os de antes não guardavam isso: quem passou da decupagem ou mexeu no quadro já ajustou
    expect(jaEnquadrou({ cortesOk: false }, solto)).toBe(false)
    expect(jaEnquadrou({ cortesOk: true }, solto)).toBe(true)
    expect(jaEnquadrou({ cortesOk: false }, mexido)).toBe(true)
  })
  it('acha o vídeo pelo nome e tamanho ou, renomeado, pelo conteúdo', async () => {
    const a = arq('video.mp4', 50)
    const b = arq('copia.mp4', 50)
    const assinar = vi.fn(async (f: File) => 'as-' + f.name)
    const p = { name: 'video.mp4', size: 50, assin: 'as-copia.mp4' }
    expect(await acharArquivo(p, [b, a], assinar)).toBe(a)
    expect(assinar).not.toHaveBeenCalled()
    expect(await acharArquivo(p, [b], assinar)).toBe(b)
    expect(await acharArquivo({ ...p, assin: undefined }, [b], assinar)).toBeNull()
    expect(await acharArquivo({ ...p, size: 51 }, [a, b], assinar)).toBeNull()
    expect(await acharArquivo({ ...p, assin: 'outra' }, [b], () => Promise.reject(new Error('sem leitura')))).toBeNull()
  })
})

describe('a lista', () => {
  it('o nome do arquivo vira nome de gente', () => {
    expect(nomeDoArquivo('aula_01  final.MP4')).toBe('aula 01 final')
    expect(nomeDoArquivo('.mov')).toBe('.mov')
    expect(nomeDoArquivo('v2.5 corte.mov')).toBe('v2.5 corte')
  })
  it('há quanto tempo', () => {
    const agora = new Date(2027, 0, 10, 15, 0).getTime()
    const h = (x: number) => haQuanto(agora - x * 36e5, agora)
    expect(h(0.01)).toBe('agora mesmo')
    expect(h(0.5)).toBe('há 30 min')
    expect(h(3.2)).toBe('há 3 h')
    expect(h(14)).toBe('há 14 h')
    // ontem à noite é "ontem"; de madrugada, há poucas horas, ainda não
    expect(h(17)).toBe('ontem')
    expect(haQuanto(new Date(2027, 0, 9, 23).getTime(), new Date(2027, 0, 10, 1).getTime())).toBe('há 2 h')
    expect(h(72)).toBe('há 3 dias')
    expect(h(24 * 9)).toMatch(/^1 de jan/)
    expect(h(24 * 30)).toMatch(/^11 de dez.*2026$/)
  })
  it('acha o projeto do vídeo que a pessoa acabou de escolher', () => {
    const r = (id: string, ...partes: [string, number][]) => ({ id, partes: partes.map(([name, size]) => ({ name, size })) }) as ResumoProjeto
    const lista = [r('novo', ['a.mp4', 1]), r('velho', ['a.mp4', 1]), r('dois', ['a.mp4', 1], ['b.mp4', 2])]
    expect(projetoDoVideo([{ name: 'a.mp4', size: 1 }], lista)?.id).toBe('novo')
    expect(projetoDoVideo([{ name: 'b.mp4', size: 2 }, { name: 'a.mp4', size: 1 }], lista)?.id).toBe('dois')
    expect(projetoDoVideo([{ name: 'a.mp4', size: 9 }], lista)).toBeUndefined()
    expect(projetoDoVideo([], lista)).toBeUndefined()
  })
})
