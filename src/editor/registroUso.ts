// Registro de uso do app: grava (tabela uso_etapas, função registrar_etapa) a primeira vez que a pessoa chega a cada
// etapa do editor num vídeo. Acompanha o estado do editor de fora (useEditor.subscribe), sem mexer nele.
// A exportação avisa por registrarEtapa('xml' | 'mp4'). Uma falha aqui nunca atrapalha a edição: só não registra.
import { useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useEditor, type EstadoEditor } from './store'

export type EtapaUso = 'video' | 'transcricao' | 'decupagem' | 'audio' | 'midias' | 'xml' | 'mp4'

/** Quando cada etapa conta como alcançada (as mesmas regras do menu de etapas do EditorShell). */
const REGRAS: [EtapaUso, (s: EstadoEditor) => boolean][] = [
  ['video', (s) => s.fontes.length > 0],
  ['transcricao', (s) => s.pronto],
  ['decupagem', (s) => s.pronto && s.cortesOk],
  ['audio', (s) => s.pronto && s.cortesOk && s.audioOk],
  ['midias', (s) => s.pronto && s.cortesOk && s.insertsOk],
]

/** Já enviados nesta aba ("projeto:etapa"); o banco também ignora os repetidos. */
const enviados = new Set<string>()

export function registrarEtapa(etapa: EtapaUso) {
  const s = useEditor.getState()
  if (!s.projeto) return
  const chave = s.projeto + ':' + etapa
  if (enviados.has(chave)) return
  enviados.add(chave)
  void supabase
    .rpc('registrar_etapa', { p_projeto: s.projeto, p_projeto_nome: s.fontes[0]?.name ?? '', p_etapa: etapa })
    .then(({ error }) => {
      // falhou: libera para tentar de novo, mas só depois de 30 s (o editor muda de estado o tempo todo)
      if (error) setTimeout(() => enviados.delete(chave), 30000)
    })
}

function conferir(s: EstadoEditor) {
  for (const [etapa, chegou] of REGRAS) if (chegou(s)) registrarEtapa(etapa)
}

/** Liga o registro enquanto o editor está aberto (usado no layout do editor). */
export function useRegistroUso() {
  useEffect(() => {
    conferir(useEditor.getState())
    return useEditor.subscribe(conferir)
  }, [])
}
