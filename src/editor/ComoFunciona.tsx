// "Como funciona", no alto de cada etapa: uma janela com o que a etapa faz e uma cena que mostra os três passos dela. Dali a pessoa vê também as
// outras etapas, na ordem. Com o mascote ligado (Configurações), quem conta é o Zivo. O botão chama a atenção até ser aberto uma vez em cada etapa; nada abre sozinho.
import { useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { aoCancelar } from './aoCancelar'
import { useAbaMeio, type AbaMeio } from './abaMeio'
import { BotaoFechar } from './BotaoFechar'
import { Cena, useQuadros } from './Cena'
import { fimDo, quadroDo } from './cenaDados'
import { COMO, type IdComo } from './cenas'
import { semMascote } from './cenasSem'
import { Traco } from './ControleVoz'
import { ETAPAS, type Etapa } from './etapas'
import { IconeVidro } from './IconesVidro'
import { mudarPref, semMovimento, usePref } from './preferencias'
import { ZivoInteiro } from './Zivo'

const IC_COMO = 'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17zM10.2 8.8v6.4l5-3.2z'
const ABAS: [AbaMeio, string][] = [
  ['midias', 'Mídias'],
  ['efeitos', 'Controle de Efeitos'],
  ['intro', 'Aberturas'],
  ['motion', 'Motion'],
  ['sons', 'Trilha e sons'],
  ['legendas', 'Legendas'],
]
const CURTO: Partial<Record<Etapa, string>> = { up: 'Upload' }
const etapaDe = (id: IdComo): Etapa => (ABAS.some(([a]) => a === id) ? 'ed' : (id as Etapa))
/** A ordem de quem vê tudo, uma depois da outra. */
const ORDEM: IdComo[] = ETAPAS.flatMap((e): IdComo[] => (e.id === 'ed' ? ABAS.map(([a]) => a) : [e.id as IdComo]))
const nomeDe = (id: IdComo) => ABAS.find(([a]) => a === id)?.[1] ?? ETAPAS.find((e) => e.id === id)!.nome

const CHAVE = 'edv-como-visto'
function lerVistos(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]')
    return Array.isArray(v) ? v.map(String) : []
  } catch {
    return []
  }
}
export const useComo = create<{ id: IdComo | ''; vistos: string[] }>(() => ({ id: '', vistos: lerVistos() }))
export function abrirComo(id: IdComo) {
  const antes = useComo.getState().vistos
  const etapa = etapaDe(id)
  const vistos = antes.includes(etapa) ? antes : [...antes, etapa]
  useComo.setState({ id, vistos })
  try {
    localStorage.setItem(CHAVE, JSON.stringify(vistos))
  } catch {
    /* sem localStorage: o botão só continua chamando a atenção */
  }
}
const fechar = () => useComo.setState({ id: '' })

/** quieto = há outro botão pulsando na tela (o próximo passo, no Upload): este espera a vez dele. */
export function BotaoComo({ id, quieto }: { id: IdComo; quieto?: boolean }) {
  const novo = useComo((s) => !s.vistos.includes(etapaDe(id))) && !quieto
  const aberta = useComo((s) => !!s.id)
  return (
    <>
      <button type="button" className={'cfbt' + (novo ? ' novo' : '')} data-zivo="como" onClick={() => abrirComo(id)}>
        <Traco d={IC_COMO} />
        Como funciona
      </button>
      <ChaveDicas />
      {aberta && <JanelaComo />}
    </>
  )
}
/** Liga e desliga os cartões que abrem ao passar o mouse (a mesma escolha de Configurações). */
function ChaveDicas() {
  const on = usePref((s) => s.dicas)
  return (
    <button type="button" role="switch" aria-checked={on} className="cfdicas" data-zivo="dicas" title={on ? undefined : 'Ligar as dicas que abrem ao passar o mouse'} onClick={() => mudarPref({ dicas: !on })}>
      Dicas
      <i />
    </button>
  )
}
/** Na etapa das mídias, a explicação é a da aba aberta. */
export function BotaoComoAba() {
  return <BotaoComo id={useAbaMeio((s) => s.aba)} />
}
export function FazAba() {
  return <>{COMO[useAbaMeio((s) => s.aba)].faz}</>
}

function JanelaComo() {
  const id = useComo((s) => s.id) as IdComo
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (!d || d.open) return
    d.showModal()
    d.focus()
  }, [])
  const etapa = etapaDe(id)
  const i = ETAPAS.findIndex((e) => e.id === etapa)
  const depois = ORDEM[ORDEM.indexOf(id) + 1]
  return createPortal(
    <dialog ref={ref} tabIndex={-1} className="trfoco rotfoco" aria-label="Como funciona" onCancel={aoCancelar(fechar)} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="trjan rotjan comojan pr-api">
        <header className="trtopo">
          <IconeVidro k={ETAPAS[i].k} />
          <div>
            <b>Como funciona</b>
            <span>
              Etapa {i + 1} de {ETAPAS.length}: {ETAPAS[i].nome}
            </span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <nav className="cmabas" aria-label="As etapas">
          {ETAPAS.map((e) => (
            <button key={e.id} type="button" aria-current={e.id === etapa ? 'true' : undefined} onClick={() => abrirComo(e.id === 'ed' ? 'midias' : (e.id as IdComo))}>
              <IconeVidro k={e.k} />
              {CURTO[e.id] ?? e.nome}
            </button>
          ))}
        </nav>
        {etapa === 'ed' && (
          <nav className="cmabas sub" aria-label="As abas da etapa">
            {ABAS.map(([a, n]) => (
              <button key={a} type="button" aria-current={a === id ? 'true' : undefined} onClick={() => abrirComo(a)}>
                {n}
              </button>
            ))}
          </nav>
        )}
        <Passos key={id} id={id} />
        <footer className="cmpe">
          {depois ? (
            <button type="button" className="cmprox" onClick={() => abrirComo(depois)}>
              <span>Ver a próxima:</span> {nomeDe(depois)}
              <Traco d="M9.5 6.5L15 12l-5.5 5.5" />
            </button>
          ) : (
            <i />
          )}
          <button type="button" className="mebt cheio" onClick={fechar}>
            Entendi
          </button>
        </footer>
      </div>
    </dialog>,
    document.body,
  )
}

function Passos({ id }: { id: IdComo }) {
  const { faz, falas, passos, cena } = COMO[id]
  const [q, ir] = useQuadros(cena, 2600)
  const em = cena.quadros[q]
  const zivo = usePref((s) => s.guia) === 'zivo'
  return (
    <div className="cmcorpo">
      <Cena c={cena} q={q} />
      <div>
        {zivo ? (
          <div className="cmzivo">
            <ZivoInteiro busto boca="fala" />
            <h3>
              <span key={em}>{falas[em]}</span>
            </h3>
          </div>
        ) : (
          <h3 className="cmdiz">
            <span key={em}>{semMascote(falas[em])}</span>
          </h3>
        )}
        <p>{faz}</p>
        <ol>
          {passos.map(([t, d], i) => (
            <li key={t}>
              {/* (sem movimento, o clique leva ao fim do passo: a cena mostra como ficou) */}
              <button type="button" aria-current={i === em ? 'step' : undefined} onClick={() => ir((semMovimento() ? fimDo : quadroDo)(cena, i))}>
                <i>{i + 1}</i>
                <b>{t}</b>
                <span>{d}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
