// Tratamento de áudio: o estado que não é do projeto (análise da gravação, volume final calculado, desenho da onda) e as
// contas em segundo plano. Os ajustes ficam no estado do editor (useEditor.audio), que o desfazer acompanha.
import { create } from 'zustand'
import { ajustesDosTrechos, montarAgenda, type ResultadoVolume, type TrechoGanho } from '../core/audio/agenda'
import { faixasIA } from '../core/audio/ia'
import type { AjustesAudio } from '../core/audio/ajustes'
import type { AjustesCadeia } from '../core/audio/cadeia'
import type { Analise } from '../core/audio/medir'
import { fonteDe } from '../core/partes'
import type { Fala } from '../core/tipos'
import { extrairAudio } from '../media/ler'
import { trechosAgora } from './agora'
import { useEditor } from './store'
import { pedacosIA, useVozIA } from './vozIA'
import type { PedidoVoz, RespostaVoz } from './vozWorker'

export interface EstadoVoz {
  fase: '' | 'lendo' | 'analisando' | 'pronto' | 'erro'
  pct: number
  erro: string
  analise: Analise | null
  volume: ResultadoVolume | null
  /** Refazendo a conta do volume final (a prévia já toca com os ajustes novos). */
  calculando: boolean
  /** Ouvindo o original para comparar (só na etapa; não muda o que é exportado). */
  original: boolean
}
const vazio: EstadoVoz = { fase: '', pct: 0, erro: '', analise: null, volume: null, calculando: false, original: false }
export const useVoz = create<EstadoVoz>(() => vazio)

let worker: Worker | null = null
let seq = 0
const espera = new Map<number, { ok: (r: RespostaVoz) => void; falhou: (e: Error) => void }>()
type SemId<T> = T extends unknown ? Omit<T, 'id'> : never
function pedir(p: SemId<PedidoVoz>, levar: Transferable[] = []): Promise<RespostaVoz> {
  if (!worker) {
    worker = new Worker(new URL('./vozWorker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<RespostaVoz>) => {
      const x = espera.get(e.data.id)
      espera.delete(e.data.id)
      if (e.data.erro) x?.falhou(new Error(e.data.erro))
      else x?.ok(e.data)
    }
    worker.onerror = (e) => {
      for (const x of espera.values()) x.falhou(new Error(e.message || 'O tratamento de áudio parou.'))
      espera.clear()
    }
  }
  const id = ++seq
  return new Promise((ok, falhou) => {
    espera.set(id, { ok, falhou })
    worker!.postMessage({ ...p, id }, levar)
  })
}

/** WAV pcm-s16 mono → amostras de −1 a 1. */
function deWav(b: ArrayBuffer): Float32Array<ArrayBuffer> {
  const dv = new DataView(b)
  let p = 12
  while (p + 8 <= b.byteLength) {
    const id = dv.getUint32(p, false)
    const n = dv.getUint32(p + 4, true)
    if (id === 0x64617461) {
      const fim = Math.min(b.byteLength, p + 8 + n)
      const m = (fim - p - 8) >> 1
      const out = new Float32Array(m)
      for (let i = 0; i < m; i++) out[i] = dv.getInt16(p + 8 + i * 2, true) / 32768
      return out
    }
    p += 8 + n + (n & 1)
  }
  throw new Error('O áudio extraído não abriu.')
}

const falasDe = (parte: number, varias: boolean, fontes: { off: number }[]) => (it: unknown): it is Fala => {
  const f = it as Fala
  return f.type === 'row' && f.start != null && !f.silencio && (!varias || fonteDe(fontes, f.start) === parte)
}

/** Para saber se a análise ainda vale: as partes (arquivos) e os limites das falas. */
let deQuem = ''
let emCurso: Promise<void> | null = null
let comAudio = ''
const chaveFontes = () => useEditor.getState().token + '|' + useEditor.getState().fontes.map((f) => f.id).join()
const chaveFalas = () =>
  chaveFontes() + '|' + useEditor.getState().fontes.map((f) => f.off).join() + '|' + useEditor.getState().items.map((it) => (it.type === 'row' ? it.uid + ':' + it.start + '-' + it.end : '')).join()

/** Extrai o áudio (se o envio não deixou pronto) e analisa a gravação. */
export function prepararVoz(): Promise<void> {
  const k = chaveFalas()
  if (deQuem === k && useVoz.getState().analise) return Promise.resolve()
  if (emCurso) return emCurso.then(prepararVoz)
  emCurso = (async () => {
    const tk = useEditor.getState().token
    const novo = comAudio !== chaveFontes()
    if (novo) useVoz.setState({ ...vazio, fase: 'lendo' })
    try {
      // (no envio normal o áudio já está pronto; sem ele, as partes são lidas ao mesmo tempo)
      const partes = useEditor.getState().fontes
      const feito = partes.map(() => 0)
      const xs = await Promise.all(
        partes.map(async (f, i) => {
          if (!novo) return undefined
          let buf = f.audio
          if (!buf) {
            buf = (
              await extrairAudio(f.file, (p) => {
                feito[i] = p
                useVoz.setState({ pct: feito.reduce((a, b) => a + b, 0) / feito.length })
              })
            ).buf
            if (tk === useEditor.getState().token) useEditor.getState().atualizarFonte(f.id, { audio: buf })
          }
          return deWav(buf)
        }),
      )
      if (tk !== useEditor.getState().token) return
      if (novo) useVoz.setState({ fase: 'analisando', pct: 1 })
      const { fontes, items } = useEditor.getState()
      const r = await pedir(
        {
          tipo: 'analisar',
          sr: 16000,
          partes: fontes.map((f, i) => {
            const falas = items.filter(falasDe(i, fontes.length > 1, fontes))
            const palavras = falas.flatMap((x) => (x.words?.length ? x.words : [{ s: x.start!, e: x.end }]))
            return {
              x: xs[i],
              falas: falas.map((x) => ({ uid: x.uid!, s: x.start! - f.off, e: x.end - f.off, cortada: x.cut })),
              palavras: palavras.map((w) => ({ s: w.s - f.off, e: w.e - f.off })).sort((a, b) => a.s - b.s),
            }
          }),
        },
        xs.flatMap((x) => (x ? [x.buffer] : [])),
      )
      if (tk !== useEditor.getState().token) return
      comAudio = chaveFontes()
      deQuem = k
      useVoz.setState({ analise: r.analise!, fase: 'pronto', erro: '' })
    } catch (e) {
      if (tk === useEditor.getState().token) useVoz.setState({ fase: 'erro', erro: (e as Error).message || String(e) })
    }
  })().finally(() => (emCurso = null))
  return emCurso
}

/** Muda os ajustes pela tela: vira um estilo próprio, liga o tratamento e passa a ouvir o tratado. */
export function mudarAudio(p: Partial<AjustesAudio>, manterEstilo = false) {
  useEditor.setState((s) => ({ audio: { ...s.audio, ...p, ligado: true, estilo: manterEstilo ? s.audio.estilo : 'meu' } }))
  useVoz.setState({ original: false })
}

// ---------- ganhos por fala ----------
let ultAg: { items: unknown; fontes: unknown; an: unknown; respiros: number; falas: number; trechos: unknown; ag: TrechoGanho[] } | null = null
/** Os ganhos de cada fala agora (guardados enquanto nada muda: a prévia consulta a cada quadro). */
export function agendaAgora(): TrechoGanho[] {
  const { items, fontes, audio } = useEditor.getState()
  const an = useVoz.getState().analise
  if (!an) return []
  if (
    !ultAg ||
    ultAg.items !== items ||
    ultAg.fontes !== fontes ||
    ultAg.an !== an ||
    ultAg.respiros !== audio.respiros ||
    ultAg.falas !== audio.falas ||
    ultAg.trechos !== audio.trechos
  )
    ultAg = { items, fontes, an, respiros: audio.respiros, falas: audio.falas, trechos: audio.trechos, ag: montarAgenda(items, fontes, an, audio) }
  return ultAg.ag
}

// ---------- volume final ----------
let volDe: unknown[] = []
let pedVol = 0
const entradas = () => {
  const { items, fontes, audio } = useEditor.getState()
  // (trocar entre ligado e desligado ou o nome do estilo não muda a conta)
  const { ligado: _l, estilo: _e, ...resto } = audio
  return [items, fontes.map((f) => f.off).join(), useVoz.getState().analise, JSON.stringify(resto), useVozIA.getState().versao]
}
const mesmos = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i])

let ultima: Promise<void> = Promise.resolve()
let iaNoWorker = 0
/** Refaz a conta do volume final e o desenho da onda, se algo mudou. Só termina quando a conta mais recente termina
 *  (um ajuste que chega no meio dela pede outra, e quem esperava a primeira espera a nova). */
export async function calcularVoz(): Promise<void> {
  let p = (ultima = calcular())
  await p
  while (ultima !== p) await (p = ultima)
}
async function calcular(): Promise<void> {
  await prepararVoz()
  const an = useVoz.getState().analise
  if (!an) return
  const ent = entradas()
  if (mesmos(ent, volDe) && useVoz.getState().volume) return
  const n = ++pedVol
  useVoz.setState({ calculando: true })
  const { fontes, ranges } = trechosAgora()
  const a = useEditor.getState().audio
  try {
    // a voz da IA vai para quem calcula só quando muda
    const vIA = useVozIA.getState().versao
    if (vIA !== iaNoWorker) {
      await pedir({ tipo: 'ia', pedacos: pedacosIA(16000) })
      iaNoWorker = vIA
    }
    const r = await pedir({
      tipo: 'volume',
      p: {
        perfis: an.partes,
        ajustes: a,
        agenda: agendaAgora(),
        extras: ajustesDosTrechos(a),
        iaFaixas: faixasIA(a.ia, a.trechos),
        alvo: a.alvo,
        trechos: ranges.map((x) => {
          const i = fontes.length > 1 ? fonteDe(fontes, x.s) : 0
          return { s: x.s, e: x.e, parte: i, off: fontes[i].off }
        }),
      },
    })
    // já veio outro ajuste enquanto calculava: vale o último
    if (n !== pedVol) return
    volDe = ent
    useVoz.setState({ volume: r.volume!, calculando: false })
  } catch (e) {
    if (n === pedVol) useVoz.setState({ calculando: false, erro: (e as Error).message || String(e) })
  }
}
let agendado = 0
export function agendarCalculo() {
  clearTimeout(agendado)
  agendado = window.setTimeout(calcularVoz, 220)
}

/** Os ajustes como a cadeia usa, com o volume final já calculado. */
export function ajustesCadeia(a: AjustesAudio = useEditor.getState().audio): AjustesCadeia {
  const { ruido, eco, ronco, sibilo, nivel, eq, centro, teto } = a
  return { ruido, eco, ronco, sibilo, nivel, eq, centro, teto, saidaDb: useVoz.getState().volume?.saidaDb ?? 0 }
}

/** Tudo o que a exportação precisa para tratar a voz (null = tratamento desligado). Espera a conta terminar. */
export async function vozParaExportar() {
  // "Original" escolhido no alto da etapa: sai o som da gravação, sem nenhum tratamento
  if (!useEditor.getState().audio.ligado || useVoz.getState().original) return null
  await calcularVoz()
  const { analise, volume, erro } = useVoz.getState()
  if (!analise || !volume) throw new Error('O áudio não foi tratado: ' + (erro || 'a análise não terminou') + '. Volte ao Tratamento de áudio ou desligue-o.')
  const a = useEditor.getState().audio
  const faixas = faixasIA(a.ia, a.trechos)
  return {
    perfis: analise.partes,
    ajustes: ajustesCadeia(),
    agenda: agendaAgora(),
    extras: ajustesDosTrechos(a),
    ia: faixas.length && pedacosIA(48000).length ? { sr: 48000, pedacos: pedacosIA(48000), faixas } : null,
  }
}
export type VozExportar = NonNullable<Awaited<ReturnType<typeof vozParaExportar>>>

