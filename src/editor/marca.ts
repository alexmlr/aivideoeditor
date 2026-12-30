// A marca da pessoa (Configurações → Minha marca): o logo e as cores dele. Fica neste navegador e já vem pronta onde o editor pede cores: na
// abertura, nas legendas, nos textos dos motions, na criação de templates e na edição do vídeo todo.
import { create } from 'zustand'

export interface Marca {
  /** O logo em tamanho pequeno (data URL); '' = nenhum. */
  logo: string
  cores: string[]
}
/** Quantas cores a marca tem, no máximo. */
export const MAX_MARCA = 6
const CHAVE = 'edv-marca'
const VAZIA: Marca = { logo: '', cores: [] }
const HEX = /^#[0-9a-f]{6}$/i

export function lerMarca(txt: string | null): Marca {
  try {
    const g = JSON.parse(txt ?? 'null') as Partial<Marca> | null
    if (!g) return VAZIA
    return { logo: typeof g.logo === 'string' && g.logo.startsWith('data:image/') ? g.logo : '', cores: Array.isArray(g.cores) ? [...new Set(g.cores.filter((c) => typeof c === 'string' && HEX.test(c)).map((c) => c.toLowerCase()))].slice(0, MAX_MARCA) : [] }
  } catch {
    return VAZIA
  }
}
const guardada = () => {
  try {
    return localStorage.getItem(CHAVE)
  } catch {
    return null
  }
}
export const useMarca = create<Marca>(() => lerMarca(guardada()))
export const temMarca = (m: Marca) => !!m.logo || m.cores.length > 0

export function mudarMarca(m: Partial<Marca>) {
  useMarca.setState(m)
  const x = useMarca.getState()
  try {
    if (temMarca(x)) localStorage.setItem(CHAVE, JSON.stringify(x))
    else localStorage.removeItem(CHAVE)
  } catch {
    // (sem espaço no navegador: vale até fechar a página)
  }
}
if (typeof addEventListener !== 'undefined') addEventListener('storage', (e) => e.key === CHAVE && useMarca.setState(lerMarca(e.newValue)))


/** As cores da marca na frente das prontas, sem repetir. */
export function comMarca<T extends { c: string; dica: string }>(amostras: T[], cores: string[], max = 3): (T | { c: string; dica: string })[] {
  const novas = cores.slice(0, max).filter((c) => !amostras.some((a) => a.c.toLowerCase() === c))
  return novas.length ? [...novas.map((c) => ({ c, dica: 'Cor da sua marca' })), ...amostras] : amostras
}
