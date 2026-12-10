// Consumo de IA do vídeo aberto: o id do projeto vai junto em cada chamada às funções de IA (que gravam o consumo em
// public.consumo_ia) e o custo que elas devolvem soma no total mostrado no editor.
import { useEditor } from './store'

/** Campos que identificam o vídeo nas chamadas às funções de IA. */
export function projetoAtual(): { projeto: string; projeto_nome: string } {
  const s = useEditor.getState()
  return { projeto: s.projeto, projeto_nome: s.fontes[0]?.name ?? '' }
}

/** Soma o custo devolvido por uma função (ignora valores ausentes ou inválidos). */
export function somarCustoIA(custo: unknown) {
  if (typeof custo === 'number' && Number.isFinite(custo) && custo > 0) {
    useEditor.setState((s) => ({ custoIA: s.custoIA + custo }))
  }
}

/** Dólar com 2 casas; abaixo de 1 centavo mostra "< US$ 0,01". */
export function formatarUSD(v: number): string {
  if (v > 0 && v < 0.005) return '< US$ 0,01'
  return 'US$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
