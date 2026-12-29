// Como as legendas saem na exportação. As animadas vão desenhadas no vídeo, como na prévia (um .mov transparente no Premiere e no DaVinci; no
// MP4, já na imagem). As sem animação saem em arquivos de texto (.srt e .vtt). A pessoa pode trocar, e o que ela escolhe para cada tipo fica
// guardado no navegador.
import { create } from 'zustand'
import { mudarLegendas, semAnimacao, useLegendas, type EstiloLeg } from './legendas'
import { useEditor } from './store'

export type ModoLegenda = 'video' | 'arquivo'

const PREF = 'edv-exp-legendas'
const tipoDe = (e: EstiloLeg) => (semAnimacao(e) ? 'simples' : 'animada')
type Escolhas = Record<ReturnType<typeof tipoDe>, ModoLegenda>
const PADRAO: Escolhas = { animada: 'video', simples: 'arquivo' }
function ler(): Escolhas {
  try {
    const v = JSON.parse(localStorage.getItem(PREF) || '{}')
    const um = (k: keyof Escolhas) => (v?.[k] === 'video' || v?.[k] === 'arquivo' ? v[k] : PADRAO[k])
    return { animada: um('animada'), simples: um('simples') }
  } catch {
    return PADRAO
  }
}
const useEscolhas = create<Escolhas>(ler)
/** null = o vídeo sai sem legenda. */
export function escolherModoLegenda(modo: ModoLegenda | null) {
  mudarLegendas({ on: !!modo })
  if (!modo) return
  useEscolhas.setState({ [tipoDe(useLegendas.getState().estilo)]: modo })
  try {
    localStorage.setItem(PREF, JSON.stringify(useEscolhas.getState()))
  } catch {
    /* sem localStorage: só não lembra */
  }
}
const comTexto = () => useEditor.getState().items.some((x) => x.type === 'row' && !x.cut && !!x.words?.length)
/** O roteiro tem falas com texto (sem elas, não há legenda). */
export const useTemTexto = () => useEditor(comTexto)
/** Como as legendas saem na exportação (null = desligadas, ou o roteiro não tem texto). */
export function useModoLegenda(): ModoLegenda | null {
  const { on, estilo } = useLegendas()
  const escolhas = useEscolhas()
  const tem = useTemTexto()
  return on && tem ? escolhas[tipoDe(estilo)] : null
}
export function modoLegendaAgora(): ModoLegenda | null {
  const { on, estilo } = useLegendas.getState()
  return on && comTexto() ? useEscolhas.getState()[tipoDe(estilo)] : null
}
