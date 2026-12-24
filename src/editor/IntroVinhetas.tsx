// Aba "Intro" da coluna do meio: as vinhetas de abertura e de encerramento do vídeo. Para cada lado: ligar, o modelo
// (miniaturas animadas), os textos, a duração; o logo e a cor valem para os dois. Embaixo, as funções com IA.
// Por enquanto é a montagem da tela: a vinheta ainda não entra na prévia nem na exportação.
import type { CSSProperties, ReactNode } from 'react'
import { create } from 'zustand'
import { CartaoIA, icone } from './CartaoIA'
import './introVinhetas.css'

type Lado = 'abre' | 'fecha'
interface Vinheta {
  on: boolean
  tpl: string
  titulo: string
  sub: string
  dur: number
}
interface EstadoIntro {
  lado: Lado
  abre: Vinheta
  fecha: Vinheta
  logo: string | null
  cor: string
}

const MODELOS: Record<Lado, { id: string; n: string }[]> = {
  abre: [
    { id: 'revela', n: 'Título revelado' },
    { id: 'logo', n: 'Logo central' },
    { id: 'glitch', n: 'Glitch' },
    { id: 'faixa', n: 'Faixa lateral' },
    { id: 'contagem', n: 'Contagem 3-2-1' },
    { id: 'minimal', n: 'Minimalista' },
  ],
  fecha: [
    { id: 'inscreva', n: 'Inscreva-se' },
    { id: 'proximo', n: 'Próximo vídeo' },
    { id: 'obrigado', n: 'Obrigado + redes' },
    { id: 'logofim', n: 'Logo de saída' },
  ],
}
const CORES = ['#6d5ff0', '#2f8cff', '#3fe6a6', '#ffd84d', '#ff7a45', '#e64980']

const useIntro = create<EstadoIntro>(() => ({
  lado: 'abre',
  abre: { on: false, tpl: 'revela', titulo: '', sub: '', dur: 4 },
  fecha: { on: false, tpl: 'inscreva', titulo: 'Inscreva-se', sub: 'e ative o sininho', dur: 6 },
  logo: null,
  cor: '#6d5ff0',
}))
const mudar = (lado: Lado, p: Partial<Vinheta>) => useIntro.setState((s) => ({ [lado]: { ...s[lado], ...p } }))

/** A miniatura animada de um modelo (só CSS, em loop). */
function DemoVinheta({ tpl, titulo, sub, logo, grande }: { tpl: string; titulo: string; sub: string; logo: string | null; grande?: boolean }) {
  const marca = logo ? <img className="vlogo" src={logo} alt="" /> : <span className="vlogo vazio" aria-hidden="true" />
  return (
    <span className={'vdemo v-' + tpl + (grande ? ' grande' : '')} aria-hidden="true">
      {tpl === 'contagem' && (
        <span className="vnum">
          <i>3</i>
          <i>2</i>
          <i>1</i>
        </span>
      )}
      {(tpl === 'logo' || tpl === 'logofim') && marca}
      {tpl === 'faixa' && <span className="vbarra" />}
      {tpl === 'proximo' && (
        <span className="vcards">
          <i />
          <i />
        </span>
      )}
      {tpl === 'inscreva' && <span className="vbotao">Inscrever-se</span>}
      {tpl === 'obrigado' && (
        <span className="vredes">
          <i />
          <i />
          <i />
        </span>
      )}
      <span className="vtit">{titulo}</span>
      {sub && <span className="vsub">{sub}</span>}
      {tpl === 'minimal' && <span className="vlinha" />}
    </span>
  )
}

export function AbaIntro({ abas }: { abas: ReactNode }) {
  const s = useIntro()
  const v = s[s.lado]
  const modelos = MODELOS[s.lado]
  const nome = (t: string) => modelos.find((m) => m.id === t)?.n || ''
  const titulo = v.titulo || (s.lado === 'abre' ? 'Título do vídeo' : 'Obrigado!')
  const estilo = { '--vc': s.cor } as CSSProperties

  return (
    <section className="pool mopool intpool" aria-label="Intro e encerramento" style={estilo}>
      {abas}
      <div className="legrol">
        <div className="legcab">
          <div>
            <b>Intro e encerramento</b>
            <small>Vinhetas de abertura e de fechamento do vídeo.</small>
          </div>
        </div>
        <div className="intlados" role="tablist" aria-label="Vinheta">
          {(
            [
              ['abre', 'Abertura'],
              ['fecha', 'Encerramento'],
            ] as const
          ).map(([l, n]) => (
            <button key={l} type="button" role="tab" aria-selected={s.lado === l} className={s.lado === l ? 'on' : ''} onClick={() => useIntro.setState({ lado: l })}>
              {n}
              <em className={s[l].on ? 'liga' : ''}>{s[l].on ? nome(s[l].tpl) || 'Ligada' : 'Desligada'}</em>
            </button>
          ))}
        </div>

        <div className="intprev">
          <DemoVinheta tpl={v.tpl} titulo={titulo} sub={v.sub} logo={s.logo} grande />
          <div className="intprevpe">
            <span>
              {nome(v.tpl)} · {v.dur.toLocaleString('pt-BR')} s
            </span>
            <button type="button" className={'legsw' + (v.on ? ' on' : '')} role="switch" aria-checked={v.on} onClick={() => mudar(s.lado, { on: !v.on })}>
              <span>{v.on ? (s.lado === 'abre' ? 'Abre o vídeo' : 'Fecha o vídeo') : 'Desligada'}</span>
              <i aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="intgrade" role="radiogroup" aria-label="Modelo da vinheta">
          {modelos.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={v.tpl === m.id} className={'intc' + (v.tpl === m.id ? ' on' : '')} onClick={() => mudar(s.lado, { tpl: m.id, on: true })}>
              <DemoVinheta tpl={m.id} titulo={titulo} sub="" logo={s.logo} />
              <b>{m.n}</b>
            </button>
          ))}
        </div>

        <div className="legaj">
          <label className="intcampo">
            <span className="legrot">{s.lado === 'abre' ? 'Título' : 'Chamada'}</span>
            <input type="text" value={v.titulo} placeholder={s.lado === 'abre' ? 'Título do vídeo' : 'Obrigado!'} onChange={(e) => mudar(s.lado, { titulo: e.target.value })} />
          </label>
          <label className="intcampo">
            <span className="legrot">{s.lado === 'abre' ? 'Subtítulo' : 'Texto menor'}</span>
            <input type="text" value={v.sub} placeholder={s.lado === 'abre' ? 'Nome do canal ou do episódio' : '@seucanal'} onChange={(e) => mudar(s.lado, { sub: e.target.value })} />
          </label>
          <label className="leglin">
            <span className="legrot">Duração</span>
            <input type="range" min={2} max={10} step={0.5} value={v.dur} onChange={(e) => mudar(s.lado, { dur: +e.target.value })} />
            <b className="legval">{v.dur.toLocaleString('pt-BR')} s</b>
          </label>
          <div className="leglin">
            <span className="legrot">Logo</span>
            <label className="intlogo">
              {s.logo ? <img src={s.logo} alt="Logo" /> : <span>Enviar imagem</span>}
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (!f) return
                  // o logo vira um endereço local (não sobe para lugar nenhum)
                  if (s.logo) URL.revokeObjectURL(s.logo)
                  useIntro.setState({ logo: URL.createObjectURL(f) })
                }}
              />
            </label>
            {s.logo && (
              <button
                type="button"
                className="mtxzera"
                onClick={() => {
                  URL.revokeObjectURL(s.logo!)
                  useIntro.setState({ logo: null })
                }}
              >
                Tirar
              </button>
            )}
          </div>
          <div className="leglin">
            <span className="legrot">Cor</span>
            <div className="mtxsw" role="radiogroup" aria-label="Cor da vinheta">
              {CORES.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={s.cor === c} className={s.cor === c ? 'on' : ''} title={c} style={{ '--c': c } as CSSProperties} onClick={() => useIntro.setState({ cor: c })} />
              ))}
              <label className="mtxpick" title="Outra cor">
                <input type="color" value={s.cor} onChange={(e) => useIntro.setState({ cor: e.target.value })} />
              </label>
            </div>
          </div>
        </div>

        <div className="moiacab">
          <b>Vinhetas com IA</b>
          <small>Só o texto da transcrição vai para a IA; o vídeo não sai do seu computador.</small>
        </div>
        <div className="leglista">
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Título e subtítulo com IA"
            desc="Lê a transcrição e sugere títulos curtos e chamativos para a abertura, no tom do vídeo. Você escolhe um."
            ico={icone(<path d="M5 6h14M12 6v13M8.5 19h7" />)}
          />
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Gancho de abertura"
            desc="Acha as 2 ou 3 frases mais fortes do vídeo e monta uma prévia de 5 a 8 s antes da vinheta, para prender quem assiste."
            ico={icone(<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />)}
          />
          <CartaoIA
            tipo="ia"
            api="Claude"
            nome="Encerramento com chamada"
            desc="Escreve a chamada final a partir do assunto do vídeo (inscrever, comentar, ver o próximo) e preenche o encerramento."
            ico={icone(<path d="M4 12h12M12 7l5 5-5 5M20 5v14" />)}
          />
          <CartaoIA
            tipo="ia"
            api="ElevenLabs"
            nome="Trilha da vinheta"
            desc="Cria uma trilha curta sob medida, do tamanho da vinheta, com a batida no momento em que o título entra."
            ico={icone(
              <>
                <path d="M9 18V6l11-2v12" />
                <circle cx="6.5" cy="18" r="2.5" />
                <circle cx="17.5" cy="16" r="2.5" />
              </>,
            )}
          />
          <CartaoIA
            tipo="ia"
            api="imagem com IA"
            nome="Logo animado"
            desc="Separa o logo do fundo e cria uma animação de entrada e de saída para ele nas duas vinhetas."
            ico={icone(
              <>
                <path d="M12 3l2.3 5.6 5.7.4-4.4 3.7 1.4 5.8L12 15.4 7 18.5l1.4-5.8L4 9l5.7-.4z" />
              </>,
            )}
          />
        </div>
      </div>
    </section>
  )
}
