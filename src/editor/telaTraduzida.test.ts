// O que está escrito na tela em outro idioma: o que ainda falta, quando o vídeo pronto troca de idioma e a hora de cada palavra. A prévia e a
// exportação guardam as contas pelos objetos: os textos traduzidos precisam ser sempre os mesmos enquanto nada muda.
import { beforeEach, describe, expect, it } from 'vitest'
import { fixaNo } from '../core/palavrasFixas'
import { chaveDito, type Motion } from '../core/motion'
import { PASSA_PADRAO, type Vinheta } from '../core/vinheta'
import type { Fala } from '../core/tipos'
import { trechosDoVideo } from './agora'
import { alvosAgora, falasDubladas, porDublagem, useDublagens, type FalaDub } from './dubEstado'
import { IDIOMAS, useTraducoes } from './legendasIdiomas'
import { situar } from './motionSituado'
import { useEditor, type FonteVideo } from './store'
import { faltaTela, linguaDaTela, porTela, situarNoIdioma, temTela, textosDaTela, tirarTela, useTela, vinhetasNoIdioma } from './telaTraduzida'

/** Uma palavra por meio segundo. */
const linha = (uid: number, s: number, t: string): Fala => {
  const ps = t.split(' ')
  return { type: 'row', uid, cut: false, start: s, end: s + ps.length * 0.5, words: ps.map((p, i) => ({ t: p, s: s + i * 0.5, e: s + i * 0.5 + 0.4, cut: false })) } as Fala
}
const fonte = { id: 7, off: 0, dur: 60, name: 'a.mp4', size: 1, w: 1920, h: 1080, fps: 30, enq: { z: 1, ox: 0, oy: 0 } } as unknown as FonteVideo
const LISTA: Motion = { id: 'm1', tpl: 'ls', campos: { titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente' }, srcT: 1, dur: 6 }
const NUMERO: Motion = { id: 'm2', tpl: 'nb', campos: { numero: '85%', legenda: 'assistem sem som' }, srcT: 9, dur: 3 }
const ES = { 'Antes de gravar': 'Antes de grabar', 'Teste o áudio': 'Prueba el audio', 'Limpe a lente': 'Limpia el lente', 'assistem sem som': 'lo ven sin sonido' }
const abertura = (o: Partial<Vinheta> = {}): Vinheta => ({
  lado: 'abre', dur: 4, passa: PASSA_PADRAO, trilha: { modo: 'cruza', s: 1 }, som: { id: 's', nome: 'Som', vol: 0 }, modelo: { id: 'letras', titulo: 'Canal da Ana', sub: 'Dicas de vídeo', c1: '#111111', c2: '#ffffff' }, ...o,
})
const dita = (o: string, s: number, t: string, cada: number): FalaDub => {
  const ps = t.split(' ')
  return { f: 7, s, e: s + 1, o, t, ws: ps.map((p, i) => ({ t: p, s: i * cada, e: (i + 0.8) * cada })), mp3: new Blob(['x']), de: 0, dur: ps.length * cada }
}
const os = () => textosDaTela().map((t) => t.o)
beforeEach(() => {
  useTela.setState({ on: true, lista: {} })
  useTraducoes.setState({ lista: [], noVideo: null })
  useDublagens.setState({ lista: [], ouvir: null })
  useEditor.setState({
    items: [linha(1, 1, 'Antes de gravar teste o áudio e limpe a lente da câmera'), linha(2, 9, 'Muita gente vai assistir sem som')],
    fontes: [fonte], fps: 30, vinhetas: [], motions: [LISTA, NUMERO],
  })
})

describe('o que está escrito na tela', () => {
  it('a abertura e os motions, um texto de cada; só número não vai', () => {
    useEditor.setState({ vinhetas: [abertura()], motions: [LISTA, NUMERO, { ...LISTA, id: 'm3', srcT: 12 }] })
    expect(os()).toEqual(['Canal da Ana', 'Dicas de vídeo', 'Antes de gravar', 'Teste o áudio', 'Limpe a lente', 'assistem sem som'])
  })
  it('a lista é a mesma enquanto nada muda, e mover um motion não pede outra tradução', () => {
    const ts = textosDaTela()
    expect(textosDaTela()).toBe(ts)
    porTela('es', ES)
    useEditor.setState(({ motions }) => ({ motions: motions.map((m) => ({ ...m, srcT: m.srcT + 1, dur: m.dur + 1 })) }))
    expect(faltaTela('es')).toEqual([])
    // um texto novo: só ele falta
    useEditor.setState(({ motions }) => ({ motions: motions.map((m) => (m === motions[1] ? { ...m, campos: { ...m.campos, legenda: 'veem sem som' } } : m)) }))
    expect(faltaTela('es').map((t) => t.o)).toEqual(['veem sem som'])
  })
  it('cada idioma tem os dele, e tirar um não mexe nos outros', () => {
    porTela('es', { 'Antes de gravar': 'Antes de grabar' })
    porTela('en', { 'Antes de gravar': 'Before you record' })
    porTela('es', { 'Teste o áudio': 'Prueba el audio' })
    expect(faltaTela('es')).toHaveLength(2)
    expect(faltaTela('en')).toHaveLength(3)
    tirarTela('es')
    expect(temTela('es')).toBe(false)
    expect(temTela('en')).toBe(true)
  })
  it('outro vídeo: a tradução vai embora', () => {
    useTela.setState({ on: false, lista: { es: ES } })
    useEditor.getState().limpar()
    expect(useTela.getState()).toEqual({ on: true, lista: {} })
  })
})

describe('o idioma da tela do vídeo pronto', () => {
  it('é o da voz que se ouve ou, com a voz gravada, o da legenda', () => {
    expect(linguaDaTela()).toBeNull()
    expect(linguaDaTela('es')).toBeNull()
    porTela('es', ES)
    expect(linguaDaTela('es')).toBe('es')
    expect(linguaDaTela(null)).toBeNull()
    useTraducoes.setState({ noVideo: 'es' })
    expect(linguaDaTela(null)).toBe('es')
    // (a voz em inglês sem os textos em inglês: eles ficam como a pessoa escreveu, e não em espanhol)
    expect(linguaDaTela('en')).toBeNull()
  })
  it('a pessoa pode não querer trocar', () => {
    porTela('es', ES)
    useTela.setState({ on: false })
    expect(linguaDaTela('es')).toBeNull()
    expect(situarNoIdioma(LISTA, trechosDoVideo(), 'es').campos).toBe(LISTA.campos)
  })
  it('só com números na tela não há o que traduzir, e a pontuação deles muda', () => {
    useEditor.setState({ motions: [{ ...NUMERO, campos: { numero: 'R$ 1.297,90' } }] })
    expect(os()).toEqual([])
    expect(linguaDaTela('en')).toBe('en')
    expect(situarNoIdioma(useEditor.getState().motions[0], trechosDoVideo(), 'en').campos.numero).toBe('R$ 1,297.90')
  })
})

describe('no vídeo pronto', () => {
  it('o motion sai com os textos no idioma, e o do editor não muda', () => {
    porTela('es', ES)
    const s = situarNoIdioma(LISTA, trechosDoVideo(), 'es')
    expect(s.campos).toMatchObject({ titulo: 'Antes de grabar', itens: 'Prueba el audio\nLimpia el lente', '@': 'es', 'titulo@': 'Antes de gravar' })
    expect(LISTA.campos).toEqual({ titulo: 'Antes de gravar', itens: 'Teste o áudio\nLimpe a lente' })
    expect(situarNoIdioma(LISTA, trechosDoVideo()).campos).toBe(LISTA.campos)
  })
  it('os textos e as horas são os mesmos objetos até algo mudar, também indo e voltando de um idioma a outro', () => {
    porTela('es', ES)
    porTela('en', { 'Antes de gravar': 'Before you record' })
    const f = trechosDoVideo()
    const [a, b] = [situarNoIdioma(LISTA, f, 'es'), situarNoIdioma(LISTA, f, 'en')]
    const outra = situarNoIdioma({ ...LISTA }, f, 'es')
    expect(outra.campos).toBe(a.campos)
    expect(outra.dito).toBe(a.dito)
    expect(situarNoIdioma(LISTA, f, 'en')).toEqual(b)
    expect(situarNoIdioma(LISTA, f, 'en').campos).toBe(b.campos)
    expect(situarNoIdioma(LISTA, f, 'en').dito).toBe(b.dito)
    // a pessoa corrigiu um texto: só este idioma muda
    porTela('es', { 'Teste o áudio': 'Revisa el audio' })
    expect(situarNoIdioma(LISTA, f, 'es').campos.itens).toBe('Revisa el audio\nLimpia el lente')
    expect(situarNoIdioma(LISTA, f, 'en').campos).toBe(b.campos)
  })
  it('com a legenda, cada item entra na hora da voz gravada; com a dublagem, na hora da voz dublada', () => {
    porTela('es', ES)
    useTraducoes.setState({ noVideo: 'es' })
    const f = trechosDoVideo()
    const hora = (dito: ReturnType<typeof situarNoIdioma>['dito'], l: string) => dito![chaveDito(l)][0]
    const gravada = situar(LISTA, f).dito
    expect(hora(situarNoIdioma(LISTA, f).dito, 'Prueba el audio')).toBeCloseTo(hora(gravada, 'Teste o áudio'), 1)
    const a = alvosAgora()
    porDublagem({ id: 'es', lufs: -18, falas: [dita(a[0].o, a[0].s, 'Antes de grabar siempre prueba el audio y limpia el lente', 0.6), dita(a[1].o, a[1].s, 'Mucha gente lo ve sin sonido', 0.4)] })
    const { dito } = situarNoIdioma(LISTA, f, 'es')
    // "prueba" é a quinta palavra da voz e "limpia", a nona
    const [voz] = falasDubladas('es')
    expect(voz.ws[4].t).toBe('prueba')
    expect(hora(dito, 'Prueba el audio')).toBeCloseTo(voz.ws[4].a - f.ranges[0].acc, 0)
    expect(hora(dito, 'Limpia el lente')).toBeGreaterThan(hora(dito, 'Prueba el audio') + 1.5)
    expect(situarNoIdioma(LISTA, f, 'es').dito).toBe(dito)
    // ouvir outro idioma e voltar não refaz a conta
    porDublagem({ id: 'en', lufs: -18, falas: [dita(a[0].o, a[0].s, 'Before you record always test the audio', 0.6)] })
    situarNoIdioma(LISTA, f, 'en')
    falasDubladas('en')
    expect(falasDubladas('es')).toEqual([voz, falasDubladas('es')[1]])
    expect(falasDubladas('es')[0]).toBe(voz)
    expect(situarNoIdioma(LISTA, f, 'es').dito).toBe(dito)
  })
  it('a abertura troca só o que está escrito; a que é um vídeo da pessoa sem título fica como está', () => {
    const [a, b] = [abertura(), abertura({ lado: 'fecha', midia: { nome: 'fim.mp4', arquivo: new Blob(['x']), url: '', w: 1920, h: 1080, video: true } })]
    b.modelo = { ...b.modelo, titulo: 'Este título não aparece' }
    useEditor.setState({ vinhetas: [a, b] })
    expect(os()).not.toContain('Este título não aparece')
    expect(vinhetasNoIdioma('es')).toBe(useEditor.getState().vinhetas)
    porTela('es', { 'Canal da Ana': 'El canal de Ana', 'Dicas de vídeo': 'Trucos de video' })
    const [x, y] = vinhetasNoIdioma('es')
    expect(x.modelo).toMatchObject({ titulo: 'El canal de Ana', sub: 'Trucos de video', idioma: 'es', de: { titulo: 'Canal da Ana', sub: 'Dicas de vídeo' } })
    expect({ ...x, modelo: 0 }).toEqual({ ...a, modelo: 0 })
    expect(y).toBe(b)
    expect(vinhetasNoIdioma('es')[0].modelo).toBe(x.modelo)
  })
})

it('todos os idiomas da lista têm as palavras que o próprio desenho escreve', () => {
  for (const { id } of IDIOMAS) if (id !== 'pt-BR') expect(fixaNo('Inscreva-se', id), id).not.toBe('Inscreva-se')
})
