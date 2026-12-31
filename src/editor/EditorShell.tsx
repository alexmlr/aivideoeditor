// Casca do editor: na lateral, a logo e as etapas; barra de progresso em segmentos e barra grande do processamento.
import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BandejaDownloads } from './BandejaDownloads'
import { BarraViva } from './BarraViva'
import { VoltarConversa } from './ChatEdicao'
import { BotaoLateral, DicaLateral, LogoLateral } from './ColunaEtapas'
import { useEhAdmin } from './CustoEstimado'
import { formatarBRL } from './estimativaIA'
import { emAndamento } from './emAndamento'
import { exportando, useExporta } from './exportaEstado'
import { useBarraFinal } from './barraFinal'
import { useBarraIntro } from './iaIntro'
import { useBarraLeg } from './legendasIA'
import { useBarraSons } from './iaNoSom'
import { IconeIA } from './IconeIA'
import { coresVidro, IconeVidro } from './IconesVidro'
import { DicaZivo } from './DicaZivo'
import { useGeracaoIA } from './geracaoIA'
import { TXT_INS_IA, useInsIA } from './insercaoIA'
import { useLateral } from './lateral'
import { useMotion } from './motionEstado'
import { marcarAdmin } from './quemVe'
import { andamentoCopia, resumoProcesso } from './processar'
import { useAtalhosHistorico } from './historico'
import { useAvisoFim } from './avisoFim'
import { useProjetos, useVoltando } from './projetos'
import { CartaoProjeto } from './MeusProjetos'
import { PeLateral } from './PeLateral'
import { useEditor } from './store'
import { CHECK, ETAPAS, type Etapa } from './etapas'
import './tons.css'

export type { Etapa }
const Check = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={CHECK} />
  </svg>
)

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
  const legBarra = useBarraLeg()
  const somBarra = useBarraSons()
  const expProg = useExporta((s) => (exportando(s) ? s.prog : null))
  const saiu = useExporta((s) => s.saiu)
  const token = useEditor((s) => s.token)
  const finalBarra = useBarraFinal()
  const abrindo = useProjetos((s) => !!(s.abrindo || s.voltando))
  // a página foi atualizada, e o projeto está voltando: a lateral já mostra até onde ele foi
  const voltando = useVoltando()
  const admin = useEhAdmin()
  const mini = useLateral((s) => s.recolhida)
  // (as mensagens dos serviços de IA também mudam conforme quem lê)
  marcarAdmin(admin)
  // fechar ou atualizar a página com a IA trabalhando: o navegador pergunta antes
  useEffect(() => {
    const segura = (e: BeforeUnloadEvent) => void (emAndamento() && e.preventDefault())
    addEventListener('beforeunload', segura)
    return () => removeEventListener('beforeunload', segura)
  }, [])
  const nav = useNavigate()
  // Ctrl+Z e Ctrl+Shift+Z: da Decupagem em diante (os botões ficam no título de cada etapa)
  useAtalhosHistorico(etapa !== 'up' && pronto)
  useAvisoFim()

  const como: Partial<Record<Etapa, { liberado: boolean; feito: boolean }>> = {
    up: { liberado: true, feito: pronto },
    cut: { liberado: pronto, feito: pronto && cortesOk },
    // (opcional: a Inserção de Mídias não espera por ela)
    au: { liberado: pronto && cortesOk, feito: pronto && cortesOk && audioOk },
    // (o Motion entrou nesta etapa)
    ed: { liberado: pronto && cortesOk, feito: pronto && cortesOk && insertsOk },
    ex: { liberado: pronto && cortesOk && insertsOk, feito: pronto && saiu === token },
  }
  const passos = ETAPAS.map((e) => ({ ...e, ...(voltando ? { liberado: false, feito: voltando.feitas.includes(e.id) } : como[e.id]!) }))
  const transcrito = voltando ? voltando.feitas.includes('up') : pronto
  const situacao = transcrito ? 'Transcrição pronta' : abrindo ? 'Abrindo o projeto' : 'Aguardando o vídeo'
  const concluidas = passos.filter((p) => p.feito).length
  const N = passos.length
  const r = resumoProcesso(proc, nFontes, copiando)
  // lendo, decupando ou copiando a prévia, em qualquer etapa (e se parar com erro)
  const mostraBarra = proc ? proc.estados.includes('run') || proc.estados.includes('err') || copiando !== false : etapa === 'up' && nFontes > 0
  // a IA trabalhando na etapa aberta (planejando, gerando ou inserindo mídias, criando motions, a abertura ou a trilha, mexendo nas legendas; na
  // Finalização, preparando a publicação): a barra de cima anda junto, em roxo. A exportação é no computador: em azul, e em qualquer etapa
  const iaBarra =
    etapa === 'ed'
      ? (geBarra ??
        (planejando ? { txt: 'A Zivo IA está lendo as falas e planejando as mídias…', pct: planPct } : insPct != null ? { txt: TXT_INS_IA, pct: insPct } : (moBarra ?? introBarra ?? legBarra ?? somBarra)))
      : etapa === 'ex'
        ? finalBarra
        : null
  const outra = expProg ? { ...expProg, txt: 'Exportando · ' + expProg.txt } : iaBarra
  // reabrindo um projeto salvo: um trabalho só, do clique até o vídeo aparecer
  const volta = abrindo && ({ txt: 'Abrindo o projeto…', pct: proc ? 20 + r.pct * 0.8 : 6, cls: '', fazendo: 'abrir', fase: 'abrir', tipo: 'local' } as const)
  const andando = volta
    ? volta
    : mostraBarra
      ? r
      : outra && ({ txt: outra.txt, pct: Math.min(100, outra.pct * 100), cls: '', fazendo: outra.txt, fase: expProg ? 'exportar' : 'ia', tipo: expProg ? 'local' : 'api' } as const)

  return (
    <div className="wrap">
      <div className={'shell' + (mini ? ' mini' : '')}>
        <aside id="etapas" className="side" aria-label="Etapas">
          <div className="sidelogo">
            <LogoLateral />
          </div>
          <div className={'okline' + (transcrito ? '' : ' wait')} data-dica={situacao}>
            {transcrito ? <Check /> : <i aria-hidden="true" />}
            <span>{situacao}</span>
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
                  data-dica={p.nome}
                  data-zivo={p.id}
                  data-sub={on ? 'Você está aqui' : p.feito ? 'Concluída' : p.liberado ? '' : 'Abre quando as anteriores estiverem prontas'}
                  onClick={() => p.liberado && nav(p.rota)}
                  onKeyDown={(ev) => {
                    if ((ev.key === 'Enter' || ev.key === ' ') && p.liberado) {
                      ev.preventDefault()
                      nav(p.rota)
                    }
                  }}
                >
                  <span className="dot" style={{ '--c1': coresVidro(p.k)[0], '--c2': coresVidro(p.k)[1] } as CSSProperties}>
                    <IconeVidro k={p.k} />
                    {p.feito && (
                      <i className="stok">
                        <Check />
                      </i>
                    )}
                  </span>
                  <span className="stnome">{p.nome}</span>
                </li>
              )
            })}
          </ol>
          {admin && custoIA > 0 && (
            <div
              className="custoia"
              data-dica="IA neste vídeo"
              data-sub={formatarBRL(custoIA)}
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
          <CartaoProjeto />
          <PeLateral />
          <DicaLateral />
        </aside>
        <BotaoLateral />
        <DicaZivo />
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
            <BandejaDownloads />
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
          {cls === 'ok' && <Check />}
          {txt}
        </span>
        <b>{Math.round(pct)}%</b>
      </div>
      <BarraViva pct={pct} tipo={tipo} estado={fazendo ? 'viva' : cls === 'ok' || cls === 'erro' ? cls : ''} fase={fase} />
    </div>
  )
}
