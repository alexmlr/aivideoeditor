// Comparação da gravação com o roteiro planejado (opcional), na Decupagem: o botão que abre a janela para colar o roteiro
// e o resumo do que ainda falta resolver. Os apontamentos aparecem nas falas (Roteiro.tsx); o que já foi cortado some.
import { useEffect, useRef, useState } from 'react'
import { avaliarComparacao } from '../core/validacao'
import { lerRoteiro } from '../lib/roteiro'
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

/**
 * Caixa para colar (ou arrastar) o roteiro e comparar com a gravação. A comparação refaz a chamada da IA com os
 * trechos guardados e só aproveita a "comparacao", sem mexer nos cortes. Com a decupagem de exemplo, a comparação
 * também é a de exemplo (não gasta créditos).
 */
function CaixaRoteiro({ temComparacao, aoComparar }: { temComparacao: boolean; aoComparar: () => void }) {
  const roteiro = useEditor((s) => s.roteiro)
  const set = useEditor((s) => s.set)
  const [msg, setMsg] = useState('')
  const [pct, setPct] = useState<number | null>(null)
  const [sobre, setSobre] = useState(0)
  const arqRef = useRef<HTMLInputElement>(null)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])
  const ocupado = pct != null
  const admin = useEhAdmin()
  const segs = useEditor((s) => s.segs)
  const decExemplo = useEditor((s) => s.decExemplo)
  const custo =
    admin && !ocupado && !decExemplo && segs && roteiro.trim()
      ? (() => {
          const ed = useEditor.getState()
          const chars = montarPedido(segs, { fontes: ed.fontes, idioma: ed.idioma, falantes: ed.falantes, roteiro: roteiro.trim() }).length
          return somar({ nome: 'Comparação com o roteiro (Claude)', usd: estimarDecupagem(chars) })
        })()
      : null

  const carregar = async (f: File) => {
    try {
      const t = await lerRoteiro(f)
      set({ roteiro: t, roteiroInfo: `${f.name} · ${t.length} caracteres` })
    } catch (e) {
      setMsg('Não deu para ler: ' + ((e as Error)?.message || e))
    }
  }

  const comparar = async () => {
    const ed = useEditor.getState()
    const rt = ed.roteiro.trim()
    if (!rt) return setMsg('Cole o roteiro primeiro.')
    if (!ed.segs) return setMsg('Para comparar é preciso um vídeo transcrito.')
    setMsg('')
    // é outra chamada à IA e demora: enquanto ela não manda nada, a barra anda devagar sozinha até 15%
    let p = 0
    const mostra = (v: number) => {
      p = Math.max(p, Math.min(99, v))
      if (vivo.current) setPct(p)
    }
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
      clearInterval(tv)
      useEditor.getState().set({ comparacao: comp, roteiroUsado: rt })
      if (vivo.current) setPct(null)
      aoComparar()
    } catch (e) {
      clearInterval(tv)
      if (!vivo.current) return
      setPct(null)
      setMsg('Não deu para comparar: ' + ((e as Error)?.message || e))
    }
  }

  return (
    <div
      className={'valtop soltavel' + (sobre > 0 ? ' over' : '')}
      onDragEnter={(e) => (e.preventDefault(), setSobre((n) => n + 1))}
      onDragOver={(e) => {
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'copy'
      }}
      onDragLeave={() => setSobre((n) => Math.max(0, n - 1))}
      onDrop={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setSobre(0)
        const f = e.dataTransfer.files[0]
        if (f) carregar(f)
      }}
    >
      {ocupado && (
        <div className="vbar">
          <div className="vbarl">
            <span>Comparando o roteiro com a gravação…</span>
            <b>{Math.round(pct)}%</b>
          </div>
          <div className="vbart">
            <i style={{ width: pct + '%' }} />
          </div>
        </div>
      )}
      <div className="vtst">
        {temComparacao ? 'Já existe uma comparação: comparar de novo troca o resultado. ' : ''}
        Cole o roteiro e a IA compara com a gravação: falas puladas, trechos diferentes e o que foi dito a mais.
      </div>
      <textarea
        spellCheck={false}
        placeholder="Cole aqui o texto do roteiro"
        value={roteiro}
        disabled={ocupado}
        onChange={(ev) => {
          const n = ev.target.value.trim().length
          set({ roteiro: ev.target.value, roteiroInfo: n ? n + ' caracteres' : '' })
        }}
      />
      <div className="vtact">
        <button type="button" className="btnp" disabled={ocupado} onClick={comparar}>
          Iniciar comparação com roteiro
        </button>
        <button type="button" disabled={ocupado} onClick={() => arqRef.current?.click()}>
          Enviar arquivo
        </button>
        <span className="vtst">{msg}</span>
      </div>
      <CustoEstimado est={custo} />
      <input
        ref={arqRef}
        type="file"
        accept=".txt,.md,.docx,.srt,.vtt,text/plain"
        hidden
        onChange={(ev) => {
          const f = ev.target.files?.[0]
          ev.target.value = ''
          if (f) carregar(f)
        }}
      />
    </div>
  )
}
