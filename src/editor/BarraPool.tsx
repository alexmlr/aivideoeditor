// A bandeja no pé de Minhas mídias: as mídias selecionadas ali (clique, Ctrl + clique ou caixa de seleção) vão para a linha
// do tempo de dois jeitos: "Inserir na Linha do Tempo" (onde a agulha está, sem IA) ou "Inserção das mídias feitas pela IA"
// (a IA escolhe o momento de cada uma; o custo fica embaixo do botão). O roteiro do usuário (opcional) guia a IA.
import { useMemo, useRef } from 'react'
import { useTrechos } from './agora'
import { BotaoIA } from './BotaoIA'
import { Traco } from './ControleVoz'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarInserirIA, somar } from './estimativaIA'
import { definirSelIA, enviarRoteiroIA, falasParaIA, iniciarInsIA, LOTE_IA, tirarRoteiroIA, useInsIA } from './insercaoIA'
import { inserirVariasNaAgulha } from './insercaoPool'
import { usePool, useSelPool } from './pool'
import { ACCEPT_ROTEIRO } from './roteiroIA'

const ROTEIRO = 'M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8zM14 3.5V8h4.5M9 12.5h6M9 16.5h4'

/** Cada lote de até LOTE_IA mídias é um pedido, e todos levam o roteiro inteiro. */
function custoEmLotes(chars: number, n: number) {
  let usd = 0
  for (let i = 0; i < n; i += LOTE_IA) usd += estimarInserirIA(chars, Math.min(LOTE_IA, n - i))
  return usd
}

export function BarraPool() {
  const ids = useSelPool((s) => s.ids)
  const midias = usePool((s) => s.midias)
  // as escolhidas que ainda existem, na ordem em que foram escolhidas
  const escolhidas = useMemo(() => ids.flatMap((id) => midias.find((m) => m.id === id) || []), [ids, midias])
  const sel = useMemo(() => escolhidas.map((m) => m.id), [escolhidas])
  const { enviando, pct, lote, erro, roteiro, lendoRoteiro, erroRoteiro } = useInsIA()
  const admin = useEhAdmin()
  const { items } = useTrechos()
  const arq = useRef<HTMLInputElement>(null)
  const n = sel.length
  const chars = useMemo(() => falasParaIA().reduce((a, f) => a + f.texto.length + 24, 0), [items]) + (roteiro?.texto.length || 0)
  const custo = admin && n ? somar({ nome: 'Inserção com IA (Claude Opus 5.5, ' + n + ' imagem(ns))', usd: custoEmLotes(chars, n) }) : null

  const comIA = () => {
    definirSelIA(sel)
    // deu certo: a seleção de Minhas mídias se desfaz (as que falharam continuam escolhidas na IA para tentar de novo)
    void iniciarInsIA().then(() => !useInsIA.getState().erro && useSelPool.setState({ ids: [] }))
  }

  return (
    <div className="poolbarra">
      <div className="pbinfo">
        {n ? (
          <div className="pbsel" title="Ctrl + clique soma ou tira; arraste uma caixa para pegar várias">
            <span className="pbfotos" aria-hidden="true">
              {escolhidas.slice(0, 4).map((m) => (m.thumb ? <img key={m.id} src={m.thumb} alt="" /> : <i key={m.id} />))}
            </span>
            <b>
              {n} <i>{n === 1 ? 'mídia ' : 'mídias '}</i>
              {n === 1 ? 'selecionada' : 'selecionadas'}
            </b>
            <button type="button" className="pbx" disabled={enviando} aria-label="Limpar a seleção" title="Limpar a seleção (Esc)" onClick={() => useSelPool.setState({ ids: [], ancora: null })}>
              <Traco d="M7 7l10 10M17 7L7 17" />
            </button>
          </div>
        ) : (
          <div className="pbsel" title="Clique numa mídia, use Ctrl + clique ou arraste uma caixa no fundo">
            <Traco d="M4 8V6.5A2.5 2.5 0 0 1 6.5 4H8M12 4h1.5M17.5 4A2.5 2.5 0 0 1 20 6.5V8M4 12v1.5M4 17.5A2.5 2.5 0 0 0 6.5 20H8M12 12l8 2.8-3.7 1.5-1.5 3.7z" />
            <b>Selecione as mídias</b>
          </div>
        )}
        {/* roteiro planejado (opcional): a IA segue as indicações dele */}
        {roteiro ? (
          <span className="pbrot tem" title={roteiro.nome + (roteiro.cortado ? ' · muito longo: vai só o começo' : ' · a IA vai seguir este roteiro')}>
            <Traco d={ROTEIRO} />
            <span>{roteiro.nome}</span>
            <button type="button" className="pbx" onClick={tirarRoteiroIA} disabled={enviando} aria-label="Tirar o roteiro" title="Tirar o roteiro">
              <Traco d="M7 7l10 10M17 7L7 17" />
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="pbrot"
            disabled={lendoRoteiro || enviando}
            aria-label="Guiar a IA com o meu roteiro (opcional)"
            title="Opcional: um arquivo com duas colunas, a mídia (nome do arquivo ou uma descrição) e o texto da fala. DOCX, PDF, XLSX, CSV ou TXT."
            onClick={() => arq.current?.click()}
          >
            <Traco d={ROTEIRO} />
            {lendoRoteiro ? (
              <span>Lendo o roteiro…</span>
            ) : (
              <>
                <span>Guiar a IA com o meu roteiro (opcional)</span>
                {/* na coluna estreita, só isto */}
                <span className="curto">Roteiro</span>
              </>
            )}
          </button>
        )}
        <input
          ref={arq}
          type="file"
          accept={ACCEPT_ROTEIRO}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void enviarRoteiroIA(f)
          }}
        />
        {(erro || erroRoteiro) && <small className="pberro">{erro || erroRoteiro}</small>}
      </div>
      <div className="pbbotoes">
        <div className="vzacao">
          <button type="button" className="vzgrad local" disabled={!n || enviando} onClick={() => void inserirVariasNaAgulha(sel)}>
            <Traco d="M12 5v14M5 12h14" />
            <span>Inserir na Linha do Tempo</span>
          </button>
          <small>Onde a agulha está</small>
        </div>
        <div className="vzacao">
          <BotaoIA pct={enviando ? pct : null} off={!n} aoClicar={comIA}>
            {enviando ? 'Inserindo com IA… ' + Math.round(pct * 100) + '%' + (lote ? ' (parte ' + lote.i + ' de ' + lote.n + ')' : '') : 'Inserção das mídias feitas pela IA'}
          </BotaoIA>
          <CustoEstimado est={custo} rotulo="Custo estimado" />
        </div>
      </div>
    </div>
  )
}

