// Tratamento de áudio: o que vale no vídeo todo é o que está no painel, na hora. "Original" e "Tratado", no alto da etapa,
// escolhem o que sai (ver useVoz.original). Os trechos têm o próprio "Aplicar" (JanelaTrecho), e o volume de cada fala
// vale na hora.
import { ajustesDaAnalise, consertosDaAnalise } from '../core/audio/agenda'
import { ajustesPadrao, comEstilo, CONTROLES_AUDIO, type AjustesAudio, type ControleAudio, type EstiloPronto, type TrechoAudio } from '../core/audio/ajustes'
import { limiteMudou } from './painelVoz'
import { useEditor } from './store'
import { calcularVoz, mudarAudio, prepararVoz, useVoz } from './vozEstado'

const ZERADOS = Object.fromEntries(CONTROLES_AUDIO.map((k) => [k, 0])) as Record<ControleAudio, number>

/** Algum controle do vídeo todo mexido (sem contar se está ligado). */
export const temAjuste = (a: AjustesAudio) => CONTROLES_AUDIO.some((k) => a[k] > 0) || a.alvo != null || a.centro || a.eq.some((p) => p.g) || limiteMudou(a)
/** O vídeo todo tem tratamento: a onda da Linha do Tempo fica colorida. */
export const tratamentoGeral = (a: AjustesAudio) => a.ligado && (temAjuste(a) || a.ia)

/** Os mesmos ajustes, sem nada do vídeo todo (para ligar a cadeia só pelos trechos ou pelo volume das falas). */
export const neutro = (a: AjustesAudio): AjustesAudio => ({
  ...a,
  ...ZERADOS,
  eq: a.eq.map((p) => ({ ...p, g: 0 })) as AjustesAudio['eq'],
  alvo: null, centro: false, teto: undefined, ia: false, estilo: 'meu',
})

/** Alguma fala com volume próprio. */
const comVolume = (s: ReturnType<typeof useEditor.getState>) => s.items.some((it) => it.type === 'row' && !!it.vol)
/** Algo além do vídeo todo precisa da cadeia ligada: trechos ou volume de alguma fala. */
function precisaCadeia() {
  const s = useEditor.getState()
  return s.audio.trechos.length > 0 || comVolume(s)
}

/** Um trecho ou o volume de uma fala vai valer: liga a cadeia sem ligar o tratamento do vídeo todo que estava desligado. */
export function ligarCadeia(a: AjustesAudio = useEditor.getState().audio): { audio: AjustesAudio } {
  return { audio: a.ligado ? a : { ...neutro(a), ligado: true } }
}
/** Os ajustes com estes trechos. Sem nenhum, e sem mais nada mexido, o tratamento fica desligado, como no começo. */
export function comTrechos(a: AjustesAudio, trechos: TrechoAudio[]): AjustesAudio {
  if (trechos.length) return { ...ligarCadeia(a).audio, trechos }
  return { ...a, trechos, ligado: a.ligado && (tratamentoGeral(a) || comVolume(useEditor.getState())) }
}
/** Volta a ajustes de antes sem desligar o que depende da cadeia. */
export const voltarAudio = (a: AjustesAudio) => (precisaCadeia() ? ligarCadeia(a) : { audio: a })

/**
 * "Tratado", no alto do painel: volta a tocar o que já foi mexido (o vídeo todo, um trecho ou o volume de uma fala). Sem nada
 * mexido devolve false: aí vale o "1 clique".
 */
export function ouvirTratado(): boolean {
  const a = useEditor.getState().audio
  if (tratamentoGeral(a) || (a.ligado && precisaCadeia())) useVoz.setState({ original: false })
  else if (temAjuste(a)) mudarAudio({}, true)
  else return false
  return true
}

/** "1 clique" (o estilo Automático): analisa a gravação e escolhe todos os ajustes. */
export async function melhorarVoz() {
  await prepararVoz()
  const an = useVoz.getState().analise
  if (!an) return
  useEditor.setState((s) => ({ audio: { ...s.audio, ...ajustesDaAnalise(an), estilo: 'auto', ligado: true } }))
  useVoz.setState({ original: false })
  await calcularVoz()
}
/** Um estilo pronto, com os consertos que esta gravação pede. */
export function usarEstilo(k: EstiloPronto) {
  const an = useVoz.getState().analise
  useEditor.setState((s) => ({ audio: comEstilo(s.audio, k, an ? consertosDaAnalise(an) : {}) }))
  useVoz.setState({ original: false })
}

/** Há algo para resetar: algum ajuste do painel, a voz da IA, um trecho ou o volume de alguma fala. */
export const temTratamento = (s: ReturnType<typeof useEditor.getState>) => temAjuste(s.audio) || s.audio.ia || s.audio.trechos.length > 0 || comVolume(s)

/**
 * "Resetar tratamento": tudo volta ao começo (controles, estilo, IA, trechos e o volume de cada fala). As palavras regravadas
 * ficam: são o que foi dito, e não tratamento (cada uma tem o próprio "Como era"). O Ctrl+Z desfaz.
 */
export function resetarTratamento() {
  useEditor.setState((s) => ({ audio: ajustesPadrao(), items: s.items.map((it) => (it.type === 'row' && it.vol ? { ...it, vol: undefined } : it)) }))
  useVoz.setState({ original: false })
}

/**
 * "Sem tratamento" no painel: o vídeo todo sai como foi gravado (os trechos e o volume das falas continuam). Os controles
 * voltam ao zero, para a tela não mostrar um ajuste que não vale; o Ctrl+Z traz de volta.
 */
export function semTratamentoGeral() {
  useEditor.setState((s) => ({ audio: { ...neutro(s.audio), ligado: precisaCadeia() } }))
}
