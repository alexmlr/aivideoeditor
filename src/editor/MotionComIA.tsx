// Aba Motion graphics → "Motion com IA": o que a IA pode fazer com motions no vídeo todo, um cartão por função.
// Ligados hoje: o plano do vídeo inteiro (a IA lê a transcrição e escolhe onde entram) e as falas marcadas. Os outros
// ficam "em breve" até a API de cada um ser configurada. Nenhum deles envia o vídeo: só o texto da transcrição.
import { useMemo, type ReactNode } from 'react'
import { moFalasIA, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { useTrechos } from './agora'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarMotion, somar } from './estimativaIA'
import { gerarComIA, gerarPlanoIA, useMotion } from './motionEstado'
import { useEditor } from './store'

type Cartao = {
  id: string
  nome: string
  desc: string
  /** ia = chama uma API (roxo); local = roda aqui, sem custo (verde). */
  tipo: 'ia' | 'local'
  api?: string
  ico: ReactNode
}

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {d}
  </svg>
)

const CARTOES: Cartao[] = [
  {
    id: 'plano',
    nome: 'Plano de motions do vídeo',
    desc: 'A IA lê a transcrição inteira e escolhe onde entram os motions, o template, o texto e a duração. Eles já entram na linha do tempo para você revisar.',
    tipo: 'ia',
    api: 'Claude',
    ico: svg(
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M8 9h8M8 13h5M8 17h3" />
      </>,
    ),
  },
  {
    id: 'marcadas',
    nome: 'Motion das falas marcadas',
    desc: 'Para cada trecho marcado no roteiro, a IA escreve o texto e escolhe o template.',
    tipo: 'ia',
    api: 'Claude',
    ico: svg(
      <>
        <path d="M4 7h10M4 12h16M4 17h7" />
        <path d="M17 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" />
      </>,
    ),
  },
  {
    id: 'posicao',
    nome: 'Posição inteligente',
    desc: 'Detecta onde a pessoa está em cada trecho e coloca os motions no lado vazio do quadro, sem cobrir o rosto.',
    tipo: 'local',
    ico: svg(
      <>
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <circle cx="9" cy="11" r="2.2" />
        <path d="M5.5 17c.8-2 2-3 3.5-3s2.7 1 3.5 3" />
        <path d="M15 9h3.5M15 12h2.5" />
      </>,
    ),
  },
  {
    id: 'numeros',
    nome: 'Números em gráfico',
    desc: 'Acha números e comparações na fala ("reduzir 15%") e cria gráficos animados: barra, porcentagem, antes e depois.',
    tipo: 'ia',
    api: 'Claude',
    ico: svg(
      <>
        <path d="M4 20h16" />
        <rect x="6" y="11" width="3" height="6" rx="1" />
        <rect x="11" y="7" width="3" height="10" rx="1" />
        <rect x="16" y="13" width="3" height="4" rx="1" />
      </>,
    ),
  },
  {
    id: 'zoom',
    nome: 'Zoom de ênfase',
    desc: 'A câmera se aproxima nas frases mais fortes, como nos Reels, para dar ritmo à fala.',
    tipo: 'ia',
    api: 'Claude',
    ico: svg(
      <>
        <circle cx="10.5" cy="10.5" r="6" />
        <path d="M15 15l5 5M8 10.5h5M10.5 8v5" />
      </>,
    ),
  },
  {
    id: 'sons',
    nome: 'Sons sob medida',
    desc: 'Cria um efeito sonoro para cada motion (whoosh, clique, pop) a partir do que ele mostra na tela.',
    tipo: 'ia',
    api: 'ElevenLabs',
    ico: svg(
      <>
        <path d="M4 10v4h3l5 4V6L7 10z" />
        <path d="M16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11" />
      </>,
    ),
  },
  {
    id: 'icones',
    nome: 'Ícones e ilustrações',
    desc: 'Gera ícones e ilustrações para dentro dos motions (Callout, Lista, Atenção) no estilo escolhido.',
    tipo: 'ia',
    api: 'imagem com IA',
    ico: svg(
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <circle cx="9.5" cy="9.5" r="1.8" />
        <path d="M20 15l-4.5-4.5L7 19" />
      </>,
    ),
  },
]

/** A lista de cartões. tpl = o botão da sub-seção Templates (no fim). */
export function MotionComIA({ tpl }: { tpl: ReactNode }) {
  const { items, ranges, edDur } = useTrechos()
  const peds = useEditor((s) => s.moPeds)
  const motions = useEditor((s) => s.motions)
  const ocupado = useMotion((s) => s.ocupado)
  const admin = useEhAdmin()
  const pedsIA = useMemo(() => moPedidosIA(items, peds, ranges, edDur), [items, peds, ranges, edDur])
  const temFalas = useMemo(() => moFalasIA(items).length > 0, [items])
  const n = pedsIA.length
  // a estimativa (só o admin vê o custo, como no resto do app)
  const custoPlano = useMemo(
    () => (admin && temFalas ? somar({ nome: 'Plano de motions do vídeo (Claude)', usd: estimarMotion(moTextoRoteiro(items, motions, ranges, edDur).length, 'auto') }) : null),
    [admin, temFalas, items, motions, ranges, edDur],
  )
  const custoMarcadas = useMemo(
    () => (admin && n ? somar({ nome: 'Motions das falas marcadas (Claude)', usd: estimarMotion(moTextoPedidos(items, pedsIA).length, 'pedidos', n) }) : null),
    [admin, n, items, pedsIA],
  )

  const acao = (c: Cartao): { rotulo: string; ok: boolean; dica?: string; fazer?: () => void; custo?: ReactNode } => {
    if (c.id === 'plano')
      return {
        rotulo: 'Criar o plano',
        ok: temFalas && !ocupado,
        dica: temFalas ? undefined : 'O roteiro ainda não tem falas',
        fazer: () => void gerarPlanoIA(),
        custo: <CustoEstimado est={custoPlano} rotulo="Custo estimado" />,
      }
    if (c.id === 'marcadas')
      return {
        rotulo: n ? 'Gerar ' + n + (n === 1 ? ' motion' : ' motions') : 'Gerar motions',
        ok: n > 0 && !ocupado,
        dica: n ? undefined : 'Marque palavras ou falas no roteiro',
        fazer: () => void gerarComIA(),
        custo: <CustoEstimado est={custoMarcadas} rotulo="Custo estimado" />,
      }
    return { rotulo: 'Em breve', ok: false }
  }

  return (
    <div className="moia">
      <div className="moiacab">
        <b>Motion com IA</b>
        <small>Só o texto da transcrição vai para a IA; o vídeo não sai do seu computador.</small>
      </div>
      <div className="moialista">
        {CARTOES.map((c) => {
          const a = acao(c)
          const breve = !a.fazer
          return (
            <div key={c.id} className={'moiac ' + c.tipo + (breve ? ' breve' : '')}>
              <span className="moiaico">{c.ico}</span>
              <div className="moiatx">
                <div className="moiatit">
                  <b>{c.nome}</b>
                  <span className={'moiaselo ' + c.tipo}>{c.tipo === 'local' ? 'Grátis' : 'IA'}</span>
                </div>
                <p>{c.desc}</p>
                <div className="moiape">
                  <small>{breve ? (c.api ? 'Usa ' + c.api + ' · em breve' : 'Roda no navegador · em breve') : (a.dica ?? 'Usa ' + c.api)}</small>
                  {/* o custo fica sempre embaixo do botão */}
                  <div className="moiaacao">
                    <button type="button" className="moiabt" disabled={!a.ok} onClick={a.fazer}>
                      {a.rotulo}
                    </button>
                    {!breve && admin && a.custo}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {tpl}
    </div>
  )
}
