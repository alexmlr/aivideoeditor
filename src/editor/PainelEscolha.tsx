// No passo do modelo, o botão "Escolher" de uma parte: a pessoa define as cores, o estilo das legendas, o template dos motions ou o clima da
// música em vez de copiar do vídeo. O painel abre por cima do passo, com a galeria da parte (EscolhasEdicao.tsx) e, ao lado, a demonstração
// e o caminho para as outras. O que ela escolhe fica com ela por cima do modelo (seguirModelo.ts).
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Traco } from './ControleVoz'
import { escolher, useConversa } from './conversaIA'
import { Galeria, useEspia } from './EscolhasEdicao'
import { abaDe, visualDasEscolhas } from './escolhasIA'
import { IC_CERTO } from './iconesEdicao'
import { MiniEscolha, MiniIA } from './MiniEscolha'
import { useVertical } from './MiniMotion'
import { PreviaEstilo } from './PreviaEstilo'
import { alternar, definida, DEFINIVEIS, desfazer, origemDe, type Segue } from './seguirModelo'
import { IC_VIDEO, useCoresModelo, useCoresSeguidas } from './VideosEdicao'
import { useVideoModelo } from './videoModelo'
import { semMovimento } from './preferencias'

const calmo = () => semMovimento()
/** O botão que abre a parte, no passo do modelo: o painel cresce dele, e o foco volta para ele. */
export const botaoDaParte = (id: Segue) => document.querySelector<HTMLElement>('[data-parte=' + id + ']')
export const abrirParte = (parte: Segue) => useConversa.setState({ parte })

let saindo = 0
export function fecharParte() {
  if (saindo) return
  const el = document.querySelector('.mdescolhe')
  const tirar = () => {
    saindo = 0
    useConversa.setState({ parte: '' })
  }
  if (!el || calmo()) return tirar()
  el.classList.add('sai')
  saindo = window.setTimeout(tirar, 170)
}

export function PainelEscolha({ parte }: { parte: Segue }) {
  const e = useConversa((s) => s.escolhas)
  const segue = useConversa((s) => s.segue)
  const espia = useEspia((s) => s.x)
  const capa = useVideoModelo((s) => s.capa)
  const pe = useVertical()
  const doModelo = useCoresModelo()
  const seguidas = useCoresSeguidas()
  const visual = useMemo(() => visualDasEscolhas({ ...e, ...espia }, pe, 0, seguidas), [e, espia, pe, seguidas])
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current!
    el.focus({ preventScroll: true })
    const b = botaoDaParte(useConversa.getState().parte as Segue)?.getBoundingClientRect()
    if (!b || calmo()) return
    const r = el.getBoundingClientRect()
    el.style.transformOrigin = b.left + b.width / 2 - r.left + 'px ' + (b.top + b.height / 2 - r.top) + 'px'
    el.animate([{ opacity: 0, transform: 'scale(.72)' }, { opacity: 1, transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.85,.25,1)' })
  }, [])
  const copia = segue.includes(parte)
  const copiar = (on: boolean) => useConversa.setState((s) => (on === s.segue.includes(parte) ? s : { segue: alternar(s.segue, parte, s.escolhas) }))
  const { aba } = DEFINIVEIS.find((p) => p.id === parte)!
  return (
    <div ref={ref} tabIndex={-1} className="trjan rotjan chjan mdescolhe pr-local" role="dialog" aria-modal="true" aria-label={abaDe(aba).pergunta}>
      <div className="chcorpo">
        <section className="chesq">
          <Galeria
            key={parte}
            aba={aba}
            e={e}
            mudar={escolher}
            voltar={fecharParte}
            modelo={{ copia, copiar, capa, so: copia && alternar(segue, parte, { ...e, ...desfazer(parte) }) === segue, cores: seguidas.length > 1 ? [seguidas[0], seguidas[1], seguidas[2]] : null }}
          />
        </section>
        <aside className="chdir" aria-label="Como o vídeo vai ficar">
          <PreviaEstilo visual={visual} exemplo="Demonstração" />
          <nav className="especas" aria-label="O que você pode escolher">
            {DEFINIVEIS.map((p) => {
              const de = origemDe(p.id, segue, e)
              return (
                <button key={p.id} type="button" className={'de-' + de} aria-current={p.id === parte} onClick={() => abrirParte(p.id)}>
                  {de === 'pessoa' ? (
                    <MiniEscolha k={p.aba} visual={visual} />
                  ) : de === 'ia' ? (
                    <MiniIA />
                  ) : p.id === 'cores' && doModelo.length > 1 ? (
                    <MiniEscolha k="cores" visual={{ ...visual, cores: [doModelo[0], doModelo[1], doModelo[2]] }} />
                  ) : (
                    <span className={'esmini' + (capa ? '' : ' ic')}>{capa ? <img alt="" src={capa} draggable={false} /> : <Traco d={IC_VIDEO} />}</span>
                  )}
                  <span className="estx">
                    <b>
                      <span>{p.n}</span>
                    </b>
                    <small>{definida(p.id, e) || (de === 'modelo' ? 'Do modelo' : 'A Zivo IA escolhe')}</small>
                  </span>
                </button>
              )
            })}
          </nav>
          <footer className="vzacao">
            <button type="button" className="vzgrad espronto" onClick={fecharParte}>
              <Traco d={IC_CERTO} />
              <span>Pronto</span>
            </button>
          </footer>
        </aside>
      </div>
    </div>
  )
}
