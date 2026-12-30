// O editor de um motion, na coluna do meio: o tipo e o template (trocados pelas miniaturas deles), os textos, a letra, a posição, a
// entrada (junto com a fala ou de uma vez), a duração, o som, ±0,5 s, Ver e Remover. "Concluir" volta para a aba.
import { useMemo, useState } from 'react'
import { MO_TPL, moFmt, moSugeridos, moUmaPalavra, type Campos, type Motion, type TplId } from '../core/motion'
import { acompanha } from '../core/motionFala'
import { src2ed } from '../core/trechos'
import { sairDoControle } from './abaMeio'
import { useTrechos } from './agora'
import { Traco } from './ControleVoz'
import { Segundos, TiposMotion } from './EscolherMotion'
import { verTemplates } from './GaleriaTemplates'
import { resolverKit, useKits } from './kits'
import { CapaKit, MiniTipo, useKitPronto } from './MiniMotion'
import { TextoMotion } from './MotionTexto'
import { Escolha } from './PecasMeio'
import { camposNoTipo, comTempo, deslocarMotion, kitDoMotion, mostrarMotion, mudarMotion, removerMotion, trocarKit, trocarTemplate, useMotion, verEntrada } from './motionEstado'
import { situar } from './motionSituado'

const parar = (e: React.SyntheticEvent) => e.stopPropagation()

const IC_MOTION = 'M4 17.5c3-1 5-4 6.5-8.5M10.5 9C12 13 15 15.5 20 16M4.5 4h5A1.5 1.5 0 0 1 11 5.5v2A1.5 1.5 0 0 1 9.5 9h-5A1.5 1.5 0 0 1 3 7.5v-2A1.5 1.5 0 0 1 4.5 4zM14 20h6'
const IC_VOLTA = 'M14.5 6L8.5 12l6 6'
const IC_VER = 'M7.5 5.5v13l11-6.5z'
const IC_CERTO = 'M5.5 12.5l4.5 4.5 8.5-10'
const IC_SOM = 'M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.8 6.5a7.5 7.5 0 0 1 0 11'
const IC_MUDO = 'M4 10v4h3l5 4V6l-5 4zM16 9.5l5 5M21 9.5l-5 5'
const IC_LIXO = 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5'

/** Trocar o tipo: os mesmos cartões de quando o motion é criado, com os textos dele. */
function TrocarTipo({ m, voltar }: { m: Motion; voltar: () => void }) {
  const kit = resolverKit(kitDoMotion(m))
  // (os textos de cada tipo só são montados de novo quando o motion muda)
  const campos = useMemo(() => {
    const feitos = new Map<TplId, Campos>()
    return (t: TplId) => {
      const c = feitos.get(t) ?? camposNoTipo(m, t)
      feitos.set(t, c)
      return c
    }
  }, [m])
  const texto = m.de || Object.entries(m.campos).filter(([k]) => k !== 'pos').map(([, v]) => v).join(' ')
  return (
    <div className="medit" onMouseDown={parar} onClick={parar} onKeyDown={parar}>
      <header>
        <button type="button" className="mekvolta" aria-label="Voltar" title="Voltar ao motion" onClick={voltar}>
          <Traco d={IC_VOLTA} />
        </button>
        <div>
          <b>Trocar tipo</b>
        </div>
        <button type="button" className="mebt cheio" onClick={voltar}>
          <Traco d={IC_CERTO} />
          Usar este
        </button>
      </header>
      <TiposMotion
        sugeridos={moSugeridos({ texto, ix: texto.split(/\s+/).filter(Boolean).map((_, i) => i) })}
        atual={m.tpl}
        campos={campos}
        kit={kit}
        escolher={(t) => {
          trocarTemplate(m.id, t)
          mostrarMotion(m.id)
        }}
        criar={voltar}
      />
    </div>
  )
}

/** Como os textos entram: cada palavra quando é dita ou tudo junto. */
function Entrada({ m }: { m: Motion }) {
  const tr = useTrechos()
  const naFala = m.naFala !== false
  return (
    <div className="melin">
      <span>Entrada</span>
      <Escolha
        rotulo="Como os textos entram"
        atual={naFala ? 'fala' : 'junto'}
        escolher={(v) => {
          mudarMotion(m.id, { naFala: v === 'fala' ? undefined : false })
          if (v === 'junto') mostrarMotion(m.id)
        }}
        opcoes={[
          { id: 'fala', n: 'Com a fala', dica: 'Cada palavra e cada item entra na hora em que é dito' },
          { id: 'junto', n: 'De uma vez', dica: 'Tudo entra junto, no começo do motion' },
        ]}
      />
      {naFala && !situar(m, tr).dito && <small>Estes textos não são ditos aqui: entram juntos.</small>}
    </div>
  )
}

export function EditorMotion({ m }: { m: Motion }) {
  const { ranges, edDur } = useTrechos()
  const T = MO_TPL[m.tpl]
  const campo = (k: string, v: string) => mudarMotion(m.id, (x) => ({ campos: { ...x.campos, [k]: v } }))
  useKits() // (um ajuste no template muda as miniaturas)
  const kit = resolverKit(kitDoMotion(m))
  const pronto = useKitPronto(kit)
  const [tipos, setTipos] = useState(false)
  /** Quanto ele precisa ficar para tudo ser dito e lido. */
  const ate = comTempo(m).dur
  if (tipos) return <TrocarTipo m={m} voltar={() => setTipos(false)} />
  const visual = (id: string) => {
    trocarKit(m.id, id)
    mostrarMotion(m.id)
  }
  return (
    <div className="medit" onMouseDown={parar} onClick={parar} onKeyDown={parar}>
      <header>
        <span className="blic">
          <Traco d={IC_MOTION} />
        </span>
        <div>
          <b>Editar motion</b>
          <small title="No tempo do vídeo editado">entra em {moFmt(src2ed(ranges, edDur, m.srcT))} s</small>
        </div>
        <button
          type="button"
          className="mebt cheio"
          onClick={() => {
            useMotion.setState({ sel: null })
            sairDoControle()
          }}
        >
          <Traco d={IC_CERTO} />
          Concluir
        </button>
      </header>
      <div className="merol">
        <div className="crdois">
          <button type="button" title="Trocar o tipo" onClick={() => setTipos(true)}>
            <MiniTipo kit={kit} tpl={m.tpl} pronto={pronto} campos={m.campos} alto={200} />
            <span>
              <small>Tipo</small>
              <b>{T.n}</b>
            </span>
          </button>
          <button type="button" title="Trocar o template" onClick={() => verTemplates({ atual: kit.id, escolher: visual })}>
            <CapaKit kit={kit} parada />
            <span>
              <small>Template</small>
              <b>{kit.n}</b>
            </span>
          </button>
        </div>
        <div className="mecampos">
          {T.campos.map(([k, lab, multi]) => (
            <label key={k} className={'mecampo' + (multi ? ' largo' : '')}>
              <span>{lab}</span>
              {multi ? (
                <textarea className="mtexto" rows={4} value={m.campos[k] || ''} onChange={(e) => campo(k, e.target.value)} />
              ) : m.tpl === 'let' && k === 'texto' ? (
                // Lettering: uma palavra só — não deixa digitar espaço e, ao colar várias, fica a palavra-chave
                <input
                  type="text"
                  placeholder="uma palavra"
                  value={m.campos[k] || ''}
                  onKeyDown={(e) => e.key === ' ' && e.preventDefault()}
                  onChange={(e) => {
                    const v = e.target.value
                    campo(k, /\s/.test(v.trim()) ? moUmaPalavra(v) : v.replace(/\s/g, ''))
                  }}
                />
              ) : (
                // uma linha só (Enter não quebra), mas a caixa cresce quando o texto é longo
                <textarea
                  className="mtexto um"
                  rows={1}
                  value={m.campos[k] || ''}
                  onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
                  onChange={(e) => campo(k, e.target.value.replace(/\s*\n\s*/g, ' '))}
                />
              )}
            </label>
          ))}
        </div>
        <TextoMotion m={m} />
        {acompanha(m.tpl) && <Entrada m={m} />}
        <div className="melin">
          <span>Duração</span>
          <div className="meduo">
            <Segundos valor={m.dur} padrao={T.dur} dica="Quanto o motion fica na tela" mudar={(v) => mudarMotion(m.id, { dur: v ?? comTempo({ ...m, dur: T.dur }).dur })} />
            <button type="button" className="mesom" aria-pressed={m.som !== false} aria-label="Efeito sonoro deste motion" title={m.som !== false ? 'Com efeito sonoro. Clique para tirar' : 'Sem efeito sonoro. Clique para pôr'} onClick={() => mudarMotion(m.id, { som: m.som === false ? undefined : false })}>
              <Traco d={m.som !== false ? IC_SOM : IC_MUDO} />
              <span>Som</span>
            </button>
          </div>
          {ate > m.dur + 0.3 && (
            <button type="button" className="vzlink" title="Ele sai antes de tudo ser dito e lido" onClick={() => mudarMotion(m.id, { dur: ate })}>
              Ficar até o fim da fala ({moFmt(ate)} s)
            </button>
          )}
        </div>
        {T.pos && (
          <div className="melin">
            <span>{m.tpl === 'co' ? 'Texto' : 'Lado'}</span>
            <Escolha
              rotulo={m.tpl === 'co' ? 'Texto do lado' : 'Posição'}
              atual={m.campos.pos === 'dir' ? 'dir' : 'esq'}
              escolher={(v) => campo('pos', v)}
              opcoes={[
                { id: 'esq', n: 'À esquerda' },
                { id: 'dir', n: 'À direita' },
              ]}
            />
          </div>
        )}
      </div>
      <footer>
        <button type="button" className="mebt" title="Entra 0,5 s antes" onClick={() => deslocarMotion(m.id, -0.5)}>
          <Traco d="M14.5 6L8.5 12l6 6" />
          0,5 s
        </button>
        <button type="button" className="mebt" title="Entra 0,5 s depois" onClick={() => deslocarMotion(m.id, 0.5)}>
          0,5 s
          <Traco d="M9.5 6l6 6-6 6" />
        </button>
        <button
          type="button"
          className="mebt"
          title="Ver no preview"
          onClick={() => {
            useMotion.setState({ prevTpl: null })
            verEntrada(m.srcT)
          }}
        >
          <Traco d={IC_VER} />
          Ver
        </button>
        <button type="button" className="mebt tira" title="Remover o motion" aria-label="Remover o motion" onClick={() => removerMotion(m.id)}>
          <Traco d={IC_LIXO} />
        </button>
      </footer>
    </div>
  )
}
