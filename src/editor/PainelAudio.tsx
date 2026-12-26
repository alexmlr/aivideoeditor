// Coluna do meio do Tratamento de áudio. Em cima, a nota da voz e o que a gravação tem; depois, os dois jeitos de melhorar
// (1 clique, no computador do usuário, e com IA); embaixo, os ajustes em cinco abas. Tudo roda no navegador, sem custo; só
// a tela do "Melhorar com IA" chama uma API. Cabe na coluna sem barra de rolagem.
import { useMemo } from 'react'
import { ajustesDaAnalise, diagnosticar, notaDaVoz, soMedidas, type Diagnostico } from '../core/audio/agenda'
import { useTrechos } from './agora'
import { AnelVoz } from './AnelVoz'
import { comCarga, useCargaVoz } from './cargaVoz'
import { ControleCentro, ControleVoz, Traco } from './ControleVoz'
import { Tintas } from './DesenhoVoz'
import { EstilosVoz } from './EstilosVoz'
import { IconeIA } from './IconeIA'
import { useIaNoSom } from './iaNoSom'
import { ABAS_VOZ, abaAtiva, abaDoAviso, avisosDaVoz, controlesDaAba, irPara, usePainelVoz, type AbaVoz, type Aviso } from './painelVoz'
import { useEditor } from './store'
import { TimbreVoz } from './TimbreVoz'
import { ouvirTratado, resetarTratamento, temTratamento, tratamentoGeral } from './tratamento'
import { VolumeVoz } from './VolumeVoz'
import { VozComIA } from './VozComIA'
import { calcularVoz, prepararVoz, useVoz } from './vozEstado'
import './audio.css'
import './painelVoz.css'

/** Analisa a gravação e escolhe todos os ajustes. */
async function melhorar() {
  await prepararVoz()
  const an = useVoz.getState().analise
  if (!an) return
  useEditor.setState((s) => ({ audio: { ...s.audio, ...ajustesDaAnalise(an), estilo: 'auto', ligado: true } }))
  useVoz.setState({ original: false })
  await calcularVoz()
}
const umClique = () => void comCarga(melhorar)

/**
 * A nota e o diagnóstico de antes e de agora (com o tratamento). O de agora é medido contra o destino escolhido para o
 * volume; o da gravação, sempre contra o das redes sociais, para a nota dela não mudar com a escolha.
 */
function useDiagnostico() {
  const a = useEditor((s) => s.audio)
  const { analise, volume, medidas, original } = useVoz()
  const alvo = a.alvo ?? -14
  const tratado = a.ligado && !original
  return useMemo(() => {
    const antes = medidas?.antes ?? (analise ? soMedidas(analise) : null)
    if (!antes || !analise) return { nota: null, era: null, antes: null, depois: null }
    const l0 = volume?.antesLufs ?? analise.voz
    const era = notaDaVoz(antes, l0, -14)
    const dAntes = diagnosticar(antes, l0)
    if (!medidas || !volume || !a.ligado) return { nota: era, era: null, antes: dAntes, depois: null }
    const l1 = volume.depoisLufs
    return { nota: tratado ? notaDaVoz(medidas.depois, l1, alvo) : era, era: tratado ? era : null, antes: dAntes, depois: diagnosticar(medidas.depois, l1, alvo) }
  }, [analise, volume, medidas, a.ligado, alvo, tratado])
}

export function PainelAudio() {
  const a = useEditor((s) => s.audio)
  const { fase, erro, analise, volume, original, calculando } = useVoz()
  const rodando = useCargaVoz((s) => s.umClique)
  const carga = useCargaVoz((s) => s.p)
  const cargaTxt = useCargaVoz((s) => s.txt)
  const { aba, ia } = usePainelVoz()
  const envio = useIaNoSom()
  const { ranges } = useTrechos()
  const quer = useMemo(() => ranges.map((r) => [r.s, r.e] as [number, number]), [ranges])
  const diag = useDiagnostico()

  const tratado = a.ligado && !original
  const pronto = fase === 'pronto' && !!analise
  const falhou = fase === 'erro'
  // lendo e analisando o áudio até a onda aparecer (ou ajustando no 1 clique): a mesma carga da linha do tempo
  const carregando = rodando || (!falhou && !volume)
  const parado = !pronto || rodando
  const feito = tratamentoGeral(a) && a.estilo === 'auto'
  // o tratamento daqui não deu conta: vale a voz separada pela IA
  const valeIA = !carregando && !a.ia && !!diag.depois?.some((d) => (d.k === 'ruido' || d.k === 'eco') && d.grau === 2)
  const sug = useMemo(() => (analise ? ajustesDaAnalise(analise) : null), [analise])
  const de = (k: string) => diag.antes?.find((d) => d.k === k)
  const para = (k: string) => (tratado ? diag.depois?.find((d) => d.k === k) : undefined)

  return (
    <div className={'painelvz pr-local' + (tratado && a.ia ? ' comia' : '')} aria-label="Tratamento de áudio">
      <div className="vzin">
        <Tintas />
        <div className="vztopo">
          <AnelVoz nota={diag.nota} antes={diag.era} carga={carregando ? (carga ?? 0) : null} ajustando={rodando} original={!tratado} api={tratado && a.ia} />
          <div className="vztopolado">
            <div className={'vzab' + (tratado ? ' trat' : '')} role="group" aria-label="Comparar o som">
              <button type="button" aria-pressed={!tratado} onClick={() => useVoz.setState({ original: a.ligado })}>
                Original
              </button>
              <button
                type="button"
                aria-pressed={tratado}
                disabled={parado}
                title={a.ligado ? 'Ouvir com o tratamento' : 'Trata o áudio e ouve o resultado'}
                onClick={() => ouvirTratado() || umClique()}
              >
                Tratado
                {calculando && !carregando && a.ligado && <i className="vzgira" title="Calculando o volume final" />}
              </button>
            </div>
            <div className="vzlinha">
              {falhou ? (
                <p className="vzerro">
                  Não deu para analisar: {erro}{' '}
                  <button type="button" className="vzlink" onClick={() => void calcularVoz()}>
                    Tentar de novo
                  </button>
                </p>
              ) : carregando && !diag.antes ? (
                <div className="vzavisos espera" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </div>
              ) : (
                <Avisos antes={diag.antes} depois={tratado ? diag.depois : null} />
              )}
              <BotaoResetar />
            </div>
          </div>
        </div>

        {ia ? (
          <VozComIA quer={quer} />
        ) : (
          <>
            <div className="vzmelhorar">
              <button type="button" className={'vzum' + (feito ? ' feito' : '') + (carregando ? ' indo anelvivo pr-local' : '')} aria-busy={carregando} disabled={!pronto || carregando} title="Ajusta tudo pelo que a sua gravação precisa" onClick={umClique}>
                {carregando && <i className="vzenche" style={{ width: (carga ?? 0) + '%' }} aria-hidden="true" />}
                <Traco d={feito && !carregando ? 'M5 12.5l4.5 4.5L19 7.5' : 'M4.5 19.5L15 9M13 7l4 4M18.5 3v4M16.5 5h4M8 4.5v3M6.5 6h3M19 14.5v3M17.5 16h3'} />
                <span>
                  <b>{rodando ? 'Ajustando a sua voz…' : carregando ? cargaTxt || 'Lendo o áudio…' : feito ? 'Voz melhorada' : 'Melhorar com 1 clique'}</b>
                  <small>{carregando ? Math.round(carga ?? 0) + '%' : feito ? 'Clique para refazer' : 'Grátis, no seu computador'}</small>
                </span>
              </button>
              <button type="button" className={'vzcomia' + (a.ia ? ' on' : '') + (envio ? ' indo anelvivo pr-api' : '')} disabled={!pronto && !envio} onClick={() => usePainelVoz.setState({ ia: true })}>
                {envio && <i className="vzenche" style={{ width: envio.pct * 100 + '%' }} aria-hidden="true" />}
                <IconeIA />
                <span>
                  <b>Melhorar com IA</b>
                  <small>{envio ? envio.curto + ' ' + Math.round(envio.pct * 100) + '%' : a.ia ? 'Voz da IA ligada' : valeIA ? 'Vale a pena aqui' : 'Voz, trilha e efeitos'}</small>
                </span>
                <Traco d="M9.5 6l6 6-6 6" />
              </button>
            </div>

            <div className="vzajustes">
              <div className="vzabas" role="tablist" aria-label="Ajustes do som" style={{ '--i': ABAS_VOZ.findIndex((x) => x.k === aba) } as React.CSSProperties} onKeyDown={andarAbas}>
                {ABAS_VOZ.map((x) => (
                  <button key={x.k} type="button" role="tab" id={'vzaba-' + x.k} aria-selected={aba === x.k} aria-controls="vzcorpo" tabIndex={aba === x.k ? 0 : -1} onClick={() => irPara(x.k)}>
                    <Traco d={x.ic} />
                    {x.n}
                    {abaAtiva(x.k, a) && <i title="Tem ajuste ligado aqui" />}
                  </button>
                ))}
              </div>
              <div className="vzcorpo" role="tabpanel" id="vzcorpo" aria-labelledby={'vzaba-' + aba} key={aba}>
                {aba === 'estilo' && <EstilosVoz parado={parado} umClique={umClique} />}
                {(aba === 'limpeza' || aba === 'voz') && (
                  <div className="vzgrade">
                    {controlesDaAba(aba).map((k) => (
                      <ControleVoz key={k} k={k} v={a[k]} sug={sug?.[k]} de={de(k)} para={para(k)} parado={parado} />
                    ))}
                    {aba === 'voz' && <ControleCentro on={a.centro} parado={parado} />}
                  </div>
                )}
                {aba === 'timbre' && <TimbreVoz parado={parado} />}
                {aba === 'volume' && <VolumeVoz parado={parado} />}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** Setas nas abas, como manda o costume do teclado. */
function andarAbas(e: React.KeyboardEvent<HTMLDivElement>) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  e.stopPropagation()
  const i = ABAS_VOZ.findIndex((x) => x.k === usePainelVoz.getState().aba)
  const x: AbaVoz = ABAS_VOZ[(i + d + ABAS_VOZ.length) % ABAS_VOZ.length].k
  irPara(x)
  document.getElementById('vzaba-' + x)?.focus()
}

/** O que a gravação tem de ruim (e o que o tratamento já resolveu); clicar leva ao ajuste que cuida daquilo. */
function Avisos({ antes, depois }: { antes: Diagnostico[] | null; depois: Diagnostico[] | null }) {
  const lista = antes ? avisosDaVoz(antes, depois) : []
  if (!lista.length)
    return (
      <div className="vzavisos">
        <span className="vzaviso ok">
          <Traco d="M5 12.5l4.5 4.5L19 7.5" />
          Gravação limpa
        </span>
      </div>
    )
  const ir = (x: Aviso) => irPara(abaDoAviso(x.k), x.k === 'volume' ? null : x.k)
  return (
    <div className="vzavisos" role="group" aria-label="O que a gravação tem">
      {lista.map((x) => (
        <button key={x.k} type="button" className={'vzaviso ' + x.estado} title={(x.para && x.para !== x.de ? 'Antes: ' + x.de + '. Agora: ' + x.para : x.de) + '. Clique para ver o ajuste.'} onClick={() => ir(x)}>
          {x.estado === 'ok' ? <Traco d="M5 12.5l4.5 4.5L19 7.5" /> : <i />}
          {x.txt}
        </button>
      ))}
    </div>
  )
}

/** Volta tudo do tratamento ao começo (na linha dos avisos, no canto direito). */
function BotaoResetar() {
  const tem = useEditor(temTratamento)
  return (
    <button
      type="button"
      className="vzreset"
      disabled={!tem}
      aria-label="Resetar tratamento"
      title={tem ? 'Resetar tratamento: volta todos os ajustes, os trechos e o volume de cada fala ao começo (Ctrl+Z desfaz)' : 'Resetar tratamento: ainda não há nada para voltar'}
      onClick={resetarTratamento}
    >
      <Traco d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.6h4.6" />
      <span>
        Resetar<i> tratamento</i>
      </span>
    </button>
  )
}
