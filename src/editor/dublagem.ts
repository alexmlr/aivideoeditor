// "Legenda e voz dublada" (Finalização → Outros idiomas): a Zivo IA reescreve cada fala no outro idioma, do tamanho do tempo que ela tem, e
// uma cópia temporária da voz da própria pessoa diz o texto. Sobem o texto das falas e até um minuto da voz; o vídeo não sobe. Para a
// ElevenLabs a voz é copiada uma vez por pedido (de graça) e apagada no fim. O que volta fica guardado em dubEstado.ts, preso às falas:
// depois de um corte, só o que mudou é dublado de novo.
import { create } from 'zustand'
import { energiaK, lufs } from '../core/audio/medir'
import type { Letras } from '../core/audio/palavra'
import { cabemLetras, letrasIguais, palavrasDub, type AlvoDub } from '../core/dublagem'
import { emLotes } from '../core/legendasIA'
import type { FalaComTempo } from '../core/publicar'
import type { Fala } from '../core/tipos'
import { somarCustoIA } from './consumo'
import { alvosAgora, aparar, dublagem, faltaDublar, lerMp3, porDublagem, type FalaDub } from './dubEstado'
import { LOTE_TEXTO } from './estimativaIA'
import { falasDoVideo } from './falasVideo'
import { chamarIA } from './funcaoIA'
import { idiomaDe } from './legendasIdiomas'
import { lerAmostra, useAutorizo } from './palavraIA'
import { useEditor } from './store'
import { emFila, juntar, letras, pedirTexto, plural, sobreVideo } from './textosIA'
import { useVoz } from './vozEstado'
import { wav } from './vozIA'

/** O que cabe num pedido de voz (a função aceita 8 falas e 4.000 letras). */
const FALAS_VOZ = 8
const LETRAS_VOZ = 3600
/** Quantas pessoas do vídeo têm a voz copiada; as outras falam com a voz de quem mais fala. */
const MAX_VOZES = 4
/** Quanto do andamento de um idioma é a voz copiada e o texto; o resto é a fala. */
const ATE_VOZ = 0.06
const ATE_TEXTO = 0.28

interface Estado {
  /** O que está sendo feito agora (null = nada). */
  indo: { pct: number; txt: string } | null
  /** O andamento de cada idioma pedido, e o que deu errado nele. */
  idiomas: Record<string, { pct: number; erro?: string }>
  erro: string
}
const VAZIO: Estado = { indo: null, idiomas: {}, erro: '' }
export const useDublar = create<Estado>(() => VAZIO)
const EST = useDublar.getState
let parada = false
const semEd = useEditor.subscribe((s, a) => {
  if (s.token !== a.token) useDublar.setState(VAZIO)
})
import.meta.hot?.dispose(semEd)
/** A última foi parada pela pessoa. */
export const parouDublagem = () => parada
/** Para depois do que já foi pedido: o que ficou pronto fica guardado. */
export function pararDublagem() {
  parada = true
  useDublar.setState((s) => (s.indo ? { indo: { ...s.indo, txt: 'Parando…' } } : s))
}

/** De quem é a voz: num vídeo com várias pessoas, cada uma; o "falante 1" de outro arquivo pode ser outra. */
const chaveVoz = (a: { spk: string | null; f: number }) => (a.spk == null ? '' : a.f + '|' + a.spk)
interface Voz {
  chave: string
  /** A fala mais longa dela, de onde sai a amostra. */
  fala: FalaComTempo
  letras: number
}
function quemFala(falas: FalaComTempo[], alvos: AlvoDub[]): Voz[] {
  const vs = new Map<string, Voz>()
  falas.forEach((fala, i) => {
    const chave = chaveVoz(alvos[i])
    const v = vs.get(chave)
    if (!v) vs.set(chave, { chave, fala, letras: fala.t.length })
    else {
      v.letras += fala.t.length
      if (fala.t.length > v.fala.t.length) v.fala = fala
    }
  })
  return [...vs.values()].sort((a, b) => b.letras - a.letras)
}
/** Copia a voz de quem fala nas falas pedidas. Devolve a ficha da voz de cada pessoa. */
async function copiarVozes(quem: Voz[], fichas: string[], vale: () => boolean): Promise<(chave: string) => string> {
  const s = useEditor.getState()
  const limpar = (useVoz.getState().analise?.limpeza ?? 99) < 28
  const vozes = new Map<string, string>()
  let falha: Error | null = null
  for (const { chave, fala } of quem.slice(0, MAX_VOZES)) {
    if (!vale()) break
    let amostra: Float32Array
    try {
      const fonte = s.fontes.findLast((f) => f.off <= fala.T[0] + 1e-6) ?? s.fontes[0]
      amostra = await lerAmostra({ type: 'row', cut: false, start: fala.T[0], end: fala.T[1], spk: fala.spk ?? undefined } as Fala, fonte, s)
    } catch (e) {
      // (fala pouco demais para copiar: fica com a voz de quem mais fala)
      falha ??= e as Error
      continue
    }
    const j: { voz?: string } = await (await chamarIA('dublar', { acao: 'voz', autorizo: true, limpar }, { amostra: wav(amostra) })).json()
    if (!j.voz) throw new Error('A Zivo IA respondeu num formato inesperado.')
    vozes.set(chave, j.voz)
    fichas.push(j.voz)
  }
  const [principal] = vozes.values()
  if (!principal) throw falha ?? new Error('Não deu para copiar a voz.')
  return (chave) => vozes.get(chave) ?? principal
}

interface Falada {
  n: number
  audio: string
  letras: Letras | null
}
/** O que a IA falou → a fala dublada, sem o silêncio das pontas. */
async function guardar(a: AlvoDub, t: string, x: Falada, id: string): Promise<{ fala: FalaDub; en: Float32Array }> {
  const mp3 = new Blob([Uint8Array.from(atob(x.audio), (c) => c.charCodeAt(0))], { type: 'audio/mpeg' })
  const som = await lerMp3(mp3)
  const dur = som.length / 48000
  const semEspaco = idiomaDe(id).tipo === 'letras'
  let ws = x.letras ? palavrasDub(x.letras, id, semEspaco) : []
  if (!ws.length) ws = palavrasDub(letrasIguais(t, 0.05, Math.max(0.2, dur - 0.1)), id, semEspaco)
  const de = Math.max(0, (ws[0]?.s ?? 0) - 0.04)
  const ate = Math.min(dur, (ws.at(-1)?.e ?? dur) + 0.12)
  const fala: FalaDub = { f: a.f, s: a.s, e: a.e, o: a.o, t, ws: ws.map((w) => ({ t: w.t, s: w.s - de, e: w.e - de })), mp3, de, dur: Math.max(0.1, ate - de) }
  return { fala, en: energiaK(aparar(som, fala.de, fala.dur), 48000) }
}
/** O volume das falas juntas (LUFS). */
function volume(ens: Float32Array[]): number {
  const tudo = new Float32Array(ens.reduce((n, e) => n + e.length, 0))
  let p = 0
  for (const e of ens) {
    tudo.set(e, p)
    p += e.length
  }
  const v = lufs(tudo)
  return Number.isFinite(v) ? v : -20
}

/** Os pedidos de voz: até 8 falas, todas da mesma pessoa. */
function lotesDeVoz(lista: { a: AlvoDub; t: string }[]): { a: AlvoDub; t: string }[][] {
  const porVoz = new Map<string, { a: AlvoDub; t: string }[]>()
  for (const x of lista) {
    const k = chaveVoz(x.a)
    porVoz.set(k, [...(porVoz.get(k) ?? []), x])
  }
  return [...porVoz.values()].flatMap((l) => emLotes(l, LETRAS_VOZ).flatMap((m) => Array.from({ length: Math.ceil(m.length / FALAS_VOZ) }, (_, i) => m.slice(i * FALAS_VOZ, (i + 1) * FALAS_VOZ))))
}

/** Dubla o vídeo para estes idiomas (só o que falta em cada um). */
export async function dublar(ids: string[]) {
  if (EST().indo || !useAutorizo.getState().ok) return
  const { token } = useEditor.getState()
  const falas = falasDoVideo()
  const alvos = alvosAgora()
  const tarefas = ids.map((id) => ({ id, falta: faltaDublar(id, alvos), textos: new Map<number, string>() })).filter((x) => x.falta.length)
  if (!tarefas.length) return
  parada = false
  const doProjeto = () => useEditor.getState().token === token
  const vale = () => !parada && doProjeto()
  const pcts = new Map(tarefas.map((x) => [x.id, 0.02]))
  const erros: Record<string, string> = {}
  const andar = (txt?: string) => {
    if (!doProjeto()) return
    const ps = [...pcts.values()]
    useDublar.setState((s) => ({
      indo: { pct: ps.reduce((a, b) => a + b, 0) / ps.length, txt: parada ? 'Parando…' : (txt ?? s.indo?.txt ?? '') },
      idiomas: Object.fromEntries([...pcts].map(([id, pct]) => [id, { pct, erro: erros[id] }])),
    }))
  }
  const todos = (p: number) => {
    for (const x of tarefas) pcts.set(x.id, p)
  }
  useDublar.setState({ erro: '' })
  andar('Copiando a voz…')
  const fichas: string[] = []
  let erro = ''
  try {
    // 1. a voz: se ela não puder ser copiada, nada foi cobrado
    const pedidas = new Set(tarefas.flatMap((x) => x.falta.map(chaveVoz)))
    const ficha = await copiarVozes(quemFala(falas, alvos).filter((v) => pedidas.has(v.chave)), fichas, vale)
    if (!vale()) return
    todos(ATE_VOZ)

    // 2. o texto de cada fala, nos idiomas todos juntos
    const nomes = tarefas.map((x) => idiomaDe(x.id).n.toLowerCase()).join(', ')
    andar('Escrevendo as falas em ' + nomes + '…')
    const lotes = tarefas.flatMap((x) => emLotes(x.falta.map((a) => ({ n: a.n, t: a.o, max: cabemLetras(a, x.id) })), LOTE_TEXTO).map((l) => ({ x, l })))
    const texto = await emFila(lotes, ({ l }) => 4 + letras(l) / 180, (p) => {
      todos(ATE_VOZ + (ATE_TEXTO - ATE_VOZ) * p)
      andar()
    }, async ({ x, l }) => {
      const i = alvos.findIndex((a) => a.n === l[0].n)
      const j = alvos.findIndex((a) => a.n === l[l.length - 1].n)
      const id = idiomaDe(x.id)
      const r = await pedirTexto<{ falas?: { n: number; t: string }[] }>({
        acao: 'dublar', falas: l,
        antes: alvos.slice(Math.max(0, i - 2), i).map((a) => a.o).join(' '),
        depois: alvos.slice(j + 1, j + 3).map((a) => a.o).join(' '),
        pedido: juntar('Dublagem para: ' + (id.para ?? id.n.toLowerCase()) + '.', sobreVideo()),
      })
      for (const f of r.falas ?? []) if (f.t?.trim()) x.textos.set(f.n, f.t.trim().replace(/\s+/g, ' '))
    })
    erro = texto.erro

    // 3. a fala, um idioma por vez; cada um aparece assim que fica pronto
    for (const x of tarefas) {
      const antes = dublagem(x.id)?.falas ?? []
      const jaDito = new Map(antes.map((f) => [f.f + '|' + f.o, f.t]))
      const dito = (n: number) => x.textos.get(n) ?? jaDito.get(alvos.find((a) => a.n === n)?.f + '|' + alvos.find((a) => a.n === n)?.o) ?? ''
      const lista = x.falta.flatMap((a) => (x.textos.has(a.n) ? [{ a, t: x.textos.get(a.n)! }] : []))
      const novas: { fala: FalaDub; en: Float32Array }[] = []
      const quantas = '/' + lista.length
      for (const l of lotesDeVoz(lista)) {
        if (!vale()) break
        andar('Dublando em ' + idiomaDe(x.id).n.toLowerCase() + ' · ' + novas.length + quantas)
        try {
          const r = await chamarIA('dublar', {
            acao: 'falar', voz: ficha(chaveVoz(l[0].a)), idioma: x.id.slice(0, 2),
            falas: l.map(({ a, t }) => ({ n: a.n, t, antes: dito(a.n - 1), depois: dito(a.n + 1) })),
          })
          const j: { falas?: Falada[]; erro?: string; custo?: number } = await r.json()
          somarCustoIA(j.custo)
          for (const f of j.falas ?? []) {
            const de = l.find(({ a }) => a.n === f.n)
            if (de) novas.push(await guardar(de.a, de.t, f, x.id))
          }
          if (j.erro) throw new Error(j.erro)
        } catch (e) {
          erros[x.id] = (e as Error).message || 'A Zivo IA não respondeu.'
          break
        } finally {
          pcts.set(x.id, ATE_TEXTO + (1 - ATE_TEXTO) * (novas.length / Math.max(1, lista.length)))
          andar()
        }
      }
      if (!doProjeto()) return
      if (novas.length) {
        const deAntes: Float32Array[] = []
        for (const f of antes) deAntes.push(energiaK(aparar(await lerMp3(f.mp3), f.de, f.dur), 48000))
        porDublagem({ id: x.id, falas: [...antes, ...novas.map((n) => n.fala)], lufs: volume([...deAntes, ...novas.map((n) => n.en)]) })
      }
      if (lista.length < x.falta.length) erros[x.id] ??= texto.erro || plural(x.falta.length - lista.length, 'fala ficou', 'falas ficaram') + ' sem dublagem.'
      pcts.set(x.id, 1)
      andar()
      if (!vale()) break
    }
    erro ||= Object.values(erros)[0] ?? ''
  } catch (e) {
    erro = (e as Error).message || 'A Zivo IA não respondeu.'
  } finally {
    // (a cópia da voz sai mesmo que a pessoa tenha parado ou aberto outro projeto; o que falhar é apagado no próximo pedido)
    for (const voz of fichas) void chamarIA('dublar', { acao: 'fim', voz }).catch(() => {})
    if (doProjeto()) useDublar.setState({ indo: null, idiomas: Object.fromEntries(Object.entries(erros).map(([id, x]) => [id, { pct: 1, erro: x }])), erro: parada ? '' : erro })
  }
}
