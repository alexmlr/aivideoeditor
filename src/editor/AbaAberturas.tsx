// Aba "Aberturas" da coluna do meio: escolher a abertura (ou o encerramento) do vídeo. O destaque é dividido em dois: o modelo em que o mouse está
// (sem ele, o escolhido), grande e andando, e "Criar com Zivo IA", que faz uma a partir da arte da pessoa. Ao lado, os modelos em duas colunas:
// "+ Usar" põe no vídeo, e a fala anda para depois dela. Embaixo do destaque, os textos; embaixo dos modelos, as cores e a duração: mudam a que está
// no vídeo ou, sem nenhuma, a que a pessoa está montando, e tudo o que está à vista acompanha. Depois de posta, o resto se ajusta no Controle de
// Efeitos (IntroVinhetas.tsx), que se abre com um clique nela, na linha do tempo.
import { useCallback, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { modeloComArte } from '../core/arteAbertura'
import type { LadoVinheta, Vinheta } from '../core/vinheta'
import { abrirIntro } from './abrirIntro'
import { arrastavel } from './arrasteAbertura'
import { useArtes } from './artes'
import { CartaoCriar, type TelaCriar } from './CartaoCriar'
import { Traco } from './ControleVoz'
import { GaleriaDupla, IC_USAR, JanelaAberturas } from './GaleriaAberturas'
import { ehDaIA, irParaIA } from './iaIntro'
import { IconeLixeira } from './IconeLixeira'
import { DoArquivo, Duracao, segundos, Textos } from './IntroCampos'
import { IntroIA, ModosIA } from './IntroIA'
import { JanelaArtes } from './JanelaArtes'
import { JanelaImagem } from './JanelaImagem'
import { EnviarArquivo, GradeMidias, useMinhasMidias } from './MidiasIntro'
import { MiniVinheta } from './MiniVinheta'
import { passarNoModelo, soltarDestaque, useEmDestaque } from './modelosFiltro'
import { VOLTA_ARTE } from './OpcoesArte'
import { BotaoCores, PainelCores } from './PainelCores'
import { Escolha } from './PecasMeio'
import { ehVertical, useEditor } from './store'
import { modeloDe } from './vinhetaDesenho'
import { usePrevisao } from './vinhetaPrevisao'
import { daPool, emOutroModelo, irParaLado, NOME_LADO, porOuVer, removerVinheta, selecionarVinheta, useIntro, usarModelo, usarNaVinheta, useVinheta, type FonteIntro } from './vinhetas'
import './introVinhetas.css'
import './abaAberturas.css'

const IC_AJUSTAR = 'M4 7.5h8M16.5 7.5H20M4 16.5h3.5M12 16.5h8M16.5 7.5a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 0 1 4.4 0zM12 16.5a2.2 2.2 0 1 1-4.4 0a2.2 2.2 0 0 1 4.4 0z'
const DE_ONDE: { id: FonteIntro; n: string; dica: string }[] = [
  { id: 'modelo', n: 'Modelos', dica: 'Os modelos prontos, com o seu título e as suas cores' },
  { id: 'arquivo', n: 'Meu arquivo', dica: 'Um vídeo ou uma imagem que você já tem' },
]

export function AbaAberturas({ abas }: { abas: ReactNode }) {
  const lado = useIntro((s) => s.lado)
  const escolhida = useIntro((s) => s.aba)
  const tem = useEditor((s) => s.vinhetas.map((v) => v.lado).join())
  const vert = useEditor((s) => ehVertical(s.fontes))
  const { v, dentro } = useVinheta(lado)
  const aba = escolhida ?? (v.midia && !ehDaIA(v) ? 'arquivo' : 'modelo')
  const coluna = useRef<HTMLElement>(null)
  // (em tela baixa quem rola é a coluna inteira: outra parte começa do alto)
  useLayoutEffect(() => {
    coluna.current!.scrollTop = 0
    return soltarDestaque
  }, [lado, aba])
  // o que se ajusta aqui: um arquivo (ou uma cena da IA) ou, no modelo, os textos, as cores e a duração
  const dele = aba === 'arquivo' || dentro ? v.midia : undefined
  const comTextos = dele ? !!dele.titulo : aba === 'modelo'
  const semMidia = v.midia ? { ...v, midia: undefined } : v
  const lados = (
    <Escolha
      rotulo="Abertura ou encerramento"
      atual={lado}
      escolher={irParaLado}
      opcoes={(['abre', 'fecha'] as const).map((l) => ({ id: l, n: NOME_LADO[l], acesa: tem.includes(l), dica: tem.includes(l) ? 'Já está no vídeo' : l === 'abre' ? 'Entra antes da fala' : 'Entra depois da última fala' }))}
    />
  )
  return (
    <section ref={coluna} className={'pool mopool intpool abpool pr-local' + (vert ? ' pe' : '')} aria-label="Abertura e encerramento">
      {abas}
      {aba === 'ia' ? (
        <div className="inttudo">
          <div className="abcab">
            <button type="button" className="mebt abvolta" title="Voltar para os modelos" aria-label={NOME_LADO[lado] + ': voltar para os modelos'} onClick={() => useIntro.setState({ aba: null })}>
              <Traco d="M14.5 6l-6 6 6 6" />
              <span>{NOME_LADO[lado]}</span>
            </button>
            <ModosIA />
          </div>
          <IntroIA key={lado} lado={lado} v={v} dentro={dentro} />
        </div>
      ) : (
        <div className="abtudo">
          <div className="abgrade">
            {lados}
            <Escolha rotulo="De onde ela vem" atual={aba} escolher={(x) => useIntro.setState({ aba: x })} opcoes={DE_ONDE} />
            <div className={'abdest' + (comTextos ? '' : ' sem')}>
              <Destaque key={aba} lado={lado} v={v} dentro={dentro} arquivo={aba === 'arquivo'} />
              <CartaoIA lado={lado} />
              {comTextos && (
                <div className="inttextos">
                  <Textos lado={lado} v={v} />
                </div>
              )}
            </div>
            <div className="abgal">
              {aba === 'arquivo' ? <Midias lado={lado} v={v} dentro={dentro} /> : <GaleriaDupla lado={lado} v={v} dentro={dentro} />}
              {dele ? (
                <div className="abajustes arq">
                  <DoArquivo lado={lado} v={v} m={dele} dentro={false} soAjustes />
                </div>
              ) : (
                aba === 'modelo' && (
                  <div className="abajustes">
                    <BotaoCores lado={lado} v={semMidia} />
                    <Duracao lado={lado} v={semMidia} />
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
      <JanelaAberturas />
      <JanelaArtes lado={lado} />
      <PainelCores />
      <JanelaImagem />
    </section>
  )
}

// ---------- o destaque ----------
/** O que aparece grande: o que está debaixo do mouse, o que a pessoa clicou para ver ou o escolhido. */
function Destaque({ lado, v, dentro, arquivo }: { lado: LadoVinheta; v: Vinheta; dentro: boolean; arquivo: boolean }) {
  const { passa, fica } = useEmDestaque()
  const { fala, entra } = usePrevisao(v)
  const minha = v.midia
  const id = passa || fica || (arquivo || (dentro && minha) ? '' : v.modelo.id)
  const midia = arquivo ? ((id && daPool(id)) || minha) : id ? undefined : minha
  const qual = midia ? v.modelo.id : id
  // (uma feita da arte da pessoa muda aqui quando ela troca o movimento)
  const artes = useArtes((s) => s.lista)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const modelo = useMemo(() => emOutroModelo(v.modelo, qual, lado), [v.modelo, qual, lado, artes])
  if (arquivo && !midia)
    return (
      <div className="abamostra vaga">
        <EnviarArquivo lado={lado} />
      </div>
    )
  const usado = dentro && (midia ? midia.pool === minha?.pool : !minha && id === v.modelo.id)
  const usar = () => {
    soltarDestaque()
    if (!midia) return usarModelo(lado, id)
    if (midia.pool && midia.pool !== minha?.pool) return usarNaVinheta(lado, midia.pool)
    selecionarVinheta(lado)
    porOuVer(lado)
  }
  const M = midia ? null : modeloDe(modelo)
  return (
    <div className={'abamostra' + (usado ? ' usada' : '')} title={M ? M.dica || M.n : midia!.nome} {...arrastavel({ o: 'imagem', lado, soltar: usar })}>
      {midia ? midia.video ? <video key={midia.url} src={midia.url} muted loop autoPlay playsInline /> : <img src={midia.url} alt="" /> : <MiniVinheta modelo={modelo} dur={minha ? 4 : v.dur} anda />}
      <div className="abpe">
        <b>{M ? M.n : midia!.nome.replace(/\.[^.]+$/, '')}</b>
        {usado ? (
          <>
            <em title={lado === 'abre' ? 'A sua fala começa aos ' + segundos(fala) : 'Entra aos ' + segundos(entra)}>No vídeo</em>
            <button type="button" className="abbt" title="Ajustar a transição, o som e o resto no Controle de Efeitos" aria-label="Ajustar no Controle de Efeitos" onClick={() => abrirIntro(lado, 'visual')}>
              <Traco d={IC_AJUSTAR} />
              <span>Ajustar</span>
            </button>
            <button type="button" className="abbt tira" title="Tirar do vídeo" aria-label={'Tirar ' + NOME_LADO[lado].toLowerCase() + ' do vídeo'} onClick={() => removerVinheta(lado)}>
              <IconeLixeira />
            </button>
          </>
        ) : (
          <button type="button" className="pmins" title={(lado === 'abre' ? 'Pôr no vídeo: a sua fala começa aos ' + segundos(fala) : 'Pôr no fim do vídeo') + (dentro ? ' (no lugar da que está nele)' : '')} onClick={usar}>
            <Traco d={IC_USAR} />
            Usar
          </button>
        )}
      </div>
    </div>
  )
}

/** O que está escrito nas artes de exemplo. */
const TITULOS: Record<string, string> = { Feira: 'Feira fresca', Arena: 'Hora do jogo', Ateliê: 'Ateliê aberto', Recreio: 'Bora brincar' }
function TelaAbertura({ a, parado }: TelaCriar) {
  const modelo = useMemo(() => modeloComArte({ id: a.id, titulo: TITULOS[a.kit.n] ?? a.kit.n, sub: '', c1: '', c2: '' }, a), [a])
  return <MiniVinheta modelo={modelo} dur={VOLTA_ARTE} anda={!parado} />
}
/** A outra metade do destaque: criar uma a partir de uma arte da pessoa. (Cada arte dura uma volta da abertura e o respiro dela.) */
const CartaoIA = ({ lado }: { lado: LadoVinheta }) => (
  <CartaoCriar Tela={TelaAbertura} vez={VOLTA_ARTE + 1.3} aoClicar={() => irParaIA('arte')}>
    {'Envie uma arte sua, e ela vira ' + (lado === 'abre' ? 'a sua abertura' : 'o seu encerramento')}
  </CartaoCriar>
)

// ---------- as mídias da pessoa ----------
function Midias({ lado, v, dentro }: { lado: LadoVinheta; v: Vinheta; dentro: boolean }) {
  const lista = useMinhasMidias()
  const { passa, fica } = useEmDestaque()
  const escolher = useCallback((id: string) => useEmDestaque.setState({ fica: id }), [])
  const usar = useCallback(
    (id: string) => {
      soltarDestaque()
      usarNaVinheta(lado, id)
    },
    [lado],
  )
  const dela = v.midia?.pool
  return (
    <>
      <div className="abminhas">
        <p className="metit">Minhas mídias</p>
        {/* (com o destaque ocupado, a caixa que recebe o arquivo vem para cá) */}
        {(v.midia || passa || fica) && <EnviarArquivo lado={lado} fina />}
      </div>
      <div className="abrol">
        {lista.length ? (
          <GradeMidias lista={lista} marcada={fica || dela} usada={dentro ? dela : undefined} escolher={escolher} usar={usar} passar={passarNoModelo} />
        ) : (
          <p className="menada">As aberturas que você enviar ficam aqui, prontas para os próximos vídeos.</p>
        )}
      </div>
    </>
  )
}
