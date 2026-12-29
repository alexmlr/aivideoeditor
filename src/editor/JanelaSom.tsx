// A janela de um som da linha do tempo, em Mídias e Motion Graphics: a trilha sonora (trocar, usar uma música do computador ou
// criar com IA, e o volume) ou um efeito. Os controles são os de "Trilha e efeitos", do Tratamento de áudio. Abre acima do
// ponteiro e continua aberta enquanto o vídeo toca.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { IconeIA } from './IconeIA'
import { porEfeito, TIPOS_MUSICA, tirarSom, usarMinhaMusica, useSonsIA } from './sonsIA'
import { useCriados } from './sonsVideo'
import { useEditor } from './store'
import { CriarTrilha, Trilhas, VolumeSom } from './TrilhaEfeitos'
import { topoAcima } from './Transicoes'
import './painelVoz.css'
import './janelaSom.css'

const LARG = 470
const useJanelaSom = create<{ id: string; x: number; y: number } | null>(() => null)
/** Abre a janela do som ('trilha' ou o id do efeito) acima do ponto (x, y). */
export function abrirJanelaSom(id: string, x: number, y: number) {
  useSonsIA.setState({ sel: id, aba: id === 'trilha' ? 'trilha' : 'efeito', outro: false, erro: '' })
  useJanelaSom.setState({ id, x, y }, true)
}
const fechar = () => useJanelaSom.setState(null, true)

export function JanelaSom() {
  const j = useJanelaSom()
  const ref = useRef<HTMLDivElement>(null)
  const { outro, criando } = useSonsIA()
  const som = useEditor((s) => s.sons.find((x) => x.id === j?.id))
  // o som sai (Delete, desfazer): a janela do efeito não tem mais do que falar
  const sumiu = !!j && j.id !== 'trilha' && !som
  // abre acima do ponto, e a borda de baixo fica no lugar quando o conteúdo muda de altura
  useLayoutEffect(() => {
    if (ref.current && j) ref.current.style.top = topoAcima(j.y, ref.current.offsetHeight, 16) + 'px'
  })
  useEffect(() => {
    if (!j) return
    // (tocar o vídeo com ela aberta: dá para ouvir o que mudou)
    const fora = (e: PointerEvent) => !(e.target as HTMLElement).closest('.trsom, .transport, .tsons') && fechar()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
    }
  }, [j])
  useEffect(() => {
    if (sumiu) fechar()
  }, [sumiu])
  // saindo da etapa, ela fecha
  useEffect(() => fechar, [])
  if (!j || sumiu) return null
  const trilha = j.id === 'trilha'
  const criar = trilha && (outro || criando === 'trilha')
  const titulo = criar ? 'Criar trilha com Zivo IA' : trilha ? 'Trilha sonora' : som!.nome
  return createPortal(
    <div ref={ref} className={'trpainel trsom ' + (criar ? 'pr-api' : 'pr-local')} role="dialog" aria-label={titulo} style={{ left: Math.min(Math.max(8, j.x - LARG / 2), innerWidth - LARG - 8), top: j.y, width: LARG }}>
      <div className="trtopo">
        {criar && !criando && (
          <button type="button" className="trx" aria-label="Voltar" title="Voltar" onClick={() => useSonsIA.setState({ outro: false, erro: '' })}>
            <Traco d="M14.5 6l-6 6 6 6" />
          </button>
        )}
        <b>{titulo}</b>
        <BotaoFechar aoClicar={fechar} />
      </div>
      {criar ? <CriarTrilha /> : trilha ? <TrilhaDoVideo /> : <VolumeSom tipo="efeito" s={som} />}
      {!criar && (som || !trilha) && (
        <footer className="trpe">
          <button type="button" className="trremover" onClick={() => tirarSom(j.id)}>
            <Traco d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
            {trilha ? 'Remover trilha' : 'Remover efeito'}
          </button>
          {!trilha && (
            <button type="button" title="O mesmo efeito outra vez, onde a agulha está: não custa" onClick={() => porEfeito(som!.som)}>
              Repetir na agulha
            </button>
          )}
          <button type="button" className="trok" onClick={fechar}>
            Pronto
          </button>
        </footer>
      )}
    </div>,
    document.body,
  )
}

/** As músicas deste vídeo com o volume da escolhida e de onde vem mais uma: do computador ou da IA. */
function TrilhaDoVideo() {
  const tem = useCriados((s) => s.lista.some((c) => c.tipo === 'trilha'))
  const { lendo, erro } = useSonsIA()
  const arq = useRef<HTMLInputElement>(null)
  return (
    <>
      {tem && <Trilhas />}
      <div className={'somde' + (tem ? ' mais' : '')}>
        <button type="button" className="pr-local" disabled={lendo} onClick={() => arq.current!.click()}>
          <Traco d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
          <b>{lendo ? 'Lendo a música…' : tem ? 'Usar outra música' : 'Usar minha música'}</b>
          <small>MP3, WAV, M4A… do seu computador</small>
        </button>
        <button type="button" className="pr-api" disabled={lendo} onClick={() => useSonsIA.setState({ aba: 'trilha', outro: true, erro: '' })}>
          <IconeIA />
          <b>Criar com Zivo IA</b>
          <small>Uma música no clima que você escolher</small>
        </button>
        <input
          ref={arq}
          type="file"
          accept={TIPOS_MUSICA}
          hidden
          onChange={(e) => {
            const a = e.target.files?.[0]
            e.target.value = ''
            if (a) void usarMinhaMusica(a)
          }}
        />
      </div>
      {erro && (
        <p className="vzerro" role="alert">
          {erro}
        </p>
      )}
    </>
  )
}
