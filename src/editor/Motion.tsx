// Etapa Motion: ainda em migração. Por enquanto só confirma que os inserts foram concluídos.
import { Navigate, useNavigate } from 'react-router-dom'
import { EditorShell } from './EditorShell'
import { useEditor } from './store'

export function Motion() {
  const pronto = useEditor((s) => s.pronto)
  const insertsOk = useEditor((s) => s.insertsOk)
  const nav = useNavigate()
  if (!pronto || !insertsOk) return <Navigate to="/" replace />
  return (
    <EditorShell etapa="mo">
      <div className="emobra">
        <div className="mhead" style={{ padding: 0, marginBottom: 14 }}>
          <h1>Insira os motions</h1>
          <p>Esta etapa ainda está sendo migrada do protótipo. Os cortes, a validação e os inserts ficaram guardados: você pode voltar a eles quando quiser.</p>
        </div>
        <p>
          <button type="button" onClick={() => nav('/inserts')}>
            Voltar aos inserts
          </button>
        </p>
      </div>
    </EditorShell>
  )
}
