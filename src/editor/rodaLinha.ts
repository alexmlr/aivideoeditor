// A roda do mouse e as teclas de zoom das linhas do tempo (Upload e as etapas seguintes):
// - roda: anda com a agulha (para baixo, para a frente), um passo proporcional ao trecho visível;
// - Ctrl + roda (ou a pinça do touchpad): zoom no ponto do mouse; Shift + roda ou o gesto de lado: rolam a linha;
// - teclas − e = (ou +): zoom out e zoom in, mantendo a agulha no lugar.

/** Quanto do trecho visível a agulha anda a cada "clique" da roda. */
const PASSO_RODA = 0.02
/** Quanto o zoom muda a cada tecla (de 0 a 100). */
export const PASSO_ZOOM_TECLA = 10
/** O zoom no máximo: 5 segundos na tela, sem passar de 20 vezes (num vídeo longo, mais que isso só perde a pessoa). */
export const zoomMaximo = (duracao: number) => Math.max(1, Math.min(20, (duracao || 0) / 5))

export type AcaoRoda = { tipo: 'agulha'; d: number } | { tipo: 'zoom'; d: number } | null

/**
 * O que fazer com a roda: andar com a agulha (d em segundos) ou dar zoom (d de −8 a +8 por clique). null: deixa o
 * navegador rolar (Shift ou gesto de lado). `visivel`: os segundos que cabem na parte visível da linha do tempo.
 */
export function acaoRoda(e: Pick<WheelEvent, 'deltaX' | 'deltaY' | 'deltaMode' | 'shiftKey' | 'ctrlKey' | 'metaKey'>, visivel: number): AcaoRoda {
  if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return null
  if (e.ctrlKey || e.metaKey) return { tipo: 'zoom', d: e.deltaY < 0 ? 8 : -8 }
  // em pixels (Firefox pode mandar em linhas ou páginas); um clique da roda são ~100 px
  const px = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY
  return { tipo: 'agulha', d: (px / 100) * visivel * PASSO_RODA }
}

/** A tecla é um atalho da linha do tempo: fora de campos de texto e de menus abertos, e sem Ctrl/Alt. */
function atalho(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return false
  const t = e.target as HTMLElement | null
  const tipo = t?.tagName === 'INPUT' ? (t as HTMLInputElement).type : ''
  if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'range'].includes(tipo)))) return false
  return !document.querySelector('dialog[open], .mmenu, .trpainel')
}

/**
 * Tecla de zoom da linha do tempo: −1 (tecla −), +1 (tecla = ou +), 0 se não for (Ctrl + − e Ctrl + = continuam sendo o
 * zoom da página).
 */
export function teclaZoom(e: KeyboardEvent): number {
  if (!atalho(e)) return 0
  if (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract') return -1
  if (e.key === '=' || e.key === '+' || e.code === 'NumpadAdd') return 1
  return 0
}

/** Tecla da velocidade: −1 (tecla <), +1 (tecla >), 0 se não for. */
export const teclaVeloc = (e: KeyboardEvent): number => (!atalho(e) ? 0 : e.key === '<' ? -1 : e.key === '>' ? 1 : 0)

/**
 * Junta os cliques seguidos da roda: cada um anda a partir de onde o anterior mandou a agulha (o vídeo demora um
 * pouco para chegar lá). Depois de uma pausa, volta a partir do tempo real.
 */
export function acumuladorRoda(ms = 300) {
  let alvo: number | null = null
  let ult = 0
  return (atual: number, d: number, max: number) => {
    const agora = performance.now()
    const de = alvo != null && agora - ult < ms ? alvo : atual
    ult = agora
    alvo = Math.min(max, Math.max(0, de + d))
    return alvo
  }
}
