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
import { IconeVidro } from './IconesVidro'
import { JanelaImagem } from './JanelaImagem'
import { JanelaLogo } from './JanelaLogo'
import { EnviarArquivo, GradeMidias, useMinhasMidias } from './MidiasIntro'
import { BotaoCores } from './PainelCores'
import { ehVertical, useEditor } from './store'
import { porLogoNaArte, useIntro, usarNaVinheta, type FonteIntro } from './vinhetas'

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
      <BotaoCores lado={lado} v={v} />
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
      {arte && janela && <JanelaLogo arte={arte} fechar={() => setJanela(false)} />}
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
