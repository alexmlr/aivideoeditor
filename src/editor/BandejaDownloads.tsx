// A bandeja de downloads, como a do navegador: um botão redondo no alto, com o anel do que está andando, e a lista do que já saiu. Um arquivo
// novo voa do lugar em que a pessoa clicou até ela; quando ele fica pronto, um aviso aparece no canto da tela (embaixo no Windows, no alto no
// Mac, onde cada sistema mostra os dele).
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { dispensarAviso, entregar, limparLista, mudarAviso, podeAvisar, sumiu, tipoDe, tirarDaLista, txtFalta, useDownloads, type Download } from './downloads'
import { exportando, useExporta } from './exportaEstado'
import { fmtPeso } from './formato'
import { Chave } from './PecasMeio'
import { semMovimento } from './preferencias'
import './bandeja.css'

const BAIXAR = 'M12 4.5v10.6M7.8 11.2l4.2 4.2 4.2-4.2M5.5 19.5h13'
const TOCAR = 'M8.5 5.8v12.4L18.5 12z'
const CERTO = 'M6 12.5l4 4 8-9'

/** O desenho de um arquivo, com o tipo dele escrito. */
export const IconeArquivo = ({ nome }: { nome: string }) => (
  <span className={'bjarq t-' + tipoDe(nome)} aria-hidden="true">
    <svg viewBox="0 0 32 40">
      <path d="M7 1h13l10 10v23a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V6a5 5 0 0 1 5-5z" />
      <path className="dobra" d="M20 1v6a4 4 0 0 0 4 4h6z" />
    </svg>
    <b>{nome.split('.').pop()!.slice(0, 4)}</b>
  </span>
)
const onde = ({ pasta }: Pick<Download, 'pasta'>) => (pasta ? 'em ' + pasta : 'nos Downloads')

// ---------- assistir a um vídeo que já saiu ----------
const useAssistir = create<{ nome: string; blob: Blob | null }>(() => ({ nome: '', blob: null }))
/** Abre o vídeo numa janela. false = o arquivo não está mais lá. */
export async function assistir({ nome, ler }: { nome: string; ler?: () => Promise<Blob | null> }): Promise<boolean> {
  const blob = await ler?.().catch(() => null)
  if (!blob) return false
  useAssistir.setState({ nome, blob })
  return true
}
const fecharVideo = () => useAssistir.setState({ blob: null })
function JanelaVideo() {
  const { nome, blob } = useAssistir()
  const ref = useRef<HTMLDialogElement>(null)
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!blob) return
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  useLayoutEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
  }, [blob])
  if (!blob) return null
  return createPortal(
    <dialog ref={ref} tabIndex={-1} className="trfoco rotfoco" aria-label={nome} onCancel={aoCancelar(fecharVideo)} onClick={(e) => e.target === e.currentTarget && fecharVideo()}>
      <div className="trjan rotjan bjver pr-local">
        <header className="trtopo">
          <IconeArquivo nome={nome} />
          <div>
            <b>{nome}</b>
            <span>{fmtPeso(blob.size)}</span>
          </div>
          <BotaoFechar aoClicar={fecharVideo} />
        </header>
        <video src={url || undefined} controls autoPlay playsInline />
      </div>
    </dialog>,
    document.body,
  )
}

/** O que dá para fazer com um arquivo pronto. */
function Acao({ d }: { d: Download }) {
  if (!d.ler) return null
  const video = d.tipo === 'video'
  const usar = async () => {
    if (video ? !(await assistir(d)) : !(await d.ler!().then((b) => b && (entregar(b, d.nome), true), () => false))) sumiu(d.id)
  }
  return (
    <button type="button" className="bjacao" onClick={() => void usar()}>
      <Traco d={video ? TOCAR : BAIXAR} />
      {video ? 'Assistir' : 'Baixar de novo'}
    </button>
  )
}

function Linha({ d }: { d: Download }) {
  const indo = d.estado === 'indo'
  return (
    <li className={d.estado}>
      <IconeArquivo nome={d.nome} />
      <div>
        <b title={d.nome}>{d.nome}</b>
        {indo && (
          <span className="bjbarra" aria-hidden="true">
            <i style={{ width: d.pct * 100 + '%' }} />
          </span>
        )}
        <small>
          {indo ? [Math.round(d.pct * 100) + '%', txtFalta(d.falta)].filter(Boolean).join(' · ') : d.estado === 'erro' ? d.erro : fmtPeso(d.bytes) + ' · ' + onde(d)}
          {!indo && d.estado === 'pronto' && <Acao d={d} />}
        </small>
      </div>
      {(!indo || d.parar) && <BotaoFechar aoClicar={() => (indo ? d.parar!() : tirarDaLista(d.id))} dica={indo ? 'Cancelar' : 'Tirar da lista (o arquivo continua no computador)'} />}
    </li>
  )
}

// ---------- o aviso no canto ----------
const noMac = () => /mac/i.test(navigator.platform)
const visivel = (avisa: () => void) => {
  document.addEventListener('visibilitychange', avisa)
  return () => document.removeEventListener('visibilitychange', avisa)
}
/** Os arquivos que acabaram de ficar prontos. Fica por uns segundos; com o mouse em cima, ou a página escondida, espera. */
export function AvisosDownload() {
  const { lista, avisos } = useDownloads()
  const olhando = useSyncExternalStore(visivel, () => !document.hidden)
  const quais = avisos.flatMap((id) => lista.find((d) => d.id === id) ?? [])
  if (!quais.length) return null
  return (
    <div className={'bjavisos pr-local' + (noMac() ? ' alto' : '') + (olhando ? '' : ' espera')} role="status">
      {quais.map((d) => (
        <article key={d.id}>
          <IconeArquivo nome={d.nome} />
          <div>
            <small>
              <Traco d={CERTO} />
              Download concluído
            </small>
            <b title={d.nome}>{d.nome}</b>
            <span>
              {fmtPeso(d.bytes)} · {onde(d)}
              {d.tipo === 'video' && <Acao d={d} />}
            </span>
          </div>
          <BotaoFechar aoClicar={() => dispensarAviso(d.id)} />
          <i aria-hidden="true" onAnimationEnd={() => dispensarAviso(d.id)} />
        </article>
      ))}
    </div>
  )
}

// ---------- o voo até a bandeja ----------
/** O último lugar em que a pessoa clicou. */
let clique: { x: number; y: number; em: number } | null = null
const anotar = (e: PointerEvent) => {
  clique = { x: e.clientX, y: e.clientY, em: performance.now() }
}
function voar(nome: string, alvo: DOMRect) {
  if (semMovimento() || document.hidden) return
  const c = clique && performance.now() - clique.em < 60000 ? clique : { x: innerWidth / 2, y: innerHeight * 0.7 }
  const [dx, dy] = [alvo.x + alvo.width / 2 - c.x, alvo.y + alvo.height / 2 - c.y]
  const fora = document.createElement('div')
  fora.className = 'bjvoo'
  fora.style.left = c.x + 'px'
  fora.style.top = c.y + 'px'
  const dentro = document.createElement('div')
  dentro.className = 'bjarq t-' + tipoDe(nome)
  dentro.innerHTML = '<svg viewBox="0 0 32 40"><path d="M7 1h13l10 10v23a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V6a5 5 0 0 1 5-5z"/><path class="dobra" d="M20 1v6a4 4 0 0 0 4 4h6z"/></svg>'
  fora.append(dentro)
  // (na camada de cima: passa também por cima de uma janela aberta)
  fora.popover = 'manual'
  document.body.append(fora)
  fora.showPopover()
  // de lado num ritmo e para cima em outro: o caminho faz uma curva
  const ms = Math.min(1050, 520 + Math.hypot(dx, dy) * 0.42)
  fora.animate([{ transform: 'none' }, { transform: `translateX(${dx}px)` }], { duration: ms, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' })
  dentro.animate(
    [
      { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
      { transform: 'translate(-50%,calc(-50% - 16px)) scale(1.5) rotate(-6deg)', opacity: 1, offset: 0.24 },
      { transform: `translate(-50%,calc(-50% + ${dy}px)) scale(.5) rotate(4deg)`, opacity: 1, offset: 0.94 },
      { transform: `translate(-50%,calc(-50% + ${dy}px)) scale(.3)`, opacity: 0 },
    ],
    { duration: ms, easing: 'cubic-bezier(.5,0,.75,.6)', fill: 'both' },
  ).onfinish = () => fora.remove()
}

/** Na aba do navegador, a porcentagem na frente do nome. */
function useTitulo(pct: number | null) {
  const txt = pct == null ? '' : Math.floor(pct * 100) + '% · '
  useEffect(() => {
    if (!txt) return
    const limpo = () => document.title.replace(/^\d+% · /, '')
    document.title = txt + limpo()
    return () => {
      document.title = limpo()
    }
  }, [txt])
}

export function BandejaDownloads() {
  const { lista, avisar } = useDownloads()
  const total = useExporta((s) => (exportando(s) ? s.prog!.pct : null))
  const bt = useRef<HTMLButtonElement>(null)
  const painel = useRef<HTMLDivElement>(null)
  const [aberta, setAberta] = useState(false)
  /** Até onde a pessoa já viu. */
  const [visto, setVisto] = useState(0)
  const indo = lista.filter((d) => d.estado === 'indo')
  const pct = indo.length ? (total ?? indo.reduce((a, d) => a + d.pct, 0) / indo.length) : null
  useTitulo(pct)

  useEffect(() => {
    addEventListener('pointerdown', anotar, true)
    return () => removeEventListener('pointerdown', anotar, true)
  }, [])
  const nova = lista.find((d) => !d.quieto)
  const ultima = useRef(nova?.id ?? 0)
  useEffect(() => {
    if (!nova || nova.id <= ultima.current) return
    ultima.current = nova.id
    if (bt.current) voar(nova.nome, bt.current.getBoundingClientRect())
  }, [nova])

  const lugar = () => {
    const [b, p] = [bt.current, painel.current]
    if (!b || !p) return
    const r = b.getBoundingClientRect()
    p.style.top = r.bottom + 10 + 'px'
    p.style.right = innerWidth - r.right - 4 + 'px'
  }
  const novos = lista.filter((d) => d.estado === 'pronto' && d.id > visto).length
  if (!lista.length) return <JanelaVideo />
  return (
    <>
      <button
        ref={bt}
        type="button"
        className={'bjbt pr-local' + (pct != null ? ' indo' : novos ? ' novo' : '')}
        popoverTarget="bandeja"
        aria-expanded={aberta}
        aria-label={'Downloads' + (pct != null ? ': ' + Math.round(pct * 100) + '%' : '')}
        title="Downloads"
        style={{ '--p': (pct ?? 1) * 100 } as CSSProperties}
      >
        <svg viewBox="0 0 36 36" aria-hidden="true">
          <circle cx="18" cy="18" r="16" />
          <circle className="anel" cx="18" cy="18" r="16" pathLength="100" />
        </svg>
        <Traco d={BAIXAR} />
      </button>
      {createPortal(
        <div
        ref={painel}
        id="bandeja"
        className="bjpainel pr-local"
        popover="auto"
        role="dialog"
        aria-label="Downloads"
        onBeforeToggle={lugar}
        onToggle={(e) => {
          setAberta(e.newState === 'open')
          setVisto(useDownloads.getState().lista[0]?.id ?? 0)
        }}
      >
        <header>
          <b>Downloads</b>
          {lista.some((d) => d.estado !== 'indo') && (
            <button type="button" className="vzlink" onClick={limparLista}>
              Limpar a lista
            </button>
          )}
        </header>
        <ul>
          {lista.map((d) => (
            <Linha key={d.id} d={d} />
          ))}
        </ul>
        {podeAvisar() && (
          <footer>
            <Chave on={avisar} mudar={(v) => void mudarAviso(v)} rotulo="Avisar no computador quando uma exportação terminar">
              Avisar quando terminar
            </Chave>
          </footer>
        )}
        </div>,
        document.body,
      )}
      {createPortal(<AvisosDownload />, document.body)}
      <JanelaVideo />
    </>
  )
}
