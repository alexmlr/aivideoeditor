// Botão "Inserir mídias com IA" (cartão da Inserção de Mídias) e o véu que desfoca a tela enquanto o usuário escolhe as
// mídias em Minhas mídias (só ela e o botão ficam em evidência). Com mídias escolhidas, o botão vira "Iniciar inserção
// com IA" (com o custo estimado, só para administradores) e manda tudo para a IA (insercaoIA.ts).
import { useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useTrechos } from './agora'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarInserirIA, somar } from './estimativaIA'
import { fmtDur } from './formato'
import { abrirInsIA, falasParaIA, fecharInsIA, iniciarInsIA, LOTE_IA, useInsIA } from './insercaoIA'
import { PainelRoteiroIA } from './PainelRoteiroIA'

export function BotaoInsIA() {
  const { ativo, sel, enviando, erro, feito, roteiro, lote } = useInsIA()
  const admin = useEhAdmin()
  const { items } = useTrechos()
  // custo estimado: o roteiro cortado (+ o roteiro planejado, se o usuário enviou) + uma imagem por mídia escolhida
  const chars = useMemo(() => (ativo ? falasParaIA().reduce((a, f) => a + f.texto.length + 24, 0) : 0), [ativo, items]) + (roteiro?.texto.length || 0)
  const custo = admin && ativo && sel.length ? somar({ nome: 'Inserção com IA (Claude Opus 5.5, ' + sel.length + ' imagem(ns))', usd: custoEmLotes(chars, sel.length) }) : null

  // Esc sai da escolha; o véu fica no body (cobre a tela toda) enquanto escolhe
  useEffect(() => {
    if (!ativo) return
    document.body.classList.add('iaescolha')
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) fecharInsIA()
    }
    addEventListener('keydown', tecla)
    return () => {
      document.body.classList.remove('iaescolha')
      removeEventListener('keydown', tecla)
    }
  }, [ativo])
  // sair da etapa no meio da escolha
  useEffect(() => () => fecharInsIA(), [])

  const rotulo = enviando ? 'Inserindo com IA…' + (lote ? ' (parte ' + lote.i + ' de ' + lote.n + ')' : '') : !ativo ? 'Inserir mídias com IA' : sel.length ? 'Iniciar inserção com IA' : 'Escolha as mídias em Minhas mídias'
  return (
    <div className={'insia' + (ativo ? ' ativo' : '')}>
      <div className="iabts">
        <button
          type="button"
          className={'iabt' + (enviando ? ' indo' : '')}
          disabled={enviando || (ativo && !sel.length)}
          onClick={() => (ativo ? iniciarInsIA() : abrirInsIA())}
          title={!ativo ? 'Escolha mídias de Minhas mídias e a IA coloca cada uma no melhor momento do roteiro' : undefined}
        >
          {enviando ? <span className="iagira" aria-hidden="true" /> : <IconeIA />}
          {rotulo}
          {ativo && sel.length > 0 && !enviando && <b className="iaqtd">{sel.length}</b>}
        </button>
        {ativo && !enviando && (
          <button type="button" className="iacancela" onClick={fecharInsIA}>
            Cancelar
          </button>
        )}
      </div>
      {ativo && !enviando && <CustoEstimado est={custo} />}
      {erro && <div className="iaerro">{erro}</div>}
      {!ativo && feito && (
        <div className="iafeito" title={feito.motivos.map((m) => fmtDur(m.ini) + ' · ' + m.nome + ': ' + m.motivo).join('\n')}>
          {feito.n === 1 ? '1 mídia inserida pela IA' : feito.n + ' mídias inseridas pela IA'} · Ctrl+Z desfaz
        </div>
      )}
      {ativo && createPortal(<div className="iaveu" onClick={fecharInsIA} aria-hidden="true" />, document.body)}
      {ativo && <PainelRoteiroIA />}
    </div>
  )
}

/** Cada lote de até LOTE_IA mídias é um pedido, e todos levam o roteiro inteiro. */
function custoEmLotes(chars: number, n: number) {
  let usd = 0
  for (let i = 0; i < n; i += LOTE_IA) usd += estimarInserirIA(chars, Math.min(LOTE_IA, n - i))
  return usd
}

function IconeIA() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z" fill="currentColor" />
      <path d="M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" opacity=".75" />
    </svg>
  )
}
