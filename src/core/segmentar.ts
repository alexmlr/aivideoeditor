import type { PalavraTranscrita, Trecho } from './tipos'

/**
 * Versão 2: a fala termina em ponto final, dois-pontos, ? ! ou … (blocos e legendas organizados por frase).
 * Exceções: troca de falante; pausa longa (> 1,5 s, quase sempre tomada abandonada); frase muito longa
 * (≥ 45 palavras quebra na próxima vírgula; ≥ 80 quebra de qualquer jeito).
 * A versão 1 (pausa > 0,7 s, 28 palavras) existe só para abrir decupagens antigas.
 */
export const SEG_VERSAO = 2

type Atual = Omit<Trecho, 'id'>

export function segmentar(words: PalavraTranscrita[] | null | undefined, ver: number = SEG_VERSAO): Trecho[] {
  ver = ver || SEG_VERSAO
  const segs: Atual[] = []
  let cur: Atual | null = null
  for (const w of words || []) {
    if (w.type === 'spacing' || w.start == null) continue
    const gap = cur ? w.start - cur.end : 0
    const troca = cur && w.speaker_id && cur.spk && w.speaker_id !== cur.spk
    let quebra: boolean
    if (ver === 1) {
      const fimFrase = !!cur && /[.?!…]["”']?$/.test(cur.last) && cur.n >= 4
      quebra = gap > 0.7 || !!troca || (!!cur && cur.n >= 28) || fimFrase
    } else {
      const fimFrase = !!cur && /[.:?!…]["”']?$/.test(cur.last) && cur.n >= 3
      const longa = !!cur && ((cur.n >= 45 && /[,;]["”']?$/.test(cur.last)) || cur.n >= 80)
      quebra = gap > 1.5 || !!troca || fimFrase || longa
    }
    if (!cur || quebra) {
      if (cur) segs.push(cur)
      cur = { start: w.start, end: w.end || w.start, text: '', n: 0, spk: w.speaker_id || null, last: '', words: [] }
    }
    const tx = w.type === 'audio_event' ? '(' + String(w.text).replace(/[()]/g, '') + ')' : w.text
    cur.text += (cur.text ? ' ' : '') + tx
    cur.end = w.end != null ? w.end : cur.end
    cur.n++
    cur.last = String(w.text)
    cur.words.push({ t: tx, s: w.start, e: w.end != null ? w.end : w.start })
  }
  if (cur) segs.push(cur)
  return segs.map((s, i) => ({ ...s, id: i, text: s.text.replace(/\s+([,.;:?!…])/g, '$1') }))
}
