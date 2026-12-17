// Casca do editor: menu lateral das etapas, barra de progresso em segmentos e barra grande do processamento.
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useEhAdmin } from './CustoEstimado'
import { formatarBRL } from './estimativaIA'
import { resumoProcesso } from './processar'
import { useAtalhosHistorico } from './historico'
import { useEditor } from './store'

const ICO = {
  check: <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />,
  up: <path d="M8 11V2.8M4.8 6L8 2.8 11.2 6M2.5 13.5h11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />,
  cut: (
    <>
      <circle cx="4.5" cy="11.5" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="11.5" cy="11.5" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.8 10L12 2.5M10.2 10L4 2.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </>
  ),
  val: (
    <>
      <path d="M3 4.5h6M3 8h6M3 11.5h4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M10 10.5l1.6 1.6 3-3.4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  doc: <path d="M4 2.5h5.5L12.5 5.5V13.5H4z M6 8h4.5M6 10.5h4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />,
  ex: <path d="M8 2.5v7.5M4.8 7L8 10.2 11.2 7M2.5 13.5h11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />,
  mo: <path d="M8 1.8l1.6 4.1 4.2.3-3.2 2.7 1 4.2L8 10.9l-3.6 2.2 1-4.2-3.2-2.7 4.2-.3z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />,
}

export type Etapa = 'up' | 'cut' | 'val' | 'ed' | 'mo' | 'ex'

export function EditorShell({ etapa, children, lateral }: { etapa: Etapa; children: ReactNode; lateral?: ReactNode }) {
  const pronto = useEditor((s) => s.pronto)
  const cortesOk = useEditor((s) => s.cortesOk)
  const validacaoOk = useEditor((s) => s.validacaoOk)
  const insertsOk = useEditor((s) => s.insertsOk)
  const motionOk = useEditor((s) => s.motionOk)
  const proc = useEditor((s) => s.proc)
  const nFontes = useEditor((s) => s.fontes.length)
  const copiando = useEditor((s) => s.fontes.some((f) => f.proxying))
  const custoIA = useEditor((s) => s.custoIA)
  const admin = useEhAdmin()
  const nav = useNavigate()
  // Ctrl+Z e Ctrl+Shift+Z: da Decupagem em diante (os botões ficam no título de cada etapa)
  useAtalhosHistorico(etapa !== 'up' && pronto)

  const passos: { id: Etapa; nome: string; ico: ReactNode; liberado: boolean; feito: boolean; rota: string }[] = [
    { id: 'up', nome: 'Upload do vídeo', ico: ICO.up, liberado: true, feito: pronto, rota: '/editor' },
    { id: 'cut', nome: 'Decupagem', ico: ICO.cut, liberado: pronto, feito: pronto && cortesOk, rota: '/cortes' },
    { id: 'val', nome: 'Refinamento', ico: ICO.val, liberado: pronto && cortesOk, feito: pronto && cortesOk && validacaoOk, rota: '/validacao' },
    { id: 'ed', nome: 'Inserção de Mídias', ico: ICO.doc, liberado: pronto && cortesOk && validacaoOk, feito: pronto && cortesOk && validacaoOk && insertsOk, rota: '/inserts' },
    { id: 'mo', nome: 'Motion', ico: ICO.mo, liberado: pronto && cortesOk && validacaoOk && insertsOk, feito: pronto && cortesOk && validacaoOk && insertsOk && motionOk, rota: '/motion' },
    { id: 'ex', nome: 'Exportação', ico: ICO.ex, liberado: pronto && cortesOk && validacaoOk && insertsOk && motionOk, feito: false, rota: '/exportacao' },
  ]
  const concluidas = pronto ? (cortesOk ? (validacaoOk ? (insertsOk ? (motionOk ? 5 : 4) : 3) : 2) : 1) : 0
  const N = 6
  const r = resumoProcesso(proc, nFontes, copiando)
  const mostraBarra = etapa === 'up' ? nFontes > 0 : !!proc && (proc.estados.includes('run') || proc.estados.includes('err') || copiando)

  return (
    <div className="wrap">
      <div className="shell">
        <aside className="side" aria-label="Etapas">
          <h2>Editor</h2>
          <div className={'okline' + (pronto ? '' : ' wait')}>{pronto ? '✓ transcrição pronta' : 'aguardando o vídeo'}</div>
          <hr />
          <ol className="stepper">
            {passos.map((p) => {
              const on = p.id === etapa
              const cls = on ? 'on' : p.feito ? 'done' : p.liberado ? '' : 'lock'
              return (
                <li
                  key={p.id}
                  className={cls}
                  role="button"
                  tabIndex={0}
                  aria-current={on ? 'step' : undefined}
                  aria-disabled={!p.liberado}
                  onClick={() => p.liberado && nav(p.rota)}
                  onKeyDown={(ev) => {
                    if ((ev.key === 'Enter' || ev.key === ' ') && p.liberado) {
                      ev.preventDefault()
                      nav(p.rota)
                    }
                  }}
                >
                  <span className="dot">
                    <svg viewBox="0 0 16 16" aria-hidden="true">{p.feito && !on ? ICO.check : p.ico}</svg>
                  </span>
                  {p.nome}
                </li>
              )
            })}
          </ol>
          {admin && custoIA > 0 && (
            <div
              className="custoia"
              title={
                'Custo real das chamadas de IA deste vídeo: Claude pelos tokens que cada resposta informa e transcrição pela duração do áudio.\n' +
                'US$ ' + custoIA.toLocaleString('pt-BR', { maximumFractionDigits: 4 }) + ' · câmbio US$ 1 = ' + formatarBRL(1) + '\n' +
                'Visível só para administradores.'
              }
            >
              IA neste vídeo: <b>{formatarBRL(custoIA)}</b>
            </div>
          )}
          {lateral}
        </aside>
        <section className="mainc">
          <div className="prog" aria-label="Progresso">
            {Array.from({ length: N }, (_, i) => (
              <i key={i} className={i < concluidas ? 'f' : ''} />
            ))}
            <span>
              {Math.round((concluidas / N) * 100)}% · {concluidas} de {N} concluídas
            </span>
          </div>
          {mostraBarra && <BarraProcesso {...r} />}
          {children}
        </section>
      </div>
    </div>
  )
}

export function BarraProcesso({ txt, pct, cls, mini }: { txt: string; pct: number; cls: string; mini?: boolean }) {
  return (
    <div className={'procbar ' + cls + (mini ? ' mini' : '')} role="status">
      <div className="pbtxt">
        <span>{txt}</span>
        <b>{Math.round(pct)}%</b>
      </div>
      <div className="pbbar">
        <i style={{ width: pct + '%' }} />
      </div>
    </div>
  )
}
