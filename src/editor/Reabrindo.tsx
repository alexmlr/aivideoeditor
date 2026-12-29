// A página foi atualizada com um projeto aberto: ele volta sozinho, na etapa em que a pessoa estava. Enquanto o vídeo é lido, a etapa mostra
// qual projeto está voltando, e não o editor vazio. Quem quer outro vídeo sai daqui pelo "Novo projeto" da lateral.
import { useEffect } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { EditorShell } from './EditorShell'
import type { Etapa } from './etapas'
import { CapaProjeto, etapaDe } from './MeusProjetos'
import { ficaNoUpload, useProjetos, useVoltando, voltarSozinho } from './projetos'

/** No lugar de uma etapa que ainda não pode abrir: o projeto está voltando, ou não há vídeo (e a pessoa vai para o Upload). */
export function SemVideo({ etapa }: { etapa: Etapa }) {
  return useProjetos((s) => !!s.voltando) ? <Reabrindo etapa={etapa} /> : <Navigate to="/editor" replace />
}

export function Reabrindo({ etapa }: { etapa: Etapa }) {
  const r = useVoltando()
  const nav = useNavigate()
  useEffect(() => {
    void voltarSozinho().then((rota) => rota && nav(rota, { replace: true }))
  }, [nav])
  return (
    <EditorShell etapa={etapa === 'up' && !ficaNoUpload && r ? etapaDe(r).id : etapa}>
      <div className="pjvolta pr-local" role="status">
        {r && (
          <>
            <div className={'pjvcapa anelvivo' + (r.vertical ? ' pe' : '')}>
              {r.capa && <img src={r.capa.img} alt="" />}
              <CapaProjeto r={r} />
            </div>
            <h1>{r.nome}</h1>
          </>
        )}
        <p>Reabrindo o seu projeto…</p>
      </div>
    </EditorShell>
  )
}
