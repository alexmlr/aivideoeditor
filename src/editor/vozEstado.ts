// Tratamento de áudio: o estado que não é do projeto (análise da gravação, volume final calculado, desenho da onda) e as
// contas em segundo plano. Os ajustes ficam no estado do editor (useEditor.audio), que o desfazer acompanha.
import { create } from 'zustand'
import { ajustesDosTrechos, falasNoEditado, montarAgenda, type AjusteTrecho, type ResultadoVolume, type TrechoGanho } from '../core/audio/agenda'
import { faixasIA, type VozIA } from '../core/audio/ia'
import { ajustesPadrao, type AjustesAudio } from '../core/audio/ajustes'
import type { AjustesCadeia } from '../core/audio/cadeia'
import type { Analise } from '../core/audio/medir'
import { fonteDe } from '../core/partes'
import type { Fala } from '../core/tipos'
import { extrairAudio } from '../media/ler'
import { trechosDaGravacao } from './agora'
import { chaveRemendos, remendosDe } from './remendos'
import { useEditor } from './store'
import { pedacosIA, useVozIA } from './vozIA'
import type { MedidasVideo, PedidoVoz, RespostaVoz } from './vozWorker'

export interface EstadoVoz {
  fase: '' | 'lendo' | 'analisando' | 'pronto' | 'erro'
  pct: number
  erro: string
  analise: Analise | null
  volume: ResultadoVolume | null
  /** O vídeo editado medido antes e depois do tratamento (a nota da voz); chega logo depois do volume. */
  medidas: MedidasVideo | null
  /** Refazendo a conta do volume final (a prévia já toca com os ajustes novos). */
  calculando: boolean
  /** Ouvindo o original para comparar (só na etapa; não muda o que é exportado). */
  original: boolean
}
const vazio: EstadoVoz = { fase: '', pct: 0, erro: '', analise: null, volume: null, medidas: null, calculando: false, original: false }
export const useVoz = create<EstadoVoz>(() => vazio)

let worker: Worker | null = null
let seq = 0
const espera = new Map<number, { ok: (r: RespostaVoz) => void; falhou: (e: Error) => void }>()
type SemId<T> = T extends unknown ? Omit<T, 'id'> : never
/** Pede uma conta a quem trabalha fora da tela. */
export function pedir(p: SemId<PedidoVoz>, levar: Transferable[] = []): Promise<RespostaVoz> {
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
/** O som que entra no lugar do gravado: a voz separada pela IA e as palavras regravadas. */
const somNovo = () => useVozIA.getState().versao + '|' + chaveRemendos()
/** Os ajustes do volume que está em `useVoz`. */
let volDe: unknown[] = []
const entradas = () => {
  const { items, fontes, audio } = useEditor.getState()
  // (trocar entre ligado e desligado ou o nome do estilo não muda a conta)
  const { ligado: _l, estilo: _e, ...resto } = audio
  return [items, fontes.map((f) => f.off).join(), useVoz.getState().analise, JSON.stringify(resto), somNovo()]
}
const mesmos = (a: unknown[], b: unknown[]) => a.length === b.length && a.every((x, i) => x === b[i])

let rodando: Promise<void> | null = null
let iaNoWorker = '0|'
/**
 * Refaz a conta do volume final e o desenho da onda, se algo mudou. Uma conta de cada vez: o ajuste que chega no meio de uma
 * espera ela acabar e entra na próxima, já com os valores mais novos. Só termina quando está tudo em dia.
 */
export function calcularVoz(): Promise<void> {
  return (rodando ??= (async () => {
    let feito: unknown[]
    do feito = await calcular()
    while (!mesmos(feito, entradas()))
  })().finally(() => {
    rodando = null
    if (useVoz.getState().calculando) useVoz.setState({ calculando: false })
  }))
}
/** Uma conta, com os ajustes de agora; devolve os que valeram nela. */
async function calcular(): Promise<unknown[]> {
  await prepararVoz()
  const an = useVoz.getState().analise
  const ent = entradas()
  if (!an || (mesmos(ent, volDe) && useVoz.getState().volume)) return ent
  useVoz.setState({ calculando: true })
  const { items, fontes, ranges } = trechosDaGravacao()
  const a = useEditor.getState().audio
  const { saidaDb: _s, ...ajustes } = ajustesCadeia(a)
  try {
    // o som novo vai para quem calcula só quando muda
    const vIA = somNovo()
    if (vIA !== iaNoWorker) {
      await pedir({ tipo: 'ia', pedacos: pedacosIA(16000), remendos: remendosDe(useEditor.getState(), 16000) })
      iaNoWorker = vIA
    }
    const r = await pedir({
      tipo: 'volume',
      p: {
        perfis: an.partes,
        ajustes,
        agenda: agendaAgora(),
        extras: ajustesDosTrechos(a),
        iaFaixas: faixasIA(a.ia, a.trechos),
        iaForca: forcaIA(a),
        alvo: a.alvo,
        trechos: ranges.map((x) => {
          const i = fontes.length > 1 ? fonteDe(fontes, x.s) : 0
          return { s: x.s, e: x.e, parte: i, off: fontes[i].off }
        }),
      },
    })
    // algo mudou enquanto calculava: esta conta não vale mais
    if (!mesmos(ent, entradas())) return ent
    volDe = ent
    useVoz.setState({ volume: r.volume! })
    // a nota da voz vem em seguida, sem segurar a onda e o volume (é a medida do volume que está na tela)
    void pedir({ tipo: 'medir', ...falasNoEditado(items, ranges) })
      .then((x) => volDe === ent && x.medidas && useVoz.setState({ medidas: x.medidas }))
      .catch(() => undefined)
  } catch (e) {
    useVoz.setState({ erro: (e as Error).message || String(e) })
  }
  return ent
}
let agendado = 0
export function agendarCalculo() {
  clearTimeout(agendado)
  agendado = window.setTimeout(calcularVoz, 220)
}

/** Os ajustes como a cadeia usa, com o volume final já calculado. */
export function ajustesCadeia(a: AjustesAudio = useEditor.getState().audio): AjustesCadeia {
  const { ruido, eco, ronco, zumbido, estouro, sibilo, pop, abafa, nivel, eq, centro, teto } = a
  return { ruido, eco, ronco, zumbido, estouro, sibilo, pop, abafa, nivel, eq, centro, teto, saidaDb: useVoz.getState().volume?.saidaDb ?? 0 }
}
/** Quanto da voz da IA entra (0 a 1). */
export const forcaIA = (a: AjustesAudio = useEditor.getState().audio) => (a.iaForca ?? 100) / 100

export interface VozExportar {
  /** false = o som sai como foi gravado, só com as palavras regravadas no lugar. */
  ligada: boolean
  perfis: Analise['partes']
  ajustes: AjustesCadeia
  agenda: TrechoGanho[]
  extras: AjusteTrecho[]
  ia: VozIA | null
}
/** Tudo o que a exportação precisa para tratar a voz (null = o som sai como foi gravado). Espera a conta terminar. */
export async function vozParaExportar(): Promise<VozExportar | null> {
  // "Original" escolhido no alto da etapa: sai o som da gravação, sem nenhum tratamento
  if (!useEditor.getState().audio.ligado || useVoz.getState().original) {
    const remendos = remendosDe(useEditor.getState(), 48000)
    return remendos.length ? { ligada: false, perfis: [], ajustes: { ...ajustesCadeia(ajustesPadrao()), saidaDb: 0 }, agenda: [], extras: [], ia: { sr: 48000, pedacos: [], faixas: [], remendos } } : null
  }
  await calcularVoz()
  const { analise, volume, erro } = useVoz.getState()
  if (!analise || !volume) throw new Error('O áudio não foi tratado: ' + (erro || 'a análise não terminou') + '. Volte ao Tratamento de áudio ou desligue-o.')
  const a = useEditor.getState().audio
  const faixas = faixasIA(a.ia, a.trechos)
  const pedacos = faixas.length ? pedacosIA(48000) : []
  const remendos = remendosDe(useEditor.getState(), 48000)
  return {
    ligada: true,
    perfis: analise.partes,
    ajustes: ajustesCadeia(),
    agenda: agendaAgora(),
    extras: ajustesDosTrechos(a),
    ia: pedacos.length || remendos.length ? { sr: 48000, pedacos, faixas, forca: forcaIA(a), remendos } : null,
  }
}

