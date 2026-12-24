// Tela das etapas de edição (Decupagem, Tratamento de áudio, Inserção de Mídias e Motion): prévia e linha do tempo à esquerda,
// roteiro à direita. Vídeo vertical (faixa da linha do tempo embaixo), "Expandir o preview" e enquadramento na janela.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { fonteDe } from '../core/partes'
import { rowKeepDur } from '../core/trechos'
import { useTrechos } from './agora'
import { BotoesHistorico } from './BotoesHistorico'
import { alternarCortadas, useCortadas } from './cortadas'
import { DivisorMeio, DivisorRoteiro, larguraMeioPadrao, larguraPadrao, useLargura, useLarguraMeio } from './DivisorRoteiro'
import { EditorShell, type Etapa } from './EditorShell'
import { IconeLapis } from './IconeLapis'
import { IconeOlho } from './IconeOlho'
import { JanelaEnquadramento } from './JanelaEnquadramento'
import { PainelPrevia } from './PainelPrevia'
import { previaAtual } from './previa'
import { alternarRespiroTodos, useRespiroEd } from './respiroEdicao'
import { Roteiro, type ModoRoteiro } from './Roteiro'
import { ehVertical } from './store'
import './cortes.css'

/** "Tempo total: 2 minutos e 5 segundos" (as horas só aparecem a partir de 1 hora). */
function tempoTotal(seg: number) {
  const h = Math.floor(seg / 3600)
  const mi = Math.floor((seg % 3600) / 60)
  const se = seg % 60
  const u = (n: number, a: string, b: string) => n + ' ' + (n === 1 ? a : b)
  return 'Tempo total: ' + (h ? u(h, 'hora', 'horas') + ', ' : '') + u(mi, 'minuto', 'minutos') + ' e ' + u(se, 'segundo', 'segundos')
}

const CLASSE: Record<ModoRoteiro, string> = { cut: 'modo-cortes', au: 'modo-cortes modo-audio', ed: 'modo-edicao', mo: 'modo-motion' }

interface Props {
  etapa: Etapa
  modo: ModoRoteiro
  titulo: string
  texto: ReactNode
  /** Ao lado do título (resumo dos cortes). */
  resumo?: ReactNode
  /** Cartão embaixo da prévia (ou na barra embaixo do roteiro, no vertical). */
  cartao: ReactNode
  /** Quando muda, o tamanho da prévia é recalculado (ex.: o cartão cresceu). */
  ajuste?: unknown
  /** Embaixo do roteiro, na coluna da direita (Motion: gerar com a IA). */
  direita?: ReactNode
  /** Na lateral, embaixo das etapas (Motion: categorias dos templates). */
  lateral?: ReactNode
  /** Coluna do meio (com ela, a linha do tempo vai para a faixa de baixo): Minhas mídias, os controles do áudio ou, na
   *  Decupagem do vídeo vertical, o roteiro para comparar e a ordem das partes. */
  centro?: ReactNode
}

export function TelaEdicao({ etapa, modo, titulo, texto, resumo, cartao, ajuste, direita, lateral, centro }: Props) {
  const { items, fontes, fps } = useTrechos()
  const leftRef = useRef<HTMLElement>(null)
  const vertical = ehVertical(fontes)
  const comPool = !!centro && modo !== 'cut' && modo !== 'au'
  // Decupagem do vídeo horizontal: vídeo | roteiro, com a linha do tempo embaixo na largura toda (como Áudio e Inserção)
  const tlBaixo = modo === 'cut' && !vertical && !centro
  // com a coluna do meio, a linha do tempo fica na faixa de baixo também no vídeo horizontal
  const naFaixa = vertical || !!centro || tlBaixo
  // com a linha do tempo na faixa de baixo, os botões ficam numa barra embaixo do roteiro
  const cartaoNoRoteiro = naFaixa
  // Decupagem e Inserção de Mídias: sempre o layout grande (vídeo e roteiro lado a lado); o botão de expandir vira tela cheia
  const telaCheia = modo !== 'mo'
  const [expandidoSt, setExpandido] = useState(() => lerExpandido())
  const expandido = telaCheia || expandidoSt
  const [enq, setEnq] = useState(false)
  const larg = useLargura((s) => s.px)
  // a borda do roteiro: com a coluna do meio (vertical ou horizontal) e no horizontal de duas colunas, onde a prévia cede
  const temDivisor = !!centro || !vertical
  // a largura guardada vale em todas as etapas, mas nunca deixa o roteiro mais estreito que o de sempre desta etapa
  const telaRef = useRef<HTMLDivElement>(null)
  const [abaixo, setAbaixo] = useState(false)
  const comLarg = temDivisor && larg != null && !abaixo
  useLayoutEffect(() => {
    const tela = telaRef.current
    if (!tela || !temDivisor || larg == null) {
      setAbaixo(false)
      return
    }
    const confere = () => {
      if (!document.body.classList.contains('ajustandorot')) setAbaixo(larg < larguraPadrao(tela) - 1)
    }
    confere()
    addEventListener('resize', confere)
    return () => removeEventListener('resize', confere)
  }, [larg, temDivisor, modo, vertical, expandido, comPool, centro != null])
  // a borda entre a prévia e a coluna do meio (Áudio e Inserção, vídeo horizontal): o meio alarga e a prévia cede
  const temMeio = !vertical && !!centro
  const lmeio = useLarguraMeio((s) => s.px)
  const [meioAbaixo, setMeioAbaixo] = useState(false)
  const comMeio = temMeio && lmeio != null && !meioAbaixo
  useLayoutEffect(() => {
    const tela = telaRef.current
    if (!tela || !temMeio || lmeio == null) {
      setMeioAbaixo(false)
      return
    }
    // numa janela em que a largura guardada é menor que a de sempre, vale a de sempre
    const confere = () => {
      if (!document.body.classList.contains('ajustandorot')) setMeioAbaixo(lmeio < larguraMeioPadrao(tela) - 1)
    }
    confere()
    addEventListener('resize', confere)
    return () => removeEventListener('resize', confere)
  }, [lmeio, temMeio, modo, comPool, larg])
  const semCortadas = useCortadas((s) => s.ocultas) && modo === 'cut'
  // vídeo vertical: os controles e a linha do tempo vão para uma faixa na largura toda, embaixo
  const [faixa, setFaixa] = useState<HTMLDivElement | null>(null)
  useAjustaPrev(leftRef, vertical, expandido, [faixa, ajuste, comPool], !!centro || tlBaixo)

  const alternarExpandido = () => {
    const on = !expandido
    setExpandido(on)
    try {
      localStorage.setItem(CHAVE_EXPANDIDO, on ? '1' : '0')
    } catch {
      /* sem localStorage: só não lembra a escolha */
    }
  }
  const keep = Math.round(
    items.reduce((a, it) => (it.type === 'row' ? a + (it.start != null ? rowKeepDur(it, fontes, fps) : it.cut ? 0 : it.d || 0) : a), 0),
  )
  return (
    <EditorShell etapa={etapa} lateral={lateral}>
      <div
        ref={telaRef}
        className={'edv ' + CLASSE[modo] + (vertical ? ' vertical' : '') + (expandido ? ' expandido' : '') + (comPool ? ' compool' : centro ? ' comroteiro' : '') + (semCortadas || modo === 'au' ? ' sem-cortadas' : '') + (comLarg ? ' comlarg' : '') + (tlBaixo ? ' tlbaixo' : '') + (comMeio ? ' commeio' : '')}
        style={comLarg || comMeio ? ({ ...(comLarg && { '--larg': larg + 'px' }), ...(comMeio && { '--lmeio': lmeio + 'px' }) } as CSSProperties) : undefined}
      >
        <div className="mhead">
          <div className="mhrow">
            <h1>{titulo}</h1>
            {resumo}
          </div>
          <p>{texto}</p>
          <BotoesHistorico />
        </div>
        <main className="main">
          <section className="left" aria-label="Prévia e resumo" ref={leftRef}>
            <PainelPrevia
              faixa={naFaixa ? faixa : null}
              modo={modo}
              expandido={expandido}
              aoExpandir={alternarExpandido}
              aoEnquadrar={() => setEnq(true)}
            />
            {!cartaoNoRoteiro && cartao}
          </section>
          {centro}
          <section className="right" aria-label="Roteiro">
            <div className="rhead">
              <div />
              <div>{modo === 'ed' ? 'MOTION' : 'VÍDEO'}</div>
              {modo === 'cut' ? (
                <div>
                  <span className="rtit">
                    <b>Edição por texto da transcrição</b>
                    <ul>
                      <li>Clique numa palavra para cortar só ela (ou arraste sobre várias).</li>
                      <li>Para cortar a fala inteira, use a tesoura.</li>
                      <li>O lápis abre os cortes finos.</li>
                    </ul>
                  </span>
                  <span className="rhbts">
                    <BotaoCortadas />
                    <BotaoEditarTodas />
                  </span>
                </div>
              ) : modo === 'au' ? (
                <div>
                  <span className="rtit">
                    <b>Volume de cada fala</b>
                    <ul>
                      <li>Clique numa fala para ouvir a partir dela.</li>
                      <li>Aumente, abaixe ou tire o som só daquela fala.</li>
                    </ul>
                  </span>
                </div>
              ) : (
                <div>ÁUDIO</div>
              )}
            </div>
            <Roteiro modo={modo} />
            <div className="foot">{tempoTotal(keep)}</div>
            {cartaoNoRoteiro && <div className="vside">{cartao}</div>}
            {direita}
          </section>
          {temDivisor && <DivisorRoteiro />}
          {temMeio && <DivisorMeio />}
          {naFaixa && <div className="card vstrip" ref={setFaixa} />}
        </main>
      </div>
      {enq && (
        <JanelaEnquadramento
          alvo={() => document.querySelector('.prev')}
          video={() => previaAtual.p?.el}
          parte={() => (previaAtual.p ? fontes[fonteDe(fontes, previaAtual.p.currentTime)]?.id : undefined)}
          irParaParte={(id) => {
            const f = fontes.find((x) => x.id === id)
            if (f) previaAtual.p?.irPara(f.off + (f.enqT ?? (f.dur || 0) / 2), true)
          }}
          aoFechar={() => setEnq(false)}
        />
      )}
    </EditorShell>
  )
}

/** Cabeçalho da Decupagem: mostra o roteiro inteiro ou só o que fica no vídeo. */
function BotaoCortadas() {
  const on = useCortadas((s) => s.ocultas)
  return (
    <button type="button" className="edtodas edver" onClick={alternarCortadas}>
      <IconeOlho fechado={!on} />
      <span>{on ? 'Exibir' : 'Ocultar'} falas cortadas</span>
    </button>
  )
}

/** Cabeçalho da Decupagem: abre (ou fecha) os cortes finos (frames antes e depois) em todas as falas. */
function BotaoEditarTodas() {
  const on = useRespiroEd((s) => s.todos)
  return (
    <button type="button" className={'edtodas' + (on ? ' on' : '')} aria-pressed={on} onClick={alternarRespiroTodos}>
      <IconeLapis />
      <span>
        {on ? 'Fechar' : 'Abrir'} <span className="edlongo">a edição de </span>cortes finos de <b>todos</b> os blocos
      </span>
    </button>
  )
}

const CHAVE_EXPANDIDO = 'edv-expandido'
function lerExpandido() {
  try {
    return localStorage.getItem(CHAVE_EXPANDIDO) === '1'
  } catch {
    return false
  }
}

/**
 * A coluna da esquerda nunca passa da altura da tela: se o conteúdo não couber, o vídeo diminui; se ainda não couber,
 * a lista de partes ganha rolagem própria e, em último caso, a coluna rola (ajustaPrev do protótipo).
 */
function useAjustaPrev(leftRef: React.RefObject<HTMLElement | null>, vertical: boolean, expandido: boolean, extra: unknown, desligado = false) {
  useLayoutEffect(() => {
    const L = leftRef.current
    if (!L) return
    // com o pool: o tamanho da prévia vem só do CSS (no vertical ela ocupa a altura da linha; no horizontal, o pool fica embaixo)
    if (desligado) {
      const p = L.querySelector<HTMLElement>('.prev')
      if (p) p.style.width = ''
      L.style.overflowY = ''
      delete L.dataset.cresce
      return
    }
    const ajusta = () => {
      const p = L.querySelector<HTMLElement>('.prev')
      if (!p || matchMedia('(max-width:1100px)').matches) return
      const pt = L.querySelector<HTMLElement>('.partes')
      p.style.width = ''
      if (pt) pt.style.maxHeight = ''
      L.style.overflowY = ''
      delete L.dataset.cresce
      // vertical expandido: o vídeo ocupa a altura toda pelo CSS
      if (vertical && expandido) return
      const gap = parseFloat(getComputedStyle(L).rowGap) || 12
      const sobra = () => {
        L.classList.add('medindo')
        const filhos = [...L.children].filter((c) => (c as HTMLElement).offsetParent !== null) as HTMLElement[]
        const v = L.clientHeight - filhos.reduce((a, c) => a + c.offsetHeight, 0) - gap * Math.max(0, filhos.length - 1) - 2
        L.classList.remove('medindo')
        return v
      }
      let livre = sobra()
      // horizontal com folga: o vídeo cresce até ocupar a altura livre (ou a largura do cartão); a linha do tempo desce
      if (!vertical && livre >= 0) {
        const c = p.parentElement!
        const cs = getComputedStyle(c)
        const larg = c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
        const w = Math.floor(Math.min(larg, ((p.offsetHeight + livre) * 16) / 9))
        if (w > p.offsetWidth) p.style.width = w + 'px'
        // quanto a coluna ainda pode crescer com o vídeo cabendo na altura (negativo: já sobra largura dos lados);
        // a borda do roteiro para nesse ponto, sem chegar à barra de rolagem
        const resto = Math.max(0, sobra())
        L.dataset.cresce = String(Math.floor((resto * 16) / 9 - Math.max(0, larg - p.offsetWidth)))
        return
      }
      // 1) o vídeo ocupa o espaço que sobra (até um mínimo); no vertical ele também cresce
      const h = Math.max(vertical ? 200 : 140, p.offsetHeight + livre)
      if (vertical) p.style.width = Math.round((Math.min(h, innerHeight * 0.8) * 9) / 16) + 'px'
      else p.style.width = Math.round(Math.min(L.clientWidth - 24, (h * 16) / 9)) + 'px'
      livre = sobra()
      if (livre < 0 && pt) {
        pt.style.maxHeight = Math.max(76, pt.offsetHeight + livre) + 'px'
        livre = sobra()
      }
      if (livre < 0) L.style.overflowY = 'auto'
      if (!vertical) {
        const c = p.parentElement!
        const cs = getComputedStyle(c)
        const larg = c.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
        L.dataset.cresce = String(Math.floor((Math.max(0, livre) * 16) / 9 - Math.max(0, larg - p.offsetWidth)))
      }
    }
    let t = 0
    const agenda = () => {
      clearTimeout(t)
      t = window.setTimeout(ajusta, 50)
    }
    ajusta()
    addEventListener('resize', agenda)
    // a coluna muda de largura sem a janela mudar (a borda do roteiro): o vídeo acompanha no mesmo quadro
    let w = L.clientWidth
    let q = 0
    const ro = new ResizeObserver(() => {
      if (L.clientWidth === w) return
      w = L.clientWidth
      cancelAnimationFrame(q)
      q = requestAnimationFrame(ajusta)
    })
    ro.observe(L)
    return () => {
      clearTimeout(t)
      cancelAnimationFrame(q)
      ro.disconnect()
      removeEventListener('resize', agenda)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leftRef, vertical, expandido, desligado, ...(extra as unknown[])])
}
