// Aba Aberturas › Transição: como a abertura vira o vídeo (e o vídeo, o encerramento). Cada cartão anda com os quadros de verdade;
// escolher um já toca a transição na prévia.
import { useEffect, useRef, useState } from 'react'
import { quadrosEmS } from '../core/inserts'
import { PASSA_MAX, PASSA_MIN, type LadoVinheta, type TipoPassagem, type Vinheta } from '../core/vinheta'
import { arrastavel } from './arrasteAbertura'
import { IconeTocar } from './IconeTocar'
import { useQuadroVinheta } from './MiniVinheta'
import { Regua } from './PecasMeio'
import { previaAtual } from './previa'
import { ehVertical, useEditor } from './store'
import { inserirVinheta, mudarVinheta, noVideo, verPassagem, vinhetaAtual } from './vinhetas'

const TIPOS: { id: TipoPassagem; n: string; dica: string }[] = [
  { id: 'dissolve', n: 'Dissolver', dica: 'Uma imagem some enquanto a outra aparece' },
  { id: 'zoom', n: 'Zoom', dica: 'A imagem cresce e some' },
  { id: 'slide', n: 'Deslizar', dica: 'A imagem sai para o lado' },
  { id: 'preto', n: 'Fade preto', dica: 'A tela escurece e abre na outra imagem' },
  { id: 'clarao', n: 'Clarão', dica: 'A tela fica branca por um instante' },
  { id: 'corte', n: 'Corte seco', dica: 'Troca na hora, sem efeito' },
]
/** Solta na linha do tempo: vale para a abertura ou para o encerramento, onde cair. */
const soltar = (tipo: TipoPassagem) => (lado: LadoVinheta) => {
  mudarVinheta(lado, { passa: { ...vinhetaAtual(lado).passa, tipo } })
  if (noVideo(lado)) verPassagem(lado)
  else inserirVinheta(lado)
}
const PRONTOS = [8, 15, 30, 45]
const IC_DUR = 'M12 7.5V12l3 2M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z'
const emS = (q: number) => quadrosEmS(q).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s'

export function IntroPassagem({ lado, v }: { lado: LadoVinheta; v: Vinheta }) {
  const abre = lado === 'abre'
  const vert = useEditor((s) => ehVertical(s.fontes))
  const thumb = useEditor((s) => s.fontes[0]?.thumb || null)
  const quadro = useQuadroVinheta(v)
  const [tocando, setTocando] = useState(false)
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])
  const ver = () => setTocando(verPassagem(lado, () => vivo.current && setTocando(false)))
  const { tipo, quadros } = v.passa
  const muda = (p: Partial<Vinheta['passa']>) => mudarVinheta(lado, { passa: { ...v.passa, ...p } })
  // mexendo na régua, a transição toca quando a mão para
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(espera.current), [])
  const fundo = (src: string | null) => (src ? { backgroundImage: 'url("' + src + '")' } : undefined)
  return (
    <div className={'merol introl' + (vert ? ' pe' : '')}>
      <div className="intpassas" role="radiogroup" aria-label="Tipo de transição">
        {TIPOS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={tipo === t.id}
            title={t.dica + ' (clique ou arraste até a linha do tempo)'}
            {...arrastavel({ o: 'transicao', soltar: soltar(t.id) })}
            onClick={() => {
              muda({ tipo: t.id })
              ver()
            }}
          >
            {/* a vinheta fica por cima: na abertura ela sai; no encerramento, chega */}
            <span className={'intanim ' + t.id + (abre ? '' : ' chega')} aria-hidden="true">
              <i style={fundo(thumb)} />
              <i className="vin" style={fundo(quadro)} />
              <i className="cor" />
            </span>
            <b>{t.n}</b>
          </button>
        ))}
      </div>
      <div className="intlinha">
        <div className="intdur">
          <Regua
            d={IC_DUR}
            nome="Duração da transição"
            txt={tipo === 'corte' ? '0 s' : emS(quadros)}
            v={quadros}
            min={PASSA_MIN}
            max={PASSA_MAX}
            step={1}
            disabled={tipo === 'corte'}
            mudar={(q) => {
              muda({ quadros: q })
              clearTimeout(espera.current)
              espera.current = setTimeout(ver, 450)
            }}
          />
          <div role="group" aria-label="Durações prontas">
            {PRONTOS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={tipo === 'corte'}
                aria-pressed={tipo !== 'corte' && quadros === q}
                onClick={() => {
                  muda({ quadros: q })
                  ver()
                }}
              >
                {emS(q)}
              </button>
            ))}
          </div>
        </div>
        <button type="button" className="mebt cheio intouve" onClick={() => (tocando ? previaAtual.p?.pause() : ver())}>
          <IconeTocar tocando={tocando} />
          {tocando ? 'Pausar' : 'Ver a transição'}
        </button>
      </div>
    </div>
  )
}
