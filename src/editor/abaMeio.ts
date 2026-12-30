// A aba aberta na coluna do meio da etapa das mídias. Fica fora das telas: quem só muda de aba (a linha do tempo, o roteiro, a edição
// do vídeo todo) não precisa carregá-las.
import { create } from 'zustand'

export type AbaMeio = 'midias' | 'efeitos' | 'intro' | 'motion' | 'sons' | 'legendas'
/**
 * sub = a parte da aba Motion Graphics: kits (os templates, que abre primeiro), criar (um template novo, com a IA) ou ia (os motions com a IA).
 * antes = a aba em que a pessoa estava quando um clique na linha do tempo abriu o Controle de Efeitos: o "Concluir" do motion volta para ela.
 */
export const useAbaMeio = create<{ aba: AbaMeio; sub: 'kits' | 'criar' | 'ia'; antes: AbaMeio | null }>(() => ({ aba: 'midias', sub: 'kits', antes: null }))
/** Abre a parte em que a IA cria um template novo. */
export const irCriar = () => useAbaMeio.setState({ aba: 'motion', sub: 'criar' })
/** Abre o Controle de Efeitos: ele mostra os controles do que está escolhido na linha do tempo. */
export const abrirControle = () => useAbaMeio.setState((s) => (s.aba === 'efeitos' ? s : { aba: 'efeitos', antes: s.aba }))
/** Volta para a aba de antes dele (sem uma, continua nele). */
export const sairDoControle = () => useAbaMeio.setState((s) => (s.aba === 'efeitos' && s.antes ? { aba: s.antes, antes: null } : s))
