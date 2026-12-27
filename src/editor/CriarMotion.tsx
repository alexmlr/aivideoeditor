// Criar um motion à mão, na coluna do meio de Mídias e Motion Graphics. Primeiro a pessoa passa o marca-texto nas palavras, no roteiro
// (ConviteMarcar mostra como); depois escolhe o visual e o tipo vendo cada um com as palavras dela: nos cartões e entrando no vídeo.
import { useDeferredValue, useEffect, useMemo } from 'react'
import { moSugeridos, type Pedido, type TplId } from '../core/motion'
import type { Fala } from '../core/tipos'
import { useTrechos } from './agora'
import { useAbaMeio } from './ColunaMeio'
import { IC_MARCA } from './ColunaMotion'
import { Traco } from './ControleVoz'
import { Segundos, TiposMotion } from './EscolherMotion'
import { FilaKits, verTemplates } from './GaleriaTemplates'
import { IconeIA } from './IconeIA'
import { escolherKit, resolverKit, todosKits, useKits } from './kits'
import {
  camposDoTexto, criarDoRascunho, desmarcar, durDoPedido, esperarMarcacao, infoPedido, marcarFalaInteira, moIr, mudarPedido, tipoDoPedido,
  useMotion, verRascunho,
} from './motionEstado'

const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_VER = 'M7.5 5.5v13l11-6.5z'
const IC_CERTO = 'M5.5 12.5l4.5 4.5 8.5-10'
const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'

/** Voltar: a coluna mostra de novo a aba, e o texto continua marcado. */
const fechar = () => useMotion.setState({ pedFoco: null })

/** O texto está marcado: o visual, o tipo, a duração e o botão que cria. */
export function CriarMotion({ it, p }: { it: Fala; p: Pedido }) {
  useTrechos() // (a duração das palavras depende dos trechos)
  const kit = resolverKit(useKits((s) => s.atual))
  useKits((s) => s.ajustes)
  const uid = it.uid!
  const inf = infoPedido(it, p)
  // arrastando nas palavras, os cartões acompanham sem travar o traço
  const texto = useDeferredValue(inf?.texto ?? '')
  if (!inf) return null
  const mostrar = () => verRascunho(uid, true)
  const visual = (id: string) => {
    escolherKit(id)
    mostrar()
  }
  return (
    <div className="crmo" onKeyDown={(e) => e.stopPropagation()}>
      <header>
        <button type="button" className="mekvolta" aria-label="Voltar" title="Voltar (o texto continua marcado)" onClick={fechar}>
          <Traco d={IC_VOLTA} />
        </button>
        <b>Novo motion</b>
        <button
          type="button"
          className="mebt cria pr-api"
          title="A IA escolhe o tipo e escreve o texto das falas marcadas"
          onClick={() => {
            useAbaMeio.setState({ sub: 'ia' })
            fechar()
          }}
        >
          <IconeIA />
          <span>Criar com IA</span>
        </button>
        <button type="button" className="mebt tira" aria-label="Desmarcar o texto" title="Desmarcar o texto" onClick={() => desmarcar(uid)}>
          <Traco d={IC_LIXO} />
        </button>
      </header>
      <section aria-label="Visual do motion">
        <div className="crlin">
          <span>Visual</span>
          <b>{kit.n}</b>
          <button type="button" className="vzlink" onClick={() => verTemplates({ atual: kit.id, escolher: visual })}>
            Ver todos <small>{todosKits().length}</small>
          </button>
        </div>
        <FilaKits atual={kit.id} escolher={visual} />
      </section>
      <TiposMotion
        sugeridos={moSugeridos(inf)}
        atual={tipoDoPedido(inf, p)}
        campos={(t: TplId) => camposDoTexto(it, t, texto)}
        kit={kit}
        escolher={(t) => {
          mudarPedido(uid, { tpl: t })
          mostrar()
        }}
        criar={() => criarDoRascunho(uid)}
      />
      <footer>
        <Segundos valor={p.dur && p.dur > 0 ? p.dur : null} padrao={durDoPedido(inf, { ...p, dur: null })} dica={'Quanto o motion fica na tela' + (p.dur ? '. Apague para voltar ao tempo das palavras' : '')} mudar={(v) => mudarPedido(uid, { dur: v })} />
        <button type="button" className="mebt crver" title="Tocar este trecho do vídeo" onClick={() => moIr(Math.max(0, inf.s - 0.4), true)}>
          <Traco d={IC_VER} />
          <span>Ver</span>
        </button>
        <button type="button" className="mebt cheio" onClick={() => criarDoRascunho(uid)}>
          <Traco d={IC_CERTO} />
          <span>
            Criar<span> motion</span>
          </span>
        </button>
      </footer>
    </div>
  )
}

/** Um pedaço da própria fala para a demonstração: algumas palavras, com um trecho curto delas a marcar. */
function amostra(it: Fala): [string, string, string] {
  const ws = (it.words ?? []).filter((w) => !w.cut).map((w) => w.t)
  const a = ws.length > 4 ? 2 : 0
  let b = a + 1
  while (b < ws.length && b < a + 4 && ws.slice(a, b + 1).join(' ').length <= 22) b++
  return [ws.slice(0, a).join(' '), ws.slice(a, b).join(' '), ws.slice(b, b + 5).join(' ')]
}

/** A pessoa clicou na caixinha "+": o que falta é passar o marca-texto nas palavras. */
export function ConviteMarcar({ it }: { it: Fala }) {
  const [antes, marcado, depois] = useMemo(() => amostra(it), [it])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && esperarMarcacao(null)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])
  return (
    <div className="crconv">
      <p aria-hidden="true">
        {antes}{' '}
        <mark>
          {marcado}
          <i>
            <Traco d={IC_MARCA} />
          </i>
        </mark>{' '}
        {depois}
      </p>
      <b>Clique e arraste nas palavras</b>
      <div>
        <button type="button" className="mebt cheio" onClick={() => marcarFalaInteira(it.uid!)}>
          Usar a fala inteira
        </button>
        <button type="button" className="mebt" onClick={() => esperarMarcacao(null)}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
