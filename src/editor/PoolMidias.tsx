// Pool de mídias (Inserção de Mídias, visão "Pool de mídias"): pastas em abas, a grade das mídias enviadas e a dica
// "Arraste a mídia para a Linha do Tempo ou para o Roteiro". As mídias ficam só neste computador (ver pool.ts).
import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtDur } from './formato'
import {
  apagarMidia, apagarPasta, ARRASTE_POOL, carregarPool, criarPasta, enviarParaPool, moverParaPasta, renomearPasta, usePool,
  type MidiaPool,
} from './pool'
import { useEditor } from './store'
import { CAMADAS_MAX, insDe } from '../core/inserts'
import { inserirNaAgulha } from './insercaoPool'

export function PoolMidias() {
  const { carregado, midias, pastas, aberta, busca, enviando, erro } = usePool()
  const items = useEditor((s) => s.items)
  const arqRef = useRef<HTMLInputElement>(null)
  const [novaPasta, setNovaPasta] = useState(false)
  const [soltandoArq, setSoltandoArq] = useState(false)
  useEffect(() => {
    carregarPool()
  }, [])

  // quantas vezes cada mídia do pool está em uso no projeto
  const usos = useMemo(() => {
    const n = new Map<string, number>()
    for (const it of items) {
      if (it.type !== 'row' || it.cut) continue
      for (let c = 0; c < CAMADAS_MAX; c++) {
        const v = insDe(it, c)
        const id = v && v.kind === 'up' ? (v.pool as string | undefined) : undefined
        if (id) n.set(id, (n.get(id) || 0) + 1)
      }
    }
    return n
  }, [items])

  const q = busca.trim().toLowerCase()
  const lista = midias.filter((m) => (aberta == null || m.pasta === aberta) && (!q || m.nome.toLowerCase().includes(q)))
  const contagem = (id: string) => midias.filter((m) => m.pasta === id).length
  const temArquivos = (e: React.DragEvent) => [...e.dataTransfer.types].includes('Files')

  return (
    <section
      className={'pool' + (soltandoArq ? ' soltando' : '')}
      aria-label="Minhas mídias"
      onDragOver={(e) => {
        if (!temArquivos(e)) return
        e.preventDefault()
        setSoltandoArq(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setSoltandoArq(false)
      }}
      onDrop={(e) => {
        if (!temArquivos(e)) return
        e.preventDefault()
        setSoltandoArq(false)
        enviarParaPool([...e.dataTransfer.files])
      }}
    >
      <div className="poolhead">
        <div className="chips" role="tablist" aria-label="Pastas">
          {novaPasta ? (
            <CampoPasta
              aoConfirmar={async (n) => {
                setNovaPasta(false)
                await criarPasta(n)
              }}
              aoCancelar={() => setNovaPasta(false)}
            />
          ) : (
            <button type="button" className="chip nova" onClick={() => setNovaPasta(true)}>
              + Nova pasta
            </button>
          )}
          <Chip ativa={aberta == null} rotulo={'Todas · ' + midias.length} aoAbrir={() => usePool.setState({ aberta: null })} aoReceber={(id) => moverParaPasta(id, null)} />
          {pastas.map((p) => (
            <Chip
              key={p.id}
              ativa={aberta === p.id}
              rotulo={p.nome + ' · ' + contagem(p.id)}
              nome={p.nome}
              aoAbrir={() => usePool.setState({ aberta: p.id })}
              aoReceber={(id) => moverParaPasta(id, p.id)}
              aoRenomear={(n) => renomearPasta(p.id, n)}
              aoApagar={() => {
                if (confirm('Apagar a pasta "' + p.nome + '"? As mídias dela continuam em Minhas mídias, em Todas.')) apagarPasta(p.id)
              }}
            />
          ))}
        </div>
        <div className="poolacoes">
          <input
            className="poolbusca"
            type="search"
            placeholder="Buscar mídia…"
            aria-label="Buscar em Minhas mídias"
            value={busca}
            onChange={(e) => usePool.setState({ busca: e.target.value })}
          />
          <button type="button" className="poolenviar" onClick={() => arqRef.current?.click()}>
            ⤒ Enviar mídias
          </button>
          <input
            ref={arqRef}
            type="file"
            accept="image/*,video/*"
            multiple
            hidden
            onChange={(e) => {
              const fs = [...(e.target.files || [])]
              e.target.value = ''
              enviarParaPool(fs)
            }}
          />
        </div>
      </div>
      {erro && <div className="poolerro">{erro}</div>}
      <div className="poolgrade">
        {lista.map((m) => (
          <CartaoMidia key={m.id} m={m} usos={usos.get(m.id) || 0} />
        ))}
        {enviando > 0 && (
          <div className="pmid carregando" aria-live="polite">
            <div className="th">Lendo…</div>
            <div className="nm">{enviando} arquivo(s)</div>
          </div>
        )}
        {carregado && !lista.length && !enviando && (
          <button type="button" className="poolvazio" onClick={() => arqRef.current?.click()}>
            {midias.length && (q || aberta != null) ? (
              q ? 'Nenhuma mídia com "' + busca.trim() + '".' : 'Pasta vazia. Arraste mídias para a aba dela, ou envie com ela aberta.'
            ) : (
              <>
                <b>Envie suas imagens e vídeos</b>
                <span>Arraste arquivos para cá ou clique para escolher no computador. Eles ficam guardados neste computador para os próximos vídeos.</span>
              </>
            )}
          </button>
        )}
      </div>
      <div className="pooldica" aria-hidden="true">
        {/* setas fora da caixa: para baixo (linha do tempo) à esquerda, para a direita (roteiro) à direita */}
        <span className="baixo">
          <Seta vb="0 0 24 24" d="M5 9l7 7 7-7" />
          <Seta vb="0 0 24 24" d="M5 9l7 7 7-7" />
          <Seta vb="0 0 24 24" d="M5 9l7 7 7-7" />
        </span>
        <span className="txt">
          Clique no botão <b className="tag">+ Inserir</b> na mídia ou arraste para a Linha do Tempo ou para o Roteiro
        </span>
        <span className="dir">
          <Seta vb="0 0 14 48" d="M3 3l8 21-8 21" />
          <Seta vb="0 0 14 48" d="M3 3l8 21-8 21" />
          <Seta vb="0 0 14 48" d="M3 3l8 21-8 21" />
        </span>
      </div>
    </section>
  )
}

const Seta = ({ d, vb }: { d: string; vb: string }) => (
  <svg viewBox={vb} preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)

function CartaoMidia({ m, usos }: { m: MidiaPool; usos: number }) {
  return (
    <div
      className={'pmid' + (usos ? ' usada' : '')}
      draggable
      title={m.nome + (m.video ? ' · ' + fmtDur(m.dur || 0) : '') + ' · arraste para a linha do tempo ou para uma fala'}
      onDragStart={(e) => {
        e.dataTransfer.setData(ARRASTE_POOL, m.id)
        e.dataTransfer.setData('text/plain', m.nome)
        e.dataTransfer.effectAllowed = 'copyMove'
        usePool.setState({ arrastando: m })
      }}
      onDragEnd={() => usePool.setState({ arrastando: null })}
    >
      <div className="th">
        {m.thumb ? <img alt="" src={m.thumb} draggable={false} /> : <span className="semth">{m.video ? 'vídeo' : 'imagem'}</span>}
        {usos > 0 && <u>usada {usos}×</u>}
        <em>{m.video ? fmtDur(m.dur || 0) : 'IMG'}</em>
        <button
          type="button"
          className="pmrem"
          aria-label={'Tirar ' + m.nome + ' de Minhas mídias'}
          title="Tirar de Minhas mídias"
          onClick={(e) => {
            e.stopPropagation()
            if (confirm('Tirar "' + m.nome + '" de Minhas mídias? Os inserts que já usam a mídia continuam no vídeo.')) apagarMidia(m.id)
          }}
        >
          ×
        </button>
        <button
          type="button"
          className="pmins"
          aria-label={'Inserir ' + m.nome + ' onde a agulha está'}
          title="Inserir onde a agulha está"
          onClick={(e) => {
            e.stopPropagation()
            inserirNaAgulha(m.id)
          }}
        >
          + Inserir
        </button>
      </div>
      <div className="nm">{m.nome}</div>
    </div>
  )
}

function Chip(p: {
  ativa: boolean
  rotulo: string
  nome?: string
  aoAbrir: () => void
  aoReceber: (midiaId: string) => void
  aoRenomear?: (n: string) => void
  aoApagar?: () => void
}) {
  const [editando, setEditando] = useState(false)
  const [alvo, setAlvo] = useState(false)
  if (editando && p.aoRenomear)
    return <CampoPasta inicial={p.nome} aoConfirmar={(n) => (setEditando(false), p.aoRenomear!(n))} aoCancelar={() => setEditando(false)} />
  return (
    <span
      className={'chip' + (p.ativa ? ' on' : '') + (alvo ? ' alvo' : '')}
      role="tab"
      aria-selected={p.ativa}
      tabIndex={0}
      title={p.aoRenomear ? 'Clique duas vezes para renomear · solte uma mídia aqui para mover' : 'Solte uma mídia aqui para tirá-la da pasta'}
      onClick={p.aoAbrir}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), p.aoAbrir())}
      onDoubleClick={() => p.aoRenomear && setEditando(true)}
      onDragOver={(e) => {
        if (![...e.dataTransfer.types].includes(ARRASTE_POOL)) return
        e.preventDefault()
        setAlvo(true)
      }}
      onDragLeave={() => setAlvo(false)}
      onDrop={(e) => {
        const id = e.dataTransfer.getData(ARRASTE_POOL)
        setAlvo(false)
        if (!id) return
        e.preventDefault()
        e.stopPropagation()
        p.aoReceber(id)
      }}
    >
      {p.rotulo}
      {p.ativa && p.aoApagar && (
        <button
          type="button"
          className="chipx"
          aria-label={'Apagar a pasta ' + p.nome}
          title="Apagar a pasta"
          onClick={(e) => {
            e.stopPropagation()
            p.aoApagar!()
          }}
        >
          ×
        </button>
      )}
    </span>
  )
}

function CampoPasta({ inicial = '', aoConfirmar, aoCancelar }: { inicial?: string; aoConfirmar: (n: string) => void; aoCancelar: () => void }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  const ok = () => {
    const n = ref.current?.value.trim() || ''
    if (n) aoConfirmar(n)
    else aoCancelar()
  }
  return (
    <input
      ref={ref}
      className="chip campo"
      defaultValue={inicial}
      placeholder="Nome da pasta"
      aria-label="Nome da pasta"
      maxLength={40}
      onBlur={ok}
      onKeyDown={(e) => {
        if (e.key === 'Enter') ok()
        if (e.key === 'Escape') aoCancelar()
      }}
    />
  )
}

/**
 * Caixa da fala no roteiro (visão Pool): recebe a mídia arrastada do pool. Com insert, mostra a miniatura e estica na
 * vertical pelas falas que ele cobre no tempo; as falas embaixo dela ficam sem caixa própria.
 */
/** O mesmo ícone do botão de enquadramento da prévia. */
/** Lixeira de remover (prévia, barra flutuante e menu da mídia). */
export const IconeLixeira = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 6.5h16M9.5 6.5V4.8c0-.7.6-1.3 1.3-1.3h2.4c.7 0 1.3.6 1.3 1.3v1.7M6.2 6.5l.8 12.2c.1 1 .9 1.8 1.9 1.8h6.2c1 0 1.8-.8 1.9-1.8l.8-12.2M10.2 10.5v6M13.8 10.5v6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

export const IconeEnq = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 3v14h14M3 7h14v14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
