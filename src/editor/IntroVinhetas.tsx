// A abertura (ou o encerramento) que já está no vídeo, na aba Controle de Efeitos: onde entra, quanto dura e o que ajustar nela, em três partes:
// Visual, Transição e Som. Tudo aparece na prévia na hora. Quem escolhe qual pôr é a aba Aberturas (AbaAberturas.tsx).
import { useMemo } from 'react'
import type { LadoVinheta, Vinheta } from '../core/vinheta'
import { useTrechos } from './agora'
import { Traco } from './ControleVoz'
import { IconeTocar } from './IconeTocar'
import { IntroPassagem } from './IntroPassagem'
import { IntroSom } from './IntroSom'
import { Duracao, segundos } from './IntroCampos'
import { IntroVisual } from './IntroVisual'
import { falasDeGancho, nomeDoLugar } from './lugarAbertura'
import { MiniVinheta } from './MiniVinheta'
import { Escolha } from './PecasMeio'
import { IconeLixeira } from './IconeLixeira'
import { usePrevisao, type Previsao } from './vinhetaPrevisao'
import { mudarVinheta, NOME_LADO, removerVinheta, useIntro, useVinheta, verPassagem, verVinheta } from './vinhetas'
import './introVinhetas.css'

const IC_VISUAL = 'M12 4l1.9 5.1L19 11l-5.1 1.9L12 18l-1.9-5.1L5 11l5.1-1.9zM19 16.5v4M17 18.5h4'
const IC_PASSAGEM = 'M3.5 6.5h9v11h-9zM11.5 6.5h9v11h-9z'
const IC_SOM = 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10.5v3'

const PARTES = [
  { id: 'visual', n: 'Visual', d: IC_VISUAL },
  { id: 'passagem', n: 'Transição', d: IC_PASSAGEM },
  { id: 'som', n: 'Som', d: IC_SOM },
] as const

export function ControleAbertura({ lado }: { lado: LadoVinheta }) {
  const parte = useIntro((s) => s.parte)
  const { v } = useVinheta(lado)
  return (
    <>
      <div className="intcab intalto">
        <NoVideo key={lado} lado={lado} v={v} />
        <Escolha rotulo="O que ajustar" atual={parte} escolher={(x) => useIntro.setState({ parte: x })} opcoes={[...PARTES]} />
      </div>
      {parte === 'passagem' ? <IntroPassagem key={lado} lado={lado} v={v} /> : parte === 'som' ? <IntroSom key={lado} lado={lado} v={v} /> : <IntroVisual key={lado} lado={lado} v={v} />}
    </>
  )
}

/** Já está no vídeo: o que ela é, onde entra e quantos segundos tem. */
function NoVideo({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const p = usePrevisao(v)
  const nome = NOME_LADO[lado]
  return (
    <div className="intja">
      <button type="button" className="intver" title={'Ver ' + (lado === 'abre' ? 'a abertura' : 'o encerramento')} aria-label={'Ver ' + nome.toLowerCase()} onClick={() => verVinheta(lado)}>
        {v.midia ? <img src={v.midia.thumb || v.midia.url} alt="" /> : <MiniVinheta modelo={v.modelo} dur={v.dur} />}
        <IconeTocar tocando={false} />
      </button>
      <div>
        <b>{nome} no vídeo</b>
        {lado === 'abre' ? <OndeEntra v={v} p={p} /> : <small>Entra aos {segundos(p.entra)}</small>}
      </div>
      <Duracao lado={lado} v={v} />
      <button type="button" className="mebt tira" title={'Tirar do vídeo (Delete)'} aria-label={'Tirar ' + nome.toLowerCase() + ' do vídeo'} onClick={() => removerVinheta(lado)}>
        <IconeLixeira />
      </button>
    </div>
  )
}

/** Onde a abertura entra (na linha do tempo, arrastar o bloco dela faz o mesmo). */
function OndeEntra({ v, p }: { v: Vinheta; p: Previsao }) {
  const { items, fontes, fps } = useTrechos()
  const falas = useMemo(() => falasDeGancho(items, fontes, fps), [items, fontes, fps])
  const n = falas.findIndex((f) => f.uid === v.depois) + 1
  return (
    <label className="intonde" title="Onde a abertura entra">
      <span>{nomeDoLugar(n) + (n ? ' · aos ' + segundos(p.entra) : ' · fala aos ' + segundos(p.fala))}</span>
      <Traco d="M7 10l5 5 5-5" />
      <select
        aria-label="Onde a abertura entra"
        value={n ? falas[n - 1].uid : ''}
        onChange={(e) => {
          mudarVinheta('abre', { depois: e.target.value ? +e.target.value : undefined })
          verPassagem('abre')
        }}
      >
        <option value="">No começo do vídeo</option>
        {falas.length > 0 && (
          <optgroup label="Começar com um gancho: ela entra depois de">
            {falas.map((f, i) => (
              <option key={f.uid} value={f.uid}>
                {i + 1}ª fala: {f.txt.length > 60 ? f.txt.slice(0, 58).trimEnd() + '…' : f.txt}
              </option>
            ))}
          </optgroup>
        )}
      </select>
    </label>
  )
}
