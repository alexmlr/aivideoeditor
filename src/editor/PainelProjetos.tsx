// O meio do Upload enquanto não há vídeo: os projetos salvos neste navegador. O último em destaque, para continuar com um clique de onde
// a pessoa parou, e os outros embaixo, quantos couberem (os demais em "Ver todos").
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { fmtT } from './enquadramento'
import { CHECK, ETAPAS } from './etapas'
import { CapaProjeto, CartaoSalvo, ErroProjeto, etapaDe, IC_PROJETOS, IC_TOCAR, SemProjetos, useAbrirProjeto, useMexerProjeto, verProjetos } from './MeusProjetos'
import { useProjetos } from './projetos'
import { haQuanto, projetoDoVideo, type ResumoProjeto } from './projetosDados'
import { useEditor } from './store'

export function PainelProjetos() {
  const { carregado, lista } = useProjetos()
  const [primeiro, ...outros] = lista
  const { ref, cols, cabem } = useQuantos(outros.length)
  return (
    <section className="bloco pjpainel pr-local" aria-label="Meus projetos">
      <header className="blcab">
        <span className="blic" aria-hidden="true">
          <Traco d={IC_PROJETOS} />
        </span>
        <div>
          <b>Meus projetos</b>
          <small>Salvos sozinhos neste computador</small>
        </div>
        {outros.length > cabem && (
          <button type="button" className="mebt" onClick={() => verProjetos()}>
            Ver todos ({lista.length})
          </button>
        )}
      </header>
      <ErroProjeto />
      {primeiro ? <Destaque key={primeiro.id} r={primeiro} /> : carregado && <SemProjetos />}
      {outros.length > 0 && (
        <div className="pjoutros" ref={ref} style={{ '--cols': cols } as CSSProperties}>
          {outros.slice(0, cabem).map((r) => (
            <CartaoSalvo key={r.id} r={r} />
          ))}
        </div>
      )}
    </section>
  )
}

/** O vídeo que a pessoa acabou de escolher já tem um projeto salvo: dá para continuar dele em vez de começar (e pagar) de novo. */
export function AvisoProjeto() {
  const fontes = useEditor((s) => s.fontes)
  const este = useEditor((s) => s.projeto)
  const lista = useProjetos((s) => s.lista)
  const abrindo = useProjetos((s) => s.abrindo)
  const [fora, setFora] = useState('')
  const abrir = useAbrirProjeto()
  // (o que está aberto, salvo antes de a decupagem terminar, é este mesmo)
  const r = projetoDoVideo(fontes, lista.filter((x) => x.id !== este))
  if (!r || abrindo || fora === r.id) return null
  return (
    <div className="pjtem pr-local" role="status">
      <span title={r.nome}>
        Este vídeo já tem um projeto salvo <b>{haQuanto(r.mudou)}</b>
      </span>
      <button type="button" className="mebt cheio" onClick={() => void abrir(r.id, fontes.map((f) => f.file))}>
        <Traco d={IC_TOCAR} />
        Continuar de onde parei
      </button>
      <BotaoFechar aoClicar={() => setFora(r.id)} dica="Começar de novo com este vídeo" />
    </div>
  )
}

/** Quantos cartões entram numa fileira (e em duas, se há altura). Num lugar pequeno, o destaque fica com tudo: os outros, em "Ver todos". */
const LARG = 172
const VAO = 14
function useQuantos(n: number) {
  const ref = useRef<HTMLDivElement>(null)
  const [m, setM] = useState({ cols: 3, linhas: 1 })
  useLayoutEffect(() => {
    const el = ref.current
    const pai = el?.parentElement
    if (!el || !pai) return
    const medir = () => {
      const cols = Math.max(2, Math.floor((el.clientWidth + VAO) / (LARG + VAO)))
      const cartao = ((el.clientWidth - VAO * (cols - 1)) / cols) * (9 / 16) + 46
      // o destaque não fica menor que isto para dar lugar à segunda fileira
      const sobra = pai.clientHeight - 60
      const linhas = pai.clientWidth < 500 && sobra < 410 ? 0 : sobra - 330 > cartao * 2 + VAO ? 2 : 1
      setM((a) => (a.cols === cols && a.linhas === linhas ? a : { cols, linhas }))
    }
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(pai)
    return () => ro.disconnect()
  }, [n > 0])
  return { ref, cols: m.cols, cabem: m.cols * m.linhas }
}

/** O último projeto: o quadro do vídeo, até onde ele foi e o botão de continuar. */
function Destaque({ r }: { r: ResumoProjeto }) {
  const abrindo = useProjetos((s) => s.abrindo)
  const abrir = useAbrirProjeto()
  const mexer = useMexerProjeto(r)
  const indo = abrindo === r.id
  const etapa = etapaDe(r)
  const editado = r.final && Math.round(r.final) < Math.round(r.dur)
  return (
    <article className={'pjhero' + (r.vertical ? ' pe' : '') + (indo ? ' anelvivo' : '')}>
      {r.capa && <img className="pjfundo" src={r.capa.img} alt="" />}
      <div className="pjdentro">
        <button type="button" className="pjabre" disabled={!!abrindo} tabIndex={-1} aria-hidden="true" onClick={() => void abrir(r.id)}>
          <CapaProjeto r={r}>
            <i className="pjtoca">
              <Traco d={IC_TOCAR} />
            </i>
          </CapaProjeto>
        </button>
        <div className="pjinfo">
          <small className="pjquando">{haQuanto(r.mudou)}</small>
          {mexer.nome ?? <h3 title={r.nome}>{r.nome}</h3>}
          <p className="pjfatos">
            <span>{fmtT(r.dur)} gravados</span>
            {!!editado && (
              <>
                <Traco d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5" />
                <b>{fmtT(r.final!)} editados</b>
              </>
            )}
            {r.partes.length > 1 && <span>· {r.partes.length} partes</span>}
          </p>
          <div className="pjcaminho">
            <ol aria-label="Até onde este projeto foi">
              {ETAPAS.map((e) => {
                const feita = r.feitas.includes(e.id)
                const aqui = e.id === etapa.id
                return (
                  <li key={e.id} className={(feita ? 'feita' : '') + (aqui ? ' aqui' : '')} title={e.nome + (feita ? ' · pronta' : '') + (aqui ? ' · você parou aqui' : '')}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">{feita && !aqui ? <path d={CHECK} /> : e.ico}</svg>
                  </li>
                )
              })}
            </ol>
            <span>
              Parou em <b>{etapa.nome}</b>
            </span>
          </div>
          <button type="button" className="vzgrad local" disabled={!!abrindo} onClick={() => void abrir(r.id)}>
            <Traco d={IC_TOCAR} />
            <span>{indo ? 'Abrindo o projeto…' : 'Continuar de onde parei'}</span>
          </button>
        </div>
      </div>
      {mexer.botoes}
      {mexer.pergunta}
    </article>
  )
}
