// Casca do editor: na lateral, a logo e as etapas; barra de progresso em segmentos e barra grande do processamento.
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { BarraViva } from './BarraViva'
import { VoltarConversa } from './ChatEdicao'
import { useEhAdmin } from './CustoEstimado'
import { formatarBRL } from './estimativaIA'
import { exportando, useExporta } from './exportaEstado'
import { useBarraIntro } from './iaIntro'
import { IconeIA } from './IconeIA'
import { useGeracaoIA } from './geracaoIA'
import { TXT_INS_IA, useInsIA } from './insercaoIA'
import { useMiniaturas } from './miniatura'
import { useMotion } from './motionEstado'
import { andamentoCopia, resumoProcesso } from './processar'
import { useAtalhosHistorico } from './historico'
import { useEditor } from './store'

// ícones de linha (24 × 24), no traço dos do Tratamento de áudio
const ICO = {
  check: <path d="M5.5 12.6l4.3 4.2L18.6 7.6" />,
  up: <path d="M12 15.5V4.4M7.7 8.6L12 4.3l4.3 4.3M4.5 14.6v3a2.4 2.4 0 0 0 2.4 2.4h10.2a2.4 2.4 0 0 0 2.4-2.4v-3" />,
  cut: <path d="M6.6 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM17.4 14.9a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4zM8.3 15.5L16.9 3.9M15.7 15.5L7.1 3.9" />,
  au: <path d="M4 10.2v3.6M8 6.8v10.4M12 3.8v16.4M16 7.8v8.4M20 10.2v3.6" />,
  // uma imagem com o brilho do motion
  ed: <path d="M13 5H6.4A2.4 2.4 0 0 0 4 7.4v9.2A2.4 2.4 0 0 0 6.4 19h10.2a2.4 2.4 0 0 0 2.4-2.4V12M4.4 16.6l4-3.9 5.2 6.2M12.4 15.6l2-1.9 4.4 4M18.3 3l1 2.7 2.7 1-2.7 1-1 2.7-1-2.7-2.7-1 2.7-1z" />,
  // o vídeo que sai pronto
  ex: <path d="M14 4.3h5.7V10M19.3 4.7l-7.6 7.6M17.6 13.6v3.6a2.4 2.4 0 0 1-2.4 2.4H6.9a2.4 2.4 0 0 1-2.4-2.4V8.9a2.4 2.4 0 0 1 2.4-2.4h3.6" />,
}

export type Etapa = 'up' | 'cut' | 'au' | 'ed' | 'mo' | 'ex'

export function EditorShell({ etapa, children, lateral }: { etapa: Etapa; children: ReactNode; lateral?: ReactNode }) {
  const pronto = useEditor((s) => s.pronto)
  const cortesOk = useEditor((s) => s.cortesOk)
  const audioOk = useEditor((s) => s.audioOk)
  const insertsOk = useEditor((s) => s.insertsOk)
  const proc = useEditor((s) => s.proc)
  const nFontes = useEditor((s) => s.fontes.length)
  const copiando = useEditor((s) => andamentoCopia(s.fontes))
  const custoIA = useEditor((s) => s.custoIA)
  const geBarra = useGeracaoIA((s) => s.barra)
  const planejando = useGeracaoIA((s) => s.planejando)
  const planPct = useGeracaoIA((s) => s.planPct)
  const insPct = useInsIA((s) => (s.enviando ? s.pct : null))
  const moBarra = useMotion((s) => s.barra)
  const introBarra = useBarraIntro()
  const expProg = useExporta((s) => (exportando(s) ? s.prog : null))
  const miniPct = useMiniaturas((s) => (s.indo?.como === 'ia' ? s.indo.pct : null))
  const admin = useEhAdmin()
  const nav = useNavigate()
  // Ctrl+Z e Ctrl+Shift+Z: da Decupagem em diante (os botões ficam no título de cada etapa)
  useAtalhosHistorico(etapa !== 'up' && pronto)

  const passos: { id: Etapa; nome: string; ico: ReactNode; liberado: boolean; feito: boolean; rota: string }[] = [
    { id: 'up', nome: 'Upload do vídeo', ico: ICO.up, liberado: true, feito: pronto, rota: '/editor' },
    { id: 'cut', nome: 'Decupagem', ico: ICO.cut, liberado: pronto, feito: pronto && cortesOk, rota: '/cortes' },
    // (opcional: a Inserção de Mídias não espera por ela)
    { id: 'au', nome: 'Tratamento de Áudio', ico: ICO.au, liberado: pronto && cortesOk, feito: pronto && cortesOk && audioOk, rota: '/audio' },
    // (o Motion entrou nesta etapa)
    { id: 'ed', nome: 'Mídias e Motion Graphics', ico: ICO.ed, liberado: pronto && cortesOk, feito: pronto && cortesOk && insertsOk, rota: '/inserts' },
    { id: 'ex', nome: 'Finalização', ico: ICO.ex, liberado: pronto && cortesOk && insertsOk, feito: false, rota: '/exportacao' },
  ]
  const concluidas = passos.filter((p) => p.feito).length
  const N = passos.length
  const r = resumoProcesso(proc, nFontes, copiando)
  // lendo, decupando ou copiando a prévia, em qualquer etapa (e se parar com erro)
  const mostraBarra = proc ? proc.estados.includes('run') || proc.estados.includes('err') || copiando !== false : etapa === 'up' && nFontes > 0
  // a IA trabalhando na etapa aberta (planejando, gerando ou inserindo mídias, criando motions ou a abertura; na Finalização, criando
  // a miniatura): a barra de cima anda junto, em roxo. A exportação é no computador: em azul, e em qualquer etapa
  const iaBarra =
    etapa === 'ed'
      ? (geBarra ??
        (planejando ? { txt: 'A IA está lendo as falas e planejando as mídias…', pct: planPct } : insPct != null ? { txt: TXT_INS_IA, pct: insPct } : (moBarra ?? introBarra)))
      : etapa === 'ex' && miniPct != null
        ? { txt: 'A IA está criando a miniatura…', pct: miniPct }
        : null
  const outra = expProg ? { ...expProg, txt: 'Exportando · ' + expProg.txt } : iaBarra
  const andando = mostraBarra
    ? r
    : outra && ({ txt: outra.txt, pct: Math.min(100, outra.pct * 100), cls: '', fazendo: outra.txt, fase: expProg ? 'exportar' : 'ia', tipo: expProg ? 'local' : 'api' } as const)

  return (
    <div className="wrap">
      <div className="shell">
        <aside className="side" aria-label="Etapas">
          <div className="sidelogo">
            <Logo />
          </div>
          <div className={'okline' + (pronto ? '' : ' wait')}>
            {pronto ? <svg viewBox="0 0 24 24" aria-hidden="true">{ICO.check}</svg> : <i aria-hidden="true" />}
            {pronto ? 'Transcrição pronta' : 'Aguardando o vídeo'}
          </div>
          <h2>Etapas</h2>
          <ol className="stepper">
            {passos.map((p) => {
              const on = p.id === etapa
              const cls = (on ? 'on' : p.feito ? 'done' : p.liberado ? '' : 'lock') + (p.feito ? ' feita' : '')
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
                    <svg viewBox="0 0 24 24" aria-hidden="true">{p.feito && !on ? ICO.check : p.ico}</svg>
                  </span>
                  <span className="stnome">{p.nome}</span>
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
              <IconeIA />
              <span>IA neste vídeo</span>
              <b>{formatarBRL(custoIA)}</b>
            </div>
          )}
          <VoltarConversa />
          {lateral}
        </aside>
        <section className="mainc">
          {/* o andamento toma o lugar dos segmentos: a etapa não sai do lugar */}
          <div className={'prog' + (andando ? ' indo' : '')} aria-label="Progresso">
            {Array.from({ length: N }, (_, i) => (
              <i key={i} className={passos[i].feito ? 'f' : passos[i].id === etapa ? 'agora' : ''} />
            ))}
            <span>
              <b>{Math.round((concluidas / N) * 100)}%</b> · {concluidas} de {N} concluídas
            </span>
            {andando && <BarraProcesso {...andando} />}
          </div>
          {children}
        </section>
      </div>
    </div>
  )
}

export function BarraProcesso({ txt, pct, cls, fazendo, fase, tipo, mini }: ReturnType<typeof resumoProcesso> & { mini?: boolean }) {
  return (
    <div className={'procbar ' + tipo + ' ' + cls + (mini ? ' mini' : '')} role="status">
      <div className="pbtxt">
        <span>
          {cls === 'ok' && <svg viewBox="0 0 24 24" aria-hidden="true">{ICO.check}</svg>}
          {txt}
        </span>
        <b>{Math.round(pct)}%</b>
      </div>
      <BarraViva pct={pct} tipo={tipo} estado={fazendo ? 'viva' : cls === 'ok' || cls === 'erro' ? cls : ''} fase={fase} />
    </div>
  )
}
