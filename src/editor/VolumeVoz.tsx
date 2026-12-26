// O volume final: para onde o vídeo vai, a voz desenhada no volume de agora (cortada onde o limitador segura), uma régua com
// o volume da gravação e o de agora, e o limitador de pico.
import { TETO_MIN, TETO_PADRAO, type AlvoVolume } from '../core/audio/ajustes'
import { Traco } from './ControleVoz'
import { Tinta } from './DesenhoVoz'
import { ALT, FRASE_AGORA, FRASE_ANTES, LARG_FRASE } from './desenhosVoz'
import { useEditor } from './store'
import { mudarAudio, useVoz } from './vozEstado'

const ALVOS: { v: AlvoVolume; n: string; d: string; ic: string }[] = [
  { v: null, n: 'Da gravação', d: 'Mantém o volume original', ic: 'M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4' },
  { v: -14, n: 'Redes sociais', d: 'YouTube, Instagram e TikTok', ic: 'M8.5 2.5h7A1.5 1.5 0 0 1 17 4v16a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20V4a1.5 1.5 0 0 1 1.5-1.5zM11 18.5h2' },
  { v: -16, n: 'Podcast', d: 'Spotify e Apple Podcasts', ic: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21' },
  { v: -23, n: 'TV', d: 'Padrão das emissoras', ic: 'M4 7.5h16v11H4zM8.5 21.5h7M8.5 3.5l3.5 4 3.5-4' },
]
/** A régua, em LUFS. */
const DE = -42
const ATE = -6
const noFim = (v: number) => Math.max(0, Math.min(100, ((v - DE) / (ATE - DE)) * 100))
/** Altura da voz no desenho (1 = o máximo do som digital): os picos da fala ficam uns 13 dB acima do volume medido. */
const altura = (lufs: number | null) => (lufs == null ? 0.02 : Math.min(1.8, 10 ** ((lufs + 13) / 20)))
const num = (v: number) => (v <= -69 ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−'))

export function VolumeVoz({ parado }: { parado: boolean }) {
  const ligado = useEditor((s) => s.audio.ligado)
  const alvo = useEditor((s) => s.audio.alvo)
  const teto = useEditor((s) => s.audio.teto ?? TETO_PADRAO)
  const volume = useVoz((s) => s.volume)
  const antes = volume?.antesLufs ?? null
  const agora = volume && ligado ? volume.depoisLufs : antes
  const mudou = antes != null && agora != null && Math.abs(agora - antes) >= 0.15
  return (
    <div className="vzvolume">
      <div className="vzalvos" role="group" aria-label="Volume final">
        {ALVOS.map((x) => {
          const on = alvo === x.v
          return (
            <button key={x.n} type="button" className={on ? 'on' : ''} aria-pressed={on} title={x.d} disabled={parado} onClick={() => mudarAudio({ alvo: x.v })}>
              <Traco d={x.ic} />
              <b>{x.n}</b>
              <small>{x.v == null ? 'sem mudar' : '−' + -x.v + ' LUFS'}</small>
            </button>
          )
        })}
      </div>
      <div className="vzonda" style={{ '--foi': altura(antes), '--v': altura(agora), '--t': ligado ? 10 ** (teto / 20) : 1 } as React.CSSProperties} aria-hidden="true">
        <div className={(ligado ? 'lim' : '') + (mudou ? ' mudou' : '')}>
          <svg className="foi" viewBox={`0 0 ${LARG_FRASE} ${ALT}`} preserveAspectRatio="none">
            <Tinta id="vzt-foi" larg={LARG_FRASE} />
            <path d={FRASE_ANTES} />
          </svg>
          <svg className="agora" viewBox={`0 0 ${LARG_FRASE} ${ALT}`} preserveAspectRatio="none">
            <Tinta id="vzt-agora" larg={LARG_FRASE} />
            <path d={FRASE_AGORA} />
          </svg>
        </div>
      </div>
      <div className="vzregua" role="img" aria-label={antes == null ? 'Medindo o volume' : 'Volume da gravação: ' + num(antes) + ' LUFS' + (mudou ? '; agora: ' + num(agora!) + ' LUFS' : '')}>
        <span aria-hidden="true">baixo</span>
        <div className="vztrilho">
          {antes != null && mudou && <i className="vzfaixa" style={{ left: Math.min(noFim(antes), noFim(agora!)) + '%', width: Math.abs(noFim(agora!) - noFim(antes)) + '%' }} />}
          {alvo != null && <i className="vzalvo" style={{ left: noFim(alvo) + '%' }} title={'Alvo: −' + -alvo + ' LUFS'} />}
          {antes != null && (
            <span className={'vzmarca' + (mudou ? ' foi' : ' so')} style={{ left: noFim(antes) + '%' }}>
              <em>{mudou ? 'gravação' : 'sua gravação'} <b>{num(antes)}</b></em>
            </span>
          )}
          {mudou && (
            <span className="vzmarca agora" style={{ left: noFim(agora!) + '%' }}>
              <em>agora <b>{num(agora!)}</b></em>
            </span>
          )}
        </div>
        <span aria-hidden="true">alto</span>
      </div>
      <div className={'vzc on larga' + (parado ? ' parado' : '')} style={{ '--n': (teto - TETO_MIN) / -TETO_MIN } as React.CSSProperties} title="O som inteiro não passa deste volume (a linha aparece no medidor, ao lado da linha do tempo)">
        <input
          type="range"
          min={TETO_MIN}
          max={0}
          step={0.5}
          value={teto}
          disabled={parado}
          aria-label="Limitador de pico"
          aria-valuetext={num(teto) + ' dB'}
          onDoubleClick={() => mudarAudio({ teto: TETO_PADRAO }, true)}
          onChange={(e) => mudarAudio({ teto: +e.target.value })}
        />
        <i className="vzci">
          <Traco d="M3 6h18M4 18l2-5 2.5 3L11 9l2.5 7 2-5 2 4 2.5-3" />
        </i>
        <output>
          {num(teto)}
          <small> dB</small>
        </output>
        <b>Limitador de pico</b>
        <span>Nenhum pico passa deste volume</span>
      </div>
    </div>
  )
}
