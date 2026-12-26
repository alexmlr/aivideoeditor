// Aba "Intro" da coluna do meio: as vinhetas de abertura e de encerramento do vídeo. Para cada lado: ligar, o modelo
// (miniaturas animadas), os textos e a duração; o logo e a cor valem para os dois. A terceira parte é o que a IA vai fazer.
// Por enquanto é a montagem da tela: a vinheta ainda não entra na prévia nem na exportação.
import type { CSSProperties, ReactNode } from 'react'
import { create } from 'zustand'
import { CENAS_INTRO } from './CenasBreve'
import { Traco } from './ControleVoz'
import { Chave, Cores, EmBreve, Escolha, Regua, type FuncaoBreve } from './PecasMeio'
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
  /** A parte "Com IA" aberta, no lugar das vinhetas. */
  ia: boolean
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
const CORES = ['#6d5ff0', '#2f8cff', '#3fe6a6', '#ffd84d', '#ff7a45', '#e64980'].map((c) => ({ c, dica: c }))

const IC_DUR = 'M12 7.5V12l3 2M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z'
const IC_FOTO = 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19h14'
const IC_X = 'M7 7l10 10M17 7L7 17'

const BREVE: FuncaoBreve[] = [
  {
    id: 'titulo',
    n: 'Títulos',
    nome: 'Título e subtítulo com IA',
    desc: 'Lê a transcrição e sugere títulos curtos e chamativos para a abertura, no tom do vídeo. Você escolhe um.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M5 6h14M12 6v13M8.5 19h7',
  },
  {
    id: 'gancho',
    n: 'Gancho de abertura',
    nome: 'Gancho de abertura',
    desc: 'Acha as 2 ou 3 frases mais fortes do vídeo e monta uma prévia de 5 a 8 s antes da vinheta, para prender quem assiste.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  },
  {
    id: 'chamada',
    n: 'Chamada final',
    nome: 'Encerramento com chamada',
    desc: 'Escreve a chamada final a partir do assunto do vídeo (inscrever, comentar, ver o próximo) e preenche o encerramento.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M4 12h12M12 7l5 5-5 5M20 5v14',
  },
  {
    id: 'trilha',
    n: 'Trilha da vinheta',
    nome: 'Trilha da vinheta',
    desc: 'Cria uma trilha curta sob medida, do tamanho da vinheta, com a batida no momento em que o título entra.',
    tipo: 'ia',
    api: 'ElevenLabs',
    d: 'M9 18V6l11-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM20 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  },
  {
    id: 'logo',
    n: 'Logo animado',
    nome: 'Logo animado',
    desc: 'Separa o logo do fundo e cria uma animação de entrada e de saída para ele nas duas vinhetas.',
    tipo: 'ia',
    api: 'geração de imagens',
    d: 'M12 3l2.3 5.6 5.7.4-4.4 3.7 1.4 5.8L12 15.4 7 18.5l1.4-5.8L4 9l5.7-.4z',
  },
]

const useIntro = create<EstadoIntro>(() => ({
  lado: 'abre',
  ia: false,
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
  return (
    <section className="pool mopool intpool pr-local" aria-label="Intro e encerramento" style={{ '--vc': s.cor } as CSSProperties}>
      {abas}
      <div className="mebarra">
        <Escolha
          rotulo="Vinheta"
          atual={s.ia ? 'ia' : s.lado}
          escolher={(p) => useIntro.setState(p === 'ia' ? { ia: true } : { ia: false, lado: p })}
          opcoes={[
            { id: 'abre', n: 'Abertura', acesa: s.abre.on, dica: s.abre.on ? 'Ligada' : 'Desligada' },
            { id: 'fecha', n: 'Encerramento', acesa: s.fecha.on, dica: s.fecha.on ? 'Ligado' : 'Desligado' },
            { id: 'ia', n: 'Com IA', ia: true },
          ]}
        />
      </div>
      <div className="merol" key={s.ia ? 'ia' : s.lado}>
        {s.ia ? <EmBreve lista={BREVE} cenas={CENAS_INTRO} /> : <Vinhetas />}
      </div>
    </section>
  )
}

function Vinhetas() {
  const s = useIntro()
  const v = s[s.lado]
  const abre = s.lado === 'abre'
  const modelos = MODELOS[s.lado]
  const titulo = v.titulo || (abre ? 'Título do vídeo' : 'Obrigado!')
  const tirarLogo = () => {
    if (s.logo) URL.revokeObjectURL(s.logo)
    useIntro.setState({ logo: null })
  }
  return (
    <div className="intcorpo">
      <div className="intprev">
        <DemoVinheta tpl={v.tpl} titulo={titulo} sub={v.sub} logo={s.logo} grande />
        <div className="intpe">
          <Chave on={v.on} rotulo={(abre ? 'Vinheta de abertura ' : 'Vinheta de encerramento ') + (v.on ? 'ligada' : 'desligada')} mudar={(on) => mudar(s.lado, { on })}>
            {v.on ? (abre ? 'Abre o vídeo' : 'Fecha o vídeo') : 'Desligada'}
          </Chave>
          <label className="intlogo" title="O logo fica só no seu computador">
            {s.logo ? <img src={s.logo} alt="Logo" /> : <Traco d={IC_FOTO} />}
            <span>{s.logo ? 'Trocar' : 'Enviar logo'}</span>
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
            <button type="button" className="mebt tira" aria-label="Tirar o logo" title="Tirar o logo" onClick={tirarLogo}>
              <Traco d={IC_X} />
            </button>
          )}
        </div>
      </div>
      <div className="megrade intgrade" role="radiogroup" aria-label="Modelo da vinheta">
        {modelos.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={v.tpl === m.id} onClick={() => mudar(s.lado, { tpl: m.id, on: true })}>
            <DemoVinheta tpl={m.id} titulo={titulo} sub="" logo={s.logo} />
            <b>{m.n}</b>
          </button>
        ))}
      </div>
      <div className="intcampos">
        <label className="mecampo">
          <span>{abre ? 'Título' : 'Chamada'}</span>
          <input type="text" value={v.titulo} placeholder={abre ? 'Título do vídeo' : 'Obrigado!'} onChange={(e) => mudar(s.lado, { titulo: e.target.value })} />
        </label>
        <label className="mecampo">
          <span>{abre ? 'Subtítulo' : 'Texto menor'}</span>
          <input type="text" value={v.sub} placeholder={abre ? 'Nome do canal ou do episódio' : '@seucanal'} onChange={(e) => mudar(s.lado, { sub: e.target.value })} />
        </label>
        <Regua d={IC_DUR} nome="Duração" txt={v.dur.toLocaleString('pt-BR') + ' s'} v={v.dur} min={2} max={10} step={0.5} mudar={(dur) => mudar(s.lado, { dur })} />
        <Cores nome="Cor" amostras={CORES} atual={s.cor} escolher={(a) => useIntro.setState({ cor: a.c })} livre={(cor) => useIntro.setState({ cor })} />
      </div>
    </div>
  )
}
