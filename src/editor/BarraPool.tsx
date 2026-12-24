// Rodapé de Minhas mídias: as mídias selecionadas ali (clique, Ctrl + clique ou caixa de seleção) vão para a linha do
// tempo de dois jeitos: "Inserir na Linha do Tempo" (onde a agulha está, sem IA) ou "Inserção das mídias feitas pela
// IA" (a IA escolhe o momento de cada uma; o custo fica embaixo do botão). O roteiro do usuário (opcional) guia a IA.
import { useMemo, useRef } from 'react'
import { useTrechos } from './agora'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarInserirIA, somar } from './estimativaIA'
import { IconeIA } from './IconeIA'
import { definirSelIA, enviarRoteiroIA, falasParaIA, iniciarInsIA, LOTE_IA, tirarRoteiroIA, useInsIA } from './insercaoIA'
import { inserirVariasNaAgulha } from './insercaoPool'
import { usePool, useSelPool } from './pool'
import { ACCEPT_ROTEIRO } from './roteiroIA'
import './skillsIA.css'

/** Cada lote de até LOTE_IA mídias é um pedido, e todos levam o roteiro inteiro. */
function custoEmLotes(chars: number, n: number) {
  let usd = 0
  for (let i = 0; i < n; i += LOTE_IA) usd += estimarInserirIA(chars, Math.min(LOTE_IA, n - i))
  return usd
}

export function BarraPool() {
  const ids = useSelPool((s) => s.ids)
  const midias = usePool((s) => s.midias)
  // só as mídias (a seleção pode ter pastas)
  const sel = useMemo(() => ids.filter((id) => midias.some((m) => m.id === id)), [ids, midias])
  const { enviando, lote, erro, roteiro, lendoRoteiro, erroRoteiro } = useInsIA()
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
        <b title={n ? 'Ctrl + clique soma ou tira; arraste uma caixa para pegar várias' : 'Clique numa mídia, use Ctrl + clique ou arraste uma caixa no fundo'}>
          {n ? (n === 1 ? '1 mídia selecionada' : n + ' mídias selecionadas') : 'Selecione as mídias'}
        </b>
        {/* roteiro planejado (opcional): a IA segue as indicações dele */}
        {roteiro ? (
          <span className="pbrot tem" title={roteiro.nome + (roteiro.cortado ? ' · muito longo: vai só o começo' : ' · a IA vai seguir este roteiro')}>
            <IconeRoteiro />
            <span>{roteiro.nome}</span>
            <button type="button" onClick={tirarRoteiroIA} disabled={enviando} aria-label="Tirar o roteiro" title="Tirar o roteiro">
              ×
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="pbrot"
            disabled={lendoRoteiro || enviando}
            title="Opcional: um arquivo com duas colunas, a mídia (nome do arquivo ou uma descrição) e o texto da fala. DOCX, PDF, XLSX, CSV ou TXT."
            onClick={() => arq.current?.click()}
          >
            <IconeRoteiro />
            {lendoRoteiro ? 'Lendo o roteiro…' : 'Guiar a IA com o meu roteiro (opcional)'}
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
        {(erro || erroRoteiro) && <small className="iaerro">{erro || erroRoteiro}</small>}
      </div>
      <div className="pbbotoes">
        <div className="iaexecw">
          <button type="button" className="iaexec local iasemia" disabled={!n || enviando} onClick={() => void inserirVariasNaAgulha(sel)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
            Inserir na Linha do Tempo
          </button>
          <span className="iasemcusto">Onde a agulha está</span>
        </div>
        <div className="iaexecw">
          <button type="button" className={'iaexec ia' + (enviando ? ' indo processando anelvivo pr-api' : '')} disabled={!n || enviando} onClick={comIA}>
            {enviando ? <span className="iagira" aria-hidden="true" /> : <IconeIA />}
            {enviando ? 'Inserindo com IA…' + (lote ? ' (parte ' + lote.i + ' de ' + lote.n + ')' : '') : 'Inserção das mídias feitas pela IA'}
          </button>
          <CustoEstimado est={custo} rotulo="Custo estimado" />
        </div>
      </div>
    </div>
  )
}

const IconeRoteiro = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M14 3v5h5M9 13h6M9 17h4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)
