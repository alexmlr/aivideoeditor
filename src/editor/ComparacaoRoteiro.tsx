// Comparação da gravação com o roteiro planejado (opcional), na Decupagem. No vídeo vertical de uma parte, ela fica na coluna do meio; no de várias,
// numa faixa embaixo delas; no horizontal, num botão embaixo do roteiro: os dois abrem uma janela. Os três cartões dizem o que a IA procura e, depois de comparar,
// quanto falta resolver de cada coisa. Os apontamentos aparecem nas falas (Roteiro.tsx); o que já foi cortado some.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { avaliarComparacao } from '../core/validacao'
import { lerRoteiro } from '../lib/roteiro'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado } from './CustoEstimado'
import { comparacaoExemplo, decupar, montarPedido } from './decupagem'
import { estimarDecupagem, somar } from './estimativaIA'
import { andamento } from './funcaoIA'
import { IconeIA } from './IconeIA'
import { Ilustra } from './Ilustra'
import { useEditor } from './store'
import './decupagem.css'

const ACCEPT = '.txt,.md,.docx,.srt,.vtt,text/plain'
const FOLHA = 'M13.5 3.5H7.2a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9.6a2 2 0 0 0 2-2V8.8zM13.5 3.5v5.3h5.3M8.8 13h6.4M8.8 16.6h4'
const ENVIAR = 'M12 15.5V4.5M7.5 9L12 4.5 16.5 9M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3'
const COLAR = 'M9 4.8H7a2 2 0 0 0-2 2v11.7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.8a2 2 0 0 0-2-2h-2M10 3.2h4a1 1 0 0 1 1 1v1.4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V4.2a1 1 0 0 1 1-1zM8.8 12h6.4M8.8 15.6h4'
const TIRAR = 'M6.5 6.5l11 11M17.5 6.5l-11 11'
const CERTO = 'M5 12.5l4.5 4.5L19 7.5'

const TIPOS = [
  ['faltou', 'Falas puladas', 'Estão no roteiro e não foram gravadas'],
  ['diverge', 'Trechos diferentes', 'Foram ditos de outro jeito'],
  ['a_mais', 'Dito a mais', 'Não estava no roteiro'],
] as const

/** O que a IA procura e, depois de comparar, quantos apontamentos de cada tipo ainda estão pendentes. */
function Cartoes() {
  const comparacao = useEditor((s) => s.comparacao)
  const items = useEditor((s) => s.items)
  const lista = comparacao && avaliarComparacao(comparacao, items)
  const resolvidos = lista ? lista.filter((x) => x.st !== 'pendente').length : 0
  return (
    <>
      <ul className={'cpcartoes' + (lista ? ' contados' : '')}>
        {TIPOS.map(([tipo, nome, desc]) => {
          const n = lista ? lista.filter((x) => x.st === 'pendente' && x.c.tipo === tipo).length : null
          return (
            <li key={tipo} className={n == null ? undefined : n ? 'pend' : 'zero pr-local'} title={desc}>
              <Ilustra k={tipo} />
              <div>
                <b>{nome}</b>
                <small>{n == null ? desc : n ? 'para conferir' : 'nada pendente'}</small>
              </div>
              {n != null && <strong>{n}</strong>}
            </li>
          )
        })}
      </ul>
      {lista && (
        <p className="cpnota">
          {resolvidos > 0 && (
            <b>
              <Traco d={CERTO} />
              {resolvidos + (resolvidos > 1 ? ' apontamentos já resolvidos' : ' apontamento já resolvido')} pelos cortes
            </b>
          )}
          <span>Ajuste os cortes: a lista se atualiza sozinha.</span>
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
      <Cartoes />
    </section>
  ) : null
}

/** Vídeo vertical em várias partes: uma faixa discreta embaixo delas. Abre a mesma janela, e o arquivo também pode ser solto nela. */
export function FaixaComparacao() {
  const tem = useEditor((s) => !!s.comparacao)
  const temTexto = useEditor((s) => !!s.roteiro.trim())
  const { pct, msg } = useComparando()
  const [janela, setJanela] = useState(false)
  const { sobre, eventos } = useSoltarRoteiro()
  return (
    <section className={'cpfaixa pr-api' + (sobre ? ' sobre' : '')} aria-label="Comparar com o seu roteiro" {...eventos} onDrop={(e) => (eventos.onDrop(e), setJanela(true))}>
      {tem && <Cartoes />}
      <div>
        <Traco d={FOLHA} />
        <span>
          <b>{sobre ? 'Solte o roteiro aqui' : tem ? 'Comparado com o seu roteiro' : 'Tem um roteiro?'}</b>
          <small>{pct != null ? 'Comparando com a gravação… ' + Math.round(pct) + '%' : msg ? 'Não deu certo. Abra para ver.' : tem ? 'Ajuste os cortes: a lista se atualiza sozinha.' : 'Opcional: a Zivo IA mostra o que você pulou ou disse diferente.'}</small>
        </span>
        <button type="button" className="cpbt" data-zivo="roteiro" onClick={() => setJanela(true)}>
          {pct != null ? 'Ver' : tem ? 'Comparar de novo' : temTexto ? 'Continuar' : 'Comparar'}
        </button>
      </div>
      {janela && <JanelaRoteiro aoFechar={() => setJanela(false)} />}
    </section>
  )
}

/** Vídeo horizontal: o botão que abre a comparação. Fechando a janela no meio, o andamento continua nele. */
export function BotaoComparar() {
  const temComparacao = useEditor((s) => !!s.comparacao)
  const { pct, msg } = useComparando()
  const [janela, setJanela] = useState(false)
  const indo = pct != null
  return (
    <>
      <button type="button" className={'cpabre' + (indo ? ' indo anelvivo pr-api' : '')} data-zivo="roteiro" onClick={() => setJanela(true)}>
        {indo && <i style={{ width: pct + '%' }} aria-hidden="true" />}
        <IconeIA />
        <span>
          <b>{temComparacao ? 'Comparar de novo com o seu roteiro' : 'Comparar com o seu roteiro'}</b>
          <small>{indo ? 'Comparando… ' + Math.round(pct) + '%' : msg ? 'Não deu certo. Abra para ver' : 'opcional'}</small>
        </span>
      </button>
      {janela && <JanelaRoteiro aoFechar={() => setJanela(false)} />}
    </>
  )
}

function JanelaRoteiro({ aoFechar }: { aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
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

async function carregarRoteiro(f: File) {
  try {
    const t = await lerRoteiro(f)
    useEditor.getState().set({ roteiro: t, roteiroInfo: `${f.name} · ${t.length} caracteres` })
    useComparando.setState({ msg: t ? '' : 'Esse arquivo não tem texto.' })
  } catch (e) {
    useComparando.setState({ msg: 'Não deu para ler: ' + ((e as Error)?.message || e) })
  }
}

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

/** Custo estimado da comparação (em R$ para o admin, em créditos para os demais). */
function CustoComparacao() {
  const roteiro = useEditor((s) => s.roteiro)
  const segs = useEditor((s) => s.segs)
  const decExemplo = useEditor((s) => s.decExemplo)
  const ocupado = useComparando((s) => s.pct != null)
  if (ocupado || decExemplo || !segs || !roteiro.trim()) return null
  const ed = useEditor.getState()
  const chars = montarPedido(segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: roteiro.trim() }).length
  return <CustoEstimado est={somar({ nome: 'Comparação com o roteiro (Claude)', usd: estimarDecupagem(chars) })} />
}

function TextoRoteiro({ aoFocar, focado }: { aoFocar: () => void; focado: boolean }) {
  const roteiro = useEditor((s) => s.roteiro)
  const set = useEditor((s) => s.set)
  const ocupado = useComparando((s) => s.pct != null)
  return (
    <textarea
      spellCheck={false}
      aria-label="Texto do roteiro"
      placeholder="Cole aqui o texto do roteiro"
      value={roteiro}
      disabled={ocupado}
      autoFocus={focado}
      onFocus={aoFocar}
      onChange={(ev) => {
        const n = ev.target.value.trim().length
        set({ roteiro: ev.target.value, roteiroInfo: n ? n + ' caracteres' : '' })
      }}
    />
  )
}

/** Soltar o arquivo do roteiro em cima da área (n > 0 enquanto o arquivo está por cima). */
function useSoltarRoteiro() {
  const [n, setN] = useState(0)
  return {
    sobre: n > 0,
    eventos: {
      onDragEnter: (e: React.DragEvent) => (e.preventDefault(), setN((x) => x + 1)),
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'copy'
      },
      onDragLeave: () => setN((x) => Math.max(0, x - 1)),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        setN(0)
        const f = e.dataTransfer.files[0]
        if (f && useComparando.getState().pct == null) void carregarRoteiro(f)
      },
    },
  }
}

/** Enviar (ou colar) o roteiro, comparar com a gravação e acompanhar o que falta resolver. Com `aoFechar`, está na janela. */
export function PainelComparacao({ aoFechar }: { aoFechar?: () => void }) {
  const temTexto = useEditor((s) => !!s.roteiro.trim())
  const info = useEditor((s) => s.roteiroInfo)
  const temComparacao = useEditor((s) => !!s.comparacao)
  const { pct, msg } = useComparando()
  const [colando, setColando] = useState(false)
  const arqRef = useRef<HTMLInputElement>(null)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])
  const { sobre, eventos } = useSoltarRoteiro()
  const ocupado = pct != null
  const escolher = () => arqRef.current?.click()
  const sep = info.lastIndexOf(' · ')
  const [nome, tam] = sep > 0 ? [info.slice(0, sep), info.slice(sep + 3)] : ['Roteiro colado', info]
  return (
    <section className={'cprot pr-api' + (aoFechar ? ' emjan' : '') + (sobre ? ' sobre' : '')} aria-label="Comparar com o seu roteiro" {...eventos}>
      <div className="cpin">
        <header className="cpcab">
          <i className="blic">
            <Traco d={FOLHA} />
          </i>
          <b>Comparar com o seu roteiro</b>
          <em>opcional</em>
          {aoFechar && (
            <BotaoFechar aoClicar={aoFechar} />
          )}
        </header>
        <Cartoes />
        {temTexto || colando ? (
          <>
            <div className="cparq">
              <i>
                <Traco d={temTexto && sep > 0 ? FOLHA : COLAR} />
              </i>
              <div>
                <b title={temTexto ? nome : undefined}>{sobre ? 'Solte o arquivo aqui' : temTexto ? nome : 'Cole o roteiro abaixo'}</b>
                <small>{temTexto ? tam : 'ou envie o arquivo'}</small>
              </div>
              <button type="button" className="cpbt" onClick={escolher} disabled={ocupado}>
                {temTexto ? 'Trocar' : 'Enviar arquivo'}
              </button>
              <button
                type="button"
                className="cpbt so"
                disabled={ocupado}
                aria-label="Tirar o roteiro"
                title={temComparacao ? 'Tirar o roteiro e os apontamentos' : 'Tirar o roteiro'}
                onClick={() => {
                  setColando(false)
                  useComparando.setState({ msg: '' })
                  useEditor.getState().set({ roteiro: '', roteiroInfo: '', comparacao: null, roteiroUsado: '' })
                }}
              >
                <Traco d={TIRAR} />
              </button>
            </div>
            <TextoRoteiro focado={colando && !temTexto} aoFocar={() => setColando(true)} />
            {msg && <div className="cperro">{msg}</div>}
            <footer className="cppe">
              <BotaoIA
                pct={ocupado ? pct / 100 : null}
                off={!temTexto}
                // na janela, ela fecha quando dá certo: os apontamentos aparecem no roteiro, atrás dela
                aoClicar={async () => (await comparar()) && vivo.current && aoFechar?.()}
              >
                {ocupado ? (
                  <>Comparando com a gravação… {Math.round(pct)}%</>
                ) : temComparacao ? (
                  'Comparar de novo com o seu roteiro'
                ) : (
                  'Comparar com o seu roteiro'
                )}
              </BotaoIA>
              <CustoComparacao />
            </footer>
          </>
        ) : (
          <>
            {/* clicar em qualquer ponto da área também escolhe o arquivo */}
            <div className="cpsolta" onClick={escolher}>
              <Ilustra k="roteiro" />
              <b>{sobre ? 'Solte o arquivo aqui' : 'Arraste o roteiro para cá'}</b>
              <div className="cpbts">
                <button type="button" className="cpbt cheio">
                  <Traco d={ENVIAR} />
                  Enviar meu roteiro
                </button>
                <button type="button" className="cpbt" onClick={(e) => (e.stopPropagation(), setColando(true))}>
                  <Traco d={COLAR} />
                  Colar o texto
                </button>
              </div>
              <small>DOCX, TXT, MD, SRT ou VTT</small>
            </div>
            {msg && <div className="cperro">{msg}</div>}
          </>
        )}
        <input
          ref={arqRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(ev) => {
            const f = ev.target.files?.[0]
            ev.target.value = ''
            if (f) void carregarRoteiro(f)
          }}
        />
      </div>
    </section>
  )
}
