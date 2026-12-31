// O pé da lateral: Conexões (a IA da pessoa editando junto) e Configurações. Com a lateral recolhida, só os ícones.
import { useConexao } from './conexaoEstado'
import type { IdDica } from './dicas'
import { IconeVidro, type IdVidro } from './IconesVidro'
import { JanelaConexoes } from './JanelaConexoes'
import { JanelaConfig } from './JanelaConfig'
import { abrirConexoes, abrirConfig, useJanelaLado } from './janelasLado'

function Botao({ k, nome, sub, abrir, on }: { k: IdVidro & IdDica; nome: string; sub?: string; abrir: () => void; on?: boolean }) {
  return (
    <button type="button" data-dica={nome} data-sub={sub} data-zivo={k} aria-label={nome + (sub ? ': ' + sub : '')} aria-haspopup="dialog" onClick={abrir}>
      <i aria-hidden="true">
        <IconeVidro k={k} />
        {on && <em />}
      </i>
      <span>{nome}</span>
    </button>
  )
}

export function PeLateral() {
  const aberta = useJanelaLado((s) => s.aberta)
  const fase = useConexao((s) => s.fase)
  const quem = useConexao((s) => s.quem)
  return (
    <>
      <nav className="ladope" aria-label="Editor">
        <Botao k="conexoes" nome="Conexões" sub={fase === 'ligada' ? 'Conectado' + (quem ? ' com ' + quem : '') : undefined} on={fase === 'ligada'} abrir={abrirConexoes} />
        <Botao k="config" nome="Configurações" abrir={() => abrirConfig()} />
      </nav>
      {aberta === 'config' && <JanelaConfig />}
      {aberta === 'conexoes' && <JanelaConexoes />}
    </>
  )
}
