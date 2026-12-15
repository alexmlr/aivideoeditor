// Etapa Validação (igual ao protótipo): o texto já cortado, sem edição, comparado com o roteiro planejado. O que
// faltou gravar, o que ficou diferente e o que foi dito a mais aparecem no roteiro; o que já foi cortado some.
// O cartão embaixo da prévia tem o estado da comparação (ou a caixa para colar o roteiro e "Comparar com a IA"),
// o resumo e "Ir para Inserção de Mídias".
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { avaliarComparacao } from '../core/validacao'
import { lerRoteiro } from '../lib/roteiro'
import { useTrechos } from './agora'
import { desligarGrade } from './BotaoGrade'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { comparacaoExemplo, decupar, montarPedido } from './decupagem'
import { estimarDecupagem, somar } from './estimativaIA'
import { previaAtual } from './previa'
import { useEditor } from './store'
import { TelaEdicao } from './TelaEdicao'

/** Colar ou trocar o roteiro aqui: desligado (o roteiro entra no Upload). O código fica para voltar, se precisar. */
const TROCAR_ROTEIRO_LIGADO = false

export function Validacao() {
  const pronto = useEditor((s) => s.pronto)
  const cortesOk = useEditor((s) => s.cortesOk)
  const comparacao = useEditor((s) => s.comparacao)
  const set = useEditor((s) => s.set)
  const { items } = useTrechos()
  const nav = useNavigate()
  const [editando, setEditando] = useState(false)
  // janela flutuante "Comparar com o roteiro"
  const [janela, setJanela] = useState(false)
  // como na Decupagem: a prévia abre sem a grade (o botão liga de novo, se quiser)
  useEffect(() => {
    if (pronto && cortesOk) desligarGrade()
  }, [pronto, cortesOk])
  if (!pronto || !cortesOk) return <Navigate to="/editor" replace />

  const lista = avaliarComparacao(comparacao, items)
  const pend = lista.filter((x) => x.st === 'pendente')
  const res = lista.length - pend.length
  const n = (t: string) => pend.filter((x) => x.c.tipo === t).length
  const s = (k: number, um: string, varios: string) => (k > 1 ? varios : um)
  const mostrarEditor = TROCAR_ROTEIRO_LIGADO && (!comparacao || editando)

  return (
    <TelaEdicao
      etapa="val"
      modo="val"
      titulo="Valide com o roteiro"
      texto="O texto já cortado comparado com o roteiro: o que faltou gravar, o que ficou diferente e o que foi dito a mais. O que você já cortou não aparece."
      ajuste={mostrarEditor}
      cartao={
        <div className="card cutcard valcard">
          {mostrarEditor ? (
            <CaixaRoteiro temComparacao={!!comparacao} aoCancelar={() => setEditando(false)} aoComparar={() => setEditando(false)} />
          ) : TROCAR_ROTEIRO_LIGADO ? (
            <div className="valtop">
              <span className="ok">✓ Comparado com o roteiro</span> ·{' '}
              {pend.length ? pend.length + ' ' + s(pend.length, 'ponto', 'pontos') + ' para conferir' : 'nada pendente: o que ficou no vídeo bate com o roteiro'}
              {res ? ' · ' + res + ' já ' + s(res, 'resolvido', 'resolvidos') + ' na decupagem' : ''}{' '}
              <button type="button" className="lnk" onClick={() => setEditando(true)}>
                Trocar roteiro
              </button>
            </div>
          ) : null}
          {comparacao && (
          <div className="valsum">
            <div className="lab">Comparação com o roteiro</div>
            {comparacao ? (
              <>
                <div className="csg">
                  <span><b>{n('faltou')}</b>faltaram</span>
                  <span><b>{n('diverge')}</b>diferentes</span>
                  <span><b>{n('a_mais')}</b>a mais</span>
                </div>
                <div className="vnote">
                  {res ? res + ' ' + s(res, 'apontamento', 'apontamentos') + ' já ' + s(res, 'resolvido', 'resolvidos') + ' na decupagem · ' : ''}
                  Volte aos Cortes para ajustar; a lista se atualiza sozinha.
                </div>
              </>
            ) : null}
          </div>
          )}
          <button type="button" className="vcomp" onClick={() => setJanela(true)}>
            {comparacao ? 'Comparar de novo com o roteiro' : 'Comparar com o roteiro'}
          </button>
          {janela && <JanelaRoteiro temComparacao={!!comparacao} aoFechar={() => setJanela(false)} />}
          <button
            type="button"
            className="export"
            id="conferir"
            onClick={() => {
              previaAtual.p?.pause()
              set({ validacaoOk: true })
              nav('/inserts')
            }}
          >
            Ir para Inserção de Mídias
          </button>
        </div>
      }
    />
  )
}

/** Janela flutuante do Refinamento: colar ou enviar o roteiro e comparar com a gravação (com a prévia do custo). */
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
      <CaixaRoteiro temComparacao={temComparacao} naJanela aoCancelar={fechar} aoComparar={fechar} />
    </dialog>
  )
}

/**
 * Caixa para colar (ou arrastar) o roteiro e comparar com a gravação. A comparação refaz a chamada da IA com os
 * trechos guardados e só aproveita a "comparacao", sem mexer nos cortes. Com a decupagem de exemplo, a comparação
 * também é a de exemplo (não gasta créditos).
 */
function CaixaRoteiro({
  temComparacao,
  naJanela = false,
  aoCancelar,
  aoComparar,
}: {
  temComparacao: boolean
  naJanela?: boolean
  aoCancelar: () => void
  aoComparar: () => void
}) {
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
      {!naJanela && <b>{temComparacao ? 'Trocar o roteiro' : 'Sem roteiro para comparar'}</b>}
      <div className="vtst">
        {naJanela && temComparacao ? 'Já existe uma comparação: comparar de novo troca o resultado. ' : ''}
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
          {naJanela ? 'Iniciar comparação com roteiro' : 'Comparar com a IA'}
        </button>
        <button type="button" disabled={ocupado} onClick={() => arqRef.current?.click()}>
          Enviar arquivo
        </button>
        {temComparacao && !naJanela && (
          <button type="button" disabled={ocupado} onClick={aoCancelar}>
            Cancelar
          </button>
        )}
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
