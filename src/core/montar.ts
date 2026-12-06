import type { Banda, Fala, Fonte, ItemRoteiro, Trecho } from './tipos'
import type { PontoComparacao } from './validacao'

/** Resposta da decupagem com IA (schema do protótipo). */
export interface Decupagem {
  titulo: string
  blocos: { nome: string; primeiro_trecho: number }[]
  cortes: { trecho: number; motivo: string }[]
  avisos: { trecho: number; texto: string }[]
  sugestoes?: unknown[]
  comparacao?: PontoComparacao[]
  /** Roteiro que foi junto na chamada (a comparação só vale com ele). */
  _roteiro?: string
}

export interface Montagem {
  items: ItemRoteiro[]
  titulo: string
  comparacao: PontoComparacao[] | null
  roteiroUsado: string
}

const fala = (t: string, d: number, o: Partial<Fala> & { end: number }): Fala => ({ type: 'row', t, d, cut: false, v: { kind: 'ap' }, ...o })
const banda = (name: string, alvo: number | null): Banda => ({ type: 'band', name, alvo })

/**
 * Monta o roteiro (falas + blocos) a partir dos trechos da transcrição e da decupagem da IA (null = sem IA).
 * - Pausa maior que 1,5 s entre trechos vira uma linha de silêncio já cortada; nunca atravessa de uma parte para outra.
 * - Cortes da IA → fala cortada com o motivo; avisos (só os que começam com "Cortar"/"Corte") → etiqueta de aviso.
 * - `blocosAuto` desligado ignora os blocos da IA: fica um bloco só ("Início").
 * As sugestões de insert da IA não entram (foram removidas de propósito).
 */
export function montar(segs: Trecho[], res: Decupagem | null, opcoes: { blocosAuto: boolean; fontes: Fonte[] }): Montagem {
  const r: Decupagem = res || { titulo: '', blocos: [], cortes: [], avisos: [], sugestoes: [] }
  const corte = new Map(r.cortes.map((c) => [c.trecho, c.motivo]))
  const aviso = new Map(r.avisos.filter((a) => /^\W*cort(ar|e)\b/i.test(a.texto)).map((a) => [a.trecho, a.texto]))
  const bloco = new Map((opcoes.blocosAuto ? r.blocos : []).map((b) => [b.primeiro_trecho, b.nome]))
  const out: ItemRoteiro[] = []
  let temBloco = false
  let prevEnd = 0
  let prevParte: number | null | undefined = null
  segs.forEach((s) => {
    const parte = s.parte == null ? null : s.parte
    if (parte !== prevParte) {
      prevEnd = parte != null && opcoes.fontes[parte] ? opcoes.fontes[parte].off : prevEnd
      prevParte = parte
    }
    const gap = s.start - prevEnd
    if (gap > 1.5) {
      out.push(fala(`[ pausa ${gap.toFixed(1).replace('.', ',')} s ]`, gap, {
        start: prevEnd, end: s.start, cut: true, tag: ['silêncio', 'danger'], silencio: true, parte,
      }))
    }
    if (bloco.has(s.id)) {
      out.push(banda(bloco.get(s.id)!, null))
      temBloco = true
    }
    const o: Partial<Fala> & { end: number } = {
      sid: s.id, parte, start: s.start, end: s.end, spk: s.spk,
      words: (s.words || []).map((w) => ({ t: w.t, s: w.s, e: w.e, cut: false })),
    }
    if (corte.has(s.id)) {
      o.cut = true
      o.tag = [corte.get(s.id)!, 'danger']
    } else if (aviso.has(s.id)) o.tag = [aviso.get(s.id)!, 'warning']
    out.push(fala(s.text, Math.max(0.1, s.end - s.start), o))
    prevEnd = s.end
  })
  if (!temBloco || out[0].type !== 'band') out.unshift(banda('Início', null))
  return {
    items: out,
    titulo: r.titulo || '',
    comparacao: Array.isArray(r.comparacao) && r._roteiro ? r.comparacao : null,
    roteiroUsado: r._roteiro || '',
  }
}
