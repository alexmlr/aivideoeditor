// A aba aberta na coluna do meio de "Mídias e Motion Graphics". Fica fora das telas: quem só muda de aba (a linha do tempo, o roteiro, a edição
// do vídeo todo) não precisa carregá-las.
import { create } from 'zustand'

export type AbaMeio = 'midias' | 'motion' | 'legendas' | 'intro'
/** sub = a parte da aba Motion graphics: kits (os templates, que abre primeiro) ou ia (a criação com a IA). */
export const useAbaMeio = create<{ aba: AbaMeio; sub: 'ia' | 'kits' }>(() => ({ aba: 'midias', sub: 'kits' }))
