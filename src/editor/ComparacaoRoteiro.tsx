// Comparação da gravação com o roteiro planejado (opcional), na Decupagem. No vídeo vertical de uma parte, ela fica na coluna do meio; no de várias,
// numa faixa embaixo delas; no horizontal, num botão embaixo do roteiro: os dois abrem uma janela. O roteiro vem em qualquer formato, até só os tópicos
// (CaixaRoteiro.tsx), e a resposta é um parecer (ParecerRoteiro.tsx). Os apontamentos também aparecem nas falas (Roteiro.tsx); o que já foi cortado some.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { create } from 'zustand'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { CaixaRoteiro, carregarRoteiro, FOLHA, ROTEIRO_FRASE, useLeitura, useSoltarRoteiro } from './CaixaRoteiro'
import { Traco } from './ControleVoz'
import { comparacaoExemplo, decupar, montarPedido } from './decupagem'
import { estimarDecupagem, somar } from './estimativaIA'
import { ExemploRoteiro } from './ExemploRoteiro'
import { andamento } from './funcaoIA'
import { IconeIA } from './IconeIA'
import { IconeLapis } from './IconeLapis'
import { Ilustra } from './Ilustra'
import { LinhaParecer, ParecerRoteiro, useParecerTopicos, usePontos, useResumoParecer } from './ParecerRoteiro'
import { useEditor } from './store'
import './decupagem.css'

const CERTO = 'M5 12.5l4.5 4.5L19 7.5'

const TIPOS = [
  ['faltou', 'Ficou de fora', 'Está no roteiro e não foi gravado'],
  ['diverge', 'Saiu diferente', 'Foi dito de outro jeito'],
  ['a_mais', 'Dito a mais', 'Não estava no roteiro'],
] as const

/** A janela da comparação: quem a abre é o botão, a faixa das partes ou o "+2" da linha do que falta. */
const useJanela = create<{ aberta: boolean }>(() => ({ aberta: false }))
const abrirJanela = () => useJanela.setState({ aberta: true })
const fecharJanela = () => useJanela.setState({ aberta: false })
function Janela() {
  const aberta = useJanela((s) => s.aberta)
  useEffect(() => fecharJanela, [])
  return aberta ? <JanelaRoteiro aoFechar={fecharJanela} /> : null
}

/** Depois de comparar: dos tópicos, os que faltaram; de um texto, quantos pontos de cada tipo ainda estão pendentes. */
function Resumo() {
  const topicos = useParecerTopicos()
  const pontos = usePontos()
  if (!pontos) return null
  if (topicos) return <LinhaParecer p={topicos} aoAbrir={abrirJanela} />
  const resolvidos = pontos.filter((x) => x.st !== 'pendente').length
  return (
    <>
      <ul className="cpcartoes">
        {TIPOS.map(([tipo, nome, desc]) => {
          const n = pontos.filter((x) => x.st === 'pendente' && x.c.tipo === tipo).length
          return (
            <li key={tipo} className={n ? 'pend' : 'zero pr-local'} title={desc}>
              <Ilustra k={tipo} />
              <b>{nome}</b>
              <strong>{n}</strong>
            </li>
          )
        })}
      </ul>
      {resolvidos > 0 && (
        <p className="cpnota">
          <Traco d={CERTO} />
          {resolvidos + (resolvidos > 1 ? ' apontamentos já resolvidos' : ' apontamento já resolvido')} pelos cortes
        </p>
      )}
    </>
  )
}

/** Vídeo horizontal: depois de comparar, o que falta resolver aparece em cima dos botões, embaixo do roteiro. */
export function ResumoComparacao() {
  const tem = useEditor((s) => !!s.comparacao)
  return tem ? (
    <section className="cpresumo pr-api" aria-label="Comparação com o roteiro">
      <Resumo />
    </section>
  ) : null
}

/** Vídeo vertical em várias partes: uma faixa discreta embaixo delas. Abre a mesma janela, e o arquivo também pode ser solto nela. */
export function FaixaComparacao() {
  const tem = useEditor((s) => !!s.comparacao)
  const info = useEditor((s) => (s.roteiro.trim() ? s.roteiroInfo : ''))
  const { pct, msg } = useComparando()
  const resumo = useResumoParecer()
  const { sobre, eventos } = useSoltarRoteiro((f) => {
    if (pct == null) void carregarRoteiro(f)
    abrirJanela()
  })
  return (
    <section className={'cpfaixa pr-api' + (sobre ? ' sobre' : '')} aria-label="Comparar com o seu roteiro" {...eventos}>
      {tem && <Resumo />}
      <div>
        <Traco d={FOLHA} />
        <span>
          <b>{sobre ? 'Solte o roteiro aqui' : tem ? 'Parecer do roteiro' : info ? 'O seu roteiro' : 'Tem um roteiro?'}</b>
          <small>
            {pct != null ? (
              'Comparando com a gravação… ' + Math.round(pct) + '%'
            ) : msg ? (
              'Não deu certo. Abra para ver.'
            ) : tem ? (
              resumo
            ) : info ? (
              info
            ) : (
              <>
                Mande o texto ou só os tópicos<i>: a Zivo IA diz o que faltou.</i>
              </>
            )}
          </small>
        </span>
        <button type="button" className="cpbt" data-zivo="roteiro" onClick={abrirJanela}>
          {pct != null || tem ? 'Ver' : 'Comparar'}
        </button>
      </div>
      <Janela />
    </section>
  )
}

/** Vídeo horizontal: o botão que abre a comparação e, depois, o parecer. Fechando a janela no meio, o andamento continua nele. */
export function BotaoComparar() {
  const tem = useEditor((s) => !!s.comparacao)
  const info = useEditor((s) => (s.roteiro.trim() ? s.roteiroInfo : ''))
  const { pct, msg } = useComparando()
  const resumo = useResumoParecer()
  const indo = pct != null
  return (
    <>
      <button type="button" className={'cpabre' + (indo ? ' indo anelvivo pr-api' : '')} data-zivo="roteiro" onClick={abrirJanela}>
        {indo && <i style={{ width: pct + '%' }} aria-hidden="true" />}
        <IconeIA />
        <span>
          <b>{tem ? 'Ver o parecer do roteiro' : 'Comparar com o seu roteiro'}</b>
          <small>{indo ? 'Comparando… ' + Math.round(pct) + '%' : msg ? 'Não deu certo. Abra para ver' : tem ? resumo : info || 'Opcional: o texto ou só os tópicos'}</small>
        </span>
      </button>
      <Janela />
    </>
  )
}

function JanelaRoteiro({ aoFechar }: { aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (!d || d.open) return
    d.showModal()
    // (abre pronta para colar o roteiro; no parecer, não há campo)
    d.querySelector('textarea')?.focus()
  }, [])
  const fechar = () => {
    ref.current?.close()
    aoFechar()
  }
  return (
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Comparar com o seu roteiro"
      onCancel={aoCancelar(fechar)}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="trjan rotjan">
        <PainelComparacao aoFechar={fechar} />
      </div>
    </dialog>
  )
}

/** Andamento da comparação. Fica fora dos componentes: trocar de etapa no meio não perde a barra nem deixa pedir duas vezes. */
const useComparando = create<{ pct: number | null; msg: string }>(() => ({ pct: null, msg: '' }))

/**
 * Compara o roteiro com a gravação (devolve se deu certo). Refaz a chamada da IA com os trechos guardados e só aproveita
 * a "comparacao", sem mexer nos cortes. Com a decupagem de exemplo, a comparação também é a de exemplo (não gasta créditos).
 */
async function comparar(): Promise<boolean> {
  const falha = (msg: string) => (useComparando.setState({ pct: null, msg }), false)
  if (useComparando.getState().pct != null) return false
  const ed = useEditor.getState()
  const rt = ed.roteiro.trim()
  if (!rt) return falha('Cole o roteiro primeiro.')
  if (!ed.segs) return falha('Para comparar é preciso um vídeo transcrito.')
  // a barra nunca para: vai pelo tempo que a resposta costuma levar, e o texto que chega a adianta
  let p = 0
  const mostra = (v: number) => {
    p = Math.max(p, Math.min(99, v))
    useComparando.setState({ pct: p })
  }
  useComparando.setState({ msg: '' })
  mostra(0)
  const parar = andamento(15 + Math.max(10, ed.segs.length / 5), (v) => mostra(v * 100))
  try {
    let comp
    if (ed.decExemplo) {
      for (let k = 1; k <= 6; k++) {
        await new Promise((r) => setTimeout(r, 150))
        mostra(15 + k * 14)
      }
      comp = comparacaoExemplo(ed.segs, rt, new Set((ed.decupagem?.cortes || []).map((c) => c.trecho)))
    } else {
      const r = await decupar(ed.segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: rt }, (v) => mostra(15 + v * 0.85))
      comp = Array.isArray(r.comparacao) ? r.comparacao : []
    }
    // outro vídeo foi aberto enquanto a IA comparava: o resultado não é dele
    if (useEditor.getState().segs === ed.segs) useEditor.getState().set({ comparacao: comp, roteiroUsado: rt })
    useComparando.setState({ pct: null })
    return true
  } catch (e) {
    return falha('Não deu para comparar: ' + ((e as Error)?.message || e))
  } finally {
    parar()
  }
}

/** O que a comparação deve custar. Sem roteiro ainda, o valor dela com um roteiro curto: o que pesa é a transcrição do vídeo. */
function useCustoComparacao() {
  const roteiro = useEditor((s) => s.roteiro)
  const segs = useEditor((s) => s.segs)
  const decExemplo = useEditor((s) => s.decExemplo)
  return useMemo(() => {
    if (decExemplo || !segs) return null
    const ed = useEditor.getState()
    const chars = montarPedido(segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: roteiro.trim() || '-' }).length
    return somar({ nome: 'Comparação com o roteiro (Claude)', usd: estimarDecupagem(chars) })
  }, [roteiro, segs, decExemplo])
}

/** O roteiro e o botão que compara; depois, o parecer. Com `aoFechar`, está na janela. */
export function PainelComparacao({ aoFechar }: { aoFechar?: () => void }) {
  const temTexto = useEditor((s) => !!s.roteiro.trim())
  const temComparacao = useEditor((s) => !!s.comparacao)
  const { pct, msg } = useComparando()
  const lendo = useLeitura((s) => !!s.lendo)
  const [editando, setEditando] = useState(false)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])
  const est = useCustoComparacao()
  const ocupado = pct != null
  const { sobre, eventos } = useSoltarRoteiro((f) => {
    if (ocupado) return
    setEditando(true)
    void carregarRoteiro(f)
  })
  const parecer = temComparacao && !editando && !ocupado
  return (
    <section className={'cprot pr-api' + (aoFechar ? ' emjan' : '') + (sobre ? ' sobre' : '')} aria-label="Comparar com o seu roteiro" {...eventos}>
      <div className="cpin">
        <header className="cpcab">
          <i className="blic">
            <Traco d={FOLHA} />
          </i>
          <div>
            <b>{parecer ? 'Parecer do roteiro' : 'Comparar com o seu roteiro'}</b>
            {!parecer && !temComparacao && <em>opcional</em>}
            {!parecer && <small>{ROTEIRO_FRASE}</small>}
          </div>
          {temComparacao && !ocupado && (
            <button type="button" className="cpbt" onClick={() => setEditando(!editando)}>
              {parecer && <IconeLapis />}
              {parecer ? 'Editar o roteiro' : 'Ver o parecer'}
            </button>
          )}
          {aoFechar && <BotaoFechar aoClicar={aoFechar} />}
        </header>
        {parecer ? (
          <>
            <ParecerRoteiro aoIr={aoFechar} />
            {aoFechar && (
              <footer className="cppe">
                <button type="button" className="trok" onClick={aoFechar}>
                  Ver nas falas
                </button>
              </footer>
            )}
          </>
        ) : (
          <>
            <ExemploRoteiro />
            <CaixaRoteiro
              ocupado={ocupado}
              foco={!!aoFechar}
              aoTirar={() => {
                useComparando.setState({ msg: '' })
                useEditor.getState().set({ comparacao: null, roteiroUsado: '' })
              }}
            />
            {msg && <div className="cperro">{msg}</div>}
            <footer className="cppe">
              {/* quando dá certo, o parecer toma o lugar da caixa */}
              <BotaoIA pct={ocupado ? pct / 100 : null} off={!temTexto || lendo} est={est} aoClicar={async () => (await comparar()) && vivo.current && setEditando(false)}>
                {ocupado ? (
                  <>Comparando com a gravação… {Math.round(pct)}%</>
                ) : temComparacao ? (
                  'Comparar de novo'
                ) : (
                  'Comparar com a gravação'
                )}
              </BotaoIA>
            </footer>
          </>
        )}
      </div>
    </section>
  )
}
