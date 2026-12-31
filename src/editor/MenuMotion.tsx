// Menu do motion (botão direito ou ⋯ na caixa da coluna do roteiro e no bloco da faixa): editar, ver, duplicar,
// encaixar no começo da fala, mover 0,5 s, efeito sonoro, voltar o texto ao padrão e apagar.
// No trecho marcado (que ainda não virou motion): escolher o template e o tipo, ver, criar agora e desmarcar.
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import { MO_TPL, moTplAuto, moPedInfo } from '../core/motion'
import type { Fala } from '../core/tipos'
import { trechosAgora } from './agora'
import { Traco } from './ControleVoz'
import { abrirEstudio } from './estudioEstado'
import { IC } from './EstudioPecas'
import {
  abrirPedido, acharMotion, criarDoRascunho, desmarcar, deslocarMotion, duplicarMotion, encaixarNaFala, inicioDaFalaDoMotion, mudarMotion, pedDe,
  ehPadrao, removerMotion, restaurarVisual, salvarComoPadrao, selecionarMotion, temAjustes, useMotion, verEntrada,
} from './motionEstado'
import { IconeLixeira } from './IconeLixeira'
import { IC_ESTRELA } from './iconesEdicao'
import { IC_DESFAZ } from './OutrosTextos'
import { useEditor } from './store'
import { topoAcima } from './Transicoes'

// id = motion; ped = uid da fala do trecho marcado
const useMenuMotion = create<{ id: string; ped?: undefined; x: number; y: number } | { id?: undefined; ped: number; x: number; y: number } | null>(() => null)

type Clique = Pick<MouseEvent, 'preventDefault' | 'stopPropagation' | 'clientX' | 'clientY'>
/** Abre o menu do motion no ponto do clique direito. */
export function abrirMenuMotion(e: Clique, id: string) {
  e.preventDefault()
  e.stopPropagation()
  useMenuMotion.setState({ id, x: e.clientX, y: e.clientY }, true)
}
/** Abre o menu do trecho marcado no ponto do clique direito. */
export function abrirMenuPedido(e: Clique, ped: number) {
  e.preventDefault()
  e.stopPropagation()
  useMenuMotion.setState({ ped, x: e.clientX, y: e.clientY }, true)
}
/** O motion com o menu aberto (fica marcado na coluna e na faixa). */
export const useMotionDoMenu = () => useMenuMotion((s) => s?.id ?? null)
/** A fala do trecho marcado com o menu aberto. */
export const usePedidoDoMenu = () => useMenuMotion((s) => s?.ped ?? null)

/** Botão ⋯ da caixa do motion ou do trecho marcado: abre o menu embaixo dele; clicar de novo fecha. */
export function BotaoMaisMotion({ id, ped }: { id?: string; ped?: number }) {
  const aberto = useMenuMotion((s) => !!s && (id != null ? s.id === id : s.ped === ped))
  const rot = id != null ? 'Opções do motion' : 'Opções do trecho marcado'
  return (
    <button
      type="button"
      className={'mmmais momais' + (aberto ? ' on' : '')}
      aria-label={rot}
      aria-haspopup="menu"
      aria-expanded={aberto}
      title={rot}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        if (aberto) return fechar()
        const r = e.currentTarget.getBoundingClientRect()
        useMenuMotion.setState(id != null ? { id, x: r.left, y: r.bottom + 4 } : { ped: ped!, x: r.left, y: r.bottom + 4 }, true)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="6" cy="12" r="1.9" fill="currentColor" />
        <circle cx="12" cy="12" r="1.9" fill="currentColor" />
        <circle cx="18" cy="12" r="1.9" fill="currentColor" />
      </svg>
    </button>
  )
}

const fechar = () => useMenuMotion.setState(null, true)

const Ic = ({ d, cheio }: { d: string; cheio?: boolean }) => (
  <span className="mmic">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} fill={cheio ? 'currentColor' : 'none'} stroke={cheio ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
)

export function MenuMotion() {
  const menu = useMenuMotion()
  // re-renderiza quando o motion muda (som, texto, começo)
  const m = useEditor((s) => (menu?.id != null ? s.motions.find((x) => x.id === menu.id) : undefined))
  const ped = useEditor((s) => (menu?.ped != null ? s.moPeds.find((p) => p.uid === menu.ped) : undefined))
  const fala = useEditor((s) => (ped ? (s.items.find((x) => x.uid === ped.uid) as Fala | undefined) : undefined))
  useEffect(() => {
    if (!menu) return
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest('.mmenu, .momais')) fechar()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    // (só a rolagem dela: ao escolher um item, as listas e o roteiro também andam sozinhos)
    const rola = (e: WheelEvent) => !(e.target as HTMLElement).closest('.mmenu') && fechar()
    addEventListener('pointerdown', fora, true)
    addEventListener('keydown', esc)
    addEventListener('wheel', rola, true)
    addEventListener('resize', fechar)
    return () => {
      removeEventListener('pointerdown', fora, true)
      removeEventListener('keydown', esc)
      removeEventListener('wheel', rola, true)
      removeEventListener('resize', fechar)
    }
  }, [menu])
  // abre acima do ponteiro; só desce se não couber em cima
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !menu) return
    el.style.top = topoAcima(menu.y, el.offsetHeight) + 'px'
  })
  const W = 252
  const x = menu ? Math.min(menu.x, innerWidth - W - 8) : 0
  if (menu && ped && fala) return createPortal(<MenuPedido uid={ped.uid} fala={fala} tpl={ped.tpl} x={x} y={menu.y} W={W} refEl={ref} />, document.body)
  if (!menu || !m) return null
  const id = m.id
  const faz = (f: () => void) => () => {
    fechar()
    f()
  }
  const som = m.som !== false
  const temFala = inicioDaFalaDoMotion(m) != null
  return createPortal(
    <div ref={ref} className="mmenu mmmo" role="menu" style={{ left: x, top: menu.y, width: W }} onContextMenu={(e) => e.preventDefault()}>
      <div className="mmmotit">
        <b>{MO_TPL[m.tpl].n}</b>
        <small>{m.dur.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} s</small>
      </div>
      <button
        type="button"
        role="menuitem"
        onClick={faz(() => selecionarMotion(id))}
      >
        <Ic d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
        Editar motion
      </button>
      {m.tpl === 'lv' && (
        <button type="button" role="menuitem" title="Os textos, as formas, as imagens, as cores e o movimento de cada parte" onClick={faz(() => void abrirEstudio({ k: 'motion', id }))}>
          <Ic d={IC.estudio} />
          Editar no estúdio
        </button>
      )}
      <button
        type="button"
        role="menuitem"
        onClick={faz(() => {
          useMotion.setState({ prevTpl: null })
          verEntrada(m.srcT)
        })}
      >
        <Ic d="M8 5.5v13l10.5-6.5z" cheio />
        Ver no preview
      </button>
      <button type="button" role="menuitem" onClick={faz(() => duplicarMotion(id))}>
        <span className="mmic">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="8" y="8" width="12" height="12" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            <path d="M16 5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </span>
        Duplicar
      </button>
      <div className="mmsep" />
      <button
        type="button"
        role="menuitem"
        disabled={!temFala}
        title={temFala ? 'O motion passa a começar junto com a fala' : 'O motion já começa junto com a fala'}
        onClick={faz(() => encaixarNaFala(id))}
      >
        <Ic d="M5 4v16M9 12h11M9 12l4-4M9 12l4 4" />
        Começar no início da fala
      </button>
      <div className="mmduo" role="group" aria-label="Mover o motion">
        <button type="button" role="menuitem" title="O motion começa 0,5 s antes" onClick={() => deslocarMotion(id, -0.5)}>
          <Traco d="M14 7l-5 5 5 5" />
          0,5 s antes
        </button>
        <button type="button" role="menuitem" title="O motion começa 0,5 s depois" onClick={() => deslocarMotion(id, 0.5)}>
          0,5 s depois
          <Traco d="M10 7l5 5-5 5" />
        </button>
      </div>
      <button type="button" role="menuitemcheckbox" aria-checked={som} onClick={() => mudarMotion(id, { som: som ? false : undefined })}>
        <span className="mmic">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
            {som ? (
              <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            ) : (
              <path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            )}
          </svg>
        </span>
        {som ? 'Desligar efeito sonoro' : 'Ligar efeito sonoro'}
      </button>
      <button
        type="button"
        role="menuitem"
        disabled={!temAjustes(m)}
        title={temAjustes(m) ? 'Volta à letra, às cores, ao lugar e às palavras do template. O que você escreveu fica.' : 'Este motion já está como no template'}
        onClick={faz(() => restaurarVisual(id))}
      >
        <Ic d={IC_DESFAZ} />
        Resetar alterações
      </button>
      <button type="button" role="menuitem" disabled={ehPadrao(m)} title={ehPadrao(m) ? 'Os próximos já saem com a cara dele' : 'Os próximos motions já saem com esta letra, estas cores e este lugar'} onClick={faz(() => salvarComoPadrao(id))}>
        <Ic d={IC_ESTRELA} />
        Salvar como padrão
      </button>
      <div className="mmsep" />
      <button type="button" role="menuitem" className="mmdel" onClick={faz(() => acharMotion(id) && removerMotion(id))}>
        <span className="mmic">
          <IconeLixeira />
        </span>
        Apagar motion
        <kbd className="mmkbd">Delete</kbd>
      </button>
    </div>,
    document.body,
  )
}

/** Menu do trecho marcado (ainda não é motion). */
function MenuPedido({ uid, fala, tpl, x, y, W, refEl }: { uid: number; fala: Fala; tpl?: string; x: number; y: number; W: number; refEl: RefObject<HTMLDivElement | null> }) {
  const p = pedDe(uid)
  const { ranges, edDur } = trechosAgora()
  const inf = p ? moPedInfo(fala, p.sel, ranges, edDur) : null
  const falta = !p?.kit
  const nomeTpl = falta ? 'Sem template' : tpl && tpl !== 'auto' && tpl in MO_TPL ? MO_TPL[tpl as keyof typeof MO_TPL].n : inf ? 'Automático: ' + MO_TPL[moTplAuto(inf)].n : 'Automático'
  const faz = (f: () => void) => () => {
    fechar()
    f()
  }
  const abrirPainel = () => abrirPedido(uid)
  return (
    <div ref={refEl} className="mmenu mmmo" role="menu" style={{ left: x, top: y, width: W }} onContextMenu={(e) => e.preventDefault()}>
      <div className="mmmotit ped">
        <b>Trecho marcado</b>
        <small>{nomeTpl}</small>
      </div>
      <button type="button" role="menuitem" onClick={faz(abrirPainel)}>
        <Ic d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />
        {falta ? 'Escolher o template' : 'Escolher o tipo'}
      </button>
      {!falta && (
        <>
          <button
            type="button"
            role="menuitem"
            onClick={faz(() => {
              abrirPainel()
              if (inf) verEntrada(inf.s)
            })}
          >
            <Ic d="M8 5.5v13l10.5-6.5z" cheio />
            Ver no preview
          </button>
          <button type="button" role="menuitem" title="Cria o motion com o texto marcado, sem chamar a Zivo IA" onClick={faz(() => criarDoRascunho(uid))}>
            <Ic d="M5 12.5l4.5 4.5L19 7.5" />
            Criar o motion agora
          </button>
        </>
      )}
      <div className="mmsep" />
      <button type="button" role="menuitem" className="mmdel" onClick={faz(() => desmarcar(uid))}>
        <span className="mmic">
          <IconeLixeira />
        </span>
        Desmarcar trecho
        <kbd className="mmkbd">Delete</kbd>
      </button>
    </div>
  )
}
