// A exportação em curso e o resultado da última: a do vídeo inteiro (o MP4 e o projeto) e a dos vídeos curtos. Fica fora do componente: sair
// da Finalização no meio não perde nada, e a barra do alto (EditorShell) mostra o andamento em qualquer etapa. É uma de cada vez: as duas
// usam a máquina toda.
import { create } from 'zustand'
import { renderizarClipe } from '../exportar/clipe'
import { exportarProjeto, slug, type Passo, type Progresso, type ResultadoExportacao } from '../exportar/exportar'
import { permitir, salvarCaminho } from '../exportar/pasta'
import { naPasta, nosDownloads } from '../exportar/saida'
import { nomeExportacao } from '../core/plano'
import { limitesAgora, useClipes } from './clipes'
import { avisarSistema, comecarDownload, entregar, ritmo } from './downloads'
import { useMotion } from './motionEstado'
import type { ModoLegenda } from './modoLegenda'
import { registrarEtapa } from './registroUso'
import { manterAcordado } from './relogio'
import { useEditor } from './store'

/** Um vídeo curto pronto. */
export interface ClipeExportado {
  id: string
  nome: string
  bytes: number
  ler: () => Promise<Blob | null>
}
interface Exporta {
  /** O que está sendo feito: o vídeo, ou os vídeos curtos. */
  de: 'video' | 'clipes'
  prog: Progresso | null
  passos: Passo[]
  /** Quanto falta (s). */
  falta: number | null
  erro: string
  res: ResultadoExportacao | null
  /** A pasta onde foi gravado (null = nos Downloads). */
  pasta: FileSystemDirectoryHandle | null
  /** Os vídeos curtos que já saíram, e o que está saindo agora (0 a 1). */
  clipes: ClipeExportado[]
  clipe: { id: string; pct: number } | null
  /** O vídeo exportado (useEditor.token): num vídeo novo, o resultado do anterior não aparece. */
  token: number
  /** O vídeo que já saiu ao menos uma vez (useEditor.token): a etapa fica marcada como feita. */
  saiu: number
}
const VAZIO: Exporta = { de: 'video', prog: null, passos: [], falta: null, erro: '', res: null, pasta: null, clipes: [], clipe: null, token: -1, saiu: -1 }
export const useExporta = create<Exporta>(() => VAZIO)
const EST = useExporta.getState

/** Exportando agora? */
export const exportando = (s: Exporta) => !!s.prog && s.prog.pct < 1 && !s.erro

let parar = false
export const pararExportacao = () => {
  parar = true
}
/** Tira da tela o resultado (ou o erro) da última. Os vídeos curtos que já saíram continuam marcados. */
export const limparExportacao = (erro = '') => useExporta.setState((s) => ({ ...VAZIO, saiu: s.saiu, clipes: s.token === useEditor.getState().token ? s.clipes : [], erro, token: useEditor.getState().token }))

const CANCELADO = 'Cancelado.'
/** Faz uma exportação sem deixar a página fechar nem o computador parar no meio. */
async function comGuarda(faz: (prog: (p: Progresso) => void) => Promise<void>) {
  parar = false
  const segura = (e: BeforeUnloadEvent) => e.preventDefault()
  addEventListener('beforeunload', segura)
  const dormir = manterAcordado()
  let ultimo = 0
  const falta = ritmo()
  const trecho = (txt = '') => txt.replace(/\d+%$/, '')
  const prog = (p: Progresso) => {
    // (vem um aviso por quadro, e cada um redesenha a tela: dentro do mesmo trecho passam uns dez por segundo)
    const agora = performance.now()
    const antes = EST().prog
    if (p.pct < 1 && agora - ultimo < 100 && trecho(p.txt) === trecho(antes?.txt) && p.passo === antes?.passo) return
    ultimo = agora
    useExporta.setState({ prog: p, falta: falta(p.pct) })
  }
  prog({ txt: 'Começando…', pct: 0, passo: '' })
  try {
    await faz(prog)
  } catch (e) {
    const erro = String((e as Error).message || e)
    // (quem cancelou sabe: a tela só volta a como estava)
    useExporta.setState(erro === CANCELADO ? { prog: null, passos: [], falta: null, clipe: null } : { erro, clipe: null })
  } finally {
    removeEventListener('beforeunload', segura)
    dormir()
  }
}
const conferirPasta = async (pasta: FileSystemDirectoryHandle | null) => {
  if (pasta && !(await permitir(pasta, true))) throw new Error('O navegador não deu permissão para gravar na pasta.')
}

export interface PedidoExportar {
  /** Sem a pasta, o vídeo vai para os Downloads. */
  pasta: FileSystemDirectoryHandle | null
  /** Onde ela fica no computador (para os links do XML). */
  caminho: string
  xml: boolean
  mp4: boolean
  legendas: ModoLegenda | null
  /** null = a voz gravada; o código de um idioma = a dublada. */
  vozes: (string | null)[]
}
/** Exporta o vídeo: grava na pasta (ou nos Downloads) o que foi pedido. */
export async function exportarTudo(o: PedidoExportar) {
  if (exportando(EST())) return
  limparExportacao()
  await comGuarda(async (prog) => {
    await conferirPasta(o.pasta)
    if (o.xml && o.pasta) await salvarCaminho(o.pasta, o.caminho)
    const res = await exportarProjeto({
      ...o, somOn: useMotion.getState().somOn, prog,
      passos: (passos) => useExporta.setState({ passos }),
      parar: () => parar,
      cancelar: pararExportacao,
    })
    useExporta.setState((s) => ({ res, pasta: o.pasta, saiu: s.token }))
    // (o XML está na pasta; uma cópia vai para os Downloads)
    for (const p of res.projetos) entregar(new Blob([p.xml], { type: 'application/xml' }), p.nome)
    // registro de uso (quem chega até a exportação)
    if (res.projetos.length) registrarEtapa('xml')
    if (res.videos.length) registrarEtapa('mp4')
    const [v] = res.videos
    avisarSistema(v ? 'Seu vídeo está pronto' : 'Seu projeto está pronto', (v ?? res.projetos[0]).nome + ' está em ' + (o.pasta?.name ?? 'Downloads'))
  })
}

/** Exporta os vídeos curtos marcados, um arquivo de cada. */
export async function exportarClipes(ids: string[], pasta: FileSystemDirectoryHandle | null) {
  if (exportando(EST())) return
  const { lista, seguir, legendas, gancho } = useClipes.getState()
  const quais = lista.flatMap((c, i) => {
    const lim = ids.includes(c.id) ? limitesAgora(c) : null
    return lim ? [{ c, lim, n: i + 1 }] : []
  })
  if (!quais.length) return
  const token = useEditor.getState().token
  useExporta.setState((s) => ({ ...VAZIO, saiu: s.saiu, de: 'clipes', pasta, token, res: s.token === token ? s.res : null, clipes: s.token === token ? s.clipes.filter((x) => !ids.includes(x.id)) : [], passos: quais.map(({ c }) => ({ id: c.id, n: c.titulo })) }))
  await comGuarda(async (prog) => {
    await conferirPasta(pasta)
    const saida = pasta ? naPasta(pasta) : nosDownloads()
    const nome = nomeExportacao(useEditor.getState().fontes)
    const soma = quais.reduce((a, { lim }) => a + lim[1] - lim[0], 0)
    let ja = 0
    for (const [i, { c, lim, n }] of quais.entries()) {
      const dur = lim[1] - lim[0]
      const arq = nome + '_corte_' + n + (slug(c.titulo) ? '_' + slug(c.titulo) : '') + '.mp4'
      const naLista = comecarDownload({ nome: arq, pasta: pasta ? pasta.name + '/reels' : '', parar: pararExportacao })
      const g = await saida.abrir('reels/' + arq)
      try {
        await renderizarClipe({
          clipe: c, lim, jeito: { seguir, legendas, gancho }, somOn: useMotion.getState().somOn, destino: g.destino,
          prog: (p) => {
            naLista.andar(p)
            useExporta.setState({ clipe: { id: c.id, pct: p } })
            prog({ txt: 'Corte ' + (i + 1) + ' de ' + quais.length + '… ' + Math.round(p * 100) + '%', pct: Math.min(0.995, (ja + p * dur) / soma), passo: c.id })
          },
          parar: () => parar,
        })
      } catch (e) {
        await g.desistir()
        const erro = String((e as Error).message || e)
        if (erro === CANCELADO) naLista.largar()
        else naLista.falhar(erro)
        throw e
      }
      const f = await g.pronto()
      const ler = async () => f
      naLista.pronto({ bytes: f.size, ler })
      useExporta.setState((s) => ({ clipes: [...s.clipes, { id: c.id, nome: arq, bytes: f.size, ler }] }))
      ja += dur
    }
    useExporta.setState({ prog: { txt: 'Pronto', pct: 1, passo: '' }, clipe: null, falta: null })
    registrarEtapa('mp4')
    avisarSistema(quais.length > 1 ? 'Seus vídeos curtos estão prontos' : 'Seu vídeo curto está pronto', 'Em ' + (pasta?.name ?? 'Downloads'))
  })
}
