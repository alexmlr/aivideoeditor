// Aba Motion Graphics → "Templates": a galeria (GaleriaTemplates.tsx) e, aberto um deles, todos os tipos de motion no visual dele, por
// assunto. O aberto é o dos próximos motions. Dá para mudar as cores e as fontes de qualquer um; nos da
// pessoa, também o nome. (No código, um template é um "kit".)
import { NOMES_COR } from '../core/kits'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { CoresKit, FichaKit, FontesKit } from '../core/kits'
import { MO_CATS, MO_IDS, MO_TPL, type TplId } from '../core/motion'
import { useAbaMeio } from './abaMeio'
import { Traco } from './ControleVoz'
import { abrirEstudio } from './estudioEstado'
import { IC } from './EstudioPecas'
import { Galeria } from './GaleriaTemplates'
import { IconeIA } from './IconeIA'
import { ajustar, renomearKit, resolverKit, useKits } from './kits'
import { MiniTipo, useKitPronto } from './MiniMotion'
import { definirCategoria, kitDoMotion, kitMudado, removerKit, resetarKit, useMotion, usarKitNosMotions, usarNaAgulha, verTemplate } from './motionEstado'
import { SeletorFonte } from './MotionTexto'
import { IC_DESFAZ } from './OutrosTextos'
import { useEditor } from './store'
import maoArrastar from './img/mao-arrastar.png'

const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_CORES = 'M12 4a8 8 0 1 0 0 16c1.4 0 2-1 1.5-2.2-.6-1.4.3-2.8 1.8-2.8H18a2 2 0 0 0 2-2c0-5-3.6-9-8-9zM7.6 12h.01M9.6 8.4h.01M14 8.2h.01'
const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'

export function KitsMotion() {
  const aberto = useMotion((s) => s.kitAberto)
  // (redesenha quando um ajuste muda o template)
  useKits()
  return aberto ? <KitAberto k={resolverKit()} /> : <Galeria />
}

/** Motions do vídeo com outro visual: um clique veste todos com este template. */
export function UsarEmTodos({ id }: { id: string }) {
  const n = useEditor((s) => s.motions.reduce((t, m) => t + (!m.livre && kitDoMotion(m) !== id ? 1 : 0), 0))
  if (!n) return null
  return (
    <div className="mekusar">
      <span>{n === 1 ? '1 motion do vídeo usa' : n + ' motions do vídeo usam'} outro template</span>
      <button type="button" className="vzlink" onClick={() => usarKitNosMotions(id)}>
        Usar este em todos
      </button>
    </div>
  )
}

function KitAberto({ k }: { k: FichaKit }) {
  const cat = useMotion((s) => s.cat)
  const tplSel = useMotion((s) => s.tplSel)
  useMotion((s) => s.xfTpl) // (o lugar de um tipo também conta como mudança)
  const mudou = kitMudado(k.id)
  const [cores, setCores] = useState(false)
  const pronto = useKitPronto(k)
  const grade = useRef<HTMLDivElement>(null)
  const doTema = MO_CATS.find((x) => x[0] === cat)?.[2] ?? MO_IDS
  // (o motion que ela fez do zero é a razão deste template: aparece em todas as partes)
  const ks: readonly TplId[] = k.livre ? ['lv', ...doTema] : doTema
  // trocar de categoria ou de template: a grade volta ao começo
  useEffect(() => {
    if (grade.current) grade.current.scrollTop = 0
  }, [cat, k.id])
  const chip = (id: string, nome: string, title?: string) => (
    <button key={id} type="button" aria-pressed={cat === id} title={title} onClick={() => definirCategoria(id)}>
      {nome}
    </button>
  )
  return (
    <>
      <div className="mekcab">
        <button type="button" className="mekvolta" aria-label="Voltar aos templates" title="Todos os templates" onClick={() => useMotion.setState({ kitAberto: false, prevTpl: null })}>
          <Traco d={IC_VOLTA} />
        </button>
        <div>
          <b>{k.n}</b>
          <small>{k.desc}</small>
        </div>
        <button type="button" className="mebt mereset" disabled={!mudou} title={mudou ? 'Volta às cores, às fontes e aos lugares deste template' : 'Nada mudado neste template'} onClick={() => resetarKit(k.id)}>
          <Traco d={IC_DESFAZ} />
          Resetar
        </button>
        <button type="button" className="mebt" aria-expanded={cores} aria-pressed={cores} onClick={() => setCores(!cores)}>
          <Traco d={IC_CORES} />
          Cores e fontes
        </button>
      </div>
      <UsarEmTodos id={k.id} />
      {cores ? (
        <AjustesKit k={k} />
      ) : (
        <>
          {/* na coluna estreita as categorias ficam numa linha só: a roda do mouse anda por elas */}
          <div className="mecats" role="group" aria-label="Tipos de motion" onWheel={(e) => (e.currentTarget.scrollLeft += e.deltaY)}>
            {chip('todos', 'Todos')}
            {MO_CATS.map(([id, n, xs]) => chip(id, n, xs.map((x) => MO_TPL[x].n).join(', ')))}
          </div>
          <div className="merol" ref={grade}>
            <div className="metpls">
              {ks.map((t) => (
                <div
                  key={t}
                  className="metpl"
                  draggable
                  title={MO_TPL[t].n + ' · ' + MO_TPL[t].uso + '\nClique para ver na prévia ou arraste até uma fala'}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/x-motion', t)
                    e.dataTransfer.effectAllowed = 'copy'
                    // (só depois de o arraste começar: mudar a tela antes cancela ele no Chrome)
                    setTimeout(() => useMotion.setState({ levando: t }))
                  }}
                  onDragEnd={() => setTimeout(() => useMotion.setState({ levando: null }))}
                >
                  <button type="button" aria-pressed={t === tplSel} onClick={() => verTemplate(t)}>
                    <MiniTipo kit={k} tpl={t} pronto={pronto} />
                    <b>{MO_TPL[t].n}</b>
                  </button>
                  {t === 'lv' && (
                    <button type="button" className="metest" title="Editar no estúdio" aria-label="Editar no estúdio" onClick={() => void abrirEstudio({ k: 'kit', id: k.id })}>
                      <Traco d={IC.estudio} />
                    </button>
                  )}
                  <button type="button" className="pmins" title="Usar na fala em que a agulha está" onClick={() => usarNaAgulha(t)}>
                    <Traco d="M12 5.5v13M5.5 12h13" />
                    Usar
                  </button>
                </div>
              ))}
            </div>
            <div className="poolmarca" aria-hidden="true">
              <p>
                <span className="mao">
                  <img src={maoArrastar} alt="" width={18} height={18} draggable={false} />
                  Arraste
                </span>{' '}
                um motion até uma fala, no roteiro ou na linha do tempo
              </p>
            </div>
          </div>
          <button type="button" className="mekia pr-api" onClick={() => useAbaMeio.setState({ sub: 'ia' })}>
            <IconeIA />
            <span>
              <b>Criar no vídeo todo com Zivo IA</b>
              <small>Ela escolhe os momentos e escreve os textos neste visual</small>
            </span>
            <Traco d="M9.5 6l6 6-6 6" />
          </button>
        </>
      )}
    </>
  )
}

const CORES: [keyof CoresKit, string][] = [['destaque', NOMES_COR[0]], ['destaque2', NOMES_COR[1]], ['extra', NOMES_COR[2]], ['fundo', 'Fundo'], ['tinta', 'Texto']]
const FONTES: [keyof FontesKit, string][] = [['titulo', 'Títulos'], ['texto', 'Textos'], ['detalhe', 'Rótulos']]
/** Os tipos que mostram melhor cada cor e cada fonte, enquanto elas mudam. */
const AMOSTRAS = ['tt', 'let', 'nb', 'gb', 'ls', 'nc', 'bt', 'en'] as const

function AjustesKit({ k }: { k: FichaKit }) {
  const meu = useKits((s) => s.meus.some((x) => x.id === k.id))
  const pronto = useKitPronto(k)
  return (
    <div className="merol">
      <div className="mekcores">
        {CORES.map(([c, n]) => (
          <CorKit key={c + k.id} nome={n} valor={k.cores[c]} mudar={(v) => ajustar(k.id, { cores: { [c]: v } })} />
        ))}
      </div>
      <div className="mekfontes">
        {FONTES.map(([f, n]) => (
          <div key={f}>
            <span>{n}</span>
            <SeletorFonte atual={k.fontes[f]} escolher={(id) => ajustar(k.id, { fontes: { [f]: id } })} />
          </div>
        ))}
      </div>
      <div className="metpls mekam" aria-hidden="true">
        {AMOSTRAS.map((t) => (
          <span key={t}>
            <MiniTipo kit={k} tpl={t} pronto={pronto} />
          </span>
        ))}
      </div>
      {meu && (
        <div className="mekpe">
          <NomeKit key={k.id} k={k} />
          <ApagarKit key={'x' + k.id} id={k.id} />
        </div>
      )}
    </div>
  )
}
function CorKit({ nome, valor, mudar }: { nome: string; valor: string; mudar: (c: string) => void }) {
  const [v, setV] = useState(valor)
  const espera = useRef(0)
  useEffect(() => setV(valor), [valor])
  useEffect(() => () => clearTimeout(espera.current), [])
  return (
    <label className="mekcor" style={{ '--c': v } as CSSProperties}>
      <i>
        <input
          type="color"
          value={v}
          onChange={(e) => {
            // arrastando no seletor, a cor muda a cada passo: os motions acompanham poucas vezes por segundo
            const c = e.target.value
            setV(c)
            clearTimeout(espera.current)
            espera.current = window.setTimeout(() => mudar(c), 90)
          }}
        />
      </i>
      <span>{nome}</span>
    </label>
  )
}
function NomeKit({ k }: { k: FichaKit }) {
  const [n, setN] = useState(k.n)
  return (
    <label className="mecampo">
      <span>Nome do template</span>
      <input type="text" maxLength={28} value={n} onChange={(e) => setN(e.target.value)} onBlur={() => renomearKit(k.id, n)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
    </label>
  )
}
/** Apagar pede um segundo clique (os motions que o usam passam para o template em uso). */
function ApagarKit({ id }: { id: string }): ReactNode {
  const [certeza, setCerteza] = useState(false)
  useEffect(() => {
    if (!certeza) return
    const t = setTimeout(() => setCerteza(false), 4000)
    return () => clearTimeout(t)
  }, [certeza])
  return (
    <button
      type="button"
      className={'mebt apaga' + (certeza ? ' certeza' : '')}
      onClick={() => {
        if (!certeza) return setCerteza(true)
        useMotion.setState({ kitAberto: false })
        removerKit(id)
      }}
    >
      <Traco d={IC_LIXO} />
      {certeza ? 'Clique de novo para apagar' : 'Apagar template'}
    </button>
  )
}
