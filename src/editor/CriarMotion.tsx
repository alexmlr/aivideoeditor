// Criar um motion à mão, na coluna do meio da etapa das mídias. Primeiro a pessoa passa o marca-texto nas palavras, no roteiro
// (ConviteMarcar mostra como); depois escolhe o template e, por fim, o tipo, vendo cada um com as palavras dela. Nada entra no vídeo antes de
// ela escolher o template.
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { moSugeridos, type InfoPedido, type Pedido, type TplId } from '../core/motion'
import type { Fala } from '../core/tipos'
import { useTrechos } from './agora'
import { sairDoControle, useAbaMeio } from './abaMeio'
import { IC_MARCA } from './ColunaMotion'
import { Traco } from './ControleVoz'
import { Segundos, TiposMotion } from './EscolherMotion'
import { abrirEstudio } from './estudioEstado'
import { Cartoes, FiltroKits, IC_GALERIA, verTemplates } from './GaleriaTemplates'
import { IconeIA } from './IconeIA'
import { resolverKit, useFiltroKits, useKits, useKitsFiltrados } from './kits'
import { CapaDoTexto, CapaKit } from './MiniMotion'
import {
  camposDoTexto, criarDoRascunho, desmarcar, durDoPedido, escolherTemplate, esperarMarcacao, infoPedido, marcarFalaInteira, mudarPedido, tipoDoPedido,
  useMotion, verEntrada, verRascunho,
} from './motionEstado'

const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_VER = 'M7.5 5.5v13l11-6.5z'
const IC_CERTO = 'M5.5 12.5l4.5 4.5 8.5-10'
const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'

/** Voltar: a coluna mostra de novo a aba, e o texto continua marcado. */
const fechar = () => {
  useMotion.setState({ pedFoco: null })
  sairDoControle()
}

/** O alto das duas telas: voltar, o que se escolhe nela, a troca pela Zivo IA e desmarcar o texto. */
const Topo = ({ uid, voltar, dica, children }: { uid: number; voltar: () => void; dica: string; children: ReactNode }) => (
  <header>
    <button type="button" className="mekvolta" aria-label="Voltar" title={dica} onClick={voltar}>
      <Traco d={IC_VOLTA} />
    </button>
    <b>{children}</b>
    <button
      type="button"
      className="mebt cria pr-api"
      title="A Zivo IA escolhe o tipo e escreve o texto das falas marcadas"
      onClick={() => {
        useMotion.setState({ pedFoco: null })
        useAbaMeio.setState({ aba: 'motion', sub: 'ia', antes: null })
      }}
    >
      <IconeIA />
      <span>Com Zivo IA</span>
    </button>
    <button type="button" className="mebt tira" aria-label="Desmarcar o texto" title="Desmarcar o texto" onClick={() => desmarcar(uid)}>
      <Traco d={IC_LIXO} />
    </button>
  </header>
)

/** O texto está marcado: em qual template, depois o tipo, a duração e o botão que cria. */
export function CriarMotion({ it, p }: { it: Fala; p: Pedido }) {
  useTrechos() // (a duração das palavras depende dos trechos)
  useKits((s) => s.ajustes)
  const inf = infoPedido(it, p)
  // arrastando nas palavras, os cartões acompanham sem travar o traço
  const texto = useDeferredValue(inf?.texto ?? '')
  if (!inf) return null
  return p.kit ? <QualTipo it={it} p={p} inf={inf} texto={texto} kitId={p.kit} /> : <QualTemplate it={it} p={p} inf={inf} texto={texto} />
}
interface PropsPasso {
  it: Fala
  p: Pedido
  inf: InfoPedido
  texto: string
}

/** Em qual template? Cada cartão já mostra o motion com o texto marcado. */
function QualTemplate({ it, p, inf, texto }: PropsPasso) {
  const atual = useKits((s) => s.atual)
  const uid = it.uid!
  const tpl = tipoDoPedido(inf, p)
  const campos = camposDoTexto(it, tpl, texto)
  const rol = useRef<HTMLDivElement>(null)
  const onde = useKitsFiltrados().grupo + ' ' + useFiltroKits((s) => s.busca.trim())
  useLayoutEffect(() => {
    if (rol.current) rol.current.scrollTop = 0
  }, [onde])
  return (
    <div className="crmo" onKeyDown={(e) => e.stopPropagation()}>
      <Topo uid={uid} voltar={fechar} dica="Voltar (o texto continua marcado)">
        Em qual template?
      </Topo>
      <p className="crfrase" title={texto}>
        <mark>{texto}</mark>
      </p>
      <FiltroKits />
      <div className="merol" ref={rol}>
        <Cartoes
          atual={atual}
          escolher={(id) => escolherTemplate(uid, id)}
          doZero={() => void abrirEstudio({ k: 'pedido', uid })}
          naFrente
          // (num que ela fez do zero, é o motion dela que recebe o texto)
          capa={(k) => (k.livre ? <CapaDoTexto kit={k} tpl="lv" campos={camposDoTexto(it, 'lv', texto, k.id)} /> : <CapaDoTexto kit={k} tpl={tpl} campos={campos} />)}
        />
      </div>
    </div>
  )
}

/** O template já está escolhido: o tipo, a duração e o botão que cria. */
function QualTipo({ it, p, inf, texto, kitId }: PropsPasso & { kitId: string }) {
  const uid = it.uid!
  const kit = resolverKit(kitId)
  const mostrar = () => verRascunho(uid, true)
  return (
    <div className="crmo" onKeyDown={(e) => e.stopPropagation()}>
      <Topo uid={uid} voltar={() => mudarPedido(uid, { kit: undefined })} dica="Voltar aos templates">
        Qual tipo?
      </Topo>
      <button type="button" className="crvis" title="Trocar o template" onClick={() => verTemplates({ atual: kit.id, escolher: (id) => escolherTemplate(uid, id), doZero: () => void abrirEstudio({ k: 'pedido', uid }) })}>
        <CapaKit kit={kit} />
        <span>
          <small>Template</small>
          <b>{kit.n}</b>
        </span>
        <span className="mebt">
          <Traco d={IC_GALERIA} />
          Trocar
        </span>
      </button>
      <TiposMotion
        sugeridos={moSugeridos(inf)}
        atual={tipoDoPedido(inf, p)}
        campos={(t: TplId) => camposDoTexto(it, t, texto, kit.id)}
        kit={kit}
        dela={kit.livre && kit}
        escolher={(t) => {
          mudarPedido(uid, { tpl: t })
          mostrar()
        }}
        criar={() => criarDoRascunho(uid)}
      />
      <footer>
        <Segundos valor={p.dur && p.dur > 0 ? p.dur : null} padrao={durDoPedido(inf, { ...p, dur: null })} dica={'Quanto o motion fica na tela' + (p.dur ? '. Apague para voltar ao tempo das palavras' : '')} mudar={(v) => mudarPedido(uid, { dur: v })} />
        <button type="button" className="mebt crver" title="Tocar este trecho do vídeo" onClick={() => verEntrada(inf.s)}>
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
