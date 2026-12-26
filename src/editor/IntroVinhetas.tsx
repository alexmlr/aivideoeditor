// Aba "Abertura" da coluna do meio: a abertura e o encerramento do vídeo. Primeiro se põe no vídeo, com um clique (a fala anda para
// depois da abertura); depois se ajusta o que for preciso, em três partes: Visual, Passagem e Som. Tudo aparece na prévia na hora.
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { textoMantido } from '../core/inserts'
import type { Fala } from '../core/tipos'
import type { LadoVinheta, Vinheta } from '../core/vinheta'
import { useTrechos } from './agora'
import { falasMantidas } from './cobertura'
import { Traco } from './ControleVoz'
import { IconeTocar } from './IconeTocar'
import { IntroPassagem } from './IntroPassagem'
import { IntroSom } from './IntroSom'
import { segundos } from './IntroCampos'
import { IntroVisual } from './IntroVisual'
import { MiniVinheta } from './MiniVinheta'
import { Escolha } from './PecasMeio'
import { IconeLixeira } from './PoolMidias'
import { useEditor } from './store'
import { usePrevisao, type Previsao } from './vinhetaPrevisao'
import { irParaLado, mudarVinheta, NOME_LADO, removerVinheta, useIntro, useVinheta, verPassagem, verVinheta } from './vinhetas'
import './introVinhetas.css'

const IC_VISUAL = 'M12 4l1.9 5.1L19 11l-5.1 1.9L12 18l-1.9-5.1L5 11l5.1-1.9zM19 16.5v4M17 18.5h4'
const IC_PASSAGEM = 'M3.5 6.5h9v11h-9zM11.5 6.5h9v11h-9z'
const IC_SOM = 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10.5v3'

export function AbaIntro({ abas }: { abas: ReactNode }) {
  const lado = useIntro((s) => s.lado)
  const tem = useEditor((s) => s.vinhetas.map((v) => v.lado).join())
  const { v, dentro } = useVinheta(lado)
  const tudo = useRef<HTMLDivElement>(null)
  // entrou no vídeo (ou saiu dele), ou é o outro lado: o painel recomeça do alto (em tela baixa, quem rola é a coluna)
  useLayoutEffect(() => {
    tudo.current!.scrollTop = tudo.current!.parentElement!.scrollTop = 0
  }, [lado, dentro])
  return (
    <section className="pool mopool intpool pr-local" aria-label="Abertura e encerramento">
      {abas}
      <div className="inttudo" ref={tudo}>
        <div className="mebarra">
          <Escolha
            rotulo="Abertura ou encerramento"
            atual={lado}
            escolher={irParaLado}
            opcoes={(['abre', 'fecha'] as const).map((l) => ({ id: l, n: NOME_LADO[l], acesa: tem.includes(l), dica: tem.includes(l) ? 'Já está no vídeo' : l === 'abre' ? 'Entra antes da fala' : 'Entra depois da última fala' }))}
          />
        </div>
        {dentro ? <NoVideo key={lado} lado={lado} v={v} /> : <IntroVisual key={lado} lado={lado} v={v} dentro={false} />}
      </div>
    </section>
  )
}

/** Já está no vídeo: o que ela é, onde entra e as partes para ajustar. */
function NoVideo({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const parte = useIntro((s) => s.parte)
  const p = usePrevisao(v)
  const nome = NOME_LADO[lado]
  return (
    <>
      <div className="intalto">
        <div className="intja">
          <button type="button" className="intver" title={'Ver ' + (lado === 'abre' ? 'a abertura' : 'o encerramento')} aria-label={'Ver ' + nome.toLowerCase()} onClick={() => verVinheta(lado)}>
            {v.midia ? <img src={v.midia.thumb || v.midia.url} alt="" /> : <MiniVinheta modelo={v.modelo} dur={v.dur} />}
            <IconeTocar tocando={false} />
          </button>
          <div>
            <b>{nome} no vídeo</b>
            {lado === 'abre' ? <OndeEntra v={v} p={p} /> : <small>Entra aos {segundos(p.entra)}</small>}
          </div>
          <button type="button" className="mebt tira" title={'Tirar do vídeo (Delete)'} aria-label={'Tirar ' + nome.toLowerCase() + ' do vídeo'} onClick={() => removerVinheta(lado)}>
            <IconeLixeira />
          </button>
        </div>
        <Escolha
          rotulo="O que ajustar"
          atual={parte}
          escolher={(x) => useIntro.setState({ parte: x })}
          opcoes={[
            { id: 'visual', n: 'Visual', d: IC_VISUAL },
            { id: 'passagem', n: 'Passagem', d: IC_PASSAGEM },
            { id: 'som', n: 'Som', d: IC_SOM },
          ]}
        />
      </div>
      {parte === 'passagem' ? <IntroPassagem lado={lado} v={v} /> : parte === 'som' ? <IntroSom lado={lado} v={v} /> : <IntroVisual lado={lado} v={v} dentro />}
    </>
  )
}

/** Quantas das primeiras falas podem vir antes da abertura. */
const GANCHOS = 6
/** Onde a abertura entra: no começo ou depois de uma fala (o gancho: a fala prende quem assiste, e a abertura vem em seguida). */
function OndeEntra({ v, p }: { v: Vinheta; p: Previsao }) {
  const { items, fontes, fps } = useTrechos()
  const falas = useMemo(
    () =>
      falasMantidas(items, fontes, fps)
        // (depois da última não sobra vídeo)
        .slice(0, -1)
        .slice(0, GANCHOS)
        .map((f) => ({ uid: f.uid, txt: textoMantido(items[f.i] as Fala).trim() })),
    [items, fontes, fps],
  )
  const n = falas.findIndex((f) => f.uid === v.depois) + 1
  return (
    <label className="intonde" title="Onde a abertura entra">
      <span>{n ? 'Depois da ' + n + 'ª fala · aos ' + segundos(p.entra) : 'No começo · fala aos ' + segundos(p.fala)}</span>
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
