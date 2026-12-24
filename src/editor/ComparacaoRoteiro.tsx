// Comparação da gravação com o roteiro planejado (opcional), na Decupagem: no vídeo horizontal, o botão que abre a janela
// para colar o roteiro; no vertical, a coluna do meio. E o resumo do que ainda falta resolver. Os apontamentos aparecem nas falas (Roteiro.tsx); o que já foi cortado some.
import { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { avaliarComparacao } from '../core/validacao'
import { lerRoteiro } from '../lib/roteiro'
import { BarraViva } from './BarraViva'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { comparacaoExemplo, decupar, montarPedido } from './decupagem'
import { estimarDecupagem, somar } from './estimativaIA'
import { useEditor } from './store'

/** Quantos apontamentos ainda estão pendentes (some enquanto não há comparação). */
export function ResumoComparacao() {
  const comparacao = useEditor((s) => s.comparacao)
  const items = useEditor((s) => s.items)
  if (!comparacao) return null
  const lista = avaliarComparacao(comparacao, items)
  const pend = lista.filter((x) => x.st === 'pendente')
  const res = lista.length - pend.length
  const n = (t: string) => pend.filter((x) => x.c.tipo === t).length
  return (
    <div className="valsum">
      <div className="lab">Comparação com o roteiro</div>
      <div className="csg">
        <span><b>{n('faltou')}</b>faltaram</span>
        <span><b>{n('diverge')}</b>diferentes</span>
        <span><b>{n('a_mais')}</b>a mais</span>
      </div>
      <div className="vnote">
        {res ? res + (res > 1 ? ' apontamentos já resolvidos' : ' apontamento já resolvido') + ' pelos cortes · ' : ''}
        Ajuste os cortes: a lista se atualiza sozinha.
      </div>
    </div>
  )
}

export function BotaoComparar() {
  const temComparacao = useEditor((s) => !!s.comparacao)
  const [janela, setJanela] = useState(false)
  return (
    <>
      <button type="button" className="vcomp" onClick={() => setJanela(true)}>
        {temComparacao ? 'Comparar de novo com o roteiro' : 'Comparar com o roteiro (opcional)'}
      </button>
      {janela && <JanelaRoteiro temComparacao={temComparacao} aoFechar={() => setJanela(false)} />}
    </>
  )
}

/** Janela flutuante: colar ou enviar o roteiro e comparar com a gravação (com a prévia do custo). */
function JanelaRoteiro({ temComparacao, aoFechar }: { temComparacao: boolean; aoFechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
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
      className="dlg dlgrot"
      aria-label="Comparar com o roteiro"
      onCancel={(e) => {
        e.preventDefault()
        fechar()
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar()
      }}
    >
      <div className="dlghead">
        <b>Comparar com o roteiro</b>
        <button type="button" className="dlgx" aria-label="Fechar" onClick={fechar}>
          ✕
        </button>
      </div>
      <CaixaRoteiro temComparacao={temComparacao} aoComparar={fechar} />
    </dialog>
  )
}

const ACCEPT = '.txt,.md,.docx,.srt,.vtt,text/plain'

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
  // é outra chamada à IA e demora: enquanto ela não manda nada, a barra anda devagar sozinha até 15%
  let p = 0
  const mostra = (v: number) => {
    p = Math.max(p, Math.min(99, v))
    useComparando.setState({ pct: p })
  }
  useComparando.setState({ msg: '' })
  mostra(0)
  const tv = window.setInterval(() => p < 15 && mostra(p + 0.5), 400)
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
    clearInterval(tv)
  }
}

/** Custo estimado da comparação (só o admin vê). */
function CustoComparacao() {
  const roteiro = useEditor((s) => s.roteiro)
  const segs = useEditor((s) => s.segs)
  const decExemplo = useEditor((s) => s.decExemplo)
  const ocupado = useComparando((s) => s.pct != null)
  const admin = useEhAdmin()
  if (!admin || ocupado || decExemplo || !segs || !roteiro.trim()) return null
  const ed = useEditor.getState()
  const chars = montarPedido(segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: roteiro.trim() }).length
  return <CustoEstimado est={somar({ nome: 'Comparação com o roteiro (Claude)', usd: estimarDecupagem(chars) })} />
}

function BarraComparando() {
  const pct = useComparando((s) => s.pct)
  if (pct == null) return null
  return (
    <div className="vbar">
      <div className="vbarl">
        <span>Comparando o roteiro com a gravação…</span>
        <b>{Math.round(pct)}%</b>
      </div>
      <BarraViva pct={pct} tipo="api" estado="viva" />
    </div>
  )
}

function TextoRoteiro({ aoFocar }: { aoFocar?: () => void }) {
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

function EntradaArquivo({ ref }: { ref: React.Ref<HTMLInputElement> }) {
  return (
    <input
      ref={ref}
      type="file"
      accept={ACCEPT}
      hidden
      onChange={(ev) => {
        const f = ev.target.files?.[0]
        ev.target.value = ''
        if (f) void carregarRoteiro(f)
      }}
    />
  )
}

/** Caixa da janela (vídeo horizontal): colar ou enviar o roteiro e comparar. */
function CaixaRoteiro({ temComparacao, aoComparar }: { temComparacao: boolean; aoComparar: () => void }) {
  const ocupado = useComparando((s) => s.pct != null)
  const msg = useComparando((s) => s.msg)
  const arqRef = useRef<HTMLInputElement>(null)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])
  const { sobre, eventos } = useSoltarRoteiro()
  return (
    <div className={'valtop soltavel' + (sobre ? ' over' : '')} {...eventos}>
      <BarraComparando />
      <div className="vtst">
        {temComparacao ? 'Já existe uma comparação: comparar de novo troca o resultado. ' : ''}
        Cole o roteiro e a IA compara com a gravação: falas puladas, trechos diferentes e o que foi dito a mais.
      </div>
      <TextoRoteiro />
      <div className="vtact">
        <button type="button" className="btnp" disabled={ocupado} onClick={async () => (await comparar()) && vivo.current && aoComparar()}>
          Iniciar comparação com roteiro
        </button>
        <button type="button" disabled={ocupado} onClick={() => arqRef.current?.click()}>
          Enviar arquivo
        </button>
        <span className="vtst">{msg}</span>
      </div>
      <CustoComparacao />
      <EntradaArquivo ref={arqRef} />
    </div>
  )
}

/**
 * Coluna do meio da Decupagem no vídeo vertical: enviar (ou colar) o roteiro, comparar com a gravação e acompanhar o que
 * falta resolver.
 */
export function PainelComparacao() {
  const temTexto = useEditor((s) => !!s.roteiro.trim())
  const info = useEditor((s) => s.roteiroInfo)
  const temComparacao = useEditor((s) => !!s.comparacao)
  const ocupado = useComparando((s) => s.pct != null)
  const msg = useComparando((s) => s.msg)
  const [colando, setColando] = useState(false)
  const arqRef = useRef<HTMLInputElement>(null)
  const { sobre, eventos } = useSoltarRoteiro()
  const escolher = () => arqRef.current?.click()
  const [nome, tam] = info.includes(' · ') ? [info.slice(0, info.lastIndexOf(' · ')), info.slice(info.lastIndexOf(' · ') + 3)] : ['Roteiro colado', info]
  return (
    <section className={'comprot' + (sobre ? ' over' : '')} aria-label="Comparar com o roteiro" {...eventos}>
      <div className="iarotcab">
        <span className="iarotico" aria-hidden="true">
          <IconeFolha />
        </span>
        <b>Comparar com o roteiro</b>
        <em>opcional</em>
      </div>
      <p className="iarottxt">
        Tem o roteiro do vídeo? A IA compara com a gravação e mostra as falas puladas, os trechos diferentes e o que foi dito a
        mais.
      </p>
      <ResumoComparacao />
      {temTexto || colando ? (
        <>
          <div className="iarotarq">
            <IconeFolha />
            <div className="iarotinfo">
              <b title={temTexto ? nome : undefined}>{temTexto ? nome : 'Cole o roteiro abaixo'}</b>
              <small>{temTexto ? tam : 'ou envie o arquivo'}</small>
            </div>
            <button type="button" onClick={escolher} disabled={ocupado}>
              {temTexto ? 'Trocar' : 'Enviar arquivo'}
            </button>
            <button
              type="button"
              className="iarottira"
              disabled={ocupado}
              aria-label="Tirar o roteiro"
              title={temComparacao ? 'Tirar o roteiro e os apontamentos' : 'Tirar o roteiro'}
              onClick={() => {
                setColando(false)
                useComparando.setState({ msg: '' })
                useEditor.getState().set({ roteiro: '', roteiroInfo: '', comparacao: null, roteiroUsado: '' })
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
          <TextoRoteiro aoFocar={() => setColando(true)} />
          <BarraComparando />
          {msg && <div className="iaroterro">{msg}</div>}
          <div className="comprotpe">
            <button type="button" className="btnp" disabled={ocupado || !temTexto} onClick={() => void comparar()}>
              {temComparacao ? 'Comparar de novo com o roteiro' : 'Iniciar comparação com roteiro'}
            </button>
            <CustoComparacao />
          </div>
        </>
      ) : (
        <>
          <button type="button" className={'iarotsolta' + (sobre ? ' sobre' : '')} onClick={escolher}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
            </svg>
            <b>Enviar meu roteiro</b>
            <small>Arraste aqui ou clique · DOCX, TXT, MD, SRT ou VTT</small>
          </button>
          {msg && <div className="iaroterro">{msg}</div>}
          <button type="button" className="comprotcola" onClick={() => setColando(true)}>
            ou cole o texto do roteiro
          </button>
        </>
      )}
      <EntradaArquivo ref={arqRef} />
    </section>
  )
}

function IconeFolha() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </svg>
  )
}
