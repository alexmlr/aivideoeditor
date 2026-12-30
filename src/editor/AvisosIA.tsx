// O resultado das funções de IA da etapa Mídias, Trilha Sonora, Efeitos e Motion, acima de "Ir para a finalização": a inserção das suas
// mídias, os motions, as mídias geradas, a abertura e as legendas. O andamento não fica aqui: ele aparece na barra do topo, na linha do tempo e no
// próprio botão. As funções ficam em cada aba da coluna do meio.
import { Traco } from './ControleVoz'
import { fmtDur } from './formato'
import { useGeracaoIA, useGerar } from './geracaoIA'
import { useIntroIA } from './iaIntro'
import { IconeIA } from './IconeIA'
import { useInsIA } from './insercaoIA'
import { useLegIA } from './legendasIA'
import { useMotion } from './motionEstado'

export function AvisosIA() {
  const ins = useInsIA()
  const mo = useMotion((s) => (s.barra ? '' : s.msg))
  const ge = useGeracaoIA()
  // com o painel de gerar aberto, o erro já aparece nele
  const gerar = useGerar((s) => s.aberto)
  const intro = useIntroIA()
  const leg = useLegIA((s) => s.aviso)
  const erroIntro = !intro.vendo && ((!intro.indo && intro.erro) || (!intro.pensando && intro.erroIdeias))
  const { feito } = ins
  return (
    <>
      {!ins.enviando && feito && (
        <Aviso dica={feito.motivos.map((m) => fmtDur(m.ini) + ' · ' + m.nome + ': ' + m.motivo).join('\n')} aoFechar={() => useInsIA.setState({ feito: null })}>
          {(feito.n === 1 ? '1 mídia inserida pela Zivo IA' : feito.n + ' mídias inseridas pela Zivo IA') + ' · Ctrl+Z desfaz'}
        </Aviso>
      )}
      {!ins.enviando && ins.erro && (
        <Aviso erro aoFechar={() => useInsIA.setState({ erro: null })}>
          {ins.erro}
        </Aviso>
      )}
      {mo && <Aviso aoFechar={() => useMotion.setState({ msg: '' })}>{mo}</Aviso>}
      {!ge.barra && ge.msg && <Aviso aoFechar={() => useGeracaoIA.setState({ msg: null })}>{ge.msg}</Aviso>}
      {!ge.barra && ge.erro && !gerar && (
        <Aviso erro aoFechar={() => useGeracaoIA.setState({ erro: null })}>
          {ge.erro}
        </Aviso>
      )}
      {!intro.indo && intro.aviso && <Aviso aoFechar={() => useIntroIA.setState({ aviso: '' })}>{intro.aviso}</Aviso>}
      {erroIntro && (
        <Aviso erro aoFechar={() => useIntroIA.setState({ erro: '', erroIdeias: '' })}>
          {erroIntro}
        </Aviso>
      )}
      {leg && (
        <Aviso erro={leg.erro} aoFechar={() => useLegIA.setState({ aviso: null })}>
          {leg.txt}
        </Aviso>
      )}
    </>
  )
}

function Aviso({ children, dica, erro, aoFechar }: { children: string; dica?: string; erro?: boolean; aoFechar: () => void }) {
  return (
    <div className={'avisoia' + (erro ? ' erro' : '')} role="status" title={dica}>
      {erro ? <Traco d="M12 8v5M12 16.5h.01M12 3.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 0 1 0-17z" /> : <IconeIA />}
      <span>{children}</span>
      <button type="button" aria-label="Fechar o aviso" title="Fechar" onClick={aoFechar}>
        <Traco d="M7 7l10 10M17 7L7 17" />
      </button>
    </div>
  )
}
