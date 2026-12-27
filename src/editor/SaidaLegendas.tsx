// Finalização, "O que exportar": como as legendas saem. As animadas vão por cima do vídeo, como na prévia (um .mov transparente no
// Premiere e no DaVinci; no MP4, já gravadas na imagem). As sem animação saem em arquivos de texto (.srt e .vtt). A pessoa pode
// trocar, e o que ela escolhe para cada tipo fica guardado no navegador.
import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { pesoDasLegendas } from '../exportar/exportar'
import { useTrechos } from './agora'
import { fmtTamanho } from './formato'
import { ESTILOS_LEG, mudarLegendas, semAnimacao, useLegendas, type EstiloLeg } from './legendas'
import { DemoLeg, useRelogioLeg } from './LegendasAnimadas'
import { baixarLegendas } from './legendasArquivo'
import { Escolha, type OpcaoEscolha } from './PecasMeio'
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
function escolher(e: EstiloLeg, modo: ModoLegenda) {
  useEscolhas.setState({ [tipoDe(e)]: modo })
  try {
    localStorage.setItem(PREF, JSON.stringify(useEscolhas.getState()))
  } catch {
    /* sem localStorage: só não lembra */
  }
}
/** Como as legendas saem na exportação (null = desligadas, ou o roteiro não tem texto). */
export function useModoLegenda(): ModoLegenda | null {
  const { on, estilo } = useLegendas()
  const escolhas = useEscolhas()
  const temTexto = useEditor((s) => s.items.some((x) => x.type === 'row' && !x.cut && !!x.words?.length))
  return on && temTexto ? escolhas[tipoDe(estilo)] : null
}

const MODOS: OpcaoEscolha<ModoLegenda>[] = [
  { id: 'video', n: 'Por cima do vídeo', dica: 'Como na prévia, com a animação', d: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM7 15h4M13.5 15H17' },
  { id: 'arquivo', n: 'Arquivo de texto', dica: '.srt e .vtt: só o texto, que continua editável', d: 'M7 3.5h6.5L19 9v9a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 18V6A2.5 2.5 0 0 1 7 3.5zM13 3.5V9.5h6M8.5 13h7M8.5 16.5h4.5' },
]

/** Quanto o .mov deve ocupar, refeito quando a legenda ou os cortes mudam. */
function usePeso(ligado: boolean): number {
  const cfg = useLegendas()
  const { items, ranges, edDur } = useTrechos()
  const motions = useEditor((s) => s.motions)
  const [peso, setPeso] = useState(0)
  useEffect(() => {
    if (!ligado) return
    let vale = true
    const id = setTimeout(() => pesoDasLegendas().then((b) => vale && setPeso(b), () => undefined), 150)
    return () => {
      vale = false
      clearTimeout(id)
    }
  }, [ligado, cfg, items, ranges, edDur, motions])
  return ligado ? peso : 0
}

export function SaidaLegendas({ modo, xml, mp4, parado }: { modo: ModoLegenda | null; xml: boolean; mp4: boolean; parado: boolean }) {
  const { on, estilo } = useLegendas()
  const thumb = useEditor((s) => s.fontes[0]?.thumb)
  const k = useRelogioLeg()
  const peso = usePeso(modo === 'video' && xml)
  const nome = ESTILOS_LEG.find((e) => e.id === estilo)!.n
  const tam = peso ? ' (cerca de ' + fmtTamanho(peso) + ')' : ''
  const diz = !on
    ? 'O vídeo sai sem elas'
    : !modo
      ? 'O roteiro ainda não tem falas com texto'
      : modo === 'arquivo'
        ? 'Um .srt e um .vtt na pasta, no tempo do vídeo editado. O texto continua editável.'
        : !xml && mp4
          ? 'Animadas como na prévia, já na imagem do MP4.'
          : 'Animadas como na prévia: no XML, um .mov transparente por cima do vídeo' + tam + (mp4 ? '; no MP4, já na imagem.' : '.')
  return (
    <div className={'expsaida expleg' + (on ? ' on' : '')} role="group" aria-label="Legendas">
      <span className="legdemow" style={{ backgroundImage: thumb ? `linear-gradient(rgba(8,10,20,.42),rgba(8,10,20,.62)),url("${thumb}")` : undefined }}>
        <DemoLeg estilo={estilo} k={on ? k : 0} />
      </span>
      <span>
        <b>Legendas{on && ': ' + nome}</b>
        <small>{diz}</small>
      </span>
      {modo && (
        <fieldset disabled={parado}>
          <Escolha rotulo="Como as legendas saem" opcoes={MODOS} atual={modo} escolher={(m) => escolher(estilo, m)} />
          <p>
            Baixar agora
            <button type="button" className="vzlink" title="Para o YouTube, o Premiere e o DaVinci" onClick={() => baixarLegendas('srt')}>
              .srt
            </button>
            <button type="button" className="vzlink" title="Para sites" onClick={() => baixarLegendas('vtt')}>
              .vtt
            </button>
          </p>
        </fieldset>
      )}
      <button type="button" role="switch" aria-checked={on} aria-label="Legendas no vídeo" title={on ? 'Tirar as legendas do vídeo' : 'Colocar as legendas no vídeo'} disabled={parado} onClick={() => mudarLegendas({ on: !on })}>
        <i className="vzchave" aria-hidden="true" />
      </button>
    </div>
  )
}
