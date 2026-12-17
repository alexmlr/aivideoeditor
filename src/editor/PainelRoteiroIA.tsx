// Painel "Quer guiar a IA com o seu roteiro?": aparece por cima do roteiro (desfocado) enquanto o usuário escolhe as
// mídias da Inserção com IA. Mostra um exemplo de roteiro (coluna de mídia à esquerda, texto à direita) e recebe o
// roteiro do usuário (opcional). Fica no body, por cima do véu, na posição da coluna do roteiro.
import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { enviarRoteiroIA, tirarRoteiroIA, useInsIA } from './insercaoIA'
import { ACCEPT_ROTEIRO } from './roteiroIA'

/** Roteiro de exemplo: nomes de arquivo (imagem e vídeo), descrições e falas sem mídia. */
const EXEMPLO: { m?: string; desc?: boolean; video?: boolean; cor?: string; t: string }[] = [
  { m: 'fachada.jpg', cor: 't1', t: 'Olá, seja bem-vindo ao nosso curso de produção.' },
  { m: 'drone_fabrica.mp4', video: true, cor: 't3', t: 'Esta é a nossa unidade, vista de cima.' },
  { m: 'foto da linha de montagem', desc: true, cor: 't2', t: 'Aqui você vai aprender a planejar a fábrica do começo ao fim.' },
  { t: 'Agora, vamos ao primeiro passo.' },
  { m: 'grafico_producao.png', cor: 't4', t: 'No último ano, a produção cresceu 30%.' },
  { m: 'vídeo da equipe em reunião', desc: true, video: true, cor: 't5', t: 'Tudo começa com um bom planejamento em equipe.' },
  { m: 'maquina_cnc.mov', video: true, cor: 't6', t: 'Cada máquina tem uma função na linha.' },
  { m: 'logo_empresa.ai', cor: 't1', t: 'E lembre-se: qualidade vem em primeiro lugar.' },
  { t: 'Até a próxima aula!' },
]

function IconePlay() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l10-6.5z" fill="currentColor" />
    </svg>
  )
}

/** Retângulo da coluna do roteiro (até o cartão, quando ele fica embaixo dela). */
function useLugar(): CSSProperties | null {
  const [r, setR] = useState<CSSProperties | null>(null)
  useEffect(() => {
    const medir = () => {
      const col = document.querySelector<HTMLElement>('.edv .right')
      if (!col) return setR(null)
      const c = col.getBoundingClientRect()
      const card = col.querySelector<HTMLElement>('.inscard')
      const baixo = card ? card.getBoundingClientRect().top - 12 : c.bottom
      setR({ left: c.left, top: c.top, width: c.width, height: Math.max(160, baixo - c.top) })
    }
    medir()
    const ro = new ResizeObserver(medir)
    const col = document.querySelector('.edv .right')
    if (col) ro.observe(col)
    // o cartão cresce com o custo e os avisos: o painel acompanha
    const card = col?.querySelector('.inscard')
    if (card) ro.observe(card)
    addEventListener('resize', medir)
    addEventListener('scroll', medir, true)
    return () => {
      ro.disconnect()
      removeEventListener('resize', medir)
      removeEventListener('scroll', medir, true)
    }
  }, [])
  return r
}

export function PainelRoteiroIA() {
  const { roteiro, lendoRoteiro, erroRoteiro, enviando } = useInsIA()
  const lugar = useLugar()
  const arqRef = useRef<HTMLInputElement>(null)
  const [sobre, setSobre] = useState(false)
  if (!lugar) return null

  const escolher = () => arqRef.current?.click()
  const soltar = (e: React.DragEvent) => {
    e.preventDefault()
    setSobre(false)
    const f = e.dataTransfer.files[0]
    if (f) void enviarRoteiroIA(f)
  }

  return createPortal(
    <aside className="iarot" style={lugar} aria-label="Roteiro para guiar a IA">
      <div className="iarotcab">
        <span className="iarotico" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M12 3l1.8 4.6L18.5 9.5l-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z" fill="currentColor" />
          </svg>
        </span>
        <b>Quer guiar a IA com o seu roteiro?</b>
        <em>opcional</em>
      </div>
      <p className="iarottxt">
        Se você já pensou onde entra cada imagem, envie o roteiro nesta estrutura. A IA segue as suas indicações e usa a fala
        para acertar o momento exato.
      </p>

      <div className="iarotex" aria-label="Exemplo de roteiro">
        <div className="iarottag">Exemplo</div>
        <div className="iarotgrade">
          <div className="iaroth">Mídia</div>
          <div className="iaroth">Texto</div>
          {EXEMPLO.map((l, i) => (
            <Fragment key={i}>
              <div className={'iarotm' + (l.m ? '' : ' iarotsem')}>
                {l.m ? (
                  <>
                    <i className={'iath ' + l.cor}>{l.video && <IconePlay />}</i>
                    {l.desc ? <span>“{l.m}”</span> : <code>{l.m}</code>}
                  </>
                ) : (
                  '—'
                )}
              </div>
              <div className="iarott">
                {l.t}
                {!l.m && <small> (sem mídia: fica no rosto)</small>}
              </div>
            </Fragment>
          ))}
        </div>
      </div>

      <div className="iarotpe">
        <p className="iarotdica">
          Na coluna da mídia vale o <b>nome do arquivo</b> (imagem ou vídeo) ou uma <b>descrição</b> do que ela mostra.
        </p>
      {roteiro ? (
        <div className="iarotarq">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
            <path d="M14 3v5h5M9 13h6M9 17h4" />
          </svg>
          <div className="iarotinfo">
            <b title={roteiro.nome}>{roteiro.nome}</b>
            <small>
              {roteiro.comMidia != null
                ? roteiro.comMidia === 1
                  ? '1 linha com mídia'
                  : roteiro.comMidia + ' linhas com mídia'
                : roteiro.linhas + ' linhas de texto'}
              {roteiro.cortado ? ' · muito longo: vai só o começo' : ' · a IA vai seguir este roteiro'}
            </small>
          </div>
          <button type="button" onClick={escolher} disabled={enviando}>
            Trocar
          </button>
          <button type="button" className="iarottira" onClick={tirarRoteiroIA} disabled={enviando} aria-label="Tirar o roteiro" title="Tirar o roteiro">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={'iarotsolta' + (sobre ? ' sobre' : '')}
          onClick={escolher}
          disabled={lendoRoteiro || enviando}
          onDragOver={(e) => (e.preventDefault(), setSobre(true))}
          onDragLeave={() => setSobre(false)}
          onDrop={soltar}
        >
          {lendoRoteiro ? (
            <span className="iagira" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 16V4M7 9l5-5 5 5M4 15v3.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V15" />
            </svg>
          )}
          <b>{lendoRoteiro ? 'Lendo o roteiro…' : 'Enviar meu roteiro'}</b>
          <small>Arraste aqui ou clique · DOCX, PDF, XLSX, CSV ou TXT</small>
        </button>
      )}
      {erroRoteiro && <div className="iaroterro">{erroRoteiro}</div>}
      </div>
      <input
        ref={arqRef}
        type="file"
        accept={ACCEPT_ROTEIRO}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) void enviarRoteiroIA(f)
        }}
      />
    </aside>,
    document.body,
  )
}
