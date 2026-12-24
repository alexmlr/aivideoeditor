// Coluna do meio do Tratamento de áudio: melhorar com 1 clique, o que a gravação tem, estilos prontos, os controles de
// limpeza e de voz, o equalizador e o volume final. Tudo roda no navegador, sem custo; só o "Melhorar com IA" usa a IA.
import { ajustesDaAnalise, diagnosticar, type Diagnostico } from '../core/audio/agenda'
import { comEstilo, ESTILOS_AUDIO, TETO_MIN, TETO_PADRAO, type AlvoVolume, type ControleAudio, type EstiloPronto } from '../core/audio/ajustes'
import { useTrechos } from './agora'
import { comCarga, useCargaVoz } from './cargaVoz'
import { PainelIA } from './BotaoInsercaoIA'
import { BotaoEqualizador } from './EqualizadorVoz'
import { IconeIA } from './IconeIA'
import { MelhorarIA } from './MelhorarIA'
import { abrirPainelIA } from './skillsIA'
import { useEditor } from './store'
import { resetarTratamento, semTratamentoGeral, temAjuste, temTratamento, tratamentoGeral } from './tratamento'
import { calcularVoz, mudarAudio, prepararVoz, useVoz } from './vozEstado'
import './audio.css'

const CONTROLES: { grupo: string; itens: { k: ControleAudio; n: string; d: string }[] }[] = [
  {
    grupo: 'Limpeza',
    itens: [
      { k: 'ruido', n: 'Tirar ruído de fundo', d: 'Ar-condicionado, ventilador, chiado do microfone' },
      { k: 'eco', n: 'Reduzir eco', d: 'Sala vazia ou com muito reflexo do som' },
      { k: 'ronco', n: 'Tirar ronco e graves', d: 'Vento, trânsito e batidas na mesa' },
      { k: 'respiros', n: 'Suavizar respiros', d: 'Abaixa o som entre uma palavra e outra' },
    ],
  },
  {
    grupo: 'Voz',
    itens: [
      { k: 'falas', n: 'Igualar as falas', d: 'Aproxima o volume das falas baixas e altas' },
      { k: 'nivel', n: 'Voz firme', d: 'Segura os picos e deixa a voz sempre presente' },
      { k: 'sibilo', n: 'Suavizar o "S"', d: 'Amacia o assobio de S, X e CH' },
    ],
  },
]

const ALVOS: { v: AlvoVolume; n: string; d: string }[] = [
  { v: null, n: 'Da gravação', d: 'Mantém o volume original' },
  { v: -14, n: 'Redes sociais', d: 'YouTube, Instagram e TikTok (−14 LUFS)' },
  { v: -16, n: 'Podcast', d: 'Spotify e Apple Podcasts (−16 LUFS)' },
  { v: -23, n: 'TV', d: 'Padrão das emissoras (−23 LUFS)' },
]

const VARINHA = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4.5 19.5L15 9M13 7l4 4" />
    <path d="M18.5 3v4M16.5 5h4M8 4.5v3M6.5 6h3M19 14.5v3M17.5 16h3" />
  </svg>
)

const fmtL = (v: number) => (v <= -69 ? '—' : v.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('-', '−'))

/** Liga o automático: analisa a gravação e escolhe os controles. */
async function melhorar() {
  await prepararVoz()
  const an = useVoz.getState().analise
  if (!an) return
  useEditor.setState((s) => ({ audio: { ...s.audio, ...ajustesDaAnalise(an), estilo: 'auto', ligado: true } }))
  useVoz.setState({ original: false })
  await calcularVoz()
}

export function PainelAudio() {
  const a = useEditor((s) => s.audio)
  const { fase, erro, analise, volume, original, calculando } = useVoz()
  const rodando = useCargaVoz((s) => s.umClique)
  const carga = useCargaVoz((s) => s.p)
  const cargaTxt = useCargaVoz((s) => s.txt)
  const ouveTratado = a.ligado && !original
  const pronto = fase === 'pronto' && !!analise
  // lendo e analisando o áudio até a onda aparecer (ou ajustando no 1 clique): a mesma carga da linha do tempo
  const carregando = rodando || (fase !== 'erro' && !volume)
  const sug = analise ? ajustesDaAnalise(analise) : null
  const { ranges } = useTrechos()
  const usados = ranges.map((r) => [r.s, r.e] as [number, number])

  return (
    <div className="painelau" aria-label="Tratamento de áudio">
      <div className="auab" role="group" aria-label="Comparar o som">
        <button type="button" aria-pressed={!ouveTratado} className={ouveTratado ? '' : 'on'} onClick={() => useVoz.setState({ original: a.ligado })}>
          Original
        </button>
        <button
          type="button"
          aria-pressed={ouveTratado}
          className={'trat' + (a.ia ? ' ia' : '') + (ouveTratado ? ' on' : '')}
          disabled={!pronto || rodando}
          title={a.ligado ? 'Ouvir com o tratamento' : 'Trata o áudio e ouve o resultado'}
          onClick={() => {
            if (tratamentoGeral(a)) useVoz.setState({ original: false })
            else if (temAjuste(a)) mudarAudio({}, true)
            else void melhorar()
          }}
        >
          Tratado
        </button>
        {calculando && <i className="aucalc" title="Calculando o volume final" />}
      </div>

      {/* os dois "Melhorar" lado a lado, quando cabe (o painel fica sem barra de rolagem) */}
      <div className="aumelhores">
      <button
        type="button"
        className={'aumelhorar' + (a.estilo === 'auto' && a.ligado ? ' feito' : '') + (carregando ? ' carregando anelvivo pr-local' : '')}
        aria-busy={carregando}
        disabled={!pronto || carregando}
        onClick={() => void comCarga(melhorar)}
      >
        {VARINHA}
        <span>
          <b>{rodando ? 'Ajustando a sua voz…' : 'Melhorar áudio com 1 clique'}</b>
          <small>
            {carregando && !rodando
              ? (cargaTxt || 'Lendo o áudio…') + ' ' + Math.round(carga ?? 0) + '%'
              : fase === 'erro'
                ? 'Não deu para analisar: ' + erro
                : 'Ajusta tudo pelo que a sua gravação precisa'}
          </small>
        </span>
        {carregando && <em style={{ width: (carga ?? 0) + '%' }} />}
      </button>
      {fase === 'erro' && (
        <button type="button" onClick={() => void calcularVoz()}>
          Tentar de novo
        </button>
      )}
      <MelhorarIA quer={usados} ligada={a.ia} aoLigar={(on) => mudarAudio({ ia: on }, true)} />
      </div>

      <section className="aubloco audentro">
        <div className="autit">
          <b>Sua gravação</b>
        </div>
        <ListaDiag />
      </section>

      <section className="aubloco">
        <div className="autit">
          <b>Estilo da voz</b>
          {tratamentoGeral(a) && a.estilo === 'meu' && <small>personalizado</small>}
        </div>
        <div className="auestilos" role="group" aria-label="Estilo da voz">
          <button type="button" className={tratamentoGeral(a) ? '' : 'on'} aria-pressed={!tratamentoGeral(a)} title="O áudio sai como foi gravado" onClick={semTratamentoGeral}>
            <b>Sem tratamento</b>
            <small>Sai como foi gravado</small>
          </button>
          {(Object.keys(ESTILOS_AUDIO) as EstiloPronto[]).map((k) => (
            <button
              key={k}
              type="button"
              title={ESTILOS_AUDIO[k].d}
              disabled={!pronto}
              className={a.ligado && a.estilo === k ? 'on' : ''}
              aria-pressed={a.ligado && a.estilo === k}
              onClick={() => {
                useEditor.setState((s) => ({ audio: comEstilo(s.audio, k) }))
                useVoz.setState({ original: false })
              }}
            >
              <b>{ESTILOS_AUDIO[k].n}</b>
              <small>{ESTILOS_AUDIO[k].d}</small>
            </button>
          ))}
        </div>
      </section>

      <div className={'auctls' + (a.ligado ? '' : ' off')}>
        {CONTROLES.map((g) => (
          <section className="aubloco" key={g.grupo}>
            <div className="autit">
              <b>{g.grupo}</b>
            </div>
            {g.itens.map((c) => (
              <Controle key={c.k} {...c} v={a[c.k]} sug={sug?.[c.k]} off={!pronto} />
            ))}
            {g.grupo === 'Voz' && (
              <label className="auchave" title="Para microfone que gravou só de um lado">
                <span>
                  Voz nos dois lados
                  <small>Quando o som sai só de um lado do fone</small>
                </span>
                <input type="checkbox" role="switch" checked={a.centro} disabled={!pronto} onChange={(e) => mudarAudio({ centro: e.target.checked })} />
                <i aria-hidden="true" />
              </label>
            )}
            {g.grupo === 'Voz' && <BotaoEqualizador />}
          </section>
        ))}
      </div>


      <section className="aubloco">
        <div className="autit">
          <b>Volume final</b>
          <small>
            {volume ? (
              <>
                {fmtL(volume.antesLufs)}
                {a.ligado && (
                  <>
                    {' '}
                    → <b className="aulufs">{fmtL(volume.depoisLufs)}</b>
                  </>
                )}{' '}
                LUFS
              </>
            ) : (
              ''
            )}
          </small>
        </div>
        <div className="aualvos" role="group" aria-label="Volume final">
          {ALVOS.map((x) => (
            <button key={x.n} type="button" className={a.ligado && a.alvo === x.v ? 'on' : ''} aria-pressed={a.ligado && a.alvo === x.v} title={x.d} disabled={!pronto} onClick={() => mudarAudio({ alvo: x.v })}>
              {x.n}
            </button>
          ))}
        </div>
        <Limitador off={!pronto} />
        {/* o resetar fica no canto de baixo, à direita; a trilha e os efeitos com IA, à esquerda */}
        <div className="aurodape">
          <button
            type="button"
            className="ausomia"
            title="Trilha sonora e efeitos sonoros escolhidos pela IA"
            onClick={() => abrirPainelIA(['trilha', 'sfx'], 'Som com IA', 'Trilha sonora e efeitos sonoros escolhidos pela IA')}
          >
            <IconeIA />
            Trilha e efeitos com IA
          </button>
          <BotaoResetar />
        </div>
        <PainelIA />
      </section>
    </div>
  )
}

/** O que a gravação tem (ruído, volume, eco...). */
function ListaDiag() {
  const analise = useVoz((s) => s.analise)
  const lufs = useVoz((s) => s.volume?.antesLufs)
  const diag = analise ? diagnosticar(analise, lufs) : null
  return (
    <ul className={'audiag' + (diag ? '' : ' espera')}>
      {(diag || ESPERA).map((d) => (
        <li key={d.k} className={'g' + d.grau}>
          <span>{d.n}</span>
          <b>{diag ? d.txt : ' '}</b>
        </li>
      ))}
    </ul>
  )
}

/** Volta tudo do tratamento ao começo (no pé da coluna "Sua gravação", ou no título dela dentro do painel). */
function BotaoResetar() {
  const tem = useEditor(temTratamento)
  return (
    <button type="button" className="aureset" disabled={!tem} title="Volta todos os ajustes, os trechos e o volume de cada fala ao começo (Ctrl+Z desfaz)" onClick={resetarTratamento}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.6h4.6" />
      </svg>
      Resetar tratamento
    </button>
  )
}

const ESPERA: Diagnostico[] = ['Ruído de fundo', 'Volume', 'Entre as falas', 'Ronco e graves', 'Som do "S"', 'Eco da sala'].map((n, i) => ({ k: ('x' + i) as Diagnostico['k'], n, grau: 0, txt: '' }))

function Controle({ k, n, d, v, sug, off }: { k: ControleAudio; n: string; d: string; v: number; sug?: number; off: boolean }) {
  return (
    <div className="auctl">
      <label htmlFor={'au-' + k}>
        {n}
        <small>{d}</small>
      </label>
      <output htmlFor={'au-' + k}>{v ? v + '%' : 'não'}</output>
      <div className="autrilha" style={{ '--p': v + '%' } as React.CSSProperties}>
        <input id={'au-' + k} type="range" min={0} max={100} step={1} value={v} disabled={off} onChange={(e) => mudarAudio({ [k]: +e.target.value })} />
        {sug != null && v !== sug && (
          <button type="button" className="ausug" style={{ left: `calc(8px + (100% - 16px) * ${sug / 100})` }} title={'Sugerido para a sua gravação: ' + sug + '%'} aria-label={'Usar o sugerido: ' + sug + '%'} tabIndex={-1} onClick={() => mudarAudio({ [k]: sug })} />
        )}
      </div>
    </div>
  )
}

/** Limitador de pico: o som inteiro não passa do teto escolhido (o mesmo limitador do fim da cadeia). */
function Limitador({ off }: { off: boolean }) {
  const teto = useEditor((s) => s.audio.teto ?? TETO_PADRAO)
  const p = ((teto - TETO_MIN) / -TETO_MIN) * 100
  return (
    <div className="auctl aulim">
      <label htmlFor="au-teto">
        Limitador de pico
        <small>Nenhum pico do vídeo passa deste volume</small>
      </label>
      <output htmlFor="au-teto">{(teto > 0 ? '+' : '') + teto.toFixed(1).replace('.', ',').replace('-', '−')} dB</output>
      <div className="autrilha" style={{ '--p': p + '%' } as React.CSSProperties}>
        <input id="au-teto" type="range" min={TETO_MIN} max={0} step={0.5} value={teto} disabled={off} onChange={(e) => mudarAudio({ teto: +e.target.value })} />
      </div>
    </div>
  )
}
