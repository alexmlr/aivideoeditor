// "Minha arte", embaixo das artes que a pessoa enviou: a logo que o editor achou nelas, que vira a estrela da abertura. Ela vê antes de gastar: confirma
// na dúvida, ajusta o recorte (JanelaLogo.tsx), faz sem a logo ou mostra uma que o editor não viu. Sem logo, ficam ali as cores da arte.
import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { LogoArte } from '../core/arteAbertura'
import { Traco } from './ControleVoz'
import { coresDasRefs, porLogoNaRef, useCriacao } from './criacaoKit'
import { JanelaLogo } from './JanelaLogo'
import { srcDaLogo } from './logoArte'
import { procurarLogos, refDaLogo, refNaDuvida, useProcura } from './logosDasRefs'
import { CoresEmLinha } from './PecasCriar'
import './logoDaArte.css'

const IC_X = 'M7.5 7.5l9 9M16.5 7.5l-9 9'

/** Ela em miniatura, sobre a cor em que vive. */
export const MiniLogo = ({ logo, src }: { logo: LogoArte; src?: string }) => (
  <i className="jlmini" style={(logo.fundo ? { '--f': logo.fundo } : {}) as CSSProperties} aria-hidden="true">
    <img src={src ?? srcDaLogo(logo)} alt="" draggable={false} />
  </i>
)

export function LogoDaArte({ parado }: { parado: boolean }) {
  const refs = useCriacao((s) => s.refs)
  const procurando = useProcura((s) => s.n > 0)
  const [janela, setJanela] = useState<{ de: number } | null>(null)
  useEffect(() => {
    void procurarLogos()
  }, [refs])
  const cores = useMemo(() => coresDasRefs(refs), [refs])
  const dela = refDaLogo(refs)
  const duvida = dela ? null : refNaDuvida(refs)
  const usar = (id: number, sim: boolean) => {
    const l = refs.find((r) => r.id === id)?.logo
    if (l) porLogoNaRef(id, { ...l, usar: sim })
  }
  const deixada = refs.find((r) => r.logo?.usar === false && srcDaLogo(r.logo.logo))
  let linha
  if (dela)
    linha = (
      <div className="jllogo pr-local">
        <button type="button" disabled={parado} title="Ver ou ajustar o recorte" onClick={() => setJanela({ de: dela.id })}>
          <MiniLogo logo={dela.logo!.logo} />
          <span>
            <b>Sua logo</b>
            <small>A estrela da abertura</small>
          </span>
        </button>
        <button type="button" className="jlx" disabled={parado} aria-label="Fazer sem a logo" title="Fazer sem a logo" onClick={() => usar(dela.id, false)}>
          <Traco d={IC_X} />
        </button>
      </div>
    )
  else if (duvida)
    linha = (
      <div className="jllogo duvida pr-local" role="group" aria-label="Esta é a sua logo?">
        <button type="button" disabled={parado} title="Ver ou ajustar o recorte" onClick={() => setJanela({ de: duvida.id })}>
          <MiniLogo logo={duvida.logo!.logo} />
          <b>É a sua logo?</b>
        </button>
        <span className="jlsimnao">
          <button type="button" className="mebt" disabled={parado} onClick={() => usar(duvida.id, false)}>
            Não
          </button>
          <button type="button" className="mebt cheio" disabled={parado} onClick={() => usar(duvida.id, true)}>
            Sim
          </button>
        </span>
      </div>
    )
  else if (procurando)
    linha = (
      <p className="ctcopia jlbusca pr-local" role="status">
        <span>Procurando a sua logo…</span>
      </p>
    )
  else if (refs.length)
    linha = (
      <div className="ctcopia jlsem">
        <CoresEmLinha cores={cores} />
        <span>Cores da arte</span>
        <button type="button" className="vzlink" disabled={parado} title={deixada ? 'Fazer a abertura com a sua logo' : 'Mostre onde ela está, e ela vira a estrela da abertura'} onClick={() => (deixada ? usar(deixada.id, true) : setJanela({ de: refs[0].id }))}>
          {deixada ? 'Usar a logo' : 'Mostrar a logo'}
        </button>
      </div>
    )
  return (
    <>
      {linha}
      {janela && <JanelaLogo de={janela.de} fechar={() => setJanela(null)} />}
    </>
  )
}
