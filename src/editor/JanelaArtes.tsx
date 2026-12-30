// As aberturas (e os encerramentos) que a Zivo IA criou da arte da pessoa: a escolhida em ação e, embaixo, o movimento (ou a entrada da logo dela), o
// cenário e o ritmo, que se trocam à vontade, sem gastar nada. Do lado, o nome, pôr no vídeo, excluir, a logo e pedir variações. Abre na aba Aberturas
// e no Controle de Efeitos.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { comLogo, MUDANCAS_ARTE, SEM_DIRECAO_ARTE, type ArteAbertura, type MudancaArte } from '../core/arteAbertura'
import type { LadoVinheta, MidiaVinheta, ModeloVinheta } from '../core/vinheta'
import { aoCancelar } from './aoCancelar'
import { useArtes } from './artes'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { custoVariarArte, usarArte, useCriacaoArte, variarArte, verArte } from './criacaoArte'
import { IconeIA } from './IconeIA'
import { IconeVidro } from './IconesVidro'
import { JanelaLogo } from './JanelaLogo'
import { vestirArte } from './logoArte'
import { MiniLogo } from './LogoDaArte'
import { MiniVinheta } from './MiniVinheta'
import { useMotion } from './motionEstado'
import { OpcoesArte, VOLTA_ARTE, type EscolherArte } from './OpcoesArte'
import { Ficha, Variar, type PedidoVariar } from './PecasCriadas'
import { ehVertical, useEditor } from './store'
import { ajustarArte, apagarArte, emOutroModelo, nomearArte, porLogoNaArte, useVinheta } from './vinhetas'
import './arteIA.css'

export function JanelaArtes({ lado }: { lado: LadoVinheta }) {
  const vista = useCriacaoArte((s) => s.vista)
  const guardadas = useArtes((s) => s.lista)
  const { v, dentro } = useVinheta(lado)
  const minha = v.midia ? undefined : v.modelo.arte
  // (a que está neste vídeo pode não estar mais entre as guardadas: outro computador, ou ela a apagou)
  const lista = useMemo(() => {
    const l = guardadas.map((a) => (a.id === minha?.id ? minha : a))
    return minha && !l.includes(minha) ? [minha, ...l] : l
  }, [guardadas, minha])
  return vista && lista.length ? <Janela lado={lado} base={v.modelo} lista={lista} vista={vista} noVideo={dentro ? minha?.id : undefined} /> : null
}

interface Props {
  lado: LadoVinheta
  base: ModeloVinheta
  lista: ArteAbertura[]
  vista: string
  /** A que já está no vídeo. */
  noVideo?: string
}
function Janela({ lado, base, lista, vista, noVideo }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const i = Math.max(0, lista.findIndex((a) => a.id === vista))
  const arte = lista[i]
  const { pedindo, novas, erro } = useCriacaoArte()
  const { ocupado, barra } = useMotion()
  const pe = useEditor((s) => ehVertical(s.fontes))
  const abre = lado === 'abre'
  // os textos (e o logo) da pessoa vestem todas
  const textos = useMemo(() => {
    const m = emOutroModelo(base, arte.id, lado)
    return { ...m, foto: undefined }
  }, [base, arte.id, lado])
  const modelo = useMemo(() => vestirArte(textos, arte), [textos, arte])
  const marca = useMemo(() => ({ ...SEM_DIRECAO_ARTE, arranjo: arte.arranjo, revela: arte.revela ?? null, cenario: arte.cenario, ritmo: arte.ritmo }), [arte])
  const fechar = () => verArte(null)
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  const rol = useRef<HTMLDivElement>(null)
  // as novas chegam no alto da lista
  useEffect(() => {
    rol.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }, [arte.id])
  const escolher: EscolherArte = useCallback((parte, x) => x && ajustarArte(lado, arte.id, { [parte]: x }), [lado, arte.id])
  const pedido = useCallback((v: PedidoVariar<MudancaArte>) => ({ de: arte, mudar: v.mudar, livre: v.livre, quantas: v.quantos }), [arte])
  const custo = useCallback((v: PedidoVariar<MudancaArte>) => custoVariarArte(lado, pedido(v)), [lado, pedido])
  const excluir = () => {
    verArte((lista[i + 1] ?? lista[i - 1])?.id ?? null)
    apagarArte(arte.id)
  }
  const usada = arte.id === noVideo
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label={abre ? 'Suas aberturas' : 'Seus encerramentos'}
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className={'trjan rotjan cwjan jacriadas pr-api' + (pe ? ' pe' : '')}>
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>{abre ? 'Suas aberturas' : 'Seus encerramentos'}</b>
            <span>
              Feit{abre ? 'as' : 'os'} da sua arte. Troque {comLogo(modelo) ? 'a entrada da logo' : 'o movimento'}, o cenário e o ritmo à vontade: não gasta nada.
            </span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="cwcorpo">
          <div className="cwlista" ref={rol} role="group" aria-label="As criadas">
            {Array.from({ length: pedindo }, (_, x) => <span key={x} className="cwvem" aria-hidden="true" />)}
            {lista.map((a) => (
              <Item key={a.id} a={a} textos={textos} on={a.id === arte.id} selo={a.id === noVideo ? 'No vídeo' : novas.includes(a.id) ? 'Nova' : ''} />
            ))}
          </div>
          <div className="jameio">
            <div className="japalco">
              <span>
                <MiniVinheta modelo={modelo} dur={VOLTA_ARTE} anda />
              </span>
            </div>
            <OpcoesArte base={textos} arte={arte} marca={marca} escolher={escolher} />
          </div>
          <div className="cwlado">
            <Ficha
              key={arte.id}
              k={arte.kit}
              rotulo={abre ? 'A abertura' : 'O encerramento'}
              usar={usada ? 'Ver no vídeo' : abre ? 'Usar como abertura' : 'Usar como encerramento'}
              aoUsar={() => usarArte(lado, arte.id)}
              nomear={(n) => nomearArte(arte.id, n)}
              excluir={excluir}
              preso={usada ? (abre ? 'Ela é a abertura deste vídeo' : 'Ele é o encerramento deste vídeo') : undefined}
            />
            <LogoDela arte={arte} abre={abre} logo={comLogo(modelo) ? modelo.logo : undefined} />
            <Variar mudancas={MUDANCAS_ARTE} custo={custo} criar={(v) => void variarArte(lado, pedido(v))} erro={erro} pct={pedindo && barra ? barra.pct : null} parado={ocupado} />
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}

/** A logo da pessoa nesta: pôr, trocar ou tirar não gasta nada. */
function LogoDela({ arte, abre, logo }: { arte: ArteAbertura; abre: boolean; logo?: MidiaVinheta }) {
  const [janela, setJanela] = useState(false)
  const esta = abre ? 'desta abertura' : 'deste encerramento'
  return (
    <>
      {arte.logo && logo ? (
        <div className="jalogo tem pr-local">
          <MiniLogo logo={arte.logo} src={logo.url} />
          <span>
            <b>A sua logo</b>
            <small>A estrela {esta}</small>
          </span>
          <button type="button" className="mebt" onClick={() => setJanela(true)}>
            Trocar
          </button>
          <button type="button" className="jlx" aria-label="Tirar a logo" title="Tirar a logo" onClick={() => porLogoNaArte(arte.id, null)}>
            <Traco d="M7.5 7.5l9 9M16.5 7.5l-9 9" />
          </button>
        </div>
      ) : (
        <button type="button" className="jalogo pr-local" onClick={() => setJanela(true)}>
          <IconeVidro k="detalhes" />
          <span>
            <b>Pôr a sua logo</b>
            <small>Ela vira a estrela {esta}, sem gastar nada</small>
          </span>
          <Traco d="M9.5 6l6 6-6 6" />
        </button>
      )}
      {janela && <JanelaLogo arte={arte} fechar={() => setJanela(false)} />}
    </>
  )
}

function Item({ a, textos, on, selo }: { a: ArteAbertura; textos: ModeloVinheta; on: boolean; selo: string }) {
  const modelo = useMemo(() => vestirArte(textos, a), [textos, a])
  return (
    <button type="button" aria-pressed={on} title={a.kit.n + (a.kit.desc ? '\n' + a.kit.desc : '')} onClick={() => verArte(a.id)}>
      <MiniVinheta modelo={modelo} dur={VOLTA_ARTE} naGaleria />
      <span>
        <b>{a.kit.n}</b>
      </span>
      {selo && <em>{selo}</em>}
    </button>
  )
}
