// Aba Aberturas → Criar com Zivo IA → "Minha arte" → a direção: como a abertura se mexe, o que vai atrás e o ritmo. Nada é obrigatório: o que fica
// vazio a Zivo IA decide pela arte. As amostras são de uma arte nossa, com as cores e o título da pessoa: a dela nasce dos elementos dela.
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import { comDirecaoArte, NOMES_ARTE, partesDaArte, quantasDaArte, SEM_DIRECAO_ARTE, type ArteAbertura, type DirecaoArte, type LogoArte, type ParteArte } from '../core/arteAbertura'
import { ARTES_EXEMPLO, exemploComLogo } from '../core/artesExemplo'
import { coresNoPar } from '../core/kits'
import type { ModeloVinheta } from '../core/vinheta'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { dirigirArte, pedirArte, useCriacaoArte } from './criacaoArte'
import { coresDasRefs, useCriacao } from './criacaoKit'
import { IconeIA } from './IconeIA'
import { IC_CERTO } from './iconesEdicao'
import { IconeVidro, type IdVidro } from './IconesVidro'
import { vestirArte } from './logoArte'
import { MiniVinheta } from './MiniVinheta'
import { OpcoesArte, VOLTA_ARTE, type EscolherArte } from './OpcoesArte'
import { ehVertical, useEditor } from './store'
import './escolhasEdicao.css'
import './arteIA.css'

const PARTES: Record<ParteArte, { n: string; k: IdVidro }> = {
  arranjo: { n: 'Movimento', k: 'animacao' },
  revela: { n: 'Entrada', k: 'animacao' },
  cenario: { n: 'Cenário', k: 'fundo' },
  ritmo: { n: 'Ritmo', k: 'ritmo' },
}
/** As partes da direção, com o ícone de cada uma. Com a logo dela, o movimento é o jeito de a logo entrar. */
export const partesDaDirecao = (comLogo: boolean) => partesDaArte(comLogo).map((id) => ({ id, ...PARTES[id] }))
/** O nome (ou, com 1, o que é) do que ela escolheu numa parte ('' = a IA decide). */
export const escolhidaNaArte = (d: DirecaoArte, p: ParteArte, qual: 0 | 1 = 0): string => (d[p] ? (NOMES_ARTE[p] as Record<string, readonly [string, string]>)[d[p]!][qual] : '')

/** A arte de exemplo, com a logo ou as cores da referência dela (quando houver). */
function useExemplo(logo: LogoArte | null): ArteAbertura {
  const refs = useCriacao((s) => s.refs)
  return useMemo(() => {
    if (logo) return exemploComLogo(logo)
    const [a] = ARTES_EXEMPLO
    const cores = coresDasRefs(refs)
    return cores.length < 2 ? a : { ...a, kit: { ...a.kit, cores: coresNoPar(a.kit.cores, [cores[0], cores[1], cores[2]]) } }
  }, [refs, logo])
}

export function JanelaDirecaoArte({ base, abre, logo, fechar }: { base: ModeloVinheta; abre: boolean; logo: LogoArte | null; fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const dir = useCriacaoArte((s) => s.dir)
  const temRef = useCriacao((s) => s.refs.length > 0)
  const pe = useEditor((s) => ehVertical(s.fontes))
  const exemplo = useExemplo(logo)
  const arte = useMemo(() => comDirecaoArte(exemplo, dir), [exemplo, dir])
  const modelo = useMemo(() => vestirArte(base, arte), [base, arte])
  const escolher: EscolherArte = useCallback((parte, v) => dirigirArte(parte, v), [])
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label={abre ? 'Direção da abertura' : 'Direção do encerramento'}
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className={'trjan rotjan jajan pr-api' + (pe ? ' pe' : '')}>
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>{abre ? 'Direção da abertura' : 'Direção do encerramento'}</b>
            <span>Escolha só o que faz diferença para você. O resto a Zivo IA decide{temRef ? ' pela sua arte' : ''}.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="jacorpo">
          <OpcoesArte base={base} arte={arte} marca={dir} escolher={escolher} comIA />
          <aside className="jalado" aria-label="Prévia das escolhas">
            <div className="japalco">
              <span>
                <MiniVinheta modelo={modelo} dur={VOLTA_ARTE} anda />
                <em>{logo ? 'Prévia' : 'Exemplo'}</em>
              </span>
            </div>
            <ul>
              {partesDaDirecao(!!logo).map(({ id, n, k }) => {
                const v = escolhidaNaArte(dir, id)
                return (
                  <li key={id} className={v ? 'tem' : ''}>
                    <IconeVidro k={k} />
                    <span>{n}</span>
                    <b>{v || 'A Zivo IA decide'}</b>
                    {v && <small>{escolhidaNaArte(dir, id, 1)}</small>}
                  </li>
                )
              })}
            </ul>
            <p>
              {logo ? 'A sua logo entra como ela é, e a Zivo IA cria o que há em volta.' : (abre ? 'A sua abertura nasce' : 'O seu encerramento nasce') + ' dos elementos ' + (temRef ? 'da sua arte' : 'do que você contar') + '.'} Depois de criar, dá para
              trocar tudo isto sem gastar nada.
            </p>
            <footer>
              <button type="button" className="mebt" disabled={!quantasDaArte(dir, !!logo)} onClick={() => pedirArte({ dir: SEM_DIRECAO_ARTE })}>
                Limpar tudo
              </button>
              <button type="button" className="vzgrad" onClick={fechar}>
                <Traco d={IC_CERTO} />
                <span>Pronto</span>
              </button>
            </footer>
          </aside>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
