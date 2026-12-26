// Carregamento na linha do tempo (Upload processando e Tratamento de áudio): barrinhas fantasmas, o progresso em degradê
// por cima delas com a luz andando para a frente, a luz circulando na borda e o texto no meio. O movimento é o mesmo nas
// duas cores (azul claro = no computador do usuário; roxo = IA). Sem texto (conta rápida), fica só a luz na borda.
import type { TipoProc } from './BarraViva'

/** mudo: só as barrinhas, sem a etiqueta (há mídias por cima delas, com o andamento de cada uma). */
export function FaixaCarregando({ txt, pct, tipo, mudo }: { txt?: string | null; pct?: number | null; tipo: TipoProc; mudo?: boolean }) {
  return (
    <>
      {/* antes da faixa: o brilho da borda fica atrás do texto */}
      <div className={'tcborda pr-' + tipo} aria-hidden="true" />
      {txt && (
        <div className={'tcarrega pr-' + tipo} aria-hidden="true">
          <i className="tcfantasma" />
          <i className="tcprog" style={{ width: (pct ?? 100) + '%' }} />
          {!mudo && <span>{pct != null ? txt + ' ' + Math.round(pct) + '%' : txt}</span>}
        </div>
      )}
    </>
  )
}
