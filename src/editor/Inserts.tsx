// Etapa Inserts: ainda em migração. Por enquanto só confirma que a validação foi concluída.
import { Navigate, useNavigate } from 'react-router-dom'
import { EditorShell } from './EditorShell'
import { useEditor } from './store'

export function Inserts() {
  const pronto = useEditor((s) => s.pronto)
  const validacaoOk = useEditor((s) => s.validacaoOk)
  const nav = useNavigate()
  if (!pronto || !validacaoOk) return <Navigate to="/" replace />
  return (
    <EditorShell etapa="ed">
      <div className="emobra">
        <div className="mhead" style={{ padding: 0, marginBottom: 14 }}>
          <h1>Escolha os inserts</h1>
          <p>Esta etapa ainda está sendo migrada do protótipo. Os cortes e a validação ficaram guardados: você pode voltar a eles quando quiser.</p>
        </div>
        <p>
          <button type="button" onClick={() => nav('/validacao')}>
            Voltar à validação
          </button>
        </p>
      </div>
    </EditorShell>
  )
}
