// As preferências do editor (menu Configurações, no pé da lateral). Ficam neste navegador e valem em todos os projetos.
import { create } from 'zustand'

/** Os temas de cores: o tom do fundo, das placas e das linhas (tons.css). O que tem significado não muda com eles: o roxo continua sendo o que
 *  é da IA, e o azul, o que roda no computador. */
export const TONS = {
  aurora: 'Aurora',
  oceano: 'Oceano',
  floresta: 'Floresta',
  por: 'Pôr do sol',
  vinho: 'Vinho',
  cafe: 'Café',
  grafite: 'Grafite',
  puro: 'Contraste',
} as const
export type Tom = keyof typeof TONS

export interface Preferencias {
  tom: Tom
  /** Sem desfoque nem animações, para um computador mais lento. */
  leve: boolean
  /** Na linha do tempo, o que é arrastado gruda nas bordas ao passar perto. */
  ima: boolean
  /** Um toque quando um trabalho demorado acaba. */
  som: boolean
  /** Passar o mouse numa etapa ou num menu mostra como ele funciona (DicaZivo.tsx). */
  dicas: boolean
  /** As explicações: só a ação, ou com o Zivo, o mascote, que a mostra e fala. */
  guia: 'sem' | 'zivo'
  /** No roteiro, o play de uma fala toca só ela ou dali até o fim. */
  toca: 'fala' | 'fim'
}
export const PREF_PADRAO: Preferencias = { tom: 'aurora', leve: false, ima: true, som: false, dicas: true, guia: 'sem', toca: 'fala' }

const CHAVE = 'edv-preferencias'
/** O que está guardado, sem o que não existe mais (outra versão do editor). */
export function lerPreferencias(txt: string | null): Preferencias {
  let g: Partial<Preferencias> = {}
  try {
    g = (JSON.parse(txt ?? '{}') as Partial<Preferencias> | null) ?? {}
  } catch {
    // (ilegível: vale o padrão)
  }
  const liga = (k: 'leve' | 'ima' | 'som' | 'dicas') => (typeof g[k] === 'boolean' ? g[k] : PREF_PADRAO[k])
  return { tom: g.tom && Object.hasOwn(TONS, g.tom) ? g.tom : PREF_PADRAO.tom, leve: liga('leve'), ima: liga('ima'), som: liga('som'), dicas: liga('dicas'), guia: g.guia === 'zivo' ? 'zivo' : 'sem', toca: g.toca === 'fim' ? 'fim' : 'fala' }
}
const guardadas = () => {
  try {
    return localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}
export const usePref = create<Preferencias>(() => lerPreferencias(guardadas()))

/** O tema e o "mais leve" são do CSS: vão na raiz da página. */
function naPagina({ tom, leve }: Preferencias) {
  if (typeof document === 'undefined') return
  const r = document.documentElement
  if (tom === PREF_PADRAO.tom) delete r.dataset.tom
  else r.dataset.tom = tom
  if (leve) r.dataset.leve = ''
  else delete r.dataset.leve
}
naPagina(usePref.getState())
usePref.subscribe(naPagina)

export function mudarPref(p: Partial<Preferencias>) {
  usePref.setState(p)
  try {
    localStorage.setItem(CHAVE, JSON.stringify(usePref.getState()))
  } catch {
    // (sem espaço no navegador: vale até fechar a página)
  }
}
// outra aba do editor mudou: esta acompanha
if (typeof addEventListener !== 'undefined') addEventListener('storage', (e) => e.key === CHAVE && usePref.setState(lerPreferencias(e.newValue)))

/** A pessoa pediu menos movimento, no sistema ou aqui: o que é animado por código também fica parado. */
export const semMovimento = () => usePref.getState().leve || matchMedia('(prefers-reduced-motion:reduce)').matches
