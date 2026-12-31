// O andamento de "Editar o vídeo todo com Zivo IA": um painel pequeno no canto, com o editor à vista por trás. Editando, nada fora dele pode ser
// mexido; pronto, ele mostra o que cada etapa fez e a pessoa já pode mexer no vídeo.
import { useEffect, useLayoutEffect, useReducer, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { BarraViva } from './BarraViva'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { abrirConversa, completarEdicao, fecharConversa } from './conversaIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { assistirVideo, comoFoi, NOME_PASSO, oQueFaltou, pararEdicao, pctDoPasso, pctGeral, useEdicao, type ItemPasso, type Passo } from './editarTudo'
import { somar } from './estimativaIA'
import { useCaixa } from './gastoEdicao'
import { IC_CERTO, ICONES } from './iconesEdicao'
import { IconeIA } from './IconeIA'
import { useMoeda } from './moeda'

/** O que é feito no computador da pessoa (em azul); o resto é da IA. */
const LOCAL = new Set<ItemPasso>(['audio', 'legendas', 'encerramento'])
const SINAL = { feito: IC_CERTO, falhou: 'M12 6.5v7M12 17.2v.1', pulou: 'M7 12h10' }

export function ListaPassos({ passos }: { passos: Passo[] }) {
  return (
    <ol className="chpassos">
      {passos.map((x) => {
        const pct = pctDoPasso(x)
        const indo = x.estado === 'indo'
        return (
          <li key={x.k} className={x.estado + (LOCAL.has(x.k) ? ' pr-local' : ' pr-api')}>
            <span className="chest" style={{ '--p': pct } as CSSProperties} aria-hidden="true">
              <Traco d={indo || x.estado === 'espera' ? ICONES[x.k] : SINAL[x.estado as keyof typeof SINAL]} />
            </span>
            <span>
              <b>{NOME_PASSO[x.k]}</b>
              {x.txt && <small>{x.txt}</small>}
            </span>
            {indo && <em>{pct > 0 ? Math.round(pct * 100) + '%' : '…'}</em>}
          </li>
        )
      })}
    </ol>
  )
}

/** O andamento das etapas não avisa quando muda: a tela olha de tempos em tempos. */
function useRelogio(ligado: boolean) {
  const [, tic] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    if (!ligado) return
    const t = setInterval(tic, 250)
    return () => clearInterval(t)
  }, [ligado])
}
const emLista = (xs: string[]) => (xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : (xs[0] ?? ''))

/** Faz o que não coube, falhou ou ficou para trás, com o custo dele. */
export function Completar() {
  const { ks, custo } = oQueFaltou()
  if (!ks.length) return null
  return (
    <div className="vzacao chcompleta">
      <BotaoIA pct={null} aoClicar={() => void completarEdicao()}>
        {ks[0] === 'cortes' ? 'Tentar de novo' : 'Completar o que faltou'}
      </BotaoIA>
      <CustoEstimado est={somar({ nome: emLista(ks.map((k) => NOME_PASSO[k])), usd: custo.usd })} rotulo="Custo estimado" />
    </div>
  )
}

export function PainelEdicao() {
  const { rodando, parando, passos, erro } = useEdicao()
  const gasto = useCaixa((s) => s.gasto)
  const moeda = useMoeda()
  const nav = useNavigate()
  const ref = useRef<HTMLDialogElement>(null)
  useRelogio(rodando)
  // o andamento só vai para a frente
  const topo = useRef(0)
  if (!rodando) topo.current = 0
  else topo.current = Math.max(topo.current, pctGeral(passos))

  useLayoutEffect(() => {
    const d = ref.current
    if (!d) return
    if (d.open) d.close()
    if (rodando) d.showModal()
    else d.show()
    // (o navegador põe o foco na lista ou no botão de fechar)
    d.focus()
  }, [rodando])

  const indo = passos.filter((x) => x.estado === 'indo').map((x) => NOME_PASSO[x.k])
  const { titulo, sub, certo } = !rodando
    ? comoFoi()
    : parando
      ? { titulo: 'Parando…', sub: 'O que já começou termina e entra no vídeo.', certo: false }
      : { titulo: 'Editando o seu vídeo', sub: emLista(indo) || 'Preparando…', certo: false }

  return createPortal(
    <dialog ref={ref} tabIndex={-1} className={'chpainel pr-api' + (rodando ? ' indo anelvivo' : '')} aria-label="Edição com Zivo IA" onCancel={(e) => e.preventDefault()} onKeyDown={(e) => rodando && e.stopPropagation()}>
      <header className="trtopo">
        <span className={'blic' + (certo ? ' certo' : '')} aria-hidden="true">
          {certo ? <Traco d={IC_CERTO} /> : <IconeIA />}
        </span>
        <div role="status">
          <b>{titulo}</b>
          <span>{sub}</span>
        </div>
        {rodando ? <output>{Math.round(topo.current * 100)}%</output> : <BotaoFechar aoClicar={fecharConversa} />}
      </header>
      {rodando && <BarraViva pct={topo.current * 100} tipo="api" estado="viva" />}
      <ListaPassos passos={passos} />
      <footer>
        {gasto > 0 && (
          <p className="chgasto">
            <span>{rodando ? 'IA até agora' : 'A Zivo IA gastou'}</span>
            <b>{moeda.txt(gasto)}</b>
          </p>
        )}
        {rodando ? (
          <button type="button" className="mebt" disabled={parando} onClick={pararEdicao}>
            <Traco d="M8 7h8a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z" />
            Parar
          </button>
        ) : (
          <>
            <Completar />
            {!erro && (
              <button type="button" className="vzgrad local" onClick={() => (fecharConversa(), void assistirVideo())}>
                <Traco d="M8.5 6v12l9.5-6z" />
                <span>Assistir</span>
              </button>
            )}
            <div className="chlado">
              <button type="button" className="mebt" onClick={() => abrirConversa()}>
                {erro ? 'Voltar à conversa' : 'Pedir uma mudança'}
              </button>
              {!erro && (
                <button type="button" className="mebt" data-zivo="ex" onClick={() => (fecharConversa(), void nav('/exportacao'))}>
                  Ir para a Finalização
                </button>
              )}
            </div>
          </>
        )}
      </footer>
    </dialog>,
    document.body,
  )
}
