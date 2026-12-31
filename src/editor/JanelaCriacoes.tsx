// "Crie o template" → os templates que a Zivo IA criou: cada um em ação, com os vários tipos de motion. A pessoa dá o nome, usa no vídeo, guarda
// para os próximos projetos, exclui os que não quis e pede variações do que gostou.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MUDANCAS_KIT, type MudancaKit } from '../core/direcaoKit'
import type { FichaKit } from '../core/kits'
import { MO_TPL, type TplId } from '../core/motion'
import { aoCancelar } from './aoCancelar'
import { BotaoFechar } from './BotaoFechar'
import { Traco } from './ControleVoz'
import { criarVariacoes, custoVariar, guardarNovo, renomearNovo, tirarNovo, usarCriado, useCriacao, useCriados, verCriado } from './criacaoKit'
import { abrirEstudio } from './estudioEstado'
import { IC } from './EstudioPecas'
import { IconeIA } from './IconeIA'
import { renomearKit } from './kits'
import { CapaKit, MiniTipo, useKitPronto, useVertical } from './MiniMotion'
import { removerKit, useMotion } from './motionEstado'
import { Ficha, Variar, type PedidoVariar } from './PecasCriadas'
import './criarTemplate.css'

const IC_GUARDA = 'M7.5 4.5h9a1.5 1.5 0 0 1 1.5 1.5v13.5l-6-4-6 4V6a1.5 1.5 0 0 1 1.5-1.5z'
/** Os tipos que mostram um template: os do dia a dia e, no fim, três momentos de impacto. */
const TIPOS: TplId[] = ['tt', 'nb', 'ls', 'let', 'cx', 'qt', 'nc', 'gb', 'en', 'xq', 'xn', 'xz']
/** Num que nasceu de um motion feito do zero, ele é o primeiro. */
const TIPOS_DELA: TplId[] = ['lv', ...TIPOS.filter((t) => t !== 'en')]
/** Os nomes que não cabem embaixo de uma miniatura. */
const CURTO: Partial<Record<TplId, string>> = { nb: 'Número', xq: 'Manchete', xz: 'Zoom' }

export function JanelaCriacoes() {
  const vista = useCriacao((s) => s.vista)
  const criados = useCriados()
  // (o que estava aberto pode ter sido apagado em outro lugar)
  return vista && criados.length ? <Janela criados={criados} vista={vista} /> : null
}
/** Na ordem em que ela os viu: guardar um não o tira do lugar. Os que chegam depois entram na frente. */
function useNaOrdem(criados: { k: FichaKit; novo: boolean }[]) {
  const [ordem, setOrdem] = useState(() => criados.map((c) => c.k.id))
  const chegaram = criados.map((c) => c.k.id).filter((id) => !ordem.includes(id))
  if (chegaram.length) setOrdem([...chegaram, ...ordem])
  return useMemo(() => [...criados].sort((a, b) => ordem.indexOf(a.k.id) - ordem.indexOf(b.k.id)), [criados, ordem])
}

function Janela({ criados: todos, vista }: { criados: { k: FichaKit; novo: boolean }[]; vista: string }) {
  const ref = useRef<HTMLDialogElement>(null)
  const criados = useNaOrdem(todos)
  const i = Math.max(0, criados.findIndex((c) => c.k.id === vista))
  const { k, novo } = criados[i]
  const pedindo = useCriacao((s) => s.pedindo)
  const erro = useCriacao((s) => s.erro)
  const { ocupado, barra } = useMotion()
  const custo = useCallback((v: PedidoVariar<MudancaKit>) => custoVariar({ de: k, ...v }), [k])
  const fechar = () => verCriado(null)
  useLayoutEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal()
  }, [])
  const lista = useRef<HTMLDivElement>(null)
  // as novas chegam no alto da lista
  useEffect(() => {
    lista.current?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  }, [k.id])
  const excluir = () => {
    verCriado((criados[i + 1] ?? criados[i - 1])?.k.id ?? null)
    if (novo) tirarNovo(k.id)
    else removerKit(k.id)
  }
  /** (para mudar um que acabou de chegar, ele é guardado antes) */
  const noEstudio = () => {
    if (!guardarNovo(k.id)) return
    fechar()
    void abrirEstudio({ k: 'kit', id: k.id })
  }
  const nNovos = criados.filter((c) => c.novo).length
  return createPortal(
    <dialog
      ref={ref}
      className="trfoco rotfoco"
      aria-label="Suas criações"
      onCancel={aoCancelar(fechar)}
      // (os atalhos do editor ficam quietos enquanto ela está aberta)
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.target === e.currentTarget && fechar()}
    >
      <div className="trjan rotjan cwjan pr-api">
        <header className="trtopo">
          <span className="blic" aria-hidden="true">
            <IconeIA />
          </span>
          <div>
            <b>Suas criações</b>
            <span>Guarde os templates de que gostou para usar em qualquer projeto e peça variações quando quiser.</span>
          </div>
          <BotaoFechar aoClicar={fechar} />
        </header>
        <div className="cwcorpo">
          <div className="cwlista" ref={lista} role="group" aria-label="Templates criados">
            {Array.from({ length: pedindo }, (_, x) => <span key={x} className="cwvem" aria-hidden="true" />)}
            {criados.map((c) => (
              <button key={c.k.id} type="button" aria-pressed={c.k.id === k.id} title={c.k.n + '\n' + c.k.desc} onClick={() => verCriado(c.k.id)}>
                <CapaKit kit={c.k} />
                <span>
                  <b>{c.k.n}</b>
                  {c.novo ? <em>Novo</em> : <Traco d={IC_GUARDA} />}
                </span>
              </button>
            ))}
          </div>
          <Palco key={k.id} k={k} />
          <div className="cwlado">
            <Ficha key={k.id} k={k} rotulo="O template" usar="Usar no meu vídeo" aoUsar={() => usarCriado(k.id)} nomear={(n) => (novo ? renomearNovo : renomearKit)(k.id, n)} excluir={excluir}>
              {k.livre && (
                <button type="button" className="mebt cwest" title={'Mude o seu motion, peça por peça' + (novo ? '. O template fica guardado em Meus templates' : '')} onClick={noEstudio}>
                  <Traco d={IC.estudio} />
                  Editar no estúdio
                </button>
              )}
              {novo ? (
                <button type="button" className="mebt" title="Fica em Meus templates, para os próximos projetos" onClick={() => guardarNovo(k.id)}>
                  <Traco d={IC_GUARDA} />
                  Guardar
                </button>
              ) : (
                <span className="cwguardado">
                  <Traco d={IC_GUARDA} />
                  Guardado
                </span>
              )}
            </Ficha>
            <Variar mudancas={MUDANCAS_KIT} custo={custo} criar={(v) => void criarVariacoes({ de: k, ...v })} erro={erro} pct={pedindo && barra ? barra.pct : null} parado={ocupado} />
          </div>
        </div>
        {nNovos > 0 && (
          <p className="cwnota">
            {nNovos === 1 ? 'O template marcado como novo ainda não está em Meus templates.' : 'Os ' + nNovos + ' marcados como novos ainda não estão em Meus templates.'}
          </p>
        )}
      </div>
    </dialog>,
    document.body,
  )
}

/** Ele em ação: todos os tipos em sequência ou, com um clique embaixo, um só. */
function Palco({ k }: { k: FichaKit }) {
  const [tipo, setTipo] = useState<TplId | null>(null)
  const pronto = useKitPronto(k)
  const pe = useVertical()
  return (
    <div className="cwmeio">
      <div className="cwpalco">
        <span>{tipo ? <MiniTipo key={tipo} kit={k} tpl={tipo} pronto={pronto} larg={960} alto={600} /> : <CapaKit kit={k} viva />}</span>
      </div>
      <div className={'cwtipos' + (pe ? ' pe' : '')} role="group" aria-label="Tipos de motion">
        {(k.livre ? TIPOS_DELA : TIPOS).map((t) => (
          <button key={t} type="button" aria-pressed={tipo === t} title={MO_TPL[t].n + ' · ' + MO_TPL[t].uso} onClick={() => setTipo(tipo === t ? null : t)}>
            <MiniTipo kit={k} tpl={t} pronto={pronto} larg={208} alto={130} direto />
            <b>{CURTO[t] ?? MO_TPL[t].n}</b>
          </button>
        ))}
      </div>
    </div>
  )
}
