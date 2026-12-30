import { describe, expect, it } from 'vitest'
import { MO_SAI, chaveDito, type Campos, type Motion, type TplId } from './motion'
import { ditoDoMotion, ditoTraduzido, type FalaDublada } from './motionFala'
import { camposNo } from './telaIdiomas'
import type { Fala, Intervalo } from './tipos'

/** Uma palavra por meio segundo, a partir de 10 s; entre as falas, 1 s de pausa cortada. */
function falado(...falas: string[]) {
  let t = 10
  let acc = 0
  const ranges: Intervalo[] = []
  const items: Fala[] = falas.map((txt, uid) => {
    const words = txt.split(' ').map((p) => ({ t: p, s: t, e: (t += 0.5) - 0.1, cut: false }))
    ranges.push({ s: words[0].s, e: t, he: false, acc })
    acc += t - words[0].s
    t += 1
    return { type: 'row', uid, cut: false, words, start: words[0].s, end: t - 1.1, t: txt }
  })
  return { items, ranges, edDur: acc }
}
type Falado = ReturnType<typeof falado>
/** A fala k dublada: começa junto com a gravada, com as palavras por igual em `dura` segundos. */
function dublada(f: Falado, k: number, txt: string, dura: number, partes = txt.split(' ')): FalaDublada {
  const r = f.ranges[k]
  return { ini: r.acc, fim: r.acc + r.e - r.s, t: r.acc, ate: r.acc + dura, ws: partes.map((t, i) => ({ t, a: r.acc + (i * dura) / partes.length })) }
}
const mo = (tpl: TplId, campos: Campos, srcT = 10, dur = 12, mais: Partial<Motion> = {}): Motion => ({ id: 'm', tpl, campos, srcT, dur, ...mais })
const horas = (m: Motion, mapa: Record<string, string>, f: Falado, id = 'en', dub?: FalaDublada[]) => {
  const d = ditoTraduzido(m, camposNo(m.tpl, m.campos, mapa, id), f, id, dub)
  return (linha: string) => d?.[chaveDito(linha)]
}

const LISTA = mo('ls', { titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente\nEscreva o roteiro' })
const EN = { 'Antes de gravar': 'Before you record', 'Teste o áudio': 'Test the audio', 'Limpe a lente': 'Clean the lens', 'Escreva o roteiro': 'Write the script' }
const FALA = 'Antes de gravar você precisa testar o áudio, depois limpar a lente e por fim escrever o roteiro inteiro'

describe('só com a legenda traduzida, a voz é a mesma', () => {
  const f = falado(FALA)
  it('cada item entra na hora em que o original é dito', () => {
    const h = horas(LISTA, EN, f)
    expect(h('Before you record')?.[0]).toBe(0)
    expect(h('Test the audio')?.[0]).toBeCloseTo(2.42, 2)
    expect(h('Clean the lens')?.[0]).toBeCloseTo(4.42, 2)
    expect(h('Write the script')?.[0]).toBeCloseTo(7.42, 2)
  })
  it('nenhuma palavra entra antes da vez dela na original', () => {
    const m = mo('hl', { texto: 'Você precisa *testar* o áudio' }, 11.5)
    const [a, b] = [ditoDoMotion(m, f)!['Você precisa testar o áudio'], horas(m, { 'Você precisa *testar* o áudio': 'You need to *test* the audio first' }, f)('You need to test the audio first')!]
    expect(b).toHaveLength(7)
    expect(b[0]).toBe(a[0])
    expect(b[6]).toBe(a[4])
    b.forEach((t, i) => {
      expect(t).toBeGreaterThanOrEqual(a[Math.floor((i * 4) / 6)])
      if (i) expect(t).toBeGreaterThanOrEqual(b[i - 1])
    })
  })
  it('o número e o nome entram na hora em que são ditos, onde quer que estejam na frase', () => {
    const g = falado('Hoje no Instagram mais de 85% das pessoas assistem sem som')
    const m = mo('hl', { texto: 'No Instagram 85% assistem sem som' })
    const h = horas(m, { 'No Instagram 85% assistem sem som': 'Around 85% on Instagram watch without any sound' }, g)('Around 85% on Instagram watch without any sound')!
    // (85% é dito em 2,5 s; o Instagram, dito antes, não puxa a frase para trás)
    expect(h[1]).toBeCloseTo(2.42, 2)
    expect(h.at(-1)).toBeCloseTo(4.92, 2)
  })
  it('uma linha com uma palavra só entra com a primeira da original', () => {
    // (limpar é dito em 14,5 s da gravação)
    expect(horas(mo('tt', { rotulo: '', titulo: 'limpar a lente' }, 14), { 'limpar a lente': 'Clean' }, f)('Clean')).toEqual([0.42])
  })
  it('o que não acompanha a fala continua entrando de uma vez', () => {
    expect(ditoTraduzido({ ...LISTA, naFala: false }, camposNo('ls', LISTA.campos, EN, 'en'), f, 'en')).toBeNull()
    expect(ditoTraduzido(mo('bt', { texto: 'Inscreva-se', legenda: '' }), { texto: 'Subscribe', legenda: '' }, f, 'en')).toBeNull()
    expect(ditoTraduzido(mo('hl', { texto: 'Nada disso é dito' }), { texto: 'None of this is said' }, f, 'en')).toBeNull()
  })
  it('sem a tradução, vale a hora do original', () => {
    expect(ditoTraduzido(LISTA, camposNo('ls', LISTA.campos, {}, 'en'), f, 'en')!['Limpe a lente']).toEqual(ditoDoMotion(LISTA, f)!['Limpe a lente'])
  })
})

describe('com a voz dublada', () => {
  const f = falado(FALA)
  it('cada item espera a voz dizer', () => {
    // a dublada fala mais depressa: acaba em 7 s o que a gravada leva 9
    const dub = [dublada(f, 0, 'Before you hit record you need to test the audio, then clean the lens and finally write the whole script', 7)]
    const passo = 7 / dub[0].ws.length
    const h = horas(LISTA, EN, f, 'en', dub)
    expect(h('Test the audio')?.[0]).toBeCloseTo(7 * passo - 0.08, 1)
    expect(h('Clean the lens')?.[0]).toBeCloseTo(11 * passo - 0.08, 1)
    expect(h('Write the script')?.[0]).toBeCloseTo(16 * passo - 0.08, 1)
  })
  it('dito com outras palavras, vai para o ponto da voz que corresponde ao da gravada', () => {
    const dub = [dublada(f, 0, 'Prior to rolling please check sound levels and wipe your glass before scripting everything', 6)]
    const h = horas(LISTA, EN, f, 'en', dub)
    // limpar é dito em 4,5 dos 9,5 s da fala; a dublada tem 6 s
    expect(h('Clean the lens')?.[0]).toBeCloseTo((4.5 / 9.5) * 6 - 0.08, 1)
    expect(h('Test the audio')![0]).toBeLessThan(h('Clean the lens')![0])
    expect(h('Clean the lens')![0]).toBeLessThan(h('Write the script')![0])
  })
  it('numa fala que não foi dublada, vale a hora da gravada', () => {
    const g = falado(FALA, 'e no fim olhe de novo os ajustes')
    const m = mo('tt', { rotulo: '', titulo: 'olhe os ajustes' }, 20)
    expect(horas(m, { 'olhe os ajustes': 'check the settings' }, g, 'en', [dublada(g, 0, 'Before you record test the audio', 6)])('check the settings')).toEqual(horas(m, { 'olhe os ajustes': 'check the settings' }, g)('check the settings'))
  })
  it('nada passa da saída do motion', () => {
    const m = { ...LISTA, dur: 5 }
    const d = ditoTraduzido(m, camposNo('ls', m.campos, EN, 'en'), f, 'en', [dublada(f, 0, 'test the audio clean the lens write the script', 12)])!
    for (const ts of Object.values(d)) for (const t of ts) expect(t).toBeLessThanOrEqual(5 - MO_SAI - 0.5)
  })
  it('em japonês, com as palavras coladas', () => {
    const JA = { 'Antes de gravar': '撮影の前に', 'Teste o áudio': '音声をテスト', 'Limpe a lente': 'レンズを拭く', 'Escreva o roteiro': '台本を書く' }
    // (o motor da voz devolve as palavras picadas)
    const partes = ['撮影', 'の', '前', 'に', '音声', 'を', 'テスト', 'し', 'て', 'レンズ', 'を', '拭い', 'て', '最後', 'に', '台本', 'を', '書き', 'ます']
    const dub = [dublada(f, 0, partes.join(''), 9.5, partes)]
    const c = camposNo('ls', LISTA.campos, JA, 'ja')
    const d = ditoTraduzido(LISTA, c, f, 'ja', dub)!
    const [a, b, e] = c.itens.split('\n').map((l) => d[chaveDito(l)][0])
    expect(a).toBeCloseTo(2 - 0.08, 1)
    expect(b).toBeCloseTo(4.5 - 0.08, 1)
    expect(e).toBeCloseTo(7.5 - 0.08, 1)
  })
  it('em árabe, cada palavra na hora dela', () => {
    const m = mo('hl', { texto: 'testar o áudio' }, 12)
    const h = horas(m, { 'testar o áudio': 'اختبر الصوت أولاً' }, f, 'ar', [dublada(f, 0, 'قبل التسجيل اختبر الصوت أولاً ثم نظف العدسة واكتب النص', 5)])('اختبر الصوت أولاً')!
    expect(h).toHaveLength(3)
    expect(h[2]).toBeGreaterThanOrEqual(h[0])
  })
})
