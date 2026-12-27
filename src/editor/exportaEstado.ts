// A exportação em curso e o resultado da última. Fica fora do componente: sair da Finalização no meio não perde nada, e a barra
// do alto (EditorShell) mostra o andamento em qualquer etapa.
import { create } from 'zustand'
import { exportarProjeto, type Progresso, type ResultadoExportacao } from '../exportar/exportar'
import { permitir, salvarCaminho } from '../exportar/pasta'
import { useMotion } from './motionEstado'
import type { ModoLegenda } from './SaidaLegendas'
import { registrarEtapa } from './registroUso'
import { manterAcordado } from './relogio'
import { useEditor } from './store'

interface Exporta {
  prog: Progresso | null
  erro: string
  res: ResultadoExportacao | null
  /** A pasta onde foi gravado. */
  pasta: FileSystemDirectoryHandle | null
  /** O vídeo exportado (useEditor.token): num vídeo novo, o resultado do anterior não aparece. */
  token: number
}
const VAZIO: Exporta = { prog: null, erro: '', res: null, pasta: null, token: -1 }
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
export async function exportarTudo(o: { pasta: FileSystemDirectoryHandle; caminho: string; xml: boolean; mp4: boolean; legendas: ModoLegenda | null }) {
  if (exportando(useExporta.getState())) return
  limparExportacao()
  parar = false
  // não deixa fechar a aba no meio
  const segura = (e: BeforeUnloadEvent) => e.preventDefault()
  addEventListener('beforeunload', segura)
  const dormir = manterAcordado()
  try {
    if (!(await permitir(o.pasta, true))) throw new Error('O navegador não deu permissão para gravar na pasta.')
    if (o.xml) await salvarCaminho(o.pasta, o.caminho)
    const mo = useMotion.getState()
    let ultimo = 0
    const trecho = (txt = '') => txt.replace(/\d+%$/, '')
    const prog = (p: Progresso) => {
      // (vem um aviso por quadro, e cada um redesenha a tela: dentro do mesmo trecho passam uns dez por segundo)
      const agora = performance.now()
      if (p.pct < 1 && agora - ultimo < 100 && trecho(p.txt) === trecho(useExporta.getState().prog?.txt)) return
      ultimo = agora
      useExporta.setState({ prog: p })
    }
    prog({ txt: 'Começando…', pct: 0 })
    const res = await exportarProjeto({ ...o, somOn: mo.somOn, prog, parar: () => parar })
    useExporta.setState({ res, pasta: o.pasta })
    if (res.xml && res.nomeXml) baixar(res.xml, res.nomeXml)
    // registro de uso (quem chega até a exportação)
    if (res.nomeXml) registrarEtapa('xml')
    if (res.nomeMp4) registrarEtapa('mp4')
  } catch (e) {
    useExporta.setState({ erro: String((e as Error).message || e) })
  } finally {
    removeEventListener('beforeunload', segura)
    dormir()
  }
}
