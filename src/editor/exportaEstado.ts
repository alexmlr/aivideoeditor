// A exportação em curso e o resultado da última. Fica fora do componente: sair da Finalização no meio não perde nada, e a barra
// do alto (EditorShell) mostra o andamento em qualquer etapa.
import { create } from 'zustand'
import { exportarProjeto, type Progresso, type ResultadoExportacao } from '../exportar/exportar'
import { permitir, salvarCaminho } from '../exportar/pasta'
import { useMotion } from './motionEstado'
import { registrarEtapa } from './registroUso'
import { useEditor } from './store'

interface Exporta {
  prog: Progresso | null
  erro: string
  res: ResultadoExportacao | null
  /** O nome da pasta onde foi gravado. */
  pasta: string
  /** O vídeo exportado (useEditor.token): num vídeo novo, o resultado do anterior não aparece. */
  token: number
}
const VAZIO: Exporta = { prog: null, erro: '', res: null, pasta: '', token: -1 }
export const useExporta = create<Exporta>(() => VAZIO)

/** Exportando agora? */
export const exportando = (s: Exporta) => !!s.prog && s.prog.pct < 1 && !s.erro

let parar = false
export const pararExportacao = () => {
  parar = true
}
export const limparExportacao = (erro = '') => useExporta.setState({ ...VAZIO, erro, token: useEditor.getState().token })

/** Baixa o XML pelo navegador (além da cópia gravada na pasta do projeto). */
function baixar(xml: string, nome: string) {
  const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/** Grava na pasta o que foi pedido. `caminho` = onde ela fica no computador (para os links do XML). */
export async function exportarTudo(o: { pasta: FileSystemDirectoryHandle; caminho: string; xml: boolean; mp4: boolean }) {
  if (exportando(useExporta.getState())) return
  limparExportacao()
  parar = false
  // não deixa fechar a aba no meio
  const segura = (e: BeforeUnloadEvent) => e.preventDefault()
  addEventListener('beforeunload', segura)
  try {
    if (!(await permitir(o.pasta, true))) throw new Error('O navegador não deu permissão para gravar na pasta.')
    if (o.xml) await salvarCaminho(o.pasta, o.caminho)
    const mo = useMotion.getState()
    const prog = (p: Progresso) => useExporta.setState({ prog: p })
    prog({ txt: 'Começando…', pct: 0 })
    const res = await exportarProjeto({ ...o, estilo: mo.estilo, somOn: mo.somOn, prog, parar: () => parar })
    useExporta.setState({ res, pasta: o.pasta.name })
    if (res.xml && res.nomeXml) baixar(res.xml, res.nomeXml)
    // registro de uso (quem chega até a exportação)
    if (res.nomeXml) registrarEtapa('xml')
    if (res.nomeMp4) registrarEtapa('mp4')
  } catch (e) {
    useExporta.setState({ erro: String((e as Error).message || e) })
  } finally {
    removeEventListener('beforeunload', segura)
  }
}
