// "Editar o vídeo todo com Zivo IA" (Upload): as portas de entrada e a janela, em três passos. Primeiro a pessoa escolhe a cara do vídeo
// (EstiloEdicao.tsx) ou, pela outra porta, um vídeo já editado que serve de modelo (ModeloEdicao.tsx); depois confere o plano que a IA montou e
// conversa com ela (PlanoEdicao.tsx); por fim, assiste. Editando, a janela dá lugar a um painel pequeno no canto (PainelEdicao.tsx). O que vai
// e volta da IA é com o conversaIA.ts.
import { useEffect, useLayoutEffect, useRef, type DragEvent } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import type { IdDica } from './dicas'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { abrirConversa, fecharConversa, limparEscolhas, recomecar, useConversa, useModeloNoUpload } from './conversaIA'
import { definirIr, useEdicao } from './editarTudo'
import { escolheuAlgo } from './escolhasIA'
import { EstiloEdicao } from './EstiloEdicao'
import { fmtTempo } from './formato'
import { definirConta } from './gastoEdicao'
import { IconeIA } from './IconeIA'
import { IC_CERTO } from './iconesEdicao'
import { IconeVidro, type IdVidro } from './IconesVidro'
import { ModeloEdicao } from './ModeloEdicao'
import { useMoeda } from './moeda'
import { PainelEdicao } from './PainelEdicao'
import { botaoDaParte, fecharParte, PainelEscolha } from './PainelEscolha'
import { PlanoEdicao } from './PlanoEdicao'
import { TUDO_DO_MODELO, type Segue } from './seguirModelo'
import { ehVertical, useEditor } from './store'
import { useVideoModelo } from './videoModelo'
import { FaltaVideo } from './VideosEdicao'
import './chatEdicao.css'

// ---------- as portas de entrada ----------

/** No Upload, embaixo do roteiro: os dois jeitos de a IA editar tudo. */
export const ChamadaEdicao = () => (
  <div className="chchama pr-api">
    <Porta k="tudo" nome="Editar o vídeo todo automaticamente com Zivo IA" txt="Você escolhe o estilo, ela faz o resto" principal aoClicar={() => abrirConversa()} />
    <Porta k="modelo" nome="Editar com base em um vídeo já editado" txt="Ela edita o seu no mesmo estilo" aoClicar={() => abrirConversa(true)} />
  </div>
)
function Porta({ k, nome, txt, principal, aoClicar }: { k: IdVidro & IdDica; nome: string; txt: string; principal?: boolean; aoClicar: () => void }) {
  return (
    <button type="button" className={'chporta' + (principal ? ' principal anelvivo' : '')} data-zivo={k} onClick={aoClicar}>
      <span>
        <i>
          <IconeVidro k={k} />
        </i>
        <span>
          <b>{nome}</b>
          <small>{txt}</small>
        </span>
      </span>
    </button>
  )
}
/** Na lateral, em qualquer etapa: de volta à conversa que já começou. */
export function VoltarConversa() {
  const tem = useConversa((s) => s.msgs.length > 0)
  if (!tem) return null
  return (
    <button type="button" className="chvolta pr-api" data-dica="Conversa com a Zivo IA" onClick={() => abrirConversa()}>
      <IconeIA />
      <span>Conversa com a Zivo IA</span>
    </button>
  )
}

/** Fica por cima de todas as etapas: a edição passa por elas. */
export function ChatEdicao() {
  const aberta = useConversa((s) => s.aberta)
  const painel = useConversa((s) => s.painel)
  const nav = useNavigate()
  const { admin, usuario, porDolar } = useMoeda(aberta)
  useEffect(() => definirIr((rota) => void nav(rota)), [nav])
  useEffect(() => {
    if (aberta) definirConta({ admin, usuario, porDolar })
  }, [aberta, admin, usuario, porDolar])
  return !aberta ? null : painel ? <PainelEdicao /> : <Janela />
}

// ---------- a janela ----------

function Janela() {
  const ref = useRef<HTMLDialogElement>(null)
  const pede = useConversa((s) => s.pedeModelo)
  // (o vídeo do Upload virou o modelo: falta o que vai ser editado, e é lá que se escolhe)
  const semGravacao = useModeloNoUpload()
  const noModelo = useConversa((s) => s.noModelo) || semGravacao
  const temMsgs = useConversa((s) => s.msgs.length > 0)
  const temVideo = useEditor((s) => s.fontes.length > 0)
  const feito = useEdicao((s) => !!s.feito)
  const parte = useConversa((s) => (noModelo ? s.parte : ''))
  const segueUm = pede || noModelo
  const nome = segueUm ? 'Editar com base em um vídeo já editado' : 'Editar o vídeo todo com Zivo IA'
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
    // (o navegador põe o foco no primeiro botão)
    ref.current?.focus()
  }, [])
  // (fechou o painel de uma parte: o foco volta para o botão dela)
  const aParte = useRef<Segue | ''>('')
  useLayoutEffect(() => {
    if (!parte && aParte.current) botaoDaParte(aParte.current)?.focus({ preventScroll: true })
    aParte.current = parte
  }, [parte])
  const fechar = () => {
    if (parte) return fecharParte()
    ref.current?.close()
    fecharConversa()
  }
  const nada = (e: DragEvent) => e.preventDefault()
  return createPortal(
    <dialog
      ref={ref}
      tabIndex={-1}
      className="trfoco rotfoco"
      aria-label={nome}
      onCancel={aoCancelar(fechar)}
      // (o navegador fecha sozinho no segundo Esc seguido)
      onClose={fecharConversa}
      // (os atalhos do editor ficam quietos, e um arquivo solto fora do lugar não abre no navegador)
      onKeyDown={(e) => {
        e.stopPropagation()
        if (!parte || e.key !== 'Escape') return
        e.preventDefault()
        fechar()
      }}
      onDragOver={nada}
      onDrop={nada}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className={'trjan rotjan chjan pr-api' + (noModelo ? ' mdjan' : '')} inert={!!parte}>
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>{nome}</b>
            {noModelo ? <span>A Zivo IA copia o estilo dele e aplica no seu</span> : <Qual />}
          </div>
          <Passos primeiro={segueUm ? 'Você mostra o modelo' : 'Você responde'} em={noModelo ? 0 : feito ? 2 : temMsgs ? 1 : 0} />
          {!(noModelo && temMsgs) && <Recomecar comecou={temMsgs} />}
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className={'chcorpo' + (noModelo ? ' modelo' : temVideo ? '' : ' so')}>{noModelo ? <ModeloEdicao /> : !temVideo ? <FaltaVideo /> : temMsgs ? <PlanoEdicao /> : <EstiloEdicao />}</div>
      </div>
      {parte && <PainelEscolha parte={parte} />}
    </dialog>,
    document.body,
  )
}
/** O vídeo que ela vai editar e, se houver, o modelo. */
function Qual() {
  const fontes = useEditor((s) => s.fontes)
  const modelo = useVideoModelo((s) => (s.arq ? s.nome : ''))
  if (!fontes.length) return <span>Você escolhe o estilo, ela faz o resto</span>
  const dur = fmtTempo(fontes.reduce((a, x) => a + (x.dur || 0), 0))
  return (
    <span className="chqual" title={fontes.map((f) => f.name).join('\n')}>
      <span>{fontes.length > 1 ? fontes.length + ' partes' : fontes[0].name}</span>
      <span>{' · ' + dur + (ehVertical(fontes) ? ' · em pé' : ' · deitado')}</span>
      {modelo && <span title={modelo}>{' · no estilo de ' + modelo}</span>}
    </span>
  )
}
const Passos = ({ primeiro, em }: { primeiro: string; em: number }) => (
  <ol className="chetapas" aria-label="Em que passo você está">
    {[primeiro, 'Você confere o plano', 'Ela edita o vídeo'].map((n, i) => (
      <li key={n} className={i < em ? 'foi' : ''} aria-current={i === em ? 'step' : undefined}>
        <i>{i < em ? <Traco d={IC_CERTO} /> : i + 1}</i>
        {n}
      </li>
    ))}
  </ol>
)
/** Volta para a primeira tela (com as escolhas) ou, nela, apaga o que foi escolhido. */
function Recomecar({ comecou }: { comecou: boolean }) {
  const pensando = useConversa((s) => s.pensando)
  const tem = useConversa((s) => escolheuAlgo(s.escolhas) || !!s.rascunho.trim() || s.segue.length < TUDO_DO_MODELO.length)
  const feito = useEdicao((s) => !!s.feito)
  if (comecou ? pensando || feito : !tem) return null
  return (
    <button type="button" className="vzlink" onClick={comecou ? recomecar : limparEscolhas}>
      {comecou ? 'Recomeçar' : 'Limpar escolhas'}
    </button>
  )
}
