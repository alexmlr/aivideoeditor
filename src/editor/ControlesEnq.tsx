// Upload: os controles do enquadramento ao lado do quadro. O zoom é um cartão que desliza (como no Tratamento de áudio); embaixo,
// centralizar, voltar ao padrão, aplicar a todas as partes e o botão que aplica. Sem vídeo, aparecem parados.
import { Traco } from './ControleVoz'
import { Regua } from './PecasMeio'

const IC_ZOOM = 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.4 15.4L20 20M10.5 8v5M8 10.5h5'
const IC_CENTRO = 'M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M12 14.4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8z'
const IC_PADRAO = 'M4.5 5v5h5M4.9 9.8a7.6 7.6 0 1 1-.5 4'
const IC_TODAS = 'M12 4l8 4.2-8 4.2-8-4.2zM4.6 12.2L12 16l7.4-3.8M4.6 16L12 19.8l7.4-3.8'
const IC_CERTO = 'M6 12.5l4 4 8-9'

interface Props {
  nome: string
  /** Quantas partes estão com este enquadramento. */
  nota?: string
  /** Todas as partes estão iguais. */
  iguais?: boolean
  zoom?: number
  zoomMin?: number
  mudarZoom?: (z: number) => void
  centralizar?: () => void
  padrao?: () => void
  /** Sem ele (uma parte só), o botão não aparece. */
  aTodas?: () => void
  /** Acabou de aplicar a todas. */
  feitoEmTodas?: boolean
  aplicado?: boolean
  aplicar?: () => void
  /** Sem vídeo (ou ainda lendo). */
  parado?: boolean
}

export function ControlesEnq({ nome, nota, iguais, zoom = 1, zoomMin = 1, mudarZoom, centralizar, padrao, aTodas, feitoEmTodas, aplicado, aplicar, parado }: Props) {
  return (
    <div className={'uajustes pr-local' + (parado ? ' parado' : '')} inert={parado}>
      <p className="uparte">
        <b>{nome}</b>
        {nota && (
          <small className={iguais ? 'ok' : undefined}>
            {iguais && <Traco d={IC_CERTO} />}
            {nota}
          </small>
        )}
      </p>
      <Regua d={IC_ZOOM} nome="Zoom" aria-label="Zoom" txt={Math.round(zoom * 100) + '%'} v={Math.round(zoom * 100)} min={Math.ceil(Math.round(zoomMin * 1e4) / 100)} max={300} disabled={parado} mudar={(v) => mudarZoom?.(v / 100)} />
      <div className="uenqbts">
        <button type="button" className="mebt" onClick={centralizar}>
          <Traco d={IC_CENTRO} />
          Centralizar
        </button>
        <button type="button" className="mebt" onClick={padrao}>
          <Traco d={IC_PADRAO} />
          Voltar ao padrão
        </button>
        {aTodas && (
          <button type="button" className="mebt" onClick={aTodas}>
            <Traco d={feitoEmTodas ? IC_CERTO : IC_TODAS} />
            <span>
              {feitoEmTodas ? 'Aplicado a todas' : 'Aplicar a todas'}
              {!feitoEmTodas && <span className="edlongo"> as partes</span>}
            </span>
          </button>
        )}
      </div>
      <button type="button" className={'vzgrad local' + (aplicado ? ' feito' : '')} onClick={aplicar}>
        <Traco d={IC_CERTO} />
        <span>{aplicado ? 'Enquadramento aplicado' : 'Aplicar enquadramento'}</span>
      </button>
    </div>
  )
}
