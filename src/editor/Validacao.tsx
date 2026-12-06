// Etapa Validação: ainda em migração. Por enquanto só confirma que os cortes foram concluídos.
import { Navigate, useNavigate } from 'react-router-dom'
import { EditorShell } from './EditorShell'
import { useEditor } from './store'

export function Validacao() {
  const pronto = useEditor((s) => s.pronto)
  const cortesOk = useEditor((s) => s.cortesOk)
  const nav = useNavigate()
  if (!pronto || !cortesOk) return <Navigate to="/" replace />
  return (
    <EditorShell etapa="val">
      <div className="emobra">
        <div className="mhead" style={{ padding: 0, marginBottom: 14 }}>
          <h1>Valide com o roteiro</h1>
          <p>Esta etapa ainda está sendo migrada do protótipo. Os cortes ficaram guardados: você pode voltar a eles quando quiser.</p>
        </div>
        <p>
          <button type="button" onClick={() => nav('/cortes')}>
            Voltar aos cortes
          </button>
        </p>
      </div>
    </EditorShell>
  )
}
