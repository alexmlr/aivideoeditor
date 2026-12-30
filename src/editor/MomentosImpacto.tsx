// Aba Motion Graphics → "Com Zivo IA": os momentos de impacto. O cartão liga a busca deles, e a janela mostra as cenas em ação, com a
// imagem de quem fala no vídeo da pessoa e no template em uso: ela marca as de que gosta, quantas entram e se vêm junto com os outros motions.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { moFalasIA, MO_TPL } from '../core/motion'
import { CENAS_NA_TELA, ehCena, tetoImpactos, type CenaId } from '../core/motionCena'
import { impactoDe } from '../core/motionIA'
import { useTrechos } from './agora'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { verTemplates } from './GaleriaTemplates'
import { IconeIA } from './IconeIA'
import { escolherKit, resolverKit, useKits } from './kits'
import { CapaKit, DesfileCenas, MiniTipo, useKitPronto, useVertical, useVitrine } from './MiniMotion'
import { definirImpacto, useDaAba, useMotion } from './motionEstado'
import { Chave, Escolha } from './PecasMeio'
import './momentosImpacto.css'

const IC_CERTO = 'M5.5 12.5l4.5 4.5 8.5-10'
const plural = (n: number, um: string, varios: string) => n + ' ' + (n === 1 ? um : varios)

/** Quantos momentos entram neste vídeo: os que a pessoa pediu (n) ou, sem isso, os que cabem nele (auto). */
function useQuantos() {
  const impacto = useMotion((s) => s.impacto)
  const { items, edDur } = useTrechos()
  const tem = useDaAba().motions.reduce((t, m) => t + (ehCena(m.tpl) ? 1 : 0), 0)
  const pe = useVertical()
  const falas = useMemo(() => moFalasIA(items).length, [items])
  const de = (n: number | null) => impactoDe({ ...impacto, on: true, n }, edDur, falas, pe, tem)?.n ?? 0
  return { impacto, n: de(impacto.n), auto: de(null), teto: tetoImpactos(falas) }
}

const ligar = (on: boolean) => definirImpacto({ on })

/** marcadas = os outros motions são só os das falas marcadas; as cenas entram no vídeo todo. */
export function CartaoImpacto({ parado, marcadas }: { parado: boolean; marcadas: boolean }) {
  const { impacto, n } = useQuantos()
  const [aberta, setAberta] = useState(false)
  const kit = resolverKit(useKits((s) => s.atual))
  useKits((s) => s.ajustes)
  const { on, ids } = impacto
  return (
    <section className={'mimp' + (on ? ' on' : '')} aria-label="Momentos de impacto">
      <button type="button" className="mimpver" disabled={parado} title="Ver as cenas e escolher os tipos" onClick={() => setAberta(true)}>
        <DesfileCenas kit={kit} ids={ids} />
        <span>
          <b>Momentos de impacto</b>
          <small>
            {on ? (n ? plural(n, 'cena', 'cenas') : 'Nenhuma a mais') : 'Cenas de cinema'}
            <i>{on ? (marcadas ? ' no vídeo todo' : ' · ' + (ids.length ? plural(ids.length, 'tipo marcado', 'tipos marcados') : 'a Zivo IA escolhe')) : ' com quem fala'}</i>
          </small>
        </span>
      </button>
      <Chave on={on} mudar={ligar} rotulo={on ? 'Tirar os momentos de impacto' : 'A Zivo IA acha os pontos altos do vídeo e monta uma cena em cada um'} />
      {aberta && <JanelaCenas fechar={() => setAberta(false)} />}
    </section>
  )
}

function JanelaCenas({ fechar }: { fechar: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const grade = useRef<HTMLDivElement>(null)
  const { impacto, n, auto, teto } = useQuantos()
  const { on, so, ids } = impacto
  const kit = resolverKit(useKits((s) => s.atual))
  useKits((s) => s.ajustes)
  const pronto = useKitPronto(kit)
  const pe = useVertical()
  useVitrine(grade)
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  const marcar = (id: CenaId) => definirImpacto({ ids: ids.includes(id) ? ids.filter((x) => x !== id) : CENAS_NA_TELA.filter((x) => x === id || ids.includes(x)) })
  const andar = (d: number) => {
    const v = Math.max(1, Math.min(teto, n + d))
    definirImpacto({ n: v === auto ? null : v })
  }
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Momentos de impacto"
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className={'trjan rotjan cnjan pr-api' + (pe ? ' pe' : '')}>
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>Momentos de impacto</b>
            <span>A Zivo IA acha os pontos altos do vídeo e monta uma cena em cada um. Marque as de que você gosta ou deixe com ela.</span>
          </div>
          <button type="button" className="cnkit" title="Ver as cenas em outro template" onClick={() => verTemplates({ atual: kit.id, escolher: escolherKit })}>
            <CapaKit kit={kit} parada />
            <span>
              <small>Template</small>
              <b>{kit.n}</b>
            </span>
            <Traco d="M8 10l4 4 4-4" />
          </button>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="cngrade" ref={grade} role="group" aria-label="Cenas">
          {CENAS_NA_TELA.map((id) => (
            <button key={id} type="button" aria-pressed={ids.includes(id)} title={MO_TPL[id].uso} onClick={() => marcar(id)}>
              <span className="cncx">
                <span className="cncv">
                  <MiniTipo kit={kit} tpl={id} pronto={pronto} larg={pe ? 252 : 416} alto={pe ? 448 : 234} direto />
                  <i aria-hidden="true">
                    <Traco d={IC_CERTO} />
                  </i>
                </span>
              </span>
              <b>{MO_TPL[id].n}</b>
              <small>{MO_TPL[id].uso}</small>
            </button>
          ))}
        </div>
        <footer className="cnpe">
          <div className="cnquais" aria-live="polite">
            {ids.length ? (
              <>
                <b>{plural(ids.length, 'cena marcada', 'cenas marcadas')}</b>
                <button type="button" className="vzlink" onClick={() => definirImpacto({ ids: [] })}>
                  Deixar com a Zivo IA
                </button>
              </>
            ) : (
              <>
                <IconeIA />
                <b>A Zivo IA escolhe as cenas</b>
              </>
            )}
          </div>
          <div className="cnqtd" role="group" aria-label="Quantos momentos">
            <button type="button" aria-label="Um a menos" disabled={n <= 1} onClick={() => andar(-1)}>
              <Traco d="M6 12h12" />
            </button>
            <span>
              <b>{n}</b>
              <small>{impacto.n == null ? 'na medida' : 'no vídeo'}</small>
            </span>
            <button type="button" aria-label="Um a mais" disabled={n >= teto} onClick={() => andar(1)}>
              <Traco d="M12 6v12M6 12h12" />
            </button>
          </div>
          <Escolha
            rotulo="Com os outros motions"
            atual={so ? 'so' : 'junto'}
            escolher={(x) => definirImpacto({ so: x === 'so' })}
            opcoes={[
              { id: 'junto', n: 'Junto com os outros', dica: 'Eles entram além dos outros motions que a Zivo IA cria' },
              { id: 'so', n: 'Só os de impacto', dica: 'Só os momentos de impacto entram no vídeo' },
            ]}
          />
          <button
            type="button"
            className="vzgrad"
            onClick={() => {
              if (!on) ligar(true)
              fechar()
            }}
          >
            <Traco d={IC_CERTO} />
            <span>{on ? 'Pronto' : 'Usar no meu vídeo'}</span>
          </button>
        </footer>
      </div>
    </dialog>,
    document.body,
  )
}
