// Etapa Cortes: ainda em migração. Por enquanto mostra o roteiro montado a partir da transcrição,
// para conferir o resultado do upload.
import { Navigate, useNavigate } from 'react-router-dom'
import { EditorShell } from './EditorShell'
import { useEditor } from './store'

export function Cortes() {
  const { pronto, items, fontes } = useEditor()
  const nav = useNavigate()
  if (!pronto) return <Navigate to="/" replace />
  const falas = items.filter((it) => it.type === 'row' && !it.silencio).length
  const exemplo = fontes.some((f) => f.tr?.exemplo)
  return (
    <EditorShell etapa="cut">
      <div className="emobra">
        <div className="mhead" style={{ padding: 0, marginBottom: 14 }}>
          <h1>Revise os cortes</h1>
          <p>
            Esta tela ainda está sendo migrada do protótipo. Abaixo, o roteiro montado a partir da transcrição: {falas} falas
            {exemplo ? ' (transcrição de exemplo)' : ''}.
          </p>
        </div>
        <ul>
          {items.map((it, i) =>
            it.type === 'band' ? (
              <li key={i} className="banda">
                {it.name}
              </li>
            ) : (
              <li key={i} className={it.cut ? 'cortada' : ''} title={it.tag?.[0]}>
                {it.t}
                {it.tag && <em className={'etq ' + it.tag[1]}> · {it.tag[0]}</em>}
              </li>
            ),
          )}
        </ul>
        <p>
          <button type="button" onClick={() => nav('/')}>
            Voltar ao upload
          </button>
        </p>
      </div>
    </EditorShell>
  )
}
