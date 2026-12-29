// A IA trabalhando no som do vídeo agora: a linha do tempo e o botão "Melhorar com Zivo IA" mostram o andamento.
import { usePalavraIA } from './palavraIA'
import { useSonsIA } from './sonsIA'
import { useVozIA } from './vozIA'

export function useIaNoSom(): { txt: string; curto: string; pct: number } | null {
  const separando = useVozIA((s) => (s.fase === 'enviando' ? s.pct : null))
  const gravando = usePalavraIA((s) => (s.fase === 'gravando' ? s.pct : null))
  const criando = useSonsIA((s) => s.criando)
  const pct = useSonsIA((s) => s.pct)
  if (separando != null) return { txt: 'A IA está separando a sua voz…', curto: 'Separando a voz…', pct: separando }
  if (gravando != null) return { txt: 'A IA está regravando a palavra…', curto: 'Regravando…', pct: gravando }
  if (criando === 'trilha') return { txt: 'A IA está compondo a sua trilha…', curto: 'Compondo a trilha…', pct }
  if (criando) return { txt: 'A IA está criando o efeito…', curto: 'Criando o efeito…', pct }
  return null
}
