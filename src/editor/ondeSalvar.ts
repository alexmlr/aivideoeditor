// Onde a pessoa quer que os arquivos fiquem: na pasta do projeto (que o navegador lembra) ou nos Downloads. O navegador não diz em que lugar do
// computador a pasta fica, e o projeto do Premiere e do DaVinci precisa saber: o caminho vem preenchido quando dá para descobrir
// (exportar/pasta.ts) e pode ser corrigido.
import { create } from 'zustand'
import { caminhoDaPasta, conferirCaminho, escolherPasta, limparCaminho, pastaSalva, salvarCaminho, temPastas, type CaminhoAchado } from '../exportar/pasta'
import { temDownloads } from '../exportar/saida'

interface Estado {
  /** null = nenhuma escolhida. */
  pasta: FileSystemDirectoryHandle | null
  caminho: string
  /** De onde veio o caminho: preenchido pelo app (certo ou só sugerido) ou digitado (''). */
  como: CaminhoAchado['como']
  /** Vai para os Downloads, mesmo com uma pasta escolhida. */
  downloads: boolean
  erro: string
}
const PREF = 'edv-exp-onde'
const lembrado = () => {
  try {
    return localStorage.getItem(PREF) === 'downloads'
  } catch {
    return false
  }
}
export const useOnde = create<Estado>(() => ({ pasta: null, caminho: '', como: '', downloads: lembrado(), erro: '' }))
const EST = useOnde.getState

async function usar(pasta: FileSystemDirectoryHandle) {
  const { c, como } = await caminhoDaPasta(pasta)
  useOnde.setState({ pasta, caminho: c, como, erro: '' })
}
let lendo: Promise<void> | null = null
/** A pasta da última vez. */
export const lembrarPasta = () => (lendo ??= pastaSalva().then((h) => (h && !EST().pasta ? usar(h) : undefined)))

export function irParaDownloads(downloads: boolean) {
  useOnde.setState({ downloads })
  try {
    localStorage.setItem(PREF, downloads ? 'downloads' : 'pasta')
  } catch {
    /* sem localStorage: só não lembra */
  }
}
/** Abre a escolha da pasta. false = a pessoa desistiu. */
export async function trocarPasta(): Promise<boolean> {
  try {
    const h = await escolherPasta()
    if (!h) return false
    await usar(h)
    irParaDownloads(false)
    return true
  } catch (e) {
    useOnde.setState({ erro: 'Não deu para abrir a pasta: ' + ((e as Error).message || e) })
    return false
  }
}
export function mudarCaminho(caminho: string) {
  useOnde.setState({ caminho, como: '' })
  const { pasta } = EST()
  const c = limparCaminho(caminho)
  if (pasta && !conferirCaminho(c, pasta.name)) void salvarCaminho(pasta, c)
}
/** O que há de errado com o caminho ('' = nada). */
export const problemaDoCaminho = ({ pasta, caminho }: Pick<Estado, 'pasta' | 'caminho'>) => (pasta ? conferirCaminho(limparCaminho(caminho), pasta.name) : '')
/** Para onde vão os arquivos agora: a pasta, ou null = os Downloads. */
export const destinoAgora = () => (EST().downloads && temDownloads() ? null : EST().pasta)
export const useDestino = () => {
  const { pasta, downloads } = useOnde()
  return downloads && temDownloads() ? null : pasta
}
/** Este navegador consegue exportar? */
export const podeExportar = () => temPastas() || temDownloads()
