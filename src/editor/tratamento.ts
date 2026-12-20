// Tratamento de áudio: o que vale no vídeo todo é o que está no painel, na hora. "Original" e "Tratado", no alto da etapa,
// escolhem o que sai (ver useVoz.original). Os trechos têm o próprio "Aplicar" (JanelaTrecho), e o volume de cada fala
// vale na hora.
import { ajustesPadrao, type AjustesAudio } from '../core/audio/ajustes'
import { useEditor } from './store'
import { useVoz } from './vozEstado'

const CONTROLES = ['ruido', 'eco', 'ronco', 'respiros', 'sibilo', 'falas', 'nivel'] as const

/** Algum controle do vídeo todo mexido (sem contar se está ligado). */
export const temAjuste = (a: AjustesAudio) => CONTROLES.some((k) => a[k] > 0) || a.alvo != null || a.centro || a.eq.some((p) => p.g)
/** O vídeo todo tem tratamento: a onda da Linha do Tempo fica colorida. */
export const tratamentoGeral = (a: AjustesAudio) => a.ligado && (temAjuste(a) || a.ia)

/** Os mesmos ajustes, sem nada do vídeo todo (para ligar a cadeia só pelos trechos ou pelo volume das falas). */
export const neutro = (a: AjustesAudio): AjustesAudio => ({
  ...a,
  ruido: 0, eco: 0, ronco: 0, respiros: 0, sibilo: 0, falas: 0, nivel: 0,
  eq: a.eq.map((p) => ({ ...p, g: 0 })) as AjustesAudio['eq'],
  alvo: null, centro: false, ia: false, estilo: 'meu',
})

/** Algo além do vídeo todo precisa da cadeia ligada: trechos ou volume de alguma fala. */
function precisaCadeia() {
  const s = useEditor.getState()
  return s.audio.trechos.length > 0 || s.items.some((it) => it.type === 'row' && !!it.vol)
}

/** Um trecho ou o volume de uma fala vai valer: liga a cadeia sem ligar o tratamento do vídeo todo que estava desligado. */
export function ligarCadeia(): { audio: AjustesAudio } {
  const a = useEditor.getState().audio
  return { audio: a.ligado ? a : { ...neutro(a), ligado: true } }
}

const PADRAO = JSON.stringify(ajustesPadrao())
/** Há algo para resetar: algum ajuste do painel, um trecho ou o volume de alguma fala. */
export const temTratamento = (s: ReturnType<typeof useEditor.getState>) =>
  JSON.stringify(s.audio) !== PADRAO || s.items.some((it) => it.type === 'row' && !!it.vol)

/** "Resetar tratamento": tudo volta ao começo (controles, estilo, IA, trechos e o volume de cada fala). O Ctrl+Z desfaz. */
export function resetarTratamento() {
  useEditor.setState((s) => ({ audio: ajustesPadrao(), items: s.items.map((it) => (it.type === 'row' && it.vol ? { ...it, vol: undefined } : it)) }))
  useVoz.setState({ original: false })
}

/** "Sem tratamento" no painel: o vídeo todo sai como foi gravado (os trechos e o volume das falas continuam). */
export function semTratamentoGeral() {
  useEditor.setState((s) => ({ audio: precisaCadeia() ? { ...neutro(s.audio), ligado: true } : { ...s.audio, ligado: false } }))
}
