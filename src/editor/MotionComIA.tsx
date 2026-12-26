// Aba Motion graphics → "Com IA": o que a IA pode fazer com motions no vídeo todo. Ligados hoje: o plano do vídeo inteiro (a IA
// lê a transcrição e escolhe onde entram) e as falas marcadas. Os outros ficam em "Em breve" até a API de cada um ser
// configurada. Nenhum deles envia o vídeo: só o texto da transcrição.
import { useMemo, useState, type ReactNode } from 'react'
import { moFalasIA, moPedidosIA, moTextoPedidos, moTextoRoteiro } from '../core/motion'
import { useTrechos } from './agora'
import { BotaoIA } from './BotaoIA'
import { Cena } from './CenaIA'
import { CustoEstimado, useEhAdmin } from './CustoEstimado'
import { estimarMotion, somar, type Estimativa } from './estimativaIA'
import { gerarComIA, gerarPlanoIA, useMotion } from './motionEstado'
import { EmBreve, Escolha, type FuncaoBreve } from './PecasMeio'
import { useEditor } from './store'

const BREVE: FuncaoBreve[] = [
  {
    id: 'posicao',
    n: 'Posição inteligente',
    nome: 'Posição inteligente',
    desc: 'Detecta onde a pessoa está em cada trecho e coloca os motions no lado vazio do quadro, sem cobrir o rosto.',
    tipo: 'local',
    d: 'M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5zM11.2 11a2.2 2.2 0 1 1-4.4 0 2.2 2.2 0 0 1 4.4 0zM5.5 17c.8-2 2-3 3.5-3s2.7 1 3.5 3M15 9h3M15 12h2',
  },
  {
    id: 'numeros',
    n: 'Números em gráfico',
    nome: 'Números em gráfico',
    desc: 'Acha números e comparações na fala ("reduzir 15%") e cria gráficos animados: barra, porcentagem, antes e depois.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M4 20h16M7 16.5v-5M12 16.5V6M17 16.5V9.5',
  },
  {
    id: 'zoom',
    n: 'Zoom de ênfase',
    nome: 'Zoom de ênfase',
    desc: 'A câmera se aproxima nas frases mais fortes, como nos Reels, para dar ritmo à fala.',
    tipo: 'ia',
    api: 'Claude',
    d: 'M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM15 15l5 5M8 10.5h5M10.5 8v5',
  },
  {
    id: 'sons',
    n: 'Sons sob medida',
    nome: 'Sons sob medida',
    desc: 'Cria um efeito sonoro para cada motion (whoosh, clique, pop) a partir do que ele mostra na tela.',
    tipo: 'ia',
    api: 'ElevenLabs',
    d: 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11',
  },
  {
    id: 'icones',
    n: 'Ícones e ilustrações',
    nome: 'Ícones e ilustrações',
    desc: 'Gera ícones e ilustrações para dentro dos motions (Callout, Lista, Atenção) no estilo escolhido.',
    tipo: 'ia',
    api: 'geração de imagens',
    d: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM11.3 9.5a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0zM20 15l-4.5-4.5L7 19',
  },
]

const caixa = (x: number, y: number, w: number, h: number, r: number, cls = 'cheio') => <rect className={cls} x={x} y={y} width={w} height={h} rx={r} />

/** O roteiro inteiro → os motions espalhados na linha do tempo. */
const CENA_PLANO = (
  <>
    {caixa(14, 12, 120, 80, 14, 'f')}
    <path className="v" d="M32 32h78M32 46h56M32 60h84M32 74h40" />
    <path className="fluxo" d="M202 52h14" />
    <path className="n" d="M244 52v18M286 66v4M328 52v18" />
    <path className="v" d="M228 82h116" />
    <path className="p" d="M233 82h22M275 82h22M317 82h22" />
    {caixa(226, 18, 36, 28, 8)}
    {caixa(268, 32, 36, 28, 8)}
    {caixa(310, 18, 36, 28, 8)}
    <path className="ia2" d="M234 28h20M234 37h12M278 53v-5M286 53V41M294 53v-8M319 28h.1M326 28h12M319 37h.1M326 37h8" />
  </>
)
/** A frase com o trecho marcado → o motion dela no quadro. */
const CENA_MARCADAS = (
  <>
    <path className="v" d="M18 22h108M18 42h20M112 42h18M18 62h92M18 82h64" />
    {caixa(44, 31, 62, 22, 7)}
    <path className="ia2" d="M54 42h42" />
    <path className="fluxo" d="M202 52h14" />
    {caixa(226, 14, 120, 76, 14, 'f')}
    <path className="n" d="M300 82c2-13 9-19 18-19s16 6 18 19M326 47a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0z" />
    {caixa(236, 34, 56, 34, 9)}
    <path className="ia2" d="M246 46h36M246 57h22" />
  </>
)

function Funcao({ k, vez, nome, desc, cena, pct, off, dica, fazer, rotulo, custo }: { k: string; vez: boolean; nome: string; desc: string; cena: ReactNode; pct: number | null; off: boolean; dica?: string; fazer: () => void; rotulo: string; custo: Estimativa | null }) {
  return (
    <article className={'vzdet mefun pr-api' + (vez ? ' vez' : '')}>
      <div className="vzdettxt">
        <b>{nome}</b>
        <p>{desc}</p>
      </div>
      <Cena k={k} indo={pct != null}>
        {cena}
      </Cena>
      {/* o custo fica sempre embaixo do botão */}
      <div className="vzacao" title={dica}>
        <BotaoIA pct={pct} off={off} aoClicar={fazer}>
          {rotulo}
        </BotaoIA>
        <CustoEstimado est={custo} rotulo="Custo estimado" />
      </div>
    </article>
  )
}

export function MotionComIA() {
  const { items, ranges, edDur } = useTrechos()
  const peds = useEditor((s) => s.moPeds)
  const motions = useEditor((s) => s.motions)
  const ocupado = useMotion((s) => s.ocupado)
  const fazendo = useMotion((s) => s.fazendo)
  const barra = useMotion((s) => s.barra)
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
  const pct = (q: 'plano' | 'marcadas') => (barra && fazendo === q ? barra.pct : null)
  const txtPct = (p: number, indo: string) => (p >= 1 ? 'Pronto' : indo + '… ' + Math.round(p * 100) + '%')
  const pPlano = pct('plano')
  const pMarcadas = pct('marcadas')
  // na coluna estreita só cabe um cartão: o do vídeo todo ou, com algo marcado no roteiro, o das falas marcadas
  const [qual, setQual] = useState<'plano' | 'marcadas' | null>(null)
  const vez = qual ?? (n ? 'marcadas' : 'plano')

  return (
    <div className="merol">
      <div className="mequal">
        <Escolha
          rotulo="Motions com IA"
          atual={vez}
          escolher={setQual}
          opcoes={[
            { id: 'plano', n: 'Vídeo todo' },
            { id: 'marcadas', n: <>Falas marcadas{n > 0 && <small>{n}</small>}</> },
          ]}
        />
      </div>
      <div className="mefuns">
        <Funcao
          k="plano"
          vez={vez === 'plano'}
          nome="Plano de motions do vídeo"
          desc="A IA lê o roteiro inteiro e escolhe onde entram os motions, com o texto, o template e a duração. Só o texto vai para a IA."
          cena={CENA_PLANO}
          pct={pPlano}
          off={!temFalas || ocupado}
          dica={temFalas ? undefined : 'O roteiro ainda não tem falas'}
          fazer={() => void gerarPlanoIA()}
          rotulo={pPlano != null ? txtPct(pPlano, 'Lendo o roteiro') : 'Criar o plano'}
          custo={custoPlano}
        />
        <Funcao
          k="marcadas"
          vez={vez === 'marcadas'}
          nome="Motion das falas marcadas"
          desc="Marque palavras ou falas no roteiro: a IA escreve o texto e escolhe o template de cada uma."
          cena={CENA_MARCADAS}
          pct={pMarcadas}
          off={!n || ocupado}
          dica={n ? undefined : 'Marque palavras ou falas no roteiro'}
          fazer={() => void gerarComIA()}
          rotulo={pMarcadas != null ? txtPct(pMarcadas, 'Criando os motions') : n ? 'Gerar ' + n + (n === 1 ? ' motion' : ' motions') : 'Nada marcado ainda'}
          custo={custoMarcadas}
        />
      </div>
      <h3 className="metit">Em breve</h3>
      <EmBreve lista={BREVE} />
    </div>
  )
}
