// Controle de Efeitos › abertura (ou encerramento) › Visual: o que se muda nela depois de posta no vídeo. De um lado, os textos, as cores, o logo e o
// fundo (ou os ajustes do arquivo); do outro, de onde vem a imagem: outro modelo ou outro arquivo da pessoa. Criar uma com a IA é na aba Aberturas.
import { useState } from 'react'
import { comLogo, NOMES_ARTE } from '../core/arteAbertura'
import type { LadoVinheta, Vinheta } from '../core/vinheta'
import { Traco } from './ControleVoz'
import { verArte } from './criacaoArte'
import { Galeria } from './GaleriaAberturas'
import { IconeIA } from './IconeIA'
import { DoArquivo, IC_FOTO, IC_LOGO, Imagem, Textos } from './IntroCampos'
import { Criada } from './IntroIA'
import { ehDaIA, irParaIA } from './iaIntro'
import { IC_REPETE } from './iconesEdicao'
import { IconeVidro } from './IconesVidro'
import { JanelaImagem } from './JanelaImagem'
import { JanelaLogo } from './JanelaLogo'
import { EnviarArquivo, GradeMidias, useMinhasMidias } from './MidiasIntro'
import { CoresDaVinheta } from './JanelaCor'
import { IC_DESFAZ } from './OutrosTextos'
import { Regua } from './PecasMeio'
import { ehVertical, useEditor } from './store'
import { LOGO_MAX, LOGO_MIN, porLugarLogo } from './vinhetaNaTela'
import { mesmaImagem, mostrarVinheta, mudouDoModelo, porLogoNaArte, repetirNoEncerramento, resetarModelo, useIntro, usarNaVinheta, type FonteIntro } from './vinhetas'

const IC_TAMANHO = 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7'
const FONTES: [FonteIntro, string][] = [
  ['modelo', 'Modelos'],
  ['arquivo', 'Meu arquivo'],
  ['ia', 'Zivo IA'],
]
/** De onde vem a imagem: o que a pessoa abriu ou o que a vinheta já é (ia = uma cena que a IA fez). */
function fonteDela(v: Vinheta, escolhida: FonteIntro | null): FonteIntro {
  const daIA = ehDaIA(v)
  return escolhida && (escolhida !== 'ia' || daIA) ? escolhida : daIA ? 'ia' : v.midia ? 'arquivo' : 'modelo'
}

export function IntroVisual({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const vert = useEditor((s) => ehVertical(s.fontes))
  const fonte = fonteDela(
    v,
    useIntro((s) => s.fonte),
  )
  const { midia } = v
  return (
    <>
      <div className="intlinha">
        <div className="mecats intfontes" role="radiogroup" aria-label="De onde vem a imagem">
          {FONTES.map(([id, n]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={fonte === id}
              className={id === 'ia' ? 'pr-api' : undefined}
              title={id === 'ia' ? 'Criar outra com Zivo IA' : undefined}
              onClick={() => (id === 'ia' && !ehDaIA(v) ? irParaIA() : useIntro.setState({ fonte: id }))}
            >
              {id === 'ia' ? (
                <>
                  <IconeIA />
                  <span>
                    <i>Com </i>
                    {n}
                  </span>
                </>
              ) : (
                n
              )}
            </button>
          ))}
        </div>
        {fonte === 'modelo' && !midia && (
          <button
            type="button"
            className="mebt intreset"
            disabled={!mudouDoModelo(v.modelo)}
            title="Volta às cores e às palavras do modelo e põe a logo no lugar dela. Os seus textos e imagens ficam."
            onClick={() => resetarModelo(lado)}
          >
            <Traco d={IC_DESFAZ} />
            <span>Resetar</span>
          </button>
        )}
      </div>
      {fonte === 'ia' ? (
        <Criada lado={lado} v={v} />
      ) : (
        <div className={'merol introl intdois' + (vert ? ' pe' : '') + (fonte === 'arquivo' && !midia ? ' so' : '')} key={fonte}>
          <div className="intlado">{fonte === 'modelo' ? <Campos lado={lado} v={midia ? { ...v, midia: undefined } : v} /> : midia && <DoArquivo lado={lado} v={v} m={midia} dentro />}</div>
          <div className="intgal">{fonte === 'modelo' ? <Galeria lado={lado} v={v} /> : <Arquivo lado={lado} v={v} />}</div>
        </div>
      )}
      <JanelaImagem />
    </>
  )
}

/** Os textos, as cores, o logo e o fundo (os segundos ficam no alto, com ela). */
function Campos({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const { arte } = v.modelo
  const daLogo = comLogo(v.modelo)
  const [janela, setJanela] = useState(false)
  return (
    <div className="intcampos">
      <div className="inttextos">
        <Textos lado={lado} v={v} />
      </div>
      <CoresDaVinheta lado={lado} v={v} />
      {arte && (
        <button type="button" className="intcor intmov" title={'Trocar ' + (daLogo ? 'a entrada da logo' : 'o movimento') + ', o cenário e o ritmo'} onClick={() => verArte(arte.id)}>
          <IconeVidro k="animacao" />
          <span>
            <b>{daLogo ? 'Entrada da logo' : 'Movimento'}</b>
            <small>{daLogo ? NOMES_ARTE.revela[arte.revela!][0] : NOMES_ARTE.arranjo[arte.arranjo][0]}</small>
          </span>
          <Traco d="M9.5 6l6 6-6 6" />
        </button>
      )}
      <div className="intimgs">
        <Imagem lado={lado} k="logo" nome="Logo" d={IC_LOGO} m={v.modelo.logo} {...(arte && { abrir: () => setJanela(true), tirar: () => porLogoNaArte(arte.id, null) })} />
        <Imagem lado={lado} k="foto" nome="Fundo" d={IC_FOTO} m={v.modelo.foto} />
      </div>
      {v.modelo.logo && <DaLogo lado={lado} v={v} />}
      <Repetir lado={lado} />
      {arte && janela && <JanelaLogo arte={arte} fechar={() => setJanela(false)} />}
    </div>
  )
}

/** A mesma imagem nas duas pontas do vídeo: da abertura, ela vai para o encerramento; no encerramento, ela vem da abertura. */
export function Repetir({ lado }: { lado: LadoVinheta }) {
  const abre = useEditor((s) => s.vinhetas.find((x) => x.lado === 'abre'))
  const fecha = useEditor((s) => s.vinhetas.find((x) => x.lado === 'fecha'))
  if (!abre || mesmaImagem(abre, fecha)) return null
  return (
    <button
      type="button"
      className="mebt introu"
      title={'O encerramento fica igual à abertura: a imagem, os textos, as cores, a logo e o som' + (fecha ? '. O de agora sai.' : '. Depois, cada um muda sozinho.')}
      onClick={repetirNoEncerramento}
    >
      <Traco d={IC_REPETE} />
      <span>{lado === 'abre' ? 'Repetir no encerramento' : 'Deixar igual à abertura'}</span>
    </button>
  )
}

/** O tamanho da logo. O lugar dela se escolhe arrastando na prévia. */
function DaLogo({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const { lugar } = v.modelo
  const muda = (p: Parameters<typeof porLugarLogo>[1]) => {
    porLugarLogo(lado, p)
    mostrarVinheta(lado)
  }
  return (
    <div className="intlogo">
      <Regua d={IC_TAMANHO} nome="Tamanho da logo" nota={lugar ? undefined : 'Arraste na prévia'} title="Arraste a logo na prévia para mudar o lugar dela" txt={Math.round((lugar?.s ?? 1) * 100) + '%'} v={(lugar?.s ?? 1) * 100} min={LOGO_MIN * 100} max={LOGO_MAX * 50} step={5} mudar={(s) => muda({ s: s / 100 })} />
      {lugar && (
        <button type="button" className="mebt intvolta" title="Voltar ao lugar e ao tamanho do modelo" aria-label="Voltar ao lugar e ao tamanho do modelo" onClick={() => muda(null)}>
          <Traco d={IC_DESFAZ} />
        </button>
      )}
    </div>
  )
}

// ---------- o arquivo da pessoa ----------
function Arquivo({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const lista = useMinhasMidias()
  return (
    <div className="introla intarq">
      <EnviarArquivo lado={lado} fina={!!v.midia} />
      {lista.length > 0 && (
        <>
          <p className="metit">Minhas mídias</p>
          <GradeMidias lista={lista} marcada={v.midia?.pool} escolher={(id) => usarNaVinheta(lado, id)} />
        </>
      )}
    </div>
  )
}
