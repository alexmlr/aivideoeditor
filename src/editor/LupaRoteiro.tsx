// A lupa no canto do alto do roteiro: um clique (ou Ctrl + F) abre o campo por cima da linha, da direita para a esquerda. Cada palavra achada fica
// marcada no texto, e Enter, as setas e os botões vão de uma para a outra. Esc fecha.
import { useEffect, useRef } from 'react'
import { abrirBusca, buscar, fecharBusca, partirDaAgulha, passarBusca, useBusca } from './buscaRoteiro'
import { Traco } from './ControleVoz'
import { alternarCortadas } from './cortadas'
import { IconeOlho } from './IconeOlho'
import { espacoToca } from './painelVoz'
import type { ModoRoteiro } from './Roteiro'
import './lupaRoteiro.css'

const LUPA = 'M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0zM16 16l4 4'

export function LupaRoteiro({ modo }: { modo: ModoRoteiro }) {
  const { aberto, texto, achados, n, escondidas } = useBusca()
  const campo = useRef<HTMLInputElement>(null)
  const lupa = useRef<HTMLButtonElement>(null)
  const total = achados.length
  const buscando = aberto && !!texto.trim()
  const abrir = () => {
    abrirBusca(modo)
    campo.current?.focus({ preventScroll: true })
    // (o que foi procurado antes volta escolhido: digitar troca)
    campo.current?.select()
  }
  const fechar = () => {
    fecharBusca()
    lupa.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'f') return
      const el = campo.current
      // com uma janela aberta, ou já dentro do campo, vale a busca do navegador
      if (!el || el.offsetParent === null || document.activeElement === el || document.fullscreenElement || document.querySelector('dialog[open]')) return
      e.preventDefault()
      abrirBusca(modo)
      el.focus({ preventScroll: true })
      el.select()
    }
    addEventListener('keydown', tecla)
    return () => {
      removeEventListener('keydown', tecla)
      fecharBusca()
    }
  }, [modo])
  return (
    <div className={'rbusca pr-local' + (aberto ? ' aberta' : '')} role="search">
      <button type="button" ref={lupa} className="rblupa" aria-label="Pesquisar no roteiro" aria-expanded={aberto} aria-keyshortcuts="Control+F" data-zivo="lupa" tabIndex={aberto ? -1 : 0} onClick={abrir}>
        <Traco d={LUPA} />
      </button>
      <input
        ref={campo}
        type="search"
        value={texto}
        maxLength={80}
        tabIndex={aberto ? 0 : -1}
        spellCheck={false}
        autoComplete="off"
        placeholder="Pesquisar no roteiro"
        aria-label="Palavra para pesquisar no roteiro"
        onFocus={partirDaAgulha}
        onBlur={(e) => !e.currentTarget.value.trim() && !e.currentTarget.parentElement!.contains(e.relatedTarget) && fecharBusca()}
        onChange={(e) => buscar(e.target.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          const d = e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey) ? -1 : e.key === 'ArrowDown' || e.key === 'Enter' ? 1 : 0
          if (d) {
            e.preventDefault()
            passarBusca(d)
          } else if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            fechar()
          } else espacoToca(e)
        }}
      />
      <output aria-live="polite" className={buscando && !total ? 'nada' : undefined}>
        {!buscando || (!total && escondidas) ? '' : total ? n + 1 + ' de ' + total : 'nenhuma'}
      </output>
      {buscando && escondidas > 0 && (
        <button
          type="button"
          className="rbcort"
          title="Mostrar também as falas cortadas"
          onClick={() => {
            alternarCortadas()
            if (!total) passarBusca(1)
            campo.current?.focus({ preventScroll: true })
            campo.current?.select()
          }}
        >
          <IconeOlho fechado />
          {total ? '+' + escondidas : escondidas + ' nas'} cortadas
        </button>
      )}
      <span className="rbpassos">
        <button type="button" aria-label="Vez anterior" title="Anterior (Shift + Enter)" tabIndex={aberto ? 0 : -1} disabled={!total} onClick={() => passarBusca(-1)}>
          <Traco d="M6 14.5L12 8.5l6 6" />
        </button>
        <button type="button" aria-label="Próxima vez" title="Próxima (Enter)" tabIndex={aberto ? 0 : -1} disabled={!total} onClick={() => passarBusca(1)}>
          <Traco d="M6 9.5l6 6 6-6" />
        </button>
        <button type="button" aria-label="Fechar a pesquisa" title="Fechar (Esc)" tabIndex={aberto ? 0 : -1} onClick={fechar}>
          <Traco d="M7 7l10 10M17 7L7 17" />
        </button>
      </span>
    </div>
  )
}
