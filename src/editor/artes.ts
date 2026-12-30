// As aberturas (e os encerramentos) que a Zivo IA criou a partir da arte da pessoa: as cores, as letras, os elementos e o movimento de cada uma. Ficam
// neste navegador e servem para todos os projetos dela. A que vai para um vídeo leva a sua cópia: apagar uma daqui não mexe em nenhum projeto.
import { create } from 'zustand'
import { arteGuardada, comALogo, type ArteAbertura, type LogoArte } from '../core/arteAbertura'
import { ARTES_EXEMPLO } from '../core/artesExemplo'
import { IDS_FONTES } from './fontesMo'

const CHAVE = 'edv-aberturas'
/** Quantas ficam guardadas (passando disso, saem as mais antigas). */
const MAX = 48

function inicial(): { lista: ArteAbertura[] } {
  try {
    const j: unknown = JSON.parse(localStorage.getItem(CHAVE) || 'null')
    return { lista: Array.isArray(j) ? j.map((x) => arteGuardada(x, IDS_FONTES)).filter((a): a is ArteAbertura => !!a) : [] }
  } catch {
    return { lista: [] }
  }
}
/** As guardadas, da mais nova para a mais antiga. */
export const useArtes = create<{ lista: ArteAbertura[] }>(inicial)
const L = () => useArtes.getState().lista
function por(lista: ArteAbertura[]) {
  useArtes.setState({ lista })
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista))
  } catch {
    /* sem espaço ou navegação privada: vale até fechar a aba */
  }
}

/** Uma delas (ou um dos exemplos). null = foi apagada, ou o id é de um modelo pronto. */
export const arteDe = (id: string): ArteAbertura | null => L().find((a) => a.id === id) ?? ARTES_EXEMPLO.find((a) => a.id === id) ?? null
export const guardarArtes = (novas: ArteAbertura[]) => por([...novas, ...L().filter((a) => !novas.some((n) => n.id === a.id))].slice(0, MAX))
export const tirarArte = (id: string) => por(L().filter((a) => a.id !== id))
/** O que se troca à vontade numa já criada. */
export type MudaArte = Partial<Pick<ArteAbertura, 'arranjo' | 'revela' | 'cenario' | 'ritmo'>>
const trocar = (id: string, f: (a: ArteAbertura) => ArteAbertura) => por(L().map((a) => (a.id === id ? f(a) : a)))
export const mudarArte = (id: string, p: MudaArte) => trocar(id, (a) => ({ ...a, ...p }))
/** Põe a logo da pessoa numa já criada, ou tira (null). */
export const porLogo = (id: string, logo: LogoArte | null) => trocar(id, (a) => comALogo(a, logo))
export const comNome = (a: ArteAbertura, n: string): ArteAbertura => ({ ...a, kit: { ...a.kit, n: n.trim().slice(0, 28) || a.kit.n } })
export const renomearArte = (id: string, n: string) => trocar(id, (a) => comNome(a, n))
