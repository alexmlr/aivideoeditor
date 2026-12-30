// A conexão com a IA da pessoa, por cima de todas as etapas: mantém a página ligada enquanto a conexão estiver ligada e mostra, no alto da tela, o
// que a IA acabou de mudar, com o caminho até lá e o desfazer.
import { useEffect, useState } from 'react'
import { BotaoFechar } from './BotaoFechar'
import { manterConexao } from './conexao'
import { fecharAviso, useConexao } from './conexaoEstado'
import { verMudanca } from './ferramentasIA'
import { desfazer, pontoAgora } from './historico'
import { IconeVidro } from './IconesVidro'
import { useEditor } from './store'
import './avisoConexao.css'

/** Quanto ele fica à vista (ms). */
const FICA = 9000

export function AvisoConexao() {
  const ligada = useConexao((s) => s.ligada)
  useEffect(() => (ligada ? manterConexao() : undefined), [ligada])
  return <Aviso />
}

function Aviso() {
  const aviso = useConexao((s) => s.aviso)
  const [segura, setSegura] = useState(false)
  // (só dá para desfazer daqui enquanto nada mais mudou)
  const intacto = useEditor(() => !!aviso?.ponto && aviso.ponto === pontoAgora())
  useEffect(() => {
    if (!aviso || segura) return
    const t = setTimeout(fecharAviso, FICA)
    return () => clearTimeout(t)
  }, [aviso, segura])
  if (!aviso) return null
  return (
    <div className="cxaviso pr-local" role="status" onPointerEnter={() => setSegura(true)} onPointerLeave={() => setSegura(false)}>
      <i aria-hidden="true">
        <IconeVidro k="conexoes" />
      </i>
      <span key={aviso.id} title={aviso.quem + ' ' + aviso.txt}>
        <b>{aviso.quem}</b> {aviso.txt}
      </span>
      <button
        type="button"
        className="mebt"
        onClick={() => {
          fecharAviso()
          void verMudanca(aviso.nome, aviso.ver)
        }}
      >
        Ver
      </button>
      {intacto && (
        <button
          type="button"
          className="mebt"
          onClick={() => {
            desfazer()
            fecharAviso()
          }}
        >
          Desfazer
        </button>
      )}
      <BotaoFechar aoClicar={fecharAviso} />
    </div>
  )
}
