// "Melhorar com IA" (Tratamento de áudio): manda a voz para a IA separar do resto do som (vozIA.ts). Serve ao vídeo
// todo (no painel) e a um trecho (na janela do trecho). O que já foi mandado fica guardado: ligar e desligar não custa.
import { USD_MINUTO_IA, faltaIA, melhorarComIA, cancelarIA, segundosDe, useVozIA } from './vozIA'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { IconeIA } from './IconeIA'
import { somar } from './estimativaIA'

const fmtMin = (s: number) => (s < 60 ? Math.max(1, Math.round(s)) + ' s' : (s / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' min')

interface Props {
  /** Onde aplicar (tempo T). */
  quer: [number, number][]
  /** A voz da IA ligada aqui. */
  ligada: boolean
  aoLigar: (on: boolean) => void
  /** Só no trecho (texto e tamanho menores). */
  trecho?: boolean
}

export function MelhorarIA({ quer, ligada, aoLigar, trecho }: Props) {
  const { fase, pct, erro } = useVozIA()
  useVozIA((s) => s.versao)
  const admin = useEhAdmin()
  const falta = faltaIA(quer)
  const seg = segundosDe(falta)
  const pronta = !falta.length && quer.length > 0
  const enviando = fase === 'enviando'
  const custo = admin && seg > 0 && !enviando ? somar({ nome: 'Voz separada pela IA (ElevenLabs, ' + fmtMin(seg) + ')', usd: (seg / 60) * USD_MINUTO_IA }) : null
  const mandar = () => {
    void melhorarComIA(quer)
      .then(() => aoLigar(true))
      .catch(() => undefined)
  }
  return (
    <div className={'auia' + (trecho ? ' notrecho' : '') + (ligada && pronta ? ' on' : '')}>
      <button
        type="button"
        className={'auiabt' + (enviando ? ' carregando anelvivo pr-api' : '')}
        disabled={enviando || !quer.length}
        aria-pressed={ligada && pronta}
        onClick={() => (pronta ? aoLigar(!ligada) : mandar())}
      >
        <IconeIA />
        <span>
          <b>{enviando ? 'A IA está separando a sua voz…' : trecho ? 'Melhorar com IA só neste trecho' : 'Melhorar com IA'}</b>
          <small>
            {enviando
              ? Math.round(pct * 100) + '%'
              : pronta
                ? ligada
                  ? 'Voz da IA ligada: clique para ouvir sem ela'
                  : 'Pronto: clique para ligar a voz da IA'
                : ligada
                  ? 'Faltam ' + fmtMin(seg) + ' de áudio novo: clique para mandar'
                  : 'Separa a sua voz de ruídos, eco e música · ' + fmtMin(seg) + ' de áudio'}
          </small>
        </span>
        {pronta && <i className={'auiachave' + (ligada ? ' on' : '')} aria-hidden="true" />}
        {enviando && <em style={{ width: pct * 100 + '%' }} />}
      </button>
      {enviando && (
        <button type="button" className="auiacanc" onClick={cancelarIA}>
          Cancelar
        </button>
      )}
      {fase === 'erro' && <p className="auiaerro">Não deu certo: {erro}</p>}
      <CustoEstimado est={custo} />
    </div>
  )
}
