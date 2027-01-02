// "Melhorar com Zivo IA" só num trecho (na janela do trecho): manda a voz para a IA separar do resto do som (vozIA.ts). O que já
// foi mandado fica guardado: ligar e desligar não custa. O do vídeo todo fica na tela da IA do painel (VozComIA.tsx), que
// usa as mesmas contas (useSepararVoz).
import { USD_MINUTO_IA, faltaIA, melhorarComIA, cancelarIA, segundosDe, segundosPagos, useVozIA } from './vozIA'
import { FaltaCredito, Preco } from './Creditos'
import { IconeIA } from './IconeIA'
import { somar } from './estimativaIA'

export const fmtMin = (s: number) => (s < 60 ? Math.max(1, Math.round(s)) + ' s' : (s / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' min')

interface Props {
  /** Onde aplicar (tempo T). */
  quer: [number, number][]
  /** A voz da IA ligada aqui. */
  ligada: boolean
  aoLigar: (on: boolean) => void
}

/** O que falta mandar para a IA cobrir `quer`, o andamento e o custo. */
export function useSepararVoz(quer: [number, number][], aoLigar: (on: boolean) => void) {
  const { fase, pct, erro } = useVozIA()
  useVozIA((s) => s.versao)
  const falta = faltaIA(quer)
  const seg = segundosDe(falta)
  const pronta = !falta.length && quer.length > 0
  const enviando = fase === 'enviando'
  const custo = seg > 0 && !enviando ? somar({ nome: 'Voz separada pela IA (ElevenLabs, ' + fmtMin(seg) + ')', usd: (segundosPagos(falta) / 60) * USD_MINUTO_IA }) : null
  const mandar = () => {
    void melhorarComIA(quer)
      .then((voltou) => voltou && aoLigar(true))
      .catch(() => undefined)
  }
  return { pct, erro: fase === 'erro' ? erro : '', seg, pronta, enviando, custo, mandar }
}

export function MelhorarIA({ quer, ligada, aoLigar }: Props) {
  const { pct, erro, seg, pronta, enviando, custo, mandar } = useSepararVoz(quer, aoLigar)
  return (
    <div className="tria pr-api">
      <button
        type="button"
        className={'vzcomia' + (enviando ? ' indo anelvivo pr-api' : '') + (ligada && pronta ? ' on' : '')}
        disabled={enviando || !quer.length}
        role={pronta ? 'switch' : undefined}
        aria-checked={pronta ? ligada : undefined}
        aria-busy={enviando}
        onClick={() => (pronta ? aoLigar(!ligada) : mandar())}
      >
        {enviando && <i className="vzenche" style={{ width: pct * 100 + '%' }} aria-hidden="true" />}
        <IconeIA />
        <span>
          <b>{enviando ? 'Separando a sua voz: ' + Math.round(pct * 100) + '%' : 'Melhorar com Zivo IA só neste trecho'}</b>
          <small>
            {enviando
              ? 'Os ruídos, o eco e a música saem do trecho'
              : pronta
                ? ligada
                  ? 'Voz da Zivo IA ligada: clique para ouvir sem ela'
                  : 'Pronto: clique para ligar a voz da Zivo IA'
                : ligada
                  ? 'Faltam ' + fmtMin(seg) + ' de áudio novo: clique para mandar'
                  : 'Separa a sua voz de ruídos, eco e música · ' + fmtMin(seg) + ' de áudio'}
          </small>
        </span>
        {pronta ? <i className="vzchave" aria-hidden="true" /> : !enviando && <Preco est={custo} />}
      </button>
      {enviando && (
        <button type="button" className="vzlink" onClick={cancelarIA}>
          Cancelar
        </button>
      )}
      {erro && <p className="vzerro">Não deu certo: {erro}</p>}
      {!pronta && !enviando && <FaltaCredito est={custo} />}
    </div>
  )
}
