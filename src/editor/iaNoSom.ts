// A IA trabalhando no som do vídeo agora. Na voz, a linha do tempo e o botão "Melhorar com Zivo IA" mostram o andamento; na trilha e nos
// efeitos, a barra do alto.
import { usePalavraIA } from './palavraIA'
import { useSonsIA } from './sonsIA'
import { useVozIA } from './vozIA'

export function useIaNoSom(): { txt: string; curto: string; pct: number } | null {
  const separando = useVozIA((s) => (s.fase === 'enviando' ? s.pct : null))
  const gravando = usePalavraIA((s) => (s.fase === 'gravando' ? s.pct : null))
  if (separando != null) return { txt: 'A Zivo IA está separando a sua voz…', curto: 'Separando a voz…', pct: separando }
  if (gravando != null) return { txt: 'A Zivo IA está regravando a palavra…', curto: 'Regravando…', pct: gravando }
  return null
}
export function useBarraSons(): { txt: string; pct: number } | null {
  const criando = useSonsIA((s) => s.criando)
  const pct = useSonsIA((s) => s.pct)
  if (!criando) return null
  return { txt: criando === 'trilha' ? 'A Zivo IA está compondo a sua trilha…' : 'A Zivo IA está criando o efeito…', pct }
}
