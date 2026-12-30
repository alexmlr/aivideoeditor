// "Outros idiomas": o que está escrito na tela (motions, letterings, a abertura e o encerramento) num idioma, para conferir e corrigir. Em cima, o
// original; embaixo, o traduzido, que se corrige ali mesmo e já muda no vídeo do lado. Clicar num deles leva o vídeo até a hora em que ele aparece.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { arrumarTela, type TextoTela } from '../core/telaIdiomas'
import { useTrechos } from './agora'
import { Bandeira } from './Bandeira'
import { BotaoLocal } from './BotaoIA'
import { relogio } from './formato'
import { idiomaDe } from './legendasIdiomas'
import { useEditor } from './store'
import { instanteDoTexto, textosNoVideo } from './telaIA'
import { porTela, useTela } from './telaTraduzida'
import { pararVideoEm } from './videoTocando'

const CERTO = 'M6 12.5l4 4 8-9'
/** Quem escreve vê o vídeo mudar logo depois de parar (ms). */
const PAUSA = 450

/** O original, com a parte em destaque mais forte e as quebras de linha no lugar. */
const Original = ({ o }: { o: string }) => (
  <small>
    {o
      .replaceAll(' ⏎ ', '\n')
      .split('*')
      .map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}
  </small>
)

function Campo({ id, t: { o }, ver }: { id: string; t: TextoTela; ver: () => void }) {
  const valor = useTela((s) => s.lista[id]?.[o])
  /** O que está sendo escrito e ainda não foi para o vídeo. */
  const [rasc, setRasc] = useState<string | null>(null)
  const agora = useRef<string | null>(null)
  const varias = o.includes('⏎')
  /** (numa lista, uma linha a mais seria um item a mais) */
  const guardar = (v: string) => {
    const t = arrumarTela(v.replace(/\n/g, varias ? '⏎' : ' '), o)
    if (t) porTela(id, { [o]: t })
  }
  useEffect(() => {
    if (rasc == null) return
    const depois = setTimeout(() => guardar(rasc), PAUSA)
    return () => clearTimeout(depois)
  }, [rasc]) // eslint-disable-line react-hooks/exhaustive-deps
  // (a lista fechou com ele ainda sendo escrito)
  useEffect(
    () => () => {
      if (agora.current != null) guardar(agora.current)
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const escrever = (v: string | null) => {
    agora.current = v
    setRasc(v)
  }
  const sair = () => {
    // (vazio = ele fica como no original)
    if (rasc != null) guardar(rasc.trim() ? rasc : o)
    escrever(null)
  }
  const tecla = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || (varias && !e.ctrlKey) || e.nativeEvent.isComposing) return
    e.preventDefault()
    const todos = [...(e.currentTarget.closest('ol')?.querySelectorAll('textarea') ?? [])]
    const outro = todos[todos.indexOf(e.currentTarget) + (e.shiftKey ? -1 : 1)]
    if (outro) outro.focus()
    else e.currentTarget.blur()
  }
  return (
    <label>
      <Original o={o} />
      <textarea rows={1} dir="auto" lang={id} spellCheck={false} maxLength={600} placeholder="Ainda sem tradução" title={o.includes('*') ? 'O que está entre *asteriscos* sai em destaque' : undefined} value={rasc ?? valor ?? ''} onFocus={ver} onChange={(e) => escrever(e.target.value)} onBlur={sair} onKeyDown={tecla} />
    </label>
  )
}

export function TextosDaTela({ id, voz, fechar }: { id: string; voz: boolean; fechar: () => void }) {
  const { items, ranges } = useTrechos()
  const motions = useEditor((s) => s.motions)
  const vinhetas = useEditor((s) => s.vinhetas)
  const grupos = useMemo(() => textosNoVideo(), [items, ranges, motions, vinhetas]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="bloco jplado jpcorrige">
      <header>
        <Bandeira id={id} />
        <h3>Textos da tela em {idiomaDe(id).n.toLowerCase()}</h3>
      </header>
      <ol className="jprol">
        {grupos.map((g) => {
          const ver = () => pararVideoEm(instanteDoTexto(g, voz ? id : null))
          return (
            <li key={g.que + g.ts[0].o}>
              <button type="button" title="Ver no vídeo" onClick={ver}>
                <time>{relogio(g.x)}</time>
                {g.que}
              </button>
              {g.ts.map((t) => (
                <Campo key={t.o} id={id} t={t} ver={ver} />
              ))}
            </li>
          )
        })}
      </ol>
      <footer className="vzacao">
        <BotaoLocal pct={null} d={CERTO} aoClicar={fechar}>
          Pronto
        </BotaoLocal>
      </footer>
    </section>
  )
}
