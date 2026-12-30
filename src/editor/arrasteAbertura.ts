// Arrastar para a abertura (ou o encerramento) na linha do tempo: um modelo, uma transição, um som ou uma mídia da aba Aberturas, uma mídia de
// Minhas mídias ou um arquivo do computador. Enquanto algo assim anda, os lugares que o recebem se acendem; soltar já muda o vídeo.
import { useEffect, useState, type DragEvent, type HTMLAttributes } from 'react'
import { create } from 'zustand'
import type { LadoVinheta } from '../core/vinheta'
import { limparPool } from './insercaoPool'
import { idsArrastados, usePool } from './pool'
import { usarMeuSom, useSomIntro } from './somIntro'
import { guardarNasIntros, inserirVinheta, noVideo, useIntro, usarNaVinheta } from './vinhetas'

export interface Levado {
  /** O que ele muda na abertura. */
  o: 'imagem' | 'transicao' | 'som'
  /** O lado em que serve (um modelo é da abertura ou do encerramento); sem ele, nos dois. */
  lado?: LadoVinheta
  soltar: (lado: LadoVinheta, dt: DataTransfer) => void
}
export const useLevado = create<{ x: Levado | null }>(() => ({ x: null }))
const larga = () => useLevado.setState({ x: null })

/** O que pôr num cartão para ele poder ser levado até a linha do tempo. */
export const arrastavel = (x: Levado): HTMLAttributes<HTMLElement> => ({
  draggable: true,
  onDragStart: (e) => {
    e.dataTransfer.setData('application/x-ed-abertura', x.o)
    e.dataTransfer.effectAllowed = 'copy'
    // (mudar a tela já no começo do arraste faz o navegador desistir dele)
    setTimeout(() => {
      useLevado.setState({ x })
      // com zoom, a linha do tempo pode estar longe: o lugar vem para a vista
      document.querySelector('.tline :is(.vib,.tconv).' + (x.lado ?? 'abre'))?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' })
    })
  },
  onDragEnd: larga,
})

const DA_POOL: Levado = { o: 'imagem', soltar: (lado, dt) => usarNaVinheta(lado, idsArrastados(dt)[0] ?? '') }
// (enquanto o arquivo é lido, a aba mostra o andamento; se ele não servir, o motivo)
const IMAGEM_DO_PC: Levado = {
  o: 'imagem',
  soltar: async (lado, dt) => {
    useIntro.setState({ fonte: 'arquivo', aba: 'arquivo' })
    const [m] = await guardarNasIntros([...dt.files].slice(0, 1))
    if (m) usarNaVinheta(lado, m.id)
  },
}
const SOM_DO_PC: Levado = {
  o: 'som',
  soltar: async (lado, dt) => {
    useSomIntro.setState({ erroArq: '' })
    await usarMeuSom(lado, dt.files[0])
    if (noVideo(lado) || useSomIntro.getState().erroArq) return
    inserirVinheta(lado)
    useIntro.setState({ parte: 'som' })
  },
}

/** Um lugar que recebe o que vem: `x` = o que está vindo e serve aqui, `em` = já está em cima, `outro` = o que está vindo não é daqui. */
export function useLugar(lado: LadoVinheta, aoSoltar: (o: Levado['o']) => void): { x: Levado | null; em: boolean; outro: boolean; alvo: HTMLAttributes<HTMLElement> } {
  const daqui = useLevado((s) => s.x)
  const midia = usePool((s) => !!s.arrastando)
  const [em, setEm] = useState(false)
  const vem = daqui ?? (midia ? DA_POOL : null)
  const x = vem && (vem.lado ?? lado) === lado ? vem : null
  const alvo = x && {
    onDragOver: (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      e.dataTransfer.dropEffect = 'copy'
      setEm(true)
    },
    onDragLeave: (e: DragEvent) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setEm(false)
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setEm(false)
      x.soltar(lado, e.dataTransfer)
      aoSoltar(x.o)
      larga()
      limparPool()
      usePool.setState({ arrastando: null })
    },
  }
  return { x, em: !!x && em, outro: !!vem && !x, alvo: alvo ?? {} }
}

/** Um arquivo do computador passando por cima da página também acende os lugares. Solto onde ninguém o recebe, ele não tira a pessoa do
 *  editor: sem isto, o navegador abriria o arquivo no lugar da página. */
export function useArquivosNoAr() {
  useEffect(() => {
    let some: ReturnType<typeof setTimeout> | undefined
    // (uma imagem da própria página também diz que é arquivo, mas vem com o endereço dela)
    const doPC = (e: globalThis.DragEvent) => !!e.dataTransfer?.types.includes('Files') && !e.dataTransfer.types.includes('text/uri-list')
    const acaba = () => {
      clearTimeout(some)
      const { x } = useLevado.getState()
      if (x === IMAGEM_DO_PC || x === SOM_DO_PC) larga()
    }
    const passa = (e: globalThis.DragEvent) => {
      if (!doPC(e)) return
      const x = e.dataTransfer!.items[0]?.type.startsWith('audio/') ? SOM_DO_PC : IMAGEM_DO_PC
      if (useLevado.getState().x !== x) useLevado.setState({ x })
      // saiu da janela: não chega aviso nenhum, os avisos só param
      clearTimeout(some)
      some = setTimeout(acaba, 600)
    }
    const ninguem = (e: globalThis.DragEvent) => {
      if (!doPC(e) || e.defaultPrevented) return
      e.preventDefault()
      e.dataTransfer!.dropEffect = 'none'
    }
    const cai = (e: globalThis.DragEvent) => {
      ninguem(e)
      acaba()
    }
    // (na ida, antes de todos; na volta, só se ninguém o recebeu)
    addEventListener('dragover', passa, true)
    addEventListener('dragover', ninguem)
    addEventListener('drop', cai)
    return () => {
      acaba()
      removeEventListener('dragover', passa, true)
      removeEventListener('dragover', ninguem)
      removeEventListener('drop', cai)
    }
  }, [])
}
