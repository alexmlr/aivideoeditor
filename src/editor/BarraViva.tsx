// Barra de progresso do editor: cápsula com a luz circulando pela borda e o preenchimento em degradê, com a ponta acesa.
// A cor diz quem trabalha: azul claro = processamento no computador do usuário; roxo = chamada de API (docs/visual.md).
export type TipoProc = 'local' | 'api'

interface Props {
  pct: number
  tipo: TipoProc
  /** 'viva' = em andamento (animada); 'ok' = terminou; 'erro' = parou; '' = parada. */
  estado: 'viva' | 'ok' | 'erro' | ''
  /** Mudou a carga: a barra nova começa do zero, sem voltar de 100% animando. */
  fase?: string
}

export function BarraViva({ pct, tipo, estado, fase }: Props) {
  return (
    <div className={'bviva pr-' + tipo + (estado ? ' ' + estado : '')} aria-hidden="true">
      <i key={fase} style={{ '--p': pct } as React.CSSProperties} />
    </div>
  )
}
